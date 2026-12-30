import {assetJSON} from '../base/transfer.js';
import {DataTexture,LinearFilter,Vector4,Color} from 'three';
import {smooth} from '../base/space.js';
import {charts,width,resolution,beds,air} from './layout.js';
import {fieldGLSL} from './field.js';
import {readMeter} from './meter.js';

const entry=/\bvoid\s+main\s*\(\s*\)\s*\{/;

async function unpack(loader,compact){
  const size=width/resolution(compact);
  const source=await loader.loadAsync('/peninsula/'+(compact?'compact/':'')+'field.webp');
  const picture=source.image;
  if(picture.width!==size*2||picture.height!==size*2)throw Error('Waterfront lighting grid size mismatch');
  const pixels=new Uint8Array(size*size*4);
  const canvas=document.createElement('canvas');
  canvas.width=size;canvas.height=Math.min(size,512);
  const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
  let bitmap;
  if(typeof createImageBitmap==='function'){
    try{bitmap=await createImageBitmap(picture,{colorSpaceConversion:'none'})}catch{}
  }
  try{
    const rows=canvas.height;
    for(let y=0;y<size;y+=rows){
      for(let k=0;k<4;k++){
        // Pack four independent luminance planes. Staging a few rows at
        // a time avoids a second full-size decoded source on the CPU.
        ctx.drawImage(bitmap??picture,(k&1)*size,(k>>1)*size+y,size,rows,0,0,size,rows);
        const data=ctx.getImageData(0,0,size,rows).data;
        const offset=y*size*4+k;
        for(let i=0;i<data.length;i+=4)pixels[i+offset]=data[i];
      }
      if(y+rows<size)await new Promise(resolve=>setTimeout(resolve,0));
    }
  }finally{
    canvas.width=canvas.height=1;
    bitmap?.close();source.dispose();
  }
  const t=new DataTexture(pixels,size,size);
  t.minFilter=t.magFilter=LinearFilter;
  t.name='Tamarind waterfront • incident light';
  t.generateMipmaps=false;t.needsUpdate=true;
  return t;
}

function inject(source,glsl,needle,change,label){
  if(!source.includes(needle)||!entry.test(source))throw Error('Missing light hook on '+label);
  return source.replace(entry,main=>glsl+'\n'+main).replace(needle,change);
}

export async function loadPeninsula(depot){
  const compact=!!depot.compact;
  const [meta,map]=await Promise.all([
    assetJSON('/peninsula/field.json'),unpack(depot.loader,compact)
  ]);
  if(meta.format!==2||meta.width!==width||JSON.stringify(meta.layout)!==JSON.stringify(charts)||
      meta.beds.join()!==beds.join()||meta.air.join()!==air.join()){
    map.dispose();throw Error('Stale waterfront light atlas');
  }
  depot.uploadPlate?.(map);
  const u={uPenField:{value:map},uPenWeight:{value:1},
    uPenSeason:{value:new Vector4()},uPenSky:{value:new Color()},uPenBeam:{value:new Color()},uPenGlow:{value:0}};
  const programs={};
  for(const mode of ['bed','air','both'])programs[mode]=fieldGLSL(meta,compact,mode);
  const seen=new WeakSet(),stats={civic:0,soil:0,rail:0,wood:0,grass:0,nursery:0};
  let meter=readMeter(map);
  function exposure(position,solar=1){
    return u.uPenWeight.value*meter.exposure(position,solar);
  }
  function update(rig,camera){
    const h=rig.uniforms.uHour.value;
    const a=smooth(6.3,7.93,h),b=smooth(7.93,11.8,h),c=smooth(12.4,17.7,h);
    const scale=meta.scale;
    u.uPenSeason.value.set((1.-a)*scale[1],(a-b)*scale[2],(b-c)*scale[3],c*scale[4]);
    u.uPenSky.value.copy(rig.uniforms.uSkylight.value).multiplyScalar(scale[0]);
    u.uPenBeam.value.copy(rig.uniforms.uFlux.value).multiplyScalar(rig.solar??1);
    u.uPenGlow.value=meta.lampK*(.014+.986*rig.uniforms.uNight.value);
    if(camera)rig.shelterEV=exposure(camera.position,rig.solar??1);
  }

  function civic(mat){
    const before=mat.onBeforeCompile,hook=before.beforeCivic;
    if(!hook||hook.occupied||mat.userData.houseTransfer||mat.userData.transport||mat.userData.noCivic||mat.userData.civicGlass)return;
    // Materials carrying an independent interior chart keep it intact.
    // The square's earlier, denser solution blends over this new field.
    const key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-pen2-'+(compact?'c':'f');
    mat.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      Object.assign(shader.uniforms,u);
      const old='receiveYard(place,wNor,ambientAt(place,wNor))';
      const next='receiveYard(place,wNor,penReceive(place,wNor,ambientAt(place,wNor)))';
      shader.fragmentShader=inject(shader.fragmentShader,programs.both,old,next,mat.name||'exterior');
    };
    mat.onBeforeCompile.beforeCivic=hook;
    mat.needsUpdate=true;stats.civic++;
  }

  function attach(mat){
    if(!mat||seen.has(mat)||mat.userData?.peninsulaIgnore)return;
    seen.add(mat);
    if(mat.isMeshStandardMaterial)return civic(mat);
    if(!mat.isShaderMaterial)return;
    const patch=(kind,mode,needle,change,source='fragmentShader')=>{
      mat[source]=inject(mat[source],programs[mode],needle,change,mat.name);
      Object.assign(mat.uniforms,u);
      mat.needsUpdate=true;stats[kind]++;
    };
    switch(mat.name){
      case 'Folded landscape':
        // Leave the sun visibility, street casters and patch footprints
        // where they were. The local solve already includes canopy shade.
        patch('soil','bed','float value=dot(base,vec3(',
          'sky=penReceive(vP,orientation,sky);\n  float value=dot(base,vec3(');
        break;
      case 'Guideway • engineering':
      case 'Guideway • fittings':
        patch('rail','air','vec3 field=mix(fromSky,inBore,cover);',
          'vec3 field=mix(penReceive(vPoint,normal,fromSky),inBore,cover);');
        break;
      case 'Grove • branches and leaves':
      case 'Amberfall • bark, buds and cups':
        patch('wood','air','vec3 sky=albedo*diffuseSky*ao;',/*glsl*/`
          float trans=tissue?.69+.235*abs(dot(n,up)):1.;
          vec3 spread=penReceive(vWorld,tissue?up:n,diffuseSky/trans)*trans;
          vec3 sky=albedo*spread*ao;`);
        break;
      case 'Snyder · live tissue':
        patch('nursery','air','vec3 irradiance=sky*ao+sun*uFlux*',/*glsl*/`
          sky=penReceive(vWorld,N,sky);
          vec3 irradiance=sky*ao+sun*uFlux*`);
        break;
      case 'Canal plants • light':
        patch('grass','bed','vec3 irradiance=uSkylight*(.846*gap)+uFlux*access;',
          'vec3 irradiance=penReceive(centre,up,uSkylight)*(.846*gap)+uFlux*access;','vertexShader');
        break;
    }
  }
  function install(app){
    app.scene.traverse(o=>{
      if(o.isMesh&&!o.userData.depthOnly&&!o.userData.peninsulaIgnore)attach(o.material);
    });
    meter=readMeter(map,app.yard);
    update(app.rig,app.camera);
  }
  return {meta,u,update,exposure,install,attach,stats,dispose(){map.dispose()}};
}
