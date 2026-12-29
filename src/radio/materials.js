import * as T from 'three';
import {material,box,turn} from '../base/form.js';
import {roomReflection} from '../light/reflection.js';

export const X90=[Math.PI/2,0,0];
export const printAreas={
  album:[8,8,496,496],dial:[520,8,496,496],
  spines:[[8,520,688,77],[8,614,688,85],[8,716,688,67]],
  pages:[8,800,688,120],badge:[8,938,354,75],tuning:[380,938,316,75],
  repair:[716,520,300,148],book:[716,688,300,326]
};

// Single-surface model of two uncoated interfaces. Keep the view-dependent
// reflection in radiance units through the renderer's transparent draw.
function groundGlass(){
  const lens=material(0xf2f5e9,.058,0,{
    name:'Lens glass',transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.08
  });
  lens.forceSinglePass=true;
  lens.onBeforeCompile=function(s){
    Object.assign(s.uniforms,this.userData.reflection||{
      uStudio:{value:null},uStudioWeight:{value:0},uStudioCenter:{value:new T.Vector3()}
    });
    s.fragmentShader=roomReflection+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 lensN=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 lensV=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
      vec3 lensP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      float singleFace=.039+.961*pow(1.-min(1.,abs(dot(lensV,lensN))),5.);
      float fresnel=2.*singleFace/(1.+singleFace);
      vec3 gloss=sampleStudio(reflect(-lensV,lensN),lensP,.058);
      diffuseColor.a=min(.999,fresnel+.012);
      outgoingLight=(fresnel*gloss+min(vec3(8.),reflectedLight.directSpecular)
        +.011*reflectedLight.indirectDiffuse)/diffuseColor.a;
      #include <opaque_fragment>
    `);
  };
  return lens;
}

// The lamp's broad opal diffuser is thicker at both turned edges. Bake the
// mean power and retain the gentler center-to-edge roll-off for direct views.
function opal(){
  const n=64,gradient=new Uint8Array(n*4);
  for(let i=0;i<n;i++){
    const t=i/(n-1),edge=Math.abs(t-.53);
    const ratio=Math.max(.39,.955-1.91*edge*edge);
    gradient.set([255*ratio,255*ratio,255*ratio,255],4*i);
  }
  const emission=new T.DataTexture(gradient,1,n);
  emission.magFilter=T.LinearFilter;emission.minFilter=T.LinearFilter;emission.needsUpdate=true;
  const opal=material(0xe4dece,.32,0,{
    name:'Reading globe',emissive:0xffc077,emissiveIntensity:4.15,emissiveMap:emission
  });
  opal.userData.bakePower=3.45;
  return opal;
}

export function materials({loader,surface},m){
  const load=(file,srgb=true,repeat=0)=>{
    const map=loader.load('/radio/'+file+'.webp');
    if(file==='contact')map.format=T.RedFormat;
    map.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
    map.anisotropy=4;
    if(repeat){
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.repeat.setScalar(1/repeat);
    }
    map.updateMatrix();
    return map;
  };
  const ink=material(0xffffff,.75,0,{name:'East Bank • print',map:load('press')});
  ink.userData.albedo=[.302,.242,.16];
  const grille=material(0xffffff,.833,0,{
    name:'Spun willow',map:load('wool',true,.029),normalMap:load('wool-n',false,.029)
  });
  grille.userData.albedo=[.086,.056,.032];
  const clock=material(0xffffff,.53,0,{name:'Dial wax',map:ink.map,emissiveMap:ink.map,emissive:0xffc274,emissiveIntensity:.026});
  clock.userData.albedo=[.58,.54,.39];clock.userData.bakePower=0;
  const ember=material(0x57230d,.244,.02,{name:'Receiver light',emissive:0xff921e,emissiveIntensity:0});
  return {
    ...m,ink,grille,clock,ember,contact:load('contact',false),lens:groundGlass(),opal:opal(),
    oilOak:surface('oak',{name:'Oil-rubbed oak',color:0xc3ae9c,normalScale:.56}),
    lacquer:material(0x31433d,.306,.11,{name:'Sage enamel'}),
    second:material(0xb2321f,.345,.19,{name:'Oxide orange'}),
    leather:surface('weave',{name:'Clothbound • red',color:0xf8a075,normalScale:.56})
  };
}

export function region(geometry,[x,y,w,h],face=null){
  const uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++){
    let u=uv.getX(i),v=uv.getY(i);
    if(face!==null){
      const f=Math.floor(6*i/uv.count);
      if(f!==face){
        // Fold the edge pigment around the cardboard.
        if(f<2)u=f===0?.997:.003;
        else if(f===2)v=.994;
        else if(f===3)v=.006;
        else if(f===4)v=.006;
        else v=.994;
      }
    }
    uv.setXY(i,(x+u*w)/1024,1-(y+(1-v)*h)/1024);
  }
}
export function board(g,mat,p,d,area,face=4,rot,name='Print'){
  const piece=box(g,mat,p,d,0,{normalised:true,rot,name});
  region(piece.geometry,area,face);
  return piece;
}
export function bezel(g,mat,p,profile,n=48){
  const piece=turn(g,mat,p,profile,n);
  piece.rotation.x=Math.PI/2;return piece;
}
