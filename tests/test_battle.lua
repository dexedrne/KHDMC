local check = require("lib.check")
local B = require("kh2sora.core.battle")
local C = require("kh2sora.core.character")
local Loco = require("kh2sora.core.loco")
local Combo = require("kh2sora.core.combo")
Combo.set_data(require("fixtures.combat_ref"))

check.run("Tools profile changes feed the combat and selection rules", function()
	local p = { length = 2, finishers = 2, jump = false, buffer = 2, reach = 120,
		moves = { { 70 }, { 80 }, { 115, 120 }, { 90, 90 } } }
	check.eq(table.concat(B.sequence(p)), "134")
	check.eq(B.swing(p, "a332", 2, 1)[2], 120)
	check.eq(B.swing(p, "a303", 3, 2)[1], 90)
	local limits = B.limits(p, {})
	check.eq(limits.comboGround, 2)
	check.eq(limits.comboAir, 2)
	check.eq(limits.finisherCount, 2)
	local function step(frame, jump)
		local s = Loco.new(0)
		s.mode, s.atk, s.gfr = "attack", "a300", frame - 2
		s.d74, s.d75, s.swing = 1, 1, 1
		Loco.step(s, { aircombo = true, jump_pressed = jump, attack_pressed = not jump,
			limits = limits, connected = true, combo_ctx = { targets = {} } },
			{ on_ground = true, got_dz = 0, req_dz = 0 })
		return s
	end
	check.eq(step(20).link_queued, false)
	check.eq(step(21).link_queued, true)
	check.eq(step(24, true).mode, "attack")
	check.eq(C.profiles.roxas.jump, true)
end)

check.run("Tools standard link frames match the combo data", function()
	for name, frame in pairs({a300=23, a302=44, a304=35, a330=22, a331=20, a332=21}) do
		check.eq(Combo.link_frame(name, 1, { finisherCount = 2 }), frame)
	end
end)

check.run("Air tuning changes the aerial route and each contact without changing ground moves", function()
	local p = { length = 3, airLength = 2, airPower = 125, finishers = 1, buffer = 6, jump = true,
		moves = { { 75, 75 }, { 90 }, { 115, 145 } } }
	local limits = B.limits(p, {})
	check.eq(table.concat(B.sequence(p, true)), "13")
	check.eq(table.concat(B.sequence(p)), "123")
	check.eq(limits.comboAir, 2)
	check.eq(limits.comboGround, 3)
	check.eq(B.swing(p, "A330", 1, 1)[1], 94)
	check.eq(B.swing(p, "a332", 2, 1)[2], 181)
	check.eq(B.swing(p, "a300", 1, 1)[1], 75)
	check.eq(B.swing(p, "a313", 1, 1)[2], 75)
	check.eq(B.swing(p, "a311", 1, 1)[2], 75)
	check.eq(B.swing(p, "a318", 1, 1), nil, "Flash Step keeps both authored contacts")
	check.eq(B.swing(p, "a304", 3, 1)[2], 145)
	local cs = Combo.new()
	local a = Combo.press(cs, { air = true, targets = {}, limits = limits })
	check.eq(a.name, "A330")
	a = Combo.press(cs, { air = true, motion = a.name, gfr = 22, connected = true, targets = {}, limits = limits })
	check.eq(a.name, "A332")
end)

check.run("Finishers on both routes can override reach", function()
	local p = { reach = 110, finisherReach = 80, finishers = 2, moves = { {80}, {120}, {150}, {160} } }
	for _, name in ipairs({ "a303", "a304", "a332", "a333" }) do
		local reach = B.reach(p, name)
		check.eq(reach, 80)
	end
	local reach = B.reach(p, "A330")
	check.eq(reach, 110)
	p.finisherReach = nil
	check.eq(B.reach(p, "A304"), 110)
end)

check.run("Guard cancel respects the link, profile and normal Guard window", function()
	local Guard = require("kh2sora.core.guard")
	local function cancel(frame, motion, hit, enabled, guard, stick)
		local s = Loco.new(0)
		s.mode, s.atk, s.gfr = motion == "a330" and "airattack" or "attack", motion, frame - 2
		s.d74, s.d75, s.swing = 1, 1, 1
		local limits = B.limits({ guard = enabled, jump = false, length = 3, finishers = 2, buffer = 6 }, {})
		Loco.step(s, { aircombo = true, roll_pressed = true, guard_on = guard, stick = stick,
			limits = limits, connected = hit, combo_ctx = { targets = {} } },
			{ on_ground = true, got_dz = 0, req_dz = 0 })
		return s.ev.guard_start == true
	end
	check.eq(cancel(23, "a300", true, true, true), true)
	check.eq(cancel(44, "a302", true, true, true), true)
	check.eq(cancel(22, "a300", true, true, true), false)
	check.eq(cancel(24, "a300", false, true, true), false)
	check.eq(cancel(24, "a300", true, nil, true), false)
	check.eq(cancel(24, "a300", true, false, true), false)
	check.eq(cancel(24, "a300", true, true, false), false)
	check.eq(cancel(24, "a300", true, true, true, { run = true, dir = 0 }), false)
	check.eq(cancel(36, "a304", true, true, true), false)
	check.eq(cancel(24, "a330", true, true, true), false)
	check.eq(Guard.window("guard", 5), nil)
	check.eq(Guard.window("guard", 6), "window")
	check.eq(Guard.window("guard", 36), "window")
	check.eq(Guard.window("guard", 37), nil)
end)

check.run("Reflect buffers only an equipped Counterguard, then links from its contact", function()
	local Abil = require("kh2sora.core.abil")
	local function step(s, tap, equipped, enabled, contact)
		Loco.step(s, { aircombo = true, attack_pressed = tap, abil_c = enabled, guard_on = true,
			limits = C.limits("roxas", Abil.limits({ counterguard = equipped and 1 or 0 })),
			connected = contact, combo_ctx = { targets = {} } }, { on_ground = true, got_dz = 0, req_dz = 0 })
		return s
	end
	local function attempt(frame, equipped, enabled)
		local s = Loco.new(0)
		s.mode, s.gfr = "reflect", frame - 2
		return step(s, true, equipped, enabled)
	end
	check.eq(attempt(32, true, true).link_queued, false)
	check.eq(attempt(34, false, true).link_queued, false)
	check.eq(attempt(34, true, false).link_queued, false)
	local lost = attempt(34, true, true)
	step(lost, false, false, true)
	check.eq(lost.link_queued, false)
	local s = attempt(34, true, true)
	check.eq(s.link_queued, true)
	for _ = 1, 3 do step(s, false, true, true) end
	check.eq(s.atk, "a320")
	check.eq(s.link_queued, false)
	check.eq(s.d74, 1)
	s.gfr = 26
	step(s, true, true, true, true)
	check.eq(s.link_queued, true)
	for _ = 1, 3 do step(s, false, true, true) end
	check.eq(s.d74, 2)
	check.eq(s.atk, "a302")
end)

check.run("Retaliating Slash has separate spin and slam buffers and follows the air route", function()
	local limits = C.limits("roxas", {})
	for _, frame in ipairs({16, 22, 35, 36, 38, 44, 71}) do
		check.eq(Combo.link_frame("a321", 1, limits, false, frame), frame < 36 and 22 or 44)
	end
	check.eq(Combo.link_frame("a321", 1, limits, false, 72), nil)
	for _, key in ipairs({"roxas", "xion", "axel", "kairi"}) do
		for _, frame in ipairs({22, 35, 36, 43, 44, 71}) do
			local entry = Combo.press({d74=1, d75=1}, {air=true, motion="a321", gfr=frame, connected=true,
				targets={}, limits=C.limits(key, {})})
			if frame == 36 or frame == 43 then check.eq(entry, nil)
			else check.eq(entry.name, key == "kairi" and "A332" or "A331") end
		end
	end
end)

check.run("Upper and Horizontal Slash spend Link power before a buffered finisher", function()
	local Abil = require("kh2sora.core.abil")
	for _, key in ipairs({"roxas", "xion", "axel", "kairi"}) do
		local limits = C.limits(key, Abil.limits({ upperslash = 1, horizontalslash = 1 }))
		for _, air in ipairs({false, true}) do
			local cs = { d74 = 1, d75 = 1 }
			local entry = Combo.square(cs, { motion = air and "a330" or "a300", gfr = 24, connected = true,
				air = air, limits = limits, stats = Abil.c_stats(limits.stats) })
			check.eq(entry.name, air and "A342" or "A310")
			local open = Combo.link_frame(entry.name:lower(), 1, limits)
			check.eq(open, air and 39 or 44)
			check.eq(C.swing(key, entry.name, cs.d74, cs.d75)[1], C.profiles[key].moves[2][1])
			local follow = Combo.press(cs, { motion = entry.name, gfr = open, connected = true,
				air = air, targets = {}, limits = limits })
			check.eq(follow.name, air and "A332" or "A304")
		end
	end
	check.eq(B.swing({airPower=125,moves={{90},{80,40}}}, "a342", 2, 1)[2], 50)
	check.eq(C.swing("sora", "a310", 2, 1), nil)
end)

check.run("Leap buffers only during the last six frames and loses the tap near the floor", function()
	local limits = C.limits("roxas", {})
	local function step(s, press, high)
		Loco.step(s, { aircombo=true, abil_c=true, attack_pressed=press, limits=limits, connected=true, combo_ctx={targets={}} },
			{ on_ground=false, floor_high=high, got_dz=0, req_dz=0 })
	end
	local s = Loco.new(0)
	s.mode, s.atk, s.gfr, s.swing = "attack", "a316", 54, 1
	s.d74, s.d75 = 3, 1
	step(s, true, true)
	check.eq(s.link_queued, false)
	step(s, true, true)
	check.eq(s.link_queued, true)
	for _ = 1, 3 do step(s, false, false) end
	check.eq(s.link_queued, false)
	check.eq(s.atk, nil)
	check.eq(s.swing, 1)
end)

check.run("Guard Break has a single powered hit and keeps finisher reach", function()
	local p = {reach=95, finisherReach=125, breakPower=180}
	local move = B.swing(p, "A314", 2, 1)
	check.eq(table.concat(move), "180")
	check.eq(B.reach(p, "a314"), 125)
	check.eq(B.contact(move, {power=0,atkp=162}, 12), nil)
	check.eq(B.contact(move, {power=250,atkp=876}, 28), 1)
	check.eq(C.swing("kairi","a314",2,1)[1], 250)
	check.eq(C.swing("sora","a314",3,1), nil)
end)
