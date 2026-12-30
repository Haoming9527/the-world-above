import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector4} from 'three';
import {panelLight} from '../src/light/panels.js';

const meta=JSON.parse(readFileSync('public/light/index.json'));
const values=gunzipSync(readFileSync('public/light/details.bin'));
const texture={image:{width:2*meta.width,height:meta.height}};
const small={image:{width:meta.width,height:meta.height/2}};

test('Moving between curtain and solar anchors blends reflected energy at every wavelength',()=>{
  const m=panelLight(meta,values,texture);
  const steps=[0,.17,.25,.5,.57,.8,1];
  const matrices=['panelA','panelB','panelC','panelD'].map(k=>m.uniforms[k].value);
  const mix=(a,b,g)=>a+(b-a)*g;
  for(const g of steps)for(let j=0;j<3;j++)for(const a of steps){
    const q=[0,0,0,0];
    q[j]=1-a;q[j+1]=a;
    m.update(new Vector4(...q),g);
    for(const [i,entry] of meta.linen.spectra.entries()){
      for(let c=0;c<3;c++){
        function measure(s){
          if(s>=2)return entry[3*(4+s)+c];
          const x=entry[3*s+c],y=entry[3*(2+s)+c],z=entry[3*(4+s)+c];
          return g<.5?mix(x,y,2*g):mix(y,z,2*g-1);
        }
        const physical=mix(measure(j),measure(j+1),a);
        const field=matrices[Math.floor(i/3)].elements[(i%3)*3+c]*(.61+.22*g);
        assert.ok(field>=0&&Math.abs(physical-field)<3e-12);
      }
    }
  }
});

test('Both chart resolutions use the same complete survey, with a separate dynamic grid',()=>{
  const begin=meta.anchors.start+meta.anchors.count*12;
  for(const t of [texture,small]){
    const {stream}=panelLight(meta,values,t);
    assert.equal(stream.length,6*(meta.vertexCount+meta.anchors.count));
    assert.equal(stream.byteOffset,values.byteOffset+begin);
  }
  assert.throws(()=>panelLight(meta,values.subarray(0,-1),texture));
  assert.throws(()=>panelLight(meta,values,null));
  assert.throws(()=>panelLight(meta,values,{image:{width:meta.width,height:meta.height}}));
  const damaged=structuredClone(meta);
  damaged.linen.spectra[3][7]=-1;
  assert.throws(()=>panelLight(damaged,values,texture));
  assert.equal(panelLight({},values,null),null);
});
