import {gallery,verandah} from './loggia.js';
import {porch,merchant} from './threshold.js';
import {pi,half,side} from './paving.js';

// All dimensions are measured at the outer face of the brickwork. Lintel,
// sill, the two jambs and the actual glass plane share a clear opening.
function light(ctx,L,p,b){
  const {K,m}=ctx;
  const {metal,trim}=p;
  const {x,y,sill,aperture:w,height:h,shop,porch,level,factory,sliding}=b;
  if(porch)return;
  if(shop&&ctx.display){ctx.display.fit(L,p,b);merchant(ctx,L,p,b);return}
  const lo=y+sill,cy=lo+h*.5;
  const depth=p.reveal;
  const face=-depth+.036;
  // Outer gasket and main leaf. The interior and the glazing remain
  // continuous across the sash so reflections meet at a consistent point.
  K.pane(m.window,x,cy,-depth,w+.004,h+.004,0,{level:1});
  const transom=b.factory||b.shop;
  const stile=sliding||w>2.733?.065:.053;
  const post=sliding?p.trim:metal;
  for(const s of side){
    K.box(post,x+s*(w-stile)*.5,cy,face,stile,h,.09,{level:2});
    K.box(post,x,cy+s*(h-.068)*.5,face,w-.086,.069,.079,{level:2,swap:true});
  }
  const n=transom&&w>2.4?3:sliding&&w>3.041?3:w>1.444?2:1;
  for(let i=1;i<n;i++){
    const mx=x+(i/n-.5)*w;
    K.box(post,mx,cy,face,sliding?.085:.059,h,.122,{level:2});
    if(!level)K.box(m.oil,mx,cy,face+.063,.019,h-.057,.013,{level:3});
  }
  if(transom){
    K.box(metal,x,lo+.795*h,face,w,.057,.087,{level:2});
    if(!level&&factory){
      for(let j=0;j<n;j++)K.box(metal,x+((j+.5)/n-.5)*w,lo+.897*h,face,.027,h*.205,.046,{level:3});
      K.box(metal,x,lo+.207*h,face,w,.041,.08,{level:2});
    }
  }
  const returnDepth=depth+.119;
  K.box(p.sill,x,lo+.009,-depth*.5+.029,w+.104,.052,returnDepth,
    {level:2,rot:[.043,0,0],tone:p.rand(.617,.808)});
  if(!sliding){
    // A projecting sill with a dark underside at the capillary break.
    K.box(m.oil,x,lo-.012,.073,w+.091,.044,.039,{level:3});
    K.box(m.cinder,x,lo-.077,.016,w+.175,.095,.127,{level:2});
    if(level===0&&sill>.421){
      // Through vents under a few lights serve the old food cupboards.
      if((b.index+L.addr)%4===1){
        const u=x+(w*.5-.443);
        K.box(m.oil,u,.252,.009,.611,.227,.058,{level:2});
        K.box(m.seal,u,.252,.04,.577,.186,.016,{level:3});
        for(let j=0;j<5;j++)K.box(m.rail,u,.187+j*.034,.067,.568,.012,.051,
          {rot:[.393,0,0],tone:.561,level:3});
      }
    }
  }
  if(p.arch){
    K.box(metal,x,lo+h+.051,.026,w+.252,.114,.142,{level:2,tone:.827});
    for(const end of side){
      const xe=x+end*(w*.5+.118);
      K.box(metal,xe,lo+h+.054,.107,.145,.167,.03,{level:3,tone:.684});
      for(const s of side)K.post(m.rail,xe,lo+h+.05+.046*s,.128,.013,.014,
        {seg:6,rot:[half,0,0],level:4});
    }
  }
  if(!sliding&&p.heritage&&w>1.286&&w<2.363&&p.rand()<.294){
    // Reversible outer vent. A tilt at the top lets the room breathe
    // while the light itself stays reflected in the same plane.
    for(const s of side){
      const W=Math.min(w*.404,(b.pitch-w)*.388);
      const u=x+s*(w+W+.123)*.5;
      K.box(trim,u,cy,.076,W,h-.059,.084,{level:2,tone:.867});
      for(const js of side)K.box(metal,u,cy+h*.312*js,.133,W-.027,.048,.041,{level:3});
      for(let i=0;i<7;i++)K.box(trim,u+W*(i-3)/7,cy,.129,W/7*.885,h-.14,.038,{level:3,tone:p.rand(.803,1)});
    }
  }
  if(shop)merchant(ctx,L,p,b);
}

function row(ctx,L,p,F,face){
  const {K,m,press}=ctx;
  const {front,back,n,pitch,depth,screen,broad}=face;
  const wing=!front&&!back;
  const first=L.addr%2===1?0:1;
  const priv=p.heritage,glazed=p.factory;
  const outer=front?(n*pitch+.272)*.5:face.w*.5;
  const patterns=[];
  const rg=p.rand;
  const baseShift=rg(.03,.76);
  K.set(F);
  if(broad||screen)verandah(ctx,L,p,face);
  const entryIndex=Math.floor((n-1)*.5);
  const trading=press.smallTraders.has(L.name);
  const tradeIndex=entryIndex+(L.index%3===1?1:-1);
  for(let j=0;j<n;j++){
    const niche=wing&&((j+L.index)%3===2);
    patterns.push({niche,kind:Math.floor(rg(0,4)),tint:rg(.768,1.09),
      deck:!wing&&((j+L.index+first)%3===1||glazed&&j===n-2||rg()<.121),
      flag:rg(.338,.984)});
  }
  function insert(x0,x1,y,h,dye,grade=0){
    if(x1-x0<.0001||h<.0001)return;
    K.box(p.wall,(x0+x1)*.5,y+h*.5,-.12,x1-x0,h,.24,
      {u:x0+outer+baseShift,v:y+baseShift,tone:p.skin.tone*dye,color:p.skin.color,level:grade});
  }
  const edgeStart=-outer,edgeEnd=outer;
  // A continuous waterproof foundation and the riser below the first light.
  K.box(m.cinder,0,-.083,-.089,face.w,.231,.249,{tone:.739});
  for(let i=0;i<L.levels;i++){
    const base=i?L.floor+(i-1)*L.rise:0,storey=i?L.rise:L.floor;
    let left=edgeStart;
    const longitudinal=front||back;
    const belt=glazed||broad||p.showBeam&&longitudinal;
    const width=face.w;
    for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*pitch;
      const pt=patterns[j];
      const balcony=i>0&&!wing&&(broad||screen||pt.deck&&(L.index+j+i)%5!==3);
      const entry=!i&&front&&j===entryIndex;
      const shop=!i&&front&&j===tradeIndex&&trading;
      const footshop=!i&&longitudinal&&(glazed||trading&&front||broad);
      const service=wing&&pt.niche;
      const factory=glazed&&!service;
      const sliding=balcony||footshop||entry;
      const tall=sliding||broad;
      const lift=entry?0:shop?.194:footshop?.198:balcony?.071:service?1.266:
        priv?(i?.659:.926):glazed?(i?.571:.777):(i?.771:.932);
      const top=shop?storey-.878:entry?Math.min(storey-.508,3.17):i?
        storey-(factory?.439:.491):storey-(footshop?.579:.823);
      const h=top-lift;
      const fraction=entry?.607:shop?.819:footshop?.805:service?.24:screen?.784:
        balcony?(priv?.509:.706):broad?.793:factory?.68:priv?(pt.kind===0?.34:.468):(pt.kind===0?.402:.581);
      const w=Math.min(entry?2.481:shop?3.527:pitch*fraction,pitch-.661);
      const a=x-w*.5,b=x+w*.5;
      const rowShade=priv?1:i?.986:.866;
      insert(left,a,base,storey,rowShade);
      insert(a,b,base,lift,rowShade);
      insert(a,b,base+top,storey-top,rowShade);
      if(i===0){
        if(lift>.367)K.box(m.cinder,x,.164,.015,w,.328,.062,{level:2,tone:.796});
        K.box(m.cinder,(left+a)*.5,.164,.015,a-left,.328,.062,{level:2,tone:.796});
      }
      const cell={...face,index:j,last:n-1,level:i,x,y:base,aperture:w,sill:lift,
        height:h,storey,screenPosition:rg()<.241?0:rg(.09,1)*pt.flag,shop,porch:entry,sliding,factory};
      if(entry)porch(ctx,L,p,cell);else light(ctx,L,p,cell);
      if(balcony){
        if(!screen&&!broad)cell.depth=priv?.95:1.056;
        gallery(ctx,L,p,cell);
      }
      left=b;
    }
    insert(left,edgeEnd,base,storey,1);
    if(!i)K.box(m.cinder,(left+edgeEnd)*.5,.164,.015,edgeEnd-left,.328,.062,{level:2,tone:.796});
    if(belt){
      const thick=glazed?.239:.171;
      K.box(p.beam,0,base+storey-.144,.019,width+.011,thick,.121,{level:1,tone:.79});
      K.box(m.oil,0,base+storey-.164-thick*.5,.006,width,.033,.057,{level:2,tone:.877});
    }
    if(!i&&front)L.entry={x:(entryIndex-(n-1)*.5)*pitch,frame:F,storey:L.floor};
  }
  if(glazed||broad||p.showBeam&&!wing){
    for(let j=0;j<=n;j++){
      const u=(j-n*.5)*pitch;
      K.box(p.beam,u,L.high*.5,.064,wing?.209:.239,L.high,.137,{level:1,tone:.77});
      K.box(p.metal,u,.211,.072,.262,.422,.157,{level:2,tone:.778});
      if(broad||glazed)K.box(p.trim,u,L.high*.5,.149,.085,L.high-.069,.045,{level:2,tone:.833});
    }
  }
}

export function envelope(ctx,L,p){
  const {K,m,app,planting}=ctx;
  const {frame,w,d,n,pitch,high:H,family,name}=L;
  const screen=family==='screen',broad=family==='beacon';
  const depth=screen?1.573:broad?1.782:0;
  const D=d-depth;
  const shift=-depth*.5;
  const back=frame.offset(0,0,-d*.5,pi);
  const front=frame.offset(0,0,d*.5-depth);
  const apron=screen||broad?.613:.922;
  K.set(frame);
  K.box(m.cinder,0,-.112,apron*.5,w+.146,.183,d+apron+.163,{tone:.676});
  K.box(m.limestone,0,-.014,apron*.5,w+.179,.028,d+apron+.191,{tone:.763});
  app.ward.access.slab(frame,0,0,apron*.5,w+.179,d+apron+.191,name,'tile',4);
  // Inner leaf closes every dwelling even when the glass is too small
  // to resolve. Keep the front promenade open on the lower stories.
  const counter=ctx.press.smallTraders.has(name)?1.03:0;
  K.box(m.resin,0,H*.5,shift-counter*.5,w-.481,H,D-.481-counter,{tone:.743});
  K.block(0,H*.5-.136,shift,w+.153,H+.432,D+.093);
  row(ctx,L,p,front,{w,n,pitch,depth,screen,broad,front:true});
  row(ctx,L,p,back,{w,n,pitch,depth:0,screen:false,broad:false,back:true});
  const clear=D-.48;
  const returns=Math.max(Math.round((clear-.343)/4.062),2);
  for(const sign of side){
    const f=frame.offset(w*.5*sign,0,shift,half*sign);
    const pitch=(clear-.272)/returns;
    row(ctx,L,p,f,{w:clear,n:returns,pitch,depth:0,screen:false,broad:false});
    if(depth>0){
      const x=sign*(w*.5-.137);
      K.set(frame);K.block(x,1.772,d*.5-depth*.542,.227,3.88,depth*.966);
    }
  }
  L.apron=apron;L.projection=depth;
  L.step=frame.offset(L.entry.x,0,d*.5+apron+.0955);
  const pc=frame.intrinsic(0,0,apron*.5);
  planting.exclude.push({s:pc.x,z:pc.z,angle:L.yaw,width:w+.247,depth:d+apron+.284,pad:0});
}

