-- KHDMC Combat Tools for the Days PC port, gameplay API 1
local clock, hits, deadline, guard, rally, ready

local function reset()
  clock, hits, deadline, guard, rally, ready = 0, 0, -1, -1, 0, 0
end
reset()
for _, event in ipairs({"scene", "title", "mission_start", "mission_end"}) do
  mod.on(event, reset)
end

local style = mod.option{
  key = "style", kind = "choice", label = "Combat style",
  values = {"Classic", "Roxas", "Friends"}, default = 1, on_change = reset
}

mod.on("frame", function(e)
  if not e.paused then clock = clock + 1 end
end)

local function recover(amount, text)
  local hp, cap = player.hp, player.max_hp
  if not hp or not cap or hp <= 0 or hp >= cap then return end
  local target = math.min(cap, hp + amount)
  if player.set_hp(target) then
    mod.notice(text .. " +" .. (target - hp) .. " HP")
  end
end

mod.on("hp", function(e)
  if not mission.id or e.after >= e.before then return end
  if e.who == "player" then
    hits = 0
    if e.after <= 0 then reset() return end
    local damage = e.before - e.after
    if style.value == 1 and clock <= guard then
      guard = -1
      recover(math.ceil(damage / 2), "Guard")
    elseif style.value == 3 then
      rally, deadline = damage, clock + 90
    end
    return
  end
  -- API 1 reports all other actors together, including allies.
  if e.who ~= "other" or clock < ready then return end
  if clock > deadline then hits, rally = 0, 0 end
  hits = hits + 1
  if style.value == 1 then
    deadline = clock + 30
    if hits == 4 then
      hits, guard = 0, clock + 90
      mod.notice("Guard ready")
    end
  elseif style.value == 2 then
    deadline = clock + 12
    if hits == 2 then
      hits, ready = 0, clock + 45
      if player.max_hp then recover(math.ceil(player.max_hp / 20), "Twin strike") end
    end
  elseif rally > 0 and hits == 3 then
    local amount = rally
    hits, rally = 0, 0
    recover(amount, "Rally")
  end
end)
