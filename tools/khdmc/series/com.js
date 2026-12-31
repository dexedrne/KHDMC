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
  const presets = {
    Classic: {...base, sora:2, riku:2, push:75, pause:65, impact:75, finish:110},
    Roxas: {...base, sora:3, riku:3, opening:90, push:50, pause:35, finish:130, lift:125, impact:90},
    Friends: {...base, sora:1, riku:1, push:80, friends:125, assistPush:50},
    Original: base
  };

  function validate(tune) {
    if (tune?.format !== format || Object.keys(tune).length !== Object.keys(base).length)
      throw Error("Choose a Chain of Memories settings file.");
    for (const [key, [label, min, max]] of Object.entries(controls)) {
      if (!Number.isInteger(tune[key]) || tune[key] < min || tune[key] > max)
        throw Error(label + " must be a whole number from " + min + " to " + max + ".");
    }
    return tune;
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
    return {plan, build, frames};
  }
  function serialize(tune) {
    return JSON.stringify(validate(tune), null, 2) + "\n";
  }
  return {size, controls, presets, validate, serialize, open};
})();

if (typeof module !== "undefined") module.exports = Chain;
if (typeof require === "function" && require.main === module) {
  const fs = require("node:fs"), path = require("node:path");
  async function main([file, folder, ...extra]) {
    if (!folder || extra.length) throw Error("Usage: node com.js clean.gba new-folder");
    if (fs.statSync(file).size !== Chain.size) throw Error("Choose a 32 MiB US .gba file.");
    const game = await Chain.open(fs.readFileSync(file));
    fs.mkdirSync(folder);
    for (const name of ["Classic", "Roxas", "Friends"]) {
      const {ips} = game.build(Chain.presets[name]);
      fs.writeFileSync(path.join(folder, name + ".ips"), ips, {flag:"wx"});
    }
  }
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
