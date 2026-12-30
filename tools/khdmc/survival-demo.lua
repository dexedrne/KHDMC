-- Run from the Lua pack with lua survival-demo.lua guard or lua survival-demo.lua open.
local MP = dofile("last-stand.lua")
local mode = arg[1] or "guard"
assert(mode == "guard" or mode == "open", "Choose guard or open")
local _, failed = MP.replay()
assert(#failed == 0, "Failed last stand events " .. table.concat(failed, ", "))

local actor = MP.new()
local function step(frame, action, options)
    local s = actor:step(frame, action, options)
    local notes = {}
    for _, hit in ipairs(s.hits or {}) do
        if hit.saved then notes[#notes + 1] = hit.saved end
    end
    if s.item then notes[#notes + 1] = s.item.outcome end
    print(string.format("F%d  %s  HP %d  MP %d  %s",
        frame, s.result, s.hp[1], s.mp, table.concat(notes, ", ")))
    return s
end

step(0, "attack", {id = 1971, count = 3, guard = true})
step(40, "attack", {id = 1978, count = 2, guard = mode == "guard"})
step(80, "attack", {id = 1971, count = 6})
if step(120, "attack", {id = 1978}).hp[1] == 0 then
    print("KO before the Potion")
    return
end
step(122, "item/1")
step(170, 18) -- Cure on the frame the Potion takes effect
step(229, "attack", {id = 1971})
step(230, "attack", {id = 1971})
