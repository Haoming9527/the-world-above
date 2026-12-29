// Survey feet are .083 m and .055 m above the maintained track. Keep
// the survey centreline and length. Regrade the last few metres under
// each existing end wall and bury a small tongue under the path margin.
// Positive along coordinates climb the western approach. The east foot
// faces the reverse direction and its outer shoulder has more crossfall.
export const west=.269,east=.266;
export function bedding(t,L){
  const drop=.07-.01134*Math.min(t,1.23)-.0041*Math.max(0,Math.min(t,3.18)-1.23)
    -.0165*Math.max(0,t-3.18);
  return -Math.max(0,drop,.051-.011*(L-t));
}
export function breaks(L){
  return [-west,0,1.23,3.18,3.18+(.07-.01134*1.23-.0041*1.95)/.0165,L-.051/.011,L,L+east];
}

