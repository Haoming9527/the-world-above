// Native rim coordinates in metres. The setting-out point is the centre of
// the fountain on a plinth whose finished surface is above the lawn.
import {rng,toXYZ,clamp} from '../base/space.js';
import {Works,S as west,H as datum,Z as north} from '../intake/works.js';
import {Frame} from '../quay/works.js';

export const S=143,H=.292,Z=4,X0=-20.304,X1=21.6,Z0=-22.464,Z1=23.76;
export const pi=Math.PI,half=pi/2,signs=[-1,1];
export const rx=10.8,rz=14.4;
export const deep=-.217,water=.259-H,toe=.674,wet=toe+(1-toe)*(1-water/deep);
export const rho=(x,z)=>Math.hypot(x/rx,z/rz);
export const bed=r=>deep*clamp((1-r)/(1-toe),0,1);
export const grade=(x,z)=>bed(rho(x,z));
export const here=(x,y,z)=>toXYZ(S+x,H+y,Z+z);
export const at=(x=0,y=0,z=0,a=0)=>new Frame(S+x,H+y,Z+z,a);
export class Court extends Works{
  constructor(app,materials){
    super(app,materials);
    this.out.name='East Lido • The eight springs';
    this.base.makeTranslation(S-west,H-datum,Z-north);
    this.rng=rng(6118);
  }
  floor(x0,x1,z0,z1,h=0,name='East Lido',material='tile'){
    const fn=typeof h==='function'?(x,z)=>H+h(x-S,z-Z):H+h;
    this.app.ward.access.rect(x0+S,x1+S,z0+Z,z1+Z,fn,name,material,7);
  }
  plant(id,x,y,z,size,variant,theta,shade=1){
    const options={h:H+y,size,variant,theta,shade,solid:false};
    this.trees.push({id,s:S+x,z:Z+z,...options});
    this.app.woods?.plant(id,S+x,Z+z,options);
  }
  commit(){
    super.commit();
    for(const p of this.parts)p.mesh.name=p.mesh.name.replace('Intake ','Lido ');
    return this;
  }
}
