"""Real PostgreSQL 17 dump/restore test, only in compose.backup-test.yaml."""
import contextlib
import hashlib
import importlib.util
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
from unittest.mock import patch

import psycopg2

spec = importlib.util.spec_from_file_location("backup", "/opt/proracuni-backup/backup.py")
backup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backup)


def connection(host="test-database", database="backup_test"):
    return psycopg2.connect(host=host, dbname=database, user="backup_test", password="backup-test-only")


def main():
    assert os.environ["BACKUP_ENVIRONMENT"] == "backup-test"
    assert os.environ["PGHOST"] == "test-database"
    config = backup.Config()
    with connection() as source:
        with source.cursor() as cursor:
            for migration in sorted(Path("/migrations").glob("*/migration.sql")):
                cursor.execute(migration.read_text())
            cursor.execute('''INSERT INTO users (id, email, "displayName", "updatedAt")
                              VALUES ('00000000-0000-4000-8000-000000000001', 'test@example.si', 'Backup uporabnik', NOW())''')
            cursor.execute('''INSERT INTO companies (id, name, "taxNumber", "registrationNumber", iban,
                              "addressLine1", "postalCode", city, email, "updatedAt")
                              VALUES ('00000000-0000-4000-8000-000000000002', 'Backup podjetje', '12345678',
                              '1234567890', 'SI56123456789012345', 'Testna ulica 1', '2000', 'Maribor', 'test@example.si', NOW())''')
            cursor.execute('''CREATE TABLE backup_probe (id integer PRIMARY KEY, value text NOT NULL);
                              INSERT INTO backup_probe VALUES (1, 'before-snapshot');''')
    payload = b"\x89PNG\r\n\x1a\nfixture image for backup\x00\xff"
    file_path = config.uploads / "00000000-0000-4000-8000-000000000002" / "logo.png"
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_bytes(payload)
    checksum = hashlib.sha256(payload).hexdigest()
    with connection() as source:
        with source.cursor() as cursor:
            cursor.execute('''INSERT INTO documents (id, "companyId", kind, "storageKey", "fileName", "mimeType", "byteSize", sha256)
                              VALUES ('00000000-0000-4000-8000-000000000003',
                              '00000000-0000-4000-8000-000000000002', 'LOGO', %s, 'logo.png', 'image/png', %s, %s)''',
                           (str(file_path.relative_to(config.uploads)), len(payload), checksum))
            cursor.execute('''UPDATE companies SET "logoDocumentId" = '00000000-0000-4000-8000-000000000003' ''')

    original_snapshot = backup.database_snapshot

    @contextlib.contextmanager
    def concurrent_snapshot():
        with original_snapshot() as snapshot:
            with connection() as source:
                with source.cursor() as cursor:
                    cursor.execute("UPDATE backup_probe SET value = 'after-snapshot'")
            yield snapshot

    with patch.object(backup, "database_snapshot", concurrent_snapshot):
        directory = backup.make_backup(config, "manual")
    manifest = backup.verify_directory(directory, "backup-test", "backup_test")
    backup.run_command(["pg_restore", "--host=test-restore", "--dbname=backup_restore",
                        "--username=backup_test", "--exit-on-error", "--single-transaction",
                        "--no-owner", "--no-privileges", str(directory / "database.dump")])
    with connection("test-restore", "backup_restore") as restored:
        with restored.cursor() as cursor:
            cursor.execute("SELECT value FROM backup_probe")
            assert cursor.fetchone()[0] == "before-snapshot", "Dump must import the exported snapshot"
            cursor.execute('SELECT email, "displayName" FROM users')
            assert cursor.fetchone() == ("test@example.si", "Backup uporabnik")
            cursor.execute('SELECT name, "logoDocumentId"::text FROM companies')
            assert cursor.fetchone() == ("Backup podjetje", "00000000-0000-4000-8000-000000000003")
            cursor.execute('SELECT "storageKey", "byteSize", sha256 FROM documents')
            key, size, sha = cursor.fetchone()
            with tempfile.TemporaryDirectory() as extracted:
                with tarfile.open(directory / "uploads.tar.gz") as archive:
                    for member in archive:
                        assert member.isfile()
                        path = backup.document_path(Path(extracted), member.name)
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_bytes(archive.extractfile(member).read())
                restored_file = Path(extracted) / key
                assert restored_file.stat().st_size == size
                assert backup.digest(restored_file) == sha.strip()
                assert restored_file.read_bytes() == payload
            cursor.execute("SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
            assert cursor.fetchone()[0] >= 20
    assert len(manifest["documents"]) == 1

    # A missing file must leave the successful copy intact and publish nothing new.
    file_path.unlink()
    try:
        backup.make_backup(config, "manual")
        raise AssertionError("Missing referenced file should fail the backup")
    except FileNotFoundError:
        pass
    assert len(backup.complete_backups(config)) == 1
    assert not list(config.root.glob(".partial-*"))
    subprocess.run(["python3", "-m", "unittest", "discover", "-s", "/tests", "-p", "test_backup.py"], check=True)
    print("OK: PostgreSQL 17 migrations, concurrent snapshot, dump, restore, uploads and failure handling.", flush=True)


if __name__ == "__main__":
    main()
