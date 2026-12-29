import {Course,side,stone,cap,rail,timber,foliage,oxidised} from './course.js';
import {finish as f} from './finishes.js';

function rough(record,survey){
  const {s,z,c,si,width,depth,kind:k,code:high,seed,colour:i,along,yaw}=record;
  const q=new Course(survey,0,seed);
  const total=width+record.left+record.right;
  const begin=-width*.5-record.left;
  const count=Math.max(1,Math.ceil(total/12.18));
  const dx=total/count;
  const green=k===2||k===7||k===3;
  const tint=green?foliage[k===7?(i+3)%foliage.length:i]:k===4?timber[i]:k===6?oxidised[i]:stone[i];
  const d=green?depth*(k===3?.792:.935):k===4?.053:k===6?.059:depth*.914;
  for(let j=0;j<count;j++){
    const x=begin+(j+.5)*dx;
    const u=s+c*x,v=z-si*x;
    q.pose(u,survey.height(u,v),v,yaw);
    const w=dx*along;
    const start=q.terrain(-w*.5,0),end=q.terrain(w*.5,0);
    const middle=.5*(start+end),dy=end-start;
    const height=(k===1?.59:k===6?.085:1.)*high;
    const base=(k===6?high-height:-.291);
    const top=k===6?high:height;
    // A parapet with a handrail should keep its stone appearance at
    // a distance. Only the timber pales and cables become porous here.
    const finish=green?f.crown:k===4?f.oak:k===6?f.bronze:f.ashlar;
    const gauge=green?-48-k:k===4?-54:-base;
    q.box(finish,tint,0,middle+(top+base)*.5,k===4?.044:0,
      Math.hypot(w,dy)+.002,top-base,d,gauge,2,Math.atan2(dy,w));
    if(k===6){
      for(const sign of side){
        const y=sign<0?start:end;
        q.box(f.iron,tint,sign*(w*.5-.049),y+.5*(high-.164),0,.071,high+.164,.071);
      }
    }
  }
  return q.finish();
}

function pier(q,x,height,depth,i,foot){
  const rise=height+.068;
  q.box(f.ashlar,stone[i],x,(rise+foot)*.5,0,.418,rise-foot,depth,Math.abs(foot));
  q.box(f.cap,cap[i],x,rise+.043,0,.45,.084,depth+.032);
  if(q.lod>1){
    q.box(f.iron,rail[i],x,rise-.006,0,.426,.019,depth+.008);
    q.box(f.cap,cap[i],x,rise+.089,0,.411,.012,depth-.008);
  }
}

function body(q,w,d,foot,top,k,i){
  const raised=k===0||k===5||k===1||k===3||k===4;
  if(!raised)return;
  const upper=k===3?Math.min(.429,top*.56):k===4?.135:k===1?top*.59:top;
  const coping=k===5?.044:k===3?.052:k===4?.031:.072;
  const wall=upper-coping;
  if(k===3){
    for(const a of side){
      q.box(f.render,stone[i],0,(wall+foot)*.5,a*(d*.5-.091),
        w-.001,wall-foot,.127,-foot);
      q.box(f.cap,cap[i],0,upper-.5*coping,a*(d*.5-.091),w-.001, coping,.181);
    }
    q.box(f.loam,0x382619,0,upper-.126,0,w-.004,.153,d-.158);
  }else{
    const dye=k===4?rail[i]:stone[i];
    const style=k===5||k===4||i===4||i===6?f.render:f.ashlar;
    q.box(style,dye,0,(wall+foot)*.5,0,w-.002,wall-foot,d-.058,-foot);
    q.box(k===5?f.oak:f.cap,k===5?timber[i]:cap[i],0,upper-.5*coping,0,w-.002,coping,d);
    if(q.lod===2){
      for(const a of side)q.box(f.iron,0x4c453c,0,wall-.005,a*(.5*d-.026),
        w-.002,.012,.009);
    }
  }
}

// Sections meet on a butt joint at the post centre. Their upper rails
// break only on a slope, the way the real sills step over garden grades.
function railing(q,w,d,top,k,i,foot,hasNext){
  const picket=k===4;
  const lower=k===1?top*.59:k===6?.014:.135;
  const gauge=picket?.083:.051;
  const x=-w*.5+gauge*.5;
  function post(x){
    const height=top+.069-lower;
    q.box(f.iron,rail[i],x,lower+height*.5,0,gauge,height,gauge);
    const floor=k===6?foot:lower;
    q.box(f.iron,rail[i],x,.5*(floor+lower+.031),0,gauge+.053,lower+.031-floor,gauge+.053);
    if(q.lod===2){
      q.box(f.bronze,oxidised[i],x,top+.078,0,gauge+.008,.027,gauge+.008);
      for(const a of side){
        q.box(f.bronze,oxidised[i],x,lower+.091,a*(.5*gauge+.004),.022,.023,.009);
      }
    }
  }
  post(x);
  if(!hasNext)post(-x);
  if(picket){
    for(const level of [lower+.121,top-.124]){
      q.box(f.iron,rail[i],0,level,0,w-.003,.047,.044);
    }
    const n=Math.max(2,Math.floor((w-gauge)/.127));
    const width=(w-gauge)/n;
    for(let j=0;j<n;j++){
      const x=-w*.5+gauge*.5+(j+.5)*width;
      q.box(f.oak,timber[i],x,(lower+top)*.5,.044,width*.622,top-lower-.067,.037);
    }
  }else{
    const stain=k===6?oxidised[i]:timber[i];
    q.box(k===6?f.bronze:f.oak,stain,0,top-.018,0,w-.004,.044,k===6?.053:.094);
    if(k===6){
      if(q.lod===2){
        for(const high of [.416,.732])q.rod(f.bronze,rail[i],0,high*top,0,.013,w-.005,2,Math.PI*.5);
      }
    }else if(top>.436){
      q.box(f.iron,rail[i],0,(lower+top)*.5,0,w-.003,.021,.022);
    }
  }
}

function privet(q,width,d,low,top,k,i,seed,run){
  const n=Math.max(1,Math.round(width/(q.lod===2?.954:2.18)));
  const w=width/n;
  const soil=k===3?Math.min(.429,top*.56)-.062:low;
  const depth=k===3?d-.229:d-.047;
  for(let j=0;j<n;j++){
    const x=-width*.5+(j+.5)*w;
    const crown=top+.023*Math.sin(seed*.919);
    const shade=.937+.056*Math.cos(seed*7.1);
    const index=k===7?(i+3)%foliage.length:i;
    q.crown(foliage[index],x,(soil+crown)*.5,0,w+.071,crown-soil,depth,shade,run+x);
  }
}

export function edge(e,survey,lod){
  if(lod===0)return rough(e,survey);
  const {s,z,c,si,width,depth,kind:k,code:high,seed,colour:i,along,yaw,k:scale}=e;
  const q=new Course(survey,lod,seed);
  const d=depth*scale/along;
  const start=-width*.5-e.left;
  const total=width+e.left+e.right;
  const slope=(survey.height(s+c*width*.5,z-si*width*.5)-
    survey.height(s-c*width*.5,z+si*width*.5))/width;
  const railed=k===1||k===4||k===6;
  const green=k===2||k===3||k===7;
  const step=Math.min(railed?2.569:k===3?2.841:4.275,.217/Math.max(.01,Math.abs(slope)));
  const count=Math.max(1,Math.ceil(total/step));
  const dx=total/count;
  for(let j=0;j<count;j++){
    const x=start+(j+.5)*dx;
    const u=s+c*x,v=z-si*x;
    q.pose(u,survey.height(u,v),v,yaw);
    const w=dx*along;
    let low=0,highest=0;
    for(const a of side)for(const b of side){
      const h=q.terrain(a*w*.5,b*d*.5);
      low=Math.min(low,h);highest=Math.max(highest,h);
    }
    const top=high+Math.max(.0,highest-.127);
    const foot=low-.167;
    body(q,w,d,foot,top,k,i);
    if(railed)railing(q,w,d,top,k,i,foot,j<count-1);
    if(green)privet(q,w,d,foot,top,k,i,seed+j,x*along);
    if(k===3){
      for(const a of side){
        if((j===0&&a<0)||(j===count-1&&a>0)){
          const end=Math.min(.429,top*.56);
          q.box(f.render,stone[i],a*(w*.5-.078),(end+foot)*.5,0,.147,end-foot,d-.275,-foot);
        }
      }
    }else if(k===0&&seed%3!==0){
      if(j===0&&e.left===0)pier(q,-w*.5+.204,top,d+.052,i,foot);
      if(j===count-1&&e.right===0)pier(q,w*.5-.204,top,d+.052,i,foot);
    }
  }
  return q.finish();
}

