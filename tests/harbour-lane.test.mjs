import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,Scene,ShaderLib,Texture} from 'three';
import {createFieldSurfaces} from '../src/fieldmats/index.js';
import {promenade} from '../src/harbour/concourse.js';
import {laneFinish} from '../src/harbour/lane.js';
import {ribbons} from '../src/quay/plinth.js';
import {civicLight} from '../src/light/civic.js';
import {COURT} from '../src/quay/address.js';
import {R} from '../src/base/space.js';
import {channelRuns,channelFall} from '../src/harbour/channel.js';

test('the cycle lane keeps its cut dimensions, shared scans and civic light after batching',()=>{
  const field=createFieldSurfaces({load:()=>new Texture()});
  const m={limestone:field('limestone'),brick:field('brick'),paving:field('paving'),cinder:{map:new Texture()}};
  const scene=new Scene(),renderer={capabilities:{maxTextures:8}};
  const light=civicLight(scene,{uniforms:{}},{uniforms:{}},renderer,null,1);
  const paths=[];
  const p=ribbons({scene,quay:{light}},{rect(...args){paths.push(args)}});
  promenade(p,m);
  p.commit();
  assert.deepEqual(paths,[[-190,110.001,-132,-118,COURT,'Tamarind Quay','concrete',0]]);
  const lanes=p.root.children.filter(mesh=>mesh.material.userData.cycleLane);
  assert.equal(lanes.length,2);
  for(const {geometry,material} of lanes){
    assert.ok(material.userData.pavingYard);
    const source=material.map===m.brick.map?m.brick:m.limestone;
    for(const name of ['map','roughnessMap','normalMap'])assert.equal(material[name],source[name]);
    assert.ok(!source.userData.cycleLane);
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uFines.value,m.cinder.map);
    assert.equal(shader.uniforms.uMews,light.u.uMews);
    const {uv,position}=geometry.attributes;
    for(let i=0;i<position.count;i++){
      const z=position.getZ(i),reach=uv.getY(i)-z;
      assert.ok(z>=-128.845&&z<=-123.905);
      assert.ok(reach>=.0349&&uv.getX(i)>=0&&uv.getX(i)<=reach+.00002);
      const height=R-Math.hypot(position.getX(i),R-position.getY(i));
      if(z<=-124.189||z>=-123.907)assert.ok(Math.abs(height-COURT)<.00001);
      else{
        assert.equal(source,m.limestone);
        assert.ok(height<=COURT+.00001&&height>=COURT-.00341);
      }
    }
  }
});

test('drain shoulders share the outer paving vertices and fall to the channel seat through each seal',()=>{
  const field=createFieldSurfaces({load:()=>new Texture()});
  const m={limestone:field('limestone'),brick:field('brick'),paving:field('paving')};
  const sections=[];
  promenade({rect(...args){sections.push(args)},access:{rect(){}}},m);
  const drains=sections.filter(([,a,b,c,d])=>c===-124.19&&d===-123.906);
  assert.ok(drains.length>0);
  for(const [mat,a,b,c,d,y,{profile,step}] of drains){
    assert.equal(mat.map,m.limestone.map);
    assert.equal(y,COURT);
    // All neighbouring courses meet at the same stations, including
    // where a grate ends between two construction joints.
    const neighbours=sections.filter(([,x0,x1])=>x0===a&&x1===b);
    assert.equal(neighbours.length,10);
    const n=Math.ceil((b-a)/step);
    for(const [,,,,,,adjacent] of neighbours){
      const positions=adjacent.profile?.x??Array.from({length:n+1},(_,i)=>(b-a)*(i/n));
      assert.deepEqual(positions,profile.x);
    }
    for(const cut of channelRuns.flat()){
      if(cut>a&&cut<b)assert.ok(profile.x.some(x=>Math.abs(x+a-cut)<.00001));
    }
    const cuts=profile.z;
    assert.equal(cuts[0],0);
    assert.equal(cuts.at(-1),d-c);
    assert.ok(cuts.every((z,i)=>!i||z>cuts[i-1]));
    for(const x of profile.x){
      const heights=cuts.map(z=>profile.relief(x,z));
      assert.ok(Math.abs(heights[0])+Math.abs(heights.at(-1))<1.e-10);
      const toe=cuts.findIndex(z=>z===.098);
      assert.ok(toe>=1&&Math.abs(cuts[toe+1]-cuts[toe]-.088)<1.e-9);
      assert.ok(Math.abs(heights[toe]+channelFall(a+x))<1.e-9);
      assert.ok(heights.every((h,i)=>Math.abs(h-heights.at(-i-1))<1.e-9));
    }
  }
  for(const [first,last] of channelRuns){
    assert.equal(channelFall(first),0);
    assert.equal(channelFall(last),0);
    assert.equal(channelFall((first+last)/2),.0034);
  }
  for(const x of [-120,-38,0,30,81])assert.equal(channelFall(x),0);
  field.dispose();
});

test('sand and chipped clay reuse the survey coordinates, gradients and aggregate budget',()=>{
  const field=createFieldSurfaces({load:()=>new Texture()});
  const grit=new Texture();
  for(const fired of [false,true]){
    const material=laneFinish(field(fired?'brick':'limestone'),grit,fired).clone();
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.deepEqual(Object.keys(shader.uniforms),['uFines']);
    const fragment=shader.fragmentShader;
    // One colour, roughness and slope sample. Clay adds parallax and
    // only a resolved joint in the full scan needs the sunward tap.
    assert.equal(fragment.match(/texture2D\(uFines,/g)?.length,2);
    assert.equal(fragment.match(/textureGrad\(map,laneUV,laneDx,laneDy\)/g)?.length,fired?2:1);
    assert.ok(fragment.includes('textureGrad(roughnessMap,laneUV,laneDx,laneDy)'));
    const registered=fired?'laneUV-vec2(0.,1./1024.)':'laneUV';
    assert.ok(fragment.includes('textureGrad(normalMap,'+registered+',laneDx,laneDy)'));
    if(fired){
      assert.equal(fragment.match(/textureGrad\(map,/g)?.length,3);
      assert.match(fragment,/textureSize\(map,0\)\.x>1024.*joint>.*closeLane>/);
      assert.match(fragment,/textureGrad\(map,laneUV\+reach,laneDx,laneDy\)/);
      // The eye, receiver and blocker must agree on the bed height.
      // Only a lip above the sunward ray can shade the direct lobes.
      assert.match(fragment,/lipWeight=endCap\*.*extent/);
      assert.match(fragment,/bed=bedFraction\(textureGrad\(map,.*\.r,lipWeight\)/);
      assert.match(fragment,/joint=bedFraction\(scan\.r,lipWeight\)/);
      assert.match(fragment,/occluder=bedFraction\(lip,lipWeight\)/);
      const probe=fragment.split('vec3 sun=')[1].split('#endif')[0];
      assert.match(probe,/directionalLights\[0\]\.direction\*tbn/);
      assert.match(probe,/reach=.*sun\.xy.*rise.*sun\.z/);
      assert.match(probe,/smoothstep\(0\.,blur,raking\*\(joint-occluder\)-rise\)/);
      assert.match(probe,/side=max\(0\.,sign\(eyeXZ\.x\)\*sun\.x\)/);
      assert.match(probe,/light\*=.*wall\*joint.*side/);
      assert.match(probe,/directDiffuse\*=light/);
      assert.match(probe,/directSpecular\*=light/);
      assert.doesNotMatch(probe,/indirect|diffuseColor/);
      const seed=fragment.slice(fragment.indexOf('vec2 brick='),fragment.indexOf('laneUV+='));
      assert.match(seed,/15\.\*laneUV\.x/);
      assert.match(seed,/floor\(brick\.xyx\)/);
      assert.doesNotMatch(seed,/vViewPosition|gl_FragCoord|closeLane/);
      // A bed edge runs along U. Its measured slope is in red, so
      // it must face V under the sun instead of lighting the ends.
      assert.match(fragment,/mapN\.xy=vec2\(-mapN\.y,mapN\.x\)/);
      assert.match(fragment,/mapN\.xy \*= normalScale.*filled/);
    }else assert.doesNotMatch(fragment,/\bbrick\b|\bfilled\b|bedFraction/);
    material.dispose();
  }
  grit.dispose();
  field.dispose();
});

test('the fine bicycle shadow follows the displaced clay and leaves the kerb alone',()=>{
  const field=createFieldSurfaces({load:()=>new Texture()});
  const grit=new Texture(),scene=new Scene(),renderer={capabilities:{maxTextures:16}};
  const light=civicLight(scene,{uniforms:{}},{uniforms:{}},renderer,null,3);
  for(const fired of [true,false]){
    const material=laneFinish(field(fired?'brick':'limestone'),grit,fired);
    light.decorate(new Mesh(undefined,material));
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    const fragment=shader.fragmentShader;
    assert.equal(shader.uniforms.uCycleDepth,light.u.uCycleDepth);
    assert.match(fragment,/cycleVisibility\(cameraPosition-/);
    if(fired){
      // A narrow end stops the eye ray at the far wall. Use the
      // limited ray for both the survey and the spoke shadow receiver.
      assert.match(fragment,/eyeXZ=.*sight.*viewMatrix/);
      assert.match(fragment,/wall=endCap\*smoothstep\(halfGap,.*across\)/);
      assert.match(fragment,/retreat=mix\(retreat,min\(retreat,halfGap.*eyeXZ\.x.*endCap\)/);
      assert.match(fragment,/bedView=vViewPosition\+retreat\*sight/);
      assert.match(fragment,/laneUV-=.*retreat\*eyeXZ/);
      const scope=fragment.split('#define vViewPosition bedView')[1].split('#undef vViewPosition')[0];
      assert.match(scope,/cycleVisibility\(cameraPosition-/);
      assert.doesNotMatch(scope,/textureGrad|indirectDiffuse\*=skyInBed/);
    }else assert.doesNotMatch(fragment,/bedView|skyInBed/);
    material.dispose();
  }
  light.dispose();
  grit.dispose();
  field.dispose();
});
