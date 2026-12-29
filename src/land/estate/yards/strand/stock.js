import * as T from 'three';
import {civicFrame} from '../../../../civic/sites.js';
import {rng,TAU} from '../../../../base/space.js';

// Goods face the customer from a counter behind the pavement glazing.
// The shelf, rail and their supports use actual wall and window datums.
const binding=[0x9e6937,0x623529,0x463f31,0x303331,0x274643,0x387273,0xba8139,0x7a2a1e,0xe2c69f];
const fruit=[0xdc8c28,0x962820,0x889c38,0xd3b342,0x7c3930];
const pair=[-1,1];
export function provisions(app,b,signs){
  const m=app.quay.m;
  const seed=rng(71834),a=new T.Euler(),q=new T.Quaternion(),v=new T.Vector3(),d=new T.Vector3();
  const rgb=new T.Color(),matrix=new T.Matrix4(),spheres=[];
  const pig=(off=0)=>binding[(Math.floor(seed(0,binding.length))+off)%binding.length];
  const box=(mat,x,y,z,w,h,l,o)=>b.box(mat,x,y,z,w,h,l,{level:3,...o});
  const post=(mat,x,y,z,r,h,o)=>b.post(mat,x,y,z,r,h,{seg:12,level:3,...o});
  function bean(x,y,z,w,h,l,c,turn=0,tilt=0){
    q.setFromEuler(a.set(0,turn,tilt,'YXZ'));
    matrix.compose(v.set(x,y,z),q,d.set(w,h,l)).premultiply(b.frame.mat);
    rgb.setHex(c).multiplyScalar(seed(.74,1.146));
    spheres.push([matrix.clone(),rgb.clone()]);
  }
  function books(x,y,z,w){
    const tall=seed(.227,.392);
    const n=Math.floor(w/.058);
    for(let i=0;i<n;i++){
      const width=w/n,h=tall*seed(.74,1.12);
      const u=x-.5*w+(i+.5)*width,t=z+seed(-.028,.021);
      box(m.cream,u,y+h*.5,t,width-.003,h,.222,{color:pig()});
      if(i%3===2)box(m.brass,u,y+h*.741,t+.111,width-.006,.008,.002,{tone:.725});
    }
  }
  function vessel(x,y,z,r,h,c){
    post(m.cream,x,y+.392*h,z,r,.784*h,{color:c});
    post(m.cream,x,y+.829*h,z,r*.764,.095*h,{color:c});
    post(m.cream,x,y+.941*h,z,r*.541,.131*h,{color:c});
    post(m.oil,x,y+.985*h,z,r*.373,.023*h);
  }
  function urn(x,y,z,h){
    const r=.242*h;
    post(m.cream,x,y+.181*h,z,r*.929,h*.355,{color:0x94563b});
    post(m.cream,x,y+.356*h,z,r,h*.069,{color:0xb66a43});
    post(m.seal,x,y+.393*h,z,r*.868,h*.022);
    for(let j=0;j<10;j++){
      const u=j*.3819*TAU,t=seed(.026,.279)*h;
      const k=seed(.633,.939);
      const rise=(k-.376)*h;
      bean(x+Math.cos(u)*t*.608,y+(.389+k)*.5*h,z-Math.sin(u)*t*.608,
        .019*h,.573*rise,.081*h,j%2?0x506b37:0x4b5b2c,u,-Math.atan2(t,rise));
    }
  }
  function rack(x,y,z,width,n,dye=0,loaf=false){
    box(m.oak,x,y+.019,z,width,.038,.421,{tone:.914});
    for(const side of pair){
      box(m.oak,x+side*(width-.026)*.5,y+.087,z,.026,.131,.399);
      box(m.oak,x,y+.067,z+side*.198,width,.086,.025);
    }
    if(loaf){
      for(let i=0;i<n;i++)bean(x+(i+.5-n*.5)*width*.923/n,y+.099,z+seed(-.011,.011),
        width*.444/n,.06,.166,i%2?0xb9773f:0x975737,seed(-.083,.093));
      return;
    }
    const columns=Math.round(width/.097),step=(width-.071)/columns,r=step*.49;
    for(let j=0;j<4;j++)for(let i=0;i<columns;i++){
      const dx=x+(i+.5-.5*columns)*step,t=z+.091*(j-1.5);
      bean(dx,y+.039+r,t,r,r,.044,fruit[dye],seed(-.114,.112));
      if(i===columns-1||j===3||seed()<.08)continue;
      const u=dx+.5*step,v=t+.045;
      const h=r*seed(.949,1.077);
      bean(u,y+.039+2.45*r,v,r,h,.044,fruit[dye],seed(-.142,.148));
      post(m.oil,u-.0024,y+.039+2.45*r+h,v,.004,.016,{seg:6,rot:[0,0,.277]});
    }
    for(const side of pair){
      box(m.oak,x,y+.052,z+side*.211,width,.022,.011,{tone:.649});
      for(const edge of pair)box(m.oak,x+edge*(width-.051)*.5,y+.079,z+side*.209,.043,.088,.014,{tone:.763});
    }
  }
  function windowBay({id,type,d},side,p,centre,unit,paneHeight){
    const g=b.frame,small=unit<1.28;
    b.set(b.at(centre,.902,d-.613));
    const width=unit-.123;
    const shelf=(h,x=0,w=width)=>{
      box(m.oak,x,h-.021,-.014,w,.042,.419,{tone:.851});
      for(const j of pair){
        const u=x+j*(w-.078)*.5;
        box(m.powder,u,h*.5,-.204,.031,h,.03);
        box(m.powder,u,h-.051,-.023,.032,.024,.388);
      }
    };
    if(type==='studio'||type==='inn'){
      const sill=side===1&&p===0?.484:side>0?.641:.554;
      const mirror=side===1&&p===1?-1:1;
      shelf(sill);
      const w=Math.min(.817,width*.57);
      if(p===0&&side>0){
        urn(-width*.219,sill,.024,.704);
        for(let i=0;i<3;i++)vessel(width*.085+i*.169,sill,-.041,.069,seed(.179,.418),pig());
        for(let j=0;j<5;j++)box(m.cream,w*.041,.031+j*.062,.05,w*(.554+.06*j),.061,.257,{color:pig()});
      }else{
        books(mirror*width*.153,sill,-.026,width*.603);
        books(-mirror*w*.244,0,.044,w);
        vessel(mirror*width*.334,0,.059,.081,.393,pig());
        box(m.brass,-mirror*width*.329,sill+.226,-.067,.026,.456,.025,{tone:.781});
        box(m.sable,-mirror*width*.329,sill+.406,-.066,.205,.124,.239);
        box(m.lamp,-mirror*width*.329,sill+.333,-.066,.182,.023,.201);
      }
    }else if(type==='winter'){
      if(p===0&&side===-1)urn(-.067,0,.014,1.042);
      else if(p===0){
        shelf(.453);
        for(let j=-2;j<=2;j++)urn(j*.26,.453,-.027,seed(.389,.558));
        for(let j=-1;j<=1;j++)vessel(j*.249,0,.052,.109,seed(.217,.341),pig());
      }else{
        urn(.251,0,0,side===1?.562:.851);urn(-.17,0,.041,side===1?.825:.634);
        urn(-.499,0,-.042,.432);
      }
    }else if(type==='mill'&&side<0||type==='table'&&side<0){
      shelf(.487);
      const w=Math.min(width*.831,.967);
      rack(0,0,0,w,Math.max(4,Math.floor(w/.146)),0,true);
      rack(0,.487,0,w*.965,Math.floor(w/.114),0,true);
    }else if(type==='sail'){
      shelf(.46);
      for(const h of [0,.46])for(let i=0;i<4;i++){
        const x=(i-1.5)*.232;
        post(m.cream,x,h+.127,-.02,.109,.254,{color:pig(),rot:[Math.PI*.5,0,0]});
        post(m.oil,x,h+.127,.113,.033,.018,{rot:[Math.PI*.5,0,0]});
      }
    }else{
      shelf(.472);
      const n=small?4:7;
      for(let k=0;k<n;k++){
        const x=(k+.5-n*.5)*width*.867/n;
        const r=Math.min(.079,width*.392/n);
        vessel(x,0,.043,r,seed(.245,.417),pig());
        if(k%2===0)vessel(x,.472,-.024,r,seed(.171,.384),pig());
      }
    }
    box(m.oak,0,-.035,.314,width,.031,.063,{tone:.414});
    for(const i of pair)box(m.oak,i*(width*.41),-.435,.301,.046,.83,.037,{tone:.415});
    b.set(g);
  }
  function outer(row){
    const {w,d,type}=row;
    if(type!=='grocer'&&type!=='mill')return;
    const mill=type==='mill';
    const x=mill?4.089:2.358,z=mill?5.73:1.415;
    const width=mill?2.036:2.136,h=mill?.823:.741,depth=.933;
    const g=b.frame;
    b.set(b.at(x,0,z));
    b.box(m.dark,0,.216,0,width,h+.32,depth);
    b.box(m.oak,0,h-.051,0,width+.093,.102,depth+.094);
    b.box(m.oak,0,h-.116,0,width+.015,.035,depth+.047,{tone:.561});
    b.block(0,.426,0,width+.053,1.473,depth+.036);
    for(const i of pair){
      b.box(m.steel,i*width*.459,.27,depth*.5,.049,h+.298,.034,{color:0x7d6850});
      b.box(m.brass,i*width*.459,h-.178,depth*.5+.017,.018,.019,.019);
    }
    const cols=3,pitch=width/cols;
    for(let k=0;k<cols;k++){
      const p=(k-1)*pitch;
      rack(p,h,.213,pitch-.029,mill?4:6,k,mill&&k===0);
      box(m.oak,p,h+.132,-.224,pitch-.032,.264,.429,{tone:.713});
      rack(p,h+.264,-.224,pitch-.029,5,(k+2)%5,mill);
      box(m.seal,p,h+.081,.443,.251,.079,.018);
      signs.varietal(b.at(p,h+.081,.4528),mill&&k===0?3:k);
    }
    b.set(g);
  }
  function finish(courts){
    // Salt-fired pitchers for the outdoor tables, at the contact height
    // of the stone inset. No glasses or plates in the room of a seated arm.
    courts.places.forEach((site,i)=>{
      if(site.kind!=='cafe'||i%3===2)return;
      b.set(civicFrame(site));
      vessel(.006,.734,-.116,.041,.135,i%2?0xe2d2a1:0x6b7e65);
      post(m.seal,.069,.741,.073,.044,.014);
      post(m.cream,.069,.786,.073,.029,.079,{color:0xe8d7c1});
    });
    const shape=new T.SphereGeometry(1,12,10);
    const a=shape.attributes.position,tint=[];
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      const u=Math.atan2(z,x);
      const r=(1+.047*y)*(1+.019*Math.sin(5*u)*y*y);
      a.setXYZ(i,x*r,y-.098*Math.max(0,(y-.954)/.046),z*r);
      const ambient=.38+.44*(y+1)*.81+.117*x;
      tint.push(ambient,ambient*(.964+.093*y),ambient*.94);
    }
    shape.computeVertexNormals();
    shape.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    const mat=app.depot.surface('plaster',{normalScale:.134,roughness:.681}).clone();
    mat.vertexColors=true;
    const mesh=new T.InstancedMesh(shape,mat,spheres.length);
    mesh.name='Mill produce and winter garden cuttings';
    spheres.forEach(([matrix,tone],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tone)});
    mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.receiveShadow=true;
    b.group.add(mesh);b.parts.push({mesh,level:3,limit:71});
  }
  function hatch({frame,width:w,depth:d}){
    b.set(frame).detail(1);
    // Two service hatches share a long awning. The plinth steps down to
    // the grading on the southern side of the stall.
    b.box(m.limestone,0,.06,0,w-.026,.46,d-.037,{tone:.661});
    b.box(m.oak,0,.568,0,w,.614,d,{tone:.722});
    b.box(m.steel,0,.871,0,w+.063,.071,d+.055,{color:0x303d36});
    b.box(m.oak,0,.917,0,w+.077,.047,d+.067);
    for(const sign of pair){
      b.box(m.steel,0,.234,sign*d*.5,w+.036,.102,.054,{color:0x37544e});
      b.box(m.oak,0,2.454,.883*sign,w+.313,.091,.073,{tone:.675});
      for(let j=0;j<21;j++){
        const dx=(j-10)*.191;
        b.box(m.steel,dx,.54,.5*d*sign,.187,.518,.041,{level:2,color:0x396157,tone:.843+.136*Math.cos(j*2.914)});
      }
    }
    for(const x of [-2.044,0,2.044]){
      for(const sign of pair){
        b.box(m.oak,x,1.734,sign*.561,.094,1.597,.093,{tone:.837});
        b.box(m.rail,x,1.008,sign*.561,.123,.154,.117,{color:0x65786a,level:2});
        b.peg(m.oak,[x,2.835,0],[x,2.442,sign*.884],.047,{seg:12});
        b.peg(m.brass,[x,2.064,sign*.575],[x,2.412,sign*.838],.018,{seg:10,level:3});
      }
      b.box(m.oak,x,2.387,0,.079,.082,1.841,{tone:.633});
      b.box(m.rail,x,2.598,0,.074,.486,.065,{color:0x6e674a,level:2});
    }
    b.box(m.oak,0,2.821,0,w+.23,.105,.077,{tone:.683});
    for(const [i,c] of [0,1,2,1,0].entries()){
      const x=(i-2)*.762;
      rack(x,.941,.214,.736,7,c);
      box(m.oak,x,1.077,-.213,.728,.272,.41);
      rack(x,1.212,-.213,.718,6,c,true);
      box(m.powder,x,.888,.676,.261,.086,.023);
      signs.varietal(b.at(x,.888,.689),c);
    }
    b.block(0,.638,0,w+.076,1.778,d+.073);
    for(const side of pair)b.block(side*2.044,1.748,0,.119,1.61,1.205);
  }
  return {windowBay,outer,finish,hatch};
}
