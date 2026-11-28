import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
process.env.TMPDIR='/home/user/repo/.tmpwork';
const frames=process.argv[2].split(',');
const serveUrl=await bundle({entryPoint:path.resolve('src/index.ts')});
const comp=await selectComposition({serveUrl,id:'Main'});
for (const spec of frames){
  try{ const [name,f]=spec.split(':');
    await renderStill({composition:comp,serveUrl,output:`out/cu2/${name}.png`,frame:Number(f),scale:0.5,imageFormat:'png',chromiumOptions:{gl:'swangle'}});
    console.log('ok',name,f);
  }catch(e){console.log('ERR',spec,String(e).slice(0,200));}
}
