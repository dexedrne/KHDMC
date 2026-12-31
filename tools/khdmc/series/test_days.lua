local events, option, notices = {}, nil, {}
mod = {
  on = function(key, fn) assert(not events[key]) events[key] = fn end,
  option = function(o) option = o o.value = o.default return o end,
  notice = function(s) notices[#notices + 1] = s end
}
mission = {id = 1}
player = {max_hp = 100, set_hp = function(n) player.hp = n return true end}
dofile(arg[1] or "days.lua")
local function start(id)
  player.hp, option.value = 80, id
  option.on_change(id)
end
local function wait(n, paused)
  for i = 1,n do events.frame{paused = paused} end
end
local function hit(n)
  for i = 1,n do events.hp{who = "other", before = 6, after = 5} end
end
local function hurt(n)
  local before = player.hp
  player.hp = before - n
  events.hp{who = "player", before = before, after = player.hp}
end
start(1)
hit(3) wait(31) hit(1) hurt(10) assert(player.hp == 70)
hit(4) wait(91, true) wait(90) hurt(11) assert(player.hp == 65)
hurt(5) assert(player.hp == 60)
hit(4) wait(91) hurt(10) assert(player.hp == 50)
start(2)
hit(1) wait(13) hit(1) assert(player.hp == 80)
wait(12) hit(1) hit(3) assert(player.hp == 85)
wait(45) player.hp = 99 hit(2) assert(player.hp == 100)
start(3)
hurt(12) hit(2) wait(91) hit(1) assert(player.hp == 68)
hurt(7) hit(3) assert(player.hp == 68)
hurt(10) events.mission_end() hit(3) assert(player.hp == 58)
hurt(58) hit(3) assert(player.hp == 0)
assert(#notices == 6)
print("Days styles passed")
