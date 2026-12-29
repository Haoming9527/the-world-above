// Local legal time, minutes past midnight. A midnight crossing denotes
// a late shift spilling into the next rotation of the lighting schedule.
const shifts={
  1:[344,558],3:[316,862],4:[348,674],5:[325,1167],6:[350,552],
  51:[340,1063],52:[375,818],53:[362,1022],54:[373,912],55:[371,1287],56:[353,792],
  610:[349,786],611:[331,611],612:[476,1318],
  621:[298,704],622:[354,745],623:[371,1213],624:[440,976],
  625:[335,771],626:[363,680],627:[304,1103],
  641:[357,1172],642:[274,742],643:[292,761],644:[304,733],645:[336,708],646:[343,723],
  661:[446,955],662:[362,711],663:[695,1182],664:[424,1111],665:[362,668],
  666:[362,683],667:[589,1324],668:[376,1175],669:[367,723],681:[355,1033],682:[358,1041]
};
export const hoursFor=id=>shifts[id];
export function onDuty(hour,interval){
  if(!interval)return true;
  const t=60*hour,start=interval[0],end=interval[1];
  return end>start ? t>=start&&t<end : t>=start||t<end;
}

// Wait until a person is outside the visitor's immediate view before
// changing the roster. Distant routes continue to follow local time.
// Reserve any seat being used, including while the visitor stands up.
export function attendance(app){
  const {time,user,actions,camera}=app;
  return (a,initial=false)=>{
    if(!a.hours)return true;
    let next=onDuty(time.hour,a.hours);
    if(next&&a.seatKey&&actions.focus?.seatKey===a.seatKey)next=false;
    if(next===a.present)return next;
    if(!initial&&!time.snap&&a.present!==undefined){
      const p=user.p;
      if(Math.abs(p.y-a.h)<20){
        const x=a.s-p.x,z=a.z-p.z,d2=x*x+z*z;
        const v=camera.matrixWorld.elements;
        if(d2<10.24||d2<1320&&x*v[8]+z*v[10]<.25*Math.sqrt(d2))return a.present;
      }
    }
    a.present=next;
    return next;
  };
}

// The same records go to the renderer and seat controls. The opposite
// cushion of an occupied bench remains a working place to sit.
const visits=[
  ['quay-sit-0',1,311,551],['quay-sit-2',0,565,915],['quarter-bench-3',0,338,647],
  ['quarter-bench-3',1,338,687],['quarter-bench-4',1,965,1218],['quay-sit-9',0,339,760],
  ['quarter-bench-7',0,369,713],['quay-sit-14',1,777,1249],['canal-bench-2',0,309,554],
  ['viaduct-seat--156.99',0,446,1240],['viaduct-seat--44.2',0,362,781],
  ['viaduct-bench--87',1,604,801],['viaduct-seat-20.1',1,1051,15],
  ['viaduct-bench-90',1,381,958],['porch-3',0,313,547],['porch-10',1,392,1078],
  ['porch-13',0,672,941],['balcony-table-19',0,350,561],['balcony-table-19',1,349,556],
  ['balcony-table-22',1,930,1247],['porch-25',1,436,961],['porch-30',1,346,496],
  ['porch-33',0,602,1172],['mews-dyer',0,344,671],['mews-pollen',1,366,728],
  ['mews-post',0,721,1096],['mews-post',1,704,1096],['mews-elm',1,585,802],
  ['mews-spring',1,389,524],['mews-chestnut',0,568,876],['mews-chestnut',1,568,879],
  ['mews-court-south',1,871,1204],['mews-lemon',0,318,481],['mews-olive',1,348,744],
  ['mews-olive',0,369,748],['mews-field',0,467,856],['mews-apple',1,412,807],
  ['mews-lever',1,330,542],['mews-thimble',1,707,771],['mews-east-end',1,442,769],
  ['mews-spindle',0,319,510],['mews-tern',0,539,667],['mews-gate',1,355,741],
  ['mews-wren',1,418,712],['mews-wilder',0,340,577],['mews-mill',0,747,861],
  ['garden-arrival',0,366,675],['garden-survey',1,440,922],['garden-linden',0,519,763],
  ['garden-swimmers',1,361,658],['garden-pool',0,381,608]
];
export function benches(app){
  const {district,crowd}=app;
  const lookup=new Map(district.set.benches.map(r=>[r.site.id,r]));
  for(const [j,[id,n,a,b]] of visits.entries()){
    const {f,site,places}=lookup.get(id);
    const seatKey=id+'-'+n;
    const list=site.neighbours??=[];
    list[n]=crowd.settle(721+j,f,places[n],true,{hours:[a,b],seatKey,converse:site.kind==='cafe'});
  }
}

