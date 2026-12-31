"use strict";
(() => {
  const $ = id=>document.getElementById(id);
  if (!Combat) {
    $("status").textContent="Missing catalog.js. Copy scripts/catalog.js from the Tools release next to index.html and reload.";
    return;
  }
  const {files,tables,actors,ranks,recovery} = Combat.data;
  const names = {
    atkp:"Attacks",ptya:"Combo routes",enmp:"Enemies",plrp:"Players",magc:"Magic",limt:"Limits",
    lvup:"Level ups",lvpm:"Enemy levels",fmlv:"Form levels",przt:"Drops",bons:"Bonuses",btlv:"Battle levels",vtbl:"Voice weights"
  };
  let recipe = Combat.blank(), local = new Map(), scenes = new Map(), original, base, edited, selected, page;
  let motionLinks, objectReport;
  const paths = Object.keys(files);
  const history=Combat.recipeHistory();
  function commit(p,label) {
    history.record(recipe,p,label);
    recipe=p;
  }
  function restore(direction) {
    const label=history[direction+"Label"];
    if (!label) return;
    try {
      recipe=history[direction](recipe,p=>{edited=grid(p);});
      styleInputs();
      refresh();
      status((direction==="undo" ? "Undid " : "Redid ")+label+".");
    } catch(e) {status(e.message,true);}
  }
  $("undoRecipe").onclick=()=>restore("undo");
  $("redoRecipe").onclick=()=>restore("redo");
  document.addEventListener("keydown",e=>{
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented || document.querySelector("dialog[open]")) return;
    if (e.target.isContentEditable || e.target.matches("input:not([type=checkbox]),textarea,select")) return;
    const key=e.key.toLowerCase();
    if (key!=="z" && key!=="y") return;
    e.preventDefault();
    restore(key==="y" || e.shiftKey ? "redo" : "undo");
  });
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
    return async (key,size=files[key]?.[0])=>{
      const file=map.get(key);
      if (!file || file.size!==size) return null;
      return new Uint8Array(await file.arrayBuffer());
    };
  }
  function grid(p,view=original,records=scenes) {
    Combat.validate(p);
    for (const [name,id,key,value] of p.edits) {
      if (Combat.isScript(name,id)) continue;
      if (Object.hasOwn(tables,name)) {
        if (!view) throw Error("Open the matching 00battle.bin before loading battle edits.");
      } else {
        const row=records.get(name)?.get(id);
        if (!row) throw Error("Missing row "+id+" in "+name+". Choose the matching folder.");
        row.field(key,value,true);
      }
    }
    for (const [path,rows] of records) if (Combat.isMotion(path)) Combat.checkMotionEdits(path,rows,p);
    if (records.has(Combat.objectFile)) Combat.checkObjectSpawns(records.get(Combat.objectFile),p);
    return view && Combat.tune(new DataView(view.buffer.slice(0)),p);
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
  const relative=f=>f.webkitRelativePath ? f.webkitRelativePath.split("/").slice(1).join("/") : f.name;
  async function load(list) {
    const map=new Map();
    for (const f of list) {
      const key=!f.webkitRelativePath && /\.(mset|mdlx)$/.test(f.name) ? "obj/"+f.name : relative(f);
      if (Object.hasOwn(files,key)) map.set(key,f);
    }
    if (!map.size) throw Error("Choose a supported .bin, .mset, .mdlx or compatible mod folder.");
    const view=map.has(Combat.battle) ? await Combat.source(reader(map),Combat.battle) : null;
    status("Verifying models, motion scripts, objects, system tables, rooms and missions…");
    const records=new Map(), skipped=[];
    for (const path of Combat.archivePaths) {
      if (!map.has(path)) continue;
      try {
        records.set(path,Combat.encounter(path,await Combat.source(reader(map),path)));
      } catch(e) {skipped.push(path);}
    }
    if (map.size===1 && skipped.length) throw Error("Incompatible file — "+skipped[0]);
    const labels=await Combat.abilityLabels(reader(map));
    edited=grid(recipe,view,records);
    abilityLabels=labels;
    $("objectList").replaceChildren();
    $("objectSource").value="";
    scenes=records;
    poseFiles=new Map(list.filter(f=>f.name.endsWith(".skrp")).map(f=>[relative(f),f]));
    activePose=bladePose=undefined;
    $("chainBlade").replaceChildren(new Option("Assume overlap",""));
    for (const path of scenes.keys()) if (Combat.isBladeModel(path))
      $("chainBlade").add(new Option(path.slice(4,-5),path));
    $("archive").replaceChildren();
    $("scriptFile").replaceChildren();
    $("breakSource").replaceChildren(new Option("Fixed delay",""));
    $("hitFile").replaceChildren();
    $("enemyRoom").replaceChildren(new Option("All scripts",""));
    for (const [path,rows] of scenes) {
      if (path===Combat.system || path===Combat.objectFile) continue;
      if (Combat.isModel(path)) {
        if (rows.size) {
          const slot=path.slice(4,-5), name=bladeNames[slot]?.[0];
          $("hitFile").add(new Option((name ? name+" · " : "")+path+" · "+rows.size,path,false,slot==="W_EX010_30"));
        }
        continue;
      }
      if (Combat.isMotion(path)) {
        const slots=new Set();
        for (const r of rows.values()) if (r.kind==="frame" && r.type===28)
          for (const slot of r.motion.slots) slots.add(slot);
        for (const slot of slots) $("breakSource").add(new Option(path.slice(4,-5)+" · slot "+slot,path+"#"+slot));
        $("scriptFile").add(new Option(path+" · "+rows.size,path,false,path==="obj/P_EX100.mset"));
        continue;
      }
      $("archive").add(new Option(path+" · "+rows.size,path));
      if (path.startsWith("ard/")) $("enemyRoom").add(new Option(path,path));
    }
    $("enemyRoom").disabled=$("enemyRoom").length===1;
    $("findRow").value="";
    original=view;
    base=view && Combat.rows(view);
    $("diff").disabled=$("exportCsv").disabled=$("importCsv").disabled=!view;
    $("sceneSheet").replaceChildren();
    const counts={spawns:0,missions:0,commands:0};
    for (const [path,rows] of scenes) {
      if (path===Combat.system || path===Combat.objectFile) continue;
      if (Combat.isMotion(path) || Combat.isModel(path)) continue;
      for (const id of rows.keys()) counts[Combat.encounterSheet(path,id)]++;
    }
    for (const [group,title] of Object.entries({spawns:"Room spawns",missions:"Mission settings",commands:"Mission commands"})) {
      if (counts[group]) $("sceneSheet").add(new Option(title+" · "+counts[group]+" rows",group));
    }
    $("sceneSheet").disabled=!$("sceneSheet").length;
    local=map;
    $("recover").disabled=false;
    $("source").textContent=map.size.toLocaleString("en-US")+" of "+paths.length.toLocaleString("en-US")+" files found";
    status((view ? "Battle archive verified. " : "")+
      ($("hitFile").length ? $("hitFile").length+" model"+($("hitFile").length===1 ? "" : "s")+" with collision shapes. " : "")+
      ($("scriptFile").length ? $("scriptFile").length+" motion file"+($("scriptFile").length===1 ? "" : "s")+" verified. " : "")+
      (scenes.has(Combat.objectFile) ? "Object table verified. " : "")+
      (scenes.has(Combat.system) ? "System tables verified. " : "")+$("archive").length+" encounter files verified."+
      (skipped.length ? " Skipped "+skipped.length+" incompatible files including "+skipped[0] : ""),skipped.length>0);
    if (map.size===1 && Combat.isModel(map.keys().next().value)) {
      show("hitPage");
      if (!$("hitFile").length) status("This model has no collision shapes.");
    }
    else if (map.size===1 && $("scriptFile").length) show("scriptPage");
    else if (map.size===1 && scenes.has(Combat.objectFile)) show("objectPage");
    else if (map.size===1 && scenes.has(Combat.system)) show("systemPage");
    else if (map.size===1 && view) show("battlePage");
    else refresh();
  }
  input("folderBtn","folder",load);
  input("battleBtn","binary",load);
  input("openMotion","mset",load);
  input("openModel","model",load);
  input("diff","modified",async ([file])=>{
    if (!original || file.size!==original.byteLength) throw Error("Choose a matching edited copy of 00battle.bin.");
    const edits=Combat.compare(original,new Uint8Array(await file.arrayBuffer()));
    if (!edits.length) return status("The two battle archives match.");
    const encounters=recipe.edits.filter(([n])=>!Object.hasOwn(tables,n));
    if ((recipe.edits.length!==encounters.length || recipe.exp!==1) && !confirm("Replace battle edits and EXP settings with the file differences?")) return;
    if (change({...recipe,edits:[...encounters,...edits],exp:1},"battle comparison")) {
      styleInputs();
      show("reviewPage");
      status("Imported "+edits.length+" changes. The rebuilt battle file matches the edited copy exactly.");
    }
  });
  async function importRecipe(file,merge) {
    if (file.size>524288) throw Error("Recipe exceeds 512 KiB.");
    const incoming=JSON.parse(await file.text());
    if (!merge) return openRecipe(incoming,false,"Recipe loaded.");
    grid(incoming);
    const conflicts=[];
    const combined=Combat.merge(recipe,incoming,c=>{conflicts.push(c);return "current";});
    if (!conflicts.length) return openRecipe(combined,true,"Recipes merged.");
    resolveConflicts(incoming,conflicts);
  }
  function resolveConflicts(incoming,conflicts) {
    const dialog=$("mergePreview"), body=$("mergeChoices"), snapshot=JSON.stringify(recipe), source=local;
    body.replaceChildren();
    const choices=conflicts.map(({name,current,incoming},i)=>{
      const tr=body.insertRow();
      tr.insertCell().textContent=name;
      return [current,incoming].map((value,j)=>{
        const label=node("label"), box=node("input");
        box.type="radio";
        box.name="conflict"+i;
        box.setAttribute("aria-label",(j ? "Incoming " : "Current ")+name+" "+value);
        label.append(box,String(value));
        tr.insertCell().append(label);
        return box;
      });
    });
    function update() {
      const count=choices.filter(([a,b])=>!a.checked && !b.checked).length;
      $("remaining").textContent=count+" of "+choices.length+" unresolved";
      $("applyMerge").disabled=count!==0;
    }
    body.onchange=update;
    for (const [index,id] of ["allCurrent","allIncoming"].entries()) {
      $(id).onclick=()=>{for (const pair of choices) pair[index].checked=true;update();};
    }
    $("cancelMerge").onclick=()=>dialog.close();
    $("applyMerge").onclick=()=>{
      dialog.close();
      if (source!==local || snapshot!==JSON.stringify(recipe)) return status("Settings changed. Merge the recipe again.",true);
      try {
        let i=0;
        const p=Combat.merge(recipe,incoming,()=>choices[i++][0].checked ? "current" : "incoming");
        openRecipe(p,true,"Recipes merged.");
      } catch(e) {status(e.message,true);}
    };
    status();
    update();
    dialog.showModal();
  }
  function openRecipe(p,merge,message) {
    const next=grid(p);
    p.format=Combat.blank().format;
    if (!merge && Combat.targets(recipe).length && !confirm("Replace your current edits with this recipe?")) return status("Current edits kept.");
    commit(p,merge ? "recipe merge" : "recipe replacement");
    edited=next;
    styleInputs();
    show("reviewPage");
    status(message);
  }
  input("recover","overlay",async list=>{
    const inputs=new Map(list.map(f=>[relative(f),f])), map=local;
    if (inputs.size!==list.length) throw Error("Duplicate files in the selected folder.");
    try {
      $("recover").disabled=true;
      status("Rebuilding edits and checking each file…");
      const p=await Combat.recover(reader(map),[...inputs.keys()].sort(),reader(inputs));
      if (map!==local) throw Error("Source files changed. Recover the recipe again.");
      openRecipe(p,false,"Recovered "+Combat.targets(p).length+" changed files. EXP differences are individual edits. Save the recipe to keep it.");
    } finally {
      $("recover").disabled=false;
    }
  });
  input("open","recipe",([file])=>importRecipe(file,false));
  input("merge","other",([file])=>importRecipe(file,true));
  $("save").onclick=()=>json("KHDMC-recipe.json",recipe);
  for (const id of ["build","patch"]) $(id).onclick=async ()=>{
    const patch=id==="patch";
    const p=structuredClone(recipe), map=local;
    try {
      $(id).disabled=true;
      status("Checking source files…");
      const entries=await (patch ? Combat.attackPatch : Combat.build)(reader(map),p);
      if (map!==local || JSON.stringify(p)!==JSON.stringify(recipe)) throw Error("Settings changed during the build. Build again.");
      download(patch ? "KHDMC-attacks.zip" : "KHDMC-local.zip",Combat.zip(entries));
      status(patch ? "Exported the KH2 attack list patch. No game files included." :
        "Built "+(entries.size-1)+" replacement files. Keep this ZIP private.");
    } catch(e) {status(e.message,true);}
    finally {$(id).disabled=false;}
  };
  function show(id,filter) {
    if (id!==page && (usesTableFile(id) || usesTableFile(page))) $("findRow").value="";
    if (filter!==undefined) $("findRow").value=filter;
    page=id;
    if (page==="scriptPage" || page==="hitPage") $("scriptSheets").append($("sheets"));
    else if ($("scriptSheets").children.length) $("batchForm").after($("sheets"));
    $("recordHint").textContent=page==="spellPage" ? "Distances use cm and times use frames. Apply changes before switching rows or spells. Restore spell resets only the visible fields." : page==="hitPage" ?
      "Use whole model units. Position Height is a vertical offset. If Radius and Height match on a sphere, change them together." : page==="scriptPage" ?
      "Use whole frames. Keep Start before End, or use −1 for motion end. Parameters are signed 16-bit values." :
      "Values use the original file units. Check IDs and flags before building.";
    $("recordPage").hidden=!usesTableFile(page) && page!=="encounterPage";
    for (const b of document.querySelectorAll("[data-page]")) {
      const active=b.dataset.page===id;
      b.setAttribute("aria-pressed",active);
      $(b.dataset.page).hidden=!active;
    }
    refresh();
  }
  for (const b of document.querySelectorAll("[data-page]")) b.onclick=()=>show(b.dataset.page);
  function updateCount() {
    $("undoRecipe").disabled=!history.undoLabel;
    $("redoRecipe").disabled=!history.redoLabel;
    $("undoRecipe").title=history.undoLabel ? "Undo "+history.undoLabel : "Nothing to undo";
    $("redoRecipe").title=history.redoLabel ? "Redo "+history.redoLabel : "Nothing to redo";
    const overrideCount=recipe.edits.filter(e=>Combat.isScript(...e)).length;
    $("overrideCount").textContent=overrideCount ? " · "+overrideCount+" script edit"+(overrideCount===1?"":"s") : "";
    const canReview=Combat.enemyFiles(recipe).length>0 && !$("enemyRoom").disabled;
    $("selectedImpact").disabled=!canReview;
    $("reviewImpact").hidden=!canReview;
    const count=Combat.targets(recipe).length;
    const blades=Object.keys(recipe.blades || {}).length;
    $("count").textContent=recipe.edits.length+" field edit"+(recipe.edits.length===1?"":"s")+
      (blades ? " · "+blades+" Keyblade"+(blades===1?"":"s") : "")+" · "+count+" file"+(count===1?"":"s")+" to build";
  }
  function refresh() {
    updateCount();
    if (page==="battlePage") listRows();
    if (page==="attackPage") loadAttacks();
    if (page==="routePage") loadRoutes();
    if (page==="abilityPage") loadAbilities();
    if (page==="chainPage") loadChain();
    if (page==="incomingPage") loadIncoming();
    if (page==="drivePage") loadDrive();
    if (page==="mpPage") loadMp();
    if (page==="volleyPage") loadVolley();
    if (page==="objectPage") {
      objectReport=scenes.has(Combat.objectFile) ? Combat.objectReport(scenes,recipe) : null;
      if (objectReport && !$("objectList").children.length) {
        for (const [id,row] of scenes.get(Combat.objectFile))
          $("objectList").append(new Option(row.label+" · "+(row.AnimationFrom || "No animation"),row.object));
      }
    }
    if (page==="movementPage") motionLinks=scenes.has(Combat.system) && scenes.has(Combat.objectFile) ?
      Combat.movementLinks(scenes.get(Combat.system),scenes.get(Combat.objectFile),recipe) : null;
    if (page==="encounterPage" || usesTableFile(page)) listRecords();
    if (page==="enemyPage") {
      matches=Combat.enemySpawns(scenes,recipe);
      listEnemies();
    }
    if (page==="stylePage") {
      preview();
      if ($("styleEvents").rows.length) runStyle();
      else setStyle(Combat.styleCase({events:[{action:"event75"},{action:"capture",count:2},{action:"motion249"},{action:"decay",count:220}]}));
    }
    if (page==="bladePage") listBlades();
    if (page==="indexPage") inventory();
    if (page==="reviewPage") review();
  }
  function change(p,label) {
    try {
      edited=grid(p);
      commit(p,label);
      status();
      refresh();
      return true;
    } catch(e) {status(e.message,true);return false;}
  }

  const formats={B:"0 to 255",b:"−128 to 127",H:"0 to 65,535",h:"−32,768 to 32,767",
    I:"0 to 4,294,967,295",i:"−2,147,483,648 to 2,147,483,647",f:"32-bit decimal"};
  const table=()=>$("table").value, key=()=>$("field").value;
  for (const [name,label] of Object.entries(names)) $("table").add(new Option(label+" · "+name,name));
  function exportSheet(name) {
    try {
      const csv=Combat.exportCsv(original,recipe,name,scenes);
      download("KHDMC-"+name+".csv",csv);
      status("Exported "+(csv.split("\n").length-2)+" rows. Keep this CSV private.");
    } catch(e) {status(e.message,true);}
  }
  $("exportCsv").onclick=()=>exportSheet(table());
  const usesTableFile=id=>id==="spellPage" || id==="hitPage" || id==="scriptPage" || id==="systemPage" || id==="movementPage" || id==="objectPage";
  const recordTable=()=>page==="spellPage" ? "magi" : page==="hitPage" ? "hitboxes" : page==="scriptPage" ? $("scriptSheet").value : page==="objectPage" ? "objects" : page==="movementPage" ? $("movementTable").value :
    page==="systemPage" ? $("systemTable").value : $("sceneSheet").value;
  $("exportSceneCsv").onclick=()=>exportSheet(recordTable());
  $("importSceneCsv").onclick=()=>$("sheet").click();
  $("cancelCsv").onclick=()=>$("csvPreview").close();
  input("importCsv","sheet",async ([file])=>{
    if (file.size>Combat.csvLimit) throw Error("CSV exceeds 4 MiB.");
    const text=await file.text();
    const result=Combat.importCsv(original,recipe,text,scenes);
    if (!result.changes.length) return status("The CSV matches your current values.");
    previewChanges(result,"CSV import","These values will replace the current recipe values. Check for older edits before applying.");
  });
  function previewChanges({recipe:next,changes,timing},label,notice,review=true) {
    const source=local, snapshot=recipe;
    const dialog=$("csvPreview"), body=$("csvChanges");
    $("csvTitle").textContent=label+" · "+changes.length+" change"+(changes.length===1?"":"s");
    $("editNotice").textContent=notice;
    $("wavePreview").hidden=!timing;
    $("waveRows").replaceChildren();
    for (const {group,before,after} of timing || []) {
      const row=$("waveRows").insertRow();
      row.insertCell().textContent=group;
      for (const counts of [before,after]) {
        const cell=row.insertCell();
        for (const [delay,n] of counts) cell.append(node("span",delay+" × "+n));
      }
    }
    body.replaceChildren();
    for (const values of changes) {
      const tr=body.insertRow();
      for (const v of values) tr.insertCell().textContent=v;
      tr.lastChild.className="accent";
    }
    $("applyCsv").onclick=()=>{
      dialog.close();
      if (source!==local || snapshot!==recipe) return status("Settings changed. Preview the changes again.",true);
      if (change(next,label)) {
        if (review) show("reviewPage");
        status("Applied "+changes.length+" change"+(changes.length===1?"":"s")+". Save your recipe to keep them.");
      }
    };
    status();
    dialog.showModal();
    for (const list of dialog.querySelectorAll(".list")) list.scrollTop=0;
  }
  function fields() {
    $("field").replaceChildren();
    for (const k of Combat.editableFields(table())) $("field").add(new Option(k,k));
    const preferred={atkp:"Power",ptya:"Motion",enmp:"Experience",plrp:"Hp",lvup:"Exp",fmlv:"Exp"};
    if (preferred[table()]) $("field").value=preferred[table()];
    $("search").value="";
    selected=null;
    listRows();
  }
  function curveEndpoints(event) {
    if (table()!=="lvpm" || !edited?.lvpm) return;
    for (const [level,value] of [["curveFrom","curveFirst"],["curveTo","curveLast"]]) {
      if (event && event.target!==$(level)) continue;
      const id=$(level).value;
      $(value).min=key()==="HpPercent" ? 1 : 0;
      $(value).value=edited.lvpm.ids.includes(id) ? edited.lvpm.field(id,key()) : "";
    }
  }
  $("curveFrom").onchange=$("curveTo").onchange=curveEndpoints;
  $("curve").onsubmit=e=>{
    e.preventDefault();
    try {
      if ($("value").valueAsNumber!==edited.lvpm.field(selected,key()))
        throw Error("Apply or revert your pending field edit first.");
      const args=["curveFrom","curveTo","curveFirst","curveLast"].map(id=>$(id).valueAsNumber);
      const result=Combat.levelCurve(original,recipe,key(),...args);
      if (!result.changes.length) return status("The curve matches your current values.");
      previewChanges(result,"Enemy levels "+args[0]+"–"+args[1],"This changes "+key()+" for all enemies in the selected range.");
    } catch(e) {status(e.message,true);}
  };
  function listRows() {
    const name=table(), t=base?.[name], f=key(), filter=$("search").value.trim();
    const identity=t?.fields.includes("Id") ? "Id" : t?.fields.includes("RewardId") ? "RewardId" : null;
    const id=row=>identity ? edited[name].field(row,identity) : "—";
    const rows=t?.ids.filter(r=>filter.startsWith("#") ? r===filter.slice(1) :
      !filter || r.includes(filter) || String(id(r))===filter) || [];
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
    const range=name==="lvpm" && f==="HpPercent" ? "1 to 65,535" : formats[tables[name][1][f][1][1]];
    $("info").textContent=ready ? "Original "+t.field(selected,f)+" · "+range :
      t ? "No matching rows." : "Open 00battle.bin to edit combat values.";
    $("value").value=ready ? edited[name].field(selected,f) : "";
    $("apply").disabled=$("value").disabled=!ready;
    $("undo").disabled=!recipe.edits.some(([n,r,k])=>n===name && r===selected && k===f);
    $("testPower").disabled=!ready || name!=="atkp";
    $("powerLab").hidden=name==="lvpm";
    $("curve").hidden=!ready || name!=="lvpm";
    if (ready && name==="lvpm") {
      $("info").textContent+=" · Row = enemy level. HP uses a percentage. Strength affects outgoing enemy attacks.";
      $("curveTitle").textContent="Enemy level curve · "+f;
      curveEndpoints();
    }
    $("attackJump").replaceChildren();
    if (ready && (name==="atkp" || name==="ptya" && selected.startsWith("1/"))) {
      const slot=name==="ptya" ? String(edited.ptya.field(selected,"Motion")*4) : null;
      const button=node("button",slot ? "Base attack links · slot "+slot : "Attack links · ID "+id(selected));
      button.onclick=()=>{
        if ($("value").valueAsNumber!==edited[name].field(selected,f)) return status("Apply or revert your pending field edit first.",true);
        goToAttack(slot ? "route "+selected : String(id(selected)));
      };
      $("attackJump").append(button);
    }
    if (ready && name==="ptya") {
      const button=node("button","Test route");
      button.onclick=()=>{
        if ($("value").valueAsNumber!==edited.ptya.field(selected,f)) return status("Apply or revert your pending field edit first.",true);
        show("routePage");
        $("routeGroup").value=selected.split("/")[0];
        routeOptions(selected);
        $("routeFrom").focus();
      };
      $("attackJump").append(button);
    }
  }
  function edit(value) {
    const n=table(), k=key();
    const edits=recipe.edits.filter(([a,b,c])=>a!==n || b!==selected || c!==k);
    const old=base[n].field(selected,k)*(n==="enmp" && k==="Experience" ? recipe.exp : 1);
    if (value!==undefined && old!==value) edits.push([n,selected,k,value]);
    change({...recipe,edits},n+" / "+selected+" · "+k);
  }
  let overrides;
  function spawnLabel(id,row) {
    return overrides?.has(id) ? "Object "+overrides.get(id) : row.label;
  }
  const recordPath=()=>page==="hitPage" ? $("hitFile").value : page==="scriptPage" ? $("scriptFile").value : page==="objectPage" ? Combat.objectFile : usesTableFile(page) ? Combat.system : $("archive").value;
  function systemIndex() {
    const rows=scenes.get(Combat.system), links=new Map(), names=new Map();
    const edits=new Map(recipe.edits.filter(e=>e[0]===Combat.system).map(([,id,k,v])=>[id+"/"+k,v]));
    function connect(from,to) {
      if (!rows.has(to)) return;
      if (!links.has(from)) links.set(from,[]);
      links.get(from).push(to);
    }
    for (const [id,row] of rows || []) {
      const get=k=>edits.get(id+"/"+k) ?? row.field(k);
      if (row.itemType!==undefined) {
        if (Object.hasOwn(Combat.remedies,id)) names.set(id,Combat.remedies[id]);
        if (row.itemType===19) {
          const label=abilityLabels.get(get("Name")&32767);
          if (label) names.set(id,label);
        }
        if (row.itemType>=2 && row.itemType<=13) {
          const stat="stat/"+get("Stat");
          connect(id,stat);
          connect(stat,id);
          const name=bladeItems.get(id);
          if (name) {
            names.set(id,name);
            names.set(stat,[names.get(stat),name].filter(Boolean).join(", "));
          }
        }
        if (get("Command")) {
          connect(id,"cmd/"+get("Command"));
          connect("cmd/"+get("Command"),id);
        }
      } else if (id.startsWith("stat/") && get("Ability")) {
        connect(id,"item/"+get("Ability"));
        connect("item/"+get("Ability"),id);
      }
    }
    return {links,names};
  }
  let systemRows;
  function goToSystem(id) {
    $("systemTable").value=id.split("/")[0];
    $("findRow").value="";
    show("systemPage");
    $("record").value=id;
    recordFields();
    $("record").focus();
  }
  function relatedRecords(id,row) {
    const links=$("systemLinks"), note=$("systemNote");
    links.replaceChildren();
    links.hidden=note.hidden=page!=="systemPage" || !row;
    if (note.hidden) return;
    const related=systemRows.links.get(id) || [];
    for (const target of related) {
      const label=systemRows.names.get(target) || scenes.get(Combat.system).get(target).label;
      const b=node("button",label+" · "+target);
      b.onclick=()=>{
        if (pendingRow()) return status("Apply or revert your pending row edits first.",true);
        goToSystem(target);
      };
      links.append(b);
    }
    if (id.startsWith("stat/")) {
      const count=related.filter(k=>k.startsWith("item/") && scenes.get(Combat.system).get(k).itemType!==19).length;
      note.textContent=count+" equipment "+(count===1 ? "item uses" : "items use")+" this stat record. Set Ability to an ability item ID or 0 for none.";
      const copy=node("select");
      copy.setAttribute("aria-label","Copy ability from Keyblade");
      copy.add(new Option("Copy ability from Keyblade…",""));
      for (const [key,name] of systemRows.names) {
        if (!key.startsWith("stat/")) continue;
        const ability=systemRows.links.get(key)?.find(k=>scenes.get(Combat.system).get(k).itemType===19);
        const value=ability ? ability.slice(5) : "0";
        copy.add(new Option(name+" · "+value,value));
      }
      copy.onchange=()=>{
        if (copy.value) $("recordForm").elements.Ability.value=copy.value;
        copy.value="";
      };
      links.append(copy);
    } else if (row.itemType===19) {
      note.textContent="Ability item. Flag1 is the combo stat. Stat stores AP and category.";
      if (original) links.append(objectButton("Edit ability",()=>findAbility(id.slice(5))));
    } else if (Object.hasOwn(Combat.remedies,id)) {
      note.textContent=Combat.remedies[id]+" · Flag1 is the recovery percentage. 255 restores a full bar without Item Boost. Flag0 bit 1 extends the effect to the party.";
      if (edited?.magc) links.append(objectButton("Add to MP test",()=>addMpAction(id)));
    } else if (id==="sstm/0") {
      note.textContent="Knockback settings apply globally. HitBackSmall is default push power. BlowUp and BlowSpeed set launch speeds. BlowBrakeXZ and BlowBrakeUp retain speed each step. BlowMinXZ sets the horizontal floor ratio. FallMax caps descent. HitBackToJump scales air flinches. DriveBerserkAttack adds Strength. ComboDamageUp is a percentage per swing for ground and air. ReactionDamageUp and ElementUp are percentages per copy. Damage Control uses DefenseMaster as the HP fraction per copy and DefenseMasterRatio as the percent of damage taken. MpHaste, MpHastera and MpHastega add to the charge rate. DamageAspir gives MP per full HP bar lost, per copy. ItemUp adds a percentage per Item Boost. MpToMpDrive removes charge units per MP restored by items. DriveEnemy scales gauge gain from ordinary enemies. MpDriveRate scales gains during MP Charge. DriveTime sets frames per bar. DriveTimeRelax scales time outside combat. ChangeTimeAddRate and ChangeTimeSubRate adjust form time from orbs and hits. ChangeTimeEnemy scales the cost of hits on ordinary enemies.";
    } else if (id.startsWith("cmd/")) {
      note.textContent="Command edits apply to every use. Linked items only show references from the item table.";
    } else {
      note.textContent="Item type "+row.itemType+". Stat links to equipment stats for types 2 through 13. Other types use this field differently.";
    }
  }
  function objectButton(label,action) {
    const button=node("button",label);
    button.onclick=()=>{
      if (pendingRow()) return status("Apply or revert your pending row edits first.",true);
      action();
    };
    return button;
  }
  function goToObject(id) {
    show("objectPage",String(id));
    $("record").focus();
  }
  function objectPanel(row,spawn) {
    const objects=scenes.get(Combat.objectFile);
    $("toObject").hidden=spawn===null || !objects?.has("objects/"+spawn);
    $("toObject").onclick=()=>pendingRow() ? status("Apply your pending row edits first.",true) : goToObject(spawn);
    $("objectPanel").hidden=page!=="objectPage" || !row;
    if ($("objectPanel").hidden) return;
    const obj=objectReport.objects[row.object], links=$("objectLinks");
    const describe=o=>o.model+" · "+(o.animation || "No animation")+" · moveset "+o.slot;
    $("objectInfo").textContent=describe(obj)+" · "+objectReport.roomsScanned+" rooms checked.";
    links.replaceChildren();
    const model="obj/"+obj.model+".mdlx";
    if (scenes.get(model)?.size) links.append(objectButton("Hitboxes",()=>goToHits(model)));
    const motion="obj/"+obj.animation;
    if (Combat.isMotion(motion) && scenes.get(motion)?.size) links.append(objectButton("Motion scripts",()=>{
      $("scriptFile").value=motion;
      show("scriptPage");
    }));
    if (obj.movement) links.append(objectButton("Movement · "+obj.movement,()=>{
      $("movementTable").value="prty";
      show("movementPage",obj.movement.split("/")[1]);
    }));
    for (const id of obj.spawns) links.append(objectButton("Spawns "+id,()=>goToObject(id)));
    for (const id of obj.parents || []) links.append(objectButton("From "+id,()=>goToObject(id)));
    $("objectRooms").replaceChildren(spawnLinks(row.object,obj.rooms));
    const source=$("objectSource"), group=$("objectGroup"), message=$("objectStatus");
    const donor=()=>objectReport.objects[source.valueAsNumber];
    source.oninput=group.onchange=()=>{
      message.textContent="";
      $("objectDonor").textContent=donor() ? describe(donor()) : "Enter a source ID or select a model from the list.";
      $("objectSwap").disabled=$("objectPreview").disabled=!donor() || donor()===obj;
    };
    source.oninput();
    $("objectPreview").onclick=()=>preview(false);
    $("objectSwap").onclick=()=>preview(true);
    function preview(swap) {
      try {
        if (pendingRow()) throw Error("Apply or revert your pending row edits first.");
        const result=Combat.copyObject(scenes,recipe,donor().object,row.object,group.value,swap);
        message.className="";
        if (!result.changes.length) return message.textContent="These values already match.";
        const next=Combat.objectReport(scenes,result.recipe).objects;
        const summary=o=>"Object "+o.object+" gets "+describe(next[o.object])+". Direct spawns in "+Object.keys(o.rooms).length+" verified rooms.";
        previewChanges(result,"Object "+donor().object+(swap ? " ↔ " : " → ")+row.object,
          summary(obj)+(swap ? " "+summary(donor()) : "")+" All uses change.");
      } catch(e) {message.className="warn";message.textContent=e.message;}
    }
  }
  function motionLabel(id,row) {
    const users=motionLinks?.get(id);
    return id+" · "+(users?.length ? users[0].model+(users.length>1 ? " +"+(users.length-1) : "") : row.label);
  }
  function motionCopy(id,row) {
    $("motionCopy").hidden=page!=="movementPage" || !row;
    if ($("motionCopy").hidden) return;
    const table=recordTable(), party=table==="prty", users=motionLinks?.get(id);
    const slots=row.slots.join(", ");
    const impact=party ? "Moveset slots "+slots+". "+(users ?
      users.length+" direct object links. Other uses may exist." : "Choose a folder with the compatible object table to check model links.") :
      table==="plyr" ? row.label+" · Shared by player slots "+slots+". Height in cm, speed in cm per frame, delay in frames." :
      row.label+". Changes apply wherever the game uses this growth row.";
    $("motionScope").textContent=impact;
    $("motionUsers").replaceChildren();
    for (const user of users || []) $("motionUsers").append(objectButton(user.model+" · object "+user.object+" · slot "+user.slot,()=>goToObject(user.object)));
    const from=$("motionSource"), group=$("motionGroup");
    from.replaceChildren();
    for (const [key,source] of scenes.get(Combat.system)) {
      if (key!==id && key.startsWith(table+"/")) from.add(new Option(motionLabel(key,source),key));
    }
    const names={ground:"Ground speed and momentum",jump:party ? "Jump and vertical movement" : "High Jump",
      recovery:party ? "Stun and MP charge" : "Aerial Recovery",dodge:"Air Dodge",slide:"Quick Run",glide:"Glide",roll:"Dodge Roll"};
    group.replaceChildren();
    for (const key of Object.keys(Combat.movementGroups[table])) group.add(new Option(names[key],key));
    group.add(new Option("All fields","all"));
    const message=$("motionStatus");
    message.textContent="";
    from.onchange=group.onchange=()=>{message.textContent="";};
    $("motionPreview").onclick=()=>{
      try {
        if (pendingRow()) throw Error("Apply or revert your pending row edits first.");
        const result=Combat.copyMovement(scenes,recipe,from.value,id,group.value);
        message.className="";
        if (!result.changes.length) return message.textContent="These values already match.";
        message.textContent="";
        previewChanges(result,from.value+" → "+id,impact);
      } catch(e) {message.className="warn";message.textContent=e.message;}
    };
  }
  for (const [key,title] of Object.entries(Combat.motionGroups)) $("shiftGroup").add(new Option(title,key));
  let activeClip;
  let abilityIndex, abilityLabels=new Map();
  const abilityName=a=>a.item+(a.name ? " · "+a.name : a.baseName ? " · "+a.baseName+" (base)" : "");
  const abilityOption=a=>new Option(abilityName(a)+" · stat "+a.stat+" · "+a.ap+" AP",a.item);
  const abilityById=item=>abilityIndex.abilities.find(a=>a.item===item);
  const currentAbility=()=>abilityById(Number($("abilityId").value));
  const playerRow=()=>abilityIndex.players[$("abilityPlayer").selectedIndex];
  function loadAbilities() {
    $("tryChain").hidden=!chainReady();
    const ready=original && scenes.has(Combat.system);
    $("noAbilities").hidden=!!ready;
    $("abilityPanels").hidden=!ready;
    if (!ready) return;
    abilityIndex=Combat.abilityReport(original,scenes,recipe,abilityLabels);
    const select=$("abilityPlayer"), last=select.value;
    select.replaceChildren(...abilityIndex.players.map(({row,character,id})=>
      new Option("Row "+row+" · Character "+character+" · ID "+id,row,false,row===last)));
    loadPlayer();
    listAbilities();
  }
  function findAbility(query) {
    $("abilityFilter").value="";
    $("abilityQuery").value=query;
    if (page==="abilityPage") listAbilities();
    else show("abilityPage");
    $("abilityId").focus();
  }
  function listAbilities() {
    const q=$("abilityQuery").value.trim().toLowerCase(), filter=$("abilityFilter").value;
    const choices=abilityIndex.abilities.filter(a=>
      (!filter || (filter==="routes" ? a.routes.length : filter==="unused" ? !a.grants.length : a.grants.some(g=>g.table===filter))) &&
      (!q || String(a.item)===q || "stat "+a.stat===q || a.name.toLowerCase().includes(q) || a.baseName.toLowerCase().includes(q)));
    const list=$("abilityId"), last=Number(list.value || 265);
    list.replaceChildren(...choices.map(abilityOption));
    if (choices.some(a=>a.item===last)) list.value=last;
    $("abilityCount").textContent=choices.length+" of "+abilityIndex.abilities.length+" abilities"+(abilityLabels.size ? " · Local names" : " · Base names where known");
    list.disabled=!choices.length;
    describeAbility();
  }
  function describeAbility() {
    const a=currentAbility();
    $("abilityDetail").hidden=!a;
    describeSlot();
    if (!a) return;
    $("abilityAP").value=a.ap;
    const peers=abilityIndex.abilities.filter(b=>b!==a && b.stat===a.stat && a.stat);
    $("abilityInfo").textContent=(a.baseName && a.name && a.name!==a.baseName ? "Base item "+a.baseName+" · " : "")+"Category "+a.category+" · "+units(a.routes.length,"combo row")+
      (peers.length ? ". Stat shared with items "+peers.map(b=>b.item).join(", ")+".":"");
    const item=node("button","Edit item");
    item.onclick=()=>goToSystem("item/"+a.item);
    $("abilityLinks").replaceChildren(item);
    for (const row of a.routes) {
      const button=node("button","Test "+row);
      button.onclick=()=>{
        show("routePage");
        $("routeGroup").value=row.split("/")[0];
        $("routeAbilities").value=String(a.stat);
        routeOptions(row);
        $("routeAbilities").focus();
      };
      $("abilityLinks").append(button);
    }
    const list=$("grantScope"), replacement=$("grantItem");
    $("grantPanel").hidden=!a.grants.length;
    $("grantInfo").textContent=a.grants.length ? units(a.grants.length,"grant")+". Keeps equipped flags. Equipment stats can affect several items." :
      "No grants in these tables. You can still add this ability to a player.";
    list.replaceChildren();
    for (const g of a.grants) {
      const label=g.equipment ? " · "+(g.equipment.map(id=>bladeItems.get("item/"+id) || "Item "+id).join(", ") || "No linked gear") :
        g.table==="plrp" ? " · Character "+g.character+(g.equipped ? " equipped" : " stored") :
        g.table==="bons" ? " · Reward "+g.reward+" · Character "+g.character : "";
      list.add(new Option(g.key+label,g.key));
    }
    for (const table of new Set(a.grants.map(g=>g.table))) {
      const count=a.grants.filter(g=>g.table===table).length;
      if (count>1) list.add(new Option("All "+(names[table] || "equipment stats")+" · "+count,table));
    }
    if (a.grants.length>1) list.add(new Option("All listed grants · "+a.grants.length,"all"));
    replacement.replaceChildren(...abilityIndex.abilities.filter(b=>b!==a).map(abilityOption));
    if (a.item===265 && abilityById(266)) replacement.value="266";
    list.onchange=()=>{$("openGrant").disabled=!list.value.includes("/");};
    list.onchange();
    $("openGrant").onclick=()=>{
      const g=a.grants.find(g=>g.key===list.value);
      if (g.table==="stat") goToSystem("stat/"+g.row);
      else goToBattle(g.table,g.row,g.field);
    };
  }
  function loadPlayer() {
    const p=playerRow(), select=$("loadoutSlot"), body=$("loadoutRows");
    $("loadoutCost").textContent=p.spent+" AP equipped · "+p.ap+" player AP"+(p.spent>p.ap ? " · Above row AP" : "");
    $("loadoutCost").className=p.spent>p.ap ? "warn" : "accent";
    select.replaceChildren();
    body.replaceChildren();
    let empty;
    for (const [i,s] of p.slots.entries()) {
      const a=abilityById(s.item);
      if (!s.item && !s.equipped) {
        select.add(new Option(i+" · Empty",i));
        empty??=i;
        continue;
      }
      const tr=body.insertRow(), label=a ? abilityName(a) : "Item "+s.item;
      if (a) {
        select.add(new Option(i+" · "+label,i));
        const choose=node("button",label);
        choose.onclick=()=>{select.value=i;findAbility(String(a.item));};
        tr.insertCell().textContent=i;
        tr.insertCell().append(choose);
      } else {
        tr.insertCell().textContent=i;
        tr.insertCell().textContent=label;
      }
      tr.insertCell().textContent=!a ? "Reserved" : s.equipped ? "Equipped" : "Stored";
      tr.insertCell().textContent=a ? a.ap : "—";
    }
    if (empty!==undefined) select.value=empty;
    $("slotAction").value="equip";
    $("tryPlayer").onclick=()=>{
      $("routeAbilities").value=p.stats.join(" ");
      show("routePage");
      $("routeAbilities").focus();
    };
    $("playerAP").onclick=()=>goToBattle("plrp",p.row,"Ap");
    describeSlot();
  }
  function describeSlot() {
    const s=playerRow().slots[$("loadoutSlot").value], a=currentAbility(), op=$("slotAction").value;
    const before=s?.ability ? abilityName(abilityById(s.item)) : "Empty";
    const invalid=!s || !a || op==="clear" && s.item!==a.item;
    $("previewSlot").disabled=invalid;
    $("slotInfo").textContent=!s ? "No editable slots." : !a ? "Choose an ability." :
      invalid ? "Select the current ability to clear its slot." : before+" → "+(op==="clear" ? "Empty" :
      abilityName(a)+(op==="equip" ? " equipped" : " stored"));
  }
  function previewAbility(scope,value) {
    try {
      const a=currentAbility();
      const result=Combat.editAbility(original,scenes,recipe,a.item,scope,value);
      if (!result.changes.length) return status("These values already match.");
      const costs=result.costs.map(c=>"Row "+c.row+" · "+c.before+" → "+c.after+" AP (row AP "+c.ap+")");
      const action=scope==="ap" ? "Cost per copy · "+a.ap+" → "+value+" AP" :
        typeof value==="string" ? $("slotInfo").textContent : "Replace "+abilityName(a)+" with "+abilityName(abilityById(value));
      previewChanges(result,abilityName(a)+" · "+scope,action+" · "+(costs.join(". ") || "Equipped AP totals stay the same."));
    } catch(e) {status(e.message,true);}
  }
  $("saveAbilities").onclick=()=>json("abilities.json",abilityIndex);
  $("abilityQuery").oninput=$("abilityFilter").onchange=listAbilities;
  $("abilityId").onchange=describeAbility;
  $("abilityPlayer").onchange=loadPlayer;
  $("slotAction").onchange=$("loadoutSlot").onchange=describeSlot;
  $("previewAP").onclick=()=>previewAbility("ap",$("abilityAP").valueAsNumber);
  $("previewGrant").onclick=()=>previewAbility($("grantScope").value,Number($("grantItem").value));
  $("previewSlot").onclick=()=>previewAbility($("slotAction").value,playerRow().row+"/"+$("loadoutSlot").value);
  const chainReady=()=>original && scenes.has(Combat.system) && scenes.has(Combat.chainMotion);
  let chainRun, chainStep=0;
  function testRow(body,step,labels,kind,onRemove) {
    const tr=body.insertRow();
    for (const [key,label] of Object.entries(labels)) {
      const input=node("input");
      input.name=key;
      input.type=typeof step[key]==="boolean" ? "checkbox" : "number";
      if (input.type==="checkbox") input.checked=step[key];
      else {
        input.value=step[key] ?? "";
        if (key==="distance" || key==="dy") input.step="any";
        else input.min=key==="count" ? 1 : 0;
      }
      input.setAttribute("aria-label",label);
      tr.insertCell().append(input);
    }
    const remove=node("button","×");
    remove.setAttribute("aria-label","Remove "+kind);
    remove.onclick=()=>{tr.remove();onRemove();};
    tr.insertCell().append(remove);
    return tr;
  }
  function chainRow(step) {
    testRow($("chainInputs"),{square:false,touching:true,...step},{frame:"Frame",hit:"Hit",square:"Square",touching:"In reach",distance:"Distance",dy:"Offset",expect:"Expected motion"},"press",runPresses);
  }
  $("editBoosts").onclick=()=>goToSystem("sstm/0");
  let contactSide="edited", sweepChecks={};
  let bladePose;
  const chainScenes=()=>bladePose ? new Map([...scenes,[Combat.chainPose,bladePose.data]]) : scenes;
  async function loadBladePose(file=poseFiles.get(Combat.chainPose)) {
    if (!file || bladePose?.file===file) return;
    if (file.name!=="P_EX100.skrp") throw Error("Choose P_EX100.skrp with body and weapon bones.");
    bladePose=await poseData(file);
  }
  input("chooseBladePose","bladePoseFile",async ([file])=>{
    await loadBladePose(file);
    poseFiles.set(Combat.chainPose,file);
    runPresses();
    status("Loaded "+file.name+". Choose a blade to test shape contacts.");
  });
  $("chainBlade").onchange=async ()=>{
    if (!$("chainBlade").value) return;
    try {await loadBladePose();runPresses();} catch(e) {status(e.message,true);}
  };
  $("addBladeKey").onclick=()=>{
    const last=testInputs($("bladeKeys")).at(-1);
    const tr=keyRow({...last,frame:last.frame+10},true);
    runPresses();
    tr.querySelector("input").focus();
  };
  function contactInput() {
    const number=optional;
    const [path,slot]=$("breakSource").value.split("#");
    return $("contactOn").checked ? {contact:{link:$("contactLink").checked,from:number("contactFrom"),
      until:number("contactUntil"),
      ...($("chainBlade").value && {blade:$("chainBlade").value,keys:testInputs($("bladeKeys"))}),
      ...($("breakOn").checked && {breakout:{limit:number("breakLimit"),start:number("breakStart"),
        delay:path ? {path,slot:Number(slot)} : number("breakDelay"),drain:$("breakDrain").checked,expect:number("expectBreak"),
        expectDamage:$("damageRow").value ? number("expectLanded") : null}}),
      expectHits:number("expectHits"),expectPower:number("expectPower"),
      enemy:$("damageRow").value==="" ? undefined : {row:Number($("damageRow").value),
        level:number("enemyLevel"),playerLevel:number("playerLevel"),expectDamage:number("expectDamage"),
        sweep:$("sweep").value || undefined,expectSweep:sweepChecks[$("sweep").value],
        difficulty:$("damageDifficulty").value,boosts:$("applyBoosts").checked}}} : {};
  }
  function paintMatchups() {
    const spell=page==="volleyPage";
    const {original,edited,input}=spell ? volleyRun : chainRun;
    const enemy=(spell ? input.matchup : input.contact).enemy;
    const before=(spell ? original : original.contact).sweep, after=(spell ? edited : edited.contact).sweep;
    const roster=enemy.sweep==="roster", body=$("matchRows");
    const axis={enemy:"Enemy lv.",player:"Player lv.",both:"Both lv.",roster:"Row"}[enemy.sweep];
    const value=r=>roster ? r.row : enemy.sweep==="player" ? r.playerLevel : r.level;
    $("matchAxis").textContent=axis;
    $("matchCheck").hidden=!enemy.expectSweep;
    const label=r=>axis+" "+value(r);
    const fields=["defense","hp","total","remaining","ko"];
    const csv=["Row,PlayerLevel,EnemyLevel,OriginalDefense,Defense,OriginalHP,HP,OriginalDamage,Damage,OriginalRemaining,Remaining,OriginalKO,KO,Pass"];
    $("matchups").hidden=false;
    $("matchStart").textContent=label(after[0]);
    $("matchEnd").textContent=label(after.at(-1));
    for (const [id,rows] of [["matchOriginal",before],["matchEdited",after]]) {
      const points=rows.map((r,i)=>[i*100/Math.max(1,rows.length-1),100*(1-r.remaining/r.hp)]);
      // Roster order is categorical. Draw separate marks instead of joining enemies.
      $(id).setAttribute("d",roster ? points.map(([x,y])=>"M"+x+" "+y+"v3").join("") : "M"+points.join(" L"));
    }
    body.replaceChildren();
    let changed=0,failed=0;
    after.forEach((r,i)=>{
      const old=before[i], diff=fields.some(k=>old[k]!==r[k]);
      if (diff) changed++;
      if (r.matches===false) failed++;
      csv.push([r.row,r.playerLevel,r.level,...fields.flatMap(k=>[old[k],r[k]]),r.matches].join(","));
      if ($("changesOnly").checked && !diff && r.matches!==false) return;
      const tr=body.insertRow(), b=node("button",value(r));
      if (r.row===enemy.row && r.level===enemy.level && r.playerLevel===enemy.playerLevel)
        tr.dataset.selected="";
      b.setAttribute("aria-label","Inspect enemy row "+r.row+" level "+r.level+" against player level "+r.playerLevel);
      b.onclick=()=>{
        if (spell) {
          $("vEnemy").value=r.row;
          $("vEnemyLevel").value=r.level;
          $("vLevel").value=r.playerLevel;
          if (enemy.expectSweep) $("vDamage").value=enemy.expectSweep[i][1];
          runVolley();
          if (volleyRun) $("volleyFrame").focus();
          return;
        }
        $("damageRow").value=r.row;
        $("enemyLevel").value=r.level;
        $("playerLevel").value=r.playerLevel;
        if (enemy.expectSweep) $("expectDamage").value=enemy.expectSweep[i][1];
        contactSide="edited";
        runPresses();
        if (chainRun) $("contactEdited").focus();
      };
      tr.insertCell().append(b);
      for (const k of fields) {
        const cell=tr.insertCell();
        cell.textContent=r[k] ?? "—";
        if (r[k]!==old[k]) {
          cell.prepend(node("del",old[k] ?? "—"));
          cell.className="accent";
        }
      }
      if (r.matches===null) return;
      const result=tr.insertCell();
      result.textContent=r.matches ? "Pass" : "Fail";
      if (r.matches===false) result.className="warn";
    });
    const kos=list=>list.filter(r=>r.ko!==null).length;
    const fixed=[!roster && "Row "+enemy.row,["enemy","roster"].includes(enemy.sweep) && "Player level "+enemy.playerLevel,
      ["player","roster"].includes(enemy.sweep) && "Enemy level "+enemy.level].filter(Boolean).join(" · ");
    $("matchSummary").textContent=fixed+" · "+after.length+" matchups · "+changed+" changed · KOs "+kos(before)+" → "+kos(after)+
      (enemy.expectSweep ? " · "+failed+" failed checks" : "")+" · Showing "+body.rows.length+" rows";
    $("saveMatchups").onclick=()=>download("KHDMC-matchups.csv",csv.join("\r\n")+"\r\n");
  }
  $("changesOnly").onchange=paintMatchups;
  let bladeRuns,bladeFrame;
  function bladeInspector() {
    $("bladeInspector").hidden=!bladeRuns;
    if (!bladeRuns) return;
    const {original,edited}=bladeRuns,slider=$("bladeFrame"),jumps=$("bladeJumps");
    const ranges=[...original.ranges,...edited.ranges];
    slider.max=$("bladeNumber").max=Math.max(0,...ranges.map(r=>r.end-1));
    jumps.replaceChildren();
    const starts=new Set(bladeRuns[contactSide].ranges.map(r=>r.start).sort((a,b)=>a-b));
    if (starts.size) jumps.append(node("small","Windows"));
    for (const f of starts) jumps.append(objectButton("F"+f,()=>inspectBlade(f)));
    inspectBlade(bladeFrame ?? edited.ranges[0]?.start ?? original.ranges[0]?.start ?? 0);
  }
  function inspectBlade(frame) {
    if (!bladeRuns) return;
    const slider=$("bladeFrame"),max=Number(slider.max);
    frame=bladeFrame=Math.max(0,Math.min(max,frame));
    slider.value=$("bladeNumber").value=frame;
    $("bladeBack").disabled=!frame;
    $("bladeNext").disabled=frame===max;
    for (const b of $("bladeJumps").querySelectorAll("button")) b.setAttribute("aria-pressed",b.textContent==="F"+frame);
    const a=bladeRuns.original.inspect(frame),b=bladeRuns.edited.inspect(frame);
    const {point,samples,fit}=contactSide==="edited" ? b : a;
    drawContacts($("bladeView"),frame,point,chainRun.input.contact.keys,bladeRuns.original.ranges,bladeRuns.edited.ranges,"#ddf6ff",[],contactSide==="edited" && fit);
    const coords=values=>values.map(n=>Number(n.toFixed(1))).join(", ")+" cm";
    $("bladeStatus").replaceChildren(node("span","Original · "+a.status),node("br"),node("strong","Edited · "+b.status),
      node("p","F"+frame+" · Target X, Y, Z · "+coords([point.x,point.y,point.z])));
    const rows=$("bladeRows");
    rows.replaceChildren();
    for (const s of samples) {
      const tr=rows.insertRow(),cell=tr.insertCell();
      if (s===fit) tr.className="fit";
      cell.append(objectButton(s.model.slice(4,-5)+" #"+s.id.slice(6),()=>goToHits(s.model,s.id.slice(6))),
        node("br"),node("small","Slot "+s.slot+" · ID "+s.attack));
      tr.insertCell().textContent=s.r+" cm";
      const outcome=tr.insertCell();
      outcome.textContent=s.count ? units(s.count,"hit") : s.inside ? "Overlap" : s.radius ? "Needs "+s.radius+" cm" : "Clear";
      if (s.count) outcome.className="accent";
      outcome.append(node("br"),node("small",coords(s.center)));
    }
    const edit=contactSide==="edited";
    $("bladeFit").hidden=!edit || !fit;
    $("fitNote").textContent=!edit ? "Switch to Edited to preview a change." : !fit ?
      "Choose a miss with Reach on to fit a sphere." : "Smallest increase · #"+fit.id.slice(6)+" from "+fit.r+" to "+fit.radius+" cm";
  }
  $("bladeFrame").oninput=e=>inspectBlade(e.target.valueAsNumber);
  $("bladeNumber").onchange=e=>inspectBlade(e.target.validity.valid && e.target.value ? e.target.valueAsNumber : bladeFrame);
  $("bladeBack").onclick=()=>inspectBlade(bladeFrame-1);
  $("bladeNext").onclick=()=>inspectBlade(bladeFrame+1);
  $("bladeCsv").onclick=()=>{
    try {
      download("blade-"+contactSide+".csv",bladeRuns[contactSide].csv());
      status("Exported "+contactSide+" shapes. Keep the pose samples local.");
    } catch(e) {status(e.message,true);}
  };
  $("bladeFit").onclick=()=>{
    try {
      const edit=bladeRuns.edited.resize(bladeFrame);
      const hits=edit.hits.slice(0,32).map(f=>"F"+f);
      if (edit.hits.length>32) hits.push("and "+(edit.hits.length-32)+" more");
      previewChanges(edit,"Fit sphere at F"+bladeFrame,edit.model+" · Changes every use of this shape. "+
        "New hit frames · "+(hits.join(", ") || "none")+(edit.damage==null ? "" : " · "+edit.damage+" damage")+
        (edit.hits.includes(bladeFrame) ? "" : ". Overlaps here, but no hit lands on this frame."),false);
    } catch(e) {status(e.message,true);}
  };
  const landedText=t=>units(t.hits,"hit")+" landed · "+t.power+" power"+
    (t.damage===undefined ? "" : " · "+t.damage+" HP lost");
  const escapeText=b=>(b.frame===null ? "no breakout" : "breakout at F"+b.frame)+" · "+landedText(b.landed);
  function updateFit() {
    const group=$("breakRow").value==="all";
    $("balancePanel").hidden=!group;
    $("fitBreak").disabled=group && !$("balanceRows").querySelector("input:checked");
    $("fitError").textContent="";
  }
  $("breakRow").onchange=$("balanceRows").onchange=updateFit;
  $("fitBreak").onclick=()=>{
    try {
      const row=$("breakRow").value;
      const selected=row==="all" ? Array.from($("balanceRows").querySelectorAll("input:checked"),box=>box.value).join(",") : row;
      const edit=Combat.fitBreakout(original,chainScenes(),recipe,chainRun.input,selected);
      previewChanges(edit,"Keep hits through F"+edit.through,
        "Changes every use of "+units(edit.changes.length,"attack row")+" ("+units(edit.uses,"hit")+" in this combo). "+
        "Largest reduction · "+units(edit.maxCut,"point")+". Current · "+
        escapeText(edit.before)+". Preview · "+escapeText(edit.after)+". "+
        (edit.after.failed.length ? "Failed contact checks · "+edit.after.failed.join(", ")+". Saved checks stay fixed." :
          "No failed contact checks."),false);
    } catch(e) {$("fitError").textContent=e.message;}
  };
  function paintContacts() {
    const {original,edited,input}=chainRun, report=chainRun[contactSide].contact;
    const format=q=>units(q.hits.length,"hit")+" · "+q.power+" power · "+q.drive+" drive · "+q.revenge+" revenge"+
      (q.damage ? " · "+q.damage.total+" damage · "+q.damage.remaining+"/"+q.damage.hp+" HP"+
        (q.damage.ko===null ? "" : " · KO frame "+q.damage.ko) : "");
    const totals=$("contactTotals");
    totals.replaceChildren(node("div","Original · "+format(original.contact)),node("strong","Edited · "+format(edited.contact)));
    const {expectHits,expectPower,from,breakout}=input.contact;
    $("breakReport").hidden=!breakout;
    if (breakout) {
      const summary=({contact:{breakout:b}})=>b.delay+"f delay · "+escapeText(b);
      $("breakSummary").textContent="Original · "+summary(original)+" / Edited · "+summary(edited);
      const {events,trigger}=report.breakout;
      const current=edited.contact.breakout,select=$("breakRow"),prior=select.value;
      const choices=Combat.breakoutRows(edited.contact);
      const body=$("balanceRows"),off=new Set(Array.from(body.querySelectorAll("input:not(:checked)"),box=>box.value));
      select.replaceChildren();
      body.replaceChildren();
      for (const {id,frame,gain,uses} of choices) {
        if (frame<current.frame) select.add(new Option(id+" · +"+gain,id,false,id===prior));
        const tr=body.insertRow(),label=node("label"),box=node("input");
        box.type="checkbox";
        box.value=id;
        box.checked=!off.has(id);
        label.append(box,"Row "+id);
        tr.insertCell().append(label);
        for (const v of ["F"+frame,"+"+gain,uses]) tr.insertCell().textContent=v;
      }
      if (choices.length>1) select.add(new Option("Balance rows","all",false,prior==="all"));
      $("breakFit").hidden=contactSide!=="edited" || !select.length || current.landed.hits===edited.contact.hits.length || current.frame===null;
      updateFit();
      $("breakTrigger").hidden=!trigger;
      $("breakTrigger").onclick=()=>openWindow(breakout.delay.path,breakout.delay.slot,trigger);
      const rows=$("breakRows");
      rows.replaceChildren();
      for (const e of events) {
        const tr=rows.insertRow();
        tr.insertCell().textContent=e.frame;
        tr.insertCell().textContent={hit:"Hit",check:"Below limit",ko:"KO",breakout:"Breakout"}[e.kind];
        const add=tr.insertCell();
        if (e.row!=null) add.append(objectButton("+"+e.add,()=>goToBattle("atkp",e.row,"RevengeDamage")));
        tr.insertCell().textContent=e.meter;
        tr.insertCell().textContent=breakout.limit;
        if (e.kind==="breakout") tr.className="warn";
      }
    }
    $("shapeHead").hidden=!input.contact.blade;
    bladeInspector();
    const d=report.damage, panel=$("damageStats");
    panel.hidden=$("damageHead").hidden=$("hpHead").hidden=!d;
    panel.replaceChildren();
    if (d) {
      function edit(label,name,row,key) {
        const button=node("button",label);
        button.onclick=()=>goToBattle(name,row,key);
        panel.append(button);
      }
      edit("Enemy "+d.id+" · "+d.hp+" HP","enmp",d.row,"Health[0]");
      edit("Strength "+d.strength,"lvup",d.levelRow,"Strength");
      edit("Magic "+d.magic,"lvup",d.levelRow,"Magic");
      edit("Enemy level "+input.contact.enemy.level,"lvpm",String(input.contact.enemy.level),"Defense");
      panel.append(node("small","Defense "+d.defense+" · Stat floor "+d.floor+" · Cap "+(d.cap ?? "none")+
        " · General "+d.general+"%. Choose damage to edit the enemy’s weakness."));
    }
    const stages=$("damageRows");
    stages.replaceChildren();
    $("damageStages").hidden=!report.hits[0]?.modifiers;
    if (!$("damageStages").hidden) for (const h of report.hits) {
      const m=h.modifiers, tr=stages.insertRow();
      function cell(value,note) {
        const td=tr.insertCell();
        td.textContent=value;
        if (note) td.append(node("small",note));
      }
      cell(h.frame);
      cell(m.base,h.usesMagic ? "Magic" : "Strength");
      cell(m.afterDifficulty,m.difficulty+"%");
      cell(m.afterElement,h.element+" +"+m.element+"%");
      cell("+"+m.bonus+"%",m.kind);
      cell(h.damage);
    }
    if (breakout?.expectDamage!=null || breakout?.expect!=null || expectHits!==null || expectPower!==null || input.contact.enemy?.expectDamage!=null || input.contact.enemy?.expectSweep) {
      const err=edited.contact.failed;
      totals.append(node("div",err.length ? "Failed expectations · "+err.join(", ") : "Hit expectations passed",err.length ? "warn" : "accent"));
    }
    $("contactOriginal").setAttribute("aria-pressed",contactSide==="original");
    $("contactEdited").setAttribute("aria-pressed",contactSide==="edited");
    const bars=$("contactBars"), body=$("contactHits");
    bars.replaceChildren();
    body.replaceChildren();
    const start=chainRun.input.presses[0].frame;
    const extent=Math.max(1,...report.windows.map(w=>w.end-start));
    const tracks=[];
    function mark(track,a,b,cls) {
      if (b<=a) return;
      const marker=node("i",undefined,cls);
      marker.style.left=(a-start)*100/extent+"%";
      marker.style.width=(b-a)*100/extent+"%";
      track.append(marker);
    }
    const reach=[];
    for (const {frame,touching} of input.presses) {
      if (touching===false) {
        if (reach.at(-1)?.[1]===Infinity) reach.at(-1)[1]=frame;
      } else if (reach.at(-1)?.[1]!==Infinity) reach.push([frame,Infinity]);
    }
    if (!report.windows.length) bars.append(node("small","No hit windows found for these slots."));
    for (const w of report.windows) {
      const a=Math.max(w.start,from), b=w.stop;
      const spans=w.spans ?? reach.map(([x,y])=>[Math.max(a,x),Math.min(b,y)]).filter(([x,y])=>x<y);
      const info=w.reason || (!spans.length ? (w.spans ? "No overlap or cut short" : "Outside contact or cut short") :
        spans.map(span=>span.join("–")).join(", ")+(w.twin ? " · Two copies" : ""));
      const button=node("button",(w.path===Combat.chainWeapon ? "Weapon" : "Body")+" · "+w.attack+" · Group "+w.group+" · "+info);
      const track=node("span",undefined,"track");
      mark(track,w.start,w.end,"unused");
      if (!w.reason) for (const [x,y] of spans) mark(track,x,y);
      tracks.push(track);
      button.append(track);
      button.onclick=()=>openWindow(w.path,w.slot,w.row);
      bars.append(button);
    }
    for (const hit of report.hits) {
      const w=report.windows[hit.window], tr=body.insertRow();
      const button=(label,fn)=>{
        const b=node("button",label);
        b.onclick=fn;
        tr.insertCell().append(b);
      };
      mark(tracks[hit.window],hit.frame,hit.frame+1,"land");
      if (bladeRuns) button(hit.frame,()=>{inspectBlade(hit.frame);$("bladeFrame").focus();});
      else tr.insertCell().textContent=hit.frame;
      button(w.attack,()=>{
        const id=recipe.edits.find(([path,row,k])=>path===w.path && row===w.row && k==="Param1")?.[3] ??
          scenes.get(w.path).get(w.row).field("Param1");
        goToAttack(String(id),w.path+"#"+w.row);
      });
      tr.insertCell().textContent=hit.sub;
      button(hit.power,()=>goToBattle("atkp",hit.row,"Power"));
      if (d) {
        button(hit.damage,()=>goToBattle("enmp",d.row,hit.element+"Weakness"));
        const detail=(hit.usesMagic ? "Magic" : "Strength")+" after defense and limits "+hit.stat+
          " · "+hit.element+" "+hit.resistance+"% · General "+d.general+"%";
        const link=tr.lastChild.firstChild;
        link.title=detail;
        link.setAttribute("aria-label",hit.damage+" damage · "+detail+". Edit weakness");
        const hp=tr.insertCell();
        hp.textContent=hit.remaining;
        hp.className="accent";
      }
      button(hit.interval,()=>goToBattle("atkp",hit.row,"Interval"));
      tr.insertCell().textContent=hit.drive;
      button(hit.revenge,()=>goToBattle("atkp",hit.row,"RevengeDamage"));
      if (hit.shape) button(w.model.slice(4,-5)+" #"+hit.shape.slice(6),()=>goToHits(w.model,hit.shape.slice(6)));
    }
    if (report.hits.some(h=>h.full)) totals.append(node("div","All four timers were busy. Some windows could not repeat.","warn"));
  }
  function openWindow(path,slot,row) {
    $("scriptFile").value=path;
    show("scriptPage",String(slot));
    $("record").value=row;
    recordFields();
    $("record").focus();
  }
  $("contactOriginal").onclick=()=>{contactSide="original";paintContacts();};
  $("contactEdited").onclick=()=>{contactSide="edited";paintContacts();};
  const optional=id=>!$(id).value && !$(id).validity.badInput ? null : $(id).valueAsNumber;
  const ids=id=>$(id).value.trim().split(/[\s,]+/).filter(Boolean).map(x=>/^\d+$/.test(x) ? Number(x) : NaN);
  function testInputs(body) {
    return Array.from(body.rows,tr=>Object.fromEntries(Array.from(tr.querySelectorAll("input"),el=>
      [el.name,el.type==="checkbox" ? el.checked : ["expect","mp","maxMp"].includes(el.name) && !el.value && !el.validity.badInput ? null : el.valueAsNumber])));
  }
  function chainInput() {
    const presses=testInputs($("chainInputs"));
    if (!$("contactOn").checked) for (const press of presses) delete press.touching;
    const start=$("chainAir").value;
    return Combat.chainCase({player:Number($("chainPlayer").value),charging:$("charging").checked,air:start==="air",
      block:start==="block",landing:start==="launch" ? $("chainLanding").valueAsNumber : undefined,target:$("chainTarget").value,
      cos:$("chainCos").valueAsNumber,gear:ids("chainGear"),extraItems:ids("chainExtras"),presses,...contactInput()});
  }
  function setChain(c) {
    $("balanceRows").replaceChildren();
    $("breakRow").replaceChildren();
    $("contactOn").checked=!!c.contact;
    $("chainBlade").value=c.contact?.blade ?? "";
    $("bladeKeys").replaceChildren();
    for (const k of c.contact?.keys ?? [{frame:0,x:0,y:0,z:120}]) keyRow(k,true);
    $("contactLink").checked=c.contact?.link ?? true;
    $("contactFrom").value=c.contact?.from ?? 0;
    $("contactUntil").value=c.contact?.until ?? "";
    $("expectHits").value=c.contact?.expectHits ?? "";
    $("expectPower").value=c.contact?.expectPower ?? "";
    const b=c.contact?.breakout;
    $("breakOn").checked=!!b;
    $("breakStart").value=b?.start ?? 0;
    $("breakLimit").value=b?.limit ?? 100;
    $("breakSource").value=b?.delay.path ? b.delay.path+"#"+b.delay.slot : "";
    $("breakDelay").value=typeof b?.delay==="number" ? b.delay : 20;
    $("breakDrain").checked=!!b?.drain;
    $("expectBreak").value=b?.expect ?? "";
    $("expectLanded").value=b?.expectDamage ?? "";
    const e=c.contact?.enemy;
    $("damageRow").value=e?.row ?? "";
    $("enemyLevel").value=e?.level ?? 1;
    $("playerLevel").value=e?.playerLevel ?? 1;
    $("expectDamage").value=e?.expectDamage ?? "";
    $("charging").checked=!!c.charging;
    $("damageDifficulty").value=e?.difficulty ?? "Standard";
    $("applyBoosts").checked=!!e?.boosts;
    $("sweep").value=e?.sweep ?? "";
    sweepChecks=e?.expectSweep ? {[e.sweep]:e.expectSweep} : {};
    $("changesOnly").checked=false;
    contactSide="edited";
    bladeFrame=undefined;
    $("chainPlayer").value=c.player;
    $("chainGear").value=c.gear.join(" ");
    $("chainExtras").value=c.extraItems.join(" ");
    $("chainAir").value=c.landing ? "launch" : c.block ? "block" : c.air ? "air" : "ground";
    $("chainLanding").value=c.landing ?? 60;
    $("chainTarget").value=c.target;
    $("chainCos").value=c.cos;
    $("chainInputs").replaceChildren();
    c.presses.forEach(chainRow);
    chainStep=0;
    runPresses();
  }
  function matchupRows(enemy,select) {
    const previous=enemy.value,last=select.value;
    enemy.replaceChildren(new Option("Off",""),...(edited.enmp?.ids ?? []).map(id=>
      new Option("Row "+id+" · ID "+edited.enmp.field(id,"Id"),id,false,id===previous)));
    select.replaceChildren(...edited.plrp.ids.map(id=>new Option("Row "+id+" · Character "+edited.plrp.field(id,"Character"),id,false,id===last)));
  }
  function loadChain() {
    $("contactPanel").before($("matchups"));
    const ready=!!chainReady();
    $("noChain").hidden=ready;
    $("chainPanel").hidden=!ready;
    if (!ready) return;
    $("contactHelp").hidden=scenes.has(Combat.chainWeapon);
    matchupRows($("damageRow"),$("chainPlayer"));
    if (!$("chainInputs").rows.length) setChain(Combat.chainCase({presses:[0,21,22,48,78,108].map(frame=>({frame}))}));
    else runPresses();
  }
  function runPresses() {
    const body=$("chainResults"), list=$("chainInputs"), message=$("chainStatus");
    body.replaceChildren();
    $("contactPanel").hidden=true;
    const keys=$("bladeKeys");
    $("bladePath").hidden=!$("chainBlade").value;
    $("bladeHelp").textContent=bladePose ? "P_EX100.skrp loaded · Choose a hitbox in Projected hits to edit its shape." :
      "Load P_EX100.mdlx, a W_EX010 model and P_EX100.skrp to test animated hitboxes.";
    $("addBladeKey").disabled=keys.rows.length>=64;
    for (const tr of keys.rows) tr.querySelector("button").disabled=keys.rows.length===1;
    $("matchups").hidden=true;
    $("breakControls").hidden=!$("breakOn").checked;
    $("delayLabel").hidden=!!$("breakSource").value;
    $("reachHead").hidden=$("contactControls").hidden=!$("contactOn").checked;
    for (const id of ["enemyLevel","playerLevel","expectDamage","expectLanded","damageDifficulty","applyBoosts","sweep"]) $(id).disabled=$("damageRow").value==="";
    $("editBoosts").disabled=!scenes.get(Combat.system)?.has("sstm/0");
    const auto=$("contactOn").checked && $("contactLink").checked;
    $("chainStep").hidden=true;
    $("landingLabel").hidden=$("chainAir").value!=="launch";
    $("chainLimits").textContent="";
    $("addPress").disabled=list.rows.length>=64;
    for (const tr of list.rows) {
      tr.querySelector("button").disabled=list.rows.length===1;
      const hit=tr.querySelector("[name=hit]");
      tr.querySelector("[name=touching]").parentElement.hidden=$("reachHead").hidden;
      hit.disabled=auto || tr.sectionRowIndex===0;
      hit.hidden=auto;
      hit.nextElementSibling?.remove();
    }
    $("pressPanel").hidden=true;
    chainRun=bladeRuns=null;
    try {
      const c=chainInput(),records=chainScenes();
      if (c.contact?.blade) bladeRuns={original:Combat.bladeTrace(original,records,Combat.blank(),c),
        edited:Combat.bladeTrace(original,records,recipe,c)};
      const before=bladeRuns?.original.result ?? Combat.runChain(original,records,Combat.blank(),c);
      const after=bladeRuns?.edited.result ?? Combat.runChain(original,records,recipe,c);
      chainRun={input:c,original:before,edited:after};
      const limits=({limits:l,after})=>(after===undefined ? "" : "Slash from F"+Math.ceil(after)+" · ")+"Ground "+l.ground+" · Air "+l.air+" · Finishers "+l.finishers+" · Combo Master "+(l.master ? "on" : "off")+
        (l.berserk ? " · Berserk +"+l.berserk+" Strength · No finishers" : "");
      $("chainLimits").textContent=(limits(before)===limits(after) ? "" : "Original · "+limits(before)+" → Edited · ")+limits(after)+
        " · Equipped items "+(after.items.join(", ") || "none");
      const checks=after.steps.filter(s=>s.matches!==null).length;
      let changed=0;
      for (const [i,step] of after.steps.entries()) {
        const old=before.steps[i], tr=body.insertRow(), link=node("button",step.frame);
        if (auto) list.rows[i].cells[1].append(node("span",step.connected ? "Yes" : "—"));
        link.onclick=()=>inspectPress(i);
        tr.insertCell().append(link);
        tr.insertCell().textContent=old.selected?.motion ?? "—";
        const cell=tr.insertCell();
        cell.textContent=step.selected?.motion ?? "—";
        if (old.selected?.row!==step.selected?.row || old.selected?.motion!==step.selected?.motion || old.gate!==step.gate) {
          cell.className="accent";
          changed++;
        }
        tr.insertCell().textContent=step.gate;
        const result=tr.insertCell();
        result.textContent=step.matches===null ? "—" : step.matches ? "Pass" : "Fail";
        result.className=step.matches===null ? "" : step.matches ? "pass" : "warn";
      }
      message.className=after.failed.length ? "warn" : "";
      message.textContent=changed+(changed===1 ? " changed press" : " changed presses")+" · "+
        (checks ? (checks-after.failed.length)+" of "+checks+" checks passed" : "No expectations set")+". Select a frame for details.";
      if (after.contact) {
        $("contactPanel").hidden=false;
        paintContacts();
        if (after.contact.sweep) paintMatchups();
        if (after.contact.failed.length) {
          message.className="warn";
          message.textContent+=" Check hit totals below.";
        }
      }
      inspectPress(Math.min(chainStep,after.steps.length-1));
    } catch(e) {
      message.className="warn";
      message.textContent=e.message;
    }
    $("controllerLua").disabled=$("chainLua").disabled=$("saveChain").disabled=$("saveRun").disabled=$("pinRun").disabled=!chainRun;
  }
  function inspectPress(i) {
    chainStep=i;
    $("pressPanel").hidden=true;
    $("linkError").textContent="";
    $("openLink").hidden=!Combat.nextLink(chainRun.edited,i+1);
    const {original:before,edited:after}=chainRun, step=after.steps[i], old=before.steps[i];
    const {frame,selected}=step;
    for (const tr of $("chainResults").rows) {
      const active=tr.sectionRowIndex===i;
      tr.classList.toggle("active",active);
      tr.querySelector("button").setAttribute("aria-pressed",active);
    }
    $("chainStep").hidden=false;
    $("chainTitle").textContent="Frame "+frame+(step.square ? " · Square · " : " · Attack · ")+step.gate+(step.local===null ? "" : " at local frame "+step.local);
    const describe=s=>s.selected ? s.gate+" · "+describePick(s.selected)+" · swing "+(s.swing ?? s.scenario.swing) : s.gate;
    $("chainWhy").textContent="Original · "+describe(old)+". Edited · "+describe(step)+"."+
      (step.matches===false ? " Expected "+(step.expect ? "motion "+step.expect : "a rejected press")+"." : "");
    const windows=$("chainWindows");
    windows.replaceChildren();
    const slot=selected?.slot ?? step.previous;
    const clip=after.clips.find(m=>m.slot===slot);
    if (clip) {
      const from=frame-(selected ? 0 : step.local);
      windows.append(node("small",clip.names.join(" / ")+" · slot "+slot+" · ends at "+(from+clip.length)+". End frames excluded."));
      for (const w of clip.windows) {
        const label=w.type===11 ? "Combo" : w.type===50 ? "Finisher" : "Free";
        const b=node("button",label+" "+(from+w.start)+"–"+(from+w.end));
        b.onclick=()=>openWindow(Combat.chainMotion,slot,w.id);
        windows.append(b);
      }
    }
    $("chainRoute").hidden=!step.scenario;
    $("chainAttacks").hidden=!selected;
    $("chainRoute").onclick=()=>{
      show("routePage");
      setRouteCase(step.scenario,selected?.row);
      $("routeFrom").focus();
    };
    $("chainAttacks").onclick=()=>goToAttack("route "+selected.row);
  }
  const routeText=t=>t.route.map(n=>n || "×").join(" → ");
  const totalsText=t=>t.hits===undefined ? "" : " · "+units(t.hits,"hit")+" · "+t.power+" power"+
    (t.damage===undefined ? "" : " · "+t.damage+" damage")+(t.ko==null ? "" : " · KO at F"+t.ko)+
    (t.landed ? " · "+(t.breakout===null ? "No breakout" : "Breakout at F"+t.breakout)+" · "+landedText(t.landed) : "");
  $("openLink").onclick=()=>{
    try {
      const edit=Combat.openLink(original,chainScenes(),recipe,chainRun.input,chainStep+1);
      const {before,after}=edit;
      previewChanges(edit,"Open link at F"+edit.frame,"Affects every use of slot "+edit.slots.join(", ")+
        ". Closing frame unchanged. Current · "+routeText(before)+totalsText(before)+
        ". Preview · "+routeText(after)+totalsText(after)+". Failed checks · "+after.failed.length+".",false);
    } catch(e) {$("linkError").textContent=e.message;}
  };
  function scanPress() {
    const from=$("pressFrom").valueAsNumber,to=$("pressTo").valueAsNumber,input=chainRun.input;
    $("pressError").textContent="";
    $("pressReport").hidden=$("pressSave").disabled=true;
    try {
      const rows=Combat.pressScan(original,chainScenes(),recipe,input,chainStep+1,from,to);
      const contact=input.contact;
      const checks=input.presses.some(s=>s.expect!==null) || contact &&
        [contact.expectHits,contact.expectPower,contact.breakout?.expect,contact.breakout?.expectDamage,contact.enemy?.expectDamage,contact.enemy?.expectSweep].some(x=>x!=null);
      const current=input.presses[chainStep].frame,slider=$("pressTrial"),at=$("pressAt");
      for (const el of [slider,at]) {el.min=from;el.max=to;}
      $("firstLabel").textContent="F"+from;
      $("lastLabel").textContent="F"+to;
      $("pressLegend").textContent="Gray = rejected. Blue = accepted."+(checks ? " Green = accepted with all checks passing." : "");
      function lane(key,title) {
        const bar=$(key+"Lane"),passes=[];
        bar.replaceChildren();
        let accepted=0;
        for (const row of rows) {
          const t=row[key],ok=t.motion && checks && !t.failed.length;
          if (t.motion) accepted++;
          if (ok) {
            if (passes.at(-1)?.[1]===row.frame-1) passes.at(-1)[1]++;
            else passes.push([row.frame,row.frame]);
          }
          const cell=node("i",undefined,ok ? "pass" : t.motion ? "allowed" : "");
          cell.title="F"+row.frame+" · "+t.gate;
          cell.onclick=()=>choose(row.frame);
          bar.append(cell);
        }
        $("press"+title).textContent=title+" · "+accepted+" of "+rows.length+" accepted";
        $("press"+title+"Count").textContent=checks ? (passes.length ? "Passing links · "+
          passes.map(([a,b])=>a===b ? "F"+a : "F"+a+"–"+b).join(", ") : "No passing links") : "No saved checks";
      }
      lane("before","Original");
      lane("after","Edited");
      function choose(f) {
        at.value=slider.value=f;
        const row=rows[f-from];
        for (const key of ["before","after"]) {
          const bar=$(key+"Lane");
          bar.querySelector(".cursor")?.classList.remove("cursor");
          bar.children[f-from].classList.add("cursor");
          const t=row[key],detail=$(key+"Trial");
          detail.replaceChildren(node("b",(key==="before" ? "Original" : "Edited")+" · F"+f+" · "+t.gate),
            node("div",routeText(t),"route"),node("p",(t.motion ? "Motion "+t.motion : "Rejected")+totalsText(t)+
              (checks ? (t.failed.length ? " · Failed checks "+t.failed.map(v=>typeof v==="number" ? "F"+v : v).join(", ") : " · All checks passed") : "")));
        }
        $("useTrial").disabled=f===current;
      }
      at.onchange=()=>choose(at.value && at.validity.valid ? at.valueAsNumber : slider.valueAsNumber);
      slider.oninput=()=>choose(slider.valueAsNumber);
      $("useTrial").onclick=()=>{
        const field=$("chainInputs").rows[chainStep].querySelector("[name=frame]");
        field.value=slider.value;
        runPresses();
        field.focus();
      };
      $("pressSave").onclick=()=>download("press-timing.csv",Combat.pressCsv(rows));
      $("pressReport").hidden=$("pressSave").disabled=false;
      choose(Math.max(from,Math.min(to,current)));
    } catch(e) {$("pressError").textContent=e.message;}
  }
  $("pressFrom").oninput=$("pressTo").oninput=()=>{
    $("pressReport").hidden=$("pressSave").disabled=true;
    $("pressError").textContent="";
  };
  $("pressRun").onclick=scanPress;
  $("scanPress").onclick=()=>{
    const input=chainRun.input,step=input.presses[chainStep],press=chainStep+1;
    const {first,last}=Combat.pressBounds(input,press);
    $("pressPanel").hidden=false;
    $("pressTitle").textContent="Press "+press+" · "+(step.square ? "Square" : "Attack")+" at F"+step.frame;
    $("pressHelp").textContent="Move this press between frames "+first+" and "+last+
      ". Scan up to 240 frames including both ends. Each trial replays the whole chain. × marks a rejected press.";
    for (const el of [$("pressFrom"),$("pressTo")]) {el.min=first;el.max=last;}
    $("pressFrom").value=Math.max(first,step.frame-30);
    $("pressTo").value=Math.min(last,step.frame+30);
    scanPress();
    $("pressPanel").scrollIntoView({block:"nearest"});
    ($("pressReport").hidden ? $("pressFrom") : $("pressTrial")).focus();
  };
  $("chainInputs").oninput=$("contactControls").oninput=$("contactOn").oninput=runPresses;
  for (const id of ["charging","chainCos","chainGear","chainExtras","chainTarget","chainPlayer","chainAir","chainLanding"]) $(id).oninput=runPresses;
  $("addPress").onclick=()=>{
    const last=$("chainInputs").rows[$("chainInputs").rows.length-1];
    const field=k=>last.querySelector("[name="+k+"]").valueAsNumber;
    chainRow({frame:field("frame")+30,hit:true,distance:field("distance"),dy:field("dy")});
    runPresses();
    $("chainInputs").lastChild.querySelector("input").focus();
  };
  for (const id of ["clearRun","pinRun"]) $(id).onclick=()=>{
    if (id==="clearRun") sweepChecks={};
    else if (chainRun.edited.contact?.sweep)
      sweepChecks[$("sweep").value]=chainRun.edited.contact.sweep.map(r=>[r.hp,r.total,r.ko]);
    if ($("contactOn").checked) {
      $("expectLanded").value=id==="clearRun" ? "" : chainRun.edited.contact.breakout?.landed.damage ?? "";
      $("expectBreak").value=id==="clearRun" ? "" : chainRun.edited.contact.breakout?.frame ?? 0;
      $("expectHits").value=id==="clearRun" ? "" : chainRun.edited.contact.hits.length;
      $("expectPower").value=id==="clearRun" ? "" : chainRun.edited.contact.power;
      $("expectDamage").value=id==="clearRun" ? "" : chainRun.edited.contact.damage?.total ?? "";
    }
    for (const tr of $("chainInputs").rows)
      tr.querySelector("[name=expect]").value=id==="clearRun" ? "" : chainRun.edited.steps[tr.sectionRowIndex].selected?.motion ?? 0;
    runPresses();
  };
  $("saveChain").onclick=()=>json("chain.json",chainRun.input);
  $("saveRun").onclick=()=>json("chain-results.json",chainRun);
  $("controllerLua").onclick=()=>{
    try {download("controller.lua",Combat.controllerLua(original,chainScenes(),recipe,chainRun.input));}
    catch (e) {status(e.message,true);}
  };
  $("chainLua").onclick=()=>{
    try {download("chain.lua",Combat.chainLua(chainRun.edited));}
    catch (e) {status(e.message,true);}
  };
  input("openChain","chainFile",async ([file])=>{
    if (file.size>524288) throw Error("Chain exceeds 512 KiB.");
    const c=Combat.chainCase(JSON.parse(await file.text()));
    if (c.contact?.blade) await loadBladePose();
    Combat.runChain(original,chainScenes(),recipe,c);
    Combat.runChain(original,chainScenes(),Combat.blank(),c);
    setChain(c);
    status("Chain loaded. Recipe unchanged.");
  });
  $("editPlayer").onclick=()=>{
    show("abilityPage");
    $("abilityPlayer").value=$("chainPlayer").value;
    loadPlayer();
    $("abilityPlayer").focus();
  };
  $("tryChain").onclick=()=>{
    show("chainPage");
    $("chainPlayer").value=$("abilityPlayer").value;
    runPresses();
    $("chainPlayer").focus();
  };
  let mpRun;
  let volleyRun, volleyExpect=null, sideView=false;
  const volleyInputs={};
  let volleyChecks={};
  $("vBoostEdit").onclick=()=>goToSystem("sstm/0");
  for (const [to,from] of [["vDifficulty","damageDifficulty"],["vSweep","sweep"]])
    $(to).replaceChildren(...Array.from($(from).options,o=>o.cloneNode(true)));
  function setVolleyMatch(m) {
    const e=m?.enemy;
    $("vCaster").value=m?.player ?? 0;
    $("vEnemy").value=e?.row ?? "";
    $("vLevel").value=e?.playerLevel ?? 1;
    $("vEnemyLevel").value=e?.level ?? 1;
    $("vGear").value=m?.gear.join(" ") ?? "";
    $("vExtras").value=m?.extraItems.join(" ") ?? "";
    $("vBoosts").checked=!!e?.boosts;
    $("vDifficulty").value=e?.difficulty ?? "Standard";
    $("vDamage").value=e?.expectDamage ?? "";
    $("vSweep").value=e?.sweep ?? "";
    volleyChecks=e?.expectSweep ? {[e.sweep]:e.expectSweep} : {};
    $("changesOnly").checked=false;
  }
  function volleyMatch() {
    if (!$("vEnemy").value) return;
    const sweep=$("vSweep").value || undefined;
    return {player:Number($("vCaster").value),gear:ids("vGear"),extraItems:ids("vExtras"),
      enemy:{row:Number($("vEnemy").value),level:optional("vEnemyLevel"),playerLevel:optional("vLevel"),
        difficulty:$("vDifficulty").value,boosts:$("vBoosts").checked,expectDamage:optional("vDamage"),
        sweep,expectSweep:volleyChecks[sweep]}};
  }
  function volleyHealth(a,b) {
    const d=b.damage;
    $("vHealth").hidden=$("vDmgHead").hidden=$("vHpHead").hidden=!d;
    if (!d) return;
    const bars=$("vBars");
    bars.replaceChildren();
    for (const [label,r] of [["Original",a.damage],["Edited",d]]) {
      const track=node("div",undefined,"track"),fill=node("i");
      fill.style.width=100*r.remaining/r.hp+"%";
      track.append(fill);
      bars.append(node("div",label+" · "+r.total+" damage · "+r.remaining+"/"+r.hp+" HP"+
        (r.ko===null ? "" : " · KO frame "+r.ko)),track);
    }
    const level=$("vEnemyLevel").value;
    const link=(label,name,row,key)=>objectButton(label,()=>goToBattle(name,row,key));
    $("vStats").replaceChildren(link("Enemy "+d.id,"enmp",d.row,"Health[0]"),
      link("Magic "+d.magic,"lvup",d.levelRow,"Magic"),link("Defense "+d.defense,"lvpm",level,"Defense"));
    const elements=new Set(b.hits.map(hit=>hit.element+" "+hit.resistance+"%"+
      (hit.modifiers?.element ? " · Boost +"+hit.modifiers.element+"%" : "")));
    if (elements.size) $("vStats").append(node("small",[...elements,"General "+d.general+"%"].join(" · ")));
  }
  const volleyNumbers=["x","y","z","r","h","drift","gap","shot","wall","seed","floor","blocks","advance"];
  const volleyFlags=["air","pull","fixedTier","lock"];
  const isThunder=()=>$("volleySpell").value==="thunder";
  function chooseVolley(spell,id) {
    const c=volleyInputs[spell] ?? Combat.volleyCase(spell==="thunder" ?
      {spell,id:"magi/31",x:450,y:80,z:0,drift:10,seed:21345} : spell==="blizzard" ? {} : {spell});
    setVolley(id ? {...c,id} : c);
  }
  $("volleySpell").onchange=()=>chooseVolley($("volleySpell").value);
  function setVolley(c) {
    $("volleySpell").value=c.spell || "blizzard";
    const thunder=isThunder(),area=!!c.spell && !thunder;
    for (const key of [...volleyNumbers,...volleyFlags]) $("v"+key).parentNode.hidden=!Object.hasOwn(c,key);
    for (const key of volleyFlags) $("v"+key).checked=!!c[key];
    for (const option of $("volleyId").options) {
      option.hidden=option.disabled=c.spell==="magnet" && Number(option.value.slice(5))%2===1;
    }
    $("volleyTune").textContent="Tune "+spellName($("volleySpell").value);
    $("vlockLabel").textContent=c.spell ? "Aim at target" : "Wisdom lock-on";
    $("vseedLabel").textContent=thunder ? "Final spread seed" : "Pull seed";
    $("volleyTitle").textContent=area ? "Effect timing" : thunder ? "Bolt timing" : "Flight paths";
    $("volleyHeading").textContent=c.spell ? "Hits" : "Hits · attack 248";
    $("volleyPart").textContent=area ? "Phase" : thunder ? "Bolt" : "Shard";
    $("flightHint").hidden=$("volleyFull").parentNode.hidden=!!c.spell;
    $("boltPanel").hidden=$("boltAttack").hidden=!c.spell;
    $("areaHint").hidden=!area;
    $("boltHint").hidden=!thunder;
    $("volleyId").value=c.id;
    for (const key of volleyNumbers) $("v"+key).value=c[key] ?? "";
    $("vplayer").checked=c.player;
    volleyExpect=c.expect;
    setVolleyMatch(c.matchup);
    runVolley();
    if (volleyRun) {
      $("volleyFrame").value=volleyRun.edited.hits[0]?.frame ?? $("volleyFrame").max;
      drawVolley();
    }
  }
  function loadVolley() {
    $("volleyPage").append($("matchups"));
    $("matchups").hidden=true;
    const ready=!!edited?.atkp && scenes.has(Combat.system);
    $("noVolley").hidden=ready;
    $("volleyPanel").hidden=!ready;
    if (!ready) return;
    matchupRows($("vEnemy"),$("vCaster"));
    const select=$("volleyId");
    if (!select.length) {
      for (const [id,row] of scenes.get(Combat.system)) {
        if (id.startsWith("magi/") && !/^magi\/2[135]$/.test(id)) select.add(new Option(row.label+" · "+id,id));
      }
      setVolley(Combat.volleyCase({}));
    } else runVolley();
  }
  function compareVolley(input) {
    const test=p=>Combat.runVolley(original,scenes,p,input,true);
    return {input,original:test(Combat.blank()),edited:test(recipe)};
  }
  function runVolley() {
    const id=$("volleyId").value,msg=$("volleyStatus"),thunder=isThunder();
    const spell=$("volleySpell").value;
    $("vseed").disabled=thunder ? !id.startsWith("magi/3") : !$("vpull").checked;
    $("vlock").disabled=spell==="blizzard" && !/^magi\/1[135]$/.test(id);
    $("vgap").disabled=!id.startsWith("magi/3");
    $("vshot").disabled=!/^magi\/3[135]$/.test(id);
    volleyRun=null;
    $("matchups").hidden=true;
    $("vMatch").hidden=$("vEnemy").value==="";
    try {
      const params={id,player:$("vplayer").checked,expect:volleyExpect,matchup:volleyMatch()};
      if (spell!=="blizzard") params.spell=spell;
      for (const k of volleyFlags) if (!$("v"+k).parentNode.hidden) params[k]=$("v"+k).checked;
      for (const k of volleyNumbers) {
        const field=$("v"+k);
        if (field.parentNode.hidden) continue;
        if (field.disabled && (!field.validity.valid || !field.value || k==="gap" && field.valueAsNumber>100000))
          field.value=Combat.volleyCase(params.spell ? {spell} : {})[k];
        params[k]=optional("v"+k);
      }
      volleyRun=compareVolley(Combat.volleyCase(params));
      volleyInputs[$("volleySpell").value]=volleyRun.input;
      const {original:a,edited:b}=volleyRun;
      msg.className=b.failed.length ? "warn" : "accent";
      const describe=h=>h ? "frame "+h[0]+(params.spell ? ", part "+h[1]+", attack "+h[2] : ", shard "+h[1])+
        ", sub ID "+h.at(-2)+", power "+h.at(-1) : "no hit";
      const diff=b.mismatch;
      msg.textContent=diff ? "Hit "+diff.hit+" check failed. Expected "+describe(diff.expected)+". Got "+describe(diff.actual)+"." :
        b.failed.length ? "Failed checks · "+b.failed.join(", ")+(b.failed.includes("damage") ? " · expected "+params.matchup.enemy.expectDamage+", got "+b.damage.total : "") :
        volleyExpect ? "Edited hits match the saved test." :
        params.matchup && (params.matchup.enemy.expectDamage!==null || params.matchup.enemy.expectSweep) ? "Damage checks passed." :
        "Use edited results to check hits on the next run.";
      volleyHealth(a,b);
      if (b.sweep) paintMatchups();
      const summary=r=>r.hits.length+(r.hits.length===1 ? " hit · " : " hits · ")+r.power+" power · "+
        (thunder ? r.bolts.length+" bolts" : r.areas ? spell==="reflect" ? "tier "+r.tier :
          spell==="magnet" && r.caught!==null ? "caught at "+r.caught : r.length+" frames" :
          r.shards.filter(s=>s.stop==="wall").length+" blocked");
      $("volleySummary").replaceChildren("Original · "+summary(a),node("br"),node("strong","Edited · "+summary(b)));
      const slider=$("volleyFrame");
      slider.max=Math.max(0,a.length-1,b.length-1);
      if (params.spell) spellTimeline(a,b);
      const table=$("volleyHits");
      table.replaceChildren();
      function addHits(label,run,start) {
        const end=Math.min(start+200,run.hits.length);
        for (const hit of run.hits.slice(start,end)) {
          const tr=table.insertRow();
          tr.insertCell().textContent=label;
          tr.insertCell().append(objectButton(hit.frame,()=>{slider.value=hit.frame;drawVolley();}));
          tr.insertCell().textContent=hit.kind ?? hit.part;
          if (params.spell) tr.insertCell().textContent=hit.attack;
          tr.insertCell().textContent=hit.sub;
          tr.insertCell().append(objectButton(hit.power,()=>goToBattle("atkp",hit.row,"Power")));
          if (run.damage) {
            const button=objectButton(hit.damage,()=>goToBattle("enmp",run.damage.row,hit.element+"Weakness"));
            const m=hit.modifiers;
            button.title=hit.element+" "+hit.resistance+"%"+(m ? " · base "+m.base+" · after difficulty "+m.afterDifficulty+
              " · after element "+m.afterElement : "")+" · Edit weakness";
            button.setAttribute("aria-label",hit.damage+" damage · "+button.title);
            tr.insertCell().append(button);
            tr.insertCell().textContent=hit.remaining;
          }
        }
        if (end<run.hits.length) {
          const button=objectButton("More "+label.toLowerCase()+" hits · "+(run.hits.length-end)+" left",()=>{
            button.remove();
            addHits(label,run,end);
          });
          $("vMore").append(button);
        }
      }
      $("vMore").replaceChildren();
      addHits("Edited",b,0);
      addHits("Original",a,0);
      drawVolley();
    } catch(e) {
      volleyRun=null;
      msg.textContent=e.message;
      msg.className="warn";
    }
    $("spreadStats").replaceChildren();
    $("spreadLinks").replaceChildren();
    $("spreadPanel").hidden=!volleyRun || !thunder || !id.startsWith("magi/3");
    $("volleyResults").hidden=!volleyRun;
    for (const id of ["saveVolley","saveVolleyRun","volleyPin"]) $(id).disabled=!volleyRun;
  }
  $("compareSpreads").onclick=()=>{
    let report;
    try { report=Combat.spreadTest(original,scenes,recipe,volleyRun.input); }
    catch(e) { $("spreadStats").replaceChildren(node("p",e.message,"warn"));return; }
    const {more,less,same,hits,editedHits,power,editedPower,samples}=report;
    const mean=(a,b)=>a.toFixed(2)+" → "+b.toFixed(2);
    $("spreadStats").replaceChildren(node("strong",more+" gained hits · "+less+" lost hits · "+same+" unchanged"),
      node("p","Mean hits "+mean(hits,editedHits)+" · mean power "+mean(power,editedPower)));
    if (report.input.matchup) $("spreadStats").append(node("p","Mean damage "+mean(report.damage,report.editedDamage)+
      " · KOs "+report.kos+" → "+report.editedKos+" of "+samples.length));
    const links=$("spreadLinks"),delta=s=>s.editedHits-s.hits;
    links.replaceChildren();
    for (const sign of [1,-1]) {
      const best=samples.reduce((a,b)=>sign*delta(b)>sign*delta(a) ? b : a);
      if (sign*delta(best)>0) links.append(objectButton("Replay "+(sign>0 ? "+" : "")+delta(best)+(Math.abs(delta(best))===1 ? " hit" : " hits"),()=>{
        setVolley({...volleyRun.input,seed:best.seed});
      }));
    }
    if (report.input.matchup) for (const gain of [true,false]) {
      const changed=samples.find(s=>gain ? s.ko===null && s.editedKo!==null : s.ko!==null && s.editedKo===null);
      if (changed) links.append(objectButton(gain ? "Replay new KO" : "Replay lost KO",()=>{
        setVolley({...volleyRun.input,seed:changed.seed});
      }));
    }
    links.append(objectButton("Save comparison",()=>json("thunder-spreads.json",report)));
  };
  function spellTimeline(a,b) {
    const list=$("boltTimeline"),length=Math.max(1,a.length,b.length);
    list.replaceChildren();
    const phases=b.areas ? [...new Set([...a.areas,...b.areas].map(s=>s.kind))] : b.bolts.map(s=>s.part);
    for (const phase of phases) {
      const lookup=r=>r.areas ? r.areas.find(s=>s.kind===phase) : r.bolts[phase-1];
      const before=lookup(a),after=lookup(b),active=after ?? before;
      const button=objectButton("",()=>{
        $("volleyFrame").value=active.start;
        drawVolley();
      });
      const track=node("span",undefined,"track");
      for (const p of [before,after]) {
        const bar=node("i");
        track.append(bar);
        if (!p) {bar.hidden=true;continue;}
        bar.style.left=100*p.start/length+"%";
        bar.style.width=100*(p.end-p.start)/length+"%";
        bar.hidden=p.end===p.start;
      }
      const label=p=>!p || p.start===p.end ? "Off" : p.start+"–"+(p.end-1);
      button.append(node("span",active.kind ? spellName(active.kind) : active.part+(active.air ? " · Air" : " · Ground")),track,node("span",label(after)));
      button.title="Original "+label(before)+" · edited "+label(after);
      button.disabled=active.start===active.end;
      button.dataset.start=after?.start ?? -1;
      button.dataset.end=after?.end ?? -1;
      list.append(button);
    }
    if (b.areas) {
      $("boltInfo").textContent={
        fire:"Both rings follow the caster and share attack 502’s repeat timer. Side view shows the air and outer ring offsets.",
        reflect:"The barrier lasts 55 frames. Each burst stays where it began. Fixed thresholds use the bridge’s block counts. Otherwise the selected row sets both thresholds.",
        magnet:"The core activates after 16 frames in forms. Pull simulates a free target without walls. The floor sets the cast height. A cast without aim uses the base release position."
      }[b.spell];
      return;
    }
    $("boltInfo").textContent="Each bolt shares a timer with its column (249). Ground uses 250 and air uses 251. "+
      ($("volleyId").value.startsWith("magi/3") ? "A fixed seed repeats the spread for comparison. Live casts vary." :
        Number($("volleyId").value.slice(5))<6 ? "Base casts read the normal row for floor checks." : "");
  }
  function drawVolley() {
    const {input:c,original:a,edited:b}=volleyRun;
    const canvas=$("volleyView"),ctx=canvas.getContext("2d"),slider=$("volleyFrame"),f=Number(slider.value);
    const axis=sideView ? 1 : 2, sign=sideView ? -1 : 1;
    const thunder=!!b.bolts,area=!!b.areas;
    const end=c.spell || $("volleyFull").checked ? Number(slider.max) : f;
    const point=run=>run.path?.[Math.min(f,run.path.length-1)] ?? [c.x,c.y,c.z+f*c.drift];
    const z=point(b)[2];
    $("volleyCounter").textContent=f+" / "+slider.max+" · target "+Number(z.toFixed(2))+" cm right";
    let lo=Math.min(0,c.x-c.r),hi=Math.max(1,c.x+c.r,c.wall ?? 0);
    let bottom=0,top=1;
    function bounds(y,r) { bottom=Math.min(bottom,y-r);top=Math.max(top,y+r); }
    if (sideView) bounds(c.y,c.h);
    else {bounds(c.z,c.r);if (!area) bounds(c.z+end*c.drift,c.r);}
    for (const run of [a,b]) {
      if (area) {
        for (const s of run.areas) {
          const start=s.x+s.speed*s.start,last=s.x+s.speed*(s.end-1);
          lo=Math.min(lo,start-s.r,last-s.r);hi=Math.max(hi,start+s.r,last+s.r);
          bounds(sideView ? s.y : s.z,sideView ? s.h : s.r);
        }
        for (const p of run.path) {
          lo=Math.min(lo,p[0]-c.r);hi=Math.max(hi,p[0]+c.r);
          bounds(p[axis],sideView ? c.h : c.r);
        }
      } else if (thunder) {
        const r=Math.max(run.radius,run.column);
        for (const p of run.bolts) {
          lo=Math.min(lo,p.x-r);hi=Math.max(hi,p.x+r);
          if (sideView) {
            bounds(p.y,run.radius);
            bounds(p.y+run.offset,run.height);
          } else bounds(p.z,r);
        }
      } else for (const s of run.shards) for (const p of s.path.slice(0,end+1)) {
        lo=Math.min(lo,p[0]-run.radius);hi=Math.max(hi,p[0]+run.radius);
        bounds(p[axis],run.radius);
      }
    }
    if (c.spell) {
      if (sideView && c.floor!=null) bounds(c.floor,0);
      for (const button of $("boltTimeline").children) {
        button.setAttribute("aria-pressed",f>=Number(button.dataset.start) && f<Number(button.dataset.end));
        button.querySelector(".track").style.setProperty("--play",100*(f+.5)/(Number(slider.max)+1)+"%");
      }
    }
    const scale=Math.min(1000/(hi-lo),460/(top-bottom));
    const x=n=>540+(n-(lo+hi)/2)*scale,y=n=>270+sign*(n-(top+bottom)/2)*scale;
    function circle(cx,cy,r) {ctx.beginPath();ctx.arc(x(cx),y(cy),Math.max(3,r*scale),0,2*Math.PI);ctx.stroke();}
    ctx.clearRect(0,0,1080,540);
    ctx.fillStyle="#343b47";ctx.fillRect(0,y(0),1080,2);ctx.fillRect(x(0),0,2,540);
    ctx.lineWidth=4;
    for (const [run,color] of [[a,"#88c9ff"],[b,"#bcf662"]]) {
      ctx.strokeStyle=color;
      ctx.setLineDash(run===a ? [12,10] : []);
      if (area) {
        for (const s of run.areas) {
          if (f<s.start || f>=s.end) continue;
          ctx.beginPath();
          ctx.ellipse(x(s.x+s.speed*f),y(sideView ? s.y : s.z),s.r*scale,(sideView ? s.h : s.r)*scale,0,0,Math.PI*2);
          ctx.lineWidth=run===a ? 7 : 3;
          ctx.stroke();
          ctx.lineWidth=4;
        }
        if (c.spell==="magnet") {
          ctx.beginPath();
          for (const p of run.path.slice(0,f+1)) ctx.lineTo(x(p[0]),y(p[axis]));
          ctx.stroke();
          if (run===a) mark(point(run));
        }
        continue;
      }
      if (thunder) {
        for (const p of run.bolts) {
          const active=f>=p.start && f<p.end;
          const cy=sideView ? p.y : p.z;
          ctx.globalAlpha=active ? 1 : .24;
          ctx.lineWidth=run===a ? 7 : 3;
          circle(p.x,cy,run.radius);
          if (active) {
            ctx.beginPath();
            ctx.ellipse(x(p.x),y(sideView ? p.y+run.offset : cy),run.column*scale,
              (sideView ? run.height : run.column)*scale,0,0,Math.PI*2);
            ctx.stroke();
          }
          if (run===b) {
            ctx.fillStyle=color;ctx.font="bold 26px system-ui";ctx.globalAlpha=active ? 1 : .65;
            ctx.fillText(p.part,x(p.x)+9,y(cy)-10);
          }
        }
        ctx.lineWidth=4;
        ctx.globalAlpha=1;
        continue;
      }
      for (const s of run.shards) {
        ctx.beginPath();
        s.path.slice(0,end+1).forEach(p=>ctx.lineTo(x(p[0]),y(p[axis])));
        ctx.stroke();
        if (s.path[f]) circle(s.path[f][0],s.path[f][axis],run.radius);
      }
    }
    function mark(p) {
      if (sideView) ctx.strokeRect(x(p[0]-c.r),y(p[1]+c.h),2*c.r*scale,2*c.h*scale);
      else circle(p[0],p[2],c.r);
      ctx.fillStyle=ctx.strokeStyle;
      ctx.fillRect(x(p[0])-8,y(p[axis])-8,16,16);
    }
    ctx.strokeStyle="#ffbc88";
    mark(point(b));
    if (sideView && c.floor!=null) ctx.fillRect(0,y(c.floor)-2,1080,4);
    if (c.wall!=null) ctx.fillRect(x(c.wall)-2,0,4,540);
  }
  $("volleySetup").oninput=runVolley;
  $("volleyFull").onchange=$("volleyFrame").oninput=drawVolley;
  for (const id of ["volleySide","volleyTop"]) $(id).onclick=()=>{
    sideView=id==="volleySide";
    $("volleySide").setAttribute("aria-pressed",sideView);
    $("volleyTop").setAttribute("aria-pressed",!sideView);
    drawVolley();
  };
  $("volleyTune").onclick=()=>{
    $("spellGroup").value=$("volleySpell").value;
    show("spellPage","");
    $("record").value=$("volleyId").value;
    recordFields();
  };
  $("volleyPin").onclick=()=>{
    const result=volleyRun.edited;
    volleyExpect=result.actual;
    $("vDamage").value=result.damage?.total ?? "";
    if (result.sweep) volleyChecks[$("vSweep").value]=result.sweep.map(r=>[r.hp,r.total,r.ko]);
    runVolley();
  };
  $("volleyClear").onclick=()=>{
    volleyExpect=null;
    volleyChecks={};
    $("vDamage").value="";
    runVolley();
  };
  $("saveVolley").onclick=()=>json((volleyRun.input.spell || "volley")+".json",volleyRun.input);
  $("saveVolleyRun").onclick=()=>json((volleyRun.input.spell || "volley")+"-results.json",volleyRun);
  input("openVolley","volleyFile",async ([file])=>{
    if (file.size>2097152) throw Error("Volley test exceeds 2 MiB.");
    const c=Combat.volleyCase(JSON.parse(await file.text()));
    compareVolley(c);
    setVolley(c);
    status("Volley test loaded. Recipe unchanged.");
  });
  const spellKeys=Object.keys(Combat.spellGroups);
  const spellName=k=>k[0].toUpperCase()+k.slice(1);
  for (const key of spellKeys) $("spellGroup").add(new Option(spellName(key),key));
  $("spellGroup").onchange=()=>{ $("spellFrame").value=0;recordFields(); };
  $("tuneSpell").onclick=()=>{
    const get=k=>edited.magc.field($("costRow").value,k), group=spellKeys[get("Id")],level=get("Level");
    if (!group || level<1 || level>3) return status("No base tuning row for this magic ID and level.",true);
    $("spellGroup").value=group;
    $("spellFrame").value=0;
    show("spellPage","");
    $("record").value="magi/"+(level-1)*2;
    recordFields();
  };
  let driveRun,driveChain;
  const driveKeys=["bars","points","level","anti","seed","boss","charging"];
  const driveControl=k=>$("d"+k[0].toUpperCase()+k.slice(1));
  const driveActions={hit:"Hit",drop:"Drop",small:"Small orb",big:"Big orb",wait:"Wait",revert:"Revert"};
  for (const name of Object.keys(Combat.driveCommands)) if (name!=="Anti") driveActions[name]=name;
  function driveRow(e) {
    const tr=testRow($("driveInputs"),e,{frame:"Frame",row:"Attack or drop row",count:"Count",relaxed:"Field mode"},"Drive event",runDrive);
    const select=node("select");
    select.setAttribute("aria-label","Drive action");
    for (const [id,label] of Object.entries(driveActions)) select.add(new Option(label,id));
    select.value=e.action;
    tr.insertCell(1).append(select);
    tr.expect=e.expect;
    return tr;
  }
  function setDrive(c) {
    for (const k of driveKeys) driveControl(k)[typeof c[k]==="boolean" ? "checked" : "value"]=c[k];
    $("driveMission").value=c.mission ?? "";
    driveChain=c.chain;
    $("driveInputs").replaceChildren();
    c.events.forEach(driveRow);
    runDrive();
  }
  function loadDrive() {
    const ready=!!original && scenes.has(Combat.system);
    $("noDrive").hidden=ready;
    $("drivePanel").hidden=!ready;
    if (!ready) return;
    const select=$("driveMission"), previous=select.value;
    select.replaceChildren(new Option("No mission · ×1",""));
    for (const [path,rows] of scenes)
      if (path.startsWith("msn/") && rows.has("header")) select.add(new Option(path,path));
    if (previous && !scenes.has(previous)) select.add(new Option("Missing · "+previous,previous));
    select.value=previous;
    if ($("driveInputs").rows.length) runDrive();
    else setDrive(Combat.driveCase({points:300,events:[{frame:0,action:"Valor"},{frame:60,action:"hit",row:157},
      {frame:90,action:"big"},{frame:240,action:"wait"}]}));
  }
  function compareDrive(input) {
    return {input,original:Combat.runDrive(original,chainScenes(),Combat.blank(),input),edited:Combat.runDrive(original,chainScenes(),recipe,input)};
  }
  function runDrive() {
    const body=$("driveInputs"),message=$("driveStatus");
    driveRun=null;
    $("driveMissionNote").textContent=$("driveMission").length===1 ?
      "Include msn mission files to test their Anti multipliers." : "The mission multiplier scales Anti chances in battle.";
    $("editDriveMission").hidden=true;
    $("driveAdd").disabled=body.rows.length>=64;
    $("driveDetach").hidden=!driveChain;
    $("driveSource").textContent=driveChain ? driveChain.presses.length+" saved combo presses" :
      "Use Test Drive gain in Combo chains to include projected hits.";
    for (const id of ["driveTimeline","driveCosts","driveOdds"]) $(id).replaceChildren();
    try {
      const events=testInputs(body).map((values,i)=>{
        const tr=body.rows[i],action=tr.querySelector("select").value;
        const row=action==="hit" || action==="drop", multiple=row || action==="small" || action==="big";
        tr.querySelector("button").disabled=body.rows.length===1;
        tr.querySelector("[name=row]").disabled=!row;
        tr.querySelector("[name=count]").disabled=!multiple;
        return {...values,action,row:row ? values.row : null,count:multiple ? values.count : 1,expect:tr.expect};
      });
      const input={events,chain:driveChain,mission:$("driveMission").value || undefined};
      for (const k of driveKeys) {
        const el=driveControl(k);
        input[k]=el.type==="checkbox" ? el.checked : el.valueAsNumber;
      }
      driveRun=compareDrive(Combat.driveCase(input));
      const {steps,failed}=driveRun.edited,checks=steps.filter(s=>s.matches!==null).length;
      message.className=failed.length ? "warn" : "accent";
      message.textContent=failed.length ? "Failed Drive checks at events "+failed.join(", ") :
        checks ? "Drive checks passed · "+checks : "No Drive checks set.";
    } catch(e) {
      message.className="warn";
      message.textContent=e.message;
    }
    for (const id of ["saveDrive","saveDriveRun","drivePin","exportDrive"]) $(id).disabled=!driveRun;
    if (driveRun) paintDrive(driveRun);
  }
  function paintDrive({input,original,edited}) {
    const diff=(a,b)=>a===b ? b : a+" → "+b;
    if (input.chain) $("driveSource").textContent+=" · "+diff(original.contacts,edited.contacts)+" hits through last event";
    const costs=$("driveCosts"), odds=$("driveOdds");
    costs.append(node("small","Bar costs"));
    for (const [name,id] of Object.entries(Combat.driveCommands))
      costs.append(objectButton(name+" "+diff(original.costs[name],edited.costs[name]),()=>goToSystem("cmd/"+id)));
    costs.append(objectButton("Gauge settings",()=>goToSystem("sstm/0")));
    odds.append(node("small","Base Anti chances"));
    if (input.mission) {
      $("editDriveMission").hidden=false;
      $("driveMissionNote").textContent="Anti multiplier · "+diff(original.multiplier+"×",edited.multiplier+"×");
    }
    for (const r of edited.chances) {
      const tier=node("span",undefined,"actions");
      tier.append(objectButton(r.points+"+ pts",()=>goToBattle("fmlv",r.row,"Exp")),
        objectButton(r.percent+"%",()=>goToBattle("fmlv",r.row,"Unk1")));
      if (input.mission) tier.append(node("small","→ "+Math.min(100,r.percent*edited.multiplier)+"%"));
      odds.append(tier);
    }
    for (const [i,s] of edited.steps.entries()) {
      const tr=$("driveTimeline").insertRow(),event=tr.insertCell(),{row,action}=input.events[i];
      event.append(node("strong",s.frame));
      if (row!==null) {
        const hit=action==="hit";
        event.append(node("br"));
        event.append(objectButton(driveActions[action]+" "+row,()=>goToBattle(hit ? "atkp" : "przt",
          String(row),hit ? "DriveDrain" : "BigDriveOrbs")));
      } else event.append(node("small",driveActions[action]));
      if (s.matches===false) event.append(node("small","Failed","warn"));
      for (const r of [original.steps[i],s]) {
        const cell=tr.insertCell(),track=node("div",undefined,"track"),fill=node("i");
        const form=r.form!=="Base";
        cell.append(node("strong",form ? r.form+" · "+r.actual[2]+"f" : r.points+" pts"),track);
        fill.style.width=100*(form ? r.left/r.total : r.points/edited.cap)+"%";
        track.append(fill);
        cell.append(node("small",(form ? r.points+" pts · " : "")+"Anti "+r.anti));
        if (r.contacts) cell.append(node("small","Combo hits "+r.contacts));
        if (r.drain!==undefined) cell.append(node("small","Drain "+r.drain+" × "+input.events[i].count));
        if (r.drop) cell.append(node("small",r.drop[0]+" small · "+r.drop[1]+" big"));
        if (r.roll) cell.append(node("small","Roll "+r.roll.value+" · "+r.roll.chance+"%"));
        if (r.result!==action) cell.append(node("small",r.result,"warn"));
      }
    }
  }
  $("driveMission").onchange=$("driveInputs").oninput=$("driveSetup").oninput=runDrive;
  $("editDriveMission").onclick=()=>{
    $("archive").value=$("driveMission").value;
    show("encounterPage","");
    $("record").value="header";
    recordFields();
    $("recordFields").querySelector('[name="AntiformMultiplier"]').focus();
  };
  $("exportDrive").onclick=()=>{
    try {
      download("drive.lua",Combat.driveLua(original,chainScenes(),recipe,driveRun.input));
      status("Saved Drive rules and replay. Call Drive.replay() to check the exported sequence.");
    } catch(e) {status(e.message,true);}
  };
  $("driveAdd").onclick=()=>{
    const last=$("driveInputs").lastChild.querySelector("[name=frame]").valueAsNumber;
    const tr=driveRow({frame:(last || 0)+60,action:"wait",row:null,count:1,relaxed:false,expect:null});
    runDrive();
    tr.querySelector("select").focus();
  };
  $("driveLink").onclick=()=>{
    const fresh=!$("driveInputs").rows.length;
    const end=Math.max(...[chainRun.original,chainRun.edited].map(r=>r.contact.hits.at(-1)?.frame ?? 0));
    driveChain=chainRun.input;
    if (fresh) setDrive(Combat.driveCase({chain:driveChain,charging:!!driveChain.charging,events:[{frame:end,action:"wait"}]}));
    else $("dCharging").checked=!!driveChain.charging;
    show("drivePage");
  };
  $("driveDetach").onclick=()=>{driveChain=undefined;runDrive();};
  for (const id of ["driveClear","drivePin"]) $(id).onclick=()=>{
    for (const tr of $("driveInputs").rows)
      tr.expect=id==="drivePin" ? driveRun.edited.steps[tr.sectionRowIndex].actual : null;
    runDrive();
  };
  $("saveDrive").onclick=()=>json("drive.json",driveRun.input);
  $("saveDriveRun").onclick=()=>json("drive-results.json",driveRun);
  input("openDrive","driveFile",async ([file])=>{
    if (file.size>524288) throw Error("Drive test exceeds 512 KiB.");
    const c=Combat.driveCase(JSON.parse(await file.text()));
    if (c.chain?.contact?.blade) await loadBladePose();
    compareDrive(c);
    setDrive(c);
    status("Drive test loaded. Recipe unchanged.");
  });
  const mpActions=()=>[
    ...edited.magc.ids.map(id=>{
      const get=k=>edited.magc.field(id,k);
      const spell=spellKeys[get("Id")] ? spellName(spellKeys[get("Id")]) : "Spell "+get("Id");
      return [id,id+" · "+spell+" "+get("Level")+(get("World") ? " · W"+get("World") : "")];
    }),...Object.entries(Combat.remedies).map(([key,label])=>[key,key.slice(5)+" · "+label]),["recover","Aerial Recovery"],["attack","Enemy attack"],["hit","Take hit"],["fill","Refill MP"],["wait","Wait"]
  ];
  for (const form of Combat.cureForms) $("hpForm").add(new Option(form,form));
  function hpAlly(a) {
    return testRow($("hpAllies"),a,{hp:"Ally HP",maxHp:"Ally maximum HP",distance:"Horizontal distance in cm",mp:"Ally MP",maxMp:"Ally maximum MP"},"ally",runMp);
  }
  $("hpAdd").onclick=()=>{
    const tr=hpAlly({hp:1,maxHp:30,distance:250});
    runMp();
    tr.querySelector("input").focus();
  };
  function mpRow(e) {
    const tr=testRow($("mpInputs"),e,{frame:"Frame",lost:"HP lost",paused:"Pause recharge since previous event"},"event",runMp);
    tr.expect=e.expect;
    tr.expectHp=e.expectHp;
    tr.expectItem=e.expectItem;
    tr.expectAllyMp=e.expectAllyMp;
    const action=node("select");
    action.setAttribute("aria-label","Magic row or event");
    for (const [id,label] of mpActions()) action.add(new Option(label,id));
    action.value=e.action;
    const fields=node("div",undefined,"attackFields");
    for (const [key,label,value] of [["id","ID",1971],["count","Hits",1],["guard","Guard",false],["linked","Link",false]]) {
      const control=node("input"),wrap=node("label");
      control.name=key;
      control.setAttribute("aria-label","Enemy attack "+label);
      if (typeof value==="boolean") {
        control.type="checkbox";
        control.checked=e.attack?.[key] ?? value;
        wrap.append(control," "+label);
      } else {
        control.type="number";
        control.value=e.attack?.[key] ?? value;
        control.min=key==="count" ? 1 : 0;
        control.max=key==="count" ? 32 : 65535;
        wrap.append(label,control);
      }
      fields.append(wrap);
    }
    const stick=node("div",undefined,"attackFields stick");
    for (const [key,label] of [["dx","Left"],["dz","Forward"]]) {
      const control=node("input"),wrap=node("label");
      Object.assign(control,{type:"number",min:-1,max:1,step:"any",name:key,value:e[key] ?? 0});
      wrap.append(label,control);
      stick.append(wrap);
    }
    tr.expectResult=e.expectResult;
    tr.insertCell(1).append(action,fields,stick);
    return tr;
  }
  $("mpDiff").replaceChildren(...Array.from($("inDiff").options,o=>o.cloneNode(true)));
  let poseFiles=new Map(), activePose, expectedFrames;
  const poseName=path=>path.replace(/\.mset$/,".skrp");
  const mpScenes=()=>activePose ? new Map([...scenes,[activePose.path,activePose.data]]) : scenes;
  async function poseData(file) {
    if (file.size>536870912) throw Error("Pose exceeds 512 MiB.");
    const source=scenes, data=new DataView(await file.arrayBuffer());
    if (source!==scenes) throw Error("Source changed. Load the pose again.");
    return {file,data};
  }
  async function readPose(path,file=poseFiles.get(path)) {
    if (!file || activePose?.file===file) return;
    activePose={path,...await poseData(file)};
  }
  input("choosePose","poseFile",async ([file])=>{
    const path="obj/"+file.name;
    if (!path.endsWith(".skrp") || !scenes.has(path.slice(0,-5)+".mset"))
      throw Error("Name the SKRP pose after its loaded motion file, for example B_MU100.skrp.");
    await readPose(path,file);
    poseFiles.set(path,file);
    runMp();
    status("Loaded "+file.name+". Check the motion slot and contact preview.");
  });
  function windowList(value) {
    const list=$("mpWindow"), choices=[new Option("No automatic contacts","")];
    for (const [path,rows] of scenes) {
      if (!Combat.isMotion(path) || !scenes.has(path.replace(/\.mset$/,".mdlx"))) continue;
      for (const [id,row] of rows) if (Combat.isHit(row)) {
        const [slot,,index]=id.split("/");
        choices.push(new Option(path.slice(4,-5)+" · "+slot+" · "+row.motion.names[0]+" #"+index,path+"#"+id));
      }
    }
    if (value && !choices.some(o=>o.value===value)) choices.push(new Option("Missing · "+value,value));
    list.replaceChildren(...choices);
    list.value=value;
  }
  const otherRanges=()=>Array.from($("rangeChoices").querySelectorAll("input:checked"),el=>el.value);
  function rangeChoices(also=otherRanges()) {
    const list=$("rangeChoices"),[path,row]=$("mpWindow").value.split("#");
    list.replaceChildren();
    if (row && scenes.has(path)) {
      const slot=row.split("/")[0];
      for (const [id,r] of scenes.get(path)) {
        if (id===row || !id.startsWith(slot+"/") || !Combat.isHit(r)) continue;
        const label=node("label"),box=node("input");
        box.type="checkbox";box.value=id;box.checked=also.includes(id);
        const current=key=>recipe.edits.find(e=>e[0]===path && e[1]===id && e[2]===key)?.[3] ?? r.field(key);
        label.append(box,"#"+id.split("/")[2]+" · Attack "+current("Param1")+" · F"+current("Start"));
        list.append(label);
      }
    }
    $("moreRanges").hidden=!list.childElementCount;
    $("rangeAll").disabled=list.childElementCount>=32;
  }
  $("rangeChoices").onchange=runMp;
  for (const id of ["rangeAll","rangeSolo"]) $(id).onclick=()=>{
    for (const box of $("rangeChoices").querySelectorAll("input")) box.checked=id==="rangeAll";
    runMp();
  };
  function keyRow(k,blade=false) {
    const labels={frame:"Target frame",x:"Left in cm",y:"Up in cm",z:"Forward in cm"};
    if (!blade) Object.assign(labels,{guard:"Guard",dodge:"Dodge"});
    const tr=testRow($(blade ? "bladeKeys" : "mpKeys"),k,labels,"position",blade ? runPresses : runMp);
    for (const el of tr.querySelectorAll("input")) if (["x","y","z"].includes(el.name)) {
      el.min=-100000;el.max=100000;el.step="any";
    }
    return tr;
  }
  function setTarget(w) {
    $("mpWindow").value=w ? w.path+"#"+w.row : "";
    $("mpKeys").replaceChildren();
    expectedFrames=w?.expectFrames;
    $("mpReactions").checked=!!w?.reactions;
    rangeChoices(w?.also || []);
    for (const key of w?.keys || []) keyRow(key);
    $("targetFrame").value=0;
  }
  $("mpAddKey").onclick=()=>{
    const last=testInputs($("mpKeys")).at(-1);
    const tr=keyRow({...last,frame:last.frame+10});
    runMp();
    tr.querySelector("input").focus();
  };
  $("mpKeys").oninput=runMp;
  $("mpReactions").onchange=runMp;
  $("reactionSettings").onclick=()=>goToSystem("sstm/0");
  $("pathCsv").onclick=()=>download("target-path.csv",Combat.pathCsv(mpRun.edited.window));
  $("mpWindow").onchange=async ()=>{
    expectedFrames=undefined;
    rangeChoices([]);
    const [path]=$("mpWindow").value.split("#");
    if (path && !$("mpKeys").rows.length) keyRow({frame:0,x:0,y:0,z:120,guard:false,dodge:false});
    runMp();
    try {await readPose(poseName(path));runMp();} catch(e) {status(e.message,true);}
  };
  const trails=new WeakMap();
  function tryCounter(input,hit) {
    try {
      const block=!!hit.hit?.blocked, item=block ? 268 : 273;
      const extraItems=input.extraItems.slice();
      if (!mpRun.edited.items.includes(item)) extraItems.push(item);
      let frame;
      if (block) {
        const m=Combat.motionReport(Combat.chainMotion,scenes.get(Combat.chainMotion),recipe,"168");
        frame=Math.max(0,Math.min(m.length,...m.triggers.filter(t=>t.kind==="range" && t.type<=2).map(t=>t.fields.Start)));
      } else frame=Math.ceil(Combat.recoverySettings(scenes,recipe,"Base").after);
      const c=Combat.chainCase({player:input.player,gear:input.gear,extraItems,block,
        landing:block ? undefined : hit.land-hit.frame,presses:[{frame,square:!block}],
        contact:scenes.has(Combat.chainWeapon) ? {} : undefined});
      Combat.runChain(original,chainScenes(),recipe,c);
      if (!confirm("Replace the current combo test? Frame 0 is this "+(block ? "block" : "launch")+". The test includes item "+item+".")) return;
      show("chainPage");
      setChain(c);
    } catch (e) {status(e.message,true);}
  }
  function paintWindow({input,original,edited}) {
    const {path,row}=input.window, model=path.replace(/\.mset$/,".mdlx");
    const w=edited.window, slider=$("targetFrame");
    slider.max=Math.max(Combat.pathEnd(original.window),Combat.pathEnd(w),w.keys.at(-1).frame,input.events.at(-1).frame);
    const buttons=$("targetLinks");
    buttons.replaceChildren();
    for (const r of w.ranges || [w]) {
      const links=node("div",undefined,"actions");
      const title=w.ranges ? "#"+r.row.split("/")[2]+" · F"+r.start+"–"+(r.end-1) : "Slot "+row.split("/")[0];
      links.append(objectButton(title,()=>openWindow(path,row.split("/")[0],r.row)),
        objectButton("Group "+r.group,()=>goToHits(model,"Attack · group "+r.group+" ·")),
        objectButton("Attack "+r.id,()=>goToAttack(String(r.id),path+"#"+r.row)),
        objectButton("Combo "+(r.combo || "auto"),()=>goToBattle("atkp",r.pattern[0].row,"ComboGroup")));
      buttons.append(links);
    }
    if (w.recovery) {
      const r=w.recovery, links=node("div",undefined,"actions");
      links.append(objectButton("Jump delay "+original.window.recovery.after+" → "+r.after+"f",()=>{
        $("movementTable").value="plyr";
        show("movementPage","");
        $("record").value=r.id;
        recordFields();
        $("recordFields").querySelector("[name=BlowRecoveryTime]").focus();
      }),node("small",r.enabled ? "Ability 158 equipped" : "Equip ability 158 to recover"));
      const motion=Combat.motionReport(r.path,scenes.get(r.path),recipe,r.slot);
      for (const [type,label] of [[27,"Immune"],[3,"Hold height"],[1,"Free"]]) {
        for (const t of motion.triggers)
          if (t.kind==="range" && t.type===type)
            links.append(objectButton(label+" +"+t.fields.Start+(t.fields.End===-1 ? " onward" : " to +"+t.fields.End+" exclusive"),()=>openWindow(r.path,r.slot,t.id)));
      }
      buttons.append(links);
    }
    const list=$("targetResults");
    list.replaceChildren();
    for (const [label,win] of [["Original",original.window],["Edited",w]]) {
      const title=node("p",label+" · frames "+win.start+"–"+(win.end-1)+" · "+units(win.contacts.length,"contact")+
        (win.refused.length ? " · "+win.refused.length+" suppressed" : ""),"accent");
      const events=[...win.contacts,...win.refused].sort((a,b)=>a.frame-b.frame || a.range-b.range);
      const results=node("div");
      list.append(title,results);
      function page(start) {
        const stop=Math.min(start+80,events.length);
        for (const h of events.slice(start,stop)) {
          const note=h.untilFrame ? "Suppressed until F"+h.untilFrame :
            (h.hit?.saved || (h.result==="attack" ? "−"+h.hit.lost+" HP" : h.result))+" · "+h.hp+" HP · "+h.mp+" MP";
          const button=objectButton("F"+h.frame+(w.ranges ? " · #"+h.row.split("/")[2]+" ATK "+h.id : "")+" · "+note,()=>{
            slider.value=h.frame;
            drawWindow();
          });
          if (h.untilFrame) button.className="refused";
          button.title=h.shape+(h.hit ? " · SubId "+h.hit.sub : "");
          results.append(button);
          if (win===w && input.health.form==="Base" && chainReady() && (h.hit?.blocked || h.reaction==="Launch"))
            results.append(objectButton(h.hit?.blocked ? "Test Counterguard" : "Test Retaliating Slash",()=>tryCounter(input,h)));
          if (h.reaction) {
            const jump=(name,f)=>objectButton(name+" F"+f,()=>{slider.value=f;drawWindow();});
            results.append(objectButton(h.reaction+" · "+Math.round(h.distance)+" cm",()=>goToBattle("atkp",h.hit.row,"EnemyReaction")));
            const arc=h.jump || h;
            if (h.jump) results.append(jump("Jump",arc.frame));
            if (arc.land) results.append(jump("Land",arc.land));
            if (arc.free>arc.frame) results.append(jump("Ready",arc.free));
            for (const n of h.reaction==="Launch" ? [1,2] : [1])
              results.append(objectButton("Strength "+n,()=>goToBattle("atkp",h.hit.row,"KnockbackStrength"+n)));
          }
        }
        if (stop<events.length) {
          const more=objectButton("More contacts",()=>{more.remove();page(stop);});
          results.append(more);
        }
      }
      page(0);
    }
    for (const run of [original,edited]) {
      const win=run.window;
      if (win.travel) trails.set(run,Array.from({length:Combat.pathEnd(win)-win.start+1},(_,i)=>Combat.travelPoint(win,i+win.start)));
    }
    drawWindow();
  }
  function drawWindow() {
    const w=mpRun?.edited.window;
    if (!w) return;
    const frame=Number($("targetFrame").value),point=Combat.windowPoint(w,frame);
    const outcomes=w.contacts.filter(h=>h.frame===frame).map(h=>h.result);
    if (w.refused.some(h=>h.frame===frame)) outcomes.push("Suppressed");
    if (point.locked) outcomes.push("Recovering");
    const color=point.dodge ? "#c6adff" : point.guard ? "#78daff" : "#ddf6ff";
    const value=outcomes.length ? outcomes.join(" + ") : !point.active ? "Outside window" : point.dodge ? "Dodge" : point.shape ? "In reach" : "Clear";
    $("targetNote").textContent="F"+frame+" · "+value+" · "+[point.x,point.y,point.z].map(n=>Math.round(n)).join(", ")+" cm";
    const base=mpRun.original.window;
    drawContacts($("targetView"),frame,point,w.keys,base.ranges || [base],w.ranges || [w],color,[mpRun.original,mpRun.edited]);
  }
  function drawContacts(canvas,frame,point,keys,before,after,color,runs=[],fit) {
    const ctx=canvas.getContext("2d"),windows=[...before,...after];
    let extent=200;
    const include=k=>{extent=Math.max(extent,Math.abs(k.x)+30,Math.abs(k.z)+30,Math.abs(k.y)+200);};
    for (const run of runs) for (const k of trails.get(run) || []) include(k);
    for (const k of keys) include(k);
    for (const win of windows) for (const s of win.shapes) for (const [x,y,z] of s.track || [s.at])
      extent=Math.max(extent,Math.abs(x)+s.r,Math.abs(y)+s.h,Math.abs(z)+s.r);
    const scale=202/extent;
    ctx.clearRect(0,0,960,480);
    ctx.font="bold 29px system-ui";
    for (const side of [false,true]) {
      const origin=side ? 720 : 240;
      const u=(x,z)=>origin+(side ? z : -x)*scale,v=(y,z)=>252-(side ? y : z)*scale;
      ctx.fillStyle="#b7c7dc";ctx.fillText(side ? "Side  +Y" : "Top  +Z",origin-210,34);
      ctx.lineWidth=2;ctx.strokeStyle="#354356";
      ctx.beginPath();ctx.moveTo(origin-216,252);ctx.lineTo(origin+216,252);ctx.moveTo(origin,44);ctx.lineTo(origin,462);ctx.stroke();
      for (const [index,win] of windows.entries()) {
        if (frame<win.start || frame>=win.end) continue;
        const edited=index>=before.length;
        ctx.setLineDash(edited ? [] : [10,8]);
        ctx.strokeStyle=edited ? "#bcf662" : "#ffb575";ctx.lineWidth=4;
        for (const s of win.shapes) {
          const [x,y,z]=s.at ?? s.track[frame-win.start];
          ctx.beginPath();ctx.ellipse(u(x,z),v(y,z),s.r*scale,(side ? s.h : s.r)*scale,0,0,Math.PI*2);
          if (edited) {ctx.fillStyle="#bcf6621a";ctx.fill();}
          ctx.stroke();
        }
      }
      if (fit) {
        const [x,y,z]=fit.center;
        ctx.save();
        ctx.beginPath();ctx.rect(origin-216,44,432,418);ctx.clip();
        ctx.strokeStyle="#88c9ff";ctx.lineWidth=5;ctx.setLineDash([5,7]);
        ctx.beginPath();ctx.arc(u(x,z),v(y,z),fit.radius*scale,0,2*Math.PI);ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);ctx.beginPath();ctx.strokeStyle="#91b6d3";ctx.lineWidth=3;
      for (const k of keys) ctx.lineTo(u(k.x,k.z),v(k.y,k.z));
      ctx.stroke();
      for (const run of runs) if (trails.get(run)) {
        const before=run===runs[0];
        ctx.setLineDash(before ? [10,8] : []);
        ctx.strokeStyle=before ? "#ffb575" : "#bcf662";ctx.lineWidth=4;
        ctx.beginPath();
        for (const k of trails.get(run)) ctx.lineTo(u(k.x,k.z),v(k.y,k.z));
        ctx.stroke();
        if (before) {
          const k=Combat.travelPoint(run.window,frame);
          ctx.beginPath();ctx.arc(u(k.x,k.z),v(k.y,k.z),Math.max(5,30*scale),0,2*Math.PI);ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      const px=u(point.x,point.z),py=v(point.y,point.z);
      const radius=Math.max(4.5,30*scale);
      ctx.beginPath();
      if (side) {
        ctx.strokeStyle=color;ctx.lineCap="round";ctx.lineWidth=2*radius;
        ctx.moveTo(px,py);ctx.lineTo(px,py-170*scale);ctx.stroke();
        ctx.lineCap="butt";
      } else {
        ctx.fillStyle=color;ctx.arc(px,py,radius,0,Math.PI*2);ctx.fill();
      }
    }
  }
  $("targetFrame").oninput=drawWindow;
  function setMp(c) {
    setTarget(c.window);
    $("mpDefenseOn").checked=!!c.defense;
    $("mpEnemy").value=c.defense?.enemyLevel ?? 99;
    $("mpDiff").value=c.defense?.difficulty ?? "Standard";
    $("mpArmor").value=c.defense?.armor.join(" ") ?? "";
    $("limitStock").checked=!!c.stock;
    $("mpStock").value=c.stock?.join(" ") ?? "";
    $("hpOn").checked=!!c.health;
    $("hpLevel").value=c.health?.level ?? 1;
    $("hpForm").value=c.health?.form ?? "Base";
    $("hpStart").value=c.health?.hp ?? "";
    $("hpAllies").replaceChildren();
    c.health?.allies.forEach(hpAlly);
    $("mpPlayer").value=c.player;
    $("mpParty").value=c.party;
    $("mpMax").value=c.maxMp ?? "";
    $("mpStart").value=c.mp ?? "";
    $("mpHp").value=c.maxHp ?? "";
    $("mpGear").value=c.gear.join(" ");
    $("mpExtras").value=c.extraItems.join(" ");
    $("mpInputs").replaceChildren();
    c.events.forEach(mpRow);
    runMp();
  }
  function loadMp() {
    const ready=!!edited?.magc && scenes.has(Combat.system);
    $("noMp").hidden=ready;
    $("mpPanel").hidden=!ready;
    if (!ready) return;
    windowList($("mpWindow").value);
    rangeChoices();
    const player=$("mpPlayer"), party=$("mpParty");
    player.replaceChildren(...edited.plrp.ids.map(id=>new Option(id+" · Char "+edited.plrp.field(id,"Character"),id,false,id===player.value)));
    party.replaceChildren(...[...scenes.get(Combat.system)].filter(([id])=>id.startsWith("prty/")).map(([id,row])=>
      new Option(id+" · "+row.slots.join(", "),id.slice(5),false,id.slice(5)===party.value)));
    const costs=$("costRow");
    costs.replaceChildren(...mpActions().filter(([id])=>/^\d+$/.test(id)).map(([id,label])=>new Option(label,id,false,id===costs.value)));
    if (!$("mpInputs").rows.length) setMp(Combat.mpCase({events:[{frame:0,action:0},{frame:40,action:18}]}));
    else {
      const actions=mpActions();
      for (const select of $("mpInputs").querySelectorAll("select"))
        actions.forEach(([,label],i)=>select.options[i].text=label);
      runMp();
    }
  }
  function compareMp(input) {
    const records=mpScenes();
    return {input,original:Combat.runMp(original,records,Combat.blank(),input),edited:Combat.runMp(original,records,recipe,input)};
  }
  function runMp() {
    const body=$("mpInputs"), status=$("mpStatus");
    const linked=!!$("mpWindow").value, keys=$("mpKeys");
    $("targetPath").hidden=!linked;
    $("targetPreview").hidden=true;
    $("targetError").textContent="";
    $("targetLinks").replaceChildren();
    $("mpAddKey").disabled=keys.rows.length>=64;
    for (const tr of keys.rows) tr.querySelector("button").disabled=keys.rows.length===1;
    const hasAttack=linked || Array.from(body.rows).some(tr=>tr.querySelector("select").value==="attack");
    if (hasAttack) $("mpDefenseOn").checked=true;
    const defend=$("mpDefenseOn").checked;
    $("mpDefenseOn").disabled=hasAttack;
    $("mpDefense").hidden=!defend;
    $("mpDefenseStats").textContent="";
    if (defend) $("hpOn").checked=true;
    $("hpOn").disabled=defend;
    const track=$("hpOn").checked;
    $("mpStock").disabled=!$("limitStock").checked;
    $("itemPanel").hidden=true;
    $("hpPanel").hidden=!track;
    $("hpAdd").disabled=$("hpAllies").rows.length>=2;
    $("mpAdd").disabled=body.rows.length>=64;
    for (const tr of body.rows) {
      tr.querySelector("button").disabled=body.rows.length===1;
      const lost=tr.querySelector("[name=lost]"), pause=tr.querySelector("[name=paused]");
      const action=tr.querySelector("select").value;
      tr.querySelector(".attackFields").hidden=action!=="attack";
      tr.querySelector(".stick").hidden=action!=="recover";
      lost.disabled=action!=="hit";
      if (lost.disabled) lost.value=0;
      pause.disabled=!tr.sectionRowIndex;
      if (pause.disabled) pause.checked=false;
    }
    mpRun=null;
    for (const id of ["mpResults","mpStats","mpSummary","hpResults","hpStats"]) $(id).replaceChildren();
    try {
      const events=testInputs(body).map(({id,count,guard,linked,dx,dz,...event},i)=>{
        const tr=body.rows[i], action=tr.querySelector("select").value;
        const attack=action==="attack" ? {id,count,guard,linked} : undefined;
        return {...event,attack,...(action==="recover" ? {dx,dz,expectResult:tr.expectResult} : {}),action:/^\d+$/.test(action) ? Number(action) : action,expect:tr.expect,expectHp:track ? tr.expectHp : undefined,
          expectItem:Object.hasOwn(Combat.remedies,action) ? tr.expectItem : undefined,
          expectAllyMp:track ? tr.expectAllyMp : undefined};
      });
      const health=track ? {level:optional("hpLevel"),form:$("hpForm").value,hp:optional("hpStart"),
        allies:testInputs($("hpAllies")).map(a=>({...a,mp:a.mp ?? undefined,maxMp:a.maxMp ?? undefined}))} : undefined;
      const defense=defend ? {enemyLevel:optional("mpEnemy"),difficulty:$("mpDiff").value,armor:ids("mpArmor")} : undefined;
      const [path,row]=$("mpWindow").value.split("#");
      const window=linked ? {path,row,also:otherRanges(),reactions:$("mpReactions").checked,keys:testInputs(keys),expectFrames:expectedFrames} : undefined;
      mpRun=compareMp(Combat.mpCase({events,health,defense,window,stock:$("mpStock").disabled ? undefined : ids("mpStock"),player:Number($("mpPlayer").value),party:Number($("mpParty").value),
        mp:optional("mpStart"),maxMp:optional("mpMax"),maxHp:optional("mpHp"),gear:ids("mpGear"),extraItems:ids("mpExtras")}));
      const {failed,steps}=mpRun.edited, count=steps.filter(s=>s.matches!==null).length+Number(!!expectedFrames);
      status.className=failed.length ? "warn" : "accent";
      status.textContent=failed.length ? "Failed MP checks at events "+failed.join(", ") : count ? "MP checks passed · "+count : "No MP checks set.";
    } catch(e) {
      status.className="warn";
      status.textContent=e.message;
    }
    if (linked && !mpRun) $("targetError").textContent=status.textContent;
    for (const id of ["saveMp","saveMpRun","mpPin","exportMp","pathCsv"]) $(id).disabled=!mpRun;
    if (mpRun) {
      if (linked) {
        $("targetPreview").hidden=false;
        paintWindow(mpRun);
      }
      paintMp(mpRun);
      if (track) paintHealth(mpRun);
      if (mpRun.edited.timing) paintItems(mpRun);
    }
  }
  function paintItems({original,edited}) {
    $("itemPanel").hidden=false;
    const a=original.timing,b=edited.timing;
    const link=(label,id)=>id ? objectButton(label,()=>openWindow(b.path,b.slot,id)) : node("small",label);
    $("itemTiming").replaceChildren(node("small",b.source==="preset" ? "Preset · "+b.path+" missing" : b.path+" · slot "+b.slot),
      link("Spend +"+a.use+" → +"+b.use,b.trigger),link("Free +"+a.free+" → +"+b.free,b.range),
      objectButton("Item Boost ×"+edited.boost,()=>goToSystem("sstm/0")));
    const stock=r=>r.stock ? r.stock.map(id=>Combat.remedies["item/"+id]).join(", ") || "empty" : "unlimited";
    $("itemStock").textContent="Stock after sequence · "+stock(original)+" → "+stock(edited)+
      (edited.health ? "" : " · Enable party HP to see healing and KOs.");
    const body=$("itemResults");
    body.replaceChildren();
    for (const [i,step] of edited.steps.entries()) {
      if (!step.item) continue;
      const tr=body.insertRow();
      tr.insertCell().append(node("small","Frame "+step.frame),objectButton(step.item.name,()=>goToSystem(step.action)));
      for (const s of [original.steps[i].item,step.item]) {
        const cell=tr.insertCell();
        cell.textContent=s.outcome==="used" ? "Spent "+s.spend+" · Effect "+s.effect :
          s.spend===null ? s.outcome : "Spent "+s.spend+" · KO";
        if (s.outcome!=="used") cell.className="warn";
        cell.append(node("small",(s.value===255 ? "Full" : s.value+"%")+(s.party ? " · Party" : " · Caster")));
        const gain=(j,k,v)=>{if (v!=null) cell.append(node("small",(j ? "Ally "+j : "Caster")+" +"+v+" "+k));};
        s.hp?.forEach((v,j)=>gain(j,"HP",v));
        if (s.cut) cell.append(node("small","Charge −"+Number(s.cut.toFixed(2))));
        gain(0,"MP",s.mp);
        s.allyMp?.forEach((v,j)=>gain(j+1,"MP",v));
      }
    }
  }
  function paintHealth({original,edited}) {
    const {levelRow,magic,party}=edited.health;
    $("hpStats").append(objectButton("Magic "+original.health.magic+" → "+magic,()=>goToBattle("lvup",levelRow,"Magic")));
    for (const [i,step] of edited.steps.entries()) {
      const old=original.steps[i];
      for (const [j,{maxHp}] of party.entries()) {
        if (j && !edited.timing && !step.cure && !old.cure) continue;
        const tr=$("hpResults").insertRow();
        tr.insertCell().textContent=step.frame;
        tr.insertCell().textContent=j ? "Ally "+j : "Caster";
        for (const s of [old,step]) {
          const cell=tr.insertCell(), target=s.cure?.targets[j];
          const limit=s===old ? original.health.party[j].maxHp : maxHp;
          cell.textContent=s.hp[j]+"/"+limit;
          if (j && s.allyMp?.[j-1]!=null) cell.append(node("small",s.allyMp[j-1]+"/"+party[j].maxMp+" MP"));
          if (s===step && s.hp[j]!==old.hp[j]) cell.className="changed";
          if (target) {
            cell.append(node("small",target.reached ? "+"+target.gain+" of "+target.amount : "Out of reach"),
              objectButton("Power "+target.power,()=>goToBattle("atkp",target.row,"Power")));
            if (!j) cell.append(objectButton(s.cure.radius+" cm",()=>{
              $("spellGroup").value="cure";
              $("spellFrame").value=0;
              show("spellPage","");
              $("record").value=s.cure.id;
              recordFields();
            }));
          } else if (s.result==="blocked" || s.result==="Leaf Bracer") cell.append(node("small",s.result,"warn"));
          if (!j && s.leaf) cell.append(node("small","Leaf · "+s.leaf+"f"));
        }
      }
    }
  }
  function paintMp({input,original,edited}) {
    const duration=r=>Math.ceil((r.duration-1e-6)/r.rate);
    const label=r=>duration(r)+" frames at "+Number(r.rate.toFixed(3))+"×";
    if (edited.defense) {
      const stats=({defense:d})=>d.defense+" Defense · "+d.general+"% taken · "+d.stat+" effective Strength";
      $("mpDefenseStats").textContent=stats(original)+" → "+stats(edited);
    }
    $("mpStats").textContent="Full charge · "+label(original)+" → "+label(edited)+" · MP Rage "+Number(edited.rage.toFixed(3))+" per HP bar";
    const count=r=>r.steps.filter(s=>s.result==="blocked").length;
    $("mpSummary").textContent="Blocked casts · "+count(original)+" → "+count(edited);
    function useState(step) {
      show("chainPage");
      $("chainPlayer").value=input.player;
      $("chainGear").value=input.gear.join(" ");
      $("chainExtras").value=input.extraItems.join(" ");
      $("charging").checked=step.left>0;
      runPresses();
      $("charging").focus();
    }
    for (const [i,step] of edited.steps.entries()) {
      const tr=$("mpResults").insertRow(), frame=tr.insertCell();
      if (step.command!==null) frame.append(objectButton(step.frame,()=>goToBattle("magc",String(step.action),"Command")));
      else frame.textContent=step.frame;
      if (step.matches===false) frame.append(node("small","Failed","warn"));
      for (const r of [original,edited]) {
        const s=r.steps[i], cell=tr.insertCell(), track=node("div",undefined,"pool"), bar=node("i");
        const text=s.left ? s.left+"f left" : s.mp+" MP";
        if (r===edited && chainReady()) {
          const button=objectButton(text,()=>useState(s));
          button.title="Try this loadout and charge state in Combo chains";
          cell.append(button);
        } else cell.textContent=text;
        if (s.left) bar.className="busy";
        bar.style.width=(100*(s.left ? 1-s.left/duration(r) : s.mp/r.maxMp))+"%";
        track.append(bar);
        const note=s.action==="recover" ? ({early:"Jump too early",mode:"No airborne launch",off:"Needs ability 158",recovered:"Jump · ready F"+s.jump?.free}[s.result] || s.result) :
          s.result==="hit" || s.result==="attack" ? "+"+(s.mp-s.before)+" MP" : s.result;
        if (s.hits?.length) {
          const lost=s.hits.reduce((sum,h)=>sum+h.lost,0);
          const saved=[...new Set(s.hits.map(h=>h.saved).filter(Boolean))];
          if (s.hits.some(h=>h.control)) saved.unshift("Control");
          if (!s.hp[0]) saved.push("KO");
          cell.append(node("small",["−"+lost+" HP",...saved].join(" · ")));
        }
        cell.append(track,node("small",note+(s.berserk ? " · +"+s.berserk+" Str" : ""),s.result==="blocked" ? "warn" : ""));
      }
      const cost=tr.insertCell();
      if (step.hits) {
        const {id}=input.events[i].attack;
        const hit=step.hits[0] ?? original.steps[i].hits[0];
        if (hit) cost.append(objectButton("#"+id,()=>goToBattle("atkp",hit.row,"Power")));
        else cost.textContent="#"+id;
      }
      if (step.command!==null) {
        const value=n=>n===255 ? "All" : String(n);
        const old=original.steps[i];
        cost.append(objectButton((old.cost===step.cost ? "" : value(old.cost)+" → ")+value(step.cost),()=>goToSystem("cmd/"+step.command)));
        cost.append(node("small","cmd/"+step.command));
      }
    }
  }
  $("mpDefense").oninput=$("mpDefenseOn").oninput=$("hpOn").oninput=$("hpSetup").oninput=$("mpSetup").oninput=$("mpInputs").oninput=runMp;
  function addMpAction(action,form) {
    const fresh=!$("mpInputs").rows.length;
    show("mpPage");
    if ($("mpAdd").disabled) return status("Use up to 64 MP events.",true);
    if (form) $("costRow").value=action;
    if (fresh) {
      setMp(Combat.mpCase({health:{form:form || "Base",hp:1},events:[{frame:0,action}]}));
    } else {
      $("hpOn").checked=true;
      if (form) $("hpForm").value=form;
      $("mpAdd").click();
      $("mpInputs").lastChild.querySelector("select").value=action;
      runMp();
    }
    (form ? $("hpForm") : $("mpInputs").lastChild.querySelector("select")).focus();
  }
  $("mpAdd").onclick=()=>{
    const last=$("mpInputs").lastChild.querySelector("[name=frame]").valueAsNumber;
    const row=mpRow({frame:(last || 0)+40,action:0,lost:0,paused:false,expect:null});
    runMp();
    row.querySelector("select").focus();
  };
  $("previewCost").onclick=()=>{
    try {
      const report=Combat.spellCost(original,scenes,recipe,$("costRow").value,$("costScope").value,$("spellCost").valueAsNumber);
      if (!report.changes.length) return status("These costs already match.");
      previewChanges(report,"Spell cost","Linked Magic rows "+report.affected.join(", ")+". All uses of each edited command will change.");
    } catch(e) {status(e.message,true);}
  };
  $("mpBase").onclick=()=>goToBattle("plrp",$("mpPlayer").value,"Mp");
  $("mpAbilities").onclick=()=>goToSystem("sstm/0");
  $("mpTime").onclick=()=>{
    $("movementTable").value="prty";
    show("movementPage","");
    $("record").value="prty/"+$("mpParty").value;
    recordFields();
    $("recordFields").querySelector("[name=MpChargeTime]").focus();
  };
  for (const id of ["mpClear","mpPin"]) $(id).onclick=()=>{
    expectedFrames=id==="mpPin" ? mpRun?.edited.window?.contacts.map(h=>h.frame) : undefined;
    for (const tr of $("mpInputs").rows) {
      const step=mpRun?.edited.steps[tr.sectionRowIndex];
      tr.expect=id==="mpPin" ? [step.mp,step.left] : null;
      tr.expectHp=id==="mpPin" ? step.hp : undefined;
      tr.expectAllyMp=id==="mpPin" ? step.allyMp : undefined;
      tr.expectResult=id==="mpPin" && step.action==="recover" ? step.result : undefined;
      tr.expectItem=id==="mpPin" && step.item ? [step.item.outcome,step.item.spend,step.item.effect] : undefined;
    }
    runMp();
  };
  $("exportMp").onclick=()=>{
    try {
      download("mp.lua",Combat.mpLua(original,mpScenes(),recipe,mpRun.input));
      status("Saved MP rules and replay. Call MP.replay() to check the exported sequence.");
    } catch(e) {status(e.message,true);}
  };
  $("saveMp").onclick=()=>json("mp.json",mpRun.input);
  $("saveMpRun").onclick=()=>json("mp-results.json",mpRun);
  input("openMp","mpFile",async ([file])=>{
    if (file.size>524288) throw Error("MP test exceeds 512 KiB.");
    const c=Combat.mpCase(JSON.parse(await file.text()));
    if (c.window) await readPose(poseName(c.window.path));
    compareMp(c);
    setMp(c);
    status("MP test loaded. Recipe unchanged.");
  });
  let incoming, incomingSide="edited";
  function incomingRow(step) {
    testRow($("incomingInputs"),step,{id:"Attack ID",count:"Hit count",guard:"Guard",linked:"Continue combo",expect:"Expected HP"},
      "attack",runIncoming);
  }
  function setIncoming(c) {
    $("inPlayer").value=c.player;
    $("inLevel").value=c.playerLevel;
    $("inEnemy").value=c.enemyLevel;
    $("inMax").value=c.maxHp ?? "";
    $("inHp").value=c.hp ?? "";
    $("inDiff").value=c.difficulty;
    $("inArmor").value=c.armor.join(" ");
    $("inExtras").value=c.extraItems.join(" ");
    $("incomingInputs").replaceChildren();
    c.attacks.forEach(incomingRow);
    incomingSide="edited";
    runIncoming();
  }
  function loadIncoming() {
    const ready=!!original && scenes.has(Combat.system);
    $("noIncoming").hidden=ready;
    $("incomingPanel").hidden=!ready;
    if (!ready) return;
    const select=$("inPlayer"), last=select.value;
    select.replaceChildren(...edited.plrp.ids.map(id=>new Option("Row "+id+" · Character "+edited.plrp.field(id,"Character"),id,false,id===last)));
    if (!$("incomingInputs").rows.length)
      setIncoming(Combat.incomingCase({playerLevel:50,enemyLevel:99,maxHp:60,attacks:[{id:1971,count:3}]}));
    else runIncoming();
  }
  function addIncoming(id) {
    incomingRow({id,count:1,guard:false,linked:false,expect:null});
    runIncoming();
    $("incomingInputs").lastChild.querySelector("input").focus();
  }
  function compareIncoming(c) {
    return {input:c,original:Combat.runIncoming(original,scenes,Combat.blank(),c),edited:Combat.runIncoming(original,scenes,recipe,c)};
  }
  function runIncoming() {
    const body=$("incomingInputs"), msg=$("incomingStatus");
    for (const tr of body.rows) tr.querySelector("button").disabled=body.rows.length===1;
    const link=body.rows[0].querySelector("[name=linked]");
    link.checked=false;
    link.disabled=true;
    $("addIncoming").disabled=body.rows.length>=64;
    incoming=null;
    try {
      incoming=compareIncoming(Combat.incomingCase({player:Number($("inPlayer").value),playerLevel:$("inLevel").valueAsNumber,
        enemyLevel:$("inEnemy").valueAsNumber,maxHp:optional("inMax"),hp:optional("inHp"),difficulty:$("inDiff").value,
        armor:ids("inArmor"),extraItems:ids("inExtras"),attacks:testInputs(body)}));
      const {failed,steps}=incoming.edited, count=steps.filter(s=>s.matches!==null).length;
      msg.className=failed.length ? "warn" : "accent";
      msg.textContent=failed.length ? "Failed HP checks at steps "+failed.join(", ") : count ? "HP checks passed · "+count : "Enter expected HP after each step or leave blank.";
    } catch(e) {
      msg.className="warn";
      msg.textContent=e.message;
    }
    for (const id of ["saveIncoming","saveIncomingRun","pinIncoming","inOriginal","inEdited","incomingMp"]) $(id).disabled=!incoming;
    paintIncoming();
  }
  function paintIncoming() {
    const hits=$("incomingHits"), totals=$("incomingTotals"), links=$("incomingLinks"), info=$("incomingStats");
    for (const panel of [hits,totals,links,info]) panel.replaceChildren();
    $("inOriginal").setAttribute("aria-pressed",incomingSide==="original");
    $("inEdited").setAttribute("aria-pressed",incomingSide==="edited");
    if (!incoming) return;
    for (const [label,out] of [["Original",incoming.original],["Edited",incoming.edited]]) {
      const track=node("div",undefined,"hpTrack"), bar=node("i");
      bar.style.width=100*out.remaining/out.maxHp+"%";
      track.append(bar);
      totals.append(node("b",label+" · "+out.start+" → "+out.remaining+" HP"+(out.ko ? " · KO on hit "+out.ko : "")),track);
    }
    const r=incoming[incomingSide], c=incoming.input;
    function action(parent,label,fn) {
      const b=node("button",label);
      b.onclick=fn;
      parent.append(b);
    }
    action(links,"Level limits",()=>goToBattle("lvpm",String(c.enemyLevel),"MaxStrength"));
    action(links,"Player defense",()=>goToBattle("lvup",r.levelRow,"Defense"));
    action(links,"Damage Control",()=>goToSystem("sstm/0"));
    for (const id of new Set(c.armor)) action(links,"Stat "+id,()=>goToSystem("stat/"+id));
    info.textContent="Strength "+r.strength+" − Defense "+r.defense+" · Limits "+r.floor+"–"+r.cap+
      " · Effective "+r.stat+" · General "+r.general+"%"+(r.threshold ? " · Damage Control at "+r.threshold+" HP" : "");
    for (const h of r.hits) {
      const tr=hits.insertRow();
      tr.insertCell().textContent=h.step;
      action(tr.insertCell(),h.id+" / "+h.sub,()=>goToAttack("#"+h.row));
      action(tr.insertCell(),h.power,()=>goToBattle("atkp",h.row,"Power"));
      tr.insertCell().textContent=h.lost;
      const hp=tr.insertCell();
      hp.textContent=h.remaining;
      hp.className=h.remaining ? "accent" : "warn";
      tr.insertCell().textContent=[h.blocked && "Guard",h.type===1 && c.attacks[h.step-1].guard && "Bypass",
        h.control && "Control",h.saved,!h.remaining && "KO"].filter(Boolean).join(" · ") || "—";
    }
  }
  $("inOriginal").onclick=()=>{incomingSide="original";paintIncoming();};
  $("inEdited").onclick=()=>{incomingSide="edited";paintIncoming();};
  $("incomingSetup").oninput=$("incomingInputs").oninput=runIncoming;
  $("addIncoming").onclick=()=>addIncoming(null);
  for (const id of ["clearIncoming","pinIncoming"]) $(id).onclick=()=>{
    for (const tr of $("incomingInputs").rows)
      tr.querySelector("[name=expect]").value=id==="clearIncoming" ? "" : incoming.edited.steps[tr.sectionRowIndex].remaining;
    runIncoming();
  };
  $("incomingMp").onclick=()=>{
    try {
      const c=Combat.incomingMp(incoming.input);
      compareMp(c);
      if ($("mpInputs").rows.length && !confirm("Replace the current Magic & MP test with this incoming sequence?")) return;
      show("mpPage");
      setMp(c);
      status("Copied enemy attacks to Magic & MP at 40-frame intervals. Adjust frames or add spells and items.");
    } catch(e) {status(e.message,true);}
  };
  $("saveIncoming").onclick=()=>json("incoming.json",incoming.input);
  $("saveIncomingRun").onclick=()=>json("incoming-results.json",incoming);
  input("openIncoming","incomingFile",async ([file])=>{
    if (file.size>524288) throw Error("Test exceeds 512 KiB.");
    const c=Combat.incomingCase(JSON.parse(await file.text()));
    compareIncoming(c);
    setIncoming(c);
    status("Incoming test loaded. Recipe unchanged.");
  });
  let routes,originalRoutes,routePick;
  const routeKeys=["group","command","target","swing","limit","air","window","noFinish","edge","current","finisher","distance","dy","cos","height","jumpHeight","abilities"];
  const routeInput=k=>$("route"+k[0].toUpperCase()+k.slice(1));
  const describePick=s=>s ? s.row+" · ID "+s.id+" · motion "+s.motion+" · slot "+s.slot+" · "+s.via : "No matching row";
  function routeSettings() {
    const input={};
    for (const k of routeKeys) {
      const el=routeInput(k);
      if (k==="abilities") {
        const ids=el.value.split(/[\s,]+/).filter(Boolean);
        if (!ids.every(n=>/^\d+$/.test(n))) throw Error("Separate numeric stat IDs with spaces or commas.");
        input[k]=ids.map(Number);
      } else if (el.type==="checkbox") input[k]=el.checked;
      else if (k==="command") input[k]=el.value || undefined;
      else if (k==="target") input[k]=el.value;
      else input[k]=k==="group" ? Number(el.value) : el.valueAsNumber;
    }
    return input;
  }
  function loadRoutes() {
    routes=edited ? Combat.routeGroups(edited.ptya) : [];
    originalRoutes=base ? Combat.routeGroups(base.ptya) : [];
    $("noRoutes").hidden=!!routes.length;
    $("routeControls").hidden=$("openCase").disabled=$("saveCase").disabled=$("selectWinner").disabled=!routes.length;
    $("routeRows").replaceChildren();
    $("routeDetail").hidden=true;
    if (!routes.length) return;
    const select=$("routeGroup"), last=select.value;
    select.replaceChildren(...routes.map(g=>new Option(g.group+" · "+units(g.rows.length,"row"),g.group,false,String(g.group)===last)));
    routeOptions($("routeFrom").value);
  }
  function routeOptions(preferred) {
    const g=routes[$("routeGroup").selectedIndex];
    for (const id of ["routeFrom","routeTo"]) {
      const select=$(id), last=id==="routeFrom" ? preferred : select.value;
      select.replaceChildren(...g.rows.map(({row,fields:f})=>new Option(row+" · motion "+f.Motion,row,false,row===last)));
    }
    $("routeAliases").textContent=g.aliases.length>1 ? "These rows are shared by groups "+g.aliases.join(", ")+". Changes affect them all." :
      g.rows.length===1 ? "This group has only one row. Use Edit fields to change it." : "Edits stay within group "+g.group+".";
    testRoute();
  }
  function testRoute() {
    $("routeError").textContent=$("routeNotice").textContent="";
    const g=routes[$("routeGroup").selectedIndex];
    try {
      const command=$("routeCommand").value;
      $("routeAir").disabled=command==="retaliate" || command==="counter";
      if ($("routeAir").disabled) $("routeAir").checked=command==="retaliate";
      for (const k of ["swing","finisher","window","noFinish"])
        routeInput(k).disabled=command==="retaliate";
      if (command==="retaliate") {
        $("routeSwing").value=$("routeFinisher").value=1;
        $("routeWindow").checked=$("routeNoFinish").checked=false;
      }
      const input=routeSettings();
      routePick=Combat.pickRoute(routes,input);
      $("basePick").textContent="Original · "+describePick(Combat.pickRoute(originalRoutes,input).selected);
      $("currentPick").textContent="Edited · "+describePick(routePick.selected);
    } catch(e) {
      routePick=null;
      $("basePick").textContent=$("currentPick").textContent="";
      $("routeError").textContent=e.message;
    }
    $("routeCos").disabled=$("routeTarget").value!=="free" && $("routeCos").value!=="" && Math.abs($("routeCos").valueAsNumber)<=1;
    $("saveCase").disabled=!routePick;
    $("selectWinner").disabled=!routePick?.selected;
    $("previewRoute").disabled=!routePick || g.rows.length<2;
    const body=$("routeRows");
    body.replaceChildren();
    for (const [i,{row,fields:f}] of g.rows.entries()) {
      const tr=body.insertRow(), b=node("button",row);
      if (row===routePick?.selected?.row) tr.className="chosen";
      b.onclick=()=>{$("routeFrom").value=row;routeDetails();};
      tr.insertCell().append(b);
      for (const value of [f.Id,f.Motion,routePick?.trace[i].status ?? "—"]) tr.insertCell().textContent=value;
    }
    routeDetails();
  }
  function routeDetails() {
    const g=routes[$("routeGroup").selectedIndex], i=$("routeFrom").selectedIndex;
    const {row,fields:f}=g.rows[i];
    const dest=$("routeTo");
    if (i===dest.selectedIndex && g.rows.length>1) dest.selectedIndex=i ? i-1 : 1;
    for (const option of dest.options) option.disabled=option.index===i;
    $("statItems").hidden=!f.Ability || !scenes.has(Combat.system);
    $("statItems").onclick=()=>findAbility("stat "+f.Ability);
    const stat=$("toggleStat");
    stat.hidden=!f.Ability || !routePick;
    if (!stat.hidden) {
      const ids=new Set(routePick.scenario.abilities);
      stat.textContent=(ids.has(f.Ability) ? "Remove stat " : "Try stat ")+f.Ability;
      stat.onclick=()=>{
        if (!ids.delete(f.Ability)) ids.add(f.Ability);
        $("routeAbilities").value=[...ids].join(" ");
        testRoute();
      };
    }
    $("routeNotice").textContent="";
    $("routeDetail").hidden=false;
    $("routeTitle").textContent=row+" · ID "+f.Id+" · motion "+f.Motion+" · slot "+f.Motion*4;
    const type=["Special","Locked target","Any target","No target required"][f.Type] || "Type "+f.Type;
    $("routeSummary").textContent=[type,f.Flags&1 ? "Air" : "Ground",f.Flags&4 ? "Finisher" : "Normal",
      "Ability "+f.Ability,"Sub "+f.Sub,"Combo offset "+f.ComboOffset].join(" · ")+
      ([1,2].includes(f.Type) ? ". Distance "+f.Near+" to "+f.Far+" cm (end excluded)." : ".");
    $("editRouteField").onclick=()=>goToBattle("ptya",row,"Motion");
    $("routeAttacks").hidden=g.group!==1;
    $("routeAttacks").onclick=()=>goToAttack("route "+row);
    for (const tr of $("routeRows").rows) {
      const selected=tr.sectionRowIndex===i;
      tr.classList.toggle("active",selected);
      tr.querySelector("button").setAttribute("aria-pressed",selected);
    }
  }
  $("routeGroup").onchange=()=>routeOptions();
  $("routeFrom").onchange=routeDetails;
  $("routeTo").onchange=$("routeAction").onchange=()=>{$("routeNotice").textContent="";};
  for (const k of routeKeys.slice(1)) routeInput(k).oninput=testRoute;
  $("selectWinner").onclick=()=>{
    $("routeFrom").value=routePick.selected.row;
    routeDetails();
    const button=$("routeRows").querySelector("tr.active button");
    button.scrollIntoView({block:"center"});
    button.focus({preventScroll:true});
  };
  $("saveCase").onclick=()=>json("combo-case.json",routePick.scenario);
  input("openCase","routeCase",async ([file])=>{
    if (file.size>524288) throw Error("Case exceeds 512 KiB.");
    setRouteCase(JSON.parse(await file.text()));
    status("Test case loaded. Recipe unchanged.");
  });
  function setRouteCase(input,row) {
    const {scenario,group}=Combat.pickRoute(routes,input);
    for (const k of routeKeys) {
      const el=routeInput(k);
      if (el.type==="checkbox") el.checked=scenario[k];
      else el.value=k==="abilities" ? scenario[k].join(" ") : k==="group" ? group : scenario[k] ?? "";
    }
    routeOptions(row);
  }
  $("previewRoute").onclick=()=>{
    try {
      const from=$("routeFrom").value, to=$("routeTo").value;
      const result=Combat.editRoute(original,recipe,from,to,$("routeAction").value);
      if (!result.changes.length) throw Error("These rows already match.");
      const next=Combat.tune(new DataView(original.buffer.slice(0)),result.recipe);
      const after=Combat.pickRoute(Combat.routeGroups(next.ptya),routePick.scenario);
      previewChanges(result,"Route "+from+" → "+to,"Current · "+describePick(routePick.selected)+
        ". Preview · "+describePick(after.selected)+". "+$("routeAliases").textContent);
    } catch(e) {$("routeNotice").textContent=e.message;}
  };
  let attackIndex;
  const units=(n,noun)=>n+" "+noun+(n===1 ? "" : "s");
  function goToAttack(query,windowKey) {
    $("attackSearch").value=query;
    $("attackFilter").value="all";
    show("attackPage");
    if (windowKey) $("attackSource").value=windowKey;
    $("attackId").focus();
  }
  function goToBattle(name,row,field) {
    $("table").value=name;
    fields();
    $("search").value="#"+row;
    $("field").value=field;
    show("battlePage");
    $("value").focus();
    $("value").select();
  }
  function loadAttacks() {
    attackIndex=original ? Combat.attackReport(original,scenes,recipe) : null;
    $("saveAttacks").disabled=$("attackSearch").disabled=$("attackFilter").disabled=!attackIndex;
    listAttacks();
  }
  function listAttacks() {
    const q=$("attackSearch").value.trim().toLowerCase(), mode=$("attackFilter").value;
    const options=$("attackId"), previous=options.value;
    const matches=(attack)=>{
      if (mode==="used" && !attack.windows.length || mode==="multi" && attack.variants.length<2 || mode==="missing" && attack.variants.length) return false;
      if (!q) return true;
      if (/^-?\d+$/.test(q)) return String(attack.id)===q;
      if (q.startsWith("#")) return attack.variants.some(v=>v.row===q.slice(1));
      return attack.windows.some(w=>q.startsWith("slot ") ? w.slots.includes(q.slice(5)) :
        q.startsWith("route ") ? w.routes.includes(q.slice(6)) :
        [w.path,...w.names].some(s=>s.toLowerCase().includes(q)));
    };
    const found=attackIndex?.attacks.filter(matches) || [];
    const preferred=found.some(a=>String(a.id)===previous) ? Number(previous) : found.find(a=>a.windows.length && a.variants.length>1)?.id;
    options.replaceChildren(...found.map(a=>new Option(a.id+" · "+units(a.variants.length,"row")+" · "+units(a.windows.length,"window"),
      a.id,false,a.id===preferred)));
    options.disabled=!found.length;
    $("attackStats").textContent=attackIndex ? units(found.length,"matching ID")+" · "+units(attackIndex.motionFiles.length,"motion file")+" scanned" :
      "Choose your battle table to begin.";
    attackDetails();
  }
  function attackDetails() {
    const attack=attackIndex?.attacks.find(a=>String(a.id)===$("attackId").value);
    $("attackData").hidden=!attack;
    $("attackRows").replaceChildren();
    $("attackUses").scrollTop=$("attackRows").closest(".list").scrollTop=0;
    $("attackUses").replaceChildren();
    $("attackSource").replaceChildren();
    for (const key of ["powerNotice","remapNotice","destinationInfo"]) $(key).textContent="";
    $("attackTo").value="";
    $("attackRemap").hidden=!attack?.windows.length;
    $("attackScope").textContent=attackIndex ? "No matching attack IDs." : "Choose a folder containing 00battle.bin and obj.";
    if (!attack) return;
    const {id,variants,windows}=attack;
    $("attackScale").hidden=!variants.length;
    $("testIncoming").hidden=!scenes.has(Combat.system) || !variants.some(v=>v.SubId===0);
    $("testIncoming").onclick=()=>{
      const empty=!$("incomingInputs").rows.length;
      if ($("incomingInputs").rows.length>=64) return status("The incoming test already has 64 attacks.",true);
      show("incomingPage");
      if (empty) $("incomingInputs").replaceChildren();
      addIncoming(id);
    };
    $("variantNote").textContent=variants.length ? "Choose a value to edit that field. Each row is separate, even when sub IDs repeat." :
      "No battle row matches this ID. Review the original script before remapping it.";
    $("variantNote").className=variants.length ? "" : "warn";
    for (const v of variants) {
      const tr=$("attackRows").insertRow();
      for (const value of [v.row,v.SubId]) tr.insertCell().textContent=value;
      for (const k of ["Power","EnemyReaction","Interval","ComboGroup"]) {
        const b=node("button",v[k]);
        b.setAttribute("aria-label","Edit "+k+" on row "+v.row);
        b.onclick=()=>goToBattle("atkp",v.row,k);
        if (base.atkp.field(v.row,k)!==v[k]) b.className="accent";
        tr.insertCell().append(b);
      }
    }
    const source=$("attackSource"), paths=new Set(windows.map(w=>w.path));
    $("attackScope").textContent=!attackIndex.motionFiles.length ? "Choose a folder with motion files to see hit windows." :
      windows.length ? "ID "+id+" · "+units(windows.length,"matching window")+" in "+units(paths.size,"file")+". Open a window to edit timing. Route links use matching base slots." :
      "No matching windows in the loaded files. Other scripts or files may still use this ID.";
    for (const w of windows) {
      const title=w.path+" · "+w.row, details=node("div",undefined,"actions");
      const open=node("button",w.names.join(" / ")+" · "+w.start+" – "+(w.end===-1 ? "end" : w.end)+" · group "+w.group);
      open.onclick=()=>openWindow(w.path,w.slots[0],w.row);
      details.append(open);
      for (const route of w.routes) {
        const b=node("button","Route "+route);
        b.onclick=()=>goToBattle("ptya",route,"Motion");
        details.append(b);
      }
      $("attackUses").append(node("small",title+(w.slots.length>1 ? " · shared slots "+w.slots.join(", ") : "")),details);
      source.add(new Option(title,w.path+"#"+w.row));
    }
    if (windows.length>1) {
      for (const path of paths) source.add(new Option("All matches in "+path,path));
      if (paths.size>1) source.add(new Option("All loaded matches","all"));
    }
    $("attackTo").oninput=()=>{
      const dest=attackIndex.attacks.find(a=>a.id===$("attackTo").valueAsNumber);
      $("destinationInfo").textContent=dest?.variants.length ? units(dest.variants.length,"battle row")+" · Power "+
        dest.variants.map(v=>v.Power).join(", ") : "Choose an ID with battle rows.";
    };
    function preview(action) {
      const scale=action==="scale", notice=$(scale ? "powerNotice" : "remapNotice");
      try {
        const value=$(scale ? "attackPercent" : "attackTo").valueAsNumber;
        const result=Combat.editAttack(original,scenes,recipe,id,action,value,source.value);
        if (!result.changes.length) throw Error("No attack changes.");
        const shared=result.windows.filter(w=>w.slots.length>1).length;
        const info=units(result.windows.length,"matching window")+" · "+shared+" shared across slots · "+units(result.filesScanned,"motion file")+" scanned. ";
        previewChanges(result,scale ? "Power · ID "+id : "Attack "+id+" → "+value,
          info+(scale ? "Every use of these battle rows is affected." : "Only the attack ID changes. Check the destination reactions and effects in game."));
      } catch(e) {notice.textContent=e.message;}
    }
    $("previewPower").onclick=()=>preview("scale");
    $("previewRemap").onclick=()=>preview("remap");
  }
  $("attackSearch").oninput=$("attackFilter").onchange=listAttacks;
  $("attackId").onchange=attackDetails;
  $("saveAttacks").onclick=()=>json("KHDMC-attack-links.json",attackIndex);
  function goToHits(path,filter="") {
    $("hitFile").value=path;
    show("hitPage",filter);
    $("record").focus();
  }
  function hitPanel(path,id,row) {
    $("hitPanel").hidden=$("hitBatch").hidden=page!=="hitPage" || !row;
    if ($("hitPanel").hidden) return;
    const shapes=Combat.hitboxes(path,scenes.get(path),recipe);
    const group=shapes.filter(s=>s.type===row.type && s.group===row.group);
    const onBone=group.filter(s=>s.bone===row.bone);
    const original={X:row.field("X"),Z:row.field("Z"),Radius:row.field("Radius")};
    const current=onBone.find(s=>s.id===id).fields;
    $("shapeTitle").textContent=row.label;
    $("shapeInfo").textContent="Type "+row.type+" · shape "+row.shape+(row.shape===3 ? " (sphere)" : "")+
      " · argument "+row.argument+". The diagram shows local offsets before animation and vertical displacement.";
    function draw() {
      for (const input of $("recordFields").querySelectorAll("input")) {
        if (!Number.isInteger(input.valueAsNumber) || input.valueAsNumber < -32768 || input.valueAsNumber > 32767) return;
        current[input.name]=input.valueAsNumber;
      }
      const canvas=$("shapeView"), ctx=canvas.getContext("2d");
      const points=[original,...onBone.map(s=>s.fields)];
      const bounds=k=>[Math.min(0,...points.map(s=>s[k]-Math.max(0,s.Radius))),Math.max(0,...points.map(s=>s[k]+Math.max(0,s.Radius)))];
      const [x0,x1]=bounds("X"),[z0,z1]=bounds("Z");
      const scale=Math.min(852/Math.max(1,x1-x0),320/Math.max(1,z1-z0));
      const x=v=>480+(v-(x1+x0)/2)*scale, z=v=>210-(v-(z1+z0)/2)*scale;
      ctx.clearRect(0,0,960,420);
      ctx.strokeStyle="#455064";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x(0),20);ctx.lineTo(x(0),400);ctx.moveTo(18,z(0));ctx.lineTo(940,z(0));ctx.stroke();
      ctx.font="bold 24px system-ui";ctx.fillStyle="#b3becd";
      ctx.fillText("+X",902,z(0)-12);ctx.fillText("+Z",x(0)+10,34);
      function circle(s,color,dash) {
        ctx.strokeStyle=color;ctx.lineWidth=4;ctx.setLineDash(dash);
        ctx.beginPath();ctx.arc(x(s.X),z(s.Z),Math.max(0,s.Radius)*scale,0,2*Math.PI);
        ctx.fillStyle=color+"17";ctx.fill();ctx.stroke();
        ctx.fillStyle=color;ctx.fillRect(x(s.X)-5,z(s.Z)-5,10,10);
      }
      for (const s of onBone) if (s.id!==id) circle(s.fields,"#88c9ff",[]);
      circle(current,"#bcf662",[]);
      const moved=Object.keys(original).some(k=>original[k]!==current[k]);
      if (moved) circle(original,"#ffbc88",[9,8]);
      ctx.setLineDash([]);
      $("shapeLegend").textContent="Green selection · X "+current.X+" · Z "+current.Z+" · radius "+current.Radius+
        (onBone.length>1 ? ". Blue shows the other radii on this bone in the same group and type." : ".")+
        (moved ? " Dashed outline shows the original radius and position." : "");
    }
    draw();
    $("recordFields").oninput=draw;
    const links=$("hitLinks"), motion=path.replace(/\.mdlx$/,".mset");
    links.replaceChildren();
    if (row.type===6 && scenes.has(motion)) {
      const edits=new Map(recipe.edits.filter(e=>e[0]===motion && e[2]==="Param2").map(e=>[e[1],e[3]]));
      for (const [key,t] of scenes.get(motion)) {
        if (!Combat.isHit(t) || (edits.get(key) ?? t.field("Param2"))!==row.group) continue;
        const slot=t.motion.slots[0];
        links.append(objectButton(t.motion.names[0]+" · "+slot+" #"+key.split("/").at(-1),()=>{
          $("scriptFile").value=motion;
          show("scriptPage",slot);
          $("record").value=key;
          recordFields();
        }));
      }
      if (links.childElementCount) links.prepend(node("small","Matching hit windows in "+motion));
    }
    $("scaleScope").textContent="Scale positive Radius and Height values on "+group.length+
      (group.length===1 ? " shape" : " shapes")+" of type "+row.type+" in group "+row.group+" across all bones in this model.";
    $("scaleNotice").textContent="";
    $("scalePreview").onclick=()=>{
      try {
        if (pendingRow()) throw Error("Apply or revert your pending row edits first.");
        const result=Combat.scaleHitboxes(scenes,recipe,path,id,$("scaleBy").valueAsNumber);
        if (!result.changes.length) throw Error("No size changes.");
        previewChanges(result,"Scale collision sizes",path+" · "+$("scaleScope").textContent);
      } catch(e) {$("scaleNotice").textContent=e.message;}
    };
  }
  function triggerPanel(path,id,row) {
    $("scriptBatch").hidden=$("scriptPanel").hidden=page!=="scriptPage" || !row;
    if ($("scriptPanel").hidden) return;
    const slot=row.motion.slots[0], report=Combat.motionReport(path,scenes.get(path),recipe,slot);
    const title=report.names.join(" / ")+" · "+report.length+" frames", slots=report.slots.join(", ");
    $("clipTitle").textContent=title;
    $("clipScope").textContent=report.slots.length>1 ? "Shared slots "+slots+". Every edit affects all these slots." : "Slot "+slot;
    const timeline=$("timeline"), cursor=$("playhead"), clip=path+"#"+slot;
    const scroll=activeClip===clip ? timeline.scrollTop : 0;
    activeClip=clip;
    timeline.replaceChildren();
    const selected=report.triggers.find(t=>t.id===id);
    const model=path.replace(/\.mset$/,".mdlx"), group=selected.fields.Param2;
    $("motionHit").replaceChildren();
    $("motionAttack").replaceChildren();
    if (Combat.isHit(row) && edited) {
      const attack=String(selected.fields.Param1);
      $("motionAttack").append(objectButton("Attack ID "+attack,()=>goToAttack(attack,path+"#"+id)));
      if (scenes.has(model) && scenes.has(Combat.system)) $("motionAttack").append(objectButton("Test in Magic & MP",()=>{
        show("mpPage");
        $("mpWindow").value=path+"#"+id;
        $("mpWindow").onchange();
        $("mpWindow").focus();
      }));
    }
    if (Combat.isHit(row) && [...scenes.get(model)?.values() || []].some(s=>s.type===6 && s.group===group))
      $("motionHit").append(objectButton("Attack shapes · group "+group,()=>goToHits(model,"Attack · group "+group+" ·")));
    const end=t=>t.kind==="frame" ? t.fields.Frame+1 : t.fields.End===-1 ? report.length : t.fields.End;
    const extent=Math.max(report.length,...report.triggers.map(t=>Math.max(end(t),(t.fields.Start ?? 0)+1)));
    if (extent>report.length) $("clipScope").textContent+=" Some original timings extend past the listed motion length.";
    cursor.max=extent-1;
    cursor.value=selected.fields.Start ?? selected.fields.Frame;
    const bars=report.triggers.map(t=>{
      const start=t.fields.Start ?? t.fields.Frame, stop=end(t), event=t.kind==="frame";
      const button=node("button",t.label);
      button.setAttribute("aria-pressed",String(t===selected));
      button.append(node("small",event ? "f "+start : start+" – "+(t.fields.End===-1 ? "end" : stop)));
      const track=node("span",undefined,"track"), marker=node("i",undefined,event ? "event" : "");
      marker.style.left=start*100/extent+"%";
      marker.style.width=Math.max(0,stop-start)*100/extent+"%";
      track.append(marker);
      button.append(track);
      button.onclick=()=>{
        if (pendingRow()) return status("Apply or revert your pending row edits first.",true);
        if (![...$("record").options].some(o=>o.value===t.id)) {
          $("findRow").value=slot;
          listRecords();
        }
        $("record").value=t.id;
        recordFields();
        $("timeline").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      };
      timeline.append(button);
      return {button,start,stop,label:t.label};
    });
    timeline.scrollTop=scroll;
    const current=timeline.querySelector('[aria-pressed="true"]');
    const top=current.getBoundingClientRect().top-timeline.getBoundingClientRect().top;
    if (top<0 || top+current.offsetHeight>timeline.clientHeight)
      timeline.scrollTop+=top-(timeline.clientHeight-current.offsetHeight)/2;
    cursor.oninput=()=>{
      const frame=cursor.valueAsNumber, labels=[];
      $("frameNumber").textContent=frame;
      timeline.style.setProperty("--play",frame*100/extent+"%");
      for (const {button,start,stop,label} of bars) {
        const active=frame>=start && frame<stop;
        button.classList.toggle("active",active);
        if (active) labels.push(label);
      }
      $("frameEvents").textContent=labels.join(", ") || "No active triggers";
    };
    cursor.oninput();
    const notice=$("shiftNotice");
    notice.textContent="";
    $("shiftPreview").onclick=()=>{
      try {
        if (pendingRow()) throw Error("Apply or revert your pending row edits first.");
        const result=Combat.shiftMotion(scenes,recipe,path,slot,$("shiftGroup").value,$("shiftBy").valueAsNumber);
        notice.className="";
        if (!result.changes.length) return notice.textContent="No matching timing changes.";
        notice.textContent="";
        previewChanges(result,"Shift "+title,path+" · slots "+slots+". The group includes all matching triggers in this motion.");
      } catch(e) {notice.className="warn";notice.textContent=e.message;}
    };
  }
  function listRecords() {
    const system=usesTableFile(page), motion=page==="movementPage";
    if (page==="systemPage") systemRows=systemIndex();
    $("encounterSheet").hidden=system;
    $("triggerSheet").hidden=page!=="scriptPage";
    $("exportSceneCsv").disabled=$("importSceneCsv").disabled=system ? !scenes.has(recordPath()) : !$("sceneSheet").length;
    $("findRow").placeholder=page==="spellPage" ? "Base, Wisdom, Master, Final or row ID" : page==="hitPage" ? "Attack, group 1 or bone 2" : page==="scriptPage" ? "Slot, motion name or trigger" : page==="objectPage" ? "ID, model or animation" : motion ? "Row, model or object 84" : system ? "ID or Keyblade name" : "Object ID or command";
    const path=recordPath(), rows=scenes.get(path), filter=$("findRow").value.trim().toLowerCase();
    overrides=Combat.spawnOverrides(scenes,recipe).get(path);
    const select=$("record"), current=select.value;
    select.replaceChildren();
    for (const [id,row] of rows || []) {
      if (page==="hitPage") {
        const num=id.slice(6), label="#"+num+" · "+row.label;
        const found=/^\d+$/.test(filter) ? num===filter :
          /^(group|type|bone) \d+$/.test(filter) ? ["group "+row.group,"type "+row.type,"bone "+row.bone].includes(filter) :
          label.toLowerCase().includes(filter);
        if (found) select.add(new Option(label,id,false,id===current));
        continue;
      }
      if (page==="scriptPage") {
        const {slots,names}=row.motion, label=slots[0]+" · "+names[0]+" · "+row.label+" #"+id.split("/").at(-1);
        const found=/^\d+(\.\d+)?$/.test(filter) ? slots.includes(filter) :
          [label,id,...names].some(v=>v.toLowerCase().includes(filter));
        if (found) select.add(new Option(label,id,false,id===current));
        continue;
      }
      if (page==="objectPage") {
        const obj=objectReport.objects[row.object], label=id+" · "+obj.model;
        const found=/^(object )?\d+$/.test(filter) ? String(row.object)===filter.replace("object ","") :
          [label,obj.animation,row.label,row.AnimationFrom].some(v=>v.toLowerCase().includes(filter));
        if (found) select.add(new Option(label,id,false,id===current));
        continue;
      }
      if (system && !id.startsWith(recordTable()+"/")) continue;
      if (motion) {
        const label=motionLabel(id,row), users=motionLinks?.get(id) || [];
        const found=/^\d+$/.test(filter) ? id===recordTable()+"/"+filter :
          /^object \d+$/.test(filter) ? users.some(u=>"object "+u.object===filter) :
          /^slot \d+$/.test(filter) ? row.slots.includes(Number(filter.slice(5))) :
          label.toLowerCase().includes(filter) || users.some(u=>u.model.toLowerCase().includes(filter));
        if (found) select.add(new Option(label,id,false,id===current));
        continue;
      }
      if (page==="spellPage") {
        const label=id+" · "+row.label;
        if (/^\d+$/.test(filter) ? id==="magi/"+filter : label.toLowerCase().includes(filter))
          select.add(new Option(label,id,false,id===current));
        continue;
      }
      const name=(system && systemRows.names.get(id)) || spawnLabel(id,row), label=id+" · "+name;
      if (system && /^\d+$/.test(filter) && id!==$("systemTable").value+"/"+filter) continue;
      const found=/^object [0-9]+$/.test(filter) ? name.toLowerCase()===filter : label.toLowerCase().includes(filter);
      if (found) select.add(new Option(label,id,false,id===current));
    }
    $("matches").textContent=page==="hitPage" && !rows ? "Open a compatible .mdlx or mod folder." : page==="scriptPage" && !rows ? "Open a compatible .mset or mod folder." :
      page==="scriptPage" && !rows.size ? "This file contains no editable triggers." : rows ? select.length+" matching rows" : system ? "Open a compatible "+path+"." : "Choose a folder to load encounters.";
    recordFields();
  }
  for (const key of Combat.spawnFields) $("batchField").add(new Option(key,key));
  $("batchField").add(new Option("Shift delays","Shift"));
  $("batchField").add(new Option("Stagger waves","Stagger"));
  $("batchField").onchange=()=>{
    const mode=$("batchField").value, stagger=mode==="Stagger", shift=mode==="Shift";
    $("batchWarning").hidden=mode!=="Object";
    $("batchLabel").textContent=stagger ? "First delay" : shift ? "Delay offset" : "New value";
    $("waveFields").hidden=$("waveGap").disabled=$("waveSize").disabled=!stagger;
    $("timingHint").hidden=!stagger && !shift;
    $("timingHint").textContent=shift ? "Add a signed offset to each current delay. Use a negative number for earlier arrivals." :
      "Start each group separately. Earlier delays go first, with ties in file order. Use the original delay units.";
    $("batchValue").value="";
    $("batchStatus").textContent="";
  };
  function pendingRow() {
    return [...$("recordFields").querySelectorAll("input")].some(box=>box.value!==box.defaultValue);
  }
  function batchForm(path,id,object) {
    $("batchForm").hidden=object===null;
    if (object===null) return;
    const group=id.slice(0,id.lastIndexOf("/")), verified=$("enemyRoom").length-1;
    $("batchTitle").textContent="Edit spawns for object "+object;
    $("batchScope").replaceChildren(new Option("This room · "+path,path),
      new Option("This group · "+group,path+"#"+group),new Option("All verified rooms · "+verified,"all"));
    $("batchField").onchange();
    $("batchForm").oninput=()=>{$("batchStatus").textContent="";};
    $("batchForm").onsubmit=e=>{
      e.preventDefault();
      const message=$("batchStatus");
      message.className="warn";
      try {
        if (pendingRow())
          throw Error("Apply or revert your pending row edits first.");
        const scope=$("batchScope"), mode=$("batchField").value;
        const result=Combat.editSpawns(scenes,recipe,scope.value,object,mode,$("batchValue").valueAsNumber,
          $("waveGap").valueAsNumber,$("waveSize").valueAsNumber);
        if (!result.changes.length) return message.textContent="All matching spawns already have the requested values.";
        message.textContent="";
        previewChanges(result,"Object "+object+" · "+mode,scope.selectedOptions[0].textContent+" · "+
          result.matched+" matched · "+result.rooms+" room"+(result.rooms===1?"":"s")+" changed. Check these values before applying.");
      } catch(e) {message.textContent=e.message;}
    };
  }
  function drawSpell(before,after) {
    const canvas=$("spellView"), ctx=canvas.getContext("2d"), colors=["#88c9ff","#bcf662"];
    ctx.clearRect(0,0,960,440);
    const pair=[before,after], shapes=pair.flatMap(r=>r.shapes), target=after.target;
    if (target) shapes.push(target);
    const left=Math.max(1,...shapes.map(s=>s.r-s.x),...pair.map(r=>r.group==="blizzard" ? r.values.BlizzardRadius : r.reach));
    const right=Math.max(1,...shapes.map(s=>s.r+s.x),...pair.map(r=>r.reach));
    const top=Math.max(1,...shapes.map(s=>s.h+s.y)),bottom=Math.max(1,...shapes.map(s=>s.h-s.y));
    const scale=Math.min(850/(left+right),305/(top+bottom)), x=480+(left-right)*scale/2,y=220+(top-bottom)*scale/2;
    function line(x1,y1,x2,y2,color) {
      ctx.strokeStyle=color;
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    }
    const unit=10**Math.floor(Math.log10(150/scale));
    const bar=unit*(unit*scale<35 ? 5 : unit*scale<70 ? 2 : 1);
    ctx.lineWidth=1;
    for (let n=-20;n<=20;n++) {
      const d=n*bar*scale;
      line(x+d,55,x+d,383,"#26303d");line(26,y+d,934,y+d,"#26303d");
    }
    ctx.lineWidth=2;
    line(x,55,x,383,"#50647a");line(26,y,934,y,"#50647a");
    ctx.font="600 24px system-ui";
    pair.forEach((r,i)=>{
      const color=colors[i],start=i ? 510 : 32;
      ctx.fillStyle=color;
      ctx.fillText((i ? "Edited" : "Original")+" · "+r.phase+(r.tier ? " "+r.tier : ""),start,36);
      ctx.setLineDash(i ? [] : [12,7]);
      ctx.lineWidth=4;
      for (const s of r.shapes) {
        ctx.beginPath();
        ctx.ellipse(x+s.x*scale,y-s.y*scale,s.r*scale,s.h*scale,0,0,Math.PI*2);
        ctx.fillStyle=color+"28";
        ctx.fill();ctx.strokeStyle=color;ctx.stroke();
      }
      ctx.setLineDash([]);
    });
    ctx.fillStyle="#edf3f9";
    ctx.fillRect(x-4,y-4,8,8);
    if (target) {
      const tx=x+target.x*scale,ty=y-target.y*scale;
      const color="#ffbc88";
      ctx.strokeStyle=color;
      ctx.strokeRect(tx-target.r*scale,ty-target.h*scale,target.r*2*scale,target.h*2*scale);
      line(tx-12,ty,tx+12,ty,color);line(tx,ty-12,tx,ty+12,color);
    }
    line(32,411,32+bar*scale,411,"#edf3f9");
    ctx.fillText(bar+" cm",48+bar*scale,419);
  }
  function spellLinks(id,group) {
    const slot=Number(id.slice(5)), form=Math.floor(slot/10), level=1+Math.floor(slot%10/2);
    const links=$("spellLinks"), msg=$("spellCast"), magc=edited?.magc;
    links.replaceChildren();
    msg.textContent="Include 00battle.bin and player motions to inspect cast timings.";
    const row=magc?.ids.find(r=>spellKeys[magc.field(r,"Id")]===group && magc.field(r,"Level")===level && magc.field(r,"World")===0);
    if (row===undefined) return;
    const path="obj/P_EX100"+["","_MAGF","_TRIF","_ULTF"][form]+".mset";
    if (group==="cure" && !(slot%2)) links.append(objectButton("Add to MP test",()=>{
      addMpAction(Number(row),Combat.cureForms[form]);
    }));
    if (group!=="cure" && !((form===2 || group==="magnet") && slot%2)) links.append(objectButton("Test volley",()=>{
      show("volleyPage");
      chooseVolley(group,id);
    }));
    links.append(objectButton("Magic row "+row,()=>goToBattle("magc",row,"Command")));
    const missing=[];
    for (const kind of slot%2 ? ["Finish"] : ["Ground","Air"]) {
      const field=kind+"Motion", motion=magc.field(row,field), index=String(motion*4);
      if (motion===65535 || motion<=0 || kind==="Finish" && form===2) {
        missing.push("No separate "+kind.toLowerCase()+" cast.");
        continue;
      }
      if (!scenes.has(path)) {msg.textContent="Cast triggers need "+path+".";return;}
      try {
        const report=Combat.motionReport(path,scenes.get(path),recipe,index);
        const casts=report.triggers.filter(t=>t.kind==="frame" && t.type===17 && t.fields.Param1===motion);
        if (!casts.length) missing.push(kind+" slot "+index+" has no matching cast trigger.");
        for (const t of casts) links.append(objectButton(kind+" · frame "+t.fields.Frame,()=>openWindow(path,index,t.id)));
      } catch(e) {missing.push(e.message);}
    }
    msg.textContent=missing.join(" ") || "Cast frames use the motion clock. The effect preview starts at cast.";
  }
  function spellPanel(id,row) {
    const group=$("spellGroup").value, from=$("spellFrom"), notice=$("spellNotice");
    const cursor=$("spellFrame"), stats=$("spellStats"), inputs=$("recordForm").elements;
    const prev=from.value;
    from.replaceChildren();
    for (const [key,r] of scenes.get(Combat.system)) if (key.startsWith("magi/") && key!==id)
      from.add(new Option(key+" · "+r.label,key,false,key===prev));
    notice.textContent="";
    $("copySpell").onclick=()=>{
      try {
        if (pendingRow()) throw Error("Apply or revert your pending row edits first.");
        const result=Combat.copySpell(scenes,recipe,from.value,id,group);
        if (!result.changes.length) return notice.textContent="These settings already match.";
        previewChanges(result,spellName(group)+" · "+from.value+" → "+id,"Only "+spellName(group)+" fields change on "+row.label+".");
      } catch(e) {notice.textContent=e.message;}
    };
    $("blockedLabel").hidden=group!=="reflect";
    $("spellHelp").textContent={
      fire:"Local flame cross section. Lifetime 44 runs for 42 frames. Final finishers use a 450 cm inner radius. Centers use ground casts.",
      blizzard:"One straight shot, starting at frame zero. Reach includes the leading edge. No wall, homing, recoil or spread. Turn is in radians.",
      thunder:"One bolt and its column after the delay. Ground check is the distance used to choose ground or air.",
      cure:"Horizontal healing area at cast. The radius is exclusive. Height differences are ignored.",
      magnet:"Pull area about the spell center. The 16-frame lead precedes rise and hold. Forms add an inner volume. Fade has no pull.",
      reflect:"Barrier for 55 frames, then a burst based on blocked hits and this row’s thresholds. The last phase adds 20 cm to both axes."
    }[group];
    spellLinks(id,group);
    function draw() {
      const draft=pendingRow();
      $("discardSpell").hidden=!draft;
      $("spellGroup").disabled=$("findRow").disabled=$("record").disabled=draft;
      try {
        const blocks=group==="reflect" ? $("spellBlocks").valueAsNumber : 0;
        const field=k=>row.field(k,inputs[k].valueAsNumber,true);
        const target=$("spellProbe").open ? {x:$("targetX").valueAsNumber,y:$("targetY").valueAsNumber,
          r:$("targetR").valueAsNumber,h:$("targetH").valueAsNumber} : undefined;
        const effect=(get,frame)=>Combat.spellEffect(id,group,get,frame,blocks,target);
        cursor.max=Math.max(0,effect(row.field,0).length-1,effect(field,0).length-1);
        const frame=cursor.valueAsNumber, a=effect(row.field,frame), b=effect(field,frame);
        $("spellCounter").textContent=frame+" / "+cursor.max;
        $("spellView").hidden=false;
        drawSpell(a,b);
        const label=r=>r.phase+" · "+Number(r.reach.toFixed(2))+" cm reach · "+r.length+" frames"+(target ? r.overlap ? " · Overlap" : " · Outside" : "");
        stats.replaceChildren(node("span","Original · "+label(a),"accent"),node("strong","Edited · "+label(b)));
        $("spellView").setAttribute("aria-label",stats.textContent);
      } catch(e) {
        $("spellView").hidden=true;
        stats.textContent=e.message;
      }
    }
    $("spellProbe").ontoggle=$("spellProbe").oninput=draw;
    $("recordFields").oninput=$("spellBlocks").oninput=cursor.oninput=draw;
    draw();
  }
  function recordFields() {
    const path=recordPath(), id=$("record").value, row=scenes.get(path)?.get(id);
    const body=$("recordFields");
    body.replaceChildren();
    body.oninput=null;
    $("discardSpell").hidden=true;
    $("spellGroup").disabled=$("findRow").disabled=$("record").disabled=false;
    hitPanel(path,id,row);
    triggerPanel(path,id,row);
    relatedRecords(id,row);
    motionCopy(id,row);
    $("recordTitle").textContent=row ? $("record").selectedOptions[0].textContent : "Select a row";
    const object=row && path.startsWith("ard/") ? overrides?.get(id) ?? row.field("Object") : null;
    objectPanel(row,object);
    batchForm(path,id,object);
    $("toScripts").hidden=object===null || !Object.values(actors).some(a=>Number(a.ids)===object);
    $("toScripts").onclick=()=>{
      $("enemyRoom").value=path;
      $("enemySearch").value=object;
      show("enemyPage");
    };
    $("spellPanel").hidden=$("spellCopy").hidden=page!=="spellPage" || !row;
    $("recordForm").hidden=!row;
    if (!row) return;
    const fields=page==="spellPage" ? Combat.spellGroups[$("spellGroup").value] : row.fields;
    const edits=recipe.edits.filter(([n,r,key])=>n!==path || r!==id || !fields.includes(key));
    $("undoRow").textContent=page==="spellPage" ? "Restore spell" : "Restore row";
    $("undoRow").disabled=edits.length===recipe.edits.length;
    $("undoRow").onclick=()=>change({...recipe,edits},"row reset");
    $("recordForm").onsubmit=e=>{
      e.preventDefault();
      const next=[...edits];
      for (const box of body.querySelectorAll("input")) {
        if (box.valueAsNumber!==row.field(box.name)) next.push([path,id,box.name,box.valueAsNumber]);
      }
      const filter=$("findRow").value;
      if (object!==null && body.querySelector('[name="Object"]').valueAsNumber!==object) $("findRow").value="";
      if (!change({...recipe,edits:next},usesTableFile(page) ? id+" edit" : "encounter edit")) $("findRow").value=filter;
    };
    for (const k of fields) {
      const tr=body.insertRow(), old=row.field(k);
      const current=recipe.edits.find(([n,r,f])=>n===path && r===id && f===k);
      tr.insertCell().textContent=row.slots || page==="hitPage" || page==="spellPage" ? k.replace(/([a-z])([A-Z])/g,"$1 $2") : k;
      tr.insertCell().textContent=old;
      const box=node("input");
      Object.assign(box,{name:k,type:"number",step:"any",value:current ? row.field(k,current[3],true) : old,required:true});
      box.defaultValue=box.value;
      box.setAttribute("aria-label",k);
      if (current) box.className="accent";
      tr.insertCell().append(box);
    }
    if (page==="spellPage") spellPanel(id,row);
  }
  $("hitFile").onchange=$("scriptFile").onchange=$("movementTable").onchange=$("systemTable").onchange=$("archive").onchange=()=>{$("findRow").value="";listRecords();};
  $("findRow").oninput=listRecords;
  $("discardSpell").onclick=$("record").onchange=recordFields;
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
    scripts[fighter]="# atkp row "+selected+" · "+labels[slot]+" hit 1\n"+scripts[fighter];
    json("Attack-"+selected+".json",validate({version:1,distance:100,fighter,profiles,scripts}));
    status("Open the project in Battle Lab. Only the chosen contact power is transferred.");
  };

  ranks.forEach((_,i)=>{
    const label=node("label","Rank "+(i+1)+" → "+(i+2));
    const box=node("input");
    Object.assign(box,{type:"number",step:"any",id:"rank"+i,required:true});
    label.append(box,node("small"));
    $("ranks").append(label);
  });
  const meterLabels={...Combat.styleActions,decay:"Decay per tick"};
  const meterBoxes={};
  for (const [k,v] of Object.entries(Combat.meterDefaults)) {
    const anchor=k.startsWith("recovery");
    if (anchor) meterLabels[k]="Rank "+k.slice(-1)+" recovery";
    const label=node("label",meterLabels[k]), box=node("input");
    Object.assign(box,{type:"number",step:"any",min:0,max:10000,name:k,value:v});
    label.append(box);
    $(anchor ? "meterRecovery" : "meterValues").append(label);
    meterBoxes[k]=box;
    box.onchange=()=>{
      const next={...recipe,meter:{...recipe.meter,[k]:box.valueAsNumber}};
      if (next.meter[k]===v) delete next.meter[k];
      if (!Object.keys(next.meter).length) delete next.meter;
      change(next,"style "+k);
      styleInputs();
    };
  }
  $("exportStyle").onclick=()=>download("style.lua",Combat.styleLua(recipe));
  const styleBoxes=[...ranks.map((_,i)=>$("rank"+i)),$("glow"),$("exp")];
  function styleInputs() {
    const values={...Combat.meterDefaults,...recipe.meter};
    for (const [k,box] of Object.entries(meterBoxes)) box.value=values[k];
    ranks.forEach((_,i)=>styleBoxes[i].nextSibling.textContent="> "+values["recovery"+(i+1)]+" through "+values["recovery"+(i+2)]);
    styleBoxes.forEach((b,i)=>b.value=[...recipe.ranks,recipe.glow,recipe.exp][i]);
  }
  for (const box of styleBoxes) box.onchange=()=>{
    const next={...recipe,exp:$("exp").valueAsNumber,glow:$("glow").valueAsNumber,
      ranks:ranks.map((_,i)=>$("rank"+i).valueAsNumber)};
    if (!change(next,"style or EXP edit")) styleInputs();
  };
  function preview() {
    const n=$("points").valueAsNumber;
    const rank=Combat.styleRank(recipe,n);
    $("preview").replaceChildren(node("b","Rank "+rank),node("div",n+" points · Glow "+(n>recipe.glow?"on":"off")));
    const t=edited?.enmp;
    $("rewards").textContent=t ? t.ids.length+" rows · Highest reward "+Math.max(...t.ids.map(r=>t.field(r,"Experience"))) :
      "Load the battle archive for a reward preview.";
  }
  $("points").oninput=preview;
  for (const id of ["sample","defaults"]) $(id).onclick=()=>{
    const p={...recipe,exp:1,glow:5500,ranks:[...ranks]};
    delete p.meter;
    if (id==="sample") {p.exp=2;p.ranks[0]=1100;}
    change(p,"style and EXP preset");
    styleInputs();
  };
  let styleRun;
  function addStyleRow(e) {
    const tr=testRow($("styleEvents"),e,{count:"Repeat count",amount:"Signed adjustment"},"style event",runStyle);
    const select=node("select"), box=tr.querySelector("[name=amount]");
    box.min=-10000;box.max=10000;box.step="any";
    select.setAttribute("aria-label","Style action");
    for (const [id,label] of Object.entries(Combat.styleActions)) select.add(new Option(label,id));
    select.value=e.action;
    tr.insertCell(0).append(select);
    tr.expect=e.expect;
    return tr;
  }
  function setStyle(c) {
    $("styleStart").value=c.points;
    $("styleEvents").replaceChildren();
    c.events.forEach(addStyleRow);
    runStyle();
  }
  function runStyle() {
    const body=$("styleEvents"), message=$("styleStatus"), timeline=$("styleTimeline");
    timeline.replaceChildren();
    styleRun=null;
    $("addStyle").disabled=body.rows.length>=64;
    try {
      const events=testInputs(body).map((values,i)=>{
        const tr=body.rows[i],action=tr.querySelector("select").value;
        tr.querySelector("button").disabled=body.rows.length===1;
        tr.querySelector("[name=amount]").disabled=action!=="adjust";
        return {...values,action,amount:action==="adjust" ? values.amount : null,expect:tr.expect};
      });
      const input=Combat.styleCase({points:$("styleStart").valueAsNumber,events});
      const original=Combat.runStyle(Combat.blank(),input), edited=Combat.runStyle(recipe,input);
      styleRun={input,original,edited};
      const checks=edited.steps.filter(s=>s.matches!==null).length;
      message.className=edited.failed.length ? "warn" : "accent";
      message.textContent=edited.failed.length ? "Failed style checks at events "+edited.failed.join(", ") :
        checks ? "Style checks passed · "+checks : "No style checks set.";
      for (const [i,s] of edited.steps.entries()) {
        const tr=timeline.insertRow(), event=tr.insertCell();
        event.append(node("strong",Combat.styleActions[s.action]),node("small","× "+s.count));
        if (s.matches===false) event.append(node("small","Failed","warn"));
        for (const r of [original.steps[i],s]) {
          const [points,rank,glow]=r.actual,cell=tr.insertCell(),track=node("div",undefined,"track"),fill=node("i");
          fill.style.width=points/100+"%";
          track.append(fill);
          cell.append(node("strong","Rank "+rank+(glow ? " · Glow" : "")),track,node("small",points+" pts"));
          for (const step of r.changes)
            cell.append(node("small","#"+step.repeat+" · Rank "+step.from+" → "+step.to+
              (step.before!==step.points ? " · "+step.before+" → "+step.points+" pts" : "")));
        }
      }
    } catch(e) {message.className="warn";message.textContent=e.message;}
    for (const id of ["saveStyle","saveStyleRun","pinStyle"]) $(id).disabled=!styleRun;
  }
  $("styleEvents").oninput=$("styleStart").oninput=runStyle;
  $("addStyle").onclick=()=>{
    const tr=addStyleRow({action:"adjust",count:1,amount:100,expect:null});
    runStyle();
    tr.querySelector("select").focus();
  };
  for (const id of ["pinStyle","clearStyle"]) $(id).onclick=()=>{
    for (const tr of $("styleEvents").rows)
      tr.expect=id==="pinStyle" ? styleRun.edited.steps[tr.sectionRowIndex].actual : null;
    runStyle();
  };
  $("saveStyle").onclick=()=>json("style.json",styleRun.input);
  $("saveStyleRun").onclick=()=>json("style-results.json",styleRun);
  input("openStyle","styleFile",async ([file])=>{
    if (file.size>524288) throw Error("Style test exceeds 512 KiB.");
    setStyle(Combat.styleCase(JSON.parse(await file.text())));
    status("Style test loaded. Recipe unchanged.");
  });
  let matches;
  function filtered() {
    const q=$("enemySearch").value.trim().toLowerCase(), room=$("enemyRoom").value;
    return Object.keys(actors).filter(k=>{
      const actor=actors[k];
      if (room && !matches.objects[actor.ids].rooms[room]) return false;
      if (/^[0-9]+$/.test(q)) return String(actor.ids)===q;
      return (k+" "+actor.ids+" "+actor.branches.flat().join(" ")).toLowerCase().includes(q);
    });
  }
  function spawnLinks(object,rooms=matches.objects[object].rooms) {
    const paths=Object.keys(rooms);
    const count=paths.reduce((sum,path)=>sum+rooms[path].length,0);
    if (!count) return node("small","No matching spawn rows in loaded rooms.");
    const detail=node("details");
    detail.append(node("summary",count+" spawn row"+(count===1?"":"s")+" in "+paths.length+" room"+(paths.length===1?"":"s")));
    detail.ontoggle=()=>{
      if (!detail.open || detail.childElementCount>1) return;
      const links=node("div",undefined,"actions");
      for (const path of paths) {
        const button=node("button",path+" · "+rooms[path].length);
        button.onclick=()=>{
          if (page==="objectPage" && pendingRow()) return status("Apply your pending row edits first.",true);
          $("archive").value=path;
          show("encounterPage","Object "+object);
          $("record").focus();
        };
        links.append(button);
      }
      detail.append(links);
    };
    return detail;
  }
  function withFiltered() {
    return [...new Set([...recipe.enemies,...filtered()])];
  }
  function showImpact(preview) {
    const dialog=$("impactPreview"), source=local, snapshot=recipe;
    const enemies=preview ? withFiltered() : recipe.enemies;
    const selected=Combat.enemyFiles({...recipe,enemies}), current=Combat.enemyFiles(recipe);
    const index=page==="reviewPage" ? Combat.enemySpawns(scenes,recipe) : matches;
    const report=Combat.enemyReport(index,selected);
    const {totalRooms,rooms,spawnRows,sharedIds,unmatched}=report.impact;
    const before=preview ? Combat.enemyReport(index,current).impact : report.impact;
    const previous=new Map(before.rooms.map(room=>[room.path,room.rows]));
    const added=selected.length-current.length;
    $("impactTitle").textContent=preview ? "Preview filtered scripts" : "Selected enemy scripts";
    const count=(n,unit)=>n+" "+unit+(n===1?"":"s");
    dialog.classList.toggle("review",!preview);
    $("impactStats").textContent=[count(selected.length,"script"),count(rooms.length,"matching room"),count(spawnRows,"spawn row")].join(" · ");
    $("impactDelta").hidden=!preview;
    $("impactDelta").textContent="+"+[count(added,"script"),count(rooms.length-before.rooms.length,"room"),
      count(spawnRows-before.spawnRows,"spawn row")].join(" · +");
    const coverage=$("impactCoverage");
    coverage.className=report.roomsScanned<totalRooms ? "warn" : "";
    coverage.textContent=report.roomsScanned+" of "+totalRooms+" rooms verified. Rows count once per object placement.";
    const filter=preview && $("enemyRoom").value;
    if (filter) {
      const outside=rooms.filter(r=>r.path!==filter && r.rows>(previous.get(r.path)||0));
      coverage.textContent+=" Additional matches outside "+filter+" in "+count(outside.length,"room")+".";
    }
    $("impactWarnings").hidden=!sharedIds.length && !unmatched.length;
    $("impactWarnings").open=false;
    $("impactWarningCount").textContent=count(sharedIds.length,"shared ID")+" · "+count(unmatched.length,"unmatched script");
    $("sharedIds").textContent=sharedIds.length ? "IDs with multiple possible files — "+sharedIds.join(", ") : "";
    $("unmatched").textContent=unmatched.length ? "No matching rows in verified rooms — "+unmatched.join(", ") : "";
    const body=$("impactRows");
    body.replaceChildren();
    for (const room of rooms) {
      const tr=body.insertRow(), delta=room.rows-(previous.get(room.path)||0);
      if (room.path===filter) tr.className="active";
      tr.insertCell().textContent=room.path;
      tr.insertCell().textContent=room.rows;
      const increase=tr.insertCell();
      increase.textContent=delta ? "+"+delta : "—";
      if (delta) increase.className="accent";
      tr.insertCell().textContent=room.objects.join(", ");
    }
    if (preview && enemies.length-recipe.enemies.length>added)
      $("impactDelta").textContent+=" · Also includes existing script edits.";
    $("applyImpact").hidden=enemies.length===recipe.enemies.length;
    $("applyImpact").onclick=()=>{
      dialog.close();
      if (source!==local || snapshot!==recipe) return status("Settings changed. Preview the scripts again.",true);
      change({...recipe,enemies},"enemy selection");
    };
    $("saveImpact").onclick=()=>json("KHDMC-enemy-report.json",report);
    dialog.showModal();
    body.closest(".list").scrollTop=0;
  }
  $("previewFiltered").onclick=()=>showImpact(true);
  $("reviewImpact").onclick=$("selectedImpact").onclick=()=>showImpact(false);
  $("closeImpact").onclick=()=>$("impactPreview").close();
  const paceLabels={RegularMin:"Regular minimum",RegularMax:"Regular maximum",
    HardFixed:"Harder time",HardMin:"Harder minimum",HardMax:"Harder maximum"};
  const actions=new Set();
  for (const actor of Object.values(actors))
    for (const [pc,action] of actor.branches) if (actor.pacing?.[pc]) actions.add(action || "routine");
  for (const action of [...actions].sort()) $("paceAction").add(new Option(action,action));
  $("paceAction").value="idle_time";
  $("exportPace").onclick=()=>exportSheet("pacing");
  $("importPace").onclick=()=>$("sheet").click();
  $("pacePreview").onclick=()=>{
    try {
      const result=Combat.scalePacing(recipe,filtered(),$("paceAction").value,$("paceSide").value,$("pacePercent").valueAsNumber);
      if (!result.changes.length) return status("Times unchanged after rounding.");
      previewChanges(result,"Action timing",result.matched+" matching checks. Changes apply wherever these files are used. Difficulty settings stay the same.");
    } catch(e) {status(e.message,true);}
  };
  function editTiming(path,id,action,update) {
    const dialog=$("timingDialog"), base=actors[path].pacing[id], snapshot=recipe;
    const match=e=>e[0]===path && e[1]===id;
    const current=Object.fromEntries(recipe.edits.filter(match).map(e=>[e[2],e[3]]));
    $("timingTitle").textContent=(action || "Routine")+" · PC "+id+" · "+path;
    $("timingMode").textContent=current.Harder!==undefined ? (current.Harder ? "Always harder" : "Always regular") :
      recipe.enemies.includes(path) ? "Harder on Standard and Less Than Nothing." : "Harder on Less Than Nothing only.";
    $("timingError").textContent="";
    const fields=$("timingFields");
    fields.replaceChildren();
    for (const [key,value] of Object.entries(base)) {
      const label=node("label",paceLabels[key]+" · original "+value), input=node("input");
      input.type="number";input.name=key;input.min=1;input.value=current[key] ?? value;
      label.append(input);
      fields.append(label);
    }
    fields.oninput=()=>{$("timingError").textContent="";};
    $("resetTiming").onclick=()=>{
      $("timingError").textContent="";
      for (const input of fields.querySelectorAll("input")) input.value=base[input.name];
    };
    $("cancelTiming").onclick=()=>dialog.close();
    $("applyTiming").onclick=()=>{
      if (snapshot!==recipe) return $("timingError").textContent="Settings changed. Reopen this action.";
      const edits=recipe.edits.filter(e=>!match(e) || e[2]==="Harder");
      for (const input of fields.querySelectorAll("input"))
        if (input.valueAsNumber!==base[input.name]) edits.push([path,id,input.name,input.valueAsNumber]);
      try {
        commit(Combat.validate({...recipe,edits}),"action timing at PC "+id);
        dialog.close();
        update();
        updateCount();
        status("Action timing applied. Save the recipe to keep your changes.");
      } catch(e) {$("timingError").textContent=e.message;}
    };
    dialog.showModal();
  }
  function scriptChecks(path) {
    const detail=node("details"), summary=node("summary"), branches=actors[path].branches;
    detail.append(summary);
    function update() {
      const count=recipe.edits.filter(e=>e[0]===path && Combat.isScript(...e)).length;
      summary.textContent=branches.length+" script checks"+(count ? " · "+count+" edit"+(count===1?"":"s") : "");
      summary.classList.toggle("accent",count>0);
    }
    update();
    for (const [pc,action,effect] of branches) {
      const id=String(pc), match=e=>e[0]===path && e[1]===id && e[2]==="Harder";
      const base=actors[path].pacing?.[id];
      const label=node("label","PC "+pc+" · "+(action || "Routine")+(base ? "" : " · "+effect)), select=node("select");
      select.add(new Option("Follow file setting",""));
      select.add(new Option("Always harder","1"));
      select.add(new Option("Always regular","0"));
      const current=()=>String(recipe.edits.find(match)?.[3] ?? "");
      select.value=current();
      select.onchange=()=>{
        const edits=recipe.edits.filter(e=>!match(e));
        if (select.value!=="") edits.push([path,id,"Harder",Number(select.value)]);
        try {
          commit(Combat.validate({...recipe,edits}),action+" at PC "+id);
          update();
          updateCount();
          status();
        } catch(e) {select.value=current();status(e.message,true);}
      };
      label.append(select);
      detail.append(label);
      if (base) {
        const group=node("div",undefined,"actions"), times=node("small");
        const showTimes=()=>{
          const t={...base};
          for (const [file,r,k,v] of recipe.edits) if (file===path && r===id) t[k]=v;
          times.textContent="Regular "+t.RegularMin+"–"+t.RegularMax+" · Harder "+(t.HardFixed ?? t.HardMin+"–"+t.HardMax);
          update();
        };
        showTimes();
        const button=node("button","Edit timing");
        button.onclick=()=>editTiming(path,id,action,showTimes);
        group.append(button,times);
        detail.append(group);
      }
    }
    return detail;
  }
  function listEnemies() {
    const items=filtered();
    $("previewFiltered").disabled=!matches.roomsScanned || !items.length;
    $("picked").textContent=recipe.enemies.length+" selected · "+items.length+" shown";
    $("roomInfo").textContent=matches.roomsScanned ?
      "Object IDs checked in "+matches.roomsScanned+" verified rooms, including applied edits. Expand the spawn counts to open matching rows." :
      "Choose a folder containing ard to match scripts to spawn rows.";
    $("enemies").replaceChildren();
    if (!items.length) $("enemies").append(node("p","No matching scripts. Change the room filter or search text."));
    for (const k of items) {
      const row=node("div",undefined,"item"), box=node("input"), label=node("label");
      box.type="checkbox";
      box.checked=recipe.enemies.includes(k);
      box.onchange=()=>{
        const enemies=box.checked ? [...recipe.enemies,k] : recipe.enemies.filter(x=>x!==k);
        commit({...recipe,enemies},"enemy selection");
        status();
        $("picked").textContent=recipe.enemies.length+" selected · "+items.length+" shown";
        updateCount();
      };
      label.append(box," "+k+" · ID "+actors[k].ids);
      const group=node("div");
      group.append(label,scriptChecks(k));
      if (scenes.get(k)?.size) {
        const hit=node("button","Hitboxes");
        hit.onclick=()=>goToHits(k);
        group.append(hit);
      }
      if (matches.roomsScanned) group.append(spawnLinks(actors[k].ids));
      row.append(group);
      $("enemies").append(row);
    }
  }
  $("enemySearch").oninput=$("enemyRoom").onchange=listEnemies;
  $("select").onclick=()=>change({...recipe,enemies:withFiltered()},"enemy selection");
  $("clear").onclick=()=>{
    const visible=new Set(filtered());
    change({...recipe,enemies:recipe.enemies.filter(k=>!visible.has(k))},"enemy selection");
  };
  for (const a of new Set(paths.map(k=>files[k][2]))) $("area").add(new Option(a,a));
  // Original equipment names identify the slot, even when a mod renames the item.
  const bladeNames={
    W_EX010:["Kingdom Key",41],
    W_EX010_10:["Oathkeeper",42],
    W_EX010_20:["Oblivion",43],
    W_EX010_30:["Star Seeker",480],
    W_EX010_40:["Hidden Dragon",481],
    W_EX010_50:["Hero's Crest",484],
    W_EX010_60:["Monochrome",485],
    W_EX010_70:["Follow the Wind",486],
    W_EX010_80:["Circle of Life",487],
    W_EX010_90:["Photon Debugger",488],
    W_EX010_A0:["Gull Wing",489],
    W_EX010_B0:["Rumbling Rose",490],
    W_EX010_C0:["Guardian Soul",491],
    W_EX010_D0:["Wishing Lamp",492],
    W_EX010_E0:["Decisive Pumpkin",493],
    W_EX010_F0:["Sleeping Lion",494],
    W_EX010_G0:["Sweet Memories",495],
    W_EX010_H0:["Mysterious Abyss",496],
    W_EX010_J0:["Fatal Crest",497],
    W_EX010_K0:["Bond of Flame",498],
    W_EX010_M0:["Fenrir",499],
    W_EX010_N0:["Ultima Weapon",500],
    W_EX010_P0:["Two Become One",543],
    W_EX010_R0:["Winner's Proof",544],
  };
  const bladeItems=new Map(Object.values(bladeNames).map(([name,id])=>["item/"+id,name]));
  const bladeLabel=key=>bladeNames[key] ? bladeNames[key][0]+" · "+key : key;
  for (const slot of Combat.keyblades) $("bladeSlot").add(new Option(bladeLabel(slot),slot));
  $("bladeSlot").onchange=()=>{$("bladeTarget").replaceChildren();listBlades();};
  $("bladeMode").onchange=listBlades;
  $("bladeReview").onclick=()=>show("reviewPage");
  function linkStats(slot) {
    const path="obj/"+slot+".mdlx";
    $("bladeHits").hidden=!scenes.get(path)?.size;
    $("bladeHits").onclick=()=>goToHits(path);
    const item=bladeNames[slot], button=$("bladeStatsLink");
    button.hidden=!item;
    if (!item) return;
    const stat=systemIndex().links.get("item/"+item[1])?.find(id=>id.startsWith("stat/"));
    button.disabled=!stat;
    button.textContent=stat ? "Edit "+item[0]+" stats" : "Choose a folder with 03system.bin to edit "+item[0]+" stats";
    button.onclick=()=>goToSystem(stat);
  }
  function previewBlade() {
    const look=$("bladeSlot").value, slot=$("bladeTarget").value;
    linkStats(slot);
    const result=Combat.assignKeyblade(recipe,look,slot);
    const missing=result.inputs.filter(path=>local.get(path)?.size!==files[path][0]);
    const notes=[result.outputs.length+" output files."];
    if (missing.length) notes.push("Build needs "+missing.length+" missing or incompatible files including "+missing[0]+".");
    if (result.untouched.length) notes.push("Check HD textures in game. "+result.untouched.length+" existing texture paths stay in place.");
    if (!result.changes.length) notes.push("Already assigned.");
    $("bladeHint").textContent=notes.join(" ");
    $("bladeHint").className=missing.length || result.untouched.length ? "warn" : "";
    $("bladeAssign").disabled=!result.changes.length;
    $("bladeAssign").onclick=()=>previewChanges(result,"Keyblade assignment",notes.join(" "));
    $("bladePaths").replaceChildren(...result.outputs.map(path=>node("div",path)));
  }
  $("bladeTarget").onchange=previewBlade;
  async function showTexture(path,button) {
    if (button.nextElementSibling) {
      button.nextElementSibling.remove();
      button.textContent="Preview texture";
      return;
    }
    try {
      button.disabled=true;
      const view=await Combat.source(reader(local),path);
      const height=view.getUint32(12,true), width=view.getUint32(16,true);
      // Catalogued weapon textures use uncompressed 32-bit BGRA.
      if (view.getUint32(0,true)!==0x20534444 || view.getUint32(88,true)!==32 ||
          view.getUint32(92,true)!==0xff0000 || 128+width*height*4!==view.byteLength)
        throw Error("Unsupported texture layout.");
      const pixels=new Uint8ClampedArray(view.buffer,128);
      for (let i=0;i<pixels.length;i+=4) {
        const blue=pixels[i];
        pixels[i]=pixels[i+2];
        pixels[i+2]=blue;
      }
      const canvas=node("canvas");
      canvas.width=width;
      canvas.height=height;
      canvas.setAttribute("aria-label",path+" · "+width+" × "+height);
      canvas.getContext("2d").putImageData(new ImageData(pixels,width,height),0,0);
      button.after(canvas);
      button.textContent="Hide texture";
    } catch(e) {status(e.message,true);}
    finally {button.disabled=false;}
  }
  function listBlades() {
    const slot=$("bladeSlot").value, mode=$("bladeMode").value;
    const report=Combat.keybladeIndex(slot,mode), body=$("bladeFiles"), total=report.entries.length;
    body.replaceChildren();
    $("bladeSetup").hidden=mode!=="modified" || !total;
    if ($("bladeSetup").hidden) linkStats(slot);
    else {
      const target=$("bladeTarget");
      if (!target.length) {
        if (slot==="all") target.add(new Option("All 18 original slots","all"));
        else for (const key of Combat.keyblades)
          target.add(new Option(bladeLabel(key)+(key===slot ? " · Original slot" : ""),key,false,key===slot));
      }
      previewBlade();
    }
    let available=0;
    for (const {path,bytes} of report.entries) {
      const file=local.get(path), ready=file?.size===bytes;
      if (ready) available++;
      const row=node("div",path,"item");
      row.append(node("small",bytes.toLocaleString("en-US")+" bytes · "+(ready ? "Size matches" : file ? "Different size" : "Missing")));
      if (ready && path.endsWith(".dds")) {
        const button=node("button","Preview texture");
        button.onclick=()=>showTexture(path,button);
        row.append(button);
      }
      body.append(row);
    }
    body.scrollTop=0;
    $("bladeStats").textContent=total ? report.models+" models · "+available+" of "+total+" files present at expected size · "+
      (report.bytes/1048576).toFixed(1)+" MiB" : "No replacement model in this slot.";
    $("bladeList").disabled=!total;
    $("bladeList").onclick=()=>json("Keyblades-"+slot+"-"+mode+".json",report);
    $("bladeExport").disabled=!total || available!==total;
  }
  $("bladeExport").onclick=async ()=>{
    const source=local, slot=$("bladeSlot").value, mode=$("bladeMode").value;
    try {
      $("bladeExport").disabled=true;
      status("Checking Keyblade files…");
      const pack=await Combat.keybladePack(reader(source),slot,mode);
      if (source!==local || slot!==$("bladeSlot").value || mode!==$("bladeMode").value)
        throw Error("Selection changed. Export again.");
      download("Keyblades-"+slot+"-"+mode+".zip",Combat.zip(pack));
      status("Exported "+pack.size+" verified files.");
    } catch(e) {status(e.message,true);}
    finally {listBlades();}
  };
  function inventory() {
    const q=$("fileSearch").value.trim().toLowerCase(), area=$("area").value, state=$("state").value;
    const targets=new Set(Combat.targets(recipe));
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
    const update=p=>{change({...recipe,...p},"edit removal");styleInputs();};
    if (recipe.exp!==1) item("Enemy EXP",recipe.exp+"×",()=>update({exp:1}));
    if (recipe.glow!==5500) item("Glow above",recipe.glow,()=>update({glow:5500}));
    recipe.ranks.forEach((v,i)=>{
      if (v!==ranks[i]) item("Rank "+(i+1)+" → "+(i+2),v,()=>update({ranks:recipe.ranks.map((x,j)=>i===j?ranks[i]:x)}));
    });
    for (const [key,value] of Object.entries(recipe.meter || {})) {
      item("Style · "+meterLabels[key],Combat.meterDefaults[key]+" → "+value,()=>{
        const next=structuredClone(recipe);
        delete next.meter[key];
        if (!Object.keys(next.meter).length) delete next.meter;
        if (change(next,"style removal")) styleInputs();
      });
    }
    for (const [slot,look] of Object.entries(recipe.blades || {})) {
      item("Keyblade · "+bladeLabel(slot),bladeLabel(look),()=>{
        const next={...recipe,blades:{...recipe.blades}};
        delete next.blades[slot];
        if (!Object.keys(next.blades).length) delete next.blades;
        change(next,"Keyblade removal");
      });
    }
    recipe.edits.forEach(([n,r,k,v],i)=>{
      const remove=()=>update({edits:recipe.edits.filter((_,j)=>i!==j)});
      if (Combat.isScript(n,r)) {
        const [,action]=actors[n].branches.find(([pc])=>String(pc)===r);
        const label=n+" · "+(action || "Routine")+" · PC "+r;
        if (k==="Harder") return item(label,v ? "Always harder" : "Always regular",remove);
        return item(label+" · "+paceLabels[k],actors[n].pacing[r][k]+" → "+v,remove);
      }
      const row=scenes.get(n)?.get(r);
      const before=row ? row.field(k) : base[n].field(r,k);
      const after=row ? row.field(k,v,true) : edited[n].field(r,k);
      item(n+" / "+r+" · "+k,before+" → "+after,remove);
    });
    for (const k of recipe.enemies) item(k,"Standard + LTN",()=>update({enemies:recipe.enemies.filter(x=>x!==k)}));
  }
  $("reset").onclick=()=>{
    if (confirm("Discard all recipe changes?")) {change(Combat.blank(),"recipe reset");styleInputs();}
  };
  fields();
  styleInputs();
  show("battlePage");
})();
