local check = require("lib.check")
local C = require("kh2sora.core.character")
local function all() return true end
local function none() return false end
check.run("test_character_clean", function()
	check.eq(C.clean("Roxas"), "roxas"); check.eq(C.clean("sora"), "sora"); check.eq(C.clean("Kairi"), "kairi"); check.eq(C.clean("other"), "sora"); check.eq(C.clean(nil), "sora")
end)
check.run("test_character_shown", function()
	check.eq(C.shown("roxas", all), "roxas"); check.eq(C.shown("roxas", none), "sora", "not in this PC's build")
	check.eq(C.shown("roxas", function(p) return not p:find("sora_own") end), "sora", "half of him is none of him"); check.eq(C.has(all), true); check.eq(C.shown("sora", all), "sora")
end)
check.run("test_character_models", function()
	check.eq(C.models("sora", "sora", all), nil); check.eq(C.models("roxas", "valor", none), nil)
	local m = C.models("roxas", "valor", all)
	check.eq(#m, 3); check.eq(m[1][1], "body"); check.eq(m[3][2], "models/kh2sora/roxas/valor_own.mdl")
	check.eq(C.models("roxas", "valor", function(p) return not p:find("_own") end), nil, "never half of him")
end)
check.run("test_character_moves", function()
	check.eq(C.moves("roxas", all), "models/kh2sora/roxas/sora_moves.mdl"); check.eq(C.moves("roxas", none), nil); check.eq(C.moves("sora", all), nil)
	check.eq(C.has(function(p) return not p:find("sora_moves") end), true, "an older build still has him")
end)
check.run("test_character_voice", function()
	local function row(...) return { pri = 1, choices = { ... } } end
	local sora = { [4] = row({ key = "a" }), [11] = row({ key = "fire" }), [22] = row({ key = false }) }
	local his = { [4] = row({ key = "r" }), [7] = row({ key = "shout" }) }
	check.eq(C.voice_row(4, sora[4], his), 4); check.eq(C.voice_row(11, sora[11], his), 7, "the spell's name: his shout")
	check.eq(C.voice_row(22, sora[22], his), nil, "Sora is silent"); check.eq(C.voice_row(9, nil, his), nil); check.eq(C.voice_row(11, sora[11], {}), nil)
end)

check.run("the air moves KH2 never gave Roxas: whose jacket he has there", function()
	for _, n in ipairs({ "hover", "glide", "glide_l", "glide_r" }) do -- user, 2026-12-24: the fall's front panel hung down as a long tongue in Final's hover
		for _, form in ipairs({ false, true }) do
			local move, hair, at = C.air(n, form)
			check.eq(move, "brun", n); check.eq(hair, false, "the hair swings"); check.eq(at.mid, n:find("^hover") and 17 or 20, "the hover: from frame 21 on the panel is pressed into him"); check.eq(at.sway, 3)
			check.eq(C.air(n .. "_b16", form), "brun_b16", "with the body's own blend")
		end
	end
	for _, n in ipairs({ "a160", "a160_b8" }) do
		local move, hair, at = C.air(n); check.eq(move, (n:gsub("a160", "fall")), "KH2's own"); check.eq(hair, true); check.eq(at, nil, "it plays")
	end
	check.eq(C.air("fall_b8"), nil, "his own already"); check.eq(C.air("fall_b8", true), "fall_b8", "a form's fall: only physics else"); check.eq(select(2, C.air("fall", true)), true)
	for _, n in ipairs({ "roll", "idle_b8", "a300", "m050", "hoverx" }) do check.eq(C.air(n), nil, n); check.eq(C.air(n, true), nil, n) end
end)

check.run("Roxas's own clothes in the forms: which skin of his models, only what this PC's build has", function()
	local F = require("kh2sora.core.forms")
	for id = 1, 6 do check.eq(C.outfit(F.name(id), all), id) end
	check.eq(C.outfit(nil, all), 0, "in no form: his normal clothes"); check.eq(C.outfit("valor", none), 0)
	local asked
	check.eq(C.outfit("wisdom", function(p) asked = p return true end), 2); check.eq(asked, "materials/models/kh2sora/roxas_wisdom_t0.vmt")
	check.eq(C.outfits(none), false); check.eq(C.outfits(function(p) return p:find("roxas_limit_") ~= nil end), true)
end)

check.run("Friends model lookup is local and cannot change the fighter", function()
	for _, key in ipairs({ "xion", "axel", "kairi" }) do
		local path = "models/kh2sora/" .. key .. "/sora_body.mdl"
		local function installed(p) return p == path end
		check.eq(C.shown(key, installed), key)
		check.eq(C.shown(key, none), "sora")
		check.eq(C.models(key, "sora", installed)[1][2], path)
		check.eq(C.models(key, "valor", installed), nil)
	end
	check.eq(C.models("../other", "sora", all), nil)
end)

check.run("Friends powers, contact windows and form exclusions", function()
	local function power(key, step, finishers)
		local name = ({ "a300", "a302", "a304", "a303" })[step]
		return C.swing(key, name, step, finishers or 1)
	end
	local Damage = require("kh2sora.core.damage")
	local function arena(chain)
		local total = 0
		for _, move in ipairs(chain) do
			for _, p in ipairs(move) do total = total + Damage.arena(p) end
		end
		return total
	end
	check.eq(arena({ power("roxas", 1), power("roxas", 2), power("roxas", 3), power("roxas", 4, 2) }), 35)
	check.eq(arena({ power("xion", 1), power("xion", 2), power("xion", 3) }), 24)
	check.eq(arena({ power("kairi", 1), C.swing("kairi", "a332", 2, 1) }), 23)
	check.eq(C.swing("xion", "a331", 2)[2], 33)
	check.eq(C.swing("sora", "a300", 1), nil)
	check.eq(C.swing("axel", "m042", 1), nil)
	local win = { start = 1, over = 8, power = 100 }
	check.eq(C.contact(power("axel", 1), win, 4), 1)
	check.eq(C.contact(power("axel", 1), win, 5), 2)
	local link = power("xion", 2)
	check.eq(C.contact(link, { power = 65, atkp = 128 }, 31), 1)
	check.eq(C.contact(link, { power = 33, atkp = 147 }, 38), 2)
	win.power = 0
	check.eq(C.contact(power("axel", 1), win, 7), nil)
end)
