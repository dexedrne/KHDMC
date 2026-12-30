"use strict";
// Bake the compatible attack clips for the catalogued 229-bone rig.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {execFileSync}=require("node:child_process");
const Combat=require("./combat.js")(require("./catalog.js"));

async function bake([root,apps,output,blade="obj/W_EX010_30.mdlx",...extra]) {
  if (!Combat.isBladeModel(blade) || !root || !apps || !output || path.basename(output)!=="P_EX100.skrp" || extra.length)
    throw Error("Usage: node bake-combo.js <mod folder> <OpenKH Apps folder> <new path to P_EX100.skrp> [obj/W_EX010_30.mdlx]");
  if (fs.existsSync(output)) throw Error("Choose a new output path. Existing pose left intact.");
  const library=path.resolve(apps);
  if (!fs.existsSync(path.join(library,"OpenKh.Kh2.dll"))) throw Error("Choose the Apps folder containing OpenKh.Kh2.dll.");
  const inputs={MODEL:Combat.chainModel,MSET:Combat.chainMotion,KB_MDLX:blade,KB_MSET:Combat.chainWeapon};
  const env=Object.fromEntries(Object.entries(process.env).filter(([name])=>!/^SORABAKE_/i.test(name)));
  env.SORABAKE_KH2=path.resolve(root);
  env.SORABAKE_KB_JOINT="172";
  for (const [key,file] of Object.entries(inputs)) {
    const input=path.resolve(root,file);
    const view=await Combat.source(()=>fs.statSync(input).size===Combat.data.files[file][0] && fs.readFileSync(input),file);
    if (key==="KB_MDLX" && Combat.encounter(file,view).bones!==12) throw Error("Choose a 12-bone blade.");
    env["SORABAKE_"+key]=input;
  }
  const src=fs.existsSync(path.join(__dirname,"sorabake")) ? path.join(__dirname,"sorabake") :
    path.resolve(__dirname,"../../../builder/sorabuild/cs/sorabake");
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),"khdmc-"));
  try {
    for (const name of ["sorabake.csproj","Program.cs"]) fs.copyFileSync(path.join(src,name),path.join(cwd,name));
    const dotnet=args=>execFileSync("dotnet",args,{cwd,env,stdio:"inherit"});
    dotnet(["build","sorabake.csproj","-c","Release","-o","bin-out","-p:OpenKhDir="+library]);
    const slots=[604,608,612,616,620,676,692,724,728,732,736,784];
    dotnet(["bin-out/sorabake.dll","pose","combo.skrp",...slots.map(String)]);
    const data=fs.readFileSync(path.join(cwd,"combo.skrp"));
    if (data.toString("ascii",0,4)!=="SKRP" || data.readUInt32LE(4)!==1 || data.readUInt32LE(12)!==241 ||
        data.readUInt32LE(8)!==slots.length || slots.some((slot,i)=>data.readUInt16LE(16+i*8)!==slot))
      throw Error("Unexpected pose output. Check the body, weapon and motion files.");
    fs.writeFileSync(output,data,{flag:"wx"});
    console.log("Local combo pose written to",output);
  } finally {
    fs.rmSync(cwd,{recursive:true,force:true});
  }
}
bake(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
