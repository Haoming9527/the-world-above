// Put a second opaque surface a measured distance behind the first.
// Compare the winning distance from all three real shadow targets.
// Each byte encodes part of the same fixed-point metric light distance.
import {strict as assert} from 'node:assert';
import {launch} from './browser.mjs';
const {browser,page,errors}=await launch({url:null,width:480,height:300});
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
try{
  await page.route('**/solar-test',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Light</title>'}));
  await page.goto(base+'solar-test');
  const result=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {streetShadow}=await import('/src/light/blocks.js');
    const {lightRig}=await import('/src/base/day.js');
    const {toXYZ}=await import('/src/base/space.js');
    const cases=[];
    for(const reverse of [true,false]){
      const canvas=document.createElement('canvas');
      const gl=canvas.getContext('webgl2');
      if(reverse&&!gl.getExtension('EXT_clip_control'))continue;
      const renderer=new T.WebGLRenderer({canvas,context:gl,reversedDepthBuffer:reverse,logarithmicDepthBuffer:!reverse});
      const rig=lightRig(),eye=new T.PerspectiveCamera();
      const center=toXYZ(14,0,-128);
      eye.position.copy(center);
      for(const control of reverse?[true,false]:[false]){
        const stage=streetShadow(renderer,rig,0);
        if(control){
          stage.target.depthTexture=null;
          stage.waterfront.target.depthTexture=null;
        }
        const size=stage.target.height;
        const plates=[0,1].map(()=>{
          const o=new T.Mesh(new T.PlaneGeometry(89,89));
          const mesh=stage.add(o,{follow:true,side:T.DoubleSide});
          return {o,mesh};
        });
        const vector=new T.Vector3(),point=new T.Vector3();
        const data=new Uint8Array(5*5*4);
        function measure(){
          stage.update(eye,true);
          const {sTight,sWide}=stage.uniforms;
          return [sTight.value,sWide.value,stage.waterfront.u.sBerthVP.value].map((vp,i)=>{
            const dst=i<2?stage.target:stage.waterfront.target;
            point.copy(center).applyMatrix4(vp);
            const x=Math.floor((i===1?size:0)+(.5+.5*point.x)*(i<2?size:dst.width));
            const y=Math.floor((.5+.5*point.y)*dst.height);
            renderer.readRenderTargetPixels(dst,x-2,y-2,5,5,data);
            return Array.from({length:25},(_,j)=>data[4*j]*65536+data[4*j+1]*256+data[4*j+2]);
          });
        }
        const times=[6.301185,7.418,8.767,9.117,10.211,12,14.6,15.32,16.45,17.93];
        const gaps=[.025,.08,.3,1,2.4];
        let sampled=0,missing=0,peak=0,same=0;
        const wrong=[0,0,0],atHour={},atGap={};
        for(const hour of times){
          rig.set(hour,0);
          const light=rig.uniforms.uAperture.value;
          vector.subVectors(center,light).normalize();
          for(const [k,{mesh,o}] of plates.entries()){
            o.position.copy(center);
            o.lookAt(light);o.updateMatrixWorld(true);
            mesh.renderOrder=k;
            o.visible=k===0;
          }
          const near=measure();
          plates[1].o.visible=true;
          for(const gap of gaps){
            const far=plates[1];
            far.o.position.copy(center).addScaledVector(vector,gap);
            far.o.updateMatrixWorld(true);
            for(const order of [-1,1]){
              far.mesh.renderOrder=order;
              const joined=measure();
              for(let i=0;i<3;i++)for(let j=0;j<25;j++){
                sampled++;
                const v=near[i][j],d=Math.abs(joined[i][j]-v);
                if(v===16777215||v<1000){missing++;continue}
                if(d===0)same++;
                if(d>3){
                  wrong[i]++;
                  atHour[hour]=(atHour[hour]||0)+1;
                  atGap[gap]=(atGap[gap]||0)+1;
                  peak=Math.max(peak,d/640);
                }
              }
            }
          }
        }
        cases.push({reverse,control,depth:stage.target.depthTexture?.type??'renderbuffer',sampled,missing,wrong,atHour,atGap,same,peak,error:gl.getError()});
        stage.target.dispose();stage.waterfront.target.dispose();
        for(const {o,mesh} of plates){o.geometry.dispose();mesh.material.dispose()}
      }
      renderer.dispose();renderer.forceContextLoss();
    }
    return cases;
  });
  console.log(JSON.stringify(result));
  for(const row of result){
    assert.equal(row.error,0);
    assert.equal(row.missing,0);
    if(!row.control){
      assert.deepEqual(row.wrong,[0,0,0]);
      assert.equal(row.same,row.sampled);
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

