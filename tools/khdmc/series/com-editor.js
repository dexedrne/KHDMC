"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const notes = {
    Classic:"Land hits sooner and cut the pause between strikes. Finish with a small power boost.",
    Roxas:"Trade opener power for faster contact, tighter strings and a stronger launch.",
    Friends:"Keep targets closer and increase power on eight friend attack records.",
    Original:"Start from the unmodified settings. Move any slider to make a patch.",
    Custom:"Your own settings. Timing shifts affect normal attacks. They leave animation speed unchanged."
  };
  let game, tune, style;
  function node(tag, text) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function inform(id, message, error = false) {
    $(id).textContent = message;
    $(id).classList.toggle("error", error);
  }
  function timing(name) {
    for (let i = 0; i < game.frames[name].length; i++) {
      const before = game.frames[name][i], after = before - tune[name];
      const item = node("div"), bar = node("div"), track = node("div");
      bar.className = "bar";
      track.className = "track";
      const fill = node("i"), tick = node("b");
      fill.style.width = (after * 100 / 24) + "%";
      tick.style.left = (before * 100 / 24) + "%";
      track.append(fill, tick);
      bar.append(node("span", (name === "sora" ? "Sora " : "Riku ") + (i + 1)),
        node("span", before + " → " + after + " f"));
      item.append(bar, track);
      $("chart").append(item);
    }
  }
  function render(next) {
    tune = {...Chain.validate(next)};
    style = Object.keys(Chain.presets).find(name =>
      Object.keys(tune).every(k => tune[k] === Chain.presets[name][k])) || "Custom";
    $("current").textContent = style;
    for (const button of $("styles").children)
      button.setAttribute("aria-pressed", button.textContent === style);
    $("hint").textContent = notes[style];
    for (const [key, [,,,unit]] of Object.entries(Chain.controls)) {
      $(key).value = tune[key];
      $(key + "Value").textContent = tune[key] + unit;
    }
    const changes = game ? game.plan(tune) : [];
    $("patch").disabled = $("copy").disabled = !changes.length;
    $("chart").replaceChildren();
    if (game) {
      timing("sora");
      timing("riku");
    } else $("chart").append(node("p","Open your .gba file to see timing for Sora and Riku."));
    $("count").textContent = game ? changes.length + " fields" : "";
    $("rows").replaceChildren();
    for (const {field, row, before, after} of changes) {
      const tr = node("tr");
      for (const value of [Chain.controls[field][0], row, before, after]) tr.append(node("td",value));
      $("rows").append(tr);
    }
    inform("message", game && !changes.length ? "No changes to export." : "");
  }
  for (const [name, preset] of Object.entries(Chain.presets)) {
    const button = node("button",name);
    button.onclick = () => render(preset);
    $("styles").append(button);
  }
  for (const [key, [name, min, max]] of Object.entries(Chain.controls)) {
    const label = node("label"), input = node("input"), value = node("output");
    value.id = key + "Value";
    Object.assign(input, {id:key, type:"range", min, max});
    label.htmlFor = key;
    input.oninput = () => render({...tune, [key]:input.valueAsNumber});
    label.append(node("span",name), value, input);
    $("controls").append(label);
  }
  function picker(button, id, info, onFile) {
    $(button).onclick = () => $(id).click();
    $(id).onchange = async () => {
      const file = $(id).files[0];
      if (!file) return;
      $(id).value = "";
      $(button).disabled = true;
      try { await onFile(file); }
      catch (e) { inform(info,e.message,true); }
      finally { $(button).disabled = false; }
    };
  }
  picker("choose","rom","status",async file => {
    game = null;
    render(tune);
    inform("status","Checking the US release…");
    if (file.size !== Chain.size) throw Error("Choose a 32 MiB US .gba file.");
    game = await Chain.open(new Uint8Array(await file.arrayBuffer()));
    render(tune);
    inform("status","Verified US original • " + file.name);
  });
  picker("load","settings","message",async file => {
    if (file.size > 8192) throw Error("Choose a small JSON settings file.");
    render(JSON.parse(await file.text()));
    inform("message","Settings loaded.");
  });
  function save(ext, body) {
    const link = node("a");
    link.href = URL.createObjectURL(new Blob([body],{type:"application/octet-stream"}));
    link.download = "KHDMC-Chain-" + style + "." + ext;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  $("save").onclick = () => save("json",Chain.serialize(tune));
  for (const [button, ext, key] of [["patch","ips","ips"],["copy","gba","copy"]]) {
    $(button).onclick = () => {
      try { save(ext,game.build(tune)[key]); }
      catch (e) { inform("message",e.message,true); }
    };
  }
  render(Chain.presets.Classic);
})();
