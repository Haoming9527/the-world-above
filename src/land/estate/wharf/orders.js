import {Color} from 'three';

// The old foundations are survey marks. These orders only start after
// the original dimensions, sill, steps and street apron have been set.
// A retreat removes a strip from one end above the given base storeys.
// Door and gallery numbers use the same outward quarter turns as the lot.
const bay=(side,column)=>({side,column});
const retreat=(side,depth,column)=>({side,depth,passage:bay(side,column)});
const gallery=(side,section,group,mass,style,room)=>({side,section,group,mass,style,room});
export const alterations=new Map([
  // Above Spindle Bridge. The long former store now has a quieter
  // gallery side, a roof drying court and a shorter rear stair.
  [23770,{floors:5,base:2,tone:0x994d37,retreat:retreat(3,5.83,0),
    gallery:gallery(0,'bronze',2,0x567168,13,[0,1,0xd5bb83]),plant:'extract',
    racks:[[3,1,.21,0xe6dccb,0x789386]]}],
  [12604,{floors:1,tone:0x35565c,plant:'hatch'}],
  [11087,{floors:1,tone:0xb7a081,plant:'duct'}],
  [14536,{floors:3,tone:0x824232,plant:'laundry'}],
  [3702, {floors:4,base:1,tone:0x974831,retreat:retreat(3,14.61,1),
    gallery:gallery(1,'zinc',2,0x634132,15,[2,3,0x485556]),plant:'exchange'}],
  [1599, {floors:1,tone:0xa77a5b,plant:'kiln'}],
  // The long weaving rooms and the malt store are inland of the line.
  // One of the old warehouses still feeds the paired day bins.
  [24573,{floors:4,base:2,tone:0x904938,retreat:retreat(3,5.16,1),
    gallery:gallery(2,'sable',1,0x42585b,14,[0,2,0x435353]),plant:'weaving'}],
  [24150,{floors:9,base:3,tone:0x915540,retreat:retreat(0,3.74,1),
    gallery:gallery(1,'sun',1,0xa39274,12,[0,1,0x44544e]),plant:'lift'}],
  [9166, {floors:1,tone:0x754536,plant:'malt'}],

  // The garden court has its own entrance through the old second bay.
  // Its roof is also the western terrace of the four new storeys.
  [28536,{floors:6,base:2,tone:0xd9b883,passage:bay(2,1),retreat:retreat(1,7.36,1),
    gallery:gallery(2,'fluted',2,0x734833,12,[3,5,0x926145]),plant:'condenser',
    racks:[[2,0,-.77,0xd59153,0xe5dbbd],[4,1,.354,0xe3dbb7,0x6d7a67]]}],
  [8051, {floors:1,tone:0x44665c,plant:'nursery'}],
  [15277,{floors:4,base:2,tone:0x86563b,retreat:retreat(1,5.37,0),
    loft:0xded3b9,plant:'hall'}],

  // Reef & Line retains just the shop and a roof lantern. The two
  // old storehouses behind it step up to the neighbouring laboratory.
  [14005,{floors:1,tone:0x3c656d,plant:'lantern'}],
  [11228,{floors:3,base:1,tone:0xdfb286,
    gallery:gallery(1,'bronze',2,0x995a46,14),plant:'lantern'}],
  [17481,{floors:5,base:1,tone:0x8c4f42,plant:'drum'}],
  [18765,{floors:4,base:2,tone:0x9a5435,retreat:retreat(0,3.08,1),
    loft:0xceb28e,plant:'duct'}]
]);
for(const order of alterations.values())order.tone=new Color(order.tone);
