// A heel-safe open joint in a prefabricated stone gutter. The lips
// fold down into a channel. The bottom remains above the main deck.
const slot=.014,lip=.009,half=slot*.5;
export function runnel(width,length,spec,ratio,style,opt){
  if(length<5.63||width<2.85||opt.domestic||opt.flow||!['road','court','lane','strand'].includes(style))return null;
  let d=0;
  for(const [id,w] of spec){
    if(id==='cinder'){
      const setback=(d+w*.5)*ratio;
      if(w*ratio<.038)return;
      // Keep each junction and the slotted feet on the original datum.
      // The crossfall approaches zero around a tie-in. The much wider
      // viaduct has level loading platforms between the two carriageways.
      const drop=.012*setback,centre=Math.min(width*.5-setback,3.36);
      const rise=width>=11?drop:.0114*centre;
      const run=Math.min(length*.311,3.095);
      function camber(t,e){
        const fromEdge=(1-Math.abs(e))*width*.5;
        const section=fromEdge<=setback?-fromEdge*.012:
          -drop+rise*Math.min(1,(fromEdge-setback)/centre);
        return section*Math.min(1,t*length/run,(1-t)*length/run);
      }
      return {setback,camber,run,slot};
    }
    d+=w;
  }
}

export function channelsFor(water,width,id,tint,lo,hi,channels){
  if(!water||id!=='cinder'){
    channels.push([lo,hi,id,tint]);return;
  }
  function stamp(a,b,material,tone,y0=0,y1=y0){
    channels.push([a,b,material,tone,y0,y1]);
  }
  const e=(lo+hi)*.5,t=2/width;
  const a=e-t*(lip+half),b=e-t*half,c=e+t*half,d=e+t*(lip+half);
  stamp(lo,a,id,tint*.893);
  stamp(a,b,'rail',.407,0,-.001);
  stamp(b,b,'rail',.098,-.001,-.033);
  stamp(b,c,'cinder',.087,-.033);
  stamp(c,c,'rail',.076,-.033,-.001);
  stamp(c,d,'rail',.429,-.001,0);
  stamp(d,hi,id,tint*.896);
}

export function courses(n,length,water){
  const marks=Array.from({length:n+1},(_,i)=>i/n);
  if(water){
    // End sills close the vertical slot before each intersecting course.
    for(const x of [.11,.15,water.run]){
      if(x>length*.48)continue;
      const f=x/length;
      for(const q of [f,1-f])if(!marks.some(m=>Math.abs(m-q)*length<.03))marks.push(q);
    }
    marks.sort((a,b)=>a-b);
  }
  return marks;
}
