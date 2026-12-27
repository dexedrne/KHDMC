import struct
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from import_fighter import bake_model


def model():
    start = 32 + 0x90
    data = bytearray(start + 544)
    struct.pack_into("<4sI8xH6xII", data, 0, b"BAR\x01", 1, 4, 32, 0x90 + 544)
    struct.pack_into("<I12xHHIII", data, start, 3, 1, 1, 384, 96, 1)
    struct.pack_into("<III", data, start + 48, 480, 512, 2)
    struct.pack_into("<I12xI", data, start + 484, 448, 0)
    data[start + 448:start + 452] = b"mesh"
    return bytes(data) + b"tail"


class BakeModelTest(unittest.TestCase):
    def test_close_header_gap(self):
        with tempfile.TemporaryDirectory() as work:
            source = Path(work) / "original.mdlx"
            source.write_bytes(model())
            path = bake_model(source, source.read_bytes(), work)
            self.assertEqual(source.read_bytes(), model())
            data = path.read_bytes()
            self.assertEqual(len(data), len(model()))
            self.assertEqual(data[-4:], b"tail")
            entry = data[32 + 0x90:]
            self.assertEqual(struct.unpack_from("<II", entry, 20), (352, 64))
            self.assertEqual(struct.unpack_from("<III", entry, 48), (448, 480, 2))
            self.assertEqual(struct.unpack_from("<I12xI", entry, 452), (416, 0))
            self.assertEqual(entry[416:420], b"mesh")
            self.assertEqual(bake_model(path, data, work), path)

    def test_reject_invalid_layout(self):
        with tempfile.TemporaryDirectory() as work:
            for field in (24, 48, 52, 484):
                data = bytearray(model())
                struct.pack_into("<I", data, 32 + 0x90 + field, 10000)
                with self.assertRaises(ValueError):
                    bake_model(None, data, work)
            self.assertFalse(list(Path(work).iterdir()))
