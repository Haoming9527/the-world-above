import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.argv[2]||'../private/quarter/plan';
await mkdir(dir,{recursive:true});
const {browser,page,errors}=await launch({url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=0',touch:true,width:412,height:866,debug:true});
try{
  const data=await page.evaluate(()=>{
    const {barriers,world,ward,user,land}=app;
    const first=barriers.items.filter(o=>o.x>=-255&&o.x<=189&&o.z>=-161&&o.z<=180&&o.low<8)
      .map(({x,z,a,b,r,c,s,low,high,active})=>({x,z,a,b,r,c,s,low,high,on:active?.()??true}));
    const decks=ward.access.spaces.filter(o=>o.a<196&&o.b>-249&&o.d>-160&&o.c<180)
      .map(({a,b,c,d,title,priority})=>({a,b,c,d,title,priority}));
    const survey=[];
    for(let z=-159;z<=181;z++){
      const row=[];
      for(let s=-250;s<=195;s++){
        const f=land.height(s,z);
        const w=ward.access.floor(s,z,.18,true);
        row.push([Math.round(f*1000),w?Math.round(w.h*1000):null]);
      }
      survey.push(row);
    }
    return {first,decks,survey};
  });
  await writeFile(dir+'/layout.json',JSON.stringify(data));
  console.log(data.first.length,data.decks.length,errors);
}finally{await browser.close()}
