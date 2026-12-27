KHDMC Tools 1.0
===============

Open KHDMC Tools.html in a current desktop browser. The editor works offline
without a game, a server or a Lua installation.

Try a build
-----------

1. Pick Roxas, Xion, Axel or Kairi. Choose Ground to load a full combo.
2. Change the buffer from 6 to 3. The old tap now comes too early. Choose
   Ground again to see the first accepted frame with the shorter buffer.
3. Change the first finisher to swing 2 to skip the link. Turn on a second
   finisher for an encore. Set Hit 2 above zero for a split strike.
4. Save project keeps all four profiles and test scripts in one JSON file.
   Open project restores them. Reset fighter resets one profile and its
   script. The target distance setting is shared.

Scripts
-------

Each attack frame counts from the start of the previous swing. One example

    ground hit
    jump 24
    air hit
    attack 22 first

Use hit for every contact, first for a single contact, or miss. Add notes
after #. A jump starts a new air string after takeoff. The trace stops at the
first rejected input. Presets replace the current script.

The trace uses the standard base Keyblade routes and motion frames with air
combos on and Combo Master off. Distance compares a fixed target position
with the chosen reach percentage. The script supplies collisions. Animation,
movement, latency, defense, ability substitutions and HP scaling are outside
the simulation. Arena points are calculated per contact before HP scaling.

Standalone Lua
--------------

Export Lua saves profiles.lua for all four fighters. Put that file beside
battle.lua in the scripts folder. Keep a copy of the original for comparison.
From that folder, use a Lua 5.1 or newer interpreter or LuaJIT to run

    lua duel.lua
    lua duel.lua axel 115
    lua contacts.lua 3
    lua contacts.lua 9

duel.lua compares a complete string at a fixed distance. contacts.lua checks
when a target leaves a split opener. Edit either script to try other rules.
The browser's test commands stay in the JSON project. Only profile settings
are exported to Lua.

Optional Garry's Mod bridge
---------------------------

Use KHDMC-Tools-1.0.0-GMod.zip with KHDMC 0.3.0 already installed. Close
the game and back up the existing kh2sora folder outside addons. Merge
the bridge's kh2sora into GarrysMod/garrysmod/addons and replace matching
files. Put your exported profiles.lua in

    GarrysMod/garrysmod/addons/kh2sora/lua/kh2sora/core/

Keep the bridge and profiles identical on the server and clients. Restart
after every change. Use the Keyblade with air combos on. Sora and Drive
Forms keep their own rules. Restore the backup to remove the bridge.

Use only Lua files you trust. No game assets are included.
