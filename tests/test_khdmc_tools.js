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
console.log("KHDMC Tools tests passed");
