import * as T from 'three';
import {roomReflection} from '../light/reflection.js';
import { material,luminary } from '../base/form.js';

// Pigment belongs to a part. A finish (and its atlas pages) is shared by all
// parts made the same way. Avoid one extra draw call per bottle, tile or slat.
export function bathFinishes({surface,loader,compact},m){
  const map=(id,color=false)=>{
    const t=loader.load('/bath/'+id+'.webp');
    if(id==='hone-r'||id==='residue')t.format=T.RGFormat;
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
    t.anisotropy=compact?2:6;
    return t;
  };
  const chips=new Map();
  function paint(base){
    const finish=base.clone();
    finish.vertexColors=true;finish.userData.alwaysOn=true;
    finish.name='Bath · '+(finish.name||'finish');
    return (color=0xffffff)=>{
      const chip=base.clone();
      chips.set(chip,[finish,new T.Color(color)]);
      return chip;
    };
  }
  const stoneTop=material(0xffffff,.91,0,{
    map:map('hone-c',true), normalMap:map('hone-n'), roughnessMap:map('hone-r'),
    normalScale:new T.Vector2(1.4,1.4), name:'honed stone'
  });
  stoneTop.userData.albedo=[.679766,.600824,.520463];
  const tread=stoneTop.clone();tread.name='sand-finished slabs';tread.roughness=1.44;
  const brass=surface('steel',{metalness:.92,roughness:.78,normalScale:.64});
  const linen=surface('weave',{normalScale:.87,color:new T.Color(3.54,3.83,3.93),side:T.DoubleSide});
  const glaze=paint(material(0xffffff,.248,.035,{name:'vitreous glaze'}));
  const matte=paint(material(0xffffff,.735,0,{name:'shell'}));
  const metal=paint(brass), wood=paint(m.oak), rough=paint(tread);
  const cloth=paint(linen), rock=paint(stoneTop), plaster=paint(m.plaster);
  const dark=paint(material(0xffffff,.39,.59,{name:'oil-rubbed metal'}));
  const label=material(0xffffff,.626,0,{map:map('refill',true),name:'Garden cooperative'});
  label.userData={alwaysOn:true,albedo:[.424,.403,.33]};
  const diffuser=luminary(0xfff9ed,4.35,0xebe8dc);
  diffuser.name='Bath · aperture';diffuser.userData={alwaysOn:true,bakePower:5.9};
  const pane=material(0x95a9a5,.338,.14,{
    roughnessMap:map('residue'),
    name:'Shower glazing',side:T.DoubleSide,transparent:true,opacity:.088,depthWrite:false
  });
  pane.forceSinglePass=true;
  pane.onBeforeCompile=shader=>{
    const u=pane.userData.reflection;
    if(!u)return;
    Object.assign(shader.uniforms,u);
    shader.fragmentShader=roomReflection+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',/*glsl*/`
      vec3 vEye=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
      vec3 paneNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
      // Air, glass and air. Sum all incoherent internal passes separately
      // for s and p polarizations, then average their intensity responses.
      const float paneIndex=1.515;
      float ci=min(1.0,abs(dot(paneNormal,vEye)));
      float ct=sqrt(1.0-(1.0-ci*ci)/(paneIndex*paneIndex));
      vec2 a=vec2(ci,paneIndex*ci),b=vec2(paneIndex*ct,ct);
      vec2 faces=(a-b)/(a+b);
      faces*=faces;
      float survive=exp(-.0148/ct);
      vec2 internal=faces*survive;
      vec2 through=(1.0-faces)*(1.0-faces)*survive/(1.0-internal*internal);
      vec2 returned=faces+internal*through;
      vec3 r=reflect(-vEye,paneNormal);
      vec3 q=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 radiancePane=sampleStudio(r,q,material.roughness);
      diffuseColor.a=1.0-dot(through,vec2(.5));
      outgoingLight=radiancePane*dot(returned,vec2(.5))/diffuseColor.a;
      #include <opaque_fragment>
    `);
  };
  const silver=material(0xd8d8d3,.053,.985,{name:'Shaving mirror'});
  function prepare(root){
    root.traverse(o=>{
      const chip=chips.get(o.material);
      if(!chip)return;
      const [finish,shade]=chip;
      const g=o.geometry;
      // A lathe's center point has one UV per meridian. Drop the empty
      // triangle in each pole quad while keeping the seam and cap normals.
      if(g.type==='LatheGeometry'){
        const p=g.attributes.position,index=g.index.array,clean=[];
        const pole=i=>p.getX(i)===0&&p.getZ(i)===0;
        for(let i=0;i<index.length;i+=3){
          const a=index[i],b=index[i+1],c=index[i+2];
          if(Number(pole(a))+Number(pole(b))+Number(pole(c))<2)clean.push(a,b,c);
        }
        if(clean.length<index.length)g.setIndex(clean);
      }
      const color=g.attributes.color || new T.BufferAttribute(new Float32Array(3*g.attributes.position.count).fill(1),3);
      for(let i=0;i<color.count;i++)
        color.setXYZ(i,color.getX(i)*shade.r,color.getY(i)*shade.g,color.getZ(i)*shade.b);
      g.setAttribute('color',color);
      o.material=finish;
    });
  }
  return {
    prepare,rock,rough,matte,glaze,wood,metal,cloth,dark,plaster,
    walnut:wood(0xb4a298),oak:wood(0xe8e1cf),shadow:matte(0x231e19),
    field:rock(),nickel:metal(0xfff2de),rim:dark(0x715f51),
    bronze:metal(0xe8c999),gun:dark(0x373531),cream:matte(0xe7e2d5),
    white:glaze(0xe7e3d8),pine:glaze(0x42615c),amber:glaze(0x683716),
    mortar:matte(0x69625b),whey:cloth(),sage:cloth(0xa1b4aa),
    label,diffuser,pane,silver
  };
}
