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
