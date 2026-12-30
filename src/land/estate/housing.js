import {Color} from 'three';

// Repairs follow the individual leases, in street order. The same colour
// is used for the surveyed block, its close lining and its reflected walls.
// A gallery names the quarter-turn of the garden face, followed by the
// section and the number of openings sharing a sheltered bay.
function house(tone,style,gallery=null,roof=null){
  return {tone:new Color(tone),style,gallery,roof};
}

const attic=(rise,tile,hip=false)=>({rise,tile,hip});
export const houses=new Map([
  // The landing, winter garden, inn, Lower Stores and the market gardens.
  [28536, house(0xe9ddc2,0)],
  [8051,  house(0xe6e1d4,5,null,attic(3.557,2,true))],
  [10487, house(0xead7b1,2,null,attic(3.194,3))],
  [22332, house(0xb48162,3,null,'brick')],
  [13469, house(0xe7dbba,12,[1,'sun',3])],
  [31642, house(0x7a5145,13,[0,'fluted',2],'studio')],
  [14005, house(0xb7c5bf,0)],
  [6863,  house(0xf0eadd,0)],
  [26816, house(0xf2e7d5,1)],
  [18765, house(0xdeb16f,4)],
  [11228, house(0xe2c484,1,null,'slate')],
  [17481, house(0xf0e4cc,1)],
  [15277, house(0xdadbc8,3)],
  [17758, house(0x794832,8,null,attic(1.947,1))],
  // Above the market a group of conversions keeps the old ochre brick.
  // New floors over the gardens are lighter and set back behind the wall.
  [32067, house(0xf0e4cc,0)],
  [31328, house(0xd2a773,0,null,attic(2.931,3,true))],
  [10708, house(0xa4846f,5)],
  [25461, house(0x8c4d38,6)],
  [18558, house(0xad6742,7,[0,'zinc',2])],
  [7912,  house(0xe9d5ad,12)],
  [5054,  house(0x764735,8)],
  [15812, house(0xe8e4db,14,[2,'sun',2],'studio')],
  [24573, house(0x8f4939,6)],
  [24150, house(0x3e5254,12)],
  [9166,  house(0xac6149,7)],
  [25453, house(0xdeccb1,15,[2,'zinc',3])],
  [32222, house(0xe4dac4,15)],
  [21431, house(0xc6a380,15)],
  [3933,  house(0xe9e3d4,13,[0,'fluted',2])],
  [3190,  house(0xa4917d,13)],
  // The long blocks behind the Express. One row uses enamelled parapets,
  // another deep pairs of concrete boxes and a dark metal return.
  [5433,  house(0xb9a88a,12,[0,'sable',3],'studio')],
  [1617,  house(0xf0efe7,14,[0,'sun',3])],
  [943,   house(0xdeddd0,15,[0,'fluted',2])],
  [9345,  house(0x8f6f51,13,[1,'zinc',2],'studio')],
  [21507, house(0x864331,8,null,'brick')],
  [9203,  house(0xd5c6ac,15)],
  [24696, house(0xa15b46,7)],
  [6921,  house(0x935543,8)],
  [1904,  house(0x4e524e,12,[0,'bronze',2],'studio')],
  [13085, house(0xdad2be,14,[2,'bronze',2])],
  [1140,  house(0x574f46,14)],
  [1152,  house(0xdde1da,15)]
]);

// Some stacks were glazed in as winter rooms, from the first opening
// named up to the second. The rest of each floor keeps its open rail.
export const winterRooms=new Map([
  [31642,[3,4,0x8c6050]],
  [15812,[0,2,0xd8cbb7]],
  [3933, [0,1,0x9b7054]],
  [5433, [6,8,0xc2b397]],
  [943,  [2,4,0x525c58]],
  [1904, [4,5,0x97634a]],
  [13085,[5,7,0xd1c4ac]]
]);
export const setback={10:1.54,11:2.025};

// Communal stair lights over the entrance floor. Each replaces one
// stack of ordinary lights. Offsets are measured along the given side.
export const landings=new Map([
  [9345, {side:0,offset:-7.881,blocks:7,frame:0x51483f}],
  [943,  {side:3,offset:-2.892,blocks:5,frame:0x464f52}],
  [21507,{side:2,offset:-2.919,blocks:5,frame:0x473e37}]
]);

// The old lime row and the villas at the market turn have room for
// a sliding leaf on each side. The inn's narrower piers keep hinges.
export const sliding=new Set([28536,22332,14005,6863,26816,11228,15277,32067]);

// Small hook-on racks on the sheltered side of a party wall. Each
// record gives the storey, bay, measured offset and two household linens.
export const airing=new Map([
  [13469,[[2,0,-.74,0xe8dcba,0x87594e]]],
  [31642,[[1,1,.755,0x8e5141,0xcfac72]]],
  [15812,[[4,3,-.81,0xadb9ac,0xf2e8d2]]],
  [3933, [[2,2,.9,0xe6d5b5,0x915945]]],
  [5433, [[4,2,.73,0x9f5542,0xf8e2bd],[6,4,-.82,0xcacbc1,0x9eabaf]]],
  [1617, [[3,6,-.79,0x9faba6,0x65736b]]],
  [943,  [[3,5,1.18,0xbacac9,0xe4dac8],[7,4,-.84,0xfff3de,0xce8066]]],
  [9345, [[5,3,.86,0xf3e4c5,0xa8bec2]]]
]);
