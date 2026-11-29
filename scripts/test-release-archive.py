"""Exercise the release writer with independent ZIP-reader assertions."""

import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile


class ReleaseArchiveTest(unittest.TestCase):
    def setUp(self):
        scratch = TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.root = Path(scratch.name)
        self.source = self.root / "staging"
        self.source.mkdir()
        self.output = self.root / "archive.zip"

    def build(self, prefix):
        script = Path(__file__).with_name("release-archive.py")
        return subprocess.run(
            [sys.executable, str(script), str(self.source), str(self.output), "--prefix", prefix],
            check=False, capture_output=True, text=True,
        )

    def test_sorted_bytes_and_permissions_are_reproducible(self):
        files = {
            "README - ZUERST LESEN.txt": b"Anleitung",
            "Installieren.command": b"#!/bin/bash\n",
            "DaltonDashboardBridge-macos-arm64": bytes(range(256)) * 4096,
        }
        for name, data in files.items():
            (self.source / name).write_bytes(data)
        result = self.build("bridge-player-macos/Dalton Dashboard Bridge")
        self.assertEqual(result.returncode, 0, result.stderr)
        original = self.output.read_bytes()
        with ZipFile(self.output) as archive:
            self.assertIsNone(archive.testzip())
            members = archive.infolist()
            self.assertEqual([member.filename for member in members], [
                f"bridge-player-macos/Dalton Dashboard Bridge/{name}" for name in sorted(files)
            ])
            for member in members:
                name = Path(member.filename).name
                self.assertEqual(archive.read(member), files[name])
                self.assertEqual(member.date_time, (1980, 1, 1, 0, 0, 0))
                self.assertEqual(member.create_system, 3)
                self.assertEqual((member.external_attr >> 16) & 0o777, 0o644 if name.startswith("README") else 0o755)

        for name, data in reversed(files.items()):
            path = self.source / name
            path.unlink()
            path.write_bytes(data)
            path.chmod(0o600)
            os.utime(path, (1_500_000_000, 1_500_000_000))
        result = self.build("bridge-player-macos/Dalton Dashboard Bridge")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.output.read_bytes(), original)

    def test_empty_source_and_parent_paths_are_rejected(self):
        self.assertNotEqual(self.build("").returncode, 0)
        self.assertFalse(self.output.exists())
        (self.source / "source.txt").write_bytes(b"Daten")
        self.assertNotEqual(self.build("../").returncode, 0)
        self.assertFalse(self.output.exists())

    @unittest.skipIf(os.name == "nt", "Symlink-Erstellung erfordert auf Windows ggf. erhöhte Rechte")
    def test_symbolic_link_is_rejected_without_replacing_previous_archive(self):
        (self.source / "source.txt").write_bytes(b"Daten")
        result = self.build("")
        self.assertEqual(result.returncode, 0, result.stderr)
        original = self.output.read_bytes()
        external = self.root / "external.txt"
        external.write_bytes(b"externe Datei")
        (self.source / "external-link.txt").symlink_to(external)
        self.assertNotEqual(self.build("").returncode, 0)
        self.assertEqual(self.output.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
