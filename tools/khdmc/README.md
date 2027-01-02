# KHDMC Combat Tools

[Get the offline editors (2.7 MiB)][editors] · [Get the Lua scripts (247 KiB)][lua] · [Source and tests][source] · [All 1.72.0 files][release]

![A brass key, a compass and a wrench on a blue combat diagram at sunset](cover.webp)

## Choose an editor

Extract the [editors ZIP][editors] and open an HTML file in your desktop browser. You can use all three without Garry’s Mod.

| What you want to change | Open | First thing to try |
| --- | --- | --- |
| Fighter behavior and timing | `Battle Lab.html` | Pick **Flash deflect** in **Combos**. Move the incoming strike from frame 21 to 22 and watch the defense change. |
| KH2 Final Mix attacks and encounters | `KHDMC Combat Tools.html` | Select your compatible local PC mod folder. In **Combo chains**, open `examples/link-chain.json` and select the second press. Choose **Scan timing**. |
| Chain of Memories cards on GBA | `Chain of Memories.html` | Select a clean US B8CE game. Pick **Relay** and preview Kingdom Key values 1, 2 and 3 in the card editor. |

Save a project or recipe before closing the tab. Keep original files and saves separate from test builds. Share the recipe, script or patch with other modders.

## Try a combo in Lua

Extract the [Lua pack][lua]. From its folder, run these two commands with Lua 5.1 or newer. LuaJIT also works.

```sh
lua controller-demo.lua 21
lua controller-demo.lua 22
```

The number is the first frame the target comes within reach. With 21, the game accepts Square on frame 22. With 22, the first Square input misses and the next input succeeds on frame 23. Both runs finish with five hits and 108 damage. Remove the second Square input in a copy of `controller-demo.lua` and run the 22 case again. Without the retry it finishes with two hits and 34 damage.

## Play or install

- [Cards May Cry Action](https://github.com/dexedrne/Cards-May-Cry#play) gives Roxas and Sora direct attacks, dodges and magic on GBA and iPhone. Use its patch on a clean US game. The [classic card editor][cards] keeps deck combat. Start each patch from a separate clean copy.
- [KH2 attack styles, Days and Windows shortcuts](series/README.md) have separate installation steps and requirements.
- [Garry’s Mod installation](../../README.md#install) covers the KHDMC addon. Use the [optional bridge][bridge] to connect the editors to an existing installation.

[Full editor reference](README.txt) · [Combat examples](combat/) · [Battle Lab scripts](examples/) · [Build the editors](build.py) · [Credits](../../CREDITS.md)

[release]: https://github.com/dexedrne/KHDMC/releases/tag/khdmc-tools-v1.72.0
[editors]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0.zip
[lua]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Lua.zip
[source]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Source.zip
[cards]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Chain-GBA.zip
[bridge]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-GMod.zip
