import {launch} from './browser.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const name=process.argv[2]||'peeks';
const path='../private/checks/'+name;
const {poses}=JSON.parse(await readFile('../private/checks/cull1/high.json','utf8'));
const group=JSON.parse(process.argv[3]||'[7,9,12]');
await mkdir(path,{recursive:true});
const {page,errors,browser}=await launch({width:1072,height:603,url:'http://127.0.0.1:5178/?freeze&q=2'});
try{
 const out=await page.evaluate(async ([poses,group])=>{
    const {Raycaster}=await import('/node_modules/three/build/three.module.js');
    const {camera,portals,renderer,user,scene}=app;
    const gl=renderer.getContext();
    const n=gl.drawingBufferWidth*gl.drawingBufferHeight*4;
    const m=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    let hidden=true,temp;
    const orig=portals.predraw;
    portals.predraw=()=>{orig();temp=camera.layers.mask;if(!hidden){camera.layers.set(0);portals.stats.enclosed=false}};
    app.time.hour=21.2;app.time.meter=true;app.time.snap=true;
    app.quay.light.pause(true);
    const render=mask=>{
      hidden=mask;app.draw(0);
      const buf=new Uint8Array(n);
      gl.readPixels(0,0,m,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);
      return buf;
    };
    const output={};
    for(const i of group){
      user.pose(...poses[i]);user.align(0,true);
      render(false);
      const a=render(true),front=renderer.domElement.toDataURL('image/png');
      const b=render(false),back=renderer.domElement.toDataURL('image/png');
      const points=[];
      const changes=[];
      for(let j=0;j<n;j+=4){
        const d=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]));
        if(d<=3)continue;
        points.push({d,x:j/4%m,y:h-1-Math.trunc(j/(m*4)),A:Array.from(a.slice(j,j+3)),B:Array.from(b.slice(j,j+3))});
      }
      points.sort((a,b)=>b.d-a.d);
      const radius=12,nearby=[];
      scene.traverseVisible(o=>{
        if(!o.isMesh||!o.layers.isEnabled(0)||o.material.transparent||o.isBatchedMesh||
          !o.geometry.attributes.position)return;
        let top=o;while(top.parent!==scene)top=top.parent;
        if(/Rim|soil|Aster|rocks|foundation|relief|rural|wood|forest|grass|farmland|timber|cloud/i.test(top.name))return;
        if(o.geometry.boundingSphere&&o.geometry.boundingSphere.radius>200&&!o.isInstancedMesh)return;
        nearby.push(o);
      });
      for(const p of points){
        if(changes.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<12))continue;
        const ray=new Raycaster();
        ray.far=13;ray.setFromCamera({x:2*(p.x+.5)/m-1,y:1-2*(p.y+.5)/h},camera);
        const joints=ray.intersectObjects(nearby,false).slice(0,4);
        p.hits=joints.map(t=>{
          const o=t.object;
          let top=o;while(top.parent!==scene)top=top.parent;
          return [top.name,o.name,o.material?.name,(o.layers.mask&temp)!==0,t.point.toArray().map(x=>+x.toFixed(3)),+t.distance.toFixed(4)];
        });
        changes.push(p);if(changes.length>13)break;
      }
      output[i]={front,back,changes,total:points.length};
    }
    return output;
 },[poses,group]);
 for(const [n,s] of Object.entries(out)){
   for(const mode of ['front','back']){
     await writeFile(path+'/'+n+'-'+mode+'.png',Buffer.from(s[mode].split(',')[1],'base64'));
     delete s[mode];
   }
 }
 await writeFile(path+'/report.json',JSON.stringify(out,null,2));
 console.log(Object.keys(out),errors);
}finally{await browser.close()}
