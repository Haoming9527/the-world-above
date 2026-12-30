import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {aheadOfStreet} from '../src/base/ahead.js';

test('Survey, light, traffic and planting hints use the destination and origin of the matching request',async t=>{
  const nodes=[],manager={resolveURL(path){return '/served'+path}};
  t.after(()=>{delete globalThis.document});
  let supports=true;
  globalThis.document={
    head:{appendChild(batch){nodes.push(...batch.entries)}},
    createElement(name){assert.equal(name,'link');return {relList:{supports:type=>supports&&type==='preload'}}},
    createDocumentFragment(){return {entries:[],appendChild(link){this.entries.push(link)}}}
  };
  for(const phase of ['valley','shops','water','routes','trees'])aheadOfStreet({manager},phase);
  assert.equal(nodes.length,24);
  assert.equal(new Set(nodes.map(n=>n.href)).size,nodes.length);
  for(const {as,rel,crossOrigin,href} of nodes){
    assert.equal(as,href.endsWith('.webp')?'image':'fetch');
    assert.equal(rel,'preload');
    assert.equal(crossOrigin,'anonymous');
    assert.ok(href.startsWith('/served/'));
    assert.ok((await stat('public'+href.slice(7))).size>0);
  }
  nodes.length=0;supports=false;
  aheadOfStreet({manager},'routes');
  assert.equal(nodes.length,0);
});
test('The build and other non-DOM consumers can skip loading hints',()=>{
  aheadOfStreet({},'water');
});
