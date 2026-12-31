"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const chain = require("./com.js");
const {Classic, Roxas, Friends, Original, Relay} = chain.presets;

// Decode the single-byte IPS records independently and reject redundant changes.
function apply(original, patch) {
  const result = Buffer.from(original);
  const data = Buffer.from(patch);
  assert.equal(data.toString("ascii",0,5),"PATCH");
  assert.equal(data.toString("ascii",data.length - 3),"EOF");
  assert.equal((data.length - 8) % 6,0);
  let last = -1;
  for (let i = 5; i < data.length - 3; i += 6) {
    const at = data.readUIntBE(i,3);
    assert(at > last && at < result.length);
    assert.equal(data.readUInt16BE(i+3),1);
    assert.notEqual(original[at],data[i+5]);
    result[at] = data[i+5];
    last = at;
  }
  return result;
}

async function test(file) {
  for (const preset of Object.values(chain.presets))
    assert.deepEqual(JSON.parse(chain.serialize(preset)),preset);
  for (const bad of [null, {}, {...Classic, format:"bad"}, {...Classic, extra:1},
    {...Classic, sora:5}, {...Classic, finish:NaN}, {...Classic, lift:"90"},
    {...Classic, opening:74}, {...Classic, pause:1.5}]) assert.throws(() => chain.validate(bad));
  for (const cards of [null, [], {1:{}}, {2:{blade:17}}, {1:{cp:4}}, {8:{cp:51}},
      {"01":{cp:10}}, {2:{cp:10.5}}, {170:{blade:0}}, {240:{cp:5}}, {449:{action:6}},
      {450:{cp:5}}, {1:{blade:"3"}}, {1:{cp:NaN}}, {359:{cp:20}}])
    assert.throws(() => chain.validate({...Original,cards}));
  await assert.rejects(chain.open(new Uint8Array(128)),/B8CE/);
  const invalid = Buffer.alloc(chain.size);
  await assert.rejects(chain.open(invalid),/B8CE/);
  invalid.write("B8CE",0xac);
  await assert.rejects(chain.open(invalid),/clean original/);
  console.log("Settings and unsupported input checks passed");
  if (!file) return;

  const original = fs.readFileSync(file);
  const game = await chain.open(original);
  assert.deepEqual(game.plan(Original),[]);
  assert.throws(() => game.build(Original),/Change/);
  const demo = game.combo(Relay,[1,2,3]);
  assert.deepEqual(demo.map(h => h.move),["Oblivion","Oathkeeper","Olympia"]);
  assert.deepEqual(demo.map(h => h.attack),[54,52,20]);
  assert.deepEqual(demo.map(h => h.frame),[16,13,16]);
  assert.deepEqual(game.combo(Relay,[1,2,3],true).map(h => h.attack),[55,51,20]);
  assert.throws(() => game.combo(Relay,[1,2,170]));
  assert.throws(() => game.combo(Relay,[1,2]));
  assert.equal(game.card(Relay,0).blade,0);
  const custom = {...Original,cards:{0:{cp:25,blade:16},159:{blade:0},178:{cp:17},449:{cp:5}}};
  assert.equal(game.card(custom,0).normal,43);
  assert.equal(game.card(custom,178).normal,24);
  assert.equal(game.card(custom,449).normal,5);
  assert.equal(game.combo(custom,[0,159,0])[0].move,"Ultima Weapon");
  assert.equal(game.combo(custom,[0,159,0])[1].move,"Kingdom Key");
  const all = {...Original,cards:{}};
  for (const kind of Object.keys(game.names)) {
    for (let n = 0; n < 10; n++) {
      const id = 10*kind + n;
      all.cards[id] = +kind < 17 ? {cp:7,blade:(+kind + 1) % 17} : {cp:7};
    }
  }
  assert.equal(Object.keys(all.cards).length,380);
  assert.equal(game.plan(all).length,550);
  assert(chain.serialize(all).length < 65536);
  const low = {...Original}, high = {...Original};
  for (const [k,[,min,max]] of Object.entries(chain.controls)) {
    low[k] = min;
    high[k] = max;
  }
  for (const settings of [Classic, Roxas, Friends, low, high, Relay, custom, all]) {
    const {ips, copy} = game.build(settings);
    const result = apply(original,ips);
    assert(result.equals(copy));
    const expected = Buffer.from(original);
    for (let slot = 0; slot < 5; slot++) expected[0x13c294+slot] -= settings.sora;
    for (let slot = 0; slot < 8; slot++) expected[0x13c6ec+slot*28] -= settings.riku;
    // Follow the weapon and player index tables in the local file.
    function scale(id, field, percent) {
      const offset = 0x13400c + id * 24 + field;
      expected.writeUInt32LE(Math.round(original.readUInt32LE(offset) * percent / 100),offset);
    }
    for (const [step, table] of [0x13c0fc,0x13c144,0x13c18c].entries()) {
      const ids = [original.readUInt32LE(0x13c6dc + 4*step)];
      for (let i = 0; i < 18; i++) ids.push(original.readUInt32LE(table + 4*i));
      for (const id of ids) {
        scale(id,0,step === 2 ? settings.finish : settings.opening);
        scale(id,step === 2 ? 8 : 4,step === 2 ? settings.lift : settings.push);
        scale(id,12,step === 2 ? settings.impact : settings.pause);
      }
    }
    for (const id of [119,120,121,122,149,150,162,163]) {
      scale(id,0,settings.friends);
      scale(id,4,settings.assistPush);
    }
    for (const [id, change] of Object.entries(settings.cards || {})) {
      const offset = 0xf70ab0 + 52 * id;
      if (change.cp !== undefined) expected.writeUInt16LE(change.cp,offset+44);
      if (change.blade !== undefined)
        original.copy(expected,offset+36,0xf70ad4+520*change.blade,0xf70ad8+520*change.blade);
    }
    assert(expected.equals(result));
    await assert.rejects(chain.open(copy),/clean original/);
    console.log(game.plan(settings).length,"changed fields,", (ips.length-8)/6,"changed bytes");
  }
  assert(original.equals(fs.readFileSync(file)));
}
test(process.argv[2]).catch(error => {console.error(error);process.exitCode = 1;});
