"use strict";
const fs = require("node:fs");
const {defaults, fighters, simulate, validate} = require("./battle.js");

function main(args) {
  let profiles = defaults, fighter = "roxas", distance = 100, project;
  if (args[0]?.endsWith(".json")) {
    project = validate(JSON.parse(fs.readFileSync(args.shift(),"utf8")));
    ({profiles,fighter,distance} = project);
  }
  if (fighters.includes(args[0])) fighter = args.shift();
  if (!args.length && !project) throw Error("Usage: node run.js [project.json] [fighter] [script.battle ...]");
  const files = args.length ? args : [null];
  for (const file of files) {
    const script = file ? fs.readFileSync(file,"utf8").replace(/\r\n?/g,"\n") : project.scripts[fighter];
    if (script.length > 4096) throw Error("Script exceeds 4096 characters.");
    const r = simulate(profiles[fighter],script,distance);
    console.log(file || "Project script",fighter);
    for (const e of r.events) {
      const s = e.state;
      console.log("L" + e.line,e.name,e.note,"| HP",s.hp,"target",s.target,"armor",s.armor,"focus",s.focus);
    }
    console.log(r.hits,"contacts,",r.score,"points,",r.checks,"checks passed");
    if (r.error) {
      console.error(r.error);
      process.exitCode = 1;
    }
  }
}
try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
