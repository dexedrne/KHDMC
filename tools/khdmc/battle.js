"use strict";

const fighters = ["roxas", "xion", "axel", "kairi"];
const labels = ["Opener", "Link", "Finisher", "Encore"];
const defaults = {
  roxas: { length: 3, finishers: 2, reach: 100, buffer: 6, jump: true, moves: [[100], [80], [200], [200]] },
  xion:  { length: 3, finishers: 1, reach: 100, buffer: 6, jump: true, moves: [[100], [65,33], [250], [200]] },
  axel:  { length: 3, finishers: 1, reach: 118, buffer: 6, jump: true, moves: [[75,75], [110], [175], [200]] },
  kairi: { length: 2, finishers: 1, reach: 100, buffer: 6, jump: true, moves: [[110], [110], [115,145], [200]] }
};
const bounds = {length:[2,3], finishers:[1,2], reach:[50,150], buffer:[0,12]};
const sequence = (p, air = false) => [0, ...((air && p.airLength || p.length) === 3 ? [1] : []), 2, ...(p.finishers === 2 ? [3] : [])];
const arena = power => Math.min(12, Math.ceil(power * 6 / 100));
const integer = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function validate(project) {
  if (project?.version !== 1 || !fighters.includes(project.fighter) || !integer(project.distance,0,150))
    throw Error("Select a KHDMC Tools v1 project.");
  for (const key of fighters) {
    const p = project.profiles?.[key], text = project.scripts?.[key];
    if (!p || typeof p.jump !== "boolean" || !Object.entries(bounds).every(([k,r]) => integer(p[k],...r)) ||
        (p.airLength !== undefined && !integer(p.airLength,2,3)) ||
        (p.airPower !== undefined && !integer(p.airPower,50,150)) ||
        !Array.isArray(p.moves) || p.moves.length !== 4 ||
        !p.moves.every(m => Array.isArray(m) && m.length >= 1 && m.length <= 2 && m.every(n => integer(n,1,400))) ||
        typeof text !== "string" || text.length > 4096)
      throw Error("Invalid settings for " + key + ".");
  }
  return project;
}

function exportLua(project) {
  validate(project);
  const lines = fighters.map(key => {
    const p = project.profiles[key];
    const moves = p.moves.map(m => "{ " + m.join(", ") + " }").join(", ");
    const length = p.airLength ? `airLength = ${p.airLength}, ` : "";
    const power = p.airPower && p.airPower !== 100 ? `airPower = ${p.airPower}, ` : "";
    return `\t${key} = { length = ${p.length}, ${length}${power}finishers = ${p.finishers}, reach = ${p.reach}, buffer = ${p.buffer}, jump = ${p.jump}, moves = { ${moves} } },`;
  });
  return "return {\n" + lines.join("\n") + "\n}\n";
}

// Each row gives the first link frame and last accepted frame for the standard route.
const timing = {ground: [[23,47],[44,71],[35,63]], air: [[22,59],[20,59],[21,49]]};

const drills = {
  parry: "vitals 60 90 10\nenemy 20 guard 3\ncounter\nexpect hp 60\nexpect armor 0",
  boss: "vitals 60 75 10\nenemy 24 guard 6\nenemy 18 dodge 4\nenemy 30 guard 2\ncounter\nground hit\nburst\nexpect hp 54\nexpect armor 0",
  rescue: "vitals 30 90 0\nenemy 20 take\nrange 150\nground miss\nrecover\nrange 50\nenemy 20 dodge 5\nground hit\nexpect hp 10"
};

function example(p, kind) {
  if (Object.hasOwn(drills,kind)) return drills[kind];
  const mode = ["air","jump","launch"].includes(kind) ? "air" : "ground";
  const lines = ["jump","launch"].includes(kind) ? ["ground hit",kind + " 24"] : [];
  lines.push(mode + (kind === "miss" ? " miss" : " hit"));
  for (const slot of sequence(p,mode === "air").slice(0,-1)) {
    lines.push("attack " + (timing[mode][slot][0] - p.buffer) + " hit");
    if (kind === "miss") break;
  }
  return lines.join("\n");
}

function defend(damage, action, lead) {
  if (action === "guard" && lead <= 3) return ["Parry",0,30];
  if (action === "guard" && lead <= 15) return ["Block",Math.ceil(damage/4),0];
  if (action === "dodge" && lead <= 7) return ["Dodge",0,10];
  return ["Hit taken",damage,-20];
}

function simulate(p, script, distance) {
  const result = {events:[], maxHp:60, maxTarget:150, maxArmor:0, checks:0};
  const state = {hp:60, target:150, armor:0, focus:0, hits:0, score:0, power:0, distance};
  let mode, slots, index, connected, airborne, launched, parried, line;
  function record(name, note, hits = [], gain = 0) {
    const score = hits.reduce((s,x) => s + arena(x),0);
    const blocked = Math.min(state.armor,score);
    state.armor -= blocked;
    if (blocked && !state.armor) note += " · Break";
    state.target = Math.max(0,state.target - (score - blocked));
    state.score += score;
    state.hits += hits.length;
    state.power += hits.reduce((s,x) => s + x,0);
    state.focus = Math.max(0,Math.min(100,state.focus + gain));
    result.events.push({name,note,hits,score,line,state:{...state}});
    parried = name === "Parry";
  }
  function recover() {
    mode = null;
    airborne = launched = connected = false;
  }
  function run(text) {
    let match;
    if ((match = /^expect (hp|target|armor|focus|hits|score|power|distance) (\d{1,7})$/.exec(text))) {
      const [,field,value] = match;
      if (state[field] !== Number(value)) return "Expected " + field + " " + value + ", got " + state[field] + ".";
      result.checks++;
      return;
    }
    if (!state.hp || !state.target) return "Battle ended. Only checks can follow a knockout.";
    if ((match = /^vitals (\d{1,3}) (\d{1,3}) (\d{1,3})$/.exec(text))) {
      if (result.events.length || result.checks || !+match[1] || !+match[2])
        return "Put vitals first and give both sides at least 1 HP.";
      result.maxHp = state.hp = Number(match[1]);
      result.maxTarget = state.target = Number(match[2]);
      result.maxArmor = state.armor = Number(match[3]);
      return record("Ready","Armor " + state.armor);
    }
    if ((match = /^range (\d{1,3})$/.exec(text))) {
      if (+match[1] > 150) return "Distance must be 0 to 150.";
      state.distance = Number(match[1]);
      return record("Range",state.distance + "%");
    }
    if (text === "recover") {
      recover();
      return record("Recover","Neutral");
    }
    if ((match = /^enemy (\d{1,3}) (?:(guard|dodge) (\d{1,3})|take)$/.exec(text))) {
      if (!+match[1]) return "Enemy damage must be positive.";
      const [name,damage,gain] = defend(+match[1],match[2],+match[3]);
      state.hp = Math.max(0,state.hp - damage);
      recover();
      return record(name, damage ? "−" + damage + " HP" : "+" + gain + " focus",[],gain);
    }
    if (text === "counter" || text === "burst") {
      const counter = text === "counter";
      if (counter && !parried) return "Counter immediately after a parry.";
      if (!counter && state.focus < 60) return "Burst needs 60 focus.";
      recover();
      const inReach = state.distance <= p.reach;
      const hits = counter ? [180] : [150,150,200];
      return record(counter ? "Counter" : "Burst",inReach ? (counter ? "Riposte" : "−60 focus") : "Out of range",
        inReach ? hits : [], counter ? (inReach ? 20 : 0) : -60);
    }

    const start = /^(ground|air) (hit|first|miss)$/.exec(text);
    const next = /^(attack|jump|launch) (\d{1,3})(?: (hit|first|miss))?$/.exec(text);
    let note, outcome;
    if (start) {
      if (mode) return "Continue the combo or use recover.";
      if (airborne && start[1] !== "air") return "Start with air after a jump or launcher.";
      mode = start[1];
      slots = sequence(p,mode === "air");
      outcome = start[2];
      note = mode === "ground" ? "Ground start" : "Air start";
      index = 0;
    } else if (next && ((next[1] === "attack") === Boolean(next[3]))) {
      if (!mode) return airborne ? "Use air hit after takeoff." : "Start with ground hit or air hit.";
      const cancel = next[1] !== "attack", frame = Number(next[2]);
      if (!connected) return "No contact on the previous swing.";
      if (cancel && (!p.jump || mode !== "ground" || slots[index] >= 2))
        return "Jump needs an enabled basic ground link.";
      if (index + 1 === slots.length) return "Final swing already reached.";
      const [open,last] = timing[mode][slots[index]];
      const earliest = cancel ? open : open - p.buffer;
      if (frame < earliest) return "Too early. Try frame " + earliest + " or later.";
      if (frame > last) return "Too late. Last frame is " + last + ".";
      if (cancel) {
        const launch = next[1] === "launch";
        if (launch && state.armor) return "Break armor before launching.";
        if (launch && state.focus < 20) return "Launch needs 20 focus.";
        if (launch && state.distance > p.reach) return "Move into range before launching.";
        mode = null;
        airborne = true;
        launched = launch;
        return record(launch ? "Launch" : "Jump","Cancel F" + frame,launch ? [100] : [],launch ? -20 : 0);
      }
      note = frame < open ? "Queued F" + frame + " → F" + open : "Linked F" + frame;
      outcome = next[3];
      index++;
    } else return "Use a command from the script reference.";
    const slot = slots[index];
    if (state.distance > p.reach) outcome = "range";
    const hits = p.moves[slot].slice(0,outcome === "first" ? 1 : outcome === "hit" ? 2 : 0);
    connected = hits.length > 0;
    if (mode === "air") {
      for (let i=0; i<hits.length; i++) hits[i] = Math.round(hits[i] * (p.airPower || 100) / 100);
    }
    if (!connected) note = outcome === "range" ? "Out of range" : "Miss";
    const slam = launched && connected && index === slots.length - 1;
    if (slam) hits.push(150);
    record(slam ? "Slam" : labels[slot],note,hits,20 * hits.length);
  }
  for (const [i,raw] of script.split("\n").entries()) {
    const text = raw.split("#")[0].trim().toLowerCase().replace(/\s+/g," ");
    if (!text) continue;
    line = i + 1;
    const error = run(text);
    if (error) {
      result.error = "Line " + line + " · " + error;
      result.errorLine = line;
      break;
    }
  }
  if (!result.events.length && !result.error) result.error = "Line 1 · Start with ground hit or air hit.";
  return {...result,...state};
}

if (typeof module !== "undefined") module.exports = {defaults, fighters, sequence, example, simulate, validate, exportLua};
