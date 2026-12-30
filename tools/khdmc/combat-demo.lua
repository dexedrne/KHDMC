-- Run from the Lua pack with lua combat-demo.lua [fighter] [last frame in reach].
local battle, profiles = dofile("battle.lua"), dofile("profiles.lua")
local Drive, newStyle = dofile("drive.lua"), dofile("style.lua")
local fighter = arg[1] or "axel"
local profile = assert(profiles[fighter], "pick roxas, xion, axel or kairi")
local last = assert(tonumber(arg[2] or "9"), "expected the last frame in reach")
local rows, failed = Drive.replay()
assert(#failed == 0, "Drive checks failed at events " .. table.concat(failed, ", "))
print("Drive checks passed", #rows)

-- Example scoring rules. Give each player a separate gauge and meter.
local gauge = Drive.new({points = 276})
local style = newStyle()
local function onHit(frame, power)
    local state = gauge:step(frame, "hit", {drain = 16})
    local points, rank = style:step("adjust", power * 4)
    print(string.format("F%d  %s  power %d  Drive %d  style %d  rank %d",
        frame, fighter, power, state.points, points, rank))
end

local opener = battle.swing(profile, "a300", 1, 1)
local window = {start = 0, over = 10, power = 100}
local seen = {}
for frame = window.start, window.over - 1 do
    local id = battle.contact(opener, window, frame)
    if frame <= last and id and not seen[id] then
        seen[id] = true
        onHit(frame, opener[id])
    end
end
local entry = gauge:step(window.over, "Wisdom")
print(string.format("F%d  %s  %d points  %d form frames", entry.frame, entry.result, entry.points, entry.frames))
