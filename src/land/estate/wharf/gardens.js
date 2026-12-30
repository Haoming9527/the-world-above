import {cladding as F} from '../plans.js';

// Each mark is a root box in the court's frame. The wider ones are over
// the transverse beams and deep enough to take a small trained pear.
// The remaining stock stays below the wind screen.
const beds={
  weaving:[[-2.765,3.643,3.026,1.37],[2.862,4.318,2.791,1.158]],
  lift:[[-3.185,2.845,4.16,.927],[3.817,2.851,2.758,.931]],
  extract:[[1.96,4.63,3.821,1.776,.441],[-1.96,5.093,2.907,.918]],
  condenser:[[-2.397,6.647,3.924,.974],[2.654,6.265,3.631,1.611,.411]],
  hall:[[-2.817,4.538,2.924,1.075],[4.865,4.164,3.794,1.742,.465]],
  exchange:[[-3.273,13.376,4.129,1.862,.482],[2.517,13.376,3.781,1.862,.436],
    [4.778,8.251,1.675,4.743],[-4.566,8.251,2.087,4.743]],
  duct:[[-3.061,2.294,2.893,.981],[3.337,2.294,2.413,.981]]
};

function seats(b,at,centre,y,distance){
  const iron=0x474f4c,timber=0x9e6743;
  // A fixed trestle carries a shared table and the two seats. The foot
  // pads and crossheads bear on the same rails as the end boards.
  const width=2.274;
  for(const dir of [-1,1]){
    const x=centre+dir*.786;
    at(b,F.strake,iron,x,y+.006,distance,.117,.097,1.775,'shoe',1);
    at(b,F.bronze,iron,x,y+.079,distance,.116,.638,.096,'upright',1);
    at(b,F.seam,iron,x,y+.658,distance,.131,.071,.76,'cleat',1);
    for(const sign of [-1,1]){
      const v=distance+sign*.704;
      at(b,F.bronze,iron,x,y+.072,v,.091,.356,.089,'leg',1);
      at(b,F.seam,iron,x,y+.37,v,.119,.074,.394,'cleat',1);
    }
  }
  for(const sign of [-1,1]){
    at(b,F.bronze,timber,centre,y+.423,distance+sign*.704,width,.075,.436,'seat',1);
  }
  for(let j=-2;j<=2;j++){
    at(b,F.bronze,timber,centre,y+.711,distance+j*.161,width,.073,.15,'board',1);
  }
}

export function terraceGarden(b,a,wing,y,at){
  const {plant,retreat:{side}}=a.wharf;
  const turn=side&1,sign=side<2?1:-1;
  const edge=.5*(turn?wing.w:wing.d);
  a.orchard=[];
  for(const [u,v,w,d,pear] of beds[plant]){
    const h=pear?.906:.681;
    const rim=pear?0xb0b3a1:0x937357;
    at(b,F.strake,0x4f4a3f,u,y+.008,v,w-.193,.103,d-.193,'base');
    at(b,F.parapet,0x615849,u,y+.086,v,w,h-.086,d,'trough');
    // Four separate lengths of coping, with the compost and irrigation
    // line sitting below the lip. A narrow plinth lets rain pass below.
    for(const dir of [-1,1]){
      at(b,F.white,rim,u,y+h-.073,v+dir*(.5*d-.027),
        w+.057,.184,.112,'rim');
      at(b,F.white,rim,u+dir*(.5*w-.027),y+h-.072,v,
        .11,.181,d-.165,'rim');
    }
    const count=pear?1:Math.floor(Math.max(w,d)/1.38);
    at(b,F.seam,0x3b3028,u,y+h-.016,v,w-.14,.071,d-.14,'soil',0,pear?8:count);
    const X=turn?wing.x+sign*(edge+v):wing.x+sign*u;
    const Z=turn?wing.z-sign*u:wing.z+sign*(edge+v);
    for(let j=0;j<count;j++){
      const scale=pear??(.654+.071*((a.id+j)%4));
      const offset=(j+.5-.5*count)*Math.max(w,d)/count;
      const along=(w>d)!==!!turn;
      const angle=w>d?0:Math.PI*.5;
      a.orchard.push({kind:pear?'pear':'shrub',x:X+(along?offset:0),y:y+h+.033,
        z:Z+(along?0:offset),turn:.274*Math.sin(a.id+j)+side*Math.PI*.5+angle,
        h:scale,w:.87*scale,d:.79*scale,shade:.79+.062*((j+a.id)%3)});
    }
    if(pear){
      // Mixed underplanting either side of the leader, clear of the
      // half-metre strip around the root flare and both supply lines.
      for(const dir of [-1,1]){
        const x=w*.318*dir,z=d*.171*Math.cos(a.id+dir+u);
        a.orchard.push({kind:'shrub',x:X+(turn?z:x)*sign,y:y+h+.039,
          z:Z+(turn?-x:z)*sign,turn:1.693+z*8.81,
          h:.314+.057*dir,w:.39,d:.333,shade:.85+dir*.116});
        at(b,F.seam,0x38443e,u,y+h+.044,v+dir*(.5*d-.231),w-.161,.022,.018,'dripline',1);
      }
    }
  }
  if(plant==='exchange')seats(b,at,-1.795,y,3.201);
  if(plant==='condenser')seats(b,at,-1.337,y,2.757);
  if(plant==='hall')seats(b,at,.641,y,3.542);
}
