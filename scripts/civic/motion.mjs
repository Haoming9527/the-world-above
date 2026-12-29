import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const mobile=process.argv.includes('--mobile');
const out=process.env.CIVIC_DIR||'../private/civic/motion';
const url=(process.env.CIVIC_URL||'http://127.0.0.1:5178')+'/scripts/civic/study.html?kinds=bicycle'+(mobile?'&mobile':'');
const {browser,page,errors}=await launch({url,wait:false,touch:mobile,width:mobile?844:1456,height:mobile?528:910});
const cases={
  lamps:[0,false,[-1.904,1.239,1.563],[-.281,.658,.015],41,-1.37,-.318,.07,19.48,1],
  lampOff:[0,false,[-1.904,1.239,1.563],[-.281,.658,.015],41,-1.37,-.318,.07,19.48,0],
  approach:[1,false,[-4.088,1.279,-1.272],[-.196,.663,.016],23,-.84,.209,-.11,19.6,1],
  tail:[5,false,[2.033,.931,.437],[.415,.643,.001],42,-2.681,.124,-.02,18.65,1],
  post:[2,true,[2.841,1.271,.367],[.638,.689,.006],38,-.747,.149,-.11,19.55,1],
  orchard:[1,true,[2.841,1.271,.367],[.638,.689,.006],38,-.747,.149,-.11,19.55,1],
  market:[0,false,[1.6,1.422,2.41],[.072,.526,0],37,-1.02,.37,-.16],
  steering:[2,false,[-.198,.988,-.398],[-.384,.793,.001],37,-1.6,-.463,-.016],
  crown:[4,true,[-.081,.561,.321],[-.427,.743,0],36,-.92,.473,-.053],
  lean:[1,false,[.762,.671,-.798],[.245,.403,-.01],44,-2.48,-.247,.06],
  apex:[3,false,[.762,.671,-.798],[.245,.403,-.01],44,0,.32,-.12],
  lock:[5,false,[-.894,.774,-.711],[-.389,.429,.009],46,-1.37,-.318,.07],
  distance:[3,false,[-1.94,1.57,7.87],[-.087,.655,0],24,-4.32,-.447,.05],
  profile:[1,false,[.53,1.49,-17.7],[0,.528,0],11,-.73,.389,-.089],
  carrier:[2,true,[1.523,1.635,2.878],[.23,.678,0],36,-1.95,.27,-.114],
  mail:[3,true,[2.537,1.135,-1.398],[.453,.71,0],41,-1.27,-.233,-.125],
  chase:[5,true,[3.846,1.443,.603],[.531,.673,0],31,-3.04,.184,.05],
  harvest:[1,true,[-.754,1.507,-2.705],[.265,.604,.004],39,-1.197,-.282,-.133],
  parcel:[4,true,[2.25,1.614,.976],[.889,.823,0],42,-2.43,.341,-.124],
  axle:[3,true,[1.531,.308,-.863],[.862,.31,-.055],43,-1.81,.1,.04],
  boxFar:[3,true,[-.857,1.57,-16.78],[.185,.65,-.01],13,-.33,.17,-.07]
};
const selected=process.env.CIVIC_VIEWS?.split(',')??Object.keys(cases);
try{
  await mkdir(out,{recursive:true});
  await page.evaluate(()=>window.ready);
  await page.evaluate(async()=>{
    const {createCycles}=await import('/src/cycles/index.js');
    const {createRide}=await import('/src/civic/ride.js');
    const {civicFrame}=await import('/src/civic/sites.js');
    const {T,civic,depot,scene,sites,capture,light}=stage;
    civic.group.visible=false;
    const parent=new T.Group();scene.add(parent);
    civicFrame(sites[0]).offset(-.585,0,0,Math.PI*.5).align(parent);
    depot.manager.itemStart('road');
    const loaded=new Promise((resolve,reject)=>{depot.manager.onLoad=resolve;depot.manager.onError=reject;});
    const cycles=await createCycles(depot);
    depot.manager.itemEnd('road');await loaded;
    window.driveFrame=async([index,trike,eye,target,fov,crank,steer,rightPitch,hour=8.15,lamps=0])=>{
      parent.clear();
      const ride=await createRide(cycles,{depot,index,trike,compact:depot.compact,saddleDrop:.041});
      parent.add(ride.body);light.decorate(parent);
      ride.drive({lamps,spin:crank*50/22,yawTotal:.87*steer,frontSpin:crank*50/22/Math.cos(steer),steer,crank,rightPitch,leftPitch:-rightPitch*.74,coverage:1});
      const shot=capture(['bicycle',eye,target,fov,hour]);
      const layers=ride.body.children[0];
      const result={...shot,level:layers.getCurrentLevel()};
      // Measure the actual dip beam at the face of the moving lamp. Project
      // the declared source through the steering post and model transforms.
      const {camera,gl}=stage;
      const src=ride.headlight;
      const point=new T.Vector3(...src.position)
        .applyMatrix4(ride.skeleton.bones[src.bone].matrixWorld)
        .applyMatrix4(ride.body.matrixWorld).project(camera);
      const x=Math.floor((point.x+1)*.5*gl.drawingBufferWidth),y=Math.floor((point.y+1)*.5*gl.drawingBufferHeight);
      if(x>1&&y>1&&x<gl.drawingBufferWidth-1&&y<gl.drawingBufferHeight-1){
        const rgb=new Uint8Array(36);
        gl.readPixels(x-1,y-1,3,3,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
        let value=0;
        for(let i=0;i<36;i+=4)value+=.2126*rgb[i]+.7152*rgb[i+1]+.0722*rgb[i+2];
        result.lamp=value/9;
        result.error ||= gl.getError();
      }
      ride.dispose();
      return result;
    };
  });
  const flux={};
  for(const name of selected){
    const {image,error,triangles,calls,level,lamp}=await page.evaluate(args=>window.driveFrame(args),cases[name]);
    assert.equal(error,0);
    await writeFile(join(out,name+'.png'),Buffer.from(image,'base64'));
    if(name==='lamps'||name==='lampOff')flux[name]=lamp;
    console.log(name,level,triangles,calls);
  }
  if('lamps' in flux&&'lampOff' in flux){
    console.log('Projected lens brightness on the 8-bit display',flux);
    assert.ok(flux.lamps>flux.lampOff+55,'The beam source failed to brighten at the projected lens centre');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
