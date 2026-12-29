// Silhouettes through the glazed front retain depth on an oblique approach.
import {group,material} from '../base/form.js';
import {batchRoom} from '../light/batch.js';
import {B,C,P,Q,R,art,AX,AZ,flat,right,signs} from './supply.js';

export function distantRoom(p){
  const g=group(null,'LOOP · from the promenade');
  const tone=material(0xffffff,.74,.047,{vertexColors:true,emissive:0xffe8c0,emissiveIntensity:.207});
  tone.name='LOOP · room beyond the glass';
  tone.userData.lantern=.20;
  tone.customProgramCacheKey=()=> 'loop-distant-interior';
  tone.onBeforeCompile=s=>{
    // The distant shells have no lightmaps. Approximate the diffuse view
    // of the doorway and account for the cornice shielding the ceiling.
    const common='varying vec3 loopLocal;\n';
    s.vertexShader=common+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      loopLocal=position;
    `);
    s.fragmentShader=common+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float portal=4./(4.+loopLocal.z*loopLocal.z);
      float soffit=1.-.58*smoothstep(3.05,3.83,loopLocal.y);
      float jamb=.762+.238*smoothstep(0.,.72,2.86-abs(loopLocal.x));
      float rail=.23+.77*smoothstep(.1,1.09,loopLocal.y);
      diffuseColor.rgb*=vec3(1.,.94,.856)*soffit*jamb*(.388+.185*portal);
      float floorReceive=.82*(1.-smoothstep(.016,.135,loopLocal.y));
      totalEmissiveRadiance*=vColor.rgb*soffit*jamb*max(rail,floorReceive);
    `);
  };
  const print={paper:p.paper.clone()};
  print.paper.color.multiplyScalar(.61);
  print.paper.emissiveMap=print.paper.map;
  print.paper.emissive.set(0xffdfb6);print.paper.emissiveIntensity=.154;
  print.paper.userData.lantern=.269;
  const t=hex=>({mat:tone,rgb:p.matte(hex).rgb});
  const rock=t(0x757169),paint=t(0xa49b89),ink=t(0x282929),honey=t(0xb57940);
  const indigo=t(0x253c46),oak=t(0x95613d),rubber=t(0x1f201f),gray=t(0x908e82);
  const red=t(0xa64c32),ash=t(0xaf8961),teal=t(0x285659);
  B(g,rock,[0,3.973,-2.679],[5.998,.246,5.242]);
  Q(g,rock,[0,0,-2.679],[5.998,5.242],flat);
  B(g,paint,[0,1.925,-5.224],[5.998,3.85,.152]);
  for(const s of signs){
    B(g,paint,[s*2.929,1.925,-2.603],[.14,3.85,5.09]);
    B(g,indigo,[s*2.833,.544,-2.61],[.051,1.088,5.061]);
    B(g,ink,[s*1.274,1.148,-.088],[.063,2.296,.060]);
    for(const z of [-1.05,-3.722]){
      B(g,ink,[s*1.23,3.214,z],[2.016,.072,.129]);
      Q(g,p.lamp,[s*1.23,3.169,z],[1.939,.095],AZ);
    }
  }
  for(const z of [-1.05,-3.722]){
    B(g,ink,[0,3.62,z],[5.71,.13,.117]);
    for(const s of signs)B(g,ink,[s*2.108,3.398,z],[.021,.376,.021]);
  }
  B(g,ink,[0,2.35,-.115],[2.685,.115,.114]);
  C(g,gray,[2.547,3.365,-2.86],.126,4.57,10,AZ);
  B(g,rubber,[-.27,.004,-2.322],[1.95,.008,.591]);
  // Bench, stock, and the large masses interrupting the dark steel face.
  B(g,indigo,[-.535,.447,-4.74],[4.465,.89,.745]);
  B(g,oak,[-.535,.919,-4.742],[4.49,.066,.767]);
  for(const y of [.304,.499,.621,.734,.835]){
    B(g,gray,[-.535,y,-4.336],[4.357,.016,.022]);
  }
  for(const x of [-1.928,-.846,-.071,.794]){
    B(g,rubber,[x,.493,-4.316],[.026,.747,.024]);
  }
  B(g,indigo,[-.535,1.645,-5.121],[4.35,1.143,.052]);
  B(g,indigo,[-.535,2.263,-4.95],[4.478,.082,.386]);
  for(const y of [1.38,1.614,1.847]){
    for(let j=0;j<4;j++){
      const x=-1.49+.202*j;
      B(g,j===3?teal:red,[x,y,-4.962],[.183,.12,.217]);
      B(g,ash,[x,y-.02,-4.85],[.131,.036,.009]);
    }
  }
  for(let i=0;i<7;i++)B(g,gray,[-2.56+.075*i,1.85+i*.011,-5.073],[.024,.32-i*.022,.013]);
  for(const x of [-1.607,-.684,.486]){
    B(g,rubber,[x,1.66,-5.076],[.028,1.10,.015]);
  }
  for(let i=0;i<5;i++){
    B(g,i%2?red:ash,[-.57+i*.151,1.91,-5.065],[.063,.177,.026]);
    B(g,i%2?teal:red,[-2.492+i*.073,1.378,-5.053],[.044,.197,.05]);
  }
  B(g,gray,[-.284,1.36,-5.054],[.55,.062,.042]);
  B(g,teal,[-2.162,1.156,-4.67],[.125,.452,.219]);
  B(g,ash,[.962,1.337,-5.028],[.402,.099,.045]);
  R(g,ink,[.767,1.817,-5.049],.162,.01,null,15,4);
  R(g,red,[1.19,1.817,-5.052],.139,.01,null,15,4);
  for(const x of [-1.607,.537])Q(g,p.lamp,[x,2.194,-4.862],[1.841,.078],AZ);
  B(g,teal,[.812,1.058,-4.51],[.162,.212,.282]);
  B(g,indigo,[2.276,1.301,-4.841],[1.001,2.602,.52]);
  for(let i=0;i<6;i++)B(g,i===4?red:ash,[2.276,.242+i*.39,-4.637],[.861,.31,.164]);
  for(const y of [.242,.632,1.79,2.183]){
    B(g,ink,[2.274,y,-4.55],[.024,.317,.017]);
    for(const s of signs)B(g,gray,[2.274+s*.211,y,-4.544],[.118,.054,.017]);
  }
  B(g,ink,[.507,2.912,-5.134],[1.793,.441,.032]);
  art(g,print,'track',[.507,2.912,-5.11],1.743,.392);
  R(g,rubber,[-2.083,2.888,-5.069],.328,.026,null,22,5);
  R(g,gray,[-1.103,2.888,-5.069],.31,.014,null,22,5);
  B(g,oak,[-2.838,1.765,-3.29],[.035,1.086,.847]);
  art(g,print,'shell',[-2.818,1.765,-3.29],.79,1.028,right);
  // The repair silhouette deliberately keeps the gap between bike and wheel.
  B(g,indigo,[-2.389,.43,-1.397],[.83,.86,1.93]);
  B(g,oak,[-2.389,.88,-1.397],[.846,.066,1.944]);
  R(g,rubber,[-2.27,1.364,-1.37],.329,.024,right,24,5);
  B(g,teal,[-2.27,.939,-1.388],[.454,.052,.488]);
  P(g,ink,[-2.15,.977,-1.515],[-2.15,1.364,-1.37],.025,6);
  C(g,gray,[-2.27,1.364,-1.37],.048,.266,9,AX);
  P(g,gray,[-2.642,.913,-.787],[-2.578,1.515,-.671],.014,6);
  P(g,gray,[-2.578,1.515,-.671],[-2.403,1.885,-1.051],.014,6);
  C(g,teal,[-2.372,1.789,-1.063],.104,.155,10,null,.03);
  B(g,ink,[-.43,.014,-3.488],[.755,.028,.69]);
  C(g,indigo,[-.43,.711,-3.488],.05,1.421,8);
  C(g,ink,[-.43,1.42,-3.274],.041,.428,8,AZ);
  R(g,rubber,[-.747,.970,-3.06],.329,.024,null,26,5);
  const at=(x,y)=>[x,y,-3.06];
  const bb=at(-.285,.91),s=at(-.464,1.55),h=at(.218,1.43);
  for(const [a,b,r,m] of [[bb,s,.021,red],[bb,h,.034,red],[at(-.747,.97),s,.013,red],
    [at(-.747,.97),bb,.018,ink],[h,at(.393,.97),.017,red],[h,at(.226,1.674),.019,ink],
    [at(-.997,1.371),at(-.628,1.371),.014,ink]]){
    P(g,m,a,b,r,6);
  }
  for(let i=0;i<6;i++){
    const x=.304*Math.cos(i*.5236),y=.304*Math.sin(i*.5236);
    P(g,gray,at(-.747+x,.97+y),at(-.747-x,.97-y),.003,3);
  }
  for(let i=0;i<6;i++){
    const f=i*.52,b=(i+1)*.52;
    P(g,ink,at(.393+.378*Math.cos(f),.97+.378*Math.sin(f)),
      at(.393+.378*Math.cos(b),.97+.378*Math.sin(b)),.013,5);
  }
  C(g,ink,at(.207,1.69),.015,.611,6,AZ);
  C(g,ink,bb,.094,.068,10,AZ);
  B(g,rubber,s,[.258,.068,.154]);
  B(g,ash,[.185,1.503,-2.848],[.091,.134,.007]);
  B(g,indigo,[2.741,.991,-2.507],[.064,1.03,.456]);
  B(g,ink,[2.73,1.478,-3.266],[.197,.339,.334]);
  for(const pair of [
    [[2.676,1.9,-3.35],[2.676,2.43,-3.507]],[[2.676,1.9,-3.35],[2.676,2.28,-2.909]],
    [[2.676,2.43,-3.507],[2.676,2.435,-2.967]],[[2.676,2.435,-2.967],[2.676,1.963,-2.77]],
    [[2.676,2.43,-3.507],[2.676,1.963,-3.787]],[[2.676,1.963,-3.787],[2.676,1.9,-3.35]]
  ])P(g,honey,...pair,.015,5);
  B(g,oak,[2.064,.521,-1.658],[1.324,.96,.684]);
  for(let j=0;j<13;j++)B(g,ink,[1.48+j*.097,.559,-1.314],[.021,.839,.013]);
  B(g,ash,[2.064,1.027,-1.658],[1.405,.062,.743]);
  art(g,print,'stencil',[2.064,.584,-1.302],.561,.166);
  B(g,teal,[2.429,1.218,-1.441],[.233,.318,.009]);
  batchRoom(g);
  return g;
}
