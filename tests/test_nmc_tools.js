"use strict";
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const createWorkshop = require("../tools/khdmc/nmc/nmc.js");

// Small, synthetic BAR with two attack rows sharing an ID, rewards and grouped combo rows.
const files={}, inputs=new Map();
function add(path,parts) {
  let pos=16+16*parts.length;
  const b=Buffer.alloc(pos+parts.reduce((n,[,p])=>n+p.length,0));
  b.write("BAR\x01");
  b.writeUInt32LE(parts.length,4);
  parts.forEach(([name,part],i)=>{
    const at=16+i*16;
    b.write(name,at+4);
    b.writeUInt32LE(pos,at+8);
    b.writeUInt32LE(part.length,at+12);
    part.copy(b,pos);
    pos+=part.length;
  });
  files[path]=[b.length,createHash("sha256").update(b).digest("hex")];
  inputs.set(path,b);
}
const attack=Buffer.alloc(16), rewards=Buffer.alloc(10), combo=Buffer.alloc(24);
attack.writeUInt32LE(2,4);
attack.writeUInt16LE(7,8);
attack.writeUInt16LE(7,12);
rewards.writeUInt32LE(1,4);
rewards.writeUInt16LE(1100,8);
combo.writeUInt32LE(2,4);
combo.writeUInt32LE(16,8);
combo.writeUInt32LE(16,12);
combo.writeUInt32LE(1,16);
add("00battle.bin",[["atkp",attack],["enmp",rewards],["ptya",combo]]);
add("obj/test.mdlx",[["test",Buffer.alloc(80)]]);
add("obj/style.mdlx",[["a",Buffer.alloc(0)],["b",Buffer.alloc(0)],["c",Buffer.alloc(50000)]]);
const workshop=createWorkshop({
  files, actors:{"obj/test.mdlx":{ordinal:0,helper:2,branches:[[10]]}},style:"obj/style.mdlx",
  ranks:[1000,2500,4000,5500,7000,8500],recovery:[500,1500,3000,4500,6000,7500,9000],
  tables:{atkp:[4,{Id:[0,"<H"],Power:[2,"<H"]}],enmp:[2,{Experience:[0,"<H"]}],ptya:[4,{Near:[0,"<f"]}]}
});
async function test() {
  const read=key=>inputs.get(key);
  const original=await workshop.source(read,workshop.battle);
  const p=workshop.blank();
  await assert.rejects(workshop.build(read,p),/Change/);
  p.edits=[["atkp","1","Power",123],["ptya","0/0","Near",1.5],["enmp","0","Experience",42]];
  p.exp=2;
  p.enemies=["obj/test.mdlx"];
  p.ranks[0]=1100;
  p.glow=6000;
  const other={...workshop.blank(),edits:[p.edits[0],["atkp","0","Power",100]],enemies:p.enemies};
  assert.deepEqual(workshop.merge(p,p),p);
  assert.deepEqual(workshop.merge(p,other),{...p,edits:[...p.edits,other.edits[1]]});
  assert.throws(()=>workshop.merge(p,{...other,exp:3}),/Conflict at EXP/);
  assert.throws(()=>workshop.merge(p,{...other,edits:[["atkp","1","Power",0]]}),/Conflict at atkp/);
  const overlay=await workshop.build(read,p);
  assert.equal(overlay.size,4);
  const battle=overlay.get("installed/00battle.bin");
  const grid=workshop.rows(new DataView(battle.buffer));
  assert.equal(grid.atkp.field("0","Power"),0);
  assert.equal(grid.atkp.field("1","Power"),123);
  assert.equal(grid.enmp.field("0","Experience"),42);
  assert.deepEqual(grid.ptya.ids,["0/0"]);
  assert.equal(grid.ptya.field("0/0","Near"),1.5);
  assert.equal(workshop.rows(original).atkp.field("1","Power"),0);
  assert.equal(overlay.get("installed/obj/test.mdlx")[32+16+2*14],253);
  assert.equal(overlay.get("installed/obj/test.mdlx")[32+16+2*7],1);
  assert.equal(new DataView(overlay.get("installed/obj/style.mdlx").buffer).getFloat32(64+16+2*24785,true),1100);
  assert.equal(new TextDecoder().decode(overlay.get("mod.yml")).match(/method: copy/g).length,3);
  const replay={...p,exp:1,edits:workshop.compare(original,battle)};
  assert.deepEqual(workshop.zip(await workshop.build(read,replay)),workshop.zip(overlay));
  const broken=battle.slice();
  broken[0]=0;
  assert.throws(()=>workshop.compare(original,broken),/outside supported/);
  await assert.rejects(workshop.build(()=>broken,p),/incompatible/);
  await assert.rejects(workshop.build(()=>null,p),/Missing/);
  for (const patch of [{exp:65},{exp:-1},{glow:10000},{glow:0.1},{ranks:[500,...p.ranks.slice(1)]},
    {enemies:["../other"]},{enemies:[...p.enemies,...p.enemies]},{edits:[p.edits[0],p.edits[0]]},
    {edits:[["atkp","0","Power",-1]]},{edits:[["atkp","0","Power",65536]]},
    {edits:[["atkp","0","Power",1.5]]},{edits:[["ptya","0/0","Near",1e99]]},
    {edits:[["atkp","25","Power",1]]},{edits:[["atkp","1","constructor",1]]},{extra:true}])
    await assert.rejects(workshop.build(read,{...p,...patch}));
  console.log("NMC Workshop tests passed");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
