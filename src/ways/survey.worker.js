import {indexStreets} from './survey.js';

self.onmessage=({data:{buffer,aprons,connectors,sites}})=>{
  const t=performance.now();
  const map=indexStreets(buffer,aprons,connectors,sites);
  self.postMessage({...map,computeMs:performance.now()-t},[map.xy.buffer]);
};
