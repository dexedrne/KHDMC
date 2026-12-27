"use strict";

const el = id => document.getElementById(id);
const title = key => key[0].toUpperCase() + key.slice(1);
const groundScript = key => example(defaults[key],"ground");
let project = {
  version:1, fighter:"roxas", distance:100, profiles:structuredClone(defaults),
  scripts:Object.fromEntries(fighters.map(k => [k, groundScript(k)]))
};
const current = () => project.profiles[project.fighter];

function render() {
  const p = current();
  const slots = sequence(p);
  document.querySelectorAll("#powers input").forEach(input => {
    input.disabled = !slots.includes(Number(input.dataset.slot));
  });
  el("timing").innerHTML = "<div><small>AFTER</small><small>GROUND</small><small>AIR</small></div>";
  for (const slot of slots.slice(0,-1)) {
    const pair = mode => {
      const open = timing[mode][slot][0];
      return (open - p.buffer) + " → " + open;
    };
    el("timing").insertAdjacentHTML("beforeend",`<div><span>${labels[slot]}</span><span>${pair("ground")}</span><span>${pair("air")}</span></div>`);
  }
  const result = simulate(p, project.scripts[project.fighter], project.distance);
  for (const k of ["score","hits","power"]) el(k).textContent = result[k];
  el("message").textContent = result.error || "";
  el("events").replaceChildren();
  for (const event of result.events) {
    const jump = event.name === "Jump";
    const card = document.createElement("div");
    card.className = "event" + (jump ? " air" : event.hits.length ? "" : " missed");
    card.innerHTML = `${event.name}<b>${jump ? "↑" : "+" + event.score}</b><small>${event.note}</small>`;
    el("events").append(card);
  }
}

function populate() {
  el("error").textContent = "";
  for (const button of el("fighters").children)
    button.setAttribute("aria-pressed", button.value === project.fighter);
  el("profile").textContent = title(project.fighter) + " settings";
  const p = current();
  for (const key of Object.keys(bounds)) el(key).value = p[key];
  el("jump").checked = p.jump;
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
for (const key of [...Object.keys(bounds),"distance"]) {
  el(key).oninput = () => {
    if (!el(key).validity.valid) return;
    (key === "distance" ? project : current())[key] = Number(el(key).value);
    render();
  };
}
el("jump").onchange = () => { current().jump = el("jump").checked; render(); };
el("script").oninput = () => { project.scripts[project.fighter] = el("script").value; render(); };
for (const button of el("presets").children) {
  button.onclick = () => {
    el("script").value = example(current(),button.dataset.kind);
    el("script").oninput();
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
el("load").onclick = () => el("file").click();
el("file").onchange = async () => {
  const file = el("file").files[0];
  if (!file) return;
  try {
    if (file.size > 65536) throw Error("Project exceeds 64 KB.");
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
