-- Export style.lua with examples/style-tuning.json and run lua style-demo.lua.
local newMeter = dofile("style.lua")
local meter = newMeter()
local function check(action, count, amount, points, rank, glow)
    for _ = 1, count do meter:step(action, amount) end
    print(action, count, meter.points, meter.rank, meter.glow)
    assert(meter.points == points and meter.rank == rank and meter.glow == glow,
        "Check the style settings for " .. action)
end

check("event75", 1, nil, 600, 1, false)
check("capture", 2, nil, 800, 1, false)
check("motion249", 1, nil, 1650, 2, true)
check("decay", 12, nil, 1590, 2, false)
check("decay", 79, nil, 600, 1, false)
check("adjust", 1, 9200, 9800, 7, true)
check("event75", 1, nil, 10000, 7, true)
check("adjust", 1, -10000, 0, 0, false)
