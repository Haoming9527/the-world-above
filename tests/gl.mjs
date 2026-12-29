import {launch} from './browser.mjs';
const {browser,page,errors}=await launch({url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze',width:1152,height:648});
try{
const data=await page.evaluate(()=>{
 const {renderer,scene,user,time,draw}=app;
 const gl=renderer.getContext();
 const sampler=new Set([gl.SAMPLER_2D,gl.SAMPLER_CUBE,gl.SAMPLER_3D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE_SHADOW,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_ARRAY_SHADOW,gl.INT_SAMPLER_2D,gl.UNSIGNED_INT_SAMPLER_2D]);
 const checked=new Set(),issues=[];
 const names=new Map();
 scene.traverse(o=>{
   if(!o.isMesh||Array.isArray(o.material))return;
   const m=o.material;
   const shader=renderer.properties.get(m);
   if(!shader.programs)return;
   for(const p of shader.programs.values()){
     if(!names.has(p.program))names.set(p.program,new Set());
     const vals=names.get(p.program);
     vals.add(m.name||o.name||o.parent?.name||m.type);
   }
 });
 const use=gl.useProgram.bind(gl),call=gl.drawElementsInstanced.bind(gl);
 let current=gl.getParameter(gl.CURRENT_PROGRAM);
 gl.useProgram=function(p){current=p;use(p)};
 gl.drawElementsInstanced=function(...x){
   if(!checked.has(current)){
     checked.add(current);
     const n=gl.getProgramParameter(current,gl.ACTIVE_UNIFORMS),list=[],units=[];
     let bad=false;
     for(let i=0;i<n;i++){
       const {name,type,size}=gl.getActiveUniform(current,i);
       if(!sampler.has(type))continue;
       const at=gl.getUniformLocation(current,name);if(!at)continue;
       const u=gl.getUniform(current,at);
       if(units[u]&&units[u]!==type)bad=true;
       units[u]=type;list.push(name+' '+u+' '+type)
     }
     if(bad)issues.push({uses:Array.from(names.get(current)??[]).slice(0,4),list,first:gl.getAttachedShaders(current).map(s=>gl.getShaderSource(s).slice(0,160))});
   }
   call(...x);
 };
 for(const p of [[[0,54,-6],0,.11],[[2,.119,-37],0,.336],[[7,10.1,-42],1.4,.05],[[35,8,-155],2.12,-.38],[[213,5,21],-1.34,.01]]){
  user.pose(...p);user.align(0,true);time.elapsed=14;draw();
 }
 return {checked:checked.size,issues,err:gl.getError()};
});
console.log('REPORT',JSON.stringify(data));
if(data.err||data.issues.length||errors.length||!data.checked)process.exitCode=1;
}finally{await browser.close()}

