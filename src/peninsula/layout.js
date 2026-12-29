// One atlas, two sets of four channels. The second set starts 1024 rows
// below the first. Every extent and offset is an even number of texels so
// the same addresses work on compact devices after halving both axes.
export const width=2048,rows=1024;
const surface=(name,w,h,x,y,bounds)=>({name,w,h,x,y,bounds,cols:1,levels:null});
const volume=(name,w,h,x,y,bounds,cols,levels)=>({name,w,h,x,y,bounds,cols,levels});
const district=[-226,176,-148,154];
const shore=[-192,112,-134,-116];
const dock=[-7,48,-142,-131];
const garden=[8,63,-116,-63];
const street=[-9,9,-120,-57];
const moon=[46.2,59.1,-112.8,-102.8];
export const charts=[
  surface('plain',638,480,1100,438,district),
  surface('walk',148,510,1890,0,street),
  surface('station',726,132,1164,0,[-69,73,-62,-36]),
  surface('avenue',1692,100,0,918,shore),
  surface('deck',1100,220,0,438,dock),
  surface('pear',308,296,1738,510,garden),
  surface('moon',150,112,1740,396,moon),
  surface('works',306,186,1740,810,[-168,-74,-121,-63]),
  volume('city',194,146,0,0,district,6,[.33,1.77,5.88]),
  volume('shelter',152,40,0,658,[-7,48,-144,-130],7,[-1.28,-.73,-.17,.37,.95,1.62,2.34]),
  volume('road',272,18,1164,132,shore,2,[.32,1.61,3.8]),
  volume('orchard',48,46,1164,294,garden,12,[.26,1.37,2.83,4.8]),
  volume('room',32,26,1164,386,moon,18,[.27,.73,1.2,1.69,2.24,2.97]),
  volume('spine',24,88,1744,132,[-11,11,-119,-57],6,[.35,1.61,4.3])
];
// Overlaps are composited in order, from broad fields to fine patches.
export const beds=['plain','works','pear','station','avenue','walk','deck','moon'];
export const air=['city','orchard','spine','road','shelter','room'];
export const resolution=compact=>compact?2:1;
export function expanded({cols,w,h,levels}){
  const count=levels?levels.length*6:1;
  return [w*cols,h*count/cols];
}
