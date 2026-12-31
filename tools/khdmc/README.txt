KHDMC Combat Tools 1.72
=======================

Extract the ZIP. Open KHDMC Combat Tools.html to edit local files or
Battle Lab.html to try combat scripts. Chain of Memories.html opens the
US Game Boy Advance editor. All three run offline in a desktop browser.

Open your clean US B8CE .gba in Chain of Memories.html. Cards May Cry
is selected by default. Try stacking attack cards 4, 5 and 6 from three
different weapons with Sliding Dash learned. Change the attack or CP for
one value at a time in Card editor. Choose a style before editing cards,
then tune the sliders and review changes. Share settings or a small IPS patch.
Keep patched .gba files private. The optional Chain-GBA ZIP also includes
five ready-made patches. Apply only one to a clean original. Back up saves.

For the separate KH2 FM patches, Days PC port mod and Windows shortcuts,
see tools/khdmc/series/README.md in the Source ZIP. Download the matching
KH2-Classic, KH2-Roxas, KH2-Friends, Days or Routes ZIP from the release.
To share attack-only edits, choose Export attack patch under Review.
Install one KH2 variant at a time. Windows shortcuts require AutoHotkey v2.

For the standalone Lua pack, extract the ZIP and run these commands
inside the extracted folder with Lua 5.1 or newer or LuaJIT.

    lua combat-demo.lua axel 4
    lua combat-demo.lua axel 5

Axel starts with 276 Drive points. Leave reach on frame 4 and he has
288. Stay through frame 5 and his second contact earns the last 12
points needed for Wisdom. The example sets 16 drain per hit and awards
four style points per point of attack power. Change onHit to plug in
your own scoring. Try roxas, xion or kairi in place of axel.

Try a combo with different target arrival frames. The controller
reports each contact to the Drive gauge and style meter.

    lua controller-demo.lua 21
    lua controller-demo.lua 22
    lua controller-demo.lua 26

Arrive on frame 21 and Square works at 22. Arrive at 22 and the
same press misses, but Square works at 23. Arrive at 26 and both
miss. Only the last swing lands, for 17 damage.

Try the same fight with and without Guard.

    lua survival-demo.lua open
    lua survival-demo.lua guard

The first three hits bypass Guard. Block the second attack and
Second Chance saves you at 1 HP on frame 120. A Potion and Cure get
you back to 55 HP on frame 170. Leaf Bracer blocks the next attack.
The last attack lands as it expires.

Run the potion timing demo from the same folder.

    lua mp-demo.lua 17
    lua mp-demo.lua 18

On frame 17 a hit cancels the Mega-Potion and keeps it in stock.
On frame 18 it has already been spent. At frame 48 the caster recovers
36 HP and the ally recovers 18. Watch the Mega-Ether end MP Charge
just in time for Fire on frame 168.

Combat editor
-------------

Use untouched PC mod files from the supported revision (79a23a6d).
The editor verifies each build input locally. The optional modified
Keyblades pack is a separate download.

1. Choose the folder containing 00battle.bin and obj. If you have a
   reconstructed OpenKH mod, select installed. For table edits alone,
   choose Open .bin file for 00battle.bin, 03system.bin or 00objentry.bin.
2. Try Open recipe and select examples/combat-recipe.json. Review changes
   shows double EXP, the first rank at 1,100, glow above 6,000 and
   Standard using the harder behavior for one enemy. Clear all edits
   to start fresh. Style and enemy recipes need files only at build time.
3. Under Battle tables, choose Attacks and Power. Search for a row,
   click Edit, set a value and click Apply edit. Enemy levels use 1–99.
   Other rows start at zero. Multiple rows can share an ID. Combo routes
   and level-ups use group/row indices. Restore field removes one edit.
4. Save Battle Lab project copies the selected attack's Power (1–400)
   into hit 1 of the chosen fighter and swing. Link enables a three-swing
   route. Encore enables two finishers. Open that project in Battle Lab.
   This simulates Arena scoring, without timing or hitboxes from the mod.
5. Style & EXP previews rank and glow. Rank thresholds must fit exactly
   into a 32-bit float between the displayed recovery levels. Glow
   activates strictly above the threshold. EXP applies before direct
   Experience edits. Enemy scripts shows the affected actions per file.
   Checked enemies use Less Than Nothing behavior on Standard too.
6. In Encounters, choose an archive from ard or msn. The editor lists
   files that match the supported revision. Filter by object ID or command.
   Room rows use member/group/spawn indices starting at zero. Change X,
   Y, Z or Delay to move a spawn or adjust its timing. Mission headers
   include BonusReward. Command rows expose stored timer, counter, gauge
   and drive refill parameters. Values use the original units and IDs.
   Choose Apply row before switching rows. Restore row clears its edits.
   You can also remove individual fields in Review changes.
7. Save recipe makes a JSON file with settings and up to 2,048 field edits.
   Share this file. Use Merge recipe to bring in another modder's edits.
   Resolve any conflicts before building.
8. Review changes and choose Build local ZIP. Keep this ZIP private.
   It contains mod.yml and full replacement files under installed/.
   Use a separate OpenKH mod folder with priority over the base mod.
   Back up saves first. Other mods replacing the same files can conflict.
   Check your edited values in game before relying on a build. A value
   fitting the file format does not guarantee a playable combination.

Edit abilities and player loadouts
----------------------------------

1. Choose a folder containing 00battle.bin and 03system.bin. Include
   msg/us/sys.bar or msg/us/sys.text for local ability names. Without
   either file you can use item IDs and known base names. Search for
   265, its name or stat 93. The Show filter narrows the list to a
   particular source or to abilities used in Combo routes.
2. Open examples/loadout.json. In Abilities, select item 265 and
   player row 0. The example equips Event Horizon (base Guard Break)
   in slot 9 and reduces the cost for all copies from 3 AP to 2.
   Preview cost keeps the menu category in the low byte of Stat.
   The AP cost is the high byte. Flag1 holds the combo stat ID.
3. Choose Test equipped stats to try this row in Combo routes.
   With the default case, the third swing selects motion 165.
   The Test buttons beside Edit item instead test just one stat in
   the linked group. Find ability goes back to every item sharing
   that stat. Changing a test case leaves your recipe untouched.
4. In Abilities, pick item 265 again and replace just the grant in
   plrp/0/Items[9] with 266 (Black Hole). Preview the new cost, apply
   and test the row again for motion 166. You can also replace a whole
   table or all listed grants. Each replacement preserves the player
   slot's equipped flag. A shared equipment stat affects all linked gear.
5. To add a new ability, select the player row and an empty slot.
   Equip sets the high bit. Store unequipped leaves it clear. Choose
   an existing ability in the slot list to edit it or clear that
   position. Other item types are reserved. Clearing a slot leaves
   later slots in place. The editor counts AP once per equipped copy.
   Some special rows have zero AP. Check gear, forms, runtime bonuses
   and whether the game reads this row for your save before relying
   on the totals.

Save report exports local names, AP costs, combo rows, player slots
and grants from players, bonuses, level ups, form levels and equipment
stats. Keep that report local. Save recipe exports edits for sharing.
Scripts can also grant abilities outside these tables. Replacing a
grant does not change which stat a combo requires.

Test a combo chain
------------------

Choose a folder with 00battle.bin, 03system.bin and obj/P_EX100.mset.
Open Combo chains or choose Test chain from a player in Abilities.

1. Use Open chain to load examples/ground-chain.json. The test adds
   one Finishing Plus (393) to player row 0. At frame 21 the combo
   window is closed. At frame 22 the same input reaches motion 153.
2. Use Open recipe to load examples/loadout.json. All six checks now
   pass. Select frame 48 to compare the original finisher (155) with
   the edited one (165). Its next finisher window opens at frame 108.
   Click a window to edit its trigger, Inspect route to see the
   selection rules or Attack links to look up attack IDs.
3. Try examples/air-chain.json with examples/timing.json. The first
   follow-up now opens at frame 14. Undo the recipe to see which later
   presses change when that one misses the window.
4. Add a press or change the timing. Expect is the motion ID you want,
   0 for a rejected press or blank for no check. Use edited results
   fills the expectations with the current outcome. Save chain keeps
   these inputs and checks for another run. Save results includes both
   traces. Save recipe keeps only the actual mod changes.

Frame is a whole frame on one timeline. A rejected press leaves the
current motion running. Hit means the current swing has connected by
this press. Combo Master also allows a regular Attack after a miss. The
tester reads combo (11), finisher (50) and free (0, 1, 2) ranges
from the selected slot. Starts are inclusive and ends are exclusive.
An end of -1 runs to the end of the clip. A finisher link takes
precedence over a combo link. A free press can start over.

The tester uses the equipped abilities on one player row. Enter
equipment item IDs to include their linked abilities. Extra ability
items use item IDs too. Repeated items count as extra copies. Ground
and air limits start at three. Combo Plus (162) adds a ground swing,
Air Combo Plus (163) adds an air swing and Negative Combo (394)
subtracts one from each with a minimum of one. Finishing Plus adds
one finisher. These test inputs leave the player and gear unchanged.

Chain JSON accepts player (row number), air (true or false), target
(locked, free or none), cos (facing cosine), gear and extraItems
(arrays of IDs), and presses. Use 1 to 64 presses in increasing order.
Each needs a frame. Optional fields are hit (default true), distance
(horizontal cm beyond the target radius, default 80), dy (cm below
the player, default -60) and expect (motion ID, 0 or null).
The command line reports failed frames and exits with code 2 if a
check fails, 1 on invalid input and 0 on success.

The tester uses base group 1 against one target. A jumping route
switches to air for the rest of the test. The tester skips automatic
landing, automatic movement, input buffering and form overrides.
Choose a blade to test collisions. Use a separate case for a new
starting stance. Gear
and ability IDs let you test combinations without AP or slot limits.

Test a boss breakout
--------------------

In Combo chains, load examples/breakout-chain.json with the four
local files listed below. Open examples/breakout-tuning.json as a
recipe. Under Boss breakout, compare Original with Edited. Raising
RevengeDamage from 8 to 24 on row 154 fills the meter on frame 42.
The boss can escape on 62 instead of 91, before the hit at 71.
Select a gain to edit that battle row. It affects every use.

Test boss breakout starts one meter at frame 0. Each hit adds its
revenge value and restarts the same hurt motion. A pending check
runs before a hit on its frame. A KO ends the test. Drain subtracts
one point per elapsed frame down to zero. Leave it off to model
interrupted actions. The first eligible check ends the meter trace.
Full hit and damage totals still show the uninterrupted combo.
Actual bosses can change reactions, block escapes or lack a revenge
action. This test assumes a single target that can retaliate.

To keep the finisher in the combo, return to Combo chains after
loading the recipe. In Boss breakout, select Edited and choose row
154. Preview revenge edit lowers RevengeDamage from 24 to 23. Apply
the edit to delay the breakout to frame 91. The target loses 65 HP
instead of 31. Undo restores the previous recipe. The old frame
check still expects 62. Use edited results to update your test.

The preview finds the largest value below the current one that
keeps all hits through the last contact or KO. Each use of the row
shares the change, including hits in other combos. If zero still
allows an early escape, try a different row. The preview appears
when an escape cuts the edited combo short and a hit adds revenge.

Landed hits and power stop at the first escape or KO. HP lost counts
only the HP removed from the selected enemy, including the KO hit.
In contact.breakout set expectDamage to check that amount. The
separate contact.enemy.expectDamage still checks projected damage
for the entire combo. In a timing CSV, compare OriginalLandedDamage
and EditedLandedDamage. Without an enemy the HP columns stay blank.

From scripts, preview the change and save it to a new recipe.

    node combat.js "/path/to/mod" --fit-breakout ../examples/breakout-chain.json 154 preview ../examples/breakout-tuning.json
    node combat.js "/path/to/mod" --fit-breakout ../examples/breakout-chain.json 154 fitted.json ../examples/breakout-tuning.json

Balance revenge across several attacks
---------------------------------------

Start with a blank recipe and open examples/balance-chain.json.
The meter starts at 93. The first hit adds 8 on frame 16, so the
boss can escape at 36. Lowering just that row to zero still lets
the second hit fill the meter on 42 and cause an escape at 62.

1. Under Boss breakout, choose Edited. Set Attack row to Balance
   rows. The list includes later hits that could trigger an escape
   once the first check passes. It excludes rows first used on or
   after the final hit frame or KO. Clear a box to protect that row.
2. Leave both rows checked and choose Preview revenge edit. Rows
   153 and 154 each change from 8 to 3. The meter reaches 99 after
   two hits. The finisher lands at 71, then the boss can escape at
   91. HP lost rises from 17 to 65. The finisher row stays unchanged.
3. Apply to update the recipe. Undo restores both values together.
   Every use of an edited row shares its new gain, even in other
   combos. Save the recipe to keep it.

The tool minimizes the largest reduction to any selected row. For
ties, it restores as much as possible to each row in first-hit order.
It checks repeat hits, drain and KO by replaying the chain. If even
zero gains cannot keep the combo going, the recipe stays unchanged.
The row choices only control the current preview.

From scripts, use all for eligible rows or a comma-separated list
without spaces. A single number still edits just that row.

    node combat.js "/path/to/mod" --fit-breakout ../examples/balance-chain.json all preview
    node combat.js "/path/to/mod" --fit-breakout ../examples/balance-chain.json 153,154 balanced.json
    node combat.js "/path/to/mod" --chain ../examples/balance-chain.json balanced.json
    node combat.js "/path/to/mod" --controller-lua ../examples/balance-chain.json balanced.lua balanced.json

Run beside the exported controller.

    local Balanced = dofile("balanced.lua")
    local _, failed, actor = Balanced.replay()
    assert(#failed == 0 and actor.meter.frame == 91)
    assert(actor.landed.hits == 3 and actor.landed.damage == 65)

Breakout timing and Lua
-----------------------

Use a fixed delay or select a loaded motion and slot to read its
first frame trigger 28. Edit trigger 28 opens the shared motion.
In contact.breakout use start, limit, drain, delay and expect.
Delay takes a positive frame count or {"path":"obj/B_EX110.mset",
"slot":10}. Expect takes a frame, 0 for no escape or null to skip.
Scan timing checks the selected matchup. Its CSV includes both
escape frames. Export timeline adds check and breakout events.

Run from scripts with your own mod folder.

    node combat.js "/path/to/mod" --chain ../examples/breakout-chain.json ../examples/breakout-tuning.json
    node combat.js "/path/to/mod" --controller-lua ../examples/breakout-chain.json breakout.lua ../examples/breakout-tuning.json

Try the included breakout.lua in the Lua pack. A controller with
breakout enabled exposes actor.meter and a separate meter factory.
Use whole frames in order and pass a third argument of true for KO.
Each scan trial has the same landed totals as its replay. In timeline
and controller exports with breakout enabled, hit.landed marks hits
through the KO and excludes hits at or after an escape.

    local Boss = dofile("breakout.lua")
    local _, failed, actor = Boss.replay()
    assert(#failed == 0 and actor.meter.frame == 62)
    assert(actor.landed.damage == 31 and actor.damage == 65)
    assert(actor.landed.hits == 2 and actor.landed.power == 180)
    local meter = Boss.meter()
    meter:hit(16, 8)
    meter:hit(42, 24)
    assert(meter:advance(62) == 62)

Find the timing for a combo link
--------------------------------

Load 00battle.bin, 03system.bin, obj/P_EX100.mset and obj/W_EX010.mset
from a compatible mod. Start with a blank recipe in Combo chains.

1. Open examples/link-chain.json. Select the second press at frame 18
   in Results and choose Scan timing. Try frames 12 through 28. Each
   trial moves just that press and replays the whole combo. Gray
   means rejected, blue means accepted, and green means accepted
   with every saved check passing. At 23 the second swing starts,
   but the finisher at 48 fails. Only frame 22 passes every check.
2. To change the test, select 22 and choose Use this frame. To change
   the mod instead, leave the test at 18 and choose Preview earlier
   link. Review the slots and totals before applying. The example
   moves Start from 22 to 18 on 604/range/6. Every use of that
   trigger shares the change. The closing frame stays the same.
3. Scan again. The edited chain now passes from 18 through 22.
   At 18 the three hits deal 65 damage in total, up from 31.
   Save timing CSV exports both runs for each frame. A zero in
   the route marks a rejected press.

Preview earlier link requires a closed window. It tries the next
combo or finisher opening (type 11 or 50) at the selected press's
local motion frame. It checks that the press now works with the
current abilities and hit rules. Review later presses separately.

Run these commands from scripts. Press numbers start at 1. Scan
1 to 240 consecutive whole frames between the neighboring presses,
including both endpoints of your scan. Use a new output filename
each time. Append an existing recipe to edit it or compare against it.

    node combat.js "/path/to/mod" --open-link ../examples/link-chain.json 2 preview
    node combat.js "/path/to/mod" --open-link ../examples/link-chain.json 2 early.json
    node combat.js "/path/to/mod" --press-scan ../examples/link-chain.json 2 12 28 timing.csv early.json
    node combat.js "/path/to/mod" --chain ../examples/link-chain.json early.json

Use scan in any exported controller. Try this beside controller.lua
in the Lua pack to see the fourth press start working at frame 67.

    local Timing = dofile("controller.lua")
    for _, trial in ipairs(Timing.scan(4, 65, 69)) do
        print(trial.frame, trial.gate, trial.damage)
    end

Each trial starts fresh with the saved inputs and the selected enemy.
Inspect motion, route, connected, hits, power, damage, ko and failed
on each result. The scan checks explicit expectations only. Use the
editor or CLI to check a sweep across multiple enemies.

Build Square combos and counters
--------------------------------

Choose a compatible mod folder with 00battle.bin, 03system.bin,
obj/P_EX100.mset and obj/W_EX010.mset. The examples below use the
weapon file for hit checks. In Combo chains, Square is a separate
button. Leave it clear for Attack. Choose Inspect route to see the
selection rules or a window to edit the allowed frames.

1. Open examples/square-chain.json. Load examples/special-routes.json
   as a recipe. It turns the duplicate row 1/32 into ID 37 for item
   137 (stat 18) and activates IDs 12 and 38 on rows 1/33 and 1/34.
   The item IDs here are test loadouts. The recipe changes the routes
   for everyone using those rows. Review the shared groups first.
2. Square fails on frame 21 and follows through on 22. Two hits land
   together at 62. Attack at 66 finishes the chain. Move the first
   contact to frame 23 to see why Square needs a hit even with Combo
   Master. A press takes priority over any hit due on its frame.
3. Keep the same recipe. Open leap-chain.json for item 267 or
   horizontal-chain.json for item 271. On the ground, the leap
   needs a second swing. In the air, Square opens at frame 18.
4. Open counter-chain.json with counter-tuning.json. After block
   starts the guard reaction at frame 0. Its free range in slot 168
   now opens at 12. Attack can pick Counterguard (item 268, ID 39)
   while the reaction is free and still running. Without the route,
   the ordinary attack picker runs.
5. Open retaliate-chain.json with recovery-tuning.json. Launched
   starts a blow at frame 0. Item 273 grants stat 101 for Retaliating
   Slash (ID 40). Square works at 8, then Attack links at 52. Change
   Landing frame to 8 and the slash misses its chance. Without a
   slash, regular attacks resume 40 frames after landing.
6. In Magic & MP with Base selected, choose Test Retaliating Slash
   on a launch or Test Counterguard on a block to start a new chain.
   This copies the player, equipment and extra ability items and
   adds the relevant ability for the test. The chain counts from the
   contact. The launch uses the projected landing without a jump.

In JSON, use square=true on a press. Set block=true for a guard
reaction or set landing to the first grounded frame for a launch.
Choose only one of air, block and landing. Square uses the swing
number before the press and checks IDs 37, 12, 38 in that order.
It requires a combo or finisher window during an attack. A missed
press leaves the original attack running. Combo routes accepts
command values square, retaliate and counter for testing the row
selection alone.

Export a combo script
---------------------

Choose Export timeline to save the edited chain as a fixed timeline.
From scripts, the same export is available through the CLI.

    node combat.js "/path/to/mod" --chain ../examples/square-chain.json ../examples/special-routes.json
    node combat.js "/path/to/mod" --chain-lua ../examples/square-chain.json square.lua ../examples/special-routes.json

Run this next to square.lua. No game files are needed for playback.

    local Chain = dofile("square.lua")
    local events, failed = Chain.replay()
    assert(#failed == 0 and #events == 10)
    local player = Chain.new()
    for frame = 0, Chain.last do
        for _, e in ipairs(player:advance(frame)) do
            if e.kind == "hit" then print(e.frame, e.attack, e.power)
            elseif e.motion then print(e.frame, e.input, e.motion, e.slot)
            else print(e.frame, e.input, e.gate) end
        end
    end

Each player delivers events once through the requested frame,
including skipped frames. Create a new player to restart. A rejected
press has no motion. Hit events include the attack ID, battle row,
SubId (sub), power, drive and revenge. Enable enemy damage to include
damage and remaining HP. The failed list contains press frames and
failed contact check names. Re-export after editing the test or recipe.

Test animated blade hitboxes
-----------------------------

1. Start with a compatible folder containing 00battle.bin, 03system.bin
   and these files under obj. Use your own copy of the mod.

       P_EX100.mdlx   P_EX100.mset   W_EX010_30.mdlx   W_EX010.mset

2. From scripts in the editor ZIP, run the command below with Node,
   the .NET 8 SDK and a trusted local OpenKH Apps directory containing
   OpenKh.Kh2.dll and OpenKh.Kh2AnimEmu.dll. The builder compiles the
   included sorabake source in a temporary folder and creates a local
   pose. It refuses to overwrite an existing file.

    node bake-combo.js "/path/to/mod" "/path/to/OpenKH/Apps" "/path/to/mod/obj/P_EX100.skrp"

   For a different 12-bone weapon, append its relative model path,
   for example obj/W_EX010_40.mdlx. Choose the same model in the editor.
   The pose format stores bone counts but no model name. To keep
   multiple poses, put each P_EX100.skrp in a separate folder and
   choose Open combo pose in the editor after selecting a blade.

3. Open the folder in KHDMC Combat Tools and choose Combo chains.
   Open examples/blade-chain.json. The target closes from 300 to
   135 cm. The opening swing misses. Combo Master keeps the chain
   going and two hits deal 48 damage. Open examples/blade-tuning.json
   as a recipe. Group 2 radii increase from 60 to 87 cm. The first
   swing connects on frame 23 and three hits deal 65 damage.
4. Compare Original and Edited. Choose a Hitbox in Projected hits
   to edit its shape. Change Enemy path to move the target. Blue
   marks overlap while in reach, including cooldown frames. Green
   marks actual projected hits. Test Drive gain uses these hits.
   Export controller includes local shape tracks, so keep it and
   the SKRP file local. The Lua pack contains the manual example.

    node combat.js "/path/to/mod" --chain ../examples/blade-chain.json ../examples/blade-tuning.json
    node combat.js "/path/to/mod" --controller-lua ../examples/blade-chain.json blade.lua ../examples/blade-tuning.json

Run this beside the resulting blade.lua.

    local Blade = dofile("blade.lua")
    local _, failed, actor, hits = Blade.replay()
    assert(#failed == 0 and hits[1].frame == 23 and actor.damage == 65)
    local player = Blade.new()
    player:step(0, "attack", {position={z=500}})
    assert(#player:step(23, "wait").hits == 0)
    assert(player:step(24, "wait", {position=false}).hits[1].blade)

In a chain, contact.blade is the model path and contact.keys is a
list of 1 to 64 positions. Start at frame 0 and increase frame on
each row. x is left, y is up, z is forward in cm from the attacker.
Axes default to zero. The target's feet move linearly between keys
and hold after the last key. Lua position={x=0,y=0,z=120} overrides
the path starting on that frame until position=false resumes it.
Distance and Offset still control route selection separately.

The test follows type 6 spheres and ellipsoids in the matching group
against a 170 cm vertical segment with 30 cm radius. The first
overlapping shape in file order wins. Each Lua hit names its shape
and sets blade to true for weapon hits and false for body hits.
The pose strips root motion. Include relative travel in your path.
The test samples whole frames and skips walls and enemy animation.

The builder covers slots 604, 608, 612, 616, 620, 676, 692, 724, 728,
732, 736 and 784 on the 229-bone rig with the blade on joint 172.
Other moves may use a different skeleton. The editor reports a
missing slot if your test needs it. A controller can receive different inputs at runtime.
Blade.unposed lists unavailable slots for this loadout. When such a
move runs, step.unposed gives its slot and it produces no projected
hits. Switch to Assume overlap to test routes without a pose.

Inspect and fit a missed swing
------------------------------

1. Use the pose from Test animated blade hitboxes. Start with a blank
   recipe and open examples/blade-chain.json. Under Blade contact,
   enter frame 23. The top and side views share a scale. Orange
   dashes show the original, green shows the edit and the white
   target follows the path. The table gives each center in X, Y, Z
   order. Click a shape to edit its offsets in Hitboxes.
2. The dotted blue circle shows the smallest whole-cm increase among
   active spheres. At frame 23, shape 7 needs 82 cm. Choose Preview
   radius. The dialog shows the new hit frames and total damage
   before you apply the recipe change. Radius and Height move
   together if they matched. The edit affects every use of this
   shape. Other shapes keep their sizes.
3. Apply to retest. The result changes from Clear to Hit and the
   combo deals 65 damage. Use Undo to return to 48 damage. Jump to
   another window or select a frame in Projected hits. After a hit,
   the shape can still overlap during the repeat delay.
4. Original and Edited switch the table and Save blade CSV. Each
   CSV row covers one active attack shape on one frame. Enabled
   checks the contact span and Reach. Overlap checks geometry even
   with Reach off. Hits counts actual projected copies. The last
   column gives the minimum larger sphere radius for overlap, or
   stays blank for overlaps, ellipsoids and out-of-range values.
   CSV export supports 65536 samples per chain. Keep it local.

The fit uses the chosen frame with contact enabled and all active
shapes clear. An earlier contact can change the combo route or start
a cooldown. Always check the new hit frames before applying a fit.

From scripts, preview a fit, save a new recipe and export its samples.

    node combat.js "/path/to/mod" --fit-blade ../examples/blade-chain.json 23 preview
    node combat.js "/path/to/mod" --fit-blade ../examples/blade-chain.json 23 fit.json
    node combat.js "/path/to/mod" --chain ../examples/blade-chain.json fit.json
    node combat.js "/path/to/mod" --blade-path ../examples/blade-chain.json swing.csv fit.json

Both --fit-blade and --blade-path take an optional existing recipe
as the last argument. Choose a fresh output file for each export.

Run a combo controller in Lua
-----------------------------

1. Load the same four local files as for Square combos. Open
   examples/reach-chain.json in Combo chains. Load the recipe
   examples/special-routes.json. At 22, Square misses because the
   target enters reach on that frame. The regular hit lands at 22,
   enabling Square at 23. The two hits at 63 both count.
2. Check Reach on the first row. The opener now hits at 16 and
   Square works at 22. Use edited results to update the checks.
3. Choose Export controller to save controller.lua. The module
   accepts new button presses and contact changes with this
   loadout, stance, motion windows and selected enemy. Re-export
   after changing the recipe. Use this CLI command from scripts
   to build the example with its original test inputs.

    node combat.js "/path/to/mod" --controller-lua ../examples/reach-chain.json controller.lua ../examples/special-routes.json

The Lua pack includes this example. Run the following code beside
controller.lua. Use a separate actor for each player or restart.

    local Combo = dofile("controller.lua")
    local steps, failed, replay, hits = Combo.replay()
    assert(#failed == 0 and #hits == 5 and replay.damage == 108)
    local actor = Combo.new()
    actor:step(0, "attack", {touching=false})
    local miss = actor:step(22, "square", {touching=true})
    assert(miss.gate == "Miss" and miss.hits[1].frame == 22)
    assert(actor:step(23, "square").motion == 161)
    for _, hit in ipairs(actor:step(66, "wait").hits) do
        print(hit.frame, hit.attack, hit.damage, hit.remaining)
    end

Call actor:step(frame, action, options) once per input or update.
Use increasing whole frames from 0 through 2147483647. Actions are
"attack", "square" and "wait". Skipping frames still processes every
hit. Call "wait" after the last press to collect later contacts.

- Set touching to a boolean to change reach starting on that frame.
  It persists until changed. Contact also requires Preview hits and
  a frame inside the exported contact span. For a host game that
  resolves collisions itself, pass hit=true or false to override the
  current link decision. This leaves projected damage unchanged.
  With automatic links off, hit defaults to true.
- Set target to "locked", "free" or "none", cos to a facing cosine
  from -1 to 1, distance to horizontal cm or dy to cm below the
  player. These affect only that press. Defaults use the saved
  target and facing, 80 cm distance and -60 cm vertical offset.
- Each step reports gate, motion and slot when accepted, and hits
  since the last call. A hit includes frame, attack, row, sub, copy,
  power, drive and revenge. Enemy tests also include damage and
  remaining HP. Read actor.hitCount, power, damage, drive, revenge,
  hp and ko for totals and the first lethal frame. Damage continues
  after a knockout for comparison. Drive is the sum of raw drain.
- Combo.replay() checks the saved presses and hit, power and damage
  totals. It returns steps, failed checks, the actor and all hits.
  Only the selected matchup runs in Lua. Use the editor for sweeps.

Preview repeat hits
-------------------

1. Include obj/W_EX010.mset alongside the files for Combo chains.
   Use Open chain for examples/repeat-hits.json. The hit timeline
   projects weapon attack 1882 at frames 8, 16, 24, 32 and 40. The
   original sums to 150 power and fails the expected 180.
2. Open recipe with examples/attack.json. The first hit uses 60 power
   and the next four use 30 each. Both checks now pass. Switch between
   Original and Edited. The totals add Power, DriveDrain and
   RevengeDamage from each selected battle row. Actual HP loss and
   gauge changes depend on gameplay.
3. Try examples/rapid-hits.json. The shorter intervals produce eight
   hits with 150 total power. Both previous expectations now fail.
   Choose Use edited results and Save chain for a new test. Both
   recipes affect all uses of the edited attack rows.
4. Click a timeline bar for Motion scripts or an attack ID for Attack
   links. Choose power or interval to edit the current battle row.
   Set End frame to 24 to stop before frame 24. Clear the end to
   continue through the last swing. Turning off Preview hits restores
   your manual inputs.

Preview hits uses one enemy and body and weapon ranges 10 and 33.
Within the contact span, clear Reach to move out of range from that
press until the next press or the end of the test. In JSON set
touching to false on that press. It defaults to true on each row.
Even rejected presses update reach. Cooldowns keep running while
out of reach. An earlier connection still counts for follow-ups.
A swing stops at its body motion end or the next accepted press.
A hit on the press frame cannot enable that press. Clear Use projected
hits for follow-ups to drive the chain with manual Hit choices while
still seeing the projection. Assume overlap skips geometry checks.

The first row for each SubId is used in ascending SubId order. The
last row repeats. Windows without SubId 0 or with zero initial power
are omitted from the hit count. Every window has its own hit counter.
An interval of zero prevents a repeat. Four timers are shared across
swings. If all are busy, the hit lands once. Adjacent attacks on the
same group in one file can start a second copy one frame later when
the attack ID changes and the new window lasts at least two frames.

In chain JSON, add a contact object to enable this preview. Its fields
are from (first frame, default 0), until (exclusive end or null),
link (use projected hits, default true), expectHits and expectPower
(optional totals). Omit contact for the original three-file test.
The --chain report lists failed motion frames in failed and failed
totals in contact.failed. Either kind of mismatch returns code 2.
Each hit uses a zero-based window index into contact.windows.

Compare damage against an enemy
--------------------------------

1. With the same four files, open examples/damage-chain.json in
   Combo chains. The level 50 player has item 480 equipped. The
   level 20 enemy on row 48 starts with 128 HP.
2. Load examples/attack.json. The first hit deals 11 damage and
   the next four deal 6 each. The total goes from 29 to 35 and
   the edited chain leaves 93 HP.
3. Choose a damage number to open the matching enemy weakness.
   Set PhysicalWeakness to 0 and apply it. Return to Combo chains.
   The five hits still total 180 power, but now deal zero damage.
   Only the damage check fails. Undo to restore the previous result.
4. Change levels or select another enemy. Use edited results to pin
   the new totals and Save chain to rerun the test with --chain.

The player row selects a character in lvup. Only listed gear adds
Attack and Magic. CriticalAdjust 1 uses Magic, other hits use Strength.
Enemy level selects the HP percentage and Defense in lvpm. The preview
uses the main Health[0] pool. MaxDamage and MinDamage limit the stat
after Defense using ten-thousandths of scaled HP. Each hit multiplies
power by that stat and the low bytes of the elemental and general
weakness percentages, divides by 1,000,000 and rounds up.

This solo estimate skips scripted invulnerability and phase changes.
Standard difficulty and base damage are the defaults. A lethal hit is
marked KO. The chain continues counting damage past zero HP. A zero
damage hit can still enable a follow-up if its power is positive.

In chain JSON, contact.enemy needs row (zero-based enmp row). Set
level and playerLevel from 1 to 99. Both default to 1. Optional
expectDamage checks the entire chain including overkill. The report
includes contact.damage and per-hit damage, stat and remaining HP.
Omit enemy to keep the power-only timeline.

Compare matchups and edit enemy levels
--------------------------------------

1. In Combo chains, open examples/level-chain.json with the same four
   files. Compare matchups tests enemy row 72 against a level 50
   player at each enemy level. The chain defeats levels 1 through 14.
2. Open examples/level-curve.json as a recipe. The level 20 enemy now
   has 152 HP. The fourth hit defeats it on frame 101. The graph shows
   the share of HP left. Select Only show changed results to see the
   ten affected levels. Select a level to load it into the timeline.
3. Try all enemy rows to compare the 230 entries at your chosen levels.
   Player levels keeps enemy level fixed. Equal levels varies both at
   once. Every matchup reuses the same contact frames within a run.
   The comparison CSV always includes all rows, even when filtered.
4. Select Use edited results and Save chain to check the entire set
   later. Changing an edit shows failures on the affected rows. Save
   results includes both original and edited reports.

To make the sample recipe from scratch, clear recipe edits and open
Battle tables. Choose Enemy levels (lvpm) and HpPercent. Enter first
level 10, last level 20, first value 34 and last value 38. Preview
level curve and review the changes before applying. Level 10 already
matches. Each intermediate level rounds to the nearest whole value,
with halves rounded up. Restore a field or undo the entire change.

Enemy level edits apply to all enemies using those levels. HpPercent
scales the HP pools from the Enemies table. Defense affects damage
taken. Incoming damage subtracts player Defense from Strength, caps
the result at MaxStrength, then raises it to at least MinStrength.
Use 1–65,535 for HpPercent and 0–65,535 for the four stats. The CSV
uses lvpm/1 through lvpm/99. The final word per level is preserved. The comparisons assume positive main HP.

In chain JSON, contact.enemy.sweep accepts "enemy", "player", "both"
or "roster". Omit it to test a single matchup. Optional expectSweep
lists [HP, total damage, first KO frame or null] in level order or
enemy row order, starting at row 0 for the roster. The --chain report
includes contact.sweep. A mismatch adds "matchups" to contact.failed
and exits with code 2. The comparison CSV is for analysis. Use the
lvpm table CSV for importing level edits.

Replay Fire, Magnet and Reflect
--------------------------------

Choose a compatible folder with 00battle.bin and 03system.bin. Load
examples/area-tuning.json with Open recipe. In Spell volleys, use
Open test to load each of these examples. The same recipe works for
all three. Select a hit frame to inspect the target and spell volumes.

* examples/fire.json moves the caster forward by 1 cm per frame.
  Increasing FireRadius from 200 to 260 cm changes one hit to three
  on frames 0, 18 and 36. Try an air cast or switch to Final. Both
  rings in Final share one attack timer.
* examples/magnet.json starts out of reach. Increasing MagnetRadius
  from 300 to 380 cm catches the target on frame 0. Four hits come
  from the pull and four from the core. Turn off Pull target to
  isolate the effect of movement. The seed repeats the orbit.
* examples/reflect.json counts four blocks. Lowering Burst2Hits to
  four unlocks the second tier and changes a miss to four hits.
  The barrier lasts 55 frames. Each burst has its own hit timer.
  Enable Fixed thresholds (5 / 10) to match the Garry's Mod bridge.

These tests use an unobstructed path and preset cast heights. Magnet
uses normal spell rows and models one movable enemy. Lock-on starts
the effect at the target. The floor can raise the center. The test
skips obstacles, props and animation-specific release points. Reflect
takes the number of blocked hits as input.

In test JSON set spell to "fire", "magnet" or "reflect". For Fire
and Reflect, advance is forward movement in cm per frame. Set air
for Fire or Magnet. Magnet accepts lock, pull, seed and floor (null
disables the floor). Reflect accepts blocks and fixedTier. Each
expected hit is [frame, part, attack ID, Sub ID, power]. Use Save
test to keep the settings and Use edited results to set expectations
before saving.

Test spell damage against enemies
---------------------------------

1. Select a compatible folder containing 00battle.bin and 03system.bin.
   In Spell volleys, open examples/thunder-damage.json as a test. The
   original cast deals 48 damage and leaves the enemy with 3 HP.
2. Load examples/quick-bolts.json with Open recipe. Return to Spell
   volleys. The edited cast hits five times for 16 damage each. Hit
   four defeats the enemy on frame 25. Both runs count every accepted
   hit, including hits after the first KO, for a consistent comparison.
3. Choose Compare 128 spreads. This opponent goes from 7 to 11 KOs.
   Replay new KO and Replay lost KO load seeds where the outcome
   changed. The test keeps your original checks as you switch seeds.
4. Under Compare matchups, check all enemy rows or change which levels
   vary. Selecting a row loads its HP and damage in the hit table.
   Choose a damage value to edit the enemy's elemental weakness.
   Select Use edited results and Save test to pin hit order, total
   damage and the selected comparison. Export comparison CSV saves
   the original and edited results for analysis.

To add damage to any volley test, choose an enemy row. Player row
controls the character and equipped abilities. Enter
equipment item IDs for all active weapons and gear at cast time.
Forms do not add equipment automatically. With Apply equipped boosts
on, item 409 adds Blizzard Boost and 410 adds Thunder Boost. Extra
ability IDs add copies to any already equipped. Spells have no swing
count. Player immunity only changes contact timing.

Damage uses the same solo main HP, level stats, Defense, minimum and
maximum damage, resistances and difficulty as Combo chains. It uses
the attack row's stat and element. The projection skips scripted
invulnerability, boss phases, extra HP pools and live map collisions.
Use Off for a hit test without enemy stats.

Test JSON can include matchup with player (player row), gear and
extraItems (item ID lists), and enemy. The enemy fields work like
contact.enemy in Combo chains. The top-level player flag still means
player immunity. --volley adds damage, per-hit damage and HP left,
and an optional sweep. A failed check returns exit code 2. --spread
uses the selected matchup only and ignores expectations. It adds mean
damage, KO counts and each seed's damage and first KO frames to the
comparison. A null KO frame means the enemy survived.

Compare Thunder casts
----------------------

Open a folder with 00battle.bin and 03system.bin. In Spell volleys,
choose Open test and select examples/thunder.json. Use Open recipe
for examples/quick-bolts.json, then return to Spell volleys. The recipe
changes only the delay for Final's level 1 finisher. The original lands
three hits. At one frame of delay, five bolts hit the moving target.

Choose Compare 128 spreads to see how often the same timing change
helps. In this sample, 22 casts gain hits, four lose hits and 102 stay
even. The average rises from 1.95 to 2.12. Replay a gain or loss to
load that seed. The saved single-cast check stays in place, so a
different result can fail it. Use edited results to set new checks.

The timing strips show original frames in blue and edited frames in
green. Select a bolt to jump to its first edited frame. Side view
shows the column and the floor. Choose a hit's power to edit its
attack row, or Tune Thunder to adjust delay, duration and shape.

- Positions are in cm from the caster. The target moves right by Drift
  each frame. Aim at target uses its starting position. Without aim,
  the point is 300 cm ahead and 80 up. Master aims 800 cm out at 45
  degrees to the right and 80 up.
- Set Floor height for a flat surface or leave it blank for air only.
  Each strike checks its own height above the floor. A gap equal to
  the ground check counts as air. Base uses the normal row's ground
  check for both casts. Form casts use their selected row.
- Base and normal Wisdom cast one bolt. Wisdom's finisher adds three
  around it every eight frames. Master strikes four times along a
  line at 16-frame intervals. Final adds two or seven scattered bolts
  at eight-frame intervals. A saved seed repeats the spread in the
  editor. In-game randomness and map geometry can change the result.
- A ground strike (250) or air strike (251) gets the first chance to
  hit. Its column (249) shares the same repeat timer. Up to four bolts
  can have repeat timers. Player immunity blocks other bolts for 30
  frames. Power is the sum before defense and damage calculations.

Use --volley with a test containing "spell": "thunder". The ordered
checks are [frame, bolt, attack, sub ID, power]. Bolt numbers start at
one. The JSON bolt window includes start and excludes end. Delay and
duration together can span up to 3,600 frames per bolt.

Use --spread for Final Thunder with an optional recipe. Each pair of
casts uses the same seed, starting with the seed in the test. Save
comparison exports the same JSON as the command line. It includes
each pair's seed, hit count and raw power, plus mean hits and power.
The comparison ignores single-cast expectations. Use --volley to
check them.

Replay Blizzard volleys
------------------------

Open a folder with 00battle.bin and 03system.bin. In Spell volleys,
use Open test for examples/volley.json. The check fails on purpose with
the original settings. Open examples/homing.json as a recipe and return
to the test. Raising the turn rate to 0.1 radians per frame brings all
five shards to the moving target. Choose frame 28 to see the first three
contacts. Choose a power value to edit its battle row or Tune Blizzard
to change the cast. Apply edits before switching tabs.

Each test follows one shot for up to 3,600 frames. The origin is the
emitter, midway between the hands for Final. The target is an upright
cylinder. Forward (x), Up (y), Right (z), radius (r), half height (h),
wall distance and hand gap use cm. Drift adds to Right every frame.
The optional wall stops a shard before its center reaches that plane.
The side view shows height. Contact uses all three axes in both views.

- Base and normal Wisdom shots travel straight and pierce.
- Wisdom finishers fire five shards. Lock-on enables homing.
- Master fires seven fixed paths and always uses the normal row.
- Final uses both hands for normal shots. Finisher shots 1 and 3
  use the right hand, 2 and 4 the left, and 5 both. Set gap to the
  distance between emitters. Test each shot separately.

Hits use attack 248, its sub IDs, switch conditions and repeat intervals.
Player immunity prevents different shards from landing for 30 frames
after a hit. Power sums the raw values of accepted hits. The test skips
defense, other targets, world geometry, caster movement and reflection.

Use edited results sets an ordered list of [frame, shard, sub ID, power]
checks. Frames begin at zero and shard numbers at one. An empty list
requires a miss. Clear checks removes that requirement. Save test keeps
the setup and checks separate from the recipe. Save results adds both
runs with their paths. The command line runs one case with an optional
recipe, skips path coordinates and returns JSON. Exit codes are 0 for
success, 2 for a mismatch and 1 for invalid input.

Tune spell effects
------------------

1. Open 03system.bin and choose Spell tuning. Select Blizzard and
   magi/0 (Base, level 1 normal). Open examples/frost.json as a recipe
   and return to Spell tuning. The edited shot lasts 28 frames,
   travels 70 cm per frame and has a 100 cm radius. Its leading edge
   reaches 1,990 cm. The original reaches 1,240 cm.
2. Expand Test a target. Leave Forward at 1400, Up at 0, Radius at 30
   and Half height at 80. Move Frame after cast to 20. The green shot
   overlaps the target. The dashed blue original is still short.
3. Edit any displayed value to preview it. Apply row keeps the visible
   fields in your recipe. Discard draft returns to the recipe. Restore
   spell resets only that spell on the selected row.
4. To build the example yourself, start with a blank recipe, choose
   magi/2 as the source for magi/0 and select Preview copy. Review
   the three Blizzard changes. Apply them together or cancel.
5. With 00battle.bin and compatible player motions loaded, the links
   below the diagram open the world 0 Magic row and matching cast
   events. A motion needs a frame trigger of type 17 whose first
   parameter matches the motion ID. Some modified motions have none.
   Magic & MP also links back through Tune base effect.

The magi sheet holds 24 records. Base uses rows 0–5, Wisdom 10–15,
Master 20–25 and Final 30–35. Each pair covers a level from 1 to 3.
The first row is normal, the second a finisher. Master uses the normal
row for both casts. Some spells lack a separate finisher. Editing an
unused row has no effect until a script reads it. CSV export includes
all six spells. Burst2Hits and Burst3Hits are integers. All other
fields are 32-bit decimals. Use nonnegative values.

The preview draws one local cross section. The origin is the effect
center or projectile start. Frames start at zero. A target is an
upright cylinder in the same plane. Overlap tests geometry only.

- Fire uses the ground ring centers and treats lifetime 44 as 42
  active frames. Height is half height.
- Blizzard follows a single straight path without walls or homing.
  Travel ends after lifetime minus one steps. Turn is in radians.
- Thunder draws one bolt and column at the impact point after a delay.
- Cure checks the target center strictly inside the horizontal radius.
- Magnet pulls during the 16-frame lead, rise and hold. The fade has
  no pull. Forms also have an inner volume after the lead.
- Reflect shows a 55-frame barrier and checks the burst against a
  target. Set Blocked hits to test the two thresholds in this row.
  The second burst phase adds 20 cm to both axes. The preview uses
  the local table values, including form-specific thresholds.

--spell-view takes a magi row, spell name, frame and blocked hit count.
Optionally add forward position, vertical position, radius and half
height in cm. A recipe may come last. The JSON report includes the
shapes and, with a target, the overlap result. --copy-spell takes two
magi rows and fire, blizzard, thunder, cure, magnet, reflect or all.
Use preview or a new JSON filename, then an optional input recipe.

Build a style meter
-------------------

Open examples/style-tuning.json as a recipe. In Style & EXP, choose
Open test under Style replay and select examples/style.json. You can
use the meter, replay and Lua export without any game files.

1. Compare Original and Edited. The first award changes from 400 to
   450. Rank 1 recovery raises it to 600. Two capture pulses and one
   Motion 249 award bring the edited meter to rank 2 and 1650 points.
2. The first twelve decay ticks turn glow off at exactly 1590 points.
   On tick 79 of the next row the gauge crosses below 1200 and drops
   to rank 1. The edited recovery value takes it to 600.
3. Change the awards, decay per tick or recovery points. Use edited
   results saves the new expectations in the current test. Save test
   and Save recipe separately. Save results includes the rank changes
   inside each row. Reset style & EXP resets the meter settings too.
4. Choose Export Lua meter to save a standalone style.lua. Create a
   meter for each player. Call step once per award or decay tick.

    local newMeter = dofile("style.lua")
    local meter = newMeter(0)
    local points, rank, glowing = meter:step("event75")
    meter:step("adjust", 125)
    meter:step("decay")
    print(meter.points, meter.rank, meter.glow)

To try the eight example checks from the scripts folder, run

    node combat.js . --style-lua style.lua ../examples/style-tuning.json
    lua style-demo.lua

The module works with Lua 5.1, LuaJIT and current Lua. Your script
supplies events and draws the display. For a local OpenKH build, the
style settings instead patch the controller in obj/P_EX020.mdlx.
Meter recipes require the style editor introduced in version 1.53.

Style test format

- Optional points starts the meter at 0–10000 with its current rank.
  The default is zero. Starting points do not cause recovery.
- Supply 1–64 events. Each has an action and optional count of 1–10000
  repeats (default 1, up to 60000 total). event75, capture and motion249
  apply one award from the respective controller check. decay subtracts
  one tick. adjust takes a signed amount from −10000 to 10000 and can
  represent your own bonuses or penalties. The test assumes each action
  fires. It skips motion, target and mission conditions. Omit decay
  while paused. The replay checks rank and glow after every repeat.
- Use exact single-precision values. The meter clamps at 0 and 10000.
  Reaching a rank threshold counts. Glow requires strictly more than
  its threshold. A rank increase raises points to at least the new
  recovery value. A rank decrease sets points to that rank's recovery
  value. Reaching zero clears the rank. Keep each recovery value inside
  its rank, with positive recovery for rank 1.
- Optional expect checks [points, rank, glow] after the last repeat.
  Glow is true or false. The command exits with 2 on a mismatch and
  1 for invalid input. The recipe's optional meter object accepts
  event75, capture, motion249, decay and recovery1 through recovery7.

Test Drive and Anti Form
------------------------

1. Open a compatible folder with 00battle.bin and 03system.bin. In
   Drive, open examples/drive.json as a test. Attack row 157 earns
   nine points, leaving 297. Wisdom needs four bars on this setup.
2. Open examples/drive-tuning.json as a recipe. The hit now earns
   twelve points and Wisdom costs three bars. On frame 1 the gauge
   empties and Wisdom starts with 2160 frames. Two hits shorten the
   form, a drop restores time and the form expires on frame 2137.
3. Use the cost buttons, Gauge settings or Anti chances to edit the
   source rows. Use edited results to save new expectations in a test.
   Save the recipe separately to keep the table edits.
4. Clear the recipe and open examples/anti.json. With ten Anti points
   and seed 1, Valor rolls 0 against a 25% chance. Anti takes the
   remaining gauge. Orbs shorten it and revert is locked until Field.

For a combo, include obj/P_EX100.mset and obj/W_EX010.mset. Load
examples/drive-chain.json with the tuning recipe, or choose Test Drive
gain on the Combo chains hit timeline. Five contacts earn two points
because each gain rounds down separately. The chain is saved with the
test. Drive recalculates contacts for each recipe, including hits on
the action frame before that action. Detach combo removes these hits.

Test mission odds

Choose a folder containing the two tables and msn/us/BB04_MS201.bar.
Open examples/mission-drive.json as a test. Valor rolls 48 against a
25% base chance doubled to 50%. Anti triggers and prevents a battle
revert. Load examples/mission-odds.json as a recipe. The multiplier
falls to one and the same roll keeps Valor. Choose Edit multiplier
to open the mission header. Set AntiformMultiplier and Apply row.
The chances beside each threshold include the selected multiplier,
capped at 100%. A zero multiplier prevents Anti.

Export a Lua gauge

Export Lua gauge saves drive.lua with your edited costs, form time,
hit and orb rules, Anti odds, mission multiplier and current replay.
The export resolves attack and drop rows into numbers. Linked combo
hits keep their projected timing. Export again after changing a combo.
The standalone Lua pack includes this module built from drive.json
and drive-tuning.json. It runs without a game or editor.

    local Drive = dofile("drive.lua")
    local gauge = Drive.new({points = 288})
    local hit = gauge:step(0, "hit", {drain = 16})
    local entry = gauge:step(1, "Wisdom")
    print(hit.points, entry.form, entry.frames)
    local rows, failed = Drive.replay()
    assert(#failed == 0)

Drive.new() creates a fresh gauge. Its optional table takes the same
starting settings as a test, plus multiplier (0–255) to override the
exported mission multiplier. The embedded replay has its own gauge.

- Call gauge:step(frame, action, options) in increasing frame order.
  Ties run in call order. Pass a whole frame from zero. Use the test
  actions below. Instead of row, hit takes drain and drop takes both
  small and big orb counts. These three values range from 0 to 255.
  Options include count, relaxed and per-event boss and charging.
- Each call returns a snapshot with points, form, left, total, frames
  (rounded up), anti, action, frame and result. Check result for
  refusals. When a roll occurs, roll.value and roll.chance show the
  draw and effective percentage.
- Drive.replay() returns one snapshot per test event and a list of
  failed event numbers starting at one. Saved checks are preserved.
  Events without checks use the edited results at export time. Lua
  replays already resolved hits. They do not calculate collisions.

Drive test format

- bars (3–9, default 9), points (0 to bars x 100, default 0), level
  (1–7, default 1 for all forms), anti (0–65535, default 0) and seed
  (1–4294967295, default 1) are integers. boss and charging default
  to false. Optional chain takes a combo test with contact enabled.
  The Drive charging switch applies throughout, including the combo.
- Optional mission is a verified mission path such as msn/us/BB04_MS201.bar.
  It multiplies the Anti percentage. Omit it for a multiplier of one.
- Supply 1–64 events in order. Each has a whole frame (0–999999) and
  action. Ties run in list order. Use hit with a zero-based atkp row
  or drop with a przt row. Both use the row number in row, not the
  attack ID. small and big collect one or three points. These four
  actions take an optional count (1–999). Other actions are wait,
  revert, Valor, Wisdom, Limit, Master and Final.
- relaxed (Field) applies from the preceding event through this action.
  It scales elapsed time by DriveTimeRelax and prevents Anti entry.
  The roll still advances. Optional expect checks [points, form,
  frames left rounded up, Anti points]. Use "Base" outside a form.
  The command line exits with 2 on mismatches and 1 on invalid input.

Each bar holds 100 points. In Base, DriveDrain scales by DriveEnemy
except on bosses. MP Charge scales hit and orb gain by MpDriveRate.
A form starts with (level + 2) x DriveTime frames. Hits spend
DriveDrain x ChangeTimeSubRate, scaled by ChangeTimeEnemy except on
bosses. Orbs restore ChangeTimeAddRate frames per point up to the
starting duration and subtract time in Anti.

For eligible entries, the first form 6 row whose Exp is at most the
current Anti points supplies the roll percentage (Unk1). Entry adds
one Anti point after rolling. Anti spends its own command cost down
to zero, subtracts AntiFormSubCount and starts with
(AntiFormDriveCount + 1) x DriveTime frames. Final skips the roll
and subtracts FinalFormSubCount.

Entry and expiry are immediate. The test skips transition animations,
party checks and mission rules beyond the Anti multiplier. Linked
combos project contacts only.
They keep their moveset through form changes and skip enemy damage
and combo expectations.

Time recovery items
-------------------

1. Select a compatible folder with 00battle.bin, 03system.bin and
   obj/P_EX100.mset. In Magic & MP, open examples/rescue.json as a
   test. A hit on frame 55 cancels the Mega-Potion before it is
   spent. MP Charge blocks Fire on frame 132.
2. Load examples/early-items.json with Open recipe. The spend trigger
   moves from frame 18 of the motion to frame 12. The Mega-Potion
   starts on frame 40, spends on 52 and heals on 82. It restores 53 HP
   to the caster and 27 to the ally. The Mega-Ether ends MP Charge
   before Fire on frame 132. The caster has 88 MP after the spell.
3. In Recovery items, select Spend to change the trigger or Free to
   change the range for another command. Select the item name to
   edit its recovery percentage in Flag1. Choose Item Boost to tune
   ItemUp and MpToMpDrive. Those two settings affect every item.
4. Turn on Limit items and enter up to eight IDs. Repeat an ID for
   another use. An empty list with the limit on means no supplies.
   Turn the limit off for unlimited stock. Use edited results checks
   timing and outcomes when you save and replay the test.

Choose an item in the action list or use Add to MP test on its row
under Equipment & commands. For JSON, use a string like "item/5" for
action. The optional stock array contains numbers such as [5, 6].

  1  Potion        HP             5  Mega-Potion   Party HP
  2  Hi-Potion     HP             6  Mega-Ether    Party MP
  3  Ether         MP             7  Megalixir     Party HP and MP
  4  Elixir        HP and MP

Enable party HP to simulate damage, KOs and healing. To track MP on
an ally, fill in both mp and maxMp. Ally MP starts outside charge.
Party items reach all allies regardless of distance. A full bar
still consumes the item. The test uses the supported item IDs for
HP and MP, and treats bit 1 of Flag0 as the party flag.

Each Item Boost (411) adds ItemUp percent to the amount, up to three
copies. For example, 40 percent with one 50 percent boost restores
60 percent. Round up with a minimum of 1. Flag1 of 255 restores a
full bar and skips boosts. During MP Charge each MP of recovery
subtracts MpToMpDrive from the charge counter. Reaching zero refills
MP. Pause freezes natural recharge only.

Use the frame when the motion starts. The test reads frame trigger
6 and range 2 from slot 38 (Final uses 36) of the selected form's
player motion. Without that file it uses the displayed preset of 18
to spend and 36 to unlock. A timing edit requires its matching file.
The test assumes grounded, legal starts and a fixed form. Only item
motions lock commands. A damaging hit interrupts the motion. Hits
before spending return the item. A KO after spending prevents the
heal. Spending and recovery happen before input on the same frame.

Recovery arrives 30 frames after spending, even if the motion has
ended. The item report follows queued effects past the last input.
Add a wait event to see the resulting bars at a specific frame.
An optional expectItem checks [outcome, spend frame, effect frame].
Use null for a frame that never happens. Outcomes are used, busy,
empty, cancelled or KO. Optional expectAllyMp checks MP after an
event in ally order. Use null for an untracked ally.

Test Cure and party HP
----------------------

1. Choose a compatible folder with 00battle.bin and 03system.bin. In
   Magic & MP, use Open test to load examples/cure.json. The caster
   starts at 10 HP, heals to 16, takes 9 damage and cannot cast again
   on frame 90 while MP is charging.
2. Load examples/party-heal.json with Open recipe. Return to Magic & MP.
   Cure now costs 20 MP, reaches 360 cm and uses 200 caster power.
   The second cast succeeds. The caster ends at 25 HP with 60 MP.
   The ally at 280 cm reaches 30 HP. The ally at exactly 360 cm stays
   at 12 HP. Set the second distance to 359 to bring both into range.
3. Select a power in HP after each event to edit the caster or ally
   attack. Select a radius to open Spell tuning. Add to MP test adds
   the normal Cure row and sets the form for the whole sequence.
4. Use edited results records MP, charge time and HP after each event.
   Save test keeps the checks. Clear checks before changing party size.

Enable Track party HP to add healing to an existing MP test. Choose
one form and a caster level. Enter equipment IDs for all active gear.
Set starting HP or leave it blank for full. Add up to two living allies
with fixed horizontal distances. Only the caster takes hits.

The test uses local attack 708 for the caster and 709 for allies.
Cure, Cura and Curaga use normal rows for Base, Wisdom, Master and
Final. Each heal uses Power times Magic divided by 100, rounded up.
Magic includes gear and has a minimum of 1. Healing stops at max HP.
An ally must be strictly inside the radius. Height has no effect.

With Leaf Bracer (402), a Cure cast on frame 0 prevents damage through
frame 59. The hit on frame 60 gets through. Enter hit damage after
defense, before Leaf Bracer. MP Rage uses actual HP lost. Pause only
freezes recharge. Blocked casts give no healing or protection. At zero
HP the caster cannot cast again. Refill MP only restores MP.

In --mp tests, optional health takes level (1 to 99), form, hp and
allies. Each ally has hp, maxHp and distance in cm. Optional expectHp
on an event lists the caster's remaining HP followed by ally HP in
input order. A step reports hp and leaf frames left. A successful
healing cast adds cure with radius, attack rows and gains per target.

Edit spell costs and test MP
----------------------------

1. Select a folder with 00battle.bin and 03system.bin. Open Magic & MP
   with a blank recipe. Choose Open test and load examples/casts.json.
   The player starts with 20 MP. Two Fire casts cost 12 MP each. The
   second cast starts MP Charge and three later casts are blocked.
2. Load examples/quick-charge.json as a recipe. Fire now costs 10 MP
   on command 49. The second cast leaves 0 MP with no recharge. MP
   Rage restores 12 MP after a 12 HP loss. Cure uses all MP and starts
   a 2,000-frame recharge. The spell at frame 200 is blocked. Fire
   at frame 2120 succeeds, leaving 90 MP. All six checks pass.
3. Choose Fire 1 (Magic row 0) under Spell cost. Set Scope to All
   levels and worlds and enter 7. Preview cost lists three commands
   shared by six Magic rows. Apply changes and return to Magic & MP.
   Check the new results or undo the entire edit. Linked command
   changes only the chosen command, including every row using it.
4. Select a spell frame in the results to edit its Magic row. Its
   cost links to the edited command. Player MP opens the starting
   player row. Charge time opens the selected party movement row.
   MP abilities opens the global ability settings.
5. With obj/P_EX100.mset loaded, choose an edited MP result to copy
   player, equipment, extra abilities and charge state into Combo
   chains. This keeps the current presses and holds the charge state
   constant for the whole chain. Try frames 120 and 2120 with Berserk
   Charge (395) to compare Strength and finisher availability.
6. Choose Use edited results to record MP and charge frames left after
   each step. Save test preserves the checks for later runs. Save results
   includes the original and edited reports. Only recipe edits affect
   the mod. Changing the test loadout does not equip items in game.

The test reads Magic (magc) and follows each row's Command to the
battle command (cmd) with Execute 2. Costs are whole MP from 0 to 254.
255 spends all MP and always starts MP Charge. A spell that costs
more than the current pool can still be cast, including at zero MP.
During recharge all casts are blocked until the pool refills at once.

Player and party movement are independent selections. Set party to
the physical prty row that supplies MpChargeTime. The rate starts at
1 per frame. Each copy of MP Haste (413), Hastera (421) and Hastega
(422) adds the corresponding MpHaste, MpHastera or MpHastega value.
For MP Rage (412), multiply HP lost by DamageAspir and the number of
copies, divide by max HP and round down. No MP returns from damage
while charging. These four settings start at zero in the supported
mod. The sample sets MpHaste to 0.5 and DamageAspir to 60.

Test JSON takes player and party row numbers (default 0), optional
maxHp, maxMp and starting mp, plus gear and extraItems arrays of up
to 32 item IDs each. Blank maxima use player row values. Starting MP
defaults to full. Supply 1–64 events in increasing frame order from
0 to 999999 at 60 frames per second. Each action is a Magic row
number, a recovery item key or one of the following strings.

  attack Calculate damage from the attack ID and defense settings.
  hit    Enter lost after defense, before Leaf Bracer.
  fill   End charge and refill MP.
  wait   Advance the clock without spending MP.

Set paused to true to freeze charge since the preceding event, for
example during a Limit. Optional expect holds [MP, charge frames left].
--mp prints the edited report and returns 2 for failed checks, 1 for
invalid inputs or 0 on success. The test assumes legal cast frames.
It skips animation locks and offensive spell effects. Omit health
to test MP alone.

Export magic and recovery to Lua
---------------------------------

Load 00battle.bin and 03system.bin. In Magic & MP, open examples/mp.json
as a test and examples/mp-tuning.json as a recipe. Choose Export Lua MP.
The standalone pack includes this example as mp.lua. The generated
script runs without game files. It includes the selected party and
loadout, the spells and items in your test, and a replay. Add an
event for each spell or item you want to call in your script.

    local MP = dofile("mp.lua")
    local rows, failed = MP.replay()
    assert(#failed == 0, table.concat(failed, ", "))

    local actor = MP.new()
    local potion = actor:step(0, "item/5")
    actor:step(18, "hit", {lost = 9})
    local fire = actor:step(48, 0)
    assert(potion.item.outcome == "used" and fire.hp[1] == 37)
    local cure = actor:step(60, 18, {distances = {360}})
    assert(cure.charging and cure.hp[2] == 20)

MP.new() creates an independent actor. Pass a number to override
starting MP. Use increasing whole frames at 60 fps, one action per
frame. Spell numbers are Magic rows. Use "fill", "wait" or "hit"
as in the test. Pass {paused = true} to pause natural recharge since
the previous event. On Cure, supply one horizontal distance in cm
per ally or omit distances to use the test positions. At 360 cm the
ally is exactly on this recipe's radius and receives no healing.

Read mp, left, charging and berserk on the returned state. For example,
pass charging to a Drive gauge in the same folder.

    local gauge = dofile("drive.lua").new()
    local state = gauge:step(61, "hit", {drain = 16, charging = cure.charging})
    print(state.points)

HP includes the caster at hp[1]. Ally MP starts at allyMp[1], with
false for untracked allies. stock lists remaining item IDs when limited.
Keep the item record to see a later cancellation or KO. Step through
the effect frame with "wait" to see delayed recovery. MP.replay()
checks your expectations, freezes any unspecified results at export
and returns the event rows and one-based indices of failed checks.
For custom actions, adjust the local actions table in the Lua script
or edit the test and export again.

Test incoming damage
--------------------

1. Choose a folder containing 00battle.bin and 03system.bin. Start
   with a blank recipe. In Incoming damage, choose Open test and load
   examples/survival.json. The first group bypasses Guard. The next
   two hits are blocked. Once More keeps the player at 1 HP until a
   new attack knocks them out on hit 12.
2. Load examples/hit-limit.json as a recipe. It lowers MaxStrength
   from 30 to 18 for every level 99 enemy. The four steps now end at
   37, 37, 5 and 1 HP. Second Chance saves the player on hit 12.
3. Select Level limits, Player defense or an armor stat to edit the
   source rows. Select a power value to edit that hit. In Attack links
   choose Add to incoming damage test to append an attack.
4. Use edited HP pins the expected HP after each step. Save test keeps
   the setup and checks. Save results includes both runs. Only recipe
   edits affect a mod built from the editor.

In test JSON, player selects a starting player row (default 0).
playerLevel and enemyLevel run from 1 to 99. Set maxHp for story
bonuses or use the player's starting HP. Set hp to start hurt.
difficulty scales incoming hits by 50% on Beginner, 100% on Standard,
200% on Proud and 400% on Critical under KHDMC's full HP rules.

armor takes up to four Equipment stats IDs in slot order. Each adds
Defense and multiplies General resistance, rounding up each time.
Try 9 35 35 35 for 47% or 35 35 35 9 for 48%. Equipped player abilities
and armor abilities count automatically. extraItems adds up to 32
ability item IDs. Second Chance (415) needs more than 1 HP. Once More
(416) needs a continuing combo. Damage Control (542) applies at or
below 25% HP per copy and halves damage, rounding up. Change the HP
fraction (DefenseMaster) and percent taken (DefenseMasterRatio) in
Equipment & commands under Ability boosts.

attacks takes 1–64 steps. Each needs an id with SubId 0. Set count
to 1–32 hits. Each repeat uses the highest SubId up to the number of
prior hits in that step. Set guard to true to block type 0. Type 1
bypasses Guard. Other types are unsupported. Set linked to true to
carry a combo from a damaging hit in the previous step. Each step
restarts the SubId count. The preview assumes contact and front-facing
guards. It skips timing, invincibility and elemental defenses.

Set expect on a step to check HP, including zero after a knockout.
--incoming prints the hit list and step results. A failed check exits
with code 2. Invalid inputs exit with code 1.

Recover from a launch
---------------------

1. Load a compatible local mod folder with 00battle.bin, 03system.bin,
   obj/B_MU100.mset, obj/B_MU100.mdlx and obj/P_EX100.mset. In Magic
   & MP open examples/recovery.json. The hit at frame 19 leaves 70 HP.
   Both jumps are early. With the original 16-frame delay, try frame 35.
2. Load examples/recovery-tuning.json as a recipe. The delay drops to
   eight frames. Jump at 26 still fails. Jump at 27 now works. Select
   Jump, Ready and Land under the graph to inspect the new trajectory.
   Potion is busy at 46, starts at 47 and restores full HP at 95.
3. Choose Jump delay to edit the shared player row in Movement. Set
   BlowRecoveryTime in frames, BlowRecoveryV in cm per frame and
   BlowRecoveryH in cm. Check which slots share your row. To change
   the motion, choose Immune, Hold height or Free in Magic & MP.
   Holding height from the start cancels the upward arc. The target
   falls from rest when the hold ends.
4. Choose Aerial Recovery for a jump press. Equip ability 158 through
   the loadout or extra items and enable hit reactions. Set Left (dx)
   and Forward (dz) between -1 and 1. Nonzero input sets direction at
   full speed. Two zeros stop sideways travel. Early presses are lost.

A recover event can pin expectResult to early, off (missing ability),
mode (outside an airborne launch), KO or recovered. Base and Master
use P_EX100 slot 162, Wisdom uses P_EX100_MAGF slot 162 and Final uses
P_EX100_ULTF slot 160. Load the corresponding local .mset under obj.
The preview uses range 3 for gravity hold, 27 for immunity and the
first range 1 opening for control. Ends are exclusive. Contacts during
immunity still count. The preview omits parries and steering after
the press. Follow-up commands do not simulate their own movement.

    node combat.js "/path/to/mod" --mp ../examples/recovery.json ../examples/recovery-tuning.json
    node combat.js "/path/to/mod" --mp-lua ../examples/recovery.json recovery.lua ../examples/recovery-tuning.json

Run this next to the exported module. The actor accepts custom inputs
when the test includes a recover event. MP.trace alone has no inputs.

    local MP = dofile("recovery.lua")
    local rows, failed = MP.replay()
    assert(#failed == 0 and rows[3].jump.free == 47)
    local actor = MP.new()
    local jump = actor:step(27, "recover", {dx = -1})
    assert(jump.result == "recovered")
    print(actor:position(47))

Test an enemy hit window
------------------------

1. Open a compatible folder with 00battle.bin, 03system.bin and
   obj/B_MU100.mset and obj/B_MU100.mdlx. In Magic & MP load
   examples/sidestep.json as a test. The first hit on frame 6 costs
   15 HP and cancels the Potion. Guard blocks the repeat on frame 22.
2. Open examples/sidestep-tuning.json as a recipe. The attack radius
   drops from 220 to 200 cm. Guard now catches the first hit on frame
   8. The next hit on frame 24 costs 8 HP and restores 8 MP with the
   edited MP Rage setting. Dodge avoids the third hit. The Potion
   takes effect on frame 48, leaving 72 HP.
3. Select a contact to see both outlines from above and from the side.
   Edit Target path or choose Add position. Use the Slot, Group and
   Attack buttons to edit timing, reach and damage. Use edited results
   saves the expected contact frames along with the MP and HP checks.
4. For another clip choose Test in Magic & MP in Motion scripts or
   pick a range under Enemy hit window. Load the matching motion and
   model. Fixed shapes work directly. For shapes attached to bones,
   use Open pose with a matching local sorabake SKRP v1 file such as
   B_MU100.skrp. Include the slot and all active frames. The CLI reads
   obj/B_MU100.skrp. Keep poses and exports with baked tracks local.

From scripts, run the example and export its rules with your edits.

    node combat.js "/path/to/mod" --mp ../examples/sidestep.json ../examples/sidestep-tuning.json
    node combat.js "/path/to/mod" --mp-lua ../examples/sidestep.json sidestep.lua ../examples/sidestep-tuning.json

Run this in Lua next to the exported file or the sidestep.lua download.

    local MP = dofile("sidestep.lua")
    local rows, failed, contacts = MP.replay()
    assert(#failed == 0 and rows[#rows].hp[1] == 72)
    assert(contacts[1].frame == 8 and contacts[2].frame == 24)
    local actor = MP.new(nil, {{frame = 0, z = 260}})
    actor:step(48, "wait")
    assert(#actor.contacts == 0)

MP.trace(keys) tests a different path without applying damage.
MP.new takes optional starting MP and a path. Call step through the
last frame of interest to collect hits in actor.contacts. Omit the
path to use the saved one.

In test JSON, set health and defense, then add window with path, row
and keys as in sidestep.json. Set expectFrames to check the exact
list, including [] for a clean dodge. Enter 1 to 64 positions from
frame 0 in increasing order. Use feet relative to the attacker in cm
with root movement removed. X points left, Y up and Z forward. Missing
coordinates default to zero. Positions interpolate linearly and hold
after the final key. Guard and Dodge apply from a key until the next
key and default to false. Dodge skips contact. A front-facing Guard
can block type 0 hits and still starts the repeat timer.

Each range uses trigger 10 or 33 with an exclusive end. The preview
tests spheres and ellipsoids against a 170 cm vertical segment with
a 30 cm radius. The first overlapping shape per range counts once
per eligible frame. Automatic contacts follow the action on that
frame. The preview uses your path and flags for movement and defense.
It skips enemy AI, terrain and unselected ranges. Set reactions to
true to simulate knockback and time spent recovering.

Compare overlapping attacks
----------------------------

1. Load examples/crossfire.json with the two battle and system files
   plus obj/B_EX110.mset and obj/B_EX110.mdlx. On frame 19 Guard
   blocks attack 428. Attack 1618 overlaps but belongs to another
   combo group. Dashed buttons show suppressed contacts and when
   protection would expire. Each new accepted hit refreshes it.
2. Load examples/crossfire-tuning.json. The opening rows for 428 and
   1618 now use ComboGroup 6. Guard catches both on frame 19. After
   Guard drops, pairs land on frames 25 and 31. The target ends at
   17 HP instead of 92. Choose Solo to isolate the selected range
   or Include all to bring the others back. Choose Combo to edit
   the attack's group. This battle table edit affects every motion
   that uses the attack ID.
3. Try examples/late-hit.json with obj/B_MU100.mset and .mdlx.
   A hit on frame 19 protects against other groups through frame
   48. Load examples/late-hit-tuning.json to move attack 394 from
   frame 47 to 49. The extra two frames let it deal 60 damage.
4. To run the first test from scripts and export a standalone module,
   use the following commands.

    node combat.js "/path/to/mod" --mp ../examples/crossfire.json ../examples/crossfire-tuning.json
    node combat.js "/path/to/mod" --mp-lua ../examples/crossfire.json crossfire.lua ../examples/crossfire-tuning.json

Run this in Lua next to crossfire.lua.

    local MP = dofile("crossfire.lua")
    local rows, failed, hits, refused = MP.replay()
    assert(#failed == 0 and #hits == 6 and #refused == 0)
    assert(hits[1].id == 428 and hits[2].id == 1618)
    assert(rows[#rows].hp[1] == 17)
    local path = {{frame = 0, z = 228, dodge = true}}
    local contacts, skipped = MP.trace(path)
    assert(#contacts == 0 and #skipped == 0)

In JSON put extra range IDs in window.also. Select up to 32 distinct
ranges in one slot spanning up to 4096 frames and 65536 shape samples.
The order follows opening frame, then motion table order. For two
accepted contacts on frame 19 put 19 twice in window.expectFrames.
Suppressed contacts go to window.refused and actor.refused. Each
entry identifies the trigger row, attack id, shape and frame. The
untilFrame value is the first frame another group could land if no
accepted hit intervenes.

Group on the model selects collision shapes. ComboGroup on the
opening attack row controls which hits share a count. Zero assigns
a fresh group, except that a type 33 range with a positive Param3
reuses the last group when available. Frame trigger 25 starts a new
group. Group 255 can always enter. An accepted hit starts 30 frames
of protection against other groups, including when Guard blocks it.
Each group uses the highest available SubId up to its consecutive
hit count, starting at 0 and capped at 255. Each range keeps its
own repeat timer based on that row's Interval. Suppressed contacts
still consume a repeat. An Interval of zero or no free timer among
the four slots means no more repeats for that range.

Simulate hit reactions
----------------------

1. In Magic & MP open examples/launch.json with the same local
   files as Late Hit. Simulate hit reactions is checked. A strike
   on frame 19 launches the target about 446 cm. It lands on frame
   79 and can use a Potion on frame 119. Both attempts are early.
2. Open examples/launch-tuning.json as a recipe. Attack 481 now
   launches at 15 cm per frame up and 60 out. The target travels
   about 596 cm, lands on frame 67 and can act on frame 107. The
   first attempt on frame 106 still fails. The second uses the
   Potion and restores full HP on frame 155.
3. Choose Land or Ready to inspect that frame on both paths. The
   orange dashes show the original and green shows the edit. Select
   a reaction or Strength button to edit that attack row. Save path
   CSV exports the edited target's feet in cm at each frame from
   the first range through the end of the attack and its recovery.
   Guard, Dodge and Recovering are flags. Contacts and Suppressed
   count attacks on that frame.
4. Try examples/flinch.json with the local B_AL100_FIRE model and
   motion, then examples/flinch-tuning.json. Knockback settings
   opens the system table. Changing HitBackSmall from 200 to 50
   reduces the push from 191 to 41 cm. A second hit now connects
   on frame 20, so the frame 50 Potion has to wait until 70.
   Unlike an attack row edit, this changes the default for every
   attack that uses it.

Run from scripts with fresh filenames for the outputs.

    node combat.js "/path/to/mod" --mp ../examples/launch.json ../examples/launch-tuning.json
    node combat.js "/path/to/mod" --mp-path ../examples/launch.json flight.csv ../examples/launch-tuning.json
    node combat.js "/path/to/mod" --mp-lua ../examples/launch.json launch.lua ../examples/launch-tuning.json

In Lua, run this next to launch.lua.

    local MP = dofile("launch.lua")
    local rows, failed, hits, refused, actor = MP.replay()
    assert(#failed == 0 and #refused == 0)
    assert(hits[1].land == 67 and hits[1].free == 107)
    local x, y, z, guard, dodge, locked = actor:position(67)
    assert(y == 0 and math.floor(z) == 706 and locked)
    assert(rows[4].hp[1] == 100)

Set window.reactions to true to enable this in a test. It defaults
to false. With reactions on, MP.trace(keys) also returns a third
value with a position method. This checks the path without applying
HP, spells or items. Use MP.new and step through the desired frame
for interactions with damage, Guard, Leaf Bracer and recovery. Read
actor:position(frame) after advancing. A later hit can change the
predicted landing and ready frames. A missed contact or blocked hit
does not start a reaction.

The simulation uses the base fighter's flat-floor rules. Knockback
adds horizontal movement away from the attacker to the target path.
A launch or air flinch supplies height until touchdown. The flight
uses two-frame physics steps with an interpolated midpoint. A single
reaction must finish its movement within 2048 frames. The final
unblocked reaction on a frame sets the movement. Only automatic
enemy contacts drive reactions. The preview skips walls, special
form transitions and scripted grabs.

EnemyReaction sets the response. Push uses KnockbackStrength1.
Flinch can push and locks actions for 50 frames on the ground or
36 in the air. Launch uses Strength 1 for up and Strength 2 for
out, with 40 recovery frames after landing. A value of 32767 uses
the system default. Two zero launch speeds also use the defaults.
Negative outward speeds pull the target in. During recovery the
target cannot Guard, Dodge, cast or start an item. The 30 frames
of protection against other groups start counting down on recovery.

Combine attacks, spells and recovery
------------------------------------

Choose Use in Magic & MP in Incoming damage. It copies your player,
armor, enemy level, difficulty, extra abilities, attack groups and HP
checks into a new MP test. The first group starts on frame 0. Groups
start 40 frames apart so you can adjust the timing. Save the current
MP test first if you need it later. Both tools keep using the open
recipe. If you change the party, clear the HP checks and pin new ones.

1. In Magic & MP, load examples/last-stand.json as a test and
   examples/last-stand-tuning.json as a recipe. Use 00battle.bin
   and 03system.bin from the compatible folder. The recipe caps level
   99 Strength at 18, sets DamageAspir to 45 and sets Cure to 30 MP.
2. The caster starts at 60 HP and 0 MP. Watch MP Rage recover 15 MP
   across three hits. Each hit rounds down separately. Guard on frame
   40 blocks both hits. On frame 120 Second Chance leaves 1 HP and
   the caster has earned 39 MP. A Potion takes effect on frame 170,
   just before Cure spends 30 MP. Leaf Bracer protects the caster
   through frame 229. The final hit leaves 42 HP and 18 MP.
3. Uncheck Guard on frame 40. Once More protects the caster through
   the combo on frame 80. The new attack at 120 knocks the caster
   out. Check Link on the frame 120 attack to continue the combo
   instead, then check the new HP and MP results.
4. Choose Enemy attack in any row for an attack ID, hit count,
   Guard and Link. This enables HP and armor tracking. Enter armor
   stat IDs in order, separate from other gear item IDs. Avoid
   listing the same armor in both places. Use Caster level under
   Party setup for player defense. Select an ID in the results to
   edit its opening power. Save results includes individual hits.
5. Export Lua MP to get this setup as a standalone script. The Lua
   pack includes the example as last-stand.lua. Use one actor per
   player. These calls start a fresh fight.

    local MP = dofile("last-stand.lua")
    local actor = MP.new()
    local a = actor:step(0, "attack", {id = 1971, count = 3, guard = true})
    local b = actor:step(40, "attack", {id = 1978, count = 2, guard = true})
    assert(a.hp[1] == 37 and a.mp == 15 and b.hits[1].blocked)

The Lua module includes each tested attack up to the highest hit count
you used for its ID. Each hit reports sub, blocked, before, scaled,
control, damage, saved, lost and remaining. A saved hit can deal less
HP loss than the calculated damage. Only actual HP loss interrupts an
unspent item or earns MP. A KO or Leaf Bracer skips the entire group.

In MP test JSON, include health and set defense with enemyLevel,
difficulty and armor. Use action "attack" with an attack object
containing id and optional count, guard and linked. Put expected HP
in expectHp on the event. For fixed damage, keep using "hit" and lost.
All hits in one attack resolve on its frame. Link carries the last
damaging contact across Wait. Other actions and blocked contacts
break the link. Each attack event starts at SubId 0. Manual attack events simulate
confirmed contacts, without positional checks or invincibility frames.

Tune damage boosts
------------------

1. In Combo chains, open examples/boost-chain.json with the same four
   files. The four hits deal 152 damage against 204 HP on Critical.
2. Open examples/fire-finish.json as a recipe. It changes attack row
   156 to fire and raises ComboDamageUp from 10 to 20. The same four
   hits deal 208 damage. The target reaches zero HP on frame 101.
3. Expand Damage per hit. At frame 71 the base hit deals 34. Critical
   raises it to 43, Fire Boost to 52 and Combo Boost to 84. Each step
   rounds up. The fourth swing also gets 60% because the ground limit
   is three. Switch to Original to see the unedited values.
4. Select Edit boost values or choose Ability boosts in Equipment &
   commands. Set ElementUp to 40 and Apply row. The chain now deals
   236 damage. Undo restores the original check. These attack bonuses
   affect every user of the abilities. Use whole nonnegative values.
5. Turn on MP Charge to try the same presses with Berserk Charge.
   Normal swings replace the finishers and Strength rises by two.
   Inspect route shows which rows the change ruled out. Select Use
   edited results before saving to test this version of the chain.

In chain JSON set contact.enemy.difficulty to Beginner, Standard,
Proud or Critical for 150%, 100%, 100% or 125% outgoing damage. Set
contact.enemy.boosts to true to use equipped abilities from the
player, gear and extraItems. These settings only affect the preview.
Test ordinary power-based attacks. Fixed and percentage damage are
unsupported. A modified hit lists its calculation in modifiers.

The sstm/0 row in 03system.bin supplies these values per copy.

- ElementUp adds a percentage for Fire (408), Blizzard (409) or
  Thunder (410) on a matching attack element.
- ComboDamageUp adds a percentage for each swing up to the relevant
  combo limit. Attack Kind bit 1 uses Combo Boost (390) and bit 2
  uses Air Combo Boost (391). Jumping into an air combo resets the
  swing count to one.
- ReactionDamageUp adds a percentage for Reaction Boost (392) on
  Kind bit 4. Only the first applicable bonus among ground, air and
  reaction applies after the element bonus.
- DriveBerserkAttack adds Strength with Berserk Charge (395). Set
  charging to true at the top of a chain to simulate MP Charge for
  every press, even without an enemy. A positive bonus blocks
  finishers in route selection. Magic damage keeps its own stat.

Test combo priority
-------------------

1. Open 00battle.bin from the supported PC mod. In Combo routes, choose
   Open case and load examples/finisher-case.json. This tests the third
   ground swing with ability stats 93 and 94. Select winner highlights
   row 1/6. ID 27 takes priority and uses motion 165, slot 660.
2. Set Source row to 1/7 and Destination row to 1/6. Choose Move to
   destination and Preview route edit. The new first match is ID 42
   with motion 166, slot 664. Both rows are finishers. Check the list
   of shared groups, then apply. Return to Combo routes to compare.
   You can also load examples/priority.json with Open recipe to try
   the same change directly. Undo reverses the entire operation.
3. Select a row number to inspect it. Try stat or Remove stat changes
   the test case only. Edit fields opens the matching battle row.
   Choose Test route there to return. With the full folder loaded,
   Attack links connects group 1 to matching body and weapon windows.
4. Save case records the input settings for repeatable tests. Save
   recipe records the actual changes for sharing or building. Changing
   the test case leaves your recipe intact.

How to read the preview
-----------------------

Each case starts after one input has been accepted.
The preview checks the equipped stat IDs, air and finisher flags,
combo count, target and priority in table order. Ability uses the stat
ID stored on the row. Item IDs can differ. The first eligible row
normally wins. If a motion would repeat, a later match can win or
the Sub ID can supply a fallback. Default IDs are 5 on the ground and
9 in the air. A ground edge can also mark ID 1.

Distance is horizontal distance in cm after subtracting the target
radius. Near is inclusive and Far is exclusive. Vertical offset is
positive below the player. For an unlocked target use a facing cosine
of 1 straight ahead, 0 to the side or -1 behind. Locking sets it to 1.
The height term adjusts the row's vertical bounds. Jump height affects
rows with the corresponding flag.

Finisher number starts at 1. Set the current motion to test repeated
swings. Finisher window represents an active range 50. This preview
uses at most one target and assumes the motions are available. Use
Combo chains for input gates and hit timing. Form overrides and
actual collisions require in-game checks.

How route edits work
--------------------

The editor lists one group per set of physical rows. Shared group
numbers point to the same rows. A change affects every number listed.
There are 218 rows across 15 distinct groups in the supported file.

- Move puts a row at the destination and shifts the rows in between.
  Swap exchanges just the two rows. Both operations carry every field,
  including IDs and prior edits. Repeated IDs can change which row
  supplies a fallback.
- Copy operations replace only the selected fields at the destination.
  Motion copies Motion, NextMotion and Blend. Targeting copies Near,
  Far, Low, High, InnerMin and InnerMax. Movement copies Jump, JumpMin,
  JumpMax, SpeedMin, SpeedMax and DistanceAdjust. Conditions copies
  Type, Flags, Ability and ComboOffset.
- Use rows in one group. The row keys stay at their physical positions.
  Export a fresh ptya CSV after reordering. An older CSV or recipe can
  edit a different move at the same position.

Trace an attack from the battle table to a hit window
------------------------------------------------------

1. Choose the supported folder with 00battle.bin and obj. Open Attack
   links and type 1882. Two battle rows have this ID. The weapon motion
   in slot 768 uses it between frames 8 and 48, excluding frame 48.
   Choose Power, Reaction or Interval on either row to edit that field.
   Use Attack links under the field to return.
2. Try Open recipe with examples/attack.json. In Attack links, look up
   1882 again. Both Power values grew by 20 percent, from 50 and 25 to
   60 and 30. One additional hit window now uses the same attack ID.
3. Select Trip to see that window in Motion scripts. In weapon slot
   648 the hit still runs from frame 21 up to frame 28 in group 2.
   Only its attack ID changed, from 909 to 1882. The window in slot
   764 still uses 909. Choose Attack ID to return to the matching rows.
4. Look up slot 648 or route 1/16 to see other attacks on that move.
   From a route link, edit the Motion field in Combo routes. You can
   also find a battle row by typing #2495, or search by motion name or
   filename. Save report exports the full local index including applied
   edits, regardless of the filter. Keep reports private.

To make your own edits, start with a fresh recipe.

- Scale power changes all battle rows with the selected ID. Identical
  sub IDs can occur on separate rows. Enter a whole percentage from
  1 to 1000. Power uses the current values, rounded to whole units.
  Zero stays zero and positive values stay at least 1. A value above
  65535 stops the entire batch. Check Preview power before applying.
- Change attack ID edits the first parameter of matching hit ranges
  (10 and 33). Choose a single window, one file or all loaded matches.
  Enter a destination ID with battle rows. Preview change lists each
  affected trigger. This keeps frame ranges, collision groups and other
  parameters intact. A shared trigger affects every slot listed.
- Undo reverses a whole batch. You can merge, save and recover these
  edits like other changes to the battle table and motion scripts.

With only 00battle.bin loaded you can still inspect and scale battle
rows. Power edits apply everywhere those rows are used. The list of hit
windows covers verified motion files in the chosen folder. Other scripts
can use the same IDs. Missing battle rows flags unmatched references,
including some in the original files. Check context before changing one.

Base route links match group 1 Motion times four against the slots of
obj/P_EX100.mset and obj/W_EX010.mset. These are possible connections.
Form, equipment and action selection determine what runs in game.
Test damage, reactions, hit effects and repeat hits in game.

Adjust hitboxes and weapon reach
--------------------------------

1. Extract the optional modified Keyblades pack or use the supported
   PC mod. Choose Open .mdlx and select obj/W_EX010_30.mdlx. For
   models in subfolders such as obj/us, use Choose folder instead.
2. Choose Open recipe and select examples/reach.json. Open Hitboxes
   and find row 4. The four group 1 attack spheres in this Star Seeker
   model now have radius and height 50 instead of 40. Other groups,
   variants, damage and animation timing keep their original values.
3. Change X to move a sphere along the blade. The diagram updates as
   you type. Green marks your selection. The dashed outline shows its
   original size and position. Blue circles share its type, group and
   bone. The view shows X, Z and Radius in local coordinates. Y, height,
   vertical displacement and the animated pose are outside this view.
4. Click Apply row before switching rows. Save recipe to share your
   changes. Build local ZIP to test in a separate mod folder. Check
   actual reach and reactions in game.

To recreate the example from scratch, select row 1 without loading the
recipe. Enter 125 under Scale collision sizes and choose Preview sizes.
Check the eight changes and apply them together. Scaling uses your
current values and covers every bone with the selected type and group
in this file, including filtered rows. It multiplies positive Radius and
Height values by the percentage and rounds to whole units, minimum 1.
Any overflow stops the batch. Undo reverses the entire batch.

Search by row number, group 1, bone 2, attack, hurtbox or reaction.
X, Y and Z position the shape relative to its attachment. Position
Height adds a vertical offset. Use signed 16-bit integers for offsets
and 0 through 32767 for new sizes. If a sphere has matching Height and
Radius, keep them equal. The type, group, bone and shape stay fixed.

With a full folder, use the links from Objects, Enemy scripts or
Keyblades. Matching motion links use the same filename stem and compare
the second parameter of hit ranges 10 and 33 with the attack group.
These links help locate possible uses. Check the active weapon, object
and form in game. A model edit affects every use of that file.

Tools 1.33 can combine collision edits with enemy behavior or a Keyblade
swap in the same model. Edits go on the destination weapon. To edit
several models in a spreadsheet, export CSV from Hitboxes. The sheet
covers all loaded models with collision shapes. Keep row keys such as
hitboxes/obj/W_EX010_30.mdlx#shape/4 intact.

Edit motion timing
------------------

1. Choose Open .mset and select obj/P_EX100.mset from the supported PC
   mod. Keep the original filename. With the full folder loaded, you
   can also jump from Objects to an available animation in Motion scripts.
2. Open examples/timing.json with Open recipe. In Motion scripts, search
   for 724 and choose Combo, range 11, row #8. On Air1 the combo window
   now opens at frame 14 and closes at 36, four frames earlier than
   before. Hit timing and animation data stay unchanged.
3. Drag Inspect frame to see active windows and individual frame events.
   Select a bar to edit it. Start is inclusive and End is exclusive.
   New Start and Frame values run from zero to the last frame. End must
   follow Start and can equal the motion length. Use -1 for motion end.
   Some original times exceed the listed length. They can stay as is.
   Choose Apply row before changing rows.
4. To make the same edit by hand, start without the example recipe.
   Under Shift trigger times choose Combo and finisher, enter -4 and
   preview the shift. It covers the entire selected motion, even rows
   hidden by a search. The shift keeps -1 ends and stops if any new
   timing is invalid. Apply the preview to make one undoable change.
5. Review changes, save your recipe and build a local ZIP. Tools 1.32
   supports merging and recovering motion edits. Test timing in game.

Search by name, trigger or slot. Nested slots use dots, such as 252.2.
When several slots share a trigger block, an edit affects every listed
slot. Recipes and spreadsheets use the first slot as the row key.

Param1 through Param4 are signed 16-bit integers where present. Their
meaning depends on the trigger and the motion. Check the original script
before changing them. Trigger types and parameter counts stay fixed.

For spreadsheet edits, choose Timing windows or Frame events. Both
sheets cover all loaded motion files. Keep keys such as
windows/obj/P_EX100.mset#724/range/8 intact and leave NA cells alone.

Assign models, animations and movesets
--------------------------------------

1. Open 00objentry.bin or choose the folder containing it. With
   03system.bin and ard in that folder, Objects can show movement and
   room links. Search by object ID, original or assigned model name,
   or animation filename. All edits affect every use of the object.
2. Try examples/objects.json. It copies the loadout from object 85
   into object 84. Review the five changed fields. Open Objects and
   find 84 to check its current model and moveset. Follow Movement to
   the shared row, or open a matching room and choose View object to
   come back. Room links cover direct spawns in verified files only.
3. Start a fresh recipe to build your own swap. Select the destination
   row, enter the other object's ID under Copy from ID, then select
   Model, Animation, Moveset, Loadout, Spawn links or All fields.
   Loadout includes the model, animation, weapon joint, status,
   moveset and form. All fields also includes type, flags, weight,
   spawn links and other object settings. IDs stay fixed.
4. Preview copy changes the destination alone. Preview swap exchanges
   the two rows' selected settings. Check all changes before applying.
   The preview uses the current applied values of both objects.
   Each operation takes one undo step. Apply any direct row edits first.
5. To adjust one field, edit its numeric value and choose Apply row.
   ModelFrom and AnimationFrom are object IDs in the untouched table.
   A value of 0 clears the animation. If different objects use the
   same filename, recovery can show a different equivalent donor ID.
   NeoMoveset and NeoStatus accept slot and status IDs already used
   in the source object table.
   Spawn1 through Spawn4 point to object IDs. Use 0 for an empty link.
   The editor rejects unknown references and circular spawn links.
6. Save recipe to share the settings. Build local ZIP writes the edited
   table under installed. Keep that ZIP and your CSVs local.

Use 1.31 or later for object recipes. The editor changes references
without copying or converting asset files. A valid reference can still
be a poor match for a skeleton, weapon, script or event. Test each
combination in game. Keep backups of your saves and original files.

Tune movement and growth
------------------------

1. Open a compatible 03system.bin. Choose a folder containing this file
   and 00objentry.bin to include direct object links. Only 03system.bin
   changes when you edit movement.
2. Try examples/movement.json. It sets Run Speed to 10 and Jump Height
   to 220 on prty/0. It also sets Quick Run speed to 32 and Dodge Roll
   invulnerability to 12 frames on fmab/0.
3. Open Movement and choose Party movement. Type a row number, a moveset
   slot such as slot 1, a model name or an object ID such as object 84.
   Check every linked object before editing. A single row can affect
   several moveset slots, including alternate character models.
4. Choose Growth abilities to tune High Jump, Air Dodge, Quick Run,
   Glide and Dodge Roll. Rows fmab/0 through fmab/3 correspond to levels
   1 through 4. The extra row fmab/4 has no assumed unlock level.
5. Apply row saves the fields you entered. To try level 3 Quick Run
   at level 1, select fmab/0 as the destination. Under Copy from choose
   fmab/2. Choose Quick Run and Preview copy. Check the differences
   and apply them together. Undo reverses the whole copy.
6. Save recipe to share your edits or Build local ZIP for your mod.
   The copied values stay fixed when you change the source row later.
   Movement also supports CSV, merge and recovery in 1.30 or newer.

Both tables use zero-based physical row numbers and 32-bit floats.
Values use file units. Quick Run uses the AirSlide fields. A moveset
slot is an index into a list of pointers. Empty slots are skipped and
shared rows appear once. The links cover direct moveset references
from the object table. A row without links can still be used in game.
Copying settings leaves the pointers and animation files untouched.
Check movement, timing and collision in game.

Tune equipment and commands
---------------------------

1. Use Open .bin file to select 03system.bin, or choose your source
   folder to work with stats and models in the same recipe. The optional
   model pack alone does not contain the system tables.
2. Open examples/equipment.json. This sets Attack to 5 and Magic to 3
   for the Star Seeker slot, copies the ability from Hero's Crest and
   sets command 7's Cost to 2. The command change applies globally.
   Remove it in Review changes to keep just the equipment edits.
3. In Equipment & commands, choose Equipment stats. Search for Star
   Seeker or enter 123. Names identify the original Keyblade slots.
   Check the linked items before editing. All equipment pointing to
   the same stat ID shares its stats. From Keyblades you can jump to
   the selected destination's stats. Swapping models alone leaves
   equipment values untouched.
4. Choose Copy ability from Keyblade, enter an ability item ID directly
   or use 0 to clear it. Choose Apply row before following a link.
   Links and the ability list reflect all applied edits. Restore row
   removes changes to that row. Undo also works across tables.
5. Items & abilities shows shop prices, numeric text references,
   flags and commands. For equipment types 2 through 13, Stat links
   to equipment stats. Other types use Stat differently. Follow a
   linked command to edit its cost, timing, range or flags. Command
   links only show references from the item table.
6. Export CSV includes the whole selected table. Keep the Row column
   and only the fields to change. Import CSV previews the changes.
   System row keys use stored IDs, not row positions. For example,
   these two lines change one stat record.

       Row,Attack,Magic
       stat/123,5,3

Use 1.29 or later for equipment and commands. A system edit looks like
["03system.bin","cmd/7","Cost",2]. IDs and item types are read-only.
Values use the original units. Check your build in game, especially
when changing flags, command behavior or ability combinations. Keep
the generated ZIP and spreadsheets local. Share the JSON recipe.

Tune enemy timing
-----------------

Open examples/pacing.json and choose Enemy scripts. Search for 1107,
expand script checks and choose Edit timing on idle_time at PC 3057.
The regular wait falls from 15–45 to 8–23. The harder wait rises from
2 to 6. The idle check at PC 2775 stays on Always regular so it won't
skip the ordinary idle path on harder settings. Search for 1114 to see
a harder move_slide range of 12–36 instead of 20–60.

- Change times in whole script units. Use small positive values. A
  maximum must be at least its minimum. A fixed wait uses one value.
  Restore original timing fills the controls. Apply timing commits
  the row in one undo step, keeping its difficulty override.
- To change many scripts, filter the list by room, object ID or text.
  Expand Scale action times or edit a spreadsheet. Choose an action,
  regular, harder or both, and a percentage from 1 to 1000. Preview
  timing shows every change before applying. Scaling uses current
  recipe values and rounds each result to the nearest whole unit,
  with a minimum of one. Repeating the operation compounds it.
- Export all times CSV covers all 83 timed checks in 73 files even
  with a filter active. Keep row labels and NA cells intact. You can
  omit unchanged rows and columns. Import CSV previews the edits.
  Only timed checks have these controls. Other actions can still use
  difficulty overrides. The two unnamed checks use the label routine.
- Use Review selected with room files loaded to see other placements.
  Every use of an edited file is affected. The script must reach that
  check in play. Timing edits leave branch selection unchanged.

Save a recipe to share the settings. Building the example ZIP locally
requires obj/B_CA020.mdlx and obj/M_EX610.mdlx. Timing recipes need
version 1.52 or later. The fields RegularMin, RegularMax, HardFixed,
HardMin and HardMax use the same path and check PC as Harder. Values
must be whole numbers in the exact range 1 to 16777216.

Edit one enemy action
---------------------

Open examples/behavior.json and search for B_CA020 under Enemy scripts.
Expand script checks. Each description explains the harder behavior.
Always regular and Always harder force one side of that check on every
difficulty. Follow file setting removes the override. The file checkbox
also enables the harder behavior on Standard for checks left on Follow.
Select filtered and Clear filtered change only file checkboxes.

The example keeps the regular idle check at PC 2775 and forces the harder
idle_time check at PC 3057. The action still needs to run in game. Each
override is one field edit and can be undone, merged or recovered. Use
version 1.27 or later for recipes containing overrides. In the JSON,
["obj/B_CA020.mdlx","3057","Harder",1] forces the harder branch. Use 0
for regular. Only listed checks are accepted. Review selected includes
every file with overrides, even if its checkbox is clear.

Keyblade models and textures
----------------------------

Extract the optional Keyblades ZIP into a separate folder. Choose that
folder in the editor and open Keyblades. Select a slot or all slots.
Modified models and HD textures lists 36 model files across 18 slots,
including WI variants, plus 42 DDS files. Choose Preview texture to
view a local texture. Save file list exports paths and sizes. Export
local pack keeps the original directory structure for your mod project.

With a complete local source, models lists all 45 model files and full
includes all 450 weapon files across 24 slots. Shared W_EX010 motion
files are grouped with the base slot. Keep any original game data local.
These are source assets, separate from a compiled OpenKH mod. Models
and textures retain their own terms. See the optional pack's credits.

Assign Keyblades to a local OpenKH mod
-------------------------------------

1. Extract the modified Keyblades pack from 1.27. Choose its folder,
   then open examples/keyblades.json and choose Build local ZIP for a
   two-way swap of the Star Seeker and Hero's Crest slots.
2. To make your own assignments, open Keyblades and keep Contents on
   Modified models and HD textures. Pick the appearance first, then its
   destination. Names identify the original equipment slots.
3. Check Output paths and Preview assignment. Apply changes adds the
   assignment to your recipe. Choose All slots to set all 18 appearances
   at their original slots in one undo step. This replaces any existing
   assignments to those slots. Review changes lets you remove one.
4. Save recipe to share the assignments. Build local ZIP includes them
   alongside any combat changes. The extracted pack covers 18 slots.
   Other destinations and mixed combat recipes need your full compatible
   source folder. Keep the built mod local.

For a different destination, the builder replaces the geometry and
embedded textures, keeping the destination collision and script data.
It reads both models from the original folder, so a two-way swap works
in either order. A matching WI model follows the destination. Assigning
the original slot installs the complete modified file for that slot.
Neither mode changes motion sets or sound banks.

Only the appearance's supplied HD textures are copied. If the preview
warns about remaining paths, another mod or the game can still supply
textures there. Check the result in game. A different blade length can
also make visual reach differ from the hit area.

The optional blades object maps destination IDs to appearance IDs.
Use 1.28 or later to load such recipes. Merge recipe flags conflicts at
the same destination. Recover recipe checks complete assignments against
the original files, including the expected WI models and DDS files.

Find scripts and spawn rows
---------------------------

1. Choose a folder containing ard. Under Enemy scripts, use Room filter
   to see scripts whose object IDs appear in a verified room. Search
   accepts a filename, an action or an exact numeric object ID.
2. Expand a spawn count to see every matching room in the loaded files.
   Choose a room to open Encounters with the matching rows selected by
   the filter. Use the Row menu to move between them.
3. Choose View enemy scripts from a supported spawn to return to the
   matching files. Apply row after changing Object to update the links.
   Undo, Redo and imported edits also update the matches.

A spawn record can depend on a game event. Counts describe stored rows,
not how often a fight occurs. One ID can match multiple script files.
Review each file separately. The room filter narrows Select filtered and
Clear filtered. Changing a script affects every use of that file.

Preview filtered shows your current selection plus the visible scripts.
Check the new rows in each room, including matches outside the filter.
Choose Apply selection to add the scripts in one undo step or Close to
leave your recipe unchanged.

Use Review selected or Review enemy scripts under Review changes to
check the current recipe. The report counts each spawn row once even
when two scripts share an object ID. Check how many rooms were verified
before treating a script as unused. Save report exports the displayed
selection and the full local index to JSON. Keep this report private.

Edit matching spawns
--------------------

1. In Encounters, choose a room and a spawn row. Apply any pending row
   edits first. The batch uses the exact object ID after recipe edits.
2. Under Edit spawns, choose this room (default), this member and group,
   or all verified rooms in the loaded folder. The row search only helps
   you pick a spawn. Scope determines which matching rows can change.
3. Set Delay, Level, Range, Reaction or Object to a whole number. Use
   Preview spawn edits to check each changed row and its current value.
   Rows already at the new value stay untouched. Restoring an original
   value removes the corresponding recipe edit.
4. Apply changes adds one undo step. Cancel leaves the recipe unchanged.
   The 2,048 field limit applies to the entire resulting recipe.

An Object change keeps existing positions, arguments and event triggers.
Check that the replacement can use them. Script selections stay separate.

Time a wave
-----------

In Encounters, select a spawn and scope as above. Under Operation, use
Shift delays to add the same offset to each matching spawn. For example,
an offset of -10 moves delays of 60 and 90 to 50 and 80.

Choose Stagger waves to replace the current spacing. A first delay of
10, gap of 15 and wave size of 3 give eight matching spawns three waves.
Three get delay 10, three get delay 25 and two get delay 40. Each group
in each room starts its own sequence. Earlier delays go first. Ties
follow file order. Applied object and timing edits count.

Preview spawn edits shows each delay and the number of matching spawns
at that delay, including unchanged rows. The table below it lists only
the changes. Times use the original file units. Events and triggers still
control which groups run. Both timing operations require resulting delays
from 0 through 32,767. A single out-of-range result stops the entire edit.
Recipes store the resulting Delay fields, so applying a saved recipe
does not repeat an offset.

Undo and redo recipe changes
----------------------------

The combat editor keeps up to 50 changes in memory. Hover over Undo or
Redo to see the next action. Each CSV import, merge, recipe replacement,
recovery, comparison or reset counts as one step. You can also undo
individual fields, encounter rows, style settings and enemy selections.

Use Ctrl+Z to undo and Ctrl+Shift+Z or Ctrl+Y to redo. On Mac, use
Command+Z and Command+Shift+Z. When typing in a field, use the buttons
to change the recipe. Keyboard shortcuts leave text editing to the browser.

A new change after Undo clears the redo steps. If a step needs a missing
source file, choose the matching folder and try again. History contains
recipe data only. Undo leaves downloaded files and original game files
alone. Save your recipe before closing or reloading the tab.

Combine two recipes
-------------------

1. Choose the untouched source folder for the files you plan to change.
   Open your first recipe or start with the current edits. Choose Merge
   recipe and select the incoming JSON.
2. Separate edits and enemy selections combine automatically. Identical
   changes appear once. Default style and EXP settings count as unchanged.
   Direct Experience edits still override the combined EXP multiplier.
3. When two values disagree, choose Current or Incoming for each conflict.
   Use all current or Use all incoming fills every choice. You can still
   change individual choices. Apply merge becomes available once every
   conflict has a choice. Cancel keeps your current recipe intact.
4. Review the changes and save a new JSON recipe. The combined recipe
   must fit the same 2,048-field limit.

Edit a battle table in a spreadsheet
------------------------------------

1. Open 00battle.bin and load any recipe you want to work from. Under
   Battle tables, select a table and choose Export table CSV. This saves
   every row with current values, even when the row filter is active.
   Keep the CSV private because it contains game data.
2. Edit numbers in a local spreadsheet. Keep Row first and keep its keys
   intact. For example, atkp/127 identifies one attack even when several
   attacks share an ID. Sort whole rows together. You can delete rows
   and columns to leave those values alone. Keep at least one field.
3. Save as UTF-8 CSV with commas and decimal points. Use numeric values
   only. Empty cells, duplicate keys, unknown fields and out-of-range
   values stop the import. Each CSV covers one table and can be up to
   4 MiB. The final recipe can contain up to 2,048 field edits.
4. Choose Import CSV. Review every change against your current recipe.
   Values in the sheet replace the corresponding cells, so an old export
   can undo newer edits. Choose Apply changes or Cancel. Save the JSON
   recipe to share your changes.

Experience values include the EXP multiplier. Importing sets individual
rewards without changing that multiplier. Restoring the multiplied value
removes the individual override. Decimal fields use 32-bit float precision.

Edit encounters across archives
--------------------------------

Choose your source folder, load any existing recipe and open Encounters.
After editing a row in the browser, choose Apply row before exporting.
Under Edit across archives, select one sheet and choose Export CSV.

- Room spawns includes object IDs, positions, rotations, delays and other
  spawn fields. For example, keep just Row and Delay to adjust timing.
- Mission settings includes one header per mission with flags, rewards
  and other settings.
- Mission commands includes timer, counter, gauge and drive refill
  parameters. NA marks a parameter the command does not store. Keep NA
  unchanged. A value of zero changes an existing parameter.

Each sheet includes all verified rows in the group, regardless of the
selected archive or filter. Row keys contain the archive path and record
index. Keep each key with its row, including command names. To edit only
some records, delete the other rows from your local CSV.

Choose Import CSV, review the changed values and choose Apply changes
or Cancel. An unknown row, duplicate key or invalid value stops the
entire import. The same size, privacy and recipe limits apply as above.

Recover a recipe from a local build
-----------------------------------

1. Choose the original, untouched PC mod folder as your source.
2. Extract your local build ZIP separately. Click Recover recipe and
   select its installed folder. Keep the paths inside it unchanged.
3. Review the recovered changes. If you have unsaved edits, the editor
   asks before replacing them. Choose Save recipe to keep the JSON.

Recovery accepts battle, system and object tables, room and mission fields,
motion triggers, collision shapes, Keyblade assignments, style settings
and supported enemy script switches and timing values.
It skips identical files and checks each changed file by rebuilding it
byte for byte. Unknown files, other
script changes and edits outside the supported fields stop recovery.
Your current recipe stays intact on error. The editor reads replacement
files only. It does not import mod.yml, file order or installation rules.

EXP differences become individual Experience edits. The original
multiplier cannot be determined reliably. If the 2,048-field limit is
exceeded, split the files into smaller sets and keep their relative paths.

To reuse a single edited battle file, load the untouched battle file.
Choose Compare edited file and select your modified copy. It replaces
the current battle edits and EXP multiplier after confirmation. Room,
mission, system, object, motion, collision, Keyblade, style and enemy
changes stay intact.
The editor only imports changes it can reproduce byte for byte.

The inventory checks paths and sizes for all 4,861 files. Direct editing
covers 13 battle tables, 6 system tables, the object table, the style
controller, 83 enemy scripts, 254 room archives, 118 mission archives,
99 motion files with triggers, 234 models with collision shapes and
supported Keyblade swaps. Native code and music are inventory only.
Use a recipe with the combat editor and a fighter project with Battle Lab.
Neither file is a Garry's Mod profile.

For --edit-ability, use ap with a cost from 0 through 255, or equip,
store or clear with a zero-based row/slot pair. To replace grants,
use a key from --abilities, a table (plrp, bons, lvup, fmlv, stat)
or all followed by the new item ID. Quote keys with brackets. Use
preview to check changes or a fresh JSON filename to save them.
Add a recipe as the final argument to work from earlier edits.

Command line with Node.js 22 or newer, from the scripts directory

    node combat.js "/path/to/mod" --audit
    node combat.js "/path/to/mod" --abilities
    node combat.js "/path/to/mod" --edit-ability 265 ap 2 cheaper.json
    node combat.js "/path/to/mod" --edit-ability 265 equip 0/9 start.json cheaper.json
    node combat.js "/path/to/mod" --abilities start.json
    node combat.js "/path/to/mod" --edit-ability 265 "plrp/0/Items[9]" 266 preview start.json
    node combat.js "/path/to/mod" --edit-ability 265 bons 266 preview
    node combat.js "/path/to/mod" --edit-ability 265 all 266 preview
    node combat.js "/path/to/mod" --chain ../examples/repeat-hits.json ../examples/attack.json
    node combat.js "/path/to/mod" --chain ../examples/damage-chain.json ../examples/attack.json
    node combat.js "/path/to/mod" --chain ../examples/boost-chain.json ../examples/fire-finish.json
    node combat.js "/path/to/mod" --volley ../examples/fire.json ../examples/area-tuning.json
    node combat.js "/path/to/mod" --volley ../examples/magnet.json ../examples/area-tuning.json
    node combat.js "/path/to/mod" --volley ../examples/reflect.json ../examples/area-tuning.json
    node combat.js "/path/to/mod" --volley ../examples/thunder-damage.json ../examples/quick-bolts.json
    node combat.js "/path/to/mod" --spread ../examples/thunder-damage.json ../examples/quick-bolts.json
    node combat.js "/path/to/mod" --volley ../examples/thunder.json ../examples/quick-bolts.json
    node combat.js "/path/to/mod" --spread ../examples/thunder.json ../examples/quick-bolts.json
    node combat.js "/path/to/mod" --volley ../examples/volley.json ../examples/homing.json
    node combat.js "/path/to/mod" --spell-view magi/0 blizzard 20 0 1400 0 30 80 ../examples/frost.json
    node combat.js "/path/to/mod" --spell-view magi/0 reflect 83 10
    node combat.js "/path/to/mod" --copy-spell magi/2 magi/0 blizzard preview
    node combat.js "/path/to/mod" --copy-spell magi/2 magi/0 blizzard frost.json
    node combat.js "/path/to/mod" --export-csv magi spells.csv frost.json
    node combat.js . --style ../examples/style.json ../examples/style-tuning.json
    node combat.js . --style-lua style.lua ../examples/style-tuning.json
    node combat.js "/path/to/mod" --drive ../examples/drive.json ../examples/drive-tuning.json
    node combat.js "/path/to/mod" --drive ../examples/anti.json
    node combat.js "/path/to/mod" --drive ../examples/mission-drive.json ../examples/mission-odds.json
    node combat.js "/path/to/mod" --drive-lua ../examples/drive.json drive.lua ../examples/drive-tuning.json
    node combat.js "/path/to/mod" --mp ../examples/last-stand.json ../examples/last-stand-tuning.json
    node combat.js "/path/to/mod" --mp-lua ../examples/last-stand.json last-stand.lua ../examples/last-stand-tuning.json
    node combat.js "/path/to/mod" --mp ../examples/mp.json ../examples/mp-tuning.json
    node combat.js "/path/to/mod" --mp-lua ../examples/mp.json mp.lua ../examples/mp-tuning.json
    node combat.js "/path/to/mod" --mp ../examples/rescue.json ../examples/early-items.json
    node combat.js "/path/to/mod" --mp ../examples/cure.json ../examples/party-heal.json
    node combat.js "/path/to/mod" --mp ../examples/casts.json ../examples/quick-charge.json
    node combat.js "/path/to/mod" --spell-cost 0 spell 7 preview ../examples/quick-charge.json
    node combat.js "/path/to/mod" --spell-cost 0 spell 7 fire.json ../examples/quick-charge.json
    node combat.js "/path/to/mod" --spell-cost 18 row 40 cure.json fire.json
    node combat.js "/path/to/mod" --incoming ../examples/survival.json ../examples/hit-limit.json
    node combat.js "/path/to/mod" --chain ../examples/level-chain.json ../examples/level-curve.json
    node combat.js "/path/to/mod" --level-curve HpPercent 10 20 34 38 preview
    node combat.js "/path/to/mod" --level-curve HpPercent 10 20 34 38 curve.json
    node combat.js "/path/to/mod" --level-curve Defense 25 40 15 22 tuned.json curve.json
    node combat.js "/path/to/mod" --export-csv lvpm levels.csv tuned.json
    node combat.js "/path/to/mod" --export-csv sstm boosts.csv
    node combat.js "/path/to/mod" --chain ../examples/ground-chain.json ../examples/loadout.json
    node combat.js "/path/to/mod" --chain ../examples/air-chain.json ../examples/timing.json
    node combat.js "/path/to/mod" --routes
    node combat.js "/path/to/mod" --pick-route ../examples/finisher-case.json
    node combat.js "/path/to/mod" --edit-route 1/7 1/6 move preview
    node combat.js "/path/to/mod" --edit-route 1/7 1/6 move earlier.json
    node combat.js "/path/to/mod" --pick-route ../examples/finisher-case.json earlier.json
    node combat.js "/path/to/mod" --edit-route 1/9 1/11 targeting preview earlier.json
    node combat.js "/path/to/mod" --attacks
    node combat.js "/path/to/mod" --scale-attack 1882 120 preview
    node combat.js "/path/to/mod" --scale-attack 1882 120 stronger.json
    node combat.js "/path/to/mod" --remap-attack 909 1882 "obj/W_EX010.mset#648/range/2" preview stronger.json
    node combat.js "/path/to/mod" --remap-attack 909 1882 "obj/W_EX010.mset#648/range/2" linked.json stronger.json
    node combat.js "/path/to/mod" --attacks linked.json
    node combat.js "/path/to/pack" --hitboxes obj/W_EX010_30.mdlx
    node combat.js "/path/to/pack" --scale-hitboxes obj/W_EX010_30.mdlx 1 125 preview
    node combat.js "/path/to/pack" --scale-hitboxes obj/W_EX010_30.mdlx 1 125 larger.json
    node combat.js "/path/to/pack" --hitboxes obj/W_EX010_30.mdlx larger.json
    node combat.js "/path/to/pack" --export-csv hitboxes shapes.csv
    node combat.js "/path/to/pack" --import-csv shapes.csv shapes.json
    node combat.js "/path/to/mod" --inspect obj/P_EX100.mset
    node combat.js "/path/to/mod" --motion obj/P_EX100.mset 724
    node combat.js "/path/to/mod" --shift-motion obj/P_EX100.mset 724 combo -4 preview
    node combat.js "/path/to/mod" --shift-motion obj/P_EX100.mset 724 combo -4 earlier.json
    node combat.js "/path/to/mod" --motion obj/P_EX100.mset 724 earlier.json
    node combat.js "/path/to/mod" --export-csv windows windows.csv
    node combat.js "/path/to/mod" --export-csv events events.csv
    node combat.js "/path/to/mod" --import-csv windows.csv timing.json
    node combat.js "/path/to/mod" --inspect 00objentry.bin
    node combat.js "/path/to/mod" --objects
    node combat.js "/path/to/mod" --objects ../examples/objects.json
    node combat.js "/path/to/mod" --copy-object 85 84 loadout preview
    node combat.js "/path/to/mod" --copy-object 85 84 loadout loadout.json
    node combat.js "/path/to/mod" --swap-object 85 84 model preview
    node combat.js "/path/to/mod" --swap-object 85 84 model pair.json
    node combat.js "/path/to/mod" --export-csv objects objects.csv
    node combat.js "/path/to/mod" --import-csv objects.csv edited.json
    node combat.js "/path/to/mod" --inspect 03system.bin
    node combat.js "/path/to/mod" --movement
    node combat.js "/path/to/mod" --movement ../examples/movement.json
    node combat.js "/path/to/mod" --copy-movement fmab/2 fmab/0 slide preview
    node combat.js "/path/to/mod" --copy-movement fmab/2 fmab/0 slide quick.json
    node combat.js "/path/to/mod" --copy-movement prty/1 prty/0 jump both.json quick.json
    node combat.js "/path/to/mod" --export-csv plyr recovery.csv
    node combat.js "/path/to/mod" --export-csv prty party.csv
    node combat.js "/path/to/mod" --export-csv fmab growth.csv
    node combat.js "/path/to/mod" ../examples/equipment.json equipment.zip
    node combat.js "/path/to/mod" --export-csv stat stats.csv
    node combat.js "/path/to/mod" --export-csv item items.csv
    node combat.js "/path/to/mod" --export-csv cmd battle-commands.csv
    node combat.js "/path/to/mod" --import-csv stats.csv equipment.json
    node combat.js "/path/to/mod" --inspect obj/B_CA020.mdlx
    node combat.js . --scale-pacing idle_time regular 50 preview
    node combat.js . --scale-pacing idle_time regular 50 faster.json
    node combat.js . --export-csv pacing times.csv faster.json
    node combat.js . --import-csv times.csv edited.json faster.json
    node combat.js "/path/to/mod" ../examples/pacing.json pacing.zip
    node combat.js "/path/to/mod" ../examples/behavior.json behavior.zip
    node combat.js "/path/to/pack" --assign-keyblade W_EX010_50 W_EX010_30 preview
    node combat.js "/path/to/pack" --assign-keyblade W_EX010_50 W_EX010_30 first.json
    node combat.js "/path/to/pack" --assign-keyblade W_EX010_30 W_EX010_50 swap.json first.json
    node combat.js "/path/to/pack" swap.json local-swap.zip
    node combat.js "/path/to/pack" --assign-keyblade all all originals.json
    node combat.js "/path/to/mod" --keyblades
    node combat.js "/path/to/modified-pack" --keyblades W_EX010_30 modified slot.zip
    node combat.js "/path/to/mod" --enemy-spawns
    node combat.js "/path/to/mod" --enemy-spawns combined.json
    node combat.js "/path/to/mod" --edit-spawns ard/us/ca05.ard 1109 Shift -10 preview
    node combat.js "/path/to/mod" --edit-spawns ard/us/ca05.ard 1109 Stagger 10 15 3 preview
    node combat.js "/path/to/mod" --edit-spawns ard/us/ca05.ard 1109 Stagger 10 15 3 waves.json
    node combat.js "/path/to/mod" --edit-spawns ard/us/ca05.ard 1109 Delay 12 preview
    node combat.js "/path/to/mod" --edit-spawns ard/us/ca05.ard 1109 Delay 12 wave.json
    node combat.js "/path/to/mod" --edit-spawns "ard/us/ca05.ard#8/0" 1109 Level 20 preview wave.json
    node combat.js "/path/to/mod"
    node combat.js "/path/to/mod" ../examples/combat-recipe.json
    node combat.js "/path/to/mod" ../examples/combat-recipe.json local.zip

    node combat.js "/path/to/mod" --merge current.json incoming.json merged.json
    node combat.js "/path/to/mod" --export-csv atkp attacks.csv
    node combat.js "/path/to/mod" --import-csv attacks.csv attacks.json
    node combat.js "/path/to/mod" --export-csv spawns spawns.csv
    node combat.js "/path/to/mod" --export-csv missions missions.csv
    node combat.js "/path/to/mod" --export-csv commands commands.csv
    node combat.js "/path/to/mod" --import-csv spawns.csv rooms.json
    node combat.js "/path/to/mod" --import-csv missions.csv combined.json rooms.json
    node combat.js "/path/to/mod" --recover "/path/to/build/installed" recovered.json
    node combat.js "/path/to/mod" --inspect ard/us/al00.ard
    node combat.js "/path/to/mod" --inspect msn/us/AL00_MS101.bar

Use --routes to print local groups, shared numbers and field values.
Keep the report private. Use --edit-route with source and destination
row keys, then move, swap, motion, targeting, movement or conditions.
Finish with preview or a new JSON filename. Use --pick-route to print
the selected row and a reason for each candidate. All three commands
accept an optional final recipe to include its edits.

A case JSON object accepts the following settings. Omitted keys use
these defaults. The editor starts with the included finisher case.

    group 1, swing 1, limit 3, finisher 1, current 0
    air false, window false, edge false, noFinish false, abilities []
    target "locked" (also "free" or "none")
    distance 80, dy -60, height 0, cos 1, jumpHeight 185

Use --attacks to list battle rows, hit windows, shared slots and base
combo routes as JSON. Use --scale-attack with an ID and a percentage,
or --remap-attack with the current ID, destination ID and scope. Scope
can be a quoted path#row, a motion path or all. Use the row key in the
report for shared windows. Finish with preview or a new JSON filename.
All three commands accept an optional existing recipe as the final
argument. The examples above recreate examples/attack.json.

Use --hitboxes to print collision rows as JSON. For --scale-hitboxes
give the model path, zero-based row number, whole percentage from 1
through 1000 and preview or a fresh JSON filename. The selected row
sets the type and group. Both commands accept an optional final recipe.

Use --motion with a file and slot to print the motion length, shared
slots and triggers as JSON. For --shift-motion, add a group, a signed
frame offset and either preview or a fresh JSON filename. Both commands
accept a final recipe filename to start from your current edits.

    combo    Combo and finisher windows (11, 50)
    hit      Hit windows (10, 33)
    follow   Follow-up windows (16, 17)
    ranges   All timing windows
    frames   All single-frame events
    all      Both windows and events

Use --objects for a local JSON report of object references, movement
rows and matching room spawns. An optional recipe includes your applied
changes. Keep the report local. A missing movement link can mean that
03system.bin is absent or the slot has no direct pointer.

For --copy-object or --swap-object, give the source ID, destination ID
and group (model, animation, movement, loadout, spawns or all). Finish
with preview or a new JSON filename. Append an existing recipe to use
its applied settings. The objects CSV uses keys such as objects/84.
For example, ["00objentry.bin","objects/84","ModelFrom",85] assigns
the original model reference from object 85 to object 84.

Use --movement to print the movement tables and slots as local JSON.
An optional recipe includes its applied system edits. When present,
00objentry.bin provides direct object links. Keep this report private.

For --copy-movement, give the source row, destination row and group.
Use preview to see changes or a new JSON filename to save the recipe.
Append a recipe filename to start from its applied values.

    plyr    recovery, all
    prty    ground, jump, recovery, all
    fmab    jump, dodge, slide, glide, roll, all

Ground includes speed, turning, acceleration and braking. Party jump
includes hanging and vertical movement. Recovery covers stun and MP
charge. All copies the entire row, including Subjective on party rows.

For --assign-keyblade, give the appearance ID first and destination ID
second. Use preview for the file plan or a new JSON filename to check
the build and save a recipe. An optional existing recipe goes last.

Use --scale-pacing with an exact action or all, regular, harder or
both, a whole percentage and preview or a fresh JSON filename. Append
an existing recipe to scale its values. The command covers every
catalogued file with that action. Use the editor for a room filter.
Timing recipes and the pacing CSV need game files only at build time.

Use --enemy-spawns to print a local JSON report of verified rooms,
object IDs, candidate script files and matching row indices. An optional
recipe includes applied Object changes and lists selected scripts.
The impact section summarizes matching rows per room, shared IDs and
unmatched scripts for that selection. Without a recipe the selection
is empty. Keep this report private. It contains local spawn data.

For --edit-spawns, supply a room path, a quoted room#member/group or
all, then the current object ID and one of these operations.

    Field value           Set one field to an integer
    Shift offset          Add an integer to each delay
    Stagger start gap size    Set the first delay, gap and spawns per wave

Use a positive integer for the gap (up to 32,767) and wave size. Finish
with preview or a fresh .json filename. Append an existing recipe to
edit its values. Shift and Stagger previews include a timing array with
before and after [delay, count] pairs per group.
Preview prints a private report with the number of verified rooms,
matching spawns, changed rooms and each change. It writes no files.
A new recipe must pass a local build check if it has any targets.

By default, --merge lists conflicts and writes nothing if any exist.
Append --prefer-current or --prefer-incoming to choose the same side
for every conflict. Separate edits from both recipes are kept. The CLI
checks the combined build against your source files before writing a new
recipe. Use the editor to pick different sides for individual conflicts.

Use cmd for battle commands in 03system.bin and commands for mission
parameters. The item and stat sheets also use 03system.bin.

Append a recipe filename to either CSV command to use its values as
the starting point. Use the same recipe for both commands. The CLI writes
a new file without a preview. Open the JSON in the editor for review.

Use --recover with a new JSON filename. Existing files are never replaced.
Use --inspect to list row IDs, labels and current fields. Each recipe
edit uses [table or archive path, row ID, field name, number]. For
example, ["ard/us/al00.ard","1/0/0","X",77.5] changes one coordinate.

The audit reads all known files and checks their hashes. Running with just
the folder lists tables and fields. Omitting the ZIP name tests the recipe
in memory. Output must use a fresh filename.

Modders can import createCombatTools from scripts/combat.js with require and
pass require("./catalog.js") to it. The asynchronous build(read, recipe)
method calls read(relativePath) for each input. Return a Uint8Array.
The result is a Map of output paths to bytes. See Combat-NOTICE.txt for
credits and the upstream license.

Build and test the open-source tools
------------------------------------

Use the Source ZIP or a repository checkout. From its root run the tests
with Node.js 22 or newer and build into a new directory with Python 3.10
or newer. The build uses the Python standard library and includes the
offline catalog. No game files, network or package install are required.

    node tests/test_combat_tools.js
    node tests/test_khdmc_tools.js
    python3 tools/khdmc/build.py dist

Open tools/khdmc/combat/index.html or tools/khdmc/index.html directly
to test editor changes. The builder packages the editors, scripts, tests,
examples, licenses and optional bridge from an explicit file list.

To also build the standalone Lua pack, use Node.js and a compatible
folder containing 00battle.bin and 03system.bin. Include both
obj/P_EX100.mset and obj/W_EX010.mset to build the combo controller
and its demo. With only the tables, those two files are omitted.
The pack contains scripts, examples, instructions and license notices.
With lua on the path the source tests also run exported controllers,
timelines, Drive and MP scripts.

    python3 tools/khdmc/build.py dist-with-lua --lua "/path/to/mod"

To also rebuild the separate modified asset pack, supply the extracted
Keyblades folder or your compatible source folder. This step uses Node.js.

    python3 tools/khdmc/build.py dist-with-models --keyblades "/path/to/pack"

The optional catalog.py generator reads the trusted PC reconstruction
source revision listed in combat/NOTICE.txt. The checked-in catalog.js
is ready to use and can be edited directly.

Battle Lab
----------

Open Battle Lab.html in a current desktop browser.
The editor runs offline without a game, a server or a Lua installation.
Open project reads projects saved by Tools since 1.0.
Projects before 1.4 leave Guard cancel off. Enable it separately for each
fighter you want to change, then save the project and export Lua.

Slapshot and Flash Step
-----------------------

In Combos, pick Flash deflect. Move the incoming strike from frame 21
to 22. Reflect ends the swing. Pick Flash counter to try the new route
with your fighter's buffer. Here is the full string with default Roxas.

    flash hit vs 22 20
    counter 34 hit
    attack 28 hit
    attack 38 hit
    attack 29 hit
    expect reflects 1
    expect hits 6

Flash Step hits at frames 8 and 19 for 50 and 100 power. Tools assumes
you have stepped into position and tests both contacts at 100% reach.
Use first for one contact, sweep for a group or miss to test a whiff.
The optional vs adds a frontal strike at frame 0 through 29 for the
specified damage. Frames 0 through 16 interrupt, 17 through 21 deflect
and 22 through 29 trigger Reflect. Without an interruption, link after
contact on frames 30 through 59 or queue from 24 with the default buffer.

For a fast close-range start, try slapshot hit followed by attack 9 hit.
Slapshot uses your opener power and reach. Its link opens at 15 and
closes after 55. In Garry's Mod, equip Slapshot and Flash Step with
stage A abilities, lock on and attack. Enable Guard and equip Counterguard
with stage C abilities for the counter route.

Slide Dash
----------

Choose Short dash under Combos with default Roxas. At 145% distance,
44% travel leaves the enemy just outside his 100% reach. Drag travel
to 45% to land the opener. For the whole string, try Slide Dash.

    range 145
    dash 45 hit
    attack 18 hit
    attack 38 hit
    attack 29 hit
    expect hits 4

Select Slide Dash in the replay to edit travel. Tools places enemies
in one lane. Travel (0 to 100) reduces each living enemy's distance by
that amount, down to zero. Use hit for the locked target, first for one
contact, sweep for every target within reach or miss to move without
connecting. Try Dash sweep and Dash to blast with different fighters.

In Garry's Mod, equip Slide Dash and the Keyblade with stage A abilities
and air combos enabled. Attack a distant enemy straight ahead or lock on.
The game handles travel and collisions. After contact, Attack links on
frames 24 through 55. The default buffer opens at 18. Slide Dash uses
the fighter's opener power and reach. Kairi skips the middle swing.

Vicinity Break
--------------

Under Combos choose Rear guard. Drag the incoming strike slider to frame
13. The strike interrupts your opener and the next Attack has no combo
to continue. Move it to 14 to deflect the strike and restore the link.

    vicinity hit vs 14 20
    attack 26 hit
    attack 38 hit
    attack 29 hit
    expect deflects 1
    expect hp 60

This script uses default Roxas. Vicinity Break replaces the ground opener.
The optional vs adds one incoming basic strike on frame 0–31 for 1–999
damage. Frames 14–31 deflect the strike. The opener hits at 20. After
contact, queue Attack from 26 with the default buffer or link on 32–61.
Kairi goes straight to her finisher. Set Vicinity Break power from 1 to
400 or leave it blank for 125.

Use hit for one enemy, sweep for a group or miss for a whiff. The drill
assumes a qualifying rear target. Ring sweep reaches enemies within 125%
distance. Ring to blast follows with Explosion, which reaches 100%.

In Garry's Mod, equip Vicinity Break and the Keyblade with stage B
abilities, Guard and air combos enabled. Press Attack with a nearby
enemy behind you and off to one side. When locked on, the direction
to your lock target determines which other enemies are behind you.

Explosion
---------

Under Combos choose Late entry and select the Explosion replay event.
Move the slider from frame 49 to 48. A second pulse lands at 56, just
before the blast at 57. The slider edits the script.

    ground hit
    attack 17 hit
    explosion 38 sweep enter 49
    attack 54 hit

Use this script with default Roxas. Explosion takes the first ground
finisher. Kairi can use explosion 17 hit after the opener. With two
finishers, link on frames 60–71 or queue from 54 with the default buffer.

Use hit for one enemy, sweep for a group or miss for a whiff. The drill
assumes targets within 100% distance stay inside the blast. Try Blast
radius to compare enemies at 100% and 101%. Add enter 32 through enter 57
to set the frame when targets enter and enable the slider. Without enter,
contact starts at 32. Each pulse deals 25 power, eight frames apart.

Players take one final hit. Try Boss blast or explosion 38 hit npc enter 32
for a second hit at 58 against a surviving boss or NPC. Set Explosion
final power from 1 to 400 to tune both hits or leave it blank for 150.

In Garry's Mod, equip Explosion and the Keyblade with stage B abilities
and air combos enabled. If you have Guard Break equipped too, move beside
a group to trigger Explosion. Actual contacts depend on each enemy's
position and movement.

Guard Break
-----------

Under Combos choose Deflect, then select the Deflect replay event. Move
the incoming strike slider between frames 4 and 5, then 41 and 42. The
slider edits the script. Early strike and Late strike show each failure.

    ground hit
    attack 17 hit
    guardbreak 38 hit vs 12 20
    attack 42 hit
    expect deflects 1
    expect hp 60

Use this script with default Roxas. Guard Break replaces the first
ground finisher. With Kairi use guardbreak 17 hit after the opener.
Use miss for a whiff. Set Guard Break power from 1 to 400 or leave it
blank for 250. Finisher reach applies to this swing.

The optional vs adds one incoming basic strike. The first number is its
frame within Guard Break (0–47) and the second is damage (1–999).
Frames 5–41 deflect the strike and let the swing continue. An earlier
strike interrupts before the hit at frame 28. A later one interrupts
after the hit. With two finishers, link on frames 48–59 or queue from
42 with the default buffer. The drill assumes a single enemy ahead.

In Garry's Mod, equip Guard Break and the Keyblade and enable air combos,
stage A abilities and Guard. Press Attack for the first ground finisher.
An enemy to the side can trigger the normal sweeping finisher instead.

Magnet Burst
------------

Choose Group pull under Combos. Step through Pull, Catch and Magnet Burst
to see who moves, who takes damage and who stays outside. Try Missed pull
to see where the combo stops. Leap to Burst starts on the ground.

    air hit
    attack 16 hit
    magnet 14 sweep
    attack 64 hit

This is Roxas with a six-frame buffer. Use magnet in place of the first
air finisher. Kairi can go straight from air hit to magnet 16 hit. The
frame on the command is the tap on the previous swing. Use hit for one
target, sweep for the group or miss for no contact.

The simulator assumes a qualifying target angle. At frame 16 it pulls
targets within 125% to 50% distance or closer. Catch deals 25 power at
frame 20. Survivors take 150 power at frame 64. Set Magnet Burst final
power from 1 to 400 to change just that hit. With two finishers, tap
Attack on frames 70 through 85 after contact, or queue it from 64 with
the default buffer.

In Garry's Mod, equip Magnet Burst and the Keyblade. Enable air combos
and stage C abilities. Aim for an enemy off to the side or lock on to
one farther away and press Attack for the first air finisher. The game
uses actual target positions and movement for the pull and hits.

Finishing Leap
--------------

Choose Finishing Leap in Combos to turn a ground finisher into a fresh
air string. Shockwave catches nearby enemies. Counter leap begins with
a reflect. Early takeoff taps one frame before your buffer opens.

    ground hit
    attack 17 hit
    leap 44 sweep
    attack 58 hit

The files leap.battle and shockwave.battle use the three-swing ground
route for Roxas, Xion and Axel. Use kairi-leap.battle for Kairi.

This example uses Roxas with the default buffer. Kairi can use leap 23 hit
right after ground hit. Leap takes a ground finisher slot and cannot queue
early. Use hit, sweep or miss. After contact, Attack can queue from frame
58 for the air opener at 64. A miss ends the route. The simulator assumes
enough height and uses 100% distance for the shockwave.

Set Finishing Leap power from 1 to 400 for each fighter or leave it blank
for base power (250 in Tools). Export Lua to apply the setting in KHDMC.
Equip the Keyblade and Finishing Leap with air combos and stage C abilities
enabled. On Finish, hold a direction and tap Shift or Square to avoid a
neutral Guard cancel. Tap Attack on Air after the shockwave connects.
Actual height and contact determine whether the air opener can start.

Upper Slash and Horizontal Slash
--------------------------------

Use Combos, Defense, Recovery and Encounters to filter the presets or
choose All. Changing filters keeps your script. Choosing a preset replaces
the current fighter's script. Select it again after changing the buffer.

Under Combos, try Upper Slash on the ground or Horizontal Slash in the air.
Both use Link contact power and basic reach. Each can add a middle swing
before a second-swing finisher. Air power applies to Horizontal Slash.

    ground hit             air hit
    upper 23 hit           horizontal 22 hit
    attack 38 hit          attack 33 hit

Run one column at a time. Press the special during the opener's link
window. The special itself cannot queue early. Attack can queue for the
finisher on frames 38–43 of Upper Slash or 33–38 of Horizontal Slash with
the default buffer. The open windows are 44–75 and 39–59 respectively.
Use first, miss or sweep in place of hit. Try Counter lift for an Upper
Slash after Counterguard and Air sweep for a group after Aerial Recovery.

In Garry's Mod, equip the Keyblade and the corresponding slash ability,
enable stage C abilities and air combos, and unequip Finishing Leap for
the ground drill. Land an opener, then press Shift or Square on Link or
Finish. Hold a direction on the ground to avoid a neutral Guard cancel.
After the slash connects, tap Attack on Buffer or Finish. Real height and
contact determine whether you can complete the combo.

Counter in the air
------------------

Choose Spin link for a fast follow-up or Slam link to wait for the third
contact. Each builds a full air combo from the selected fighter's settings.
Slash sweep hits nearby enemies. Timing gap tries to queue on frame 36.
Set the buffer to eight frames to make that tap work.

    knockback 20 32
    slash 16 spin hit
    attack 16 hit

Press Shift or Square from frame 16 through the last airborne frame (32).
The slash starts its own clock. Spin deals two contacts (100 and 25 power)
and links on frames 22–35. Change spin to slam for a third contact (65)
and change the Attack frame to 38 to queue for the second window, 44–71.
Taps through frame 35 take the spin route. Try miss or sweep instead of hit.

The simulator uses 100% distance for the slash. The addon checks actual
contact and height. Equip Retaliating Slash and the Keyblade with air
combos and stage C abilities enabled. Press Shift or Square on Slash.
Jump/Slash also lets you use Jump for Aerial Recovery.

Recover in the air
------------------

Choose Air comeback for a full string with your current input buffer.
Early taps uses the default six frames. Last chance waits to the last
frame for both inputs and hits nearby targets. Short fall shows a failed
recovery. Change the last airborne frame to 16 to give it enough time.

    knockback 20 32
    rebound 10 18 hit
    attack 16 hit

Take 20 damage and stay airborne through frame 32. Jump on frame 10
to queue recovery for frame 16. The clock resets. Attack on recovery
frame 18 to queue the opener for frame 24. Attack by frame 29. The last
line links the next swing on opener frame 22. Instead of hit, try first,
miss or sweep. A rebound must follow knockback. You can check HP between
them with expect hp 40.

In Garry's Mod, equip Aerial Recovery and the Keyblade with air combos
enabled. Tap Jump on Jump and Attack on Buffer or Air. Queued confirms a
tap. Actual height determines when you land. A new blow clears the queue.

Counter after a block
---------------------

1. Pick Counter string. It uses the selected fighter's input buffer and
   combo length. Try Kairi for a direct finisher, or Roxas for two.
2. Quick punish uses fixed taps on frames 34 and 28. Set the buffer to
   five frames to see the first tap fail. Choose Counter string to adjust
   both taps. Late counter waits until each window's last frame.
3. Surrounded counters against a group. Tools models the counter at
   100% distance, independent of blade reach. The addon uses actual
   contact with the counter's hitbox.
4. Counterguard power is 180 on new builds. Clear it for the base value
   (100 in Tools). A project saved before 1.5 keeps the base value until
   you edit it. The plain counter command still uses 180 power.

Turn a hit into a guard
-----------------------

1. Choose Guard cancel in the script presets. The opener hits. On frame 24
   you cancel into Guard. The enemy hits six frames later, just in time
   for a reflect. Step forward to see the counter.
2. Try Startup and Expired to see a hit arrive one frame too soon or late.
   Riposte follows the counter with a burst.
3. The guard command simulates one blockable frontal melee hit using the
   base Keyblade window. It uses swing frames, separate from the enemy
   clock below. Focus and the scripted counter are local to the simulator.

Dodge a two-hit string
----------------------

1. Choose Pressure. The first dodge starts on frame 57. You are still
   recovering when the heavy hit lands on frame 74.
2. Select Dodge in the replay and move the input slider one frame left.
   Step forward. Both dodges now succeed. The script still expects 40 HP.
3. Change the last two checks to "expect hp 60" and "expect ready 92".
   Try Guard on the heavy attack. Even a perfect guard breaks.
4. Try Flurry to chain parries, or Timing to mix defenses with a counter.
   The slider and defense menu edit the selected line in your script.

Try a group battle
------------------

1. Pick Roxas, then Sweep. The first two targets are close enough to hit.
   The last one stands at 115% of base reach. Drag the replay slider to
   see each target's HP, armor and distance after each command.
2. Look at Compare fighters to see the same script with all four builds.
   Axel's 118% reach catches the third foe. A line number means the run
   stopped at that command. Scores include all hits before the stop.
3. Choose Open script and load examples/reach.battle with default Roxas.
   Change Finisher reach to 130%. Both finishers now hit the far target.
   Points rise from 35 to 59. Clear the field to match basic reach again.
4. Try Waves to carry focus into the next round. Try retarget.battle to
   switch between enemies mid-combo, or crossfire.battle to compare reach
   against four targets. Each wave numbers its foes from 1.

Try an encounter
----------------

1. Pick Roxas and choose Boss drill. Drag the replay slider back to Parry.
   Step forward to Counter and watch the target's armor break. Select the
   line number beside the slider to jump to the matching command.
2. Change "enemy 30 guard 2" to "enemy 30 guard 5". The block costs HP
   and leaves no opening for the counter. Go to error selects that line.
3. Choose Launcher. Set Air finisher to Swing 2 and Air power to 75%.
   The old script still has the longer string. Choose Launcher again to
   rebuild the inputs. Ground swings keep their original length and power.
4. Save script writes a .battle text file for one fighter. Save project
   keeps all four builds, their scripts and the shared starting distance.
   Reset fighter resets one build and script. Presets replace one script.

Use Open script with examples/guard.battle or examples/comeback.battle.
Use default Roxas for juggle.battle and default Axel for spacing.battle.
The examples include checks you can change as you tune the fighters.

Script reference
----------------

One command per line. Use # for notes. A script holds up to 4096 characters.
The first rejected action or failed check stops the replay.

  vitals 60 75 10      Start with 60 HP against 75 HP and 10 armor.
                       Optional first line. Defaults are 60, 150 and 0.
  spawn 25 5 90        Add a foe with 25 HP, 5 armor and 90% distance.
                       Each wave has up to four slots including defeated
                       targets. The initial enemy occupies slot 1.
  lock 2               Switch to a living foe. Keep the combo but lose any
                       slam bonus on a switch. After a KO, lock moves to
                       the nearest survivor, then lowest slot on a tie.
  range 90             Set the locked target's distance from 0 to 150%.
  ground sweep         Hit every living foe within reach. Air sweep and
                       attack 23 sweep work too. Power and score count each
                       target separately. Gain focus once per contact, even
                       if that contact hits multiple foes. A launch requires
                       the last swing to hit the locked foe. Only that foe
                       takes the extra slam contact.
  wave 30 0 80         After a clear, begin a new wave with one foe at 30 HP,
                       0 armor and 80% distance. Keep HP, focus and totals.
                       Your next attack starts a fresh string.
  ground hit           Start a ground string. Use air hit for an air string.
  attack 17 hit        Tap Attack 17 frames into the previous swing.
                       Use first for one contact or miss for a whiff.
  guard 24 30 20       Guard on swing frame 24 against 20 damage on frame
                       30 of that swing. Requires a confirmed basic ground
                       link. Reflect 6 to 36 frames after input to gain
                       30 focus. Otherwise take the hit and lose 20 focus.
  expect reflects 1    Check successful guard cancels that reflected hits.
  jump 24              Cancel a basic ground hit at frame 24. Follow with
                       air hit. Jumps use the open link without buffering.
  launch 24            Spend 20 focus to launch at the same jump window.
                       Break armor first. Finish the resulting air string
                       to slam the target for one extra 150-power contact.
  recover              End the current string and return to neutral.
  enemy 24 guard 3     Guard three frames before an incoming 24 damage.
                       At 0 to 3 frames, parry and gain 30 focus. At 4 to
                       15, take a quarter damage rounded up. Earlier fails.
  enemy 24 dodge 7     Dodge 0 to 7 frames early for 10 focus. Earlier fails.
  enemy 24 take        Take the full hit and lose up to 20 focus.
  strike 60 20 guard 58
                       A 20 damage strike on frame 60. Guard on frame 58.
                       Use the same parry and block windows as enemy.
  heavy 90 24 dodge 86
                       Dodge on frame 86. A heavy hit breaks any guard.
  strike 120 12 take   Skip the input. No recovery cost.
  expect ready 104     Check the next frame a defense can start. You can
                       also check frame, parries, blocks and dodges.
  counter 34 hit       After Reflect, press Attack at frame 34 to queue
                       Counterguard. It opens at frame 40 and ends at 69.
                       Use miss or sweep instead of hit to change contact.
                       After a hit, link with attack on frames 34 to 55
                       of Counterguard. Both taps use the input buffer.
                       A counter replaces the opener. Only basic ground
                       hits can cancel into Guard or Jump.
  counter              Strike after a parry or reflect for 180 power.
                       A successful counter builds 20 focus.
  burst                Spend 60 focus on hits of 150, 150 and 200 power.
  expect hp 54         Check hp, target, armor, focus, distance, hits,
                       score, power, alive, defeated, wave or lock against a
                       whole number. Target means the locked enemy's HP.
                       After player defeat only checks may follow.
  expect 2 hp 15       Check a specific target's hp, armor or distance in
                       this wave. Defeated targets stay available for checks.

Only strike and heavy advance the enemy clock, at 60 frames per second.
Impact frames increase from 1 through 999999 across waves. Input starts at
frame 0 for the first attack, then after the last impact, up to and including
the current impact. Guard recovers 12 frames after input and dodge takes 18.
An input during recovery fails without extending it. Untimed enemy drills
ignore recovery. Both kinds count toward parries, blocks and dodges.

Enemy actions interrupt the current string. Regular combo contacts build
20 focus each, capped at 100. The launcher costs focus even on a short
route. Armor absorbs Arena points before target HP. The score counts all
points, including absorbed damage and overkill. Defense timing counts how
many frames remain until impact. Attack timing counts from the last swing.

The replay uses standard base Keyblade routes at 60 motion frames per second
with air combos on and Combo Master off. The script supplies collisions.
Physics, animation, latency and server HP scaling are outside this model.

Run scripts from a terminal
---------------------------

With Node.js installed, run these from the scripts folder. No packages are
needed. A rejected command or failed check gives a nonzero exit status.

    node run.js ../examples/guard.battle ../examples/comeback.battle
    node run.js axel ../examples/spacing.battle
    node run.js roxas ../examples/rear-guard.battle ../examples/ring-sweep.battle
    node run.js kairi ../examples/kairi-ring.battle
    node run.js roxas ../examples/blast-radius.battle ../examples/late-entry.battle
    node run.js kairi ../examples/kairi-explosion.battle
    node run.js roxas ../examples/deflect.battle ../examples/late-strike.battle
    node run.js kairi ../examples/kairi-break.battle
    node run.js roxas ../examples/magnet.battle ../examples/group-pull.battle
    node run.js kairi ../examples/kairi-burst.battle
    node run.js roxas ../examples/leap.battle ../examples/shockwave.battle
    node run.js kairi ../examples/kairi-leap.battle
    node run.js ../examples/juggle.battle
    node run.js all ../examples/punish.battle ../examples/surround.battle
    node run.js all ../examples/reflect.battle ../examples/riposte.battle
    node run.js all ../examples/crossfire.battle
    node run.js ../examples/timed.battle ../examples/pressure.battle
    node run.js ../examples/retarget.battle ../examples/waves.battle
    node run.js KHDMC.json
    node run.js KHDMC.json all
    node run.js KHDMC.json xion ../examples/guard.battle

Use your saved project's path in place of KHDMC.json. Running just a project
uses its selected fighter, saved script and starting distance. A fighter
name overrides the selection. With no project, the runner uses default builds.
Use all for a summary of every build against the same selected script. In
single runs the asterisk marks the locked enemy.

Standalone Lua
--------------

Export Lua saves all four fighter profiles. Put profiles.lua beside battle.lua
in the scripts folder. Keep the original for comparison. From that folder
use Lua 5.1 or newer or LuaJIT to run

    lua duel.lua
    lua duel.lua roxas 100 air
    lua duel.lua axel 115
    lua contacts.lua 3
    lua contacts.lua 9

duel.lua scores a full string at a fixed distance. contacts.lua checks
when a target leaves a split opener.

Optional Garry's Mod bridge
---------------------------

Close the game and back up kh2sora outside addons, including custom profiles.
KHDMC 0.16.0 includes the bridge. For versions 0.3.0 through 0.15.0,
extract KHDMC-Combat-Tools-1.72.0-GMod.zip
and merge kh2sora into GarrysMod/garrysmod/addons, replacing matching files.
Put your exported profiles.lua in

    GarrysMod/garrysmod/addons/kh2sora/lua/kh2sora/core/

Use the same bridge and profiles on the server and clients. Restart after
changes. Equip the Keyblade with air combos on. Sora and Drive Forms keep
their own rules. Restore the backup to remove the bridge.

The bridge reads combo lengths, air power, finishers, contact power, basic
and finisher reach, Counterguard power, input buffers, jump and guard
cancels. Air power scales each
aerial contact before damage rounding. Buffer means Attack can queue early.
With Guard enabled, land a basic ground hit, release movement and press
Shift or Square when the Attack row changes to Link or Finish.
Equip Counterguard with stage C abilities enabled. After a block, tap
Attack on Counter or use Buffer to queue it early. Land the counter
and tap Attack again on Link or Finish to continue the string.
Profiles without finisher reach use basic reach for all swings. A finisher still needs
a real blade collision in Garry's Mod.

Waves, target commands, scripted sweeps, defense drills, armor, focus,
launchers, slams and bursts run in the standalone simulator. The bridge
only loads fighter settings.
Use only Lua files you trust. No game assets are included.
