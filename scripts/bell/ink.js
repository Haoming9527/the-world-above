// Original ink and pigment drawing. Coordinates are in platen pixels.
function stream(seed){
  return (a=0,b=1)=>{
    seed=Math.imul(1664525,seed)+1013904223|0;
    return a+(b-a)*((seed>>>0)/4294967296);
  };
}
function canvas(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d',{willReadFrequently:true});
}

function painting(){
  const w=256,h=1296,g=canvas(w,h),r=stream(63410422);
  const {sin,cos,PI}=Math;
  function wash(d,col,a=1,x=0,y=0){
    g.save();g.translate(x,y);g.fillStyle=col;
    g.globalAlpha=a;g.fill(new Path2D(d));g.restore();
  }
  function ink(d,col,thick=1,a=1){
    g.strokeStyle=col;g.lineWidth=thick;g.globalAlpha=a;
    g.stroke(new Path2D(d));g.globalAlpha=1;
  }
  function ellipse(x,y,rx,ry,t,col,a=1){
    g.fillStyle=col;g.globalAlpha=a;g.beginPath();
    g.ellipse(x,y,rx,ry,t,0,2*PI);g.fill();g.globalAlpha=1;
  }
  function fade(y0,y1,c1,c2){
    const dye=g.createLinearGradient(0,y0,0,y1);
    dye.addColorStop(0,c1);dye.addColorStop(1,c2);
    g.fillStyle=dye;g.fillRect(0,Math.min(y0,y1),w,Math.abs(y1-y0));
  }
  function brush(d,col,n=6,a=.31){
    for(let i=0;i<n;i++)wash(d,col,a,r(-1.4,1.4),r(-1.25,1.25));
  }
  function branch(d){
    brush(d,'#2e312b');
    wash(d,'#794834',.47,-1.2,1.5);
    for(let k=0;k<4;k++){
      g.save();g.translate(r(-2,2),r(-1.9,1.9));
      ink(d,k===1?'#b18546':'#292929',r(.54,1.74),.32);
      g.restore();
    }
  }
  function leaf(x,y,t,len,wide,light=false){
    g.save();g.translate(x,y);g.rotate(t);g.scale(wide/35,len/104);
    const shape='M 0 0 Q -23 -25 -18 -50 Q -16 -75 -5 -105 Q -2 -99 5 -89 Q 23 -61 20 -41 C 19 -21 10 -9 0 0';
    brush(shape,light?'#7c865b':'#1f5351');
    wash('M -3 0 C -23 -31 -27 -56 -5 -105 Q 4 -33 -3 0',
      light?'#626d3e':'#173b43',.67);
    ink('M -1 -1 Q 2 -47 -5 -102','#cbc9a5',1.65,.78);
    for(let i=0;i<6;i++){
      const yy=-9-11*i;
      ink('M 0 '+yy+' q 4 -2 16 -19','#c7b578',1.15,.37);
      ink('M -1 '+yy+' q -4 -4 -16 -20','#132f2a',1.6,.48);
    }
    g.restore();
  }
  function flower(x,y,s,rot,tilt=1){
    g.save();g.translate(x,y);g.rotate(rot);g.scale(s,s*tilt);
    // White shell pigment pools along the edge of each petal.
    for(let i=0;i<5;i++){
      g.save();g.rotate(i*2*PI/5+r(-.12,.12));g.scale(r(.8,1.2),r(.84,1.18));
      const petal='M -3 0 C -11 -7 -18 -16 -14 -27 Q -9 -37 -2 -32 Q 12 -37 14 -22 C 15 -11 5 -1 -3 0';
      wash(petal,'#71633e',.65,1.23,.93);
      brush(petal,'#fffbe8',8,.31);
      ink('M 2 -2 Q -8 -14 -5 -24 M 1 -2 Q 5 -9 7 -15','#cead7c',1.75,.43);
      g.restore();
    }
    ellipse(0,0,8,9,.3,'#ada050',.72);
    for(let i=0;i<14;i++){
      const a=i*2*PI/14+r(-.22,.22),l=r(9,18),xx=cos(a)*l,yy=sin(a)*l;
      ink('M 0 0 L '+xx+' '+yy,'#965c33',1.06,.76);
      ellipse(xx,yy,1.5,2.42,a,'#8a3022',.95);
    }
    g.restore();
  }
  g.fillStyle='#ede1c1';g.fillRect(0,0,w,h);
  fade(0,322,'#e1ceac','#ddcb9e00');
  fade(1296,660,'#375764','#78929605');
  // A vermilion sun in two passes, brushed across the grain.
  for(let i=0;i<19;i++)ellipse(140+r(-1.8,1.8),355+r(-1.7,1.7),86+r(-2,2),88+r(-4,2),.2,'#c04122',.135);
  for(let i=0;i<230;i++){
    const z=r(-82,82),k=Math.sqrt(86*86-z*z);
    ink('M '+(140-k)+' '+(355+z)+' q '+k+' 1 '+(2*k)+' .3',r()>.5?'#6f190f':'#de9b4d',r(.31,1.06),r(.04,.11));
  }
  // A dry run of blue-grey pigment bleeds upward from the cut end.
  for(let i=0;i<840;i++){
    const x=r(0,w),y=1296-r(0,360)-49*sin(x*.027);
    ink('M '+x+' 1304 L '+(x+4)+' '+y,'#183d46',r(.36,6),r(.06,.17));
  }
  // A winter spur and this season's new wood.
  branch('M -15 1172 L 41 1040 L 39 984 L 88 927 Q 166 791 138 711 L 129 689 Q 170 652 157 608 L 153 561 L 169 614 Q 177 647 145 694 Q 198 786 114 936 L 58 992 L 62 1045 L 7 1182 Z');
  branch('M 105 897 Q 124 862 102 824 L 79 768 Q 46 744 40 691 L 34 635 L 47 697 Q 58 748 89 766 L 117 816 L 131 857 L 118 899 Z');
  branch('M 143 692 L 131 681 L 104 613 L 118 520 L 148 473 L 124 524 L 113 615 L 143 672 Z');
  branch('M 122 531 L 117 490 L 94 447 L 99 448 L 124 485 L 129 519 Z');
  branch('M 136 889 Q 164 846 236 814 L 272 801 L 280 811 Q 181 850 135 914 Z');
  ink('M 115 512 Q 73 483 52 427 M 102 464 Q 134 438 139 411 M 153 654 L 208 610 L 247 560 M 77 755 L 67 709 L 60 672','#52422f',3.6);
  leaf(120,529,-.82,105,46);
  leaf(120,528,.32,103,34,true);
  leaf(53,427,-.41,80,25);
  leaf(56,433,.18,45,28,true);
  leaf(45,713,-.65,116,52);
  leaf(65,718,.33,101,31,true);
  leaf(161,629,.61,144,59);
  leaf(164,625,1.25,87,36,true);
  leaf(147,693,1.9,139,57);
  leaf(139,696,2.39,91,43);
  leaf(93,780,-1.61,132,53,true);
  leaf(97,796,-2.15,150,51);
  leaf(212,836,.43,110,38,true);
  leaf(213,833,2.69,134,49);
  flower(97,440,.92,-.9);
  flower(97,481,.62,.7,.79);
  flower(136,424,.65,.31,.6);
  flower(124,452,.84,-.11);
  flower(132,637,1.06,-.13,.68);
  flower(179,653,1.22,.8);
  flower(202,610,.78,-.51);
  flower(94,671,1.18,.2);
  flower(141,685,1.01,.7);
  flower(55,743,.91,.21,.72);
  flower(91,758,.86,.86);
  flower(243,799,.93,-.3);
  // Cropped name chop. Use a carved sprig rather than type.
  g.save();g.translate(196,1100);g.rotate(-.048);
  brush('M -20 -27 L 20 -26 L 19 28 L -21 26 Z','#bb341e');
  ink('M -16 -22 L 16 -22 L 16 23 L -17 22 Z M -2 23 Q 1 14 0 -17 M 0 8 Q 13 0 11 -11 Q 2 -10 0 8 M 0 0 Q -12 -3 -10 -14 Q -2 -9 0 0','#efcd99',2.47);
  g.restore();
  // Interleaved plant fibres, inclusions and brush holidays.
  for(let i=0;i<32700;i++){
    const x=r(0,w),y=r(0,h),v=r(.2,10),a=r(-1.6,1.6);
    ink('M '+x+' '+y+' l '+v*sin(a)+' '+v*cos(a),r()>.48?'#fff6d4':'#865d3b',r(.3,1.24),r(.014,.14));
  }
  const bitmap=g.getImageData(0,0,w,h),f=bitmap.data;
  for(let i=0;i<f.length;i+=4){
    const b=r(-7,7)+r(-5,5);
    const gap=r()<.026?r(.1,.48):0;
    for(let j=0;j<3;j++)f[i+j]=f[i+j]*(1-gap)+(240-j*13)*gap+b;
  }
  g.putImageData(bitmap,0,0);
  return g.canvas.toDataURL('image/webp',.816);
}

// The persistent granular imprint of the casting sand. Relief generated
// in height space first, then filtered with periodic central differences.
function sand(){
  const n=256,g=canvas(n,n),r=stream(92311);
  const ridges=new Float32Array(n*n);
  const index=(x,y)=>(x&255)+n*(y&255);
  for(const [qty,r0,r1,height] of [[310,3,8,.56],[3500,1,3,.55],[32600,.38,1.4,.49]]){
    for(let i=0;i<qty;i++){
      const x=r(0,n),y=r(0,n),radius=r(r0,r1),h=r(-.82,1)*height*radius;
      for(let b=Math.ceil(y-radius);b<=y+radius;b++)for(let a=Math.ceil(x-radius);a<=x+radius;a++){
        const v=1-((x-a)**2+(y-b)**2)/(radius*radius);
        if(v>0)ridges[index(a,b)]+=h*v*v;
      }
    }
  }
  const img=g.createImageData(n,n),f=img.data;
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    const dx=(ridges[index(x-1,y)]-ridges[index(x+1,y)])*.69;
    const dy=(ridges[index(x,y+1)]-ridges[index(x,y-1)])*.69;
    const b=127.5/Math.hypot(dx,dy,1);
    f[k]=127.5+b*dx;f[k+1]=127.5+b*dy;f[k+2]=127.5+b;f[k+3]=255;
  }
  g.putImageData(img,0,0);
  return g.canvas.toDataURL('image/webp',.928);
}
