"""Build the standalone editors, optional bridge and complete tool sources offline."""
import argparse
import json
from hashlib import sha256
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
TOOLS = "tools/khdmc/"
LUA = "addon/kh2sora/lua/"
RELEASE = "KHDMC-Combat-Tools-1.72.0"
# Only these examples and bridge scripts belong in public downloads.
EXAMPLES = """
blast-radius comeback crossfire dash-to-blast deflect flash-counter flash-deflect
group-pull guard horizontal juggle kairi-break kairi-burst kairi-explosion
kairi-leap kairi-ring last-chance late-entry late-strike leap magnet pressure
punish reach rear-guard rebound reflect retarget ring-sweep riposte shockwave
short-dash slapshot slash slide-dash spacing spin surround timed upper waves
""".split()
BRIDGE = ["autorun/kh2sora_init.lua", "kh2sora/cl_cmenu.lua", "kh2sora/sh_move.lua",
          "kh2sora/sv_combat.lua"] + [
    "kh2sora/core/" + name + ".lua"
    for name in ("battle", "character", "combo", "damage", "loco", "loco_pack", "profiles", "setmenu")
]


def inline(html, scripts):
    for name, source in scripts.items():
        tag = f'<script src="{name}"></script>'.encode()
        if html.count(tag) != 1 or b"</script" in source.lower():
            raise ValueError(f"Cannot inline {name}")
        html = html.replace(tag, b"<script>\n" + source + b"\n</script>")
    if b"<script src=" in html:
        raise ValueError("Unexpected external script")
    return html


def packages():
    sources = {}

    def read(path):
        file = ROOT / path
        if file.resolve() != file or not file.is_file():
            raise ValueError(f"Expected a regular source file at {path}")
        sources[path] = file.read_bytes().replace(b"\r\n", b"\n")
        return sources[path]

    def tool(name):
        return read(TOOLS + name)

    common = {"LICENSE.txt": read("LICENSE"), "CREDITS.txt": read("CREDITS.md"),
              "README.txt": tool("README.txt")}
    bridge = {**common, **{"kh2sora/lua/" + name: read(LUA + name) for name in BRIDGE}}
    lab = {name: tool(name) for name in ("battle.js", "editor.js")}
    editor = {"../battle.js": lab["battle.js"]}
    for name in ("catalog.js", "combat.js", "editor.js"):
        editor[name] = tool("combat/" + name)
    chain = inline(tool("series/com.html"), {name: tool("series/" + name)
                                             for name in ("com.js", "com-editor.js")})
    tool("series/test_com.js")
    tool("series/Cards-May-Cry.txt")
    files = {
        "Chain of Memories.html": chain,
        **common,
        "Battle Lab.html": inline(tool("index.html"), lab).replace(
            b"combat/index.html", b"KHDMC Combat Tools.html"),
        "KHDMC Combat Tools.html": inline(tool("combat/index.html"), editor).replace(
            b"../index.html", b"Battle Lab.html").replace(b"../series/com.html", b"Chain of Memories.html"),
        "Combat-NOTICE.txt": tool("combat/NOTICE.txt"),
        "scripts/bake-combo.js": tool("combat/bake-combo.js"),
        "examples/balance-chain.json": tool("combat/balance-chain.json"),
        "examples/breakout-chain.json": tool("combat/breakout-chain.json"),
        "examples/breakout-tuning.json": tool("combat/breakout-tuning.json"),
        "examples/link-chain.json": tool("combat/link-chain.json"),
        "examples/blade-chain.json": tool("combat/blade-chain.json"),
        "examples/blade-tuning.json": tool("combat/blade-tuning.json"),
        "scripts/catalog.js": editor["catalog.js"],
        "scripts/combat.js": editor["combat.js"],
        "examples/combat-recipe.json": tool("combat/example.json"),
        "examples/style.json": tool("combat/style.json"),
        "examples/style-tuning.json": tool("combat/style-tuning.json"),
        "examples/pacing.json": tool("combat/pacing.json"),
        "examples/behavior.json": tool("combat/behavior.json"),
        "examples/special-routes.json": tool("combat/special-routes.json"),
        "examples/counter-tuning.json": tool("combat/counter-tuning.json"),
        "examples/reach-chain.json": tool("combat/reach-chain.json"),
        "examples/square-chain.json": tool("combat/square-chain.json"),
        "examples/leap-chain.json": tool("combat/leap-chain.json"),
        "examples/horizontal-chain.json": tool("combat/horizontal-chain.json"),
        "examples/retaliate-chain.json": tool("combat/retaliate-chain.json"),
        "examples/counter-chain.json": tool("combat/counter-chain.json"),
        "examples/air-chain.json": tool("combat/air-chain.json"),
        "examples/rapid-hits.json": tool("combat/rapid-hits.json"),
        "examples/thunder-damage.json": tool("combat/thunder-damage.json"),
        "examples/area-tuning.json": tool("combat/area-tuning.json"),
        "examples/fire.json": tool("combat/fire.json"),
        "examples/magnet.json": tool("combat/magnet.json"),
        "examples/reflect.json": tool("combat/reflect.json"),
        "examples/thunder.json": tool("combat/thunder.json"),
        "examples/quick-bolts.json": tool("combat/quick-bolts.json"),
        "examples/volley.json": tool("combat/volley.json"),
        "examples/homing.json": tool("combat/homing.json"),
        "examples/frost.json": tool("combat/frost.json"),
        "examples/mission-drive.json": tool("combat/mission-drive.json"),
        "examples/mission-odds.json": tool("combat/mission-odds.json"),
        "examples/drive.json": tool("combat/drive.json"),
        "examples/anti.json": tool("combat/anti.json"),
        "examples/drive-chain.json": tool("combat/drive-chain.json"),
        "examples/drive-tuning.json": tool("combat/drive-tuning.json"),
        "examples/last-stand.json": tool("combat/last-stand.json"),
        "examples/last-stand-tuning.json": tool("combat/last-stand-tuning.json"),
        "examples/recovery.json": tool("combat/recovery.json"),
        "examples/recovery-tuning.json": tool("combat/recovery-tuning.json"),
        "examples/launch.json": tool("combat/launch.json"),
        "examples/launch-tuning.json": tool("combat/launch-tuning.json"),
        "examples/flinch.json": tool("combat/flinch.json"),
        "examples/flinch-tuning.json": tool("combat/flinch-tuning.json"),
        "examples/crossfire.json": tool("combat/crossfire.json"),
        "examples/crossfire-tuning.json": tool("combat/crossfire-tuning.json"),
        "examples/late-hit.json": tool("combat/late-hit.json"),
        "examples/late-hit-tuning.json": tool("combat/late-hit-tuning.json"),
        "examples/sidestep.json": tool("combat/sidestep.json"),
        "examples/sidestep-tuning.json": tool("combat/sidestep-tuning.json"),
        "examples/mp.json": tool("combat/mp.json"),
        "examples/mp-tuning.json": tool("combat/mp-tuning.json"),
        "examples/rescue.json": tool("combat/rescue.json"),
        "examples/early-items.json": tool("combat/early-items.json"),
        "examples/cure.json": tool("combat/cure.json"),
        "examples/party-heal.json": tool("combat/party-heal.json"),
        "examples/casts.json": tool("combat/casts.json"),
        "examples/quick-charge.json": tool("combat/quick-charge.json"),
        "examples/survival.json": tool("combat/survival.json"),
        "examples/hit-limit.json": tool("combat/hit-limit.json"),
        "examples/level-chain.json": tool("combat/level-chain.json"),
        "examples/level-curve.json": tool("combat/level-curve.json"),
        "examples/boost-chain.json": tool("combat/boost-chain.json"),
        "examples/fire-finish.json": tool("combat/fire-finish.json"),
        "examples/damage-chain.json": tool("combat/damage-chain.json"),
        "examples/repeat-hits.json": tool("combat/repeat-hits.json"),
        "examples/ground-chain.json": tool("combat/ground-chain.json"),
        "examples/loadout.json": tool("combat/loadout.json"),
        "examples/priority.json": tool("combat/priority.json"),
        "examples/finisher-case.json": tool("combat/finisher-case.json"),
        "examples/attack.json": tool("combat/attack.json"),
        "examples/reach.json": tool("combat/reach.json"),
        "examples/timing.json": tool("combat/timing.json"),
        "examples/objects.json": tool("combat/objects.json"),
        "examples/movement.json": tool("combat/movement.json"),
        "examples/equipment.json": tool("combat/equipment.json"),
        "examples/keyblades.json": tool("combat/keyblades.json"),
    }
    for name in ("battle.js", "run.js", "duel.lua", "contacts.lua", "style-demo.lua", "combat-demo.lua", "mp-demo.lua", "survival-demo.lua"):
        files["scripts/" + name] = tool(name)
    for name in ("battle.lua", "profiles.lua"):
        files["scripts/" + name] = sources[LUA + "kh2sora/core/" + name]
    for name in EXAMPLES:
        path = "examples/" + name + ".battle"
        files[path] = tool(path)
    tool("build.py")
    for name in ("sorabake.csproj", "Program.cs"):
        files["scripts/sorabake/" + name] = read("builder/sorabuild/cs/sorabake/" + name)
    tool("controller-demo.lua")
    tool("combat/catalog.py")
    tool("combat/Keyblade-credits.txt")
    read("tests/test_combat_tools.js")
    read("tests/test_khdmc_tools.js")
    tool("series/test_days.lua")
    tool("series/test_series.py")
    guide = tool("series/README.md")
    extra = {"LICENSE.txt": common["LICENSE.txt"], "CREDITS.txt": common["CREDITS.txt"],
             "README.md": guide}
    days = {"mod.ini": tool("series/mod.ini"), "scripts/main.lua": tool("series/days.lua"), **extra}
    bundles = {"": files, "-GMod": bridge, "-Source": sources,
               "-Days": {"KHDMC/" + name: data for name, data in days.items()},
               "-Routes": {"KHDMC.ahk": tool("series/KHDMC.ahk"), **extra}}
    profiles = json.loads(tool("series/attacks.json"))
    if set(profiles) != {"Classic", "Roxas", "Friends"}:
        raise ValueError("Expected three KH2 combat styles")
    for style, attacks in profiles.items():
        bundles["-KH2-" + style] = {"mod.yml": tool("series/mod.yml").replace(b"STYLE", style.encode()),
                                   "attacks.yml": attack_patch(attacks), **extra}
    return bundles


def attack_patch(attacks):
    """Emit only the fields supported by the style presets, keyed by Id and SubId."""
    limits = {"Power": 65535, "DriveDrain": 255, "RevengeDamage": 255}
    if not isinstance(attacks, dict) or not attacks:
        raise ValueError("Missing attacks")
    lines = []
    for key, changes in attacks.items():
        if str(int(key)) != key or not 0 <= int(key) <= 65535 or not isinstance(changes, dict) or not changes:
            raise ValueError(f"Invalid attack {key}")
        lines.extend([f"- Id: {key}", "  SubId: 0"])
        for field, value in changes.items():
            if field not in limits or type(value) is not int or not 0 <= value <= limits[field]:
                raise ValueError(f"Invalid attack {key} field {field}")
            lines.append(f"  {field}: {value}")
    return ("\n".join(lines) + "\n").encode()



def modified_models(folder):
    with TemporaryDirectory() as tmp:
        archive = Path(tmp) / "models.zip"
        run(["node", ROOT / TOOLS / "combat/combat.js", folder,
             "--keyblades", "all", "modified", archive], check=True)
        with ZipFile(archive) as pack:
            assets = {name: pack.read(name) for name in pack.namelist()}
    assets["CREDITS.txt"] = (ROOT / TOOLS / "combat/Keyblade-credits.txt").read_bytes().replace(b"\r\n", b"\n")
    return assets


def lua_pack(folder, files, sources):
    scripts = {name.removeprefix("scripts/"): data for name, data in files.items()
               if name.endswith(".lua") or name.endswith(".txt")}
    editor = ROOT / TOOLS / "combat"
    with TemporaryDirectory() as tmp:
        for name in ("style", "drive", "mp", "last-stand"):
            mode = "mp" if name == "last-stand" else name
            output = Path(tmp) / (name + ".lua")
            case = [] if name == "style" else [editor / (name + ".json")]
            run(["node", editor / "combat.js", folder, "--" + mode + "-lua", *case, output,
                 editor / (name + "-tuning.json")], check=True)
            scripts[output.name] = output.read_bytes()
        if all((Path(folder) / "obj" / name).is_file() for name in ("P_EX100.mset", "W_EX010.mset")):
            for name, case, recipe in (("controller", "reach-chain", "special-routes"),
                                       ("breakout", "breakout-chain", "breakout-tuning")):
                output = Path(tmp) / (name + ".lua")
                run(["node", editor / "combat.js", folder, "--controller-lua", editor / (case + ".json"),
                     output, editor / (recipe + ".json")], check=True)
                scripts[output.name] = output.read_bytes()
            scripts["controller-demo.lua"] = sources[TOOLS + "controller-demo.lua"]
    return scripts


def build(output, models, lua=None, chain=None):
    if output.exists():
        raise SystemExit("Choose a new output directory.")
    bundles = packages()
    if lua:
        bundles["-Lua"] = lua_pack(lua, bundles[""], bundles["-Source"])
    if chain:
        with TemporaryDirectory() as tmp:
            folder = Path(tmp) / "patches"
            result = run(["node", ROOT / TOOLS / "series/com.js", chain, folder])
            if result.returncode:
                raise SystemExit("Could not build Chain of Memories patches.")
            pack = {name: bundles[""][name] for name in ("LICENSE.txt", "CREDITS.txt", "Chain of Memories.html")}
            pack["README.md"] = bundles["-Source"][TOOLS + "series/README.md"]
            pack["CMC.json"] = (folder / "CMC.json").read_bytes()
            for style in ("Classic", "Roxas", "Friends", "Relay", "CMC"):
                name = style + ".ips"
                pack[name] = (folder / name).read_bytes()
            bundles["-Chain-GBA"] = pack
            bundles["-CMC"] = {
                "CMC.ips": pack["CMC.ips"], "CMC.json": pack["CMC.json"],
                "Cards May Cry.html": pack["Chain of Memories.html"],
                "README.txt": bundles["-Source"][TOOLS + "series/Cards-May-Cry.txt"],
                "LICENSE.txt": pack["LICENSE.txt"], "CREDITS.txt": pack["CREDITS.txt"],
            }
    if models:
        bundles["-Keyblades"] = modified_models(models)
    output.mkdir(parents=True, exist_ok=False)
    sums = []
    for suffix, files in bundles.items():
        filename = "Cards-May-Cry-GBA-1.0.0.zip" if suffix == "-CMC" else RELEASE + suffix + ".zip"
        path = output / filename
        with ZipFile(path, "x") as archive:
            for name, contents in sorted(files.items()):
                # Use fixed timestamps and permissions for reproducible archives.
                entry = ZipInfo(name)
                entry.compress_type = ZIP_DEFLATED if suffix == "-Keyblades" else ZIP_STORED
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, contents)
        sums.append(sha256(path.read_bytes()).hexdigest() + "  " + path.name)
    (output / "SHA256SUMS.txt").write_bytes(("\n".join(sums) + "\n").encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New output directory")
    parser.add_argument("--keyblades", type=Path, help="Optional folder containing the modified Keyblade assets")
    parser.add_argument("--lua", type=Path, help="Build the Lua pack from a compatible folder with both system and battle tables")
    parser.add_argument("--chain", type=Path, help="Build the optional IPS pack from a clean US GBA copy")
    args = parser.parse_args()
    build(args.output, args.keyblades, args.lua, args.chain)
