"use strict";

const el = id => document.getElementById(id);
const title = key => key[0].toUpperCase() + key.slice(1);
const groundScript = key => example(defaults[key],"ground");
let project = {
  version:1, fighter:"roxas", distance:100, profiles:structuredClone(defaults),
  scripts:Object.fromEntries(fighters.map(k => [k, groundScript(k)]))
};
const current = () => project.profiles[project.fighter];

let trace;
function showTargets(state,event) {
  const group = state.foes.length > 1;
  el("targetName").textContent = group ? "Target #" + state.lock + " HP" : "Target HP";
  el("waveInfo").hidden = !group && state.wave === 1;
  el("wave").textContent = "Wave " + state.wave + " · " + state.alive + " left";
  el("defeated").textContent = state.defeated + " KO";
  const roster = el("roster");
  roster.hidden = !group;
  roster.replaceChildren();
  if (!group) return;
  state.foes.forEach((foe,i) => {
    const id = i+1, card = document.createElement("div");
    const label = document.createElement("strong"), meter = document.createElement("progress");
    const info = document.createElement("small"), detail = document.createElement("small");
    card.className = "foe" + (!foe.hp ? " out" : id === state.lock ? " locked" : "");
    label.textContent = "#" + id + (!foe.hp ? " · KO" : id === state.lock ? " · Locked" : "");
    meter.max = foe.maxHp;
    meter.value = foe.hp;
    meter.setAttribute("aria-label","Target " + id + " HP");
    info.textContent = foe.hp + " HP · " + foe.armor + " armor";
    detail.textContent = foe.distance + "%" + (event?.struck.includes(id) ? " · Hit" : "");
    card.append(label,meter,info,detail);
    roster.append(card);
  });
}

function compareBuilds() {
  const table = el("compare");
  table.replaceChildren();
  let stopped = false;
  for (const key of fighters) {
    const r = key === project.fighter ? trace : simulate(project.profiles[key],project.scripts[project.fighter],project.distance);
    const row = table.insertRow();
    if (key === project.fighter) row.className = "selected";
    for (const value of [title(key),r.hits,r.score,r.defeated]) row.insertCell().textContent = value;
    const status = row.insertCell();
    if (r.error) {
      stopped = true;
      status.className = "blocked";
      status.title = r.error;
      status.textContent = r.errorLine ? "Line " + r.errorLine : "Empty";
    } else status.textContent = !r.hp ? "Defeat" : !r.alive ? "Victory" : "OK";
  }
  el("compareNote").textContent = stopped ? "A line number marks where that fighter stopped." : "";
}

function showStep() {
  const count = trace.events.length, step = count ? Number(el("step").value) : 0;
  const event = trace.events[step - 1];
  const state = event ? event.state : trace;
  showTargets(state,event);
  const attack = event?.attack;
  const incoming = event?.incoming, entry = event?.entry, travel = event?.travel;
  el("defense").hidden = !attack && incoming === undefined && entry === undefined && travel === undefined;
  el("response").hidden = !attack;
  el("tap").setAttribute("aria-label",attack ? "Defense input frame" : "Incoming strike frame");
  if (travel !== undefined) {
    el("impact").textContent = "Slide Dash · Travel";
    el("tap").setAttribute("aria-label","Slide Dash travel percent");
    Object.assign(el("tap"),{min:0,max:100,value:travel,disabled:false});
    el("offset").textContent = travel + "%";
    el("hint").textContent = "Opener reach " + current().reach + "% · Edits line " + event.line;
  } else if (entry !== undefined) {
    el("impact").textContent = "Explosion · Target entry";
    el("tap").setAttribute("aria-label","Explosion entry frame");
    Object.assign(el("tap"),{min:32,max:57,value:entry,disabled:false});
    el("offset").textContent = "F" + entry;
    el("hint").textContent = "Pulse every 8 frames · Blast at 57 · Edits line " + event.line;
  } else if (incoming !== undefined) {
    const move = deflectMoves[event.deflectMove];
    el("impact").textContent = move.name + " · Incoming strike";
    Object.assign(el("tap"),{min:0,max:move.window[0]-1,value:incoming,disabled:false});
    el("offset").textContent = "F" + incoming + " · " + event.name;
    el("hint").textContent = move === deflectMoves.flash
      ? `Deflect 17–21 · Reflect 22–29 · Edits line ${event.line}`
      : `Deflect ${move.from}–${move.to-1} · Hit at ${move.hit} · Edits line ${event.line}`;
  } else if (attack) {
    const {kind,frame,action,tap,first,ready} = attack;
    el("impact").textContent = title(kind) + " · F" + frame;
    el("response").value = action;
    Object.assign(el("tap"),{min:first,max:frame,value:tap,disabled:action === "take" || first === frame});
    el("offset").textContent = action === "take" ? "No input" : "F" + tap + " · " + (frame - tap) + " early";
    const window = kind === "heavy" ? "Guard breaks" : "Parry 0–3 · Block 4–15";
    el("hint").textContent = window + " · Dodge 0–7 · Ready F" + Math.max(first,ready) + " · Edits line " + event.line;
  }
  for (const k of ["score","hits","power"]) el(k).textContent = state[k];
  el("player").textContent = title(project.fighter) + " HP";
  for (const [k,max] of Object.entries({hp:trace.maxHp,target:state.maxTarget,focus:100,armor:state.maxArmor})) {
    el(k).max = max || 1;
    el(k).value = state[k];
    el(k + "Value").textContent = max ? state[k] + " / " + max : "None";
  }
  el("outcome").textContent = !state.hp ? "Defeat" : !state.alive ? (state.wave < trace.wave ? "Wave clear" : "Victory") : step < count ? "Replay" : "Preview";
  el("back").disabled = step <= 1;
  el("forward").disabled = step >= count;
  el("locate").disabled = !event;
  el("locate").textContent = event ? step + "/" + count + " · L" + event.line : "No events";
  el("events").replaceChildren();
  const first = Math.max(0,Math.min(step - 2,count - 4));
  trace.events.slice(first,first + 4).forEach((e,i) => {
    const card = document.createElement("button");
    const missed = ["Miss","Out of range"].includes(e.note) || e.name === "Hit taken";
    card.className = "event" + (e.score ? "" : missed ? " missed" : " air");
    card.setAttribute("aria-current",String(step === first+i+1));
    const points = document.createElement("b"), note = document.createElement("small");
    points.textContent = e.score ? "+" + e.score : "L" + e.line;
    note.textContent = e.note;
    card.append(e.name,points,note);
    card.onclick = () => { el("step").value = first+i+1; showStep(); el("step").focus(); };
    el("events").append(card);
  });
}
function editTiming() {
  const step = Number(el("step").value);
  const lines = el("script").value.split("\n");
  const event = trace.events[step - 1], i = event.line - 1;
  if (event.incoming !== undefined || event.entry !== undefined || event.travel !== undefined) {
    lines[i] = lines[i].replace(/(\b(?:vs|enter|dash)\s+)\d+/i,(_,prefix) => prefix + el("tap").value);
  } else {
    const action = el("response").value;
    const input = action === "take" ? action : action + " " + el("tap").value;
    lines[i] = lines[i].replace(/(?:take|(?:guard|dodge)\s+\d+)(?=\s*(?:#|$))/i,input);
  }
  const text = lines.join("\n");
  if (text.length > el("script").maxLength) {
    showStep();
    el("message").classList.remove("ok");
    el("message").textContent = "Shorten the script before adding a longer input.";
    return;
  }
  el("script").value = project.scripts[project.fighter] = text;
  render(e => e.line === event.line && (e.attack || e.incoming !== undefined || e.entry !== undefined || e.travel !== undefined));
}
el("tap").oninput = el("response").onchange = editTiming;

function locate(line) {
  const box = el("script"), lines = box.value.split("\n");
  const start = lines.slice(0,line - 1).reduce((n,s) => n + s.length + 1,0);
  box.focus();
  box.setSelectionRange(start,start + lines[line-1].length);
  box.scrollTop = (line - 3) * parseFloat(getComputedStyle(box).lineHeight);
}
el("step").oninput = showStep;
el("back").onclick = () => { el("step").stepDown(); showStep(); };
el("forward").onclick = () => { el("step").stepUp(); showStep(); };
el("locate").onclick = () => locate(trace.events[el("step").value - 1].line);
el("findError").onclick = () => locate(trace.errorLine);

function render(selectEvent) {
  const p = current();
  const slots = sequence(p), air = sequence(p,true);
  document.querySelectorAll("#powers input").forEach(input => {
    input.disabled = input.dataset.slot === "3" && p.finishers < 2;
  });
  el("timing").innerHTML = "<div><small>AFTER</small><small>GROUND</small><small>AIR</small></div>";
  for (const slot of (slots.length >= air.length ? slots : air).slice(0,-1)) {
    const pair = mode => {
      if (!(mode === "air" ? air : slots).includes(slot)) return "—";
      const open = timing[mode][slot][0];
      return (open - p.buffer) + " → " + open;
    };
    el("timing").insertAdjacentHTML("beforeend",`<div><span>${labels[slot]}</span><span>${pair("ground")}</span><span>${pair("air")}</span></div>`);
  }
  for (const {name,mode,window} of Object.values(specials)) {
    const times = firstTap(window,p.buffer) + " → " + window[0];
    el("timing").insertAdjacentHTML("beforeend",`<div><span>${name}</span><span>${mode === "ground" ? times : "—"}</span><span>${mode === "air" ? times : "—"}</span></div>`);
  }
  for (const [name,window] of [["Reflect",reflectWindow],["Counterguard",counterWindow],["Finishing Leap",leapWindow],["Slapshot",moveWindows.slapshot],["Flash Step",moveWindows.flash],["Slide Dash",moveWindows.dash],["Vicinity Break",deflectMoves.vicinity.window],["Guard Break",breakWindow],["Explosion",explosionWindow]]) {
    if ((window === breakWindow || window === explosionWindow) && p.finishers < 2) continue;
    const [open] = window;
    el("timing").insertAdjacentHTML("beforeend",`<div><span>${name}</span><span>${open - p.buffer} → ${open}</span><span>—</span></div>`);
  }
  for (const [name,window] of [["Jump",[jumpOpen]],["Recovery",[airOpen]],["Spin",slashWindows.spin],["Slam",slashWindows.slam],["Magnet Burst",magnetWindow]]) {
    if (window === magnetWindow && p.finishers < 2) continue;
    el("timing").insertAdjacentHTML("beforeend",`<div><span>${name}</span><span>—</span><span>${firstTap(window,p.buffer)} → ${window[0]}</span></div>`);
  }
  trace = simulate(p, project.scripts[project.fighter], project.distance);
  compareBuilds();
  el("step").max = Math.max(1,trace.events.length);
  // Editing timing can move an event to a different replay position.
  const step = selectEvent && trace.events.findIndex(selectEvent) + 1;
  el("step").value = step || el("step").max;
  el("step").disabled = trace.events.length < 2;
  showStep();
  el("message").classList.toggle("ok",!trace.error);
  el("message").textContent = trace.error || (trace.checks ? trace.checks + (trace.checks === 1 ? " check passed" : " checks passed") : "");
  el("findError").hidden = !trace.errorLine;
}

function populate() {
  el("error").textContent = "";
  for (const button of el("fighters").children)
    button.setAttribute("aria-pressed", button.value === project.fighter);
  el("profile").textContent = title(project.fighter) + " settings";
  const p = current();
  for (const key of Object.keys(bounds)) el(key).value = p[key];
  el("airLength").value = p.airLength || "";
  el("finisherReach").value = p.finisherReach || "";
  el("airPower").value = p.airPower || 100;
  el("vicinityPower").value = p.vicinityPower || "";
  el("explosionPower").value = p.explosionPower || "";
  el("breakPower").value = p.breakPower || "";
  el("magnetPower").value = p.magnetPower || "";
  el("leapPower").value = p.leapPower || "";
  el("counterPower").value = p.counterPower || "";
  el("jump").checked = p.jump;
  el("guard").checked = p.guard === true;
  el("distance").value = project.distance;
  el("script").value = project.scripts[project.fighter];
  for (const input of document.querySelectorAll("#powers input"))
    input.value = p.moves[input.dataset.slot][input.dataset.hit] || 0;
  render();
}

for (const key of fighters) {
  const button = document.createElement("button");
  button.textContent = title(key);
  button.value = key;
  button.onclick = () => { if (valid()) { project.fighter = key; populate(); } };
  el("fighters").append(button);
}
el("powers").innerHTML = "<small>Swing</small><small>Hit 1</small><small>Hit 2</small>";
labels.forEach((name,slot) => {
  el("powers").insertAdjacentHTML("beforeend", "<span>" + name + "</span>");
  for (const hit of [0,1]) {
    const input = document.createElement("input");
    Object.assign(input,{type:"number",min:hit ? 0 : 1,max:400,required:true});
    input.setAttribute("aria-label",name + " hit " + (hit+1));
    Object.assign(input.dataset,{slot,hit});
    input.oninput = () => {
      if (!input.validity.valid) return;
      const m = current().moves[slot];
      if (hit && input.valueAsNumber === 0) m.length = 1;
      else m[hit] = input.valueAsNumber;
      render();
    };
    el("powers").append(input);
  }
});
for (const key of [...Object.keys(bounds),"distance","airPower"]) {
  el(key).oninput = () => {
    if (!el(key).validity.valid) return;
    (key === "distance" ? project : current())[key] = Number(el(key).value);
    render();
  };
}
for (const key of ["airLength","finisherReach","counterPower","leapPower","magnetPower","breakPower","explosionPower","vicinityPower"]) {
  el(key).oninput = () => {
    if (!el(key).validity.valid) return;
    if (el(key).value) current()[key] = Number(el(key).value);
    else delete current()[key];
    render();
  };
}
for (const key of ["jump","guard"]) {
  el(key).onchange = () => { current()[key] = el(key).checked; render(); };
}
el("script").oninput = () => { project.scripts[project.fighter] = el("script").value; render(); };
const groups = [...el("presets").children];
for (const name of [...groups.map(group => group.dataset.group),"All"]) {
  const button = document.createElement("button");
  button.textContent = name;
  button.onclick = () => {
    for (const group of groups) group.hidden = name !== "All" && group.dataset.group !== name;
    for (const option of el("categories").children) option.setAttribute("aria-pressed",option === button);
  };
  el("categories").append(button);
}
el("categories").firstElementChild.click();
for (const button of document.querySelectorAll("#presets button")) {
  button.onclick = () => {
    const kind = button.dataset.kind;
    el("script").value = project.scripts[project.fighter] = example(current(),kind);
    render(e => e.travel !== undefined || (e.incoming !== undefined && ["vicinity","flash"].includes(e.deflectMove)));
  };
}
el("reset").onclick = () => {
  if (!confirm("Reset this fighter’s settings and script?")) return;
  project.profiles[project.fighter] = structuredClone(defaults[project.fighter]);
  project.scripts[project.fighter] = groundScript(project.fighter);
  populate();
};

function valid() {
  const invalid = document.querySelector("input:invalid");
  if (invalid) invalid.reportValidity();
  return !invalid;
}
function download(name, contents) {
  if (!valid()) return;
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([contents], {type:"application/octet-stream"}));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
el("export").onclick = () => download("profiles.lua", exportLua(project));
el("save").onclick = () => download("KHDMC.json", JSON.stringify(project,null,2));
el("saveDrill").onclick = () => download(project.fighter + ".battle",el("script").value);
el("importDrill").onclick = () => el("drillFile").click();
el("drillFile").onchange = async () => {
  const file = el("drillFile").files[0];
  if (!file) return;
  try {
    const text = file.size > 16384 ? null : (await file.text()).replace(/\r\n?/g,"\n");
    if (!text || text.length > 4096) throw Error("Choose a script with 1 to 4096 characters.");
    if (!confirm("Replace this fighter’s test script?")) return;
    el("error").textContent = "";
    el("script").value = text;
    el("script").oninput();
  } catch (error) {
    el("error").textContent = error.message;
  } finally {
    el("drillFile").value = "";
  }
};
el("load").onclick = () => el("file").click();
el("file").onchange = async () => {
  const file = el("file").files[0];
  if (!file) return;
  try {
    if (file.size > 262144) throw Error("Project exceeds 256 KB.");
    const next = validate(JSON.parse(await file.text()));
    if (!confirm("Replace the current fighters and scripts with this project?")) return;
    project = next;
    populate();
  } catch (error) {
    el("error").textContent = error instanceof SyntaxError ? "Invalid JSON project." : error.message;
  } finally {
    el("file").value = "";
  }
};
populate();
