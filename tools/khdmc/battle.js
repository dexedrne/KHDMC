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
const sequence = p => [0, ...(p.length === 3 ? [1] : []), 2, ...(p.finishers === 2 ? [3] : [])];
const arena = power => Math.min(12, Math.ceil(power * 6 / 100));
const integer = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function validate(project) {
  if (project?.version !== 1 || !fighters.includes(project.fighter) || !integer(project.distance,0,150))
    throw Error("Select a KHDMC Tools v1 project.");
  for (const key of fighters) {
    const p = project.profiles?.[key], text = project.scripts?.[key];
    if (!p || typeof p.jump !== "boolean" || !Object.entries(bounds).every(([k,r]) => integer(p[k],...r)) ||
        !Array.isArray(p.moves) || p.moves.length !== 4 ||
        !p.moves.every(m => Array.isArray(m) && m.length >= 1 && m.length <= 2 && m.every(n => integer(n,1,400))) ||
        typeof text !== "string" || text.length > 2048)
      throw Error("Invalid settings for " + key + ".");
  }
  return project;
}

function exportLua(project) {
  validate(project);
  const lines = fighters.map(key => {
    const p = project.profiles[key];
    const moves = p.moves.map(m => "{ " + m.join(", ") + " }").join(", ");
    return `\t${key} = { length = ${p.length}, finishers = ${p.finishers}, reach = ${p.reach}, buffer = ${p.buffer}, jump = ${p.jump}, moves = { ${moves} } },`;
  });
  return "return {\n" + lines.join("\n") + "\n}\n";
}

// Each row gives the first link frame and last accepted frame for the standard route.
const timing = {ground: [[23,47],[44,71],[35,63]], air: [[22,59],[20,59],[21,49]]};

function example(p, kind) {
  const mode = kind === "air" || kind === "jump" ? "air" : "ground";
  const lines = kind === "jump" ? ["ground hit", "jump 24"] : [];
  lines.push(mode + (kind === "miss" ? " miss" : " hit"));
  for (const slot of sequence(p).slice(0,-1)) {
    lines.push("attack " + (timing[mode][slot][0] - p.buffer) + " hit");
    if (kind === "miss") break;
  }
  return lines.join("\n");
}

function simulate(p, script, distance) {
  const slots = sequence(p);
  const result = {events: [], hits: 0, score: 0, power: 0};
  let mode, index = 0, connected = false, airborne = false;
  function stop(line, message) {
    result.error = "Line " + line + " · " + message;
    return result;
  }
  for (const [i, raw] of script.split("\n").entries()) {
    const line = raw.split("#")[0].trim().toLowerCase();
    if (!line) continue;
    const start = /^(ground|air)\s+(hit|first|miss)$/.exec(line);
    const next = /^(attack|jump)\s+(\d{1,3})(?:\s+(hit|first|miss))?$/.exec(line);
    const n = i + 1;
    let note, outcome;
    if (start) {
      if (mode) return stop(n, "Continue with attack or jump.");
      if (airborne && start[1] !== "air") return stop(n, "Start with air after a jump.");
      mode = start[1];
      outcome = start[2];
      note = mode === "ground" ? "Ground start" : "Air start";
      index = 0;
    } else if (next && (next[1] === "jump") === !next[3]) {
      if (!mode) return stop(n, airborne ? "Use air hit after the jump." : "Start with ground hit or air hit.");
      const jump = next[1] === "jump", frame = Number(next[2]);
      if (!connected) return stop(n, "No contact on the previous swing.");
      if (jump && (!p.jump || mode !== "ground" || slots[index] >= 2))
        return stop(n, "Jump needs an enabled basic ground link.");
      if (index + 1 === slots.length) return stop(n, "Final swing already reached.");
      const [open, last] = timing[mode][slots[index]];
      const earliest = jump ? open : open - p.buffer;
      if (frame < earliest) return stop(n, "Too early. Try frame " + earliest + " or later.");
      if (frame > last) return stop(n, "Too late. Last frame is " + last + ".");
      note = frame < open ? "Queued F" + frame + " → F" + open : "Linked F" + frame;
      if (jump) {
        result.events.push({name:"Jump", note:"Cancel F" + frame, hits:[], score:0});
        mode = null;
        airborne = true;
        continue;
      }
      outcome = next[3];
      index++;
    } else return stop(n, "Use ground hit, air hit, attack 23 hit or jump 24.");
    const slot = slots[index];
    if (distance > p.reach) outcome = "range";
    const hits = p.moves[slot].slice(0, outcome === "first" ? 1 : outcome === "hit" ? 2 : 0);
    connected = hits.length > 0;
    const score = hits.reduce((s,x) => s + arena(x),0);
    if (!connected) note = outcome === "range" ? "Out of range" : "Miss";
    result.events.push({name:labels[slot],note,hits,score});
    result.score += score;
    result.hits += hits.length;
    result.power += hits.reduce((s,x) => s + x,0);
  }
  if (!result.events.length) return stop(1,"Start with ground hit or air hit.");
  return result;
}

if (typeof module !== "undefined") module.exports = {defaults, fighters, sequence, example, simulate, validate, exportLua};
