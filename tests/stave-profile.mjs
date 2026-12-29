// Resolve the actual shader's coverage against a convex-polygon clip of a
// photosite footprint. Use separate samples for the side and the butt cut.
// An intersection is a product approximation, so it is tested separately.
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {seams,roundover} from '../src/home/staves.js';

const input=[];
for(let axis=0;axis<2;axis++){
  for(const pitch of [.000213,.000493,.000799,.00102,.002,.004,.009,.03]){
    for(const angle of [0,.001,.172,.521,.769,.78539816,.823,1.412,1.57079633]){
      const x=pitch*Math.cos(angle),y=pitch*Math.sin(angle);
      const outer=.5*(Math.abs(x)+Math.abs(y)+seams[axis])+roundover;
      for(let i=0;i<27;i++)input.push([axis,x,y,outer*i/25]);
    }
  }
}
function clipped(x,y,c,w){
  let polygon=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
  const value=p=>x*p[0]+y*p[1]+c;
  for(const s of [1,-1]){
    const start=polygon;polygon=[];
    for(const [i,p] of start.entries()){
      const q=start[(i+1)%start.length];
      const a=s*value(p)-w,b=s*value(q)-w;
      if(a<=0)polygon.push(p);
      if((a<=0)!==(b<=0))polygon.push(p.map((v,j)=>v+(q[j]-v)*a/(a-b)));
    }
  }
  let sum=0;
  for(const [i,p] of polygon.entries()){
    const q=polygon[(i+1)%polygon.length];
    sum+=p[0]*q[1]-q[0]*p[1];
  }
  return Math.abs(sum)*.5;
}
const {browser,page,errors}=await launch({url:null,width:144,height:144});
try{
  const base=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'staves.html';
  await page.route(base,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><meta charset="utf-8">'}));
  await page.goto(base);
  const values=await page.evaluate(async input=>{
    const T=await import('/tests/engine.js');
    const {finishBoards,seams,roundover}=await import('/src/home/staves.js');
    const renderer=new T.WebGLRenderer({antialias:false});
    const n=64,w=2*n,h=2*Math.ceil(input.length/n);
    const target=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false});
    const plane=new T.BufferGeometry(),v=[],p=[];
    for(const [i,[axis,x,y,c]] of input.entries()){
      const u=i%n,t=Math.floor(i/n);
      for(const [s,k] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
        const a=x*(2*s-.5)+y*(2*k-.5)+c;
        p.push(4*(u+s)/w-1,4*(t+k)/h-1,.5);
        v.push(axis===0?a:.081,axis===1?a:.082,.082,.081);
      }
    }
    plane.setAttribute('position',new T.Float32BufferAttribute(p,3));
    plane.setAttribute('inputDistance',new T.Float32BufferAttribute(v,4));
    const shader={vertexShader:'',fragmentShader:''};
    finishBoards(shader);
    const mat=new T.ShaderMaterial({
      vertexShader:shader.vertexShader+'attribute vec4 inputDistance; void main(){jointDistance=inputDistance;jointAmount=1.;gl_Position=vec4(position,1.);}',
      fragmentShader:shader.fragmentShader+'void main(){vec2 width=vec2('+seams[0]/2+','+seams[1]/2+');gl_FragColor=vec4(cutCoverage(width),cutCoverage(width+'+roundover+'),0.,1.);}',
      depthTest:false,depthWrite:false
    });
    const s=new T.Scene(),mesh=new T.Mesh(plane,mat);mesh.frustumCulled=false;s.add(mesh);
    renderer.setRenderTarget(target);
    renderer.render(s,new T.OrthographicCamera());
    const out=new Float32Array(4*w*h);renderer.readRenderTargetPixels(target,0,0,w,h,out);
    target.dispose();mat.dispose();plane.dispose();renderer.dispose();
    return input.map((_,i)=>{
      const j=8*((i%n)+w*Math.floor(i/n));return [out[j],out[j+1]];
    });
  },input);
  assert.equal(errors.length,0);
  const err=[0,0];
  for(const [i,[axis,x,y,c]] of input.entries()){
    for(const j of [0,1]){
      const expected=clipped(x,y,c,seams[axis]*.5+j*roundover);
      const got=values[i][j];
      err[j]=Math.max(err[j],Math.abs(got-expected));
      assert.ok(got>=0&&got<=1&&Math.abs(got-expected)<.0002,JSON.stringify({i,x,y,c,axis,j,got,expected}));
    }
  }
  console.log({samples:input.length,maxGapError:err[0],maxShoulderError:err[1]});
}finally{await browser.close()}
