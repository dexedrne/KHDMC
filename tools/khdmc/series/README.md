# KHDMC Combat Tools • Combat styles

Choose a download by its suffix. Each works independently. Back up saves before trying gameplay mods. Use offline in single player.

## Chain of Memories on Game Boy Advance

Use a clean 32 MiB US B8CE copy. The GBA patches and the Windows remake shortcuts are separate downloads. Back up your save before trying a new build.

1. Extract the **Chain-GBA** ZIP. Open **Chain of Memories.html** in a desktop browser and choose your original .gba file. The editor verifies it offline.
2. Pick a style or start from Original. Review the changes. Each timing slot shows the original contact frame and the new one. The game chooses the slot for a given attack.
3. Choose **Save local .gba** to play a separate copy privately. Leave the original intact. To undo, switch back to the original. Alternatively, apply one bundled IPS patch with a patcher to a fresh US copy. An IPS file alone cannot detect a wrong base.
4. Share an IPS patch or JSON settings. Load settings to keep editing. A full game file belongs on your machine only.

| Style | Contact shift | Combat changes |
| --- | --- | --- |
| Cards May Cry (CMC) | 3 frames earlier | Fast low cards, shared sleight matching for values 4–6, stronger finishers and friend attacks. [Play guide](https://github.com/dexedrne/KHDMC/blob/khdmc-tools-v1.72.0/tools/khdmc/series/Cards-May-Cry.txt) |
| Relay | Sora 2 frames earlier | Kingdom Key values use different attack actions. Less pushback and hit stop on the first two hits. |
| Classic | 2 frames earlier | Less pushback and hit stop. Finishers gain 10% power. |
| Roxas | 3 frames earlier | Opening power drops 10% and pushback halves. Finishers gain 30% power and 25% launch. |
| Friends | 1 frame earlier | Opening pushback drops 20%. Eight friend attacks gain 25% power and half pushback. |

The two frame controls cover five normal attack timings for Sora and eight for Riku. The first two hits and finisher controls scale shared records for 18 weapon sets and Riku. Friend controls affect attack IDs 119–122, 149–150 and 162–163. Percentages are relative to the original and round to whole units. A field already at zero stays at zero. Each export starts from the verified original. The editor does not change save files or replace models.

### Make a card combo

**Cards May Cry (CMC)** is the default. The standalone pack includes the same editor, patch and settings. For a different combo, choose **Relay**. Play Kingdom Key 1, 2 and 3 separately for Oblivion, Oathkeeper and Olympia attacks. Values 4–6 and 7–9 repeat the sequence. Zero retains the original action. The card name, number, artwork and base CP stay intact. The new action uses the chosen weapon’s normal attack timing and power.

* **Card editor** lets you assign actions to any of 170 Keyblade cards. Choose a value and change **Use attack from**. Assignments read the original action, so swapping two cards works without creating a loop.
* **Match sleights as** changes the group used by Sliding Dash and Stun Impact. Group matching runs first. Blitz and Sonic Blade still use the original card types when all three differ. **Use attack from** independently changes single attacks.
* **Played as a stack** checks eight attack sleights for Sora. Pick your learned moves to see what activates. Select a suggested third card to complete the stack at the lowest available normal CP for that move. The planner assumes you own every card, including duplicates. Checkboxes affect the preview only. Enemy modifiers and multiplayer are outside its scope.
* **Base CP** covers 380 attack, magic, summon and item cards. Normal costs increase with the card number, with zero counted as ten. Premium cost equals base CP. Changing CP can change resale prices. Keep separate saves and check deck totals in game. Existing decks can retain cached costs.
* **Apply to all 10 values** copies the selected base CP, matching group and attack choice across that card. **Reset value** restores one value. Save settings before changing styles since presets replace card edits.
* **Three-hit preview** shows each attack’s contact frame, raw power and normal CP cost. Select a card and use First, Second or Finisher to place it. Reverse the first two hits to compare the alternate ground order. The preview assumes ordinary ground attacks without enemy modifiers. Use the separate stack result for sleights. Actual damage and whether each hit connects depend on the battle.

To rebuild a shared settings file from the Source ZIP, run **node tools/khdmc/series/com.js clean.gba new-folder settings.json**. This creates Custom.ips. Omit the settings file to build the five presets. Earlier settings still load.

For the Source ZIP, use Node 22 or later. Run **node tools/khdmc/series/test_com.js clean.gba** to compare the patches with direct edits. Add **--chain clean.gba** to the Python build command below to include the IPS pack.

Battle table and timing references from [Pheenoh/khcom](https://github.com/Pheenoh/khcom) (CC0), especially the attack definitions, collision logic and friend actions in src/btl, card selection in src/card and CP costs in src/map/lockon.c.

## KH2 Final Mix on PC

Install **one** of the three KH2 ZIPs with a manager that supports OpenKH attack list patches. In [Moogle Workshop](https://github.com/Yokimitsuro/moogle-workshop), import the ZIP for KH2, review the proposed changes to the attack list in 00battle.bin and build the mod. Disable the patch and rebuild to remove it. Check for conflicts with any other mod editing the same attacks.

| ZIP | Changes on the reference moveset |
| --- | --- |
| KH2-Classic | Ground attacks 126 and 127 each add 3 revenge. Finisher 129 has 220 power. |
| KH2-Roxas | Air attacks 201 and 199 each add 4 revenge. Aerial finisher 133 has 250 power. |
| KH2-Friends | Sets DriveDrain to 8 and 6 for attacks 126 and 127. Tunes attacks 988 and 996 to 175 power and 3 and 4 revenge respectively. Sets 999 to 60 power. |

To make your own patch in the offline editor, open a compatible mod folder and change only Power, DriveDrain or RevengeDamage in the attack table. In Review, choose **Export attack patch**. The ZIP contains just mod.yml and attacks.yml. The editor refuses mixed recipes and ambiguous attack IDs. Use the local build for those.

Lower revenge lets you land more hits before a boss can break out. The game uses Power to calculate damage. The reference motion files are W_EX010.mset for ground and air and P_AL010.mset for the Friends follow-ups. Your moveset may use different IDs. The patches change shared attacks wherever those IDs occur. They do not select a character or grant dual wield.

## 358/2 Days PC port

Extract the **Days** ZIP into the [port](https://github.com/Yokimitsuro/khdays-port) mods directory so you have mods/KHDMC/mod.ini. Enable the gameplay mod and choose Combat style under its options. Disable it in the same menu to stop. Requires scripting API 1. This package is for the PC port only.

* **Classic** builds a guard after four damage events against other actors, at most 30 active frames apart. The next nonlethal hit within 90 frames refunds half its damage, rounded up.
* **Roxas** recovers 5% of maximum HP, rounded up, for two events within 12 frames. The cooldown lasts 45 frames.
* **Friends** opens a 90-frame rally after taking damage. Three events recover that hit's damage. A new hit restarts the rally.

The port groups allies and enemies together in its HP event, so ally damage also counts. Getting hit interrupts a chain. Pausing freezes timers. Changing styles or scenes clears progress. No style revives the player.

## Windows shortcuts for ten games

Extract **Routes** and run KHDMC.ahk with [AutoHotkey v2](https://www.autohotkey.com/). Pick a game and style. Map each action to its existing letter or digit in the game or emulator. Choose an interval between taps, starting at 180 ms. Click Refresh, select the game window by title and executable and click Arm selected game. Leave text entry and menus before arming.

* **F6** and **F7** each play the sequence shown in the panel once. During an F6 combo, tap F7 to replace the remaining taps with the second sequence at the next step. This changes the inputs, so the game still decides when you can act. **F8** cycles Classic, Roxas and Friends. **F9** stops. Switching windows disarms the script. Close the panel to quit.
* Try a longer interval if an attack comes out too early. Timing depends on your build, animation, equipment and frame rate. These are keyboard inputs. They cannot bypass recovery, unlock abilities or switch characters. Some games ignore simulated keys. Bindings last until you change games or close the panel.
* **Melody of Memory** sends one action per press. Set the step to your target interval. The streak increases when the next press lands within 50 ms of that interval. This manual challenge reads neither the song nor the game score.

| Game | Try first |
| --- | --- |
| KH Final Mix | Classic F6 for a guard into two attacks |
| Re:Chain of Memories | Roxas F6 to stock three cards, cycling between them. Trigger a sleight yourself. |
| KH II Final Mix | Friends F6 at a reaction prompt |
| 358/2 Days | Roxas F6 for a jumping string with a melee loadout |
| Birth by Sleep | Friends F6 to chain two available deck commands |
| Re:coded | Friends F7 with a keyboard-mapped emulator |
| Dream Drop Distance | Roxas F6 to dodge into a jump and attacks near a wall |
| 0.2 Fragmentary Passage | Classic F7 to weave magic around an attack |
| KH III | Classic F6 to change equipped Keyblades between attacks |
| Melody of Memory | Alternate Classic F6 and F7 at your practice tempo |

## Customize from the Source ZIP

Edit tools/khdmc/series/attacks.json by attack ID. Only SubId 0 is targeted. Power accepts 0–65535. DriveDrain and RevengeDamage accept 0–255. Edit the action slots and six sequences at the top of KHDMC.ahk or tune the frame windows in days.lua. Run from the source root with Python 3.10+, Lua 5.4 and AutoHotkey v2 respectively.

    python tools/khdmc/series/test_series.py path/to/00battle.bin
    lua tools/khdmc/series/test_days.lua tools/khdmc/series/days.lua
    AutoHotkey64.exe /ErrorStdOut tools/khdmc/series/KHDMC.ahk --test
    python tools/khdmc/build.py new-output-folder

The optional battle file check reads the table and verifies each target exists exactly once. It never writes to the game. The other tests use simulated events and keystrokes. No game files are needed to build the five packages.
