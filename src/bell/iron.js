import * as T from 'three';
import {rng,TAU,smooth} from '../base/space.js';
import {turn,material} from '../base/form.js';
import {mouth} from './motion.js';

const sectors=72;
// The cutting tool leaves a circular bearing surface inside the flared rim.
// Half a sector aligns the two contact flats with the swing plane.
const bore=1000*mouth/Math.cos(Math.PI/sectors);

// Meridional section in millimetres. Third column records contact wear on
// exposed ridges. The last column is the inside of the lip struck by brass.
const outer=[
  [24.46,-55.3,.32],[26.84,-55.36,.28],[27.57,-55.12,.65],
  [28.06,-54.61,.77],[28.23,-54,.17],[28.22,-53.08],[28.07,-52.73],
  [27.68,-52.49],[27.65,-52.25],[27.94,-51.95],[28,-51.56,.32],
  [27.88,-51.19,.12],[27.56,-50.92],[27.32,-50.1],
  [27.1,-47],[26.97,-43.5],[26.59,-39],[26.04,-34],[25.16,-28],
  [24.07,-22],[22.58,-16],[20.57,-10],[18.24,-4.95],[16.68,-2.41],
  [15.26,-.52],[14.12,.74],[13.93,1.2],[13.99,1.62,.31],[13.7,2.04],
  [12.92,2.29],[11.49,3.49],[9.64,4.5],[7.48,5.38],[5.64,5.94],
  [4.46,6.15],[4.14,6.42],[4.04,7.41],[3.78,7.86,.43],
  [3.27,8.01,.2],[1.53,8.01],[1.27,7.91]
];
const inside=[
  [1.18,7.63],[1.18,2.21],[1.62,1.84],[3.01,1.69],[6.04,.81],
  [9.01,-.78],[12.17,-3.26],[14.66,-6.28],[16.79,-10.31],
  [18.67,-15.17],[20.27,-20.22],[21.64,-26],[22.67,-32],[23.46,-38],
  [bore,-43],[bore,-48.23],[bore,-49.26,0,.31],[bore,-50.08,.05,.96],
  [bore,-50.91,0,.32],[bore,-51.33],[bore,-54.37,.13],
  [24.17,-54.98,.54],outer[0]
];
const profile=outer.concat(inside);

// Diffuse visibility of the circular opening as seen from the inner wall.
// The bowl is convex inside. Integrate the projected solid angle of its
// mouth with cosine-weighted hemispherical samples at each axial ring.
function opening(radius,y,nr,ny){
  if(y<=-54.4)return .96;
  let visible=0;
  const count=384;
  for(let i=0;i<count;i++){
    const angle=i*2.3999632297,t=(i+.5)/count;
    const l=Math.sqrt(t),o=Math.sqrt(1-t);
    const x=l*Math.cos(angle),z=l*Math.sin(angle);
    const r=o*nr+x*ny,dy=o*ny-x*nr;
    if(dy>=0)continue;
    const dist=(-55-y)/dy;
    if((radius+r*dist)**2+(z*dist)**2<24*24)visible++;
  }
  return .025+.975*visible/count;
}

function finish(loader){
  const sand=loader.load('/bell/sand-n.webp');
  sand.wrapS=sand.wrapT=T.RepeatWrapping;
  sand.repeat.setScalar(3/(TAU*.02823));sand.anisotropy=4;sand.updateMatrix();
  const mat=material(0xffffff,.557,.195,{
    normalMap:sand,normalScale:new T.Vector2(.421,.421),
    vertexColors:true,name:'Sand-cast iron'
  });
  mat.onBeforeCompile=s=>{
    lipVisibility(s,{value:0},false);
    s.vertexShader='attribute vec3 bellPatina; centroid varying vec3 ironAmbient;\n'+
      s.vertexShader.replace('#include <begin_vertex>','ironAmbient=bellPatina;\n#include <begin_vertex>');
    s.fragmentShader='centroid varying vec3 ironAmbient;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        float polish=clamp(ironAmbient.x,0.,1.);
        float roughnessFactor=mix(roughness,.241,polish);
      `).replace('#include <metalnessmap_fragment>',`
        float metalnessFactor=mix(metalness,.85,polish);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,.77*polish));
      `).replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        float aperture=clamp(ironAmbient.y,.015,1.);
        reflectedLight.indirectDiffuse*=aperture;
        reflectedLight.indirectSpecular*=pow(aperture,.73);
      `);
  };
  return mat;
}

export function casting(parent,assets){
  const shell=turn(parent,finish(assets.loader),[0,0,0],
    profile.map(([r,y])=>[r*.001,y*.001]),sectors);
  shell.rotation.y=Math.PI/sectors;
  const geo=shell.geometry,{position,normal}=geo.attributes;
  const patina=[],color=[],R=rng(287),stride=profile.length;
  const ambient=profile.map(([r,y],i)=>{
    if(i<outer.length)return i===8?.63:i>=37?.69:1;
    return i===stride-1?1:opening(r,y,normal.getZ(i),normal.getY(i));
  });
  const iron=new T.Color(0x394440),blue=new T.Color(0x3e5e59);
  const burnished=new T.Color(0xa29679),tone=new T.Color();
  for(let i=0;i<=sectors;i++){
    const a=i*TAU/sectors;
    for(let j=0;j<stride;j++){
      const k=i*stride+j;
      const [rad,y,w=0,band=0]=profile[j];
      if(i===sectors||j===stride-1){
        const q=i===sectors?j:i*stride;
        position.copyAt(k,position,q);
        color.push(color[3*q],color[3*q+1],color[3*q+2]);
        patina.push(patina[3*q],patina[3*q+1],patina[3*q+2]);
        continue;
      }
      const rubbed=smooth(.79,.99,Math.abs(Math.cos(a+Math.PI/sectors)));
      const wear=Math.min(1,w*R(.46,1.23)+band*rubbed*R(.8,1.1));
      const stain=Math.sin(3*a+.05*y)+.54*Math.sin(13*a-.16*y)+.33*Math.sin(25*a+.3*y);
      const tint=smooth(.31,1.94,stain+R(-.2,.2));
      tone.copy(iron).lerp(blue,tint).multiplyScalar(R(.79,1.16)).lerp(burnished,wear);
      color.push(tone.r,tone.g,tone.b);
      patina.push(wear,ambient[j],Number(j>=outer.length));
      // Small casting variation stays outside the machined contact zone.
      if(j<outer.length&&rad>5){
        const dr=(.059*Math.sin(3*a+.016*y)+.026*Math.sin(11*a+.051*y)+R(-.013,.013))*.001;
        const dy=.000068*Math.cos(3*a-.028*y);
        position.setXYZ(k,position.getX(k)+dr*Math.sin(a),position.getY(k)+dy,position.getZ(k)+dr*Math.cos(a));
      }
    }
  }
  geo.setAttribute('bellPatina',new T.Float32BufferAttribute(patina,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  const sum=new T.Vector3(),other=new T.Vector3();
  for(let i=0;i<=sectors;i++){
    const j=i*stride,k=j+stride-1;
    sum.fromBufferAttribute(normal,j).add(other.fromBufferAttribute(normal,k)).normalize();
    normal.setXYZ(j,...sum);normal.setXYZ(k,...sum);
  }
  return shell;
}

// A static room shadow texel can span the thickness of this casting.
// Test each incident beam against the swinging mouth before lighting the
// inner surface or the clapper. The sphere can hang below the lip.
function lipVisibility(shader,angle,bead){
  shader.uniforms.tongueSlope=angle;
  shader.vertexShader=`
    uniform float tongueSlope;
    centroid varying vec3 mouthOrigin;
    centroid varying vec3 mouthAxis;
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 raised=vec3(0.,cos(tongueSlope),-sin(tongueSlope));
    mouthOrigin=(modelViewMatrix*vec4(-.0553*raised,1.)).xyz;
    mouthAxis=mat3(modelViewMatrix)*raised;
  `);
  shader.fragmentShader=`
    centroid varying vec3 mouthOrigin;
    centroid varying vec3 mouthAxis;
  `+shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
    #include <lights_physical_pars_fragment>
    void chimeDirect(const in IncidentLight beam,const in vec3 p,
      const in vec3 N,const in vec3 V,const in vec3 coat,
      const in PhysicalMaterial m,inout ReflectedLight result){
      vec3 start=p-mouthOrigin;
      float y=dot(start,mouthAxis),rise=dot(beam.direction,mouthAxis);
      float plane=y/(rise+(rise>=0.?1.:-1.)*.00001);
      vec3 exitPoint=start-plane*beam.direction;
      float distanceToAxis=length(exitPoint);
      float visible=y>=0. ?
        (rise<0.?1.-smoothstep(.0236,.0243,distanceToAxis):0.) :
        (rise>0.?smoothstep(.0276,.0286,distanceToAxis):1.);
      IncidentLight light=beam;
      light.color*=mix(1.,visible,${bead?'1.':'clamp(ironAmbient.z,0.,1.)'});
      RE_Direct_Physical(light,p,N,V,coat,m,result);
    }
    #undef RE_Direct
    #define RE_Direct chimeDirect
  `);
}

export function spun(sand){
  const angle={value:0};
  const surface=material(0x86684d,.395,.686,{
    name:'Spun brass',normalMap:sand,normalScale:new T.Vector2(.116,.116)
  });
  surface.onBeforeCompile=s=>{
    lipVisibility(s,angle,true);
    s.vertexShader='centroid varying float beadWear;\n'+
      s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float latitude=abs(position.y+.054692);
        beadWear=(1.-smoothstep(.00012,.0017,latitude))*smoothstep(.007,.009,abs(position.z));
      `);
    s.fragmentShader='centroid varying float beadWear;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb*=1.+.65*beadWear;
      `).replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=roughness-.111*beadWear;
      `).replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        float height=dot(-vViewPosition-mouthOrigin,mouthAxis);
        float opening=1.-smoothstep(-.004,.006,height);
        float downward=smoothstep(-.7,.2,-dot(normal,mouthAxis));
        float access=.15+.85*max(.49*downward,opening);
        reflectedLight.indirectDiffuse*=access;
        reflectedLight.indirectSpecular*=access;
      `);
  };
  return {surface,angle};
}
