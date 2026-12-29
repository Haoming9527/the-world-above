import {launch} from './browser.mjs';
import {installFrameProbe} from './raw-frame.mjs';
const {browser,page,errors}=await launch({url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze',width:1200,height:675});
try{
  await page.evaluate(installFrameProbe);
  const frames=await page.evaluate(async ()=>{
    const a=window.app,scene=a.scene;
    const {user,view,home}=a,w=view.target.width,h=view.target.height;
    const buf=new Uint16Array(w*h*4);
    function frame(name){
      drawForwardFrame(buf);
      let invalid=0,zero=0,samples=[],lo=99999,hi=0;
      for(let y=0;y<h;y++){
        for(let x=0;x<w;x++){
          const i=((h-1-y)*w+x)*4;
          const c=buf[i],g=buf[i+1],b=buf[i+2];
          if((c&31744)==31744||(g&31744)==31744||(b&31744)==31744){
            ++invalid;
            if(samples.length<3)samples.push([x,y,c,g,b]);
          }
          if(c===0&&g===0&&b===0)++zero;
          lo=Math.min(lo,g);hi=Math.max(hi,g);
        }
      }
      return {name,invalid,zero,samples,lo,hi};
    }
    const result=[frame('default')];
    user.pose([-.846,54,-1.707],.812,-.154);
    result.push(frame('sill'));
    const tomato=home.room.getObjectByName('Garden • tomato');
    if(tomato){tomato.visible=false;result.push(frame('no-tomato'));tomato.visible=true}
    home.room.getObjectByName('Flax • four-stitch hem').visible=false;
    result.push(frame('no-curtain'));
    a.studio.uniforms.uStudioWeight.value=0;
    result.push(frame('no reflection'));
    return result;
  });console.log(JSON.stringify(frames),errors);
}finally{await browser.close()}

