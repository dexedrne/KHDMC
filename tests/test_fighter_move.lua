local check = require("lib.check")
local H = require("lib.move_harness")
local ref = require("fixtures.combat_ref")
local function route(key, server, rate)
	local r = H.realm({ server = server, tick = 1 / rate, cvars = {
		kh2sora_feature_combat = 1, kh2sora_feature_aircombo = 1, kh2sora_feature_chaintime = 1 },
		gen = { ["kh2sora/gen/combat.lua"] = ref } })
	local p = r.ply
	r.env.CreateClientConVar, r.env.CreateMaterial = function() end, function() end
	r.env.include("kh2sora/sh_character.lua")
	p:SetNW2String("kh2sora_character", key)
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
	for _, key in ipairs({ "roxas", "axel", "xion", "sora" }) do
		for _, rate in ipairs({ 33, 66, 100 }) do
			local a, b = route(key, true, rate), route(key, false, rate)
			local want = key == "roxas" and "a300 a302 a304 a303" or key == "sora" and "a300" or "a300 a302 a304"
			check.eq(a, want, key .. " at " .. rate)
			check.eq(a, b)
		end
	end
end)
