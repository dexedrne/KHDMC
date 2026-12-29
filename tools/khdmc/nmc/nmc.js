"use strict";
// NMC recipes and physical layouts adapted from dexedrne/nmc-decomposed. See NOTICE.txt.
function createWorkshop(data) {
  const {files,tables,actors,style,ranks,recovery} = data;
  const battle = "00battle.bin";
  const types = {B:"Uint8",b:"Int8",H:"Uint16",h:"Int16",I:"Uint32",i:"Int32",f:"Float32"};
  const check = (ok,message) => { if (!ok) throw Error(message); };
  const format = "khdmc-nmc/1";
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
    check(bytes && await matches(bytes,path),"Missing or incompatible NMC file — " + path);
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
  function validate(p) {
    const schema = Object.keys(blank());
    check(p?.format === format && Object.keys(p).every(k=>schema.includes(k)),"Choose a KHDMC NMC recipe.");
    check(Number.isInteger(p.exp) && p.exp>=0 && p.exp<=65,"EXP must be an integer from 0 through 65.");
    const exact = n => Number.isFinite(n) && Math.fround(n) === n;
    check(Array.isArray(p.ranks) && p.ranks.length===6,"Six rank thresholds required.");
    p.ranks.forEach((n,i)=>check(exact(n) && n>recovery[i] && n<=recovery[i+1],
      "Rank "+(i+1)+" must be above "+recovery[i]+" and at most "+recovery[i+1]+" (exact float32)."));
    check(exact(p.glow) && p.glow>=0 && p.glow<10000,"Glow must be 0 to below 10,000 (exact float32).");
    check(Array.isArray(p.enemies) && new Set(p.enemies).size===p.enemies.length &&
      p.enemies.every(k=>typeof k==="string" && Object.hasOwn(actors,k)),"Unknown or duplicate enemy.");
    check(Array.isArray(p.edits) && p.edits.length<=2048,"Use up to 2,048 field edits.");
    const seen = new Set();
    for (const edit of p.edits) {
      check(Array.isArray(edit) && edit.length===4 && typeof edit[0]==="string" && Object.hasOwn(tables,edit[0]) &&
        typeof edit[1]==="string" && typeof edit[2]==="string" && Number.isFinite(edit[3]),"Invalid battle edit.");
      const key = JSON.stringify(edit.slice(0,3));
      check(!seen.has(key),"Duplicate battle field.");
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
    if (p.edits.length || p.exp!==1) paths.push(battle);
    if (p.glow!==5500 || p.ranks.some((n,i)=>n!==ranks[i])) paths.push(style);
    return paths.concat(p.enemies);
  }
  function tune(view,p) {
    const grid = rows(view);
    if (p.exp!==1) {
      const {ids,field} = grid.enmp;
      for (const id of ids) field(id,"Experience",field(id,"Experience")*p.exp);
    }
    for (const [name,id,key,value] of p.edits) grid[name].field(id,key,value);
    return grid;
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
        check(p.edits.length<=2048,"More than 2,048 changes. Compare a smaller edit.");
      }
    }
    const replay=new DataView(original.buffer.slice(0));
    tune(replay,validate(p));
    const rebuilt=new Uint8Array(replay.buffer);
    check(bytes.every((v,i)=>v===rebuilt[i]),"Changes outside supported battle fields. Nothing was imported.");
    return p.edits;
  }
  async function build(read,p) {
    const paths = targets(p);
    check(paths.length,"Change a battle field, rank, reward or enemy first.");
    const output = new Map();
    let manifest = "title: KHDMC NMC Workshop\nassets:\n";
    for (const path of paths) {
      const view = await source(read,path);
      if (path===battle) tune(view,p);
      else {
        // NMC script addresses count 16-bit words after the 16-byte header.
        const at = pc => 16 + pc*2;
        if (path===style) {
          const script = member(view,2);
          p.ranks.forEach((value,i)=>script.setFloat32(at(24785+16*i),value,true));
          script.setFloat32(at(1091),p.glow,true);
        } else {
          const {ordinal,helper,branches} = actors[path];
          const script = member(view,ordinal);
          // Both Standard (1) and Less Than Nothing (3) now take the harder branch.
          script.setUint16(at(helper+12),0xfd,true);
          for (const [pc] of branches) script.setUint16(at(pc-3),1,true);
        }
      }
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
  return {data,battle,blank,matches,source,rows,validate,merge,targets,tune,compare,build,zip};
}

const NMC = typeof NMC_DATA !== "undefined" ? createWorkshop(NMC_DATA) : null;
if (typeof module !== "undefined") module.exports=createWorkshop;

if (typeof require === "function" && require.main===module) {
  const NMC = createWorkshop(require("./catalog.js"));
  const fs = require("node:fs"), path = require("node:path");
  async function main([root,recipe,out,...extra]) {
    if (!root || extra.length || (out && (recipe==="--audit" || !out.endsWith(".zip"))))
      throw Error("Usage: node nmc.js <NMC folder> [--audit | recipe.json [new.zip]]");
    if (fs.existsSync(path.join(root,"installed","00battle.bin"))) root=path.join(root,"installed");
    function read(key) {
      const file=path.join(root,key);
      if (!fs.existsSync(file) || fs.statSync(file).size!==NMC.data.files[key][0]) return null;
      return fs.readFileSync(file);
    }
    if (recipe==="--audit") {
      let bad=0;
      for (const key of Object.keys(NMC.data.files)) {
        const bytes=read(key);
        if (!bytes || !await NMC.matches(bytes,key)) {
          bad++;
          console.error("Missing or different",key);
        }
      }
      console.log(Object.keys(NMC.data.files).length,"paths checked,",bad,"mismatches");
      if (bad) process.exitCode=1;
    } else if (!recipe) {
      const grid=NMC.rows(await NMC.source(read,NMC.battle));
      for (const [key,t] of Object.entries(grid)) console.log(key,t.ids.length,"rows",t.fields.join(" "));
    } else {
      if (fs.statSync(recipe).size>524288) throw Error("Recipe exceeds 512 KiB.");
      const p=JSON.parse(fs.readFileSync(recipe,"utf8"));
      const entries=await NMC.build(read,p);
      console.log(entries.size-1,"files checked and built in memory");
      if (out) {
        fs.writeFileSync(out,NMC.zip(entries),{flag:"wx"});
        console.log("Local OpenKH overlay written to",out);
      }
    }
  }
  main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
