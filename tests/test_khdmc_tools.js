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
  for (const preset of ["parry","boss","launch","rescue","waves","crowd","lock","armor","timed","heavy","pressure","flurry","reflect","startup","late","riposte","reversal","punish","surround","delayed"])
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
for (const [name,p] of [["guard",roxas],["comeback",roxas],["juggle",roxas],["spacing",axel],["waves",roxas],["retarget",roxas],["crossfire",axel]]) {
  const text = fs.readFileSync(__dirname + "/../tools/khdmc/examples/" + name + ".battle","utf8");
  const trace = script(text,p);
  assert.equal(trace.error,undefined);
  assert(trace.checks >= 2);
}

const crowd = script(example(roxas,"crowd"));
assert.deepEqual(crowd.foes.map(f => f.hp),[29,26,35]);
assert.deepEqual(crowd.events[4].struck,[1,2]);
assert.equal(crowd.events[2].state.foes[1].armor,5);
assert.equal(crowd.focus,40);
assert.equal(crowd.hits,4);
assert.equal(crowd.score,22);
const waves = script(example(roxas,"waves"));
assert.equal(waves.events[2].state.alive,0);
assert.equal(waves.events[3].state.wave,2);
assert.equal(waves.events[3].state.focus,20);
assert.equal(waves.events[3].state.maxTarget,30);
assert.equal(waves.events[2].state.maxTarget,6);
assert.equal(waves.defeated,3);
assert.equal(waves.alive,0);
const focus = script("spawn 12 0 50\nrange 130\nground sweep");
assert.deepEqual(focus.events.at(-1).struck,[2]);
assert.equal(focus.target,150);
assert.equal(focus.focus,20);
assert.match(script("spawn 12 0 50\nground hit\nlock 2\nlaunch 23").error,/locked target/);
assert.equal(script("spawn 12 0 50\nground sweep\nlock 2\nlaunch 23").error,undefined);
assert.equal(script("vitals 10 6 0\nspawn 9 0 65\nspawn 10 0 65\nground hit").lock,2);
assert.match(script("vitals 10 6 0\nspawn 9 0 65\nground hit\nlock 1").error,/living/);
assert.match(script("spawn 5 1 100\nexpect 2 armor 2").error,/#2 armor 2, got 1/);
assert.match(script("spawn 5 0 151").error,/distance/);
assert.match(script("spawn 0 0 80").error,/HP/);
assert.match(script("spawn 1 0 40\n".repeat(4)).error,/four targets/);
assert.match(script("wave 10 0 50").error,/Clear/);
assert.match(script("enemy 100 take\nwave 10 0 50").error,/Battle ended/);
assert.match(script("vitals 10 6 0\nground hit\nspawn 5 0 10").error,/wave/);
assert.equal(script("vitals 10 1 0\nground hit\nwave 40 10 50\nattack 23 hit").errorLine,4);
const slam = script("spawn 99 0 70\nground hit\nlaunch 23\nair sweep\nattack 22 sweep\nattack 20 sweep\nattack 21 sweep");
assert.equal(slam.events.at(-1).name,"Slam");
assert.deepEqual(slam.events.at(-1).hits,[200,150,200]);
assert.equal(slam.foes[1].hp,64);
const reachScript = fs.readFileSync(__dirname + "/../tools/khdmc/examples/reach.battle","utf8");
const long = {...roxas,finisherReach:130};
assert.equal(script(reachScript).score,35);
assert.equal(script(reachScript,long).score,59);
assert.equal(script(reachScript,long).events[3].state.foes[1].hp,30);
assert.equal(script("air hit\nattack 22 hit\nrange 125\nattack 20 hit",long).hits,3);
assert.match(exportLua({...project,profiles:{...defaults,roxas:long}}),/finisherReach = 130/);
for (const finisherReach of [0,151,85.5,"125"])
  assert.throws(()=>validate({...project,profiles:{...defaults,roxas:{...roxas,finisherReach}}}));

for (const name of ["timed","pressure","reflect","riposte","punish","surround"]) {
  const file = fs.readFileSync(__dirname + "/../tools/khdmc/examples/" + name + ".battle","utf8");
  assert.equal(file.trim(),example(roxas,name));
}
assert.equal(script("strike 3 21 guard 0\nexpect parries 1\nexpect ready 12").checks,2);
assert.equal(script("strike 20 21 guard 5\nexpect blocks 1").hp,54);
assert.equal(script("heavy 20 21 dodge 12").hp,39);
assert.equal(script("heavy 20 21 dodge 13").hp,60);
assert.equal(script("strike 1 21 take").ready,0);
assert.equal(script("heavy 20 21 guard 20\ncounter").errorLine,2);
assert.match(script(example(roxas,"pressure")).events[1].note,/Recovering/);
assert.equal(script("strike 60 12 dodge 57\nheavy 75 20 dodge 75").hp,60);
assert.equal(script("strike 30 12 guard 30\nstrike 31 12 guard 31").ready,42);
assert.equal(script("enemy 12 guard 0\nstrike 1 12 guard 0\nexpect parries 2").checks,1);
for (const cmd of ["strike 0 12 take","heavy 10 0 take","heavy 10 12 dodge 11","strike 10 12 guard -1"])
  assert.equal(script(cmd).errorLine,1);
for (const cmd of ["strike 10 12 take","heavy 9 12 take","strike 20 12 guard 10"])
  assert.equal(script("strike 10 12 take\n" + cmd).errorLine,2);

for (const age of [0,5,6,36,37]) {
  const result = script("ground hit\nguard 23 " + (23 + age) + " 21");
  const reflected = age === 6 || age === 36;
  assert.equal(result.reflects,Number(reflected));
  assert.equal(result.hp,reflected ? 60 : 39);
  assert.equal(result.frame,0);
}
assert.equal(script("ground hit\nattack 23 hit\nguard 44 50 20\ncounter").error,undefined);
assert.equal(script("ground hit\nguard 24 30 20\nground hit").hits,2);
assert.match(script("ground hit\nguard 24 29 20\ncounter").error,/Counter/);
assert.match(script("ground hit\nguard 24 30 20\nrecover\ncounter").error,/Counter/);
for (const cmd of ["guard 22 30 20","guard 48 54 20","guard 23 22 20","guard 23 30 0","guard 23 hit","guard 23 29","guard 23"])
  assert.equal(script("ground hit\n" + cmd).errorLine,2);
for (const start of ["ground miss","air hit","ground hit\nattack 23 hit\nattack 44 hit"])
  assert(script(start + "\nguard 36 42 20").error);
const legacy = structuredClone(project);
delete legacy.profiles.roxas.guard;
assert.match(exportLua(legacy),/guard = false/);
assert.match(script("ground hit\nguard 24 30 20",legacy.profiles.roxas).error,/Guard needs/);
legacy.profiles.roxas.guard = 1;
assert.throws(()=>validate(legacy));

const reflected = "ground hit\nguard 24 30 20\n";
for (const profile of Object.values(defaults)) {
  for (const buffer of [0,6,12]) {
    const build = {...profile,buffer};
    const trace = script(example(build,"reversal"),build);
    assert.equal(trace.error,undefined);
    assert.equal(trace.events[2].name,"Counterguard");
    assert.equal(trace.events.at(-1).name,build.finishers === 2 ? "Encore" : "Finisher");
  }
}
for (const [frame,ok] of [[33,false],[34,true],[40,true],[69,true],[70,false]])
  assert.equal(!script(reflected + "counter " + frame + " hit").error,ok);
for (const [frame,ok] of [[27,false],[28,true],[34,true],[55,true],[56,false]])
  assert.equal(!script(reflected + "counter 40 hit\nattack " + frame + " hit").error,ok);
for (const action of ["jump 34","guard 34 40 20","launch 34"])
  assert.equal(script(reflected+"counter 40 hit\n"+action).errorLine,4);
assert.match(script(reflected+"counter 40 miss\nattack 34 hit").error,/No contact/);
assert.match(script("enemy 20 guard 1\ncounter 40 hit").error,/Reflect/);
assert.equal(script(reflected+"counter 40 hit",{...roxas,counterPower:200}).power,300);
assert.equal(script(reflected+"counter",{...roxas,counterPower:200}).power,280);
const previous = structuredClone(project);
delete previous.profiles.roxas.counterPower;
assert.equal(script(reflected+"counter 40 hit",previous.profiles.roxas).power,200);
assert(!exportLua(previous).split("\n")[1].includes("counterPower"));
for (const value of ["180",0,401,1.5]) {
  previous.profiles.roxas.counterPower = value;
  assert.throws(()=>validate(previous));
}
assert.deepEqual(script(example(roxas,"surround")).events.at(-1).struck,[1,2]);
for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    const run = script(example(p,"rebound"),p);
    assert.equal(run.error,undefined);
    assert.equal(run.hp,40);
    assert.equal(run.score,script(example(p,"air"),p).score);
  }
}
const knocked = "knockback 20 22\n";
for (const [jump,attack,ok] of [[9,18,false],[10,17,false],[10,18,true],[16,24,true],[22,29,true],[23,24,false],[16,30,false]]) {
  const run = script(knocked + "rebound " + jump + " " + attack + " hit");
  assert.equal(!run.error,ok);
  assert.equal(run.hits,Number(ok));
}
assert.match(script("knockback 10 15\nrebound 10 18 hit").error,/land/i);
assert.match(script("knockback 60 30\nrebound 16 24 hit").error,/knockout/);
assert.match(script(knocked+"recover\nrebound 16 24 hit").error,/knockback/);
assert.match(script(knocked+"rebound 16 24 miss\nattack 22 hit").error,/No contact/);
assert.equal(script(knocked+"rebound 16 24 hit",{...roxas,airPower:120}).power,120);
assert.deepEqual(script(example(roxas,"lastChance")).events.at(-1).struck,[1,2]);
for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["spin","slam"]) {
      const run = script(example(p,kind),p);
      assert.equal(run.error,undefined);
      assert.equal(run.hp,40);
      assert.equal(run.power,script(example(p,"air"),p).power - script("air hit",p).power + (kind === "spin" ? 125 : 190));
      assert.equal(run.events[2].name,key === "kairi" ? "Finisher" : "Link");
    }
  }
}
const slash = (route,frame,p=roxas) => script(knocked+"slash 16 "+route+" hit\nattack "+frame+" hit",p);
for (const [route,first,last] of [["spin",16,35],["slam",38,71]]) {
  for (const f of [first-1,first,last,last+1]) assert.equal(!slash(route,f).error,f>=first && f<=last);
}
assert(slash("slam",35,{...roxas,buffer:12}).error);
assert(!slash("slam",36,{...roxas,buffer:12}).error);
assert.match(script("slash 16 spin hit").error,/knockback/);
assert.match(script(knocked+"slash 15 spin hit").error,/16/);
assert.match(script(knocked+"slash 23 slam hit").error,/land/i);
assert.match(script(knocked+"slash 22 slam miss\nattack 44 hit").error,/No contact/);
assert.equal(simulate(axel,knocked+"slash 22 slam hit",110).hits,0);
assert.equal(script(example(roxas,"slashSweep")).checks,3);
assert.match(script(example(roxas,"slashGap")).error,/frame 38/);
assert(!script(example(roxas,"slashGap"),{...roxas,buffer:8}).error);
for (const [name,mode,first,last,open,end] of [["upper","ground",23,47,44,75],["horizontal","air",22,59,39,59]]) {
  const route = (frame,outcome="hit") => mode+" hit\n"+name+" "+frame+" "+outcome;
  for (const frame of [first-1,first,last,last+1])
    assert.equal(!script(route(frame)).error,frame >= first && frame <= last);
  for (const frame of [open-7,open-6,open,end,end+1])
    assert.equal(!script(route(first)+"\nattack "+frame+" hit").error,frame >= open-6 && frame <= end);
  assert.match(script(route(first,"miss")+"\nattack "+open+" hit").error,/No contact/);
  assert(script(route(first)+"\n"+name+" "+open+" hit").error);
  assert(script(route(first)+"\njump "+open).error);
  assert(script((mode==="air"?"ground":"air")+" hit\n"+name+" 24 hit").error);
  for (const key of fighters) {
    for (const buffer of [0,6,12]) {
      const p = {...defaults[key],buffer};
      const r = script(example(p,name),p);
      assert.equal(r.error,undefined);
      assert.deepEqual(r.events[1].hits,p.moves[1]);
      assert.equal(r.events[2].name,"Finisher");
      assert.equal(r.events.length,2+p.finishers);
    }
  }
}
assert.deepEqual(script("air hit\nhorizontal 22 first",{...defaults.xion,airPower:120}).events[1].hits,[78]);
assert.equal(script(example(roxas,"counterUpper")).checks,2);
assert.equal(script(example(roxas,"airSweep")).checks,2);
for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["leap","shockwave","leapCounter"]) {
      const r = script(example(p,kind),p);
      assert.equal(r.error,undefined);
      const i = r.events.findIndex(e=>e.name==="Finishing Leap");
      assert(i>0);
      assert.equal(r.events[i+1].name,"Opener");
      assert.equal(r.events.at(-1).name,p.finishers===2?"Encore":"Finisher");
      assert.equal(r.events[i].hits.length,kind==="shockwave"?2:1);
    }
  }
}
const leapStart = "ground hit\nattack 17 hit\n";
const jumpOff = leapStart+"leap 44 hit\n";
for (const frame of [43,44,71,72])
  assert.equal(!script(leapStart+"leap "+frame+" hit").error,frame===44||frame===71);
for (const frame of [57,58,63,64,65])
  assert.equal(!script(jumpOff+"attack "+frame+" hit").error,frame>=58 && frame<=64);
for (const s of ["ground hit\nleap 23 hit","air hit\nattack 22 hit\nleap 20 hit",jumpOff+"jump 64",jumpOff+"horizontal 64 hit",jumpOff+"leap 64 hit"])
  assert(script(s).error);
assert.match(script(leapStart+"leap 44 miss\nattack 58 hit").error,/No contact/);
assert.equal(script(jumpOff+"attack 58 hit\nhorizontal 22 hit").error,undefined);
assert.equal(script(leapStart+"attack 44 hit\nleap 35 hit").events.at(-1).name,"Finishing Leap");
assert.equal(script(jumpOff).power,430);
const tunedLeap = structuredClone(project);
tunedLeap.profiles.roxas.leapPower=135;
assert.match(exportLua(tunedLeap),/leapPower = 135/);
assert.equal(script(jumpOff,tunedLeap.profiles.roxas).power,315);
for (const v of [0,401,-1,2.5,"100"]) {
  tunedLeap.profiles.roxas.leapPower=v;
  assert.throws(()=>validate(tunedLeap));
}

for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["magnet","pull","leapBurst","magnetMiss"]) {
      const r = script(example(p,kind),p);
      assert.equal(r.error,undefined);
      if (kind === "magnetMiss") {
        assert.equal(r.distance,100);
        assert.equal(r.events.at(-1).note,"Miss");
        continue;
      }
      const i = r.events.findIndex(e=>e.name==="Pull");
      assert(i>0);
      assert.equal(r.events[i].state.hits,r.events[i-1].state.hits);
      assert.deepEqual(r.events[i+1].hits,kind==="pull"?[25,25]:[25]);
      assert.deepEqual(r.events[i+2].hits,kind==="pull"?[150,150]:[150]);
      assert.equal(r.events.at(-1).name,p.finishers===2?"Encore":"Magnet Burst");
      if (kind==="pull") assert.deepEqual(r.foes.map(f=>f.distance),[50,50,130]);
    }
  }
}
const airLink = "air hit\nattack 16 hit\n";
const burst = airLink+"magnet 14 hit\n";
for (const frame of [13,14,59,60])
  assert.equal(!script(airLink+"magnet "+frame+" hit").error,frame>=14 && frame<=59);
for (const frame of [63,64,70,85,86])
  assert.equal(!script(burst+"attack "+frame+" hit").error,frame>=64 && frame<=85);
for (const text of ["air hit\nmagnet 22 hit",leapStart+"magnet 44 hit",burst+"magnet 70 hit",airLink+"magnet 14 miss\nattack 70 hit"])
  assert(script(text).error);
assert.equal(script("spawn 1 0 40\n"+airLink+"magnet 14 sweep").defeated,1);
assert.equal(script(airLink+"range 126\nmagnet 14 hit").events.at(-1).note,"Out of range");
assert.equal(script("air hit\nhorizontal 22 hit\nmagnet 33 hit").power,355);
assert.equal(script("ground hit\nlaunch 24\n"+burst,{...roxas,finishers:1}).events.at(-1).note,"F64 · Slam");
const tunedMagnet = structuredClone(project);
tunedMagnet.profiles.roxas.magnetPower=135;
assert.match(exportLua(tunedMagnet),/magnetPower = 135/);
assert.equal(script(burst,tunedMagnet.profiles.roxas).power,340);
for (const v of [0,401,-1,2.5,"100"]) {
  tunedMagnet.profiles.roxas.magnetPower=v;
  assert.throws(()=>validate(tunedMagnet));
}

for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["guardbreak","deflect","strikeEarly","strikeLate"]) {
      const r = script(example(p,kind),p);
      assert.equal(r.error,undefined);
      assert.equal(r.deflects,Number(kind==="deflect"));
      assert.equal(r.hp,kind.startsWith("strike")?40:60);
      assert.equal(r.events.some(e=>e.name==="Guard Break"),kind!=="strikeEarly");
      assert.equal(r.events.at(-1).name,kind.startsWith("strike")?"Hit taken":p.finishers===2?"Encore":"Guard Break");
    }
  }
}
const breaker = leapStart+"guardbreak 38 hit";
for (const frame of [0,4,5,27,28,41,42,47]) {
  const deflected = frame>=5 && frame<42;
  const r = script(breaker+" vs "+frame+" 20\nexpect deflects "+Number(deflected));
  assert.equal(r.error,undefined);
  assert.equal(r.hp,deflected?60:40);
  assert.equal(r.hits,frame<5?2:3);
  assert.equal(r.events.find(e=>e.incoming!==undefined).incoming,frame);
  assert.equal(r.events.at(-1).name,frame<5||frame>=42?"Hit taken":frame>=28?"Deflect":"Guard Break");
}
for (const frame of [37,38,71,72])
  assert.equal(!script(leapStart+"guardbreak "+frame+" hit").error,frame>=38&&frame<=71);
for (const frame of [41,42,48,59,60])
  assert.equal(!script(breaker+"\nattack "+frame+" hit").error,frame>=42&&frame<=59);
for (const text of ["ground hit\nguardbreak 23 hit",airLink+"guardbreak 20 hit",breaker+"\nguardbreak 48 hit",breaker+" vs 48 10",breaker+" vs 5 0",breaker+" vs 42 20\nattack 48 hit",leapStart+"guardbreak 38 miss\nattack 48 hit"])
  assert(script(text).error);
assert.equal(script(breaker,{...roxas,finisherReach:99}).events.at(-1).note,"Out of range");
assert.equal(script("ground hit\nupper 23 hit\nguardbreak 38 hit").power,430);
assert.equal(script(leapStart+"guardbreak 38 miss vs 5 20").deflects,1);
const tunedBreak = structuredClone(project);
tunedBreak.profiles.roxas.breakPower=135;
assert.match(exportLua(tunedBreak),/breakPower = 135/);
assert.equal(script(breaker,tunedBreak.profiles.roxas).power,315);
for (const v of [0,401,-1,2.5,"100"]) {
  tunedBreak.profiles.roxas.breakPower=v;
  assert.throws(()=>validate(tunedBreak));
}

for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["explosion","blastGroup","lateEntry","bossBlast"]) {
      const r = script(example(p,kind),p);
      assert.equal(r.error,undefined);
      const blast = r.events.find(e=>e.name==="Explosion");
      assert.deepEqual(blast.struck,kind==="blastGroup"?[1,2]:[1]);
      assert.equal(r.events.filter(e=>e.name==="Pulse").length,kind==="lateEntry"?1:4);
      assert.equal(r.events.some(e=>e.name==="Second blast"),kind==="bossBlast");
      assert.equal(r.events.at(-1).name,p.finishers===2?"Encore":kind==="bossBlast"?"Second blast":"Explosion");
    }
  }
}
const explosion = leapStart+"explosion 38 hit";
for (const frame of [37,38,71,72])
  assert.equal(!script(leapStart+"explosion "+frame+" hit").error,frame>=38 && frame<=71);
for (const frame of [53,54,60,71,72])
  assert.equal(!script(explosion+"\nattack "+frame+" hit").error,frame>=54 && frame<=71);
for (let frame=32; frame<=57; frame++) {
  const r = script(explosion+" npc enter "+frame);
  assert.equal(r.events.at(-1).entry,frame);
  assert.equal(r.hits,4+Math.ceil((57-frame)/8));
  assert.equal(r.events.at(-2).note,"F57");
  assert.equal(r.events.at(-1).note,"F58");
}
for (const text of ["ground hit\nexplosion 23 hit",airLink+"explosion 20 hit",explosion+"\nexplosion 60 hit",
    explosion+" enter 31",explosion+" enter 58",explosion+" enter 45 npc",leapStart+"explosion 38 miss\nattack 60 hit"])
  assert(script(text).error);
const earlyKO = script("vitals 60 13 0\nspawn 40 0 90\n"+leapStart+"explosion 38 sweep");
assert.equal(earlyKO.defeated,1);
assert.equal(earlyKO.lock,2);
assert.equal(earlyKO.target,23);
assert.equal(earlyKO.hits,8);
assert.equal(script(leapStart+"range 101\nexplosion 38 hit").events.at(-1).note,"Out of range");
assert.equal(script("ground hit\nupper 23 hit\nexplosion 38 hit").power,430);
const tunedBlast = structuredClone(project);
tunedBlast.profiles.roxas.explosionPower=135;
assert.match(exportLua(tunedBlast),/explosionPower = 135/);
assert.equal(script(explosion+" npc",tunedBlast.profiles.roxas).power,550);
for (const v of [0,401,-1,2.5,"100"]) {
  tunedBlast.profiles.roxas.explosionPower=v;
  assert.throws(()=>validate(tunedBlast));
}

for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["vicinity","rearGuard","ringSweep","ringBlast"]) {
      const r = script(example(p,kind),p);
      assert.equal(r.error,undefined);
      const sweep = r.events.find(e=>e.name==="Vicinity Break");
      assert.deepEqual(sweep.struck,kind.startsWith("ring")?[1,2,3]:[1]);
      assert.equal(r.deflects,Number(kind==="rearGuard"));
      if (kind==="ringBlast") assert.deepEqual(r.events.find(e=>e.name==="Explosion").struck,[1,2]);
      assert.equal(r.events.at(-1).name,p.finishers===2?"Encore":kind==="ringBlast"?"Explosion":"Finisher");
    }
  }
}
for (const frame of [0,13,14,19,20,31]) {
  const r = script("vicinity hit vs "+frame+" 20");
  assert.equal(r.error,undefined);
  assert.equal(r.hp,frame<14?40:60);
  assert.equal(r.deflects,Number(frame>=14));
  assert.equal(r.hits,Number(frame>=14));
  assert.equal(r.events.at(-1).name,frame<14?"Hit taken":frame>=20?"Deflect":"Vicinity Break");
  assert.equal(r.events.find(e=>e.incoming!==undefined).deflectMove,"vicinity");
}
for (const frame of [25,26,32,61,62])
  assert.equal(!script("vicinity hit\nattack "+frame+" hit").error,frame>=26 && frame<=61);
for (const text of ["ground hit\nvicinity hit","air hit\nvicinity sweep","ground hit\njump 24\nvicinity hit",
  "vicinity miss\nattack 32 hit","vicinity hit\njump 32","vicinity hit vs 32 20","vicinity sweep vs 14 0"])
  assert(script(text).error);
assert.equal(script("vicinity miss vs 14 20").deflects,1);
assert.equal(script("range 126\nvicinity hit").events.at(-1).note,"Out of range");
assert.equal(script("vicinity hit\nguardbreak 26 hit",defaults.kairi).power,375);
const tunedVicinity = structuredClone(project);
tunedVicinity.profiles.roxas.vicinityPower=135;
assert.match(exportLua(tunedVicinity),/vicinityPower = 135/);
assert.equal(script("vicinity hit",tunedVicinity.profiles.roxas).power,135);
for (const v of [0,401,-1,2.5,"100"]) {
  tunedVicinity.profiles.roxas.vicinityPower=v;
  assert.throws(()=>validate(tunedVicinity));
}

for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["dash","dashSweep","dashBlast"]) {
      const r = script(example(p,kind),p);
      assert.equal(r.error,undefined);
      const dash = r.events.find(e=>e.name==="Slide Dash");
      assert.equal(dash.travel,45);
      assert.equal(dash.state.distance,100);
      assert.deepEqual(dash.struck,kind==="dash"?[1]:key==="axel"?[1,2,3]:[1,2]);
      if (kind==="dashBlast") assert.deepEqual(r.events.find(e=>e.name==="Explosion").struck,[1,2]);
      assert.equal(r.events.at(-1).name,p.finishers===2?"Encore":kind==="dashBlast"?"Explosion":"Finisher");
    }
  }
}
assert.equal(script(example(roxas,"shortDash")).hits,0);
assert.equal(script("range 145\ndash 45 hit").hits,1);
assert.equal(script("dash 0 first",defaults.axel).power,75);
assert.equal(script("dash 0 hit",defaults.axel).power,150);
assert.equal(script("dash 45 hit\nguardbreak 18 hit",defaults.kairi).power,360);
assert.deepEqual(script("spawn 10 0 20\ndash 100 miss").foes.map(f=>f.distance),[0,0]);
for (const frame of [17,18,23,24,55,56])
  assert.equal(!script("dash 45 hit\nattack "+frame+" hit").error,frame>=18 && frame<=55);
for (const text of ["dash 101 hit","dash -1 hit","dash 1.5 hit","air hit\ndash 45 sweep","ground hit\ndash 45 hit",
  "ground hit\njump 24\ndash 45 hit","dash 45 miss\nattack 24 hit","range 145\ndash 44 hit\nattack 24 hit","dash 45 hit\njump 24"])
  assert.ok(script(text).error,text);

for (const key of fighters) {
  for (const buffer of [0,6,12]) {
    const p = {...defaults[key],buffer};
    for (const kind of ["slapshot","flash","flashGuard","flashCounter"]) {
      const r = script(example(p,kind),p);
      assert.equal(r.error,undefined);
      assert.equal(r.deflects,Number(kind==="flashGuard"));
      assert.equal(r.reflects,Number(kind==="flashCounter"));
      assert.equal(r.events.some(e=>e.name==="Counterguard"),kind==="flashCounter");
      assert.equal(r.events.at(-1).name,p.finishers===2?"Encore":"Finisher");
    }
  }
}
for (const frame of [0,7,8,16,17,18,19,21,22,29]) {
  const r = script("flash hit vs "+frame+" 20");
  assert.equal(r.error,undefined);
  assert.equal(r.events.find(e=>e.incoming!==undefined).deflectMove,"flash");
  assert.equal(r.hp,frame<17?40:60);
  assert.equal(r.power,frame<8?0:frame<17?50:150);
  assert.equal(r.deflects,Number(frame>=17 && frame<22));
  assert.equal(r.reflects,Number(frame>=22));
  assert.equal(!script("flash hit vs "+frame+" 20\nattack 24 hit").error,frame>=17 && frame<22);
  assert.equal(!script("flash hit vs "+frame+" 20\ncounter 34 hit").error,frame>=22);
}
for (const [move,start,end] of [["slapshot",9,55],["flash",24,59]]) {
  for (const frame of [start-1,start,end,end+1])
    assert.equal(!script(move+" hit\nattack "+frame+" hit").error,frame>=start && frame<=end);
  for (const text of ["air hit\n"+move+" hit","ground hit\njump 24\n"+move+" hit",move+" miss\nattack 30 hit"])
    assert.ok(script(text).error,text);
}
assert.equal(script("flash first").power,50);
assert.equal(script("slapshot hit",defaults.axel).power,150);
assert.equal(script("range 101\nflash hit",defaults.axel).hits,0);
assert.equal(script("flash miss vs 22 20\ncounter 34 hit").power,180);
assert.equal(script("spawn 3 0 90\nspawn 40 0 101\nflash sweep").hits,3);
const flashKO = script("vitals 60 3 0\nspawn 30 0 50\nflash hit");
assert.equal(flashKO.defeated,1);
assert.equal(flashKO.target,30);
for (const text of ["flash hit vs 30 20","flash hit vs 21 0","slapshot hit vs 21 10","flash first vs 16 20\nattack 24 hit"])
  assert.ok(script(text).error,text);
assert.match(script("flash hit vs 17 20\ncounter 34 hit",{...roxas,buffer:4}).error,/attack 26 hit/);
assert.match(script("flash hit vs 22 20\nattack 24 hit",{...roxas,buffer:4}).error,/counter 36 hit/);
console.log("KHDMC Combat Tools tests passed");
