import * as T from 'three';
import {add,group,box,cyl,peg,wire,ring,turn,ball,luminary} from '../base/form.js';
import {rng,TAU,smooth} from '../base/space.js';

function paperBody(){
  // Meridian parameter follows the surface, so the split bamboo courses
  // do not bunch together at the shoulder. Each shoulder has a slightly
  // different radius. The outline dips a little between the courses.
  const rand=rng(42207),sectors=80,ribs=32;
  const cells=4,rows=ribs*cells;
  const g=new T.BufferGeometry();
  const verts=[],uv=[],color=[],indices=[];
  const warp=Array.from({length:ribs+2},()=>rand(-.23,.23));
  for(let j=0;j<=rows;j++)for(let i=0;i<=sectors;i++){
    const u=i/sectors,v=j/rows,theta=u*TAU;
    const r0=j/cells,which=Math.floor(r0),s=r0-which;
    const perturb=(warp[which]*(1-s)+warp[which+1]*s+.13*Math.sin(v*30+3*theta)+.07*Math.cos(v*16+theta*6))/ribs;
    const p=v+perturb*Math.sin(Math.PI*v)**.4;
    const q=(p-.505)*2.673;
    const year=Math.pow(Math.sin(Math.PI*v),.7);
    const rib=Math.sin(q),waist=1+.029*Math.cos(6*theta)*year;
    const hold=(.987+.094*rib)*waist;
    const radius=.36*Math.cos(q)*hold;
    const fold=.0012*Math.cos(Math.PI*2*s)-.0011;
    const f=.00095*Math.sin(23*theta+19*v)+.00028*Math.sin(theta*39+v*71);
    const r=radius+.92*(fold+f)*year*Math.cos(q);
    const y=.193*rib+(fold+f)*year*Math.sin(q)+.0123*Math.cos(2.8*q-.18);
    const opacity=.94+.046*Math.sin(v*9-3*theta)+.018*Math.sin(theta*7-4*v);
    const shade=opacity*(j%cells===0?.76:1);
    verts.push(r*Math.sin(theta),y,r*Math.cos(theta));
    uv.push(.27*6*u,.845*(v+.12));
    color.push(shade,shade,shade);
    if(i<sectors&&j<rows){
      const a=j*(sectors+1)+i,b=a+1,c=a+sectors+1;
      indices.push(a,b,c,c,b,c+1);
    }
  }
  g.setIndex(indices);
  for(const [key,arr,stride] of [['position',verts,3],['uv',uv,2],['color',color,3]])
    g.setAttribute(key,new T.Float32BufferAttribute(arr,stride));
  g.computeVertexNormals();
  const layer=g.attributes.normal;
  for(let j=0;j<=rows;j++){
    const a=j*(sectors+1),b=a+sectors;
    const around=new T.Vector3().fromBufferAttribute(layer,a).add(new T.Vector3().fromBufferAttribute(layer,b)).normalize();
    layer.setXYZ(a,around.x,around.y,around.z);
    layer.setXYZ(b,around.x,around.y,around.z);
  }
  return {surface:g,lower:[verts[2],verts[1]],upper:[verts.at(-1),verts.at(-2)]};
}

export function pendant(room,m,assets){
  const g=group(room,'Mulberry fibre • koi lantern',[1.352,2.167,-1.08]);
  const shell=assets.surface('linen',{normalScale:.153,roughness:.978,
    vertexColors:true,color:0xfffbf3,emissive:0xffcb8d,emissiveIntensity:1.74,side:T.DoubleSide});
  shell.name='Mulberry';
  shell.userData.bakePower=.635;
  shell.onBeforeCompile=s=>{
    // White paper also scatters light towards the unlit hemisphere.
    s.fragmentShader=s.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance*=diffuseColor.rgb*(1.-.095*cos(vMapUv.y*9.));
      `).replace('#include <opaque_fragment>',`
        vec3 bounced=reflectedLight.indirectDiffuse;
        outgoingLight+=diffuseColor.rgb*.215*bounced;
        #include <opaque_fragment>
      `);
  };
  // This shader uses the static light map in the finished room.
  const {surface,lower,upper}=paperBody();
  add(g,surface,shell);
  for(const [r,y] of [lower,upper]){
    ring(g,m.dark,[0,y,0],r,.0036,undefined,64);
    ring(g,m.brass,[0,y+.003,0],r-.002,.0018,undefined,64);
  }
  const [r,y]=upper;
  for(let i=0;i<3;i++){
    const a=i*TAU/3;
    peg(g,m.metal,[0,y+.015,0],[r*Math.sin(a),y,r*Math.cos(a)],.00184,9);
  }
  // Woven supply, ferrule, rose and strain relief.
  cyl(g,m.metal,[0,.49,0],.0037,.636,18);
  cyl(g,m.fumed,[0,.814,0],.073,.039,42);
  cyl(g,m.oil,[0,.793,0],.065,.008,42);
  cyl(g,m.champagne,[0,.78,0],.013,.03,26);
  cyl(g,m.oil,[0,.189,0],.012,.062,24);
  cyl(g,m.brass,[0,.169,0],.022,.021,32);
  cyl(g,m.enamel,[0,.13,0],.03,.083,36);
  ball(g,m.night,[0,.043,0],[.06,.073,.06],36);
  return g;
}
