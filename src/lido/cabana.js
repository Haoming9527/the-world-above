import * as T from 'three';
import {smooth,mix,tangentAt} from '../base/space.js';
import {BODY} from '../controls/physics.js';
import {swatch} from '../intake/finish.js';
import {coat} from './finish.js';
import {H,S,Z,half,pi,here,signs} from './site.js';
import {opal} from './gallery.js';

export const front=19.381,cells=[-10.71,-7.566,-4.422,4.422,7.566,10.71];
const pitch=3.144,depth=3.762,L=-.632,R=.464,width=R-L,offset=.946,doorZ=-.071;
const pull=L+.073;

function frame(k,x,y,z,w,h,d,m,opt={}){
  k.box(m,x,y,z,w,h,d,{step:.421,...opt});
}
function awning(k,reach,tint){
  const p=k.p,w=2.893,rail=2.78,low=rail-.164*reach,cols=15;
  const z0=.151,z1=reach+z0;
  k.rod(p.oxide,[-1.451,rail,z0],[1.451,rail,z0],.093,{seg:10,open:true});
  for(let j=0;j<cols;j++){
    const x0=-w*.5+w*j/cols,x1=x0+w/cols;
    const m=j%2?p.unbleached:tint;
    const tone=k.rng(.889,1.013);
    k.grid(m,1,3,(u,v)=>{
      // The hem follows the raked return arms. A broad catenary between
      // them allows rain to escape over the front roll.
      const x=mix(x0,x1,u),z=mix(z1,z0,v);
      const sag=.057*v*(1-v)*4;
      const y=mix(low,rail,v)-sag;
      return [[x,y,z],[0,.991,.14],[x,z],tone];
    },{ys:3});
    k.detail(1,()=>{
      k.grid(m,5,2,(u,v)=>{
        const x=mix(x0,x1,u),drop=.12+.066*Math.sin(u*pi);
        return [[x,low-drop*(1-v),z1+.019*(1-v)],[0,.104,.991],[x,v*drop],tone];
      });
    });
  }
  k.rod(p.green2,[-1.472,low-.019,z1-.027],[1.472,low-.019,z1-.027],.033,{seg:8,open:true});
  k.detail(1,()=>{
    for(const s of signs){
      const x=s*1.426;
      k.box(p.oxide,x,rail,.124,.097,.203,.239);
      k.line(p.green2,[x,2.251,.047],[x,low-.024,z1],.042,.044);
      k.rod(p.brass,[x-.031,low-.019,z1],[x+.031,low-.019,z1],.046,{seg:10});
      k.box(p.patina,x,2.254,.046,.079,.108,.129);
      k.box(p.brass,x,2.211,.059,.096,.037,.131);
    }
  });
}

function roof(k){
  const p=k.p;
  const eave=3.014,high=3.68,hw=pitch*.5;
  for(const side of signs){
    const x=side*hw;
    // Gable ends and metal verge use a common profile with the ridge.
    for(const z of [0,-depth]){
      const a=[0,eave,z],b=[x,eave,z],c=[0,high,z];
      if((z===0)===(x>0))k.quad(p.ivory,a,b,b,c,{step:.469});
      else k.quad(p.ivory,a,c,b,b,{step:.469});
    }
    const angle=side*Math.atan2(high-eave,hw);
    const length=Math.hypot(high-eave,hw);
    const xs=x*.5,y=(high+eave)*.5;
    // The vented ridge lantern admits daylight over the bench. Both
    // sides and the ceiling use the same reveal so there is no false sky.
    const gap=.647,fall=(high-eave)/hw;
    const lid=(m,start,end,z0,z1,thick)=>{
      const xm=(start+end)*.5;
      k.box(m,xm*side,high+.034-xm*fall,(z0+z1)*.5,(end-start)*length/hw,thick,z1-z0,
        {rot:[0,0,-angle],step:.512});
    };
    lid(p.patina,0,hw,-depth-.2255,-3.399,.092);
    lid(p.patina,0,hw,-1.051,.2255,.092);
    lid(p.patina,gap,hw,-3.399,-1.051,.092);
    k.quad(p.pane,[0,high+.031,-3.399],[gap*side,high+.031-gap*fall,-3.399],
      [gap*side,high+.031-gap*fall,-1.051],[0,high+.031,-1.051]);
    k.box(p.green,gap*side,3.227,-2.225,.069,.438,2.348,{step:.421});
    for(const z of [-3.399,-2.225,-1.051])lid(p.green2,0,gap,z-.036,z+.036,.104);
    k.box(p.pale,xs,y+.011,.189,length+.018,.148,.134,{rot:[0,0,-angle],step:.426});
    k.detail(1,()=>{
      for(let a=2;a<4;a++){
        const step=(a+.457)/4;
        k.box(p.oxide,x*step,high+.089-step*(high-eave),-depth/2,.036,.038,depth+.46);
      }
      k.box(p.etched,xs,y+.041,.265,length+.024,.026,.022,{rot:[0,0,-angle]});
    });
  }
  k.rod(p.oxide,[0,high+.073,-depth-.223],[0,high+.073,.263],.057,{seg:8,rows:1});
  for(const s of signs)k.box(p.travertine,s*1.081,3.004,-depth/2,.932,.099,depth-.023,{step:.56});
  k.box(p.travertine,0,3.004,-.532,1.23,.099,1.039,{step:.44});
  k.box(p.travertine,0,3.004,-3.575,1.23,.099,.348,{step:.47});
  k.box(p.jade,0,2.886,.029,pitch-.037,.111,.076,{step:.486});
  k.detail(1,()=>{
    k.box(p.etched,0,2.955,.061,pitch-.038,.022,.085);
    k.box(p.green,0,3.114,.017,1.516,.142,.068);
    for(let j=0;j<3;j++)k.box(p.mint,0,3.081+j*.044,.066,1.479,.024,.088,{rot:[.38,0,0]});
  });
}

function enclosure(k,i){
  const p=k.p;
  const side=(m,a,b,d,z)=>{
    frame(k,(a+b)/2,1.49,z,b-a,2.982,d,m);
    k.block((a+b)*.5,z,b-a,d,-.03,3.03);
  };
  // An offset double wall allows 946 mm of clear travel in the pocket.
  const x0=-pitch*.5+.067,x1=pitch*.5-.067;
  side(p.ivory,x0,L,.221,-.111);
  side(p.ivory,R,x1,.036,-.018);
  side(p.ivory,R,x1,.121,-.167);
  side(p.ivory,x0,x1,.152,-depth+.077);
  frame(k,(R+L)*.5,2.592,-.092,width,.804,.184,p.ivory);
  for(const s of signs){
    const x=(pitch/2-.034)*s;
    frame(k,x,1.502,-depth*.5,.067,3.004,depth,p.travertine);
    k.block(x,-depth*.5,.068,depth,-.04,3.27);
    k.box(p.jade,x,.423,.017,.064,.846,.034);
    const c=s>0?(x1+R)*.5:(x0+L)*.5;
    const w=s>0?x1-R:L-x0;
    frame(k,c,.416,.011,w,.827,.029,p.sea);
    frame(k,c,.849,.023,w,.059,.054,p.jade);
    // The internal datum is repeated at the hanging rail.
    k.detail(1,()=>{
      frame(k,x-s*.056,.11,-depth*.5,.053,.22,depth-.389,p.cobalt);
      frame(k,c,2.381,.021,w,.506,.048,p.cobalt);
      for(let j=0;j<6;j++)k.box(p.green,c,2.178+.076*j,.064,w-.046,.066,.071,{rot:[.483,0,0]});
    });
  }
  k.box(p.green2,(L+R)*.5,2.243,.047,width+.191,.101,.109);
  for(const x of [L-.043,R+.043]){
    frame(k,x,1.107,.036,.083,2.214,.076,p.green);
    k.detail(1,()=>frame(k,x,1.062,.076,.017,2.11,.017,p.etched));
  }
  frame(k,(L+R)*.5,.013,-.083,width,.024,.254,p.slate);
  k.box(p.pearl,0,.002,-depth*.5+.05,pitch-.139,.01,depth-.244,{faces:16,step:.394});
  k.detail(1,()=>{
    // Leading rails and two drainage slots. No raised trip threshold.
    for(const z of [-.114,-.029])k.box(p.etched,(L+R)*.5,.026,z,width,.007,.016);
    for(let j=0;j<3;j++)k.box(p.dark,(L+R)*.5,.009,.174+.029*j,width,.013,.009);
    k.box(p.green2,0,.171,-depth+.169,pitch-.129,.328,.041);
    k.box(p.patina,0,2.245,-.22,width+.191,.099,.076);
    k.box(p.etched,1.339,2.446,-.263,.058,.037,.203);
    k.box(p.etched,1.339,2.016,-.366,.032,.893,.029);
    k.rod(p.teak,[1.339,1.591,-.366],[1.339,1.59,-.572],.034,{seg:8});
  });
  k.detail(1,()=>{
    k.rod(p.etched,[-1.064,2.953,-1.655],[-1.064,2.748,-1.655],.018,{seg:7});
    opal(k,-1.064,2.647,-1.655);
  });
  // The service side has its own damp course, header vents, a drip
  // flashing and two removable screens over the low return manifolds.
  k.box(p.sea,0,.414,-depth-.017,pitch-.011,.831,.034,{step:.516});
  k.box(p.jade,0,.849,-depth-.026,pitch-.008,.052,.052,{step:.513});
  k.box(p.green,0,2.939,-depth-.034,pitch-.014,.116,.074);
  k.box(p.green2,0,2.364,-depth-.024,1.534,.408,.048);
  k.detail(1,()=>{
    for(let j=0;j<5;j++)k.box(p.patina,0,2.212+.079*j,-depth-.065,1.522,.071,.041,{rot:[-.426,0,0]});
    if(i===2||i===3)k.frame(0,0,-depth,pi,()=>opal(k,0,2.726,.181,true));
    if(i===0||i===5){
      k.box(p.patina,0,1.597,-depth-.036,.853,1.147,.071,{step:.29});
      k.box(p.green,0,1.599,-depth-.081,.787,1.064,.044,{step:.381});
      for(const d of signs)k.box(p.etched,.352,1.6+d*.381,-depth-.119,.023,.143,.044);
      k.box(p.etched,-.299,1.493,-depth-.126,.062,.114,.054);
    }
  });
  k.box(p.etched,.891,1.663,.029,.478,.308,.058);
  k.box(p.green,.891,1.663,.052,.457,.289,.032);
}

function shutter(k,index,door,tint){
  const state=k.shutters[index];
  const p=k.p,x=(L+R)*.5,z=doorZ;
  const zinc=swatch(door,0xecc58c,.497,.783,1.622);
  const shade=swatch(door,0x213938,.723,.232,1.23);
  const enamel=swatch(door,tint,.593,.086,1.472);
  const wood=swatch(door,tint,.742,.061,1.068);
  for(const level of [0,1])k.detail(level,()=>{
    const stream=k.start(enamel,{}),start=stream.position.length/3;
    if(level===0){
      k.box(shade,x,.541,z,width-.009,1.015,.031,{step:.44});
      for(const s of signs){
        frame(k,x+s*(width/2-.046),1.104,z,.082,2.149,.061,enamel);

        frame(k,x,1.102+s*1.029,z,width-.011,.091,.053,enamel);
      }
      frame(k,x,.997,z,width-.011,.116,.055,enamel);
      frame(k,x,.526,z,width-.158,.816,.045,wood);
    }else{
      for(let j=0;j<14;j++){
        const y=1.086+j*.074;
        k.box(enamel,x,y,z,width-.163,.074,.011,{rot:[.556,0,0],tone:k.rng(.858,1.039)});
      }
      for(const side of signs){
        for(let j=1;j<=7;j++)k.box(enamel,x+(j/8-.5)*(width-.146),.532,z+side*.024,.013,.814,.008);
        k.box(zinc,pull,1.016,z+side*.032,.074,.209,.012,{step:.3});
        k.box(shade,pull,1.016,z+side*.041,.052,.166,.009);
        k.rod(zinc,[pull, .936,z+side*.048],[pull,1.101,z+side*.048],.012,{seg:8,open:true});
        for(const y of [.924,1.108])k.box(zinc,pull,y,z+side*.04,.037,.025,.026);
      }
    }
    state.chunks.push({level,start,stop:stream.position.length/3,mat:door});
  });
}

function towel(k,m,band,x,y,z){
  const p=k.p;
  const span=.611,w=.471;
  for(const sign of signs){
    const start=sign<0?.039:.014;
    const extent=sign<0?.481:span;
    for(const [mat,a,b] of [[m,0,.835],[band,.835,.865],[m,.865,.907],[band,.907,.929],[m,.929,1]]){
      k.grid(mat,13,Math.max(1,Math.ceil((b-a)*8)),(u,v)=>{
        const t=mix(a,b,v),phase=u*21.941+t*1.487;
        const fold=.0191*Math.sin(phase)*(.78+t*.335);
        return [[x+(u-.5)*w+.016*t,y+.011-t*extent+.014*u,z+sign*(start+fold+.029*t)],[.589*Math.cos(phase),0,.802*sign],[u*w,(1-t)*extent]];
      },{flip:sign>0});
    }
  }
  k.rod(p.brass,[x-.323,y,z],[x+.323,y,z],.017,{seg:10});
  for(const s of signs)k.rod(p.etched,[x+.307*s,y,z-.13],[x+.307*s,y,z],.013,{seg:7});
}

function furniture(k,i){
  const p=k.p,b=-depth+.173;
  const tally=[p.stripe,p.sun,p.salmon,p.stripe,p.salmon,p.sun];
  // Damp towels air above the slotted shelf, never over the hanging lamp.
  k.block(0,b+.324,2.406,.587,.021,.622);
  k.box(p.walnut,0,.366,b+.33,2.388,.053,.491);
  for(const x of [-.957,.957])k.box(p.green2,x,.218,b+.33,.104,.422,.428,{step:.246});
  k.detail(1,()=>{
    for(let j=0;j<5;j++){
      const z=b+.121+.106*j;
      k.box(p.teak,0,.422,z,2.381,.059,.093,{step:.279,tone:k.rng(.806,1.08)});
    }
    k.box(p.teak,0,1.632,b+.009,2.437,.148,.069,{step:.319});
    k.box(p.walnut,0,1.861,b+.168,2.387,.055,.397,{step:.27});
    for(const x of [-1.028,1.028]){
      k.line(p.etched,[x,1.693,b+.021],[x,1.838,b+.361],.031,.042);
      k.box(p.patina,x,1.739,b+.042,.084,.201,.037);
    }
    for(let j=0;j<5;j++){
      const x=(j-2)*.469;
      k.rod(p.etched,[x,1.61,b+.041],[x,1.66,b+.142],.017,{seg:6});
      k.rod(p.brass,[x,1.656,b+.133],[x,1.678,b+.158],.023,{seg:7});
    }
    const x=i%2?-.657:.663;
    towel(k,tally[i],p.unbleached,x,1.49,b+.143);
    if(i!==4)for(let j=0;j<1+i%3;j++){
      k.box(j%2?tally[i]:p.unbleached,-x,.486+.061*j,b+.32,.532,.061,.346,{rot:[0,(.04*j-.066),0]});
    }
    if(i===2||i===4){
      k.rod(p.straw,[-x,1.895,b+.156],[-x,1.917,b+.156],.226,{seg:22,rows:1});
      k.rod(p.straw,[-x,1.916,b+.156],[-x,2.048,b+.156],.131,{seg:20,taper:.811,rows:2});
      k.rod(p.green,[-x,1.927,b+.156],[-x,1.956,b+.156],.132,{seg:20,taper:.956,rows:1});
    }
    if(i===2||i===5)for(const s of signs){
      const j=.626+.109*s;
      k.orb(p.walnut,j,.035,b+.92+s*.056,[.064,.019,.153],{seg:10,rows:5,rot:[0,.05*s,0]});
      k.tube(tally[i],[[j-.057,.034,b+.98+s*.056],[j,.09,b+1.003+s*.056],
        [j+.057,.034,b+1.01+s*.056]],.011,{seg:5,segs:6});
    }
  });
}

export function cabanas(k){
  const p=k.p;
  k.shutters=[];
  const door=coat(k.app.depot.surface('steel',{normalScale:.278}),'Sliding enamel');
  door.userData.slider=true;
  const tints=[0x497268,0x336e6d,0x33706b,0xb25136,0x387674,0x547862];
  const striped=[p.stripe,p.salmon,p.stripe,p.salmon,p.sun,p.stripe];
  for(let i=0;i<cells.length;i++){
    const x=cells[i],z=front;
    const collision=k.app.barriers.box(S+x-(L+R)/2,Z+z-doorZ,width,.082,H+.017,H+2.166,0,()=>true);
    const socket=here(x-pull,1.027,z-doorZ);
    k.shutters.push({collision,socket,x,z,chunks:[],locked:true,t:0,position:0});
    k.frame(x,0,z,pi,()=>{
      enclosure(k,i);roof(k);shutter(k,i,door,tints[i]);
      furniture(k,i);
      awning(k,[1.114,.348,1.457,1.224,.663,.952][i],striped[i]);
    });
    if([0,2,3,5].includes(i)){
      const s=i===2||i===5?1:-1;
      k.frame(x+s*pitch/2,0,z+depth*.5,half*s,()=>{
        frame(k,0,.416,.017,depth,.834,.034,p.sea);
        frame(k,0,.849,.028,depth,.067,.056,p.jade);
        frame(k,0,2.943,.039,depth+.195,.144,.117,p.green);
        k.detail(1,()=>{
          const d=-s*(depth/2-.176);
          k.rod(p.patina,[d,.072,.111],[d,2.985,.111],.054,{seg:9,rows:6});
          k.rod(p.etched,[d,.003,.111],[d,.439,.111],.079,{seg:9,rows:2});
          for(const y of [.453,1.37,2.424])k.rod(p.etched,[d,y-.039,.111],[d,y+.039,.111],.064,{seg:9,rows:1});
        });
      });
    }
    k.floor(x-pitch/2+.07,x+pitch/2-.07,z,z+depth-.12,.008,'East Lido • cabana '+(i+1));
    k.shot('shutter'+(i+1),x+.416,0,z-1.405,x-pull,1.024,z+.077);
    k.shot('cabin'+(i+1),x+.055,.008,z+.394,x-.17,1.116,z+3.412);
  }
  k.shot('cabana',-1.723,0,16.888,-6.681,1.866,19.835);
  k.shot('cabins',9.857,0,10.415,1.468,1.573,19.821);
}

export function changing(k){
  const app=k.app;
  for(let i=0;i<k.shutters.length;i++){
    const door=k.shutters[i];
    const {x,z}=door;
    const axis=tangentAt(S+x);
    door.axis=axis;
    for(const chunk of door.chunks){
      const {start,stop,level,mat}=chunk;
      const geometry=k.parts.find(p=>p.level===level&&p.mesh.material===mat).mesh.geometry;
      chunk.attr=geometry.attributes.position;
      chunk.closed=chunk.attr.array.slice(3*start,3*stop);
    }
    app.actions.add({id:'lidoCabana'+(i+1),point:()=>door.socket,reach:2.063,radius:.347,
      label:()=> (door.locked?'Slide open':'Close')+' cabana '+(i+1),
      enabled:user=>Math.abs(user.p.x-S-x)<1.406&&user.p.z-Z<z+1.848&&Math.abs(door.t-Math.round(door.t))<.000001,
      use(){
        door.locked=!door.locked;
        app.sound?.play('slide',door.socket,.49,1.047);
      }});
  }
  function slide(door,t){
    const {x,z,axis}=door;
    door.t=t;
    const q=door.position=smooth(0,1,t)*offset;
    door.collision.x=S+x-(L+R)*.5-q;
    door.socket.copy(here(x-pull-q,1.027,z-doorZ));
    for(const {start,stop,attr,closed} of door.chunks){
      for(let v=0;v<stop-start;v++){
        attr.setXY(v+start,closed[v*3]-q*axis.x,closed[v*3+1]-q*axis.y);
      }
      attr.addUpdateRange(start*3,3*(stop-start));attr.needsUpdate=true;
    }
    app.shadows?.dirty?.();
  }
  function update(dt){
    for(const door of k.shutters){
      const t=door.locked?Math.max(0,door.t-dt/1.047):Math.min(1,door.t+dt/1.047);
      if(t===door.t)continue;
      const p=app.user.p;
      if(door.locked&&!app.user.flight&&Math.abs(p.z-door.collision.z)<BODY+.077&&
        p.x>S+door.x-R-.115&&p.x<S+door.x-L+.112){
        // The leading edge reverses on obstruction, even if the visitor
        // has stopped in the opening after giving the close command.
        door.locked=false;
        continue;
      }
      slide(door,t);
      if(t===0||t===1)app.sound?.play('latch',door.socket,.21);
    }
  }
  return {doors:k.shutters,update};
}
