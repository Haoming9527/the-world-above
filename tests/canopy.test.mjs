import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Color,DataUtils,LinearFilter,Vector3,Vector4} from 'three';
import {canopyVolumes} from '../src/light/canopy.js';

for(const name of ['17D','Gallery 17']){
  const path=process.env[name==='17D'?'TEST_ROOM':'TEST_GALLERY']||
    (name==='17D'?'public/light':'public/light/gallery');
  const index=JSON.parse(readFileSync(path+'/index.json'));
  const bytes=gunzipSync(readFileSync(path+'/details.bin'));
  const {field,start}=index.anchors;
  const blocks=name==='17D'?6:3;
  const layer=54;
  const volumes=canopyVolumes(index,bytes,layer);
  test(name+' covers each side of each cell and has no overlapping slices',()=>{
    assert.equal(volumes.grids.length,blocks);
    assert.equal(new Set(volumes.grids.map(g=>g.map)).size,blocks);
    const [nx,ny,nz]=field.dims;
    assert.equal(field.bytes,nx*ny*nz*blocks*162);
    assert.equal(field.roomGrid,name==='17D');
    for(const [i,grid] of volumes.grids.entries()){
      const tex=grid.uniforms.canopyField.value;
      assert.equal(tex,grid.map);
      const {width,height,depth}=tex.image;
      assert.deepEqual([width,height,depth],[nx,ny*9,nz]);
      assert.equal(tex.magFilter,LinearFilter);
      assert.equal(tex.minFilter,LinearFilter);
      for(const [side,point] of field.boxes[i].entries()){
        const c=new Vector3(...point);
        c.y+=layer;
        c.sub(grid.uniforms.canopyCorner.value).multiply(grid.uniforms.canopyScale.value);
        assert.ok(c.distanceTo(new Vector3(side,side,side))<1e-12);
      }
    }
  });
  test(name+' keeps signed RGB terms independent from file order to all half-float texture layers',()=>{
    const [nx,ny,nz]=field.dims;
    for(let j=0;j<6;j++){
      const sky=new Color(j===0?0xffffff:0),sun=new Color(0xffffff);
      const e=Number(j===2);
      const w=new Vector4(...[1,3,4,5].map(i=>Number(i===j)));
      const rgb=[.782,1,.607];
      sky.setRGB(...rgb.map(x=>sky.r*x));
      sun.setRGB(...rgb);
      volumes.update(sky,sun,w,e);
      let pointer=start-field.bytes;
      for(const [i,grid] of volumes.grids.entries()){
        const {data}=grid.map.image;
        const factor=field.scales[i][j];
        assert.ok(factor>0&&Number.isFinite(factor));
        let nonzero=0;
        for(let x=0;x<nx;x++)for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let band=0;band<9;band++){
          const t=4*(x+nx*(y+ny*(band+9*z)));
          assert.equal(data[t+3],0x3c00);
          for(let channel=0;channel<3;channel++){
            const v=bytes[pointer+3*j+channel]-128;
            const f=Math.fround(v*Math.abs(v)*factor)*(j===2?1:rgb[channel]);
            const q=DataUtils.toHalfFloat(f);
            assert.ok(Number.isFinite(DataUtils.fromHalfFloat(q)));
            if(q&32767)nonzero++;
            assert.equal(data[t+channel],q);
          }
          pointer+=18;
        }
        if(j===0)assert.ok(nonzero>nx*ny*nz);
      }
      assert.equal(pointer,start);
    }
  });
}
