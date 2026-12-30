// Standing positions in Player.pose coordinates. The middle coordinate is
// the finished floor underfoot, including raised platforms and bridge decks.
const stop=(group)=>(id,label,foot,yaw,pitch)=>({id,label,group,pose:[foot,yaw,pitch]});
const quay=stop('Tamarind Quay'),civic=stop('Gardens & halls');
const water=stop('Waterfront'),far=stop('Further afield');

export const places=[
  quay('apartment','Apartment 17D',[-1.42,54,1.25],-.25,-.105),
  quay('balcony','The balcony',[-.2,53.9905,-4.73],-.074,.176),
  quay('cafe','Second Bloom café',[-11,.11768,-19.7],1.361,.025),
  quay('station','Tamarind Station',[24.5,10.1,-41.7],.402,-.098),

  civic('archive','Quay Archive',[5.6,.119,-25.6],-1.8,.05),
  civic('market','Flower market',[-27.21,.119,-93.15],1.24,.05),
  civic('garden','Old Seed Garden',[52.41,.056,-91.5],1.753,-.065),
  civic('pine','Pine Prospect',[-132.54,.058,101.7],3.055,.412),

  water('works','Quay Works No. 6',[-108.77,.119,-125.11],2.655,.08),
  water('lido','East Lido',[144,.292,20],.09,-.12),
  water('pier','Ferry pier',[-4,.119,-124.8],-.42,-.025),
  water('bridge','Spindle Bridge',[81.5,4.69362,-193.8],-.023,.057),

  far('strand','North Strand',[208,0,-324],.353,-.092),
  far('mill','Mill garden',[-179.52,0,-341.985],.495,-.015),
  far('wheat','Wheat fields',[3478,15.7,-3070],-.27,-.096),
  far('ridge','Forest ridge',[-5450,410.93377,6090],-.93,.057)
];
