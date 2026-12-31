"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const notes = {
    Relay:"Play Kingdom Key 1, 2 and 3 separately to chain Oblivion, Oathkeeper and Olympia attacks.",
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
  let value = 1;
  const combo = [1,2,3];
  const selected = () => Number($("kind").value) * 10 + value;

  function showCombo() {
    const hits = game.combo(tune,combo,$("reverse").checked);
    $("total").textContent = hits.reduce((sum,row) => sum + row.normal,0) + " CP";
    $("preview").replaceChildren();
    for (const [i,hit] of hits.entries()) {
      const tile = node("div");
      tile.className = "hit";
      tile.append(node("span",["First","Second","Finisher"][i] + " · " + hit.normal + " CP"),
        node("strong",hit.name + " " + hit.value),node("span","Uses " + hit.move),
        node("span","Frame " + hit.frame),node("span",hit.power + " power"));
      $("preview").append(tile);
    }
  }
  function showCard() {
    const row = game.card(tune,selected());
    $("cardCount").textContent = Object.keys(tune.cards || {}).length + " card edits";
    for (const button of $("values").children) {
      const n = Number(button.textContent);
      button.setAttribute("aria-pressed",n === value);
      button.classList.toggle("tuned",!!tune.cards?.[row.kind * 10 + n]);
    }
    $("bladeLabel").hidden = $("place").hidden = row.blade === null;
    $("blade").value = row.blade;
    $("cp").value = row.baseCP;
    $("baseCost").textContent = row.baseCP;
    $("cost").textContent = "Normal " + row.original + " → " + row.normal +
      " CP · Premium " + row.cp + " → " + row.baseCP + " CP";
    $("restore").disabled = !tune.cards?.[row.id];
  }
  function changeCards(ids, changes) {
    const cards = {...tune.cards};
    for (const id of ids) {
      const original = game.card(Chain.presets.Original,id);
      const next = {...cards[id], ...changes};
      if (original.cp === next.cp) delete next.cp;
      if (original.kind === next.blade) delete next.blade;
      if (Object.keys(next).length) cards[id] = next;
      else delete cards[id];
    }
    const next = {...tune,cards};
    if (!Object.keys(cards).length) delete next.cards;
    render(next);
  }
  function initCards() {
    $("kind").replaceChildren();
    $("blade").replaceChildren();
    for (const [id,name] of Object.entries(game.names)) {
      $("kind").add(new Option(name,id));
      if (+id < 17) $("blade").add(new Option(name,id));
    }
    value = 1;
    combo.splice(0,3,1,2,3);
    $("reverse").checked = false;
  }
  for (const n of [1,2,3,4,5,6,7,8,9,0]) {
    const button = node("button",n);
    button.onclick = () => { value = n; showCard(); };
    $("values").append(button);
  }
  for (const [index,title] of ["First","Second","Finisher"].entries()) {
    const button = node("button",title);
    button.onclick = () => { combo[index] = selected(); showCombo(); };
    $("place").append(button);
  }
  $("kind").onchange = showCard;
  $("reverse").onchange = showCombo;
  $("blade").onchange = () => changeCards([selected()],{blade:Number($("blade").value)});
  $("cp").oninput = () => changeCards([selected()],{cp:$("cp").valueAsNumber});
  $("restore").onclick = () => {
    const row = game.card(tune,selected());
    changeCards([row.id],{cp:row.cp, blade:row.kind});
  };
  $("spread").onclick = () => {
    const row = game.card(tune,selected());
    const settings = {cp:row.baseCP};
    if (row.blade !== null) settings.blade = row.blade;
    if (confirm("Replace all ten values of " + row.name + " with the selected base CP and action settings?"))
      changeCards(Array.from({length:10},(_,i) => row.kind * 10 + i),settings);
  };

  function render(next) {
    tune = {...Chain.validate(next)};
    style = Object.keys(Chain.presets).find(name =>
      Object.keys(Chain.controls).every(k => tune[k] === Chain.presets[name][k]) &&
      JSON.stringify(tune.cards) === JSON.stringify(Chain.presets[name].cards)) || "Custom";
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
    $("deck").hidden = !game;
    if (game) {
      showCard();
      showCombo();
      timing("sora");
      timing("riku");
    } else $("chart").append(node("p","Open your .gba file to see timing for Sora and Riku."));
    $("count").textContent = game ? changes.length + " fields" : "";
    $("rows").replaceChildren();
    for (const {field, row, before, after} of changes) {
      const tr = node("tr");
      const cells = Chain.controls[field] ? [Chain.controls[field][0], row, before, after] :
        [field === "cp" ? "Base CP" : "Action ID", game.names[Math.floor(row/10)] + " " + row%10, before, after];
      for (const value of cells) tr.append(node("td",value));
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
    initCards();
    render(tune);
    inform("status","Verified US original • " + file.name);
  });
  picker("load","settings","message",async file => {
    if (file.size > 65536) throw Error("Choose a small JSON settings file.");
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
  render(Chain.presets.Relay);
})();
