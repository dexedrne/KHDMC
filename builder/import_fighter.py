"""Build a private, standalone KHDMC model addon from a compatible local pack."""
import argparse
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gmod import compile as c, conposes, costumes, roxas, skel, skrp  # noqa: E402


def bake_model(model, data, work):
    """Close a gap left by unused group headers for the sequential mesh reader."""
    for kind, offset, size in conposes._bar(data, 0, len(data)):
        if kind == 4:
            break
    else:
        raise ValueError("missing model entry")
    start = offset + 0x90
    size -= 0x90
    if size < 32 or struct.unpack_from("<I", data, start)[0] != 3:
        raise ValueError("expected a skeletal model")
    n, _, bones, meta, count = struct.unpack_from("<HHIII", data, start + 16)
    first = (count + 1) * 32
    gap = meta - first
    if not gap:
        return model
    geometry = bones + n * 64
    if not count or gap < 0 or gap % 32 or bones != meta + 0x120 or geometry >= size:
        raise ValueError("unsupported model layout")

    # Only model-relative addresses move. Keep bone indices and the rest of the BAR intact.
    copy = bytearray(data)
    view = memoryview(copy)[start:start + size]
    struct.pack_into("<II", view, 20, bones - gap, first)
    for group in range(count):
        header = 48 + group * 32
        dma, indices, rows = struct.unpack_from("<III", view, header)
        if dma < geometry or dma + rows * 16 != indices or indices >= size:
            raise ValueError("invalid mesh packet table")
        struct.pack_into("<II", view, header, dma - gap, indices - gap)
        for pos in range(dma + 4, indices, 16):
            address, = struct.unpack_from("<I", view, pos)
            if address >= geometry:
                if address >= dma:
                    raise ValueError("invalid mesh packet address")
                struct.pack_into("<I", view, pos, address - gap)
    view[first:size - gap] = view[meta:]
    view[size - gap:] = bytes(gap)
    path = Path(work) / "fighter.mdlx"
    path.write_bytes(copy)
    return path


def prepare(args, key, looks, obj, tool):
    model = looks / key / "obj" / "P_EX100.mdlx"
    base = obj / "P_EX100.mdlx"
    paths = dict(MODEL=base, MSET=obj / "P_EX100.mset", KB_MDLX=obj / "W_EX010.mdlx", KB_MSET=obj / "W_EX010.mset")
    for path in (tool, model, *paths.values()):
        if not path.is_file():
            raise ValueError(f"missing file: {path}")
    parents, bind = roxas.read_bones(base.read_bytes())
    data = model.read_bytes()
    rig, _ = roxas.read_bones(data)
    n = c.N_BODY
    if len(parents) < n or rig[:n] != parents[:n]:
        raise ValueError(f"{key}: incompatible body skeleton")
    # Some packs append an unused bone. costumes.prepare rejects weights outside the body.
    model = bake_model(model, data, args.work)
    sk = skel.Skel(parents[:n], bind[:n, :3, 3], [])
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("SORABAKE_")}
    env.update({"SORABAKE_" + k: str(v) for k, v in paths.items()})
    env.update(SORABAKE_KH2=args.work, SORABAKE_KB_NOMESH="1", SORABAKE_MERGE="1", SORABAKE_KB_ID="1")
    pose, mesh = Path(args.work) / "idle.bin", Path(args.work) / "mesh.bin"
    subprocess.run([tool, "pose", pose, str(c.REF_SLOT)], cwd=args.work, env=env, check=True)
    ref = skrp.Pose(pose).slot(c.REF_SLOT)[c.REF_FRAME]
    env["SORABAKE_MODEL"] = str(model)
    subprocess.run([tool, "model", mesh], cwd=args.work, env=env, check=True)
    return costumes.prepare(args, key, {"sora": ref}, sk, fighter=mesh)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fighter", choices=("xion", "axel", "kairi"))
    for name in ("looks", "obj", "sorabake", "out"):
        parser.add_argument("--" + name, required=True, type=Path)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--game", type=Path, help="garrysmod directory containing gameinfo.txt")
    mode.add_argument("--prepare-only", action="store_true", help="write compiler inputs for inspection only")
    a = parser.parse_args()
    out = a.out.absolute()
    if os.path.lexists(out):
        parser.error(f"choose a new output directory: {out}")
    if a.game:
        game = a.game.resolve()
        bindir = game.parent / "bin"
        if (bindir / "win64" / "studiomdl.exe").is_file():
            bindir /= "win64"
        if not (game / "gameinfo.txt").is_file() or not (bindir / "studiomdl.exe").is_file():
            parser.error("gameinfo.txt or studiomdl.exe missing")
        if os.path.lexists(game / "models/kh2sora"):
            parser.error("compiler directory already in use: models/kh2sora")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        root = Path(tmp)
        work, addon = root / "work", root / "addon"
        work.mkdir()
        args = SimpleNamespace(bake=tmp, work=str(work), out=str(addon), scale=c.KH_CM_TO_UNITS)
        job = prepare(args, a.fighter, a.looks.resolve(), a.obj.resolve(), a.sorabake.resolve())
        if a.game:
            args.game, args.bin = str(game), str(bindir)
            failed = {}
            c.compile_jobs(args, [job], failed=failed)
            if failed:
                raise ValueError(str(failed[job["form"]]))
            for name, _ in job["models"]:
                for ext in (".mdl", ".vvd", ".dx90.vtx"):
                    if not (addon / "models/kh2sora" / (name + ext)).is_file():
                        raise ValueError(f"missing compiler output: {name}{ext}")
        else:
            (work / "fighter.mdlx").unlink(missing_ok=True)
            for path in work.glob("*.bin"):
                path.unlink()
            work.rename(addon / "sources")
        addon.rename(out)
    print(f"Private local files only. Do not distribute: {out}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(f"Import failed: {error}")
