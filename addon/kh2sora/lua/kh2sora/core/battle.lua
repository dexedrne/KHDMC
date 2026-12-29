local Battle = {}

-- Move slots are opener, link, first finisher and second finisher.
function Battle.sequence(profile, air)
	local slots = { 1 }
	if (air and profile.airLength or profile.length) == 3 then slots[#slots + 1] = 2 end
	for i = 1, profile.finishers do slots[#slots + 1] = i + 2 end
	return slots
end

function Battle.limits(profile, limits)
	if not limits or not profile then return limits end
	local own = {}
	for k, v in pairs(limits) do own[k] = v end
	own.comboGround, own.comboAir = profile.length, profile.airLength or profile.length
	own.friends = true
	own.finisherCount = profile.finishers
	own.buffer, own.jumpCancel, own.guardCancel = profile.buffer, profile.jump, profile.guard
	return own
end

local FINISHER = { a314 = true, a303 = true, a304 = true, a332 = true, a333 = true }

function Battle.reach(profile, motion)
	return FINISHER[string.lower(motion)] and profile.finisherReach or profile.reach
end

function Battle.move(profile, slot, air)
	local move = profile.moves[slot]
	local scale = air and profile.airPower or 100
	if scale == 100 then return move end
	local scaled = {}
	for i, power in ipairs(move) do scaled[i] = math.floor((power * scale + 50) / 100) end
	return scaled
end

local AIR = { a342 = true, a330 = true, a331 = true, a332 = true, a333 = true }

function Battle.swing(profile, name, step, finishers)
	if not profile or not name then return nil end
	name = string.lower(name)
	local slot
	if name == "a314" then return { profile.breakPower or 250 } end
	if FINISHER[name] then
		local n = finishers or 1
		if n <= profile.finishers then slot = 2 + n end
	elseif name == "a310" or name == "a342" then
		slot = 2
	elseif name == "a311" or name == "a313" then
		slot = 1
	elseif name == "a300" or name == "a301" or name == "a302" or name == "a330" or name == "a331" then
		slot = step == 2 and 2 or 1
	end
	if slot then return Battle.move(profile, slot, AIR[name]) end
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
