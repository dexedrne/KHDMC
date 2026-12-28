"use strict";
const fs = require("node:fs");
const {defaults, fighters, simulate, validate} = require("./battle.js");

function main(args) {
  let profiles = defaults, fighter = "roxas", distance = 100, project;
  if (args[0]?.endsWith(".json")) {
    project = validate(JSON.parse(fs.readFileSync(args.shift(),"utf8")));
    ({profiles,fighter,distance} = project);
  }
  const all = args[0] === "all";
  if (all) args.shift();
  else if (fighters.includes(args[0])) fighter = args.shift();
  if (!args.length && !project) throw Error("Usage: node run.js [project.json] [fighter|all] [script.battle ...]");
  const files = args.length ? args : [null];
  for (const file of files) {
    const script = file ? fs.readFileSync(file,"utf8").replace(/\r\n?/g,"\n") : project.scripts[fighter];
    if (script.length > 4096) throw Error("Script exceeds 4096 characters.");
    for (const key of all ? fighters : [fighter]) {
      const r = simulate(profiles[key],script,distance);
      console.log(file || "Project script",key);
      if (!all) {
        for (const e of r.events) {
          const s = e.state;
          const enemies = s.foes.map((f,i) => "#" + (i+1) + (s.lock === i+1 ? "*" : "") + " " + f.hp + " HP/" + f.armor + " armor");
          console.log("L" + e.line,e.name,e.note,"| HP",s.hp,"focus",s.focus,"wave",s.wave,"|",enemies.join(" · "));
        }
      }
      console.log(r.hits,"contacts,",r.score,"points,",r.defeated,"KOs,",r.alive,"left,",r.checks,"checks passed");
      if (r.error) {
        console.error(key,r.error);
        process.exitCode = 1;
      }
    }
  }
}
try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
