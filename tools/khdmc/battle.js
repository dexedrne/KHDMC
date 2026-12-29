"use strict";

const fighters = ["roxas", "xion", "axel", "kairi"];
const labels = ["Opener", "Link", "Finisher", "Encore"];
const defaults = {
  roxas: { length: 3, finishers: 2, reach: 100, buffer: 6, jump: true, guard: true, counterPower: 180, moves: [[100], [80], [200], [200]] },
  xion:  { length: 3, finishers: 1, reach: 100, buffer: 6, jump: true, guard: true, counterPower: 180, moves: [[100], [65,33], [250], [200]] },
  axel:  { length: 3, finishers: 1, reach: 118, buffer: 6, jump: true, guard: true, counterPower: 180, moves: [[75,75], [110], [175], [200]] },
  kairi: { length: 2, finishers: 1, reach: 100, buffer: 6, jump: true, guard: true, counterPower: 180, moves: [[110], [110], [115,145], [200]] }
};
const bounds = {length:[2,3], finishers:[1,2], reach:[50,150], buffer:[0,12]};
const sequence = (p, air = false) => [0, ...((air && p.airLength || p.length) === 3 ? [1] : []), 2, ...(p.finishers === 2 ? [3] : [])];
const arena = power => Math.min(12, Math.ceil(power * 6 / 100));
const integer = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function validate(project) {
  if (project?.version !== 1 || !fighters.includes(project.fighter) || !integer(project.distance,0,150))
    throw Error("Select a KHDMC Combat Tools v1 project.");
  for (const key of fighters) {
    const p = project.profiles?.[key], text = project.scripts?.[key];
    if (!p || typeof p.jump !== "boolean" || (p.guard !== undefined && typeof p.guard !== "boolean") || !Object.entries(bounds).every(([k,r]) => integer(p[k],...r)) ||
        (p.vicinityPower !== undefined && !integer(p.vicinityPower,1,400)) ||
        (p.explosionPower !== undefined && !integer(p.explosionPower,1,400)) ||
        (p.breakPower !== undefined && !integer(p.breakPower,1,400)) ||
        (p.magnetPower !== undefined && !integer(p.magnetPower,1,400)) ||
        (p.leapPower !== undefined && !integer(p.leapPower,1,400)) ||
        (p.counterPower !== undefined && !integer(p.counterPower,1,400)) ||
        (p.finisherReach !== undefined && !integer(p.finisherReach,50,150)) ||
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
    const vicinity = p.vicinityPower ? `vicinityPower = ${p.vicinityPower}, ` : "";
    const blast = p.explosionPower ? `explosionPower = ${p.explosionPower}, ` : "";
    const breaker = p.breakPower ? `breakPower = ${p.breakPower}, ` : "";
    const magnet = p.magnetPower ? `magnetPower = ${p.magnetPower}, ` : "";
    const leap = p.leapPower ? `leapPower = ${p.leapPower}, ` : "";
    const counter = p.counterPower ? `counterPower = ${p.counterPower}, ` : "";
    const reach = p.finisherReach ? `finisherReach = ${p.finisherReach}, ` : "";
    const length = p.airLength ? `airLength = ${p.airLength}, ` : "";
    const power = p.airPower && p.airPower !== 100 ? `airPower = ${p.airPower}, ` : "";
    return `\t${key} = { length = ${p.length}, ${length}${power}finishers = ${p.finishers}, reach = ${p.reach}, ${reach}buffer = ${p.buffer}, jump = ${p.jump}, guard = ${p.guard === true}, ${counter}${leap}${magnet}${breaker}${blast}${vicinity}moves = { ${moves} } },`;
  });
  return "return {\n" + lines.join("\n") + "\n}\n";
}

// Each row gives the first link frame and last accepted frame for the standard route.
const timing = {ground: [[23,47],[44,71],[35,63]], air: [[22,59],[20,59],[21,49]]};

const reflectWindow = [40,69], counterWindow = [34,55];
const leapWindow = [64,64], magnetWindow = [70,85], breakWindow = [48,59], explosionWindow = [60,71];
const deflectMoves = {
  flash: {name:"Flash Step", window:[30,59], hit:19, from:17, to:22},
  guardbreak: {name:"Guard Break", window:breakWindow, hit:28, from:5, to:42},
  vicinity: {name:"Vicinity Break", window:[32,61], hit:20, from:14, to:32}
};
const moveWindows = {slapshot:[15,55],flash:deflectMoves.flash.window,dash:[24,55],magnet:magnetWindow,guardbreak:breakWindow,explosion:explosionWindow,vicinity:deflectMoves.vicinity.window};
const jumpOpen = 16, airOpen = 24, airLast = 29;
// A tap before frame 36 takes the spin link even with a long buffer.
const slashWindows = { spin: [22,35], slam: [44,71,36] };
const firstTap = ([open,,floor = 0],buffer) => Math.max(open - buffer,floor);
const specials = {
  upper: {name:"Upper Slash",mode:"ground",window:[44,75]},
  horizontal: {name:"Horizontal Slash",mode:"air",window:[39,59]}
};
const drills = {
  counterUpper: "ground hit\nguard 24 30 20\ncounter 34 hit\nupper 34 hit\nattack 38 hit\nexpect hp 60\nexpect reflects 1",
  airSweep: "spawn 40 0 80\nspawn 40 0 130\nknockback 12 32\nrebound 10 18 hit\nhorizontal 22 sweep\nattack 33 hit\nexpect hp 48\nexpect 3 hp 40",
  slashSweep: "spawn 30 0 80\nspawn 30 0 125\nknockback 12 22\nslash 22 slam sweep\nexpect hits 6\nexpect 3 hp 30\nattack 38 hit\nexpect hp 48",
  slashGap: "knockback 20 32\nslash 16 slam hit\nattack 36 hit",
  earlySave: "knockback 20 32\nrebound 10 18 hit\nattack 16 hit\nexpect hp 40",
  lastChance: "spawn 30 0 80\nspawn 30 0 125\nknockback 12 22\nrebound 22 29 sweep\nexpect hp 48\nexpect 3 hp 30",
  shortFall: "knockback 12 15\nrebound 10 18 hit",
  punish: "ground hit\nguard 24 30 20\ncounter 34 hit\nattack 28 hit\nexpect reflects 1\nexpect hp 60",
  surround: "spawn 30 0 80\nspawn 30 0 120\nground hit\nguard 24 30 20\ncounter 40 sweep\nexpect 3 hp 30\nexpect reflects 1",
  delayed: "ground hit\nguard 24 60 20\ncounter 69 hit\nattack 55 hit\nexpect hp 60",
  reflect: "ground hit\nguard 24 30 20\ncounter\nexpect reflects 1\nexpect hp 60",
  startup: "ground hit\nguard 24 29 20\nexpect hp 40\nexpect reflects 0",
  late: "ground hit\nguard 24 61 20\nexpect hp 40\nexpect reflects 0",
  riposte: "vitals 60 90 8\nground hit\nguard 24 40 20\ncounter\nburst\nexpect armor 0\nexpect reflects 1",
  timed: "strike 60 20 guard 58\ncounter\nheavy 96 30 dodge 90\nstrike 120 24 guard 116\nexpect hp 54\nexpect frame 120",
  flurry: "strike 30 12 guard 28\nstrike 40 12 guard 40\nstrike 52 12 guard 52\nexpect parries 3",
  heavy: "heavy 60 25 guard 60\nheavy 120 25 dodge 113\nexpect dodges 1\nexpect hp 35",
  pressure: "strike 60 12 dodge 57\nheavy 74 20 dodge 74\nexpect hp 40\nexpect ready 75",
  crowd: "vitals 60 40 0\nspawn 32 5 80\nspawn 35 0 115\nground sweep\nattack 23 sweep\nexpect alive 3",
  lock: "vitals 60 30 0\nspawn 20 0 70\nground hit\nlock 2\nattack 23 hit\nexpect lock 2",
  waves: "vitals 60 6 0\nspawn 4 0 70\nground sweep\nexpect alive 0\nwave 30 0 80\nenemy 20 guard 2\ncounter\nburst\nexpect defeated 3",
  armor: "vitals 60 35 10\nspawn 30 18 70\nenemy 24 guard 2\ncounter\nexpect 1 armor 0\nlock 2\nground sweep\nexpect alive 2",
  parry: "vitals 60 90 10\nenemy 20 guard 3\ncounter\nexpect hp 60\nexpect armor 0",
  boss: "vitals 60 75 10\nenemy 24 guard 6\nenemy 18 dodge 4\nenemy 30 guard 2\ncounter\nground hit\nburst\nexpect hp 54\nexpect armor 0",
  rescue: "vitals 30 90 0\nenemy 20 take\nrange 150\nground miss\nrecover\nrange 50\nenemy 20 dodge 5\nground hit\nexpect hp 10"
};

function example(p, kind) {
  if (Object.hasOwn(drills,kind)) return drills[kind];
  if (["slapshot","flash","flashGuard","flashCounter"].includes(kind)) {
    const counter = kind === "flashCounter";
    const lines = example(p,counter ? "reversal" : "ground").split("\n");
    if (counter) lines.splice(0,2,"flash hit vs 22 20");
    else {
      const move = kind === "slapshot" ? "slapshot" : "flash";
      lines[0] = move + " hit" + (kind === "flashGuard" ? " vs 21 20" : "");
      lines[1] = "attack " + firstTap(moveWindows[move],p.buffer) + " hit";
    }
    return lines.join("\n");
  }
  if (kind === "shortDash") return "range 145\ndash 44 hit";
  const dash = ["dash","dashSweep","dashBlast"].includes(kind);
  if (dash || ["vicinity","rearGuard","ringSweep","ringBlast"].includes(kind)) {
    const blast = kind === "ringBlast" || kind === "dashBlast";
    const group = blast || kind === "ringSweep" || kind === "dashSweep";
    const lines = example(p,"ground").split("\n");
    const frame = firstTap(dash ? moveWindows.dash : moveWindows.vicinity,p.buffer);
    const travel = Math.max(45,145-p.reach,145-(p.finisherReach || p.reach));
    lines[0] = (dash ? "dash " + travel : "vicinity") + (group ? " sweep" : " hit") + (kind === "rearGuard" ? " vs 14 20" : "");
    lines[1] = "attack " + frame + " hit";
    if (blast) {
      lines.splice(-p.finishers);
      lines.push("explosion " + (p.length === 2 ? frame : firstTap(timing.ground[1],p.buffer)) + " sweep");
      if (p.finishers === 2) lines.push("attack " + firstTap(explosionWindow,p.buffer) + " hit");
    }
    if (group) lines.unshift(...(dash ? ["spawn 40 0 120","spawn 40 0 150"] : ["spawn 40 0 80","spawn 40 0 125","spawn 40 0 126"]));
    if (dash) lines.unshift("range 145");
    return lines.join("\n");
  }
  if (["explosion","blastGroup","lateEntry","bossBlast"].includes(kind)) {
    const lines = example(p,"ground").split("\n");
    lines.splice(-p.finishers);
    if (kind === "blastGroup") lines.unshift("spawn 40 0 100","spawn 40 0 101");
    const frame = firstTap(timing.ground[p.length - 2],p.buffer);
    const contact = kind === "blastGroup" ? "sweep" : kind === "bossBlast" ? "hit npc" : "hit";
    lines.push("explosion " + frame + " " + contact + " enter " + (kind === "lateEntry" ? 49 : 32));
    if (p.finishers === 2) lines.push("attack " + firstTap(explosionWindow,p.buffer) + " hit");
    return lines.join("\n");
  }
  if (["guardbreak","deflect","strikeEarly","strikeLate"].includes(kind)) {
    const lines = example(p,"ground").split("\n");
    lines.splice(-p.finishers);
    const frame = firstTap(timing.ground[p.length - 2],p.buffer);
    const impact = {deflect:12,strikeEarly:4,strikeLate:42}[kind];
    lines.push("guardbreak " + frame + " hit" + (impact ? " vs " + impact + " 20" : ""));
    if (p.finishers === 2 && (!impact || kind === "deflect")) lines.push("attack " + firstTap(breakWindow,p.buffer) + " hit");
    return lines.join("\n");
  }
  if (["magnet","pull","leapBurst","magnetMiss"].includes(kind)) {
    const lines = example(p,kind === "leapBurst" ? "leap" : "air").split("\n");
    lines.splice(-p.finishers);
    if (kind === "pull") lines.unshift("spawn 40 0 125","spawn 40 0 130");
    const window = timing.air[(p.airLength || p.length) - 2];
    const contact = kind === "pull" ? "sweep" : kind === "magnetMiss" ? "miss" : "hit";
    lines.push("magnet " + firstTap(window,p.buffer) + " " + contact);
    if (p.finishers === 2 && contact !== "miss") lines.push("attack " + firstTap(magnetWindow,p.buffer) + " hit");
    return lines.join("\n");
  }
  if (["leap","shockwave","leapCounter","leapEarly"].includes(kind)) {
    const lines = kind === "shockwave" ? ["spawn 40 0 80","spawn 40 0 120"] : [];
    lines.push("ground hit");
    const counter = kind === "leapCounter";
    if (counter) lines.push("guard 24 30 20","counter " + firstTap(reflectWindow,p.buffer) + " hit");
    let window = counter ? counterWindow : timing.ground[0];
    if (p.length === 3) {
      lines.push("attack " + firstTap(window,p.buffer) + " hit");
      window = timing.ground[1];
    }
    lines.push("leap " + window[0] + (kind === "shockwave" ? " sweep" : " hit"));
    const tap = firstTap(leapWindow,p.buffer) - Number(kind === "leapEarly");
    lines.push("attack " + tap + " hit", ...example(p,"air").split("\n").slice(1));
    return lines.join("\n");
  }
  if (Object.hasOwn(specials,kind)) {
    const {mode,window} = specials[kind];
    const lines = [mode + " hit", kind + " " + timing[mode][0][0] + " hit",
      "attack " + firstTap(window,p.buffer) + " hit"];
    if (p.finishers === 2) lines.push("attack " + firstTap(timing[mode][2],p.buffer) + " hit");
    return lines.join("\n");
  }
  const slash = Object.hasOwn(slashWindows,kind);
  const mode = slash || ["air","jump","launch","rebound"].includes(kind) ? "air" : "ground";
  const lines = ["jump","launch"].includes(kind) ? ["ground hit",kind + " 24"] : [];
  if (kind === "reversal") lines.push("ground hit","guard 24 30 20","counter " + (reflectWindow[0] - p.buffer) + " hit");
  else if (slash) lines.push("knockback 20 32","slash 16 " + kind + " hit");
  else if (kind === "rebound") lines.push("knockback 20 32","rebound " + (jumpOpen - p.buffer) + " " + (airOpen - p.buffer) + " hit");
  else lines.push(mode + (kind === "miss" ? " miss" : " hit"));
  const opener = slash ? slashWindows[kind] : kind === "reversal" ? counterWindow : timing[mode][0];
  for (const slot of sequence(p,mode === "air").slice(0,-1)) {
    const window = slot === 0 ? opener : timing[mode][slot];
    lines.push("attack " + firstTap(window,p.buffer) + " hit");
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
  const result = {events:[], maxHp:60, checks:0};
  const state = {hp:60, focus:0, hits:0, score:0, power:0, lock:1, wave:1, defeated:0,
    frame:0, ready:0, parries:0, dodges:0, blocks:0, reflects:0, deflects:0};
  const foe = (hp,armor,distance) => ({hp,armor,distance,maxHp:hp,maxArmor:armor});
  let foes = [foe(150,0,distance)];
  const locked = () => foes[state.lock - 1];
  const living = () => foes.filter(f => f.hp > 0);
  let mode, slots, index, connected, airborne, launched, parried, line, lastTargets = [];

  function snapshot() {
    const f = locked();
    return {...state, target:f.hp, armor:f.armor, distance:f.distance, maxTarget:f.maxHp, maxArmor:f.maxArmor,
      alive:living().length, foes:foes.map(x => ({...x}))};
  }

  function record(name, note, hits = [], gain = 0, targets = [locked()], slam = false) {
    const contacts = [], struck = [];
    let score = 0, broken = false;
    for (const f of hits.length ? targets : []) {
      const powers = slam && f === locked() ? [...hits,150] : hits;
      const points = powers.reduce((s,x) => s + arena(x),0);
      const blocked = Math.min(f.armor,points);
      f.armor -= blocked;
      f.hp = Math.max(0,f.hp - (points - blocked));
      if (blocked && !f.armor) broken = true;
      if (!f.hp) state.defeated++;
      contacts.push(...powers);
      score += points;
      struck.push(foes.indexOf(f) + 1);
    }
    if (broken) note += " · Break";
    if (!locked().hp) {
      const nearest = living().sort((a,b) => a.distance - b.distance)[0];
      if (nearest) state.lock = foes.indexOf(nearest) + 1;
      launched = false;
    }
    state.score += score;
    state.hits += contacts.length;
    state.power += contacts.reduce((s,x) => s + x,0);
    state.focus = Math.max(0,Math.min(100,state.focus + gain));
    result.events.push({name,note,hits:contacts,score,line,struck,state:snapshot()});
    parried = name === "Parry" || name === "Reflect";
  }
  function recover() {
    mode = null;
    airborne = launched = connected = false;
  }
  function deflectSwing(key,note,outcome,impact,damage) {
    const move = deflectMoves[key], vicinity = key === "vicinity", flash = key === "flash";
    if (impact !== undefined && (+impact >= move.window[0] || !+damage))
      return "Use an incoming strike on frames 0–" + (move.window[0]-1) + " with positive damage.";
    function strike() {
      if (impact >= move.from && impact < move.to) {
        state.deflects++;
        record("Deflect","F" + impact + " · Swing continues");
      } else if (flash && impact >= move.to) {
        recover();
        state.reflects++;
        record("Reflect","F" + impact + " · +30 focus",[],30);
      } else {
        recover();
        state.hp = Math.max(0,state.hp - damage);
        record("Hit taken","F" + impact + " · −" + damage + " HP",[],-20);
      }
      Object.assign(result.events.at(-1),{incoming:+impact,deflectMove:key});
    }
    const reach = flash ? 100 : vicinity ? 125 : p.finisherReach || p.reach;
    const targets = outcome === "sweep" ? living() : [locked()];
    lastTargets = outcome === "miss" ? [] : targets.filter(f => f.distance <= reach);
    connected = lastTargets.length > 0;
    function contact(frame,power) {
      record(move.name,connected ? note + " · Hit F" + frame : outcome === "miss" ? "Miss" : "Out of range",
        [power],connected ? 20 : 0,lastTargets);
    }
    if (flash && (impact === undefined || impact >= 8)) contact(8,50);
    if (impact < move.hit) {
      strike();
      if (!mode) return;
    }
    if (flash) {
      lastTargets = lastTargets.filter(f => f.hp);
      if (outcome !== "first" && lastTargets.length) contact(move.hit,100);
    } else contact(move.hit,vicinity ? p.vicinityPower || 125 : p.breakPower || 250);
    if (impact >= move.hit) strike();
  }
  function run(text) {
    let match;
    if ((match = /^expect (?:([1-4]) (hp|armor|distance)|(hp|target|armor|focus|hits|score|power|distance|alive|defeated|wave|lock|frame|ready|parries|dodges|blocks|reflects|deflects)) (\d{1,7})$/.exec(text))) {
      const [,id,localField,globalField,value] = match;
      const actual = id ? foes[id-1]?.[localField] : snapshot()[globalField];
      if (actual === undefined) return "No target #" + id + " in this wave.";
      if (actual !== Number(value)) return "Expected " + (id ? "#" + id + " " + localField : globalField) + " " + value + ", got " + actual + ".";
      result.checks++;
      return;
    }
    if (!state.hp) return "Battle ended. Only checks can follow a knockout.";
    if ((match = /^(wave|spawn) (\d{1,3}) (\d{1,3}) (\d{1,3})$/.exec(text))) {
      if (!+match[2] || +match[4] > 150) return "Use 1–999 HP and 0–150 distance.";
      const next = foe(+match[2],+match[3],+match[4]);
      if (match[1] === "wave") {
        if (living().length) return "Clear every target before the next wave.";
        recover();
        foes = [next];
        state.lock = 1;
        state.wave++;
        return record("Wave " + state.wave,"New target");
      }
      if (!living().length) return "Use wave after clearing the field.";
      if (foes.length === 4) return "Up to four targets per wave.";
      foes.push(next);
      return record("Spawn #" + foes.length,next.distance + "%");
    }
    if (!locked().hp) return "Battle ended. Use wave or check the result.";
    if ((match = /^vitals (\d{1,3}) (\d{1,3}) (\d{1,3})$/.exec(text))) {
      if (result.events.length || result.checks || !+match[1] || !+match[2])
        return "Put vitals first and give both sides at least 1 HP.";
      result.maxHp = state.hp = Number(match[1]);
      foes[0] = foe(+match[2],+match[3],distance);
      return record("Ready","Armor " + locked().armor);
    }
    if ((match = /^lock ([1-4])$/.exec(text))) {
      const id = Number(match[1]);
      if (!foes[id-1]?.hp) return "Pick a living target in this wave.";
      if (id !== state.lock) launched = false;
      state.lock = id;
      return record("Lock #" + id,locked().distance + "%");
    }
    if ((match = /^range (\d{1,3})$/.exec(text))) {
      if (+match[1] > 150) return "Distance must be 0 to 150.";
      locked().distance = Number(match[1]);
      return record("Range",locked().distance + "%");
    }
    if (text === "recover") {
      recover();
      return record("Recover","Neutral");
    }
    const timed = /^(strike|heavy) (\d{1,6}) (\d{1,3}) (?:(guard|dodge) (\d{1,6})|take)$/.exec(text);
    if (timed || (match = /^enemy (\d{1,3}) (?:(guard|dodge) (\d{1,3})|take)$/.exec(text))) {
      const [amount,action,input] = timed ? timed.slice(3) : match.slice(1);
      let lead = +input;
      if (!+amount) return "Enemy damage must be positive.";
      let attack, reason = "";
      if (timed) {
        const kind = timed[1], frame = +timed[2], tap = action ? +input : frame;
        const first = state.frame ? state.frame + 1 : 0;
        if (frame <= state.frame) return "Impact frames must increase, starting at 1.";
        if (tap < first || tap > frame) return "Choose an input frame from " + first + " to " + frame + ".";
        lead = frame - tap;
        attack = {kind,frame,first,tap,action:action || "take",ready:state.ready};
        state.frame = frame;
        if (action && tap < state.ready) reason = "Recovering";
        else if (action) {
          state.ready = tap + (action === "guard" ? 12 : 18);
          if (kind === "heavy" && action === "guard") reason = "Guard broken";
        }
      }
      const [name,damage,gain] = defend(+amount,reason ? null : action,lead);
      if (name === "Parry") state.parries++;
      if (name === "Dodge") state.dodges++;
      if (name === "Block") state.blocks++;
      state.hp = Math.max(0,state.hp - damage);
      recover();
      const note = damage ? "−" + damage + " HP" : "+" + gain + " focus";
      record(name, (attack ? "F" + state.frame + " · " : "") + (reason ? reason + " · " : "") + note,[],gain);
      if (attack) result.events.at(-1).attack = attack;
      return;
    }
    if ((match = /^counter (\d{1,3}) (hit|miss|sweep)$/.exec(text))) {
      if (mode === "ground" && slots[index] === "flash" && connected)
        return "Flash Step is still active. Link with attack " + firstTap(moveWindows.flash,p.buffer) + " hit.";
      if (result.events.at(-1)?.name !== "Reflect") return "Use a timed counter immediately after Reflect.";
      const frame = Number(match[1]), [open,last] = reflectWindow;
      if (frame < open - p.buffer) return "Too early. Try frame " + (open - p.buffer) + " or later.";
      if (frame > last) return "Too late. Last Reflect frame is " + last + ".";
      mode = "ground";
      slots = sequence(p);
      index = 0;
      slots[0] = 4; // Counterguard replaces the opener and has its own link window.
      const targets = match[2] === "sweep" ? living() : [locked()];
      lastTargets = match[2] === "miss" ? [] : targets.filter(f => f.distance <= 100);
      connected = lastTargets.length > 0;
      const note = frame < open ? "Queued F" + frame + " → F" + open : "Reflect F" + frame;
      return record("Counterguard",connected ? note : match[2] === "miss" ? "Miss" : "Out of range",
        connected ? [p.counterPower || 100] : [],connected ? 20 : 0,lastTargets);
    }
    if (text === "counter" || text === "burst") {
      const counter = text === "counter";
      if (counter && !parried) return "Counter immediately after a parry or reflect.";
      if (!counter && state.focus < 60) return "Burst needs 60 focus.";
      recover();
      const inReach = locked().distance <= p.reach;
      const hits = counter ? [180] : [150,150,200];
      return record(counter ? "Counter" : "Burst",inReach ? (counter ? "Riposte" : "−60 focus") : "Out of range",
        inReach ? hits : [], counter ? (inReach ? 20 : 0) : -60);
    }

    if ((match = /^knockback (\d{1,3}) (\d{1,3})$/.exec(text))) {
      const damage = +match[1], last = +match[2];
      if (!damage || !last) return "Use positive damage and a positive last airborne frame.";
      state.hp = Math.max(0,state.hp - damage);
      recover();
      record("Knockback","−" + damage + " HP · airborne through F" + last,[],-20);
      result.events.at(-1).lastAirFrame = last;
      return;
    }
    if ((match = /^slash (\d{1,3}) (spin|slam) (hit|miss|sweep)$/.exec(text))) {
      const last = result.events.at(-1)?.lastAirFrame;
      if (!last) return "Use slash immediately after knockback.";
      const frame = +match[1], route = match[2], contact = match[3];
      if (frame < jumpOpen) return "Press Slash on frame 16 or later.";
      if (frame > last) return "Landed before Slash.";
      mode = "air";
      slots = sequence(p,true);
      slots[0] = route;
      index = 0;
      const targets = contact === "sweep" ? living() : [locked()];
      lastTargets = contact === "miss" ? [] : targets.filter(f => f.distance <= 100);
      connected = lastTargets.length > 0;
      const hits = route === "spin" ? [100,25] : [100,25,65];
      const note = connected ? "Slash F" + frame : contact === "miss" ? "Miss" : "Out of range";
      return record(route === "spin" ? "Spin" : "Spin + slam",note,hits,connected ? 20 * hits.length : 0,lastTargets);
    }
    const opener = /^(flash) (hit|first|sweep|miss)(?: vs (\d{1,2}) (\d{1,3}))?$/.exec(text)
      || /^(vicinity) (hit|sweep|miss)(?: vs (\d{1,2}) (\d{1,3}))?$/.exec(text);
    if (opener) {
      const [,move,outcome,impact,damage] = opener;
      if (mode || airborne) return deflectMoves[move].name + " needs a fresh ground opener.";
      mode = "ground";
      slots = sequence(p);
      index = 0;
      slots[0] = move;
      return deflectSwing(move,move === "flash" ? "Step" : "Rear target",outcome,impact,damage);
    }
    const rebound = /^rebound (\d{1,3}) (\d{1,3}) (hit|first|miss|sweep)$/.exec(text);
    const start = /^(ground|air|slapshot|dash (\d{1,3})) (hit|first|miss|sweep)$/.exec(text);
    const dash = start?.[2] !== undefined, slap = start?.[1] === "slapshot";
    const next = /^(explosion) (\d{1,3}) (hit|miss|sweep)( npc)?(?: enter (\d{1,2}))?$/.exec(text)
      || /^(guardbreak) (\d{1,3}) (hit|miss)(?: vs (\d{1,2}) (\d{1,3}))?$/.exec(text)
      || /^(leap|magnet) (\d{1,3}) (hit|miss|sweep)$/.exec(text)
      || /^(attack|upper|horizontal) (\d{1,3}) (hit|first|miss|sweep)$/.exec(text)
      || /^(jump|launch) (\d{1,3})$/.exec(text)
      || /^(guard) (\d{1,3}) (\d{1,3}) (\d{1,3})$/.exec(text);
    let note, outcome;
    if (rebound) {
      const last = result.events.at(-1)?.lastAirFrame;
      if (!last) return "Use rebound immediately after knockback.";
      const jump = +rebound[1], attack = +rebound[2];
      if (Math.max(jump,jumpOpen) > last) return "Landed before recovery. Jump needs frame 16 or later in the air.";
      if (jump < jumpOpen - p.buffer) return "Too early. Tap Jump from frame " + (jumpOpen - p.buffer) + ".";
      record("Aerial Recovery","Jump F" + jump + " → F" + Math.max(jumpOpen,jump));
      if (attack < airOpen - p.buffer || attack > airLast)
        return "Tap Attack on recovery frames " + (airOpen - p.buffer) + "–" + airLast + ".";
      mode = "air";
      slots = sequence(p,true);
      index = 0;
      outcome = rebound[3];
      note = "Attack F" + attack + " → F" + Math.max(airOpen,attack);
    } else if (start) {
      if (mode) return "Continue the combo or use recover.";
      if (airborne && start[1] !== "air") return "Start with air after a jump or launcher.";
      mode = dash || slap ? "ground" : start[1];
      slots = sequence(p,mode === "air");
      outcome = start[3];
      note = mode === "ground" ? "Ground start" : "Air start";
      if (slap) {
        slots[0] = "slapshot";
        note = "Close lock";
      }
      if (dash) {
        const travel = +start[2];
        if (travel > 100) return "Slide Dash travel must be 0 to 100.";
        for (const f of living()) f.distance = Math.max(0,f.distance - travel);
        slots[0] = "dash";
        note = "Closed " + travel + "% · Range " + locked().distance + "%";
      }
      index = 0;
    } else if (next) {
      if (!mode && result.events.at(-1)?.name === "Reflect")
        return "Reflect ended the swing. Try counter " + firstTap(reflectWindow,p.buffer) + " hit.";
      if (!mode) return airborne ? "Use air hit after takeoff." : "Start with ground hit or air hit.";
      const special = specials[next[1]];
      const leap = next[1] === "leap";
      const magnet = next[1] === "magnet";
      const breaker = next[1] === "guardbreak";
      const cancel = ["guard","jump","launch"].includes(next[1]), frame = Number(next[2]);
      if (!connected) return "No contact on the previous swing.";
      const guard = next[1] === "guard";
      const blast = next[1] === "explosion";
      if ((breaker || blast) && (mode !== "ground" || slots[index+1] !== 2))
        return (blast ? "Explosion" : "Guard Break") + " needs the first ground finisher.";
      if (magnet && (mode !== "air" || slots[index+1] !== 2))
        return "Magnet Burst needs the first air finisher.";
      if (leap && (mode !== "ground" || !(slots[index+1] >= 2)))
        return "Finishing Leap needs an available ground finisher.";
      if (special && (mode !== special.mode || index !== 0))
        return special.name + " needs a connected " + special.mode + " opener.";
      if (cancel && (!(guard ? p.guard : p.jump) || mode !== "ground" || ![0,1].includes(slots[index])))
        return (guard ? "Guard" : "Jump") + " needs an enabled basic ground link.";
      if (index + 1 === slots.length) return "Final swing already reached.";
      const slot = slots[index];
      const window = mode === "leap" ? leapWindow : moveWindows[slot] ||
        specials[slot]?.window || slashWindows[slot] || (slot === 4 ? counterWindow : timing[mode][slot]);
      const [open,last] = window;
      const earliest = cancel || special || leap ? open : firstTap(window,p.buffer);
      if (frame < earliest) return "Too early. Try frame " + earliest + " or later.";
      if (frame > last) return "Too late. Last frame is " + last + ".";
      if (leap) {
        const targets = next[3] === "sweep" ? living() : [locked()];
        lastTargets = next[3] === "miss" ? [] : targets.filter(f => f.distance <= 100);
        connected = lastTargets.length > 0;
        mode = "leap";
        slots = sequence(p,true);
        index = 0;
        const note = connected ? "Leap F" + frame + " · Impact F34" : next[3] === "miss" ? "Miss" : "Out of range";
        return record("Finishing Leap",note,[p.leapPower || 250],connected ? 20 : 0,lastTargets);
      }
      if (guard) {
        const age = Number(next[3]) - frame, damage = Number(next[4]);
        if (age < 0 || !damage) return "Impact must be at or after Guard with positive damage.";
        recover();
        if (age >= 6 && age < 37) {
          state.reflects++;
          return record("Reflect","Guard F" + age + " · +30 focus",[],30);
        }
        state.hp = Math.max(0,state.hp - damage);
        return record("Hit taken",(age < 6 ? "Startup" : "Expired") + " · −" + damage + " HP",[],-20);
      }
      if (cancel) {
        const launch = next[1] === "launch";
        if (launch && !lastTargets.includes(locked())) return "Hit the locked target before launching.";
        if (launch && locked().armor) return "Break armor before launching.";
        if (launch && state.focus < 20) return "Launch needs 20 focus.";
        if (launch && locked().distance > p.reach) return "Move into range before launching.";
        mode = null;
        airborne = true;
        launched = launch;
        return record(launch ? "Launch" : "Jump","Cancel F" + frame,launch ? [100] : [],launch ? -20 : 0);
      }
      note = frame < open ? "Queued F" + frame + " → F" + open : "Linked F" + frame;
      outcome = next[3];
      if (mode === "leap") mode = "air";
      else index++;
      if (blast) {
        const entry = Number(next[5] || 32);
        if (entry < 32 || entry > 57) return "Enter Explosion on frames 32–57.";
        slots[index] = "explosion";
        const targets = outcome === "sweep" ? living() : [locked()];
        lastTargets = outcome === "miss" ? [] : targets.filter(f => f.distance <= 100);
        connected = lastTargets.length > 0;
        if (!connected) return record("Explosion",outcome === "miss" ? "Miss" : "Out of range");
        function pulse(name,frame,power) {
          const alive = lastTargets.filter(f => f.hp);
          if (alive.length) record(name,"F" + frame,[power],20,alive);
        }
        for (let f=entry; f<57; f+=8) pulse("Pulse",f,25);
        pulse("Explosion",57,p.explosionPower || 150);
        if (next[4]) pulse("Second blast",58,p.explosionPower || 150);
        if (next[5]) result.events.at(-1).entry = entry;
        return;
      }
      if (breaker) {
        slots[index] = "guardbreak";
        return deflectSwing("guardbreak",note,outcome,next[4],next[5]);
      }
      if (magnet) {
        slots[index] = "magnet";
        const targets = outcome === "sweep" ? living() : [locked()];
        lastTargets = outcome === "miss" ? [] : targets.filter(f => f.distance <= 125);
        connected = lastTargets.length > 0;
        if (!connected) return record("Magnet Burst",outcome === "miss" ? "Miss" : "Out of range");
        for (const f of lastTargets) f.distance = Math.min(f.distance,50);
        record("Pull",note + " · Pull F16");
        record("Catch","F20",[25],20,lastTargets);
        const survivors = lastTargets.filter(f => f.hp);
        if (!survivors.length) return;
        const slam = launched && survivors.includes(locked()) && index === slots.length - 1;
        return record("Magnet Burst",slam ? "F64 · Slam" : "F64",[p.magnetPower || 150],slam ? 40 : 20,survivors,slam);
      }
      // The special replaces Link, or adds it before a second-swing finisher.
      if (special) slots.splice(index,slots[index] === 1 ? 1 : 0,next[1]);
    } else return "Use a command from the script reference.";
    const special = specials[slots[index]];
    const slot = dash || slap ? 0 : special ? 1 : slots[index];
    const reach = slot >= 2 && p.finisherReach || p.reach;
    const candidates = outcome === "sweep" ? living() : [locked()];
    lastTargets = candidates.filter(f => f.distance <= reach);
    if (!lastTargets.length) outcome = "range";
    const hits = p.moves[slot].slice(0,outcome === "first" ? 1 : outcome === "miss" || outcome === "range" ? 0 : 2);
    connected = hits.length > 0;
    if (mode === "air") {
      for (let i=0; i<hits.length; i++) hits[i] = Math.round(hits[i] * (p.airPower || 100) / 100);
    }
    if (!connected) note = outcome === "range" ? "Out of range" : "Miss";
    const slam = !!launched && connected && lastTargets.includes(locked()) && index === slots.length - 1;
    record(slap ? "Slapshot" : dash ? "Slide Dash" : slam ? "Slam" : special?.name || labels[slot],note,hits,20 * (hits.length + Number(slam)),lastTargets,slam);
    if (dash) result.events.at(-1).travel = +start[2];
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
  return {...result,...snapshot()};
}

if (typeof module !== "undefined") module.exports = {defaults, fighters, sequence, example, simulate, validate, exportLua};
