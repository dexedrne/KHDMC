# KHDMC

[**KHDMC Combat Tools 1.72.0**](tools/khdmc/README.md) · [Offline editors (2.7 MiB)][editors] · [Lua scripts (247 KiB)][scripts] · [Garry’s Mod addon](#install)

![A golden key and drafting tools on a blueprint at sunset](tools/khdmc/cover.webp)

KHDMC includes standalone tools for combat modders and a Garry’s Mod fork of [GMODHearts 2.0.0](https://github.com/cristinathegamer056/GMODHearts/tree/v2.0.0). The editors run offline in a desktop browser.

| I want to… | Start here |
| --- | --- |
| Build or test a combo | [Choose an editor](tools/khdmc/README.md#choose-an-editor) or [run the Lua demo](tools/khdmc/README.md#try-a-combo-in-lua) |
| Play Chain of Memories with direct attacks and magic | [Cards May Cry Action for GBA and iPhone](https://github.com/dexedrne/Cards-May-Cry#play) |
| Edit cards, sleights and CP | [Classic GBA editor and patches][cards] · [Setup and settings](tools/khdmc/series/README.md#chain-of-memories-on-game-boy-advance) |
| Play as Roxas, Xion, Axel or Kairi in Garry’s Mod | [KHDMC 0.16.0](#install) · [Optional editor bridge][bridge] |
| Build tools or swap weapons | [Source and tests][source] · [Modified Keyblades][blades] |

[editors]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0.zip
[scripts]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Lua.zip
[cards]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Chain-GBA.zip
[bridge]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-GMod.zip
[source]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Source.zip
[blades]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.27.0/KHDMC-Combat-Tools-1.27.0-Keyblades.zip

## Combat Tools

**[Combat styles for the series](tools/khdmc/series/README.md)** — Choose a KH2 FM attack patch ([Classic][classic], [Roxas][roxas] or [Friends][friends]), install the [Days PC port mod][days] or map [Windows combat shortcuts][routes] for ten games. The shortcuts use moves you already have. They do not add movesets or party members.

[classic]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-KH2-Classic.zip
[roxas]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-KH2-Roxas.zip
[friends]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-KH2-Friends.zip
[days]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Days.zip
[routes]: https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Routes.zip

**KHDMC Combat Tools** — Open `KHDMC Combat Tools.html` and choose your compatible PC mod folder. Under **Encounters**, select a room to change spawn positions and delays or a mission to edit rewards and command parameters. You can also edit 13 battle tables, tune style ranks and choose harder enemy scripts. For battle tables alone, open `00battle.bin`.

**[Download the standalone Lua pack](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/KHDMC-Combat-Tools-1.72.0-Lua.zip)** — Extract it and run `lua combat-demo.lua axel 4`, then `lua combat-demo.lua axel 5`. The second contact earns the last 12 Drive points needed for Wisdom. The pack includes fighter profiles, contact scoring, Drive, style and MP scripts. It runs without game files.

**Balance revenge across attacks** — Open `examples/balance-chain.json` in **Combo chains** with a blank recipe. Under **Boss breakout**, choose **Balance rows** and **Preview revenge edit**. Reducing both gains from 8 to 3 lets the finisher land. The target loses 65 HP before escape, up from 17. Uncheck rows to keep their values fixed. [Try it from the command line](tools/khdmc/README.txt).

**Test a boss breakout** — In **Combo chains**, load `examples/breakout-chain.json` and the recipe `examples/breakout-tuning.json`. The boss can escape on frame 62, before the finisher at 71. Return to **Combo chains** and choose row 154 under **Boss breakout**. **Preview revenge edit** lowers the gain from 24 to 23. The boss now loses 65 HP before escape, up from 31. [Download the standalone Lua example](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/breakout.lua).

**Tune a combo link** — Open `examples/link-chain.json` in **Combo chains** with a blank recipe. Select the second press and choose **Scan timing**. Only frame 22 keeps the finisher at 48. Select **Preview earlier link** and apply it. Frames 18 through 22 now pass, and the original input at 18 deals 65 damage across the combo, up from 31. [Try the same scan in Lua](tools/khdmc/README.txt).

**Find out why a swing missed** — Run [the local pose builder](tools/khdmc/README.txt) with your mod and OpenKH files. In **Combo chains**, open `examples/blade-chain.json` with a blank recipe. Under **Blade contact**, enter frame 23 and choose **Preview radius**. Increasing just hitbox 7 from 60 to 82 cm catches the moving target. Review the three hits and 65 damage, then apply or cancel. Export local frame data with **Save blade CSV**.

**Try a combo controller** — In the Lua pack, run `lua controller-demo.lua 21` and then `lua controller-demo.lua 22`. The target arrives one frame later, making the first Square press miss. Load `examples/reach-chain.json` and `examples/special-routes.json` in **Combo chains**, change **Reach** and choose **Export controller** to create your own. [Download the standalone controller](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/controller.lua).

**Build a counter or Square combo** — In **Combo chains**, open `examples/square-chain.json` with `examples/special-routes.json`. Square fails at frame 21 and links at 22. Select a press to edit its route, or export the whole timeline to Lua. [Try the Square script](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/square.lua) · [Counterguard](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/counter.lua) · [Retaliating Slash](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/retaliate.lua)

**Recover in midair** — [Download recovery.lua](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/recovery.lua) or load `examples/recovery.json` and `examples/recovery-tuning.json` in **Magic & MP**. Try the jump one frame earlier, steer it sideways and see when you can use a potion. **Movement → Aerial Recovery** edits the delay, height and speed for each player row.

**Tune a launch** — In **Magic & MP**, open `examples/launch.json` and the recipe `examples/launch-tuning.json`. Scrub the two arcs or jump to **Land** and **Ready**. The shorter flight frees the target on frame 107, just in time to use a Potion. Use **Save path CSV** for frame data or [download the Lua replay](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/launch.lua).

**Test overlapping attacks** — In **Magic & MP**, load `examples/crossfire.json` and the recipe `examples/crossfire-tuning.json`. Two attacks share a combo group and land together. Compare the original 92 HP finish with the edited 17 HP finish. Choose **Solo** to isolate one range or click **Combo** to edit the group. [Download the standalone Lua replay](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/crossfire.lua).

**Test a dodge or a late Guard** — In **Magic & MP**, open `examples/sidestep.json` as a test and `examples/sidestep-tuning.json` as a recipe. Scrub the attack in **Enemy hit window**. Shrinking its radius by 20 cm moves the first contact from frame 6 to frame 8, just in time to block and finish the Potion. [Try the standalone Lua replay](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/sidestep.lua).

**Survive an enemy combo** — Run `lua survival-demo.lua open`, then `lua survival-demo.lua guard`. Guarding the second attack leaves enough HP for Second Chance to save you on frame 120. In **Magic & MP**, open `examples/last-stand.json` and the recipe `examples/last-stand-tuning.json`. Change the armor order, attack ID or Guard setting, then **Export Lua MP**. [Download the example combat script](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/last-stand.lua).

**Try the potion timing demo** — Run `lua mp-demo.lua 17` and `lua mp-demo.lua 18`. The earlier hit cancels a Mega-Potion. One frame later, the party gets the heal. In **Magic & MP**, open `examples/mp.json` as a test and `examples/mp-tuning.json` as a recipe. Choose **Export Lua MP** to save your spell, recovery and item rules with a replay. [Download the example module](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/mp.lua).

**Test mission odds** — In **Drive**, open `examples/mission-drive.json` with `00battle.bin`, `03system.bin` and `msn/us/BB04_MS201.bar` loaded. The same roll of 48 triggers Anti at 50% and keeps Valor at 25% after loading `examples/mission-odds.json`. Use **Export Lua gauge** to save the edited rules and replay. [Download the example gauge](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/drive.lua).

**Build a style meter** — [Download the example Lua meter](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.72.0/style.lua) or make your own. In **Style & EXP**, load `examples/style-tuning.json` as a recipe and `examples/style.json` as a test. Tune awards, decay and rank recovery. **Export Lua meter** gives you a standalone `style.lua` for your own combat scripts. The replay and Lua export work without game files.

**Tune enemy timing** — Open `examples/pacing.json` and choose **Enemy scripts**. Search for `1107`, expand **script checks** and choose **Edit timing**. The example shortens the regular idle range from 15–45 to 8–23 and raises the harder wait from 2 to 6. Use **Preview timing** to scale an action across filtered files. Recipes and timing spreadsheets work offline without game files.

**Test Drive gain** — Open a compatible folder with `00battle.bin` and `03system.bin`. In **Drive**, open `examples/drive.json` as a test and `examples/drive-tuning.json` as a recipe. Compare the same attack before and after the edit. It now fills the third bar and lets Wisdom start on frame 1. To test your own combo, choose **Test Drive gain** in the **Combo chains** hit timeline.

**Time recovery items** — Choose a compatible folder with `00battle.bin`, `03system.bin` and `obj/P_EX100.mset`. In **Magic & MP**, open `examples/rescue.json` as a test. Load `examples/early-items.json` as a recipe. The Mega-Potion now spends before the hit on frame 55. The Mega-Ether ends recharge in time to cast Fire on frame 132. Select **Spend** to edit the motion trigger.

**Test party healing** — Open a compatible folder with `00battle.bin` and `03system.bin`. In **Magic & MP**, open `examples/cure.json` as a test. Load `examples/party-heal.json` as a recipe. A wider Cure reaches the first ally, and spending 20 MP lets the caster heal again on frame 90. Compare all three HP totals and select a power or radius to tune it.

**Replay Fire, Magnet and Reflect** — Choose a compatible folder with `00battle.bin` and `03system.bin`. Load `examples/area-tuning.json` with **Open recipe**. In **Spell volleys**, use **Open test** to try `examples/magnet.json`. The wider pull catches the target and brings it into the core for four extra hits. Try `fire.json` and `reflect.json` from the same folder to compare a moving cast and a four-block counter.

**Test spell damage** — In **Spell volleys**, open `examples/thunder-damage.json` with a compatible folder containing `00battle.bin` and `03system.bin`. Load `examples/quick-bolts.json` as a recipe. The original cast leaves 3 HP. The edited cast defeats the enemy on frame 25. Compare levels 1–99 or all 230 enemy rows, then export the results to CSV.

**Compare Thunder spreads** — Choose a compatible folder with `00battle.bin` and `03system.bin`. In **Spell volleys**, open `examples/thunder.json` as a test and `examples/quick-bolts.json` as a recipe. Select **Compare 128 spreads**. Shortening the delay helps 22 casts and hurts four in this sample. Replay a gain or loss, then choose a bolt to inspect its timing.

**Replay Blizzard volleys** — Load a compatible folder with `00battle.bin` and `03system.bin`. In **Spell volleys**, open `examples/volley.json` as a test, then load `examples/homing.json` as a recipe. Wisdom’s finisher goes from three hits to five against the moving target. Select a frame to see contact or a power value to edit the attack.

**Tune spell effects** — Open `03system.bin`, load `examples/frost.json` and choose **Spell tuning → Blizzard**. On `magi/0`, expand **Test a target** and move to frame 20. Compare the original and edited shot at 1,400 cm. Copy one spell between levels or forms and follow cast triggers with player motions loaded.

**Edit spells and test MP** — Open `examples/casts.json` in **Magic & MP**. Load `examples/quick-charge.json` as a recipe to see how cheaper Fire, MP Rage and MP Haste change which casts succeed. Preview a cost across every spell level and world. Select an edited result with player motions loaded to try the same loadout and charge state in **Combo chains**.

**Test incoming damage** — Open `examples/survival.json` in **Incoming damage**. The player gets knocked out on hit 12. Load `examples/hit-limit.json` as a recipe to lower the level 99 attack cap and survive with 1 HP. Select a hit to edit its power, change the armor order or try a different difficulty. Save expected HP after each attack to catch balance changes.

**Balance enemy levels** — In **Combo chains**, open `examples/level-chain.json` and load `examples/level-curve.json`. See where a combo starts or stops knocking out an enemy, then filter to changed results. Compare all 99 levels or all 230 enemy rows. Edit HP scaling, Strength and Defense in **Battle tables → Enemy levels**.

**Tune ability boosts** — Open `examples/boost-chain.json` in **Combo chains** and load `examples/fire-finish.json`. Expand **Damage per hit** to see how Critical difficulty, Fire Boost and Combo Boost take the finisher from 34 to 84 damage. Choose **Edit boost values** to change the bonuses across your mod. Enable **MP Charge** to see Berserk Charge switch the combo to normal attacks.

**Compare damage** — In **Combo chains**, open `examples/damage-chain.json` and load `examples/attack.json`. The same five hits go from 29 to 35 base damage against enemy row 48. Change either level, click a hit’s damage to edit the enemy’s weakness or save a damage test for the command line.

**Preview repeat hits** — In **Combo chains**, open `examples/repeat-hits.json` with both `obj/P_EX100.mset` and `obj/W_EX010.mset` in your source folder. Load `examples/attack.json` to check five hits totaling 180 raw power. Try `examples/rapid-hits.json` to compare eight lighter hits totaling 150. The preview assumes a target stays within reach.

**Test a combo chain** — Load a folder with `00battle.bin`, `03system.bin` and `obj/P_EX100.mset`. In **Combo chains**, open `examples/ground-chain.json`. Use **Open recipe** for `examples/loadout.json`. Select frame 48 to see which finisher changed. Save your expected motions and rerun the test offline with `--chain`.

**Edit a loadout** — Choose a folder with `00battle.bin` and `03system.bin`. Open `examples/loadout.json` and select **Abilities**. Item 265 now costs 2 AP and starts equipped in player row 0. Choose **Test equipped stats** to try the finisher. Include `msg/us/sys.bar` for local ability names.

**Test combo priority** — Open `00battle.bin` and choose **Combo routes**. Use **Open case** for `examples/finisher-case.json` and **Open recipe** for `examples/priority.json`. Compare the original and edited selections, then change distance, lock or equipped stats. Preview a move, swap or partial copy before applying it. The preview assumes an accepted attack input and available motions.

**Trace and edit attacks** — Choose a folder with `00battle.bin` and `obj`. In **Attack links**, search for `1882` to see its battle rows and hit windows. Open `examples/attack.json` to boost both Power values by 20% and redirect one weapon hit to that ID. Follow the links to edit reactions, timing or base combo routes. Power edits affect every use of the selected rows.

**Adjust hitboxes and weapon reach** — Choose **Open .mdlx** and select `obj/W_EX010_30.mdlx` from the modified Keyblades pack. Open `examples/reach.json` and find row `4` in **Hitboxes**. Compare the original and edited radius, move individual shapes or preview a percentage change across an entire attack group. With a full mod folder, follow links between hit windows and matching attack shapes.

**Edit motion timing** — Choose **Open .mset**, select your local `obj/P_EX100.mset` and open `examples/timing.json`. In **Motion scripts**, search for slot `724` to see the Air1 combo window move four frames earlier. Scrub the timeline, shift a group of triggers or export a CSV. Edits affect every slot sharing that trigger block.

**Copy or swap object settings** — Open `00objentry.bin` and try `examples/objects.json`. In **Objects**, search by model, animation or ID. Preview a model change or exchange two loadouts in one undo step. Choose the full mod folder to follow movement and room links. Changes affect every use of that object. Check rig and script compatibility in game.

**Tune movement** — Open `03system.bin` and try `examples/movement.json`. Under **Movement**, edit running, jumping, Quick Run, Glide and Dodge Roll. Preview a copy from one growth level to another. Choose a folder containing both `03system.bin` and `00objentry.bin` to see which model IDs share each party movement row.

**Tune equipment and commands** — Open your compatible `03system.bin` and try `examples/equipment.json`. Under **Equipment & commands**, search for Star Seeker, copy an ability from another Keyblade and apply the row. Linked items show which equipment shares those stats. Command changes such as cost or range affect every use. Export a CSV to edit several rows at once.

**Edit a single behavior** — Try `examples/behavior.json`. Under **Enemy scripts**, expand **script checks** to force the regular or harder behavior for an individual action on every difficulty. Choose **Follow file setting** to remove the override.

**Swap Keyblades** — Extract the [modified pack](https://github.com/dexedrne/KHDMC/releases/download/khdmc-tools-v1.27.0/KHDMC-Combat-Tools-1.27.0-Keyblades.zip) and choose its folder. Open `examples/keyblades.json` and click **Build local ZIP** to exchange two appearances. To make your own recipe, choose an appearance and destination under **Keyblades**, preview the files and apply. Swaps keep the destination’s collision data and behavior scripts. Reuse the 1.27 pack if you have it.

**Build from source** — Run `python3 tools/khdmc/build.py dist` in the extracted source or repository. The MIT-licensed tools build offline with Python 3.10 or newer. The optional model pack stays separate. See the [guide](tools/khdmc/README.txt) for tests and the asset build.

**Find enemy scripts by room** — Choose a folder containing `ard`. In **Enemy scripts**, filter by room or exact object ID. Expand the spawn count and click a room to open its matching rows. From a supported spawn, choose **View enemy scripts** to go back.

**Preview a selection** — Choose **Preview filtered** to see which rooms and spawn rows you would add, including matches outside the room filter. Shared object IDs count once per row. Choose **Apply selection** to add the scripts in one undo step or **Close** to leave the recipe unchanged. A script change applies everywhere the file is used.

**Edit matching spawns** — In **Encounters**, choose a spawn, set a field such as Delay or Level and choose **Preview spawn edits**. The editor matches the current object ID in that room. You can narrow the scope to one group or expand it to all verified rooms. Review each change, then apply or undo the whole batch in one step.

**Time a wave** — Choose **Shift delays** to move matching spawns earlier or later while keeping their spacing. Choose **Stagger waves** to set the first delay, gap and spawns per wave. Each group starts its own sequence. Preview the counts at each delay before applying.

**Edit a spreadsheet** — Export a battle table or open **Encounters** and choose **Room spawns**, **Mission settings** or **Mission commands**. Each encounter sheet covers all verified archives in your folder. Edit the numbers, keep the `Row` keys and `NA` cells intact and click **Import CSV** to preview the changes. Keep spreadsheets private because they contain game data. Share the JSON recipe.

**Undo and redo** — The combat editor keeps the last 50 recipe changes in the current tab. A whole CSV import or recipe merge takes one step. Save the recipe before reloading or closing the editor.

**Recover a lost recipe** — Choose the untouched source folder, click **Recover recipe** and select the `installed` folder from an extracted local build. The editor checks that it can reproduce every changed file byte for byte. Review the results and save the JSON.

Try `examples/combat-recipe.json` or use **Compare edited file** to import existing battle edits. **Merge recipe** combines separate changes. If two recipes set the same field differently, choose the current or incoming value for each conflict and click **Apply merge**. Share the JSON and keep the generated OpenKH ZIP private because it contains game data. The [combat guide](tools/khdmc/README.txt) covers supported files, local builds and command-line tools. Credit to the original mod team and the OpenKH contributors.

**Battle Lab** — Open `Battle Lab.html`. Under **Combos**, try **Flash deflect**. Move the incoming strike from frame 21 to 22. The swing gives way to Reflect. Choose **Flash counter** to practice the counterattack, or **Slapshot** for a quick close-range opener. Change the fighter or buffer and select the preset again to rebuild its timing. **Defense** has counter drills, **Recovery** covers knockback and **Encounters** has group fights and waves. Select **All** to browse every preset.

Battle Lab opens projects from 1.0 through 1.47. Export Lua to use your fighter settings with KHDMC 0.16.0. The [optional bridge](tools/khdmc/README.txt) upgrades 0.3.0 through 0.15.0. Timed enemy patterns and multi-target scripts run in the standalone editor and command-line runner.

## Combat preview

- **Roxas** can chain a second finisher after landing the first.
- **Xion** strikes twice on the middle swing. The target has to stay in reach for both contacts.
- **Axel** opens with two contacts and gets 18% more reach on basic swings. His tuning is experimental.
- **Kairi** goes straight from the opener to a two-hit finisher on the ground or in the air. Stay close for both hits.

Choose **Character** in GMODHearts settings or use `kh2sora_character` with `sora`, `roxas`, `xion`, `axel` or `kairi`. Highlight a fighter to see their play style and local model status. You can pick any combat profile. If you change fighters during an attack, your last choice takes effect after the string ends.

**Slapshot and Flash Step in 0.16.0** — Equip both with the Keyblade. Enable air combos, stage A abilities and lock-on. Lock on to a single enemy and press Attack on the ground. Up close, Slapshot links on frames 15–55 after contact. At medium range, Flash Step can hit twice and links on frames 30–59. With the default buffer, queue Attack from frame 9 or 24 respectively. Equip Slide Dash too for longer distances.

**Flash Step into Counterguard** — Enable Guard and stage C abilities and equip Counterguard. A basic frontal strike on frames 17–21 deflects while the swing continues. On frames 22–29 you enter Reflect. Tap Attack when **Counter** appears or queue from Reflect frame 34 with the default buffer.

**Slide Dash** — Equip Slide Dash and the Keyblade. Enable air combos and stage A abilities. Lock on or face a distant enemy and press Attack on the ground. After contact, tap Attack on frames 24–55 or queue from frame 18 with the default buffer. Axel can hit twice on the way in. Kairi goes straight to her finisher. Leave room to stop near ledges.

**Vicinity Break** — Equip Vicinity Break and the Keyblade. Enable air combos, stage B abilities and Guard. Open a ground combo with a nearby enemy behind you and off to one side. The swing deflects basic strikes on frames 14–31 and can hit from frame 20. After contact, tap Attack on frames 32–61, or queue from frame 26 with the default buffer. Kairi goes straight to her finisher.

**Explosion** — Equip Explosion and the Keyblade. Enable air combos and stage B abilities. Press Attack for the first ground finisher after Link, or after the opener with Kairi. With Guard Break also equipped, a nearby enemy to the side favors Explosion and a lone enemy ahead favors Guard Break. The blast pulses every eight frames from first contact through frame 56, then detonates at 57. With Roxas, tap Attack again after contact on frames 60–71, or queue from frame 54 with the default buffer.

**Guard Break** — Equip Guard Break and the Keyblade. Enable air combos, stage A abilities and Guard. Face a single enemy and press Attack for the first ground finisher after Link, or after the opener with Kairi. Guard Break deflects basic strikes on frames 5–41 and can connect from frame 28. Nearby enemies to the side can trigger the usual sweeping finisher. With Roxas, tap Attack again after contact on frames 48–59, or queue from frame 42 with the default buffer.

**Magnet Burst** — Equip Magnet Burst and the Keyblade with stage C abilities and air combos enabled. Land an air link, or just the air opener with Kairi. Press Attack for the first finisher with an enemy to the side or a distant enemy locked on. Against a single enemy close ahead, you keep the usual finisher. With Roxas, tap Attack again on **Buffer** after contact to queue the second finisher. The default buffer opens at frame 64 and the link runs from 70 through 85.

**Finishing Leap** — Equip Finishing Leap and the Keyblade with stage C abilities and air combos enabled. Land the ground link, or just the opener with Kairi. When **Finish** appears, hold a direction and tap Shift or Square. After the shockwave connects, tap Attack on **Air**. With the default buffer you can tap from leap frame 58 for a fresh air opener at 64. **Queued** confirms the tap. The queue clears if you lose the Keyblade or get too close to the floor.

**Upper Slash and Horizontal Slash** — Equip the Keyblade and the corresponding ability with air combos and stage C abilities enabled. Unequip Finishing Leap for the ground drill. Land an opener and wait for **Link** or **Finish**. On the ground, hold a direction and press Shift or Square for Upper Slash. Neutral input still guards with Guard cancel enabled. In the air, press Shift or Square for Horizontal Slash. After contact, tap Attack on **Buffer** or **Finish**. With a six-frame buffer, queue from frame 38 on the ground or 33 in the air. Both moves use the fighter’s Link contact power, including Xion’s second hit.

**Retaliating Slash** — Equip Retaliating Slash and the Keyblade with stage C abilities and air combos enabled. While flying back, press Shift or Square on **Slash** from frame 16. If you see **Jump/Slash**, Jump still gives Aerial Recovery. After the spin connects, tap Attack on frames 22–35 for a quick link, or wait for the downward hit and link on frames 44–71. With the default buffer you can queue on frame 16 or 38 of the slash. Kairi goes straight to her finisher. You need enough height to stay airborne.

**Aerial Recovery** — Equip Aerial Recovery and the Keyblade with air combos enabled. After a hit sends you flying, tap Jump when **Jump** appears. With the default six-frame buffer, a tap from frame 10 starts recovery on frame 16 if you’re still airborne. The clock resets. Tap Attack on **Buffer** from recovery frame 18 or **Air** from frame 24. **Queued** confirms an early tap. Landing or another knockback clears it.

**Counterguard** — Equip Counterguard and the Keyblade. Keep Guard, air combos and the stage C abilities enabled. Block a frontal melee hit, then tap Attack when **Counter** appears. With a six-frame buffer you can tap from Reflect frame 34. The counter starts at frame 40. Land it, then tap again from Counterguard frame 28 to link at 34. Kairi goes straight to her finisher. Tune Counterguard power per fighter in Tools.

**Attack cues** — Watch the command menu after a hit. **Buffer** means you can queue Attack early. Tap on **Link** for a follow-up or **Finish** for a finisher. **Queued** means your early tap is waiting for the link frame. A queued combo link still needs contact or Combo Master.

**Linking attacks** — Keep air combos enabled. With Roxas, Xion, Axel or Kairi, equip the Keyblade and tap Attack up to six motion frames early (about 100 ms) for a ground or air follow-up. One tap queues one swing. The usual hit check still applies, including Combo Master. With Roxas, tap again as the first finisher lands to chain the second. Sora and Drive Forms keep their usual timing.

**Guard cancels** — With the Keyblade, air combos and Guard enabled, land a basic ground swing. Release movement and tap Shift or Square when **Buffer** changes to **Link** or **Finish**. Guard starts immediately and can reflect a frontal melee hit on Guard frames 6–36. This works before a finisher, never during one. Older profiles keep Guard cancels off until you enable them in Tools and export again.

**Jump cancels** — Land a basic ground swing with one of those four fighters. When you could link the next attack, press Jump instead. Tap Attack after takeoff to start a fresh air combo. A miss or a finisher won’t let you jump early.

Basic duel contacts use Arena scoring before the server HP multiplier. A complete four-contact ground string scores 35 for Roxas or 24 for Xion. Kairi scores 23 for three contacts.

**Models** — Setup builds Roxas. Xion, Axel and Kairi use Sora’s model until you [import a compatible local pack](#local-model-packs). They keep the base animations, voice and weapons. Your saved costume stays available when you switch back to Sora or Roxas.

[Download KHDMC 0.16.0](https://github.com/dexedrne/KHDMC/releases/download/khdmc-v0.16.0/KHDMC-0.16.0.zip) · [Installation](#install)

<p align="center">
<a href="#install">Install</a> &nbsp;·&nbsp;
<a href="#controls">Controls</a> &nbsp;·&nbsp;
<a href="#multiplayer">Multiplayer</a> &nbsp;·&nbsp;
<a href="docs/PLAYER_GUIDE.md">Player guide</a> &nbsp;·&nbsp;
<a href="#troubleshooting">Help</a>
</p>

<p align="center"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/30d94c9ee08deadea8a6e4f9a4a6ad9aabf02dc5/frontpage/200-sephiroth.jpg" alt="Sephiroth with his long sword and one wing in The Dark Depths, the ruined castle behind him, Roxas and Sora in front of him" width="100%"></p>

<p align="center"><b>New in 2.0.0:</b> Sephiroth in The Dark Depths, four Heartless and Nobodies for any map, a difficulty for bosses and for enemies, and new attacks
for the Drive Forms. <b>You already have GMODHearts? Run Setup again.</b></p>

<p align="center"><b>Twilight Town.</b> Walk through the whole town at sunset, from the Sandlot to the Old Mansion and the Mysterious Tower, alone or
with friends. It is a map of its own, built from your own Kingdom Hearts II.</p>

<p align="center"><b>Also there:</b> a skateboard for every map, four costumes for Sora, and names over other players.</p>

<p align="center"><b>Three bosses.</b> Fight Sephiroth, Data Axel or Data Roxas in their own places from Kingdom Hearts II, alone or with up to seven friends.</p>

GMODHearts aims to play exactly like the original: speeds, timings, combos, reach and reactions are read from the game's own data or
measured in the game.

**No game files come with this project.** Setup builds the models, textures, animations, sounds and data tables on your PC from
**your own** copy of Kingdom Hearts II Final Mix. Nothing in this repository or its releases is taken from the game, except what the
pictures on this page show.

> **Flashing lights:** the fight against Sephiroth turns the whole screen white many times, and the fight against Data Axel fills the whole picture
> with bright, flickering fire and sometimes turns white too. **Brightness of the light effects** (GMODHearts settings > **Screen and controls**) makes only part of it softer.
> **If you are sensitive to flashing lights, please leave these fights out.**

## What it adds

### New in 2.0.0

<table>
<tr>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/30d94c9ee08deadea8a6e4f9a4a6ad9aabf02dc5/frontpage/200-roxas-against-him.jpg" alt="Sephiroth strikes Roxas, black feathers all around them"><br><b>Sephiroth</b><br>Fight him in The Dark Depths, alone or with up to seven friends.</td>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/30d94c9ee08deadea8a6e4f9a4a6ad9aabf02dc5/frontpage/200-block.jpg" alt="The big green sign on Sephiroth and the command Block in Sora's menu"><br><b>Block his Flash</b><br>Press Block the moment the green sign appears.</td>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/30d94c9ee08deadea8a6e4f9a4a6ad9aabf02dc5/frontpage/200-neoshadows.jpg" alt="Sora fights Neoshadows in the Sandlot of Twilight Town"><br><b>Heartless and Nobodies</b><br>Shadow, Soldier, Neoshadow and Dusk. The host can let them into Twilight Town too.</td>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/30d94c9ee08deadea8a6e4f9a4a6ad9aabf02dc5/frontpage/200-fort.jpg" alt="Roxas inside a fort of tall props, with Shadows outside"><br><b>Build a fort</b><br>Props stop them, if you leave no big gaps.</td>
</tr>
</table>

### Sharper pictures, new clothes and Curaga

<table>
<tr>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f1ef0a03d3ce1cd18ef3d68891a3ed631fe5e2ba/frontpage/150-sora-face.jpg" alt="Sora's face twice, from the PC game: softer in 1.4.1 on the left, sharper in 1.9.0 on the right"><br><b>Sora's face, before and after</b><br>With the PC game his face, hair and clothes are sharper.</td>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f1ef0a03d3ce1cd18ef3d68891a3ed631fe5e2ba/frontpage/150-sharp-roxas.jpg" alt="Roxas on Sunset Hill with his Keyblade, made from the PC game"><br><b>Sharper Roxas</b><br>His hair and clothes are sharper too, with the PC game.</td>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f1ef0a03d3ce1cd18ef3d68891a3ed631fe5e2ba/frontpage/150-anti-clothes.jpg" alt="Roxas and Sora in Anti Form's dark clothes with glowing yellow eyes"><br><b>A Drive Form's clothes</b><br>Wear them all the time, as here Anti Form's.</td>
<td width="25%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f1ef0a03d3ce1cd18ef3d68891a3ed631fe5e2ba/frontpage/150-curaga.jpg" alt="Sora casts Curaga in the Sandlot, and its light is on the three friends around him too"><br><b>Curaga for everyone</b><br>It heals you and everyone around you completely.</td>
</tr>
</table>

### Twilight Town

<table>
<tr>
<td width="20%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f56d7e4c1351c963599ac4d71064c7eef0d03d68/frontpage/town-station-plaza.jpg" alt="Three Soras, two of them in costumes, and Roxas in front of the station of Twilight Town, with names over their heads"><br><b>Station Plaza</b><br>Meet your friends in front of the station.</td>
<td width="20%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f56d7e4c1351c963599ac4d71064c7eef0d03d68/frontpage/town-skateboard.jpg" alt="Sora on his skateboard, grinding along a bench in the Sandlot"><br><b>Skateboard</b><br>Tricks, eight decks, and benches and rails to grind on.</td>
<td width="20%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f56d7e4c1351c963599ac4d71064c7eef0d03d68/frontpage/town-struggle-duel.jpg" alt="Roxas and Sora with raised Keyblades on the Struggle stage in the Sandlot"><br><b>Struggle stage</b><br>Duel a friend on the stage in the Sandlot.</td>
<td width="20%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f56d7e4c1351c963599ac4d71064c7eef0d03d68/frontpage/town-roxas-room.jpg" alt="Roxas in his room, looking out of the window at the sunset"><br><b>Roxas's Room</b><br>Its door is in Station Heights.</td>
<td width="20%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/f56d7e4c1351c963599ac4d71064c7eef0d03d68/frontpage/town-star-chamber.jpg" alt="Sora in the dark Star Chamber, with glowing stars all around him"><br><b>Star Chamber</b><br>One of the rooms in the Mysterious Tower.</td>
</tr>
</table>

### Fight, Drive and play together

<table>
<tr>
<td width="33%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/9ab1394a495ac3c69bf461c00cbda670d4c446ac/frontpage/combat.jpg" alt="Real KH2 combat"><br><b>Real KH2 combat</b><br>Ground and air combos, finishers, Guard, Dodge Roll and lock-on.</td>
<td width="33%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/9ab1394a495ac3c69bf461c00cbda670d4c446ac/frontpage/drive-forms.jpg" alt="All Drive Forms"><br><b>All Drive Forms</b><br>Valor, Wisdom, Limit, Master and Final. And sometimes Anti Form.</td>
<td width="33%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/9ab1394a495ac3c69bf461c00cbda670d4c446ac/frontpage/magic.jpg" alt="Magic"><br><b>Magic</b><br>Fire, Blizzard, Thunder, Cure, Magnet and Reflect, in three levels.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/9ab1394a495ac3c69bf461c00cbda670d4c446ac/frontpage/roxas.jpg" alt="Play as Roxas"><br><b>Play as Roxas</b><br>His own model, face, portrait and voice, in every form.</td>
<td width="33%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/9ab1394a495ac3c69bf461c00cbda670d4c446ac/frontpage/together.jpg" alt="Together"><br><b>Together</b><br>Several Soras on one server, with duels and boss fights.</td>
<td width="33%" valign="top"><img src="https://raw.githubusercontent.com/cristinathegamer056/GMODHearts/9ab1394a495ac3c69bf461c00cbda670d4c446ac/frontpage/menus.jpg" alt="KH2-style menus"><br><b>KH2-style menus</b><br>24 Keyblades, 28 command menu looks, abilities, items and every option.</td>
</tr>
</table>

<details>
<summary><b>The whole list</b></summary>

- **Sora** as the player: KH2's walk / run, jump, Dodge Roll, hurt reactions (flinch, blow-away), Aerial Recovery
  and death, with KH2's own animations.
- **KH2 combat** with the Keyblade: ground and air combos and finishers picked like KH2 (distance, combo counter,
  equipped abilities), Guard and Reflect.
- **Combat abilities**: on the ground Slapshot, Dodge Slash, Slide Dash, Guard Break, Flash Step, Upper Slash, Finishing Leap
  and Counterguard; in the air Aerial Sweep, Aerial Spiral, Aerial Dive, Aerial Finish, Horizontal Slash, Retaliating Slash and Magnet Burst; and Combo Plus, Air Combo Plus, Finishing Plus, Negative
  Combo and Combo Master. With magic also MP Rage, MP Haste, Leaf Bracer, Berserk Charge and the Fire, Blizzard and Thunder
  Boosts.
- **Support abilities**: Second Chance, Once More, Damage Control, Combo Boost, Air Combo Boost, Defender
  and Item Boost.
- **Finishers** Explosion and Vicinity Break.
- **KH2's ability screen**: all players turn their own abilities on and off, within a number of Ability Points.
- **KH2's command menu and gauges** (health, MP, Drive) on the screen. The menu has **28 looks** to choose from: the
  worlds and places of KH2, and the Kingdom Hearts 1 style.
  A build from the PS2 disc has them too, with the disc's own smaller pictures. If you also have the PC release on this PC,
  Sora's portrait is taken from there in HD.
- **Drive Forms**, with the Drive gauge, Drive orbs and each form's own Keyblades, moves and light:
  - **Valor Form**: two Keyblades and a higher jump.
  - **Wisdom Form**: shoots magic and glides over the ground with Quick Run.
  - **Limit Form**: the Kingdom Hearts 1 style, with Sonic Blade, Ars Arcanum, Strike Raid and Ragnarok.
  - **Master Form**: two Keyblades, long air combos and Aerial Dodge.
  - **Final Form**: two floating Keyblades and Glide.
  - **Anti Form**: sometimes it comes instead of the form you picked, as in KH2. If you want to choose it yourself, switch on **Choose Anti Form yourself** in the settings
    (3 bars; not in KH2).
- **Roxas** has his own model, face, portrait, voice and Drive Form clothes.
- **Four costumes**: Sora as he looks in **Halloween Town**, **Christmas Town**, **Space Paranoids** and **Timeless River**, each with all its Drive Forms, Keyblade
  colours, portraits and moving faces. In Timeless River he is black and white, his effects too, and his voice sounds like an old film.
- **A Drive Form's clothes as a costume**, for Sora and Roxas in the normal state. Only a look, no powers.
- **Sharper clothes, faces and Keyblades** with the PC release, from its own bigger pictures. A build from the PS2 disc has the disc's own, softer ones.
- **Names over other players** in multiplayer, with health and Drive Form, in four looks.
- **Boss fights**, alone or with up to seven friends in one ring, with KH2's own start scenes and songs:
  - **Sephiroth**: Block his Flash, send his dark orbs back, and stop Heartless Angel before it takes everyone's health. He waits in The Dark Depths. You can play a song of
    your own in his fight, from your PC and only for you. Use music you own, and please don't share the files with the mod.
  - **Data Roxas**: his moves, The End, Reversal, and his two Keyblades that fight for you afterwards.
  - **Data Axel**: the burning floor, the storm of fire, and Burst Frontier, Overtaker and Clear Light to put the fire out.

  The fighters see the boss's own arena from KH2, on any map with enough flat ground, or the normal map if they choose it (setting
  **Boss arena**). Call a boss on the page **Boss battles** of the GMODHearts settings, or in the spawn menu (Q) > **Utilities > GMODHearts >
  Bosses**. On a dedicated server only admins can, unless the owner allows everyone. How to win: [player guide](docs/PLAYER_GUIDE.md).
- **Heartless and Nobodies**: Shadow, Soldier, Neoshadow and Dusk, with the reaction commands Reversal, Cyclone and Wind Dance. Call them from the spawn menu or, with a controller, on
  the page **Boss battles**. They attack every player, and props stop them. In a game that a player hosts everyone can call them, on a dedicated server only admins; the host can change that. The host can also let them stand where KH2 has them in its town; that is off at the start.
- **Difficulty**: Beginner, Standard, Proud or Critical, one setting for the bosses and one for the enemies. On Critical they hit harder than in KH2, because Sora keeps all his health here.
- **Each form's own Square attack** in a combo or while sent flying: Valor, Wisdom, Limit and Anti Form.
- **Feet on stairs and slopes**: the foot on the higher step is raised and the knee bends, a little softer than in KH2. You can choose KH2's own way or switch it off.
- **Twilight Town**: the whole town as one map, `gm_twilight_town`: the streets, the stations and trains, Sunset Hill, the Old Mansion and the Mysterious Tower, with
  KH2's sunset light and music, and the stage of the Struggle in the Sandlot if the host wants it.
  The map in the download is empty: Setup builds the town from your own game. More in the [player guide](docs/PLAYER_GUIDE.md).
- **The skateboard** of KH2, on any map, with its tricks and eight decks. In Twilight Town also parked boards to hop on and rails to grind on. No fighting while you ride.
- **A settings screen** in the look of KH2's pause menu, with every option, a search and help, for mouse, keyboard and controller.
- **A small welcome for new players**: three cards with the buttons for your controller or keyboard, where everything is, and what to try first.
- **Magic**: Fire, Blizzard, Thunder and Cure, Magnet and Reflect, each in three levels, with MP and MP Charge.
- **All 24 Keyblades** of KH2, each with its own model, reach, strength, ability and sounds. All players pick their own.
- **Ledge grab**: Sora catches an edge and climbs up. **L3** puts the Keyblade away and takes it out again.
- **Duels**: two Soras agree to a fight, also one built from the PC release against one built from the PS2 disc.
- **Items**: Potion, Hi-Potion, Ether, Elixir, Mega-Potion, Mega-Ether and Megalixir in eight slots.
- **Lock-on** and **KH2's field camera**.
- **KH2's sounds and voices**, the **Keyblade trail, hit sparks and Guard spark**.
- **KH2's music**: field, battle and boss songs, a pair for each world or any song you pick. At first you hear only the boss's song in a boss fight; the setting **KH2 music** has **Always** and **Off** too. Videos with this music can be claimed, so switch it off when you record.
- **Controllers**: PS5 (DualSense) and PS4 pads through the controller module Setup installs, or keyboard and mouse. Steam Input must be off for them (Steam > Settings > Controller).
  Xbox pads: **not tested**.
- **Multiplayer**: several Soras on one server, in a game you host or on a dedicated server.

</details>

## What you need
- **Windows** (64-bit) and **Garry's Mod** on Steam
- **Your own Kingdom Hearts II Final Mix**: the PC version (HD 1.5+2.5 ReMIX, Epic or Steam), or an `.iso` of your own Japanese PS2 disc
- **Free disk space while Setup works**: 18.2 GB with the PC version, 6.9 GB with the PS2 disc

<details>
<summary><b>The exact versions, disk space and sizes</b></summary>

- **Windows**, 64-bit.
- **Garry's Mod** (Steam). The controller module needs the **64-bit** Garry's Mod (`gmod_win64.exe` in its
  folder). If Setup says yours has none, choose the **x86-64** branch (Steam > Garry's Mod >
  Properties > Betas); the addon itself runs on the default branch too. Setup uses Garry's Mod's own model tool
  (`GarrysMod\bin\win64\studiomdl.exe`, installed with the game).
- **Your own Kingdom Hearts II Final Mix**, one of:
  - the PC release, **KINGDOM HEARTS -HD 1.5+2.5 ReMIX-** from the Epic Games Store or Steam (Setup checks the game
    exe and refuses other or modified versions), or
  - the Japanese PS2 disc **KINGDOM HEARTS II FINAL MIX (Japan), SLPM-66675 v1.01**, as an `.iso` image.
- **Free disk space while Setup runs: 18.2 GB with the PC release, 6.9 GB with the PS2 disc.** Setup checks this first. (If Garry's Mod is on another
  drive: 1.6 GB there, the rest where GMODHearts is.) An older `build` folder that is still there counts: Setup uses its room again.
  Afterwards Setup's `build` folder keeps about 14 GB (PC) or 5 GB (disc); you may delete it (it never holds files of yours: those are in
  `your-files-kept`, see below; the next Setup then starts from the beginning). The finished addon takes about 1.4 GB from the PC release
  (185 MB of it music) and about 0.8 GB from the PS2 disc (126 MB of it music). `Setup.cmd -NoMusic` leaves the music out; adding or
  removing it later builds Sora's data again, which takes 20 to 35 minutes.
- Nothing else to install: the kit brings its own Python and .NET.

</details>

## Install
1. **Download** both files from [GMODHearts 2.0.0](https://github.com/cristinathegamer056/GMODHearts/releases/tag/v2.0.0): GMODHearts and the GMODHearts kit.
2. **Unzip** both into one folder with a short path, best `C:\Games\GMODHearts`. If Windows asks, let it merge the `kit` folders.
3. **Close Garry's Mod** and double-click **`Setup.cmd`**. A window opens: press **Make my Sora!** It took 50 to 65 minutes on our PC.

<p align="center"><img src="branding/png/setup-window.jpg" alt="Setup's window while it makes the light effects, with a bar and a list of what is done" width="640"></p>

4. With the game closed, back up the existing files you plan to replace. Extract [KHDMC-0.16.0.zip](https://github.com/dexedrne/KHDMC/releases/download/khdmc-v0.16.0/KHDMC-0.16.0.zip) into `GarrysMod\garrysmod\addons`. Merge the `kh2sora` folder and replace the matching files. Install the same preview on the server and every client. Reapply it after rerunning Setup.

Then start Garry's Mod, hold **Q**, open **Utilities > GMODHearts** and press **Become Sora**.

**Restore GMODHearts** by running its original 2.0.0 Setup again. Remove any separate local fighter folders you installed.

**Steam Deck (not tested by us):** run Setup on a Windows PC, then press **Copy for my Steam Deck** in its window. More in the [player guide](docs/PLAYER_GUIDE.md), section 8.

### Local model packs

Optional, on each PC that should display the models. Use only files you have permission to use. Keep the output private and out of Workshop, server downloads and shared folders.

1. Finish PC Setup above and keep its `build` folder. Close Garry’s Mod and Setup. Back up `builder\gmod\costumes.py` and any existing `builder\import_fighter.py`. Extract [the importer](https://github.com/dexedrne/KHDMC/releases/download/khdmc-v0.16.0/KHDMC-0.16.0-importer.zip) beside `Setup.cmd`, merging the `builder` folder.
2. Point `--looks` at a folder containing `xion\obj\P_EX100.mdlx`, `axel\obj\P_EX100.mdlx` or `kairi\obj\P_EX100.mdlx`. Point `--obj` at a flat folder with your compatible reference rig and motions (`P_EX100.mdlx`, `P_EX100.mset`, `W_EX010.mdlx`, `W_EX010.mset`). The pack must match the first 228 body bones. Only the base mesh is imported. It keeps the same appearance through all six Drive Forms.
3. In PowerShell in the Setup folder, adjust the paths and run the following commands. For Axel or Kairi, replace both occurrences of `xion` with `axel` or `kairi`. The importer reads the source pack without changing it.

```powershell
$env:DOTNET_ROOT = (Resolve-Path .\kit\dotnet).Path
.\kit\python\python.exe -I -B .\builder\import_fighter.py xion --looks "D:\looks" --obj "D:\obj" --sorabake ".\build\kh2.work\cs\sorabake\sorabake.exe" --game "D:\SteamLibrary\steamapps\common\GarrysMod\garrysmod" --out ".\build\khdmc_xion"
```

4. Move the finished `khdmc_xion` folder from `build` into `GarrysMod\garrysmod\addons`. Keep it separate from `kh2sora`. Restart and check **Character** for **Model ready**. The importer requires a new output folder. Move an older build aside before replacing it.

For an offline conversion check, replace `--game` and its path with `--prepare-only`. This produces compiler inputs for inspection. Only the compiled addon belongs in the game.

<details>
<summary><b>Setup step by step: PS2 disc, options, what it touches, uninstall</b></summary>

1. Download the GMODHearts release and the player kit from this repository's Releases page and unpack both into one
   folder of your own with a short path, best `C:\Games\GMODHearts`, so that `Setup.cmd` and the folder `kit` are side by side. Use
   "Extract All...": Setup does not work from inside a zip. GMODHearts already has a small `kit` folder with the licence
   texts: let Windows merge the two. If the kit ends up one folder too deep, Setup finds it there. Do not use `Documents` or the desktop when they belong to
   OneDrive: it would upload up to 15 GB of build files and can lock them (Setup asks first if you do).
2. Close Garry's Mod and double-click **`Setup.cmd`**. (Windows may warn about a file from the internet: "More info" >
   "Run anyway".) It
   - finds Kingdom Hearts II Final Mix in your Epic or Steam libraries or the usual game folders,
   - finds Garry's Mod in your Steam libraries (if it cannot find a game, its window asks you for the folder, or for the image of your PS2 disc),
   - builds Sora's data from your game,
   - makes Garry's Mod's models, textures, sounds and effects from it (both steps together took 50 to 60 minutes on our PC),
   - copies the finished addon into `GarrysMod\garrysmod\addons\kh2sora`, and
   - ends with **Sora is ready!** Every path it wrote is listed in `build\setup.log`.
   The little menu sounds of the window are KH2's own, taken from your game into the `build` folder; **Sound on / off** is at the top right. You can press
   **Stop** at any time: finished parts are kept. Only the copy at the very end, a few seconds, is always finished.
   If the PC is shut down during that copy (as text also: if you close the console or press Ctrl+C), run Setup again: that repairs it.
3. The same as text in a console, and options for it:

       Setup.cmd -Console         (as text; also used by itself when the window cannot open; the options below may follow it)

       Setup.cmd -KH2 "<KINGDOM HEARTS -HD 1.5+2.5 ReMIX- folder>"
       Setup.cmd -PS2Iso "<path to>\KH2FM.iso"
       Setup.cmd -GMod "<...\steamapps\common\GarrysMod>"
       Setup.cmd -NoMusic         (leave KH2's music out)
       Setup.cmd -WhatIf          (print what it would do, write nothing)
       Setup.cmd -Deck "E:\"        (after Setup: a copy for your own Steam Deck, on a USB stick or SD card)

   Exit code 0 = done, 1 = a step failed, 2 = something is missing; the message says what to do.
   Setup also installs the controller module, `GarrysMod\garrysmod\lua\bin\gmcl_kh2pad_win64.dll`. It never overwrites
   a file of that name that is not from GMODHearts, and says so if your Garry's Mod has no 64-bit version.
4. Start Garry's Mod, open the spawn menu (Q) > **Utilities > GMODHearts** and press **Become Sora**.

What Setup touches: it only **reads** your Kingdom Hearts install or disc image. It writes the build folder next to
Setup, the `kh2sora` folder in your Garry's Mod `addons` and the controller module in `lua\bin`. Nothing is uploaded anywhere.
- It never writes through a link (junction), and it never deletes or replaces a file that is not its own.
  `addons\kh2sora\gmodhearts-setup.txt` lists every file it installed. Your own files in `addons\kh2sora` stay; if you
  changed one of Setup's files, the next Setup puts its own back and keeps a copy of yours in the folder
  `your-files-kept` next to `Setup.cmd`.
- Garry's Mod's model tool can only write into `garrysmod\models`, so Setup makes a folder `garrysmod\models\kh2sora` for
  a few minutes. It also collects the new files in `garrysmod\gmodhearts-new` before it swaps them in. Both are removed
  at the end. If Setup was stopped just then, the next Setup removes them, or you may delete them. If you have a folder
  of one of these names of your own, Setup stops and asks you to move it.
- With `-Work "<folder>"` the build files go somewhere else. Setup stops if that folder already holds a `kh2` folder (an
  OpenKH extract, for example) that it did not make.

**Update**: unpack the new release over the old one and run `Setup.cmd` again (for this version it builds everything again: 50 to 65 minutes on our PC).
**Uninstall**: delete `GarrysMod\garrysmod\addons\kh2sora` and
`GarrysMod\garrysmod\lua\bin\gmcl_kh2pad_win64.dll` (other files in `lua\bin` belong to other mods), then the
folder you unpacked (look into `your-files-kept` first). If there is a `garrysmod\models\kh2sora` with a file
`gmodhearts-build.txt` in it, delete that too.

</details>

## Controls
On a PS5 pad: **Circle** attacks, **Cross** jumps, **Square** rolls and guards, the **D-pad** moves in the command menu. With the
keyboard: left mouse button, Space, Shift and the mouse wheel.

<details>
<summary><b>All controls, for the pad and the keyboard</b></summary>

The PS5 buttons follow KH2's Japanese layout: Circle attacks, Cross jumps. For the American way set **Control scheme** to **American**
(GMODHearts settings, page **Screen and controls**), or type `kh2sora_layout west` in the console: it swaps Circle and Cross everywhere in these tables. The keyboard column is Garry's Mod's normal keys.

**Moving and fighting**

| Action | PS5 pad | Keyboard + mouse |
|---|---|---|
| Move | Left stick | W A S D (hold Alt to walk) |
| Look around | Right stick | Mouse |
| Camera behind Sora | R3 | - |
| Jump (hold for higher) | Cross | Space |
| Attack | Circle (Attack chosen in the command menu) | Left mouse button |
| Dodge Roll while moving, Guard while standing | Square | Shift |
| Recover in the air after a big hit | Cross | Space |
| Lock on / let go | R1 | Right mouse button |
| Next target | Hold R2, flick the right stick | Hold the right mouse button, flick the mouse |

**Command menu, forms, magic, items**

| Action | PS5 pad | Keyboard + mouse |
|---|---|---|
| Move in the command menu | D-pad Up / Down | Mouse wheel |
| Choose | Circle | Left mouse button |
| Open a page (Magic, Items, Drive) / go back | D-pad Right / D-pad Left or Cross | Left mouse button / Space |
| Drive into a form, or Revert | Drive in the command menu | the same, or a key for `kh2sora_drive_menu` |
| Cast a spell at once | Hold L1 + Triangle (Fire), Square (Blizzard), Cross (Thunder), Circle (Cure) | Hold a key for `+kh2sora_shortcut` + 1, 2, 3, 4 |
| Quick Run | Square (hold) | Shift (hold) |
| Glide | Square in the air (hold) | Shift in the air (hold) |
| Aerial Dodge | Cross again in the air | Space again in the air |
| Upper Slash, Horizontal Slash, Finishing Leap, Retaliating Slash | Square during the combo, or while sent flying | Shift |
| Climb up from a ledge / let go | Left stick forward / Cross | W / Space |
| Keyblade away / out | L3 | a key for `kh2sora_sheath` |
| Ask for a duel or accept / decline | Triangle / D-pad Down | E / R |
| Limit follow-up attacks | Triangle | E |
| Skateboard (get on in the settings, page **Sora**): tricks, jump, get off | Circle, Cross, Square | Left mouse button, Space, Shift |
| Skateboard: onto a parked board, onto a rail | Triangle | E |
| Ability screen | OPTIONS | `kh2sora_abilities`, or the button in the GMODHearts menu |
| Choose your items and your Keyblade | Create (L1 / R1 changes the page) | `kh2sora_items_menu`, or the button in the GMODHearts menu |

Some commands have no key of their own. Give them one in the console, for example:

    bind g kh2sora_drive_menu
    bind v +kh2sora_shortcut

**Xbox pads are not tested**: nobody has tried one yet. They should work with the buttons in the same places (A for Cross,
B for Circle, X for Square, Y for Triangle, LB / RB / RT for L1 / R1 / R2, View for Create, Menu for OPTIONS). If you try
one, please tell us how it goes.

**Without the controller module** (it is a Windows file: Linux never uses it, a Steam Deck only when Garry's Mod runs with Proton) GMODHearts reads an Xbox-type pad through
Garry's Mod itself. There **A attacks and B jumps** (the other way round: setting **Control scheme**, or `kh2sora_layout_gmod jp`). **Not tested by us on a Steam Deck or on Linux.** On the
Deck, choose a **Gamepad** layout for Garry's Mod in Steam's controller settings: with **Keyboard and Mouse** the Deck sends keys, and this cannot work. The Menu button is always Garry's
Mod's own menu; for the GMODHearts settings (and abilities) hold L1 and press View.
With Proton, the copy that Setup makes for your Deck brings the controller module along, if your PC has it: then B attacks and A jumps at first, and holding Menu opens the settings.

With the controller module installed, set `joystick 0` while you play Sora (the addon reads the pad itself and
says so once in the console: `JOY warning: joystick=1 while Sora (set joystick 0)`).

</details>

<details>
<summary><b>The GMODHearts menu: Drive, magic and items in short</b></summary>

Open the spawn menu (Q) > **Utilities > GMODHearts**. Here you become Sora and choose your Keyblade, your abilities, your items and
the music. The button **Open GMODHearts settings** there (or OPTIONS held for half a second) opens a screen with every option and a
search: the look of the command menu, your spell shortcuts, sound, controls and more. The host or an admin also sets the health, the
Dodge Roll level, the Drive gauge, the level of each form, the spell level, the most MP, the Ability Points and how often an item can be
used there, and switches features on and off.

How it works in short:
- **Drive**: hit enemies and pick up Drive orbs to fill the gauge. Valor and Wisdom cost 3 bars, Limit and Master 4, Final 5.
  A form ends when its own gauge is empty, or when you pick Revert. Higher form levels also give normal Sora the form's
  ability, one step weaker: High Jump (Valor), Quick Run (Wisdom), Aerial Dodge (Master), Glide (Final).
- **Magic**: a spell costs MP. When the MP is gone, MP Charge fills it up again and you cannot cast until it is full.
- **Items**: you start with three Potions. Each slot can be used once per life and is filled again when you respawn.

</details>

## Multiplayer
Play in a game you host or on a dedicated server. **Everyone runs Setup with their own Kingdom Hearts II**, and everyone should have the
same GMODHearts version. Please don't share built files: they are made from the game's data.
For **Twilight Town** everyone needs this version of GMODHearts: the map comes with it.

<details>
<summary><b>Hosting, duels and dedicated servers</b></summary>

- **All players build Sora from their own Kingdom Hearts II**, with Setup on their own PCs. Builds are never sent over the
  network: each player's game reads the models, sounds and tables of its own build. Use the same GMODHearts version.
- A player whose build differs from the server's can play. Builds from
  the PC release and from the PS2 disc were tested together, both ways round. If a build does not match (another GMODHearts version, for example), that
  player's own swings show a little late, and a message says so (once per map).
- Hosts: set `sv_allowdownload 0` (`cfg\listenserver.cfg` for your own game, `server.cfg` on a dedicated server). The addon never
  sends built files, but a modified client may be able to ask the engine for files (not tested). It also stops direct downloads
  of custom maps and other content, and may stop FastDL (`sv_downloadurl`): Valve's instructions pair that with 1 (not tested).
- A player **without** a build can join too, but sees Sora players as a normal Garry's Mod character (Kleiner;
  `kh2sora_standin_model` picks another).
- **Names and costumes**: each player chooses the look of the names, or none, and what Sora wears. A player whose build has no costumes sees normal Sora.
  For hide and seek the host switches **Names over players** off (settings, page **Features on / off**).
- **Duels**: two Soras with the Keyblade out stand close together; one asks, the other accepts (see Controls; in chat `!accept`,
  `!decline` and `!surrender`). `kh2sora_pvp 1` lets Soras always hit other players (default 0).
- **Please do not share built files or upload them anywhere** (Workshop, FastDL, file hosts). They are made from the
  game's data.

**Dedicated server**
1. The server needs a complete build too. Without one, Sora works there for nobody, also not for players who have a build;
   the server's console says so, and each player who picks Sora gets a message.
2. Run Setup on your own PC with your own Kingdom Hearts II. Then copy your finished `garrysmod\addons\kh2sora` folder into the
   server's `garrysmod\addons` folder and restart the server. This is for your own server only: do not put the folder on
   FastDL or the Workshop.
3. Put the [server settings](docs/SETTINGS.md) you want into `server.cfg`, for example `kh2sora_pvp 1`.

For Twilight Town, copy the folder of this version and start the server with `+map gm_twilight_town`.

The server does not need the controller module. Tested with a Windows server and three players; Linux servers are not tested.

</details>

## Settings
Every option is in the game: **Q > Utilities > GMODHearts > Open GMODHearts settings**. Server owners find the console commands on
[their own page](docs/SETTINGS.md).

## Troubleshooting
Sora is an ERROR model, doesn't attack or is silent? Close Garry's Mod and run `Setup.cmd` again. It builds what is missing.

<details>
<summary><b>Common messages</b></summary>

Garry's Mod's console (`~`) shows every GMODHearts line with the prefix `kh2sora:`. The full table of messages,
their causes and fixes is in [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md). The common ones:

- Sora is an ERROR model or Kleiner (`BECOME 1 model=kleiner fallback=1`): this PC has no build. Run `Setup.cmd`.
- No attacks (`combat: no combo data (gen/combat.lua missing): no attacks`), no effects (`FX no data (run Setup)`),
  silent (`SOUND off (no gen/sounds.lua; run Build-KH2 + Convert-Sora)`): the build is missing or incomplete. Run
  `Setup.cmd` again.
- It lags: switch your other addons off to test, use the 64-bit Garry's Mod (`x86-64` branch), keep **More room for fast code** on, switch
  **Shadows in the boss arena** off, and start the game again. More in [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).
- **Costume** is grey in the settings, or the console says `COSTUME no ... in this PC's build`: your build is older than the costumes. Get the newest GMODHearts and run
  `Setup.cmd` again.
- `Your GMODHearts build has no Data Axel`: your build is older than this boss. Get the newest GMODHearts and run `Setup.cmd` again.
- Setup stops with `KH2 not found:`: pass your install folder with `-KH2`. `unsupported KH2 exe` / `unsupported PS2
  disc:`: that game version is not supported (modded exe, another region or disc version).

</details>

<details>
<summary><b>Known issues</b></summary>

- A few minor frame-pacing differences between Sora's drawn pose and his position at high frame rates (under one
  KH2 frame).
- Sora's mover does not know moving platforms, conveyors or wind; crouching under low openings is not supported.
- Guard: being pushed while guarding and guarding on stairs are not yet checked against KH2.
- Garry's Mod weapons in Sora's hands are still in testing (off by default).
- Not in this release: summons, the story fights against Roxas and Axel, KH2's other bosses and most of its enemies.
- The fights against Data Axel and Sephiroth are heavier for the PC than the one against Data Roxas, most of all with eight players.
- Many Heartless and Nobodies at once can make the game slow. They walk straight at you and do not find their way around corners, as in KH2.
- On the normal map (setting **Boss arena**) the boss has no shadow.
- Twilight Town is without its people, shops, treasure chests and jobs, and its enemies are off at the start. You do not see the train rides.
- Xbox pads and Linux servers are not tested. Neither is the Steam Deck: one player told us that it runs there, sometimes well and sometimes
  slowly. Since then the Deck's buttons have been set up like KH2's, also not tested there by us. Setup itself needs Windows.

</details>

## Credits

<details>
<summary><b>Everyone whose work is in here</b></summary>

- Made by **cristinathegamer056**.
- Kingdom Hearts II Final Mix (c) Disney, developed by Square Enix. Kingdom Hearts is a trademark of Square Enix /
  Disney. Fan project, not affiliated with or endorsed by Square Enix or Disney. No game files included.
- **tvllerr** (*Tears of the Keyblade*): the KH2 params bake and workflow GMODHearts was modelled on. Our
  `builder/kh2params` is a rewrite of tvllerr's `params_bake`, which was the reference we ran and checked our output
  against (its `--help` text and one docstring line were seen).
- **tvllerr**'s **Legend of Kairi** (MIT; our builder goes back to it) and **Dusklight Hearts**, the author's earlier KH2
  Sora mod (the builder came by way of it), and **PHH by YG123** (Borderlands 2), where many ideas came from.
- **OpenKH** and the builder kit's programs, each under its own licence: see [CREDITS.md](CREDITS.md) and
  `kit/LICENSES.md`. **SDL2** (zlib) in the controller module. **Garry's Mod** by Facepunch Studios (studiomdl
  comes from your own install, not included).

Full list: [CREDITS.md](CREDITS.md).

</details>

<details>
<summary><b>Made with AI</b></summary>

This project was written with **Claude** (Anthropic), working as a coding agent in Claude Code (Opus and Sonnet
models), directed, tested and reviewed in game by the author. The research (measuring Kingdom Hearts II's behaviour),
the builder, the Lua addon, the controller module and these docs were produced that way. No AI-generated art is used.

</details>

**License:** **MIT**, Copyright (c) 2026 cristinathegamer056 (see `LICENSE`). The license covers this project's own code and docs
only. It grants no rights to Kingdom Hearts, Disney or Square Enix, to the builder kit's programs (they keep their
own licences) or to anything the builder makes from your game.

> Fan project, not affiliated with or endorsed by Square Enix or Disney. Kingdom Hearts II Final Mix (c) Disney,
> developed by Square Enix. Kingdom Hearts is a trademark of Square Enix / Disney. No game files are included.
