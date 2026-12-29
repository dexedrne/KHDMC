local check = require("lib.check")
local H = require("lib.move_harness")
local ref = require("fixtures.combat_ref")
local function realm(key, server, rate)
	local r = H.realm({ server = server, tick = 1 / rate, cvars = {
		kh2sora_feature_hurt = 1, kh2sora_feature_aerialrecovery = 1, kh2sora_feature_guard = 1, kh2sora_feature_combat = 1, kh2sora_feature_aircombo = 1, kh2sora_feature_chaintime = 1 },
		gen = { ["kh2sora/gen/combat.lua"] = ref, ["kh2sora/gen/rootmotion.lua"] = require("fixtures.root_ref") } })
	local p = r.ply
	r.env.CreateClientConVar, r.env.CreateMaterial = function() end, function() end
	r.env.include("kh2sora/sh_character.lua")
	p:SetNW2String("kh2sora_character", key)
	return r
end
local function route(key, server, rate)
	local r = realm(key, server, rate)
	local p = r.ply
	local starts, tapped = {}, {}
	for i = 1, rate * 3 do
		local g, swing = p:GetModeGFR(), p:GetKS_swing()
		local tap = i == 6
		local near = ({ 17, 38, 29 })[swing]
		if near and g >= near and not tapped[swing] then
			tap, tapped[swing] = true, true
		end
		if swing > 0 and g >= 14 then p:SetKS_connected(true) end
		for _, s in ipairs(r:cmd({ keys = tap and H.IN.ATTACK or 0 })) do
			if s.ev.swing_start then starts[#starts + 1] = s.atk end
		end
	end
	return table.concat(starts, " ")
end
check.run("Friends ground strings through the client and server Move hooks", function()
	for _, key in ipairs({ "roxas", "axel", "xion", "kairi", "sora" }) do
		for _, rate in ipairs({ 33, 66, 100 }) do
			local a, b = route(key, true, rate), route(key, false, rate)
			local want = key == "roxas" and "a300 a302 a304 a303" or key == "kairi" and "a300 a304" or key == "sora" and "a300" or "a300 a302 a304"
			check.eq(a, want, key .. " at " .. rate)
			check.eq(a, b)
		end
	end
end)

local function jumpRoute(key, server, rate, at, hit, switch)
	local r = realm(key, server, rate)
	local p = r.ply
	local sent, jump, air
	for i = 1, rate do
		local g = p:GetModeGFR()
		local keys = i == 6 and H.IN.ATTACK or 0
		if p:GetKS_swing() == 1 and not sent then
			if hit and g >= 14 then p:SetKS_connected(true) end
			if g >= at then
				if switch then p.keyblade = false end
				keys, sent = H.IN.JUMP, true
			end
		elseif jump and not air and g >= 10 then
			keys, air = H.IN.ATTACK, true
		end
		for _, s in ipairs(r:cmd({ keys = keys })) do
			if s.ev.jump_start then
				check.eq(s.ev.swing_end, true)
				check.eq(p:GetKS_link_queued(), false)
				jump = true
			elseif s.ev.swing_start and sent then
				return s.atk
			end
		end
	end
	return jump and "jump" or "ground"
end

check.run("jump from a confirmed Friends link into a fresh air combo", function()
	for _, server in ipairs({ true, false }) do
		for _, rate in ipairs({ 33, 66, 100 }) do
			for _, key in ipairs({ "roxas", "xion", "axel", "kairi" }) do
				check.eq(jumpRoute(key, server, rate, 24, true), "a330", key .. " at " .. rate)
			end
		end
		check.eq(jumpRoute("roxas", server, 66, 24, false), "ground")
		check.eq(jumpRoute("roxas", server, 66, 16, true), "ground")
		check.eq(jumpRoute("sora", server, 66, 24, true), "ground")
		check.eq(jumpRoute("kairi", server, 66, 24, true, true), "ground")
	end
end)

check.run("Attack cues track the fighter, contact, buffer and queued input", function()
	for _, key in ipairs({ "roxas", "kairi", "sora" }) do
		local r = realm(key, false, 66)
		local p, cue = r.ply, r.env.KH2Sora.LinkCue
		local tapped, queued, finish
		for i = 1, 120 do
			local g, swing = p:GetModeGFR(), p:GetKS_swing()
			local tap = i == 6
			if swing == 1 and g >= 17 and not tapped then
				check.eq(cue(p), nil)
				p:SetKS_connected(true)
				check.eq(cue(p), ({ roxas = "Buffer", kairi = "Buffer" })[key])
				tap, tapped = true, true
			elseif p:GetKS_link_queued() then
				check.eq(cue(p), "Queued")
				queued = true
			elseif swing == 2 and g >= 44 and not finish then
				p:SetKS_connected(true)
				if key == "roxas" then check.eq(cue(p), "Finish") else check.eq(cue(p), nil) end
				finish = true
			end
			r:cmd({ keys = tap and H.IN.ATTACK or 0 })
		end
		check.eq(tapped, true)
		check.eq(not not queued, key ~= "sora")
		check.eq(not not finish, key ~= "sora")
		check.eq(cue(p), nil)
	end
end)

check.run("Air link cues require the base Keyblade and close with the motion", function()
	local r = realm("kairi", false, 66)
	local p, cue = r.ply, r.env.KH2Sora.LinkCue
	p:SetMode(require("kh2sora.core.loco_pack").mode_id("airattack"))
	p:SetKS_atk(require("kh2sora.core.attack").motion_id("a330"))
	p:SetKS_d74(1)
	p:SetKS_d75(1)
	p:SetKS_connected(true)
	p:SetModeGFR(15)
	check.eq(cue(p), nil)
	p:SetModeGFR(16)
	check.eq(cue(p), "Buffer")
	p:SetModeGFR(22)
	check.eq(cue(p), "Finish")
	p:SetKS_form(1)
	check.eq(cue(p), nil)
	p:SetKS_form(0)
	p.keyblade = false
	check.eq(cue(p), nil)
	p.keyblade = true
	p:SetModeGFR(60)
	check.eq(cue(p), nil)
end)

check.run("Neutral Guard can replace a confirmed ground follow-up on either realm", function()
	for _, server in ipairs({ true, false }) do
		for _, rate in ipairs({ 33, 66, 100 }) do
			for _, key in ipairs({ "roxas", "xion", "axel", "kairi", "sora" }) do
				local r = realm(key, server, rate)
				local p, pressed, guarded = r.ply
				for i = 1, rate do
					local keys = i == 6 and H.IN.ATTACK or 0
					if p:GetKS_swing() == 1 and p:GetModeGFR() >= 24 and not pressed then
						p:SetKS_connected(true)
						local cue = r.env.KH2Sora.LinkCue(p)
						check.eq(cue, ({ roxas = "Link", xion = "Link", axel = "Link", kairi = "Finish" })[key])
						keys, pressed = H.IN.SPEED, true
					end
					for _, s in ipairs(r:cmd({ keys = keys })) do
						if s.ev.guard_start then
							check.eq(s.ev.swing_end, true)
							check.eq(p:GetKS_atk(), 0)
							check.eq(p:GetKS_link_queued(), false)
							guarded = true
						end
					end
				end
				check.eq(pressed, true)
				check.eq(not not guarded, key ~= "sora", key .. " at " .. rate)
			end
		end
	end
end)

check.run("Counterguard cues and buffered attacks require the equipped ability after a block", function()
	for _, server in ipairs({ true, false }) do
		for _, rate in ipairs({ 33, 66, 100 }) do
			local r = realm("roxas", server, rate)
			local p, k = r.ply, r.env.KH2Sora
			k.AbilCOn = function() return true end
			local Pack = require("kh2sora.core.loco_pack")
			local blocked, pressed, queued, swings = false, false, false, 0
			for i = 1, rate * 2 do
				local mode, frame = Pack.mode_name(p:GetMode()), p:GetModeGFR()
				local keys = i == 6 and H.IN.SPEED or 0
				if mode == "guard" and frame >= 8 and not blocked then
					p:SetBlockDir(r.env.Vector(1, 0, 0))
					p:SetBlockSeq(1)
					blocked = true
				elseif mode == "reflect" and frame >= 34 and not pressed then
					check.eq(k.LinkCue(p), nil)
					k.AbilSet = function() return { counterguard = 1 } end
					check.eq(k.LinkCue(p), "Buffer")
					p:SetModeGFR(40)
					check.eq(k.LinkCue(p), "Counter")
					p:SetModeGFR(frame)
					keys, pressed = H.IN.ATTACK, true
				end
				for _, step in ipairs(r:cmd({ keys = keys })) do
					if step.ev.swing_start then
						check.eq(step.atk, "a320")
						swings = swings + 1
					end
				end
				if p:GetKS_link_queued() then
					check.eq(k.LinkCue(p), "Queued")
					queued = true
				end
			end
			check.eq(pressed, true)
			check.eq(queued, true)
			check.eq(swings, 1)
		end
	end
end)

check.run("Friends queue Jump after knockback and Attack during recovery on both realms", function()
	local Pack = require("kh2sora.core.loco_pack")
	for _, server in ipairs({ true, false }) do
		for _, rate in ipairs({ 33, 66, 100 }) do
			local r = realm("xion", server, rate)
			local p, k = r.ply, r.env.KH2Sora
			local jumped, attacked, recovered, swings = false, false, false, 0
			for i = 1, rate * 2 do
				local mode, frame = Pack.mode_name(p:GetMode()), p:GetModeGFR()
				local keys = 0
				if i == 6 then
					p:SetHitReact(4)
					p:SetHitKs1(32767)
					p:SetHitKs2(32767)
					p:SetHitDir(r.env.Vector(-1, 0, 0))
					p:SetHitSeq(1)
				elseif mode == "blow" and frame >= 10 and not jumped then
					check.eq(k.LinkCue(p), nil)
					k.AbilSet = function() return { aerialrecovery = 1 } end
					check.eq(k.LinkCue(p), "Jump")
					keys, jumped = H.IN.JUMP, true
				elseif mode == "airrecover" and frame >= 18 and not attacked then
					check.eq(k.LinkCue(p), "Buffer")
					keys, attacked = H.IN.ATTACK, true
				end
				for _, step in ipairs(r:cmd({ keys = keys })) do
					if step.ev.airrec_start then
						check.eq(step.ev.airrec_start, 16)
						recovered = true
					end
					if step.ev.swing_start then
						check.eq(step.atk, "a330")
						swings = swings + 1
					end
				end
				if p:GetKS_link_queued() then check.eq(k.LinkCue(p), "Queued") end
			end
			check.eq(recovered, true)
			check.eq(swings, 1)
		end
	end
end)

check.run("Retaliating Slash links after the spin or the slam on both realms", function()
	local Pack = require("kh2sora.core.loco_pack")
	local function run(rate, server, at, contact)
		local r = realm("roxas", server, rate)
		local p, k = r.ply, r.env.KH2Sora
		k.AbilCOn = function() return true end
		k.AbilSet = function() return { retaliatingslash = 1 } end
		local slash, tapped, starts = false, false, {}
		for i = 1, rate * 2 do
			local mode, frame = Pack.mode_name(p:GetMode()), p:GetModeGFR()
			local keys = 0
			if i == 6 then
				p:SetHitReact(4)
				p:SetHitKs1(32767)
				p:SetHitKs2(32767)
				p:SetHitDir(r.env.Vector(-1, 0, 0))
				p:SetHitSeq(1)
			elseif mode == "blow" and frame >= 16 and not slash then
				check.eq(k.LinkCue(p), "Slash")
				keys, slash = H.IN.SPEED, true
			elseif mode == "airattack" and frame >= at and not tapped then
				p:SetKS_connected(contact)
				check.eq(k.LinkCue(p), contact and "Buffer" or nil)
				keys, tapped = H.IN.ATTACK, true
			end
			for _, step in ipairs(r:cmd({ keys = keys })) do
				if step.ev.swing_start then starts[#starts+1] = step.atk end
			end
			if p:GetKS_link_queued() then check.eq(k.LinkCue(p), "Queued") end
		end
		check.eq(tapped, true)
		return table.concat(starts, " ")
	end
	for _, server in ipairs({true, false}) do
		for _, rate in ipairs({33, 66, 100}) do
			for _, frame in ipairs({16, 38}) do
				check.eq(run(rate, server, frame, true), "a321 a331", frame .. " at " .. rate)
			end
		end
		check.eq(run(66, server, 38, false), "a321")
	end
end)

check.run("Directional Upper Slash and airborne Horizontal Slash queue finishers on both realms", function()
	local function branch(server, rate, air, contact)
		local r = realm("xion", server, rate)
		local p, k = r.ply, r.env.KH2Sora
		k.AbilCOn = function() return true end
		k.AbilSet = function() return { upperslash = 1, horizontalslash = 1 } end
		local starts, tapped, linked, queued = {}, false, false, false
		for i = 1, rate * 2 do
			local swing, frame = p:GetKS_swing(), p:GetModeGFR()
			local keys = i == 6 and (air and H.IN.JUMP or H.IN.ATTACK) or 0
			if air and i == 6 + math.ceil(rate * 0.18) then keys = H.IN.ATTACK end
			if swing == 1 and frame >= 24 and not tapped then
				p:SetKS_connected(true)
				keys, tapped = H.IN.SPEED, true
			elseif swing == 2 and frame >= (air and 33 or 38) and not linked then
				p:SetKS_connected(contact)
				check.eq(k.LinkCue(p), contact and "Buffer" or nil)
				keys, linked = H.IN.ATTACK, true
			end
			for _, s in ipairs(r:cmd({keys=keys, fwd=tapped and swing == 1 and 10000 or 0})) do
				if s.ev.swing_start then starts[#starts+1] = s.atk end
			end
			if p:GetKS_link_queued() then
				if contact then check.eq(k.LinkCue(p), "Queued") end
				queued = true
			end
		end
		check.eq(queued, true, table.concat(starts, " ") .. " at " .. rate)
		return table.concat(starts, " ")
	end
	for _, server in ipairs({true, false}) do
		for _, rate in ipairs({33,66,100}) do
			check.eq(branch(server, rate, false, true), "a300 a310 a304")
			check.eq(branch(server, rate, true, true), "a330 a342 a332")
		end
		check.eq(branch(server, 66, false, false), "a300 a310")
	end
end)

check.run("Finishing Leap queues one air opener after contact on both realms", function()
	local function leap(server, rate, contact, loseBlade)
		local r = realm("kairi", server, rate)
		local p, k = r.ply, r.env.KH2Sora
		k.AbilCOn = function() return true end
		k.AbilSet = function() return { finishingleap = 1 } end
		local starts, pressed, tapped, queued = {}, false, false, false
		for i = 1, rate * 2 do
			local swing, frame = p:GetKS_swing(), p:GetModeGFR()
			local keys = i == 6 and H.IN.ATTACK or 0
			if swing == 1 and frame >= 24 and not pressed then
				p:SetKS_connected(true)
				keys, pressed = H.IN.SPEED, true
			elseif swing == 2 and frame >= 58 and not tapped then
				p:SetKS_connected(contact)
				check.eq(k.LinkCue(p), contact and "Air" or nil)
				keys, tapped = H.IN.ATTACK, true
			elseif queued and loseBlade then
				p.keyblade = false
			end
			for _, s in ipairs(r:cmd({keys=keys, fwd=pressed and swing == 1 and 10000 or 0})) do
				if s.ev.swing_start then starts[#starts+1] = s.atk end
			end
			if p:GetKS_link_queued() then
				check.eq(k.LinkCue(p), p.keyblade and "Queued" or nil, tostring(loseBlade) .. " g=" .. frame)
				queued = true
			end
		end
		check.eq(tapped, true)
		check.eq(queued, contact)
		check.eq(p:GetKS_link_queued(), false)
		return table.concat(starts, " ")
	end
	for _, server in ipairs({true, false}) do
		for _, rate in ipairs({33,66,100}) do
			check.eq(leap(server, rate, true), "a300 a316 a330")
		end
		check.eq(leap(server, 66, false), "a300 a316")
		check.eq(leap(server, 66, true, true), "a300 a316")
	end
end)

check.run("Magnet Burst buffers a single Roxas encore on both realms", function()
	for _, server in ipairs({true, false}) do
		for _, rate in ipairs({33,66,100}) do
			local r = realm("roxas", server, rate)
			local p, k = r.ply, r.env.KH2Sora
			k.AbilCOn = function() return true end
			k.AbilSet = function() return { magnetburst = 1 } end
			local starts, tapped, frames = {}, {}, {16,14,64}
			for i = 1, rate * 4 do
				local swing, frame = p:GetKS_swing(), p:GetModeGFR()
				local keys = i == 6 and H.IN.JUMP or 0
				if i == 6 + math.ceil(rate * 0.18) then keys = H.IN.ATTACK end
				if swing == 2 then r.cands = {{id=1, x=140, y=70, z=70, r=30, h=90, alive=true, kind="npc"}} end
				if frames[swing] and frame >= frames[swing] and not tapped[swing] then
					p:SetKS_connected(true)
					if swing == 3 then check.eq(k.LinkCue(p), "Buffer") end
					keys, tapped[swing] = H.IN.ATTACK, true
				end
				for _, s in ipairs(r:cmd({keys=keys})) do
					if s.ev.swing_start then starts[#starts+1] = s.atk end
				end
			end
			check.eq(table.concat(starts," "), "a330 a331 a346 a333", tostring(server) .. " " .. rate)
		end
	end
end)

check.run("Guard Break and Explosion each lead to one Roxas encore on both realms", function()
	local function route(server, rate, blast)
		local r = realm("roxas", server, rate)
		local p, k = r.ply, r.env.KH2Sora
		r.cv.kh2sora_feature_abilities_a = 1
		k.AbilBOn = function() return blast end
		k.AbilSet = function() return {guardbreak=blast and 0 or 1, explosion=1} end
		local starts, tapped, frames = {}, {}, {17,38,blast and 54 or 42}
		for i = 1, rate * 3 do
			local swing, frame = p:GetKS_swing(), p:GetModeGFR()
			local tap = i == 6
			if frames[swing] and frame >= frames[swing] and not tapped[swing] then
				p:SetKS_connected(true)
				if swing == 3 then check.eq(k.LinkCue(p), "Buffer") end
				tap, tapped[swing] = true, true
			end
			for _, s in ipairs(r:cmd({keys=tap and H.IN.ATTACK or 0})) do
				if s.ev.swing_start then starts[#starts+1] = s.atk end
			end
		end
		return table.concat(starts," ")
	end
	for _, server in ipairs({true, false}) do
		for _, rate in ipairs({33,66,100}) do
			check.eq(route(server, rate, false), "a300 a302 a314 a304")
			check.eq(route(server, rate, true), "a300 a302 a315 a304")
		end
	end
end)

check.run("Friends ground openers buffer the fighter's follow-up on both realms", function()
	local function run(key, server, rate, ability, z, tapFrame)
		local r = realm(key, server, rate)
		local p, k = r.ply, r.env.KH2Sora
		k.AbilBOn = function() return tapFrame ~= nil end
		r.cv.kh2sora_feature_abilities_a = tapFrame and 1 or 0
		k.AbilSet = function() return { [ability]=1 } end
		local e = H.ent({pos=H.Vector(0,0,0),index=50})
		r.cands = {{id=50, x=z < 0 and 80 or 0, y=80, z=z, r=30, h=90, alive=true, kind="npc", ent=e,
			aim={dx=0,dz=z,dist=math.abs(z),dy=0,radius=30}}}
		if ability == "slapshot" then
			r.cv.kh2sora_feature_lockon = 1
			r.byId = {[50]=e}
			p:SetLockTarget(e)
		end
		local starts, tapped = {}, false
		for i = 1, rate * 2 do
			local tap = i == 6
			if tapFrame and p:GetKS_swing() == 1 and p:GetModeGFR() >= tapFrame and not tapped then
				p:SetKS_connected(true)
				check.eq(k.LinkCue(p), "Buffer", ability)
				tap, tapped = true, true
			end
			for _, s in ipairs(r:cmd({keys=tap and H.IN.ATTACK or 0})) do
				if s.ev.swing_start then starts[#starts+1] = s.atk; r.cands = {} end
			end
		end
		return table.concat(starts," ")
	end
	for _, server in ipairs({true,false}) do
		for _, route in ipairs({
			{"slapshot",100,9,"a311"}, {"flashstep",340,24,"a318"},
			{"slidedash",500,18,"a313"}, {"vicinitybreak",-220,26,"a319"}
		}) do
			local ability, z, frame, motion = unpack(route)
			for _, rate in ipairs({33,66,100}) do
				check.eq(run("roxas",server,rate,ability,z,frame),motion.." a302", ability)
				check.eq(run("kairi",server,rate,ability,z,frame),motion.." a304", ability)
			end
			check.eq(run("roxas",server,66,ability,z),"a300", ability)
		end
	end
end)

check.run("A late Flash Step block opens Counterguard on both realms", function()
	local Pack = require("kh2sora.core.loco_pack")
	for _, server in ipairs({true,false}) do
		for _, rate in ipairs({33,66,100}) do
			local r = realm("roxas",server,rate)
			local p, k = r.ply, r.env.KH2Sora
			r.cv.kh2sora_feature_abilities_a = 1
			k.AbilCOn = function() return true end
			k.AbilSet = function() return {flashstep=1,counterguard=1} end
			r.cands = {{id=1,x=20,y=80,z=340,r=30,h=90,alive=true,kind="npc"}}
			local starts, blocked, tapped = {}, false, false
			for i = 1, rate*2 do
				local mode, frame = Pack.mode_name(p:GetMode()), p:GetModeGFR()
				local tap = i == 6
				if mode == "attack" and frame >= 22 and not blocked then
					p:SetBlockDir(r.env.Vector(1,0,0))
					p:SetBlockSeq(1)
					blocked = true
				elseif mode == "reflect" and frame >= 34 and not tapped then
					check.eq(k.LinkCue(p),"Buffer")
					tap, tapped = true, true
				end
				for _, s in ipairs(r:cmd({keys=tap and H.IN.ATTACK or 0})) do
					if s.ev.swing_start then starts[#starts+1] = s.atk end
				end
			end
			check.eq(table.concat(starts," "),"a318 a320")
		end
	end
end)
