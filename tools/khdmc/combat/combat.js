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
  function member(view,i) {
    const dir = 16 + i*16;
    return new DataView(view.buffer,view.getUint32(dir+8,true),view.getUint32(dir+12,true));
  }
  function rows(view) {
    const result = {};
    for (let i=0; i<view.getUint32(4,true); i++) {
      const name = String.fromCharCode(...new Uint8Array(view.buffer,20+16*i,4));
      if (!Object.hasOwn(tables,name)) continue;
      const part = member(view,i), count = part.getUint32(4,true);
      const [stride,fields] = tables[name], offsets = new Map();
      function add(start,n,prefix) {
        check(start+n*stride <= part.byteLength,"Incomplete " + name);
        for (let k=0; k<n; k++) offsets.set(prefix+k,start+k*stride);
      }
      if (name === "ptya" || name === "lvup") {
        const seen = new Set();
        for (let j=0; j<count; j++) {
          const at = part.getUint32(8+4*j,true) * (name === "lvup" ? 4 : 1);
          if (!at || seen.has(at)) continue;
          seen.add(at);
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
          part["set"+type](at,value,true);
          check(type === "Float32" || part["get"+type](at,true) === value,key + " is outside " + type + " range");
        }
        return part["get"+type](at,true);
      }
      result[name] = {ids:[...offsets.keys()],fields:Object.keys(fields),field};
    }
    return result;
  }
  const archivePaths=Object.keys(files).filter(k=>files[k][2]==="rooms" || k.startsWith("msn/") && k.endsWith(".bar"));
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
    check(archives.has(path),"Unsupported encounter archive");
    const rows=new Map();
    function add(id,label,part,at,fields) {
      function field(key,value,preview=false) {
        check(Object.hasOwn(fields,key),"Unknown encounter field "+key);
        const [delta,fmt]=fields[key], type=types[fmt];
        if (value!==undefined) {
          check(Number.isFinite(value),"Invalid "+key);
          const test=new DataView(new ArrayBuffer(4));
          test["set"+type](0,value,true);
          const stored=test["get"+type](0,true);
          check(Number.isFinite(stored) && (fmt==="f" || stored===value),key+" is outside "+type+" range");
          if (preview) return stored;
          part["set"+type](at+delta,stored,true);
        }
        return part["get"+type](at+delta,true);
      }
      rows.set(id,{label,fields:Object.keys(fields),field});
    }
    if (path.startsWith("msn/")) {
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
  function applyEncounter(path,view,p) {
    const rows=encounter(path,view);
    for (const [file,id,key,value] of p.edits) {
      if (file!==path) continue;
      check(rows.has(id),"Unknown encounter row "+id+" in "+file);
      rows.get(id).field(key,value);
    }
    return rows;
  }
  function validate(p) {
    const schema = Object.keys(blank());
    check((p?.format === format || p?.format === "khdmc-nmc/1") && Object.keys(p).every(k=>schema.includes(k)),"Choose a KHDMC combat recipe.");
    check(Number.isInteger(p.exp) && p.exp>=0 && p.exp<=65,"EXP must be an integer from 0 through 65.");
    const exact = n => Number.isFinite(n) && Math.fround(n) === n;
    check(Array.isArray(p.ranks) && p.ranks.length===6,"Six rank thresholds required.");
    p.ranks.forEach((n,i)=>check(exact(n) && n>recovery[i] && n<=recovery[i+1],
      "Rank "+(i+1)+" must be above "+recovery[i]+" and at most "+recovery[i+1]+" (exact float32)."));
    check(exact(p.glow) && p.glow>=0 && p.glow<10000,"Glow must be 0 to below 10,000 (exact float32).");
    check(Array.isArray(p.enemies) && new Set(p.enemies).size===p.enemies.length &&
      p.enemies.every(k=>typeof k==="string" && Object.hasOwn(actors,k)),"Unknown or duplicate enemy.");
    check(Array.isArray(p.edits) && p.edits.length<=maxEdits,"Use up to 2,048 field edits.");
    const seen = new Set();
    for (const edit of p.edits) {
      check(Array.isArray(edit) && edit.length===4 && typeof edit[0]==="string" && (Object.hasOwn(tables,edit[0]) || archives.has(edit[0])) &&
        typeof edit[1]==="string" && typeof edit[2]==="string" && Number.isFinite(edit[3]),"Invalid field edit.");
      const key = JSON.stringify(edit.slice(0,3));
      check(!seen.has(key),"Duplicate field edit.");
      seen.add(key);
    }
    return p;
  }
  function merge(left,right) {
    validate(left);
    validate(right);
    function combine(name,a,b,base) {
      if (a===base) return b;
      check(b===base || a===b,"Conflict at "+name+" ("+a+" vs "+b+"). No edits merged.");
      return a;
    }
    const p=blank();
    p.exp=combine("EXP",left.exp,right.exp,1);
    p.glow=combine("glow",left.glow,right.glow,5500);
    p.ranks=ranks.map((value,i)=>combine("rank "+(i+1),left.ranks[i],right.ranks[i],value));
    p.enemies=[...new Set([...left.enemies,...right.enemies])];
    const fields=new Map();
    for (const edit of [...left.edits,...right.edits]) {
      const key=JSON.stringify(edit.slice(0,3));
      if (fields.has(key)) combine(edit.slice(0,3).join(" / "),fields.get(key),edit[3]);
      else p.edits.push(edit);
      fields.set(key,edit[3]);
    }
    return validate(p);
  }
  function targets(p) {
    validate(p);
    const paths = [];
    if (p.edits.some(([name])=>!archives.has(name)) || p.exp!==1) paths.push(battle);
    if (p.glow!==5500 || p.ranks.some((n,i)=>n!==ranks[i])) paths.push(style);
    return paths.concat(p.enemies,[...new Set(p.edits.map(e=>e[0]).filter(name=>archives.has(name)))]);
  }
  function tune(view,p) {
    const grid = rows(view);
    if (p.exp!==1) {
      const {ids,field} = grid.enmp;
      for (const id of ids) field(id,"Experience",field(id,"Experience")*p.exp);
    }
    for (const [name,id,key,value] of p.edits) if (!archives.has(name)) grid[name].field(id,key,value);
    return grid;
  }
  function editableFields(name) {
    check(Object.hasOwn(tables,name),"Unknown battle table "+name);
    return Object.keys(tables[name][1]).filter(k=>!k.startsWith("Padding"));
  }
  function exportCsv(original,p,name) {
    const fields=editableFields(name);
    const t=tune(new DataView(original.buffer.slice(0)),validate(p))[name];
    const lines=[["Row",...fields].join(",")];
    for (const id of t.ids) lines.push([name+"/"+id,...fields.map(k=>t.field(id,k))].join(","));
    return lines.join("\r\n")+"\r\n";
  }
  const csvLimit=4*1024*1024;
  function importCsv(original,p,text) {
    check(text.length<=csvLimit,"CSV exceeds 4 MiB.");
    // Only row keys, field names and numbers are valid, so cells never contain commas or newlines.
    const grid=rows(original);
    const maxColumns=Math.max(...Object.values(grid).map(t=>t.fields.length))+1;
    const maxRows=Math.max(...Object.values(grid).map(t=>t.ids.length));
    const cells=line=>line.split(",",maxColumns+1).map(v=>v.trim().replace(/^"([^"]*)"$/,"$1"));
    const lines=text.trim().split(/\r\n?|\n/,maxRows+2);
    check(lines.length<=maxRows+1,"Too many CSV rows for a battle table.");
    const [first,...fields]=cells(lines[0]);
    check(lines.length>1 && first==="Row" && fields.length && new Set(fields).size===fields.length,
      "CSV needs Row, unique field names and at least one data row.");
    const name=cells(lines[1])[0].split("/")[0];
    check(Object.hasOwn(tables,name),"Unknown CSV table "+name);
    const allowed=editableFields(name);
    for (const k of fields) check(allowed.includes(k),"Unknown CSV field "+k+" for "+name);
    const base=grid[name], current=tune(new DataView(original.buffer.slice(0)),validate(p))[name];
    const remaining=new Set(current.ids);
    const edits=new Map(p.edits.map(e=>[JSON.stringify(e.slice(0,3)),e])), changes=[];
    for (let i=1;i<lines.length;i++) {
      const [label,...values]=cells(lines[i]), id=label.slice(name.length+1);
      const where="CSV line "+(i+1);
      check(label.startsWith(name+"/") && remaining.delete(id),where+" has an unknown or duplicate row.");
      check(values.length===fields.length,where+" has the wrong number of cells.");
      fields.forEach((k,j)=>{
        const raw=values[j];
        check(raw.length<=64 && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw),where+" needs a number for "+k+".");
        const before=current.field(id,k);
        let after;
        try { after=current.field(id,k,Number(raw)); }
        catch (e) { throw Error(where+" · "+e.message); }
        check(after!==0 || !/[1-9]/.test(raw.split(/[eE]/)[0]),where+" is too small for "+k+".");
        if (before===after) return;
        const key=JSON.stringify([name,id,k]);
        const fallback=base.field(id,k)*(name==="enmp" && k==="Experience" ? p.exp : 1);
        if (after===fallback) edits.delete(key);
        else edits.set(key,[name,id,k,after]);
        changes.push([label,k,before,after]);
        // A full recipe can remove every old edit and add as many new ones.
        check(changes.length<=2*maxEdits,"CSV exceeds the recipe limit of 2,048 field edits.");
      });
    }
    return {recipe:validate({...p,format,edits:[...edits.values()]}),changes};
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
  async function recover(read,paths,modified) {
    const p=blank(), seen=new Set();
    for (const path of paths) {
      check(path===battle || path===style || archives.has(path) || Object.hasOwn(actors,path),
        "Unsupported file "+path+". Choose the extracted installed folder.");
      check(!seen.has(path),"Duplicate file "+path);
      seen.add(path);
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
          const copy=new DataView(original.buffer.slice(0));
          const before=encounter(path,original), after=encounter(path,copy);
          new Uint8Array(copy.buffer).set(bytes);
          for (const [id,row] of after) for (const key of row.fields) {
            const value=row.field(key);
            if (value!==before.get(id).field(key)) file.edits.push([path,id,key,value]);
            check(p.edits.length+file.edits.length<=maxEdits,"More than 2,048 changes. Recover a smaller set.");
          }
        } else if (path===style) {
          const {byteOffset,byteLength}=member(original,2);
          const script=new DataView(bytes.buffer,bytes.byteOffset+byteOffset,byteLength);
          file.ranks=ranks.map((_,i)=>script.getFloat32(rankOffset(i),true));
          file.glow=script.getFloat32(glowOffset,true);
        } else {
          file.enemies.push(path);
        }
        apply(path,original,saved(file));
        check(bytes.every((v,i)=>v===original.getUint8(i)),"Changes outside supported fields in "+path+". Nothing was imported.");
        if (path===style) {
          p.ranks=file.ranks;
          p.glow=file.glow;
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
    else if (path===style) {
      const script = member(view,2);
      p.ranks.forEach((value,i)=>script.setFloat32(rankOffset(i),value,true));
      script.setFloat32(glowOffset,p.glow,true);
    } else {
      const {ordinal,helper,branches} = actors[path];
      const script = member(view,ordinal);
      // Both Standard (1) and Less Than Nothing (3) now take the harder branch.
      script.setUint16(at(helper+12),0xfd,true);
      for (const [pc] of branches) script.setUint16(at(pc-3),1,true);
    }
  }
  async function build(read,p) {
    const paths = targets(p);
    check(paths.length,"Change a battle field, rank, reward or enemy first.");
    const output = new Map();
    let manifest = "title: KHDMC Combat Tools\nassets:\n";
    for (const path of paths) {
      const view = await source(read,path);
      apply(path,view,p);
      output.set("installed/"+path,new Uint8Array(view.buffer));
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
  return {data,battle,archivePaths,encounter,applyEncounter,blank,matches,source,rows,validate,merge,targets,tune,compare,editableFields,csvLimit,exportCsv,importCsv,recover,build,zip};
}

const Combat = typeof COMBAT_DATA !== "undefined" ? createCombatTools(COMBAT_DATA) : null;
if (typeof module !== "undefined") module.exports=createCombatTools;

if (typeof require === "function" && require.main===module) {
  const Combat = createCombatTools(require("./catalog.js"));
  const fs = require("node:fs"), path = require("node:path");
  async function main([root,recipe,out,...extra]) {
    const csv=recipe==="--export-csv" || recipe==="--import-csv";
    const valid=csv ? out && extra.length>=1 && extra.length<=2 && extra[0].endsWith(recipe==="--export-csv" ? ".csv" : ".json") :
      recipe==="--recover" ? out && extra.length===1 && extra[0].endsWith(".json") :
      !extra.length && (!out || recipe==="--inspect" || (recipe!=="--audit" && out.endsWith(".zip")));
    if (!root || !valid)
      throw Error("Usage: node combat.js <mod folder> [--audit | --inspect path | --export-csv table new.csv [recipe.json] | --import-csv file.csv new.json [recipe.json] | --recover installed new.json | recipe.json [new.zip]]");
    if (fs.existsSync(path.join(root,"installed","00battle.bin"))) root=path.join(root,"installed");
    function read(key,dir=root) {
      const file=path.join(dir,key);
      if (!fs.existsSync(file) || fs.statSync(file).size!==Combat.data.files[key][0]) return null;
      return fs.readFileSync(file);
    }
    function readRecipe(file) {
      if (fs.statSync(file).size>524288) throw Error("Recipe exceeds 512 KiB.");
      return JSON.parse(fs.readFileSync(file,"utf8"));
    }
    if (csv) {
      const original=await Combat.source(read,Combat.battle);
      const p=extra[1] ? readRecipe(extra[1]) : Combat.blank();
      if (recipe==="--export-csv") {
        fs.writeFileSync(extra[0],Combat.exportCsv(original,p,out),{flag:"wx"});
        console.log("Table exported. Keep this CSV private.");
      } else {
        if (fs.statSync(out).size>Combat.csvLimit) throw Error("CSV exceeds 4 MiB.");
        const result=Combat.importCsv(original,p,fs.readFileSync(out,"utf8"));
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
      const p=await Combat.recover(read,paths.sort(),key=>read(key,out));
      fs.writeFileSync(extra[0],JSON.stringify(p,null,2)+"\n",{flag:"wx"});
      console.log(Combat.targets(p).length,"changed files recovered to",extra[0]);
    } else if (recipe==="--inspect") {
      if (!Combat.archivePaths.includes(out)) throw Error("Choose a supported room or mission path.");
      const rows=Combat.encounter(out,await Combat.source(read,out));
      for (const [id,row] of rows) console.log(id,row.label,JSON.stringify(Object.fromEntries(row.fields.map(k=>[k,row.field(k)]))));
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
