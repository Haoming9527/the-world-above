import {cladding as F,bays} from './plans.js';

// Rope-access plant and recessed drying galleries. Side is numbered in
// the same direction as the entrance plan. All floors above the market
// are at 3.48 m centres. A shelf runs through the face of the supporting
// slab. Its runners slot into that shelf and continue under the glazing.
const H=3.48;
const salt=0xbebaaa,limestone=0xbbb3a6,slip=0x8f7b67,glaze=0x557475;
const bronze=0x785041,drain=0x3f4849,brass=0x9c8259,white=0xded9c6;
const black=0x3e4442,graphite=0x59594f,gold=0xb49267;
const signs=[-1,1];

function gallery(works,x,y,z,side,W,reach,tone,form=0,bottom=0){
  const turn=side*Math.PI*.5;
  const {piece}=works.plan(x,y,z,turn);
  const parapet=form===0||form===3;
  const seat=form===2?.482:.391;
  const height=1.177;
  const line=reach-.132;
  // Deepened slab edge and sealed pan with a return on both ends. The
  // outside toe is proud of the panel, where streaks leave the upper lip.
  piece(F.cap,form===2?graphite:limestone,0,-seat+.038,.5*reach-.113,W,seat,reach+.254,bottom);
  piece(F.seam,drain,0,-seat+.06,reach+.007,W+.053,.112,.136,2);
  piece(F.bronze,black,0,.017,line,W-.069,.158,.186,bottom);
  if(parapet){
    piece(F.strake,tone,0,.113,line,W-.142,.816,.194,bottom);
    piece(F.railing,glaze,0,.886,line,W-.143,.31,.066,2);
  }else{
    piece(F.railing,glaze,0,.135,line,W-.113,1.034,.121,bottom);
  }
  piece(F.white,white,0,1.147,line,W+.015,.081,.162,bottom);
  for(const d of signs){
    const u=d*(W*.5-.092);
    piece(F.seam,tone,u,.016,reach*.5,.138,height,reach-.211,bottom);
    piece(F.seam,salt,u,1.144,reach*.5,.152,.084,reach-.171,2);
    piece(F.bronze,slip,u*.913,-seat-.112,.358*reach,.249,.211,.849*reach,2);
  }
  if(form===3||form===1){
    const rise=H-.391;
    for(const dir of signs){
      const u=dir*(.5*W-.171);
      piece(F.bronze,salt,u,.016,line-.099,.189,rise,.196,2);
    }
    piece(F.white,tone,0,rise-.056,.5*reach-.083,W+.146,.201,reach+.189,2);
    piece(F.strake,tone,W*.343,1.081,line-.057,W*.278,rise-.997,.131,2);
  }
}

// Long cooling plenums are broken at each fan bank. Paired risers collect
// the condensate. The removable screen is set behind the projecting trims.
function intake(works,x,z,side,W,start,finish,stride,tone,reach=1.831){
  const y=start*H,h=H*(finish-start);
  const {piece}=works.plan(x,y,z,side*Math.PI*.5);
  const wide=W>.36*h;
  const width=wide?W*.116:W*.176;
  for(const dir of signs){
    const edge=dir*(.5*W-.23);
    piece(F.white,salt,edge,-.018,.184,.521,h+.134,.561,0);
    piece(F.seam,drain,edge-dir*.313,-.017,.25,.097,h+.023,.356,2);
  }
  const u=-W*.151;
  piece(F.strake,tone,u,.019,.161,width,h-.041,.473,0);
  piece(F.seam,brass,u+.5*width,.426,.379,.138,h-.6,.205,2);
  for(let i=start;i<finish;i++){
    const v=H*(i-start),major=!((i-start)%stride);
    piece(F.bronze,major?salt:slip,0,v+.021,.156,W+.199,major?.359:.146,major?.668:.439,major?0:2);
    if(!major)continue;
    const left=i%2===0;
    const p=left?-.334*W:.17*W;
    const size=left?W*.201:W*.422;
    piece(F.louvre,left?glaze:graphite,p,v+.269,.109,size,H-.41,.512,0);
    piece(F.white,salt,p,v+H-.205,.185,size+.014,.251,.616,2);
    if(i>start)gallery(works,x,H*i,z,side,W+.056,reach,tone,2);
  }
  piece(F.white,salt,0,h-.141,.093,W+.229,.291,.964,0);
}

// Set the outdoor rooms on the joint between successive side screens.
// A common reinforced slab carries their parapets. The two returns bear
// the entire height of each stack, extending through its upper drip edge.
function sunrooms(works,x,z,side,bottom,top,width,reach,shade,service){
  const {piece}=works.plan(x,H*bottom,z,side*Math.PI*.5);
  const span=(top-bottom)*H;
  for(const d of signs){
    const u=d*(width*.5-.187);
    piece(F.white,salt,u,-.457,.5*reach-.028,.369,span+.64,reach+.224,0);
    piece(F.seam,bronze,u,-.357,reach+.097,.153,span+.372,.123);
  }
  const count=top-bottom;
  for(let row=0;row<=count;row++){
    const q=H*row;
    const crown=row===count;
    const material=row===0||crown?limestone:slip;
    piece(F.cap,material,0,q-.422,.5*reach-.036,width+.096,.443,reach+.41,0);
    piece(F.seam,graphite,0,q-.465,reach+.153,width+.123,.112,.184,1);
    if(crown)break;
    const upper=q+1.06;
    piece(F.railing,glaze,0,q+.019,reach-.18,width-.621,1.045,.122,0);
    piece(F.white,salt,0,upper,reach-.18,width-.411,.112,.173,1);
    // A fixed perforated cupboard screens the laundry sink. Other
    // occupants can slide their narrow timber screen along the rail.
    const bay=Math.min(3.65,.168*width);
    const pad=.5*width-.52*bay-.352;
    piece(F.strake,shade,service*pad,q+.036,reach-.331,bay,H-.415,.21,0);
    piece(F.seam,brass,service*(pad-.467*bay),q+.081,reach-.203,.094,H-.546,.102,1);
    if((row+bottom)%3===0){
      piece(F.louvre,white,-service*.805*pad,q+1.12,reach-.274,.849*bay,H-1.555,.081,1);
    }
  }
}

export function towerDetail(a,works,sign,spin){
  const {sw:w,sd:d,id,floors,family}=a;
  const original=works;
  works={plan(...args){
    const {piece}=original.plan(...args);
    return {piece(kind,colour,u,v,q,W,H,D,level=1,profile=0,extra){
      piece(kind,colour,u,v,q,W,H,D,level,profile,{...extra,gallery:true});
    }};
  }};
  if(family==='mill'&&id!==10&&w>28&&d>17){
    const width=d*.771;
    const start=3,end=floors+1.009;
    intake(works,-sign*w*.457,0,sign>0?3:1,width,start,end,id===634?3:5,
      id===634?0x937461:brass,id===200?1.381:id===527?1.623:1.831);
  }
  if(id===1){
    // The oxygen laboratory has a separate bronze service route on the
    // short end. Lifts and hose connections interrupt it at transfer floors.
    const j=Math.round(floors*.536),k=Math.round(floors*.78);
    for(const [W,D,X,begin,end] of [
      [w*.648,d*.764,-sign*.095*w,3,j],
      [w*.523,d*.678,-sign*.072*w,j+1,k],
      [w*.424,d*.601,-sign*.052*w,k+1,floors]]){
      const count=bays(D,F.tower),pitch=D/count;
      const outside=X-sign*.5*W;
      const direction=sign>0?3:1;
      const face=works.plan(outside,H*begin,0,direction*Math.PI*.5);
      for(const i of [1,Math.floor(count*.391),count-2]){
        const u=(i-.5*count)*pitch;
        const h=(end-begin)*H;
        const run=begin===3?1.132:.814;
        face.piece(F.strake,i===1?slip:glaze,u,.072,.341,.402,h-.184,.888,0);
        face.piece(F.seam,i===1?drain:gold,u+.023,.421,.745,.19,h-.677,.225,2);
        face.piece(F.white,salt,u,.035,.25,.708,.535,run,2);
      }
      let i=0;
      for(let n=begin+5;n<=end-2;n+=5){
        const tone=i%3===0?bronze:i%3===1?salt:glaze;
        const side=i%2?1:-1;
        const wing=side*(W*.107);
        if(i%3!==1)gallery(works,X+wing,n*H,D*.5,0,W*(i%3===0?.618:.712),2.081,tone,i%4===0?0:2);
        if(i%2===1)gallery(works,outside,n*H,side*.084*D,direction,D*.765,2.353,tone,i%3===1?3:0);
        i++;
      }
    }
  }
  if(id===82||id===433){
    const n=Math.max(3,Math.ceil(floors/9));
    for(let i=0;i<n;i++){
      const f=i/n;
      const X=f*w*sign*.223,Z=spin*f*d*.119;
      const W=w*(.88-.451*f),D=d*(.827-.241*f);
      const start=3+Math.round(f*(floors-3)),end=3+Math.round((i+1)*(floors-3)/n);
      const slots=bays(W,i===0?F.ceramic:F.terrace),pitch=W/slots;
      const upper=end-1,lower=start+(i%2===1?1:2);
      const tone=[bronze,glaze,slip,bronze,drain][i];
      const bank=Math.min(slots-2,id===82?[5,6,4,5,4][i]:[4,3,4,3][i]);
      const far=i%2===0?2:slots-bank-2;
      const position=(far+.5*(bank-slots))*pitch;
      sunrooms(works,X+position,Z+spin*D*.5,spin>0?0:2,lower,upper,
        pitch*bank-.148,2.49,tone,spin);
      const edge=Z+spin*D*.5;
      const shaft=spin*d*(.168-.054);
      const length=Math.abs(edge-shaft)-2.351;
      if(i>0&&length>6.42){
        sunrooms(works,X+.5*W,edge-spin*(.5*length+1.501),1,start+1,
          end-(i%2===0?1:2),length,1.863,i%2?salt:bronze,-spin);
      }
    }
  }
  if(id===75){
    const summit=Math.round(floors*.805);
    const n=Math.max(2,Math.round((summit-3)/13));
    const station=sign*w*.256;
    const cold=d*.044*spin+.3435*d,hot=d*.3965;
    // The cross-court bridges continue into a shaded public room at
    // either end. Its deeper visor shades the corresponding gallery.
    for(let i=0;i<n;i++){
      const storey=summit-(n-1-i)*Math.floor((summit-4)/n);
      const tone=i%2===0?gold:salt;
      gallery(works,station,H*(storey-2),hot,0,w*.19,3.323,tone,3);
      gallery(works,-station,H*(storey-2),cold,0,w*.202,2.974,bronze,3);
      for(const [X,Z,W] of [[station,hot,w*.19],[-station,cold,w*.196]]){
        const face=works.plan(X,H*(storey-2),Z);
        face.piece(F.white,white,0,H*2-.438,1.381,W+.418,.568,3.172,0);
        face.piece(F.strake,tone,0,H*2-.654,2.865,W+.166,.36,.189,2);
      }
    }
    const edge=station+sign*w*.332*(.415+.194*.5);
    intake(works,edge,0,sign>0?1:3,d*.785,3,floors,12,slip);
  }
}
