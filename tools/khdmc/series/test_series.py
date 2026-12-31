"""Run with Python 3. Optionally pass a local KH2 00battle.bin to check the targets."""
import json
from pathlib import Path
from struct import unpack_from
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build import attack_patch, packages


def check_targets(path, attacks):
    data = Path(path).read_bytes()
    assert data[:4] == b"BAR\x01"
    count, = unpack_from("<I", data, 4)
    entries = [unpack_from("<I4sII", data, 16 + i * 16) for i in range(count)]
    [(kind, name, start, size)] = [entry for entry in entries if entry[1] == b"atkp"]
    version, rows = unpack_from("<II", data, start)
    assert kind == 2 and version == 6 and 8 + rows * 48 <= size <= len(data) - start
    pairs = [unpack_from("<HH", data, start + 8 + i * 48) for i in range(rows)]
    for key in attacks:
        assert pairs.count((0, int(key))) == 1, f"Missing or ambiguous attack {key}"


def test_styles():
    bundles = packages()
    for style, changes in json.loads(Path(__file__).with_name("attacks.json").read_text()).items():
        files = bundles["-KH2-" + style]
        assert b"STYLE" not in files["mod.yml"] and style.encode() in files["mod.yml"]
        assert files["attacks.yml"] == attack_patch(changes)
        assert all(name.endswith((".txt", ".yml", ".md")) for name in files)
    assert attack_patch({"10": {"Power": 256}}) == b"- Id: 10\n  SubId: 0\n  Power: 256\n"
    for bad in ({}, {"01": {"Power": 1}}, {"2": {}}, {"1": {"Id": 0}},
                {"3": {"Power": True}}, {"4": {"RevengeDamage": 256}}, {"5": {"Power": -1}}):
        try:
            attack_patch(bad)
        except ValueError:
            continue
        raise AssertionError(bad)


if __name__ == "__main__":
    test_styles()
    if len(sys.argv) > 1:
        for style in json.loads(Path(__file__).with_name("attacks.json").read_text()).values():
            check_targets(sys.argv[1], style)
    print("Series packages passed")
