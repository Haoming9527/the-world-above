import * as T from 'three';
import {TAU,mix} from '../base/space.js';
import {swatch} from '../intake/finish.js';
import {coat} from './finish.js';
import {half,pi,signs} from './site.js';
import {west,westBays} from './gallery.js';

function paper(k){
  const map=name=>{
    const t=k.app.depot.loader.load('/lido/'+name+'.webp');
    t.anisotropy=4;
    if(name==='vine')t.colorSpace=T.SRGBColorSpace;
    return t;
  };
  const mat=new T.MeshStandardMaterial({map:map('vine'),normalMap:map('vine-n'),
    normalScale:new T.Vector2(.76,.76),side:T.DoubleSide,alphaTest:.374,alphaToCoverage:true});
  mat.userData={albedo:[.089,.135,.061],lidoLeaf:true};
  coat(mat,'Paper flowers',false,'bougainvillea');
  const base=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    base(shader);
    shader.vertexShader='uniform float uTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float weight=fract(uv.y*3.);
      float sway=sin(position.x*.483-position.z*.641+uTime*1.294);
      float flutter=sin(dot(position,vec3(3.38,4.65,-2.94))+3.04*uTime);
      transformed+=weight*(vec3(.017,.001,-.014)*sway+vec3(.004,.007,-.004)*flutter);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('vec3 irradianceAt(){return lidoLight;}',
      'vec3 irradianceAt(){return lidoLight+vec3(.065,.081,.094);}');
  };
  return swatch(mat,0xfffbe9,.875,0,1.286);
}

// The atlas supplies the miniature petals. The articulated branch, hanging
// tendrils and overlapping folds are geometry with their own bearings.
const down=new T.Vector3(0,-1,0);
const along=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3();
const at=new T.Vector3(),n=new T.Vector3();
function leaves(k,leaf,p,dir,width,flower,tilt){
  const t=k.rng;
  along.copy(dir).normalize();
  across.set(t(-1,1),t(-1,1),t(-1,1)).cross(along).normalize();
  if(across.y<0)across.negate();
  across.applyAxisAngle(along,tilt);
  normal.crossVectors(across,along).normalize();
  const id=4*Math.floor(flower)+Math.floor(t(0,4)),u0=id%4,v0=Math.floor(id/4);
  const sag=t(-.117,.15),curl=t(-.173,.063),height=width*t(.96,1.284);
  k.grid(leaf,2,2,(u,v)=>{
    const x=u-.5;
    at.copy(p).addScaledVector(across,x*width)
      .addScaledVector(along,(v-.051)*height)
      .addScaledVector(normal,width*(sag*x*x*3.3+curl*v*v))
      .addScaledVector(down,v*v*.047);
    n.copy(normal).addScaledVector(across,-6.6*sag*x)
     .addScaledVector(along,-2.1*curl*v).normalize();
    return [at.toArray(),n.toArray(),[(u0+.021+.958*u)/4,1-(v0+.979-.958*v)/3],.854+.146*v];
  },{xs:2,ys:2,tone:t(.735,1.173)});
}
function tip(k,leaf,p,size,heavy){
  const t=k.rng;
  const count=heavy?5:3;
  for(let j=0;j<count;j++){
    const a=TAU*j/count+t(-.58,.58),y=t(-1.31,.687);
    const bloom=t()<.43?0:heavy&&t()<.73?2:1;
    leaves(k,leaf,p,new T.Vector3(Math.cos(a),y,Math.sin(a)),size*t(.693,1.068),bloom,t(-1.5,1.5));
  }
}
const curve=points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
function branch(k,leaf,points,thick,flower=true){
  const path=curve(points),span=path.getLength(),t=k.rng;
  const subdivisions=Math.ceil(span/.27);
  k.detail(1,()=>k.tube(k.p.walnut,points,thick,{curve:path,segs:subdivisions+1,seg:5}));
  const start=flower?1:2;
  for(let j=start;j<=subdivisions;j++){
    const v=(j+t(-.36,-.007))/subdivisions;
    const p=path.getPointAt(v);
    const strongly=flower&&v>.297&&Math.sin(v*16.72+points[0][2])>-.361;
    tip(k,leaf,p,t(.328,.586),strongly);
    if(j<2||!strongly||t()>.58)continue;
    // Soft new shoots fall clear of the wood. Their ends are trimmed where
    // they would reduce the passing clearance below the open arches.
    const dz=t(-.316,.316),dx=t(-.341,.341),drop=Math.min(p.y-2.617,t(.367,1.176));
    if(drop<.223)continue;
    const bent=p.clone().add(new T.Vector3(dx*.793,-drop*.38,dz*.793));
    const end=p.clone().add(new T.Vector3(dx,-drop,dz));
    k.detail(1,()=>k.tube(k.p.walnut,[p.toArray(),bent.toArray(),end.toArray()],.008,{seg:4,segs:5}));
    for(let l=0;l<3;l++){
      const a=l*TAU/3+t(-.42,.55),b=bent.clone().lerp(end,l/3);
      leaves(k,leaf,b,new T.Vector3(Math.cos(a),-1.56,Math.sin(a)),t(.313,.462),l===2?2:1,t(-.894,1.37));
    }
  }
}

function urn(k,x,z){
  const p=k.p;
  k.circle(x,z,.342,-.061,.696);
  const tube=(m,a,b,r,d)=>k.rod(m,[x,a,z],[x,b,z],r,{seg:16,rows:2,taper:d/r,open:true});
  tube(p.slate,0,.117,.242,.232);
  tube(p.caramel,.117,.527,.232,.328);
  tube(p.jade,.527,.61,.328,.336);
  tube(p.caramel,.61,.637,.336,.337);
  k.rod(p.mulch,[x,.526,z],[x,.608,z],.331,{seg:16,rows:1});
  k.orb(p.mulch,x,.602,z,[.319,.043,.319],{seg:12,rows:5});
  k.detail(1,()=>{
    for(const [y,r] of [[.127,.244],[.517,.335],[.636,.339]])
      k.ring(p.coral,x,y,z,r,.015,{seg:18,cross:5,rot:[half,0,0]});
  });
}
function root(k,leaf,x,z,s,vines,alongRow){
  const p=k.p,t=k.rng,delta=s*.492;
  const sign=z<0?-1:1;
  const side=Math.abs(z)<4?sign:Math.abs(z)>13?-sign:alongRow;
  const u=x+s*t(.367,.634),v=z+side*t(.772,.988);
  urn(k,u,v);
  const points=[
    [u,.589,v],[u-s*.116,.889,v-.083*side],[x+.315*s,1.235,z+.271*side],
    [x+.31*s,1.632,z+.012*side],[x+.348*s,1.963,z-.167*side],
    [x+.441*s,2.177,z-.114*side],[x+.428*s,2.546,z+.099*side],
    [x+.443*s,2.922,z+.206*side],[x+.435*s,3.443,z+.079*side]
  ];
  for(let j=1;j<points.length;j++){
    const pt=points[j];
    const free=Math.min(.208,.073+.043*j);
    pt[0]+=s*t(-.014,.101);pt[1]+=t(-.09,.114);pt[2]+=t(-free,free);
  }
  // Lobes and a progressive taper break the round section of the main
  // old cane. The younger stem remains separately bound to its support.
  const wood=curve(points),length=wood.getLength(),width=t(.054,.088),drift=t(1,5);
  k.grid(p.root,10,24,(u,v)=>{
    const tangent=wood.getTangentAt(v);
    const U0=new T.Vector3(0,0,1).cross(tangent).normalize();
    const V0=new T.Vector3().crossVectors(tangent,U0);
    const a=TAU*u,angle=a+v*drift;
    const r=width*(1-.433*v+.099*Math.sin(3*angle)+.081*Math.sin(2*angle+v*1.3));
    const normal=U0.multiplyScalar(Math.cos(a)).addScaledVector(V0,Math.sin(a));
    return [wood.getPointAt(v).addScaledVector(normal,r).toArray(),normal.toArray(),[u*.388,v*length]];
  },{xs:2,ys:2});
  const count=Math.floor(t(5,12));
  for(let j=0;j<count;j++){
    const a=TAU*(j+t(-.38,.34))/count,r=t(.134,.232);
    leaves(k,leaf,new T.Vector3(u+r*Math.cos(a),.618,v+r*Math.sin(a)),
      new T.Vector3(Math.cos(a),t(.412,1.655),Math.sin(a)),t(.146,.279),0,t(-.687,.723));
  }
  if(t()>.446){
    const a=points[1],b=points[3];
    const lower=[u+.112*s,.599,v-.131*side];
    const end=[x+s*.617,1.258,z+.184*side];
    k.detail(1,()=>k.tube(p.root,[lower,[a[0]+s*.029,.938,v-.191*side],end,b],.022,{segs:10,seg:5}));
    tip(k,leaf,new T.Vector3(...end),.294,false);
  }
  k.detail(1,()=>{
    const supple=points.map(([a,b,c],i)=>[a+.05*Math.sin(2.1*i),b+.01,c+.06*Math.cos(i*2.1)]);
    k.tube(p.root,supple,.023,{seg:6,segs:26});
  });
  // Two saddles tie the old cane to the pier. The base stays independent
  // of the render, making replacement possible without damaging the arch.
  for(const y of [2.538,2.941])k.detail(2,()=>{
    const b=y<2.7?.1:.204;
    k.ring(p.green2,x+.435*s,y,z+b*side,.1,.007,{seg:10,cross:4,rot:[half,0,0]});
    k.box(p.bronze,x+.351*s,y,z+b*side,.075,.035,.027);
  });
  const main=x+delta;
  for(const dir of vines){
    const d=t(.654,.982),end=dir*3.79*d;
    branch(k,leaf,[points[6],[main,3.114,z+.37*dir],[main+.069*s,3.583,z+.96*dir],
      [main-.048*s,3.887,z+1.723*dir],[main-.014*s,3.912,z+2.377*dir],
      [main+.077*s,3.674,z+end]],.024);
  }
  if(alongRow){
    const end=t(2.184,4.089),f=alongRow;
    branch(k,leaf,[points.at(-1),[x+.647*s,3.825,z-.139*f],
      [x+.872*s,4.329,z],[x+1.597*s,4.454,z+.35*f],[x+end*s,4.382,z+.638*f]],.032,true);
    branch(k,leaf,[[x+.872*s,4.329,z],[x+.81*s,4.425,z+1.115*f],
      [x+1.74*s,4.461,z+2.041*f],[x+1.56*s,4.41,z+2.775*f]],.017,false);
  }
  if(Math.abs(z)<4){
    branch(k,leaf,[points.at(-1),[x+.416*s,4.068,z-.592*sign],
      [x+.414*s,4.72,z-1.267*sign],[x+.457*s,5.116,z-1.984*sign]],.021,false);
  }
  // A few attached leaves nearer the floor, off the clear walk.
  for(let j=0;j<5;j++){
    const u=points[Math.floor(t(2,6))];
    const f=Math.sign(u[2]-z);
    leaves(k,leaf,new T.Vector3(...u),new T.Vector3(s,.743,f),t(.293,.463),j===1?1:0,t(-.41,1.448));
  }
  k.detail(2,()=>{
    const bract=swatch(k.p.unbleached.mat,0xc73364,.912);
    for(let j=0;j<12;j++){
      const a=t(0,TAU),r=t(.43,1.323);
      const bx=u+r*Math.cos(a),bz=v+r*Math.sin(a);
      k.frame(bx,.0074,bz,t(0,TAU),()=>{
        k.grid(bract,2,2,(u,v)=>{
          const w=.012*Math.sin(v*pi),y=.003*(v+.73*(u-.5)**2);
          return [[w*(u-.5)*2,y,-v*.028],[0,1,0],[u*.02,v*.023]];
        });
      });
    }
  });
}

export function vines(k){
  const leaf=paper(k);
  k.detail(0,()=>{
    for(const s of signs){
      const x=west[+(s<0)];
      root(k,leaf,x,3.318,s,[1],1);
      root(k,leaf,x,-3.318,s,[-1],-1);
      root(k,leaf,x,10.898,s,[1,-1],-1);
      if(s>0)root(k,leaf,x,-10.898,s,[1,-1],1);
      else root(k,leaf,x,-7.108,s,[-1],-1);
    }
  });
  k.shot('branch',-16.82,0,-6.207,-18.647,3.848,-5.034);
  k.shot('paper',-14.76,0,5.309,-14.396,2.305,3.493);
  k.shot('vineyard',-10.93,0,7.94,-16,2.192,4.475);
}

// The district depth pass is independent of the beauty material. Share
// the cutout shape with it so the vine casts filtered shadows.
export function shade(k,mesh){
  const m=new T.ShaderMaterial({
    uniforms:{image:{value:mesh.material.map}},side:T.DoubleSide,
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 st;
      varying vec3 vP;
      void main(){
        st=uv;vP=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 st;
      varying vec3 vP;
      uniform sampler2D image;
      void main(){
        #include <logdepthbuf_fragment>
        if(texture2D(image,st).a<.28)discard;
        float d=floor(length(vP-cameraPosition)*640.);
        gl_FragColor=vec4(mod(floor(d*vec3(1./65536.,1./256.,1.)),256.)/255.,1.);
      }
    `
  });
  const caster=new T.Mesh(mesh.geometry,m);
  k.app.shadows.scene.add(caster);
}
