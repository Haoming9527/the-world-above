import {S,swatch,tone,cut,Y,Z,sides,shift} from './shop.js';

const colours=[swatch('coat',0xa46041),swatch('coat',0x38715f),swatch('coat',0x566680)];
const porcelain=swatch('coat',0xe7e1d3,.108),old=swatch('coat',0xdad4be,.123);
const bitumen=swatch('sole',0x333835),lining=swatch('sole',0x232726);
const lock=swatch('steel',0x787f7b),alloy=swatch('steel',0xabab9f);
const recess=tone(S.paint,.47);
const plate=tone(S.paint,.79);

function base(g,w,d){
  g.section('toe recess');
  g.box(bitumen,[0,.047,-.011],[w,.094,d],.004);
  g.box(plate,[0,.10,-.004],[w+.043,.033,d+.036],.0035);
  if(!g.far){
    g.box(S.gun,[0,.024,-.011],[w+.007,.008,d+.008],.002);
    for(const sign of sides){
      g.box(S.gun,[sign*w*.459,.052,d*.5-.011],[.073,.031,.004],.0017);
      for(const side of sides)g.screw([sign*w*.459+side*.022,.052,d*.5-.009],Z,.0048,S.iron);
    }
  }
}

// A maintenance cassette can be withdrawn at the front. The sill folds
// down and back into a real chute. Leave a dark cavity below each lid.
function unit(g,id){
  const lid=colours[id],art=[S.paper,S.glass,S.metal][id];
  const paint=cut(S.paint,id*.088,.079*id,.764,.811);
  g.section('housing '+id);
  g.box(lining,[0,.4115,-.071],[.491,.594,.556],.003);
  g.box(S.cove,[0,.962,-.215],[.481,.518,.187],.003);
  g.box(plate,[0,.663,-.328],[.505,1.109,.048],.004);
  for(const side of sides)g.box(S.paint,[.246*side,.668,-.003],[.03,1.127,.685],.0044);
  g.box(tone(S.paint,1.09),[0,1.239,-.004],[.523,.054,.719],.006);
  g.section('chute '+id);
  g.box(recess,[0,1.201,.167],[.483,.039,.357],.005);
  g.box(S.gun,[0,.967,.232],[.473,.035,.101],.004);
  if(!g.far){
    g.box(bitumen,[0,1.169,.08],[.477,.092,.161],.003);
    g.box(S.iron,[0,.922,.174],[.467,.016,.165],.0028,[-.659,0,0]);
    g.box(lid,[0,1.214,.347],[.465,.038,.018],.0038);
    g.box(alloy,[0,.982,.275],[.468,.011,.037],.0041);
    for(const side of sides){
      g.box(S.cast,[side*.226,1.068,.127],[.016,.212,.247],.003);
      g.box(S.iron,[side*.227,1.055,.259],[.012,.198,.028],.002);
    }
  }
  g.section('tilting door '+id);
  g.pose([0,.545,.277],[-.083,0,0],()=>{
    g.box(paint,[0,0,0],[.454,.836,.029],.0041);
    const p=[0,.205,.0142];
    g.box(lid,p,[.194,.194,.004],.0019);
    g.tag(art,shift(p,0,0,.00224),[.18,0,0],[0,.18,0]);
    if(!g.far){
      const eye=[.181,-.005,.0147];
      g.barrel(S.rubber,eye,Z,.024,.005,g.near?20:8);
      g.barrel(lock,shift(eye,0,0,.004),Z,.018,.007,g.near?20:8);
      g.box(S.cove,shift(eye,0,0,.008),[.0031,.016,.0019],.00081);
      g.box(tone(alloy,.68),[0,-.376,.014],[.443,.062,.004],.0016);
      g.box(S.iron,[0,.404,.014],[.445,.023,.004],.0015);
      for(const sign of sides){
        g.barrel(plate,[-.228,.277*sign,-.001],Y,.0078,.121,g.near?12:6);
        g.screw([.195*sign,-.376,.016],Z,.0044,lock);
      }
    }
  });
}

export function recycle(g){
  base(g,1.513,.594);
  for(let i=0;i<3;i++)g.pose([(i-1)*.529,0,0],[0,0,0],()=>unit(g,i));
}

function number(g,i,x,y,z){
  const plate={...S.mail,area:[834+i%6*32,1024-864-22-Math.floor(i/6)*24,28,20]};
  const p=[x,y,z];
  g.box(S.gun,p,[.047,.034,.003],.0011);
  g.tag(plate,shift(p,0,0,.00168),[.043,0,0],[0,.031,0]);
}

function hatch(g,id,x,y,h){
  g.section('locker '+id);
  const panel=id===12?S.paint:id%6===3?old:porcelain;
  const a=(id*.618034)%1,b=(id*.734978)%1;
  const patch=cut(tone(panel,.964+.047*Math.sin(id*3.177+.89)),.275*a,.259*b,.688,.659);
  g.box(patch,[x,y,.277],[.424,h,.035],.0034);
  if(g.far)return;
  if(g.near)number(g,id,x-.154,y+.5*h-.047,.295);
  // Flush key plate and a shallow undercut for the sprung lever.
  const pivot=[x+.158,y,.2944];
  g.box(bitumen,pivot,[.039,.071,.006],.0024);
  g.box(lock,shift(pivot,0,.004,.0047),[.029,.046,.006],.0021);
  if(g.near){
    g.box(alloy,shift(pivot,0,-.013,.0083),[.029,.007,.007],.0016);
    g.box(S.cove,shift(pivot,0,.018,.0079),[.018,.003,.0011]);
    // The painted hinge sleeve is continuous except at the two knuckles.
    const k=.5*h-.052;
    for(const side of sides){
      g.barrel(lock,[x-.212,y+side*k,.287],Y,.006,.047,8);
    }
  }
}

function terminal(g,x,y,h){
  g.section('post office');
  g.box(S.paint,[x,y,.278],[.424,h,.036],.004);
  g.box(S.cast,[x,y+.021,.296],[.296,.298,.021],.006);
  const sign=[x,y+.225,.297];
  g.box(S.brassDark,sign,[.278,.081,.007],.0029);
  g.tag(S.mail,shift(sign,0,0,.0038),[.27,0,0],[0,.063,0]);
  g.tag(S.screen,[x,y+.046,.3068],[.255,0,0],[0,.192,0]);
  g.box(S.brassDark,[x,y-.202,.297],[.079,.076,.014],.006);
  g.tag(S.flower,[x,y-.202,.3043],[.07,0,0],[0,.07,0]);
  if(!g.far){
    g.box(S.gun,[x,y-.087,.307],[.171,.016,.01],.004);
    g.box(S.cove,[x,y-.087,.312],[.147,.007,.003],.001);
    for(const side of sides){
      g.screw([x+side*.171,y-.258,.296],Z,.0043,lock);
      g.screw([x+side*.171,y+.258,.296],Z,.0043,lock);
    }
  }
}

export function parcel(g){
  base(g,1.684,.553);
  g.section('cabinet');
  g.box(S.cast,[0,.97,-.008],[1.76,1.721,.541],.004);
  g.box(cut(S.paint,.17,.151,.632,.83),[0,.968,-.285],[1.773,1.727,.063],.005);
  g.box(plate,[0,.132,-.005],[1.796,.051,.621],.0034);
  if(!g.far){
    for(const sign of sides){
      const x=.877*sign;
      g.box(S.paint,[x,.969,-.004],[.041,1.718,.622],.0046);
      g.box(S.cast,[x,.968,-.317],[.018,1.722,.006],.0015);
      g.box(S.gun,[x,1.818,-.292],[.042,.041,.074],.0035);
    }
    for(let i=-1;i<2;i++){
      g.box(plate,[.432*i,.986,-.317],[.012,1.668,.007],.0028);
      for(const y of [.198,.756,1.256,1.768])g.screw([.432*i,y,-.3204],[0,0,-1],.0048,S.steel);
    }
    g.section('wiring access');
    g.box(S.gun,[-.644,.289,-.318],[.297,.187,.008],.002);
    for(let i=0;i<4;i++)g.box(S.cast,[-.644,.257+.022*i,-.324],[.217,.014,.009],.002,[-.42,0,0]);
    for(const x of sides)for(const y of sides)g.screw([-.644+x*.131,.289+y*.074,-.322],[0,0,-1],.005,S.nickel);
  }
  g.section('rain hood');
  g.box(S.paint,[0,1.845,-.002],[1.791,.063,.628],.005);
  g.box(S.paint,[0,1.886,.002],[1.813,.042,.663],.006);
  if(!g.far){
    g.box(S.iron,[0,1.868,.322],[1.794,.017,.011],.002);
    for(const s of sides)
      g.box(S.cast,[.885*s,1.845,.313],[.021,.048,.029],.003);
  }
  const rows=[[2,1,1,2,2],[3,1,3,1],[3,2,1,1,1],[2,2,2,2]];
  let id=0;
  rows.forEach((sizes,i)=>{
    const x=(i-1.5)*.432;
    let end=1.811;
    for(let j=sizes.length-1;j>=0;j--){
      const d=sizes[j]*.206;
      if(i===1&&j===2)terminal(g,x,end-.5*d,d-.006);
      else hatch(g,id++,x,end-.5*d,d-.006);
      end-=d;
    }
  });
}
