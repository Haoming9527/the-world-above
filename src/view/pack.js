import {BufferAttribute,StaticDrawUsage} from 'three';

// Retain the survey coordinates, UV charts, material coefficients and
// light indices. Normalized 16-bit components bound normal error to
// sqrt(3)/65534. Some colour values exceed 1, so keep their full range.
const fixed=a=>a?.usage===StaticDrawUsage&&!a.normalized&&!a.isInterleavedBufferAttribute&&
  a.array instanceof Float32Array&&a.itemSize===3&&a.count>=96;
export function packArchitecture({depot,ward,intake,lido,flowers,plummet}){
  if(!depot.compact)return;
  const seen=new Set();
  function visit(node){
    const {geometry:g,material:m}=node;
    if(!node.isMesh||node.isSkinnedMesh||!g||seen.has(g)||!m?.isMeshStandardMaterial||
      m.transparent||m.transmission||/glass|glaz|window|mirror|lens/i.test(m.name))return;
    if(node.matrixAutoUpdate&&!g.hasAttribute('archDiffuse')&&!g.hasAttribute('chartUV'))return;
    seen.add(g);
    const {normal,color}=g.attributes;
    if(fixed(normal)){
      const src=normal.array,out=new Int16Array(src.length);
      for(let i=0;i<out.length;i++)out[i]=Math.round(32767*Math.max(-1,Math.min(1,src[i])));
      g.setAttribute('normal',new BufferAttribute(out,3,true));
    }
    if(typeof Float16Array!=='undefined'&&fixed(color))
      g.setAttribute('color',new BufferAttribute(new Float16Array(color.array),3));
  }
  for(const root of [intake.group,lido.group,flowers.group,plummet.group,ward.cafe.room,
    ward.market.workshop.room,ward.market.archive.room,ward.market.grafts.room])root.traverse(visit);
}
