local Battle = {}

-- Move slots are opener, link, first finisher and second finisher.
function Battle.sequence(profile)
	local slots = { 1 }
	if profile.length == 3 then slots[#slots + 1] = 2 end
	for i = 1, profile.finishers do slots[#slots + 1] = i + 2 end
	return slots
end

function Battle.limits(profile, limits)
	if not limits or not profile then return limits end
	local own = {}
	for k, v in pairs(limits) do own[k] = v end
	own.comboGround, own.comboAir = profile.length, profile.length
	own.friends = true
	own.finisherCount = profile.finishers
	own.buffer, own.jumpCancel = profile.buffer, profile.jump
	return own
end

function Battle.swing(profile, name, step, finishers)
	if not profile or not name then return nil end
	local chain = profile.moves
	name = string.lower(name)
	if name == "a303" or name == "a304" or name == "a332" or name == "a333" then
		local n = finishers or 1
		if n <= profile.finishers then return chain[2 + n] end
	end
	if name == "a300" or name == "a301" or name == "a302" or name == "a330" or name == "a331" then
		return chain[step == 2 and 2 or 1]
	end
end

function Battle.contact(move, win, frame)
	if not move or (win.power or 0) <= 0 then return nil end
	-- The standard link already has two separate attack windows. Keep the gap between them.
	if move[2] and (win.atkp == 128 or win.atkp == 147) then
		return win.atkp == 128 and 1 or 2
	end
	if move[2] and frame >= math.ceil((win.start + win.over) / 2) then return 2 end
	return 1
end

-- Friends May Cry Arena: one score per melee contact, independent of the equipped blade.
function Battle.arena(power)
	if power <= 0 then return 6 end
	return math.min(12, math.floor((power * 6 + 99) / 100))
end

return Battle
