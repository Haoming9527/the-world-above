import * as T from 'three';
import {tau,half,side,paint,wood,cloth,lime,ink,tin,oak,ash,ivory,black,glaze,ebony,walnut,brass,silver} from './bench.js';
import {casework,tag,slip,ledger,picture,plinth,wall} from './joinery.js';

const maple=paint(0xb55223,.264,0,1),spruce=paint(0xce6322,.193,0,9),binding=wood(0x482517);
const finger=paint(0x251d1a,.346,0,1),bore=paint(0x211b16,.788,0,1);
const string=tin(0xded2b1,.61),moss=cloth(0x4f5a4b);

function outline(){
  // Bout and waist radii from a 755 mm back. A short curved overhang
  // on either side of each corner stands proud of the maple ribs.
  const arc=new T.Path();
  arc.moveTo(0,0);
  arc.bezierCurveTo(.167,.001,.258,.094,.203,.257);
  arc.bezierCurveTo(.193,.286,.164,.314,.186,.333);
  arc.bezierCurveTo(.141,.319,.13,.348,.123,.391);
  arc.bezierCurveTo(.112,.473,.116,.497,.159,.489);
  arc.bezierCurveTo(.137,.517,.175,.551,.174,.611);
  arc.bezierCurveTo(.173,.723,.096,.751,0,.755);
  const points=arc.getPoints(8);
  return points.concat(points.slice(1,-1).reverse().map(p=>new T.Vector2(-p.x,p.y)));
}
function fHole(s){
  const q=new T.Path();
  q.moveTo(.062,.402);
  q.bezierCurveTo(.045,.403,.051,.424,.066,.424);
  q.bezierCurveTo(.108,.425,.087,.301,.123,.289);
  q.bezierCurveTo(.111,.329,.153,.315,.135,.294);
  q.bezierCurveTo(.114,.262,.082,.317,.083,.357);
  q.bezierCurveTo(.081,.397,.078,.428,.062,.418);
  q.bezierCurveTo(.075,.418,.074,.402,.062,.402);
  return q.getPoints(6).slice(0,-1).map(q=>new T.Vector2(s*q.x,q.y));
}
const arch=(x,y)=>.059+.036*Math.exp(-x*x/.013-(y-.351)**2/.042);
// Swap interior diagonals to remove long sliver triangles between the
// f holes. Those would invert once the spruce plate is crowned.
function improve(faces,p){
  const cross=(a,b,c)=>(p[b].x-p[a].x)*(p[c].y-p[a].y)-(p[b].y-p[a].y)*(p[c].x-p[a].x);
  const merit=(a,b,c)=>Math.abs(cross(a,b,c))/
    (p[a].distanceToSquared(p[b])+p[b].distanceToSquared(p[c])+p[c].distanceToSquared(p[a]));
  for(let pass=0;pass<32;pass++){
    const edges=new Map(),changed=new Set();
    for(let i=0;i<faces.length;i++)for(let j=0;j<3&&!changed.has(i);j++){
      const a=faces[i][j],b=faces[i][(j+1)%3],c=faces[i][(j+2)%3];
      const k=Math.min(a,b)*p.length+Math.max(a,b);
      const twin=edges.get(k);
      if(!twin){edges.set(k,[i,c]);continue}
      const [l,d]=twin;
      if(changed.has(l)||cross(c,d,a)*cross(c,d,b)>=0)continue;
      if(Math.min(merit(a,b,c),merit(a,b,d))+.000002>=Math.min(merit(c,d,a),merit(c,d,b)))continue;
      faces[i]=[c,d,a];faces[l]=[d,c,b];changed.add(i);changed.add(l);
    }
    if(!changed.size)break;
  }
}
function shell(d){
  const {count,use,v,index,tube}=d;
  const edge=outline(),holes=side.map(fHole);
  // Triangulate the actual sound holes. Barycentric subdivision carries
  // the belly through the waist without a plane across the bridge.
  for(const s of side){
    const voids=s>0?holes:[];
    const faces=T.ShapeUtils.triangulateShape(edge,voids);
    const pts=edge.concat(...voids),n=s>0?5:4;
    improve(faces,pts);
    use(s>0?spruce:maple);
    for(const face of faces){
      let [a,b,c]=face.map(i=>pts[i]);
      if(s*((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))<0)[b,c]=[c,b];
      for(let j=0;j<=n;j++)for(let i=0;i<=n-j;i++){
        const x=a.x+(b.x-a.x)*i/n+(c.x-a.x)*j/n;
        const y=a.y+(b.y-a.y)*i/n+(c.y-a.y)*j/n;
        const z=arch(x,y),h=z-.059,k=count(),next=k+n-j+1;
        v(x,y,s*z,2*x*h/.013,2*(y-.351)*h/.042,s,x+.158,y);
        if(i<n-j)index.push(k,k+1,next);
        if(i<n-j-1)index.push(k+1,next+1,next);
      }
    }
  }
  // Fitted linings extend inside each hole. The perimeter band and
  // purfling sit at different depths from the carved top and bottom.
  for(const path of [edge,...holes]){
    const ribs=path===edge,n=path.length;
    const sign=T.ShapeUtils.isClockWise(path)?-1:1;
    use(ribs?maple:bore);
    const offset=count();
    for(const s of side)for(let i=0;i<n;i++){
      const p=path[i],a=path[(i+n-1)%n],b=path[(i+1)%n];
      const h=arch(p.x,p.y);
      const out=ribs?sign:-sign;
      v(p.x,p.y,ribs?s*h:s>0?h:h-.057,out*(b.y-a.y),out*(a.x-b.x),0,p.x,p.y);
      if(s<0){
        const k=offset+i,l=offset+(i+1)%n;
        if(out>0)index.push(k,l,l+n,k,l+n,k+n);
        else index.push(k,l+n,l,k,k+n,l+n);
      }
    }
  }
  // The void behind the soundboard remains in deep shade.
  use(bore);
  for(const face of T.ShapeUtils.triangulateShape(edge,[])){
    const offset=count();
    for(const i of face){
      const {x,y}=edge[i];
      v(x*.999,.38+(y-.38)*.999,-.044,0,0,1,x,y);
    }
    index.push(offset,offset+1,offset+2);
  }
  for(const s of side){
    const edgeLine=edge.map(({x,y})=>[x,y,s*(arch(x,y)-.004)]);
    edgeLine.forEach((p,i)=>d.peg(wood(0x92330f),p,edgeLine[(i+1)%edgeLine.length],.0033,6));
  }
  const purfle=edge.map(p=>{
    const x=p.x*.968,y=.379+(p.y-.379)*.974;
    return [x,y,arch(x,y)+.00038];
  });
  d.decal(()=>purfle.forEach((p,i)=>d.peg(binding,p,purfle[(i+1)%purfle.length],.00127,5)));
}
function neck(d){
  const {at,box,turn,peg,ell,tube}=d;
  // The neck is set back from the soundboard. The strings must clear
  // the free end of the tapered ebony fingerboard.
  at(0,.743,.057,[-.158,0,0],()=>{
    turn(maple,0,0,0,[[.028,-.051],[.029,.002],[.023,.037],[.018,.075],
      [.016,.262],[.02,.305],[.022,.321],[0,.334]],14,.843);
    turn(finger,0,0,.024,[[0,-.28],[.033,-.28],[.032,-.257],
      [.025,.05],[.017,.303],[0,.303]],17,.255);
    box(ebony,0,.303,.025,.039,.012,.016);
    // Peg box and volutes. Each string winds onto a different peg.
    for(const s of side){
      at(.014*s,.34,0,[-.151,0,0],()=>box(maple,0,0,0,.011,.104,.036));
      tube(maple,[[.018*s,.359,-.011],[.018*s,.392,-.019],[.018*s,.414,.006],
        [.018*s,.402,.023],[.018*s,.39,.014]],.0044,9,21);
      peg(maple,[.009*s,.395,.008],[.029*s,.395,.008],.012,12,.017);
    }
    peg(maple,[-.019,.395,.008],[.019,.395,.008],.021,18);
    peg(walnut,[0,.351,-.016],[0,.392,.007],.0126,13,.016);
    for(let i=0;i<4;i++){
      const s=i%2?1:-1,h=.316+i*.018;
      peg(finger,[-.033*s,h,-.009],[.052*s,h,-.009],.005,10,.007);
      ell(finger,.055*s,h,-.009,.015,.014,.008,11,7);
    }
  });
  // Tailgut, ebony tailpiece, four adjusters and a hand-cut maple bridge.
  peg(finger,[0,.003,-.008],[0,.021,.085],.005,8);
  at(0,.018,.083,[.223,0,0],()=>{
    turn(finger,0,0,0,[[0,0],[.016,.003],[.012,.049],[.022,.149],[.032,.194],
      [.032,.21],[0,.21]],17,.362);
  });
  for(const s of side){
    const x=.036*s,h=arch(x,.35);
    box(ash,x,.35,h+.004,.024,.01,.012);
    peg(ash,[x,.35,h+.003],[x*.636,.35,.148],.006,9,.009);
    peg(ash,[x*.74,.351,.129],[0,.35,.148],.004,7,.006);
    ell(maple,x*.62,.35,.13,.006,.005,.005,8,4);
  }
  box(ash,0,.35,.153,.089,.011,.018);
  for(let i=0;i<4;i++){
    const u=i-1.5,w=.0104*u;
    const heel=[.014*u,.217,.136],saddle=[.016*u,.35,.164-.0013*u*u],nut=[.0084*u,1.044,.044];
    const r=.00074-.0001*i;
    peg(brass,[.014*u,.202,.132],heel,.0036,9);
    ell(finger,...heel,.004,.004,.004,9,5);
    peg(string,heel,saddle,r,6);peg(string,saddle,nut,r,6);
    peg(string,nut,[w,1.055+.018*i,-.002],r,5);
  }
}
function cello(d,x,y,z){
  const {at,box,peg,ell,tube}=d;
  at(x,y,z,-.144,()=>{
    const foot=.239;
    shell(d);neck(d);
    peg(finger,[0,-.012,0],[0,.02,0],.018,13);
    peg(silver,[0,-foot,0],[0,0,0],.006,10);
    peg(black,[0,-foot-.01,0],[0,-foot+.013,0],.011,11);
    // Split cradle supports the lower bout and keeps the back off
    // the steel spine. The pin rests in a recessed rubber cup.
    box(black,0,-foot-.018,0,.119,.017,.107);
    for(const s of side){
      peg(black,[0,-foot-.014,-.024],[s*.214,-foot-.015,-.118],.012,9);
      peg(black,[s*.146,-foot-.014,-.09],[s*.147,.025,-.083],.009,9);
      tube(black,[[s*.147,.026,-.082],[s*.147,.036,-.016],[s*.147,.041,.068],
        [s*.147,.072,.081]],.0128,8,12);
    }
  });
}
function bow(d,x,y,z){
  const {at,peg,box,tube}=d;
  at(x,y,z,[0,0,-.097],()=>{
    tube(maple,[[0,0,0],[.001,.25,0],[.007,.518,0],[.004,.711,0]],.0047,7,20);
    for(const s of side){
      const h=s<0?.048:.696;
      box(finger,.009,h,0,.021,s<0?.053:.018,.012);
      peg(brass,[.013,h,-.004],[.013,h,.007],.004);
      peg(brass,[0,h,-.108],[0,h,-.005],.005);
    }
    box(0xf2d9a3,.019,.377,0,.0015,.641,.007);
    peg(black,[0,.071,0],[0,.124,0],.0063);
  });
}
function wind(d,x,y,z,oboe){
  const {at,turn,peg,cyl,box,ell}=d;
  const finish=oboe?finger:silver,h=oboe?.635:.678;
  at(x,y,z,0,()=>{
    if(oboe)turn(finish,0,0,0,[[.034,0],[.039,.001],[.04,.009],[.033,.017],
      [.025,.037],[.018,.091],[.017,.129],[.021,.144],[.018,.162],[.016,.279],[.014,.332],
      [.013,.518],[.011,.556],[.016,.596],[.013,.614],[.005,.636],[0,.636]],20);
    else cyl(silver,0,0,0,.011,h,17);
    for(const v of [.137,.319,h-.106])cyl(silver,0,v,0,oboe?.019:.012,.006);
    if(oboe){
      cyl(brass,0,.629,0,.004,.023);
      peg(0xcb9952,[0,.647,0],[0,.675,0],.004,7,.006);
    }else{
      ell(silver,0,h-.061,.006,.016,.012,.01,12,6);
      ell(black,0,h-.061,.015,.005,.004,.002,11,5);
    }
    for(const s of side){
      const u=s*(oboe?.017:.014);
      peg(silver,[u,.142,.006],[u,.498,.006],.0017,5);
      peg(brass,[0,s<0?.133:.531,-.093],[0,s<0?.133:.531,-.005],.006);
    }
    for(let i=0;i<17;i++){
      const v=.14+i*.022+(i===7?.002:0),s=i%3===2?1:-1;
      const u=(i%4===1?.012:.003)*s;
      const r=oboe?.006:.0088,t=oboe?.018:.014;
      peg(silver,[u,v,.006],[u,v,t],r,9);
      peg(silver,[s*.014,v-.007,.006],[u,v,t],.0018,5);
      if(i%3===0)peg(black,[u,v,t],[u,v,t+.0012],r*.49,8);
    }
  });
}
function score(d,x,y,z){
  const {box,at,panel,peg}=d;
  at(x,y,z,-.118,()=>{
    for(const s of side)peg(black,[0,.112,0],[s*.141,.009,.053],.009);
    peg(black,[0,.118,0],[0,.009,-.145],.009);
    peg(black,[0,.051,0],[0,.824,0],.008);
    at(0,.747,.018,[-.364,0,0],()=>{
      box(walnut,0,0,0,.657,.412,.018,.107);
      box(ebony,0,-.196,.023,.657,.018,.046,.092);
      for(const s of side)at(s*.151,.012,.016,[0,-.029*s,0],()=>{
        box(ivory,0,0,0,.303,.391,.01,.094);
        panel(ink(s<0?6:56),0,0,.0056,.299,.386,.045);
      });
    });
  });
}
export function reeds(d){
  const base=.408;
  casework(d,base,lime(0xafa083),walnut,ebony,2);
  const x=-1.124;
  d.box(walnut,x,1.495,wall+.027,.537,1.286,.054,.107);
  d.panel(moss,x,1.495,wall+.056,.485,1.241,.044);
  for(const s of side){
    d.box(ash,x+.242*s,1.495,wall+.058,.008,1.231,.008,.096);
    d.box(ash,x,1.495+.616*s,wall+.058,.493,.008,.008,.094);
    d.peg(brass,[x+.22*s,1.972,wall+.051],[x+.22*s,1.972,wall+.067],.006);
  }
  wind(d,x-.091,1.17,wall+.146,true);
  wind(d,x+.068,1.169,wall+.146,false);
  slip(d,57,x,1.01,wall+.055,.302,.084);
  plinth(d,walnut,-.234,base,-.742,.743,.147,.488);
  cello(d,-.235,base+.147+.265,-.756);
  bow(d,.116,1.027,wall+.109);
  score(d,.831,base,-.745);
  ledger(d,walnut,-.947,base,-.621,.521,.067,.303,-.152);
  ledger(d,wood(0x3d5144),-.939,base+.067,-.625,.493,.038,.261,.046);
  // Rosin beside a folded cleaning cloth and the local score books.
  d.cyl(brass,-.94,base+.105,-.624,.049,.023,23);
  d.turn(glaze(0x9d5021,.163),-.94,base+.128,-.624,[[0,0],[.038,0],[.038,.017],[.032,.021],[0,.021]],23);
  for(let i=0;i<4;i++)d.at(.337+i*.026,base+.006*i,-.547,-.087+.082*i,()=>{
    d.box(cloth(0xb09568),0,.003,0,.237,.006,.161);
  });
  tag(d,58,-.288,base,-.388,.354,.134,-.056);
  tag(d,59,.987,base,-.432,.26,.121,.135);
}
