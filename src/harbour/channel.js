import {smooth} from '../base/space.js';

// The grate and its stone seat stop together at the cart crossings.
export const channelRuns=[
  [-189.703,-176.733],[-170.398,-123.731],[-114.944,-74.895],
  [-67.371,-41.447],[-35.682,-7.351],[7.933,27.618],
  [33.319,77.111],[88.024,106.274]
];

export function channelFall(x){
  for(const [a,b] of channelRuns){
    if(x>=a&&x<=b)return .0034*smooth(0,.72,Math.min(x-a,b-x));
  }
  return 0;
}
