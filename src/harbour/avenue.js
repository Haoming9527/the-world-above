// The rain beds and the marks left by the tank covers share one
// survey. The position of each tap follows its lamp, along the quay.
export const rainBeds=[
  [-183.727,5.03,'plane',.711],[-163.997,3.27,'pear',1.063,2,.92],
  [-147.368,5.51,'plane',.615,3,4.45],[-133.172,3.476,'pear',.902,1,5.89],
  [-101.392,4.811,'plane',.784],[-86.611,3.879,'pear',.991,1,.13],
  [-63.111,5.241,'plane',.859],[-48.731,4.988,'plane',.733],
  [-29.451,3.59,'pear',1.114,0,4.32],[-13.617,4.125,'plane',.924,4,3.37],
  [13.947,5.864,'plane',.495,3,2.872],[23.287,2.679,'pear',.813,2,2.181],
  [38.841,5.093,'pear',1.172,1,5.06],[51.668,4.649,'plane',.782,0,4.02],
  [67.273,6.902,'plane',.808,2,4.84],[93.061,4.93,'plane',.746],[103.54,3.31,'pear',.941,0,2.75]
].map(([s,w,type,size,stock,turn],i)=>{
  const z=-120.972+(i%3===1?.317:0);
  const d=i%3===0?2.724:2.431;
  const sign=i===1||i===9||i===14?-1:1;
  const spot=s+sign*(w*.5+.566);
  const fixture=[1,3,7,9,12,14,16].includes(i)?(i%3===1?'recycle':'fountain'):null;
  return {i,s,z,w,d,type,size,stock:stock??i%2,turn,sign,spot,fixture};
});
