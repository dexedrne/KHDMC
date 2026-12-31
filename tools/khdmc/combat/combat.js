"use strict";
// Physical layouts adapted from the PC reconstruction tools. See NOTICE.txt.
function createCombatTools(data) {
  const {files,tables,actors,style,ranks,recovery} = data;
  const battle = "00battle.bin";
  const types = {B:"Uint8",b:"Int8",H:"Uint16",h:"Int16",I:"Uint32",i:"Int32",f:"Float32"};
  const check = (ok,message) => { if (!ok) throw Error(message); };
  const maxEdits=2048;
  const format = "khdmc-combat/1";
  function blank() {
    return {format,exp:1,ranks:[...ranks],glow:5500,enemies:[],edits:[]};
  }
  function recipeHistory() {
    const past=[], future=[];
    function move(from,to,current,verify) {
      const step=from.at(-1);
      if (!step) return current;
      // A different source folder may be open. Keep both stacks intact if validation fails.
      verify(step.recipe);
      to.push({recipe:structuredClone(current),label:step.label});
      return from.pop().recipe;
    }
    return {
      get undoLabel() {return past.at(-1)?.label;},
      get redoLabel() {return future.at(-1)?.label;},
      record(before,after,label) {
        if (JSON.stringify(before)===JSON.stringify(after)) return;
        past.push({recipe:structuredClone(before),label});
        if (past.length>50) past.shift();
        future.length=0;
      },
      undo:(current,verify=validate)=>move(past,future,current,verify),
      redo:(current,verify=validate)=>move(future,past,current,verify)
    };
  }
  async function matches(bytes, path) {
    if (bytes.length !== files[path][0]) return false;
    const hash = await globalThis.crypto.subtle.digest("SHA-256",bytes);
    return Array.from(new Uint8Array(hash),x => x.toString(16).padStart(2,"0")).join("") === files[path][1];
  }
  // Read into a private buffer. Only catalogued, unmodified inputs can be patched.
  async function source(read,path) {
    const bytes = await read(path);
    check(bytes && await matches(bytes,path),"Missing or incompatible source file — " + path);
    return new DataView(Uint8Array.from(bytes).buffer);
  }
  // Only slots with replacement geometry and textures. Some other containers
  // change scripts or headers but reuse stock model data.
  const replacementSlots=new Set("30 40 50 60 70 80 90 A0 B0 C0 D0 E0 F0 G0 H0 J0 K0 N0".split(" ").map(s=>"W_EX010_"+s));
  const bladeEntries=[];
  for (const [path,[bytes]] of Object.entries(files)) {
    const match=/^(?:remastered\/)?obj\/(W_EX010(?:_[A-Z0-9]0)?|W_EX200)(?:_WI|_(?:BTLF|HTLF|KH1F)(?:_[LR])?)?\.(?:mdlx|mset|a\.us)(?:\/|$)/.exec(path);
    if (match) bladeEntries.push({path,slot:match[1],bytes});
  }
  const keyblades=[...new Set(bladeEntries.map(e=>e.slot))].sort();
  function keybladeIndex(slot="all",mode="full") {
    check(slot==="all" || keyblades.includes(slot),"Unknown Keyblade slot.");
    check(["modified","models","full"].includes(mode),"Choose modified, models or full.");
    const entries=bladeEntries.filter(e=>{
      if (slot!=="all" && e.slot!==slot) return false;
      if (mode==="modified") return replacementSlots.has(e.slot) && /\.mdlx(?:\/-[0-9]+\.dds)?$/.test(e.path);
      return mode==="full" || e.path.endsWith(".mdlx");
    });
    const models=entries.filter(e=>e.path.endsWith(".mdlx")).length;
    return {slot,mode,models,bytes:entries.reduce((n,e)=>n+e.bytes,0),entries};
  }
  async function keybladePack(read,slot,mode) {
    const pack=new Map();
    const {entries}=keybladeIndex(slot,mode);
    check(entries.length,"No matching Keyblade assets.");
    for (const {path} of entries) {
      const view=await source(read,path);
      pack.set(path,new Uint8Array(view.buffer));
    }
    return pack;
  }
  const bladeModels=bladeEntries.filter(e=>e.path.endsWith(".mdlx"));
  function keybladePlan(blades={}) {
    check(blades && typeof blades==="object" && !Array.isArray(blades),"Invalid Keyblade assignments.");
    const plan=new Map();
    for (const slot of Object.keys(blades).sort()) {
      const look=blades[slot];
      const targets=bladeModels.filter(e=>e.slot===slot);
      check(targets.length && replacementSlots.has(look),"Unknown Keyblade slot or appearance.");
      for (const {path} of targets) {
        const from=path.replace(slot,look);
        check(Object.hasOwn(files,from),"Missing Keyblade variant "+from);
        plan.set(path,from);
        for (const e of bladeEntries) {
          if (e.path.startsWith("remastered/"+from+"/") && e.path.endsWith(".dds"))
            plan.set(e.path.replace(look,slot),e.path);
        }
      }
    }
    return plan;
  }
  function assignKeyblade(p,look,slot) {
    validate(p);
    const assignments=look==="all" && slot==="all" ?
      Object.fromEntries([...replacementSlots].map(k=>[k,k])) : {[slot]:look};
    const plan=keybladePlan(assignments);
    const inputs=new Set(plan.values());
    for (const path of plan.keys()) if (path.endsWith(".mdlx")) inputs.add(path);
    const changes=Object.entries(assignments).filter(([k,v])=>p.blades?.[k]!==v)
      .map(([k,v])=>[k,"Appearance",p.blades?.[k] || "Unassigned",v]);
    const untouched=bladeEntries.filter(e=>e.path.includes(".mdlx/") && Object.hasOwn(assignments,e.slot) && !plan.has(e.path));
    return {recipe:{...p,blades:{...p.blades,...assignments}},changes,inputs:[...inputs],outputs:[...plan.keys()],
      untouched:untouched.map(e=>e.path)};
  }
  // Replace geometry and embedded textures only. Collision and script members
  // stay with the destination weapon, including their original directory names.
  function dressBlade(target,look) {
    const count=target.getUint32(4,true);
    check((count===3 || count===4) && look.getUint32(4,true)>=2,"Unsupported Keyblade model.");
    let length=16+count*16;
    const parts=[];
    for (let i=0;i<count;i++) {
      const dir=16+i*16, view=i<2 ? look : target;
      const type=[4,7,23,3][i];
      check(view.getUint32(dir,true)===type && target.getUint32(dir,true)===type,"Unexpected Keyblade member.");
      const block=member(view,i);
      const align=type===7 ? 128 : 16;
      length=Math.ceil(length/align)*align;
      parts.push({view,dir,block,start:length});
      length+=block.byteLength;
    }
    const bytes=new Uint8Array(length), result=new DataView(bytes.buffer);
    bytes.set(new Uint8Array(target.buffer,0,16));
    for (const {view,dir,block,start} of parts) {
      bytes.set(new Uint8Array(view.buffer,dir,8),dir);
      result.setUint32(dir+8,start,true);
      result.setUint32(dir+12,block.byteLength,true);
      bytes.set(new Uint8Array(block.buffer,block.byteOffset,block.byteLength),start);
    }
    return bytes;
  }
  async function bladeOutput(read,path,from,look) {
    look ??= await source(read,from);
    return path===from || path.endsWith(".dds") ? new Uint8Array(look.buffer) :
      dressBlade(await source(read,path),look);
  }
  function recoverRows(path,original,bytes,edits,prior=0) {
    const copy=new DataView(original.buffer.slice(0));
    const before=encounter(path,original), after=encounter(path,copy);
    new Uint8Array(copy.buffer).set(bytes);
    for (const [id,row] of after) for (const key of row.fields) {
      const value=row.field(key);
      if (value!==before.get(id).field(key)) edits.push([path,id,key,value]);
      check(prior+edits.length<=maxEdits,"More than 2,048 changes. Recover a smaller set.");
    }
  }
  async function recoverBlades(read,paths,modified,p) {
    const blades={}, consumed=new Set();
    // A weapon with only collision edits stays pending for normal row recovery.
    for (const {slot,path} of bladeModels) {
      if (!paths.has(path) || blades[slot]) continue;
      // Compare with trusted reconstructions. Never follow offsets from an import.
      for (const look of keyblades) {
        if (!replacementSlots.has(look)) continue;
        const plan=keybladePlan({[slot]:look});
        if (![...plan.keys()].every(key=>paths.has(key))) continue;
        const edits=[];
        let exact=true;
        for (const [key,from] of plan) {
          const data=await read(from);
          if (!data || !await matches(data,from)) {exact=false;break;}
          const expected=await bladeOutput(read,key,from,new DataView(Uint8Array.from(data).buffer));
          const actual=await modified(key,expected.length);
          if (actual?.length!==expected.length) {exact=false;break;}
          if (actual.every((v,i)=>v===expected[i])) continue;
          if (!isModel(key)) {exact=false;break;}
          // Recover against the reconstructed destination layout, never an imported directory.
          const base=new DataView(expected.buffer,expected.byteOffset,expected.byteLength);
          try {
            recoverRows(key,base,actual,edits,p.edits.length);
            applyEncounter(key,base,{edits});
          } catch {exact=false;break;}
          if (!actual.every((v,i)=>v===expected[i])) {exact=false;break;}
        }
        if (!exact) continue;
        p.edits.push(...edits);
        blades[slot]=look;
        for (const key of plan.keys()) consumed.add(key);
        break;
      }
    }
    for (const key of consumed) paths.delete(key);
    return blades;
  }
  function member(view,i) {
    const dir = 16 + i*16;
    const start=view.getUint32(dir+8,true), size=view.getUint32(dir+12,true);
    check(start+size<=view.byteLength,"Member exceeds archive size.");
    return new DataView(view.buffer,view.byteOffset+start,size);
  }
  function memberName(view,i) {
    return String.fromCharCode(...new Uint8Array(view.buffer,view.byteOffset+20+16*i,4)).replace(/\0+$/,"");
  }
  function rows(view) {
    const result = {};
    for (let i=0; i<view.getUint32(4,true); i++) {
      const name = memberName(view,i);
      if (!Object.hasOwn(tables,name)) continue;
      const part = member(view,i), count = name==="lvpm" ? 99 : part.getUint32(4,true);
      const [stride,fields] = tables[name], offsets = new Map(), groups=[];
      function add(start,n,prefix) {
        check(start+n*stride <= part.byteLength,"Incomplete " + name);
        for (let k=0; k<n; k++) offsets.set(prefix+k,start+k*stride);
      }
      if (name==="lvpm") {
        check(!result.lvpm && part.byteLength===count*stride,"Expected one table of 99 enemy levels in lvpm.");
        for (let level=1;level<=count;level++) offsets.set(String(level),(level-1)*stride);
      } else if (name === "ptya" || name === "lvup") {
        const seen = new Map();
        for (let j=0; j<count; j++) {
          const at = part.getUint32(8+4*j,true) * (name === "lvup" ? 4 : 1);
          if (!at) continue;
          if (seen.has(at)) {seen.get(at).push(j);continue;}
          const aliases=[j];
          seen.set(at,aliases);
          groups.push(aliases);
          add(at+4,part.getUint32(at,true),j+"/");
        }
      } else add(8,count,"");
      function field(row,key,value) {
        check(typeof row === "string" && offsets.has(row) && typeof key === "string" && Object.hasOwn(fields,key),
          "Unknown " + name + " row or field");
        const [delta,fmt] = fields[key], type = types[fmt[1]], at = offsets.get(row)+delta;
        if (value !== undefined) {
          const valid = type === "Float32" ? Number.isFinite(Math.fround(value)) : Number.isInteger(value);
          check(typeof value === "number" && valid,"Invalid " + key);
          if (name==="lvpm" && key==="HpPercent") check(value>0,"Enemy HP percentage must be positive.");
          part["set"+type](at,value,true);
          check(type === "Float32" || part["get"+type](at,true) === value,key + " is outside " + type + " range");
        }
        return part["get"+type](at,true);
      }
      result[name] = {ids:[...offsets.keys()],fields:Object.keys(fields),field};
      if (groups.length) result[name].groups=groups;
    }
    return result;
  }
  const system="03system.bin";
  const objectFile="00objentry.bin";
  const movementGroups={
    plyr:{recovery:["BlowRecoveryH","BlowRecoveryV","BlowRecoveryTime"]},
    fmab:{
      jump:["HighJumpHeight"], dodge:["AirDodgeHeight","AirDodgeSpeed"],
      slide:["AirSlideTime","AirSlideSpeed","AirSlideBrake","AirSlideStopBrake","AirSlideInvulnerableFrames"],
      glide:["GlideSpeed","GlideFallRatio","GlideFallHeight","GlideFallMax","GlideAcceleration","GlideStartHeight","GlideEndHeight","GlideTurnSpeed"],
      roll:["DodgeRollInvulnerableFrames"]
    },
    prty:{
      ground:["WalkSpeed","RunSpeed","TurnSpeed","DashSpeed","Acceleration","Brake"],
      jump:["JumpHeight","HangHeight","HangMargin","UpDownSpeed"],
      recovery:["StunTime","MpChargeTime"]
    }
  };
  const floats=names=>Object.fromEntries(names.map((k,i)=>[k,[4*i,"f"]]));
  // pref/magi stores one mixed record per form, level and finisher.
  // Field order follows builder/magibake.py and core/spells.lua.
  const spellGroups={
    fire:["FireRadius","FireHeight","FireLifetime"],
    blizzard:["BlizzardTurn","BlizzardLifetime","BlizzardSpeed","BlizzardRadius","BlizzardRecoil"],
    thunder:["ThunderGroundCheck","ThunderRadius","ThunderColumnHeight","ThunderColumnRadius","ThunderDelay","ThunderDuration"],
    cure:["CureRadius"],
    magnet:["MagnetHeight","MagnetRise","MagnetHold","MagnetFade","MagnetRadius"],
    reflect:["ReflectRadius","ReflectBurstTime","ReflectEndTime","Burst1Radius","Burst1Height","Burst2Hits",
      "Burst2Radius","Burst2Height","Burst3Hits","Burst3Radius","Burst3Height"]
  };
  const spellFields=floats(Object.values(spellGroups).flat());
  for (const key of ["Burst2Hits","Burst3Hits"]) spellFields[key][1]="i";
  const systemFields={
    magi:spellFields,
    plyr:{BlowRecoveryH:[80,"f"],BlowRecoveryV:[84,"f"],BlowRecoveryTime:[88,"f"]},
    // 03system pref/sstm, 32-bit settings in builder/kh2params/tables.py order.
    sstm:{FallMax:[28,"f"],BlowBrakeXZ:[32,"f"],BlowMinXZ:[36,"f"],BlowBrakeUp:[40,"f"],
      BlowUp:[44,"f"],BlowSpeed:[48,"f"],HitBackSmall:[60,"f"],HitBackToJump:[64,"f"],
      DriveBerserkAttack:[292,"i"],MpHaste:[296,"f"],MpHastera:[300,"f"],MpHastega:[304,"f"],
      DamageAspir:[344,"f"],ComboDamageUp:[312,"i"],ReactionDamageUp:[316,"i"],ElementUp:[340,"i"],
      DefenseMaster:[380,"f"],DefenseMasterRatio:[384,"i"],ItemUp:[364,"i"],MpToMpDrive:[132,"f"],
      DriveEnemy:[104,"f"],ChangeTimeEnemy:[108,"f"],DriveTime:[112,"f"],DriveTimeRelax:[116,"f"],
      ChangeTimeAddRate:[120,"f"],ChangeTimeSubRate:[124,"f"],MpDriveRate:[128,"f"],
      AntiFormDriveCount:[148,"i"],AntiFormSubCount:[152,"i"],FinalFormSubCount:[172,"i"]},
    // The growth groups above follow the on-disk float order.
    fmab:floats(Object.values(movementGroups.fmab).flat()),
    prty:floats(["WalkSpeed","RunSpeed","JumpHeight","TurnSpeed","HangHeight","HangMargin","StunTime",
      "MpChargeTime","UpDownSpeed","DashSpeed","Acceleration","Brake","Subjective"]),
    cmd:{Execute:[2,"H"],Argument:[4,"h"],SubMenu:[6,"b"],Icon:[7,"B"],Message:[8,"i"],Flags:[12,"I"],
      Range:[16,"f"],Direction:[20,"f"],DirectionRange:[24,"f"],Cost:[28,"B"],Camera:[29,"B"],Priority:[30,"B"],
      Receiver:[31,"B"],Time:[32,"H"],Require:[34,"H"],Mark:[36,"B"],Action:[37,"B"],ReactionCount:[38,"H"],
      DistRange:[40,"H"],Score:[42,"H"],DisableForm:[44,"H"],Group:[46,"B"]},
    item:{Flag0:[3,"B"],Flag1:[4,"B"],Rank:[5,"B"],Stat:[6,"H"],Name:[8,"H"],Description:[10,"H"],
      ShopBuy:[12,"H"],ShopSell:[14,"H"],Command:[16,"H"],Slot:[18,"H"],Picture:[20,"h"],Icon1:[22,"B"],Icon2:[23,"B"]},
    stat:{Ability:[2,"H"],Attack:[4,"B"],Magic:[5,"B"],Defense:[6,"B"],AP:[7,"B"],Fire:[9,"B"],
      Ice:[10,"B"],Lightning:[11,"B"],Dark:[12,"B"],General:[14,"B"]}
  };
  const objectFields={
    ModelFrom:[8,"name"],AnimationFrom:[40,"name"],Type:[4,"B"],Subtype:[5,"B"],DrawPriority:[6,"B"],
    WeaponJoint:[7,"B"],Flags:[72,"H"],Target:[74,"B"],NeoStatus:[76,"H"],NeoMoveset:[78,"H"],
    Weight:[80,"f"],SpawnLimiter:[84,"B"],Page:[85,"B"],Shadow:[86,"B"],Form:[87,"B"],
    Spawn1:[88,"H"],Spawn2:[90,"H"],Spawn3:[92,"H"],Spawn4:[94,"H"]
  };
  const objectGroups={
    model:["ModelFrom"],animation:["AnimationFrom"],movement:["NeoMoveset"],
    loadout:["ModelFrom","AnimationFrom","WeaponJoint","NeoStatus","NeoMoveset","Form"],
    spawns:["Spawn1","Spawn2","Spawn3","Spawn4"]
  };
  const isMotion=path=>path.startsWith("obj/") && path.endsWith(".mset");
  const triggerNames={
    range:{3:"No gravity",10:"Hit",11:"Combo",12:"Weapon trail",14:"Reaction window",16:"First follow-up",
      17:"Second follow-up",20:"Reaction command",22:"Turn",23:"Face",26:"Limit command",27:"No hit",28:"Turn",
      29:"Prevent fall",33:"Hit",35:"Recast",41:"Move",42:"Keep momentum",49:"Keep on landing",50:"Finisher"},
    frame:{0:"Jump",1:"Effect",2:"Footstep",6:"Use item",7:"Shot",8:"Sound",9:"Throw",13:"Voice",
      14:"Voice table",16:"Command lock",17:"Cast",21:"Turn to lock"}
  };
  const motionGroups={combo:"Combo and finisher",hit:"Hit windows",follow:"Follow-ups",ranges:"All ranges",frames:"Frame events",all:"All triggers"};
  function motionRows(view,rows,add) {
    const blocks=new Map();
    function scan(set,prefix) {
      check(set.getUint32(0,true)===0x01524142,"Invalid motion archive.");
      const count=set.getUint32(4,true), slots=[], limits=new Map();
      check(16+16*count<=set.byteLength,"Incomplete motion directory.");
      for (let i=0;i<count;i++) {
        const dir=16+16*i, size=set.getUint32(dir+12,true);
        if (!size) continue;
        const start=set.getUint32(dir+8,true);
        check(start>=16+16*count && start+size<=set.byteLength,"Invalid motion slot.");
        slots.push({index:i,start,kind:set.getUint16(dir,true)});
      }
      // Some slot sizes omit the trigger tail. Bound it by the next distinct slot.
      let end=set.byteLength;
      for (const pos of [...new Set(slots.map(s=>s.start))].sort((a,b)=>b-a)) {
        limits.set(pos,end);
        end=pos;
      }
      for (const {index,start,kind} of slots) {
        const slot=prefix+index, clip=new DataView(set.buffer,set.byteOffset+start,limits.get(start)-start);
        if (kind===20 && !prefix) {scan(clip,slot+".");continue;}
        check(kind===17 && clip.getUint32(0,true)===0x01524142,"Invalid motion "+slot);
        const count=clip.getUint32(4,true);
        let length,part;
        for (let i=0;i<count;i++) {
          const at=16+i*16, type=clip.getUint16(at,true);
          if (!clip.getUint32(at+12,true)) continue;
          if (type===9) length=member(clip,i).getInt32(164,true);
          if (type===16) part=member(clip,i);
        }
        if (!part) continue;
        const name=memberName(set,index);
        if (blocks.has(part.byteOffset)) {
          const motion=blocks.get(part.byteOffset);
          motion.slots.push(slot);
          if (!motion.names.includes(name)) motion.names.push(name);
          continue;
        }
        check(length>0,"Missing motion length in slot "+slot);
        const motion={slots:[slot],names:[name],length};
        blocks.set(part.byteOffset,motion);
        let at=4;
        for (const kind of ["range","frame"]) {
          const range=kind==="range", header=range ? 6 : 4;
          if (!range) check(at===part.getUint16(2,true),"Invalid frame offset in slot "+slot);
          for (let i=0;i<part.getUint8(range ? 0 : 1);i++) {
            const type=part.getUint8(at+header-2), n=part.getUint8(at+header-1);
            check(n<=4 && at+header+2*n<=part.byteLength,"Incomplete trigger in slot "+slot);
            const fields=range ? {Start:[0,"h"],End:[2,"h"]} : {Frame:[0,"h"]};
            for (let j=0;j<n;j++) fields["Param"+(j+1)]=[header+2*j,"h"];
            const id=slot+"/"+kind+"/"+i;
            add(id,(triggerNames[kind][type] || "Trigger")+" · "+kind+" "+type,part,at,fields);
            Object.assign(rows.get(id),{motion,kind,type});
            at+=header+2*n;
          }
        }
      }
    }
    scan(view,"");
  }
  const isModel=path=>path.startsWith("obj/") && path.endsWith(".mdlx");
  const shapeFields={X:[8,"h"],Y:[10,"h"],Z:[12,"h"],PositionHeight:[14,"h"],Radius:[16,"h"],Height:[18,"h"]};
  const shapeTypes={2:"Hurtbox",5:"Reaction",6:"Attack",15:"Tip"};
  function collisionRows(view,rows,add) {
    const count=view.getUint32(4,true);
    check(view.getUint32(0,true)===0x01524142 && 16+16*count<=view.byteLength,"Invalid model directory.");
    for (let i=0;i<count;i++) {
      const dir=16+16*i;
      if (view.getUint16(dir,true)===4 && view.getUint32(dir+12,true)>=162)
        rows.bones=member(view,i).getUint16(160,true);
      if (view.getUint16(dir,true)!==23 || !view.getUint32(dir+12,true)) continue;
      const part=member(view,i), n=part.getUint32(0,true);
      check(!rows.size && part.byteLength===64+20*n && part.byteOffset>=view.byteOffset+16+16*count,"Invalid collision table.");
      for (let j=0;j<n;j++) {
        const at=64+20*j, id="shape/"+j;
        const group=part.getUint8(at), argument=part.getInt16(at+2,true), type=part.getUint8(at+4);
        const shape=part.getUint8(at+5), bone=part.getInt16(at+6,true);
        const label=(shapeTypes[type] || "Type "+type)+" · group "+group+" · bone "+bone;
        add(id,label,part,at,shapeFields);
        Object.assign(rows.get(id),{group,argument,type,shape,bone});
      }
    }
  }
  const archivePaths=Object.keys(files).filter(k=>isModel(k) || isMotion(k) || k===objectFile || k===system || files[k][2]==="rooms" || k.startsWith("msn/") && k.endsWith(".bar"));
  const archives=new Set(archivePaths);
  const entityFields={
    Object:[0,"I"], X:[4,"f"], Y:[8,"f"], Z:[12,"f"], RotationX:[16,"f"], RotationY:[20,"f"], RotationZ:[24,"f"],
    SpawnType:[28,"B"], Argument:[29,"B"], Serial:[30,"h"], Arg1:[32,"i"], Arg2:[36,"i"], Talk:[40,"h"],
    Delay:[42,"h"], Reaction:[44,"h"], Range:[46,"h"], Level:[48,"B"], Medal:[49,"B"]
  };
  const missionFields={
    Flags:[4,"H"], Information:[6,"H"], PauseController:[8,"B"], PauseInformation:[10,"H"],
    HelpSequence:[12,"B"], BonusReward:[13,"B"], AntiformMultiplier:[14,"B"]
  };
  const commandNames={4:"Timer",5:"Counter",6:"Gauge",11:"Drive refill ratio"};
  function encounter(path,view) {
    check(path===objectFile || archives.has(path),"Unsupported encounter archive");
    const rows=new Map();
    const refs=path===objectFile ? {ModelFrom:new Map(),AnimationFrom:new Map(),NeoMoveset:new Set(),NeoStatus:new Set()} : null;
    const text=(at)=>String.fromCharCode(...new Uint8Array(view.buffer,view.byteOffset+at,32)).split("\0")[0];
    function add(id,label,part,at,fields,itemType) {
      function field(key,value,preview=false) {
        check(Object.hasOwn(fields,key),"Unknown field "+key+" in "+path);
        const [delta,fmt]=fields[key], type=types[fmt];
        if (fmt==="name") {
          // Always copy the original reference, even for two-way swaps in one recipe.
          const own=rows.get(id);
          const name=value===undefined ? text(at+delta) :
            key==="AnimationFrom" && value===0 ? "" : rows.get("objects/"+value)?.[key];
          check(name!==undefined && refs[key].has(name),"Unknown "+key+" reference.");
          const donor=!name ? 0 : name===own[key] ? own.object : refs[key].get(name);
          if (value!==undefined && !preview) {
            const bytes=new Uint8Array(view.buffer,view.byteOffset+at+delta,32);
            bytes.fill(0);
            for (let j=0;j<name.length;j++) bytes[j]=name.charCodeAt(j);
          }
          return donor;
        }
        if (value!==undefined) {
          check(Number.isFinite(value),"Invalid "+key);
          const test=new DataView(new ArrayBuffer(4));
          test["set"+type](0,value,true);
          const stored=test["get"+type](0,true);
          check(Number.isFinite(stored) && (fmt==="f" || stored===value),key+" is outside "+type+" range");
          if (fields===shapeFields && (key==="Radius" || key==="Height"))
            check(stored>=0 || stored===field(key),key+" must be nonnegative.");
          if (refs) {
            if (key==="NeoMoveset" || key==="NeoStatus") check(refs[key].has(stored),"Unknown "+key+" reference.");
            if (objectGroups.spawns.includes(key) && stored) check(rows.has("objects/"+stored),"Unknown spawn object "+stored);
          }
          if (path===system) {
            if (fields===spellFields || fields===systemFields.plyr || fields===systemFields.sstm) check(stored>=0,key+" must be nonnegative.");
            if (key==="FallMax") check(stored>0,"FallMax must be positive.");
            if (["BlowBrakeXZ","BlowMinXZ","BlowBrakeUp"].includes(key)) check(stored<=1,key+" must be at most 1.");
            if (key==="Ability" && stored) check(rows.get("item/"+stored)?.itemType===19,"Choose an ability item ID or zero.");
            if (key==="Command" && stored) check(rows.has("cmd/"+stored),"Unknown command ID.");
            if (key==="Stat" && itemType>=2 && itemType<=13) check(rows.has("stat/"+stored),"Unknown equipment stat ID.");
          }
          if (preview) return stored;
          part["set"+type](at+delta,stored,true);
        }
        return part["get"+type](at+delta,true);
      }
      rows.set(id,{label,fields:Object.keys(fields),field});
    }
    if (isModel(path)) collisionRows(view,rows,add);
    else if (isMotion(path)) motionRows(view,rows,add);
    else if (path===objectFile) {
      check(view.byteLength===8+view.getUint32(4,true)*96,"Unexpected object table size.");
      refs.AnimationFrom.set("",0);
      for (let at=8;at<view.byteLength;at+=96) {
        const object=view.getUint32(at,true), id="objects/"+object;
        check(!rows.has(id),"Duplicate "+id);
        add(id,text(at+8),view,at,objectFields);
        const row=rows.get(id);
        row.object=object;
        for (const k of ["ModelFrom","AnimationFrom"]) {
          row[k]=text(at+objectFields[k][0]);
          if (!refs[k].has(row[k])) refs[k].set(row[k],object);
        }
        for (const k of ["NeoMoveset","NeoStatus"]) refs[k].add(row.field(k));
      }
    } else if (path===system) {
      for (let i=0;i<view.getUint32(4,true);i++) {
        const name=memberName(view,i);
        if (name==="pref") {
          const pref=member(view,i);
          for (let j=0;j<pref.getUint32(4,true);j++) {
            const table=memberName(pref,j);
            if (table==="magi") {
              const data=member(pref,j), stride=31*4, header=4+36*4;
              check(data.byteLength>=header && data.getUint32(0,true)===36,"Invalid magi directory.");
              const offsets=new Set();
              for (let slot=0;slot<36;slot++) {
                const at=data.getUint32(4+4*slot,true);
                if (!at) continue;
                const id="magi/"+slot;
                check(slot%10<6 && at>=header && (at-header)%stride===0 && at+stride<=data.byteLength &&
                  !offsets.has(at) && !rows.has(id),"Invalid or shared spell record "+id+".");
                offsets.add(at);
                const form=["Base","Wisdom","Master","Final"][Math.floor(slot/10)];
                add(id,form+" · Lv. "+(1+Math.floor(slot%10/2))+(slot%2 ? " finisher" : " normal"),data,at,spellFields);
              }
              continue;
            }
            if (table==="sstm") {
              const settings=member(pref,j);
              check(!rows.has("sstm/0") && settings.byteLength===97*4,"Invalid sstm settings.");
              add("sstm/0","Ability boosts",settings,0,systemFields.sstm);
              continue;
            }
            if (!Object.hasOwn(movementGroups,table)) continue;
            const part=member(pref,j), count=part.getUint32(0,true);
            const start=4+count*4, fields=systemFields[table], stride=table==="plyr" ? 116 : Object.keys(fields).length*4;
            check(start<=part.byteLength && (part.byteLength-start)%stride===0,"Incomplete "+table+" table.");
            // Physical rows have stable recipe keys even when slots are shared or out of order.
            for (let at=start;at<part.byteLength;at+=stride) {
              const index=(at-start)/stride, id=table+"/"+index;
              check(!rows.has(id),"Duplicate "+id);
              const label=table==="plyr" ? (["Base","Valor","Wisdom","Master","Final"][index] ?? "Player recovery") : table==="prty" ? "Party movement" : index<4 ? "Growth level "+(index+1) : "Extra growth row";
              add(id,label,part,at,fields);
              rows.get(id).slots=[];
            }
            for (let slot=0;slot<count;slot++) {
              const offset=part.getUint32(4+slot*4,true);
              if (!offset) continue;
              const row=rows.get(table+"/"+((offset-start)/stride));
              check(row,"Invalid "+table+" offset.");
              row.slots.push(slot);
            }
          }
          continue;
        }
        if (name!=="cmd" && name!=="item") continue;
        const part=member(view,i);
        let pos=0;
        // The second header follows the installed item count, which differs from the base game.
        for (const table of name==="cmd" ? ["cmd"] : ["item","stat"]) {
          const count=part.getUint32(pos+4,true), stride={cmd:48,item:24,stat:16}[table];
          pos+=8;
          check(pos+count*stride<=part.byteLength,"Incomplete "+table+" table.");
          for (let j=0;j<count;j++,pos+=stride) {
            const id=table+"/"+part.getUint16(pos,true);
            const type=table==="item" ? part.getUint8(pos+2) : undefined;
            const label=table==="cmd" ? "Command" : table==="stat" ? "Equipment stats" :
              type===2 ? "Keyblade" : type===19 ? "Ability" : "Item type "+type;
            check(!rows.has(id),"Duplicate "+id);
            add(id,label,part,pos,systemFields[table],type);
            if (table==="item") rows.get(id).itemType=type;
          }
        }
        check(pos===part.byteLength,"Unexpected "+name+" table size.");
      }
    } else if (path.startsWith("msn/")) {
      const part=member(view,0);
      check(view.getUint16(16,true)===2 && part.byteLength>=28,"Missing mission header");
      add("header","Mission "+part.getUint16(2,true),part,0,missionFields);
      let at=28, i=0;
      while (at+4<=part.byteLength) {
        const op=part.getUint16(at,true);
        if (!op) break;
        // One gauge declares four parameters but stores three. Never extend the member.
        const n=Math.min(part.getUint16(at+2,true),Math.floor((part.byteLength-at-4)/4));
        at+=4;
        if (commandNames[op] && n) {
          const fields={};
          for (let j=0;j<n;j++) fields["Parameter "+(j+1)]=[4*j,op===11?"f":"I"];
          add("command/"+i,commandNames[op],part,at,fields);
        }
        i++;
        at+=n*4;
      }
    } else {
      for (let i=0; i<view.getUint32(4,true); i++) {
        const dir=16+i*16;
        if (view.getUint16(dir,true)!==12 || !view.getUint32(dir+12,true)) continue;
        const part=member(view,i);
        check(part.getUint32(0,true)===2,"Unsupported spawn format");
        let at=8;
        for (let group=0;group<part.getUint32(4,true);group++) {
          const counts=Array.from({length:5},(_,j)=>part.getInt16(at+4+2*j,true));
          check(counts.every(n=>n>=0),"Invalid spawn counts");
          const [entities,activators,walks,returns,signals]=counts;
          at+=44;
          for (let j=0;j<entities;j++,at+=64)
            add(i+"/"+group+"/"+j,"Object "+part.getUint32(at,true),part,at,entityFields);
          at+=64*activators;
          for (let w=0;w<walks;w++) at+=8+12*part.getUint16(at+2,true);
          at+=16*returns+8*signals;
        }
        check(at===part.byteLength,"Incomplete room data");
      }
    }
    return rows;
  }
  function spawnOverrides(scenes,p) {
    const changes=new Map();
    for (const [path,id,key,value] of p.edits) {
      if (key!=="Object" || !path.startsWith("ard/")) continue;
      const row=scenes.get(path)?.get(id);
      check(row,"Missing spawn "+path+" / "+id);
      if (!changes.has(path)) changes.set(path,new Map());
      changes.get(path).set(id,row.field(key,value,true));
    }
    return changes;
  }
  function enemySpawns(scenes,p) {
    validate(p);
    const objects={}, changes=spawnOverrides(scenes,p);
    let roomsScanned=0;
    // A localized script and a shared script can have the same object ID.
    for (const [file,actor] of Object.entries(actors)) {
      const entry=objects[actor.ids] ??= {scripts:[],rooms:{}};
      entry.scripts.push(file);
    }
    for (const [path,rows] of scenes) {
      if (!archives.has(path) || !path.startsWith("ard/")) continue;
      roomsScanned++;
      const overrides=changes.get(path);
      for (const [id,row] of rows) {
        const object=overrides?.get(id) ?? row.field("Object");
        const match=objects[object];
        if (match) (match.rooms[path] ??= []).push(id);
      }
    }
    return {roomsScanned,objects};
  }
  function enemyReport(matches,selected) {
    validate({...blank(),enemies:selected});
    const chosen=new Set(selected), rooms=new Map(), unmatched=[], sharedIds=[];
    let spawnRows=0;
    // Each row has one object ID even when several selected files share it.
    for (const [id,entry] of Object.entries(matches.objects)) {
      const files=entry.scripts.filter(k=>chosen.has(k));
      if (!files.length) continue;
      if (entry.scripts.length>1) sharedIds.push(Number(id));
      if (!Object.keys(entry.rooms).length) unmatched.push(...files);
      for (const [path,rows] of Object.entries(entry.rooms)) {
        if (!rooms.has(path)) rooms.set(path,{path,rows:0,objects:[]});
        const room=rooms.get(path);
        room.rows+=rows.length;
        room.objects.push(Number(id));
        spawnRows+=rows.length;
      }
    }
    const totalRooms=archivePaths.filter(k=>k.startsWith("ard/")).length;
    const sorted=[...rooms.values()].sort((a,b)=>b.rows-a.rows || a.path.localeCompare(b.path));
    return {...matches,selected,impact:{totalRooms,spawnRows,rooms:sorted,unmatched,sharedIds}};
  }
  const isScript=(path,id)=>Object.hasOwn(actors,path) && !id.startsWith("shape/");
  function checkTime(value) {
    check(Number.isInteger(value) && value>0 && value<=16777216,"Use whole time units from 1 to 16777216.");
    return value;
  }
  function applyEncounter(path,view,p) {
    const rows=encounter(path,view);
    if (path===objectFile) checkObjectSpawns(rows,p);
    if (isMotion(path)) checkMotionEdits(path,rows,p);
    for (const [file,id,key,value] of p.edits) {
      if (file!==path || isScript(path,id)) continue;
      check(rows.has(id),"Unknown row "+id+" in "+file);
      rows.get(id).field(key,value);
    }
    return rows;
  }
  // Controller literals are indexed by the push instruction, in script words.
  const meterPC={decay:10341,event75:237,capture:15371,motion249:16160,
    recovery1:24979,recovery2:25011,recovery3:25052,recovery4:25093,recovery5:25134,recovery6:25175,recovery7:25216};
  const meterDefaults={decay:2.5,event75:400,capture:60,motion249:500};
  recovery.forEach((v,i)=>meterDefaults["recovery"+(i+1)]=v);
  const exact=n=>Number.isFinite(n) && Math.fround(n)===n;
  const pointsOk=n=>exact(n) && n>=0 && n<=10000;
  function validate(p) {
    const schema = [...Object.keys(blank()),"blades","meter"];
    check((p?.format === format || p?.format === "khdmc-nmc/1") && Object.keys(p).every(k=>schema.includes(k)),"Choose a KHDMC combat recipe.");
    if (Object.hasOwn(p,"blades")) keybladePlan(p.blades);
    check(Number.isInteger(p.exp) && p.exp>=0 && p.exp<=65,"EXP must be an integer from 0 through 65.");
    if (Object.hasOwn(p,"meter"))
      check(p.meter && typeof p.meter==="object" && !Array.isArray(p.meter) &&
        Object.entries(p.meter).every(([k,v])=>Object.hasOwn(meterDefaults,k) && pointsOk(v)),
        "Use known style settings and exact float32 values from 0 to 10000.");
    const levels=recovery.map((v,i)=>p.meter?.["recovery"+(i+1)] ?? v);
    check(levels[0]>0,"Rank 1 recovery must be positive.");
    check(Array.isArray(p.ranks) && p.ranks.length===6,"Six rank thresholds required.");
    p.ranks.forEach((n,i)=>check(exact(n) && n>levels[i] && n<=levels[i+1],
      "Rank "+(i+1)+" threshold must be above "+levels[i]+" and at most "+levels[i+1]+" (exact float32)."));
    check(exact(p.glow) && p.glow>=0 && p.glow<10000,"Glow must be 0 to below 10,000 (exact float32).");
    check(Array.isArray(p.enemies) && new Set(p.enemies).size===p.enemies.length &&
      p.enemies.every(k=>typeof k==="string" && Object.hasOwn(actors,k)),"Unknown or duplicate enemy.");
    check(Array.isArray(p.edits) && p.edits.length<=maxEdits,"Use up to 2,048 field edits.");
    const seen = new Set(), times=new Map();
    for (const edit of p.edits) {
      check(Array.isArray(edit) && edit.length===4 && typeof edit[0]==="string" && (Object.hasOwn(tables,edit[0]) || archives.has(edit[0]) || Object.hasOwn(actors,edit[0])) &&
        typeof edit[1]==="string" && typeof edit[2]==="string" && Number.isFinite(edit[3]),"Invalid field edit.");
      if (isModel(edit[0]) && (edit[1].startsWith("shape/") || !Object.hasOwn(actors,edit[0]))) {
        check(/^shape\/(0|[1-9]\d*)$/.test(edit[1]) && Object.hasOwn(shapeFields,edit[2]),"Invalid collision edit.");
      } else if (Object.hasOwn(actors,edit[0])) {
        const [path,id,field,value]=edit;
        if (field==="Harder") {
          check((value===0 || value===1) && actors[path].branches.some(([pc])=>String(pc)===id),
            "Invalid enemy script check in "+path);
        } else {
          const base=actors[path].pacing?.[id];
          check(base && Object.hasOwn(actors[path].pacing,id) && Object.hasOwn(base,field),"Invalid enemy script timing in "+path);
          const key=path+" PC "+id;
          if (!times.has(key)) times.set(key,{...base});
          times.get(key)[field]=checkTime(value);
        }
      }
      const key = JSON.stringify(edit.slice(0,3));
      check(!seen.has(key),"Duplicate field edit.");
      seen.add(key);
    }
    for (const [key,row] of times)
      check(row.RegularMin<=row.RegularMax && (row.HardFixed || row.HardMin<=row.HardMax),
        key+" · Minimum time exceeds maximum.");
    return p;
  }
  function merge(left,right,choose) {
    validate(left);
    validate(right);
    function combine(name,a,b,base) {
      if (a===base) return b;
      if (b===base || a===b) return a;
      const side=choose?.({name,current:a,incoming:b});
      check(side==="current" || side==="incoming","Conflict at "+name+" ("+a+" vs "+b+"). No edits merged.");
      return side==="current" ? a : b;
    }
    const p=blank();
    p.exp=combine("EXP",left.exp,right.exp,1);
    p.glow=combine("glow",left.glow,right.glow,5500);
    p.ranks=ranks.map((value,i)=>combine("rank "+(i+1),left.ranks[i],right.ranks[i],value));
    for (const [key,base] of Object.entries(meterDefaults)) {
      const value=combine("style "+key,left.meter?.[key] ?? base,right.meter?.[key] ?? base,base);
      if (value!==base) (p.meter ??= {})[key]=value;
    }
    p.enemies=[...new Set([...left.enemies,...right.enemies])];
    if (left.blades || right.blades) {
      p.blades={...left.blades};
      for (const [slot,look] of Object.entries(right.blades || {}))
        p.blades[slot]=combine("Keyblade "+slot,p.blades[slot],look);
    }
    const fields=new Map();
    for (const edit of [...left.edits,...right.edits]) {
      const key=JSON.stringify(edit.slice(0,3));
      const existing=fields.get(key);
      if (existing) existing[3]=combine(edit.slice(0,3).join(" / "),existing[3],edit[3]);
      else fields.set(key,edit.slice());
    }
    p.edits=[...fields.values()];
    return validate(p);
  }
  function enemyFiles(p) {
    return [...new Set([...p.enemies,...p.edits.filter(e=>isScript(...e)).map(e=>e[0])])];
  }
  function targets(p) {
    validate(p);
    const paths = [];
    if (p.edits.some(([name])=>Object.hasOwn(tables,name)) || p.exp!==1) paths.push(battle);
    if (Object.keys(p.meter || {}).length || p.glow!==5500 || p.ranks.some((n,i)=>n!==ranks[i])) paths.push(style);
    return [...new Set([...paths,...enemyFiles(p),...p.edits.map(e=>e[0]).filter(name=>archives.has(name)),...keybladePlan(p.blades).keys()])];
  }
  function tune(view,p) {
    const grid = rows(view);
    if (p.exp!==1) {
      const {ids,field} = grid.enmp;
      for (const id of ids) field(id,"Experience",field(id,"Experience")*p.exp);
    }
    for (const [name,id,key,value] of p.edits) if (Object.hasOwn(tables,name)) grid[name].field(id,key,value);
    return grid;
  }
  function editableFields(name) {
    check(Object.hasOwn(tables,name),"Unknown battle table "+name);
    return Object.keys(tables[name][1]).filter(k=>!k.startsWith("Padding"));
  }
  const encounterSheets={
    ...Object.fromEntries(Object.entries(systemFields).map(([name,fields])=>[name,Object.keys(fields)])),
    pacing:["RegularMin","RegularMax","HardFixed","HardMin","HardMax"],
    hitboxes:Object.keys(shapeFields),
    windows:["Start","End","Param1","Param2","Param3","Param4"],
    events:["Frame","Param1","Param2","Param3","Param4"],
    objects:Object.keys(objectFields), spawns:Object.keys(entityFields), missions:Object.keys(missionFields),
    commands:["Parameter 1","Parameter 2","Parameter 3","Parameter 4"]
  };
  function encounterSheet(path,id) {
    if (isModel(path)) return "hitboxes";
    if (isMotion(path)) return id.includes("/range/") ? "windows" : "events";
    if (path===objectFile) return "objects";
    if (path===system) return id.split("/")[0];
    return path.startsWith("ard/") ? "spawns" : id==="header" ? "missions" : "commands";
  }
  const editKey=(name,id,k)=>JSON.stringify([name,id,k]);
  function csvTable(original,p,name,scenes) {
    validate(p);
    const edits=new Map(p.edits.map(e=>[editKey(...e),e])), records=new Map();
    if (name==="pacing") {
      for (const [path,actor] of Object.entries(actors)) {
        for (const [id,base] of Object.entries(actor.pacing || {})) {
          const action=actor.branches.find(([pc])=>String(pc)===id)[1] || "routine";
          records.set("pacing/"+path+"#"+id+" "+action,{name:path,id,action,fields:Object.keys(base),base:k=>base[k],
            field:(k,value)=>checkTime(value ?? edits.get(editKey(path,id,k))?.[3] ?? base[k])});
        }
      }
      return {fields:encounterSheets.pacing,records,edits};
    }
    if (Object.hasOwn(encounterSheets,name)) {
      for (const [path,rows] of scenes || []) {
        if (!archives.has(path)) continue;
        for (const [id,row] of rows) {
          if (name!==encounterSheet(path,id)) continue;
          const label=path===system || path===objectFile ? id : name+"/"+path+"#"+id+(name==="commands" ? " "+row.label : "");
          records.set(label,{name:path,id,fields:row.fields,base:row.field,
            field:(k,value)=>row.field(k,value ?? edits.get(editKey(path,id,k))?.[3],true)});
        }
      }
      check(records.size,"No verified rows for "+name+". Choose the matching source folder.");
      return {fields:encounterSheets[name],records,edits};
    }
    const fields=editableFields(name);
    check(original,"Open the matching 00battle.bin for battle tables.");
    const base=rows(original)[name], current=tune(new DataView(original.buffer.slice(0)),p)[name];
    for (const id of current.ids) {
      records.set(name+"/"+id,{name,id,fields,field:(k,value)=>current.field(id,k,value),
        base:k=>base.field(id,k)*(name==="enmp" && k==="Experience" ? p.exp : 1)});
    }
    return {fields,records,edits};
  }
  function scalePacing(p,paths,action,side,percent) {
    const {records,edits}=csvTable(null,p,"pacing"), changes=[];
    check(["regular","harder","both"].includes(side),"Choose regular, harder or both.");
    check(Number.isInteger(percent) && percent>=1 && percent<=1000,"Choose 1 to 1000 percent.");
    const selected=new Set(paths);
    let matched=0;
    for (const [label,row] of records) {
      if (!selected.has(row.name) || action!=="all" && action!==row.action) continue;
      matched++;
      for (const k of row.fields) {
        if (side!=="both" && k.startsWith("Hard")!==(side==="harder")) continue;
        const before=row.field(k), after=checkTime(Math.max(1,Math.round(before*percent/100)));
        if (before!==after) setCell(edits,changes,label,row,k,before,after);
      }
    }
    check(matched,"No matching timing rows. Check your action and file filters.");
    return {...finishEdits(p,null,edits,changes),matched};
  }
  function setCell(edits,changes,label,row,k,before,after) {
    const key=editKey(row.name,row.id,k);
    if (after===row.base(k)) edits.delete(key);
    else edits.set(key,[row.name,row.id,k,after]);
    changes.push([label,k,before,after]);
  }
  function finishEdits(p,scenes,edits,changes) {
    const recipe=validate({...p,format,edits:[...edits.values()]});
    if (scenes?.has(objectFile)) checkObjectSpawns(scenes.get(objectFile),recipe);
    for (const [path,rows] of scenes || []) if (isMotion(path)) checkMotionEdits(path,rows,recipe);
    return {recipe,changes};
  }
  // Type 19 packs the menu category and AP price into Stat. Flag1 gates combo rows.
  const abilityNames={
    137:"Upper Slash",138:"Scan",158:"Aerial Recovery",162:"Combo Plus",163:"Air Combo Plus",
    262:"Slapshot",263:"Dodge Slash",264:"Slide Dash",265:"Guard Break",266:"Explosion",
    267:"Finishing Leap",268:"Counterguard",269:"Aerial Sweep",270:"Aerial Spiral",271:"Horizontal Slash",
    272:"Aerial Finish",273:"Retaliating Slash",390:"Combo Boost",391:"Air Combo Boost",392:"Reaction Boost",393:"Finishing Plus",
    394:"Negative Combo",395:"Berserk Charge",402:"Leaf Bracer",405:"Draw",408:"Fire Boost",409:"Blizzard Boost",
    410:"Thunder Boost",411:"Item Boost",412:"MP Rage",413:"MP Haste",414:"Defender",415:"Second Chance",
    416:"Once More",421:"MP Hastera",422:"MP Hastega",539:"Combo Master",542:"Damage Control",
    559:"Flash Step",560:"Aerial Dive",561:"Magnet Burst",562:"Vicinity Break"
  };
  async function abilityLabels(read) {
    // Only verified local messages supply display text. Missing labels leave IDs usable.
    for (const key of ["msg/us/sys.bar","msg/us/sys.text"]) {
      if (!Object.hasOwn(files,key)) continue;
      const bytes=await read(key);
      if (!bytes || !await matches(bytes,key)) continue;
      const part=member(new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),0);
      const labels=new Map(), n=part.getUint32(4,true);
      check(part.getUint32(0,true)===1 && 8+8*n<=part.byteLength,"Invalid message table.");
      const punctuation={1:" ",2:" ",43:"+",72:"!",79:".",80:",",102:"-",134:"&",236:"’",238:"'"};
      for (let i=0;i<n;i++) {
        const id=part.getUint32(8+8*i,true);
        let pos=part.getUint32(12+8*i,true), label="";
        // Read short labels only. Skip one-byte button/icon operands and omit complex text.
        for (let j=0;j<80 && pos<part.byteLength;j++) {
          const c=part.getUint8(pos++);
          if (!c) {if (label.trim()) labels.set(id,label.trim());break;}
          if (c===9 || c===11) {pos++;continue;}
          if (c>=46 && c<=71) label+=String.fromCharCode(c+19);
          else if (c>=144 && c<=153) label+=String(c-144);
          else if (c>=154 && c<=179) label+=String.fromCharCode(c-57);
          else if (punctuation[c]) label+=punctuation[c];
          else break;
        }
      }
      return labels;
    }
    return new Map();
  }
  function abilityReport(original,scenes,p,labels=new Map()) {
    validate(p);
    const records=scenes.get(system);
    check(original && records,"Open a folder containing 00battle.bin and 03system.bin.");
    const grid=tune(new DataView(original.buffer.slice(0)),p);
    const edits=new Map(p.edits.filter(e=>e[0]===system).map(([,id,k,v])=>[id+"/"+k,v]));
    const get=(id,k)=>records.get(id).field(k,edits.get(id+"/"+k),true);
    const abilities=new Map(), players=[], gear=new Map();
    for (const [id,r] of records) {
      const item=Number(id.split("/")[1]);
      if (r.itemType>=2 && r.itemType<=13) {
        const key="stat/"+get(id,"Stat");
        if (!gear.has(key)) gear.set(key,[]);
        gear.get(key).push(item);
      }
      if (r.itemType!==19) continue;
      const stat=get(id,"Flag1"), price=get(id,"Stat");
      const routes=stat ? grid.ptya.ids.filter(row=>grid.ptya.field(row,"Ability")===stat) : [];
      const name=labels.get(get(id,"Name")&32767) || "", baseName=abilityNames[item] || "";
      abilities.set(item,{item,name,baseName,stat,category:price&255,ap:price>>>8,routes,grants:[]});
    }
    function grant(item,table,row,field,info) {
      abilities.get(item)?.grants.push({table,row,field,key:[table,row,field].join("/"),...info});
    }
    for (const [key] of records) if (key.startsWith("stat/"))
      grant(get(key,"Ability"),"stat",key.slice(5),"Ability",{equipment:gear.get(key) || []});
    const t=grid.plrp;
    for (const row of t.ids) {
      const character=t.field(row,"Character"), id=t.field(row,"Id");
      const player={row,character,id,ap:t.field(row,"Ap"),spent:0,stats:[],slots:[]};
      for (let i=0;i<32;i++) {
        const field="Items["+i+"]", raw=t.field(row,field), item=raw&32767, equipped=!!(raw&32768);
        const ability=abilities.get(item);
        player.slots.push({item,equipped,ability:!!ability});
        if (!ability) continue;
        grant(item,"plrp",row,field,{character,id,equipped});
        if (!equipped) continue;
        player.spent+=ability.ap;
        if (ability.stat && !player.stats.includes(ability.stat)) player.stats.push(ability.stat);
      }
      players.push(player);
    }
    for (const [name,fields] of Object.entries({bons:["BonusItem1","BonusItem2"],lvup:["SwordAbility","ShieldAbility","StaffAbility"],fmlv:["Ability"]})) {
      const table=grid[name];
      for (const row of table.ids) for (const field of fields)
        grant(table.field(row,field),name,row,field,name==="bons" ?
          {reward:table.field(row,"RewardId"),character:table.field(row,"CharacterId")} : {});
    }
    return {abilities:[...abilities.values()].sort((a,b)=>a.item-b.item),players};
  }
  function levelCurve(original,p,key,from,to,first,last) {
    check(editableFields("lvpm").includes(key),"Choose an enemy level field.");
    check([from,to,first,last].every(Number.isSafeInteger) && from>=1 && from<to && to<=99,
      "Choose increasing levels from 1 to 99 and whole values.");
    check([first,last].every(n=>n>=0 && n<=65535),"Curve values must be between 0 and 65,535.");
    const {records,edits}=csvTable(original,p,"lvpm"), changes=[];
    for (let level=from;level<=to;level++) {
      const label="lvpm/"+level, row=records.get(label), before=row.field(key);
      const value=Math.round((first*(to-level)+last*(level-from))/(to-from));
      const after=row.field(key,value);
      if (before!==after) setCell(edits,changes,label,row,key,before,after);
    }
    return finishEdits(p,null,edits,changes);
  }
  function editAbility(original,scenes,p,item,scope,value) {
    const {abilities,players}=abilityReport(original,scenes,p);
    const source=abilities.find(a=>a.item===item);
    check(source && item>0 && item<32768,"Choose an ability item ID.");
    const edits=new Map(p.edits.map(e=>[editKey(...e),e])),changes=[],tables=new Map();
    function write(table,row,field,value) {
      if (!tables.has(table)) tables.set(table,csvTable(original,p,table,scenes).records);
      const key=table+"/"+row, record=tables.get(table).get(key), before=record.field(field);
      if (value!==before) setCell(edits,changes,key,record,field,before,record.field(field,value));
    }
    if (scope==="ap") {
      check(Number.isInteger(value) && value>=0 && value<=255,"Use a whole AP cost from 0 through 255.");
      write("item",item,"Stat",value*256+source.category);
    } else if (["equip","store","clear"].includes(scope)) {
      check(typeof value==="string" && /^(0|[1-9]\d*)\/(0|[1-9]\d*)$/.test(value),"Choose a player row and slot.");
      const [row,index]=value.split("/"), slot=players.find(a=>a.row===row)?.slots[index];
      check(slot && (slot.ability || !slot.item && !slot.equipped),"Choose an empty slot or an ability.");
      check(scope!=="clear" || slot.item===item,"Choose the ability currently in this slot to clear it.");
      write("plrp",row,"Items["+index+"]",scope==="clear" ? 0 : item+(scope==="equip" ? 32768 : 0));
    } else {
      check(value>0 && value<32768 && abilities.some(a=>a.item===value),"Choose a replacement ability item ID.");
      const grants=source.grants.filter(g=>scope==="all" || g.key===scope || g.table===scope);
      check(grants.length,"No matching ability grants.");
      for (const g of grants) write(g.table,g.row,g.field,value+(g.equipped ? 32768 : 0));
    }
    const result=finishEdits(p,scenes,edits,changes);
    const after=abilityReport(original,scenes,result.recipe).players;
    result.costs=players.flatMap(({row,spent,ap},i)=>spent===after[i].spent ? [] : [{row,ap,before:spent,after:after[i].spent}]);
    return result;
  }
  function routeGroups(table) {
    return table.groups.map(aliases=>({
      group:aliases[0],aliases,
      rows:table.ids.filter(id=>id.startsWith(aliases[0]+"/")).map(row=>({
        row,fields:Object.fromEntries(table.fields.map(k=>[k,table.field(row,k)]))
      }))
    }));
  }
  const routeCopies={
    motion:["Motion","NextMotion","Blend"],
    targeting:["Near","Far","Low","High","InnerMin","InnerMax"],
    movement:["Jump","JumpMin","JumpMax","SpeedMin","SpeedMax","DistanceAdjust"],
    conditions:["Type","Flags","Ability","ComboOffset"]
  };
  function editRoute(original,p,from,to,action) {
    const {records,edits,fields}=csvTable(original,p,"ptya");
    const first=records.get("ptya/"+from), last=records.get("ptya/"+to);
    check(typeof from==="string" && typeof to==="string" && first && last && first!==last && from.split("/")[0]===to.split("/")[0],
      "Choose two different rows in the same combo group.");
    check(typeof action==="string" && (action==="move" || action==="swap" || Object.hasOwn(routeCopies,action)),"Choose a route operation.");
    const changes=[];
    // Keep all reads on the original selection until the new order is complete.
    const group=from.split("/")[0];
    const order=[...records.values()].filter(r=>r.id.startsWith(group+"/"));
    const next=order.slice(), a=order.indexOf(first), b=order.indexOf(last);
    if (action==="move") {
      next.splice(a,1);
      next.splice(b,0,first);
    } else {
      next[b]=first;
      if (action==="swap") next[a]=last;
    }
    order.forEach((row,i)=>{
      if (next[i]===row) return;
      for (const k of routeCopies[action] || fields) {
        const before=row.field(k), after=next[i].field(k);
        if (before!==after) setCell(edits,changes,"ptya/"+row.id,row,k,before,after);
      }
    });
    return finishEdits(p,null,edits,changes);
  }
  // One accepted attack press, using the selection rules in core/combo.lua.
  // Combo chains check the timing and contact gates before selecting these routes.
  function pickRoute(groups,input) {
    const defaults={command:undefined,group:1,air:false,swing:1,limit:3,finisher:1,window:false,current:0,edge:false,noFinish:false,
      abilities:[],target:"locked",distance:80,dy:-60,height:0,cos:1,jumpHeight:185};
    check(input && typeof input==="object" && !Array.isArray(input) && Object.keys(input).every(k=>Object.hasOwn(defaults,k)),
      "Unknown route setting.");
    const c={...defaults,...input};
    const {command}=c;
    check(command===undefined || ["square","counter","retaliate"].includes(command),"Unknown combo command.");
    if (!command) delete c.command;
    const group=groups.find(g=>g.aliases.includes(c.group));
    check(group,"Choose a known combo group.");
    for (const k of ["air","edge","window","noFinish"]) check(typeof c[k]==="boolean","Invalid "+k);
    if (!c.noFinish) delete c.noFinish;
    for (const k of ["swing","limit","finisher","current"])
      check(Number.isInteger(c[k]) && c[k]>=(k==="current" ? 0 : 1) && c[k]<=65535,"Invalid "+k);
    check(Array.isArray(c.abilities) && c.abilities.every(x=>Number.isInteger(x) && x>=1 && x<=65535),
      "Use positive ability stat IDs up to 65535.");
    check(["locked","free","none"].includes(c.target),"Choose locked, free or none.");
    for (const k of ["distance","dy","height","cos","jumpHeight"]) check(Number.isFinite(c[k]),"Invalid "+k);
    check(c.height>=0 && c.jumpHeight>=0 && Math.abs(c.cos)<=1,"Use nonnegative heights and a cosine from -1 to 1.");
    if (command==="retaliate") {
      c.air=true;
      c.swing=c.finisher=1;
      c.window=false;
      delete c.noFinish;
    } else if (command==="counter") c.air=false;
    const first=id=>group.rows.find(r=>r.fields.Id===id);
    const edge=!command && !c.air && c.edge && first(1);
    const special=command==="square" ? [37,12,38] : command==="counter" ? [39] : command==="retaliate" ? [40] : [];
    const priority=special.map(first).filter(Boolean);
    function reason(r,byId=false) {
      if (r===edge) return "";
      const f=r.fields;
      if (!f.Motion) return "No motion";
      if (f.Ability && !c.abilities.includes(f.Ability)) return "Needs stat "+f.Ability;
      if (Boolean(f.Flags & 1)!==c.air) return c.air ? "Ground only" : "Air only";
      if (f.Flags & 4) {
        if (c.noFinish) return "Berserk Charge";
        if (!c.window && c.swing+f.ComboOffset<c.limit) return "Too early for finisher";
      } else if (!c.noFinish && (c.swing>=c.limit || c.window) && c.finisher>1) return "Finisher required";
      if (byId) {
        if (command==="retaliate" && !c.abilities.includes(101)) return "Needs stat 101";
        if (command==="square" && !(f.Flags&4) && !c.noFinish && (c.window || c.swing>=c.limit))
          return "Finisher required";
        return "";
      }
      if (f.Type===3) return "";
      if (f.Type!==1 && f.Type!==2) return "Special input";
      if (f.Type===1 && c.target!=="locked") return "Needs lock";
      if (c.target==="none") return "Needs target";
      const dist=Math.max(0,c.distance), cos=c.target==="locked" ? 1 : c.cos;
      if (dist<f.Near || dist>=f.Far) return "Outside distance";
      const high=f.High-((f.Flags & 2) ? c.jumpHeight : 0)+((f.Flags & 16) ? c.height : -c.height);
      const low=f.Low+((f.Flags & 8) ? -c.height : c.height);
      if (c.dy<=high || c.dy>low) return "Outside height";
      if (cos<=f.InnerMin || cos>f.InnerMax) return "Outside angle";
      return "";
    }
    let chosen=priority.find(r=>!reason(r,true)), fallback;
    const direct=!!chosen || command==="square" || command==="retaliate";
    const trace=group.rows.map(r=>{
      if (direct) {
        const status=!special.includes(r.fields.Id) ? "Other command" : !priority.includes(r) ? "Duplicate ID" :
          reason(r,true) || "Lower priority";
        return {row:r.row,status};
      }
      const f=r.fields, skip=reason(r);
      let status=skip || "Lower priority";
      if (!skip && !chosen) {
        if (f.Motion===c.current && f.Sub!==f.Id) {
          if (!fallback && f.Sub>=0) fallback=first(f.Sub);
          status="Repeated motion";
        } else chosen=r;
      }
      return {row:r.row,status};
    });
    const commands={square:"Square",counter:"Counterguard",retaliate:"Retaliating Slash"};
    let via=direct ? commands[command] : chosen ? (chosen===edge ? "Edge" : "Priority") : "Sub";
    if (!chosen) chosen=fallback;
    if (!chosen && !direct) {
      const d=first(c.air ? 9 : 5)?.fields;
      via="Default";
      if (d && d.Motion===c.current && d.Sub!==d.Id) {
        if (d.Sub>=0) chosen=first(d.Sub);
        via="Sub";
      } else if (d) chosen=first(d.Id);
    }
    if (chosen) trace.find(t=>t.row===chosen.row).status=via;
    return {scenario:c,group:group.group,trace,selected:chosen ?
      {row:chosen.row,id:chosen.fields.Id,motion:chosen.fields.Motion,slot:chosen.fields.Motion*4,via} : null};
  }
  const isHit=row=>row.kind==="range" && [10,33].includes(row.type) && row.fields.includes("Param2");
  function attackReport(original,scenes,p) {
    validate(p);
    check(original,"Open 00battle.bin to inspect attack IDs.");
    const {atkp,ptya}=tune(new DataView(original.buffer.slice(0)),p);
    const attacks=new Map(), routes=[], motionFiles=[];
    function entry(id) {
      if (!attacks.has(id)) attacks.set(id,{id,variants:[],windows:[]});
      return attacks.get(id);
    }
    for (const row of atkp.ids) {
      const variant={row};
      for (const k of ["SubId","Power","Element","EnemyReaction","Interval","ComboGroup","KnockbackStrength1","KnockbackStrength2"])
        variant[k]=atkp.field(row,k);
      entry(atkp.field(row,"Id")).variants.push(variant);
    }
    // Base combo group 1 uses four motion slots per ID. Forms have their own assignments.
    for (const row of ptya.ids) {
      if (!row.startsWith("1/")) continue;
      const motion=ptya.field(row,"Motion");
      routes.push({row,motion,slot:String(4*motion),ability:ptya.field(row,"Ability")});
    }
    const edits=new Map(p.edits.map(e=>[editKey(...e),e[3]]));
    for (const [path,records] of scenes) {
      if (!isMotion(path)) continue;
      checkMotionEdits(path,records,p);
      motionFiles.push(path);
      for (const [row,t] of records) {
        if (!isHit(t)) continue;
        const value=k=>edits.get(editKey(path,row,k)) ?? t.field(k);
        const {slots,names}=t.motion;
        const links=path==="obj/P_EX100.mset" || path==="obj/W_EX010.mset" ?
          routes.filter(r=>slots.includes(r.slot)).map(r=>r.row) : [];
        entry(value("Param1")).windows.push({path,row,slots,names,type:t.type,group:value("Param2"),
          start:value("Start"),end:value("End"),routes:links});
      }
    }
    return {motionFiles,routes,attacks:[...attacks.values()].sort((a,b)=>a.id-b.id)};
  }
  function editAttack(original,scenes,p,id,action,value,scope) {
    const {attacks,motionFiles}=attackReport(original,scenes,p);
    const attack=attacks.find(a=>a.id===id);
    check(attack,"Unknown attack ID.");
    const edits=new Map(p.edits.map(e=>[editKey(...e),e])),changes=[];
    let windows=attack.windows;
    if (action==="scale") {
      check(attack.variants.length,"This attack ID has no battle rows.");
      check(Number.isInteger(value) && value>=1 && value<=1000,"Use a whole percentage from 1 to 1000.");
      const base=rows(original).atkp;
      for (const {row,Power} of attack.variants) {
        const after=Power===0 ? 0 : Math.max(1,Math.round(Power*value/100));
        check(after<=65535,"Power exceeds 65,535 at row "+row+".");
        if (after!==Power) setCell(edits,changes,"atkp/"+row,{name:"atkp",id:row,base:k=>base.field(row,k)},"Power",Power,after);
      }
    } else {
      check(action==="remap","Choose scale or remap.");
      check(attacks.find(a=>a.id===value)?.variants.length,"Choose a destination ID with battle rows.");
      check(id!==value,"Choose a different destination ID.");
      windows=windows.filter(w=>scope==="all" || scope===w.path || scope===w.path+"#"+w.row);
      check(windows.length,"No matching windows in the selected scope.");
      for (const {path,row} of windows) {
        const record=scenes.get(path).get(row);
        record.field("Param1",value,true);
        setCell(edits,changes,path+"#"+row,{name:path,id:row,base:record.field},"Param1",id,value);
      }
    }
    return {...finishEdits(p,scenes,edits,changes),windows,filesScanned:motionFiles.length};
  }
  function hitboxes(path,rows,p) {
    validate(p);
    check(isModel(path) && rows?.size,"No collision shapes in "+path);
    const edits=new Map();
    for (const [file,id,key,value] of p.edits) {
      if (file!==path || isScript(path,id)) continue;
      check(rows.has(id),"Unknown collision row "+id);
      edits.set(id+"/"+key,rows.get(id).field(key,value,true));
    }
    return Array.from(rows,([id,{label,group,type,shape,bone,argument,fields,field}])=>({
      id,label,group,type,shape,bone,argument,fields:Object.fromEntries(fields.map(k=>[k,edits.get(id+"/"+k) ?? field(k)]))
    }));
  }
  function scaleHitboxes(scenes,p,path,id,percent) {
    check(Number.isInteger(percent) && percent>0 && percent<=1000,"Use a whole percentage from 1 to 1000.");
    const rows=scenes.get(path), shapes=hitboxes(path,rows,p), target=shapes.find(s=>s.id===id);
    check(target,"Choose a collision row.");
    const edits=new Map(p.edits.map(e=>[editKey(...e),e])),changes=[];
    for (const s of shapes) {
      if (s.group!==target.group || s.type!==target.type) continue;
      const row={name:path,id:s.id,base:rows.get(s.id).field};
      for (const key of ["Radius","Height"]) {
        const before=s.fields[key];
        if (before<=0) continue;
        const after=rows.get(s.id).field(key,Math.max(1,Math.round(before*percent/100)),true);
        if (after!==before) setCell(edits,changes,s.id,row,key,before,after);
      }
    }
    return {...finishEdits(p,scenes,edits,changes),group:target.group,type:target.type};
  }
  function checkMotionEdits(path,rows,p) {
    const values=new Map();
    for (const [file,id,key,value] of p.edits) {
      if (file!==path) continue;
      const row=rows.get(id);
      check(row,"Unknown motion trigger "+id+" in "+path);
      row.field(key,value,true);
      if (key.startsWith("Param") || value===row.field(key)) continue;
      const max=row.motion.length-(key==="End" ? 0 : 1);
      check(value>=0 && value<=max || key==="End" && value===-1,
        id+" · "+key+" must be 0 through "+max+(key==="End" ? " or -1 for motion end." : "."));
      if (row.kind==="range") {
        if (!values.has(id)) values.set(id,{Start:row.field("Start"),End:row.field("End")});
        values.get(id)[key]=value;
      }
    }
    for (const [id,{Start,End}] of values) check(End===-1 || End>Start,id+" must end after its start.");
  }
  function motionReport(path,rows,p,slot) {
    validate(p);
    check(rows && isMotion(path),"Choose a verified motion file.");
    const edits=new Map();
    for (const e of p.edits) if (e[0]===path) edits.set(editKey(...e),e[3]);
    checkMotionEdits(path,rows,p);
    const triggers=[];
    let motion;
    for (const [id,row] of rows) {
      if (!row.motion.slots.includes(slot)) continue;
      motion=row.motion;
      const fields=Object.fromEntries(row.fields.map(k=>[k,edits.get(editKey(path,id,k)) ?? row.field(k)]));
      triggers.push({id,label:row.label,kind:row.kind,type:row.type,fields});
    }
    check(motion,"No triggers for slot "+slot+" in "+path);
    return {path,...motion,triggers};
  }
  const chainMotion="obj/P_EX100.mset";
  const chainWeapon="obj/W_EX010.mset";
  const chainModel="obj/P_EX100.mdlx",chainPose="obj/P_EX100.skrp";
  const isBladeModel=path=>archives.has(path) && /^obj\/W_EX010(?:_[A-Z0-9_]+)?\.mdlx$/.test(path);
  function chainGeometry(scenes,p,blade) {
    const body=scenes.get(chainModel),weapon=scenes.get(blade);
    check(body?.bones && weapon?.bones,"Load "+chainModel+" and "+blade+" for posed hits.");
    check(scenes.has(chainPose),"Open a combined body and weapon pose named "+chainPose+".");
    const directory=poseDirectory(scenes.get(chainPose));
    check(directory.bones===body.bones+weapon.bones,"Pose needs "+body.bones+" body bones followed by "+weapon.bones+" blade bones.");
    const boxes=new Map([chainModel,blade].map(path=>[path,hitboxes(path,scenes.get(path),p)]));
    let samples=0;
    return (slot,w)=>{
      const armed=w.path===chainWeapon,model=armed ? blade : chainModel;
      const parts=boxes.get(model).filter(s=>s.type===6 && s.group===w.group).map(s=>{
        if (s.bone===16384) return s;
        check(between(s.bone,0,(armed ? weapon : body).bones-1),"Invalid attack bone on "+model+" "+s.id+".");
        return {...s,bone:s.bone+(armed ? body.bones : 0)};
      });
      if (!parts.length) return {model,shapes:[]};
      if (!directory.slots.has(String(slot)) && parts.some(s=>s.bone!==16384)) return {model,missing:true};
      samples+=parts.length*(w.end-w.start);
      check(parts.length<=64 && samples<=65536,"Use up to 64 shapes per window and 65536 pose samples.");
      return {model,shapes:rangeShapes(scenes,chainMotion,String(slot),parts,w.start,w.end,directory)};
    };
  }
  // Follow core/rehit.lua's timers and per-window copies. A pose narrows the contact span.
  function contactPreview(scenes,p,atkp,config) {
    const geometry=config.blade && chainGeometry(scenes,p,config.blade);
    const weapon=scenes.get(chainWeapon);
    check(weapon,"Hit preview needs "+chainWeapon+".");
    checkMotionEdits(chainWeapon,weapon,p);
    const weaponSlots=new Set();
    for (const t of weapon.values()) for (const slot of t.motion.slots) weaponSlots.add(slot);
    const variants=new Map(), cache=new Map();
    for (const row of atkp.ids) {
      const id=atkp.field(row,"Id"), sub=atkp.field(row,"SubId");
      if (!variants.has(id)) variants.set(id,new Map());
      const rows=variants.get(id);
      if (!rows.has(sub)) rows.set(sub,row);
    }
    function sources(slot,body) {
      if (cache.has(slot)) return cache.get(slot);
      const tracks=[];
      if (weaponSlots.has(String(slot)))
        tracks.push(motionReport(chainWeapon,weapon,p,String(slot)));
      tracks.push(body);
      const out=[];
      for (const m of tracks) {
        const triggers=m.triggers.filter(t=>isHit(scenes.get(m.path).get(t.id)));
        for (const {id,fields:f} of triggers) {
          const rows=variants.get(f.Param1);
          const order=rows?.has(0) ? [...rows.keys()].sort((a,b)=>a-b).map(n=>rows.get(n)) : [];
          const twin=(f.End<0 || f.End-f.Start>1) && triggers.some(({fields:g})=>
            g.End===f.Start && g.Param2===f.Param2 && g.Param1!==f.Param1);
          const w={path:m.path,row:id,attack:f.Param1,group:f.Param2,twin,order,
            start:Math.max(0,f.Start),end:f.End===-1 ? m.length : Math.min(m.length,f.End)};
          if (geometry && order.length && atkp.field(order[0],"Power")) {
            w.end=Math.min(w.end,body.length);
            Object.assign(w,w.end>w.start ? geometry(slot,w) : {shapes:[]});
          }
          out.push(w);
        }
      }
      cache.set(slot,out);
      return out;
    }
    return contactRun(sources,config,atkp);
  }
  // Motion and pose samples can be shared. Each timing trial needs fresh hits and repeat timers.
  function contactRun(sources,config,atkp) {
    const slots=[],windows=[],hits=[],tracks=[];
    let active=[], cursor=0, stop=0, touching=true, connected=false, power=0, drive=0, revenge=0;
    function start(frame,slot,body,swing) {
      for (const w of active) windows[w.index].stop=Math.min(w.end,frame);
      connected=false;
      cursor=Math.max(frame,config.from);
      stop=Math.min(frame+body.length,config.until ?? Infinity);
      active=sources(slot,body).map(({order,shapes,missing,...w})=>{
        check(!missing,chainPose+" needs slot "+slot+" for "+w.row+".");
        const index=windows.length;
        if (shapes?.length) tracks.push({index,shapes});
        const reason=!order.length ? "Missing SubId 0" : !atkp.field(order[0],"Power") ? "Zero power" : shapes && !shapes.length ? "No active shape" : "";
        windows.push({...w,...(config.blade && {spans:[]}),slot,swing:frame,...(config.enemy?.boosts && {count:swing}),start:frame+w.start,end:frame+w.end,stop:Math.min(stop,frame+w.end),reason});
        const copies=reason ? [] : Array.from({length:w.twin ? 2 : 1},(_,i)=>({next:frame+w.start+i,n:0}));
        return {index,order,copies,shapes,start:frame+w.start,end:Math.min(stop,frame+w.end)};
      });
    }
    function advance(before,nextReach=true) {
      // Resolve the preceding interval first. Losing reach skips attempts but leaves cooldowns running.
      const end=Math.min(before,stop);
      if (!touching) cursor=Math.max(cursor,end);
      touching=nextReach;
      for (;cursor<end;cursor++) for (const w of active) {
        if (cursor<w.start || cursor>=w.end || !w.copies.length) continue;
        let shape;
        if (config.blade) {
          shape=touchingShape(w,targetPoint(config.keys,cursor),cursor);
          if (!shape) continue;
          const spans=windows[w.index].spans;
          if (spans.at(-1)?.[1]===cursor) spans.at(-1)[1]++;
          else spans.push([cursor,cursor+1]);
        }
        for (const [i,copy] of w.copies.entries()) {
          if (cursor<copy.next) continue;
          const row=w.order[Math.min(copy.n++,w.order.length-1)];
          const field=k=>atkp.field(row,k), interval=field("Interval");
          copy.next=Infinity;
          if (interval>0) {
            const free=slots.findIndex(until=>cursor>=until);
            if (free!==-1 || slots.length<4) {
              copy.next=cursor+interval;
              slots[free===-1 ? slots.length : free]=copy.next;
            }
          }
          const hit={frame:cursor,window:w.index,...(shape && {shape}),copy:i+1,row,sub:field("SubId"),power:field("Power"),
            drive:field("DriveDrain"),revenge:field("RevengeDamage"),interval,full:interval>0 && copy.next===Infinity};
          hits.push(hit);
          power+=hit.power;
          drive+=hit.drive;
          revenge+=hit.revenge;
          if (hit.power) connected=true;
        }
      }
      return connected;
    }
    function finish() {
      advance(Infinity);
      const failed=[];
      if (config.expectHits!==null && hits.length!==config.expectHits) failed.push("hits");
      if (config.expectPower!==null && power!==config.expectPower) failed.push("power");
      return {windows,hits,power,drive,revenge,failed};
    }
    return {start,advance,finish,sources,tracks};
  }
  const dealt={Beginner:150,Standard:100,Proud:100,Critical:125};
  // Difficulty.on_enemy then Strike.boosts. Each stage rounds separately.
  function modifyDamage(base,enemy,hit,atkp,count,limits,boost) {
    function scale(value,pct) {
      const product=value*pct;
      check(Number.isSafeInteger(product),"Damage modifiers exceed the precise calculation range.");
      return Math.ceil(product/100);
    }
    const type=atkp.field(hit.row,"Type"), bits=atkp.field(hit.row,"Kind");
    check(type!==5 && type!==6,"Fixed and percentage damage are unsupported on attack row "+hit.row+".");
    const difficulty=dealt[enemy.difficulty ?? "Standard"];
    const afterDifficulty=scale(base,difficulty);
    const element=boost[hit.element] ?? 0;
    const afterElement=scale(afterDifficulty,100+element);
    const kind=(bits&1) && boost.ground ? "ground" : (bits&2) && boost.air ? "air" :
      (bits&4) && boost.reaction ? "reaction" : null;
    const bonus=!afterElement || !kind ? 0 : kind==="reaction" ? boost.reaction : Math.min(limits[kind],count)*boost[kind];
    hit.modifiers={base,difficulty,afterDifficulty,element,afterElement,kind,bonus};
    return scale(afterElement,100+bonus);
  }
  function playerLevelRow(plrp,lvup,player,level) {
    const character=plrp.field(String(player),"Character");
    const group=lvup?.groups?.find(ids=>ids.includes(character));
    const levelRow=group?.[0]+"/"+(level-1);
    check(group && lvup.ids.includes(levelRow),"Missing level for character "+character+".");
    return levelRow;
  }
  // Base solo damage from core/bossfight.lua and core/damage.lua. Continue
  // after lethal hits so two recipes can be compared over the same span.
  function projectDamage({plrp,lvup,enmp,atkp,lvpm},player,gear,enemy,report,limits,boost) {
    const row=String(enemy.row);
    check(enmp?.ids.includes(row),"Unknown enemy row.");
    const field=k=>enmp.field(row,k);
    const levelRow=playerLevelRow(plrp,lvup,player,enemy.playerLevel);
    check(lvpm,"Missing enemy level table lvpm.");
    const level=String(enemy.level);
    const hp=Math.ceil(field("Health[0]")*lvpm.field(level,"HpPercent")/100);
    check(hp>0,"Choose an enemy with positive main HP. Check row "+row+" at level "+level+".");
    const defense=lvpm.field(level,"Defense");
    const floor=Math.max(1,Math.ceil(field("MinDamage")*hp/10000));
    const cap=Math.ceil(field("MaxDamage")*hp/10000);
    const strength=lvup.field(levelRow,"Strength")+gear.attack;
    const magic=lvup.field(levelRow,"Magic")+gear.magic;
    const general=field("GeneralWeakness") & 255;
    const elements=["Physical","Fire","Ice","Thunder","Dark","Light","General"];
    let total=0,ko=null;
    for (const hit of report.hits) {
      const element=elements[atkp.field(hit.row,"Element")];
      check(element,"Unknown attack element on row "+hit.row+".");
      const resistance=field(element+"Weakness") & 255;
      const usesMagic=atkp.field(hit.row,"CriticalAdjust")===1;
      const stat=Math.max(floor,Math.min(cap || Infinity,(usesMagic ? magic : strength)-defense));
      Object.assign(hit,{element,resistance,usesMagic,stat});
      const base=Math.ceil(hit.power*stat*resistance*general/1000000);
      const damage=enemy.boosts || enemy.difficulty ?
        modifyDamage(base,enemy,hit,atkp,report.windows?.[hit.window].count ?? 0,limits,boost) : base;
      total+=damage;
      check(Number.isSafeInteger(total),"Damage total exceeds the precise calculation range.");
      if (ko===null && total>=hp) ko=hit.frame;
      hit.damage=damage;
      hit.remaining=Math.max(0,hp-total);
    }
    return {row,id:field("Id"),hp,defense,floor,cap:cap || null,general,levelRow,strength,magic,
      total,remaining:Math.max(0,hp-total),ko};
  }
  function testDamage(grid,player,gear,enemy,contact,limits,boost) {
    const damage=(e,report)=>projectDamage(grid,player,gear,e,report,limits,boost);
    contact.damage=damage(enemy,contact);
    if (enemy.expectDamage!==null && contact.damage.total!==enemy.expectDamage) contact.failed.push("damage");
    const {sweep,expectSweep}=enemy;
    if (!sweep) return;
    // Contact and routing are independent of target stats. Reuse the hit trace
    // without overwriting the selected matchup's per-hit results.
    const trace={windows:contact.windows,hits:contact.hits.map(h=>({...h}))};
    const ids=sweep==="roster" ? grid.enmp.ids : grid.lvpm.ids;
    check(!expectSweep || expectSweep.length===ids.length,"Wrong number of matchup checks.");
    contact.sweep=ids.map((id,i)=>{
      const row=sweep==="roster" ? Number(id) : enemy.row;
      const level=sweep==="enemy" || sweep==="both" ? Number(id) : enemy.level;
      const playerLevel=sweep==="player" || sweep==="both" ? Number(id) : enemy.playerLevel;
      const {hp,defense,total,remaining,ko}=damage({...enemy,row,level,playerLevel},trace);
      const matches=expectSweep ? [hp,total,ko].every((value,j)=>value===expectSweep[i][j]) : null;
      return {row,level,playerLevel,hp,defense,total,remaining,ko,matches};
    });
    if (contact.sweep.some(r=>r.matches===false)) contact.failed.push("matchups");
  }
  function options(obj,base) {
    check(obj && typeof obj==="object" && !Array.isArray(obj) && Object.keys(obj).every(k=>Object.hasOwn(base,k)),
      "Unknown test setting.");
    return {...base,...obj};
  }
  function enemyCase(input) {
    const e=options(input,{row:null,level:1,playerLevel:1,expectDamage:null,difficulty:"Standard",boosts:false,
      sweep:undefined,expectSweep:undefined});
    if (e.sweep===undefined) delete e.sweep;
    else check(["enemy","player","both","roster"].includes(e.sweep),"Unknown matchup comparison.");
    if (e.expectSweep===undefined) delete e.expectSweep;
    else check(e.sweep && Array.isArray(e.expectSweep) && e.expectSweep.every(row=>
      Array.isArray(row) && row.length===3 && row.every((n,i)=>i===2 && n===null || Number.isSafeInteger(n) && n>=0)),
      "Matchup checks need HP, damage and a KO frame or null for each row.");
    check(typeof e.difficulty==="string" && Object.hasOwn(dealt,e.difficulty),"Unknown damage difficulty.");
    check(typeof e.boosts==="boolean","Choose whether to apply equipped boosts.");
    if (e.difficulty==="Standard") delete e.difficulty;
    if (!e.boosts) delete e.boosts;
    check(Number.isSafeInteger(e.row) && e.row>=0,"Choose an enemy row.");
    check([e.level,e.playerLevel].every(n=>Number.isInteger(n) && n>=1 && n<=99),"Use levels from 1 to 99.");
    check(e.expectDamage===null || Number.isSafeInteger(e.expectDamage) && e.expectDamage>=0,
      "Use a nonnegative whole damage total or leave it blank.");
    return e;
  }
  function breakoutCase(input) {
    const b=options(input,{limit:100,start:0,delay:20,drain:false,expect:null,expectDamage:null});
    check(between(b.limit,1,65535) && between(b.start,0,65535),"Use a limit of 1–65535 and starting meter of 0–65535.");
    check(typeof b.drain==="boolean" && (b.expect===null || between(b.expect,0,Number.MAX_SAFE_INTEGER)),
      "Choose drain mode and a whole breakout frame, 0 for none or blank.");
    if (b.expectDamage===null) delete b.expectDamage;
    else check(between(b.expectDamage,0,Number.MAX_SAFE_INTEGER),"Use whole HP lost before breakout or leave it blank.");
    if (!between(b.delay,1,65535)) {
      const d=options(b.delay,{path:null,slot:null});
      check(archives.has(d.path) && isMotion(d.path) && between(d.slot,0,65535),
        "Use a delay of 1–65535 or a motion file and slot.");
      b.delay=d;
    }
    return b;
  }
  function breakoutTiming(scenes,p,{delay}) {
    if (typeof delay==="number") return {delay};
    const {path,slot}=delay;
    const m=motionReport(path,scenes.get(path),p,String(slot));
    const trigger=m.triggers.filter(t=>t.kind==="frame" && t.type===28)
      .sort((a,b)=>a.fields.Frame-b.fields.Frame)[0];
    check(trigger && between(trigger.fields.Frame,1,m.length),"Choose a reaction with trigger 28 after frame 0 within the motion.");
    return {delay:trigger.fields.Frame,trigger:trigger.id};
  }
  // One repeated hurt motion. Its pending check fires before a new hit on the same frame.
  function breakoutTrace({hits,damage},{start,limit,drain},timing) {
    const landed={hits:0,power:0,...(damage && {damage:0})};
    const events=[];
    let meter=start,last=0,due=null;
    function advance(frame) {
      if (drain) meter=Math.max(0,meter-(frame-last));
      last=frame;
    }
    function test() {
      advance(due);
      const ready=meter>=limit;
      events.push({frame:due,kind:ready ? "breakout" : "check",meter});
      return ready;
    }
    for (const hit of hits) {
      if (due!==null && due<=hit.frame && test()) return {...timing,events,landed,frame:due};
      advance(hit.frame);
      landed.hits++;
      landed.power+=hit.power;
      if (damage) landed.damage=damage.hp-hit.remaining;
      meter+=hit.revenge;
      const ko=hit.remaining===0;
      events.push({frame:hit.frame,kind:ko ? "ko" : "hit",meter,add:hit.revenge,row:hit.row});
      if (ko) return {...timing,events,landed,frame:null};
      due=hit.frame+timing.delay;
    }
    return {...timing,events,landed,frame:due!==null && test() ? due : null};
  }
  function chainCase(input) {
    const defaults={player:0,air:false,block:false,landing:undefined,target:"locked",cos:1,gear:[],extraItems:[],charging:false,presses:[],contact:undefined};
    const c=options(input,defaults);
    check(typeof c.block==="boolean" && !(c.air && c.block),"Choose one starting stance.");
    if (!c.block) delete c.block;
    if (c.landing===undefined) delete c.landing;
    else check(!c.air && !c.block && Number.isInteger(c.landing) && c.landing>0 && c.landing<=999999,
      "Use a landing frame from 1 to 999999 for a launch start.");
    check(typeof c.charging==="boolean","Choose whether MP Charge is active.");
    if (!c.charging) delete c.charging;
    if (c.contact!==undefined) {
      const v=options(c.contact,{from:0,until:null,link:true,expectHits:null,expectPower:null,breakout:undefined,enemy:undefined,blade:undefined,keys:undefined});
      check(Number.isSafeInteger(v.from) && v.from>=0 && (v.until===null || Number.isSafeInteger(v.until) && v.until>v.from),
        "Use a nonnegative first contact frame and a later end frame or leave the end blank.");
      check(typeof v.link==="boolean" && [v.expectHits,v.expectPower].every(x=>x===null || Number.isSafeInteger(x) && x>=0),
        "Check hit mode and use nonnegative whole hit and power totals or leave them blank.");
      if (v.enemy!==undefined) v.enemy=enemyCase(v.enemy);
      else delete v.enemy;
      if (v.breakout!==undefined) {
        v.breakout=breakoutCase(v.breakout);
        check(v.enemy || v.breakout.expectDamage===undefined,"Choose an enemy to check HP lost before breakout.");
      }
      else delete v.breakout;
      if (v.blade!==undefined || v.keys!==undefined) {
        check(isBladeModel(v.blade),"Choose a W_EX010 blade model for target positions.");
        v.keys=targetKeys(v.keys);
      } else {delete v.blade;delete v.keys;}
      c.contact=v;
    } else delete c.contact;
    check(Number.isSafeInteger(c.player) && c.player>=0 && typeof c.air==="boolean","Choose a player row and starting stance.");
    check(["locked","free","none"].includes(c.target) && Number.isFinite(c.cos) && Math.abs(c.cos)<=1,
      "Choose a target and a facing cosine from −1 to 1.");
    checkGear(c);
    check(Array.isArray(c.presses) && c.presses.length>0 && c.presses.length<=64,"Use 1 to 64 presses.");
    let last=-1;
    c.presses=c.presses.map((press,i)=>{
      const step=options(press,{frame:null,hit:true,square:false,touching:true,distance:80,dy:-60,expect:null});
      check(typeof step.touching==="boolean" && (step.touching || c.contact),"Reach requires hit preview and a boolean at press "+(i+1)+".");
      if (step.touching) delete step.touching;
      check(typeof step.square==="boolean","Choose Attack or Square at press "+(i+1)+".");
      if (!step.square) delete step.square;
      check(Number.isInteger(step.frame) && step.frame>last && step.frame<=999999,
        "Press "+(i+1)+" needs an increasing whole frame from 0 to 999999.");
      check(typeof step.hit==="boolean" && Number.isFinite(step.distance) && Number.isFinite(step.dy),
        "Check contact and target position for press "+(i+1)+".");
      check(step.expect===null || Number.isInteger(step.expect) && step.expect>=0 && step.expect<=65535,
        "Expected motion must be 0 through 65535 or blank.");
      last=step.frame;
      return step;
    });
    return c;
  }
  function playerItems(original,scenes,p,row) {
    const {players,abilities}=abilityReport(original,scenes,p);
    const player=players.find(a=>a.row===String(row));
    check(player,"Unknown player row.");
    const items=player.slots.filter(s=>s.ability && s.equipped).map(s=>s.item);
    return {items,abilities};
  }
  function checkGear(c) {
    for (const ids of [c.gear,c.extraItems])
      check(Array.isArray(ids) && ids.length<=32 && ids.every(x=>Number.isInteger(x) && x>0 && x<32768),
        "Enter up to 32 positive item IDs per list.");
  }
  function equipped(original,scenes,p,c,armor=[]) {
    const {items,abilities}=playerItems(original,scenes,p,c.player);
    const bonuses={attack:0,magic:0};
    let defense=0,general=100;
    if (armor.length) {
      const stats=csvTable(null,p,"stat",scenes).records;
      for (const id of armor) {
        const row=stats.get("stat/"+id);
        check(row,"Missing armor stat "+id+".");
        defense+=row.field("Defense");
        general=Math.ceil(general*row.field("General")/100);
        check(general<=255,"Combined armor rate exceeds one byte.");
        if (row.field("Ability")) items.push(row.field("Ability"));
      }
    }
    if (c.gear.length) {
      const gear=csvTable(original,p,"item",scenes).records, stats=csvTable(original,p,"stat",scenes).records;
      for (const id of c.gear) {
        const type=scenes.get(system).get("item/"+id)?.itemType;
        check(type>=2 && type<=13,"Choose equipment item IDs. Check "+id+".");
        const stat=gear.get("item/"+id).field("Stat"), row=stats.get("stat/"+stat);
        check(row,"Missing equipment stat "+stat+".");
        const ability=row.field("Ability");
        if (ability) items.push(ability);
        bonuses.attack+=row.field("Attack");
        bonuses.magic+=row.field("Magic");
      }
    }
    items.push(...c.extraItems);
    const stats=new Set();
    for (const id of items) {
      const ability=abilities.find(a=>a.item===id);
      check(ability,"Unknown ability item "+id+".");
      if (ability.stat) stats.add(ability.stat);
    }
    // core/abil.lua counts copies by item ID. Only stat membership is shared.
    const copies=id=>items.filter(n=>n===id).length;
    return {items,stats,bonuses,copies,defense,general};
  }
  function spellCommand(commands,magc,row) {
    check(magc?.ids.includes(row),"Unknown Magic row "+row+".");
    const command=magc.field(row,"Command"), cmd=commands.get("cmd/"+command);
    check(cmd && cmd.field("Execute")===2,"Magic row "+row+" needs a spell command. Check "+command+".");
    return cmd;
  }
  function spellCost(original,scenes,p,row,scope,cost) {
    check(scope==="row" || scope==="spell","Choose row or spell.");
    check(Number.isInteger(cost) && cost>=0 && cost<=255,"Choose an MP cost from 0 to 255.");
    const {magc}=tune(new DataView(original.buffer.slice(0)),validate(p));
    const {records,edits}=csvTable(null,p,"cmd",scenes), changes=[];
    const commands=new Set([spellCommand(records,magc,row)]);
    if (scope==="spell") for (const id of magc.ids)
      if (magc.field(id,"Id")===magc.field(row,"Id")) commands.add(spellCommand(records,magc,id));
    for (const cmd of commands) {
      const before=cmd.field("Cost");
      if (before!==cost) setCell(edits,changes,cmd.id,cmd,"Cost",before,cost);
    }
    const affected=magc.ids.filter(id=>commands.has(records.get("cmd/"+magc.field(id,"Command"))));
    return {...finishEdits(p,scenes,edits,changes),affected};
  }
  const driveCommands={Valor:6,Wisdom:7,Limit:673,Master:11,Final:12,Anti:13};
  const driveForms=["Base",...Object.keys(driveCommands)];
  function styleRank(p,points) {
    if (!points) return 0;
    const i=p.ranks.findIndex(v=>points<v);
    return i<0 ? 7 : i+1;
  }
  const styleActions={event75:"Event 75",capture:"Capture pulse",motion249:"Motion 249",decay:"Decay",adjust:"Adjust"};
  function styleCase(input) {
    const c=options(input,{points:0,events:[]});
    check(pointsOk(c.points),"Start at 0–10000 points (exact float32).");
    check(Array.isArray(c.events) && c.events.length && c.events.length<=64,"Use 1 to 64 style events.");
    let total=0;
    c.events=c.events.map((event,i)=>{
      const e=options(event,{action:null,count:1,amount:null,expect:null});
      check(typeof e.action==="string" && Object.hasOwn(styleActions,e.action),"Choose a style action.");
      check(Number.isInteger(e.count) && e.count>=1 && e.count<=10000 && total+e.count<=60000,
        "Use 1 to 10000 repeats and up to 60000 steps overall.");
      total+=e.count;
      check(e.action==="adjust" ? exact(e.amount) && Math.abs(e.amount)<=10000 : e.amount===null,
        "Event "+(i+1)+" · Only Adjust takes a signed amount from −10000 to 10000 (exact float32).");
      const v=e.expect;
      check(v===null || Array.isArray(v) && v.length===3 && pointsOk(v[0]) && Number.isInteger(v[1]) &&
        v[1]>=0 && v[1]<=7 && typeof v[2]==="boolean","Expected style state needs points, rank and glow.");
      return e;
    });
    return c;
  }
  function runStyle(p,input) {
    const c=styleCase(input), meter={...meterDefaults,...validate(p).meter};
    let points=c.points, rank=styleRank(p,points);
    const failed=[],steps=[];
    for (const [i,{action,amount,count,expect}] of c.events.entries()) {
      const delta=action==="adjust" ? amount : action==="decay" ? -meter.decay : meter[action];
      const changes=[];
      for (let j=1;j<=count;j++) {
        points=Math.max(0,Math.min(10000,Math.fround(points+delta)));
        const next=styleRank(p,points);
        if (next===rank) continue;
        const before=points;
        if (next) {
          const anchor=meter["recovery"+next];
          points=next<rank ? anchor : Math.max(points,anchor);
        }
        changes.push({repeat:j,from:rank,to:next,before,points});
        rank=next;
      }
      const actual=[points,rank,points>p.glow];
      const matches=expect===null ? null : actual.every((n,j)=>n===expect[j]);
      if (matches===false) failed.push(i+1);
      steps.push({action,count,delta,changes,actual,matches});
    }
    return {steps,failed};
  }
  function styleLua(p) {
    const m={...meterDefaults,...validate(p).meter};
    const anchors=recovery.map((_,i)=>m["recovery"+(i+1)]);
    return `-- KHDMC Combat Tools | local newMeter = dofile("style.lua")
-- local meter = newMeter(0)
-- local points, rank, glowing = meter:step("event75")
local thresholds = { ${p.ranks.join(", ")} }
local recovery = { ${anchors.join(", ")} }
local delta = { event75 = ${m.event75}, capture = ${m.capture}, motion249 = ${m.motion249}, decay = -${m.decay} }
local glow = ${p.glow}

-- Round the gauge to single precision after each change.
local function single(x)
    if x == 0 then return 0 end
    if string.pack and string.unpack then return (string.unpack("<f", string.pack("<f", x))) end
    local _, e = math.frexp(x)
    local unit = 2 ^ math.max(e - 24, -149)
    local n = x / unit
    local low = math.floor(n)
    if n - low > 0.5 or (n - low == 0.5 and low % 2 == 1) then low = low + 1 end
    return low * unit
end

local function grade(points)
    if points == 0 then return 0 end
    for i, threshold in ipairs(thresholds) do
        if points < threshold then return i end
    end
    return 7
end

local function step(self, action, amount)
    local change = delta[action]
    if action == "adjust" then
        assert(type(amount) == "number" and math.abs(amount) <= 10000, "invalid adjustment")
        change = single(amount)
    else
        assert(change and amount == nil, "invalid style action")
    end
    local points = single(math.max(0, math.min(10000, self.points + change)))
    local rank = grade(points)
    if rank > 0 and rank < self.rank then points = recovery[rank]
    elseif rank > self.rank then points = math.max(points, recovery[rank]) end
    self.points, self.rank, self.glow = points, rank, points > glow
    return points, rank, self.glow
end

return function(points)
    if points == nil then points = 0 end
    assert(type(points) == "number" and points >= 0 and points <= 10000, "invalid style points")
    points = single(points)
    return {points = points, rank = grade(points), glow = points > glow, step = step}
end
`;
  }
  function driveCase(input) {
    const c=options(input,{bars:9,points:0,level:1,boss:false,charging:false,anti:0,seed:1,mission:undefined,chain:undefined,events:[]});
    check(c.mission===undefined || typeof c.mission==="string" && c.mission.startsWith("msn/") && archives.has(c.mission),
      "Choose a supported Drive mission.");
    const valid=(x,min,max)=>Number.isInteger(x) && x>=min && x<=max;
    check(valid(c.bars,3,9) && valid(c.points,0,c.bars*100),"Choose 3–9 bars and start within the gauge.");
    check(valid(c.level,1,7) && valid(c.anti,0,65535) && valid(c.seed,1,4294967295),
      "Choose form level 1–7, Anti points 0–65535 and seed 1–4294967295.");
    check(typeof c.boss==="boolean" && typeof c.charging==="boolean","Check the boss and MP Charge switches.");
    if (c.chain!==undefined) {
      c.chain=chainCase(c.chain);
      check(c.chain.contact,"Enable hit preview for Drive.");
      delete c.chain.contact.enemy;
    }
    check(Array.isArray(c.events) && c.events.length && c.events.length<=64,"Use 1 to 64 Drive events.");
    let last=0;
    c.events=c.events.map((event,i)=>{
      const e=options(event,{frame:null,action:null,row:null,count:1,relaxed:false,expect:null});
      const table=e.action==="hit" || e.action==="drop";
      const gain=table || e.action==="small" || e.action==="big";
      check(valid(e.frame,last,999999),"Event "+(i+1)+" needs a whole frame in sequence.");
      check(gain || ["wait","revert",...driveForms.slice(1,6)].includes(e.action),"Choose a Drive action.");
      check((table ? valid(e.row,0,65535) : e.row===null) && valid(e.count,1,gain ? 999 : 1) &&
        typeof e.relaxed==="boolean","Check attack or drop row, count and field mode at event "+(i+1)+".");
      const v=e.expect;
      check(v===null || Array.isArray(v) && v.length===4 && valid(v[0],0,900) && driveForms.includes(v[1]) &&
        valid(v[2],0,Number.MAX_SAFE_INTEGER) && valid(v[3],0,65599),"Expected Drive state needs points, form, frames and Anti points.");
      last=e.frame;
      return e;
    });
    return c;
  }
  function drivePlan(original,scenes,p,input) {
    const c=driveCase(input);
    const {atkp,przt,fmlv}=tune(new DataView(original.buffer.slice(0)),validate(p));
    const commands=csvTable(null,p,"cmd",scenes).records;
    const field=csvTable(null,p,"sstm",scenes).records.get("sstm/0").field;
    const costs={};
    for (const [form,id] of Object.entries(driveCommands)) {
      const row=commands.get("cmd/"+id);
      check(row && row.field("Execute")===4 && row.field("Argument")===driveForms.indexOf(form),
        "Check the Drive command for "+form+" (cmd/"+id+").");
      costs[form]=row.field("Cost");
    }
    const chances=fmlv.ids.filter(row=>(fmlv.field(row,"Unk0")>>4)===6).map(row=>
      ({row,points:fmlv.field(row,"Exp"),percent:fmlv.field(row,"Unk1")}));
    check(chances.length && chances.every(r=>r.points>=0 && r.percent<=100),"Check form 6 Anti thresholds and percentages.");
    const hits=c.chain ? runChain(original,scenes,p,{...c.chain,charging:c.charging}).contact.hits : [];
    let multiplier=1;
    if (c.mission) {
      const header=scenes.get(c.mission)?.get("header");
      check(header,"Include "+c.mission+" to test its Anti multiplier.");
      const edit=p.edits.find(([file,id,key])=>file===c.mission && id==="header" && key==="AntiformMultiplier");
      multiplier=header.field("AntiformMultiplier",edit?.[3],true);
    }
    return {c,atkp,przt,field,costs,chances,hits,multiplier};
  }
  function runDrive(original,scenes,p,input) {
    return simulateDrive(drivePlan(original,scenes,p,input));
  }
  function simulateDrive({c,atkp,przt,field,costs,chances,hits,multiplier}) {
    const cap=c.bars*100,steps=[],failed=[];
    let points=c.points,form="Base",left=0,total=0,anti=c.anti,seed=c.seed,last=0,cursor=0;
    function revert() {
      form="Base";
      left=total=0;
    }
    function advance(frame,relaxed) {
      left-=(frame-last)*(relaxed ? field("DriveTimeRelax") : 1);
      if (left<=0) revert();
      last=frame;
    }
    function gain(n,count) {
      const each=Math.floor(n*(c.charging ? field("MpDriveRate") : 1));
      points=Math.min(cap,points+each*count);
    }
    function strike(drain,count) {
      const cost=drain*field("ChangeTimeSubRate")*(c.boss ? 1 : field("ChangeTimeEnemy"));
      while (count && form!=="Base") {
        left-=cost;
        if (left<=0) revert();
        count--;
      }
      if (count) gain(drain*(c.boss ? 1 : field("DriveEnemy")),count);
    }
    function orbs(size,count) {
      const add=size*field("ChangeTimeAddRate");
      if (form!=="Base" && form!=="Anti") {
        left=Math.min(total,left+add*count);
        return;
      }
      if (form==="Anti" && add>0) {
        const used=Math.min(count,Math.ceil(left/add));
        left-=used*add;
        count-=used;
        if (left<=0) revert();
      }
      if (form==="Base") gain(size,count);
    }
    for (const [i,{frame,action,row,count,relaxed,expect}] of c.events.entries()) {
      const start=cursor;
      while (cursor<hits.length && hits[cursor].frame<=frame) {
        const hit=hits[cursor++];
        advance(hit.frame,relaxed);
        strike(hit.drive,1);
      }
      advance(frame,relaxed);
      const key=String(row);
      let result=action,roll,drain,drop;
      if (action==="hit") {
        check(atkp.ids.includes(key),"Unknown attack row "+key+".");
        drain=atkp.field(key,"DriveDrain");
        strike(drain,count);
      } else if (action==="drop") {
        check(przt.ids.includes(key),"Unknown drop row "+key+".");
        drop=[przt.field(key,"SmallDriveOrbs")*count,przt.field(key,"BigDriveOrbs")*count];
        orbs(1,drop[0]);
        orbs(3,drop[1]);
      } else if (action==="small" || action==="big") orbs(action==="big" ? 3 : 1,count);
      else if (action==="revert") {
        if (form==="Base") result="No form";
        else if (form==="Anti" && !relaxed) result="Anti locked";
        else revert();
      } else if (action!=="wait") {
        if (form!=="Base") result="In form";
        else if (points<costs[action]*100) result="Need "+costs[action]+" bars";
        else {
          form=action;
          if (form==="Final") anti=Math.max(0,anti-field("FinalFormSubCount"));
          else {
            const chance=chances.find(r=>anti>=r.points);
            // The script rolls before adding a point. Field entries advance the seed too.
            seed=Math.imul(seed,0x10dcd)>>>0;
            roll={value:Math.floor(seed/0x28f5c29),chance:Math.min(100,(chance?.percent ?? 0)*multiplier),row:chance?.row};
            anti++;
            if (!relaxed && roll.value<roll.chance) {
              form=result="Anti";
              anti=Math.max(0,anti-field("AntiFormSubCount"));
            }
          }
          points=Math.max(0,points-costs[form]*100);
          total=left=(form==="Anti" ? field("AntiFormDriveCount")+1 : c.level+2)*field("DriveTime");
          check(left>0 && left<=Number.MAX_SAFE_INTEGER,"Check DriveTime and AntiFormDriveCount.");
        }
      }
      const actual=[points,form,Math.ceil(left),anti];
      const matches=expect===null ? null : actual.every((n,j)=>n===expect[j]);
      if (matches===false) failed.push(i+1);
      steps.push({frame,action,result,points,form,left,total,anti,roll,drain,drop,contacts:cursor-start,actual,matches});
    }
    return {cap,costs,chances,...(c.mission && {multiplier}),contacts:cursor,steps,failed};
  }
  function driveLua(original,scenes,p,input) {
    const plan=drivePlan(original,scenes,p,input);
    const {c,hits,costs,chances,field,multiplier}=plan;
    const {steps}=simulateDrive(plan);
    const settings=["DriveEnemy","ChangeTimeEnemy","DriveTime","DriveTimeRelax","ChangeTimeAddRate",
      "ChangeTimeSubRate","MpDriveRate","AntiFormDriveCount","AntiFormSubCount","FinalFormSubCount"];
    const fields=settings.map(k=>[k,field(k)]);
    check(fields.every(([,n])=>Number.isFinite(n) && n>=0) && field("DriveTime")>0 &&
      Math.max(9,field("AntiFormDriveCount")+1)*field("DriveTime")<=Number.MAX_SAFE_INTEGER,
      "Check Drive settings before Lua export.");
    // Only fixed action names, numbers and booleans enter the Lua source.
    const pairs=entries=>entries.map(([k,v])=>k+" = "+v).join(", ");
    const start=["bars","points","level","seed","anti","boss","charging"].map(k=>[k,c[k]]);
    const events=[];
    let cursor=0;
    for (const [i,s] of steps.entries()) {
      const {frame,action,count,relaxed,expect}=c.events[i];
      const opts=relaxed ? ["relaxed = true"] : [];
      for (let j=0;j<s.contacts;j++) {
        const hit=hits[cursor++];
        events.push(`    {${hit.frame}, "hit", {${[...opts,"drain = "+hit.drive].join(", ")}}},`);
      }
      if (count!==1) opts.push("count = "+count);
      if (action==="hit") opts.push("drain = "+s.drain);
      if (action==="drop") opts.push("small = "+s.drop[0]/count,"big = "+s.drop[1]/count);
      const [points,form,left,anti]=expect ?? s.actual;
      events.push(`    {${frame}, "${action}", {${opts.join(", ")}}, {${points}, "${form}", ${left}, ${anti}}},`);
    }
    return `-- KHDMC Combat Tools | local Drive = dofile("drive.lua")
-- local gauge = Drive.new({points = 300})
-- local state = gauge:step(0, "Valor")
local Drive = {}
local cost = { ${pairs(Object.entries(costs))} }
local odds = { ${chances.map(r=>"{"+r.points+", "+r.percent+"}").join(", ")} }
local rule = {
${fields.map(([k,v])=>"    "+k+" = "+(Number.isSafeInteger(v) ? v+".0" : v)+",").join("\n")}
}
local function number(n, lo, hi, name)
    assert(type(n) == "number" and n >= lo and n <= hi and n % 1 == 0, "invalid " .. name)
    return n
end
local function flag(v, default)
    if v == nil then return default end
    assert(type(v) == "boolean", "expected a boolean")
    return v
end
local function optional(v, default, lo, hi, name)
    if v == nil then return default end
    return number(v, lo, hi, name)
end

function Drive.new(options)
    local o = options or {}
    local cap = optional(o.bars, 9, 3, 9, "bars") * 100
    local points = optional(o.points, 0, 0, cap, "points")
    local level = optional(o.level, 1, 1, 7, "level")
    local anti = optional(o.anti, 0, 0, 65535, "anti")
    local seed = optional(o.seed, 1, 1, 4294967295, "seed")
    local multiplier = optional(o.multiplier, ${multiplier}, 0, 255, "multiplier")
    local boss, charging = flag(o.boss, false), flag(o.charging, false)
    local last, form, left, total = 0, "Base", 0, 0
    local gauge = {}
    local function revert()
        form, left, total = "Base", 0, 0
    end
    local function gain(amount, count, charge)
        local each = math.floor(amount * (charge and rule.MpDriveRate or 1))
        points = math.min(cap, points + math.min(cap, each) * count)
    end
    local function orbs(size, count, charge)
        local change = size * rule.ChangeTimeAddRate
        if form == "Anti" then
            if change == 0 then return end
            local used = math.min(count, math.ceil(left / change))
            left, count = left - used * change, count - used
            if left <= 0 then revert() end
        end
        if form == "Base" then gain(size, count, charge)
        elseif form ~= "Anti" then left = math.min(total, left + change * count) end
    end
    function gauge:step(frame, action, event)
        local e = event or {}
        number(frame, last, 9007199254740991, "frame")
        local multiple = action == "hit" or action == "small" or action == "big" or action == "drop"
        assert(multiple or action == "wait" or action == "revert" or (cost[action] and action ~= "Anti"), "invalid action")
        local count = optional(e.count, 1, 1, multiple and 999 or 1, "count")
        local field = flag(e.relaxed, false)
        local target, charge = flag(e.boss, boss), flag(e.charging, charging)
        if action == "hit" then number(e.drain, 0, 255, "drain") end
        if action == "drop" then
            number(e.small, 0, 255, "small")
            number(e.big, 0, 255, "big")
        end
        left = left - (frame - last) * (field and rule.DriveTimeRelax or 1)
        if left <= 0 then revert() end
        last = frame
        local result, roll = action, nil
        if action == "hit" then
            local spend = e.drain * rule.ChangeTimeSubRate * (target and 1 or rule.ChangeTimeEnemy)
            while count > 0 and form ~= "Base" do
                left, count = left - spend, count - 1
                if left <= 0 then revert() end
            end
            gain(e.drain * (target and 1 or rule.DriveEnemy), count, charge)
        elseif action == "drop" then
            orbs(1, count * e.small, charge)
            orbs(3, count * e.big, charge)
        elseif action == "small" or action == "big" then
            orbs(action == "big" and 3 or 1, count, charge)
        elseif action == "revert" then
            if form == "Base" then result = "No form"
            elseif form == "Anti" and not field then result = "Anti locked"
            else revert() end
        elseif action ~= "wait" then
            if form ~= "Base" then result = "In form"
            elseif points < cost[action] * 100 then result = "Need " .. cost[action] .. " bars"
            else
                form = action
                if action == "Final" then anti = math.max(0, anti - rule.FinalFormSubCount)
                else
                    local chance = 0
                    for _, pair in ipairs(odds) do
                        if anti >= pair[1] then chance = math.min(100, pair[2] * multiplier) break end
                    end
                    seed = (seed * 0x10dcd) % 4294967296
                    roll = {value = math.floor(seed / 0x28f5c29), chance = chance}
                    anti = anti + 1
                    if not field and roll.value < chance then
                        form, result = "Anti", "Anti"
                        anti = math.max(0, anti - rule.AntiFormSubCount)
                    end
                end
                points = math.max(0, points - cost[form] * 100)
                total = (form == "Anti" and rule.AntiFormDriveCount + 1 or level + 2) * rule.DriveTime
                left = total
            end
        end
        return {frame = frame, action = action, result = result, points = points, form = form,
            frames = math.ceil(left), left = left, total = total, anti = anti, roll = roll}
    end
    return gauge
end

-- Projected combo hits precede their event. Only events with checks produce rows.
local events = {
${events.join("\n")}
}
function Drive.replay()
    local gauge = Drive.new({ ${pairs(start)} })
    local rows, failed = {}, {}
    for _, e in ipairs(events) do
        local state = gauge:step(e[1], e[2], e[3])
        local want = e[4]
        if want then
            rows[#rows + 1] = state
            state.matches = state.points == want[1] and state.form == want[2] and
                state.frames == want[3] and state.anti == want[4]
            if not state.matches then failed[#failed + 1] = #rows end
        end
    end
    return rows, failed
end
return Drive
`;
  }
  const cureForms=["Base","Wisdom","Master","Final"];
  const remedies={"item/1":"Potion","item/2":"Hi-Potion","item/3":"Ether","item/4":"Elixir",
    "item/5":"Mega-Potion","item/6":"Mega-Ether","item/7":"Megalixir"};
  function itemMotion(form="Base") {
    return "obj/P_EX100"+["","_MAGF","_TRIF","_ULTF"][cureForms.indexOf(form)]+".mset";
  }
  function itemTiming(scenes,p,form) {
    const path=itemMotion(form),slot=form==="Final" ? "36" : "38";
    if (!scenes.has(path)) {
      check(!p.edits.some(e=>e[0]===path),"Include "+path+" to test its item timing edits.");
      return {path,slot,use:18,free:36,end:50,length:50,source:"preset"};
    }
    const m=motionReport(path,scenes.get(path),p,slot);
    const spend=m.triggers.find(t=>t.kind==="frame" && t.type===6);
    const range=m.triggers.find(t=>t.kind==="range" && t.type===2);
    const use=spend?.fields.Frame,free=range?.fields.Start ?? m.length;
    check(use>=0 && use<m.length && free>=0 && free<=m.length,"Check item spend and free frames in "+path+".");
    const end=range && range.fields.End!==-1 ? range.fields.End : m.length;
    return {path,slot,use,free,end,length:m.length,source:"motion",trigger:spend.id,range:range?.id};
  }
  function windowCase(input) {
    const w=options(input,{path:null,row:null,also:[],keys:[],reactions:false,expectFrames:undefined});
    check(typeof w.reactions==="boolean","Enable or disable hit reactions.");
    check(Array.isArray(w.also) && w.also.length<=31,"Choose at most 32 attack ranges.");
    if (w.expectFrames!==undefined) check(Array.isArray(w.expectFrames) && w.expectFrames.length<=65536 &&
      w.expectFrames.every((n,i,a)=>between(n,i ? a[i-1] : 0,999999)),"List expected contact frames in order.");
    check(typeof w.path==="string" && archives.has(w.path) && isMotion(w.path) &&
      archives.has(w.path.replace(/\.mset$/,".mdlx")),"Choose a supported motion with a matching model.");
    check(typeof w.row==="string" && /^\d+(?:\.\d+)?\/range\/\d+$/.test(w.row),"Choose an attack range.");
    const prefix=w.row.split("/")[0]+"/range/";
    check(new Set([w.row,...w.also]).size===1+w.also.length && w.also.every(r=>
      typeof r==="string" && r.startsWith(prefix) && /^\d+$/.test(r.slice(prefix.length))),
      "Choose distinct ranges from one motion slot.");
    w.keys=targetKeys(w.keys,true);
    return w;
  }
  function targetKeys(keys,defense=false) {
    check(Array.isArray(keys) && between(keys.length,1,64),"Use 1 to 64 target positions.");
    let last=-1;
    return keys.map((key,i)=>{
      const k=options(key,{frame:null,x:0,y:0,z:0,...(defense && {guard:false,dodge:false})});
      check(between(k.frame,last+1,999999) && (i || !k.frame),"Target frames must increase from frame 0.");
      check([k.x,k.y,k.z].every(n=>Number.isFinite(n) && Math.abs(n)<=100000),"Use target coordinates within 100000 cm.");
      if (defense) check(typeof k.guard==="boolean" && typeof k.dodge==="boolean","Check Guard and Dodge on the target path.");
      last=k.frame;
      return k;
    });
  }
  // SKRP v1, as written by sorabake. Row-vector matrices with root movement removed.
  function poseDirectory(view) {
    check(view instanceof DataView && view.byteLength>=16 && view.getUint32(0,true)===0x50524b53 &&
      view.getUint32(4,true)===1,"Load a local SKRP v1 pose for this model.");
    const n=view.getUint32(8,true),bones=view.getUint32(12,true),header=16+8*n;
    check(between(n,1,65536) && between(bones,1,16384) && header<=view.byteLength,"Invalid SKRP directory.");
    const slots=new Map();
    for (let i=16;i<header;i+=8) {
      const slot=String(view.getUint16(i,true)),frames=view.getUint16(i+2,true),start=view.getUint32(i+4,true);
      check(!slots.has(slot) && start>=header && start+frames*bones*48<=view.byteLength,
        "Invalid or incomplete SKRP pose for slot "+slot+".");
      slots.set(slot,{frames,start});
    }
    return {view,bones,slots};
  }
  function poseReader({view,bones,slots},slot,end) {
    const entry=slots.get(slot);
    check(entry,"SKRP pose needs slot "+slot+".");
    check(entry.frames>=end,"Invalid or incomplete SKRP pose for slot "+slot+".");
    const {start}=entry;
    // Match combatdata.bone_point (3 decimals) then bossdata._hits (1).
    // Python rounds exact halfway values to even. toFixed rounds away from zero.
    function rounded(n,digits) {
      const scale=10**digits,scaled=n*scale;
      if (Number.isInteger(n*2**(digits+1)) && Math.abs(scaled)%2===0.5)
        return Math.trunc(scaled)/scale;
      return Number(n.toFixed(digits));
    }
    return (f,b,{X,Y,Z,PositionHeight})=>{
      check(between(b,0,bones-1),"Missing pose bone "+b+".");
      const at=start+48*(f*bones+b),m=i=>view.getFloat32(at+4*i,true);
      const point=[0,1,2].map(i=>X*m(i)+Y*m(i+3)+Z*m(i+6)+m(i+9));

      check(point.every(n=>Number.isFinite(n) && Math.abs(n)<=1000000),"Invalid posed collision center.");
      return point.map((n,i)=>rounded(rounded(n,3)+(i===1 ? PositionHeight : 0),1));
    };
  }
  function windowPlan(scenes,p,atkp,defense,{path,row,also,keys,reactions},settings) {
    const records=scenes.get(path),slot=row.split("/")[0],model=path.replace(/\.mset$/,".mdlx");
    check(records && scenes.has(model),"Include "+path+" and "+model+" for the enemy window.");
    const selected=new Set([row,...also]);
    for (const key of selected) check(records.has(key) && isHit(records.get(key)),"Choose a hit trigger in "+path+".");
    const motion=motionReport(path,records,p,slot),boxes=hitboxes(model,scenes.get(model),p);
    const triggers=motion.triggers.filter(t=>selected.has(t.id)).sort((a,b)=>Math.max(0,a.fields.Start)-Math.max(0,b.fields.Start));
    check(triggers.length===selected.size,"Missing attack range in slot "+slot+".");
    const start=Math.max(0,triggers[0].fields.Start);
    const resets=motion.triggers.filter(t=>t.kind==="frame" && t.type===25).map(t=>t.fields.Frame).sort((a,b)=>a-b);
    const physics=reactions && Object.fromEntries(["FallMax","BlowBrakeXZ","BlowMinXZ","BlowBrakeUp",
      "BlowUp","BlowSpeed","HitBackSmall","HitBackToJump"].map(k=>[k,settings.field(k)]));
    if (physics) check(physics.FallMax>0 && Object.values(physics).every(n=>Number.isFinite(n) && n>=0) &&
      Math.max(physics.BlowMinXZ,physics.BlowBrakeXZ,physics.BlowBrakeUp)<=1,"Check the reaction settings in sstm.");
    let samples=0,end=start,serial=256,lastGroup,reset=0;
    const ranges=triggers.map(t=>{
      const {Start,End,Param1:id,Param2:group,Param3}=t.fields;
      const first=Math.max(0,Start),stop=End===-1 ? motion.length : Math.min(motion.length,End);
      end=Math.max(end,stop);
      check(stop>first && end-start<=4096 && end<=1000000,"Choose active ranges spanning up to 4096 frames.");
      const parts=boxes.filter(s=>s.type===6 && s.group===group);
      samples+=parts.length*(stop-first);
      check(parts.length && parts.length<=64 && samples<=65536,t.id+" needs 1–64 attack shapes and up to 65536 total samples.");
      const shapes=rangeShapes(scenes,path,slot,parts,first,stop);
      const pattern=defense.pattern({id,count:also.length ? 256 : Math.min(256,stop-first)});
      while (pattern.length>1 && pattern.at(-1).row===pattern.at(-2).row) pattern.pop();
      for (const hit of pattern) {
        hit.interval=atkp.field(hit.row,"Interval");
        if (physics) hit.impulse=impulse(atkp,hit.row,physics);
      }
      check(pattern[0].power>0,"Choose a damaging attack with positive opening power for "+t.id+".");
      // BossRun.motion_attacks assigns groups on opening, in motion table order for ties.
      while (reset<resets.length && resets[reset]<=first) {lastGroup=++serial;reset++;}
      const combo=atkp.field(pattern[0].row,"ComboGroup");
      lastGroup=combo || (t.type===33 && Param3>0 && lastGroup) || ++serial;
      return {row:t.id,start:first,end:stop,id,group,combo,hitGroup:lastGroup,shapes,pattern};
    });
    const window={start,end,keys,contacts:[],refused:[]};
    if (also.length) window.ranges=ranges;
    else Object.assign(window,ranges[0]);
    if (physics) Object.assign(window,{physics,travel:[],free:0});
    return window;
  }
  function rangeShapes(scenes,path,slot,parts,start,end,directory) {
    let pose;
    const shapes=parts.map(({id,shape,bone,fields:f})=>{
      check([0,3].includes(shape) && f.Radius>=0 && (shape===3 || f.Height>=0),"Use nonnegative sphere or ellipsoid dimensions on "+id+".");
      const body={id,bone,r:f.Radius,h:shape===3 ? f.Radius : f.Height};
      if (bone===16384) body.at=[f.X,f.PositionHeight-f.Y,-f.Z];
      else {
        const file=path.replace(/\.mset$/,".skrp");
        check(scenes.has(file),"Bone "+bone+" needs "+file+" for slot "+slot+".");
        pose ??= poseReader(directory ?? poseDirectory(scenes.get(file)),slot,end);
        body.track=Array.from({length:end-start},(_,j)=>pose(start+j,bone,f));
      }
      return body;
    });
    return shapes;
  }
  // Hurt.class and Loco.hit. Catch strengths describe hold radii, not push power.
  function impulse(atkp,row,p) {
    const get=k=>atkp.field(row,k),r=get("EnemyReaction"),a=get("KnockbackStrength1"),b=get("KnockbackStrength2");
    if ([4,7,9,11,15,17].includes(r)) {
      const defaults=a===0 && b===0;
      return ["Launch",defaults || a===32767 ? p.BlowUp : a,defaults || b===32767 ? p.BlowSpeed : b];
    }
    if (r<1 || r>18) return;
    const power=r===2 || r===5 ? 0 : (a===32767 ? p.HitBackSmall : a);
    return [r===1 || r===12 ? "Push" : "Flinch",r===12 || r===13 ? power/2 : power];
  }
  const recoveryMotion=form=>form==="Master" ? chainMotion : itemMotion(form);
  function recoverySettings(scenes,p,form) {
    const player=[1,3,4,5][cureForms.indexOf(form)];
    const id=[...scenes.get(system)].find(([id,row])=>id.startsWith("plyr/") && row.slots.includes(player))?.[0];
    check(id,"Missing player recovery settings for "+form+".");
    const {field}=csvTable(null,p,"plyr",scenes).records.get(id);
    return {id,after:field("BlowRecoveryTime"),height:field("BlowRecoveryH"),speed:field("BlowRecoveryV")};
  }
  function recoveryPlan(scenes,p,form,enabled) {
    const path=recoveryMotion(form),slot=form==="Final" ? "160" : "162";
    check(scenes.has(path),"Load "+path+" to test Aerial Recovery.");
    const m=motionReport(path,scenes.get(path),p,slot);
    const ranges=type=>m.triggers.filter(t=>t.kind==="range" && t.type===type)
      .map(({fields:f})=>[f.Start,f.End===-1 ? m.length : Math.min(f.End,m.length)]);
    return {...recoverySettings(scenes,p,form),path,slot,enabled,
      hold:ranges(3),immune:ranges(27),free:Math.min(m.length,...ranges(1).map(r=>r[0]))};
  }
  const inRange=(ranges,t)=>ranges.some(([a,b])=>t>=a && t<b);
  function recoverJump(w,step,dx,dz) {
    const {frame}=step,r=w.recovery;
    if (!r.enabled) return "off";
    if (!w.launch || frame>=w.launch.land) return "mode";
    if (frame-w.launch.frame<r.after) return "early";
    const len=Math.sqrt(dx*dx+dz*dz);
    w.launch.jump=step;
    react(w,step,{y:travelPoint(w,frame).y,x:len ? dx/len : 0,z:len ? dz/len : 0},["Recover",r.height,len ? r.speed : 0]);
    w.recoveredAt=frame;
    return "recovered";
  }
  // Horizontal offsets follow the authored path. Airborne motion owns Y until touchdown.
  function react(w,c,point,[kind,power,out]) {
    const p=w.physics,frame=c.frame,at=frame-w.start,track=w.travel;
    const dist=Math.sqrt(point.x**2+point.z**2),dx=dist<0.001 ? 0 : point.x/dist,dz=dist<0.001 ? 1 : point.z/dist;
    const jump=kind==="Recover",launch=kind==="Launch",air=jump || kind==="Flinch" && point.y>0;
    const gravity=0.40816328;
    let height=jump ? power : 50,apex=Math.sqrt(2*height/gravity),baseY=point.y,age=0;
    const speed=launch || jump ? out : power*(air ? p.HitBackToJump : 0.1);
    let v=speed,up=power,y=Math.max(0,point.y),d=0;
    const first=track[at],push=kind==="Push";
    if (!push) track.length=at+1;
    const mode=air && !jump ? "Air flinch" : kind;
    const free=push ? w.free : jump ? frame+w.recovery.free : air ? frame+36 : frame+50;
    const prior=push ? track.length : at+1,tail=track[prior-1];
    // Match the two-frame Hurt steps, with the midpoint visible on odd frames.
    for (let t=2;t<=2048;t+=2) {
      const old=d,high=y;
      if (launch) {
        const min=Math.abs(speed)*p.BlowMinXZ;
        v=v>=0 ? Math.max(v*p.BlowBrakeXZ,min) : Math.min(v*p.BlowBrakeXZ,-min);
        up=Math.max(-p.FallMax,(up>0 ? up*p.BlowBrakeUp : up)-gravity);
        d+=2*v;
        y=Math.max(0,y+2*up);
      } else if (air) {
        if (!jump || t>2) v*=0.95;
        d+=2*v;
        if (jump && inRange(w.recovery.hold,t-2)) {
          baseY=y;
          age=height=apex=0;
        } else {
          age+=2;
          const h=age>=apex ? height-gravity*(age-apex)**2/2 : height*Math.sin(Math.sin(age/apex*Math.PI/2)*Math.PI/2);
          y=Math.max(0,y-2*p.FallMax,baseY+h);
        }
      } else {
        for (let j=0;j<2;j++) if (Math.abs(v)>=1) {d+=v;v*=0.9;}
      }
      for (let j=t-1;j<=t;j++) {
        const delta=j===t ? d : (d+old)/2;
        const height=launch || air ? (j===t ? y : (high+y)/2) : null;
        const base=push ? (at+j<prior ? track[at+j] : tail) : first;
        track[at+j]=[base[0]+delta*dx,push ? base[1] : height,base[2]+delta*dz];
      }
      if (launch || air ? y===0 : Math.abs(v)<1 && at+t>=prior-1) {
        w.free=launch ? frame+t+40 : free;
        Object.assign(c,{reaction:mode,free:w.free,distance:d});
        if (launch || air) c.land=frame+t;
        if (!push) {
          if (w.recovery) w.launch=launch ? c : undefined;
          w.recoveredAt=undefined;
        }
        return;
      }
    }
    throw Error("Reaction exceeds 2048 frames. Check height, launch speeds and FallMax.");
  }
  function traceWindow(window,accept) {
    const ranges=window.ranges || [window],next=[],slots=[];
    let group,count=0,safe=0,frame=window.start;
    return (limit,paused)=>{
      for (;frame<Math.min(limit,window.end);frame++) tick(paused);
    };
    function tick(paused) {
      if (window.travel && frame-window.start>=window.travel.length) {
        const last=window.travel.at(-1);
        window.travel.push(last ? [last[0],null,last[2]] : [0,null,0]);
      }
      if (window.travel) window.travel[frame-window.start][3]=window.free;
      const point=travelPoint(window,frame);
      if (window.recoveredAt===frame) safe=frame+30;
      if (point.dodge) return;
      const landed=[],before=window.refused.length;
      for (const [i,w] of ranges.entries()) {
        if (frame<next[i]) continue;
        const shape=touchingShape(w,point,frame);
        if (!shape) continue;
        const allowed=w.hitGroup===group || w.hitGroup===255 || frame>=safe;
        if (allowed) {
          count=w.hitGroup===group ? count+1 : 0;
          group=w.hitGroup;
          safe=frame+30;
        }
        const index=Math.min(count,w.pattern.length-1),hit=w.pattern[index];
        const contact={frame,range:i,row:w.row,id:w.id,index,shape,guard:point.guard,linked:count>0};
        // BossRun marks refused attacks during collision detection and accepted ones after it.
        if (allowed) {
          window.contacts.push(contact);
          landed.push(contact);
        } else {
          window.refused.push({...contact,untilFrame:safe});
          mark(i,hit.interval);
        }
      }
      let reaction;
      for (const c of landed) {
        const hit=ranges[c.range].pattern[c.index];
        mark(c.range,hit.interval);
        accept(c,hit,paused);
        if (hit.impulse && c.hit && !c.hit.blocked && c.hp>0) reaction={c,impulse:hit.impulse};
      }
      if (reaction) react(window,reaction.c,point,reaction.impulse);
      if (landed.length && window.free>frame && window.recoveredAt===undefined) {
        safe=window.free+30;
        for (let j=before;j<window.refused.length;j++) window.refused[j].untilFrame=safe;
      }
      function mark(i,delay) {
        next[i]=Infinity;
        if (!delay) return;
        for (let j=0;j<4;j++) if (!slots[j] || slots[j].i===i || slots[j].until<=frame) {
          slots[j]={i,until:frame+delay};
          next[i]=frame+delay;
          break;
        }
      }
    }
  }
  function targetPoint(keys,frame) {
    const i=keys.findLastIndex(k=>k.frame<=frame),a=keys[i],b=keys[i+1];
    const pos=k=>b ? a[k]+(b[k]-a[k])*(frame-a.frame)/(b.frame-a.frame) : a[k];
    return {x:pos("x"),y:pos("y"),z:pos("z"),guard:a.guard,dodge:a.dodge};
  }
  function travelPoint(w,frame) {
    const point=targetPoint(w.keys,frame);
    if (w.travel && frame>=w.start) {
      const t=frame-w.start,offset=w.travel[t] ?? w.travel.at(-1) ?? [0,null,0];
      point.x+=offset[0];point.z+=offset[2];
      if (offset[1]!=null && t<w.travel.length) point.y=offset[1];
      point.locked=frame<(w.travel[t]?.[3] ?? w.free);
      if (point.locked) point.guard=point.dodge=false;
    }
    return point;
  }
  // BossRun.touch uses a 170 cm vertical segment with 30 cm radius. Y is up here.
  function overlaps([sx,sy,sz],{x,y,z},r,h) {
    const dy=Math.max(0,y-sy,sy-y-170);
    return ((sx-x)**2+(sz-z)**2)/(r+30)**2+dy**2/(h+30)**2<=1;
  }
  function touchingShape({shapes,start,end},point,frame) {
    if (frame<start || frame>=end) return;
    return shapes.find(s=>overlaps(s.at ?? s.track[frame-start],point,s.r,s.h))?.id;
  }
  const pathEnd=w=>Math.max(w.end,w.free || 0,w.start+(w.travel?.length || 0)-1);
  function pathCsv(w) {
    check(w,"Select an enemy hit window before exporting a path.");
    const rows=["Frame,X,Y,Z,Guard,Dodge,Recovering,Contacts,Suppressed"];
    const counts=hits=>{
      const result=new Map();
      for (const h of hits) result.set(h.frame,(result.get(h.frame) || 0)+1);
      return result;
    };
    const landed=counts(w.contacts),refused=counts(w.refused);
    for (let f=w.start;f<=pathEnd(w);f++) {
      const p=travelPoint(w,f);
      rows.push([f,...[p.x,p.y,p.z].map(n=>n.toFixed(3)),+p.guard,+p.dodge,Number(!!p.locked),
        landed.get(f) || 0,refused.get(f) || 0].join(","));
    }
    return rows.join("\r\n")+"\r\n";
  }
  function windowPoint(w,frame) {
    const point=travelPoint(w,frame),ranges=w.ranges || [w];
    const active=ranges.some(r=>frame>=r.start && frame<r.end);
    for (const r of ranges) {
      const shape=touchingShape(r,point,frame);
      if (shape) return {...point,active,shape};
    }
    return {...point,active};
  }
  function mpCase(input) {
    const c=options(input,{player:0,party:0,stock:undefined,health:undefined,defense:undefined,window:undefined,mp:null,maxMp:null,maxHp:null,gear:[],extraItems:[],events:[]});
    const valid=(v,min=0)=>Number.isInteger(v) && v>=min && v<=65535;
    check(valid(c.player) && valid(c.party),"Choose a player and party movement row.");
    check([c.maxHp,c.maxMp].every(n=>n===null || valid(n,1)) && (c.mp===null || valid(c.mp)),
      "Check maximum HP, maximum MP and starting MP.");
    checkGear(c);
    if (c.stock!==undefined)
      check(Array.isArray(c.stock) && c.stock.length<=8 && c.stock.every(id=>Number.isInteger(id) && id>=1 && id<=7),
        "Enter up to eight recovery item IDs from 1 to 7.");
    if (c.health!==undefined) {
      const h=c.health=options(c.health,{level:1,form:"Base",hp:null,allies:[]});
      check(valid(h.level,1) && h.level<=99 && cureForms.includes(h.form),"Choose a level from 1 to 99 and a casting form.");
      check(h.hp===null || valid(h.hp,1),"Choose positive starting HP or leave blank.");
      check(Array.isArray(h.allies) && h.allies.length<=2,"Use up to two allies.");
      h.allies=h.allies.map(a=>{
        const ally=options(a,{hp:null,maxHp:null,distance:null,mp:undefined,maxMp:undefined});
        if (ally.mp!==undefined || ally.maxMp!==undefined)
          check(valid(ally.mp) && valid(ally.maxMp,1) && ally.mp<=ally.maxMp,"Enter both ally MP values or leave both blank.");
        check(valid(ally.hp,1) && valid(ally.maxHp,1) && ally.hp<=ally.maxHp,"Check ally HP and maximum HP.");
        check(Number.isFinite(ally.distance) && ally.distance>=0 && ally.distance<=100000,"Use an ally distance from 0 to 100000 cm.");
        return ally;
      });
    }
    if (c.defense!==undefined) {
      check(c.health,"Track party HP to test enemy attacks.");
      c.defense=options(c.defense,{enemyLevel:1,difficulty:"Standard",armor:[]});
      checkDefense(c.defense);
    }
    if (c.window!==undefined) {
      check(c.defense,"Enable defense to link an enemy window.");
      c.window=windowCase(c.window);
    }
    check(Array.isArray(c.events) && c.events.length && c.events.length<=64,"Use 1 to 64 MP events.");
    let last=-1;
    c.events=c.events.map((event,i)=>{
      const e=options(event,{frame:null,action:null,dx:undefined,dz:undefined,expectResult:undefined,attack:undefined,lost:0,paused:false,expect:null,expectHp:undefined,expectAllyMp:undefined,expectItem:undefined});
      const item=typeof e.action==="string" && Object.hasOwn(remedies,e.action);
      if (e.expectItem!==undefined) {
        const v=e.expectItem;
        check(item && Array.isArray(v) && v.length===3 && ["used","cancelled","empty","busy","KO"].includes(v[0]) &&
          v.slice(1).every(n=>n===null || Number.isSafeInteger(n) && n>=0),"Expected item needs outcome, spend frame and effect frame.");
      }
      if (e.expectAllyMp!==undefined)
        check(c.health?.allies.some(a=>a.maxMp!==undefined) && Array.isArray(e.expectAllyMp) &&
          e.expectAllyMp.length===c.health.allies.length && e.expectAllyMp.every((n,j)=>
            c.health.allies[j].maxMp===undefined ? n===null : valid(n)),"Check expected ally MP or clear checks.");
      if (e.expectHp!==undefined)
        check(c.health && Array.isArray(e.expectHp) && e.expectHp.length===1+c.health.allies.length &&
          e.expectHp.every(n=>valid(n)),"Expected HP needs one value per party member. Clear checks after changing the party.");
      check(Number.isInteger(e.frame) && e.frame>last && e.frame<=999999,
        "Event "+(i+1)+" needs an increasing whole frame from 0 to 999999.");
      if (e.action==="recover") {
        check(c.window?.reactions,"Aerial Recovery needs an enemy window with hit reactions enabled.");
        check([e.dx,e.dz].every(n=>n===undefined || Number.isFinite(n) && Math.abs(n)<=1),"Use stick axes from -1 to 1.");
        check(e.expectResult===undefined || ["early","off","mode","KO","recovered"].includes(e.expectResult),"Check the expected jump result.");
      } else check(e.dx===undefined && e.dz===undefined && e.expectResult===undefined,"Only recovery takes jump settings.");
      if (e.action==="attack") {
        check(c.defense,"Set up defense for enemy attacks.");
        e.attack=attackStep(e.attack,i);
      } else {
        check(e.attack===undefined,"Only enemy attacks take attack settings.");
        check(item || valid(e.action) || ["hit","fill","wait","recover"].includes(e.action),"Choose a Magic row, recovery item, attack, hit, refill or wait.");
      }
      check(typeof e.paused==="boolean" && !(i===0 && e.paused),"Pause applies between two events.");
      check(valid(e.lost) && (e.action==="hit" || !e.lost),"Enter HP lost only for a hit.");
      check(e.expect===null || Array.isArray(e.expect) && e.expect.length===2 && valid(e.expect[0]) &&
        Number.isSafeInteger(e.expect[1]) && e.expect[1]>=0,"Expected result needs MP and frames left.");
      last=e.frame;
      return e;
    });
    return c;
  }
  // The PC tables specify separate powers for the caster and other party members.
  function cureTargets(atkp,records,slot,magic,party) {
    const id="magi/"+slot, row=records.get(id);
    check(row && atkp,"Missing spell or attack data for Cure.");
    const radius=row.field("CureRadius");
    const targets=party.map(({distance},i)=>{
      const attack=i ? 709 : 708;
      const row=atkp.ids.find(r=>atkp.field(r,"Id")===attack && atkp.field(r,"SubId")===slot*256);
      check(row!==undefined && atkp.field(row,"Type")===6,"Cure needs a healing attack "+attack+" with Sub ID "+slot*256+".");
      const power=atkp.field(row,"Power"), amount=Math.ceil(power*Math.max(1,magic)/100);
      const reached=!i || distance<radius;
      return {row,attack,power,amount,reached};
    });
    return {id,radius,targets};
  }
  // Resolve magc -> cmd after edits. Use the selected party row and local
  // ability settings with the spend, recharge and gain rules in core/mp.lua.
  function mpPlan(original,scenes,p,input) {
    const c=mpCase(input),loadout=equipped(original,scenes,p,c,c.defense?.armor);
    const {items,copies,bonuses}=loadout;
    const grid=tune(new DataView(original.buffer.slice(0)),p),{plrp,magc,atkp,lvup}=grid;
    const commands=csvTable(null,p,"cmd",scenes).records;
    const party=csvTable(null,p,"prty",scenes).records.get("prty/"+c.party);
    check(party,"Unknown party movement row.");
    const settings=csvTable(null,p,"sstm",scenes).records.get("sstm/0");
    const maxMp=c.maxMp ?? plrp.field(String(c.player),"Mp"), maxHp=c.maxHp ?? plrp.field(String(c.player),"Hp");
    const start=c.mp ?? maxMp, duration=party.field("MpChargeTime");
    check(maxMp>0 && maxHp>0 && start<=maxMp,"Use positive maxima and start at or below max MP.");
    check(duration>=1 && duration<=Number.MAX_SAFE_INTEGER,"Check MpChargeTime for this party row.");
    const rate=1+copies(413)*settings.field("MpHaste")+copies(421)*settings.field("MpHastera")+copies(422)*settings.field("MpHastega");
    const rage=copies(412)*settings.field("DamageAspir");
    const berserk=copies(395)*settings.field("DriveBerserkAttack");
    let health,records;
    if (c.health) {
      const levelRow=playerLevelRow(plrp,lvup,c.player,c.health.level);
      const party=[{hp:c.health.hp ?? maxHp,maxHp,distance:0},...c.health.allies];
      check(party[0].hp<=maxHp,"Starting HP exceeds max HP.");
      health={levelRow,magic:lvup.field(levelRow,"Magic")+bonuses.magic,party};
    }
    const defense=c.defense && incomingPlan(grid,settings,loadout,health.levelRow,maxHp,c.defense);
    const window=c.window && windowPlan(scenes,p,atkp,defense,c.window,settings);
    if (c.events.some(e=>e.action==="recover")) window.recovery=recoveryPlan(scenes,p,c.health.form,!!copies(158));
    const boost=Math.min(3,copies(411)),leaf=!!copies(402);
    const hasItems=c.events.some(e=>Object.hasOwn(remedies,e.action));
    const timing=hasItems && itemTiming(scenes,p,c.health?.form);
    const consumables=hasItems && csvTable(null,p,"item",scenes).records;
    const conversion=hasItems ? settings.field("MpToMpDrive") : 0;
    function remedy(action) {
      const id=Number(action.slice(5)),row=consumables.get(action);
      check(row && scenes.get(system).get(action).itemType===0,"Missing recovery item "+id+".");
      const cmd=commands.get("cmd/"+row.field("Command"));
      check(cmd && cmd.field("Execute")===3 && cmd.field("Argument")===id,"Check the use command for "+remedies[action]+".");
      const value=row.field("Flag1"),party=!!(row.field("Flag0")&2);
      function amount(max) {
        if (value===255) return max;
        const n=max*value*(100+boost*settings.field("ItemUp"));
        check(Number.isSafeInteger(n),"Reduce ItemUp for precise recovery.");
        return Math.max(1,Math.ceil(n/10000));
      }
      const restoresMp=[3,4,6,7].includes(id);
      return {id,name:remedies[action],value,party,
        hp:health && ![3,6].includes(id) ? health.party.map((a,i)=>!i || party ? amount(a.maxHp) : 0) : null,
        mp:restoresMp ? amount(maxMp) : 0,
        allyMp:restoresMp && party && c.health ? c.health.allies.map(a=>a.maxMp ? amount(a.maxMp) : null) : null};
    }
    function spell(action,casting) {
      const row=String(action),cmd=spellCommand(commands,magc,row);
      const rule={command:magc.field(row,"Command"),cost:cmd.field("Cost")};
      if (health && casting && magc.field(row,"Id")===3) {
        const level=magc.field(row,"Level");
        check(level>=1 && level<=3,"Cure needs spell level 1, 2 or 3.");
        const slot=cureForms.indexOf(c.health.form)*10+(level-1)*2;
        records ??= csvTable(null,p,"magi",scenes).records;
        rule.cure=cureTargets(atkp,records,slot,health.magic,health.party);
      }
      return rule;
    }
    return {c,items,maxHp,maxMp,start,duration,rate,rage,berserk,health,boost,leaf,timing,conversion,remedy,spell,defense,window};
  }
  function runMp(original,scenes,p,input) {
    return simulateMp(mpPlan(original,scenes,p,input));
  }
  function simulateMp({c,items,maxHp,maxMp,start,duration,rate,rage,berserk,health,boost,leaf,timing,conversion,remedy,spell,defense,window}) {
    const failed=[],steps=[],hp=health?.party.map(a=>a.hp);
    let mp=start,charge=0,last=0,leafUntil=0;
    const pending=[],stock=c.stock?.slice(),allyMp=c.health?.allies.map(a=>a.mp ?? null);
    let started,unspent;
    function busy(frame) {
      if (frame<window?.free) return true;
      if (started===undefined) return false;
      const f=frame-started;
      return f<timing.length && (f<timing.free || f>=timing.end);
    }
    function startItem(action,frame) {
      const rule=remedy(action),{id,name,value,party}=rule;
      const result={id,name,value,party,spend:null,effect:null,outcome:"used"};
      if (hp?.[0]===0) result.outcome="KO";
      else if (busy(frame)) result.outcome="busy";
      else if (stock && !stock.includes(id)) result.outcome="empty";
      else {
        interrupt();
        started=frame;
        unspent=result;
        result.spend=frame+timing.use;
        result.effect=result.spend+30;
        pending.push({item:result,rule});
      }
      return result;
    }
    function interrupt() {
      started=undefined;
      if (!unspent) return;
      pending.pop();
      unspent.spend=unspent.effect=null;
      unspent.outcome="cancelled";
      unspent=undefined;
    }
    function resolve({item,rule}) {
      if (hp?.[0]===0) {
        item.outcome="KO";
        item.effect=null;
        return;
      }
      if (rule.hp) {
        item.hp=health.party.map(({maxHp},j)=>{
          const gain=Math.min(maxHp-hp[j],rule.hp[j]);
          hp[j]+=gain;
          return gain;
        });
      }
      if (rule.mp) {
        const gain=rule.mp,before=mp;
        if (charge) {
          item.cut=Math.min(charge,gain*conversion);
          charge-=item.cut;
          if (charge<=1e-6) {charge=0;mp=maxMp;}
        } else mp=Math.min(maxMp,mp+gain);
        item.mp=mp-before;
        if (rule.allyMp) item.allyMp=allyMp.map((value,j)=>{
          if (value===null) return null;
          const max=c.health.allies[j].maxMp,add=Math.min(max-value,rule.allyMp[j]);
          allyMp[j]+=add;
          return add;
        });
      }
    }
    function advance(frame,paused) {
      if (unspent && frame>=unspent.spend) {
        if (stock) stock.splice(stock.indexOf(unspent.id),1);
        unspent=undefined;
      }
      if (charge && !paused) {
        charge-=(frame-last)*rate;
        if (charge<=1e-6) {charge=0;mp=maxMp;}
      }
      last=frame;
    }
    function lose(damage) {
      if (damage) interrupt();
      if (health) hp[0]-=damage;
      if (!charge) mp=Math.min(maxMp,mp+Math.floor(damage*rage/maxHp+1e-9));
    }
    function settle(frame,paused) {
      // Apply due recovery before this frame's command, even during a recharge pause.
      while (pending.length && pending[0].item.effect<=frame) {
        advance(pending[0].item.effect,paused);
        resolve(pending.shift());
      }
      advance(frame,paused);
    }
    let connected=false;
    const immune=frame=>window?.recoveredAt!==undefined && inRange(window.recovery.immune,frame-window.recoveredAt);
    function strike(attack,frame,pattern) {
      if (immune(frame)) {
        connected=false;
        return {hits:[],result:"Aerial Recovery"};
      }
      const group=receive(defense,attack,frame<leafUntil ? 0 : hp[0],connected,pattern);
      connected=group.connected;
      const result=frame<leafUntil ? "Leaf Bracer" : !hp[0] ? "KO" : group.hits.every(h=>h.blocked) ? "Guard" : "attack";
      for (const hit of group.hits) lose(hit.lost);
      return {hits:group.hits,result};
    }
    const contactsBefore=window ? traceWindow(window,(contact,hit,paused)=>{
      const {frame,guard,linked}=contact;
      if (frame>last) settle(frame,paused);
      const {hits,result}=strike({guard,linked},frame,[hit]);
      Object.assign(contact,{result,hit:hits[0],hp:hp[0],mp});
    }) : ()=>{};
    for (const {frame,action,attack,paused,lost,expect,expectHp,dx=0,dz=0} of c.events) {
      contactsBefore(frame,paused);
      settle(frame,paused);
      const before=mp;
      let command=null,cost=null,result=action,cure,item,hits;
      if (!attack && action!=="wait") connected=false;
      let jump;
      if (action==="recover") {
        jump={frame};
        result=hp[0] ? recoverJump(window,jump,dx,dz) : "KO";
      } else if (Object.hasOwn(remedies,action)) {
        item=startItem(action,frame);
        result=item.name;
      } else if (action==="fill") {
        charge=0;
        mp=maxMp;
      } else if (attack) {
        ({hits,result}=strike(attack,frame));
      } else if (action==="hit") {
        check(health || lost<=maxHp,"HP lost exceeds max HP.");
        if (immune(frame)) result="Aerial Recovery";
        else if (frame<leafUntil) result="Leaf Bracer";
        else lose(health ? Math.min(hp[0],lost) : lost);
      } else if (action!=="wait") {
        const blocked=charge || hp?.[0]===0 || busy(frame);
        ({command,cost,cure}=spell(action,!blocked));
        if (blocked) result="blocked";
        else if (cost===255 || cost>mp) {
          result="charge";
          mp=0;
          charge=duration;
        } else {
          result="cast";
          mp-=cost;
        }
        if (result!=="blocked") interrupt();
        if (cure) {
          cure.targets.forEach((target,j)=>{
            target.gain=target.reached ? Math.min(health.party[j].maxHp-hp[j],target.amount) : 0;
            hp[j]+=target.gain;
          });
          if (leaf) leafUntil=frame+60;
        }
      }
      contactsBefore(frame+1,paused);
      const left=Math.max(0,Math.ceil((charge-1e-6)/rate));
      const matches=expect===null && !expectHp ? null : (expect===null || expect[0]===mp && expect[1]===left) &&
        (!expectHp || expectHp.every((n,j)=>n===hp[j]));
      steps.push({frame,action,command,cost,result,before,mp,left,...(jump?.free!==undefined ? {jump} : {}),berserk:charge ? berserk : 0,matches,
        ...(hits ? {hits} : {}),...(item ? {item} : {}),...(allyMp?.some(v=>v!==null) ? {allyMp:[...allyMp]} : {}),
        ...(health ? {hp:[...hp],leaf:Math.max(0,leafUntil-frame),cure} : {})});
    }
    contactsBefore(Infinity,false);
    if (c.window?.expectFrames) {
      window.matches=JSON.stringify(c.window.expectFrames)===JSON.stringify(window.contacts.map(h=>h.frame));
      if (!window.matches) failed.push("window");
    }
    for (const entry of pending) {
      advance(entry.item.effect,false);
      resolve(entry);
    }
    for (const [i,s] of steps.entries()) {
      const {expectItem:expected,expectAllyMp,expectResult}=c.events[i];
      if (expectResult) s.matches=s.matches!==false && s.result===expectResult;
      if (expectAllyMp) s.matches=s.matches!==false && expectAllyMp.every((n,j)=>s.allyMp[j]===n);
      if (expected) {
        const {outcome,spend,effect}=s.item;
        s.matches=s.matches!==false && [outcome,spend,effect].every((v,j)=>v===expected[j]);
      }
      if (s.matches===false) failed.push(i+1);
    }
    return {items,maxHp,maxMp,start,duration,rate,rage,steps,failed,...(health ? {health} : {}),
      ...(window ? {window} : {}),...(defense ? {defense:defense.info} : {}),...(timing ? {timing,boost,stock} : {})};
  }
  function reactionLua(p,r,literal) {
    return `
local function inRange(ranges, age)
    for _, span in ipairs(ranges) do if age >= span[1] and age < span[2] then return true end end
    return false
end
local function immune(state, frame)
    return state.recoveredAt and inRange(${literal(r?.immune)}, frame - state.recoveredAt)
end
local function react(state, hit, x, y, z, impulse)
    local frame, kind, power, outward = hit.frame, impulse[1], impulse[2], impulse[3]
    local at, track = frame - first + 1, state.travel
    local distance, dx, dz = math.sqrt(x*x + z*z), 0, 1
    if distance >= 0.001 then dx, dz = x / distance, z / distance end
    local gravity = 0.40816328
    local jump = kind == "Recover"
    local height, age = jump and power or 50, 0
    local apex = math.sqrt(2 * height / gravity)
    local launch, air, push = kind == "Launch", jump or kind == "Flinch" and y > 0, kind == "Push"
    local speed = (jump or launch) and outward or power * (air and ${p.HitBackToJump} or 0.1)
    local v, up, d, initial = speed, power, 0, math.max(0, y)
    y = initial
    if not push then for j = #track, at + 1, -1 do track[j] = nil end end
    local free = push and state.free or frame + (jump and ${r?.free ?? 0} or air and 36 or 50)
    local prior, tail = #track, track[#track]
    for t = 2, 2048, 2 do
        local old, high = d, y
        if launch then
            local min = math.abs(speed) * ${p.BlowMinXZ}
            v = v >= 0 and math.max(v * ${p.BlowBrakeXZ}, min) or math.min(v * ${p.BlowBrakeXZ}, -min)
            up = math.max(-${p.FallMax}, (up > 0 and up * ${p.BlowBrakeUp} or up) - gravity)
            d, y = d + 2*v, math.max(0, y + 2*up)
        elseif air then
            if not jump or t > 2 then v = v * 0.95 end
            d = d + 2*v
            if jump and inRange(${literal(r?.hold)}, t - 2) then
                initial, age, height, apex = y, 0, 0, 0
            else
                age = age + 2
                local h = age >= apex and height - gravity * (age - apex)^2 / 2 or
                    height * math.sin(math.sin(age / apex * math.pi / 2) * math.pi / 2)
                y = math.max(0, y - 2 * ${p.FallMax}, initial + h)
            end
        else
            for j = 1, 2 do
                if math.abs(v) >= 1 then d, v = d + v, v * 0.9 end
            end
        end
        for j = t - 1, t do
            local delta = j == t and d or (old + d) / 2
            local base = push and (at + j <= prior and track[at+j] or tail) or track[at]
            local height = push and base[2] or nil
            if launch or air then height = j == t and y or (high + y) / 2 end
            track[at+j] = {base[1] + delta * dx, height, base[3] + delta * dz}
        end
        if (launch or air) and y == 0 or not (launch or air) and math.abs(v) < 1 and at + t >= prior then
            state.free = launch and frame + t + 40 or free
            hit.reaction, hit.free, hit.distance = air and not jump and "Air flinch" or kind, state.free, d
            if launch or air then hit.land = frame + t end
            if not push then state.launch, state.recoveredAt = launch and hit or nil, nil end
            return
        end
    end
    error("Reaction exceeds 2048 frames. Check height, launch speeds and FallMax.")
end
${r ? `local function recoverJump(state, frame, dx, dz)
    local launch = state.launch
    if not ${r.enabled} then return "off" end
    if not launch or frame >= launch.land then return "mode" end
    if frame - launch.frame < ${r.after} then return "early" end
    local _, y = state:position(frame)
    local len = math.sqrt(dx*dx + dz*dz)
    if len > 0 then dx, dz = dx / len, dz / len end
    local step = {frame = frame}
    launch.jump = step
    react(state, step, dx, y, dz, {"Recover", ${r.height}, len > 0 and ${r.speed} or 0})
    state.recoveredAt = frame
    return "recovered", step
end` : ""}
`;
  }
  const shapeData=shapes=>shapes.map(s=>[s.id,s.r,s.h,s.at,s.track]);
  function windowLua(w,literal,expected) {
    const ranges=(w.ranges || [w]).map(r=>{
      const shapes=shapeData(r.shapes);
      const strikes=r.pattern.map(h=>[h.sub,h.type,h.scaled,h.interval,...(w.physics ? [h.impulse] : [])]);
      return `    {first=${r.start}, stop=${r.end}, row=${literal(r.row)}, id=${r.id}, group=${r.hitGroup},
     shapes=${literal(shapes)}, strikes=${literal(strikes)}},`;
    });
    const keys=w.keys.map(k=>`    {frame = ${k.frame}, x = ${k.x}, y = ${k.y}, z = ${k.z}, guard = ${k.guard}, dodge = ${k.dodge}},`);
    return `
local first, windowEnd = ${w.start}, ${w.end}
local ranges = {
${ranges.join("\n")}
}
local expected = ${literal(expected ?? w.contacts.map(h=>h.frame))}
local path = {
${keys.join("\n")}
}

${w.physics ? reactionLua(w.physics,w.recovery,literal) : ""}-- The target's feet in the attacker's local frame (left, up, forward).
local function tracer(keys, state, apply)
    if keys == nil then keys = path end
    assert(type(keys) == "table" and #keys > 0 and #keys <= 64, "Expected 1 to 64 positions")
    local prev = -1
    for i = 1, #keys do
        local k = keys[i]
        assert(type(k) == "table" and whole(k.frame, 999999) and k.frame > prev and (i > 1 or k.frame == 0), "Invalid target frame")
        prev = k.frame
        for _, axis in ipairs({"x", "y", "z"}) do
            local n = k[axis]
            assert(n == nil or type(n) == "number" and math.abs(n) <= 100000, "Invalid target coordinate")
        end
        for _, flag in ipairs({"guard", "dodge"}) do
            assert(k[flag] == nil or type(k[flag]) == "boolean", "Invalid target flag")
        end
    end
    local out, refused, nextHit, slots = {}, {}, {}, {}
    state.contacts, state.refused = out, refused
${w.physics ? "    state.travel, state.free = {}, 0\n" : ""}    local group, count, safe = nil, 0, 0
    local function mark(k, delay, frame)
        nextHit[k] = windowEnd
        if delay == 0 then return end
        for j = 1, 4 do
            if not slots[j] or slots[j][1] == k or slots[j][2] <= frame then
                slots[j] = {k, frame + delay}
                nextHit[k] = frame + delay
                break
            end
        end
    end
    function state:position(frame)
        assert(whole(frame, 9007199254740991), "Expected a nonnegative whole frame")
        local i = 1
        while keys[i + 1] and keys[i + 1].frame <= frame do i = i + 1 end
        local a, b = keys[i], keys[i + 1]
        local function position(axis)
            local v = a[axis] or 0
            if not b then return v end
            return v + ((b[axis] or 0) - v) * (frame - a.frame) / (b.frame - a.frame)
        end
        local x, y, z = position("x"), position("y"), position("z")
${w.physics ? `        local j, track = frame - first + 1, self.travel
        local offset = j > 0 and (track[j] or track[#track])
        if offset then
            x, z = x + offset[1], z + offset[3]
            if track[j] and offset[2] then y = offset[2] end
        end
        local locked = j > 0 and frame < (track[j] and track[j][4] or self.free)
        return x, y, z, not locked and a.guard == true, not locked and a.dodge == true, locked
` : "        return x, y, z, a.guard == true, a.dodge == true\n"}    end
    local cursor = first
    return function(limit, paused)
      while cursor < limit and cursor < windowEnd do
        local frame = cursor
        cursor = cursor + 1
${w.physics ? `        if state.recoveredAt == frame then safe = frame + 30 end
        local track, j = state.travel, frame - first + 1
        if not track[j] then
            local last = track[j-1]
            track[j] = {last and last[1] or 0, nil, last and last[3] or 0}
        end
        track[j][4] = state.free
` : ""}        local x, y, z, guard, dodge = state:position(frame)
        if not dodge then
            local landed, before = {}, #refused
            for k, r in ipairs(ranges) do
                if frame >= (nextHit[k] or r.first) and frame < r.stop then
                    for _, s in ipairs(r.shapes) do
                        local p = s[4] or s[5][frame - r.first + 1]
                        local dx, dz = p[1] - x, p[3] - z
                        local dy = math.max(0, y - p[2], p[2] - y - 170)
                        if (dx * dx + dz * dz) / (s[2] + 30)^2 + dy * dy / (s[3] + 30)^2 <= 1 then
                            local allowed = group == r.group or r.group == 255 or frame >= safe
                            if allowed then
                                count = group == r.group and count + 1 or 0
                                group, safe = r.group, frame + 30
                            end
                            local j = math.min(#r.strikes, count + 1)
                            local hit = {frame = frame, shape = s[1], guard = guard,
                                range = k, row = r.row, id = r.id, index = j, linked = count > 0}
                            if allowed then
                                out[#out + 1] = hit
                                landed[#landed + 1] = hit
                            else
                                hit.untilFrame = safe
                                refused[#refused + 1] = hit
                                mark(k, r.strikes[j][4], frame)
                            end
                            break
                        end
                    end
                end
            end
            local reaction, impulse
            for _, h in ipairs(landed) do
                local strike = ranges[h.range].strikes[h.index]
                mark(h.range, strike[4], frame)
                if apply then apply(h, strike, paused) end
${w.physics ? `                local moved = not apply and not (guard and strike[2] == 0) or h.hit and not h.hit.blocked and h.hp > 0
                if strike[5] and moved then reaction, impulse = h, strike[5] end
` : ""}            end
${w.physics ? `            if reaction then react(state, reaction, x, y, z, impulse) end
            if #landed > 0 and state.free > frame and not state.recoveredAt then
                safe = state.free + 30
                for j = before + 1, #refused do refused[j].untilFrame = safe end
            end
` : ""}        end
      end
    end
end

function MP.trace(keys)
    local state = {}
    local advance = tracer(keys, state)
    advance(windowEnd)
    return state.contacts, state.refused${w.physics ? ", state" : ""}
end
`;
  }
  // Only numbers, booleans and fixed action/outcome names go into the module.
  function literal(n) {
    if (Array.isArray(n)) return "{"+n.map(literal).join(", ")+"}";
    if (n==null) return "false";
    if (typeof n==="string") {
      check(/^[A-Za-z0-9 /-]+$/.test(n),"Invalid Lua action or outcome.");
      return JSON.stringify(n);
    }
    check(typeof n==="boolean" || Number.isFinite(n),"Check settings before Lua export.");
    return String(n);
  }
  function mpLua(original,scenes,p,input) {
    const plan=mpPlan(original,scenes,p,input);
    const {c,maxHp,maxMp,start,duration,rate,rage,berserk,health,leaf,timing,conversion,defense,window}=plan;
    if (window) check((window.ranges || [window]).every(w=>w.pattern.every(h=>Number.isSafeInteger(h.scaled*defense.info.ratio))),
      "Damage Control exceeds the precise calculation range.");
    const {steps}=simulateMp(plan);
    const party=health?.party ?? [];
    const rules=[];
    for (const action of new Set(steps.map(s=>s.action))) {
      if (typeof action==="number") {
        const {command,cost,cure}=plan.spell(action,true);
        const gains=cure?.targets.map(t=>t.amount);
        rules.push(`    [${action}] = {command = ${command}, cost = ${cost}, heal = ${literal(gains)}, radius = ${literal(cure?.radius)}},`);
      } else if (Object.hasOwn(remedies,action)) {
        const {id,name,hp,mp,allyMp}=plan.remedy(action);
        rules.push(`    [${literal(action)}] = {id = ${id}, name = ${literal(name)}, hp = ${literal(hp)}, mp = ${literal(mp)}, ally = ${literal(allyMp)}},`);
      }
    }
    const attacks=new Map();
    const events=steps.map((s,i)=>{
      const {frame,action,attack,lost,paused,expect,expectHp,expectAllyMp,expectItem}=c.events[i];
      if (attack && attack.count>(attacks.get(attack.id)?.length ?? 0)) {
        attacks.set(attack.id,defense.pattern(attack).map(h=>{
          check(Number.isSafeInteger(h.scaled*defense.info.ratio),"Damage Control exceeds the precise calculation range.");
          return [h.sub,h.type,h.scaled];
        }));
      }
      const item=s.item && [s.item.outcome,s.item.spend,s.item.effect];
      return "    "+literal([frame,action,lost,paused,expect ?? [s.mp,s.left],expectHp ?? s.hp,
        expectAllyMp ?? s.allyMp,expectItem ?? item,c.events[i].expectResult ?? s.result,s.berserk,s.leaf,
        attack && [attack.id,attack.count,attack.guard,attack.linked],...(action==="recover" ? [c.events[i].dx ?? 0,c.events[i].dz ?? 0] : [])])+",";
    });
    return `-- KHDMC Combat Tools | local MP = dofile("mp.lua")
-- local actor = MP.new()
-- local state = actor:step(0, "hit", {lost = 5})
local MP = {}
local maxMp, maxHp, duration = ${maxMp}, ${maxHp}, ${duration}
local rate, rage, berserk, conversion = ${[rate,rage,berserk,conversion].map(literal).join(", ")}
local limits = ${literal(party.map(a=>a.maxHp))}
local allyLimits = ${literal(c.health?.allies.map(a=>a.maxMp))}
local distances = ${literal(c.health?.allies.map(a=>a.distance))}
local use, free, stop, length = ${timing ? [timing.use,timing.free,timing.end,timing.length].map(literal).join(", ") : "0, 0, 0, 0"}
local actions = {
${rules.join("\n")}
}
-- Attack ID maps to successive hits with SubId, guard type and damage before Damage Control.
local attacks = {
${[...attacks].map(([id,hits])=>"    ["+id+"] = "+literal(hits)+",").join("\n")}
}
local threshold, ratio = ${literal(defense?.info.threshold)}, ${literal(defense?.info.ratio)}
local second, once = ${!!defense?.second}, ${!!defense?.once}
local events = {
${events.join("\n")}
}
local function copy(t)
    if not t then return nil end
    local out = {}
    for i, v in ipairs(t) do out[i] = v end
    return out
end
local function whole(n, high)
    return type(n) == "number" and n >= 0 and n <= high and n % 1 == 0
end
local function recover(values, caps, gains, radius, positions)
    if not gains then return end
    for i, n in ipairs(gains) do
        if n and (not radius or i == 1 or positions[i - 1] < radius) then
            values[i] = math.min(caps[i], values[i] + n)
        end
    end
end

${window ? windowLua(window,literal,c.window.expectFrames) : ""}function MP.new(start${window ? ", keys" : ""})
    if start == nil then start = ${start} end
    assert(whole(start, maxMp), "Invalid initial MP")
    local hp = ${literal(health?.party.map(a=>a.hp))}
    local allies = ${literal(c.health?.allies.some(a=>a.maxMp) ? c.health.allies.map(a=>a.mp) : null)}
    local stock = ${literal(c.stock)}
    local mp, charge, last, shield = start, 0, -1, 0
    local actor, pending, started, unspent = {}, {}
    local function interrupt()
        started = nil
        if unspent then
            local item = table.remove(pending).item
            item.outcome, item.spend, item.effect = "cancelled", nil, nil
            unspent = nil
        end
    end
    local connected = false
    local function lose(damage)
        if damage > 0 then interrupt() end
        if hp then hp[1] = hp[1] - damage end
        if charge == 0 then mp = math.min(maxMp, mp + math.floor(damage * rage / maxHp + 1e-9)) end
    end
    local function receive(pattern, count, guard, linked)
        connected = linked and connected
        local hits, result = {}, "Guard"
        for i = 1, count do
            if hp[1] == 0 then break end
            local sub, kind, amount = pattern[i][1], pattern[i][2], pattern[i][3]
            local before, saved = hp[1]
            local blocked = guard and kind == 0
            if blocked then amount = 0 else result = "attack" end
            local control = amount > 0 and before <= threshold
            local damage = control and math.ceil(amount * ratio / 100) or amount
            if damage >= before then
                if second and before > 1 then saved = "Second Chance"
                elseif once and connected then saved = "Once More" end
            end
            lose(saved and before - 1 or math.min(before, damage))
            hits[i] = {sub = sub, blocked = blocked, before = before, scaled = amount, control = control,
                damage = damage, saved = saved, lost = before - hp[1], remaining = hp[1]}
            connected = amount > 0
        end
        return hits, result
    end
    local function reduce(amount)
        charge = charge - amount
        if charge <= 1e-6 then charge, mp = 0, maxMp end
    end
    local function advance(frame, paused)
        if unspent and unspent.spend <= frame then
            if stock then table.remove(stock, unspent.slot) end
            unspent = nil
        end
        if charge > 0 and not paused then reduce((frame - last) * rate) end
        last = frame
    end
    local function settle(frame, paused)
        while pending[1] and pending[1].effect <= frame do
            local entry = table.remove(pending, 1)
            advance(entry.effect, paused)
            local rule = entry.rule
            if hp and hp[1] == 0 then
                entry.item.outcome, entry.item.effect = "KO", nil
            else
                recover(hp, limits, rule.hp)
                recover(allies, allyLimits, rule.ally)
                if rule.mp > 0 then
                    if charge > 0 then reduce(rule.mp * conversion)
                    else mp = math.min(maxMp, mp + rule.mp) end
                end
            end
        end
        advance(frame, paused)
    end

${window ? `    local contactsBefore = tracer(keys, actor, function(c, strike, paused)
        if c.frame > last then settle(c.frame, paused) end
${window.recovery ? `        if immune(actor, c.frame) then
            c.result, connected = "Aerial Recovery", false
        else` : "        "}if c.frame < shield or hp[1] == 0 then
            c.result, connected = hp[1] == 0 and "KO" or "Leaf Bracer", false
        else
            local hits
            hits, c.result = receive({strike}, 1, c.guard, c.linked)
            c.hit = hits[1]
        end
        c.hp, c.mp = hp[1], mp
    end)
` : ""}    function actor:step(frame, action, opts)
        assert(whole(frame, 9007199254740991 - use - 30) and frame > last, "Expected an increasing whole frame")
        local rule = actions[action]
        assert(rule or action == "attack" or action == "hit" or action == "fill" or action == "wait"${window?.recovery ? ' or action == "recover"' : ""}, "Action missing from MP export")
        if opts == nil then opts = {} end
        assert(type(opts) == "table", "Expected hit or pause options")
${window?.recovery ? `        local jump, dx, dz = nil, opts.dx, opts.dz
        if dx == nil then dx = 0 end
        if dz == nil then dz = 0 end
        assert(type(dx) == "number" and math.abs(dx) <= 1 and type(dz) == "number" and math.abs(dz) <= 1, "Invalid stick axes")
` : ""}        local lost, paused = opts.lost, opts.paused
        if lost == nil then lost = 0 end
        assert(whole(lost, hp and 65535 or maxHp) and (action == "hit" or lost == 0), "Invalid HP lost")
        assert(paused == nil or type(paused) == "boolean" and (not paused or last >= 0), "Invalid pause")
        local pattern, count
        if action == "attack" then
            pattern, count = attacks[opts.id], opts.count
            if count == nil then count = 1 end
            assert(pattern and whole(count, #pattern) and count >= 1, "Attack ID or hit count missing from export")
            assert(opts.guard == nil or type(opts.guard) == "boolean", "Invalid Guard")
            assert(opts.linked == nil or type(opts.linked) == "boolean" and (not opts.linked or last >= 0), "Invalid Link")
        end
        local positions = opts.distances
        if positions ~= nil then
            assert(rule and rule.heal and type(positions) == "table" and #positions == #distances, "Expected one distance per ally for Cure")
            for i = 1, #distances do
                local n = positions[i]
                assert(type(n) == "number" and n >= 0 and n <= 100000, "Invalid ally distance")
            end
        end
${window ? "        contactsBefore(frame, paused)\n" : ""}        settle(frame, paused)
        local before, result, item, hits = mp, action
        if not pattern and action ~= "wait" then connected = false end
        local dead = hp and hp[1] == 0
        local age = started and frame - started
        local busy = ${window?.physics ? "frame < actor.free or " : ""}age and age < length and (age < free or age >= stop)
${window?.recovery ? `        if action == "recover" then
            if dead then result = "KO" else result, jump = recoverJump(actor, frame, dx, dz) end
        elseif (pattern or action == "hit") and immune(actor, frame) then
            result, connected = "Aerial Recovery", false
            if pattern then hits = {} end
        else` : "        "}if action == "fill" then
            charge, mp = 0, maxMp
        elseif pattern then
            if frame < shield or dead then
                hits, result, connected = {}, dead and "KO" or "Leaf Bracer", false
            else
                hits, result = receive(pattern, count, opts.guard == true, opts.linked == true)
            end
        elseif action == "hit" then
            if frame < shield then result = "Leaf Bracer"
            else lose(hp and math.min(hp[1], lost) or lost) end
        elseif rule and rule.id then
            local slot
            if stock then
                for i, id in ipairs(stock) do if id == rule.id then slot = i break end end
            end
            result = rule.name
            item = {id = rule.id, name = result}
            if dead then item.outcome = "KO"
            elseif busy then item.outcome = "busy"
            elseif stock and not slot then item.outcome = "empty"
            else
                interrupt()
                started = frame
                item.outcome, item.spend, item.effect = "used", frame + use, frame + use + 30
                unspent = {slot = slot, item = item, rule = rule, spend = item.spend, effect = item.effect}
                pending[#pending + 1] = unspent
            end
        elseif rule then
            if charge > 0 or dead or busy then result = "blocked"
            else
                interrupt()
                if rule.cost == 255 or rule.cost > mp then result, mp, charge = "charge", 0, duration
                else result, mp = "cast", mp - rule.cost end
                if rule.heal then
                    recover(hp, limits, rule.heal, rule.radius, positions or distances)
                    if ${leaf} then shield = frame + 60 end
                end
            end
        end
${window ? "        contactsBefore(frame + 1, paused)\n" : ""}        return {frame = frame, action = action, result = result, before = before, mp = mp,
            left = math.max(0, math.ceil((charge - 1e-6) / rate)), charging = charge > 0,
            berserk = charge > 0 and berserk or 0,
            hp = copy(hp), allyMp = copy(allies), leaf = hp and math.max(0, shield - frame) or nil,
            stock = copy(stock), item = item, hits = hits, ${window?.recovery ? "jump = jump, " : ""}command = rule and rule.command, cost = rule and rule.cost}
    end
    return actor
end

local function matches(values, expected)
    if not expected then return true end
    for i, n in ipairs(expected) do if (values[i] or false) ~= n then return false end end
    return true
end
function MP.replay()
    local actor = MP.new()
    local rows, failed = {}, {}
    for i, e in ipairs(events) do
        local opts, attack = {lost = e[3], paused = e[4]}, e[12]
        if attack then opts.id, opts.count, opts.guard, opts.linked = attack[1], attack[2], attack[3], attack[4] end
${window?.recovery ? "        opts.dx, opts.dz = e[13], e[14]\n" : ""}        rows[i] = actor:step(e[1], e[2], opts)
    end
    -- A later hit may cancel an item or knock out its user before recovery.
    actor:step(${window ? "math.max(windowEnd, events[#events][1] + use + 30)" : "events[#events][1] + use + 30"}, "wait")
    for i, row in ipairs(rows) do
        local e, item = events[i], row.item
        row.matches = matches({row.mp, row.left}, e[5]) and matches(row.hp, e[6]) and
            matches(row.allyMp, e[7]) and (not item or matches({item.outcome, item.spend, item.effect}, e[8])) and
            row.result == e[9] and row.berserk == e[10] and (row.leaf or false) == e[11]
        if not row.matches then failed[#failed + 1] = i end
    end
${window ? `    local ok = #actor.contacts == #expected
    for i, h in ipairs(actor.contacts) do if h.frame ~= expected[i] then ok = false end end
    if not ok then failed[#failed + 1] = "window" end
    return rows, failed, actor.contacts, actor.refused${window.physics ? ", actor" : ""}` : "    return rows, failed"}
end
return MP
`;
  }
  const taken={Beginner:50,Standard:100,Proud:200,Critical:400};
  const between=(n,min,max)=>Number.isInteger(n) && n>=min && n<=max;
  function checkDefense(c) {
    check(between(c.enemyLevel,1,99),"Choose an enemy level from 1 to 99.");
    check(typeof c.difficulty==="string" && Object.hasOwn(taken,c.difficulty),"Unknown damage difficulty.");
    check(Array.isArray(c.armor) && c.armor.length<=4 && c.armor.every(n=>between(n,0,65535)),
      "Enter up to four armor stat IDs in slot order.");
  }
  function attackStep(a,i,expect=false) {
    const step=options(a,{id:null,count:1,guard:false,linked:false,...(expect ? {expect:null} : {})});
    check(between(step.id,0,65535) && between(step.count,1,32),
      "Attack "+(i+1)+" needs an ID and 1 to 32 hits.");
    check(typeof step.guard==="boolean" && typeof step.linked==="boolean" && (i || !step.linked),
      "Check Guard and Link. The first attack starts a new combo.");
    if (expect) check(step.expect===null || between(step.expect,0,65535),"Use expected HP from 0 to 65,535 or leave blank.");
    return step;
  }
  function incomingCase(input) {
    const c=options(input,{player:0,playerLevel:1,enemyLevel:1,difficulty:"Standard",maxHp:null,hp:null,
      armor:[],extraItems:[],attacks:[]});
    checkDefense(c);
    check(between(c.player,0,65535) && between(c.playerLevel,1,99),"Choose a player and level from 1 to 99.");
    check([c.hp,c.maxHp].every(n=>n===null || between(n,1,65535)),"Use positive HP up to 65,535 or leave blank.");
    check(Array.isArray(c.extraItems) && c.extraItems.length<=32 && c.extraItems.every(n=>between(n,1,32767)),
      "Enter up to 32 ability item IDs.");
    check(Array.isArray(c.attacks) && between(c.attacks.length,1,64),"Use 1 to 64 incoming attacks.");
    c.attacks=c.attacks.map((a,i)=>attackStep(a,i,true));
    return c;
  }
  function incomingMp(input) {
    const {player,playerLevel,enemyLevel,difficulty,maxHp,hp,armor,extraItems,attacks}=incomingCase(input);
    return mpCase({player,maxHp,health:{hp,level:playerLevel},defense:{enemyLevel,difficulty,armor},extraItems,
      events:attacks.map(({expect,...attack},i)=>({frame:i*40,action:"attack",attack,
        expectHp:expect===null ? undefined : [expect]}))});
  }
  function incomingPlan({lvpm,atkp,lvup},settings,{items,general,defense},levelRow,maxHp,c) {
    check(lvpm && atkp,"Missing enemy levels or attacks.");
    defense+=lvup.field(levelRow,"Defense");
    const threshold=Math.floor(maxHp*items.filter(id=>id===542).length*settings.field("DefenseMaster"));
    const ratio=settings.field("DefenseMasterRatio");
    const level=String(c.enemyLevel), strength=lvpm.field(level,"Strength"),
      cap=lvpm.field(level,"MaxStrength"), floor=lvpm.field(level,"MinStrength");
    const stat=Math.max(0,floor,Math.min(cap,strength-defense));
    const rows=new Map();
    for (const row of atkp.ids) {
      const id=atkp.field(row,"Id"), sub=atkp.field(row,"SubId");
      if (!rows.has(id)) rows.set(id,new Map());
      if (!rows.get(id).has(sub)) rows.get(id).set(sub,row);
    }
    // BossHits.rehit_sub uses the highest available SubId up to the hit index.
    function pattern({id,count}) {
      const variants=rows.get(id);
      check(variants?.has(0),"Attack "+id+" needs a SubId 0 row.");
      let row;
      return Array.from({length:count},(_,n)=>{
        row=variants.get(n) ?? row;
        const power=atkp.field(row,"Power"),type=atkp.field(row,"Type");
        check(type===0 || type===1,"Attack "+id+" needs type 0 or 1. Check row "+row+".");
        const base=Math.ceil(power*stat*general/10000),scaled=Math.ceil(base*taken[c.difficulty]/100);
        return {id,row,sub:atkp.field(row,"SubId"),type,power,base,scaled};
      });
    }
    const info={items,levelRow,maxHp,defense,general,threshold,ratio,strength,cap,floor,stat};
    return {info,pattern,second:items.includes(415),once:items.includes(416)};
  }
  function receive(plan,attack,hp,connected,pattern=plan.pattern(attack)) {
    const {threshold,ratio}=plan.info,hits=[];
    if (!attack.linked || !hp) connected=false;
    for (const hit of pattern) {
      if (!hp) break;
      const before=hp, blocked=attack.guard && hit.type===0;
      const base=blocked ? 0 : hit.base, scaled=blocked ? 0 : hit.scaled;
      const control=scaled>0 && hp<=threshold;
      check(!control || Number.isSafeInteger(scaled*ratio),"Damage Control exceeds the precise calculation range.");
      const damage=control ? Math.ceil(scaled*ratio/100) : scaled;
      let saved=null;
      if (damage>=hp) {
        if (hp>1 && plan.second) saved="Second Chance";
        else if (connected && plan.once) saved="Once More";
      }
      hp=saved ? 1 : Math.max(0,hp-damage);
      const {id,row,sub,type,power}=hit;
      hits.push({id,row,sub,type,power,blocked,before,base,scaled,control,damage,saved,lost:before-hp,remaining:hp});
      connected=base>0;
    }
    return {hits,hp,connected};
  }
  function runIncoming(original,scenes,p,input) {
    const c=incomingCase(input),loadout=equipped(original,scenes,p,{...c,gear:[]},c.armor);
    const grid=tune(new DataView(original.buffer.slice(0)),p),{plrp,lvup}=grid;
    const levelRow=playerLevelRow(plrp,lvup,c.player,c.playerLevel);
    const maxHp=c.maxHp ?? plrp.field(String(c.player),"Hp"), start=c.hp ?? maxHp;
    check(start>0 && start<=maxHp,"Starting HP must be positive and at most max HP.");
    const settings=csvTable(null,p,"sstm",scenes).records.get("sstm/0");
    const plan=incomingPlan(grid,settings,loadout,levelRow,maxHp,c);
    const hits=[],steps=[],failed=[];
    let hp=start,connected=false;
    for (const [index,step] of c.attacks.entries()) {
      const group=receive(plan,step,hp,connected);
      hp=group.hp;
      connected=group.connected;
      for (const hit of group.hits) hits.push({step:index+1,...hit});
      const matches=step.expect===null ? null : hp===step.expect;
      if (matches===false) failed.push(index+1);
      steps.push({remaining:hp,matches});
    }
    const {items,defense,general,threshold,ratio,strength,cap,floor,stat}=plan.info;
    return {items,levelRow,maxHp,start,defense,general,threshold,ratio,strength,cap,floor,stat,hits,steps,
      remaining:hp,ko:hp===0 ? hits.length : null,failed};
  }
  function damageBoosts(copies,settings) {
    const boost={};
    boost.ground=copies(390)*settings.field("ComboDamageUp");
    boost.air=copies(391)*settings.field("ComboDamageUp");
    boost.reaction=copies(392)*settings.field("ReactionDamageUp");
    boost.Fire=copies(408)*settings.field("ElementUp");
    boost.Ice=copies(409)*settings.field("ElementUp");
    boost.Thunder=copies(410)*settings.field("ElementUp");
    return boost;
  }
  function chainPlan(original,scenes,p,input) {
    const c=chainCase(input), records=scenes.get(chainMotion);
    check(records,"Open a folder with "+chainMotion+".");
    const {items,stats,bonuses,copies}=equipped(original,scenes,p,c);
    const limits={ground:Math.max(1,3+copies(162)-copies(394)),air:Math.max(1,3+copies(163)-copies(394)),
      finishers:1+copies(393),master:items.includes(539)};
    let boost={};
    if (c.charging || c.contact?.enemy?.boosts) {
      const settings=csvTable(null,p,"sstm",scenes).records.get("sstm/0");
      if (c.charging) {
        limits.berserk=copies(395)*settings.field("DriveBerserkAttack");
        bonuses.attack+=limits.berserk;
      }
      if (c.contact?.enemy?.boosts) boost=damageBoosts(copies,settings);
    }
    const grid=tune(new DataView(original.buffer.slice(0)),p);
    const groups=routeGroups(grid.ptya);
    const preview=c.contact && contactPreview(scenes,p,grid.atkp,c.contact);
    const clips=new Map(), bodies=new Map();
    function clip(slot) {
      if (clips.has(slot)) return clips.get(slot);
      const m=motionReport(chainMotion,records,p,String(slot));
      const windows=[];
      for (const {id,kind,type,fields:f} of m.triggers) {
        if (kind!=="range" || ![0,1,2,11,50].includes(type)) continue;
        const start=Math.max(0,f.Start), end=f.End===-1 ? m.length : Math.min(f.End,m.length);
        if (end>start) windows.push({id,type,start,end});
      }
      const result={slot,names:m.names,length:m.length,windows};
      if (preview) bodies.set(slot,m);
      clips.set(slot,result);
      return result;
    }
    const opening=c.landing ? recoverySettings(scenes,p,"Base") : null;
    const timing=c.contact?.breakout && breakoutTiming(scenes,p,c.contact.breakout);
    return {c,items,stats,bonuses,limits,boost,grid,groups,preview,clips,bodies,clip,opening,timing};
  }
  // Keep local pose tracks separate from saved chain results and timeline exports.
  function bladeTrace(original,scenes,p,input) {
    const plan=chainPlan(original,scenes,p,input),{c,preview}=plan;
    check(c.contact?.blade,"Choose a blade and a target path for frame inspection.");
    const result=simulateChain(plan),{windows,hits}=result.contact;
    const ranges=preview.tracks.map(({index,shapes})=>{
      const w=windows[index];
      return {index,shapes,start:w.start,end:w.stop};
    }).filter(r=>r.end>r.start);
    const byFrame=new Map();
    for (const h of hits) {
      if (!byFrame.has(h.frame)) byFrame.set(h.frame,[]);
      byFrame.get(h.frame).push(h);
    }
    function inspect(frame,active=ranges) {
      check(Number.isSafeInteger(frame) && frame>=0,"Choose a nonnegative whole frame.");
      const point=targetPoint(c.contact.keys,frame),landed=byFrame.get(frame) || [],samples=[];
      const press=c.presses.findLast(s=>s.frame<=frame);
      const enabled=!!press && press.touching!==false && frame>=c.contact.from && frame<(c.contact.until ?? Infinity);
      for (const {index,shapes,start,end} of active) {
        if (frame<start || frame>=end) continue;
        const {model,slot,attack,group}=windows[index];
        for (const s of shapes) {
          const center=s.at ?? s.track[frame-start];
          const inside=overlaps(center,point,s.r,s.h);
          const count=landed.filter(h=>h.window===index && h.shape===s.id).length;
          const sample={model,slot,attack,group,id:s.id,center,r:s.r,h:s.h,inside,count};
          if (!inside && scenes.get(model).get(s.id).shape===3 && overlaps(center,point,32767,32767)) {
            // Use the same inclusive test at the boundary as the actual simulation.
            let lo=s.r,hi=32767;
            while (hi-lo>1) {
              const mid=(hi+lo)>>1;
              if (overlaps(center,point,mid,mid)) hi=mid;
              else lo=mid;
            }
            sample.radius=hi;
          }
          samples.push(sample);
        }
      }
      const status=!samples.length ? "Outside window" : !enabled ? "Contact off" : landed.length ? "Hit" :
        samples.some(s=>s.inside) ? "Overlap without a new hit" : "Clear";
      let fit;
      if (status==="Clear") for (const s of samples)
        if (s.radius && (!fit || s.radius-s.r<fit.radius-fit.r)) fit=s;
      return {point,enabled,samples,status,fit};
    }
    function resize(frame) {
      const {fit}=inspect(frame);
      check(fit,"Choose an active miss with contact enabled and a sphere that can reach the target.");
      const {model:name,id,r,radius}=fit,base=scenes.get(name).get(id).field;
      const row={name,id,base},edits=new Map(p.edits.map(e=>[editKey(...e),e])),changes=[];
      setCell(edits,changes,id,row,"Radius",r,radius);
      const height=edits.get(editKey(name,id,"Height"))?.[3] ?? base("Height");
      if (height===r) setCell(edits,changes,id,row,"Height",height,radius);
      const next=finishEdits(p,scenes,edits,changes);
      const after=runChain(original,scenes,next.recipe,c).contact;
      return {...next,model:name,frame,hits:after.hits.map(h=>h.frame),power:after.power,damage:after.damage?.total};
    }
    function csv() {
      const rows=["Frame,Slot,Attack,Group,Model,Shape,X,Y,Z,Radius,Height,TargetX,TargetY,TargetZ,Enabled,Overlap,Hits,MinimumLargerRadius"];
      const lines=[];
      for (const range of ranges) {
        check(lines.length+range.shapes.length*(range.end-range.start)<=65536,"Shorten the chain to 65536 shape samples for CSV.");
        for (let f=range.start;f<range.end;f++) {
          const {point,enabled,samples}=inspect(f,[range]);
          for (const s of samples) lines.push([f,s.slot,s.attack,s.group,s.model,s.id,...s.center,s.r,s.h,
            point.x,point.y,point.z,+enabled,+s.inside,s.count,s.radius]);
        }
      }
      lines.sort((a,b)=>a[0]-b[0]);
      for (const line of lines) rows.push(line.join(","));
      return rows.join("\r\n")+"\r\n";
    }
    return {result,ranges,inspect,resize,csv};
  }
  function runChain(original,scenes,p,input) {
    return simulateChain(chainPlan(original,scenes,p,input));
  }
  function simulateChain({c,items,stats,bonuses,limits,boost,grid,groups,preview,clips,bodies,clip,opening,timing}) {
    const steps=[];
    let swing=0,finisher=0,air=c.air,active;
    if (c.block) active={frame:0,selected:{slot:168,motion:42},block:true};
    for (const {frame,hit:manual,distance,dy,expect,square,touching} of c.presses) {
      const connected=preview?.advance(frame,touching);
      const hit=c.contact?.link ? connected : manual;
      const local=active && frame-active.frame;
      const previous=active && clip(active.selected.slot);
      const running=previous && local<previous.length;
      const windows=running ? previous.windows.filter(w=>local>=w.start && local<w.end) : [];
      const combo=windows.some(w=>w.type===11), window=windows.some(w=>w.type===50);
      const free=!running || windows.some(w=>w.type<=2);
      const step={frame,local:running ? local : null,previous:running ? previous.slot : null,expect,selected:null};
      if (preview) step.connected=connected;
      const launch=opening && !active && frame<c.landing;
      const pick=command=>pickRoute(groups,{command,air:!!launch || air,swing:launch ? 1 : swing,finisher:launch ? 1 : finisher,
        window,noFinish:!!limits.berserk && !launch,limit:launch || air ? limits.air : limits.ground,
        current:running ? active.selected.motion : 0,abilities:[...stats],distance,dy,target:c.target,cos:c.cos});
      let picked;
      if (square) step.square=true;
      if (launch) {
        if (!square) step.gate="Launched";
        else if (frame<opening.after) step.gate="Too early";
        else {
          picked=pick("retaliate");
          if (picked.selected) {
            air=true;
            swing=finisher=1;
          } else step.gate=stats.has(101) ? "No retaliation route" : "Needs stat 101";
        }
      } else if (opening && !active && frame<c.landing+40) step.gate="Landing";
      else if (square) {
        // Square checks the current swing before counting the link. Combo Master cannot replace contact.
        if (!combo && !window) step.gate="Window closed";
        else {
          if (free) swing=finisher=1;
          picked=pick("square");
          if (!picked.selected) step.gate="No Square route";
          else if (!hit) step.gate="Miss";
          else if (window && finisher<limits.finishers) {swing++;finisher++;}
          else if (combo) swing++;
          else if (!free) step.gate="Finisher limit";
        }
      } else {
        let accepted=true;
        // A finisher link takes precedence over combo and free movement.
        if (window && (hit || limits.master) && finisher<limits.finishers) {
          swing++;finisher++;step.gate="Finisher";
        } else if (combo && (hit || limits.master)) {
          swing++;step.gate="Combo";
        } else if (free) {
          swing=finisher=1;
          step.gate=active && !active.block ? "Restart" : "Start";
        } else {
          accepted=false;
          step.gate=!combo && !window ? "Window closed" : !hit && !limits.master ? "Miss" : "Finisher limit";
        }
        if (accepted)
          picked=pick(active?.block && running ? "counter" : undefined);
      }
      if (picked) step.scenario=picked.scenario;
      if (picked && (!square || !step.gate)) {
        const selected=picked.selected;
        check(selected?.motion,"No playable route at frame "+frame+".");
        clip(selected.slot);
        step.selected=selected;
        if (square || selected.via==="Counterguard") step.gate=selected.via;
        if (square) step.swing=swing;
        active=step;
        const row=groups.find(g=>g.group===picked.group).rows.find(r=>r.row===selected.row);
        if (!air && row.fields.Jump>0) {air=true;swing=finisher=1;}
        preview?.start(frame,selected.slot,bodies.get(selected.slot),swing);
      }
      step.matches=expect===null ? null : expect===(step.selected?.motion ?? 0);
      steps.push(step);
    }
    const contact=preview?.finish();
    if (c.contact?.enemy) testDamage(grid,c.player,bonuses,c.contact.enemy,contact,limits,boost);
    if (timing) {
      const b=c.contact.breakout;
      contact.breakout=breakoutTrace(contact,b,timing);
      if (b.expectDamage!==undefined && contact.breakout.landed.damage!==b.expectDamage) contact.failed.push("landed");
      if (b.expect!==null && (contact.breakout.frame ?? 0)!==b.expect) contact.failed.push("breakout");
    }
    return {items,stats:[...stats],limits,...(opening ? {after:opening.after} : {}),clips:[...clips.values()],steps,
      ...(contact && {contact}),
      failed:steps.filter(s=>s.matches===false).map(s=>s.frame)};
  }
  function pressBounds(c,press) {
    check(between(press,1,c.presses.length),"Choose a press from 1 to "+c.presses.length+".");
    return {first:(c.presses[press-2]?.frame ?? -1)+1,last:(c.presses[press]?.frame ?? 1000000)-1};
  }
  function pressOutcome({steps,contact,failed},press) {
    const step=steps[press-1];
    return {gate:step.gate,motion:step.selected?.motion ?? 0,connected:step.connected,
      route:steps.map(s=>s.selected?.motion ?? 0),hits:contact?.hits.length,power:contact?.power,
      ...(contact?.breakout && {breakout:contact.breakout.frame,landed:contact.breakout.landed}),
      damage:contact?.damage?.total,ko:contact?.damage?.ko,failed:[...failed,...(contact?.failed ?? [])]};
  }
  function pressScan(original,scenes,p,input,press,from,to) {
    const c=chainCase(input),{first,last}=pressBounds(c,press);
    check(between(from,first,last) && between(to,from,last) && to-from<240,
      "Scan 1–240 consecutive frames within "+first+"–"+last+".");
    const plans=[blank(),p].map(recipe=>chainPlan(original,scenes,recipe,c));
    const rows=[];
    for (let frame=from;frame<=to;frame++) {
      const [before,after]=plans.map(plan=>{
        plan.c.presses[press-1].frame=frame;
        const preview=plan.preview && contactRun(plan.preview.sources,plan.c.contact,plan.grid.atkp);
        try {
          return pressOutcome(simulateChain({...plan,preview}),press);
        } catch(e) {throw Error("Frame "+frame+" · "+e.message);}
      });
      rows.push({frame,before,after});
    }
    return rows;
  }
  function pressCsv(rows) {
    const show=rows[0]?.after.breakout!==undefined;
    const fields=["Gate","Motion","Connected","Route","Hits","Power","Damage","KO",...(show ? ["Breakout","LandedHits","LandedPower","LandedDamage"] : []),"Failed"];
    const values=s=>[s.gate,s.motion,s.connected,s.route.join(" "),s.hits,s.power,s.damage,s.ko,...(show ? [s.breakout ?? 0,s.landed.hits,s.landed.power,s.landed.damage] : []),s.failed.join(" ")];
    const lines=[["Frame",...fields.map(k=>"Original"+k),...fields.map(k=>"Edited"+k)].join(",")];
    for (const {frame,before,after} of rows) lines.push([frame,...values(before),...values(after)].join(","));
    return lines.join("\r\n")+"\r\n";
  }
  // A reaction started on the last hit frame cannot cut this combo short.
  function breakoutRows({hits}) {
    const through=(hits.find(h=>h.remaining===0) ?? hits.at(-1))?.frame;
    const choices=new Map();
    for (const h of hits) {
      if (!h.revenge) continue;
      if (!choices.has(h.row) && h.frame<through)
        choices.set(h.row,{id:h.row,frame:h.frame,gain:h.revenge,uses:0});
      const choice=choices.get(h.row);
      if (choice) choice.uses++;
    }
    return [...choices.values()];
  }
  // RevengeDamage only feeds the meter. Search the hit trace, then replay the saved edit.
  function fitBreakout(original,scenes,p,input,row) {
    const c=chainCase(input),b=c.contact?.breakout;
    check(b,"Enable Test boss breakout first.");
    const run=runChain(original,scenes,p,c),{hits,damage,breakout}=run.contact;
    const ko=hits.findIndex(h=>h.remaining===0);
    const target=ko<0 ? hits.length : ko+1;
    check(breakout.landed.hits<target,"All hits through the last swing or KO already land before breakout.");
    const choices=breakoutRows(run.contact);
    const requested=row==="all" ? choices.map(r=>r.id) : String(row).split(",");
    const ids=new Set(requested);
    check(ids.size===requested.length,"Choose each attack row only once.");
    const selected=choices.filter(r=>ids.has(r.id));
    check(selected.length && selected.length===ids.size,"Choose a row that adds revenge before the last hit or KO.");
    if (ids.size===1) check(selected[0].frame<breakout.frame,"Choose a row that adds revenge before breakout.");
    const trial={damage,hits:hits.map(h=>ids.has(h.row) ? {...h} : h)};
    const timing={delay:breakout.delay};
    const cuts=new Map();
    function works() {
      for (let i=0;i<hits.length;i++) {
        const h=hits[i];
        if (cuts.has(h.row)) trial.hits[i].revenge=h.revenge-cuts.get(h.row);
      }
      return breakoutTrace(trial,b,timing).landed.hits===target;
    }
    // Larger reductions can only postpone escape. Find the least passing cut and leave it applied.
    function minimize(high,apply) {
      let low=-1;
      while (high-low>1) {
        const mid=Math.floor((low+high)/2);
        apply(mid);
        if (works()) high=mid;
        else low=mid;
      }
      apply(high);
    }
    const cap=n=>{for (const r of selected) cuts.set(r.id,Math.min(r.gain,n));};
    const max=Math.max(...selected.map(r=>r.gain));
    cap(max);
    check(works(),"Even zero revenge on the selected rows leaves an early breakout. Include more rows or change the timing.");
    minimize(max,cap);
    // Restore spare points in first-hit order, independent of the selection order.
    if (selected.length>1) for (const r of selected) minimize(cuts.get(r.id),n=>cuts.set(r.id,n));
    const edits=new Map(p.edits.map(e=>[editKey(...e),e])),changes=[],base=rows(original).atkp;
    let uses=0;
    for (const r of selected) {
      const cut=cuts.get(r.id);
      if (!cut) continue;
      uses+=r.uses;
      setCell(edits,changes,"atkp/"+r.id,{name:"atkp",id:r.id,base:k=>base.field(r.id,k)},"RevengeDamage",r.gain,r.gain-cut);
    }
    const next=finishEdits(p,scenes,edits,changes);
    const replay=runChain(original,scenes,next.recipe,c);
    check(replay.contact.breakout.landed.hits===target,"The edited combo still breaks early.");
    const summary=({breakout:r,failed})=>({frame:r.frame,landed:r.landed,failed});
    return {...next,path:battle,row:selected.filter(r=>cuts.get(r.id)).map(r=>r.id).join(","),uses,
      maxCut:Math.max(...cuts.values()),through:hits[target-1].frame,before:summary(run.contact),after:summary(replay.contact)};
  }
  function nextLink(run,press) {
    const step=run.steps[press-1];
    if (step?.gate!=="Window closed" || step.previous===null) return;
    const clip=run.clips.find(m=>m.slot===step.previous);
    return clip.windows.filter(w=>[11,50].includes(w.type) && w.start>step.local)
      .sort((a,b)=>a.start-b.start)[0];
  }
  function openLink(original,scenes,p,input,press) {
    const c=chainCase(input);
    pressBounds(c,press);
    const run=runChain(original,scenes,p,c),step=run.steps[press-1],window=nextLink(run,press);
    check(window,"Choose a rejected press before a combo or finisher window.");
    const id=window.id,trigger=scenes.get(chainMotion).get(id);
    const edits=new Map(p.edits.map(e=>[editKey(...e),e])),changes=[];
    setCell(edits,changes,id,{name:chainMotion,id,base:trigger.field},"Start",window.start,step.local);
    const next=finishEdits(p,scenes,edits,changes);
    const trial=runChain(original,scenes,next.recipe,c),accepted=trial.steps[press-1];
    check(accepted.selected,"Earlier window still rejects the press · "+accepted.gate+".");
    return {...next,path:chainMotion,slots:trigger.motion.slots,press,frame:step.frame,
      before:pressOutcome(run,press),after:pressOutcome(trial,press)};
  }
  function bladeLua(keys,missing) {
    return `-- Local pose samples. Unbaked slots cannot produce automatic contacts.
Combo.unposed = ${literal(missing)}
local path = ${literal(keys.map(k=>[k.frame,k.x,k.y,k.z]))}
local function targetAt(frame)
    local i = 1
    while path[i+1] and path[i+1][1] <= frame do i = i + 1 end
    local a, b = path[i], path[i+1]
    if not b then return a[2], a[3], a[4] end
    local function axis(j)
        return a[j] + (b[j]-a[j]) * (frame-a[1]) / (b[1]-a[1])
    end
    return axis(2), axis(3), axis(4)
end
local function overlap(w, frame, point)
    local x, y, z = targetAt(frame)
    if point then x, y, z = point[1], point[2], point[3] end
    for _, s in ipairs(w.shapes) do
        local p = s[4] or s[5][frame-w.first+1]
        local dx, dz = p[1]-x, p[3]-z
        local dy = math.max(0, y-p[2], p[2]-y-170)
        if (dx*dx+dz*dz)/(s[2]+30)^2 + dy*dy/(s[3]+30)^2 <= 1 then return s[1] end
    end
end
local function position(p)
    if p == nil or p == false then return p end
    assert(type(p) == "table", "Expected a target position or false")
    for k in pairs(p) do assert(k=="x" or k=="y" or k=="z", "Unknown coordinate") end
    local out = {number(p.x,0), number(p.y,0), number(p.z,0)}
    for _, n in ipairs(out) do assert(math.abs(n)<=100000, "Target coordinate out of range") end
    return out
end
`;
  }
  function meterLua({limit,start,drain},delay) {
    return `
-- One meter per target. Advance through a pending check before adding hits on its frame.
function Combo.meter()
    local m = {value=${start}, events={}}
    local last = 0
    local function tick(frame)
        if ${drain} then m.value = math.max(0, m.value - (frame-last)) end
        last = frame
    end
    function m:advance(frame)
        assert(type(frame) == "number" and frame >= last and frame % 1 == 0, "Expected a nondecreasing whole frame")
        if self.frame or self.ko then return self.frame end
        if self.due and self.due <= frame then
            tick(self.due)
            if self.value >= ${limit} then self.frame = self.due end
            self.events[#self.events+1] = {frame=self.due, kind=self.frame and "breakout" or "check", meter=self.value}
            self.due = nil
        end
        if not self.frame then tick(frame) end
        return self.frame
    end
    function m:hit(frame, add, ko)
        assert(type(add) == "number" and add >= 0 and add <= 255 and add % 1 == 0, "Expected RevengeDamage byte")
        assert(ko == nil or type(ko) == "boolean", "Invalid KO flag")
        if self:advance(frame) or self.ko then return false end
        self.value = self.value + add
        self.events[#self.events+1] = {frame=frame, kind=ko and "ko" or "hit", meter=self.value, add=add}
        if ko then self.ko, self.due = frame, nil else self.due = frame + ${delay} end
        return true
    end
    return m
end
`;
  }
  // Compile the equipped base routes and the selected matchup, without exporting file contents.
  function controllerLua(original,scenes,p,input) {
    const plan=chainPlan(original,scenes,p,input);
    const {c,stats,bonuses,limits,boost,grid,groups,preview,bodies,clip,opening}=plan;
    const {steps,contact}=simulateChain(plan);
    const meter=c.contact?.breakout;
    const enemy=c.contact?.enemy;
    const rows=groups.find(g=>g.aliases.includes(1)).rows;
    const enabled=f=>f.Motion && (!f.Ability || stats.has(f.Ability));
    const ids=new Set([5,9,37,12,38,39,40]);
    for (const {fields:f} of rows) if (enabled(f) && f.Sub>=0) ids.add(f.Sub);
    const routes=[], motions=new Set(), moves=[], attacks=new Map();
    const keys=c.contact?.keys,missing=[];
    for (const {row,fields:f} of rows) {
      // Preserve the first row for direct and fallback IDs, even when its ability is off.
      const direct=ids.delete(f.Id);
      if (!direct && !(enabled(f) && [1,2,3].includes(f.Type))) continue;
      if (f.Motion) motions.add(f.Motion);
      routes.push(`    {row=${literal(row)}, id=${f.Id}, motion=${f.Motion}, sub=${f.Sub}, type=${f.Type},
     enabled=${!!enabled(f)}, air=${!!(f.Flags&1)}, jump=${f.Jump>0}, finish=${!!(f.Flags&4)}, offset=${f.ComboOffset},
     near=${literal(f.Near)}, far=${literal(f.Far)}, high=${literal(f.High-((f.Flags&2) ? 185 : 0))}, low=${literal(f.Low)}, min=${literal(f.InnerMin)}, max=${literal(f.InnerMax)}},`);
    }
    if (c.block) motions.add(42);
    const field=(row,k)=>grid.atkp.field(row,k);
    function attack(row) {
      if (attacks.has(row)) return Number(row);
      const power=field(row,"Power");
      // Precompute the rounded damage curve through the last possible boost stack.
      let curve;
      if (enemy) {
        const windows=Array.from({length:enemy.boosts ? Math.max(limits.ground,limits.air) : 1},(_,i)=>({count:i+1}));
        const hits=windows.map((_,window)=>({row,window,power,frame:0}));
        projectDamage(grid,c.player,bonuses,enemy,{windows,hits},limits,boost);
        curve=hits.map(h=>h.damage);
        while (curve.length>1 && curve.at(-1)===curve.at(-2)) curve.pop();
      }
      attacks.set(row,`    [${Number(row)}]={attack=${field(row,"Id")}, sub=${field(row,"SubId")}, power=${power}, interval=${field(row,"Interval")},
        drive=${field(row,"DriveDrain")}, revenge=${field(row,"RevengeDamage")}, damage=${literal(curve)}},`);
      return Number(row);
    }
    for (const motion of motions) {
      const slot=motion*4,m=clip(slot);
      const gates=m.windows.map(w=>[w.type,w.start,w.end]);
      const windows=preview?.sources(slot,bodies.get(slot)) ?? [];
      const unposed=windows.some(w=>w.missing);
      if (unposed) missing.push(slot);
      const strikes=unposed ? [] : windows.filter(w=>w.order.length && field(w.order[0],"Power"))
        .map(w=>[w.start,w.end,w.twin,w.order.map(attack),...(keys ? [shapeData(w.shapes),w.path===chainWeapon] : [])]);
      moves.push(`    [${motion}]={length=${m.length}, gates=${literal(gates)}, hits=${literal(strikes)}${unposed ? ", unposed=true" : ""}},`);
    }
    const presses=c.presses.map((s,i)=>[s.frame,s.square ? "square" : "attack",s.distance,s.dy,s.hit,s.expect ?? steps[i].selected?.motion ?? 0,s.touching!==false,s.expect!==null]);
    return `-- KHDMC Combat Tools | local Combo = dofile("controller.lua")
-- local actor = Combo.new()
-- local first = actor:step(0, "attack", {distance=80, dy=-60})
local Combo = {}${meter ? meterLua(meter,plan.timing.delay) : ""}
local ground, airLimit, finishers = ${limits.ground}, ${limits.air}, ${limits.finishers}
local master, berserk, slash = ${limits.master}, ${!!limits.berserk}, ${stats.has(101)}
local landing, after = ${literal(c.landing)}, ${literal(opening?.after)}
local from, stop, linked = ${c.contact?.from ?? 0}, ${c.contact?.until ?? "math.huge"}, ${!!c.contact?.link}
local routes = {
${routes.join("\n")}
}
local byId = {}
for _, r in ipairs(routes) do byId[r.id] = byId[r.id] or r end
local moves = {
${moves.join("\n")}
}
local attacks = {
${[...attacks.values()].join("\n")}
}
local presses = ${literal(presses)}
local function pick(command, air, swing, finisher, window, current, target, distance, dy, cos)
    local limit = air and airLimit or ground
    local noFinish = berserk and command ~= "retaliate"
    local due = not noFinish and (window or swing >= limit)
    local function eligible(r)
        if not r or not r.enabled or r.air ~= air then return false end
        if r.finish then return not noFinish and (window or swing + r.offset >= limit) end
        return not due or (command ~= "square" and finisher == 1)
    end
    if command == "retaliate" then
        if slash and eligible(byId[40]) then return byId[40] end
        return nil
    elseif command == "square" then
        for _, id in ipairs({37, 12, 38}) do
            if eligible(byId[id]) then return byId[id] end
        end
        return nil
    elseif command == "counter" and eligible(byId[39]) then
        return byId[39], true
    end
    local fallback
    if target == "locked" then cos = 1 end
    distance = math.max(0, distance)
    for _, r in ipairs(routes) do
        local aimed = target ~= "none" and (r.type == 2 or r.type == 1 and target == "locked")
        if eligible(r) and (r.type == 3 or aimed and distance >= r.near and distance < r.far and
                dy > r.high and dy <= r.low and cos > r.min and cos <= r.max) then
            if r.motion ~= current or r.sub == r.id then return r end
            if r.sub >= 0 then fallback = fallback or byId[r.sub] end
        end
    end
    if fallback then return fallback end
    local r = byId[air and 9 or 5]
    if r and r.motion == current and r.sub ~= r.id then return r.sub >= 0 and byId[r.sub] or nil end
    return r
end

local function number(v, default)
    if v == nil then return default end
    assert(type(v) == "number" and math.abs(v) < math.huge, "Expected a finite number")
    return v
end
${keys ? bladeLua(keys,missing) : ""}local options = {hit=true, touching=true, distance=true, dy=true, target=true, cos=true${keys ? ", position=true" : ""}}
function Combo.new()
    local actor = {hitCount=0, power=0, drive=0, revenge=0, damage=0, hp=${contact?.damage?.hp ?? "nil"}}${meter ? `
    actor.meter = Combo.meter()
    actor.landed = {hits=0, power=0${enemy ? ", damage=0" : ""}}` : ""}
    local air, swing, finisher = ${c.air}, 0, 0
    local blocking, motion, started = ${!!c.block}, ${c.block ? 42 : "nil"}, 0
    local connected, touching, cursor, last = false, true, 0, -1
    local active, slots = {}, {}${keys ? "\n    local point" : ""}
    local function start(frame, r)
        blocking, motion, started = false, r.motion, frame
        if not air and r.jump then air, swing, finisher = true, 1, 1 end
        connected, cursor, active = false, math.max(frame, from), {}
        for _, w in ipairs(moves[motion].hits) do
            for j = 1, w[3] and 2 or 1 do
                active[#active+1] = {next=frame+w[1]+j-1, stop=frame+w[2], rows=w[4], n=1, copy=j${keys ? ", shapes=w[5], blade=w[6], first=frame+w[1]" : ""}}
            end
        end
    end
    local function strike(w, frame, hits${keys ? ", shape" : ""})
        local row = w.rows[w.n]
        local a = attacks[row]
        w.n = math.min(w.n+1, #w.rows)
        w.next = math.huge
        if a.interval > 0 then
            for i = 1, 4 do
                if not slots[i] or frame >= slots[i] then
                    w.next = frame + a.interval
                    slots[i] = w.next
                    break
                end
            end
        end
        local h = {frame=frame, attack=a.attack, row=row, sub=a.sub, copy=w.copy, power=a.power,${keys ? " shape=shape, blade=w.blade," : ""}
            drive=a.drive, revenge=a.revenge, interval=a.interval, full=a.interval>0 and w.next==math.huge}
        if a.damage then
            h.damage = a.damage[math.min(swing, #a.damage)]
            actor.damage = actor.damage + h.damage
            actor.hp = math.max(0, actor.hp - h.damage)
            h.remaining = actor.hp
            if actor.hp == 0 then actor.ko = actor.ko or frame end
        end
        actor.hitCount, actor.power = actor.hitCount + 1, actor.power + a.power
        actor.drive, actor.revenge = actor.drive + a.drive, actor.revenge + a.revenge${meter ? `
        h.landed = actor.meter:hit(frame, a.revenge, actor.hp == 0)
        if h.landed then
            actor.landed.hits = actor.landed.hits + 1
            actor.landed.power = actor.landed.power + a.power${enemy ? "\n            actor.landed.damage = "+contact.damage.hp+" - actor.hp" : ""}
        end` : ""}
        if a.power > 0 then connected = true end
        hits[#hits+1] = h
    end
    local function advance(before, hits)
        if #active == 0 then return end
        local limit = math.min(before, stop, started + moves[motion].length)
        if touching then
            for f = cursor, limit-1 do
                for _, w in ipairs(active) do
                    if f >= w.next and f < w.stop then${keys ? `
                        local shape = overlap(w, f, point)
                        if shape then strike(w, f, hits, shape) end
                    ` : " strike(w, f, hits) "}end
                end
            end
        end
        cursor = math.max(cursor, limit)
    end
    function actor:step(frame, action, opts)
        assert(type(frame) == "number" and frame % 1 == 0 and frame > last and frame <= 2147483647,
            "Use increasing nonnegative whole frames through 2147483647")
        assert(action == "attack" or action == "square" or action == "wait", "Expected attack, square or wait")
        if opts == nil then opts = {} end
        assert(type(opts) == "table", "Expected combo options")
        for k in pairs(opts) do assert(options[k], "Unknown combo option") end
        assert(opts.hit == nil or type(opts.hit) == "boolean", "Invalid hit flag")
        assert(opts.touching == nil or type(opts.touching) == "boolean", "Invalid contact flag")
        local distance, dy, cos = number(opts.distance, 80), number(opts.dy, -60), number(opts.cos, ${literal(c.cos)})
        local target = opts.target
        if target == nil then target = ${literal(c.target)} end
        assert(target == "locked" or target == "free" or target == "none", "Invalid target")
        assert(math.abs(cos) <= 1, "Invalid facing cosine")
        local result = {frame=frame, action=action, hits={}}${keys ? "\n        local nextPoint = position(opts.position)" : ""}
        -- A press cuts the previous motion before its hits on this frame.
        advance(frame, result.hits)
        if opts.touching ~= nil then touching = opts.touching end${keys ? "\n        if nextPoint ~= nil then point = nextPoint end" : ""}
        result.connected = connected
        local hit = opts.hit
        if hit == nil then hit = not linked or connected end
        local age = frame - started
        local running = motion and age < moves[motion].length
        local combo, window, free = false, false, not running
        if running then
            result.previous, result.age = motion*4, age
            for _, w in ipairs(moves[motion].gates) do
                if age >= w[2] and age < w[3] then
                    if w[1] == 11 then combo = true
                    elseif w[1] == 50 then window = true
                    else free = true end
                end
            end
        end
        local function choose(command)
            return pick(command, air, swing, finisher, window, running and motion or 0, target, distance, dy, cos)
        end
        local gate, row, counter
        if action == "wait" then gate = "Wait"
        elseif landing and not motion and frame < landing then
            if action ~= "square" then gate = "Launched"
            elseif frame < after then gate = "Too early"
            else
                row = pick("retaliate", true, 1, 1, false)
                if row then air, swing, finisher, gate = true, 1, 1, "Retaliating Slash"
                else gate = slash and "No retaliation route" or "Needs stat 101" end
            end
        elseif landing and not motion and frame < landing + 40 then gate = "Landing"
        elseif action == "square" then
            if not combo and not window then gate = "Window closed"
            else
                if free then swing, finisher = 1, 1 end
                local special = choose("square")
                if not special then gate = "No Square route"
                elseif not hit then gate = "Miss"
                elseif window and finisher < finishers then swing, finisher = swing+1, finisher+1
                elseif combo then swing = swing+1
                elseif not free then gate = "Finisher limit" end
                if not gate then gate, row = "Square", special end
            end
        else
            local link = hit or master
            if window and link and finisher < finishers then
                swing, finisher, gate = swing+1, finisher+1, "Finisher"
            elseif combo and link then swing, gate = swing+1, "Combo"
            elseif free then swing, finisher, gate = 1, 1, motion and not blocking and "Restart" or "Start"
            end
            if gate then
                row, counter = choose(blocking and running and "counter" or "attack")
                assert(row and row.motion > 0, "No playable combo route")
                if counter then gate = "Counterguard" end
            else gate = not combo and not window and "Window closed" or not link and "Miss" or "Finisher limit" end
        end
        if row then
            result.row, result.motion, result.slot = row.row, row.motion, row.motion*4
            result.swing, result.finisher = swing, finisher
            start(frame, row)
        end
        result.gate, last = gate, frame${keys ? "\n        if motion and moves[motion].unposed and frame-started < moves[motion].length then result.unposed = motion*4 end" : ""}
        advance(frame+1, result.hits)${meter ? "\n        actor.meter:advance(frame)" : ""}
        return result
    end
    return actor
end
local function play(index, frame)
    local actor, steps, failed, hits = Combo.new(), {}, {}, {}
    local function collect(step)
        for _, h in ipairs(step.hits) do hits[#hits+1] = h end
    end
    for i, p in ipairs(presses) do
        local opts = {distance=p[3], dy=p[4], touching=p[7]}
        if not linked then opts.hit = p[5] end
        local step = actor:step(i == index and frame or p[1], p[2], opts)
        if index and step.unposed then error("Missing pose for slot "..step.unposed) end
        if (not index or p[8]) and (step.motion or 0) ~= p[6] then failed[#failed+1] = step.frame end
        steps[#steps+1] = step
        collect(step)
    end
    collect(actor:step(steps[#steps].frame + ${Math.max(...[...plan.clips.values()].map(m=>m.length),1)}, "wait"))
    if (not index or ${c.contact?.expectHits!=null}) and actor.hitCount ~= ${c.contact?.expectHits ?? contact?.hits.length ?? 0} then failed[#failed+1] = "hits" end
    if (not index or ${c.contact?.expectPower!=null}) and actor.power ~= ${c.contact?.expectPower ?? contact?.power ?? 0} then failed[#failed+1] = "power" end
    if (not index or ${enemy?.expectDamage!=null}) and actor.damage ~= ${enemy?.expectDamage ?? contact?.damage?.total ?? 0} then failed[#failed+1] = "damage" end
${meter ? `    if actor.meter.due then actor.meter:advance(actor.meter.due) end${meter.expectDamage===undefined ? "" :
      '\n    if actor.landed.damage ~= '+meter.expectDamage+' then failed[#failed+1] = "landed" end'}
    if (not index or ${meter.expect!==null}) and (actor.meter.frame or 0) ~= ${meter.expect ?? contact.breakout.frame ?? 0} then failed[#failed+1] = "breakout" end
` : ""}    return steps, failed, actor, hits
end
function Combo.replay()
    return play()
end
-- Each trial uses the saved target, holds other presses fixed and checks explicit expectations.
function Combo.scan(index, first, last)
    local function whole(n)
        return type(n) == "number" and n >= 0 and n <= 999999 and n % 1 == 0
    end
    assert(whole(index) and presses[index], "Choose a press starting at 1")
    assert(whole(first) and whole(last) and first <= last and last-first < 240
        and (index == 1 or first > presses[index-1][1])
        and (index == #presses or last < presses[index+1][1]), "Scan 1 to 240 frames between adjacent presses")
    local rows = {}
    for frame = first, last do
        local steps, failed, actor = play(index, frame)
        local step, route = steps[index], {}
        for i, s in ipairs(steps) do route[i] = s.motion or 0 end
        rows[#rows+1] = {frame=frame, gate=step.gate, motion=route[index], route=route, failed=failed,
            connected=step.connected, hits=actor.hitCount, power=actor.power, damage=actor.damage, ko=actor.ko${meter ? ", breakout=actor.meter.frame or 0, landed=actor.landed" : ""}}
    end
    return rows
end
return Combo
`;
  }
  // Export resolved events, ordered as in contactPreview: presses precede hits at the same frame.
  function chainLua({steps,contact,failed}) {
    const events=steps.map(s=>({frame:s.frame,kind:"press",input:s.square ? "Square" : "Attack",gate:s.gate,
      motion:s.selected?.motion,slot:s.selected?.slot,swing:s.selected ? s.swing ?? s.scenario.swing : undefined}));
    for (const [i,h] of (contact?.hits || []).entries()) events.push({frame:h.frame,kind:"hit",
      ...(contact.breakout && {landed:i<contact.breakout.landed.hits}),attack:contact.windows[h.window].attack,
      row:Number(h.row),sub:h.sub,power:h.power,drive:h.drive,revenge:h.revenge,damage:h.damage,remaining:h.remaining});
    // A due check precedes any new hits on that frame.
    const checksDue=contact?.breakout?.events.filter(e=>e.kind==="check" || e.kind==="breakout") ?? [];
    const timeline=[...checksDue,...events].sort((a,b)=>a.frame-b.frame);
    function value(v) {
      if (typeof v==="string" && /^[a-zA-Z0-9 ]+$/.test(v)) return JSON.stringify(v);
      check(typeof v==="boolean" || Number.isSafeInteger(v),"Invalid chain event.");
      return String(v);
    }
    const rows=timeline.map(e=>Object.entries(e).filter(([,v])=>v!==undefined).map(([k,v])=>k+" = "+value(v)).join(", "));
    const checks=[...failed,...(contact?.failed || [])];
    return `-- KHDMC Combat Tools | local Chain = dofile("chain.lua")
-- A fixed timeline from Combo chains. Call player:advance(frame) once per update.
local events = {
${rows.map(row=>"    {"+row+"},").join("\n")}
}
local Chain = {last = ${timeline.at(-1).frame}}
function Chain.new()
    local nextEvent, last = 1, -1
    local player = {}
    function player:advance(frame)
        assert(type(frame) == "number" and frame >= last and frame >= 0 and frame % 1 == 0, "Expected a nondecreasing whole frame")
        last = frame
        local due = {}
        while events[nextEvent] and events[nextEvent].frame <= frame do
            local event = {}
            for k, v in pairs(events[nextEvent]) do event[k] = v end
            due[#due + 1] = event
            nextEvent = nextEvent + 1
        end
        return due
    end
    return player
end
function Chain.replay()
    return Chain.new():advance(Chain.last), {${checks.map(value).join(", ")}}
end
return Chain
`;
  }
  function shiftMotion(scenes,p,path,slot,group,offset) {
    check(Number.isSafeInteger(offset) && Object.hasOwn(motionGroups,group),"Choose a trigger group and whole frame offset.");
    const rows=scenes.get(path), report=motionReport(path,rows,p,slot);
    const edits=new Map(p.edits.map(e=>[editKey(...e),e])),changes=[];
    for (const {id,kind,type,fields} of report.triggers) {
      const range=kind==="range";
      if (group!=="all" && group!==kind+"s" && !(range && {combo:[11,50],hit:[10,33],follow:[16,17]}[group]?.includes(type))) continue;
      const row={name:path,id,base:rows.get(id).field};
      for (const k of range ? ["Start","End"] : ["Frame"]) {
        const before=fields[k];
        if (k==="End" && before===-1 || !offset) continue;
        setCell(edits,changes,id,row,k,before,before+offset);
      }
    }
    return {...finishEdits(p,scenes,edits,changes),slots:report.slots};
  }
  function checkObjectSpawns(rows,p) {
    const edits=new Map(p.edits.filter(([path,,k])=>path===objectFile && objectGroups.spawns.includes(k))
      .map(e=>[editKey(...e),e[3]]));
    if (!edits.size) return;
    const visiting=new Set(), done=new Set();
    function visit(id) {
      if (done.has(id)) return;
      check(!visiting.has(id),"Spawn cycle at "+id+".");
      visiting.add(id);
      const row=rows.get(id);
      check(row,"Unknown spawn "+id);
      for (const k of objectGroups.spawns) {
        const target=edits.get(editKey(objectFile,id,k)) ?? row.field(k);
        if (target) visit("objects/"+target);
      }
      visiting.delete(id);
      done.add(id);
    }
    for (const [path,id,k] of p.edits) if (path===objectFile && objectGroups.spawns.includes(k)) visit(id);
  }
  function objectIndex(objects,p) {
    const edits=new Map(p.edits.filter(e=>e[0]===objectFile).map(e=>[editKey(...e),e[3]]));
    const index=new Map();
    for (const [id,row] of objects) {
      const get=k=>row.field(k,edits.get(editKey(objectFile,id,k)),true);
      const ref=k=>objects.get("objects/"+get(k))?.[k] || "";
      index.set(row.object,{object:row.object,model:ref("ModelFrom"),animation:ref("AnimationFrom"),slot:get("NeoMoveset"),
        spawns:objectGroups.spawns.map(get).filter(Boolean)});
    }
    return index;
  }
  function objectReport(scenes,p) {
    validate(p);
    const rows=scenes.get(objectFile);
    check(rows,"Choose the folder containing "+objectFile+".");
    for (const [path,id,key,v] of p.edits) if (path===objectFile) {
      check(rows.has(id),"Unknown object "+id);
      rows.get(id).field(key,v,true);
    }
    checkObjectSpawns(rows,p);
    const slots=movementSlots(scenes.get(system)), objects=objectIndex(rows,p);
    for (const obj of objects.values()) {
      obj.movement=slots.get(obj.slot) || null;
      obj.rooms={};
      for (const child of new Set(obj.spawns)) (objects.get(child).parents ??= []).push(obj.object);
    }
    const overrides=spawnOverrides(scenes,p);
    let roomsScanned=0;
    for (const [path,spawns] of scenes) {
      if (!path.startsWith("ard/")) continue;
      roomsScanned++;
      for (const [id,row] of spawns) {
        const obj=objects.get(overrides.get(path)?.get(id) ?? row.field("Object"));
        if (obj) (obj.rooms[path] ??= []).push(id);
      }
    }
    return {roomsScanned,systemLoaded:scenes.has(system),objects:Object.fromEntries(objects)};
  }
  function movementSlots(rows) {
    const slots=new Map();
    for (const [id,row] of rows || []) {
      if (id.startsWith("prty/")) for (const slot of row.slots) slots.set(slot,id);
    }
    return slots;
  }
  function movementLinks(rows,objects,p=blank()) {
    const slots=movementSlots(rows), links=new Map();
    for (const id of rows.keys()) if (id.startsWith("prty/")) links.set(id,[]);
    if (objects instanceof DataView) objects=encounter(objectFile,objects);
    for (const {object,slot,model} of objectIndex(objects,p).values()) {
      const id=slots.get(slot);
      if (id) links.get(id).push({object,slot,model});
    }
    return links;
  }
  function copyObject(scenes,p,from,to,group,swap=false) {
    return copyFields(scenes,p,"objects","objects/"+from,"objects/"+to,group,objectGroups,swap);
  }
  function copySpell(scenes,p,from,to,group) {
    return copyFields(scenes,p,"magi",from,to,group,spellGroups);
  }
  const fireUp=[92.88,86.33,72];
  // Local cross sections for a single effect. The caller supplies the
  // impact point, with no wall, target tracking or additional form shots.
  function spellEffect(id,group,field,frame,blocks,target) {
    const slot=Number(id.slice(5));
    check(Number.isInteger(slot) && slot>=0 && slot<=35 && slot%10<6 && id==="magi/"+slot,"Invalid spell tuning row.");
    check(Object.hasOwn(spellGroups,group),"Unknown spell group.");
    check([frame,blocks].every(n=>Number.isSafeInteger(n) && n>=0),"Use whole nonnegative frames and blocked hits.");
    const v=Object.fromEntries(spellGroups[group].map(k=>[k,field(k)]));
    const end=n=>Math.ceil(n), shapes=[];
    const shape=(kind,r,h=r,x=0,y=0)=>shapes.push({kind,r,h:h>0 ? h : r,x,y});
    let length,reach,phase="active",tier;
    if (group==="fire") {
      length=end(v.FireLifetime===44 ? 42 : v.FireLifetime);
      const final=slot>=30;
      reach=final && slot%2 ? 450 : v.FireRadius;
      if (frame<length) {
        shape("flame",reach,v.FireHeight);
        if (final && v.FireRadius>30) {
          const level=Math.floor(slot%10/2);
          const offset=[216.26,217.2,218.07][level]-fireUp[level];
          shape("outer",v.FireRadius-30,v.FireHeight-30,0,offset);
        }
      }
    } else if (group==="blizzard") {
      length=end(v.BlizzardLifetime);
      reach=length ? (length-1)*v.BlizzardSpeed+v.BlizzardRadius : 0;
      if (frame<length) shape("shard",v.BlizzardRadius,v.BlizzardRadius,frame*v.BlizzardSpeed);
    } else if (group==="thunder") {
      length=end(v.ThunderDelay+v.ThunderDuration);
      reach=Math.max(v.ThunderRadius,v.ThunderColumnRadius);
      if (frame<v.ThunderDelay) phase="delay";
      else if (frame<length) {
        shape("bolt",v.ThunderRadius);
        shape("column",v.ThunderColumnRadius,v.ThunderColumnHeight,0,v.ThunderColumnHeight);
      }
    } else if (group==="cure") {
      length=1;
      reach=v.CureRadius;
      if (!frame) shape("heal",reach);
    } else if (group==="magnet") {
      const pull=16+v.MagnetRise+v.MagnetHold, form=slot>=10;
      length=end(pull+v.MagnetFade);
      reach=Math.max(v.MagnetRadius,form ? v.MagnetHeight/2 : 0);
      if (frame<pull) {
        shape("pull",v.MagnetRadius);
        if (form && frame>=16) shape("core",v.MagnetHeight/2);
      } else phase="fade";
    } else {
      tier=!blocks ? 0 : blocks>=v.Burst3Hits ? 3 : blocks>=v.Burst2Hits ? 2 : 1;
      length=55+(tier ? end(v.ReflectBurstTime+v.ReflectEndTime) : 0);
      const radius=tier ? v["Burst"+tier+"Radius"] : 0;
      reach=Math.max(v.ReflectRadius,tier ? radius+(v.ReflectEndTime ? 20 : 0) : 0);
      if (frame<55) {
        phase="barrier";
        shape("barrier",v.ReflectRadius);
      } else if (frame<length) {
        const extra=frame-55<v.ReflectBurstTime ? 0 : 20;
        phase=extra ? "burst end" : "burst";
        shape(phase,radius+extra,v["Burst"+tier+"Height"]+extra);
      }
    }
    if (frame>=length) phase="ended";
    const report={id,group,frame,length,reach,phase,tier,shapes,values:v};
    if (target!==undefined) {
      const {x,y,r,h}=target;
      check([x,y,r,h].every(Number.isFinite) && r>=0 && h>=0,"Enter a target position and nonnegative radius and half height.");
      report.target=target;
      report.overlap=shapes.some(s=>{
        if (s.kind==="barrier") return false;
        if (group==="cure") return Math.abs(x)<s.r;
        return touches(x-s.x,y-s.y,0,r,h,s.r,s.h);
      });
    }
    return report;
  }
  function touches(x,y,z,r,h,radius,height) {
    const d=Math.max(0,Math.sqrt(x*x+z*z)-r), up=Math.max(0,Math.abs(y)-h);
    return radius>0 && height>0 && d*d+(up*radius/height)**2<=radius*radius;
  }
  function volleyCase(input) {
    const spell=input?.spell,thunder=spell==="thunder",magnet=spell==="magnet";
    check(spell===undefined || ["fire","magnet","reflect","thunder"].includes(spell),"Unknown spell test.");
    const area=spell && !thunder;
    const settings=thunder ? {spell,floor:0,seed:1} : magnet ? {spell,floor:0,seed:1,pull:true,air:false} :
      spell==="fire" ? {spell,air:false,advance:0} : spell==="reflect" ? {spell,blocks:5,advance:0,fixedTier:false} : {wall:null,gap:80,shot:1};
    const c=options(input,{id:area ? "magi/0" : "magi/11",x:area ? 150 : 1000,y:area ? 80 : 0,z:area ? 0 : 350,
      r:30,h:80,drift:0,...(!area || magnet ? {lock:true} : {}),player:false,...settings,expect:null,matchup:undefined});
    if (c.matchup!==undefined) {
      const m=options(c.matchup,{player:0,gear:[],extraItems:[],enemy:undefined});
      check(Number.isSafeInteger(m.player) && m.player>=0,"Choose a player row.");
      checkGear(m);
      check(m.enemy,"Choose an enemy for the spell matchup.");
      m.enemy=enemyCase(m.enemy);
      c.matchup=m;
    } else delete c.matchup;
    check(typeof c.id==="string" && /^magi\/(?:[13]?[0-5]|2[024])$/.test(c.id),"Choose a playable spell row. Master uses normal rows.");
    const distance=n=>Number.isFinite(n) && Math.abs(n)<=100000;
    check([c.x,c.y,c.z,c.r,c.h,c.drift].every(distance) && c.r>=0 && c.h>=0,
      "Enter distances within 100000 cm and nonnegative sizes.");
    check(typeof c.player==="boolean" && (area && !magnet || typeof c.lock==="boolean"),"Check lock and player settings.");
    if (magnet) {
      check(Number(c.id.slice(5))%2===0,"Magnet uses normal rows.");
      check(typeof c.pull==="boolean","Choose whether Magnet pulls the target.");
    }
    if (magnet || spell==="fire") check(typeof c.air==="boolean","Choose a ground or air cast.");
    if (spell==="reflect") {
      check(Number.isSafeInteger(c.blocks) && c.blocks>=0,"Enter a whole nonnegative blocked hit count.");
      check(typeof c.fixedTier==="boolean","Choose whether to use fixed Reflect thresholds.");
    }
    if (thunder || magnet) {
      check(c.floor===null || distance(c.floor),"Use a floor within 100000 cm or leave it blank.");
      check(Number.isInteger(c.seed) && c.seed>0 && c.seed<2147483647,"Use a whole seed from 1 to 2147483646.");
    } else if (area) {
      check(distance(c.advance),"Enter caster movement within 100000 cm per frame.");
    } else {
      check(distance(c.gap) && c.gap>=0 && (c.wall===null || distance(c.wall) && c.wall>0),
        "Use a nonnegative hand gap and an optional positive wall distance within 100000 cm.");
      check(Number.isInteger(c.shot) && c.shot>=1 && c.shot<=5,"Check shot number (1 to 5).");
    }
    check(c.expect===null || Array.isArray(c.expect) && c.expect.length<=(thunder ? 14404 : 7200) &&
      c.expect.every(a=>Array.isArray(a) && a.length===(spell ? 5 : 4) && a.every(n=>Number.isSafeInteger(n) && n>=0)),
      spell ? "Expected hits need [frame, part, attack, sub ID, power]." : "Expected hits need [frame, shard, sub ID, power].");
    return c;
  }
  // Rotate by at most turn radians, preserving the script's 3D direction length.
  function home(dir,delta,turn) {
    const len=v=>Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);
    const a=len(dir),b=len(delta);
    if (a<1e-6 || b<1e-6) return dir;
    const u=dir.map(n=>n/a);
    let v=delta.map(n=>n/b);
    let angle=Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1]+u[2]*v[2])));
    if (angle<=turn) return v.map(n=>n*a);
    let s=Math.sin(angle);
    if (s<1e-6) { v=[-u[2],0,u[0]];s=1;angle=Math.PI/2; }
    const k=Math.sin(angle-turn)/s,l=Math.sin(turn)/s;
    return u.map((n,i)=>(n*k+v[i]*l)*a);
  }
  function volley(field,atkp,input,trace=false,normal=field) {
    const c=volleyCase(input),slot=Number(c.id.slice(5)), form=Math.floor(slot/10), fin=slot%2;
    if (c.spell==="thunder") return thunderVolley(field,atkp,c,normal("ThunderGroundCheck"));
    if (c.spell) return areaCast(field,atkp,c,normal,trace);
    const {length,values:v}=spellEffect(c.id,"blizzard",field,0,0);
    check(length>=0 && length<=3600,"Use a Blizzard lifetime of at most 3600 frames.");
    const fan=form===1 && fin, pierce=!fan && form!==2;
    // Angle, vertical speed factor, turn multiplier, lateral origin.
    let pattern=[[0]];
    if (fan) pattern=[[0,0,.5],[35,0,1],[-35,0,1],[70,0,2],[-70,0,2]];
    if (form===2) pattern=[[0],[0,.96],[0,-.96],[45,-.4],[-45,-.4],[45,.4],[-45,.4]];
    if (form===3) {
      const hands=[[0,0,0,c.gap/2],[0,0,0,-c.gap/2]];
      pattern=!fin || c.shot===5 ? hands : [hands[(c.shot-1)%2]];
    }
    const parts=pattern.map(([angle,up=0,mul=0,z=0],i)=>{
      const a=angle*Math.PI/180;
      return {part:i+1,x:0,y:0,z,dir:[Math.cos(a),up,Math.sin(a)],turn:mul*v.BlizzardTurn,
        stop:null,path:trace ? [] : undefined};
    });
    const {land,report}=spellHits(c,atkp,[248]);
    for (let frame=0;frame<length;frame++) {
      const z=c.z+c.drift*frame;
      for (const p of parts) {
        if (p.stop) continue;
        if (frame) {
          if (c.lock && p.turn>0) p.dir=home(p.dir,[c.x-p.x,c.y-p.y,z-p.z],p.turn);
          const x=p.x+p.dir[0]*v.BlizzardSpeed;
          if (c.wall!==null && x>=c.wall) { p.stop="wall";continue; }
          p.x=x;p.y+=p.dir[1]*v.BlizzardSpeed;p.z+=p.dir[2]*v.BlizzardSpeed;
        }
        p.path?.push([p.x,p.y,p.z]);
        if (touches(c.x-p.x,c.y-p.y,z-p.z,c.r,c.h,v.BlizzardRadius,v.BlizzardRadius) &&
            land(frame,p.part,248) && !pierce) p.stop="hit";
      }
    }
    return {id:c.id,length,radius:v.BlizzardRadius,...report(),
      shards:parts.map(p=>({part:p.part,stop:p.stop || "expired",path:p.path}))};
  }
  // Each projectile owns one repeat timer. The bolt and column share it.
  function spellHits(c,atkp,ids) {
    const index=Number(c.id.slice(5)),slot=c.spell==="reflect" ? index-index%2 : index;
    const variants=new Map(ids.map(id=>[id,[]]));
    for (const row of atkp.ids) {
      const get=k=>atkp.field(row,k),list=variants.get(get("Id"));
      if (list && get("SubId")>>8===slot)
        list.push({row,sub:get("SubId"),sw:get("Switch"),power:get("Power"),interval:get("Interval")});
    }
    for (const [id,list] of variants)
      check(list.some(a=>!(a.sub&255) && a.sw<=1),"Missing starting attack "+id+" for "+c.id+".");
    const hits=[],next=new Map(),timers=new Set();
    let last=0,n=0,immune=0;
    function land(frame,part,attack,kind) {
      if (frame<next.get(part) || frame<immune && last!==part) return false;
      const count=last===part ? n : 0;
      const hit=variants.get(attack).findLast(a=>{
        const low=a.sub&255;
        return low<=count && (!a.sw || (count-low)%2===a.sw-1);
      });
      if (!hit) return false;
      // A silent Magnet core step still consumes the timer and advances the switch.
      if (attack!==976 || hit.power>0) {
        const event=c.spell ? {frame,part,attack,...hit} : {frame,part,...hit};
        if (kind) event.kind=kind;
        hits.push(event);
      }
      last=part;n=count+1;
      if (c.player) immune=frame+30;
      if (hit.interval>0 && timers.size<4) timers.add(part);
      next.set(part,hit.interval>0 && timers.has(part) ? frame+hit.interval : Infinity);
      return hit;
    }
    function report() {
      const actual=hits.map(a=>c.spell ? [a.frame,a.part,a.attack,a.sub,a.power] : [a.frame,a.part,a.sub,a.power]);
      let mismatch=null;
      if (c.expect) {
        for (let i=0;i<Math.max(actual.length,c.expect.length);i++) {
          if (actual[i] && c.expect[i]?.every((n,j)=>actual[i][j]===n)) continue;
          mismatch={hit:i+1,expected:c.expect[i] ?? null,actual:actual[i] ?? null};
          break;
        }
      }
      return {hits,actual,mismatch,failed:mismatch ? ["hits"] : [],power:hits.reduce((s,a)=>s+a.power,0)};
    }
    return {land,report};
  }
  // One unobstructed step of Magnet.pos. Forward is x here and right is z.
  function pullTarget(pos,center,hold,level) {
    const dx=center.x-pos.x,dy=center.y-pos.y,dz=center.z-pos.z;
    const length=Math.sqrt(dx*dx+dy*dy+dz*dz);
    if (length<1e-6) return;
    const v=Math.max(-20,Math.min(20,(length-hold)*.1))/length;
    const flat=Math.sqrt(dx*dx+dz*dz),k=flat>1e-6 ? [3,6,12][level]/flat : 0;
    pos.x+=dx*v-dz*k;
    pos.y+=dy*v;
    pos.z+=dz*v+dx*k;
  }
  function areaCast(field,atkp,c,normal,trace) {
    const slot=Number(c.id.slice(5)),level=Math.floor(slot%10/2);
    const get=c.fixedTier ? k=>k==="Burst2Hits" ? 5 : k==="Burst3Hits" ? 10 : field(k) : field;
    const effect=f=>spellEffect(c.id,c.spell,get,f,c.blocks ?? 0);
    const {length,tier,values:v,shapes}=effect(0);
    check(length>=0 && length<=3600,"Use a spell duration of at most 3600 frames.");
    const areas=[];
    function add(shape,attack,part,start,end,x,y,z=0,speed=0) {
      if (shape && start<end) areas.push({kind:shape.kind,r:shape.r,h:shape.h,attack,part,start,end,x,y,z,speed});
    }
    if (c.spell==="fire") {
      const up=(c.air ? [116.2,115.89,95.74] : fireUp)[level];
      add(shapes[0],502,1,0,length,0,up,0,c.advance);
      if (shapes[1]) add(shapes[1],502,1,0,length,0,fireUp[level]+shapes[1].y,0,c.advance);
    } else if (c.spell==="reflect") {
      const up=(slot>=10 ? [90,100,68.31] : [85,91.9,85])[level];
      add(shapes[0],null,0,0,55,0,up,0,c.advance);
      if (tier) {
        const split=55+Math.ceil(v.ReflectBurstTime);
        add(effect(55).shapes[0],[574,576,578][tier-1],1,55,split,55*c.advance,up);
        // The second origin is sampled only when the script clock equals the split.
        const anchor=Number.isInteger(v.ReflectBurstTime) ? split : 55;
        add(effect(split).shapes[0],666+tier,2,split,length,anchor*c.advance,up);
      }
    } else {
      const [x,up,z]=c.lock ? [c.x,c.y,c.z] : c.air ? [19.9,256.1,3.8] : [11.4,249.7,1.5];
      const h=normal("MagnetHeight"),y=c.floor!==null && Math.abs(up-c.floor)<=h ? c.floor+h : up;
      const end=Math.ceil(16+v.MagnetRise+v.MagnetHold);
      add(shapes[0],658,1,0,end,x,y,z);
      add(effect(16).shapes[1],976,2,16,end,x,y,z);
    }
    const ids=[...new Set(areas.map(s=>s.attack).filter(Boolean))];
    const {land,report}=spellHits(c,atkp,ids);
    const pos={x:c.x,y:c.y,z:c.z},path=trace ? [] : undefined;
    let caught=null,hold=null;
    for (let frame=0;frame<length;frame++) {
      path?.push([pos.x,pos.y,pos.z]);
      for (const s of areas) {
        if (!s.attack || frame<s.start || frame>=s.end ||
          !touches(pos.x-(s.x+frame*s.speed),pos.y-s.y,pos.z-s.z,c.r,c.h,s.r,s.h)) continue;
        const hit=land(frame,s.part,s.attack,s.kind);
        if (hit && s.attack===658 && c.pull) {
          if (caught===null) caught=frame;
          let seed=(c.seed*7919+1)%2147483647;
          for (let i=0;i<3;i++) seed=seed*16807%2147483647;
          const lo=atkp.field(hit.row,"KnockbackStrength1"),hi=atkp.field(hit.row,"KnockbackStrength2");
          hold=lo+(hi-lo)*(seed/2147483647);
        }
      }
      if (caught===null) pos.z=c.z+(frame+1)*c.drift;
      else if (frame<areas[0].end) pullTarget(pos,areas[0],hold,level);
    }
    return {id:c.id,spell:c.spell,length,tier,areas,path,...(c.spell==="magnet" ? {caught,hold} : {}),...report()};
  }
  const nextSeed=seed=>seed*48271%2147483647;
  function thunderVolley(field,atkp,c,groundCheck) {
    const slot=Number(c.id.slice(5)),form=Math.floor(slot/10),fin=slot%2;
    const {length:life,values:v}=spellEffect(c.id,"thunder",field,0,0);
    check(life>=0 && life<=3600,"Use at most 3600 frames of Thunder delay and duration.");
    const radius=v.ThunderRadius,column=v.ThunderColumnRadius,height=v.ThunderColumnHeight || column;
    const bolts=[],probe=c.lock ? 100 : 330;
    const aim=c.lock ? [c.x,c.y,c.z] : form===2 ? [800*Math.cos(Math.PI/4),80,800*Math.sin(Math.PI/4)] : [300,80,0];
    const [x,y,z]=aim;
    function bolt(x,y,z,delay,up) {
      const air=c.floor===null || c.floor>y+up || y-c.floor>=groundCheck;
      bolts.push({part:bolts.length+1,x,y:air ? y : c.floor,z,air,start:delay+Math.ceil(v.ThunderDelay),end:delay+life});
    }
    if (form===2) {
      [0,.47,.78,1].forEach((k,i)=>bolt(x*k,y*k,z*k,i*16,probe));
    } else {
      bolt(x,y,z,0,probe);
      if (form===1 && fin) {
        for (let i=1;i<=3;i++) {
          const a=i*Math.PI*2/3;
          bolt(x+Math.cos(a)*radius*1.5,y,z+Math.sin(a)*radius*1.5,i*8,330);
        }
      } else if (form===3) {
        // Repeatable samples for comparing recipes. Live casts use the game's random stream.
        let seed=c.seed;
        const random=()=>(seed=nextSeed(seed))/2147483647;
        const r=radius*2.5;
        for (let i=1;i<=(fin ? 7 : 2);i++) {
          const a=random()*Math.PI*2,d=r*(.4+.6*random());
          bolt(x+Math.cos(a)*d,y+r*.1*(2*random()-1),z+Math.sin(a)*d,i*8,330);
        }
      }
    }
    const length=bolts.at(-1).end,{land,report}=spellHits(c,atkp,[249,250,251]);
    for (let f=0;f<length;f++) for (const b of bolts) {
      if (f<b.start || f>=b.end) continue;
      const dx=c.x-b.x,dy=c.y-b.y,dz=c.z+c.drift*f-b.z;
      if (touches(dx,dy,dz,c.r,c.h,radius,radius) && land(f,b.part,b.air ? 251 : 250)) continue;
      if (touches(dx,dy-v.ThunderColumnHeight,dz,c.r,c.h,column,height)) land(f,b.part,249);
    }
    return {id:c.id,length,radius,column,height,offset:v.ThunderColumnHeight,bolts,...report()};
  }
  function prepareVolley(original,scenes,p,c) {
    const records=csvTable(null,p,"magi",scenes).records,row=records.get(c.id);
    check(row,"Missing spell row "+c.id+".");
    const grid=tune(new DataView(original.buffer.slice(0)),p),{atkp}=grid;
    // Floor placement reads the base normal row for Magnet and for base Thunder finishers.
    const slot=Number(c.id.slice(5));
    const normal=c.spell==="magnet" || c.spell==="thunder" && slot<6 ?
      records.get("magi/"+(slot%10-slot%2)) : row;
    check(normal,"Missing normal row for "+c.id+".");
    const cast=(test,trace)=>volley(row.field,atkp,test,trace,normal.field);
    if (!c.matchup) return cast;
    const {player,enemy}=c.matchup,{bonuses,copies}=equipped(original,scenes,p,c.matchup);
    const boost=enemy.boosts ? damageBoosts(copies,csvTable(null,p,"sstm",scenes).records.get("sstm/0")) : {};
    return (test,trace)=>{
      const result=cast(test,trace);
      // SpellHit has no swing count. Ground and air combo boosts add nothing.
      testDamage(grid,player,bonuses,enemy,result,{ground:0,air:0},boost);
      return result;
    };
  }
  function runVolley(original,scenes,p,input,trace=false) {
    const c=volleyCase(input);
    return prepareVolley(original,scenes,p,c)(c,trace);
  }
  function spreadTest(original,scenes,p,input) {
    const c=volleyCase(input);
    check(c.spell==="thunder" && c.id.startsWith("magi/3"),"Select a Final Thunder cast to compare spreads.");
    // Compare just the selected opponent. Single-cast checks and level sweeps stay in --volley.
    c.expect=null;
    if (c.matchup) {
      c.matchup.enemy.expectDamage=null;
      delete c.matchup.enemy.sweep;
      delete c.matchup.enemy.expectSweep;
    }
    const before=prepareVolley(original,scenes,blank(),c),after=prepareVolley(original,scenes,p,c);
    const samples=[];
    let seed=c.seed;
    for (let i=0;i<128;i++) {
      const test={...c,seed},a=before(test),b=after(test);
      const sample={seed,hits:a.hits.length,editedHits:b.hits.length,power:a.power,editedPower:b.power};
      if (c.matchup) Object.assign(sample,{damage:a.damage.total,editedDamage:b.damage.total,ko:a.damage.ko,editedKo:b.damage.ko});
      samples.push(sample);
      // Continue after the angle, distance and height draws for each extra bolt.
      for (let j=1;j<a.bolts.length;j++) for (let k=0;k<3;k++) seed=nextSeed(seed);
    }
    const mean=k=>samples.reduce((sum,s)=>sum+s[k],0)/samples.length;
    const more=samples.filter(s=>s.editedHits>s.hits).length,less=samples.filter(s=>s.editedHits<s.hits).length;
    const result={input:c,more,less,same:samples.length-more-less,hits:mean("hits"),editedHits:mean("editedHits"),
      power:mean("power"),editedPower:mean("editedPower"),samples};
    if (c.matchup) Object.assign(result,{damage:mean("damage"),editedDamage:mean("editedDamage"),
      kos:samples.filter(s=>s.ko!==null).length,editedKos:samples.filter(s=>s.editedKo!==null).length});
    return result;
  }
  function copyMovement(scenes,p,from,to,group) {
    const table=from.split("/")[0];
    check(Object.hasOwn(movementGroups,table),"Choose a movement table.");
    return copyFields(scenes,p,table,from,to,group,movementGroups[table]);
  }
  function copyFields(scenes,p,table,from,to,group,groups,swap=false) {
    const {records,edits}=csvTable(null,p,table,scenes);
    const source=records.get(from), target=records.get(to);
    check(source && target && from!==to,"Choose two different rows from the same table.");
    check(group==="all" || Object.hasOwn(groups,group),"Choose "+Object.keys(groups).join(", ")+" or all.");
    const changes=[];
    for (const k of group==="all" ? target.fields : groups[group]) {
      const before=target.field(k), donor=source.field(k), after=target.field(k,donor);
      if (before!==after) setCell(edits,changes,to,target,k,before,after);
      if (swap) {
        const reverse=source.field(k,before);
        if (donor!==reverse) setCell(edits,changes,from,source,k,donor,reverse);
      }
    }
    return finishEdits(p,scenes,edits,changes);
  }
  const spawnFields=["Delay","Level","Range","Reaction","Object"];
  function delayCounts(values) {
    const counts=new Map();
    for (const delay of values) counts.set(delay,(counts.get(delay)||0)+1);
    return [...counts].sort(([a],[b])=>a-b);
  }
  function editSpawns(scenes,p,scope,object,mode,value,gap,size) {
    check(Number.isInteger(object) && object>=0 && object<=0xffffffff,"Invalid object ID.");
    check(Number.isInteger(value),"Enter a whole number for the spawn value.");
    const stagger=mode==="Stagger", retime=stagger || mode==="Shift";
    const field=retime ? "Delay" : mode;
    check(spawnFields.includes(field),"Choose "+spawnFields.join(", ")+", Shift or Stagger.");
    if (stagger) {
      check(Number.isInteger(gap) && gap>0 && gap<=32767,"Use a wave gap from 1 to 32,767.");
      check(Number.isSafeInteger(size) && size>0,"Enter a positive whole number of spawns per wave.");
    }
    const {records,edits}=csvTable(null,p,"spawns",scenes);
    spawnOverrides(scenes,p); // Reject prior object edits whose rows are missing from this folder.
    const changes=[],rooms=new Set(),groups=new Map();
    let matched=0;
    for (const [label,row] of records) {
      const group=row.name+"#"+row.id.slice(0,row.id.lastIndexOf("/"));
      if (scope!=="all" && scope!==row.name && scope!==group) continue;
      if (row.field("Object")!==object) continue;
      matched++;
      if (!groups.has(group)) groups.set(group,[]);
      groups.get(group).push({label,row,before:row.field(field)});
    }
    check(matched,"No matching spawn rows. Check the room, group and object ID.");
    const timing=retime ? [] : undefined;
    for (const [group,rows] of groups) {
      // Stable sort keeps file order for simultaneous arrivals.
      if (stagger) rows.sort((a,b)=>a.before-b.before);
      const delays=[];
      for (const [i,{label,row,before}] of rows.entries()) {
        const target=stagger ? value+Math.floor(i/size)*gap : mode==="Shift" ? before+value : value;
        if (retime) {
          check(target>=0 && target<=32767,label+" would have delay "+target+". Keep delays from 0 to 32,767.");
          delays.push(target);
        }
        const after=row.field(field,target);
        if (before===after) continue;
        rooms.add(row.name);
        setCell(edits,changes,label,row,field,before,after);
      }
      if (retime) timing.push({group,before:delayCounts(rows.map(r=>r.before)),after:delayCounts(delays)});
    }
    const result={recipe:validate({...p,format,edits:[...edits.values()]}),changes,matched,rooms:rooms.size};
    if (retime) result.timing=timing;
    return result;
  }
  function exportCsv(original,p,name,scenes) {
    const {fields,records}=csvTable(original,p,name,scenes);
    const lines=[["Row",...fields].join(",")];
    for (const [label,row] of records) {
      lines.push([label,...fields.map(k=>row.fields.includes(k) ? row.field(k) : "NA")].join(","));
    }
    return lines.join("\r\n")+"\r\n";
  }
  const csvLimit=4*1024*1024;
  // Only row keys, field names and numbers are valid, so cells never contain commas or newlines.
  const cells=(line,limit)=>line.split(",",limit).map(v=>v.trim().replace(/^"([^"]*)"$/,"$1"));
  function csvName(text) {
    check(text.length<=csvLimit,"CSV exceeds 4 MiB.");
    const line=text.trim().split(/\r\n?|\n/,2)[1];
    check(line,"CSV needs a header and at least one data row.");
    return cells(line,1)[0].split("/")[0];
  }
  function importCsv(original,p,text,scenes) {
    const name=csvName(text);
    check(Object.hasOwn(tables,name) || Object.hasOwn(encounterSheets,name),"Unknown CSV table "+name);
    const {fields:allowed,records,edits}=csvTable(original,p,name,scenes);
    const lines=text.trim().split(/\r\n?|\n/,records.size+2);
    check(lines.length<=records.size+1,"Too many CSV rows for "+name+".");
    const [first,...fields]=cells(lines[0],allowed.length+2);
    check(first==="Row" && fields.length && new Set(fields).size===fields.length,
      "CSV needs Row and unique field names.");
    for (const k of fields) check(allowed.includes(k),"Unknown CSV field "+k+" for "+name);
    const changes=[];
    for (let i=1;i<lines.length;i++) {
      const [label,...values]=cells(lines[i],fields.length+2), row=records.get(label);
      const where="CSV line "+(i+1);
      check(row,where+" has an unknown or duplicate row.");
      records.delete(label);
      check(values.length===fields.length,where+" has the wrong number of cells.");
      fields.forEach((k,j)=>{
        const raw=values[j];
        if (!row.fields.includes(k)) {
          check(raw==="NA",where+" has no "+k+". Keep NA in this cell.");
          return;
        }
        check(raw.length<=64 && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw),where+" needs a number for "+k+".");
        const before=row.field(k);
        let after;
        try { after=row.field(k,Number(raw)); }
        catch (e) { throw Error(where+" · "+e.message); }
        check(after!==0 || !/[1-9]/.test(raw.split(/[eE]/)[0]),where+" is too small for "+k+".");
        if (before===after) return;
        setCell(edits,changes,label,row,k,before,after);
        // A full recipe can remove every old edit and add as many new ones.
        check(changes.length<=2*maxEdits,"CSV exceeds the recipe limit of 2,048 field edits.");
      });
    }
    return finishEdits(p,scenes,edits,changes);
  }
  // Verify the values that survive saving the recipe, including the sign of zero.
  function saved(p) {
    return JSON.parse(JSON.stringify(validate(p)));
  }
  function compare(original,bytes) {
    check(bytes.length===original.byteLength,"The modified archive has a different size.");
    // Use only the verified original's offsets, even when the input directory differs.
    const base=rows(original), updated=new DataView(original.buffer.slice(0));
    const after=rows(updated);
    new Uint8Array(updated.buffer).set(bytes);
    const p=blank();
    for (const [name,t] of Object.entries(base)) {
      for (const row of t.ids) for (const key of t.fields) {
        const value=after[name].field(row,key);
        if (value!==t.field(row,key)) p.edits.push([name,row,key,value]);
        check(p.edits.length<=maxEdits,"More than 2,048 changes. Compare a smaller edit.");
      }
    }
    const replay=new DataView(original.buffer.slice(0));
    tune(replay,saved(p));
    const rebuilt=new Uint8Array(replay.buffer);
    check(bytes.every((v,i)=>v===rebuilt[i]),"Changes outside supported battle fields. Nothing was imported.");
    return p.edits;
  }
  // Script addresses count 16-bit words after the 16-byte header.
  const at = pc => 16 + pc*2;
  const rankOffset = i=>at(24785+16*i), glowOffset=at(1091);
  // Timed comparisons push a regular range after the jump and a fixed time
  // or second range at its target. Always take offsets from the verified source.
  function pacingOffsets(path,script) {
    const rows=new Map(), word=pc=>script.getUint16(at(pc),true);
    for (const [id,base] of Object.entries(actors[path].pacing || {})) {
      const pc=Number(id), regular=pc+2, hard=regular+word(pc+1);
      const offsets={RegularMin:regular,RegularMax:regular+3};
      if (base.HardFixed) offsets.HardFixed=hard;
      else Object.assign(offsets,{HardMin:hard,HardMax:hard+3});
      check(word(pc)===0x47 && [10,12].includes(hard-regular),"Unexpected timed branch in "+path);
      for (const [key,start] of Object.entries(offsets)) {
        const offset=at(start+1);
        check(word(start)===0x10 && script.getFloat32(offset,true)===base[key],"Unexpected "+key+" in "+path);
        offsets[key]=offset;
      }
      rows.set(id,offsets);
    }
    return rows;
  }
  async function recover(read,paths,modified) {
    const p=blank(), pending=new Set();
    for (const path of paths) {
      check(!pending.has(path),"Duplicate file "+path);
      pending.add(path);
    }
    const blades=await recoverBlades(read,pending,modified,p);
    if (Object.keys(blades).length) p.blades=blades;
    for (const path of pending) {
      check(path===battle || path===style || archives.has(path) || Object.hasOwn(actors,path),
        "Unsupported file "+path+". Choose the extracted installed folder.");
      const original=await source(read,path);
      const bytes=await modified(path);
      check(bytes?.length===original.byteLength,"Missing or different size — "+path);
      if (bytes.every((v,i)=>v===original.getUint8(i))) continue;
      if (path===battle) {
        p.edits.push(...compare(original,bytes));
      } else {
        // Bind all offsets and row counts to the verified file before reading changed values.
        const file=blank();
        if (archives.has(path)) {
          recoverRows(path,original,bytes,file.edits,p.edits.length);
        }
        if (path===style) {
          const base=member(original,2), {byteOffset,byteLength}=base;
          const script=new DataView(bytes.buffer,bytes.byteOffset+byteOffset,byteLength);
          file.ranks=ranks.map((_,i)=>script.getFloat32(rankOffset(i),true));
          file.glow=script.getFloat32(glowOffset,true);
          for (const [k,pc] of Object.entries(meterPC)) {
            const offset=at(pc+1), value=script.getFloat32(offset,true);
            if (value!==base.getFloat32(offset,true)) (file.meter ??= {})[k]=value;
          }
        } else if (Object.hasOwn(actors,path)) {
          const {ordinal,helper,branches}=actors[path];
          const base=member(original,ordinal);
          const script=new DataView(bytes.buffer,bytes.byteOffset+base.byteOffset,base.byteLength);
          for (const [id,offsets] of pacingOffsets(path,base)) {
            for (const [k,offset] of Object.entries(offsets)) {
              const value=script.getFloat32(offset,true);
              if (value!==base.getFloat32(offset,true)) file.edits.push([path,id,k,value]);
            }
          }
          if (script.getUint32(at(helper+12),true)===0xfd) file.enemies.push(path);
          for (const [pc] of branches) {
            if (script.getUint32(at(pc-3),true)!==256) continue;
            const changed=script.getUint16(at(pc),true)!==base.getUint16(at(pc),true);
            file.edits.push([path,String(pc),"Harder",Number(changed)]);
          }
        }
        apply(path,original,saved(file));
        check(bytes.every((v,i)=>v===original.getUint8(i)),"Changes outside supported fields in "+path+". Nothing was imported.");
        if (path===style) {
          p.ranks=file.ranks;
          p.glow=file.glow;
          if (file.meter) p.meter=file.meter;
        }
        p.edits.push(...file.edits);
        p.enemies.push(...file.enemies);
      }
    }
    check(targets(p).length,"No changes found in the selected folder.");
    return p;
  }
  function apply(path,view,p) {
    if (path===battle) tune(view,p);
    else if (archives.has(path)) applyEncounter(path,view,p);
    if (path===style) {
      const script = member(view,2);
      p.ranks.forEach((value,i)=>script.setFloat32(rankOffset(i),value,true));
      script.setFloat32(glowOffset,p.glow,true);
      for (const [k,value] of Object.entries(p.meter || {})) {
        const pc=meterPC[k], offset=at(pc+1);
        check(script.getUint16(at(pc),true)===16 && script.getFloat32(offset,true)===meterDefaults[k],
          "Unexpected style setting "+k);
        script.setFloat32(offset,value,true);
      }
    } else if (Object.hasOwn(actors,path) && enemyFiles(p).includes(path)) {
      const {ordinal,helper,branches} = actors[path];
      const script = member(view,ordinal);
      const times=pacingOffsets(path,script);
      for (const [file,id,k,value] of p.edits)
        if (file===path && times.has(id) && k!=="Harder") script.setFloat32(times.get(id)[k],value,true);
      const standard=p.enemies.includes(path);
      check(script.getUint32(at(helper+12),true)===0xff,"Unexpected difficulty reader in "+path);
      if (standard) script.setUint16(at(helper+12),0xfd,true);
      const overrides=new Map(p.edits.filter(e=>e[0]===path && e[2]==="Harder").map(e=>[Number(e[1]),e[3]]));
      for (const [pc] of branches) {
        const op=script.getUint16(at(pc),true), operand=at(pc-3);
        check((op===0x47 || op===0x87) && script.getUint32(operand,true)===3,"Unexpected comparison in "+path);
        if (overrides.has(pc)) {
          // The masked difficulty is a byte. Comparing with 256 always takes the
          // nonmatching arm. Swap equal/unequal to force the matching arm instead.
          script.setUint16(operand,256,true);
          if (overrides.get(pc)) script.setUint16(at(pc),op===0x47 ? 0x87 : 0x47,true);
        } else if (standard) script.setUint16(operand,1,true);
      }
    }
  }
  async function attackPatch(read,p) {
    const paths=targets(p);
    check(paths.length===1 && paths[0]===battle && p.exp===1 && p.edits.length &&
      p.edits.every(([name,,field])=>name==="atkp" && ["Power","DriveDrain","RevengeDamage"].includes(field)),
      "Use a recipe with only attack Power, DriveDrain or RevengeDamage edits.");
    const {atkp}=tune(await source(read,battle),p);
    const identity=row=>"- Id: "+atkp.field(row,"Id")+"\n  SubId: "+atkp.field(row,"SubId");
    const unique=new Set(), repeated=new Set(), edits=new Map();
    for (const row of atkp.ids) {
      const key=identity(row);
      if (unique.has(key)) repeated.add(key);
      unique.add(key);
    }
    for (const [,row,field,value] of p.edits) {
      const key=identity(row);
      check(!repeated.has(key),"Attack row "+row+" has a repeated Id and SubId. Use a local build.");
      if (!edits.has(key)) edits.set(key,[key]);
      edits.get(key).push("  "+field+": "+value);
    }
    const enc=new TextEncoder();
    return new Map([["mod.yml",enc.encode("title: KHDMC Combat Tools - Custom\ndescription: Custom KH2 FM attack tuning.\ngame: kh2\nassets:\n- name: 00battle.bin\n  method: binarc\n  source:\n  - name: atkp\n    type: List\n    method: listpatch\n    source:\n    - name: attacks.yml\n      type: atkp\n")],
      ["attacks.yml",enc.encode([...edits.values()].flat().join("\n")+"\n")]]);
  }
  async function build(read,p) {
    const paths = targets(p).sort();
    check(paths.length,"Change a combat setting or assign a Keyblade first.");
    const output = new Map(), plan=keybladePlan(p.blades);
    let manifest = "title: KHDMC Combat Tools\nassets:\n";
    for (const path of paths) {
      if (plan.has(path)) {
        const bytes=await bladeOutput(read,path,plan.get(path));
        if (isModel(path) && p.edits.some(e=>e[0]===path)) applyEncounter(path,new DataView(bytes.buffer),p);
        output.set("installed/"+path,bytes);
      } else {
        const view = await source(read,path);
        apply(path,view,p);
        output.set("installed/"+path,new Uint8Array(view.buffer));
      }
      manifest += "- name: "+path+"\n  method: copy\n  source:\n  - name: installed/"+path+"\n";
    }
    output.set("mod.yml",new TextEncoder().encode(manifest));
    return output;
  }
  // Stored ZIP entries keep the same local export available offline in browsers and Node.
  function zip(entries) {
    const crc = Uint32Array.from({length:256},(_,n)=>{
      for (let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0);
      return n;
    });
    const records = Array.from(entries,([name,body])=>({name:new TextEncoder().encode(name),body}));
    const size = records.reduce((n,r)=>n+76+2*r.name.length+r.body.length,22);
    const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
    let pos=0;
    const u16 = n=>{view.setUint16(pos,n,true);pos+=2;};
    const u32 = n=>{view.setUint32(pos,n,true);pos+=4;};
    const put = b=>{bytes.set(b,pos);pos+=b.length;};
    function header(r) {
      u16(20); u16(0x800); u16(0); u16(0); u16(33);
      u32(r.crc); u32(r.body.length); u32(r.body.length); u16(r.name.length); u16(0);
    }
    for (const r of records) {
      let c=0xffffffff;
      for (const b of r.body) c=crc[(c^b)&255]^(c>>>8);
      r.crc=~c;
      r.offset=pos;
      u32(0x04034b50); header(r); put(r.name); put(r.body);
    }
    const start=pos;
    for (const r of records) {
      u32(0x02014b50); u16(20); header(r);
      u16(0); u16(0); u16(0); u32(0); u32(r.offset); put(r.name);
    }
    const length=pos-start;
    u32(0x06054b50); u32(0); u16(records.length); u16(records.length); u32(length); u32(start); u16(0);
    return bytes;
  }
  return {data,battle,system,systemFields,spellGroups,copySpell,spellEffect,volleyCase,volley,runVolley,spreadTest,objectFile,objectGroups,copyObject,objectReport,checkObjectSpawns,movementGroups,movementLinks,copyMovement,isHit,chainMotion,chainWeapon,chainPose,chainModel,isBladeModel,chainCase,runChain,pressBounds,pressScan,pressCsv,nextLink,openLink,breakoutRows,fitBreakout,bladeTrace,chainLua,controllerLua,spellCost,meterDefaults,styleRank,styleActions,styleCase,runStyle,styleLua,driveCommands,driveCase,runDrive,driveLua,cureForms,remedies,itemMotion,recoveryMotion,recoverySettings,windowPoint,travelPoint,pathCsv,pathEnd,mpCase,runMp,mpLua,incomingCase,incomingMp,runIncoming,levelCurve,abilityLabels,abilityReport,editAbility,routeGroups,editRoute,pickRoute,attackReport,editAttack,isModel,hitboxes,scaleHitboxes,isMotion,motionGroups,motionReport,shiftMotion,checkMotionEdits,keyblades,keybladeIndex,keybladePack,keybladePlan,assignKeyblade,archivePaths,encounter,applyEncounter,spawnFields,editSpawns,spawnOverrides,enemySpawns,enemyReport,enemyFiles,isScript,scalePacing,blank,recipeHistory,matches,source,rows,validate,merge,targets,tune,compare,editableFields,csvLimit,csvName,encounterSheets,encounterSheet,exportCsv,importCsv,recover,build,attackPatch,zip};
}

const Combat = typeof COMBAT_DATA !== "undefined" ? createCombatTools(COMBAT_DATA) : null;
if (typeof module !== "undefined") module.exports=createCombatTools;

if (typeof require === "function" && require.main===module) {
  const Combat = createCombatTools(require("./catalog.js"));
  const fs = require("node:fs"), path = require("node:path");
  async function main([root,recipe,out,...extra]) {
    const csv=recipe==="--export-csv" || recipe==="--import-csv";
    const spawnOutput=extra[1]==="Stagger" ? 5 : 3;
    const objectEdit=recipe==="--copy-object" || recipe==="--swap-object";
    const attackAction=recipe==="--remap-attack" ? "remap" : recipe==="--scale-attack" ? "scale" : null;
    const attackOutput=attackAction==="remap" ? 2 : 1;
    const valid=recipe==="--press-scan" ? out?.endsWith(".json") &&
        (extra.length===4 || extra.length===5 && extra[4].endsWith(".json")) &&
        extra.slice(0,3).every(k=>/^\d+$/.test(k)) && extra[3].endsWith(".csv") :
      recipe==="--fit-breakout" || recipe==="--open-link" || recipe==="--fit-blade" ? out?.endsWith(".json") &&
        (recipe==="--fit-breakout" ? /^(all|\d+(,\d+)*)$/.test(extra[0]) : /^\d+$/.test(extra[0])) &&
        (extra[1]==="preview" || extra[1]?.endsWith(".json")) && (extra.length===2 || extra.length===3 && extra[2].endsWith(".json")) :
      recipe==="--blade-path" || recipe==="--mp-path" ? out?.endsWith(".json") && extra[0]?.endsWith(".csv") &&
        (extra.length===1 || extra.length===2 && extra[1].endsWith(".json")) :
      recipe==="--controller-lua" || recipe==="--chain-lua" || recipe==="--drive-lua" || recipe==="--mp-lua" ? out?.endsWith(".json") && extra[0]?.endsWith(".lua") &&
        (extra.length===1 || extra.length===2 && extra[1].endsWith(".json")) :
      recipe==="--style-lua" ? out?.endsWith(".lua") && (!extra.length || extra.length===1 && extra[0].endsWith(".json")) :
      (recipe==="--style" || recipe==="--drive" || recipe==="--chain" || recipe==="--mp" || recipe==="--volley" || recipe==="--spread" || recipe==="--incoming" || recipe==="--pick-route") ? out?.endsWith(".json") && (!extra.length || extra.length===1 && extra[0].endsWith(".json")) :
      recipe==="--spell-view" ? out && /^\d+$/.test(extra[1]) && /^\d+$/.test(extra[2]) &&
        ([3,7].includes(extra.length) || [4,8].includes(extra.length) && extra.at(-1).endsWith(".json")) &&
        extra.slice(3,extra.length%2 ? extra.length : -1).every(v=>v.trim() && Number.isFinite(Number(v))) :
      recipe==="--spell-cost" ? /^\d+$/.test(out) && /^\d+$/.test(extra[1]) &&
        (extra.length===3 || extra.length===4 && extra[3].endsWith(".json")) &&
        (extra[2]==="preview" || extra[2].endsWith(".json")) :
      recipe==="--level-curve" ? (extra.length===5 || extra.length===6 && extra[5].endsWith(".json")) &&
        extra.slice(0,4).every(v=>/^\d+$/.test(v)) && (extra[4]==="preview" || extra[4].endsWith(".json")) :
      attackAction ? /^-?\d+$/.test(out) && /^\d+$/.test(extra[0]) &&
      (extra.length===attackOutput+1 || extra.length===attackOutput+2 && extra.at(-1).endsWith(".json")) &&
      (extra[attackOutput]==="preview" || extra[attackOutput].endsWith(".json")) :
      recipe==="--hitboxes" ? out && (!extra.length || extra.length===1 && extra[0].endsWith(".json")) :
      recipe==="--scale-hitboxes" ? out && (extra.length===3 || extra.length===4 && extra[3].endsWith(".json")) &&
        /^\d+$/.test(extra[0]) && /^\d+$/.test(extra[1]) && (extra[2]==="preview" || extra[2].endsWith(".json")) :
      recipe==="--motion" ? out && (extra.length===1 || extra.length===2 && extra[1].endsWith(".json")) :
      recipe==="--scale-pacing" ? out && (extra.length===3 || extra.length===4 && extra[3].endsWith(".json")) &&
        /^\d+$/.test(extra[1]) && (extra[2]==="preview" || extra[2].endsWith(".json")) :
      recipe==="--shift-motion" ? out && (extra.length===4 || extra.length===5 && extra[4].endsWith(".json")) &&
        /^-?\d+$/.test(extra[2]) && (extra[3]==="preview" || extra[3].endsWith(".json")) :
      (recipe==="--abilities" || recipe==="--routes" || recipe==="--attacks" || recipe==="--movement" || recipe==="--objects") ? !extra.length && (!out || out.endsWith(".json")) :
      ((recipe==="--edit-ability" && /^\d+$/.test(out)) || recipe==="--edit-route" || recipe==="--copy-movement" || recipe==="--copy-spell" || objectEdit) ? out && (extra.length===3 || extra.length===4 && extra[3].endsWith(".json")) &&
      (extra[2]==="preview" || extra[2].endsWith(".json")) :
      recipe==="--assign-keyblade" ? (extra.length===2 || extra.length===3 && extra[2].endsWith(".json")) &&
      (extra[1]==="preview" || extra[1].endsWith(".json")) :
      recipe==="--keyblades" ? out===undefined || extra.length===1 || extra.length===2 && extra[1].endsWith(".zip") :
      recipe==="--enemy-spawns" ? !extra.length && (!out || out.endsWith(".json")) :
      recipe==="--edit-spawns" ? (extra.length===spawnOutput+1 || extra.length===spawnOutput+2 && extra.at(-1).endsWith(".json")) &&
        (extra[spawnOutput]==="preview" || extra[spawnOutput].endsWith(".json")) &&
        /^[0-9]+$/.test(extra[0]) && extra.slice(2,spawnOutput).every(n=>/^-?[0-9]+$/.test(n)) :
      recipe==="--merge" ? out && extra[1]?.endsWith(".json") &&
      (extra.length===2 || extra.length===3 && ["--prefer-current","--prefer-incoming"].includes(extra[2])) :
      csv ? out && extra.length>=1 && extra.length<=2 && extra[0].endsWith(recipe==="--export-csv" ? ".csv" : ".json") :
      recipe==="--recover" ? out && extra.length===1 && extra[0].endsWith(".json") :
      !extra.length && (!out || recipe==="--inspect" || (recipe!=="--audit" && out.endsWith(".zip")));
    if (!root || !valid)
      throw Error("Usage: node combat.js <mod folder> [--audit | --volley case.json [recipe.json] | --spread case.json [recipe.json] | --spell-view magi/row spell frame blocks [x y radius halfHeight] [recipe.json] | --copy-spell from to spell preview|new.json [recipe.json] | --spell-cost magicRow row|spell cost preview|new.json [recipe.json] | --mp case.json [recipe.json] | --mp-lua case.json new.lua [recipe.json] | --mp-path case.json new.csv [recipe.json] | --incoming case.json [recipe.json] | --level-curve field from to first last preview|new.json [recipe.json] | --blade-path case.json new.csv [recipe.json] | --fit-blade case.json frame preview|new.json [recipe.json] | --chain case.json [recipe.json] | --press-scan case.json press first last new.csv [recipe.json] | --open-link case.json press preview|new.json [recipe.json] | --fit-breakout case.json row[,row...]|all preview|new.json [recipe.json] | --chain-lua case.json new.lua [recipe.json] | --controller-lua case.json new.lua [recipe.json] | --style case.json [recipe.json] | --style-lua new.lua [recipe.json] | --drive case.json [recipe.json] | --drive-lua case.json new.lua [recipe.json] | --abilities [recipe.json] | --edit-ability item scope value preview|new.json [recipe.json] | --routes [recipe.json] | --pick-route scenario.json [recipe.json] | --edit-route from to action preview|new.json [recipe.json] | --attacks [recipe.json] | --scale-attack ID percent preview|new.json [recipe.json] | --remap-attack ID destination scope preview|new.json [recipe.json] | --hitboxes path [recipe.json] | --scale-hitboxes path row percent preview|new.json [recipe.json] | --motion path slot [recipe.json] | --shift-motion path slot group offset preview|new.json [recipe.json] | --objects [recipe.json] | (--copy-object | --swap-object) sourceID targetID group preview|new.json [recipe.json] | --movement [recipe.json] | --copy-movement from to group preview|new.json [recipe.json] | --assign-keyblade appearance slot preview|new.json [recipe.json] | --keyblades [slot modified|models|full [new.zip]] | --scale-pacing action|all regular|harder|both percent preview|new.json [recipe.json] | --enemy-spawns [recipe.json] | --edit-spawns scope object (field value | Shift offset | Stagger start gap size) preview|new.json [recipe.json] | --merge current.json incoming.json new.json [--prefer-current | --prefer-incoming] | --inspect path | --export-csv table new.csv [recipe.json] | --import-csv file.csv new.json [recipe.json] | --recover installed new.json | recipe.json [new.zip]]");
    if ([Combat.battle,Combat.system,Combat.objectFile].some(name=>fs.existsSync(path.join(root,"installed",name)))) root=path.join(root,"installed");
    function read(key,dir=root,size=Combat.data.files[key]?.[0]) {
      const file=path.join(dir,key);
      if (!fs.existsSync(file) || fs.statSync(file).size!==size) return null;
      return fs.readFileSync(file);
    }
    function readRecipe(file) {
      if (fs.statSync(file).size>524288) throw Error("Recipe exceeds 512 KiB.");
      return JSON.parse(fs.readFileSync(file,"utf8"));
    }
    function loadPose(scenes,pose) {
      const file=path.join(root,pose);
      if (fs.existsSync(file)) {
        if (fs.statSync(file).size>536870912) throw Error("Pose exceeds 512 MiB.");
        const buf=fs.readFileSync(file);
        scenes.set(pose,new DataView(buf.buffer,buf.byteOffset,buf.length));
      }
    }
    async function loadScenes(sheet) {
      const scenes=new Map();
      for (const key of Combat.archivePaths) {
        const include=sheet==="hitboxes" ? Combat.isModel(key) : sheet==="windows" || sheet==="events" ? Combat.isMotion(key) : sheet==="objects" ? key===Combat.objectFile : Object.hasOwn(Combat.systemFields,sheet) ? key===Combat.system :
          key.startsWith(sheet==="spawns" ? "ard/" : "msn/");
        if (!include || !fs.existsSync(path.join(root,key))) continue;
        scenes.set(key,Combat.encounter(key,await Combat.source(read,key)));
      }
      return scenes;
    }
    async function objectScenes() {
      return new Map([...await loadScenes("objects"),...await loadScenes("prty"),...await loadScenes("spawns")]);
    }
    if (recipe==="--level-curve" || recipe==="--spell-cost") {
      const original=await Combat.source(read,Combat.battle), spells=recipe==="--spell-cost";
      const index=spells ? 2 : 4, output=extra[index], p=extra[index+1] ? readRecipe(extra[index+1]) : Combat.blank();
      const {recipe:next,changes,affected}=spells ?
        Combat.spellCost(original,await loadScenes("cmd"),p,out,extra[0],Number(extra[1])) :
        Combat.levelCurve(original,p,out,...extra.slice(0,4).map(Number));
      if (output==="preview") console.log(JSON.stringify({changes,affected},null,2));
      else {
        if (!changes.length) throw Error("Values already match. No file written.");
        if (Combat.targets(next).length) await Combat.build(read,next);
        fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
        console.log(changes.length,spells ? "cost edits written to" : "level edits written to",output);
      }
    } else if (recipe==="--incoming" || recipe==="--volley" || recipe==="--spread" || recipe==="--mp" || recipe==="--mp-path" || recipe==="--mp-lua") {
      const original=await Combat.source(read,Combat.battle), scenes=await loadScenes("item");
      const simulate=recipe==="--mp" ? Combat.runMp : recipe==="--volley" ? Combat.runVolley :
        recipe==="--spread" ? Combat.spreadTest : Combat.runIncoming;
      const input=readRecipe(out);
      const mp=(recipe==="--mp" || recipe==="--mp-path" || recipe==="--mp-lua") && Combat.mpCase(input);
      if (mp && mp.window) {
        const key=mp.window.path,model=key.replace(/\.mset$/,".mdlx"),pose=key.replace(/\.mset$/,".skrp");
        for (const file of [key,model]) scenes.set(file,Combat.encounter(file,await Combat.source(read,file)));
        loadPose(scenes,pose);
      }
      if (mp) {
        const motions=new Set();
        if (mp.events.some(e=>Object.hasOwn(Combat.remedies,e.action))) motions.add(Combat.itemMotion(mp.health?.form));
        if (mp.events.some(e=>e.action==="recover")) motions.add(Combat.recoveryMotion(mp.health.form));
        for (const key of motions) if (Combat.archivePaths.includes(key) && fs.existsSync(path.join(root,key)))
          scenes.set(key,Combat.encounter(key,await Combat.source(read,key)));
      }
      if (recipe==="--mp-path") {
        const run=Combat.runMp(original,scenes,extra[1] ? readRecipe(extra[1]) : Combat.blank(),input);
        fs.writeFileSync(extra[0],Combat.pathCsv(run.window),{flag:"wx"});
        console.log("Target path written to",extra[0]);
        return;
      }
      if (recipe==="--mp-lua") {
        const module=Combat.mpLua(original,scenes,extra[1] ? readRecipe(extra[1]) : Combat.blank(),input);
        fs.writeFileSync(extra[0],module,{flag:"wx"});
        console.log("MP module and replay written to",extra[0]);
        return;
      }
      const result=simulate(original,scenes,extra[0] ? readRecipe(extra[0]) : Combat.blank(),input);
      console.log(JSON.stringify(result,null,2));
      if (recipe!=="--spread" && result.failed.length) process.exitCode=2;
    } else if (recipe==="--style" || recipe==="--style-lua") {
      const p=extra[0] ? readRecipe(extra[0]) : Combat.blank();
      if (recipe==="--style-lua") {
        fs.writeFileSync(out,Combat.styleLua(p),{flag:"wx"});
        console.log("Standalone style module written to",out);
      } else {
        const result=Combat.runStyle(p,readRecipe(out));
        console.log(JSON.stringify(result,null,2));
        if (result.failed.length) process.exitCode=2;
      }
    } else if (recipe==="--press-scan" || recipe==="--fit-breakout" || recipe==="--open-link" || recipe==="--blade-path" || recipe==="--fit-blade" || recipe==="--chain" || recipe==="--chain-lua" || recipe==="--controller-lua" || recipe==="--drive" || recipe==="--drive-lua") {
      const original=await Combat.source(read,Combat.battle), scenes=await loadScenes("item");
      const drive=recipe.startsWith("--drive"),test=(drive ? Combat.driveCase : Combat.chainCase)(readRecipe(out));
      if (drive && test.mission) scenes.set(test.mission,Combat.encounter(test.mission,await Combat.source(read,test.mission)));
      const chain=drive ? test.chain : test;
      const required=!chain ? [] : chain.contact ? [Combat.chainMotion,Combat.chainWeapon] : [Combat.chainMotion];
      const delay=chain?.contact?.breakout?.delay;
      if (delay?.path && !required.includes(delay.path)) required.push(delay.path);
      if (chain?.contact?.blade) {
        required.push(Combat.chainModel,chain.contact.blade);
        loadPose(scenes,Combat.chainPose);
      }
      for (const path of required) scenes.set(path,Combat.encounter(path,await Combat.source(read,path)));
      if (recipe==="--press-scan" || recipe==="--fit-breakout" || recipe==="--open-link" || recipe==="--blade-path" || recipe==="--fit-blade") {
        const output=recipe==="--press-scan" ? 3 : recipe==="--blade-path" ? 0 : 1;
        const file=extra[output+1],p=file ? readRecipe(file) : Combat.blank();
        if (recipe==="--press-scan") {
          const rows=Combat.pressScan(original,scenes,p,test,...extra.slice(0,3).map(Number));
          fs.writeFileSync(extra[3],Combat.pressCsv(rows),{flag:"wx"});
          console.log(rows.length,"timing trials exported to",extra[3]);
        } else if (recipe==="--blade-path") {
          fs.writeFileSync(extra[0],Combat.bladeTrace(original,scenes,p,test).csv(),{flag:"wx"});
          console.log("Blade samples exported. Keep this CSV private.");
        } else {
          const {recipe:next,...report}=recipe==="--fit-breakout" ? Combat.fitBreakout(original,scenes,p,test,extra[0]) :
            recipe==="--open-link" ? Combat.openLink(original,scenes,p,test,Number(extra[0])) :
            Combat.bladeTrace(original,scenes,p,test).resize(Number(extra[0]));
          if (extra[1]==="preview") console.log(JSON.stringify(report,null,2));
          else {
            if (Combat.targets(next).length) await Combat.build(read,next);
            fs.writeFileSync(extra[1],JSON.stringify(next,null,2)+"\n",{flag:"wx"});
            console.log("Updated",report.model ?? report.path,"in",extra[1]);
          }
        }
        return;
      }
      if (recipe.endsWith("-lua")) {
        const p=extra[1] ? readRecipe(extra[1]) : Combat.blank();
        const controller=recipe==="--controller-lua";
        const module=drive ? Combat.driveLua(original,scenes,p,test) : controller ? Combat.controllerLua(original,scenes,p,test) :
          Combat.chainLua(Combat.runChain(original,scenes,p,test));
        fs.writeFileSync(extra[0],module,{flag:"wx"});
        console.log(drive ? "Drive module and replay written to" : controller ? "Combo controller written to" : "Combo timeline written to",extra[0]);
        return;
      }
      const result=(drive ? Combat.runDrive : Combat.runChain)(original,scenes,extra[0] ? readRecipe(extra[0]) : Combat.blank(),test);
      console.log(JSON.stringify(result,null,2));
      if (result.failed.length || result.contact?.failed.length) process.exitCode=2;
    } else if (recipe==="--abilities" || recipe==="--edit-ability") {
      const original=await Combat.source(read,Combat.battle), scenes=await loadScenes("item");
      const input=recipe==="--abilities" ? out : extra[3], p=input ? readRecipe(input) : Combat.blank();
      if (recipe==="--abilities") console.log(JSON.stringify(Combat.abilityReport(original,scenes,p,await Combat.abilityLabels(read)),null,2));
      else {
        const [scope,arg,output]=extra, value=/^\d+$/.test(arg) ? Number(arg) : arg;
        const {recipe:next,...report}=Combat.editAbility(original,scenes,p,Number(out),scope,value);
        if (output==="preview") console.log(JSON.stringify(report,null,2));
        else {
          if (!report.changes.length) throw Error("No ability changes. No file written.");
          if (Combat.targets(next).length) await Combat.build(read,next);
          fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
          console.log("Saved",report.changes.length,"ability changes to",output);
        }
      }
    } else if (recipe==="--routes" || recipe==="--pick-route" || recipe==="--edit-route") {
      const view=await Combat.source(read,Combat.battle);
      const input=recipe==="--routes" ? out : recipe==="--pick-route" ? extra[0] : extra[3];
      const p=input ? Combat.validate(readRecipe(input)) : Combat.blank();
      if (recipe==="--edit-route") {
        const [to,action,output]=extra;
        const {recipe:next,changes}=Combat.editRoute(view,p,out,to,action);
        if (output==="preview") {
          const aliases=Combat.rows(view).ptya.groups.find(a=>String(a[0])===out.split("/")[0]);
          console.log(JSON.stringify({aliases,changes},null,2));
        } else {
          if (!changes.length) throw Error("No route changes. No file written.");
          if (Combat.targets(next).length) await Combat.build(read,next);
          fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
          console.log("Saved",changes.length,"route changes to",output);
        }
      } else {
        const groups=Combat.routeGroups(Combat.tune(view,p).ptya);
        console.log(JSON.stringify(recipe==="--routes" ? groups : Combat.pickRoute(groups,readRecipe(out)),null,2));
      }
    } else if (recipe==="--attacks" || attackAction) {
      const input=attackAction ? extra[attackOutput+1] : out;
      const p=input ? readRecipe(input) : Combat.blank();
      const original=await Combat.source(read,Combat.battle), scenes=await loadScenes("windows");
      if (!attackAction) console.log(JSON.stringify(Combat.attackReport(original,scenes,p),null,2));
      else {
        const output=extra[attackOutput];
        const scope=attackAction==="remap" ? extra[1] : undefined;
        const {recipe:next,...report}=Combat.editAttack(original,scenes,p,Number(out),attackAction,Number(extra[0]),scope);
        if (output==="preview") console.log(JSON.stringify(report,null,2));
        else {
          if (!report.changes.length) throw Error("No attack changes. No file written.");
          if (Combat.targets(next).length) await Combat.build(read,next);
          fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
          console.log("Saved",report.changes.length,"field changes to",output,
            "after scanning",report.filesScanned,"motion files.");
        }
      }
    } else if (recipe==="--scale-pacing") {
      const [side,percent,output,input]=extra;
      const {changes,matched,recipe:next}=Combat.scalePacing(input ? readRecipe(input) : Combat.blank(),
        Object.keys(Combat.data.actors),out,side,Number(percent));
      if (output==="preview") console.log(JSON.stringify({matched,changes},null,2));
      else {
        if (!changes.length) throw Error("No timing changes. No file written.");
        fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
        console.log(changes.length,"timing edits written to",output);
      }
    } else if (recipe==="--hitboxes" || recipe==="--scale-hitboxes") {
      if (!Combat.archivePaths.includes(out) || !Combat.isModel(out)) throw Error("Choose a supported obj model.");
      const [row,percent,output]=extra, input=recipe==="--hitboxes" ? extra[0] : extra[3];
      const p=input ? readRecipe(input) : Combat.blank();
      const rows=Combat.encounter(out,await Combat.source(read,out));
      if (recipe==="--hitboxes") console.log(JSON.stringify(Combat.hitboxes(out,rows,p),null,2));
      else {
        const {recipe:next,changes,type,group}=Combat.scaleHitboxes(new Map([[out,rows]]),p,out,"shape/"+row,Number(percent));
        if (output==="preview") console.log(JSON.stringify({path:out,type,group,changes},null,2));
        else {
          if (!changes.length) throw Error("No size changes. No file written.");
          if (Combat.targets(next).length) await Combat.build(read,next);
          fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
          console.log(changes.length,"collision edits written to",output);
        }
      }
    } else if (recipe==="--motion" || recipe==="--shift-motion") {
      if (!Combat.archivePaths.includes(out) || !Combat.isMotion(out)) throw Error("Choose a supported obj/*.mset file.");
      const [slot,group,offset,output]=extra, input=recipe==="--motion" ? extra[1] : extra[4];
      const p=input ? readRecipe(input) : Combat.blank();
      const rows=Combat.encounter(out,await Combat.source(read,out));
      if (recipe==="--motion") console.log(JSON.stringify(Combat.motionReport(out,rows,p,slot),null,2));
      else {
        const {recipe:next,changes,slots}=Combat.shiftMotion(new Map([[out,rows]]),p,out,slot,group,Number(offset));
        if (output==="preview") console.log(JSON.stringify({path:out,slots,group,changes},null,2));
        else {
          if (!changes.length) throw Error("No matching timing changes. No file written.");
          if (Combat.targets(next).length) await Combat.build(read,next);
          fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
          console.log(changes.length,"timing edits written to",output);
        }
      }
    } else if (recipe==="--objects") {
      const p=out ? readRecipe(out) : Combat.blank();
      const scenes=await objectScenes();
      console.log(JSON.stringify(Combat.objectReport(scenes,p),null,2));
    } else if (objectEdit) {
      const swap=recipe==="--swap-object";
      const [to,group,output,input]=extra, p=input ? readRecipe(input) : Combat.blank();
      const scenes=output==="preview" ? await objectScenes() : await loadScenes("objects");
      const {recipe:next,changes}=Combat.copyObject(scenes,p,out,to,group,swap);
      if (output==="preview") {
        const before=Combat.objectReport(scenes,p), after=Combat.objectReport(scenes,next);
        const affected=(swap ? [out,to] : [to]).map(id=>({before:before.objects[id],after:after.objects[id]}));
        console.log(JSON.stringify({roomsScanned:before.roomsScanned,systemLoaded:before.systemLoaded,affected,changes},null,2));
      } else {
        if (!changes.length) throw Error("Object settings already match. No file written.");
        if (Combat.targets(next).length) await Combat.build(read,next);
        fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
        console.log(changes.length,"object edits written to",output);
      }
    } else if (recipe==="--spell-view") {
      const [group,frame,blocks]=extra, input=extra.length%2 ? null : extra.at(-1);
      const p=input ? Combat.validate(readRecipe(input)) : Combat.blank();
      const [x,y,r,h]=extra.slice(3,7).map(Number);
      const target=extra.length>=7 ? {x,y,r,h} : undefined;
      const view=await Combat.source(read,Combat.system);
      const row=Combat.applyEncounter(Combat.system,view,p).get(out);
      if (!row || !out.startsWith("magi/")) throw Error("Choose a spell tuning row.");
      console.log(JSON.stringify(Combat.spellEffect(out,group,row.field,Number(frame),Number(blocks),target),null,2));
    } else if (recipe==="--movement" || recipe==="--copy-movement" || recipe==="--copy-spell") {
      const [to,group,output]=extra, input=recipe==="--movement" ? out : extra[3];
      const p=input ? Combat.validate(readRecipe(input)) : Combat.blank();
      const view=await Combat.source(read,Combat.system);
      const rows=Combat.applyEncounter(Combat.system,new DataView(view.buffer.slice(0)),p);
      const spell=recipe==="--copy-spell";
      const objects=!spell && (recipe==="--movement" || output==="preview") && fs.existsSync(path.join(root,Combat.objectFile)) ?
        Combat.movementLinks(rows,await Combat.source(read,Combat.objectFile),p) : null;
      if (recipe==="--movement") {
        const report={};
        for (const [id,row] of rows) {
          if (!row.slots) continue;
          report[id]={label:row.label,slots:row.slots,objects:objects?.get(id),
            fields:Object.fromEntries(row.fields.map(k=>[k,row.field(k)]))};
        }
        console.log(JSON.stringify({objectTableLoaded:!!objects,rows:report},null,2));
      } else {
        const scenes=new Map([[Combat.system,Combat.encounter(Combat.system,view)]]);
        const copy=spell ? Combat.copySpell : Combat.copyMovement;
        const {recipe:next,changes}=copy(scenes,p,out,to,group);
        if (output==="preview") console.log(JSON.stringify(spell ? {from:out,to,group,changes} : {from:out,to,group,slots:rows.get(to).slots,
          objectTableLoaded:!!objects,objects:objects?.get(to),changes},null,2));
        else {
          if (!changes.length) throw Error("Values already match. No file written.");
          if (Combat.targets(next).length) await Combat.build(read,next);
          fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
          console.log(changes.length,spell ? "spell edits written to" : "movement edits written to",output);
        }
      }
    } else if (recipe==="--assign-keyblade") {
      const [slot,output,input]=extra;
      const {recipe:next,...report}=Combat.assignKeyblade(input ? readRecipe(input) : Combat.blank(),out,slot);
      if (output==="preview") console.log(JSON.stringify(report,null,2));
      else {
        if (!report.changes.length) throw Error("Appearance already assigned. No file written.");
        await Combat.build(read,next);
        fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
        console.log(report.changes.length,"Keyblade assignments written to",output);
      }
    } else if (recipe==="--keyblades") {
      const [mode,output]=extra;
      if (!output) console.log(JSON.stringify(Combat.keybladeIndex(out,mode),null,2));
      else {
        const pack=await Combat.keybladePack(read,out,mode);
        fs.writeFileSync(output,Combat.zip(pack),{flag:"wx"});
        console.log(pack.size,"verified files written to",output,"Keep this local pack private.");
      }
    } else if (recipe==="--enemy-spawns") {
      const p=out ? readRecipe(out) : Combat.blank();
      const matches=Combat.enemySpawns(await loadScenes("spawns"),p);
      if (!matches.roomsScanned) throw Error("Choose the source folder containing ard.");
      console.log(JSON.stringify(Combat.enemyReport(matches,Combat.enemyFiles(p)),null,2));
    } else if (recipe==="--edit-spawns") {
      const [object,mode]=extra, [output,input]=extra.slice(spawnOutput);
      const scenes=await loadScenes("spawns");
      const {recipe:next,changes,matched,rooms,timing}=Combat.editSpawns(scenes,input ? readRecipe(input) : Combat.blank(),
        out,Number(object),mode,...extra.slice(2,spawnOutput).map(Number));
      if (output==="preview") {
        console.log(JSON.stringify({verifiedRooms:scenes.size,matched,rooms,changes,timing},null,2));
      } else {
        if (!changes.length) throw Error("Matching rows already have the requested values. No file written.");
        if (Combat.targets(next).length) await Combat.build(read,next);
        fs.writeFileSync(output,JSON.stringify(next,null,2)+"\n",{flag:"wx"});
        console.log(changes.length,"spawn edits across",rooms,"rooms.",scenes.size,"rooms verified. Recipe written to",output);
      }
    } else if (recipe==="--merge") {
      const [incoming,output,preference]=extra;
      const conflicts=[];
      const p=Combat.merge(readRecipe(out),readRecipe(incoming),conflict=>{
        conflicts.push(conflict);
        return preference==="--prefer-incoming" ? "incoming" : "current";
      });
      if (conflicts.length && !preference) {
        for (const {name,current,incoming} of conflicts)
          console.error(JSON.stringify(name),"current",current,"incoming",incoming);
        throw Error(conflicts.length+" conflicts. Resolve in the editor or use --prefer-current or --prefer-incoming. No file written.");
      }
      if (Combat.targets(p).length) await Combat.build(read,p);
      fs.writeFileSync(output,JSON.stringify(p,null,2)+"\n",{flag:"wx"});
      console.log(conflicts.length,"conflicts resolved. Merged recipe written to",output);
    } else if (csv) {
      const p=extra[1] ? readRecipe(extra[1]) : Combat.blank();
      let text, original, name=out;
      if (recipe==="--import-csv") {
        if (fs.statSync(out).size>Combat.csvLimit) throw Error("CSV exceeds 4 MiB.");
        text=fs.readFileSync(out,"utf8");
        name=Combat.csvName(text);
      }
      let scenes;
      if (name==="pacing") scenes=new Map();
      else if (Object.hasOwn(Combat.encounterSheets,name)) scenes=await loadScenes(name);
      else original=await Combat.source(read,Combat.battle);
      if (recipe==="--export-csv") {
        fs.writeFileSync(extra[0],Combat.exportCsv(original,p,name,scenes),{flag:"wx"});
        console.log("Table exported. Keep this CSV private.");
      } else {
        const result=Combat.importCsv(original,p,text,scenes);
        fs.writeFileSync(extra[0],JSON.stringify(result.recipe,null,2)+"\n",{flag:"wx"});
        console.log(result.changes.length,"cells changed. Recipe written to",extra[0]);
      }
    } else if (recipe==="--audit") {
      let bad=0;
      for (const key of Object.keys(Combat.data.files)) {
        const bytes=read(key);
        if (!bytes || !await Combat.matches(bytes,key)) {
          bad++;
          console.error("Missing or different",key);
        }
      }
      console.log(Object.keys(Combat.data.files).length,"paths checked,",bad,"mismatches");
      if (bad) process.exitCode=1;
    } else if (recipe==="--recover") {
      const paths=[];
      for (const entry of fs.readdirSync(out,{recursive:true,withFileTypes:true})) {
        if (entry.isDirectory()) continue;
        if (!entry.isFile()) throw Error("Select regular files only.");
        paths.push(path.relative(out,path.join(entry.parentPath,entry.name)).split(path.sep).join("/"));
      }
      const p=await Combat.recover(read,paths.sort(),(key,size)=>read(key,out,size));
      fs.writeFileSync(extra[0],JSON.stringify(p,null,2)+"\n",{flag:"wx"});
      console.log(Combat.targets(p).length,"changed files recovered to",extra[0]);
    } else if (recipe==="--inspect") {
      if (Object.hasOwn(Combat.data.actors,out)) {
        await Combat.source(read,out);
        const {ids,branches,pacing}=Combat.data.actors[out];
        console.log(JSON.stringify({path:out,object:Number(ids),checks:branches.map(([pc,action,effect])=>({pc,action,effect,pacing:pacing?.[pc]}))},null,2));
        return;
      }
      if (!Combat.archivePaths.includes(out)) throw Error("Choose 03system.bin, 00objentry.bin or a supported model, motion, room, mission or enemy script path.");
      const rows=Combat.encounter(out,await Combat.source(read,out));
      for (const [id,row] of rows) console.log(id,row.motion ? row.motion.names.join("/")+" · slots "+row.motion.slots.join(",")+" · "+row.label : row.label,JSON.stringify(Object.fromEntries(row.fields.map(k=>[k,row.field(k)]))));
    } else if (!recipe) {
      const grid=Combat.rows(await Combat.source(read,Combat.battle));
      for (const [key,t] of Object.entries(grid)) console.log(key,t.ids.length,"rows",t.fields.join(" "));
    } else {
      const p=readRecipe(recipe);
      const entries=await Combat.build(read,p);
      console.log(entries.size-1,"files checked and built in memory");
      if (out) {
        fs.writeFileSync(out,Combat.zip(entries),{flag:"wx"});
        console.log("Local OpenKH overlay written to",out);
      }
    }
  }
  main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
