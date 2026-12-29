import {topology} from './topology.js';
self.onmessage=({data})=>{
  const start=performance.now();
  const graph=topology(data.map,data.bridges);
  graph.stats.workerMs=performance.now()-start;
  self.postMessage(graph,Object.values(graph).filter(ArrayBuffer.isView).map(t=>t.buffer));
};

