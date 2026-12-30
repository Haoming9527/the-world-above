import {snyderPrint} from '../surfaces/snyder.js';
import {carded} from '../surfaces/carded.js';
import * as T from 'three';
import {rgb} from './workshop.js';

export const TILE={
  eggshell:0, tenmoku:1, citrus:2, pith:3, flesh:4, leaf:5, paper:6, mat:7, brass:8
};

export function inTile(tile,u,v) {
  return [(tile%3+(8+u*496)/512)/3,(2-Math.floor(tile/3)+(8+v*496)/512)/3];
}

export function finishes(surface,loader,compact=false) {
  function image(name,srgb=true) {
    if(name==='snyder.jpg'&&srgb)return snyderPrint(loader,compact);
    const asset=compact&&name!=='thread.webp'?'compact/'+name.replace('.jpg','.webp'):name;
    const tex=loader.load('/breakfast/'+asset);
    tex.name='Quay • '+name;
    if(name==='roughness.webp')tex.format=T.RGFormat;
    tex.anisotropy=(srgb?8:4)/(compact?2:1);
    if(srgb)tex.colorSpace=T.SRGBColorSpace;
    return tex;
  }
  const ash=surface('ash',{color:0xd4ccbf,vertexColors:true});
  const oak=surface('oak',{color:0xe3daca,vertexColors:true});
  const cloth=surface('weave',{color:new T.Color(2.18,2.63,3.32),vertexColors:true});
  carded(cloth,loader,compact,'chair',[.54,.537,.496],.69);
  const thread=image('thread.webp');
  thread.wrapS=T.RepeatWrapping;
  const stitches=new T.MeshStandardMaterial({
    name:'Waxed cotton',map:thread,roughness:.81,alphaTest:.46,
    userData:{albedo:rgb(0xac8f6a)}
  });
  const set={map:image('colour.webp'),normalMap:image('relief.webp',false),
    roughnessMap:image('roughness.webp',false),vertexColors:true};
  const pottery=new T.MeshStandardMaterial({name:'Stoneware and orchard', ...set,
    userData:{albedo:rgb(0xbda785)}});
  const brass=new T.MeshStandardMaterial({name:'Brushed brass', ...set,
    metalness:.92,userData:{albedo:[.043,.026,.013]}});
  const tea=new T.MeshStandardMaterial({name:'Tea',color:0x592305,roughness:.068,vertexColors:true});
  return {ash,oak,cloth,stitches,pottery,brass,tea,image};
}
