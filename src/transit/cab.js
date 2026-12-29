import {m,halves,seq,halfPi} from './form.js';
import {join} from './hull.js';

const face=[-1,0,-1],inside=[1,0,1],up=[0,1,0],down=[0,-1,0];
const full=seq(40,-halfPi,halfPi);
const sx=t=>Math.sin(t)*(1+.146*Math.cos(t)**2);
const sz=t=>Math.cos(t)*(1+.321*Math.sin(t)**2);
function nose(t,y,r,a,lift=0){
  return [r*sx(t),y+lift*Math.cos(t)**2,-join-a*sz(t)];
}
function band(g,mat,h,rows,insideCab=false){
  const arc=[0];
  for(let i=1;i<rows.length;i++){
    const [y,r,a]=rows[i-1];
    arc.push(arc[i-1]+Math.hypot(rows[i][0]-y,rows[i][1]-r,rows[i][2]-a));
  }
  g.grid(mat,h,rows.map((_,i)=>i),(t,i)=>nose(t,...rows[i]),
    insideCab?inside:face,(t,i)=>[t*1.36,arc[i]]);
}
function blend(a,b,t){return a.map((v,i)=>v*(1-t)+b[i]*t)}
const sill=[1.737,1.449,1.176,0],brow=[3.26,1.449,.648,.117];
// A single ruled sheet per opening. Two shells carry the load around it,
// interrupted where the laminated windscreen enters the bonded rebate.
function pane(t,f,depth=0){
  const [y,r,a,lift]=blend(sill,brow,f);
  return nose(t,y,r-depth,a-depth,lift);
}
function glazing(g,glass,level){
  const h=level===0?full:seq(level===1?20:10,-halfPi,halfPi);
  if(level!==0){
    (level===1?glass:g).grid(level===1?m.glass:m.darkGlass,h,[0,1],(t,f)=>pane(t,f),face,(t,f)=>[t*1.35,f*1.605]);
    for(const sign of halves){
      const t=.947*sign;
      g.rod(m.green,pane(t,0,.014),pane(t,1,.014),.064,6);
    }
    return;
  }
  // Horizontal pinch welds, gasket, and brushed inner bezel.
  for(const top of [false,true]){
    const heights=top?[1,.956,.951,.948,.948,.944,.952, .967,1]:
                        [0,.042,.047,.050,.050,.054,.046,.037,0];
    const steps=[0,0,.006,.016,.058,.085,.091,.111,.161];
    const materials=[m.green,m.smoke,m.black,m.rubber,m.rubber,m.bright,m.enamel,top?m.enamel:m.black];
    for(let i=1;i<steps.length;i++){
      const a=heights[i-1],b=heights[i];
      const depth0=steps[i-1],depth1=steps[i];
      g.grid(materials[i-1],h,[0,1],(t,u)=>pane(t,a*(1-u)+b*u,depth0*(1-u)+depth1*u),
        (a===b||i===5)?(top?down:up):(i<4?face:inside),(t,u)=>[t*1.25,u*(depth1-depth0+.004)]);
    }
  }
  for(const [A,B,N] of [[-.884,.884,34],[-1.547,-1.012,11],[1.012,1.547,11]]){
    glass.grid(m.glass,seq(N,A,B),[.042,.958],(t,f)=>pane(t,f,.035),[Math.sign(A),0,-1],(t,f)=>[t*1.35,f*1.605]);
  }
  for(const sign of halves){
    for(const [mid,r] of [[.948,.053],[halfPi,.031]]){
      const Q=t=>sign*mid+t;
      const lo=Math.max(-halfPi,Q(-r)),hi=Math.min(halfPi,Q(r));
      const bounds=seq(3,lo,hi),outer=[Math.sign(Q(0)),0,-.2],inner=outer.map(x=>-x);
      g.grid(m.green,bounds,[0,1],(t,f)=>pane(t,f,mid<1?-.002:0),outer);
      g.grid(m.enamel,bounds,seq(8),(t,f)=>pane(t,f,.164),inner);
      for(const t of [lo,hi]){
        if(Math.abs(t)>=halfPi-.001)continue;
        const hand=t===lo?-1:1;
        const outward=[hand*Math.cos(t),0,hand*Math.sin(t)];
        const rows=[[0,mid<1?-.002:0,m.smoke],[.006,.011,m.rubber],[.006,.069,m.bright],[.007,.085,m.enamel],[0,.164]];
        for(let i=1;i<rows.length;i++){
          const [a,b,mat]=rows[i-1],[c,d]=rows[i];
          g.grid(mat,[0,1],[.037,.965],(u,f)=>pane(t+hand*(a*(1-u)+c*u),f,b*(1-u)+d*u),outward,
            (u,f)=>[u*(d-b),f*1.605]);
        }
      }
      if(mid<1){
        const ridge=[Q(-.019),Q(.019)];
        g.grid(m.ash,ridge,seq(5),(t,f)=>pane(t,f,.168),inner);
        g.grid(m.copper,[Q(-.008),Q(.008)],[.001,.999],(t,f)=>pane(t,f,-.004),outer);
        for(const side of halves){
          const t=Q(.008*side);
          g.grid(m.copper,[-.004,-.0005],[.001,.999],(d,f)=>pane(t,f,d),
            [side*Math.cos(t),0,side*Math.sin(t)]);
        }
      }
    }
  }
  // Printed heater wires use the laminated pane's metric UVs. Their
  // sub-pixel coverage is integrated in the glass fragment shader.
  // Paired pantograph wipers at rest on the low, blackened border.
  for(const s of halves){
    const P=(t,f,d)=>pane(s*t,f,d);
    g.rod(m.smoke,P(.805,.02,.004),P(.805,.02,-.036),.026,12);
    for(const a of [.015,.023])g.rod(m.black,P(.805,a,-.035),P(.468,.052+a,-.022),.0067,8);
    g.rod(m.black,P(.466,.075,-.025),P(.46,.070,.033),.011,8);
    for(const y of [.066,.071]){
      const strip=seq(18,.098,.796);
      g.grid(m.rubber,strip,[.019,.033],(t,d)=>P(t,y,d),y>.07?up:down);
      g.grid(m.black,strip,[y-.003,y+.003],(t,f)=>P(t,f,.018),[s,0,-1]);
    }
  }
}

function dashboard(g){
  const rounded=.409;
  const aft=x=>-7.588-.039*x*x;
  const front=x=>-8.530+rounded*x*x*x*x/2.61;
  const stop=seq(24,-1.283,1.283);
  // The low service case below the sight line contains automatic train
  // protection equipment. A recessed dark ledge keeps reflections low.
  for(const [a,b,off,mat] of [
    [1.1,1.168,-.006,m.smoke],[1.168,1.216,0,m.enamel],[1.216,1.515,0,m.ash],
    [1.515,1.527,0,m.bronze],[1.527,1.59,0,m.walnut],[1.59,1.648,0,m.ash],
    [1.648,1.662,.006,m.bronze],[1.662,1.728,.012,m.rubber]
  ])g.grid(mat,stop,[a,b],(x,y)=>[x,y,aft(x)+off],[0,0,1]);
  const top=(x,f)=>[x,1.727+.042*f,aft(x)+.012+(front(x)-aft(x)-.012)*f];
  // Three removable, low-sheen cork liners. The grain follows the actual
  // depth of the shell. The access joints align with the pairs of catches.
  const joint=.424,lip=.003;
  const pad=(a,b,n,finish)=>g.grid(finish,seq(n,a,b),seq(13),top,up,(x,f)=>[x,top(x,f)[2]]);
  pad(-1.283,-joint-lip,11,m.cork);
  pad(-joint-lip,-joint+lip,1,m.rubber);
  pad(-joint+lip,joint-lip,11,m.cork);
  pad(joint-lip,joint+lip,1,m.rubber);
  pad(joint+lip,1.283,11,m.cork);
  band(g,m.enamel,full,[[1.10,1.285,1.019],[1.635,1.285,1.045],[1.696,1.285,1.037]],true);
  band(g,m.glare,full,[[1.696,1.285,1.037],[1.720,1.288,1.021],[1.737,1.288,1.015]],true);
  g.grid(m.glare,full,[0,1],(t,u)=>[(1.288-.076*u)*sx(t),1.737-.030*u,-join-1.015*sz(t)*(1-.315*u)],up,
    (t,u)=>[t*1.30,u]);
  for(const s of halves){
    const slots=seq(18,.063*s,1.064*s);
    const rim=(x,f,h=.0046)=>{
      const p=top(x,f);p[1]+=h;return p;
    };
    // Flush, folded brass registers direct dry air across the cold pane.
    const st=(x,f)=>[x,top(x,f)[2]];
    for(const [a,b,mat] of [[.795,.802,m.smoke],[.802,.877,m.register],[.877,.886,m.smoke]])
      g.grid(mat,slots,[a,b],(x,f)=>rim(x,f),up,st);
    for(const f of [.795,.886]){
      g.grid(m.smoke,slots,[-.004,.0046],(x,h)=>rim(x,f,h),[0,0,f<.8?1:-1]);
    }
    for(const x of [slots[0],slots.at(-1)]){
      g.grid(m.smoke,[.795,.802,.877,.886],[-.004,.0046],(f,h)=>rim(x,f,h),[x===slots[0]?-s:s,0,0]);
    }
    for(const f of [.106,.707]){
      const [x,y,z]=top(.385*s,f);
      g.rod(m.bronze,[x,y-.002,z],[x,y+.0015,z],.009,12);
      g.box(m.black,[x,y+.00165,z],[.011,.0005,.0017],0,[0,.485+f*s,0]);
    }
    // Horizontal support rail across the front, continuous into the case.
    g.rod(m.smoke,[s*.71,1.61,aft(.71)-.01],[s*.71,1.61,-7.503],.024,16);
    g.rod(m.copper,[s*.71,1.61,-7.506],[s*.71,1.695,-7.506],.018,14);
    g.box(m.smoke,[s*.797,1.369,aft(.797)+.002],[.488,.163,.014],.004,[0,s*.059,0]);
    g.box(m.register,[s*.797,1.369,aft(.797)+.009],[.468,.144,.008],.003,[0,s*.059,0]);
    g.box(m.black,[s*.812,1.188,aft(.812)+.004],[.335,.029,.009],.003,[0,s*.061,0]);
    g.box(m.floorLamp,[s*.812,1.188,aft(.812)+.008],[.282,.009,.005],.002,[0,s*.061,0]);
  }
  g.rod(m.bronze,[-.753,1.704,-7.506],[.753,1.704,-7.506],.019,16);
  for(const s of halves)g.rod(m.copper,[s*.733,1.704,-7.506],[s*.756,1.704,-7.506],.021,14,.018);
  g.box(m.bronze,[0,1.368,-7.586],[.661,.161,.016],.006);
  g.label('lookout',[0,1.368,-7.57745],[.613,0,0],[0,.134,0]);
  g.grid(m.floor,seq(24,-1.289,1.289),[-7.46,-7.86],(x,z)=>[x,1.10,z],up);
}
function lamps(g,level){
  for(const s of halves){
    const P=(x,y,z)=>[s*x,y,z];
    if(level){
      g.rod(m.black,P(.904,1.368,-8.39),P(.922,1.368,-8.616),.164,10);
      g.rod(m.head,P(.922,1.368,-8.616),P(.924,1.368,-8.624),.102,10);
      continue;
    }
    const O=(a,y=1.358)=>P(.963+.47*a,y,-8.497-.882*a);
    // Twin lenses in a cast housing, with an anodised lip, reflector,
    // hood against low sun and the smaller red marker behind the optic.
    g.rod(m.green,O(-.093),O(.056),.183,36,.176);
    g.rod(m.copper,O(.056),O(.070),.176,36,.168);
    g.rod(m.black,O(.070),O(.076),.165,32,.15);
    for(const v of [-1,1]){
      const P=(a)=>O(a,1.358+.064*v);
      g.rod(m.smoke,P(.059),P(.082),.063,24);
      g.rod(m.silver,P(.082),P(.089),.059,24,.053);
      g.rod(m.head,P(.089),P(.095),.047,24,.042);
      for(let i=0;i<3;i++)g.rod(m.bright,O(.0943,1.358+.064*v-.009+i*.009),
        O(.097,1.358+.064*v-.009+i*.009),.003,6);
    }
  }
}
function cap(g,h,level){
  const top=[3.754-.048*.976*.976,.976,.234,.048*.976*.976];
  const low=[3.458,1.423,.531,.067],stripe=[3.496,1.407,.503,.048];
  band(g,m.green,h,[brow,[3.37,1.449,.598,.084],low]);
  band(g,m.copper,h,[low,stripe]);
  band(g,m.cream,h,[stripe,[3.582,1.349,.451,.031],[3.639,1.255,.39,.026],[3.685,1.115,.322,.025],top]);
  for(const [depth,r,y,material,normal] of [[.234,.976,3.754,m.cream,up],[.203,.903,3.723,m.enamel,down]]){
    g.grid(material,h,[0,1],(t,f)=>[r*sx(t),y-.048*Math.sin(t)**2*r*r,-join-depth*(1-f)*sz(t)+.004*f],
      normal,(t,f)=>[t*1.075,f*depth]);
  }
  if(!level){
    const ledge=[3.564,.986,.332,.061];
    band(g,m.enamel,h,[[3.26,1.288,.487,.117],[3.316,1.285,.469,.109],[3.391,1.252,.446,.098],
      [3.462,1.185,.416,.081],[3.512,1.098,.392,.072],ledge],true);
    band(g,m.walnut,h,[ledge,[3.585,.908,.289,.053],[3.629,.903,.254,.049],
      [3.723-.048*.903*.903,.903,.203,.048*.903*.903]],true);
    const t=seq(24,-1.16,1.16);
    const lip=[3.468,1.156,.398,.078],edge=[3.493,1.110,.388,.074],trim=[3.504,1.095,.38,.071];
    band(g,m.smoke,t,[[3.466,1.197,.425,.086],lip],true);
    band(g,m.strip,t,[lip,edge],true);
    band(g,m.bronze,t,[edge,[3.497,1.108,.385,.073],trim],true);
    band(g,m.smoke,t,[trim,[3.509,1.114,.402,.079]],false);
  }
}
export function cab(g,glass,level){
  const h=level===0?full:seq(level===1?18:10,-halfPi,halfPi);
  band(g,m.frame,h,[[.366,1.203,.591],[.47,1.26,.759],[.506,1.292,.784]]);
  band(g,m.skirt,h,[[.506,1.292,.784],[.77,1.354,.889],[.836,1.435,1.061],[.90,1.449,1.117]]);
  band(g,m.green,h,[[.90,1.449,1.117],[1.1,1.449,1.21],[1.163,1.449,1.226]]);
  band(g,m.copper,h,[[1.163,1.449,1.226],[1.184,1.449,1.233]]);
  band(g,m.cream,h,[[1.184,1.449,1.233],[1.24,1.449,1.239],[1.41,1.449,1.235],[1.594,1.449,1.213]]);
  band(g,m.green,h,[[1.594,1.449,1.213],[1.66,1.449,1.199],sill]);
  g.box(m.frame,[0,.612,-7.477],[2.398,.481,.041]);
  g.grid(m.frame,h,[0,1],(t,f)=>[1.203*sx(t),.366,-join-.591*(1-f)*sz(t)+.003*f],down);
  glazing(g,glass,level);cap(g,h,level);lamps(g,level);
  if(level===0){
    dashboard(g);
    for(const x of halves){
      g.box(m.frame,[x*1.03,.566,-7.519],[.437,.358,.229],.036);
      g.box(m.black,[x*.568,.707,-8.281],[.357,.11,.062],.023,[0,-x*.105,0]);
      g.box(m.grate,[x*.568,.707,-8.311],[.307,.061,.015],.007,[0,-x*.105,0]);
    }
    // A flush inspection cover hides the emergency tow interface.
    g.box(m.black,[0,.91,-8.579],[.653,.144,.041],.017);
    g.box(m.skirt,[0,.91,-8.601],[.615,.118,.018],.011);
    for(const x of halves)g.rod(m.bronze,[x*.263,.91,-8.59],[x*.263,.91,-8.615],.014,6);
    g.box(m.green,[0,1.391,-8.685],[.655,.177,.026],.012);
    g.label('company',[0,1.391,-8.699],[-.612,0,0],[0,.125,0]);
  }else g.box(m.walnut,[0,1.312,-7.64],[2.525,.791,.34]);
}
