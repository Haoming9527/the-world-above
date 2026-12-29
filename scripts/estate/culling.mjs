// Compare the exact same city view with the visitor and unrestricted
// probe cameras. A retained packet must outlive a small translation and
// roll, and never clip the next probe or directional shadow render.
import {parseArgs} from 'node:util';
import {writeFile} from 'node:fs/promises';
import {launch} from '../../tests/browser.mjs';
import {estateRoutes} from './routes.mjs';
const {values:q}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},q:{type:'string',default:'2'},
  override:{type:'string'},report:{type:'string'}
}});
const {browser,page,errors}=await launch({url:null,width:1280,height:720});
try{
  await estateRoutes(page,q);
  const url=new URL('/scripts/estate/test.html?roads&trees&q='+q.q,q.base);
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.block,null,{timeout:120000});
  const result=await page.evaluate(async()=>{
    const {city,renderer,camera,stats}=block;
    const {C,rng,toXYZ,upAt}=await import('/src/base/space.js');
    const random=rng(437627),w=736,h=414;
    const target=block.target(w,h),before=renderer.getRenderTarget();
    const alt=camera.clone();
    const {screenPass}=await import('/src/view/film.js');
    const packed=block.target(w,h);
    const depth=screenPass({map:{value:target.depthTexture}},`
      uniform highp sampler2D map;
      void main(){
        uint raw=floatBitsToUint(texelFetch(map,ivec2(gl_FragCoord.xy),0).r);
        gl_FragColor=vec4(uvec4(raw,raw>>8,raw>>16,raw>>24)&255u)/255.;
      }
    `);
    const clippedZ=new Uint32Array(w*h),wholeZ=new Uint32Array(w*h);
    const first=new Uint8Array(w*h*4),second=new Uint8Array(first.length);
    const total={shots:0,pixels:0,changed:0,depth:0,max:0,visible:0,reference:0,draws:0,referenceDraws:0,reused:0};
    const records={};
    function draw(view,bytes,bits){
      renderer.setRenderTarget(target);
      renderer.info.reset();
      renderer.setClearColor(0x000000);
      renderer.clear();
      renderer.render(city.group,view);
      const {calls,triangles}=renderer.info.render;
      renderer.readRenderTargetPixels(target,0,0,w,h,bytes);
      depth.draw(renderer,packed);
      renderer.readRenderTargetPixels(packed,0,0,w,h,new Uint8Array(bits.buffer));
      return {calls,triangles};
    }
    function inspect(name){
      camera.updateMatrixWorld();alt.copy(camera);alt.updateMatrixWorld();
      const a=draw(camera,first,clippedZ),b=draw(alt,second,wholeZ);
      let max=0,changed=0,solid=0,difference=0,depthValues=0;
      for(let i=0;i<first.length;i+=4){
        const m=Math.max(Math.abs(first[i]-second[i]),Math.abs(first[i+1]-second[i+1]),Math.abs(first[i+2]-second[i+2]));
        if(m>2)changed++;
        if(wholeZ[i>>2]!==clippedZ[i>>2])difference++;
        if(wholeZ[i>>2]>0)depthValues++;
        if(m>max)max=m;
        if(second[i]||second[i+1]||second[i+2])solid++;
      }
      total.shots++;total.pixels+=w*h;total.depth+=difference;
      total.changed+=changed;total.max=Math.max(total.max,max);
      total.visible+=a.triangles;total.reference+=b.triangles;
      total.draws+=a.calls;total.referenceDraws+=b.calls;
      records[name]={changed,max,solid,difference,depthValues,a,b};
    }
    for(const name of ['dawn','upper','spire','tower','door','shop','gable','grove','night','flight','delta','city']){
      block.draw(name);
      inspect(name);
      const prev=city.pool.stats.uploads;
      camera.translateX(7.846);camera.rotateY(.06005);
      city.update(camera);inspect(name+'Reuse');
      if(prev===city.pool.stats.uploads)total.reused++;
      camera.rotateY(Math.PI);city.update(camera);inspect(name+'Reverse');
    }
    for(let i=0;i<19;i++){
      const s=random(-.5*C,.5*C),z=random(-8056,8056);
      const level=i<8?random(370,2149):block.survey.height(s,z)+random(3,116);
      camera.fov=random(42,86);camera.updateProjectionMatrix();
      toXYZ(s,level,z,camera.position);
      upAt(s,camera.up);
      camera.lookAt(toXYZ(s+random(-1755,1660),level+random(-899,1934),z+random(-2708,2622)));
      camera.updateMatrixWorld();city.update(camera);
      inspect('Orbit'+i);
    }
    renderer.setRenderTarget(before);target.dispose();packed.dispose();depth.mat.dispose();
    return {quality:stats.quality,total,records,details:city.pool.stats,glError:renderer.getContext().getError()};
  });
  if(q.report)await writeFile(q.report,JSON.stringify(result,null,2));
  console.log(result.total,result.details);
  if(result.glError||errors.length)throw Error('GL '+result.glError+' '+errors.join(', '));
  if(result.total.changed>result.total.pixels*.00001||result.total.depth||result.total.reused<10)
    throw Error('Unexpected culling divergence');
}finally{await browser.close()}

