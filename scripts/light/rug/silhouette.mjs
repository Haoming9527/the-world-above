import * as T from 'three';
import {buildChair,buildTable} from '../../../src/breakfast/furniture.js';
import {combine} from '../../../src/breakfast/workshop.js';
import {surfaceSet} from '../../../src/light/layout.js';
import {aperture} from '../../../src/base/day.js';
import {launch} from '../../../tests/browser.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {rugContacts} from '../../../src/light/rug.js';
// Work in scratch space so the reference never depends on a stale plate.
const out=resolve(process.argv[2]||'../work/rug');await mkdir(out,{recursive:true});
const mats=Object.fromEntries(['ash','oak','cloth','stitches'].map(name=>[name,new T.MeshStandardMaterial({name})]));
const table=buildTable(mats),chair=buildChair(mats);
const userSpace=new T.Group();
table.rotation.y=-.255;table.position.set(1.32,.0095,-1.11);
chair.rotation.y=-.75;chair.position.set(2.336,.0095,-2.2);
userSpace.add(table,chair);
const bareRug=new T.PlaneGeometry(2.76,2.678);
bareRug.userData.lmTop=[2.76,2.678,.00957];
const carpet=new T.Mesh(bareRug,new T.MeshStandardMaterial());
carpet.position.set(1.73,0,-1.423);carpet.rotation.y=-.019;
userSpace.add(carpet);
userSpace.updateMatrixWorld(true);
// Keep each indexed strip separate before the production geometry pass.
const strips=Array.from({length:8},()=>[]);
const point=new T.Vector3();
for(const [i,obj] of [table,chair].entries()){
  for(const m of obj.children){
    if(!/^(Felt button|Felt foot|Rising leg|Trestle foot|Continuous reclined post)( |$)/.test(m.name))continue;
    const g=m.geometry,p=g.attributes.position;
    const id=i*4+(p.getX(1)>0?2:0)+(p.getZ(1)>0?1:0);
    for(let j=0;j<g.index.count;j+=3){
      const triangle=[];
      for(let k=0;k<3;k++){
        point.fromBufferAttribute(p,g.index.getX(j+k)).applyMatrix4(m.matrixWorld);
        triangle.push([point.x,point.y-.0095,point.z]);
      }
      if(Math.max(...triangle.map(v=>v[1]))<.225)strips[id].push(triangle);
    }
  }
}
for(const obj of [table,chair]){
  const p=obj.position.clone(),q=obj.quaternion.clone();
  obj.position.set(0,0,0);obj.quaternion.identity();combine(obj);
  obj.position.copy(p);obj.quaternion.copy(q);
}
const records=surfaceSet(userSpace);
assert.equal(rugContacts(records.slice(0,-1),{table,chair}),undefined);
assert.equal(rugContacts(records,{}),undefined);
chair.position.y+=.001;
assert.equal(rugContacts(records,{table,chair}),undefined);
chair.position.y-=.001;
const apply=rugContacts(records,{table,chair});
assert.ok(apply);
const s={uniforms:{},fragmentShader:'void main(){}'};
const m=new T.MeshStandardMaterial();
apply(new Map([[carpet.material,m]]));m.onBeforeCompile(s);
const glsl=s.fragmentShader.split('void main')[0];
const shapes=[...s.uniforms.footShape.value];assert.equal(shapes.length,16);
const rows=[...s.uniforms.footRings.value];assert.equal(rows.length,8*5*4);
const hours=[6.3,6.7,7.08,7.45,7.93,8.31,8.63,17.7,9,9.35,9.7,10];
const suns=hours.map(h=>aperture(h).sub(new T.Vector3(0,55.6,0)).normalize().toArray());
for(let i=0;i<strips.length;i++){
  const [x,z]=rows.slice(i*20,i*20+2);
  assert.ok(strips[i].length>90);
  for(const tri of strips[i])for(const v of tri)if(v[1]<.001)assert.ok(Math.hypot(v[0]-x,v[2]-z)<.014501);
}
const n=241,step=.00075,rise=Number(process.env.RUG_RISE??0);
const heightField=!!process.env.RUG_GRID;
await writeFile(resolve(out,'feet.json'),JSON.stringify({n,step,strips,rows,hours,suns,rise,shapes,heightField}));
if(process.env.RUG_SURVEY)process.exit(0);
const height=heightField?(await readFile(resolve(out,'height.bin'))).toString('base64'):null;
const {browser,page,errors}=await launch({url:null,width:n,height:n});
try{
  const result=await page.evaluate(({n,step,rows,suns,glsl,rise,shapes,height})=>{
    const c=document.createElement('canvas');c.width=n;c.height=n;
    const g=c.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
    const program=g.createProgram();
    function attach(stage,body){
      const s=g.createShader(stage);
      g.shaderSource(s,'#version 300 es\nprecision highp float;\n'+body);
      g.compileShader(s);
      if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
      g.attachShader(program,s);
    }
    attach(g.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');
    const level=height?'texelFetch(field,ivec2(gl_FragCoord.xy),0).r':rise.toFixed(8);
    attach(g.FRAGMENT_SHADER,'uniform highp sampler2D field;\n'+glsl+'\nuniform vec3 sun; uniform vec2 centre; out vec4 image; void main(){vec2 point=centre+(gl_FragCoord.xy-vec2('+(n*.5)+'))*'+step+';image=vec4(vec3(feetShade(point,sun,true,'+level+')),1.);}');
    g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
    g.useProgram(program);
    const uniform=name=>g.getUniformLocation(program,name);
    const data=new Uint8Array(suns.length*8*n*n),pixel=new Uint8Array(n*n*4);
    g.uniform2fv(uniform('footShape[0]'),shapes);
    let grid=null;
    if(height){
      grid=new Float32Array(Uint8Array.from(atob(height),x=>x.charCodeAt(0)).buffer);
      if(grid.length!==8*n*n)throw Error('Bad rug height field');
      g.bindTexture(g.TEXTURE_2D,g.createTexture());
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
    }
    let target=0;
    for(let i=0;i<8;i++){
      // Isolate each silhouette for comparison. Interaction of the whole
      // ensemble is covered by the matched production views.
      if(height)g.texImage2D(g.TEXTURE_2D,0,g.R32F,n,n,0,g.RED,g.FLOAT,grid.subarray(i*n*n,(i+1)*n*n));
      const profile=new Float32Array(rows);
      for(let k=0;k<8;k++)if(k!==i)for(let j=0;j<5;j++)profile[k*20+j*4]+=10;
      g.uniform4fv(uniform('footRings[0]'),profile);
      g.uniform2f(uniform('centre'),profile[i*20],profile[i*20+1]);
      for(const sun of suns){
        g.uniform3fv(uniform('sun'),sun);
        g.drawArrays(g.TRIANGLES,0,3);
        g.readPixels(0,0,n,n,g.RGBA,g.UNSIGNED_BYTE,pixel);
        for(let j=0;j<n*n;j++)data[target++]=pixel[j*4];
      }
    }
    let text='';
    for(let k=0;k<data.length;k+=0x4000)text+=String.fromCharCode(...data.subarray(k,k+0x4000));
    return {raw:btoa(text),err:g.getError(),capacity:g.getParameter(g.MAX_FRAGMENT_UNIFORM_VECTORS)};
  },{n,step,rows,suns,glsl,rise,shapes,height});
  assert.equal(result.err,0);
  await writeFile(resolve(out,'silhouette.bin'),Buffer.from(result.raw,'base64'));
  console.log(n*n*8*suns.length,'WebGL2 projection probes',result.capacity,'max uniform vectors');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
