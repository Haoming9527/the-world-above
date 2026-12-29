import {mkdir,writeFile} from 'node:fs/promises';
import {launch,capture} from '../../tests/browser.mjs';

const dir=process.argv[2]||'../private/stairs/run';
const phone=process.env.PHONE==='1';
const width=Number(process.env.WIDTH)||(phone?420:1440),height=Number(process.env.HEIGHT)||(phone?862:844);
const tier=Number(process.env.TIER??(phone?0:2));
const url=(process.env.SITE||'http://127.0.0.1:5178/')+'?freeze&adaptive=0&q='+tier;
await mkdir(dir,{recursive:true});
const {browser,page,errors}=await launch({width,height,touch:phone,dpr:phone?1.5:1,url:null});
try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText.includes('Unable'),null,{timeout:90000});
  const routes=await page.evaluate(async()=>{
    const {exercise}=await import('/scripts/stairs/traverse.js');
    return exercise(app);
  });
  console.log('Walking',routes);
  const shots=await page.evaluate(async()=>{
    if(!window.app)throw Error(document.getElementById('curtain')?.innerText);
    const {plan,axis}=await import('/src/stations/stairs/plan.js');
    const st=app.stations.get('rim-tamarind');
    const make=(s,e,u,pitch=0,rev=false,yaw=0,rel=0)=>{
      const p=plan(st,s,e);
      return {pose:[[p.coord(u),p.walk(u),st.z-s*axis+rel],(rev?1:-1)*e*Math.PI*.5+yaw,pitch]};
    };
    const param={time:{hour:8.1,snap:true,meter:true}};
    const shots={
      first:{pose:[[-18,.119,-37.28],Math.PI/2,.204],...param},
      saddle:{...make(-1,-1,30.1,-.82,false,.46,.46),...param},
      clasp:{...make(1,1,27.754,-.536,false,-.341,.548),...param},
      tree:{pose:[[39.453,.119,-61.984],2.754,-.328],...param},
      garden:{pose:[[-28.12,.119,-62.169],2.203,-.114],time:{hour:15.03,snap:true,meter:true}},
      post:{...make(1,1,26.414,-.147,false,-.181,1.443),...param},
      store:{pose:[[41.26,.119,-57.01],.756,-.159],...param},
      foot:{...make(-1,-1,25.8,.144),...param},
      climb:{...make(-1,-1,36.2,-.033),...param},
      steps:{...make(-1,-1,36.32,-.83),...param},
      landing:{...make(-1,-1,50,.098),...param},
      quay:{...make(-1,-1,53.33,-.314,true),...param},
      reverse:{...make(1,1,42.35,-.311,true),time:{hour:10.4,snap:true,meter:true}},
      exit:{pose:[[57.387,10.1,-54.41],0,-.155],...param},
      canal:{pose:[[26,.119,-60.19],-Math.PI/2,.18],...param},
      rear:{pose:[[42,.119,-66.25],-2.78,.363],...param},
      wide:{pose:[[-37,7.092,-16],.08,-.145],...param},
      market:{pose:[[46,10.091,-70],3.109,-.25],time:{hour:16.45,snap:true,meter:true}},
      night:{...make(1,-1,27.338,.152),time:{hour:21.6,snap:true,meter:true}}
    };
    return shots;
  });
  const summary=await page.evaluate(()=>{
    const {detail}=app.stations.get('rim-tamarind');
    return {count:detail.K.count,parts:detail.K.parts.length,
      draws:detail.K.parts.map(({mesh,level})=>[mesh.name,level,mesh.geometry.index?.count*mesh.count/3])};
  });
  console.log('Installed',summary.count,'parts in',summary.parts,'streams');
  const subset=process.env.CAPTURES?.split(',')||Object.keys(shots);
  const frames={};
  for(const key of subset){
    if(!shots[key])continue;
    frames[key]=await capture(page,dir+'/'+key+'.png',shots[key]);
    console.log(key,frames[key].calls,frames[key].tris);
  }
  await writeFile(dir+'/summary.json',JSON.stringify({summary,routes,frames,errors},null,2));
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'));
