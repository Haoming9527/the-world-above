// Recover all 16 weights the renderer uses at a display pixel. A
// four-by-four repeated pinhole mask isolates one contribution at a time.
// Read linear RGB from the actual high-density resolve, without history.
import * as T from 'three';
import {getRenderer,hdrTarget,screenPass} from '../../src/view/film.js';
import {lens} from '../../src/view/rays.js';
import {integration} from '../../src/optics/integration.js';

export async function measureArea(){
  const renderer=getRenderer(document.createElement('canvas'));
  const gl=renderer.getContext(),camera=new T.PerspectiveCamera(79,1,.038,26000);
  const ray=lens(),u=ray.uniforms;
  camera.updateMatrixWorld();
  let settings;
  const oneFrame=(v,shader)=>{
    settings=v;
    const pass=screenPass(v,shader),draw=pass.draw;
    pass.draw=(r,t)=>{v.uMemory.value=0;draw(r,t)};
    return pass;
  };
  const film=integration({renderer,camera,screenPass:oneFrame,hdrTarget,uniforms:u});
  const mask=screenPass({hole:{value:new T.Vector2()}},`
    uniform vec2 hole;
    void main(){
      vec2 d=mod(floor(gl_FragCoord.xy),4.)-hole;
      gl_FragColor=vec4(vec3(1.-step(.5,dot(d,d))),7.);
    }`);
  const result=[],read=new Uint16Array(4);
  // Include both orientations, fractional cells on each axis, and edges
  // close to the minimum and maximum supported scene pixel scales.
  for(const [w,h,W,H,tier] of [[199,337,299,506,0],[347,181,430,224,1],
        [186,428,216,497,0],[269,263,399,390,0]]){
    const xScale=W/w,yScale=H/h;
    const gate={width:w,height:h},target={width:W,height:H,samples:4};
    const source=hdrTarget(renderer,W,H,0,false);
    if(source.texture.type!==T.HalfFloatType)throw Error('Requires linear half float');
    const spots=[[.5,.5],[.021,.03],[.3,.958],[.854,.38],[.975,.976],[.31,.75]].map(
      ([x,y])=>[Math.floor(w*x),Math.floor(h*y)]);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    let energy=0,centre=0,width=0,minimum=1,count=0;
    for(let i=0;i<9;i++){
      const profiles=spots.map(()=>[[],[],[]]);
      for(let j=0;j<16;j++){
        mask.uniforms.hole.value.set(j%4,j>>2);
        mask.draw(renderer,source);
        film.reset();
        // Rewind the phase only, not the data in the source mask.
        for(let k=0;k<=i;k++){
          if(!film.expose(target,tier,1/30,false,null,gate))throw Error('Missing exposure');
          ray.update(camera,source);
          film.develop(source.texture);
        }
        const image=u.uResolved.value.renderTarget;
        if(image.width!==w||image.height!==h)throw Error('Display size changed');
        const ax=film.phase.x,ay=film.phase.y;
        for(const [index,[x,y]] of spots.entries()){
          renderer.readRenderTargetPixels(image,x,y,1,1,read);
          const tx=(x+.5-ax)*xScale-.5,ty=(y+.5-ay)*yScale-.5;
          const offset=(t,hole)=>{
            const base=Math.floor(t)-1;
            return base+(hole-base%4+4)%4-t;
          };
          for(let ch=0;ch<3;ch++){
            const light=T.DataUtils.fromHalfFloat(read[ch]);
            minimum=Math.min(minimum,light);
            profiles[index][ch].push([light,offset(tx,j%4),offset(ty,j>>2)]);
          }
        }
      }
      for(const [k,[x,y]] of spots.entries()){
        const ix=(2*x+1-w)/Math.max(w,h),iy=(2*y+1-h)/Math.max(w,h),r2=ix*ix+iy*iy;
        for(let ch=0;ch<3;ch++){
          const list=profiles[k][ch];
          const mass=list.reduce((a,b)=>a+b[0],0);
          energy=Math.max(energy,Math.abs(mass-1));
          const delta=settings.uFringe.value*[-.91,0,1][ch]*r2;
          const sigma=settings.uSpread.value+.052*r2;
          for(const [axis,q,t,pitch] of [[1,ix,x,xScale],[2,iy,y,yScale]]){
            const mean=list.reduce((a,b)=>a+b[0]*b[axis],0)/mass;
            const second=list.reduce((a,b)=>a+b[0]*(b[axis]-mean)**2,0)/mass;
            centre=Math.max(centre,Math.abs(mean/pitch-q*delta));
            const pos=(t+.5-(axis===1?film.phase.x:film.phase.y)+q*delta)*pitch-.5;
            const f=pos-Math.floor(pos);
            const predicted=Math.max(sigma*sigma*pitch*pitch-.078125,f*(1-f));
            width=Math.max(width,Math.abs(Math.sqrt(second)-Math.sqrt(predicted))/pitch);
          }
          count++;
        }
      }
    }
    result.push({w,h,W,H,tier,count,energy,centre,width,minimum});
    source.dispose();
  }
  film.dispose();mask.mat.dispose();
  const error=gl.getError();
  renderer.dispose();
  return {result,error};
}
