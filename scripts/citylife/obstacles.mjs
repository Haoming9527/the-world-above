// Freeze permanent obstacles from the actual loaded edition. A live
// player, a passing resident or an opening door is handled at run time.
import {launch} from '../../tests/browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
const folder=process.argv[2]||'../private/commute';
const {browser,page,errors}=await launch({width:640,height:380,touch:true,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=0'});
try{
  await mkdir(folder,{recursive:true});
  const bytes=await page.evaluate(()=>{
    const items=app.barriers.items;
    const raw=new Float32Array(items.length*8);
    let cursor=0;
    for(const p of items){
      if(p.active)continue;
      const {x,z,a=0,b=0,c=1,s=0,r=0,low,high}=p;
      if(high< -1.49||low>app.land.height(x,z)+19)continue;
      raw[cursor++]=x;raw[cursor++]=z;raw[cursor++]=a||-r;raw[cursor++]=b;
      raw[cursor++]=c;raw[cursor++]=s;raw[cursor++]=low;raw[cursor++]=high;
    }
    const stream=new Uint8Array(raw.buffer,0,cursor*4);
    let text='';
    for(let i=0;i<stream.length;i+=49152)text+=btoa(String.fromCharCode(...stream.subarray(i,i+49152)));
    return text;
  });
  if(errors.length)throw Error(errors.join('\n'));
  const data=Buffer.from(bytes,'base64');
  console.log('Obstacles',data.byteLength/32);
  await writeFile(folder+'/bounds.bin',data);
}finally{await browser.close()}

