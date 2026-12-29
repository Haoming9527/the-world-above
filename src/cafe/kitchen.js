import {add,box,cyl,group,peg,quad,turn,wire} from '../base/form.js'
import {dye,label,flat,PI} from './common.js'
import {back} from './structure.js'

const face=[PI/2,0,0],grain={swap:'x'}
const z=back+.08
const counter=.911

function wall(parent,m){
  const b=group(parent,'Larder partition')
  const panel=(x0,x1,y0,y1)=>{
    box(b,m.plasterWarm,[(x0+x1)/2,(y0+y1)/2,back],[x1-x0,y1-y0,.16])
  }
  panel(-5.775,-1.574,0,3.84)
  panel(-1.574,.472,0,1.046)
  panel(-1.574,.472,1.991,3.84)
  panel(.472,2.93,0,3.84)
  panel(2.93,4.08,2.371,3.84)
  panel(4.08,5.775,0,3.84)
  // Through pass to a second galley. Its bronze serving bell is above the rail.
  const pass=group(b,'Pass',[-.551,0,z])
  for(const x of [-1.023,1.023])box(pass,m.fumed,[x,1.519,-.034],[.044,.945,.274])
  box(pass,m.oak,[0,2.005,-.034],[2.149,.056,.276],.003,grain)
  box(pass,m.steel,[0,1.054,-.019],[2.157,.028,.534],.003)
  box(pass,m.glow,[0,1.974,-.058],[1.858,.009,.032])
  box(pass,m.oil,[0,1.885,-.244],[1.934,.034,.04])
  for(const x of [-.903,.903])box(pass,m.oil,[x,1.946,-.191],[.024,.148,.121])
  box(b,m.fumed,[-.431,.474,-4.706],[7.036,.948,.661])
  box(b,m.stone,[-.431,.968,-4.706],[7.082,.040,.689])
  box(b,m.kiln,[-.431,1.350,-5.027],[7.082,.728,.041])
  for(const y of [1.719,2.137]){
    box(b,m.oak,[-.403,y,-4.921],[6.703,.038,.337],.0027,grain)
    for(const x of [-3.451,-1.413,.652,2.522])box(b,m.oil,[x,y-.066,-4.919],[.028,.096,.259])
  }
  // Bulk bins in back have a closed air seal and a separate handle.
  for(let i=0;i<8;i++){
    const x=-2.81+i*.634,h=.433+(i%3)*.083
    box(b,i%3===0?m.fumed:m.oak,[x,.988+h*.5,-4.818],[.59,h,.412],.011,{u:.631*i})
    box(b,m.metal,[x,h+.911,-4.602],[.212,.044,.034])
    box(b,m.steel,[x,h+.989,-4.818],[.605,.015,.420])
  }
  const d=group(b,'Cool room',[3.505,0,back])
  box(d,m.fumed,[0,1.183,.008],[1.144,2.36,.089],.003)
  for(const x of [-.575,.575])box(d,m.dark,[x,1.185,.086],[.061,2.368,.042])
  box(d,m.copper,[0,.264,.056],[1.062,.437,.014])
  box(d,m.oil,[-.450,.992,.064],[.044,.276,.034])
  box(d,m.brass,[-.409,1.031,.114],[.129,.031,.105])
  // The upper vent slot returns rejected heat to the recovery duct.
  box(b,m.dark,[-.585,2.721,z],[7.892,.214,.191])
  for(let i=0;i<6;i++)box(b,m.oak,[-.585,2.635+.035*i,z+.099],[7.895,.013,.025],0,{v:.188*i,swap:'x'})
  for(let i=0;i<6;i++)box(b,m.copper,[-4.433+i*1.538,2.722,z+.115],[.029,.226,.028])
}

function sink(b,m){
  const x=1.533
  // A divided worktop leaves an opening for a folded sheet steel basin.
  for(const [left,right] of [[-4.725,1.202],[1.864,2.759]]){
    box(b,m.stone,[(left+right)*.5,.892,-2.218],[right-left,.038,.741],.0028,grain)
  }
  box(b,m.steel,[x,.902,-2.537],[.662,.018,.103])
  box(b,m.steel,[x,.902,-1.921],[.662,.018,.147])
  box(b,m.steel,[x,.738,-2.240],[.662,.016,.492])
  for(const zz of [-2.484,-1.996]){
    box(b,m.steel,[x,.824,zz],[.662,.174,.007])
  }
  for(const dx of [-.314,.314]){
    box(b,m.steel,[x+dx,.824,-2.240],[.034,.174,.492])
  }
  cyl(b,m.metal,[x,.748,-2.202],.052,.005,18)
  cyl(b,m.steel,[x,.751,-2.202],.047,.005,18)
  cyl(b,m.metal,[x,.754,-2.202],.032,.005,18)
  cyl(b,m.copper,[x,.945,-2.535],.035,.068,18)
  wire(b,m.steel,[[x,.956,-2.535],[x,1.286,-2.535],[x,1.329,-2.481],[x,1.33,-2.289],[x,1.267,-2.249]],
       .015,8,16)
  cyl(b,m.steel,[x,1.261,-2.249],.021,.042,12)
  cyl(b,m.oil,[x,1.239,-2.249],.014,.003,12)
  peg(b,m.copper,[x,.978,-2.535],[x+.139,1.029,-2.50],.012,9)
}

function galley(parent,m){
  const b=group(parent,'Behind the bar')
  box(b,m.dark,[-.983,.052,-2.214],[7.454,.104,.554])
  box(b,m.fumed,[-.983,.397,-2.218],[7.424,.586,.712])
  box(b,m.fumed,[-2.055,.782,-2.218],[5.280,.186,.712])
  box(b,m.fumed,[2.415,.782,-2.218],[.630,.186,.712])
  box(b,m.fumed,[1.352,.782,-1.891],[1.536,.186,.057])
  for(let i=0;i<11;i++){
    const x=-4.372+i*.678
    box(b,i===2||i===3?m.steel:m.oak,[x,.487,-1.847],[.672,.756,.022],0,{u:x*.775,v:.497})
    box(b,m.metal,[x,.804,-1.821],[.192,.026,.044])
  }
  sink(b,m)
  for(const [a,c] of [[-4.718,-1.605],[.509,2.779]]){
    box(b,m.kiln,[(a+c)/2,1.275,-2.583],[c-a,.728,.024])
    box(b,m.fumed,[(a+c)/2,1.662,-2.444],[c-a,.046,.299],.0025,grain)
    box(b,m.glow,[(a+c)/2,1.633,-2.335],[c-a-.102,.012,.021])
    for(const x of [a+.068,c-.068]){
      box(b,m.oil,[x,1.591,-2.413],[.021,.106,.236])
      box(b,m.oil,[x,1.525,-2.56],[.026,.235,.021])
    }
  }
  box(b,m.oak,[-3.178,2.132,-2.426],[3.104,.038,.334],.003,grain)
  for(const x of [-4.635,-3.619,-2.698,-1.692]){
    box(b,m.oil,[x,2.092,-2.429],[.024,.042,.285])
    box(b,m.oil,[x,2.056,-2.571],[.024,.154,.046])
  }
  label(b,m,'station',[2.168,1.921,-2.494],[.695,.296],null,.041)
  // Curved supply headers feed the hot storage tank, separately insulated.
  const pipes=group(b,'Recovered hot water')
  for(const x of [-4.94,-5.081]){
    const r=x<-5?.056:.034
    cyl(pipes,m.copper,[x,1.895,-2.216],r,3.79,16)
    for(const y of [.408,2.641,3.484]){
      cyl(pipes,m.oil,[x,y,-2.216],r+.009,.077,12)
      box(pipes,m.oil,[x,y,-2.399],[.057,.038,.387])
    }
  }
  cyl(pipes,m.copper,[-3.915,1.218,-2.172],.197,.614,24)
  for(const y of [.954,1.473])cyl(pipes,m.steel,[-3.915,y,-2.172],.202,.042,24)
  cyl(pipes,m.oil,[-3.915,1.54,-2.172],.154,.03,24)
  box(pipes,m.steel,[-3.915,1.268,-1.971],[.178,.064,.01])
  cyl(pipes,m.metal,[-3.915,1.131,-1.944],.028,.091,12,.028,face)
  wire(pipes,m.copper,[[-4.94,1.375,-2.215],[-4.251,1.375,-2.215],[-4.217,1.335,-2.215],[-4.217,1.115,-2.215],[-4.10,1.096,-2.215]],.024,9,20)
}

function pendants(root,m){
  const p=group(root,'Enamel lights')
  for(const [x,y] of [[-2.75,2.14],[-.224,2.232],[2.362,2.138]]){
    const b=group(p,'Fluted shade',[x,y,-.75])
    cyl(b,m.oil,[0,3.802-y,0],.064,.076,16)
    cyl(b,m.metal,[0,(3.79-y+.234)/2,0],.0058,3.79-y-.234,8)
    cyl(b,m.copper,[0,.220,0],.041,.090,16)
    const shell=turn(b,m.pots,[0,0,0],[
      [.225,.002],[.226,.009],[.212,.024],[.113,.071],[.085,.097],[.074,.137],[.068,.163],[.049,.177],[.034,.179]
    ],24)
    dye(shell,0x54716a)
    turn(b,m.brass,[0,0,0],[[.216,.001],[.225,-.002],[.226,.008]],24)
    cyl(b,m.glow,[0,.008,0],.218,.009,24)
  }
}
export function kitchen(room,m){
  const root=group(room,'Tea kitchen')
  quad(root,m.tile,[0,.001,-2.575],[11.565,4.962],flat)
  wall(root,m)
  galley(root,m)
  pendants(root,m)
  return root
}
