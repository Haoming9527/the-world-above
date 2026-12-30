import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Vector4} from 'three';
import {SUN_RADIUS} from '../src/base/space.js';
import {chiefFraction,solarRadiance,limb,slopeFactor} from '../src/base/beam.js';
import {lightRig} from '../src/base/day.js';
import {freeModes,scales,heights} from '../src/river/fetch.js';
import {lobes,stopProfile,coverageWindow} from '../src/optics/stray.js';

const close=(a,b,t)=>assert.ok(Math.abs(a-b)<t,`Expected ${b}, received ${a} (limit ${t})`);

test('Photometry | integrating the limb-darkened image returns the directed irradiance',()=>{
  // Integrate L cos(theta) dOmega over the apparent sphere with true
  // spherical angles. This is independent of the projected disc formula.
  let E=0,axis=0;
  const n=131072,step=Math.asin(SUN_RADIUS)/n;
  for(let i=0;i<n;i++){
    const angle=(i+.5)*step,rad=Math.sin(angle);
    const mu=Math.sqrt(1-(rad/SUN_RADIUS)**2);
    const w=solarRadiance*(1-limb*(1-mu))*Math.cos(angle)*2*Math.PI*rad*step;
    E+=w;axis+=w*rad**2/2;
  }
  close(E,chiefFraction,2e-9);
  close(.5*axis/E/SUN_RADIUS**2,slopeFactor,2e-9);
  // Positive margin for the aperture's addition to in-scatter on 16F.
  const rig=lightRig();let peak=0;
  for(let i=0;i<24*120;i++){
    rig.set(i/120);
    peak=Math.max(peak,...rig.uniforms.uFlux.value.toArray().map(c=>c*solarRadiance));
  }
  assert.ok(peak>40000&&peak<56000);
});

test('Photometry | reflecting individual off-axis rays reproduces both principal slope variances',()=>{
  const a=SUN_RADIUS,n=7200;
  for(const c of [.14,.18,.3,.6,.98,1]){
    const s=Math.sqrt(1-c*c);
    const view=new Vector3(-s,0,c),ray=new Vector3();
    let mass=0,mx=0,my=0,vx=0,vy=0,xy=0;
    // Mirror slope required for reflection from each point on the disc.
    for(let i=0;i<n;i++){
      const r=Math.sqrt((i+.5)/n);
      const u=i*2.399963229728653;
      const x=a*r*Math.cos(u),y=a*r*Math.sin(u),z=Math.sqrt(1-x*x-y*y);
      ray.set(c*x+s*z,y,c*z-s*x).add(view).normalize();
      const w=1-limb*(1-Math.sqrt(1-r*r)),p=ray.x/ray.z,q=ray.y/ray.z;
      mass+=w;mx+=w*p;my+=w*q;vx+=w*p*p;vy+=w*q*q;xy+=w*p*q;
    }
    const expected=slopeFactor*a*a/2;
    close((vx/mass-(mx/mass)**2)/expected,1,.0006);
    close(c*c*(vy/mass-(my/mass)**2)/expected,1,.0006);
    close(c*(xy/mass-mx*my/mass**2)/expected,0,.0006);
  }
});

test('Photometry | pupil edge power tracks f-number and finite-source scattering redistributes energy',()=>{
  const f=17.84;
  const at=stopProfile(new Vector4(),SUN_RADIUS,f/8);
  const stopped=stopProfile(new Vector4(),SUN_RADIUS,f/16);
  close(stopped.y/at.y,2,1e-12);
  assert.ok(stopped.x>at.x);
  const octaves=8192,step=28/octaves;
  for(const radius of [SUN_RADIUS,.013,.05,.5]){
    const q=stopProfile(new Vector4(),radius,f/8);
    let total=0;
    for(const [j,[scale,b,fraction]]of lobes.entries()){
      const a2=j===0?q.z:q.w;
      assert.ok(a2>=scale**2);
      // Polar quadrature on logarithmic rings, before the sensor crop.
      let integral=0;
      for(let i=0;i<octaves;i++){
        const r2=a2*Math.exp(2*((i+.5)*step-14));
        integral+=2*(b-1)*r2/a2*(1+r2/a2)**-b*step;
      }
      close(integral,1,3e-7);
      total+=integral*fraction;
    }
    close(total,.050,2e-8);
  }
});

test('Gravity wave periods, heights and slopes close the directional energy balance',()=>{
  let meanSquare=0;
  for(const {x,z,height,omega}of freeModes){
    const k=Math.hypot(x,z);
    close((omega-.43*z)**2,9.80665*k*Math.tanh(3*k),1e-12);
    meanSquare+=.5*k**2*height**2;
  }
  for(let i=0;i<4;i++){
    close(heights[i]*14/[43.8,14,3.91,.92][i],scales[i],1e-8);
    meanSquare+=(.04*scales[i])**2;
  }
  close(meanSquare,.04**2*(.46**2+1.13**2+.73**2+.46**2),1e-12);
});

test('A moving lens window spans the visible limb at the centre, gate edges and in close flight',()=>{
  // Intersect independent rays drawn around the tangent circle of the
  // emitter. Its image is an ellipse away from the principal point.
  const normal=new Vector3(),side=new Vector3(),up=new Vector3(),p=new Vector3();
  const centre=new Vector3(),field=new Vector4();
  let crossings=0,offScreen=0;
  for(const [w,h]of [[1920,1080],[499,1080],[3840,2160],[650,357]]){
    const f=.5*h/Math.tan((w/h>1?58:79)*Math.PI/360);
    for(const k of [.004625,.027,.19,.62,.96]){
      for(const x of [0,.18,.495,.539,.66,-.52,-.97])for(const y of [0,-.395,.488,.57]){
        // Camera looks along -Z and the projection uses positive range.
        centre.set(x*w/f,y*h/f,1);
        const r=k;
        const ok=coverageWindow(field,centre.x,centre.y,1,r,f,w,h);
        if(!ok)offScreen++;
        const d2=centre.lengthSq();
        normal.copy(centre).normalize();
        side.set(0,1,0).cross(normal).normalize();
        up.copy(normal).cross(side);
        const limb=r*Math.sqrt(1.-r*r/d2);
        for(let j=0;j<113;j++){
          const a=j*2*Math.PI/113;
          p.copy(centre).multiplyScalar(1-r*r/d2)
            .addScaledVector(side,limb*Math.cos(a)).addScaledVector(up,limb*Math.sin(a));
          const px=w*.5+f*p.x/p.z,py=h*.5+f*p.y/p.z;
          if(px<=0||py<=0||px>=w||py>=h)continue;
          crossings++;
          assert.ok(ok);
          assert.ok(Math.abs(px-field.x)<=8*field.z+.5);
          assert.ok(Math.abs(py-field.y)<=8*field.w+.5);
        }
      }
    }
  }
  assert.ok(crossings>10000&&offScreen>120);
});
