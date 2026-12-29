import { createRailTime } from '../../src/railtime/index.js';

export function measure(sources) {
  const clock=()=>performance.now();
  const start=clock(), net=createRailTime(sources);
  const bootMs=clock()-start;
  const rows=[];
  const points=Array.from({length:256},(_,i)=>{
    const line=i%2?net.lines.rim:net.lines.express;
    return line.point(line.length*((i*89)%256)/256,12,4);
  });
  const batch=10, samples=250;
  const opts={pinned:null,maxCars:0};
  for (const maxCars of [96,48,0]) {
    opts.maxCars=maxCars;
    const times=[];
    let count=0;
    for (let i=0;i<samples+40;i++) {
      const camera=points[i%points.length];
      opts.pinned=i%3===0?net.ids[i%net.ids.length]:null;
      const seconds=i*net.circuits[0].period/samples;
      let n=0;
      const tick=clock();
      for (let j=0;j<batch;j++) {
        n+=net.update(seconds+j/60,camera,opts).length;
      }
      const dt=(clock()-tick)/batch;
      if (i>=40) {
        times.push(dt);
        count+=n;
      }
    }
    times.sort((a,b)=>a-b);
    const percentile=q=>times[Math.floor(q*times.length)];
    rows.push({maxCars,averageCars:count/(samples*batch),
      medianMs:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99)});
  }
  const sign=net.next('rim','tamarind',1,11);
  const trip=net.journey(sign.trainId,'east',11);
  const car=net.train(sign.trainId,trip.openAt);
  if (!sign.boardable || !car.boardable || car.station!=='east' || !Number.isFinite(car.cars[0].matrix.determinant()))
    throw Error('Failed passenger schedule or frame test');
  return {bootMs,trainCount:net.ids.length,batch,samples,rows};
}
