-- Run with lua mp-demo.lua 17 or lua mp-demo.lua 18 in the Lua pack.
local MP = dofile("mp.lua")
local rows, failed = MP.replay()
assert(#failed == 0, "MP checks failed at events " .. table.concat(failed, ", "))
print("MP checks passed", #rows)

local hit = tonumber(arg[1] or "18")
assert(hit and hit > 0 and hit < 48 and hit % 1 == 0, "Use a hit frame from 1 to 47")
local actor = MP.new()
local function step(frame, action, lost)
    local s = actor:step(frame, action, {lost = lost})
    print(string.format("F%d  %s  HP %d  ally HP %d  MP %d  charge %d  stock %d",
        frame, s.result, s.hp[1], s.hp[2], s.mp, s.left, #s.stock))
    return s
end

local potion = step(0, "item/5")
step(hit, "hit", 9)
step(48, 0) -- Fire
print("Mega-Potion", potion.item.outcome)
step(60, 18) -- Cure
step(119, "hit", 7)
step(120, "item/6")
step(167, 0)
step(168, 0)
