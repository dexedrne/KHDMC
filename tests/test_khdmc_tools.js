"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {defaults, fighters, example, validate, simulate, exportLua} = require("../tools/khdmc/battle.js");
const project = {
  version: 1, fighter: "roxas", profiles: defaults, distance: 100,
  scripts: Object.fromEntries(fighters.map(key => [key, example(defaults[key], "ground")]))
};
const stock = fs.readFileSync(__dirname + "/../addon/kh2sora/lua/kh2sora/core/profiles.lua","utf8");
assert.equal(exportLua(project), stock);
const scores = {roxas:35, xion:24, axel:28, kairi:23};
for (const key of fighters) {
  const p = defaults[key];
  for (const kind of ["ground","air","jump"]) {
    const r = simulate(p,example(p,kind),100);
    assert.equal(r.error, undefined);
    assert.equal(r.score,scores[key] + (kind === "jump" ? simulate(p,"ground hit",100).score : 0));
  }
  assert.match(simulate(p, example(p,"miss"),100).error,/No contact/);
}
const {roxas,axel} = defaults;
assert.equal(simulate(axel,"ground first",118).hits,1);
assert.equal(simulate(axel,"ground hit",119).score,0);
assert.match(simulate(roxas,"ground hit\nattack 16 hit",100).error,/Too early/);
assert.match(simulate(roxas,"ground hit\njump 22",100).error,/Too early/);
assert.match(simulate(roxas,"ground hit\nattack 23 hit\nattack 44 hit\njump 36",100).error,/Jump needs/);
assert.match(simulate(roxas,"ground hit\nattack 23",100).error,/Line 2/);
for (const [mode,end] of [["ground",64],["air",50]]) {
  const prefix = example(roxas,mode).split("\n").slice(0,3).join("\n");
  const at = frame => simulate(roxas,prefix + "\nattack " + frame + " hit",100);
  assert.equal(at(end-1).score,35);
  assert.match(at(end).error,/Too late/);
}
const custom = structuredClone(project);
custom.profiles.roxas.moves[0].push(30);
custom.profiles.roxas.length = 2;
custom.profiles.roxas.finishers = 1;
custom.profiles.roxas.jump = false;
const p = custom.profiles.roxas;
assert.equal(simulate(p,example(p,"ground"),100).score,20);
assert.match(simulate(p,example(p,"jump"),100).error,/Jump needs/);
custom.scripts.roxas = "not a command";
assert(!exportLua(custom).includes(custom.scripts.roxas));
for (const [key,value] of [["reach",151],["length",4],["buffer",-1],["finishers",0],["jump","false"],["moves",[[0],[1],[1],[1]]]]) {
  assert.throws(() => validate({...project,profiles:{...defaults,roxas:{...roxas,[key]:value}}}));
}
const script = (s, p = roxas) => simulate(p,s,100);
for (const key of fighters) {
  const p = defaults[key];
  for (const preset of ["parry","boss","launch","rescue"])
    assert.equal(script(example(p,preset),p).error,undefined);
}
const air = {...roxas,airLength:2,airPower:75};
assert.equal(script(example(air,"air"),air).score,23);
assert.equal(script(example(air,"ground"),air).score,35);
assert.match(exportLua({...project,profiles:{...defaults,roxas:air}}),/airLength = 2, airPower = 75/);
for (const extra of [{airLength:0},{airPower:151},{airPower:"100"}])
  assert.throws(()=>validate({...project,profiles:{...defaults,roxas:{...roxas,...extra}}}));
for (const [action,hp] of [["guard 0",60],["guard 3",60],["guard 4",54],["guard 15",54],
                           ["guard 16",39],["dodge 7",60],["dodge 8",39],["take",39]])
  assert.equal(script("enemy 21 " + action).hp,hp);
assert.match(script("enemy 24 guard 4\ncounter").error,/Counter/);
assert.match(script("enemy 24 guard 2\nrecover\ncounter").error,/Counter/);
assert.match(script("ground hit\nburst").error,/60 focus/);
assert.match(script("ground hit\nlaunch 22").error,/Too early/);
assert.match(script("vitals 10 20 7\nground hit\nlaunch 23").error,/Break armor/);
assert.match(script("ground hit\nrange 105\nlaunch 23").error,/range/);
assert.match(script("enemy 60 take\nground hit").error,/Battle ended/);
assert.equal(script("enemy 60 take\nexpect hp 0").checks,1);
assert.equal(script("vitals 10 1 3\nground hit\nexpect target 0").target,0);
assert.equal(script("ground hit\nrecover\nground hit").hits,2);
assert.equal(script("ground hit\n# note\nexpect hits 2").errorLine,3);
assert.equal(script("enemy 61 take").hp,0);
assert.equal(script("enemy 20 dodge 5\nenemy 20 take").focus,0);
assert.equal(script("vitals 60 60 10\nground hit\nattack 23 hit").target,59);
const replay = script(example(roxas,"boss"));
assert.equal(replay.events[0].state.hp,60);
assert.equal(replay.events[1].state.hp,54);
assert.equal(replay.events[4].state.armor,0);
assert.equal(replay.events[4].state.target,74);
assert.equal(replay.events[6].state.focus,20);
assert.equal(replay.checks,2);
for (const [name,p] of [["guard",roxas],["comeback",roxas],["juggle",roxas],["spacing",axel]]) {
  const text = fs.readFileSync(__dirname + "/../tools/khdmc/examples/" + name + ".battle","utf8");
  const trace = script(text,p);
  assert.equal(trace.error,undefined);
  assert(trace.checks >= 2);
}
console.log("KHDMC Tools tests passed");
