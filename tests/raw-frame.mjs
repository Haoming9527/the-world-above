// Inject once into the Playwright page. Capture the resolved forward
// colour before the river can write into the multisample buffer. Enclosed
// rooms skip that pass, so the same buffer remains available after draw.
export function installFrameProbe(){
  window.drawForwardFrame=destination=>{
    const {draw,view,renderer}=app;
    if(!destination)return draw(0);
    const {target,river}=view,render=river?.render;
    const capture=()=>renderer.readRenderTargetPixels(target,0,0,target.width,target.height,destination);
    let captured=false;
    if(render)river.render=(...args)=>{
      capture();captured=true;
      return render(...args);
    };
    try{
      draw(0);
      if(!captured)capture();
    }finally{
      if(render)river.render=render;
    }
  };
}
