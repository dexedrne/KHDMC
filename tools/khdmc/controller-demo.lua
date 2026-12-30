-- Run in the Lua pack with lua controller-demo.lua [first frame in reach].
local Combo, Drive, newStyle = dofile("controller.lua"), dofile("drive.lua"), dofile("style.lua")
local arrival = tonumber(arg[1] or "22")
assert(arrival and arrival >= 0 and arrival <= 150 and arrival % 1 == 0, "Choose an arrival frame from 0 to 150")
local actor, gauge, style = Combo.new(), Drive.new(), newStyle()
local buttons = {[0]="attack", [22]="square", [23]="square", [67]="attack"}
for frame = 0, 150 do
    local action = buttons[frame]
    local state = actor:step(frame, action or "wait", {touching=frame >= arrival})
    if action then
        print(string.format("F%d  %s  %s  motion %s", frame, action, state.gate, state.motion or "-"))
    end
    for _, h in ipairs(state.hits) do
        local drive = gauge:step(h.frame, "hit", {drain=h.drive})
        local points, rank = style:step("adjust", h.power * 4)
        print(string.format("F%d  hit %d  damage %d  enemy HP %d  Drive %d  style %d  rank %d",
            h.frame, h.attack, h.damage, h.remaining, drive.points, points, rank))
    end
end
print(string.format("%d %s  %d damage", actor.hitCount, actor.hitCount == 1 and "hit" or "hits", actor.damage))
