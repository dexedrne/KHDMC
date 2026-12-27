-- Player choices and local model packs. Combat uses the server choice even when a mesh is missing.
--   Character.LIST = { { key, label } .. }
--   Character.clean(s) -> fighter key            anything else = "sora"
--   Character.shown(want, has) -> key                 has(path) = this PC's build has the file
--   Character.has(has) -> bool                       this PC's build has him (all his parts on Sora's own body)
--   Character.models(key, body, has) -> { { part, path } .. } | nil      body = "sora" | a form's key; nil = draw Sora's own
--   Character.moves(key, has) -> path | nil          his hair and clothes with KH2's own motion (base Sora's body; nil in an older build)
--   Character.outfit(form key | nil, has) -> 0 | skin     his own clothes in that form: a skin of all his models (builder/gmod/roxasforms SKINS); 0 = his normal ones
--   Character.outfits(has) -> bool                   this PC's build has any
--   Character.air(seq, form) -> move, hair, at | nil   whose jacket he has in the air move `seq` (with its blend "_b<n>"); hair = true: its hair too, else that
--     swings; at = { mid, sway, last, every }: only frames mid +- sway of its 0 .. last, back and forth in `every` seconds; nil = it plays
--   Character.voice_row(n, sora, his) -> row number | nil   the row of `his` (his own voice rows) for Sora's row n (sora = that row of the playing
--     table): his own; where he has none his row 7 (the shout at a spell; the user was told), never Sora's clip; nil where Sora is silent too
local Costume = include and include("kh2sora/core/costume.lua") or require("kh2sora.core.costume")
local Character = {}
Character.LIST = { { "sora", "Sora" }, { "roxas", "Roxas" }, { "xion", "Xion" }, { "axel", "Axel" }, { "kairi", "Kairi" } }
local function guest(key)
	return Costume.FIGHTERS[key] == true
end

function Character.clean(s)
	local key = string.lower(tostring(s or ""))
	if key == "roxas" or guest(key) then return key end
	return "sora"
end

local function directory(key)
	return "models/kh2sora/" .. key .. "/"
end

function Character.models(key, body, has)
	if guest(key) then
		local parts = Costume.models(key, body, has)
		if parts then return parts end
		local path = directory(key) .. body .. "_body.mdl"
		if has(path) then return { { "body", path } } end
		return nil
	end
	if key ~= "roxas" then return nil end
	local out = {}
	for i, part in ipairs({ "body", "fingers", "own" }) do
		local p = directory(key) .. body .. "_" .. part .. ".mdl"
		if not has(p) then return nil end
		out[i] = { part, p }
	end
	return out
end

function Character.moves(key, has)
	local p = directory("roxas") .. "sora_moves.mdl"
	return key == "roxas" and has(p) and p or nil
end

local OUTFIT = { valor = 1, wisdom = 2, limit = 3, master = 4, final = 5, anti = 6 }
function Character.outfit(form, has)
	local n = OUTFIT[form or ""]
	return n and has("materials/models/kh2sora/roxas_" .. form .. "_t0.vmt") and n or 0
end

function Character.outfits(has)
	for form in pairs(OUTFIT) do if Character.outfit(form, has) ~= 0 then return true end end
	return false
end

-- KH2 never lets him hover or glide: his jacket would hang as he stands while he bends far over, and its hem came out through his back (decided, 2026-12-24).
-- So that of his battle run (ours, D-ROX-2): of his 38 motions one that leans as the hover does (11 degrees off; his fall 38: its front panel hung down as a
-- long tongue, user). Only its frames 17 to 23, where it lies back clean from every side, in a slow sway; the hair swings on its own.
-- a160, the Aerial Dodge: KH2 itself has his fall in that slot (DATA). A form has none of his motions: its fall is his, too
local BACK = { mid = 20, sway = 3, last = 32, every = 100 / 60 } -- frames; s: the hover's own loop (100 GFR)
-- the hover on the spot: the same sway three frames earlier. From frame 21 on the tip of his left panel lies in his belly there, and the black shirt came through the
-- white once a sway (decided, 2026-12-26; how much changed with the moment he began to hover, as the sway goes by the clock and his body by its own)
local STILL = { mid = 17, sway = BACK.sway, last = BACK.last, every = BACK.every }
local AIR = { hover = "brun", glide = "brun", glide_l = "brun", glide_r = "brun", a160 = "fall" }
function Character.air(seq, form)
	local base, blend = string.match(seq or "", "^(.-)(_b%d+)$")
	base, blend = base or seq, blend or ""
	local move = AIR[base] or form and base == "fall" and "fall" or nil
	if not move then return nil end
	return move .. blend, move == "fall", move == "brun" and (base == "hover" and STILL or BACK) or nil
end

function Character.has(has) return Character.models("roxas", "sora", has) ~= nil end

function Character.shown(want, has, whole)
	local key = Character.clean(want)
	if guest(key) then return Character.models(key, "sora", has) and key or "sora" end
	return key == "roxas" and (whole or Character.has)(has) and "roxas" or "sora"
end

local CAST = 7
function Character.voice_row(n, sora, his)
	if type(sora) ~= "table" or type(his) ~= "table" then return nil end
	if his[n] then return n end
	for _, c in ipairs(sora.choices or {}) do
		if c.key then return his[CAST] and CAST or nil end
	end
	return nil
end

-- Movement reads the same replicated choice on both sides. Never change the cached ability set.
function Character.limits(key, limits)
	if not limits or key ~= "roxas" and not guest(key) then return limits end
	local own = {}
	for k, v in pairs(limits) do own[k] = v end
	local length = key == "kairi" and 2 or 3
	own.comboGround, own.comboAir = length, length
	own.friends = true
	own.finisherCount = key == "roxas" and 2 or 1
	return own
end

-- Base Keyblade contacts only. Powers use the GMod attack scale, so defense and boosts still apply.
-- Split contacts use the local blade window; the second half needs another collision.
local profiles = {
	roxas = { { 100 }, { 80 }, { 200 }, { 200 } },
	xion = { { 100 }, { 65, 33 }, { 250 } },
	axel = { { 75, 75 }, { 110 }, { 175 } },
	kairi = { { 110 }, { 110 }, { 115, 145 } }
}

function Character.swing(key, name, step, finishers)
	local chain = profiles[key]
	if not chain then return nil end
	if not name then return nil end
	name = string.lower(name)
	if name == "a303" or name == "a304" or name == "a332" or name == "a333" then
		return chain[2 + (finishers or 1)]
	end
	if name == "a300" or name == "a301" or name == "a302" or name == "a330" or name == "a331" then
		return chain[step == 2 and 2 or 1]
	end
end

function Character.contact(move, win, frame)
	if not move or (win.power or 0) <= 0 then return nil end
	-- The standard link already has two separate attack windows. Keep the gap between them.
	if move[2] and (win.atkp == 128 or win.atkp == 147) then
		return win.atkp == 128 and 1 or 2
	end
	if move[2] and frame >= math.ceil((win.start + win.over) / 2) then return 2 end
	return 1
end

return Character
