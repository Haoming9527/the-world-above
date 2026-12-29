import * as T from 'three';

export const PI = Math.PI;
export const TAU = PI*2;
export const v3 = p => new T.Vector3(...p);
export const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
export const sides = [-1, 1];
export const shift = (p, x=0, y=0, z=0) => [p[0]+x, p[1]+y, p[2]+z];
export const between = (a, b, t) => a.map((n, i) => n*(1-t)+b[i]*t);
export const finish = (tile, color=0xffffff, palette=0) => {
  const c = new T.Color(color);
  return { tile, rgb: [c.r, c.g, c.b], palette };
};

// Each material occupies a padded, independently painted swatch. Paint,
// upholstery and bags have a second tint chosen per bicycle at assembly.
export const F = {
  body:finish(0, 0xffffff, 1), detail:finish(0, 0xffffff, 2), oxide:finish(15, 0x8c5639),
  cream:finish(0, 0xeee6ce), ivory:finish(7, 0xe3ddc8), enamel:finish(0, 0x273430),
  steel:finish(1, 0xd6d3c8), nickel:finish(6, 0xeedece), black:finish(1, 0x46494b),
  brass:finish(6, 0xd9aa65), matte:finish(7, 0x272926), felt:finish(7, 0x3e3b35),
  rubber:finish(2, 0x353530), buff:finish(2, 0x9e7952), tread:finish(8, 0x484742),
  tape:finish(2, 0xc9c4ae), hide:finish(3, 0xffffff, 3), hem:finish(3, 0x633e2c),
  wood:finish(4), timber:finish(4, 0xab835c), bag:finish(5, 0xffffff, 4),
  webbing:finish(5, 0x4d4f42), thread:finish(5, 0xdbceae),
  lamp:finish(10, 0xf5ead5), belt:finish(11, 0x444441), gauge:finish(14),
  stamp:finish(11), charge:finish(12), reflector:finish(13, 0xc92d1a), amber:finish(13, 0xf59127),
  tail:finish(13,0xda3322),
  tag:finish(9), dock:finish(0, 0x1f514f), plinth:finish(1, 0x838574),
};

const cross = new T.Vector3(), tangent = new T.Vector3();
const normal = new T.Vector3(), temp = new T.Vector3();
const quat = new T.Quaternion(), euler = new T.Euler();

const flat = new T.BoxGeometry();
const rounded = new T.BoxGeometry(1,1,1,3,3,3);
const spheres = new Map();

function basis(axis) {
  const w = v3(axis).normalize();
  const a = Math.abs(w.y) > .9 ? new T.Vector3(0,0,1) : new T.Vector3(0,1,0);
  a.addScaledVector(w, -a.dot(w)).normalize();
  return [a, new T.Vector3().crossVectors(w,a), w];
}

/** Append directly into a single indexed buffer. No separate scene nodes for fasteners. */
export class Bench {
  constructor(level,small=false) {
    this.level = level;
    this.near = level === 0;
    this.far = level === 2;
    this.count = 0;
    this.corners = 0;
    this.ranges = [];
    this.reserve(small?this.steps(6400,1400,512):this.steps(65535,16384,4096));
  }

  // Write in the final GPU formats. These estimates are only capacities.
  // An edited assembly grows on demand and switches to 32-bit indices if needed.
  reserve(size) {
    const grow=(type,components,old)=>{
      const buffer=new type(size*components);
      if(old)buffer.set(old);
      return buffer;
    };
    this.pos=grow(Float32Array,3,this.pos);
    this.nor=grow(Int16Array,3,this.nor);
    this.uv=grow(Uint16Array,2,this.uv);
    this.tint=grow(Float32Array,3,this.tint);
    this.palette=grow(Uint8Array,1,this.palette);
    this.coating=grow(Uint8Array,1,this.coating);
    this.faces=grow(size<=65535?Uint16Array:Uint32Array,6,this.faces);
  }

  steps(a, b, c) { return this.near ? a : this.far ? c : b; }
  section(name) { this.ranges.push([name, this.count]); }

  point(s, x,y,z, nx,ny,nz, u,v, brightness=1) {
    const i=this.count++,j=i*3;
    if(i===this.palette.length)this.reserve(i*2);
    this.pos[j]=x; this.pos[j+1]=y; this.pos[j+2]=z;
    this.nor[j]=Math.round(nx*32767);
    this.nor[j+1]=Math.round(ny*32767);
    this.nor[j+2]=Math.round(nz*32767);
    // 12 px gutters inside a 256 px swatch. glTF-like local UVs with V up.
    const a = (s.tile % 4)*.25, b = (3-(s.tile>>2))*.25;
    if(s.tile===13)u=(s===F.tail?.56:0)+.44*u;
    // SphereGeometry offsets the two unused copies of its pole seam.
    u=Math.max(0,Math.min(1,u));
    v=Math.max(0,Math.min(1,v));
    this.uv[i*2]=Math.round((a+(12+232*u)/1024)*65535);
    this.uv[i*2+1]=Math.round((b+(12+232*v)/1024)*65535);
    this.tint[j]=s.rgb[0]*brightness;
    this.tint[j+1]=s.rgb[1]*brightness;
    this.tint[j+2]=s.rgb[2]*brightness;
    this.palette[i]=s.palette;
    this.coating[i]=s.tile;
  }

  triangle(a,b,c,flip=false) {
    if(this.corners+3>this.faces.length)this.reserve(this.palette.length*2);
    this.faces[this.corners++]=a;
    this.faces[this.corners++]=flip?c:b;
    this.faces[this.corners++]=flip?b:c;
  }

  join(cols, rows, start, flip=false) {
    for (let j=0; j<rows; ++j) for (let i=0; i<cols; ++i) {
      const a = start + j*(cols+1)+i, b = a+cols+1;
      this.triangle(a,a+1,b,flip);
      this.triangle(b,a+1,b+1,flip);
    }
  }

  /** Smooth parametric surface, optionally continuous around one or both edges. */
  patch(s, cols, rows, sample, {flip=false, wrapU=false, wrapV=false, tex=null}={}) {
    const points = [], start = this.count;
    const stride = cols+1;
    for (let j=0; j<=rows; ++j) for (let i=0; i<=cols; ++i) {
      points.push(sample(i/cols, j/rows, i, j));
    }
    for (let j=0, k=0; j<=rows; ++j) for (let i=0; i<=cols; ++i, ++k) {
      const p = points[k];
      const a = points[i===0 ? k+(wrapU ? cols-1 : 0) : k-1];
      const b = points[i===cols ? k-(wrapU ? cols-1 : 0) : k+1];
      const c = points[j===0 ? k+(wrapV ? (rows-1)*stride : 0) : k-stride];
      const d = points[j===rows ? k-(wrapV ? (rows-1)*stride : 0) : k+stride];
      tangent.set(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
      cross.set(d[0]-c[0], d[1]-c[1], d[2]-c[2]);
      normal.crossVectors(tangent,cross).normalize();
      if (flip) normal.negate();
      const uv = tex ? tex(i/cols,j/rows,i,j) : [i/cols,j/rows];
      this.point(s, p[0],p[1],p[2], normal.x,normal.y,normal.z, uv[0],uv[1], p[3] ?? 1);
    }
    this.join(cols,rows,start,flip);
  }

  // A turned part is a profile of (distance along axis, radius) pairs.
  turn(s, pos, axis, profile, n=this.steps(24,12,6), start=0, end=TAU, tex) {
    const [a,b,w] = basis(axis);
    const cs = [];
    for (let i=0; i<=n; ++i) {
      const angle = start+(end-start)*i/n;
      cs.push(a.clone().multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle)));
    }
    this.patch(s,n,profile.length-1,(_u,_v,i,j) => {
      const [l,r,shade] = profile[j], q = cs[i];
      return [pos[0]+l*w.x+r*q.x, pos[1]+l*w.y+r*q.y, pos[2]+l*w.z+r*q.z, shade];
    }, {wrapU:Math.abs(end-start-TAU)<1e-7, tex});
  }

  pipe(s, a,b, r, n=this.steps(12,7,4), r2=r, closed=false) {
    const w = v3(b).sub(v3(a));
    const length = w.length();
    const [u,v,d] = basis(w.toArray());
    const slope = (r-r2)/length;
    const first = this.count;
    const rows = this.near && r>.0045 ? Math.max(1,Math.ceil(length/.115)) : 1;
    for (let j=0; j<=rows; ++j) {
      const p=between(a,b,j/rows), rad=r+(r2-r)*j/rows;
      for (let i=0; i<=n; ++i) {
        const angle = i/n*TAU;
        temp.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
        normal.copy(temp).addScaledVector(d,slope).normalize();
        this.point(s, p[0]+temp.x*rad,p[1]+temp.y*rad,p[2]+temp.z*rad,
                   normal.x,normal.y,normal.z,i/n,j/rows);
      }
    }
    this.join(n,rows,first);
    if (!closed) return;
    for (let j=0; j<2; ++j) {
      const sign = j*2-1, offset = this.count;
      for (let i=0; i<n; ++i) {
        const k = (first+j*rows*(n+1)+i)*3;
        this.point(s,this.pos[k],this.pos[k+1],this.pos[k+2],d.x*sign,d.y*sign,d.z*sign,
                   .5+.5*Math.cos(i/n*TAU),.5+.5*Math.sin(i/n*TAU));
      }
      for (let i=1; i<n-1; ++i) this.triangle(offset,offset+i,offset+i+1,!j);
    }
  }

  // Button head with a smaller inset hex drive. Recess and lip catch different light.
  bolt(p,axis,r=.004,s=F.steel) {
    const q=axis.map((n,i)=>p[i]+n*r*.31);
    this.turn(s,p,axis,[[-r*.42,r*.89],[r*.15,r],[r*.43,r*.85],[r*.55,r*.58],[r*.56,r*.32],[r*.30,r*.32]],12);
    this.barrel(F.black,q,axis,r*.38,r*.32,6);
  }

  barrel(s,p,axis,r,length,n=this.steps(20,10,6),r2=r) {
    const a = p.map((x,i)=>x-axis[i]*length/2), b = p.map((x,i)=>x+axis[i]*length/2);
    this.pipe(s,a,b,r,n,r2,true);
  }

  disc(s,p,axis,r,n) {
    const [u,v,w] = basis(axis);
    const first = this.count;
    for(let i=0;i<n;++i) {
      const x=Math.cos(TAU*i/n),y=Math.sin(TAU*i/n);
      temp.copy(u).multiplyScalar(r*x).addScaledVector(v,r*y);
      this.point(s,p[0]+temp.x,p[1]+temp.y,p[2]+temp.z,w.x,w.y,w.z,.5+x*.5,.5+y*.5);
    }
    for(let i=1;i<n-1;++i)this.triangle(first,first+i,first+i+1);
  }

  unitGeometry(s, geometry, p, scale, rotation=null, radius=0) {
    const {position,normal:ns,uv} = geometry.attributes;
    const start = this.count;
    if (rotation) quat.setFromEuler(euler.set(...rotation));
    for (let i=0; i<position.count; ++i) {
      let x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      if (radius) {
        normal.set(Math.abs(x)>.4 ? Math.sign(x) : 0,
                   Math.abs(y)>.4 ? Math.sign(y) : 0,
                   Math.abs(z)>.4 ? Math.sign(z) : 0).normalize();
        temp.set(Math.sign(x)*(scale[0]*.5-radius), Math.sign(y)*(scale[1]*.5-radius),
                 Math.sign(z)*(scale[2]*.5-radius)).addScaledVector(normal,radius);
      } else {
        temp.set(x*scale[0],y*scale[1],z*scale[2]);
        normal.fromBufferAttribute(ns,i);
        if (scale[0]!==scale[1] || scale[0]!==scale[2])
          normal.set(normal.x/scale[0],normal.y/scale[1],normal.z/scale[2]).normalize();
      }
      let u=uv.getX(i),v=uv.getY(i);
      if(geometry===flat||geometry===rounded) {
        const xSide=ns.getX(i),ySide=ns.getY(i);
        u=.5+(xSide ? -xSide*temp.z/scale[2] : temp.x/scale[0]*(ns.getZ(i)||1));
        v=.5+(ySide ? -ySide*temp.z/scale[2] : temp.y/scale[1]);
        if(s.tile===4 && !xSide){
          u=.5+(temp.x+p[0])/.384;
          v=.5+(v-.5)*Math.min(.998,(ySide?scale[2]:scale[1])/.384);
        }
      }
      if (rotation) {
        temp.applyQuaternion(quat);
        normal.applyQuaternion(quat);
      }
      this.point(s,p[0]+temp.x,p[1]+temp.y,p[2]+temp.z,normal.x,normal.y,normal.z,u,v);
    }
    const index = geometry.index.array;
    while(this.corners+index.length>this.faces.length)this.reserve(this.palette.length*2);
    for (let i=0; i<index.length; ++i) this.faces[this.corners++]=index[i]+start;
  }

  box(s,p,scale,radius=0,rotation=null) {
    const r = this.near ? Math.min(radius,.495*Math.min(...scale)) : 0;
    this.unitGeometry(s, r ? rounded : flat, p, scale, rotation, r);
  }

  ball(s,p,r,n=this.steps(12,8,5),rotation=null) {
    if (!spheres.has(n)) spheres.set(n,new T.SphereGeometry(1,n,Math.max(4,Math.round(n*.59))));
    this.unitGeometry(s,spheres.get(n),p,Array.isArray(r)?r:[r,r,r],rotation);
  }

  wire(s,points,r,segments=0,n=this.steps(7,5,3),closed=false) {
    const curve = new T.CatmullRomCurve3(points.map(v3), closed);
    const count = segments || Math.max(points.length,Math.floor(points.length*this.steps(2.35,1.35,1)));
    const g = new T.TubeGeometry(curve,count,r,n,closed);
    this.unitGeometry(s,g,[0,0,0],[1,1,1]);
  }

  // Sweep a tube in the YZ plane. Keeping the transverse direction along X
  // also gives access panels a persistent tangent frame on top of the tube.
  tubing(s,path,radius,segments,sides) {
    const circle=[];
    for(let i=0;i<=sides;i++)circle.push([Math.sin(i/sides*TAU),Math.cos(i/sides*TAU)]);
    const stations=[];
    for(let j=0;j<=segments;j++){
      const u=j/segments, p=path.getPoint(u), n=path.getTangent(u);
      stations.push([p,n,radius(u)]);
    }
    this.patch(s,sides,segments,(_u,_v,i,j)=>{
      const [p,n,r]=stations[j], [a,b]=circle[i];
      return [p.x+r*a, p.y-r*b*n.z, p.z+r*b*n.y];
    },{wrapU:true});
  }

  // Flat label with explicit right and upward vectors. The visible normal
  // follows right cross up, independent of which side of the frame it sits on.
  tag(s,p,right,up,region=[0,0,1,1]) {
    this.patch(s,1,1,(u,v)=>p.map((val,i)=>val+(u-.5)*right[i]+(v-.5)*up[i]),{
      tex:(u,v)=>[region[0]+u*region[2],region[1]+v*region[3]],
    });
  }

  finish() {
    const g = new T.BufferGeometry();
    const n=this.count;
    g.setAttribute('position',new T.BufferAttribute(this.pos.subarray(0,n*3),3));
    g.setAttribute('normal',new T.BufferAttribute(this.nor.subarray(0,n*3),3,true));
    g.setAttribute('uv',new T.BufferAttribute(this.uv.subarray(0,n*2),2,true));
    g.setIndex(new T.BufferAttribute(this.faces.subarray(0,this.corners),1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return { geometry:g, tint:this.tint.subarray(0,n*3), palette:this.palette.subarray(0,n),
             coating:this.coating.subarray(0,n), ranges:this.ranges };
  }
}

// Two horizontal fillets and their tangent points form each corner.
export function rectLoop(y,z,w,d,r) {
  const points=[];
  for (const [xSign,zSign,start] of [[1,-1,-PI/2],[1,1,0],[-1,1,PI/2],[-1,-1,PI]]) {
    const cx=xSign*(w*.5-r), cz=z+zSign*(d*.5-r);
    for(let i=0;i<=2;i++){
      const theta=start+i*PI/4;
      points.push([cx+r*Math.cos(theta),y,cz+r*Math.sin(theta)]);
    }
  }
  return points;
}
