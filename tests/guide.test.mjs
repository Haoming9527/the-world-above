import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, resolve, relative} from 'node:path';

const base=fileURLToPath(new URL('../',import.meta.url));
function chapters(dir) {
  return readdirSync(resolve(base,dir),{recursive:true}).filter(p=>p.endsWith('.md')).map(p=>resolve(base,dir,p));
}
const homepage=resolve(base,'README.md');
const links=file=>Array.from(readFileSync(file,'utf8').matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g),m=>m[1])
  .filter(link=>!/^([a-z]+:|\/\/)/i.test(link));
const name=file=>relative(base,file);

test('Every field guide link leads to a local file and any named section exists',()=>{
  const pages=[homepage,...chapters('docs'),...chapters('scripts')];
  const missing=[],targets=new Map();
  for(const file of pages) {
    for(const url of links(file)) {
      const [path,fragment]=url.split('#');
      const point=path?resolve(dirname(file),decodeURIComponent(path)):file;
      if(!existsSync(point)){
        missing.push([name(file),url]);
        continue;
      }
      if(!fragment||!point.endsWith('.md')) continue;
      if(!targets.has(point)){
        const headings=Array.from(readFileSync(point,'utf8').matchAll(/^#{1,6}\s+(.+)$/gm),
          m=>m[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/ /g,'-'));
        targets.set(point,new Set(headings));
      }
      if(!targets.get(point).has(decodeURIComponent(fragment))) missing.push([name(file),url]);
    }
  }
  assert.deepEqual(missing,[]);
});

test('Chapters and generator notes are reachable from the project README',()=>{
  const seen=new Set([homepage]);
  for(const file of seen) {
    for(const url of links(file)) {
      const path=decodeURIComponent(url.split('#')[0]);
      if(path.endsWith('.md')) seen.add(resolve(dirname(file),path));
    }
  }
  assert.deepEqual([...chapters('docs'),...chapters('scripts')].filter(p=>!seen.has(p)).map(name),[]);
});
