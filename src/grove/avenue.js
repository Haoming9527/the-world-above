import {toSHZ} from '../base/space.js'

// Keep the existing lease tree IDs. These exposed gardens have an
// additional winter cut-back, while the neighbouring trees grow freely.
// Planting records use signed thirds of a metre, like the parcel survey.
const lot=(x,z)=>x*65536+z
const pears=new Set([
  lot(-770,-1263),lot(-693,-1082),lot(-616,-1115),
  lot(411,-1075),lot(465,-1045),lot(589,-1153),lot(640,-1032),
  lot(702,-1040),lot(775,-993),lot(830,-884),lot(958,-955),lot(1020,-743)
])
const heads=new Map([
  [lot(-616,-1070),3],[lot(-552,-1147),2],
  [lot(482,-1091),3],[lot(561,-1010),2],[lot(648,-989),3],
  [lot(722,-962),2],[lot(770,-904),3],[lot(926,-979),2]
])
export function trainedStock(species,s,z,size){
  if(s< -265||s>356||z< -448||z> -214||size<.7)return -1
  const id=lot(Math.round(s*3),Math.round(z*3))
  if(species==='plane')return heads.get(id)??-1
  return species==='pear'&&pears.has(id)?2:-1
}

// Retain the original garden reservations. Trained trees sharing the
// same pruning head do not all receive their winter cuts at the same
// age. The young standards have paler, later leaves, unlike the older
// spring canopy above the southern shop frontages.
const treatments=new Map([
  // Plot                    height  spread   flush   value  leader
  [lot(-770,-1263),          [ .90,   .88,    -.53,   .88 ]],
  [lot(-616,-1115),          [ .94,   .99,     .15,  1.02 ]],
  [lot(-616,-1070),          [ .98,   .92,    -.43,   .86 ]],
  [lot(-552,-1147),          [ .79,   .97,     .67,   .96 ]],
  [lot( 482,-1091),          [ .97,   .92,    -.47,   .88 ]],
  [lot( 561,-1010),          [ .88,   .97,    -.63,  1.03, 4 ]],
  [lot( 589,-1153),          [ .84,   .96,     .29,   .92 ]],
  [lot( 640,-1032),          [ .96,   .91,    -.53,   .86 ]],
  [lot( 648, -989),          [ .76,   .98,     .29,   .91 ]],
  [lot( 702,-1040),          [ .81,   .82,     .76,  1.07 ]],
  [lot( 722, -962),          [ .94,   .89,    -.76,   .93 ]],
  [lot( 770, -904),          [ .98,   .99,    -.25,  1.02, 4 ]],
  [lot( 775, -993),          [ .92,   .84,     .18,   .83 ]],
  [lot( 830, -884),          [ .78,   .91,    -.31,   .84 ]],
  [lot( 926, -979),          [ .86,   .97,     .71,   .97 ]],
  [lot( 958, -955),          [1.00,   .84,    -.77,   .88 ]]
])

export function gardenTreatment(species,position){
  if(position.z> -254||position.z< -444)return
  const {x:s,z}=toSHZ(position)
  const id=lot(Math.round(s*3),Math.round(z*3))
  if(!(species==='plane'&&heads.has(id)||species==='pear'&&pears.has(id)))return
  return treatments.get(id)
}
