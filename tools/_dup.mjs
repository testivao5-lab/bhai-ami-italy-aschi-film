import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const b=await esbuild.build({entryPoints:['src/shots.tsx'],bundle:true,format:'esm',write:false,jsx:'automatic',loader:{'.json':'json'},logLevel:'silent',external:['react','react-dom']});
fs.writeFileSync('.tmpwork/dup.mjs', b.outputFiles[0].text);
const {SHOTS}=await import(path.resolve('.tmpwork/dup.mjs'));
const tl=JSON.parse(fs.readFileSync('src/data/timeline.json','utf8'));
let n=0;
for (const s of tl.shots){
  (SHOTS[s.id]||[]).forEach((g,i)=>{
    const who=(g.actors||[]).map(a=>a.who);
    const dup=who.filter((w,j)=>who.indexOf(w)!==j);
    if (dup.length){
      n++;
      console.log(`${s.id} seg${i} line=[${s.speaker||'narr'}] duplicate actors: ${JSON.stringify(who)}`);
    }
  });
}
console.log('segments containing the same character twice:', n);
