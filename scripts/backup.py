#!/usr/bin/env python3
"""Portable PostgreSQL + referenced uploads backup. Runs inside the backup image."""

import argparse
import contextlib
from datetime import datetime, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import signal
import subprocess
import tarfile
import tempfile
import time
import uuid


FORMAT_VERSION = 1
STOP = False
NAME_PATTERN = re.compile(r"backup-\d{8}T\d{12}Z-(auto|manual|pre-update)-[a-f0-9]{8}")


class BackupError(Exception):
    pass


class Busy(BackupError):
    pass


def utc_now():
    return datetime.now(timezone.utc)


def iso_now():
    return utc_now().isoformat()


class Config:
    def __init__(self):
        self.environment = os.environ.get("BACKUP_ENVIRONMENT", "proracuni")
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}", self.environment):
            raise BackupError("BACKUP_ENVIRONMENT mora biti varno ime okolja.")
        self.database = os.environ.get("PGDATABASE", "")
        if not self.database:
            raise BackupError("Manjka PGDATABASE.")
        self.root = Path(os.environ.get("BACKUP_ROOT", "/backups")) / self.environment
        self.uploads = Path(os.environ.get("BACKUP_UPLOADS_PATH", "/uploads"))
        try:
            self.interval = float(os.environ.get("BACKUP_INTERVAL_HOURS", "24")) * 3600
            self.keep = int(os.environ.get("BACKUP_KEEP_AUTO", "30"))
        except ValueError as error:
            raise BackupError("Napačna nastavitev urnika ali števila kopij.") from error
        if not 3600 <= self.interval <= 365 * 86400 or not 1 <= self.keep <= 10000:
            raise BackupError("Interval mora biti 1–8760 ur, hramba pa 1–10000 kopij.")


def log(message):
    print(f"{iso_now()} {message}", flush=True)


def run_command(arguments, timeout=1800):
    result = subprocess.run(arguments, capture_output=True, text=True, timeout=timeout, check=False)
    if result.returncode:
        # Credentials only travel in the environment, never in command arguments.
        raise BackupError(f"{arguments[0]} ni uspel: {result.stderr.strip()[-1000:]}")
    return result.stdout


def digest(path):
    checksum = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(chunk)
    return checksum.hexdigest()


def write_json(path, value):
    temporary = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    try:
        with temporary.open("w", encoding="utf-8") as stream:
            json.dump(value, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def complete_backups(config):
    results = []
    if not config.root.exists():
        return results
    for path in config.root.iterdir():
        if path.is_symlink() or not path.is_dir() or not NAME_PATTERN.fullmatch(path.name):
            continue
        try:
            manifest_path = path / "manifest.json"
            if manifest_path.is_symlink():
                continue
            value = json.loads(manifest_path.read_text(encoding="utf-8"))
            if (value["format_version"] != FORMAT_VERSION or value["name"] != path.name
                    or value["environment"] != config.environment or value["database"] != config.database
                    or value["kind"] not in ("auto", "manual", "pre-update")):
                continue
            created = datetime.fromisoformat(value["completed_at"]).timestamp()
            if all((path / name).is_file() and not (path / name).is_symlink()
                   and (path / name).stat().st_size == value["files"][name]["bytes"] > 0
                   for name in ("database.dump", "uploads.tar.gz")):
                results.append((created, path, value))
        except (OSError, ValueError, KeyError, TypeError, OverflowError):
            continue
    return sorted(results, key=lambda item: (item[0], item[1].name))


def due(config, now=None):
    backups = complete_backups(config)
    return not backups or (time.time() if now is None else now) - backups[-1][0] >= config.interval


@contextlib.contextmanager
def exclusive(config):
    config.root.mkdir(parents=True, exist_ok=True, mode=0o700)
    with (config.root / ".backup.lock").open("a") as stream:
        try:
            fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise Busy("Drug backup že teče. Počakajte in ponovite ukaz.") from error
        try:
            yield
        finally:
            fcntl.flock(stream, fcntl.LOCK_UN)


@contextlib.contextmanager
def database_snapshot():
    # Lazy import keeps filesystem tests and status independent of PostgreSQL.
    import psycopg2
    connection = psycopg2.connect(application_name="proracuni-backup")
    try:
        connection.set_session(isolation_level="REPEATABLE READ", readonly=True)
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_export_snapshot()")
            snapshot_id = cursor.fetchone()[0]
            cursor.execute('SELECT "storageKey", "byteSize", sha256 FROM documents ORDER BY "storageKey"')
            documents = [dict(zip(("storage_key", "bytes", "sha256"), row)) for row in cursor.fetchall()]
        # pg_dump imports this exact snapshot; keep this transaction alive until done.
        yield snapshot_id, documents
    finally:
        connection.rollback()
        connection.close()


def document_path(root, storage_key):
    key = PurePosixPath(storage_key)
    if (not storage_key or key.is_absolute() or ".." in key.parts or "\\" in storage_key
            or str(key) != storage_key or key == PurePosixPath(".")):
        raise BackupError("Neveljavna pot shranjene datoteke.")
    candidate = root.joinpath(*key.parts)
    if not candidate.resolve().is_relative_to(root.resolve()) or candidate.is_symlink():
        raise BackupError("Shranjena datoteka je zunaj dovoljene mape.")
    return candidate


def archive_uploads(config, destination, documents):
    if not config.uploads.is_dir():
        raise BackupError("Mapa uploads ni dosegljiva. Preverite mount pravega okolja.")
    seen = set()
    with tarfile.open(destination, "w:gz", format=tarfile.PAX_FORMAT) as archive:
        for document in documents:
            key = document["storage_key"]
            if key in seen:
                raise BackupError("Podvojena pot dokumenta.")
            seen.add(key)
            path = document_path(config.uploads, key)
            checksum = hashlib.sha256()
            size = 0
            # A stable copy also handles deletion after open() and avoids TOCTOU hashing.
            with path.open("rb") as source, tempfile.SpooledTemporaryFile(max_size=4 * 1024 * 1024) as stable:
                for chunk in iter(lambda: source.read(1024 * 1024), b""):
                    stable.write(chunk)
                    checksum.update(chunk)
                    size += len(chunk)
                if size != document["bytes"] or checksum.hexdigest() != document["sha256"].strip():
                    raise BackupError("Datoteka se ne ujema s stanjem baze; kopija ni dokončana.")
                stable.seek(0)
                info = tarfile.TarInfo(key)
                info.size, info.mode, info.uid, info.gid = size, 0o644, 1001, 1001
                archive.addfile(info, stable)


def verify_directory(path, expected_environment=None, expected_database=None):
    value = json.loads((path / "manifest.json").read_text(encoding="utf-8"))
    if value["format_version"] != FORMAT_VERSION or value["name"] != path.name:
        raise BackupError("Neveljaven manifest kopije.")
    if expected_environment is not None and value["environment"] != expected_environment:
        raise BackupError("Kopija pripada drugemu okolju.")
    if expected_database is not None and value["database"] != expected_database:
        raise BackupError("Kopija pripada drugi bazi.")
    for name in ("database.dump", "uploads.tar.gz"):
        file_path = path / name
        if (file_path.is_symlink() or not file_path.is_file()
                or file_path.stat().st_size != value["files"][name]["bytes"]
                or digest(file_path) != value["files"][name]["sha256"]):
            raise BackupError(f"Kopija je poškodovana: {name}.")
    run_command(["pg_restore", "--list", str(path / "database.dump")])
    expected = {doc["storage_key"]: doc for doc in value["documents"]}
    if len(expected) != len(value["documents"]):
        raise BackupError("Podvojeni dokumenti v manifestu.")
    seen = set()
    with tarfile.open(path / "uploads.tar.gz", "r:gz") as archive:
        for member in archive:
            if not member.isfile() or member.name not in expected or member.name in seen:
                raise BackupError("Nepričakovana datoteka v arhivu uploads.")
            document_path(Path("/verification-root"), member.name)
            stream = archive.extractfile(member)
            checksum = hashlib.sha256()
            with stream:
                for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                    checksum.update(chunk)
            if member.size != expected[member.name]["bytes"] or checksum.hexdigest() != expected[member.name]["sha256"].strip():
                raise BackupError("Vsebina dokumenta se ne ujema z manifestom.")
            seen.add(member.name)
    if seen != set(expected):
        raise BackupError("V arhivu uploads manjkajo dokumenti.")
    return value


def prune(config):
    automatic = [item for item in complete_backups(config) if item[2]["kind"] == "auto"]
    for _, path, _ in automatic[:-config.keep]:
        shutil.rmtree(path)
        log(f"Odstranjena stara samodejna kopija: {path.name}")


def make_backup(config, kind="manual"):
    with exclusive(config):
        if kind == "auto" and not due(config):
            return None
        name = f"backup-{utc_now().strftime('%Y%m%dT%H%M%S%fZ')}-{kind}-{uuid.uuid4().hex[:8]}"
        staging = config.root / f".partial-{name}"
        final = config.root / name
        staging.mkdir(mode=0o700)
        log(f"Začetek kopije: {name}")
        try:
            with database_snapshot() as (snapshot_id, documents):
                run_command(["pg_dump", "--format=custom", "--no-owner", "--no-privileges",
                             "--lock-wait-timeout=30s", f"--snapshot={snapshot_id}",
                             f"--file={staging / 'database.dump'}"])
                archive_uploads(config, staging / "uploads.tar.gz", documents)
            run_command(["pg_restore", "--list", str(staging / "database.dump")])
            files = {}
            for filename in ("database.dump", "uploads.tar.gz"):
                path = staging / filename
                with path.open("rb") as stream:
                    os.fsync(stream.fileno())
                files[filename] = {"bytes": path.stat().st_size, "sha256": digest(path)}
            manifest = {
                "format_version": FORMAT_VERSION, "name": name, "kind": kind,
                "environment": config.environment, "database": config.database,
                "completed_at": iso_now(), "files": files, "documents": documents,
            }
            write_json(staging / "manifest.json", manifest)
            staging.rename(final)
        except BaseException:
            shutil.rmtree(staging, ignore_errors=True)
            raise
        # A completed directory is authoritative. Retention failure cannot undo it.
        log(f"Kopija uspešna: {final.name} ({len(documents)} datotek)")
        try:
            prune(config)
        except OSError as error:
            log(f"Opozorilo: čiščenje starih kopij ni uspelo ({type(error).__name__}).")
        return final


def backup_status(config):
    backups = complete_backups(config)
    return {
        "environment": config.environment, "database": config.database,
        "latest": backups[-1][1].name if backups else None,
        "completed_at": backups[-1][2]["completed_at"] if backups else None,
        "age_hours": round(max(0, time.time() - backups[-1][0]) / 3600, 2) if backups else None,
        "interval_hours": config.interval / 3600,
        "auto_copies": sum(item[2]["kind"] == "auto" for item in backups),
        "manual_copies": sum(item[2]["kind"] != "auto" for item in backups),
        "due": due(config),
    }


def daemon(config):
    def stop(_signum, _frame):
        global STOP
        STOP = True
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    log(f"Backup za {config.environment}: vsakih {config.interval / 3600:g} ur, hramba {config.keep} samodejnih kopij.")
    retry_at = 0
    while not STOP:
        if time.time() >= retry_at and due(config):
            try:
                make_backup(config, "auto")
                retry_at = 0
            except Exception as error:
                log(f"NAPAKA: {type(error).__name__}: {error}")
                retry_at = time.time() + 300
        # Check wall-clock time frequently: sleep/wake and reboots cannot reset the schedule.
        for _ in range(60):
            if STOP:
                break
            time.sleep(1)


def main():
    parser = argparse.ArgumentParser(description="ProRačuni varnostne kopije")
    parser.add_argument("command", choices=("daemon", "once", "status", "verify", "health"))
    parser.add_argument("name", nargs="?")
    parser.add_argument("--kind", choices=("manual", "pre-update"), default="manual")
    arguments = parser.parse_args()
    os.umask(0o077)
    try:
        config = Config()
        if arguments.command == "daemon":
            daemon(config)
        elif arguments.command == "once":
            make_backup(config, arguments.kind)
        elif arguments.command == "status":
            print(json.dumps(backup_status(config), ensure_ascii=False, indent=2))
        elif arguments.command == "health":
            backups = complete_backups(config)
            if not backups or time.time() - backups[-1][0] > config.interval + 2100:
                raise BackupError("Ni dovolj sveže uspešne kopije.")
        elif arguments.command == "verify":
            if arguments.name:
                if not NAME_PATTERN.fullmatch(arguments.name):
                    raise BackupError("Vnesite samo ime mape kopije.")
                path = config.root / arguments.name
                if path.is_symlink():
                    raise BackupError("Mapa kopije ne sme biti simbolna povezava.")
            else:
                backups = complete_backups(config)
                if not backups:
                    raise BackupError("Ni dokončane kopije za preverjanje.")
                path = backups[-1][1]
            verify_directory(path, config.environment, config.database)
            log(f"Preverjanje uspešno: {path.name}. To še ni preizkus obnove baze.")
        return 0
    except Busy as error:
        log(str(error))
        return 75
    except Exception as error:
        log(f"NAPAKA: {type(error).__name__}: {error}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
