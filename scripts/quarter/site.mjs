// Export the live accessible court at eye level, including planters and real
// curb pillars. This drives the off-line survey of pedestrian desire lines.
import {launch} from '../../tests/browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
const dir=process.argv[2]||'../private/quarter/crossings';
const {browser,page,errors}=await launch({width:684,height:396,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=0&compact=1'});
try{
  await mkdir(dir,{recursive:true});
  const report=await page.evaluate(()=>{
    const {barriers,district,ward,crowd,land}=app;
    const world=barriers.items.filter(q=>!q.active||q.active());
    const physical=world.filter(q=>q.low<=12&&q.high>=-1&&q.x>-285&&q.x<410&&q.z> -439&&q.z<218);
    const fixed=physical.map(({x,z,a,b,c,s,low,high,r})=>({x,z,a,b,c,s,low,high,r}));
    const sites=district.set.benches.map(({f,site})=>[site.id,site.kind,...f.intrinsic(0,0,0).toArray(),f.a]);
    const people=crowd.staff.map(({id,s,h,z,seat})=>[id,s,h,z,seat]);
    return {count:world.length,fixed,sites,people,walks:app.northBank.walks,survey:land.survey.quay.bermCount,
      trees:district.set.trees,deck:ward.access.spaces.length};
  });
  await writeFile(dir+'/plan.json',JSON.stringify(report));
  if(errors.length)throw Error(errors.join('\n'));
  console.log('obstacles',report.count,report.fixed.length,'decks',report.deck,'soil',report.survey);
}finally{await browser.close()}

