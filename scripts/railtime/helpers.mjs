import { readFileSync } from 'node:fs';
import { createRailTime } from '../../src/railtime/index.js';

export const data = route=>JSON.parse(readFileSync(new URL('../../public/network/'+route+'.json',import.meta.url),'utf8'));
export const sources={express:data('express'),rim:data('rim')};
export const rail=()=>createRailTime(sources);

export function record(results,key,val,where) {
  if (!Number.isFinite(val)) throw Error('Non-finite '+key+' at '+where);
  if (key in results && results[key].value>=val) return;
  results[key]={value:val,where};
}
export const rounded=results=>Object.fromEntries(Object.entries(results).map(([k,v])=>[k,Number(v.value.toFixed(8))]));
