// Re-render the same scene and camera into an independent depth buffer.
// Opaque North Strand meshes emit their world positions. Existing trees,
// doors, trains and the rest of the district still participate in depth.
// Count the visible samples in each surveyed work's footprint. A glass
// sheet or another partial occluder disqualifies a sample.
import {strict as assert} from 'node:assert';
import {writeFile} from 'node:fs/promises';

export async function structures(page,directory,camera){
  const survey=await page.evaluate(async ({w,h,raw})=>{
    const {Frame}=await import('/src/quay/works.js');
    const {scene,camera,view,land,renderer:r}=app;
    const work=land.city.riverFront.plan.works;
    const bounds=[];
    function add(name,frame,width,depth){
      bounds.push({name,m:frame.mat.clone().invert().elements,width,depth});
    }
    for(const {s,z,yaw,w,d} of work.tents){
      add('market',new Frame(s,land.height(s,z),z,yaw),w+.683,d+.683);
    }
    add('garden',work.shade.offset(8.973,0,-1.91),23.242,4.614);
    add('shelter',work.shelter.f,7.453,3.316);
    add('cutter',work.berth,9.272,3.032);
    add('clock',work.clock.f,2.388,2.388);
    add('tank',work.cistern.f,8.844,8.844);
    for(const {frame,width,depth} of work.winders)add('depot',frame,width+.2,depth+.2);
    for(const {s,z,width,depth,angle} of work.bypass.reserve){
      add('overflow',new Frame(s,land.height(s,z),z,angle),width+.154,depth+.154);
    }
    const {cutting}=await import('/src/land/estate/yards/strand/scarp.js');
    const [s,z]=cutting(94.071,13.97);
    add('steps',new Frame(s,land.height(s,z),z,-Math.PI*.25),2.489,10.426);
    const keys=['outside',...new Set(bounds.map(p=>p.name))];
    for(const b of bounds)b.id=keys.indexOf(b.name);
    const shell=scene.getObjectByName('North strand · porches and shops');
    const Material=land.ground.parts[0].mesh.material.constructor;
    const masks=new Map(),original=new Map();
    shell.traverse(o=>{
      const m=o.material;
      if(!o.isMesh||!m.visible||m.transparent||m.alphaTest>0)return;
      if(!masks.has(m.side)){
        const vertexShader=[
          '#include <common>',
          '#include <logdepthbuf_pars_vertex>',
          'varying vec3 p;',
          'void main(){',
          'vec3 transformed=position;',
          '#include <project_vertex>',
          '#include <logdepthbuf_vertex>',
          'vec4 t=vec4(position,1.);',
          '#ifdef USE_INSTANCING',
          't=instanceMatrix*t;',
          '#endif',
          'p=(modelMatrix*t).xyz;',
          '}'
        ].join('\n');
        const fragmentShader=[
          '#include <common>',
          '#include <logdepthbuf_pars_fragment>',
          'varying vec3 p;',
          'void main(){',
          '#include <logdepthbuf_fragment>',
          'gl_FragColor=vec4(p,-4096.);',
          '}'
        ].join('\n');
        masks.set(m.side,new Material({vertexShader,fragmentShader,side:m.side}));
      }
      original.set(o,m);
      o.material=masks.get(m.side);
    });
    const {width,height,left,top}=raw;
    const target=new view.target.constructor(w,h,{depthBuffer:true,type:1015,minFilter:1003,magFilter:1003});
    const pixels=new Float32Array(width*height*4);
    r.setRenderTarget(target);r.clear();r.render(scene,camera);
    r.readRenderTargetPixels(target,left,h-top-height,width,height,pixels);
    r.setRenderTarget(null);target.dispose();
    for(const [o,m] of original)o.material=m;
    for(const mat of masks.values())mat.dispose();
    const counts=Object.fromEntries(keys.map(k=>[k,0]));
    const ids=new Uint8Array(width*height);
    for(let i=0;i<ids.length;i++){
      if(pixels[4*i+3]!==-4096)continue;
      const x=pixels[4*i],y=pixels[4*i+1],z=pixels[4*i+2];
      for(const b of bounds){
        const {m}=b;
        if(Math.abs(x*m[0]+y*m[4]+z*m[8]+m[12])>.5*b.width)continue;
        if(Math.abs(x*m[2]+y*m[6]+z*m[10]+m[14])>.5*b.depth)continue;
        ids[i]=b.id;
        break;
      }
      counts[keys[ids[i]]]++;
    }
    const saved=await fetch('/__sensor/structures.u8',{method:'POST',body:ids});
    if(!saved.ok)throw Error('Could not write the structure mask');
    return {gl:r.getContext().getError(),keys,counts};
  },camera);
  await writeFile(directory+'/structures.json',JSON.stringify(survey,null,2));
  console.log('structure samples',survey.counts);
  assert.equal(survey.gl,0);
  assert.ok(survey.counts.market+survey.counts.tank+survey.counts.overflow>0);
}
