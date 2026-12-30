import * as T from 'three';
import {placeOnRim,toXYZ} from '../../base/space.js';

const iron=0x434b49,honey=0xd59d69,shell=0xe6dcbd;
const sides=[-1,1];
const names=[
  ['Leaf & stem','TEA   /   BLENDS   /   SEEDS','#334936'],
  ['Weather room','QUAY OBSERVATORY   •   03','#34414a'],
  ['The bindery','REPAIRS   /   LETTERPRESS','#a14d37'],
  ['North mill','FLOUR   /   GRAIN   /   OIL','#574037'],
  ['Pear kitchen','BREAKFAST FROM  05.30','#566257'],
  ['Bell workshop','FOUNDRY   /   RECASTS','#384d48'],
  ['Tamarind Quay','GALLERY  17     •     D','#303734'],
  ['Still water','MORNING FERRY    ↓    110 m','#385667']
];
function lettering({root,canvas}){
  const map=canvas(1024,512,g=>{
    names.forEach(([title,caption,bg],i)=>{
      g.save();g.translate(i%2*512,Math.floor(i/2)*128);
      g.fillStyle=bg;g.fillRect(0,0,512,128);
      g.fillStyle='#f7ebca';g.textAlign='center';
      g.font='52px Georgia,serif';g.fillText(title,256,65,467);
      g.font='bold 17px sans-serif';g.fillText(caption,256,100,454);
      g.restore();
    });
  });
  const ink=new T.MeshStandardMaterial({map,roughness:.68});
  return (i,x,y,z,w,front=false)=>{
    const geo=new T.PlaneGeometry(w,w/4),uv=geo.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(uv.getX(j)+i%2)/2,(uv.getY(j)+3-Math.floor(i/2))/4);
    const plate=new T.Mesh(geo,ink);
    placeOnRim(plate,x,y,z,front?Math.PI:0);root.add(plate);
  };
}

export function market(app,kit,r){
  const {add,post,shade,base}=kit;
  const sign=lettering(kit);
  const block=(x,z,w,d)=>app.barriers.box(x,z,w,d);
  const fruit=new T.SphereGeometry(.5,8,6);
  for(let i=0;i<6;i++){
    const x=(i<3?-1:1)*(8.81*(1+i%3));
    base(x,'shops');
    const accent=parseInt(names[i][2].slice(1),16);
    // Recessed storefronts leave a continuous sheltered arcade on both sides.
    add('stone',shell,x,2.872,0,7.94,5.64,7.41);
    add('glass',0x374744,x,2.23,-3.752,7.67,3.98,.162);
    add('sash',0xbaa993,x,2.542,3.76,7.63,3.99,.155);
    block(x,0,7.97,7.68);
    add('wood',0xa57952,x,.461,-3.94,7.68,.717,.277);
    add('wood',0xbba188,x,3.686,-3.985,7.86,.842,.461);
    add('metal',accent,x,3.186,-4.412,7.95,.087,1.528,-.079);
    add('metal',accent,x,3.04,-5.157,7.93,.214,.071);
    add('lamp',shell,x,3.058,-5.01,7.53,.031,.055);
    sign(i,x,3.68,-4.225,3.08,true);
    for(let j=-3;j<=3;j++)add('wood',0xad8761,x+j*1.246,1.99,-3.963,.073,2.53,.182);
    add('metal',honey,x+3.467,1.38,-4.084,.033,.51,.043);
    add('metal',iron,x+3.12,.408,-4.06,1.121,.568,.137);
    shade(x,-3.96,9.14,1.6);
    base(x,'detail');
    for(let row=0;row<3;row++){
      const y=.973+row*.543;
      add('wood',honey,x-.625,y,-4.032,5.968,.051,.336);
      for(let j=0;j<16;j++){
        const a=x-3.479+.362*j,h=r(.18,.392);
        if(r()<.12)continue;
        const tint=[0xc68854,0x917362,0x788472,0xe4d5b4,0x785148][Math.floor(r(0,5))];
        if(i%2===0){
          post('metal',tint,a,y+.027+h/2,-4.029,.089,h);
          post('wood',0xbf8d69,a,y+.046+h,-4.029,.096,.035);
        }else add('wood',tint,a,y+.027+h/2,-4.035,r(.131,.297),h,.252);
      }
    }
    block(x-.625,-4.038,6.004,.348);
  }

  // Return shopfronts flank the main lift passage. The floor-level
  // skirting carries the independent storefront lighting conduits.
  base(0,'shops');
  for(const s of sides){
    add('wood',0xbd9a75,s*4.775,1.86,0,.176,3.478,7.327);
    add('metal',iron,s*4.641,.316,0,.177,.375,7.466);
    add('lamp',shell,s*4.604,.568,0,.062,.029,7.371);
    for(let n=-17;n<=17;n++)
      add('wood',0xac855f,s*4.62,1.934,n*.203,.138,2.594,.071);
    block(s*4.683,0,.285,7.398);
    add('metal',iron,s*4.186,5.691,0,.191,.292,5.46);
    for(let n=-2;n<=2;n++){
      add('wood',0xb7986f,s*2.176,5.532,n*.889,4.29,.126,.237);
      add('lamp',shell,s*2.176,5.465,n*.889,3.702,.029,.091);
    }
  }
  for(const s of sides){
    const x=s*8.39,z=-16.53;
    base(x,'market');
    shade(x,z,5.4,3.24);block(x,z,3.58,1.87);
    const cloth=s>0?0xa15238:0x476656;
    for(const a of sides){
      for(const b of sides)post('metal',iron,x+a*1.716,1.315,z+b*.9,.042,2.39);
      for(let k=-6;k<=6;k++)add('metal',k%2?cloth:shell,x+k*.31,2.613,z+a*.657,.31,.057,1.4,a*.32);
      add('metal',cloth,x,2.331,z+a*1.307,4.034,.146,.063);
      add('wood',0xa17653,x,.645,z+a*.724,3.491,1,.337);
      add('wood',honey,x,1.161,z+a*.742,3.622,.09,.633);
    }
    add('metal',iron,x,2.81,z,4.21,.076,.087);
    base(x,'detail');
    for(let row=-2;row<=2;row++){
      const a=x+row*.672;
      for(const b of sides){
        add('wood',0xdcaf83,a,1.287,z+.738+b*.251,.628,.17,.041);
        add('wood',0xd7af80,a+b*.312,1.288,z+.738,.036,.17,.516);
      }
      const color=[0xd78828,0xb44627,0x899a42,0xeca63e,0x9a3827][row+2];
      for(let n=0;n<12;n++){
        const h=r(.121,.161);
        add('metal',color,a+(n%4-1.5)*.14,1.211+h/2,z+.738+(Math.floor(n/4)-1)*.14,h,h,h,0,fruit);
      }
    }
    base(x,'market');
    for(let i=0;i<2;i++){
      const b=x+s*(i?5.69:0),d=-24.2;
      block(b,d,2.317,.721);shade(b,d,3.29,1.47);
      for(const a of sides){
        add('metal',iron,b+a*.913,.35,d,.092,.429,.551);
        add('metal',iron,b+a*.913,.766,d+.256,.071,.745,.073,-.113);
      }
      for(let k=-2;k<=2;k++)add('wood',honey,b,.584,d+k*.114,2.332,.078,.102);
      for(let k=0;k<3;k++)add('wood',honey,b,.782+.121*k,d+.22+.014*k,2.332,.11,.054,-.113);
      const point=toXYZ(b,.742,d);
      app.actions?.add({id:'morning-bench-'+s+'-'+i,point,radius:.56,reach:2.15,fixed:true,label:'Sit by the market',
        inspect:{eye:toXYZ(b,1.37,d),target:toXYZ(b*.2,3.4,-97),turn:1.4,lean:.59,vertical:60,horizontal:78,back:'Stand up'}});
    }
    for(let i=0;i<8;i++){
      const a=s*3.71,d=-11.4-i*13.64;
      base(a,'lanterns');
      block(a,d,.313,.313);shade(a,d,.828,.837);
      post('metal',iron,a,2.133,d,.061,4.036);
      post('metal',iron,a,.419,d,.144,.58);
      post('lamp',shell,a,4.049,d,.147,.41);
      post('metal',iron,a,4.287,d,.294,.091);
      if(i===0){
        add('metal',iron,a,2.09,d-.038,2.11,.568,.095);
        sign(s<0?6:7,a,2.09,d+.014,2.038);
      }
    }
  }
}
