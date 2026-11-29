"""Write a normalized ZIP from a prepared release staging directory."""

import argparse
from pathlib import Path, PurePosixPath
from shutil import copyfileobj
import stat
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def build_zip(source, output, prefix=""):
    if source.is_symlink() or not source.is_dir():
        raise ValueError(f"Ungültiges Paketverzeichnis: {source}")
    source = source.resolve()
    output = output.resolve()
    if source in output.parents:
        raise ValueError("Das ZIP muss außerhalb des Paketverzeichnisses liegen")
    prefix_path = PurePosixPath(prefix)
    if prefix_path.is_absolute() or ".." in prefix_path.parts or "\\" in prefix or ":" in prefix:
        raise ValueError("Ungültiger ZIP-Präfix")

    files = []
    for item in source.rglob("*"):
        if item.is_symlink():
            raise ValueError(f"Symbolischer Link im Paket: {item}")
        if item.is_dir():
            continue
        if not item.is_file():
            raise ValueError(f"Keine reguläre Paketdatei: {item}")
        name = (prefix_path / item.relative_to(source)).as_posix()
        if "\\" in name or ":" in name:
            raise ValueError(f"Nicht portabler ZIP-Pfad: {name}")
        files.append((name, item))
    if not files or len({name.casefold() for name, _ in files}) != len(files):
        raise ValueError("Paket leer oder ZIP-Pfade mehrdeutig")

    output.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=output.parent, suffix=".zip", delete=False) as scratch:
        temporary = Path(scratch.name)
    try:
        with ZipFile(temporary, "w") as archive:
            for name, item in sorted(files):
                member = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
                member.create_system = 3  # Unix permission bits, including on Windows builders.
                executable = item.suffix == ".command" or item.name.startswith("DaltonDashboardBridge-macos-")
                mode = 0o755 if executable else 0o644
                member.external_attr = (stat.S_IFREG | mode) << 16
                member.file_size = item.stat().st_size
                member.compress_type = ZIP_DEFLATED
                with item.open("rb") as data, archive.open(member, "w") as entry:
                    copyfileobj(data, entry, length=1024 * 1024)
        temporary.replace(output)
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--prefix", default="")
    args = parser.parse_args()
    build_zip(args.source, args.output, args.prefix)
