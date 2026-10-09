import contextlib
from datetime import datetime, timezone
import importlib.util
import json
import os
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch


def find_backup_source(test_file, container_source=Path("/opt/proracuni-backup/backup.py")):
    for parent in Path(test_file).resolve().parents:
        candidate = parent / "scripts" / "backup.py"
        if candidate.is_file():
            return candidate
    if container_source.is_file():
        return container_source
    raise FileNotFoundError("Backup skripte ni mogoče najti v projektu ali Docker sliki.")


SOURCE = find_backup_source(__file__)
spec = importlib.util.spec_from_file_location("backup", SOURCE)
backup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backup)


class BackupTests(unittest.TestCase):
    def test_shallow_docker_test_path_uses_container_source(self):
        self.assertEqual(find_backup_source(Path("/tests/test_backup.py"), SOURCE), SOURCE)

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.base = Path(self.temporary.name)
        self.environment = patch.dict(os.environ, {
            "BACKUP_ROOT": str(self.base / "backups"),
            "BACKUP_UPLOADS_PATH": str(self.base / "uploads"),
            "BACKUP_ENVIRONMENT": "test-live", "PGDATABASE": "test_live",
            "BACKUP_KEEP_AUTO": "2", "BACKUP_INTERVAL_HOURS": "24",
        })
        self.environment.start()
        self.addCleanup(self.environment.stop)
        self.config = backup.Config()
        self.config.uploads.mkdir()
        self.payload = b"a sample logo\x00\xff"
        (self.config.uploads / "company").mkdir()
        self.logo = self.config.uploads / "company" / "logo.png"
        self.logo.write_bytes(self.payload)
        self.documents = [{"storage_key": "company/logo.png", "bytes": len(self.payload), "sha256": backup.digest(self.logo)}]

    @contextlib.contextmanager
    def snapshot(self):
        yield "test-snapshot", self.documents

    def command(self, args, **_kwargs):
        if args[0] == "pg_dump":
            self.assertIn("--snapshot=test-snapshot", args)
            Path(next(arg.split("=", 1)[1] for arg in args if arg.startswith("--file="))).write_bytes(b"PGDMP test fixture")
        return ""

    def make(self, kind="manual"):
        with patch.object(backup, "database_snapshot", self.snapshot), patch.object(backup, "run_command", self.command):
            return backup.make_backup(self.config, kind)

    def age(self, directory, seconds):
        manifest_path = directory / "manifest.json"
        value = json.loads(manifest_path.read_text())
        value["completed_at"] = datetime.fromtimestamp(backup.time.time() - seconds, timezone.utc).isoformat()
        backup.write_json(manifest_path, value)

    def test_archive_matches_documents_and_ignores_orphans(self):
        (self.config.uploads / "unused.tmp").write_bytes(b"not referenced")
        directory = self.make()
        with tarfile.open(directory / "uploads.tar.gz") as archive:
            self.assertEqual(archive.getnames(), ["company/logo.png"])
            self.assertEqual(archive.extractfile("company/logo.png").read(), self.payload)
        with patch.object(backup, "run_command", self.command):
            backup.verify_directory(directory, "test-live", "test_live")

    def test_partial_failure_keeps_previous_backup_and_cleans_staging(self):
        old = self.make()
        self.logo.unlink()
        with self.assertRaises(FileNotFoundError):
            self.make()
        self.assertEqual([item[1] for item in backup.complete_backups(self.config)], [old])
        self.assertEqual(list(self.config.root.glob(".partial-*")), [])

    def test_mismatched_document_is_never_published(self):
        self.logo.write_bytes(b"wrong contents")
        with self.assertRaises(backup.BackupError):
            self.make()
        self.assertEqual(backup.complete_backups(self.config), [])

    def test_failed_dump_is_never_published(self):
        with patch.object(backup, "database_snapshot", self.snapshot), patch.object(backup, "run_command", side_effect=backup.BackupError("dump failed")):
            with self.assertRaises(backup.BackupError):
                backup.make_backup(self.config)
        self.assertEqual(backup.complete_backups(self.config), [])

    def test_empty_uploads_are_valid(self):
        self.documents = []
        directory = self.make()
        with patch.object(backup, "run_command", self.command):
            backup.verify_directory(directory)

    def test_retention_preserves_manual_preupdate_and_legacy_dump(self):
        manual = self.make("manual")
        pre_update = self.make("pre-update")
        self.age(manual, 5 * 86400)
        self.age(pre_update, 4 * 86400)
        legacy = self.config.root / "old-2026.dump"
        legacy.write_bytes(b"legacy")
        old = self.make("auto")
        self.age(old, 3 * 86400)
        second = self.make("auto")
        self.age(second, 2 * 86400)
        newest = self.make("auto")
        self.assertFalse(old.exists())
        self.assertTrue(all(path.exists() for path in [manual, pre_update, legacy, second, newest]))

    def test_schedule_persists_across_restart_and_wake(self):
        self.assertTrue(backup.due(self.config))
        directory = self.make()
        restarted = backup.Config()
        self.assertFalse(backup.due(restarted))
        self.age(directory, 86401)
        self.assertTrue(backup.due(restarted))

    def test_duplicate_auto_is_skipped(self):
        self.make()
        self.assertIsNone(self.make("auto"))

    def test_corruption_and_wrong_environment_are_detected(self):
        directory = self.make()
        with patch.object(backup, "run_command", self.command):
            with self.assertRaises(backup.BackupError):
                backup.verify_directory(directory, "other-dev", "test_live")
            (directory / "database.dump").write_bytes(b"corrupted fixture")
            with self.assertRaises(backup.BackupError):
                backup.verify_directory(directory, "test-live", "test_live")

    def test_missing_document_from_archive_is_detected_even_with_updated_archive_hash(self):
        directory = self.make()
        with tarfile.open(directory / "uploads.tar.gz", "w:gz"):
            pass
        path = directory / "manifest.json"
        value = json.loads(path.read_text())
        value["files"]["uploads.tar.gz"] = {"bytes": (directory / "uploads.tar.gz").stat().st_size, "sha256": backup.digest(directory / "uploads.tar.gz")}
        backup.write_json(path, value)
        with patch.object(backup, "run_command", self.command):
            with self.assertRaises(backup.BackupError):
                backup.verify_directory(directory)

    def test_path_traversal_and_symlink_are_rejected(self):
        for key in ("../secret", "/secret", "company/../../secret", "company\\secret", "", "."):
            with self.assertRaises(backup.BackupError):
                backup.document_path(self.config.uploads, key)
        external = self.base / "secret"
        external.write_bytes(b"secret")
        (self.config.uploads / "link").symlink_to(external)
        with self.assertRaises(backup.BackupError):
            backup.document_path(self.config.uploads, "link")

    def test_concurrent_backups_are_locked(self):
        with backup.exclusive(self.config):
            with self.assertRaises(backup.Busy):
                with backup.exclusive(self.config):
                    pass

    def test_invalid_config_and_other_database_are_rejected(self):
        with patch.dict(os.environ, {"BACKUP_ENVIRONMENT": "../live"}):
            with self.assertRaises(backup.BackupError):
                backup.Config()
        directory = self.make()
        with patch.dict(os.environ, {"PGDATABASE": "another_database"}):
            self.assertEqual(backup.complete_backups(backup.Config()), [])
        self.assertTrue(directory.exists())

    def test_incomplete_directories_do_not_reset_schedule_or_get_pruned(self):
        self.config.root.mkdir(parents=True)
        partial = self.config.root / ".partial-interrupted"
        partial.mkdir()
        (partial / "database.dump").write_bytes(b"unfinished")
        self.assertTrue(backup.due(self.config))
        backup.prune(self.config)
        self.assertTrue(partial.exists())


if __name__ == "__main__":
    unittest.main()
