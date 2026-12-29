"use strict";
(() => {
  const $ = id=>document.getElementById(id);
  if (!NMC) {
    $("status").textContent="Missing catalog.js. Copy scripts/catalog.js from the Tools release next to workshop.html and reload.";
    return;
  }
  const {files,tables,actors,ranks,recovery} = NMC.data;
  const names = {
    atkp:"Attacks",ptya:"Combo routes",enmp:"Enemies",plrp:"Players",magc:"Magic",limt:"Limits",
    lvup:"Level ups",fmlv:"Form levels",przt:"Drops",bons:"Bonuses",btlv:"Battle levels",vtbl:"Voice weights"
  };
  let recipe = NMC.blank(), local = new Map(), original, base, edited, selected, page;
  const paths = Object.keys(files);
  function node(tag,text,cls) {
    const n=document.createElement(tag);
    if (text!==undefined) n.textContent=text;
    if (cls) n.className=cls;
    return n;
  }
  function status(text="",bad=false) {
    $("status").className=bad ? "bad" : "";
    $("status").textContent=text;
  }
  function download(name,body) {
    const a=node("a");
    a.href=URL.createObjectURL(new Blob([body],{type:"application/octet-stream"}));
    a.download=name;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  function json(name,obj) { download(name,JSON.stringify(obj,null,2)+"\n"); }
  function reader(map) {
    return async key=>{
      const file=map.get(key);
      if (!file || file.size!==files[key][0]) return null;
      return new Uint8Array(await file.arrayBuffer());
    };
  }
  function grid(p,view=original) {
    NMC.validate(p);
    if (p.edits.length && !view) throw Error("Open the matching 00battle.bin before loading battle edits.");
    return view && NMC.tune(new DataView(view.buffer.slice(0)),p);
  }
  function input(button,id,fn) {
    $(button).onclick=()=>$(id).click();
    $(id).onchange=async ()=>{
      const list=Array.from($(id).files);
      $(id).value="";
      if (!list.length) return;
      try {await fn(list);} catch(e) {status(e.message,true);}
    };
  }
  async function load(list) {
    const map=new Map();
    for (const f of list) {
      const key=f.webkitRelativePath ? f.webkitRelativePath.split("/").slice(1).join("/") : f.name;
      if (Object.hasOwn(files,key)) map.set(key,f);
    }
    if (!map.size) throw Error("Choose 00battle.bin or the folder containing it.");
    const view=map.has(NMC.battle) ? await NMC.source(reader(map),NMC.battle) : null;
    edited=grid(recipe,view);
    original=view;
    base=view && NMC.rows(view);
    $("diff").disabled=!view;
    local=map;
    $("source").textContent=map.size.toLocaleString("en-US")+" of 4,861 NMC files found";
    status(view ? "Battle archive verified. Choose a row to edit." : "No battle archive. Only matching script files can be built.");
    refresh();
  }
  input("folderBtn","folder",load);
  input("battleBtn","binary",load);
  input("diff","modified",async ([file])=>{
    if (!original || file.size!==original.byteLength) throw Error("Choose a matching edited copy of 00battle.bin.");
    const edits=NMC.compare(original,new Uint8Array(await file.arrayBuffer()));
    if (!edits.length) return status("The two battle archives match.");
    if ((recipe.edits.length || recipe.exp!==1) && !confirm("Replace battle edits and EXP settings with the file differences?")) return;
    if (change({...recipe,edits,exp:1})) {
      styleInputs();
      show("reviewPage");
      status("Imported "+edits.length+" changes. The rebuilt battle file matches the edited copy exactly.");
    }
  });
  async function importRecipe(file,merge) {
    if (file.size>524288) throw Error("Recipe exceeds 512 KiB.");
    const incoming=JSON.parse(await file.text());
    const p=merge ? NMC.merge(recipe,incoming) : incoming;
    const next=grid(p);
    if (!merge && NMC.targets(recipe).length && !confirm("Replace your current edits with this recipe?")) return;
    recipe=p;
    edited=next;
    styleInputs();
    show("reviewPage");
    status(merge ? "Recipes merged." : "Recipe loaded.");
  }
  input("open","recipe",([file])=>importRecipe(file,false));
  input("merge","other",([file])=>importRecipe(file,true));
  $("save").onclick=()=>json("NMC-recipe.json",recipe);
  $("build").onclick=async ()=>{
    const p=structuredClone(recipe), map=local;
    try {
      $("build").disabled=true;
      status("Checking source files…");
      const entries=await NMC.build(reader(map),p);
      if (map!==local || JSON.stringify(p)!==JSON.stringify(recipe)) throw Error("Settings changed during the build. Build again.");
      download("NMC-local.zip",NMC.zip(entries));
      status("Built "+(entries.size-1)+" replacement files. Keep this ZIP private.");
    } catch(e) {status(e.message,true);}
    finally {$("build").disabled=false;}
  };
  function show(id) {
    page=id;
    for (const b of document.querySelectorAll("[data-page]")) {
      const active=b.dataset.page===id;
      b.setAttribute("aria-pressed",active);
      $(b.dataset.page).hidden=!active;
    }
    refresh();
  }
  for (const b of document.querySelectorAll("[data-page]")) b.onclick=()=>show(b.dataset.page);
  function updateCount() {
    const count=NMC.targets(recipe).length;
    $("count").textContent=recipe.edits.length+" field edit"+(recipe.edits.length===1?"":"s")+" · "+count+" file"+(count===1?"":"s")+" to build";
  }
  function refresh() {
    updateCount();
    if (page==="battlePage") listRows();
    if (page==="enemyPage") listEnemies();
    if (page==="stylePage") preview();
    if (page==="indexPage") inventory();
    if (page==="reviewPage") review();
  }
  function change(p) {
    try {
      edited=grid(p);
      recipe=p;
      status();
      refresh();
      return true;
    } catch(e) {status(e.message,true);return false;}
  }

  const formats={B:"0 to 255",b:"−128 to 127",H:"0 to 65,535",h:"−32,768 to 32,767",
    I:"0 to 4,294,967,295",i:"−2,147,483,648 to 2,147,483,647",f:"32-bit decimal"};
  const table=()=>$("table").value, key=()=>$("field").value;
  for (const [name,label] of Object.entries(names)) $("table").add(new Option(label+" · "+name,name));
  function fields() {
    $("field").replaceChildren();
    for (const k of Object.keys(tables[table()][1])) {
      if (!k.startsWith("Padding")) $("field").add(new Option(k,k));
    }
    const preferred={atkp:"Power",ptya:"Motion",enmp:"Experience",plrp:"Hp",lvup:"Exp",fmlv:"Exp"};
    if (preferred[table()]) $("field").value=preferred[table()];
    $("search").value="";
    selected=null;
    listRows();
  }
  function listRows() {
    const name=table(), t=base?.[name], f=key(), filter=$("search").value.trim();
    const identity=t?.fields.includes("Id") ? "Id" : t?.fields.includes("RewardId") ? "RewardId" : null;
    const id=row=>identity ? t.field(row,identity) : "—";
    const rows=t?.ids.filter(r=>!filter || r.includes(filter) || String(id(r))===filter) || [];
    if (!rows.includes(selected)) selected=rows[0];
    const body=$("rows");
    body.replaceChildren();
    for (const r of rows.slice(0,100)) {
      const row=body.insertRow();
      if (r===selected) row.className="active";
      const old=t.field(r,f), value=edited[name].field(r,f);
      for (const v of [r,id(r),old,value]) row.insertCell().textContent=v;
      if (value!==old) row.lastChild.className="accent";
      const b=node("button","Edit");
      b.setAttribute("aria-label","Edit row "+r);
      b.onclick=()=>{selected=r;listRows();$("value").focus();$("value").select();};
      row.insertCell().append(b);
    }
    $("rowCount").textContent=rows.length>100 ? "First 100 of "+rows.length+" matches. Filter to narrow results." : rows.length+" rows";
    const ready=selected!==undefined;
    $("selection").textContent=ready ? name+" / "+selected+" · "+f : "Edit a field";
    $("info").textContent=ready ? "Original "+t.field(selected,f)+" · "+formats[tables[name][1][f][1][1]] :
      t ? "No matching rows." : "Open 00battle.bin to edit combat values.";
    $("value").value=ready ? edited[name].field(selected,f) : "";
    $("apply").disabled=$("value").disabled=!ready;
    $("undo").disabled=!recipe.edits.some(([n,r,k])=>n===name && r===selected && k===f);
    $("testPower").disabled=!ready || name!=="atkp";
  }
  function edit(value) {
    const n=table(), k=key();
    const edits=recipe.edits.filter(([a,b,c])=>a!==n || b!==selected || c!==k);
    const old=base[n].field(selected,k)*(n==="enmp" && k==="Experience" ? recipe.exp : 1);
    if (value!==undefined && old!==value) edits.push([n,selected,k,value]);
    change({...recipe,edits});
  }
  $("table").onchange=fields;
  $("search").oninput=$("field").onchange=listRows;
  $("change").onsubmit=e=>{e.preventDefault();edit($("value").valueAsNumber);};
  $("undo").onclick=()=>edit();
  for (const f of fighters) $("fighter").add(new Option(f,f));
  labels.forEach((name,i)=>$("slot").add(new Option(name+" · hit 1",i)));
  $("testPower").onclick=()=>{
    const power=edited.atkp.field(selected,"Power");
    if (power<1 || power>400) return status("Battle Lab contacts need 1–400 power.",true);
    const profiles=structuredClone(defaults), fighter=$("fighter").value, p=profiles[fighter];
    const slot=Number($("slot").value);
    p.moves[slot][0]=power;
    if (slot===1) p.length=3;
    if (slot===3) p.finishers=2;
    const scripts=Object.fromEntries(fighters.map(k=>[k,example(profiles[k],"ground")]));
    scripts[fighter]="# NMC atkp row "+selected+" · "+labels[slot]+" hit 1\n"+scripts[fighter];
    json("Attack-"+selected+".json",validate({version:1,distance:100,fighter,profiles,scripts}));
    status("Open the project in Battle Lab. Only the chosen contact power is transferred.");
  };

  ranks.forEach((_,i)=>{
    const label=node("label","Rank "+(i+1)+" → "+(i+2));
    const box=node("input");
    Object.assign(box,{type:"number",step:"any",id:"rank"+i,required:true});
    label.append(box,node("small","> "+recovery[i]+" through "+recovery[i+1]));
    $("ranks").append(label);
  });
  const styleBoxes=[...ranks.map((_,i)=>$("rank"+i)),$("glow"),$("exp")];
  function styleInputs() {
    styleBoxes.forEach((b,i)=>b.value=[...recipe.ranks,recipe.glow,recipe.exp][i]);
  }
  for (const box of styleBoxes) box.onchange=()=>{
    const next={...recipe,exp:$("exp").valueAsNumber,glow:$("glow").valueAsNumber,
      ranks:ranks.map((_,i)=>$("rank"+i).valueAsNumber)};
    if (!change(next)) styleInputs();
  };
  function preview() {
    const n=$("points").valueAsNumber;
    const rank=n ? 1+recipe.ranks.filter(x=>n>=x).length : 0;
    $("preview").replaceChildren(node("b","Rank "+rank),node("div",n+" points · Glow "+(n>recipe.glow?"on":"off")));
    const t=edited?.enmp;
    $("rewards").textContent=t ? t.ids.length+" rows · Highest reward "+Math.max(...t.ids.map(r=>t.field(r,"Experience"))) :
      "Load the battle archive for a reward preview.";
  }
  $("points").oninput=preview;
  for (const id of ["sample","defaults"]) $(id).onclick=()=>{
    const p={...recipe,exp:1,glow:5500,ranks:[...ranks]};
    if (id==="sample") {p.exp=2;p.ranks[0]=1100;}
    change(p);
    styleInputs();
  };
  function filtered() {
    const q=$("enemySearch").value.trim().toLowerCase();
    return Object.keys(actors).filter(k=>(k+" "+actors[k].ids+" "+actors[k].branches.flat().join(" ")).toLowerCase().includes(q));
  }
  function listEnemies() {
    const items=filtered();
    $("picked").textContent=recipe.enemies.length+" selected · "+items.length+" shown";
    $("enemies").replaceChildren();
    for (const k of items) {
      const row=node("div",undefined,"item"), box=node("input"), label=node("label"), detail=node("details");
      box.type="checkbox";
      box.checked=recipe.enemies.includes(k);
      box.onchange=()=>{
        recipe.enemies=box.checked ? [...recipe.enemies,k] : recipe.enemies.filter(x=>x!==k);
        status();
        $("picked").textContent=recipe.enemies.length+" selected · "+items.length+" shown";
        updateCount();
      };
      label.append(box," "+k+" · ID "+actors[k].ids);
      detail.append(node("summary",actors[k].branches.length+" script checks"));
      for (const [pc,action,effect] of actors[k].branches) detail.append(node("div","PC "+pc+" · "+action+" · "+effect));
      const group=node("div");
      group.append(label,detail);
      row.append(group);
      $("enemies").append(row);
    }
  }
  $("enemySearch").oninput=listEnemies;
  $("select").onclick=()=>change({...recipe,enemies:[...new Set([...recipe.enemies,...filtered()])]});
  $("clear").onclick=()=>{
    const visible=new Set(filtered());
    change({...recipe,enemies:recipe.enemies.filter(k=>!visible.has(k))});
  };
  for (const a of new Set(paths.map(k=>files[k][2]))) $("area").add(new Option(a,a));
  function inventory() {
    const q=$("fileSearch").value.trim().toLowerCase(), area=$("area").value, state=$("state").value;
    const targets=new Set(NMC.targets(recipe));
    $("inventory").replaceChildren();
    let count=0;
    for (const k of paths) {
      const [size,,group]=files[k], src=local.get(k);
      if (area && group!==area || !k.toLowerCase().includes(q)) continue;
      const result=!src ? "Missing" : src.size===size ? "Size matches" : "Different size";
      if (state==="In build" ? !targets.has(k) : state && state!==result) continue;
      if (++count>150) continue;
      const row=node("div",undefined,"item"), label=node("div",k);
      label.append(node("small",group+" · "+size.toLocaleString("en-US")+" bytes"));
      row.append(label,node("small",result+(targets.has(k)?" · In build":"")));
      $("inventory").append(row);
    }
    $("found").textContent=count+" matches"+(count>150?" · First 150 shown":"");
  }
  $("fileSearch").oninput=$("area").onchange=$("state").onchange=inventory;
  function review() {
    $("changes").replaceChildren();
    function item(label,value,remove) {
      const row=node("div",undefined,"item"), b=node("button","Remove");
      b.onclick=remove;
      row.append(node("span",label),node("strong",value),b);
      $("changes").append(row);
    }
    const update=p=>{change({...recipe,...p});styleInputs();};
    if (recipe.exp!==1) item("Enemy EXP",recipe.exp+"×",()=>update({exp:1}));
    if (recipe.glow!==5500) item("Glow above",recipe.glow,()=>update({glow:5500}));
    recipe.ranks.forEach((v,i)=>{
      if (v!==ranks[i]) item("Rank "+(i+1)+" → "+(i+2),v,()=>update({ranks:recipe.ranks.map((x,j)=>i===j?ranks[i]:x)}));
    });
    recipe.edits.forEach(([n,r,k],i)=>item(n+" / "+r+" · "+k,base[n].field(r,k)+" → "+edited[n].field(r,k),
      ()=>update({edits:recipe.edits.filter((_,j)=>i!==j)})));
    for (const k of recipe.enemies) item(k,"Standard + LTN",()=>update({enemies:recipe.enemies.filter(x=>x!==k)}));
  }
  $("reset").onclick=()=>{
    if (confirm("Discard all recipe changes?")) {change(NMC.blank());styleInputs();}
  };
  fields();
  styleInputs();
  show("battlePage");
})();
