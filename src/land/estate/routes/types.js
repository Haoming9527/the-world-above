// Simulation envelopes centred on the feet for walking or on the midpoint
// of the rear contact patch for vehicles. These are artistic traffic limits.
export const vehicleTypes=Object.freeze({
  walk:{bit:1,half:.34,front:.34,back:.34,height:2,base:0,slow:1,fast:1.45,
    radius:.31,comfortable:.85,acceleration:1.13,grade:.281,minWidth:.91},
  cycle:{bit:2,half:.46,front:1.54,back:.42,height:2.1,base:1.14,slow:3.4,fast:5.6,
    radius:3.8,comfortable:6.7,acceleration:1.7,grade:.124,minWidth:1.86},
  trike:{bit:4,half:.56,front:1.95,back:.55,height:2.2,base:1.49,slow:2.2,fast:4.4,
    radius:4.8,comfortable:7.5,acceleration:1.1,grade:.113,minWidth:2.52},
  bus:{bit:8,half:1.09,front:4.35,back:1.19,height:2.85,base:3.28,slow:4,fast:7.7,
    radius:7.68,comfortable:12.6,acceleration:.913,grade:.082,minWidth:5.26}
});
const {walk,cycle,trike,bus}=vehicleTypes;
export function role(mode){
  const k=vehicleTypes[mode];
  if(!k?.bit)throw Error('Unknown way user '+mode);
  return k;
}

export function users(kind,width,grade,taper,leaf){
  const ok=m=>width>=m.minWidth&&grade<=m.grade;
  if(leaf||taper<.649)return 0;
  let mask=ok(walk)?walk.bit:0;
  // Cycling is shared with walkers on wide paths, the former railway
  // greenways, local streets and public bridge decks. Narrow residential
  // approaches remain pedestrian. Delivery trikes and the short surface
  // shuttle keep to the metalled carriageway.
  if(kind<=4&&ok(cycle))mask|=cycle.bit;
  if(kind===1&&ok(trike))mask|=trike.bit;
  if(kind===1&&ok(bus))mask|=bus.bit;
  return mask;
}

