import {tile} from './tiles.js'

export function uv(name,u,v){
  const [x,y,w,h]=tile[name]
  return [(x+.5+(w-1)*u)/1536,1-(y+.5+(h-1)*(1-v))/1536]
}
export function plate(k,id,x,y,z,w,h,options={}){
  const a=options.tilt??0,c=Math.cos(a),s=Math.sin(a)
  k.grid(options.mat||k.p.print,options.nx||1,options.ny||1,(u,v)=>{
    const t=(v-.5)*h
    return [[x+(u-.5)*w,y+c*t,z+s*t],[0,-s,c],uv(id,u,v)]
  },options)
}
export function enamel(k,id,x,y,z,w,h,m=k.p.pine,options={}){
  k.board(m,x,y,z,w+.022,h+.022,.038)
  plate(k,id,x,y,z+.0196,w,h,options)
}
export function disc(k,id,x,y,z,r,n=40){
  const b=k.start(k.p.print,{salt:id==='clock'?.61:1}),base=b.position.length/3
  k.vertex(x,y,z,0,0,1,...uv(id,.5,.5))
  for(let i=0;i<n;i++){
    const t=Math.PI*2*i/n,c=Math.cos(t),s=Math.sin(t)
    k.vertex(x+c*r,y+s*r,z,0,0,1,...uv(id,.5+.5*c,.5+.5*s))
    b.index.push(base,base+i+1,base+(i+1)%n+1)
  }
  if(!b.level)b.low.push(...b.index.slice(-n*3))
}
