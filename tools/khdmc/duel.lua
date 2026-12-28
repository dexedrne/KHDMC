-- Run beside battle.lua and profiles.lua with lua duel.lua [fighter] [distance percent] [air].
local battle, profiles = dofile("battle.lua"), dofile("profiles.lua")
local air = arg[3] == "air"
local distance = assert(tonumber(arg[2] or "100"), "expected a distance in percent")
assert(not arg[1] or profiles[arg[1]], "pick roxas, xion, axel or kairi")
for _, key in ipairs({ "roxas", "xion", "axel", "kairi" }) do
	if not arg[1] or key == arg[1] then
		local p, hits, score = profiles[key], 0, 0
		for _, slot in ipairs(battle.sequence(p, air)) do
			if distance > (slot >= 3 and p.finisherReach or p.reach) then break end
			for _, power in ipairs(battle.move(p, slot, air)) do
				hits, score = hits + 1, score + battle.arena(power)
			end
		end
		print(string.format("%s  %d contacts  %d points  reach %d%%  finisher %d%%", key, hits, score, p.reach, p.finisherReach or p.reach))
	end
end
