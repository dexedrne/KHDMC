"use strict";
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const createCombatTools = require("../tools/khdmc/combat/combat.js");

// Small, synthetic BAR with two attack rows sharing an ID, rewards and grouped combo rows.
const files={}, inputs=new Map();
function bar(parts) {
  let pos=16+16*parts.length;
  const b=Buffer.alloc(pos+parts.reduce((n,[,p])=>n+p.length,0));
  b.write("BAR\x01");
  b.writeUInt32LE(parts.length,4);
  parts.forEach(([name,part,kind=0],i)=>{
    const at=16+i*16;
    b.writeUInt16LE(kind,at);
    b.write(name,at+4);
    b.writeUInt32LE(pos,at+8);
    b.writeUInt32LE(part.length,at+12);
    part.copy(b,pos);
    pos+=part.length;
  });
  return b;
}
function luaCheck(module,test) {
  const {spawnSync}=require("node:child_process");
  const replay=spawnSync("lua",["-"],{encoding:"utf8",input:`local M=(function()
${module}
end)()
${test}`});
  if (replay.error?.code!=="ENOENT") assert.equal(replay.status,0,replay.stderr || replay.error?.message);
}
function add(path,parts) {
  const b=bar(parts);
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
const script=Buffer.alloc(80);
script.writeUInt32LE(255,16+2*14);
for (const [pc,op] of [[10,0x47],[22,0x87]]) {
  script.writeUInt32LE(3,16+2*(pc-3));
  script.writeUInt16LE(op,16+2*pc);
}
add("obj/test.mdlx",[["test",script]]);
const controller=Buffer.alloc(51000);
for (const [pc,n] of [[10341,2.5],[237,400],[15371,60],[16160,500],[24979,500],[25011,1500],
    [25052,3000],[25093,4500],[25134,6000],[25175,7500],[25216,9000]]) {
  controller.writeUInt16LE(16,16+pc*2);
  controller.writeFloatLE(n,18+pc*2);
}
add("obj/style.mdlx",[["a",Buffer.alloc(0)],["b",Buffer.alloc(0)],["c",controller]]);
const room="ard/us/test.ard", mission="msn/us/test.bar";
const spawn=Buffer.alloc(8+44+64), header=Buffer.alloc(44);
spawn.writeUInt32LE(2);
spawn.writeUInt32LE(1,4);
spawn.writeInt16LE(1,12);
header.writeUInt16LE(6,28);
header.writeUInt16LE(4,30); // Only three parameters fit.
add(room,[["test",spawn,12]]);
files[room][2]="rooms";
add(mission,[["test",header,2]]);
const system="03system.bin", cmds=Buffer.alloc(8+48), items=Buffer.alloc(8+2*24+8+16);
cmds.writeUInt32LE(1,4);
cmds.writeUInt16LE(37,8);
items.writeUInt32LE(2,4);
items.writeUInt16LE(480,8);
items[10]=2;
items.writeUInt16LE(123,14);
items.writeUInt16LE(433,32);
items[34]=19;
items.writeUInt32LE(1,60);
items.writeUInt16LE(123,64);
add(system,[["cmd",cmds,2],["item",items,2]]);
const tools=createCombatTools({
  files, actors:{"obj/test.mdlx":{ordinal:0,helper:2,branches:[[10],[22]]}},style:"obj/style.mdlx",
  ranks:[1000,2500,4000,5500,7000,8500],recovery:[500,1500,3000,4500,6000,7500,9000],
  tables:{atkp:[4,{Id:[0,"<H"],Power:[2,"<H"]}],enmp:[2,{Experience:[0,"<H"]}],ptya:[4,{Near:[0,"<f"]}]}
});
async function test() {
  const read=key=>inputs.get(key);
  const assets=["obj/W_EX010.mdlx","obj/W_EX010_10.mdlx","obj/W_EX010_10_WI.mdlx",
    "remastered/obj/W_EX010_10_WI.a.us/-0.dds","obj/W_EX010_BTLF_L.mset","obj/W_EX200.mdlx"];
  const blades=createCombatTools({...tools.data,files:{...files,...Object.fromEntries(assets.map(k=>[k,files[room]]))}});
  assert.deepEqual(blades.keyblades,["W_EX010","W_EX010_10","W_EX200"]);
  const models=blades.keybladeIndex("all","models");
  assert.equal(models.models,4);
  assert.deepEqual(models.entries.map(e=>e.path),[...assets.slice(0,3),assets[5]]);
  assert.deepEqual(blades.keybladeIndex("W_EX010","full").entries.map(e=>e.path),[assets[0],assets[4]]);
  assert.deepEqual(blades.keybladeIndex("W_EX010_10","full").entries.map(e=>e.path),assets.slice(1,4));
  assert.throws(()=>blades.keybladeIndex("../obj","full"));
  assert.throws(()=>blades.keybladeIndex("all","other"));
  await assert.rejects(blades.keybladePack(read,"all","modified"),/No matching/);
  const catalog=createCombatTools(require("../tools/khdmc/combat/catalog.js"));
  {
    const table=(count,stride)=>{
      const b=Buffer.alloc(8+count*stride);
      b.writeUInt32LE(count,4);
      return b;
    };
    const cmd=table(6,48),sstm=Buffer.alloc(388);
    for (const [i,id] of [6,7,673,11,12,13].entries()) {
      const k=8+48*i;
      cmd.writeUInt16LE(id,k);
      cmd.writeUInt16LE(4,k+2);
      cmd.writeInt16LE(i+1,k+4);
      cmd[k+28]=[3,4,4,4,5,9][i];
    }
    [0.75,0.2,600,0.5,12,15,2].forEach((n,i)=>sstm.writeFloatLE(n,104+i*4));
    sstm.writeInt32LE(5,148);
    sstm.writeInt32LE(6,152);
    sstm.writeInt32LE(10,172);
    const at=table(158,48),drops=table(3,24),form=table(3,8);
    at[8+157*48+41]=12;
    drops[8+2*24+10]=2;
    for (const [i,pts] of [10,5,0].entries()) {
      form[8+i*8]=97+i;
      form[9+i*8]=[25,10,0][i];
      form.writeInt32LE(pts,12+i*8);
    }
    const data=entries=>new DataView(Uint8Array.from(bar(entries)).buffer);
    const original=data([["atkp",at],["przt",drops],["fmlv",form]]);
    const scenes=new Map([[system,catalog.encounter(system,data([["cmd",cmd],["pref",bar([["sstm",sstm]])]]))]]);
    const run=(input,edits=[])=>catalog.runDrive(original,scenes,{...catalog.blank(),edits},input);
    const test=require("../tools/khdmc/combat/drive.json");
    const tune=require("../tools/khdmc/combat/drive-tuning.json");
    const anti=require("../tools/khdmc/combat/anti.json");
    assert.equal(run(test).steps[1].result,"Need 4 bars");
    assert.deepEqual(run(test,tune.edits).failed,[]);
    assert.deepEqual(run(anti).failed,[]);
    assert.equal(run(anti).steps[2].result,"Anti locked");
    assert.equal(run(anti,[["fmlv","0","Unk1",0]]).steps[0].form,"Valor");
    assert.equal(run({...anti,seed:30000}).steps[0].form,"Valor");
    assert.equal(run({...anti,points:299}).steps[0].roll,undefined);
    const trial=require("../tools/khdmc/combat/mission-drive.json");
    const odds=require("../tools/khdmc/combat/mission-odds.json");
    assert.throws(()=>run(trial),/Include msn/);
    const missionHeader=Buffer.alloc(28);
    missionHeader[14]=2;
    scenes.set(trial.mission,catalog.encounter(trial.mission,data([["info",missionHeader,2]])));
    const r=run(trial);
    assert.equal(r.multiplier,2);
    assert.deepEqual(r.steps[0].roll,{chance:50,value:48,row:"0"});
    assert.equal(r.steps[3].result,"Anti locked");
    assert.deepEqual(run(trial,odds.edits).failed,[]);
    const withRate=n=>run(trial,[[trial.mission,"header","AntiformMultiplier",n]]).steps[0];
    assert.equal(withRate(0).roll.chance,0);
    assert.equal(withRate(255).roll.chance,100);
    assert.throws(()=>withRate(256),/range/);
    assert.throws(()=>run({...trial,mission:"msn/../other.bar"}),/supported Drive mission/);
    assert.equal(run({...trial,events:[{frame:0,action:"Valor",relaxed:true}]}).steps[0].form,"Valor");
    const lua=catalog.driveLua(original,scenes,odds,trial);
    assert.match(lua,/function Drive.replay/);
    assert(!lua.includes(trial.mission));
    assert.throws(()=>catalog.driveLua(original,scenes,odds,{events:[{frame:0,action:'hit"'}]}),/Drive action/);
    assert.throws(()=>catalog.driveLua(original,scenes,{...odds,edits:[[system,"sstm/0","DriveTime",0]]},
      {events:[{frame:0,action:"wait"}]}),/Drive settings/);
    luaCheck(lua,`local D=M
local rows, failed = D.replay()
assert(#failed == 0 and #rows == 4)
assert(rows[1].roll.value == 48 and rows[1].roll.chance == 25)
local g = D.new({points = 507, anti = 10, seed = 30000, multiplier = 2})
assert(g:step(0, "Valor").form == "Anti")
assert(g:step(10, "revert").result == "Anti locked")
assert(g:step(11, "revert", {relaxed = true}).form == "Base")
assert(not pcall(g.step, g, 12, "hit", {drain = 256}))
assert(g:step(11, "hit", {drain = 12, boss = true, charging = true}).points == 24)
`);
    const entry={frame:0,action:"Final"},hit={frame:0,action:"hit",row:157,count:3};
    const full={points:900,anti:12,events:[entry,{frame:10,action:"wait",relaxed:true}]};
    assert.deepEqual(run(full).steps[1].actual,[400,"Final",1795,2]);
    assert.equal(run({boss:true,charging:true,events:[hit]}).steps[0].points,72);
    assert.equal(run({events:[hit]},[[system,"sstm/0","DriveEnemy",0.4]]).steps[0].points,12);
    assert.equal(run({bars:3,points:295,events:[hit]}).steps[0].points,300);
    assert.deepEqual(run({...full,events:[entry,hit]},[[system,"sstm/0","DriveTime",1]]).steps[1].actual,[418,"Base",0,2]);
    assert.throws(()=>run(full,[[system,"cmd/12","Argument",1]]),/command/);
    assert.throws(()=>run(full,[["fmlv","0","Unk1",101]]),/percentage/);
    for (const bad of [{bars:2},{points:901},{anti:-1},{boss:1},{level:0},{seed:0},{seed:2**32},
      {events:[]},{chain:{presses:[{frame:0}]}},{events:[{...entry,action:"Anti"}]},{events:[{...hit,row:158}]},
      {events:[{...entry,expect:[0,"Final"]}]},{events:[{...hit,frame:1},entry]}])
      assert.throws(()=>run({...full,...bad}));
  }
  {
    const test=require("../tools/khdmc/combat/style.json");
    const p=require("../tools/khdmc/combat/style-tuning.json");
    const result=catalog.runStyle(p,test);
    assert.deepEqual(result.failed,[]);
    assert.deepEqual(result.steps[4].changes,[{repeat:79,from:2,to:1,before:1195,points:600}]);
    assert.equal(catalog.runStyle(catalog.blank(),test).failed[0],1);
    const check=(points,amount)=>catalog.runStyle(p,{points,events:[{action:"adjust",amount}]}).steps[0].actual;
    assert.deepEqual(check(1199,1),[1650,2,true]);
    assert.deepEqual(check(1591,-1),[1590,2,false]);
    assert.deepEqual(check(7000,-1),[6000,5,true]);
    assert.deepEqual(check(2300,-2300),[0,0,false]);
    assert.deepEqual(check(8192,2**-11),[8192,6,true]);
    assert.deepEqual(check(8192,3*2**-11),[8192+2**-9,6,true]);
    for (const meter of [false,[],null,{recovery1:0},{recovery2:1000},{recovery7:10001},
      {decay:-1},{event75:Infinity},{capture:0.1},{motion249:"20"},{constructor:42}])
      assert.throws(()=>catalog.styleLua({...p,meter}));
    for (const event of [{action:"adjust"},{action:"heal"},{action:"event75",count:10001},
      {action:"capture",expect:[2,1,1]},{action:"decay",amount:-5},{action:"adjust",amount:10001}])
      assert.throws(()=>catalog.runStyle(p,{events:[event]}));
    assert.throws(()=>catalog.runStyle(p,{events:Array(7).fill({action:"decay",count:10000})}));
    assert.throws(()=>catalog.runStyle(p,{points:-1,events:test.events}));
    assert.match(catalog.styleLua(p),/event75 = 450/);
    const one={...catalog.blank(),meter:{decay:4}};
    assert.deepEqual(catalog.targets(one),[catalog.data.style]);
    assert.throws(()=>catalog.merge(one,p),/Conflict/);
    assert.deepEqual(catalog.merge(one,p,()=>"incoming"),p);
    const file=tools.data.style;
    const readOut=async recipe=>Buffer.from((await tools.build(read,recipe)).get("installed/"+file));
    const output=await readOut(p);
    const recovered=await tools.recover(read,[file],()=>output);
    assert.deepEqual(recovered,p);
    assert.deepEqual(await readOut(recovered),output);
    output.writeFloatLE(1250,64+18+24979*2);
    await assert.rejects(tools.recover(read,[file],()=>output),/threshold/);
  }
  const replacements=catalog.keybladeIndex("all","modified");
  assert.equal(replacements.models,36);
  assert.equal(replacements.entries.length,78);
  assert.equal(catalog.keybladeIndex().entries.length,450);
  assert(!replacements.entries.some(e=>/_(10|20|M0|R0)\b|W_EX200|\.mset|\.a\.us/.test(e.path)));
  const pack=await blades.keybladePack(()=>read(room),"all","full");
  assert.deepEqual([...pack.keys()],assets);
  assert.deepEqual(Buffer.from(pack.get(assets[0])),read(room));
  await assert.rejects(blades.keybladePack(k=>k===assets[2] ? null : read(room),"all","full"),/incompatible/);
  const dest="obj/W_EX010_30.mdlx", donor="obj/W_EX010_40.mdlx";
  const hd="remastered/"+donor+"/-0.dds", moved="remastered/"+dest+"/-0.dds";
  add(dest,[["old",Buffer.alloc(8,1),4],["tim_",Buffer.alloc(4,2),7],
    ["coll",Buffer.alloc(6,3),23],["ai",Buffer.alloc(2,4),3]]);
  add(donor,[["new",Buffer.alloc(17,5),4],["tim_",Buffer.alloc(7,6),7],["coll",Buffer.alloc(4,7),23]]);
  add(hd,[["test",Buffer.alloc(4,8)]]);
  const swapTools=createCombatTools({...tools.data,files});
  const looks={...tools.blank(),blades:{W_EX010_30:"W_EX010_40"}};
  assert.deepEqual(swapTools.targets(looks),[dest,moved]);
  assert.deepEqual(swapTools.merge(looks,tools.blank()),looks);
  const mod=await swapTools.build(read,looks);
  const rebuilt=Buffer.from(mod.get("installed/"+dest));
  for (const [i,n,value] of [[0,17,5],[1,7,6],[2,6,3],[3,2,4]]) {
    const offset=rebuilt.readUInt32LE(24+16*i);
    assert.equal(rebuilt.readUInt32LE(28+16*i),n);
    assert.deepEqual(rebuilt.subarray(offset,offset+n),Buffer.alloc(n,value));
  }
  assert.deepEqual(Buffer.from(mod.get("installed/"+moved)),read(hd));
  const extract=k=>mod.get("installed/"+k);
  assert.deepEqual(await swapTools.recover(read,[dest,moved],extract),looks);
  await assert.rejects(swapTools.recover(read,[dest],extract));
  await assert.rejects(swapTools.recover(read,[dest,moved],k=>k===dest ? Buffer.alloc(rebuilt.length) : extract(k)));
  await assert.rejects(swapTools.build(k=>k===hd ? null : read(k),looks),/incompatible/);
  for (const bad of [[],null,{"../x":"W_EX010_30"},{W_EX010_30:"W_EX010"},{W_EX010_30:"../x"}])
    assert.throws(()=>swapTools.validate({...looks,blades:bad}));
  const opposite={...looks,blades:{W_EX010_40:"W_EX010_30"}};
  assert.deepEqual(swapTools.merge(looks,opposite).blades,{...looks.blades,...opposite.blades});
  const clash={...looks,blades:{W_EX010_30:"W_EX010_30"}};
  assert.throws(()=>swapTools.merge(looks,clash),/Conflict/);
  assert.deepEqual(swapTools.merge(looks,clash,()=>"incoming"),clash);
  assert.deepEqual(Buffer.from((await swapTools.build(read,clash)).get("installed/"+dest)),read(dest));
  assert.equal(catalog.keybladePlan({W_EX010_30:"W_EX010_D0"}).size,8);
  assert.equal(catalog.keybladePlan({W_EX200:"W_EX010_D0"}).size,4);
  const complete=catalog.assignKeyblade(catalog.blank(),"all","all");
  assert.equal(complete.changes.length,18);
  assert.equal(complete.outputs.length,78);
  assert.deepEqual(complete.untouched,[]);
  assert.equal(catalog.assignKeyblade(complete.recipe,"all","all").changes.length,0);
  const preview=catalog.assignKeyblade(catalog.blank(),"W_EX010_40","W_EX010_30");
  assert.deepEqual(preview.outputs,["obj/W_EX010_30.mdlx","obj/W_EX010_30_WI.mdlx"]);
  assert.equal(preview.untouched.length,4);
  assert.equal(preview.inputs.length,4);
  assert.deepEqual(preview.recipe.blades,{W_EX010_30:"W_EX010_40"});
  assert.throws(()=>catalog.assignKeyblade(catalog.blank(),"W_EX010","W_EX010_30"));
  assert.throws(()=>catalog.assignKeyblade(catalog.blank(),"W_EX010_30","../obj"));
  const scene={...tools.blank(),edits:[[room,"0/0/0","X",1.25],[room,"0/0/0","Delay",-2],
    [mission,"header","BonusReward",42],[mission,"command/0","Parameter 3",17]]};
  assert.deepEqual(tools.targets(scene),[room,mission]);
  const records=new Map();
  for (const path of [room,mission]) records.set(path,tools.encounter(path,await tools.source(read,path)));
  {
    const sys=tools.encounter(system,await tools.source(read,system));
    records.set(system,sys);
    assert.deepEqual([...sys.keys()],["cmd/37","item/480","item/433","stat/123"]);
    assert.equal(sys.get("item/480").field("Stat"),123);
    const stats=tools.importCsv(null,scene,"Row,Ability,Attack\nstat/123,433,9",records).recipe;
    const tuned=tools.importCsv(null,stats,"Row,Range,Cost\ncmd/37,12.5,8",records).recipe;
    const mixed=tools.importCsv(null,tuned,"Row,ShopBuy,Command\nitem/480,200,37",records).recipe;
    for (const name of ["cmd","item","stat"]) {
      const sheet=tools.exportCsv(null,mixed,name,records);
      assert.deepEqual(tools.importCsv(null,mixed,sheet,records).changes,[]);
    }
    for (const [id,key,v] of [["stat/123","Ability",480],["stat/123","Attack",256],
      ["cmd/37","Cost",-1],["item/480","Command",38],["item/480","Stat",99],["item/480","Id",2]])
      assert.throws(()=>tools.importCsv(null,scene,"Row,"+key+"\n"+id+","+v,records));
    const changed=(await tools.build(read,mixed)).get("installed/"+system);
    const expected=Buffer.from(read(system));
    expected.writeFloatLE(12.5,48+8+16);
    expected[48+8+28]=8;
    expected.writeUInt16LE(200,104+8+12);
    expected.writeUInt16LE(37,104+8+16);
    expected.writeUInt16LE(433,104+64+2);
    expected[104+64+4]=9;
    assert.deepEqual(Buffer.from(changed),expected);
    const restored=await tools.recover(read,[system],()=>changed);
    assert.deepEqual((await tools.build(read,restored)).get("installed/"+system),changed);
    changed[104+4]=255;
    await assert.rejects(tools.recover(read,[system],()=>changed),/outside supported/);
    assert.equal(sys.get("stat/123").field("Attack"),0);
  }
  {
    const data=Buffer.alloc(148+2*124);
    data.writeUInt32LE(36);
    data.writeUInt32LE(272,4);
    data.writeUInt32LE(148,12);
    for (const pos of [148,272]) {
      data.writeFloatLE(44,pos+8);
      data.writeFloatLE(30,pos+16);
      data.writeFloatLE(pos===148 ? 70 : 40,pos+20);
      data.writeFloatLE(80,pos+24);
      data.writeFloatLE(280,pos+56);
      data.writeInt32LE(5,pos+100);
      data.writeInt32LE(10,pos+112);
    }
    const make=()=>bar([["pref",bar([["magi",data]])]]);
    const b=make(),api=createCombatTools({...tools.data,files:{[system]:[b.length,createHash("sha256").update(b).digest("hex")]}});
    const parse=bytes=>api.encounter(system,new DataView(Uint8Array.from(bytes).buffer));
    const rows=parse(b),scenes=new Map([[system,rows]]);
    assert.deepEqual([...rows.keys()],["magi/0","magi/2"]);
    const field=rows.get("magi/0").field;
    assert.equal(field("Burst3Hits"),10);
    const a=api.copySpell(scenes,api.blank(),"magi/2","magi/0","blizzard");
    assert.deepEqual(a.changes,[["magi/0","BlizzardSpeed",40,70]]);
    const {recipe}=api.importCsv(null,a.recipe,"Row,Burst2Hits,FireRadius\nmagi/0,2,215.5",scenes);
    const csv=api.exportCsv(null,recipe,"magi",scenes);
    assert.equal(api.importCsv(null,recipe,csv,scenes).changes.length,0);
    const changed=(await api.build(()=>b,recipe)).get("installed/"+system);
    const expected=Buffer.from(b);
    expected.writeFloatLE(70,64+272+20);
    expected.writeFloatLE(215.5,64+272);
    expected.writeInt32LE(2,64+272+100);
    assert.deepEqual(Buffer.from(changed),expected);
    const restored=await api.recover(()=>b,[system],()=>changed);
    assert.deepEqual((await api.build(()=>b,restored)).get("installed/"+system),changed);
    for (const bad of ["FireRadius,-1","Burst3Hits,2.5","MagnetHold,1e55"]) {
      const [key,v]=bad.split(",");
      assert.throws(()=>api.importCsv(null,recipe,"Row,"+key+"\nmagi/0,"+v,scenes));
    }
    for (const offset of [148,147,276,396]) {
      data.writeUInt32LE(offset,4);
      assert.throws(()=>parse(make()),/spell record/);
    }
    assert.throws(()=>api.copySpell(scenes,recipe,"magi/0","magi/2","ice"));
    const cast=(slot,params={},interval=0)=>{
      const attack={Id:248,SubId:slot*256,Power:100,Interval:interval,Switch:0};
      const atkp={ids:["1","2"],field:(id,k)=>id==="1" ? attack[k] :
        ({...attack,SubId:attack.SubId+1,Power:50,Switch:1})[k]};
      return api.volley(k=>k==="BlizzardTurn" ? .1 : field(k),atkp,{id:"magi/"+slot,x:200,z:0,...params},true);
    };
    assert.deepEqual(cast(0).actual,[[3,1,0,100]]);
    assert.deepEqual(cast(0,{},2).actual,[[3,1,0,100],[5,1,1,50],[7,1,0,100]]);
    assert.equal(cast(0,{wall:120}).shards[0].stop,"wall");
    assert.deepEqual(cast(0,{wall:120,expect:[]}).failed,[]);
    assert.deepEqual(cast(0,{expect:[]}).failed,["hits"]);
    assert.deepEqual(cast(0,{expect:[[3,1,0,99]]}).mismatch,{hit:1,expected:[3,1,0,99],actual:[3,1,0,100]});
    assert.equal(cast(11,{x:1000,z:350}).hits.length,5);
    assert.equal(cast(11,{x:1000,z:350,lock:false}).hits.length,0);
    assert.equal(cast(20,{x:0}).hits.length,7);
    assert.equal(cast(20,{x:0,player:true}).hits.length,1);
    assert.equal(cast(31,{shot:2}).shards[0].path[0][2],-40);
    assert.equal(cast(31,{shot:5}).hits.length,2);
    for (const bad of [{shot:0},{wall:-1},{id:"magi/21"},{r:-1},{expect:[1]},{lock:1},{drift:NaN},{extra:true}])
      assert.throws(()=>api.volleyCase(bad));
    const thunder=(slot,params={},values={},interval=0,normal)=>{
      const atkp={ids:[249,250,251],field:(id,k)=>({Id:id,SubId:slot*256,Power:id,Interval:interval,Switch:0})[k]};
      const spell={ThunderRadius:100,ThunderColumnHeight:300,ThunderColumnRadius:30,ThunderGroundCheck:150,
        ThunderDelay:6,ThunderDuration:10,...values};
      return api.volley(k=>spell[k],atkp,{spell:"thunder",id:"magi/"+slot,x:0,z:0,...params},false,normal);
    };
    assert.deepEqual(thunder(0).actual,[[6,1,250,0,250]]);
    assert.equal(thunder(0,{floor:null}).hits[0].attack,251);
    assert.equal(thunder(0,{y:150}).hits[0].attack,251);
    assert.equal(thunder(1,{y:140,h:0},{},0,()=>200).hits[0].attack,249);
    assert.equal(thunder(1,{y:140,h:0},{},0,()=>100).hits[0].attack,251);
    assert.deepEqual(thunder(11).bolts.map(b=>b.start),[6,14,22,30]);
    assert.deepEqual(thunder(20,{x:1000}).bolts.map(b=>b.x),[0,470,780,1000]);
    assert.deepEqual(thunder(20,{player:true}).hits.map(a=>a.frame),[6,38]);
    assert.equal(thunder(20,{lock:false}).bolts[3].x,800*Math.cos(Math.PI/4));
    assert.deepEqual(thunder(31,{seed:99}).bolts,thunder(31,{seed:99}).bolts);
    assert.notDeepEqual(thunder(30,{seed:98}).bolts,thunder(30,{seed:99}).bolts);
    assert.equal(thunder(31,{r:1000},{},5).hits.length,12);
    assert.equal(thunder(0,{},{ThunderDelay:2.5,ThunderDuration:.5}).hits.length,0);
    for (const bad of [{wall:5},{seed:0},{seed:2147483647},{floor:"flat"},{expect:[[1,2,3,4]]}])
      assert.throws(()=>thunder(0,bad));
    assert.throws(()=>thunder(0,{},{ThunderDuration:3601}));
    assert.throws(()=>api.spreadTest(null,null,null,{spell:"thunder",id:"magi/11"}),/Final Thunder/);
    assert.throws(()=>api.spreadTest(null,null,null,{id:"magi/31"}),/Final Thunder/);
    const table=Buffer.alloc(8+3*48);
    table.writeUInt32LE(3,4);
    const boltBattle=new DataView(Uint8Array.from(bar([["atkp",table]])).buffer);
    const {atkp}=catalog.rows(boltBattle);
    for (const id of atkp.ids) {
      atkp.field(id,"Id",249+Number(id));
      atkp.field(id,"SubId",31*256);
      atkp.field(id,"Power",100);
    }
    const spell={ThunderRadius:170,ThunderColumnHeight:340,ThunderColumnRadius:30,ThunderGroundCheck:150,
      ThunderDelay:6,ThunderDuration:10};
    const sample=new Map([[system,new Map([["magi/31",{field:(key,value)=>value ?? spell[key]}]])]]);
    const setup=require("../tools/khdmc/combat/thunder.json"),quick=require("../tools/khdmc/combat/quick-bolts.json");
    const spread=catalog.spreadTest(boltBattle,sample,quick,setup);
    assert.deepEqual([spread.more,spread.same,spread.less],[22,102,4]);
    assert.equal(new Set(spread.samples.map(s=>s.seed)).size,128);
    assert.deepEqual(catalog.runVolley(boltBattle,sample,quick,setup).actual,setup.expect);
    const worse=spread.samples.find(s=>s.editedHits<s.hits);
    assert.equal(catalog.runVolley(boltBattle,sample,quick,{...setup,seed:worse.seed}).hits.length,worse.editedHits);
    const values={FireRadius:200,FireHeight:80,FireLifetime:44,MagnetHeight:180,MagnetRadius:300,
      MagnetRise:.15,MagnetHold:40,MagnetFade:.5,ReflectRadius:110,ReflectBurstTime:28,ReflectEndTime:6,
      Burst1Radius:240,Burst1Height:150,Burst2Hits:5,Burst2Radius:300,Burst2Height:180,Burst3Hits:10};
    const attacks=[
      [502,0,50,18],[502,2,150,0],[502,30*256,100,18],[658,30*256,5,15],[976,30*256,50,12],
      [574,0,10,10],[667,0,10,0],[576,0,10,10],[576,1,10,10],[668,0,550,0]
    ].map(([Id,SubId,Power,Interval])=>({Id,SubId,Power,Interval,Switch:0,KnockbackStrength1:7,KnockbackStrength2:-3}));
    const attackRows={ids:Object.keys(attacks),field:(row,key)=>attacks[row][key]};
    const area=(input,overrides={})=>catalog.volley(k=>overrides[k] ?? values[k],attackRows,input,true);
    const flame=require("../tools/khdmc/combat/fire.json"),mirror=require("../tools/khdmc/combat/reflect.json");
    const pull=require("../tools/khdmc/combat/magnet.json");
    assert.deepEqual(area(flame).actual,[[30,1,502,0,50]]);
    assert.deepEqual(area(flame,{FireRadius:260}).actual,flame.expect);
    const rings=area({spell:"fire",id:"magi/30",air:true,x:0,y:170});
    assert.equal(rings.areas[0].y,116.2);
    assert.deepEqual(rings.hits.map(h=>h.frame),[0,18,36]);
    assert.equal(area({spell:"fire",id:"magi/30",x:0,y:250,h:0}).hits[0].kind,"outer");
    assert.deepEqual(area({...mirror,id:"magi/1"},{Burst2Hits:4}).actual,mirror.expect);
    assert.equal(area({...mirror,fixedTier:true},{Burst2Hits:4}).hits.length,0);
    assert.equal(area({...mirror,blocks:0}).length,55);
    assert.deepEqual(area({...mirror,advance:1}).areas.map(s=>s.x),[0,55,83]);
    assert.equal(area(pull).caught,null);
    const caught=area(pull,{MagnetRadius:380});
    assert.deepEqual(caught.actual,pull.expect);
    assert(Math.abs(caught.path[16][0]-88.799813882)<1e-6);
    assert.equal(area({...pull,pull:false},{MagnetRadius:380}).hits.length,4);
    attacks[4].Power=0;
    assert.equal(area(pull,{MagnetRadius:380}).hits.length,4);
    for (const bad of [{...pull,id:"magi/11"},{...mirror,blocks:-1},{...mirror,fixedTier:0},{...flame,advance:NaN},
      {...flame,air:1},{...flame,wall:100},{...pull,pull:1},{...pull,seed:0},{spell:"unknown"}])
      assert.throws(()=>catalog.volleyCase(bad));
    assert.throws(()=>area(flame,{FireLifetime:4000}));
    const effect=(s,f,x=0,y=0,hits=0)=>api.spellEffect("magi/0",s,field,f,hits,{x,y,r:30,h:80});
    assert.equal(effect("fire",42).phase,"ended");
    assert.equal(effect("blizzard",20,910).overlap,true);
    assert.equal(effect("blizzard",20,911).overlap,false);
    assert.equal(effect("blizzard",20,800,161).overlap,false);
    assert.equal(effect("blizzard",20,800).reach,1240);
    assert.equal(effect("cure",0,279,1000).overlap,true);
    assert.equal(effect("cure",0,280).overlap,false);
    assert.deepEqual([0,1,4,5,9,10].map(n=>effect("reflect",0,0,0,n).tier),[0,1,1,2,2,3]);
    assert.throws(()=>effect("reflect",1,0,0,-1));
    assert.throws(()=>effect("fire",-1));
    assert.throws(()=>effect("bad",0));
    const view=(group,frame,fields)=>api.spellEffect("magi/0",group,k=>fields[k] ?? 0,frame,5);
    assert.deepEqual(view("thunder",4,{ThunderDelay:4,ThunderDuration:2,ThunderColumnHeight:200}).shapes.map(s=>s.y),[0,200]);
    assert.equal(view("magnet",17,{MagnetRise:0.5,MagnetHold:0.5,MagnetFade:1}).phase,"fade");
    const burst={Burst2Hits:5,Burst3Hits:10,Burst2Radius:80,ReflectBurstTime:2,ReflectEndTime:2};
    assert.equal(view("reflect",56,burst).shapes[0].r,80);
    assert.equal(view("reflect",57,burst).shapes[0].r,100);
    assert.equal(view("reflect",59,burst).phase,"ended");
  }
  {
    // A nested preference archive with a null pointer, a shared slot and out-of-order slots.
    const party=Buffer.alloc(20+2*52), growth=Buffer.alloc(12+2*68);
    [4,0,72,20,20].forEach((n,i)=>party.writeUInt32LE(n,i*4));
    [2,12,80].forEach((n,i)=>growth.writeUInt32LE(n,i*4));
    party.writeFloatLE(8,24);
    party.writeFloatLE(12,76);
    growth.writeFloatLE(9,76);
    const player=Buffer.alloc(12+116);
    player.writeUInt32LE(2);
    player.writeUInt32LE(12,8);
    player.writeFloatLE(16,12+88);
    const pref=bar([["prty",party,2],["fmab",growth,2],["plyr",player,2]]);
    const input=bar([["pref",pref,1]]);
    const view=new DataView(Uint8Array.from(input).buffer);
    const motion=createCombatTools({...tools.data,files:{...files,[system]:[input.length,createHash("sha256").update(input).digest("hex")]}});
    const rows=motion.encounter(system,view), scenes=new Map([[system,rows]]);
    assert.deepEqual([...rows.keys()],["prty/0","prty/1","fmab/0","fmab/1","plyr/0"]);
    assert.deepEqual(rows.get("plyr/0").slots,[1]);
    assert.equal(rows.get("plyr/0").field("BlowRecoveryTime"),16);
    assert.throws(()=>motion.importCsv(null,motion.blank(),"Row,BlowRecoveryV\nplyr/0,-2",scenes));
    assert.deepEqual(rows.get("prty/0").slots,[2,3]);
    const objects=Buffer.alloc(8+96*2);
    objects.writeUInt32LE(2,4);
    objects.writeUInt32LE(901,8);
    objects.write("P_TEST",16);
    objects.writeUInt16LE(3,8+78);
    const links=motion.movementLinks(rows,new DataView(Uint8Array.from(objects).buffer));
    assert.deepEqual(links.get("prty/0"),[{object:901,slot:3,model:"P_TEST"}]);
    const first=motion.importCsv(null,motion.blank(),"Row,RunSpeed\nprty/1,10.5",scenes).recipe;
    const copy=motion.copyMovement(scenes,first,"prty/1","prty/0","ground");
    assert.deepEqual(copy.changes,[["prty/0","RunSpeed",8,10.5]]);
    assert.equal(first.edits.length,1);
    assert.equal(rows.get("prty/0").field("RunSpeed"),8);
    assert.throws(()=>motion.copyMovement(scenes,first,"prty/1","fmab/0","all"));
    assert.throws(()=>motion.copyMovement(scenes,first,"prty/1","prty/0","roll"));
    const roll=motion.copyMovement(scenes,copy.recipe,"fmab/0","fmab/1","roll");
    for (const sheet of ["fmab","prty","plyr"]) {
      const csv=motion.exportCsv(null,roll.recipe,sheet,scenes);
      assert.deepEqual(motion.importCsv(null,roll.recipe,csv,scenes).changes,[]);
    }
    const bytes=(await motion.build(()=>input,roll.recipe)).get("installed/"+system);
    const expected=Buffer.from(input);
    expected.writeFloatLE(10.5,32+64+24);
    expected.writeFloatLE(10.5,32+64+76);
    expected.writeFloatLE(9,32+64+party.length+80+64);
    assert.deepEqual(Buffer.from(bytes),expected);
    const p=await motion.recover(()=>input,[system],()=>bytes);
    assert.deepEqual((await motion.build(()=>input,p)).get("installed/"+system),bytes);
    bytes[32+64+8]=255;
    await assert.rejects(motion.recover(()=>input,[system],()=>bytes),/outside supported/);
    view.setUint32(32+64+8,21,true);
    assert.throws(()=>motion.encounter(system,view),/offset/);
  }
  {
    const path="00objentry.bin", raw=Buffer.alloc(8+3*96);
    raw.writeUInt32LE(3,4);
    for (const [i,id] of [11,23,41].entries()) {
      const pos=8+96*i;
      raw.writeUInt32LE(id,pos);
      raw.write("P_"+id,pos+8);
      if (i<2) raw.write("A_"+id+".mset",pos+40);
      raw.writeUInt16LE(i+1,pos+78);
    }
    raw.writeUInt16LE(23,8+88);
    const api=createCombatTools({...tools.data,files:{...files,[path]:[raw.length,createHash("sha256").update(raw).digest("hex")]}});
    const objects=api.encounter(path,await api.source(()=>raw,path));
    const scenes=new Map([[path,objects],[system,new Map([["prty/0",{slots:[1]}],["prty/1",{slots:[2]}]])]]);
    const left=api.copyObject(scenes,api.blank(),23,11,"loadout");
    assert.deepEqual(left.changes,[["objects/11","ModelFrom",11,23],["objects/11","AnimationFrom",11,23],["objects/11","NeoMoveset",1,2]]);
    const right=api.copyObject(scenes,api.blank(),11,23,"loadout");
    const swap=api.merge(left.recipe,right.recipe);
    const pair=api.copyObject(scenes,api.blank(),23,11,"loadout",true);
    assert.equal(pair.changes.length,6);
    assert.deepEqual(api.copyObject(scenes,pair.recipe,23,11,"loadout",true).recipe.edits,[]);
    assert.deepEqual(await api.build(()=>raw,pair.recipe),await api.build(()=>raw,swap));
    scenes.set(room,records.get(room));
    const report=api.objectReport(scenes,{...swap,edits:[...swap.edits,[room,"0/0/0","Object",11]]});
    assert.equal(report.roomsScanned,1);
    assert.deepEqual(report.objects[11],{object:11,model:"P_23",animation:"A_23.mset",slot:2,
      movement:"prty/1",spawns:[23],rooms:{[room]:["0/0/0"]}});
    assert.deepEqual(report.objects[23].parents,[11]);
    const links=api.movementLinks(scenes.get(system),objects,swap);
    assert.deepEqual(links.get("prty/0"),[{object:23,slot:1,model:"P_11"}]);
    assert.deepEqual(links.get("prty/1"),[{object:11,slot:2,model:"P_23"}]);
    const csv=api.exportCsv(null,swap,"objects",scenes);
    assert.deepEqual(api.importCsv(null,swap,csv,scenes).changes,[]);
    const p=api.importCsv(null,swap,"Row,Weight,AnimationFrom\nobjects/23,25.5,0",scenes).recipe;
    const changed=(await api.build(()=>raw,p)).get("installed/"+path);
    const expected=Buffer.from(raw);
    raw.copy(expected,16,112,176);
    raw.copy(expected,112,16,48);
    expected.fill(0,144,176);
    expected.writeUInt16LE(2,86);
    expected.writeUInt16LE(1,182);
    expected.writeFloatLE(25.5,184);
    assert.deepEqual(Buffer.from(changed),expected);
    assert.equal(objects.get("objects/11").field("ModelFrom"),11);
    const restored=await api.recover(()=>raw,[path],()=>changed);
    assert.deepEqual((await api.build(()=>raw,restored)).get("installed/"+path),changed);
    for (const [k,v] of [["ModelFrom",0],["AnimationFrom",99],["Spawn1",11],["Spawn2",99],["NeoMoveset",999],["Padding",1]])
      assert.throws(()=>api.importCsv(null,swap,"Row,"+k+"\nobjects/23,"+v,scenes));
    await assert.rejects(api.build(()=>raw,{...swap,edits:[...swap.edits,[path,"objects/23","Spawn1",11]]}),/cycle/);
    changed[16]=0xff;
    await assert.rejects(api.recover(()=>raw,[path],()=>changed),/unsupported|Unknown/i);
  }
  {
    const path="obj/P_TEST.mset", motion=Buffer.alloc(320);
    motion.writeInt32LE(60,164);
    const triggers=Buffer.from([2,1,18,0, 10,0,20,0,11,1,0,0, 15,0,255,255,50,0, 22,0,17,1,8,0]);
    const clip=bar([["hit",motion,9],["hit",triggers,16]]);
    const file=bar([["A",clip,17],["B",Buffer.alloc(0),17],["C",bar([["D",clip,17]]),20]]);
    // Two slots point at one block, whose trigger tail exceeds the listed slot size.
    file.writeUInt32LE(clip.length-8,28);
    file.writeUInt32LE(64,40);
    file.writeUInt32LE(clip.length,44);
    const api=createCombatTools({...tools.data,files:{...files,[path]:[file.length,createHash("sha256").update(file).digest("hex")]}});
    const rows=api.encounter(path,await api.source(()=>file,path)), scenes=new Map([[path,rows]]);
    assert.equal(rows.size,6);
    assert.deepEqual(rows.get("0/range/0").motion.slots,["0","1"]);
    assert.equal(rows.get("2.0/frame/0").field("Param1"),8);
    const shifted=api.shiftMotion(scenes,api.blank(),path,"1","combo",-4);
    assert.equal(shifted.changes.length,3);
    const p=api.importCsv(null,shifted.recipe,"Row,Frame,Param1\nevents/"+path+"#2.0/frame/0,31,-12",scenes).recipe;
    for (const name of ["windows","events"])
      assert.deepEqual(api.importCsv(null,p,api.exportCsv(null,p,name,scenes),scenes).changes,[]);
    const bytes=(await api.build(()=>file,p)).get("installed/"+path);
    const expected=Buffer.from(file), start=64+48+320;
    expected.writeInt16LE(6,start+4);
    expected.writeInt16LE(16,start+6);
    expected.writeInt16LE(11,start+12);
    expected.writeInt16LE(31,file.length-6);
    expected.writeInt16LE(-12,file.length-2);
    assert.deepEqual(Buffer.from(bytes),expected);
    const restored=await api.recover(()=>file,[path],()=>bytes);
    assert.deepEqual((await api.build(()=>file,restored)).get("installed/"+path),bytes);
    assert.equal(rows.get("0/range/0").field("Start"),10);
    assert.throws(()=>api.shiftMotion(scenes,p,path,"0","all",-7));
    assert.throws(()=>api.shiftMotion(scenes,p,path,"2.0","frames",42));
    assert.throws(()=>api.importCsv(null,p,"Row,End\nwindows/"+path+"#0/range/0,5",scenes));
    for (const [id,k,v] of [["0/range/0","End",6],["0/frame/0","Frame",61],["1/range/0","Start",6],["0/frame/0","Param2",1]])
      await assert.rejects(api.build(()=>file,{...p,edits:[...p.edits.filter(e=>e[1]!==id || e[2]!==k),[path,id,k,v]]}));
    bytes[start+8]=50;
    await assert.rejects(api.recover(()=>file,[path],()=>bytes),/outside supported/);
    const malformed=Buffer.from(file);
    malformed.writeUInt32LE(triggers.length+1,64+44);
    assert.throws(()=>api.encounter(path,new DataView(Uint8Array.from(malformed).buffer)));
  }
  {
    const actor="obj/mixed.mdlx", blade="obj/W_EX010_50.mdlx";
    const shapes=Buffer.alloc(64+4*20);
    shapes.writeUInt32LE(4);
    for (let i=0;i<4;i++) {
      const at=64+i*20;
      shapes[at]=i===3 ? 2 : 1;
      shapes[at+4]=i===2 ? 2 : 6;
      shapes[at+5]=3;
      shapes[at+6]=i+1;
      shapes.writeInt16LE(-45,at+8);
      shapes.writeInt16LE(20,at+16);
      shapes.writeInt16LE(20,at+18);
    }
    const models={
      [actor]:bar([["ai",script,3],["coll",shapes,23]]),
      [blade]:bar([["old",Buffer.alloc(8,1),4],["tim_",Buffer.alloc(4,2),7],["coll",shapes,23]])
    };
    const lookup=k=>models[k] || read(k);
    const meta=Object.fromEntries(Object.entries(models).map(([k,b])=>[k,[b.length,createHash("sha256").update(b).digest("hex")]]));
    const api=createCombatTools({...tools.data,files:{...files,...meta},actors:{[actor]:tools.data.actors["obj/test.mdlx"]}});
    for (const path of [actor,blade]) {
      const rows=api.encounter(path,await api.source(lookup,path)), scenes=new Map([[path,rows]]);
      const {recipe,changes}=api.scaleHitboxes(scenes,api.blank(),path,"shape/0",125);
      assert.equal(changes.length,4);
      assert.deepEqual(api.enemyFiles(recipe),[]);
      const csv="Row,X,PositionHeight\nhitboxes/"+path+"#shape/0,-70,12";
      const edited=api.importCsv(null,recipe,csv,scenes).recipe;
      const report=api.hitboxes(path,rows,edited);
      assert.deepEqual(report.map(s=>s.fields.Radius),[25,25,20,20]);
      assert.equal(report[0].fields.X,-70);
      assert.equal(report[0].fields.PositionHeight,12);
      assert.deepEqual(api.importCsv(null,edited,api.exportCsv(null,edited,"hitboxes",scenes),scenes).changes,[]);
      const shared=path===actor ? {...api.blank(),enemies:[path],edits:[[path,"10","Harder",1]]} :
        {...api.blank(),blades:{W_EX010_50:"W_EX010_40"}};
      for (const p of [edited,api.merge(edited,shared)]) {
        const result=await api.build(lookup,p), output=k=>result.get("installed/"+k);
        const names=[...result.keys()].filter(k=>k.startsWith("installed/")).map(k=>k.slice(10));
        assert.equal(api.targets(p).length,names.length);
        const bytes=Buffer.from(output(path)), start=bytes.readUInt32LE(path===actor ? 40 : 56)+64;
        assert.equal(bytes.readInt16LE(start+8),-70);
        assert.equal(bytes.readInt16LE(start+16),25);
        assert.equal(bytes.readInt16LE(start+20+18),25);
        assert.equal(bytes.readInt16LE(start+40+16),20);
        const recovered=await api.recover(lookup,names,output);
        const rebuilt=await api.build(lookup,recovered);
        for (const key of names) assert.deepEqual(rebuilt.get("installed/"+key),output(key));
        bytes[start+4]=9;
        await assert.rejects(api.recover(lookup,names,k=>k===path ? bytes : output(k)));
      }
      for (const [key,v] of [["Radius",-1],["Height",32768],["X",1.5],["Bone",2]])
        await assert.rejects(api.build(lookup,{...api.blank(),edits:[[path,"shape/1",key,v]]}));
      for (const scale of [0,-1,1.2,1001]) assert.throws(()=>api.scaleHitboxes(scenes,recipe,path,"shape/0",scale));
      const large={...api.blank(),edits:[[path,"shape/0","Radius",32000]]};
      assert.throws(()=>api.scaleHitboxes(scenes,large,path,"shape/0",150));
      assert.equal(rows.get("shape/0").field("Radius"),20);
      const malformed=Buffer.from(models[path]);
      malformed.writeUInt32LE(5,malformed.readUInt32LE(path===actor ? 40 : 56));
      assert.throws(()=>api.encounter(path,new DataView(Uint8Array.from(malformed).buffer)));
    }
  }
  {
    const path="obj/W_EX010.mset", other="obj/test.mset";
    const table=Buffer.alloc(8+48*4), routes=Buffer.alloc(20+68);
    table.writeUInt32LE(4,4);
    for (const [i,id,value] of [[0,7,90],[1,7,15],[2,8,0],[3,9,40000]]) {
      table.writeUInt16LE(id,8+48*i+2);
      table.writeUInt16LE(value,8+48*i+6);
    }
    routes.writeUInt32LE(2,4);
    routes.writeUInt32LE(16,12);
    routes.writeUInt32LE(1,16);
    routes.writeUInt16LE(1,28);
    const motion=Buffer.alloc(320);
    motion.writeInt32LE(40,164);
    const triggers=Buffer.from([3,0,34,0, 4,0,8,0,10,2,7,0,3,0, 10,0,14,0,33,2,7,0,4,0, 15,0,20,0,10,2,42,0,5,0]);
    const clip=bar([["test",motion,9],["hit",triggers,16]]);
    const file=bar([["one",clip,17],...Array(4).fill(["two",Buffer.alloc(0),17])]);
    file.writeUInt32LE(96,88);
    file.writeUInt32LE(clip.length,92);
    const data={"00battle.bin":bar([["atkp",table],["ptya",routes]]),[path]:file,[other]:file};
    const meta=Object.fromEntries(Object.entries(data).map(([k,b])=>[k,[b.length,createHash("sha256").update(b).digest("hex")]]));
    const api=createCombatTools({...catalog.data,files:meta}), input=k=>data[k];
    const source=await api.source(input,api.battle), scenes=new Map();
    for (const k of [path,other]) scenes.set(k,api.encounter(k,await api.source(input,k)));
    const report=p=>api.attackReport(source,scenes,p).attacks;
    const edit=(p,...args)=>api.editAttack(source,scenes,p,...args);
    const base=api.blank(), [a,b,,missing]=report(base);
    const patch={...base,edits:[["atkp","2","Power",123],["atkp","2","RevengeDamage",5]]};
    const filesOut=await api.attackPatch(input,patch);
    assert.deepEqual([...filesOut.keys()],["mod.yml","attacks.yml"]);
    assert.equal(new TextDecoder().decode(filesOut.get("attacks.yml")),"- Id: 8\n  SubId: 0\n  Power: 123\n  RevengeDamage: 5\n");
    await assert.rejects(api.attackPatch(input,{...base,edits:[["atkp","0","Power",12]]}),/repeated/);
    for (const invalid of [base,{...patch,exp:2},{...patch,glow:5600},{...patch,edits:[["atkp","2","Id",4]]}])
      await assert.rejects(api.attackPatch(input,invalid),/only attack/);
    assert.deepEqual(a.variants.map(v=>[v.row,v.SubId,v.Power]),[["0",0,90],["1",0,15]]);
    assert.deepEqual(a.windows.map(w=>w.routes),[["1/0"],["1/0"],[],[]]);
    assert.deepEqual(a.windows[0].slots,["0","4"]);
    assert.equal(missing.id,42);
    assert.equal(missing.variants.length,0);
    const all=edit(base,7,"remap",8,"all");
    assert.equal(all.changes.length,4);
    const reversed={...all.recipe,edits:[...all.recipe.edits].reverse()};
    assert.deepEqual(api.zip(await api.build(input,all.recipe)),api.zip(await api.build(input,reversed)));
    assert.equal(edit(base,7,"remap",8,other).changes.length,2);
    assert.equal(edit(base,42,"remap",8,path).changes.length,1);
    assert.equal(edit(base,b.id,"scale",200).changes.length,0);
    const scaled=edit(base,7,"scale",150).recipe;
    const scope=path+"#0/range/1";
    const next=edit(scaled,7,"remap",8,scope).recipe;
    assert.deepEqual(report(next)[0].variants.map(v=>v.Power),[135,23]);
    assert.equal(report(next)[1].windows[0].group,4);
    assert.deepEqual(edit(next,8,"remap",7,scope).recipe,scaled);
    const changed={...next,edits:[...next.edits,["atkp","0","Id",8],["ptya","1/0","Motion",3],[path,"0/range/1","Start",11]]};
    const current=report(changed).find(x=>x.id===8);
    assert.deepEqual(current.variants.map(v=>v.row),["0","2"]);
    assert.equal(current.windows[0].start,11);
    assert.deepEqual(current.windows[0].routes,[]);
    const result=await api.build(input,next);
    const expected=Buffer.from(file);
    expected.writeInt16LE(8,96+48+320+4+10+6);
    assert.deepEqual(Buffer.from(result.get("installed/"+path)),expected);
    const saved=await api.recover(input,[api.battle,path],k=>result.get("installed/"+k));
    assert.deepEqual(saved,next);
    assert.deepEqual(report(base)[0],a);
    for (const args of [[7,"scale",0],[7,"scale",3.2],[9,"scale",200],[42,"scale",100],
      [7,"remap",42,path],[7,"remap",7,path],[7,"remap",8,path+"#4/range/0"],[7,"remap",8,"unknown"]])
      assert.throws(()=>edit(base,...args));
  }
  {
    const player=Buffer.alloc(8+128), bonus=Buffer.alloc(8+16), form=Buffer.alloc(8+8);
    for (const part of [player,bonus,form]) part.writeUInt32LE(1,4);
    player[13]=5;
    player.writeUInt16LE(32768+265,20);
    player.writeUInt16LE(265,22);
    player.writeUInt16LE(480,24);
    bonus.writeUInt16LE(265,16);
    bonus.writeUInt16LE(480,18);
    form.writeUInt16LE(265,10);
    const sys=Buffer.alloc(8+3*24+8+16);
    sys.writeUInt32LE(3,4);
    for (const [at,id,type,stat] of [[8,480,2,123],[32,265,19,770],[56,266,19,512]]) {
      sys.writeUInt16LE(id,at);
      sys[at+2]=type;
      sys[at+4]=93;
      sys.writeUInt16LE(stat,at+6);
    }
    sys.writeUInt16LE(32775,40);
    sys.writeUInt32LE(1,84);
    sys.writeUInt16LE(123,88);
    sys.writeUInt16LE(265,90);
    const message=Buffer.alloc(22);
    message.writeUInt32LE(1);
    message.writeUInt32LE(1,4);
    message.writeUInt32LE(7,8);
    message.writeUInt32LE(16,12);
    message.set([11,34,46,154,146,0],16);
    const testCombo=Buffer.alloc(16+68);
    testCombo.writeUInt32LE(1,4);
    testCombo.writeUInt32LE(12,8);
    testCombo.writeUInt32LE(1,12);
    testCombo.writeUInt16LE(93,80);
    const level=Buffer.alloc(16+16);
    level.writeUInt32LE(1,4);
    level.writeUInt32LE(3,8);
    level.writeUInt32LE(1,12);
    level.writeUInt16LE(265,24);
    const data={"00battle.bin":bar([["plrp",player],["bons",bonus],["lvup",level],["fmlv",form],["ptya",testCombo]]),
      [system]:bar([["item",sys]]),"msg/us/sys.bar":bar([["sys",message]])};
    const meta=Object.fromEntries(Object.entries(data).map(([key,b])=>[key,[b.length,createHash("sha256").update(b).digest("hex")]]));
    const api=createCombatTools({...catalog.data,files:meta}), input=k=>data[k], p=api.blank();
    const original=await api.source(input,api.battle), scenes=new Map([[system,api.encounter(system,await api.source(input,system))]]);
    const labels=await api.abilityLabels(input);
    assert.equal((await api.abilityLabels(k=>Buffer.alloc(data[k].length))).size,0);
    const report=p=>api.abilityReport(original,scenes,p,labels);
    const edit=(p,scope,value)=>api.editAbility(original,scenes,p,265,scope,value);
    const {abilities,players}=report(p);
    assert.equal(abilities[0].name,"Aa2");
    assert.equal(abilities[0].grants.length,6);
    assert.deepEqual(abilities[0].grants[0].equipment,[480]);
    assert.deepEqual(abilities.map(a=>a.routes),[["0/0"],["0/0"]]);
    assert.deepEqual(players[0].stats,[93]);
    const cost=edit(p,"ap",1);
    assert.deepEqual(cost.costs,[{row:"0",ap:5,before:3,after:1}]);
    assert.deepEqual(cost.changes,[["item/265","Stat",770,258]]);
    const equip=edit(cost.recipe,"equip","0/3").recipe;
    assert.equal(report(equip).players[0].spent,2);
    assert.equal(report(edit(equip,"store","0/3").recipe).players[0].spent,1);
    assert.deepEqual(edit(equip,"clear","0/3").recipe,cost.recipe);
    const swapped=edit(equip,"all",266);
    assert.equal(swapped.changes.length,7);
    assert.equal(report(swapped.recipe).players[0].spent,4);
    assert.deepEqual(edit(p,"plrp",266).changes,[["plrp/0","Items[0]",33033,33034],["plrp/0","Items[1]",265,266]]);
    assert.deepEqual(edit(p,"lvup/0/0/SwordAbility",266).changes,[["lvup/0/0","SwordAbility",265,266]]);
    for (const [scope,value] of [["ap",256],["ap",1.5],["ap",-1],["equip","0/2"],["store","0/32"],
      ["clear","0/4"],["all",480],["bons/0/BonusItem2",266],["bad",266]]) assert.throws(()=>edit(p,scope,value));
    const output=await api.build(input,swapped.recipe);
    const parsed=await api.recover(input,[api.battle,system],k=>output.get("installed/"+k));
    assert.deepEqual(await api.build(input,parsed),output);
    assert.deepEqual(report(p).players,players);
    const routes=Buffer.alloc(20+2*68);
    routes.writeUInt32LE(2,4);
    routes.writeUInt32LE(16,12);
    routes.writeUInt32LE(2,16);
    for (const [at,id] of [[20,1],[88,2]]) {
      routes[at]=routes[at+2]=id;
      routes[at+1]=3;
      routes[at+8]=id;
    }
    routes[24]=4;
    routes[84]=93;
    const battle=bar([["plrp",player],["bons",bonus],["lvup",level],["fmlv",form],["ptya",routes]]);
    const dataView=new DataView(Uint8Array.from(battle).buffer);
    const motion=Buffer.alloc(180);
    motion.writeInt32LE(20,164);
    const ranges=Buffer.from([3,0,22,0, 5,0,9,0,11,0, 8,0,12,0,50,0, 15,0,255,255,0,0]);
    const clip=bar([["mot",motion,9],["trig",ranges,16]]);
    const mset=bar(Array.from({length:9},(_,i)=>["swng",[4,8].includes(i) ? clip : Buffer.alloc(0),17]));
    const chainScenes=new Map([...scenes,[catalog.chainMotion,catalog.encounter(catalog.chainMotion,new DataView(Uint8Array.from(mset).buffer))]]);
    const presses=[0,4,5,10,19,25,45].map((frame,i)=>({frame,hit:i!==1,expect:[2,0,2,1,0,2,2][i]}));
    const run=(input={},edits=[])=>catalog.runChain(dataView,chainScenes,{...p,edits},{presses,...input});
    const chain=run();
    assert.deepEqual(chain.steps.map(s=>s.gate),["Start","Window closed","Combo","Combo","Finisher limit","Restart","Restart"]);
    assert.deepEqual(chain.failed,[]);
    assert.equal(chain.steps[3].scenario.swing,3);
    assert.equal(chain.steps[4].local,9);
    const special=[["ptya","1/0","Id",37],["ptya","1/0","Flags",0],["ptya","1/0","Type",0]];
    const sq={presses:[{frame:0},{frame:4,square:true},{frame:5,square:true,hit:false},{frame:6,square:true}]};
    const follow=run(sq,special);
    assert.deepEqual(follow.steps.map(s=>s.gate),["Start","Window closed","Miss","Square"]);
    assert.equal(follow.steps[3].swing,2);
    assert.equal(follow.steps[3].selected.motion,1);
    assert.equal(run(sq).steps[3].gate,"No Square route");
    assert.equal(run({presses:[{frame:0,square:true}]}).steps[0].gate,"Window closed");
    assert.throws(()=>run({presses:[{frame:0,square:1}]}));
    for (const opts of [{block:1},{block:true,air:true},{landing:0},{landing:1.5},{landing:30,air:true},{block:true,landing:2}])
      assert.throws(()=>run(opts));
    luaCheck(catalog.chainLua(follow),`
local events,failed=M.replay()
assert(#events==4 and #failed==0 and events[4].motion==1 and M.last==6)
local a=M.new()
assert(#a:advance(4)==2 and #a:advance(4)==0)
assert(not pcall(a.advance,a,3) and not pcall(a.advance,a,4.5))
local rest=a:advance(10)
assert(rest[1].gate=="Miss" and rest[2].input=="Square" and rest[2].swing==2)
rest[2].motion=0
assert(M.new():advance(6)[4].motion==1)
`);
    luaCheck(catalog.controllerLua(dataView,chainScenes,{...p,edits:special},sq),`
local steps,failed=M.replay()
assert(#failed==0 and steps[3].gate=="Miss" and steps[4].motion==1)
local a,b=M.new(),M.new()
assert(a:step(0,"attack").motion==2)
assert(a:step(5,"square",{hit=false}).gate=="Miss")
assert(a:step(6,"square",{hit=true}).slot==4)
assert(b:step(6,"square").gate=="Window closed")
assert(not pcall(b.step,b,6,"attack"))
for _,opts in ipairs({{touching=1},{hit="yes"},{distance=0/0},{cos=2},{target="typo"},{extra=1}}) do
    assert(not pcall(b.step,b,7,"attack",opts))
end
assert(not pcall(b.step,b,7,"typo") and b:step(7,"attack").motion==2)
`);
    {
      const test={presses:[{frame:0,expect:2},{frame:4,expect:2},{frame:11}]};
      const edit=catalog.openLink(dataView,chainScenes,p,test,2);
      assert.deepEqual(edit.changes,[["8/range/0","Start",5,4]]);
      assert.equal(edit.before.gate,"Window closed");
      assert.equal(edit.after.gate,"Combo");
      assert.deepEqual(edit.after.failed,[]);
      assert.deepEqual(catalog.pressBounds(test,2),{first:1,last:10});
      const scan=(press,a,b)=>catalog.pressScan(dataView,chainScenes,edit.recipe,test,press,a,b);
      const trials=scan(2,3,6);
      assert.deepEqual(trials.map(t=>[t.frame,t.before.motion,t.after.motion]),[[3,0,0],[4,0,2],[5,2,2],[6,2,2]]);
      assert.deepEqual(trials[0].after.failed,[3]);
      assert.equal(test.presses[1].frame,4);
      assert.equal(catalog.pressCsv(trials).trim().split("\r\n").length,5);
      for (const bad of [[0,0,2],[4,1,2],[2,0,2],[2,5,11],[2,5,4],[2,3.5,4],[3,6,246],[3,999999,1000000]])
        assert.throws(()=>scan(...bad));
      assert.throws(()=>catalog.openLink(dataView,chainScenes,p,{presses},2),/Miss/);
      assert.throws(()=>catalog.openLink(dataView,chainScenes,edit.recipe,test,2),/rejected/);
      assert.equal(run(test).steps[1].gate,"Window closed");
    }
    const earlier=run({},[[catalog.chainMotion,"8/range/0","Start",4]]);
    assert.equal(earlier.steps[1].gate,"Miss");
    assert.deepEqual(run({},[[catalog.chainMotion,"8/range/0","Start",6]]).failed,[5,10,19]);
    const stored=[["plrp","0","Items[0]",265]];
    assert.equal(run({},stored).steps[3].selected.motion,2);
    assert.equal(run({gear:[480]},stored).steps[3].selected.motion,1);
    assert.equal(run({gear:[480]},[...stored,[system,"stat/123","Ability",0]]).steps[3].selected.motion,2);
    for (const invalid of [{presses:[]},{presses:[{frame:0},{frame:0}]},{presses:[{frame:0,hit:1}]},
      {presses:[{frame:0,expect:-1}]},{presses:Array(65).fill({frame:0})},{gear:[265]},{extraItems:[480]},
      {player:1},{target:"bad"},{cos:2},{ability:93}]) assert.throws(()=>run(invalid));
    assert.throws(()=>run({contact:{}}),/W_EX010/);
    const table=Buffer.alloc(8+4*48);
    table.writeUInt32LE(4,4);
    for (const [i,id,sub,power,interval] of [[0,7,2,4,2],[1,7,0,12,3],[2,8,0,10,0],[3,7,0,99,1]]) {
      const at=8+i*48;
      table.writeUInt16LE(sub,at);
      table.writeUInt16LE(id,at+2);
      table.writeUInt16LE(power,at+6);
      table.writeUInt16LE(interval,at+38);
      table[at+41]=1;
      table[at+42]=2;
    }
    const enemies=Buffer.alloc(8+92), levels=Buffer.alloc(99*12);
    enemies.writeUInt32LE(1,4);
    enemies.writeUInt16LE(19,12);
    for (let i=0;i<7;i++) enemies.writeUInt16LE(100,80+i*2);
    for (let i=0;i<99;i++) {
      levels.writeUInt16LE(50,i*12);
      levels.writeUInt16LE(1234,i*12+6);
    }
    levels.writeUInt16LE(10,98*12+4);
    const raw=bar([["plrp",player],["bons",bonus],["lvup",level],["fmlv",form],["ptya",routes],
      ["atkp",table],["enmp",enemies],["lvpm",levels]]);
    const view=new DataView(Uint8Array.from(raw).buffer);
    function weapon(events) {
      const bytes=Buffer.from([events.length,0,4+10*events.length,0,
        ...events.flatMap(([a,b,id])=>[a,0,b,0,10,2,id,0,1,0])]);
      const anim=bar([["mot",motion,9],["trig",bytes,16]]);
      const file=bar(Array.from({length:9},(_,i)=>["test",i===8 ? anim : Buffer.alloc(0),17]));
      chainScenes.set(catalog.chainWeapon,catalog.encounter(catalog.chainWeapon,new DataView(Uint8Array.from(file).buffer)));
    }
    weapon([[2,9,7],[9,15,8]]);
    const simulate=(contact={},edits=[],times=[0])=>catalog.runChain(view,chainScenes,{...p,edits},
      {contact,presses:times.map(frame=>({frame}))});
    const result=simulate({expectHits:5,expectPower:40}).contact;
    assert.deepEqual(result.hits.map(h=>[h.frame,h.sub,h.copy]),[[2,0,1],[5,2,1],[7,2,1],[9,0,1],[10,0,2]]);
    assert.deepEqual([result.drive,result.revenge,result.failed],[5,10,[]]);
    {
      const breakout={limit:10,delay:4,expect:14};
      const test={contact:{breakout},presses:[{frame:0}]};
      const trace=simulate({breakout});
      assert.deepEqual(trace.contact.failed,[]);
      assert.deepEqual(trace.contact.breakout.events.map(e=>e.frame),[2,5,7,9,10,14]);
      assert.equal(simulate({breakout:{...breakout,drain:true}}).contact.breakout.frame,null);
      assert.deepEqual(simulate({breakout:{...breakout,expect:0}}).contact.failed,["breakout"]);
      for (const bad of [{delay:0},{limit:0},{start:-1},{expect:0.5},{drain:1},{delay:{path:"../a.mset",slot:1}}])
        assert.throws(()=>simulate({breakout:bad}));
      luaCheck(catalog.chainLua(trace),`local rows,f=M.replay()
assert(#f==0 and rows[#rows].kind=="breakout" and M.last==14)`);
      luaCheck(catalog.controllerLua(view,chainScenes,p,test),`local _,f,a=M.replay()
assert(#f==0 and a.meter.frame==14 and M.scan(1,1,1)[1].breakout==15)
local m=M.meter()
m:hit(0,10)
m:hit(4,1)
assert(m.frame==4 and m.value==10)
local k=M.meter()
k:hit(0,10,true)
assert(not k:advance(9) and not k.due)
assert(not pcall(k.hit,k,10,-1))`);
    }
    assert.deepEqual(simulate({from:3,until:9}).contact.hits.map(h=>h.frame),[3,6,8]);
    assert.deepEqual(simulate({expectHits:2,expectPower:1}).contact.failed,["hits","power"]);
    assert.equal(simulate({},[["atkp","1","Interval",0]]).contact.power,32);
    assert.equal(simulate({},[[catalog.chainWeapon,"8/range/1","Param1",7]]).contact.windows[1].twin,false);
    const miss=simulate({from:5},[],[0,5,6]);
    assert.deepEqual(miss.steps.map(s=>s.gate),["Start","Miss","Combo"]);
    assert.equal(miss.contact.windows[0].stop,6);
    assert.equal(simulate({from:5,link:false},[],[0,5]).steps[1].gate,"Combo");
    assert.equal(simulate({from:5},[["atkp","1","Power",0]], [0,6]).steps[1].gate,"Miss");
    for (const bad of [{from:-1},{until:0},{link:1},{expectPower:-1},{expectHits:2.5},{unknown:true}])
      assert.throws(()=>simulate(bad));
    const enemy={row:0,level:99,expectDamage:14};
    const damage=(edits=[],options={})=>catalog.runChain(view,chainScenes,{...p,edits:[
      ["lvup","0/0","Strength",30],["lvup","0/0","Magic",90],[system,"stat/123","Attack",10],...edits]},
      {gear:[480],contact:{enemy:{...enemy,...options}},presses:[{frame:0}]}).contact;
    const baseDamage=damage();
    assert.deepEqual(baseDamage.hits.map(h=>[h.damage,h.remaining]),[[4,6],[2,4],[2,2],[3,0],[3,0]]);
    assert.deepEqual([baseDamage.damage.hp,baseDamage.damage.ko,baseDamage.failed],[10,9,[]]);
    const controller={gear:[480],contact:{expectHits:5,expectPower:40,enemy},presses:[{frame:0}]};
    const strength={...p,edits:[["lvup","0/0","Strength",30],[system,"stat/123","Attack",10]]};
    {
      const blade="obj/W_EX010_30.mdlx",keys=[{frame:0,z:200},{frame:5,z:140}];
      const c={blade,keys};
      assert.throws(()=>simulate(c),/P_EX100.mdlx/);
      for (const bad of [{blade},{keys},{blade:"../W_EX010.mdlx",keys},{blade,keys:[{frame:1}]},
        {blade,keys:[{frame:0,x:NaN}]},{blade,keys:[{frame:0,guard:true}]}]) assert.throws(()=>simulate(bad));
      const skeleton=Buffer.alloc(162),shape=Buffer.alloc(84);
      skeleton.writeUInt16LE(1,160);
      shape.writeUInt32LE(1,0);
      shape[64]=1;shape[68]=6;shape[69]=3;
      shape.writeUInt16LE(10,80);
      const mdlx=bar([["modl",skeleton,4],["coll",shape,23]]);
      for (const path of [catalog.chainModel,blade])
        chainScenes.set(path,catalog.encounter(path,new DataView(Uint8Array.from(mdlx).buffer)));
      assert.throws(()=>simulate(c),/P_EX100.skrp/);
      const pose=new DataView(new ArrayBuffer(24+15*96));
      chainScenes.set(catalog.chainPose,pose);
      [0x50524b53,1,1,2,8+15*65536,24].forEach((n,i)=>pose.setUint32(i*4,n,true));
      for (let f=0;f<15;f++) pose.setFloat32(24+96*f+48+44,f===6 ? 99 : 100,true);
      const r=simulate(c).contact;
      assert.deepEqual(r.windows[0].spans,[[5,6],[7,9]]);
      assert.deepEqual(r.hits.map(h=>h.frame),[5,8,9,10]);
      assert.equal(r.hits[0].shape,"shape/0");
      assert.equal(simulate(c,[[blade,"shape/0","Radius",22]]).contact.hits[0].frame,4);
      const trace=(contact=c,presses=[{frame:0}],recipe=p)=>catalog.bladeTrace(view,chainScenes,recipe,{contact,presses});
      const path=trace();
      assert.deepEqual(path.result.contact,r);
      const moving={contact:c,presses:[{frame:0},{frame:5},{frame:12}]};
      for (const {frame,after} of catalog.pressScan(view,chainScenes,p,moving,2,2,10)) {
        const replay=simulate(c,[],[0,frame,12]);
        assert.deepEqual(after.route,replay.steps.map(s=>s.selected?.motion ?? 0));
        assert.equal(after.hits,replay.contact.hits.length);
        assert.equal(after.power,replay.contact.power);
      }
      assert.equal(path.inspect(4).fit.radius,22);
      assert.equal(path.inspect(5).status,"Hit");
      assert.equal(path.inspect(6).fit.radius,11);
      assert.equal(path.inspect(7).status,"Overlap without a new hit");
      assert.equal(path.inspect(15).status,"Outside window");
      assert.throws(()=>trace({}),/Choose a blade/);
      assert.throws(()=>path.inspect(-1));
      assert.throws(()=>path.resize(5));
      assert.throws(()=>path.resize(7));
      const off=trace(c,[{frame:0,touching:false}]);
      assert.equal(off.inspect(5).status,"Contact off");
      assert.throws(()=>off.resize(4));
      assert.equal(trace({...c,from:5}).inspect(4).status,"Contact off");
      assert.equal(trace({...c,until:4}).inspect(4).status,"Outside window");
      assert.equal(trace({...c,keys:[{frame:0,z:100000}]}).inspect(4).fit,undefined);
      const fit=path.resize(4);
      assert.deepEqual(fit.changes,[["shape/0","Radius",10,22]]);
      assert.equal(fit.hits[0],4);
      assert.equal(trace(c,undefined,fit.recipe).inspect(4).status,"Hit");
      assert.equal(path.inspect(4).status,"Clear");
      const csv=path.csv().trim().split("\r\n").slice(1).map(line=>line.split(","));
      assert.equal(csv.length,13);
      assert.deepEqual(csv[2].slice(-4),["1","0","0","22"]);
      assert.deepEqual(csv[3].slice(-4),["1","1","1",""]);
      assert.equal(csv.reduce((n,c)=>n+Number(c.at(-2)),0),r.hits.length);
      assert.equal(trace(c,[{frame:0},{frame:5},{frame:6}]).inspect(6).status,"Outside window");
      assert.equal(simulate(c,[],[0,5,6]).steps[1].gate,"Miss");
      assert.equal(simulate(c,[],[0,5,6]).steps[2].gate,"Combo");
      luaCheck(catalog.controllerLua(view,chainScenes,p,{contact:c,presses:[{frame:0}]}),`
local _,failed,actor,hits=M.replay()
assert(#failed==0 and #hits==4 and hits[1].frame==5 and hits[1].blade and hits[1].shape=="shape/0")
local rows=M.scan(1,0,4)
assert(#rows==5 and rows[1].hits==4 and #rows[5].failed==0)
local a=M.new()
for _,pos in ipairs({{y=0/0},{x=100001},{xx=1},true}) do
    assert(not pcall(function() a:step(0,"attack",{position=pos}) end))
end
local pt={z=500}
a:step(0,"attack",{position=pt})
pt.z=140
assert(#a:step(5,"wait").hits==0)
assert(#a:step(6,"wait",{position=false}).hits==0)
assert(a:step(7,"wait").hits[1].frame==7)
`);
      pose.setUint32(12,1,true);
      assert.throws(()=>simulate(c),/body bones/);
      pose.setUint32(12,2,true);
      pose.setUint16(16,9,true);
      assert.throws(()=>simulate(c),/slot 8/);
      for (const key of [blade,catalog.chainModel,catalog.chainPose]) chainScenes.delete(key);
    }
    {
      const trial=breakout=>({...controller,contact:{...controller.contact,breakout}});
      const run=breakout=>catalog.runChain(view,chainScenes,strength,trial(breakout));
      const fit=(b,row)=>catalog.fitBreakout(view,chainScenes,strength,trial(b),row);
      const early={limit:4,delay:2,expectDamage:6};
      const trace=run(early);
      assert.equal(trace.contact.breakout.frame,7);
      assert.deepEqual(trace.contact.breakout.landed,{hits:2,power:16,damage:6});
      assert.deepEqual(trace.contact.failed,[]);
      const edit=fit(early,"0");
      assert.deepEqual(edit.changes,[["atkp/0","RevengeDamage",2,0]]);
      assert.equal(edit.uses,2);
      assert.equal(edit.through,9);
      assert.deepEqual(edit.after.landed,{hits:4,power:30,damage:10});
      assert.deepEqual(edit.after.failed,["landed"]);
      assert.deepEqual(edit.recipe.edits.slice(0,-1),strength.edits);
      assert.equal(run({limit:10,delay:2}).contact.breakout.landed.damage,10);
      assert.throws(()=>fit(early,"2"),/Choose a row/);
      assert.deepEqual(catalog.breakoutRows(trace.contact),[
        {id:"1",frame:2,gain:2,uses:1},{id:"0",frame:5,gain:2,uses:2}
      ]);
      // A second check can still fire after the original escape was prevented.
      const strict={limit:2,delay:2,expectDamage:10,expect:0};
      assert.throws(()=>fit(strict,"1"),/Even zero/);
      const both=fit(strict,"all");
      assert.equal(both.maxCut,2);
      assert.deepEqual(both.changes,[["atkp/1","RevengeDamage",2,1],["atkp/0","RevengeDamage",2,0]]);
      assert.equal(both.uses,3);
      assert.deepEqual(both.after,{frame:null,landed:edit.after.landed,failed:[]});
      assert.deepEqual(fit(strict,"0,1"),both);
      assert.deepEqual(fit(early,"all").changes,[["atkp/1","RevengeDamage",2,1],["atkp/0","RevengeDamage",2,1]]);
      assert.equal(fit(early,"all").maxCut,1);
      for (const bad of ["0,0","1,2","0,","all,1","",null]) assert.throws(()=>fit(strict,bad));
      assert.throws(()=>fit({...strict,start:2},"all"),/Even zero/);
      assert.equal(run(strict).contact.breakout.frame,4);
      luaCheck(catalog.controllerLua(view,chainScenes,both.recipe,trial(strict)),`
local _,failed,actor=M.replay()
assert(#failed==0 and actor.landed.damage==10 and actor.meter.ko==9 and actor.meter.frame==nil)`);
      assert.throws(()=>fit({...early,start:4},"1"),/Even zero/);
      assert.throws(()=>fit({...early,drain:true},"0"),/already land/);
      assert.throws(()=>simulate({breakout:early}),/Choose an enemy/);
      const scan=catalog.pressScan(view,chainScenes,strength,trial(early),1,0,1);
      assert.deepEqual(scan[1].after.landed,trace.contact.breakout.landed);
      assert.match(catalog.pressCsv(scan),/EditedLandedDamage/);
      luaCheck(catalog.controllerLua(view,chainScenes,strength,trial(early)),`
local _,failed,actor,hits=M.replay()
assert(#failed==0 and actor.landed.damage==6 and actor.landed.power==16)
assert(hits[2].landed and hits[3].landed==false)
assert(M.scan(1,0,1)[2].landed.hits==2)`);
      luaCheck(catalog.controllerLua(view,chainScenes,edit.recipe,trial(early)),`
local _,failed,actor,hits=M.replay()
assert(failed[1]=="landed" and actor.landed.damage==10 and actor.damage==14)
assert(hits[4].landed and hits[5].landed==false)`);
      luaCheck(catalog.chainLua(trace),`
local events=M.replay()
assert(events[4].landed and events[5].kind=="breakout" and events[6].landed==false)`);
    }
    const away={...controller,presses:[{frame:0,touching:false},{frame:5},{frame:6}]};
    const back=catalog.runChain(view,chainScenes,strength,away);
    assert.deepEqual(back.steps.map(s=>s.gate),["Start","Miss","Combo"]);
    assert.equal(back.contact.hits[0].frame,5);
    assert.throws(()=>catalog.chainCase({presses:[{frame:1,touching:false}]}));
    assert.throws(()=>catalog.chainCase({...controller,presses:[{frame:1,touching:0}]}));
    luaCheck(catalog.controllerLua(view,chainScenes,strength,controller),`
local steps,failed,actor,hits=M.replay()
assert(#failed==0 and #hits==5 and hits[4].frame==9 and hits[5].copy==2)
assert(actor.hitCount==5 and actor.power==40 and actor.drive==5 and actor.revenge==10)
assert(actor.damage==14 and actor.ko==9 and actor.hp==0)
local rows=M.scan(1,0,3)
assert(rows[1].damage==14 and rows[2].ko==10 and rows[4].hits==5 and #rows[4].failed==0)
for _,v in ipairs({{0,1,3},{1,-1,3},{1,0,240},{1,3,1},{1,0,1.5},{2,1,3}}) do
    assert(not pcall(M.scan,v[1],v[2],v[3]))
end
assert(select(3,M.replay()).ko==9)
local a=M.new()
a:step(0,"attack",{touching=false})
local press=a:step(5,"attack",{touching=true})
assert(press.gate=="Miss" and #press.hits==1 and press.hits[1].frame==5)
assert(a:step(6,"attack").gate=="Combo")
local b=M.new()
b:step(0,"attack")
assert(b:step(2,"wait").hits[1].damage==4)
b:step(3,"wait",{touching=false})
local resumed=b:step(6,"wait",{touching=true}).hits
assert(#resumed==1 and resumed[1].sub==2 and resumed[1].frame==6)
assert(#b:step(20,"wait").hits==3 and b.hp==0)
`);
    const sweep=damage([],{sweep:"enemy"});
    assert.equal(sweep.sweep.length,99);
    assert.deepEqual(sweep.hits,baseDamage.hits);
    assert.deepEqual(sweep.sweep[98],{row:0,level:99,playerLevel:1,hp:10,defense:10,total:14,remaining:0,ko:9,matches:null});
    const pins=sweep.sweep.map(r=>[r.hp,r.total,r.ko]);
    const checkLevels=edits=>damage(edits,{sweep:"enemy",expectSweep:pins});
    assert.deepEqual(checkLevels([]).failed,[]);
    const changed=checkLevels([["lvpm","1","HpPercent",100],["lvpm","2","Defense",50]]);
    assert.deepEqual(changed.failed,["matchups"]);
    assert.deepEqual(changed.sweep.filter(r=>!r.matches).map(r=>r.level),[1,2]);
    assert.equal(changed.sweep[0].hp,19);
    assert.equal(changed.sweep[1].total,5);
    assert.deepEqual(changed.hits,baseDamage.hits);
    assert.equal(damage([],{sweep:"roster"}).sweep.length,1);
    for (const options of [{sweep:"other"},{sweep:"enemy",expectSweep:[]},{expectSweep:pins},
      {sweep:"roster",expectSweep:[[1,1,-1]]},{sweep:"enemy",expectSweep:[true]}])
      assert.throws(()=>damage([],options),/matchup/i);
    const curve=catalog.levelCurve(view,p,"HpPercent",1,5,55,49);
    assert.deepEqual(curve.changes.map(r=>r[3]),[55,54,52,51,49]);
    assert.equal(catalog.levelCurve(view,curve.recipe,"HpPercent",1,5,50,50).recipe.edits.length,0);
    const lv=catalog.importCsv(view,curve.recipe,"Row,Strength,Defense\nlvpm/99,65535,21").recipe;
    const outputView=new DataView(view.buffer.slice(0));
    catalog.tune(outputView,lv);
    const lvBytes=Buffer.from(raw);
    for (const [level,value] of [55,54,52,51,49].entries()) lvBytes.writeUInt16LE(value,raw.length-levels.length+12*level);
    lvBytes.writeUInt16LE(65535,lvBytes.length-10);
    lvBytes.writeUInt16LE(21,lvBytes.length-8);
    assert.deepEqual(Buffer.from(outputView.buffer),lvBytes);
    assert.deepEqual(catalog.compare(view,lvBytes),lv.edits);
    assert.equal(catalog.exportCsv(view,lv,"lvpm").trim().split("\n").at(-1),"lvpm/99,50,65535,21,1234,0");
    lvBytes[lvBytes.length-1]++;
    assert.throws(()=>catalog.compare(view,lvBytes),/outside supported/);
    for (const args of [["HpPercent",1,2,0,50],["Defense",0,1,10,20],["Strength",1,1,1,2],
      ["Strength",1,100,1,2],["Strength",2,5,1.5,2],["Defense",1,2,4,65536],["Other",1,2,3,4]])
      assert.throws(()=>catalog.levelCurve(view,p,...args));
    for (const parts of [[["lvpm",levels.subarray(12)]],[["lvpm",levels],["lvpm",levels]]])
      assert.throws(()=>catalog.rows(new DataView(Uint8Array.from(bar(parts)).buffer)),/99 enemy/);
    const weaker=damage([["enmp","0","PhysicalWeakness",0]]);
    assert.deepEqual([weaker.damage.total,weaker.damage.ko,weaker.failed],[0,null,["damage"]]);
    const fire=damage([["atkp","1","CriticalAdjust",1],["atkp","1","Element",1],
      ["enmp","0","FireWeakness",306],["enmp","0","GeneralWeakness",75]]);
    assert.deepEqual([fire.hits[0].stat,fire.hits[0].resistance,fire.hits[0].damage],[80,50,4]);
    assert.equal(damage([["enmp","0","MaxDamage",1001]]).hits[0].stat,2);
    assert.equal(damage([["enmp","0","MinDamage",35000]]).hits[0].stat,35);
    assert.throws(()=>damage([["atkp","1","Element",7]]),/element/);
    assert.throws(()=>damage([["enmp","0","Health[0]",0]]),/positive main HP/);
    for (const invalid of [{row:1},{row:-1},{row:"0"},{level:100},{level:0},{playerLevel:2},
      {playerLevel:1.5},{expectDamage:-1},{expectDamage:"14"},{unknown:true}])
      assert.throws(()=>damage([],invalid));
    assert.equal(simulate().contact.damage,undefined);
    assert.throws(()=>damage([],{difficulty:"Easy"}),/difficulty/);
    assert.throws(()=>damage([],{boosts:1}),/boosts/);
    assert.throws(()=>run({charging:1}),/MP Charge/);
    assert.throws(()=>damage([],{boosts:true}),/sstm/);
    const settings=Buffer.alloc(388);
    for (const [offset,n] of [[292,2],[312,10],[316,50],[340,20]]) settings.writeInt32LE(n,offset);
    const boostItems=Buffer.alloc(8+7*24+8);
    boostItems.writeUInt32LE(7,4);
    for (const [i,id] of [390,391,392,395,408,409,410].entries()) {
      boostItems.writeUInt16LE(id,8+i*24);
      boostItems[10+i*24]=19;
    }
    const systemBar=bar([["item",boostItems],["pref",bar([["sstm",settings]])]]);
    const boostScenes=new Map(chainScenes);
    boostScenes.set(system,catalog.encounter(system,new DataView(Uint8Array.from(systemBar).buffer)));
    {
      const original=new DataView(view.buffer.slice(0));
      const {atkp,lvup}=catalog.rows(original);
      lvup.field("0/0","Magic",20);
      for (const row of atkp.ids) {
        atkp.field(row,"Id",248+Number(row));
        atkp.field(row,"SubId",31*256);
        atkp.field(row,"Power",100);
        atkp.field(row,"Interval",0);
        atkp.field(row,"Element",3);
        atkp.field(row,"CriticalAdjust",1);
        atkp.field(row,"Kind",1);
      }
      const spells=new Map(boostScenes),sys=new Map(spells.get(system));
      spells.set(system,sys);
      const values={ThunderRadius:170,ThunderGroundCheck:150,ThunderColumnHeight:340,
        ThunderColumnRadius:30,ThunderDelay:6,ThunderDuration:10};
      sys.set("magi/31",{field:(k,v)=>v ?? values[k]});
      const test=require("../tools/khdmc/combat/thunder-damage.json");
      const fast=require("../tools/khdmc/combat/quick-bolts.json");
      const matchup={extraItems:[410,390],enemy:{...test.matchup.enemy,row:0,playerLevel:1,level:99,expectDamage:80}};
      const check={...test,matchup};
      const sample=catalog.runVolley(original,spells,fast,check);
      assert.deepEqual(sample.hits.map(h=>h.damage),[16,16,16,16,16]);
      assert.equal(sample.damage.ko,1);
      assert.equal(sample.hits[0].modifiers.bonus,0);
      assert.equal(sample.sweep.length,99);
      assert.deepEqual(sample.failed,[]);
      matchup.enemy.expectSweep=sample.sweep.map(r=>[r.hp,r.total,r.ko]);
      const changed=catalog.runVolley(original,spells,{...p,edits:[...fast.edits,["enmp","0","ThunderWeakness",0]]},check);
      assert.deepEqual(changed.failed,["damage","matchups"]);
      assert.equal(changed.damage.ko,null);
      const batch=catalog.spreadTest(original,spells,fast,check);
      assert.equal(batch.damage,batch.hits*16);
      assert.equal(batch.editedDamage,batch.editedHits*16);
      assert.equal(batch.editedKos,batch.samples.filter(s=>s.editedDamage>=10).length);
      assert.equal(batch.input.matchup.enemy.sweep,undefined);
      assert.equal(matchup.enemy.expectSweep.length,99);
      for (const bad of [null,{player:-1},{gear:[-1]},{enemy:{row:0,level:0}},{enemy:{row:0,sweep:"all"}}])
        assert.throws(()=>catalog.volleyCase({...check,matchup:bad}));
    }
    const boostCsv="Row,ComboDamageUp,ElementUp\nsstm/0,20,30";
    const {recipe:boostRecipe}=catalog.importCsv(null,p,boostCsv,boostScenes);
    assert.equal(boostRecipe.edits.length,2);
    const systemApi=createCombatTools({...catalog.data,files:{[system]:[systemBar.length,createHash("sha256").update(systemBar).digest("hex")]}});
    const modified=(await systemApi.build(()=>systemBar,boostRecipe)).get("installed/"+system);
    const exact=Buffer.from(systemBar);
    exact.writeInt32LE(20,exact.length-388+312);
    exact.writeInt32LE(30,exact.length-388+340);
    assert.deepEqual(Buffer.from(modified),exact);
    const recovered=await systemApi.recover(()=>systemBar,[system],()=>modified);
    assert.deepEqual(recovered.edits,boostRecipe.edits);
    assert.throws(()=>catalog.importCsv(null,p,boostCsv.replace(",20,",",-1,"),boostScenes),/nonnegative/);
    const boostView=new DataView(view.buffer.slice(0));
    catalog.tune(boostView,{...p,edits:[["lvup","0/0","Strength",40],["atkp","1","Element",1],["atkp","1","Kind",1]]});
    const boosts=(edits=[],options={},extraItems=[390,390,391,392,408,395],charging=false)=>
      catalog.runChain(boostView,boostScenes,{...p,edits},{extraItems,charging,
        contact:{enemy:{...enemy,boosts:true,difficulty:"Critical",...options}},presses:[{frame:0}]});
    const first=boosts().contact.hits[0];
    assert.deepEqual(first.modifiers,{base:4,difficulty:125,afterDifficulty:5,element:20,afterElement:6,kind:"ground",bonus:20});
    assert.equal(first.damage,8);
    assert.equal(boosts(boostRecipe.edits).contact.hits[0].damage,10);
    assert.throws(()=>boosts([[system,"sstm/0","ComboDamageUp",2147483647],[system,"sstm/0","ElementUp",2147483647]]),/precise/);
    assert.equal(boosts([["atkp","1","Kind",2]]).contact.hits[0].modifiers.bonus,10);
    assert.equal(boosts([["atkp","1","Kind",4]]).contact.hits[0].damage,9);
    assert.equal(boosts([["atkp","1","Kind",7]]).contact.hits[0].modifiers.kind,"ground");
    assert.equal(boosts([],{boosts:false,difficulty:"Beginner"}).contact.hits[0].damage,6);
    assert.equal(boosts([],{boosts:false,difficulty:"Proud"}).contact.hits[0].damage,4);
    assert.equal(boosts([["enmp","0","FireWeakness",0]]).contact.hits[0].damage,0);
    assert.throws(()=>boosts([["atkp","1","Type",6]]),/unsupported/);
    for (const el of [2,3]) assert.equal(boosts([["atkp","1","Element",el]],{},[407+el]).contact.hits[0].damage,6);
    const charged=boosts([],{},[395],true);
    assert.equal(charged.contact.damage.strength,42);
    assert.equal(charged.steps[0].scenario.noFinish,true);
    assert.equal(boosts([[system,"sstm/0","DriveBerserkAttack",0]],{},[395],true).steps[0].scenario.noFinish,undefined);
    const armor=Buffer.alloc(8+4*24+8+2*16);
    armor.writeUInt32LE(4,4);
    for (const [i,id] of [265,415,416,542].entries()) {
      armor.writeUInt16LE(id,8+i*24);
      armor[10+i*24]=19;
    }
    armor.writeUInt32LE(2,108);
    for (const [pos,id,rate] of [[112,9,75],[128,35,85]]) {
      armor.writeUInt16LE(id,pos);
      armor[pos+6]=4;
      armor[pos+14]=rate;
    }
    settings.writeFloatLE(0.25,380);
    settings.writeInt32LE(50,384);
    const guardBar=bar([["item",armor],["pref",bar([["sstm",settings]])]]);
    const guardScenes=new Map([[system,catalog.encounter(system,new DataView(Uint8Array.from(guardBar).buffer))]]);
    const defenseView=new DataView(view.buffer.slice(0));
    catalog.tune(defenseView,{...p,edits:[["lvpm","99","Strength",86],["lvpm","99","MaxStrength",30],
      ["lvpm","99","MinStrength",10],["lvup","0/0","Defense",28],["atkp","1","Power",150],
      ["atkp","1","Type",1],["atkp","0","Power",50],["plrp","0","Hp",60]]});
    const incoming=(options={},edits=[])=>catalog.runIncoming(defenseView,guardScenes,{...p,edits},{
      enemyLevel:99,armor:[9,35,35,35],attacks:[{id:7,count:3}],...options});
    const guarded=incoming({attacks:[{id:7,count:3,guard:true,expect:16},{id:8,guard:true,expect:15}]});
    assert.deepEqual([guarded.defense,guarded.general,guarded.stat,guarded.failed],[44,47,30,[2]]);
    assert.deepEqual(guarded.hits.map(h=>[h.sub,h.lost,h.blocked]),[[0,22,false],[0,22,false],[2,0,true],[0,0,true]]);
    assert.equal(incoming({armor:[35,35,35,9]}).general,48);
    assert.equal(incoming({},[["lvup","0/0","Defense",100]]).stat,10);
    assert.equal(incoming({},[["lvpm","99","MaxStrength",18]]).hits[0].base,13);
    assert.equal(incoming({hp:15,extraItems:[542]}).hits[0].damage,11);
    assert.equal(incoming({hp:16,extraItems:[542]}).hits[0].damage,22);
    assert.equal(incoming({hp:30,extraItems:[542]},[[system,"stat/9","Ability",542],
      [system,"sstm/0","DefenseMasterRatio",25]]).hits[0].damage,6);
    assert.equal(incoming({hp:16,extraItems:[542]},[[system,"sstm/0","DefenseMaster",0.5]]).hits[0].damage,11);
    const lethal={difficulty:"Critical",extraItems:[415,416],attacks:[{id:7,count:2},{id:8}]};
    assert.deepEqual(incoming(lethal).hits.map(h=>h.saved),["Second Chance","Once More",null]);
    assert.equal(incoming(lethal).ko,3);
    assert.equal(incoming({...lethal,attacks:[{id:7},{id:8,linked:true}]}).remaining,1);
    assert.equal(incoming({...lethal,hp:1}).ko,1);
    assert.throws(()=>incoming({},[["atkp","1","Type",3]]),/type/);
    for (const bad of [{armor:[123]},{armor:Array(5).fill(9)},{hp:61},{extraItems:[123]},{enemyLevel:0},
      {playerLevel:2},{difficulty:"Easy"},{attacks:[]},{attacks:[{id:7,linked:true}]},{attacks:[{id:7,count:33}]},
      {attacks:[{id:7,guard:1}]},{hp:1,attacks:[{id:7},{id:99}]}]) assert.throws(()=>incoming(bad));
    const magic=Buffer.alloc(8+3*56), commands=Buffer.alloc(8+2*48), party=Buffer.alloc(4+52);
    magic.writeUInt32LE(3,4);
    commands.writeUInt32LE(2,4);
    party.writeFloatLE(90,4+28);
    for (const [i,id] of [49,49,52].entries()) magic.writeUInt16LE(id,8+i*56+38);
    for (const [i,id] of [49,52].entries()) {
      const off=8+i*48;
      commands.writeUInt16LE(id,off);
      commands.writeUInt16LE(2,off+2);
      commands[off+28]=i ? 255 : 12;
    }
    {
      const raw=bar([["cmd",commands],["item",armor],["pref",bar([["prty",party],["sstm",settings]])]]);
      const scenes=new Map([[system,catalog.encounter(system,new DataView(Uint8Array.from(raw).buffer))]]);
      const c=catalog.incomingMp({enemyLevel:99,armor:[9,35,35,35],...lethal});
      c.maxMp=100;
      assert.deepEqual(c.events.map(e=>e.frame),[0,40]);
      const run=(opts={})=>catalog.runMp(defenseView,scenes,p,{...c,...opts});
      {
        const path="obj/B_TEST.mset",model="obj/B_TEST.mdlx",row="1/range/0";
        const api=createCombatTools({...catalog.data,files:{...catalog.data.files,[path]:[1,""],[model]:[1,""]}});
        const fields=f=>({fields:Object.keys(f),field:(k,v)=>v ?? f[k]});
        const volume={type:6,group:4,bone:16384,shape:0,...fields({X:0,Y:-50,Z:-10,Radius:20,Height:10,PositionHeight:0})};
        const data=new Map(scenes);
        data.set(model,new Map([["shape/0",volume]]));
        data.set(path,new Map([[row,{kind:"range",type:10,motion:{slots:["1"],length:10,names:["Test"]},
          ...fields({Start:1,End:9,Param1:7,Param2:4})}]]));
        const view=new DataView(defenseView.buffer.slice(0));
        api.tune(view,{...p,edits:[["atkp","1","Interval",2],["atkp","1","Type",0]]});
        const keys=[{frame:0,z:90},{frame:3,z:60,guard:true},{frame:5,z:55,dodge:true},{frame:7,z:50}];
        const input={...c,events:[{frame:9,action:"wait"}],window:{path,row,keys,expectFrames:[3,7]}};
        const simulate=opts=>api.runMp(view,data,p,{...input,window:{...input.window,...opts}});
        assert.deepEqual(simulate().failed,[]);
        assert.deepEqual(simulate().window.contacts.map(h=>[h.frame,h.guard]),[[3,true],[7,false]]);
        assert.deepEqual(simulate({expectFrames:[]}).failed,["window"]);
        for (const opts of [{keys:[]},{keys:[keys[1]]},{keys:[keys[0],keys[0]]},{keys:[{frame:0,x:Infinity}]},
          {path:"../B_TEST.mset"},{row:"1/frame/0"},{expectFrames:[7,3]}]) assert.throws(()=>simulate(opts));
        luaCheck(api.mpLua(view,data,p,input),`
local rows,bad,contacts=M.replay()
assert(#bad==0 and #contacts==2 and contacts[1].frame==3 and contacts[2].frame==7)
assert(#M.trace({{frame=0,y=100}})==0)
assert(not pcall(M.trace,{{frame=1}}))
`);
        const sys=new Map(data.get(system));
        sys.set("item/1",{itemType:0,field:k=>({Command:201,Flag1:40,Flag0:0})[k]});
        sys.set("cmd/201",{field:k=>k==="Execute" ? 3 : 1});
        data.set(system,sys);
        const twice={...input,window:{path,row,keys:[{frame:0,z:200}]},
          events:[{frame:0,action:"item/1"},{frame:40,action:"item/1"}]};
        assert.equal(api.runMp(view,data,p,twice).steps[1].item.outcome,"used");
        luaCheck(api.mpLua(view,data,p,twice),"local rows=M.replay();assert(rows[2].item.outcome=='used')");
        const second="1/range/1",also=[second];
        const pair={...input.window,also};
        const extra={...data.get(path).get(row),...fields({Start:3,End:9,Param1:7,Param2:4,Param3:1})};
        data.get(path).set(second,extra);
        const separate=simulate(pair).window;
        assert.deepEqual(separate.refused.map(h=>[h.frame,h.row,h.untilFrame]),[[3,second,33],[7,second,37]]);
        assert.deepEqual(separate.contacts.map(h=>[h.frame,h.row]),[[3,row],[7,row]]);
        for (const bad of [[row],[second,second],["2/range/0"],["1/range/2"],["1/frame/1"],null])
          assert.throws(()=>simulate({also:bad}));
        luaCheck(api.mpLua(view,data,p,{...input,window:pair}),`
local a=M.new()
a:step(3,"wait")
assert(#a.contacts==1 and #a.refused==1 and a.refused[1].untilFrame==33)
local _,bad,h,r=M.replay()
assert(#bad==0 and #h==2 and #r==2 and r[2].id==7 and r[2].row=="1/range/1")
`);
        extra.type=33;
        const shared={...pair,expectFrames:[3,3,7,7]};
        const together=simulate(shared);
        assert.deepEqual(together.failed,[]);
        assert.deepEqual(together.window.contacts.map(h=>[h.frame,h.row,h.hit.sub]),[[3,row,0],[3,second,0],[7,row,2],[7,second,2]]);
        luaCheck(api.mpLua(view,data,p,{...input,window:shared}),`
local _,bad,h,r=M.replay()
assert(#bad==0 and #h==4 and #r==0 and h[2].frame==3 and h[3].hit.sub==2)
`);
        data.get(path).set("1/frame/0",{...extra,kind:"frame",type:25,...fields({Frame:2})});
        assert.deepEqual(simulate(pair).window.refused,separate.refused);
        const linked={...p,edits:[["atkp","1","ComboGroup",8]]};
        assert.deepEqual(api.runMp(view,data,linked,{...input,window:shared}).failed,[]);
        data.get(path).delete("1/frame/0");
        const more=["1/range/2","1/range/3","1/range/4"];
        for (const key of more) data.get(path).set(key,extra);
        const crowded={...pair,also:[...also,...more],expectFrames:[3,3,3,3,3,7,7,7,7]};
        assert.deepEqual(simulate(crowded).failed,[]);
        luaCheck(api.mpLua(view,data,p,{...input,window:crowded}),`
local _,bad,h=M.replay()
assert(#bad==0 and #h==9 and h[9].row=="1/range/3")
`);
        for (const key of crowded.also) data.get(path).delete(key);
        // Resolve an unguarded launch, then the same path with no reaction or an early Guard.
        const physics=[["FallMax",16],["BlowBrakeXZ",0.8],["BlowMinXZ",0.1],["BlowBrakeUp",0.8],
          ["BlowUp",24],["BlowSpeed",40],["HitBackSmall",200],["HitBackToJump",0.048]];
        const knock={...p,edits:[...physics.map(([k,v])=>[system,"sstm/0",k,v]),
          ["atkp","1","EnemyReaction",4],["atkp","1","Interval",0]]};
        const impact={...input,maxHp:100,health:{level:1,hp:100},defense:{enemyLevel:99},
          window:{path,row,keys:[{frame:0,z:60}],reactions:true,expectFrames:[1]},
          events:[{frame:100,action:"item/1"},{frame:101,action:"item/1"}]};
        const motion=(test=impact,tuning=knock)=>api.runMp(view,data,tuning,test);
        const launched=motion(),h=launched.window.contacts[0];
        assert.deepEqual([h.reaction,h.land,h.free,Math.round(h.distance)],["Launch",61,101,446]);
        assert.deepEqual(launched.steps.map(r=>r.item.outcome),["busy","used"]);
        assert.ok(Math.abs(api.windowPoint(launched.window,3).z-124)<0.001);
        assert.equal(api.travelPoint(launched.window,61).y,0);
        assert.equal(api.pathCsv(launched.window).trim().split("\n").at(-1),"101,0.000,0.000,505.640,0,0,0,0,0");
        assert.throws(()=>api.pathCsv());
        const off=motion({...impact,window:{...impact.window,reactions:false}});
        assert.equal(off.steps[0].item.outcome,"used");
        assert.equal(off.window.travel,undefined);
        assert.throws(()=>motion({...impact,window:{...impact.window,reactions:"yes"}}));
        for (const [k,v] of [["FallMax",0],["BlowMinXZ",1.2],["BlowBrakeUp",-0.1]])
          assert.throws(()=>motion(impact,{...knock,edits:knock.edits.map(e=>e[2]===k ? [...e.slice(0,3),v] : e)}));
        luaCheck(api.mpLua(view,data,knock,impact),`
local rows,bad,h,_,a=M.replay()
assert(#bad==0 and h[1].land==61 and h[1].free==101)
assert(rows[1].item.outcome=="busy" and rows[2].item.outcome=="used")
local x,y,z=a:position(3)
assert(y>36 and y<38 and math.abs(z-124)<0.001)
local b=M.new(nil,{{frame=0,z=60,guard=true}})
assert(b:step(1,"wait").hp[1]==100 and b.contacts[1].reaction==nil and b.free==0)
`);
        const flip={...impact,extraItems:[158],events:[
          {frame:16,action:"recover",expectResult:"early"},
          {frame:17,action:"recover",dx:1,expectResult:"recovered"},
          {frame:18,action:"recover",expectResult:"mode"},
          {frame:32,action:"hit",lost:5},{frame:33,action:"hit",lost:5}
        ]};
        sys.set("item/158",sys.get("item/415"));
        sys.set("plyr/0",{slots:[1],...fields({BlowRecoveryH:100,BlowRecoveryV:10,BlowRecoveryTime:16})});
        assert.throws(()=>motion(flip),/P_EX100/);
        data.set(api.chainMotion,new Map([3,27,1].map((type,j)=>["162/range/"+j,
          {kind:"range",type,motion:{slots:["162"],length:36},...fields({Start:j===2 ? 20 : 0,End:[26,16,-1][j]})}])));
        const recovered=motion(flip);
        assert.deepEqual(recovered.failed,[]);
        assert.equal(recovered.steps[1].jump.free,37);
        assert.deepEqual(recovered.steps.slice(3).map(e=>e.result),["Aerial Recovery","hit"]);
        assert.deepEqual([19,43,45].map(f=>api.travelPoint(recovered.window,f).y===api.travelPoint(recovered.window,17).y),[true,true,false]);
        assert.equal(api.travelPoint(recovered.window,19).x,20);
        assert.equal(motion({...flip,extraItems:[]}).steps[1].result,"off");
        assert.equal(motion({...flip,events:[{frame:61,action:"recover"}]}).steps[0].result,"mode");
        assert.throws(()=>motion({...flip,events:[{frame:18,action:"recover",dx:2}]}));
        assert.throws(()=>motion({...flip,window:{...flip.window,reactions:false}}));
        const faster={...knock,edits:[...knock.edits,[system,"plyr/0","BlowRecoveryTime",15],
          [api.chainMotion,"162/range/1","End",10]]};
        assert.deepEqual(motion(flip,faster).failed,[1,2]);
        luaCheck(api.mpLua(view,data,knock,flip),`
local r,bad,h,_,a=M.replay()
assert(#bad==0 and h[1].jump.free==37 and r[2].jump.land>43)
assert(r[4].result=="Aerial Recovery" and r[5].result=="hit")
assert(a:position(19)==20)
local test=M.new()
assert(not pcall(test.step,test,17,"recover",{dx=2}))
assert(test:step(17,"recover").result=="recovered" and test:position(19)==0)
`);
        data.delete(api.chainMotion);
        volume.bone=0;
        assert.throws(()=>simulate(),/B_TEST.skrp/);
        const pose=new DataView(new ArrayBuffer(24+10*48));
        data.set("obj/B_TEST.skrp",pose);
        assert.throws(()=>simulate(),/SKRP/);
        [0x50524b53,1,1,1,1+10*65536,24].forEach((n,i)=>pose.setUint32(i*4,n,true));
        for (let i=0;i<10;i++) {
          const at=24+i*48;
          pose.setFloat32(at+16,-1,true);
          pose.setFloat32(at+40,21.7498,true);
          pose.setFloat32(at+44,i-7,true);
        }
        assert.deepEqual(simulate({keys:[{frame:0,z:50}]}).window.contacts.map(h=>h.frame),[7]);
        assert.equal(simulate().window.shapes[0].track[0][1],71.8);
        data.set("obj/B_TEST.skrp",new DataView(pose.buffer.slice(0,-1)));
        assert.throws(()=>simulate(),/incomplete/);
      }
      const result=run();
      assert.deepEqual(result.steps.map(s=>s.hp[0]),[1,0]);
      assert.deepEqual(result.steps.flatMap(s=>s.hits.map(h=>h.saved)),["Second Chance","Once More",null]);
      const test=catalog.incomingMp({enemyLevel:99,armor:[9,35,35,35],attacks:[
        {id:7,count:3,guard:true,expect:16},{id:8,guard:true,expect:15}]});
      const check=run({...test,maxMp:100});
      assert.deepEqual(check.failed,[2]);
      assert.deepEqual(check.steps[0].hits.map(h=>h.lost),[22,22,0]);
      assert.equal(check.steps[1].result,"Guard");
      const follow={frame:60,action:"attack",attack:{id:8,linked:true}};
      assert.equal(run({events:[c.events[0],{frame:50,action:"wait"},follow]}).steps[2].hp[0],1);
      assert.equal(run({events:[c.events[0],{frame:50,action:"fill"},follow]}).steps[2].hp[0],0);
      for (const options of [{health:undefined},{defense:undefined},{defense:{enemyLevel:100}},
        {events:[{frame:1,action:"attack",attack:{id:7,linked:true}}]},
        {events:[{frame:1,action:"attack",attack:{id:7},lost:3}]},
        {events:[{frame:1,action:"hit",attack:{id:7}}]},
        {events:[{frame:1,action:"attack",attack:{id:7,count:0}}]}]) assert.throws(()=>run(options));
      luaCheck(catalog.mpLua(defenseView,scenes,p,c),`
local rows, bad = M.replay()
assert(#bad == 0 and rows[1].hits[2].saved == "Once More" and rows[2].hp[1] == 0)
local a = M.new()
for _, opts in ipairs({{id = 99}, {id = 7, count = 3}, {id = 8, linked = true}, {id = 7, guard = 1}}) do
    assert(not pcall(a.step, a, 0, "attack", opts))
end
assert(a:step(0, "attack", {id = 7, guard = true}).hits[1].saved == "Second Chance")
assert(a:step(1, "attack", {id = 8, linked = true}).hp[1] == 1)
assert(a:step(2, "attack", {id = 8}).hp[1] == 0)
`);
    }
    const spells=new DataView(Uint8Array.from(bar([["plrp",player],["bons",bonus],["lvup",level],
      ["fmlv",form],["ptya",routes],["magc",magic]])).buffer);
    const supports=Buffer.from(armor);
    for (const [i,id] of [265,412,413,395].entries()) supports.writeUInt16LE(id,8+i*24);
    settings.writeFloatLE(0.5,296);
    settings.writeFloatLE(75,344);
    const spellBar=bar([["cmd",commands],["item",supports],["pref",bar([["prty",party],["sstm",settings]])]]);
    const spellScenes=new Map([[system,catalog.encounter(system,new DataView(Uint8Array.from(spellBar).buffer))]]);
    const costFor=(row,scope,cost,recipe=p)=>catalog.spellCost(spells,spellScenes,recipe,row,scope,cost);
    const single=costFor("1","row",10);
    assert.deepEqual(single.affected,["0","1"]);
    assert.deepEqual(single.changes,[["cmd/49","Cost",12,10]]);
    assert.equal(costFor("0","spell",1).changes.length,2);
    assert.deepEqual(costFor("1","row",12,single.recipe).recipe.edits,[]);
    for (const args of [["0","all",1],["9","row",0],["0","row",256],["0","row",0.5]])
      assert.throws(()=>costFor(...args));
    const cast=(options={},edits=[])=>catalog.runMp(spells,spellScenes,{...p,edits},{maxMp:24,maxHp:60,mp:12,
      extraItems:[412,413,395],events:[{frame:0,action:0,expect:[0,0]},{frame:5,action:"hit",lost:10},
        {frame:10,action:2},{frame:20,action:"hit",lost:10},{frame:30,action:1,paused:true},
        {frame:79,action:1,expect:[0,1]},{frame:80,action:0,expect:[12,0]}],...options});
    const mp=cast();
    assert.deepEqual(mp.steps.map(s=>[s.result,s.mp,s.left]),[["cast",0,0],["hit",12,0],["charge",0,60],
      ["hit",0,50],["blocked",0,50],["blocked",0,1],["cast",12,0]]);
    assert.deepEqual(mp.failed,[]);
    assert.equal(mp.steps[2].berserk,2);
    assert.equal(mp.steps[6].berserk,0);
    assert.deepEqual(cast({},single.recipe.edits).failed,[1,7]);
    assert.equal(cast({mp:11}).steps[0].result,"charge");
    assert.equal(cast({mp:0},[[system,"cmd/49","Cost",0]]).steps[0].result,"cast");
    assert.equal(cast({},[[system,"prty/0","MpChargeTime",91]]).steps[2].left,61);
    assert.equal(cast({},[[system,"sstm/0","MpHaste",0]]).steps[2].left,90);
    assert.equal(cast({},[["magc","0","Command",52]]).steps[0].result,"charge");
    assert.equal(cast({events:[{frame:0,action:2},{frame:20,action:"fill"}]}).steps[1].mp,24);
    assert.throws(()=>cast({},[[system,"cmd/49","Execute",4]]),/spell command/);
    for (const bad of [{mp:25},{gear:[265]},{party:2},{events:[]},{events:[{frame:0,action:0,paused:true}]},
      {events:[{frame:0,action:"hit",lost:61}]},{events:[{frame:0,action:0,expect:[0]}]},
      {events:[{frame:0,action:4}]},{events:[{frame:0,action:0},{frame:0,action:1}]}]) assert.throws(()=>cast(bad));
    {
      const data=Buffer.alloc(148+124);
      data.writeUInt32LE(36);
      data.writeUInt32LE(148,4);
      data.writeFloatLE(280,148+56);
      const items=Buffer.from(supports);
      items.writeUInt16LE(402,8+3*24);
      const systemBar=bar([["cmd",commands],["item",items],["pref",bar([["prty",party],["sstm",settings],["magi",data]])]]);
      const scenes=new Map([[system,catalog.encounter(system,new DataView(Uint8Array.from(systemBar).buffer))]]);
      const original=new DataView(Uint8Array.from(bar([["plrp",player],["bons",bonus],["lvup",level],
        ["fmlv",form],["ptya",routes],["magc",magic],["atkp",table]])).buffer);
      const {magc,atkp,lvup}=catalog.rows(original);
      magc.field("2","Id",3);
      magc.field("2","Level",1);
      lvup.field("0/0","Magic",6);
      for (const row of ["0","1"]) {
        atkp.field(row,"Id",708+Number(row));
        atkp.field(row,"Type",6);
        atkp.field(row,"SubId",0);
        atkp.field(row,"Power",row==="0" ? 100 : 200);
      }
      const sample=require("../tools/khdmc/combat/cure.json");
      const events=sample.events.map(e=>e.action===18 ? {...e,action:2} : e);
      const recipe=require("../tools/khdmc/combat/party-heal.json");
      const changes=recipe.edits.map(e=>e[0]==="atkp" ? ["atkp","0","Power",e[3]] : e);
      const run=(opts={},edits=changes)=>catalog.runMp(original,scenes,{...p,edits},{...sample,events,maxMp:100,...opts});
      const base=run({},[[system,"prty/0","MpChargeTime",91]]);
      assert.deepEqual(base.steps.map(s=>s.hp),[[16,15,12],[16,15,12],[7,15,12],[7,15,12]]);
      assert.equal(base.steps[3].result,"blocked");
      assert.equal(base.steps[3].leaf,0);
      const tuned=run();
      assert.deepEqual(tuned.failed,[]);
      assert.deepEqual(tuned.steps.map(s=>s.leaf),[60,1,0,60]);
      assert.deepEqual(tuned.steps[3].cure.targets.map(t=>t.gain),[12,3,0]);
      const module=catalog.mpLua(original,scenes,{...p,edits:changes},{...sample,events,maxMp:100});
      assert.match(module,/function MP.replay/);
      luaCheck(module,`
local rows, bad = M.replay()
assert(#rows == 4 and #bad == 0 and rows[2].result == "Leaf Bracer" and rows[3].hp[1] == 13)
local a = M.new(19)
assert(not pcall(a.step, a, 0, 2, {distances = {0}}))
assert(not pcall(a.step, a, 0, 2, {distances = {0, -1}}))
local s = a:step(0, 2, {distances = {360, 359.99}})
assert(s.charging and s.hp[2] == 15 and s.hp[3] == 24)
assert(not pcall(a.step, a, 0, "wait"))
assert(not pcall(a.step, a, 1, 0))
assert(a:step(59, "hit", {lost = 10, paused = true}).left == s.left)
assert(a:step(60, "hit", {lost = 10}).hp[1] == 12 and s.hp[1] == 22)
assert(M.new():step(0, 2).mp == 80)
`);
      assert.throws(()=>catalog.mpLua(original,scenes,p,{events:[{frame:0,action:'hit"'}]}),/Magic row/);
      const rage=run({extraItems:[402,412]});
      assert.deepEqual(rage.steps.map(s=>s.mp),[80,80,91,71]);
      const ko=run({extraItems:[],events:[{frame:0,action:"hit",lost:70},{frame:1,action:2}]});
      assert.equal(ko.steps[1].result,"blocked");
      assert.equal(ko.steps[1].mp,100);
      assert.deepEqual(ko.steps[1].hp,[0,15,12]);
      const boost=run({},[...changes,["lvup","0/0","Magic",7],["atkp","1","Power",125]]);
      assert.deepEqual(boost.steps[0].hp,[24,24,12]);
      assert.throws(()=>run({},[["atkp","1","Type",1]]),/healing attack/);
      for (const health of [null,{level:0},{hp:61},{form:"X"},{allies:[{}, {}, {}]},
        {allies:[{hp:1,maxHp:1,distance:-1}]},{allies:[{hp:3,maxHp:2,distance:0}]}])
        assert.throws(()=>run({health,events:[{frame:0,action:2}]}));
      assert.throws(()=>run({events:[{frame:0,action:2,expectHp:[1,2]}]}),/Expected HP/);
    }
    {
      const sys=new Map(spellScenes.get(system)),scenes=new Map([[system,sys]]);
      sys.set("item/411",sys.get("item/413"));
      for (const [id,value] of [[1,40],[3,100],[4,255],[5,40],[6,100],[7,255]]) {
        const item={Command:200+id,Flag1:value,Flag0:id>4 ? 2 : 0};
        sys.set("item/"+id,{itemType:0,field:(k,v)=>v ?? item[k]});
        sys.set("cmd/"+item.Command,{field:(k,v)=>v ?? (k==="Execute" ? 3 : id)});
      }
      const input=require("../tools/khdmc/combat/rescue.json");
      const recipe=require("../tools/khdmc/combat/early-items.json");
      const use=(events,opts={},edits=[])=>catalog.runMp(spells,scenes,{...p,edits:[[system,"prty/0","MpChargeTime",3000],
        [system,"sstm/0","ItemUp",50],[system,"sstm/0","MpToMpDrive",12]].filter(a=>!edits.some(b=>b[2]===a[2])).concat(edits)},
        {...input,maxMp:100,events,...opts});
      const potion={frame:0,action:"item/5"},wait={frame:48,action:"wait"};
      const module=catalog.mpLua(spells,scenes,p,{...input,maxMp:100,events:[
        {...potion,expectItem:["used",18,48]},{frame:17,action:"hit",lost:9},wait,
        {frame:49,action:"item/6"},{frame:97,action:"wait",expectAllyMp:[60]}]});
      luaCheck(module,`
local rows, bad = M.replay()
assert(#bad == 1 and bad[1] == 1 and rows[1].item.outcome == "cancelled")
assert(rows[5].allyMp[1] == 60 and #rows[5].stock == 1)
local a = M.new()
local start = a:step(0, "item/5")
assert(a:step(18, "hit", {lost = 9}).stock[1] == 6)
assert(a:step(48, "wait").hp[1] > 1 and start.item.outcome == "used")
assert(a:step(50, "item/5").item.outcome == "empty")
assert(not pcall(a.step, a, 51, "hit", {lost = -1}))
assert(a:step(51, "hit", {lost = 100}).hp[1] == 0)
assert(a:step(52, "item/6").item.outcome == "KO")
`);
      const before=use([potion,{frame:17,action:"hit",lost:9},wait]);
      assert.equal(before.steps[0].item.outcome,"cancelled");
      assert.deepEqual(before.stock,[5,6]);
      const after=use([potion,{frame:18,action:"hit",lost:9},wait]);
      assert.deepEqual(after.stock,[6]);
      assert.deepEqual(after.steps[2].hp,[37,20]);
      assert.equal(use([potion,{frame:20,action:"hit",lost:10}]).steps[0].item.outcome,"KO");
      const pair=use([potion,{frame:35,action:"item/6"},{frame:36,action:"item/6"},{frame:84,action:"wait",expectAllyMp:[60]}]);
      assert.equal(pair.steps[1].item.outcome,"busy");
      assert.deepEqual(pair.steps[3].hp,[46,20]);
      assert.deepEqual(pair.failed,[]);
      const charge=use([{frame:0,action:2},{frame:1,action:"item/6"},{frame:49,action:"wait",paused:true}]);
      assert.equal(charge.steps[2].left,1199);
      const full=use([{frame:0,action:"item/7"},wait],{stock:[7],mp:1});
      assert.deepEqual(full.steps[1].hp,[60,30]);
      assert.equal(full.steps[1].mp,100);
      assert.equal(full.steps[0].item.mp,99);
      const more=use([potion,wait],{},recipe.edits.slice(1));
      assert.deepEqual(more.steps[1].hp,[60,29]);
      assert.equal(more.timing.source,"preset");
      assert.throws(()=>use([potion],{},recipe.edits),/timing edits/);
      assert.throws(()=>use([potion],{},[[system,"cmd/205","Argument",3]]),/command/);
      for (const stock of [null,["5"],[8],Array(9).fill(1)]) assert.throws(()=>use([potion],{stock}));
      for (const e of [{action:"item/8"},{action:"item/5",expectItem:["bad",0,0]},{action:1,expectItem:["used",1,2]},
        {action:"wait",expectAllyMp:[]}]) assert.throws(()=>use([{frame:0,...e}]));
    }
    weapon(Array(5).fill([0,8,7]));
    const full=simulate().contact.hits;
    assert.equal(full.filter(h=>h.full).length,1);
    assert.equal(full.filter(h=>h.window===4).length,1);
    assert.equal(full.length,17);
  }
  {
    const section=Buffer.alloc(24+5*68);
    section.writeUInt32LE(3,4);
    section.writeUInt32LE(20,12);
    section.writeUInt32LE(20,16);
    section.writeUInt32LE(5,20);
    for (const [i,id,type,flags,ability,sub] of [[0,27,1,4,93,-1],[1,42,3,4,94,-1],[2,5,3,0,0,6],[3,6,0,0,0,-1],[4,9,3,1,0,-1]]) {
      const at=24+i*68;
      section[at]=id;
      section[at+1]=type;
      section.writeInt8(sub,at+2);
      section.writeUInt32LE(flags,at+4);
      section.writeUInt16LE(151+i,at+8);
      section.writeFloatLE(20+i,at+32);
      section.writeFloatLE(120+i,at+36);
      section.writeFloatLE(20,at+40);
      section.writeFloatLE(-100,at+44);
      section.writeFloatLE(1,at+52);
      section.writeUInt16LE(ability,at+64);
    }
    const raw=bar([["ptya",section]]), hash=createHash("sha256").update(raw).digest("hex");
    const api=createCombatTools({...catalog.data,files:{"00battle.bin":[raw.length,hash]}});
    const source=await api.source(()=>raw,api.battle);
    const groups=api.routeGroups(api.rows(source).ptya);
    assert.deepEqual(groups.map(g=>g.aliases),[[1,2]]);
    const settings={group:2,swing:3,abilities:[93,94]};
    const pick=overrides=>api.pickRoute(groups,{...settings,...overrides}).selected;
    assert.deepEqual(pick({}),{id:27,row:"1/0",motion:151,slot:604,via:"Priority"});
    assert.equal(pick({distance:20}).id,27);
    assert.equal(pick({distance:120}).id,42);
    assert.equal(pick({dy:-100}).id,42);
    assert.equal(pick({target:"free"}).id,42);
    assert.equal(pick({current:151}).id,42);
    assert.equal(pick({swing:1,window:true}).id,27);
    assert.equal(pick({swing:5,window:true,finisher:2,noFinish:true}).id,5);
    assert.throws(()=>pick({noFinish:1}),/noFinish/);
    assert.equal(pick({swing:1,current:153}).via,"Sub");
    assert.equal(pick({swing:1,current:153}).id,6);
    assert.equal(pick({finisher:2,abilities:[]}).via,"Default");
    assert.equal(pick({air:true}).id,9);
    assert.throws(()=>pick({command:"other"}));
    const commandRows=[[38,1,99,0],[12,4,95,1],[37,0,18,0],[39,0,96,0],[40,1,101,0]].map(([Id,Flags,Ability,ComboOffset],i)=>
      ({row:"1/"+i,fields:{Id,Flags,Ability,ComboOffset,Motion:i+1,Type:0}}));
    const special=(command,abilities,opts={})=>api.pickRoute([{group:1,aliases:[1],rows:commandRows}],{command,abilities,...opts}).selected;
    assert.equal(special("square",[18,95],{swing:2}).id,37);
    assert.equal(special("square",[95],{swing:1}),null);
    assert.equal(special("square",[95],{swing:2}).id,12);
    assert.equal(special("square",[18],{swing:3}),null);
    assert.equal(special("square",[18],{swing:3,noFinish:true}).id,37);
    assert.equal(special("square",[99],{air:true}).id,38);
    assert.equal(special("retaliate",[101]).id,40);
    assert.equal(special("retaliate",[]),null);
    assert.equal(special("counter",[96]).id,39);
    assert.equal(pick({command:"counter"}).id,27);
    for (const invalid of [{group:0},{target:"bad"},{swing:0},{height:-1},{abilities:[-1]},{cos:2},{air:1},{unknown:1}])
      assert.throws(()=>pick(invalid));
    const edit=(p,from,to,op)=>api.editRoute(source,p,from,to,op).recipe;
    const moved=edit(api.blank(),"1/2","1/0","move");
    const expected=Buffer.from(raw),at=32+24;
    raw.copy(expected,at,at+136,at+204);
    raw.copy(expected,at+68,at,at+136);
    const output=async p=>Buffer.from((await api.build(()=>raw,p)).get("installed/00battle.bin"));
    assert.deepEqual(await output(moved),expected);
    assert.deepEqual(await api.recover(()=>raw,[api.battle],()=>expected),moved);
    assert.deepEqual(edit(moved,"1/0","1/2","move"),api.blank());
    const swapped=edit(api.blank(),"1/0","1/1","swap");
    const changed=api.routeGroups(api.tune(new DataView(source.buffer.slice(0)),swapped).ptya);
    assert.equal(api.pickRoute(changed,settings).selected.id,42);
    const copied=edit(swapped,"1/1","1/3","motion");
    assert.deepEqual(copied.edits.filter(e=>e[1]==="1/3"),[["ptya","1/3","Motion",151]]);
    assert.equal(api.rows(source).ptya.field("1/0","Motion"),151);
    for (const [to,op] of [["1/0","move"],["1/6","move"],["2/0","swap"],["1/1","bad"]])
      assert.throws(()=>edit(api.blank(),"1/0",to,op));
  }
  const tracker=createCombatTools({...tools.data,actors:{
    "obj/a.mdlx":{ids:"7"},"obj/us/a.mdlx":{ids:"7"},"obj/b.mdlx":{ids:"8"}
  }});
  const swap={...scene,edits:[...scene.edits,[room,"0/0/0","Object",7]],enemies:["obj/a.mdlx"]};
  const index=tracker.enemySpawns(records,swap);
  assert.equal(index.roomsScanned,1);
  assert.deepEqual(index.objects[7],{scripts:["obj/a.mdlx","obj/us/a.mdlx"],rooms:{[room]:["0/0/0"]}});
  assert.deepEqual(index.objects[8].rooms,{});
  const both=["obj/a.mdlx","obj/us/a.mdlx","obj/b.mdlx"];
  const report=tracker.enemyReport(index,both);
  assert.deepEqual(report.selected,both);
  assert.equal(report.roomsScanned,1);
  assert.equal(report.impact.totalRooms,1);
  assert.equal(report.impact.spawnRows,1);
  assert.deepEqual(report.impact.rooms,[{path:room,rows:1,objects:[7]}]);
  assert.deepEqual(report.impact.unmatched,["obj/b.mdlx"]);
  assert.deepEqual(report.impact.sharedIds,[7]);
  assert.equal(tracker.enemyReport(index,swap.enemies).impact.spawnRows,1);
  assert.equal(tracker.enemyReport(index,[]).impact.spawnRows,0);
  assert.deepEqual(tracker.enemyReport(index,[]).impact.rooms,[]);
  assert.throws(()=>tracker.enemyReport(index,["obj/missing.mdlx"]),/Unknown/);
  const split=structuredClone(index);
  split.objects[8].rooms[room]=["0/0/1","0/0/2"];
  assert.deepEqual(tracker.enemyReport(split,both).impact.rooms,[{path:room,rows:3,objects:[7,8]}]);
  assert.equal(tracker.enemyReport(tracker.enemySpawns(new Map(),scene),both).roomsScanned,0);
  assert.deepEqual(tracker.enemySpawns(records,scene).objects[7].rooms,{});
  assert.equal(records.get(room).get("0/0/0").field("Object"),0);
  assert.throws(()=>tracker.enemySpawns(new Map(),swap),/Missing/);
  assert.throws(()=>tracker.enemySpawns(records,{...scene,edits:[[room,"0/0/0","Object",-1]]}),/range/);
  for (const group of ["spawns","missions","commands"]) {
    const sheet=tools.exportCsv(null,scene,group,records);
    assert.deepEqual(tools.importCsv(null,scene,sheet,records),{recipe:scene,changes:[]});
  }
  const spawnId="spawns/"+room+"#0/0/0", cmdId="commands/"+mission+"#command/0 Gauge";
  const update=text=>tools.importCsv(null,scene,text,records);
  const secondRoom="ard/us/secondRoom.ard";
  const batchTools=createCombatTools({...tracker.data,files:{...files,[secondRoom]:files[room]}});
  const sourceRow=records.get(room).get("0/0/0");
  const groups=new Map([[room,new Map(["0/0/0","0/0/1","0/1/0","0/10/0"].map(id=>[id,sourceRow]))],
    [secondRoom,new Map([["0/0/0",sourceRow]])],[mission,records.get(mission)]]);
  const batchEdit=(scope,object=0,key="Delay",value=12,p=swap)=>batchTools.editSpawns(groups,p,scope,object,key,value);
  assert.deepEqual(batchEdit(room+"#0/0").changes,[["spawns/"+room+"#0/0/1","Delay",0,12]]);
  assert.equal(batchEdit(room+"#0/1").changes.length,1);
  assert.equal(batchEdit(room).changes.length,3);
  assert.equal(batchEdit("all").changes.length,4);
  assert.equal(batchEdit("all",0,"Delay",0).changes.length,0);
  const batchResult=batchEdit(room,7,"Delay");
  assert.deepEqual(batchResult.changes,[[spawnId,"Delay",-2,12]]);
  assert.deepEqual(batchResult.recipe.edits,[swap.edits[0],[room,"0/0/0","Delay",12],...swap.edits.slice(2)]);
  assert.deepEqual(batchEdit(room,7,"Object",0).recipe,{...scene,enemies:swap.enemies});
  assert.equal(swap.edits[1][3],-2);
  assert.equal(sourceRow.field("Delay"),0);
  for (const args of [[mission],[""],[room+"#0"],[room,9],[room,0,"Level",256],[room,0,"Object",-1],
    [room,0,"Delay",0.5],[room,0,"unknown"],[room,0,"Reaction",NaN]]) assert.throws(()=>batchEdit(...args));
  const full={...scene,edits:Array.from({length:2048},(_,i)=>["atkp",String(i),"Power",1])};
  assert.throws(()=>batchEdit(room,0,"Delay",1,full),/2,048/);
  assert.equal(full.edits.length,2048);
  const timing={...scene,edits:[...scene.edits.slice(0,1),...scene.edits.slice(2),[room,"0/0/0","Delay",12]]};
  const retime=(p,mode,...args)=>batchTools.editSpawns(groups,p,"all",0,mode,...args);
  const shifted=retime(timing,"Shift",5);
  assert.deepEqual(shifted.changes.map(c=>c.slice(1)),[["Delay",12,17],...Array(4).fill(["Delay",0,5])]);
  assert.deepEqual(retime(shifted.recipe,"Shift",-5).recipe,timing);
  const waves=retime(timing,"Stagger",3,7,1);
  assert.deepEqual(waves.timing[0],{group:room+"#0/0",before:[[0,1],[12,1]],after:[[3,1],[10,1]]});
  assert.equal(waves.timing.length,4);
  assert.deepEqual(waves.changes.find(c=>c[0]===spawnId),[spawnId,"Delay",12,10]);
  assert.equal(waves.changes.filter(c=>c[3]===3).length,4);
  assert.equal(retime(waves.recipe,"Stagger",3,7,1).changes.length,0);
  assert.deepEqual(retime(timing,"Stagger",0,7,2).recipe.edits,timing.edits.slice(0,-1));
  assert.equal(retime(swap,"Stagger",5,7,1).matched,4);
  const tied=retime(batchTools.blank(),"Stagger",0,4,1);
  assert.deepEqual(tied.changes,[["spawns/"+room+"#0/0/1","Delay",0,4]]);
  for (const args of [["Shift",-1],["Shift",32760],["Stagger",-1,1,1],["Stagger",32767,1,1],
    ["Stagger",0,0,1],["Stagger",0,1,0],["Stagger",0,1,1.5],["Stagger",0,1]])
    assert.throws(()=>retime(timing,...args));
  assert.equal(timing.edits.at(-1)[3],12);
  assert.equal(sourceRow.field("Delay"),0);
  const spawnChange=update("Row,Delay,X\n"+spawnId+",0,2.5");
  assert.deepEqual(spawnChange.changes,[[spawnId,"Delay",-2,0],[spawnId,"X",1.25,2.5]]);
  assert.deepEqual(spawnChange.recipe.edits,[[room,"0/0/0","X",2.5],...scene.edits.slice(2)]);
  assert.equal(records.get(room).get("0/0/0").field("X"),0);
  const missionChange=update("Row,BonusReward\nmissions/"+mission+"#header,99");
  assert.equal(missionChange.recipe.edits[2][3],99);
  const commands=tools.exportCsv(null,scene,"commands",records);
  assert.equal(commands,"Row,Parameter 1,Parameter 2,Parameter 3,Parameter 4\r\n"+cmdId+",0,0,17,NA\r\n");
  assert.equal(update(commands.replace(",17,",",19,")).recipe.edits[3][3],19);
  for (const bad of [commands.replace("NA","0"),commands.replace("Gauge","Timer"),
    "Row,X\n"+spawnId+",4\n"+spawnId+",5","Row,Delay\n"+spawnId+",32768",
    "Row,X\nspawns/../bad#0/0/0,1","Row,X\n"+spawnId+",NA","Row,Flags\n"+spawnId+",1"])
    assert.throws(()=>update(bad),/CSV/);
  assert.throws(()=>tools.importCsv(null,scene,commands,new Map()),/verified/);
  const result=await tools.build(read,scene);
  const expected=Buffer.from(inputs.get(room));
  expected.writeFloatLE(1.25,32+52+4);
  expected.writeInt16LE(-2,32+52+42);
  assert.deepEqual(Buffer.from(result.get("installed/"+room)),expected);
  const changed=Buffer.from(result.get("installed/"+mission));
  assert.equal(changed.readUInt8(32+13),42);
  assert.equal(changed.readUInt32LE(32+40),17);
  const entry=tools.encounter(room,await tools.source(read,room)).get("0/0/0");
  assert.equal(entry.field("X",1.1,true),Math.fround(1.1));
  assert.equal(entry.field("X"),0);
  for (const edit of [[mission,"command/0","Parameter 4",1],[mission,"header","BonusReward",256],
    [room,"0/0/0","Delay",0.5],[room,"0/0/0","X",1e50],[room,"0/0/1","X",1],["../test","header","Flags",1]])
    await assert.rejects(tools.build(read,{...scene,edits:[edit]}),/Unknown|outside|Invalid/);
  assert.throws(()=>tools.merge(scene,{...scene,edits:[[room,"0/0/0","Delay",1]]}),/Conflict/);
  const original=await tools.source(read,tools.battle);
  const file="obj/test.mdlx";
  for (const enemies of [[],[file]]) for (const harder of [0,1]) {
    const custom={...tools.blank(),enemies,edits:[[file,"10","Harder",harder],[file,"22","Harder",1-harder]]};
    assert.deepEqual(tools.targets(custom),[file]);
    const built=await tools.build(read,custom);
    const output=Buffer.from(built.get("installed/"+file));
    const word=pc=>output.readUInt16LE(32+16+pc*2);
    assert.equal(word(14),enemies.length ? 253 : 255);
    assert.equal(word(7),256);
    assert.equal(word(19),256);
    assert.equal(word(10),harder ? 0x87 : 0x47);
    assert.equal(word(22),harder ? 0x87 : 0x47);
    assert.deepEqual(await tools.recover(read,[file],()=>output),custom);
    const corrupt=Buffer.from(output);
    corrupt[32+16+20]=0;
    await assert.rejects(tools.recover(read,[file],()=>corrupt),/outside supported/);
  }
  {
    const sample=require("../tools/khdmc/combat/pacing.json");
    const sheet=catalog.exportCsv(null,sample,"pacing");
    assert.equal(sheet.trim().split("\n").length,84);
    assert.match(sheet,/move_slide,60,180,NA,12,36/);
    assert.equal(catalog.scalePacing(catalog.blank(),Object.keys(catalog.data.actors),"all","both",150).changes.length,267);
    const path="obj/paced.mdlx", ai=Buffer.alloc(144), at=pc=>16+pc*2;
    ai.writeUInt32LE(255,at(60));
    const pacing={10:{RegularMin:15,RegularMax:45,HardFixed:2},30:{RegularMin:60,RegularMax:180,HardMin:20,HardMax:60}};
    for (const [pc,jump] of [[10,12],[30,10]]) {
      ai.writeUInt32LE(3,at(pc-3));
      ai.writeUInt16LE(0x47,at(pc));
      ai.writeUInt16LE(jump,at(pc+1));
      Object.values(pacing[pc]).forEach((n,i)=>{
        const start=pc+2+(i>=2 ? jump : 0)+3*(i%2);
        ai.writeUInt16LE(16,at(start));
        ai.writeFloatLE(n,at(start+1));
      });
    }
    add(path,[["test",ai,3]]);
    const api=createCombatTools({...tools.data,actors:{[path]:{ordinal:0,helper:48,pacing,branches:[[10,"idle"],[30,"slide"]]}}});
    const p={...api.blank(),enemies:[path],edits:[[path,"10","Harder",1]]};
    const scale=(action,side,percent)=>api.scalePacing(p,[path],action,side,percent);
    assert.deepEqual(scale("idle","regular",50).recipe.edits.slice(1),[[path,"10","RegularMin",8],[path,"10","RegularMax",23]]);
    assert.equal(scale("idle","harder",1).recipe.edits.at(-1)[3],1);
    for (const args of [["missing","regular",50],["idle","any",1],["slide","both",0],["idle","regular",1.5]])
      assert.throws(()=>scale(...args));
    const scaled=scale("all","both",150).recipe;
    const csv=api.exportCsv(null,scaled,"pacing");
    assert.deepEqual(api.importCsv(null,p,csv).recipe,scaled);
    assert.deepEqual(api.importCsv(null,scaled,api.exportCsv(null,p,"pacing")).recipe,p);
    assert.throws(()=>api.importCsv(null,p,csv.replace("NA,NA","1,NA")),/Keep NA/);
    const edit=(key,value)=>({...p,edits:[[path,"10",key,value]]});
    for (const bad of [edit("RegularMin",46),edit("HardFixed",0),edit("HardFixed",2.5),edit("HardMin",2)])
      assert.throws(()=>api.validate(bad));
    assert.throws(()=>api.merge(edit("RegularMin",35),edit("RegularMax",25)),/Minimum/);
    assert.deepEqual(api.enemyFiles(edit("HardFixed",6)),[path]);
    const out=Buffer.from((await api.build(read,scaled)).get("installed/"+path));
    const expected=Buffer.from(read(path));
    expected.writeUInt16LE(253,32+at(60));
    expected.writeUInt16LE(256,32+at(7));
    expected.writeUInt16LE(0x87,32+at(10));
    expected.writeUInt16LE(1,32+at(27));
    for (const [pc,n] of [[13,23],[16,68],[25,3],[33,90],[36,270],[43,30],[46,90]]) expected.writeFloatLE(n,32+at(pc));
    assert.deepEqual(out,expected);
    const recovered=await api.recover(read,[path],()=>out);
    assert.deepEqual(await api.build(read,recovered),await api.build(read,scaled));
    out[32+at(11)]++;
    await assert.rejects(api.recover(read,[path],()=>out),/outside supported/);
  }
  const one={...tools.blank(),edits:[[file,"10","Harder",1]]};
  const untouched=(await tools.build(read,one)).get("installed/"+file);
  assert.deepEqual(Buffer.from(untouched).subarray(32+16+22),inputs.get(file).subarray(32+16+22));
  assert.throws(()=>tools.merge(one,{...one,edits:[[file,"10","Harder",0]]}),/Conflict/);
  for (const edit of [[file,"010","Harder",1],[file,"14","Harder",1],[file,"22","Harder",2],[file,"10","Object",1]])
    await assert.rejects(tools.build(read,{...one,edits:[edit]}),/Invalid/);
  const p=tools.blank();
  await assert.rejects(tools.build(read,p),/Change/);
  p.edits=[["atkp","1","Power",123],["ptya","0/0","Near",1.5],["enmp","0","Experience",42]];
  p.exp=2;
  p.enemies=["obj/test.mdlx"];
  p.ranks[0]=1100;
  p.glow=6000;
  const csv=tools.exportCsv(original,p,"atkp");
  assert.equal(csv,"Row,Id,Power\r\natkp/0,7,0\r\natkp/1,7,123\r\n");
  assert.deepEqual(tools.importCsv(original,p,csv),{recipe:p,changes:[]});
  const partial='\ufeff"Row","Power"\r\n"atkp/1","0"\r\natkp/0,99\r\n';
  const batch=tools.importCsv(original,p,partial);
  assert.deepEqual(batch.changes,[["atkp/1","Power",123,0],["atkp/0","Power",0,99]]);
  assert.deepEqual(batch.recipe,{...p,edits:[...p.edits.slice(1),["atkp","0","Power",99]]});
  const exp=tools.importCsv(original,p,"Row,Experience\nenmp/0,2200");
  assert.equal(exp.recipe.exp,2);
  assert.deepEqual(exp.recipe.edits,p.edits.slice(0,2));
  const comboCsv=tools.importCsv(original,p,"Row,Near\nptya/0/0,2.1e-1");
  assert.deepEqual(comboCsv.changes,[["ptya/0/0","Near",1.5,Math.fround(0.21)]]);
  assert.throws(()=>tools.exportCsv(original,p,"constructor"),/table/);
  for (const bad of ["","Row,Power","Row,Power,Power\natkp/1,4,5","Row,constructor\natkp/0,1",
    "Row,Power\natkp/0,11\natkp/0,22","Row,Power\natkp/0,7\nenmp/0,9","Row,Power\natkp/9,5",
    "Row,Power\natkp/0,2,1","Row,Power\natkp/0,2\natkp/1,65536",
    ...["","=1+2","1.25","0x20","1e-500","NaN","Infinity","-1",'5"'].map(v=>"Row,Power\natkp/0,"+v)])
    assert.throws(()=>tools.importCsv(original,p,bad),/CSV/);
  assert.equal(tools.exportCsv(original,p,"atkp"),csv);
  assert.equal(tools.rows(original).atkp.field("1","Power"),0);
  const other={...tools.blank(),edits:[p.edits[0],["atkp","0","Power",100]],enemies:p.enemies};
  assert.deepEqual(tools.merge(p,p),p);
  assert.deepEqual(tools.merge(p,other),{...p,edits:[...p.edits,other.edits[1]]});
  assert.throws(()=>tools.merge(p,{...other,exp:3}),/Conflict at EXP/);
  assert.throws(()=>tools.merge(p,{...other,edits:[["atkp","1","Power",0]]}),/Conflict at atkp/);
  const left=tools.merge(p,scene), right={...other,exp:3,glow:6250,ranks:[1200,...p.ranks.slice(1)],
    edits:[["atkp","1","Power",0],other.edits[1],[room,"0/0/0","Delay",3],[mission,"header","BonusReward",9]]};
  const originals=structuredClone([left,right]), conflicts=[];
  const selected=tools.merge(left,right,c=>{
    conflicts.push(c);
    return ["EXP","rank 1",room+" / 0/0/0 / Delay"].includes(c.name) ? "current" : "incoming";
  });
  assert.deepEqual(conflicts.map(c=>[c.name,c.current,c.incoming]),[
    ["EXP",2,3],["glow",6000,6250],["rank 1",1100,1200],["atkp / 1 / Power",123,0],
    [room+" / 0/0/0 / Delay",-2,3],[mission+" / header / BonusReward",42,9]]);
  assert.deepEqual(selected,{...left,glow:6250,edits:[right.edits[0],...left.edits.slice(1,5),
    right.edits[3],left.edits[6],other.edits[1]]});
  assert.deepEqual(tools.merge(left,right,()=>"current"),{...left,edits:[...left.edits,other.edits[1]]});
  assert.equal(tools.merge(left,right,()=>"incoming").exp,3);
  assert.throws(()=>tools.merge(left,right,()=>"skip"),/Conflict at EXP/);
  assert.deepEqual([left,right],originals);
  await tools.build(read,selected);
  const history=tools.recipeHistory();
  assert.equal(history.undoLabel,undefined);
  history.record(p,batch.recipe,"CSV import");
  history.record(batch.recipe,selected,"Merge");
  assert.equal(history.undoLabel,"Merge");
  assert.throws(()=>history.undo(selected,()=>{throw Error("Missing source");}),/Missing source/);
  assert.equal(history.undoLabel,"Merge");
  assert.equal(history.redoLabel,undefined);
  const restored=history.undo(selected);
  assert.deepEqual(restored,batch.recipe);
  assert.equal(history.redoLabel,"Merge");
  history.record(restored,structuredClone(restored),"No change");
  assert.deepEqual(history.redo(restored),selected);
  assert.deepEqual(history.undo(selected),batch.recipe);
  history.record(batch.recipe,scene,"Encounter");
  assert.equal(history.redoLabel,undefined);
  assert.deepEqual(history.undo(scene),batch.recipe);
  assert.deepEqual(history.undo(batch.recipe),p);
  for (let i=1;i<=51;i++) history.record({...p,exp:i-1},{...p,exp:i},"EXP");
  let state={...p,exp:51};
  for (let i=0;i<50;i++) state=history.undo(state);
  assert.equal(state.exp,1);
  assert.equal(history.undoLabel,undefined);
  const overlay=await tools.build(read,p);
  assert.equal(overlay.size,4);
  const battle=overlay.get("installed/00battle.bin");
  const grid=tools.rows(new DataView(battle.buffer));
  assert.equal(grid.atkp.field("0","Power"),0);
  assert.equal(grid.atkp.field("1","Power"),123);
  assert.equal(grid.enmp.field("0","Experience"),42);
  assert.deepEqual(grid.ptya.ids,["0/0"]);
  assert.equal(grid.ptya.field("0/0","Near"),1.5);
  assert.equal(tools.rows(original).atkp.field("1","Power"),0);
  assert.equal(overlay.get("installed/obj/test.mdlx")[32+16+2*14],253);
  assert.equal(overlay.get("installed/obj/test.mdlx")[32+16+2*7],1);
  assert.equal(new DataView(overlay.get("installed/obj/style.mdlx").buffer).getFloat32(64+16+2*24785,true),1100);
  assert.equal(new TextDecoder().decode(overlay.get("mod.yml")).match(/method: copy/g).length,3);
  const replay={...p,exp:1,edits:tools.compare(original,battle)};
  assert.deepEqual(tools.zip(await tools.build(read,replay)),tools.zip(overlay));
  const mixed=await tools.build(read,tools.merge(p,scene));
  const paths=tools.targets(tools.merge(p,scene));
  const modified=key=>mixed.get("installed/"+key);
  const recovered=await tools.recover(read,paths,modified);
  assert.deepEqual(recovered,tools.merge(replay,scene));
  assert.deepEqual(tools.zip(await tools.build(read,recovered)),tools.zip(mixed));
  assert.deepEqual(recovered,JSON.parse(JSON.stringify(recovered)));
  await assert.rejects(tools.recover(read,[room],read),/No changes/);
  await assert.rejects(tools.recover(read,[room,room],modified),/Duplicate/);
  await assert.rejects(tools.recover(read,["../test"],()=>assert.fail()),/Unsupported/);
  await assert.rejects(tools.recover(read,[mission],()=>new Uint8Array(1)),/size/);
  await assert.rejects(tools.recover(()=>null,[mission],modified),/Missing/);
  for (const path of paths) {
    const invalid=modified(path).slice();
    invalid[24]=255; // Edited member offset must never be followed.
    await assert.rejects(tools.recover(read,paths,key=>key===path ? invalid : modified(key)),/outside supported/);
  }
  const signed=Buffer.from(modified(room));
  signed.writeFloatLE(-0,32+52+4);
  await assert.rejects(tools.recover(read,[room],()=>signed),/outside supported/);
  const broken=battle.slice();
  broken[0]=0;
  assert.throws(()=>tools.compare(original,broken),/outside supported/);
  await assert.rejects(tools.build(()=>broken,p),/incompatible/);
  await assert.rejects(tools.build(()=>null,p),/Missing/);
  for (const patch of [{exp:65},{exp:-1},{glow:10000},{glow:0.1},{ranks:[500,...p.ranks.slice(1)]},
    {enemies:["../other"]},{enemies:[...p.enemies,...p.enemies]},{edits:[p.edits[0],p.edits[0]]},
    {edits:[["atkp","0","Power",-1]]},{edits:[["atkp","0","Power",65536]]},
    {edits:[["atkp","0","Power",1.5]]},{edits:[["ptya","0/0","Near",1e99]]},
    {edits:[["atkp","25","Power",1]]},{edits:[["atkp","1","constructor",1]]},{extra:true}])
    await assert.rejects(tools.build(read,{...p,...patch}));
  console.log("KHDMC Combat Tools tests passed");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
