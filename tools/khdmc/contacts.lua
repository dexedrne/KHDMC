-- Run beside battle.lua and profiles.lua with lua contacts.lua [last frame in reach].
local battle, profiles = dofile("battle.lua"), dofile("profiles.lua")
local last = assert(tonumber(arg[1] or "9"), "expected a frame")
local window = { start = 0, over = 10, power = 100 }
local move = battle.swing(profiles.axel, "a300", 1, 1)
local seen = {}
for frame = window.start, window.over - 1 do
	local id = battle.contact(move, window, frame)
	if frame <= last and id and not seen[id] then
		seen[id] = true
		print(string.format("F%d  contact %d  power %d  points %d", frame, id, move[id], battle.arena(move[id])))
	end
end
