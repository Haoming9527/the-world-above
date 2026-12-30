import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BoxGeometry,Group,Layers,Mesh,MeshStandardMaterial,Ray,Vector3} from 'three';
import {HOME,rng} from '../src/base/space.js';
import {aperture,belowDeck} from '../src/view/aperture.js';
import {depthLayer} from '../src/light/rigid.js';

test('every rejected corner meets masonry before the street',()=>{
  const volumes=[],v=(x,y,z)=>new Vector3(x,HOME+y,z);
  const solid=(a,b)=>volumes.push(new Box3(v(...a),v(...b)));
  // Flat regions only. The 4 mm and 18 mm roundovers are excluded.
  solid([-4.4,-.35,-4.11],[4.4,-.058,4.47]);
  solid([-4.38,-.36,-6.64],[4.38,-.072,-3.94]);
  solid([-4.205,-.0555,-3.875],[4.205,-.0165,4.215]);
  for(const x of [-4.32,4.32])solid([x-.117,-.017,-3.817],[x+.117,3.017,4.217]);
  const rand=rng(91135),ray=new Ray(),hit=new Vector3();
  let hidden=0;
  for(let j=0;j<8000;j++){
    const eye=j%2?v(.02,1.395,-.85):v(rand(-4.06,4.06),rand(.1,2.89),rand(-3.59,4.05));
    const box=new Box3().setFromCenterAndSize(v(rand(-205,205),rand(-54,-11),rand(-235,185)),
      new Vector3(rand(.2,25),rand(.2,9),rand(.2,24)));
    if(!belowDeck(eye,box))continue;
    hidden++;
    for(let mask=0;mask<8;mask++){
      const end=new Vector3(mask&1?box.min.x:box.max.x,mask&2?box.min.y:box.max.y,mask&4?box.min.z:box.max.z);
      ray.origin.copy(eye);ray.direction.subVectors(end,eye).normalize();
      assert.ok(volumes.some(b=>ray.intersectBox(b,hit)&&hit.distanceToSquared(eye)<end.distanceToSquared(eye)));
    }
  }
  assert.ok(hidden>1000&&hidden<7000);
  assert.equal(belowDeck(v(0,1.4,-.85),new Box3(v(-3,-54,-240),v(3,-39,-210))),false);
});

test('colour culling retains solar layers and restores a moving finish',()=>{
  const block=()=>({group:new Group()});
  const ward={market:{archive:block(),workshop:block(),grafts:block()},cafe:block(),
    shops:{word:new Group()},garden:{letters:new Group()}};
  const o=new Mesh(new BoxGeometry(2,2,2),new MeshStandardMaterial());
  o.layers.enable(9);o.layers.enable(11);o.castShadow=true;
  ward.cafe.group.add(o);ward.cafe.group.position.set(0,1,-22);
  const mask=o.layers.mask,layer=new Layers();
  layer.enable(depthLayer);
  const eye=new Vector3(.02,HOME+1.395,-.85);
  assert.equal(aperture({settings:{compact:false}}),undefined);
  assert.equal(aperture({settings:{compact:true},depot:{loader:{stageShops:false}}}),undefined);
  const settings={compact:true,tier:0};
  const deck=aperture({settings,depot:{loader:{stageShops:true,storefrontReady:true}},ward,flowers:block(),lido:block(),intake:block(),plummet:block()});
  const plain=aperture({settings,depot:{loader:{stageShops:true}},ward,
    flowers:block(),lido:block(),intake:block(),plummet:block()});
  plain.restrict(eye);assert.equal(o.layers.mask,mask);plain.restore();
  for(const tier of [3,2,1]){
    settings.tier=tier;
    deck.restrict(eye);assert.equal(o.layers.mask,mask);deck.restore();
  }
  settings.tier=0;
  deck.restrict(eye);
  assert.ok(layer.test(o.layers));assert.ok(o.castShadow);
  assert.equal(o.layers.mask,1<<depthLayer);
  deck.restore();assert.equal(o.layers.mask,mask);
  ward.cafe.group.position.z=-285;
  deck.restrict(eye);
  assert.equal(o.layers.mask,mask);
  deck.restore();assert.equal(o.layers.mask,mask);
});

test('the exit prepares at most one fresh store per frame and skips a normal draw',()=>{
  const block=()=>({group:new Group()});
  const ward={market:{archive:block(),workshop:block(),grafts:block()},cafe:block(),
    shops:{word:new Group()},garden:{letters:new Group()}};
  const texture=image=>({image:{width:512,height:512,...image}});
  const a=texture({}),b=texture({}),c=texture({});
  const material=new MeshStandardMaterial();
  Object.assign(material,{map:a,normalMap:b,roughnessMap:c});
  const o=new Mesh(new BoxGeometry(2,2,2),material);
  ward.cafe.group.add(o);ward.cafe.group.position.set(0,1,-22);
  const sign=new Mesh(o.geometry,new MeshStandardMaterial());
  sign.material.map={isCanvasTexture:true,get image(){throw Error('Probe read a released sign')}};
  ward.cafe.group.add(sign);
  const calls=[],properties=new Map();
  const renderer={properties,initTexture(t){properties.set(t,{__webglTexture:{}});calls.push(t)}};
  const home={state:{door:false}},camera={position:new Vector3(.02,HOME+1.395,-.85)};
  const settings={compact:true,tier:0};
  const deck=aperture({settings,depot:{loader:{stageShops:true,storefrontReady:true}},ward,flowers:block(),lido:block(),intake:block(),plummet:block(),
    home,camera,renderer,user:{flight:false}});
  deck.restrict(camera.position);
  assert.equal(sign.layers.mask,1);
  deck.restore();deck.anticipate();
  assert.deepEqual(calls,[]);
  home.state.door=true;deck.anticipate();
  assert.deepEqual(calls,[a]);
  deck.anticipate();assert.deepEqual(calls,[a,b]);
  properties.set(c,{__webglTexture:{}});
  deck.anticipate();deck.anticipate();
  assert.deepEqual(calls,[a,b]);
});
