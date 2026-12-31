"use strict";

// US GBA release. See Pheenoh/khcom's btl.c, btl_collision.c and emy_common.c.
const Chain = (() => {
  const size = 32 * 1024 * 1024;
  const digest = "6f6e7b61bb7b6ef7e2bea6e9dd01e70570a715835cc3713abe86186fd2c4e28d";
  const format = "khdmc-chain/1";
  const controls = {
    sora: ["Sora • earlier contact", 0, 4, "f"],
    riku: ["Riku • earlier contact", 0, 4, "f"],
    opening: ["First two hits • power", 75, 150, "%"],
    push: ["First two hits • pushback", 25, 125, "%"],
    pause: ["First two hits • hit stop", 0, 100, "%"],
    finish: ["Finisher • power", 75, 150, "%"],
    lift: ["Finisher • launch", 50, 150, "%"],
    impact: ["Finisher • hit stop", 25, 125, "%"],
    friends: ["Friend attacks • power", 75, 150, "%"],
    assistPush: ["Friend attacks • pushback", 25, 125, "%"]
  };
  const base = {format, sora:0, riku:0, opening:100, push:100, pause:100,
    finish:100, lift:100, impact:100, friends:100, assistPush:100};
  // Card rows have ten consecutive values (0–9) per kind. Exclude temporary friend cards.
  const kinds = Array.from({length:45}, (_, i) => i)
    .filter(i => i < 24 || (i >= 26 && i <= 32) || i >= 38);
  const relay = Object.fromEntries(Array.from({length:9}, (_, i) =>
    [i + 1, {blade:[13,12,8][i % 3]}]));
  // Low cards chain quick swings. Mid cards share a matching group for attack sleights.
  const cmc = {};
  for (let kind = 0; kind < 17; kind++) {
    for (let value = 1; value <= 3; value++) {
      const blade = [1,14,15][value - 1];
      if (blade !== kind) cmc[kind * 10 + value] = {blade};
    }
    if (kind !== 0) for (let value = 4; value <= 6; value++)
      cmc[kind * 10 + value] = {group:0};
  }
  for (const value of [7,8,9]) cmc[value] = relay[value];
  const presets = {
    CMC: {...base, sora:3, riku:3, push:55, pause:35, lift:135, finish:115, impact:75,
      friends:120, assistPush:65, cards:cmc},
    Relay: {...base, sora:2, push:65, pause:65, cards:relay},
    Classic: {...base, sora:2, riku:2, push:75, pause:65, impact:75, finish:110},
    Roxas: {...base, sora:3, riku:3, opening:90, push:50, pause:35, finish:130, lift:125, impact:90},
    Friends: {...base, sora:1, riku:1, push:80, friends:125, assistPush:50},
    Original: base
  };

  function validate(tune) {
    if (tune?.format !== format ||
        Object.keys(tune).some(key => key !== "cards" && !Object.hasOwn(base,key)))
      throw Error("Choose a Chain of Memories settings file.");
    for (const [key, [label, min, max]] of Object.entries(controls)) {
      if (!Number.isInteger(tune[key]) || tune[key] < min || tune[key] > max)
        throw Error(label + " must be a whole number from " + min + " to " + max + ".");
    }
    if (Object.hasOwn(tune,"cards")) {
      if (!tune.cards || typeof tune.cards !== "object" || Array.isArray(tune.cards))
        throw Error("Expected card edits indexed by card ID.");
      for (const [key, change] of Object.entries(tune.cards)) {
        if (!/^(0|[1-9][0-9]{0,2})$/.test(key) || !kinds.includes(Math.floor(+key / 10)) ||
            !change || typeof change !== "object" || !Object.keys(change).length ||
            Object.keys(change).some(k => k !== "blade" && k !== "cp" && k !== "group"))
          throw Error("Unknown card or setting.");
        if ("cp" in change && (!Number.isInteger(change.cp) || change.cp < 5 || change.cp > 50))
          throw Error("Base CP must be a whole number from 5 to 50.");
        for (const field of ["blade","group"]) {
          if (field in change && (+key >= 170 || !Number.isInteger(change[field]) ||
              change[field] < 0 || change[field] >= 17))
            throw Error("Choose a Keyblade card and one of the 17 Keyblade types.");
        }
      }
    }
    return tune;
  }

  // GBA Sora, three Keyblade cards. Exact stack keys take priority over printed card kinds.
  const sleights = ["Sliding Dash","Stun Impact","Blitz","Sonic Blade","Ars Arcanum",
    "Ragnarok","Strike Raid","Zantetsuken"];
  function resolve(a,b,c, learned) {
    const total = a.value + b.value + c.value;
    const same = a.group === b.group && b.group === c.group;
    const distinct = a.kind !== b.kind && a.kind !== c.kind && b.kind !== c.kind;
    if (total >= 10 && total <= 15 || total >= 20 && total <= 23) {
      const slot = total >= 20 ? 1 : 0;
      if (same && learned.has(sleights[slot])) return sleights[slot];
      if (distinct && learned.has(sleights[slot+2])) return sleights[slot+2];
      return null;
    }
    const name = total === 0 || total === 27 ? "Zantetsuken" :
      total <= 6 ? "Ars Arcanum" : total <= 9 ? "Ragnarok" : total >= 24 ? "Strike Raid" : null;
    return learned.has(name) ? name : null;
  }

  async function open(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length !== size ||
        String.fromCharCode(...bytes.subarray(0xac, 0xb0)) !== "B8CE")
      throw Error("Choose a clean 32 MiB US Chain of Memories .gba file (B8CE).");
    const data = new Uint8Array(bytes);
    const hash = await globalThis.crypto.subtle.digest("SHA-256", data);
    if (Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("") !== digest)
      throw Error("This copy differs from the supported US release. Open a clean original.");
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const slots = {
      sora: Array.from({length:5}, (_, i) => 0x13c294 + i),
      riku: Array.from({length:8}, (_, i) => 0x13c6e8 + i * 28 + 4)
    };
    const frames = {
      sora: slots.sora.map(offset => view.getUint8(offset)),
      riku: slots.riku.map(offset => view.getUint16(offset, true))
    };
    // CardDef in the US catalog. Read names and action IDs from the verified local file.
    const cardOffset = id => 0xf70ab0 + id * 52;
    const stackKey = kind => view.getUint16(cardOffset(kind * 10) + 40,true);
    const action = kind => view.getUint32(cardOffset(kind * 10) + 36,true);
    const names = {};
    for (const kind of kinds) {
      const start = view.getUint32(cardOffset(kind * 10) + 12,true) - 0x8000000;
      names[kind] = new TextDecoder("utf-16le").decode(data.subarray(start,start + 64)).split("\0")[0];
    }
    function card(tune, id) {
      const kind = Math.floor(id / 10);
      if (!Number.isInteger(id) || !kinds.includes(kind)) throw Error("Choose an editable card.");
      const cp = view.getUint16(cardOffset(id) + 44,true);
      const change = tune.cards?.[id];
      const baseCP = change?.cp ?? cp;
      const group = kind < 17 ? change?.group ?? kind : null;
      const blade = kind < 17 ? change?.blade ?? kind : null;
      // GetCardCpCost counts a normal zero as ten. Premium cards use base CP directly.
      const cost = n => n + Math.floor(n / 10) * ((id % 10 || 10) - 1);
      return {id, kind, name:names[kind], value:id % 10, cp, baseCP, blade, group,
        normal:cost(baseCP), original:cost(cp)};
    }
    function combo(tune, ids, reverse = false) {
      validate(tune);
      if (!Array.isArray(ids) || ids.length !== 3) throw Error("Select three attack cards.");
      // Contact slots follow the action switch in btl.c. Ground starters can swap the first two hits.
      const contact = [2,0,3,1,2,2,0,1,3,3,4,1,1,2,3,2,0,1];
      return ids.map((id,index) => {
        const row = card(tune,id);
        if (row.blade === null) throw Error("The preview accepts only Keyblade attacks.");
        const slot = action(row.blade);
        const hit = reverse && index < 2 ? 1 - index : index;
        const attack = view.getUint32(0x13c0fc + hit * 72 + slot * 4,true);
        const power = view.getUint32(0x13400c + 24 * attack,true);
        return {...row, attack, move:names[row.blade], frame:frames.sora[contact[slot]] - tune.sora,
          power:Math.round(power * (hit === 2 ? tune.finish : tune.opening) / 100)};
      });
    }
    function stack(tune, ids, learned = new Set(sleights)) {
      const hits = combo(tune,ids);
      const [a,b,c] = hits;
      const best = new Map();
      for (let id = 0; id < 170; id++) {
        const third = card(tune,id);
        const skill = resolve(a,b,third,learned);
        if (!skill) continue;
        const previous = best.get(skill);
        if (!previous || third.normal < previous.normal) best.set(skill,third);
      }
      return {total:a.value + b.value + c.value, skill:resolve(a,b,c,learned),
        choices:[...best].map(([skill,third]) => ({skill, third, cost:a.normal + b.normal + third.normal}))};
    }
    function plan(tune) {
      validate(tune);
      const changes = [];
      function edit(offset, width, field, row) {
        const before = width === 1 ? view.getUint8(offset) :
          width === 2 ? view.getUint16(offset, true) : view.getUint32(offset, true);
        const after = width === 4 ? Math.round(before * tune[field] / 100) : before - tune[field];
        if (after !== before) changes.push({offset, width, field, row, before, after});
      }
      slots.sora.forEach((offset, i) => edit(offset, 1, "sora", i + 1));
      slots.riku.forEach((offset, i) => edit(offset, 2, "riku", i + 1));

      // The three slots in each weapon's attack set share the same record layout.
      function attack(id, fields) {
        const start = 0x13400c + 24 * id;
        for (const [offset, name] of fields) edit(start + offset, 4, name, id);
      }
      for (const first of [0, ...Array.from({length:18}, (_, i) => 12 + i * 3)]) {
        for (const id of [first, first + 1])
          attack(id, [[0,"opening"], [4,"push"], [12,"pause"]]);
        attack(first + 2, [[0,"finish"], [8,"lift"], [12,"impact"]]);
      }
      for (const id of [119,120,121,122,149,150,162,163])
        attack(id, [[0,"friends"], [4,"assistPush"]]);
      for (const key of Object.keys(tune.cards || {})) {
        const row = +key, {cp, baseCP, blade, group, kind} = card(tune,row);
        if (group !== null && group !== kind) changes.push({offset:cardOffset(row)+40, width:2,
          field:"group", row, before:stackKey(kind), after:stackKey(group)});
        if (cp !== baseCP) changes.push({offset:cardOffset(row)+44, width:2,
          field:"cp", row, before:cp, after:baseCP});
        if (blade !== null && blade !== kind) changes.push({offset:cardOffset(row)+36, width:4,
          field:"blade", row, before:action(kind), after:action(blade)});
      }
      return changes.sort((a,b) => a.offset - b.offset);
    }

    function build(tune) {
      const changes = plan(tune);
      if (!changes.length) throw Error("Change a setting before exporting.");
      const patch = [80,65,84,67,72]; // IPS PATCH
      const copy = data.slice();
      const output = new DataView(copy.buffer, copy.byteOffset, copy.byteLength);
      for (const {offset, width, after} of changes) {
        if (width === 1) output.setUint8(offset, after);
        else if (width === 2) output.setUint16(offset, after, true);
        else output.setUint32(offset, after, true);
        // IPS uses 24-bit offsets. Write only byte differences, even within a word.
        for (let i = offset; i < offset + width; i++) {
          if (copy[i] !== data[i]) patch.push(i >>> 16, (i >>> 8) & 255, i & 255, 0, 1, copy[i]);
        }
      }
      patch.push(69,79,70); // EOF
      return {copy, ips:Uint8Array.from(patch)};
    }
    return {plan, build, frames, card, combo, stack, names};
  }
  function serialize(tune) {
    return JSON.stringify(validate(tune), null, 2) + "\n";
  }
  return {size, controls, presets, sleights, resolve, validate, serialize, open};
})();

if (typeof module !== "undefined") module.exports = Chain;
if (typeof require === "function" && require.main === module) {
  const fs = require("node:fs"), path = require("node:path");
  async function main([file, folder, recipe, ...extra]) {
    if (!folder || extra.length) throw Error("Usage: node com.js clean.gba new-folder [settings.json]");
    if (fs.statSync(file).size !== Chain.size) throw Error("Choose a 32 MiB US .gba file.");
    const game = await Chain.open(fs.readFileSync(file));
    if (recipe && fs.statSync(recipe).size > 65536) throw Error("Choose a small settings file.");
    const styles = recipe ? {Custom:JSON.parse(fs.readFileSync(recipe,"utf8"))} : Chain.presets;
    const patches = Object.entries(styles).filter(([name]) => name !== "Original")
      .map(([name, tune]) => [name, game.build(tune).ips]);
    fs.mkdirSync(folder);
    if (!recipe) fs.writeFileSync(path.join(folder,"CMC.json"),Chain.serialize(Chain.presets.CMC),{flag:"wx"});
    for (const [name, ips] of patches) {
      fs.writeFileSync(path.join(folder, name + ".ips"), ips, {flag:"wx"});
    }
  }
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
