// North channel stewardship register. Keys are tree record numbers in the
// existing survey. Width is a fraction of the reserved diameter, not a new
// clearance. Heights are in metres. Codes 2 and 3 are silver and pollard forms.
// The other specimens keep their individual nursery identity and azimuth.
const register=new Map([
  // Open grown planes and white willows along the head of the wooded spit.
  [1746286,[0,21.6,.97,.92]], [1746287,[0,17.6,.89,.82]],
  [1748078,[0,19.4,.91,.94]], [1749871,[0,22.9,.98,.93]],
  [1751666,[0,12.5,.76,.77]], [1751667,[0,15.5,.84,.92]],
  [1753458,[0,10.3,.76,.78]], [1755250,[0,11.1,.75,.74]],
  [1751664,[2,18.6,.96,.97]], [1753461,[2,20.6,.89,1.03]],
  [1755259,[2,16.8,.97,.91]], [1757052,[2,18.7,.86,.98]],
  [1760636,[2,12.5,.83,.93]],
  [1744496,[2,15.7,.84,.99]], [1746293,[2,17.6,.95,1.02]],
  [1748077,[2,16.8,.91,.88]], [1748083,[2,19.7,.87,.94]],
  [1749876,[2,17.3,.79,.79]], [1751662,[2,19.5,.93,.87]],
  [1753466,[2,16.6,.96,.97]], [1755246,[2,12.9,.94,.86]],
  [1755252,[2,17.1,.89,.79]], [1757048,[2,18.5,.85,.91]],
  [1758832,[2,14.3,.82,.92]], [1760624,[2,17.4,.88,.88]],
  [1762420,[2,19.2,.87,.82]], [1764214,[2,19.2,.85,.95]],
  // Pruned standards at the western path bend. Long hanging skirts
  // from the previous planting encroached on the pedestrian clearance.
  [1755254,[3,8.7,.68,.86]], [1755256,[2,15.6,.82,.95]],
  [1757042,[3,9.4,.69,.86]], [1757044,[2,12.8,.53,.94]],
  // The tallest neighbouring planes form a high broken roof above a
  // coppiced stand. A storm-damaged elbow near the gate lets sky through.
  [1767796,[2,15.5,.92,1.04]], [1767798,[0,18.3,.92,.86]],
  [1767799,[2,20.9,.87,.99]], [1767803,[3,7.7,.71,.73]],
  [1767804,[3,6.3,.58,.64]], [1767805,[0,13.5,.89,.77]],
  [1767806,[2,17.7,.93,.83]], [1767808,[0,20.8,.99,.98]],
  [1769590,[0,11.1,.96,.85]], [1769591,[0,22.6,.98,.97]],
  [1769592,[0,18.8,.81,.84]], [1769593,[0,15.4,.83,.82]],
  [1769594,[3,6.4,.64,.69]], [1769595,[3,6.7,.69,.72]],
  [1769596,[0,11.7,.73,.73]], [1769598,[2,18.7,.9,.87]],
  [1769599,[2,17.4,.86,.84]], [1769601,[3,10.9,.78,.88]],
  // Riverside grass path, west to east. Preserve some long weeping
  // skirts where they have room to spread out over the grass.
  [1771380,[3,8.9,.76,1.08]], [1771383,[0,20.1,.91,.95]],
  [1771384,[2,17.9,.93,1.02]], [1771385,[0,11.9,.85,.81]],
  [1771386,[0,14.2,.83,.84]], [1771387,[0,13.4,.79,.92]],
  [1771388,[3,7.3,.71,.72]], [1771389,[3,8.6,.72,.81]],
  [1771390,[2,16.3,.89,.98]], [1771391,[0,10.6,.94,.84]],
  [1771392,[2,16.1,.91,.81]], [1771393,[3,6.9,.73,.79]],
  [1771394,[2,12.5,.76,.89]], [1771395,[0,20.2,.96,.93]],
  [1771396,[0,15.9,.94,.89]], [1771397,[0,11.8,.84,.74]],
  [1773177,[3,10.1,.68,.78]], [1773178,[0,16.6,.98,.98]],
  [1773179,[3,6.8,.59,.82]], [1773180,[3,8.2,.56,.9]],
  [1773182,[2,15.9,.87,1.08]], [1773184,[0,14.7,.88,.85]],
  [1773187,[0,21.6,.94,1.02]], [1773188,[3,11.6,.72,.98]],
  [1773189,[0,17.8,.91,.93]],
  // Separate remnant on the other side of the footbridge.
  [1771403,[0,20.8,.96,.96]], [1771404,[2,16.4,.89,1.03]],
  [1771405,[3,9.6,.78,.95]], [1773198,[0,15.1,.87,.91]]
])

// The footpath forks through these root cells. Keep its shoulders mown.
const shoulders=new Set([1755254,1755255,1755256,1757043,1757044,1758831,1758832])

export function riverGrowth(id,p){
  const {s,z,key}=p
  if(p.zone!==5||s< -190||s>138||z< -518||z> -337)return
  const record=register.get(id)
  if(record){
    const [fork,height,span,value]=record
    p.fork=fork||null
    p.h*=height/p.height
    p.height=height
    p.width*=span
    p.shade=value
  }else{
    // Young and mature stems mix on unrecorded sections of the bank.
    const vigor=((key>>>5)&1023)/1023
    const veteran=p.height>11.5&&vigor>.53
    const factor=veteran?1.12+.28*(vigor-.53):.74+.47*vigor
    p.height*=factor
    p.h*=factor
    p.width*=Math.min(.99,.34+.55*factor+.09*vigor)
    p.shade=Math.max(.565,Math.min(1.119,p.shade*(.81+.28*vigor)))
  }
  nurseryCut(p)
  if(shoulders.has(id))p.coppice=-1
  // Keep full branch levels on standards above 9/8 of the nursery
  // reference height. The two hanging willows retain
  // the grove's first and second tiers, the planes reuse its raised stock.
  if(p.h>1.125){
    if(p.kind===2&&p.fork==null)p.fork=p.variant
    if(p.kind===0)p.fork=2+p.variant
  }
}

// The regrowth along the silted channel gets cut lower than the pollards
// on its shoulders. Follow the swale right through the named trees, where
// the last winter's cuts erased most of the old upper canopy. A second
// hollow behind the field station opens the crown line facing the river.
function nurseryCut(p){
  const {s,z,key}=p
  const fraction=((key>>>9)&1023)/1023
  const bend=s+34-.127*(z+347)+3.1*Math.sin(.089*(z+359))
  const channel=1.-ramp(4.1,15.2,Math.abs(bend))
  const head=(s+118-.23*(z+455))/21.
  const west=1.-ramp(.34,1.36,Math.hypot(head,(z+460)/65))
  const lee=1.-ramp(.39,1.21,Math.hypot((s-19)/13,(z+372)/55))
  const cut=Math.max(channel*(.93-.21*ramp(6.,36.,-z-349)),west,lee*.72)
  // Slender leaders behind the windward edge. Open-grown trees on the
  // river side keep long lateral branches where they have room for them.
  const row=(s+79-.31*(z+365))/9.1
  const rise=Math.exp(-row*row-((z+379)/41)**2)
  const stretch=1.+.175*rise
  const target=3.28+3.64*fraction
  const height=Math.min(24.75,p.height*stretch)
  const top=height-cut*Math.max(0.,height-target)
  p.h*=top/p.height
  p.height=top
  // The short, established pollards keep their broad old pruning heads.
  // Restrict the loss of spread to the wood actually cut this season.
  const reduction=Math.min(cut,1.48*(height-top)/height)
  p.width*=(1.-.22*rise)*(1.-reduction*(.39+.22*fraction))
  // After cutting, broken light lets scrub invade the longer grass.
  // Keep the meadow edges and station approaches clear.
  const brake=.5+.5*Math.sin(.164*s+.177*z+2.3*Math.sin(.196*z))
  const margin=ramp(-467.,-433.,z)*(1.-ramp(-361.,-349.,z))
  p.coppice=margin*cut*(.25+.75*brake)
  // Spring progress follows the water table. Young pollards in the
  // opening break bud together. The mature upper belt is cooler.
  const warm=Math.max(cut,.82*rise)
  const offset=(p.kind===2?.13:-.13)+.34*(fraction-.5)
  p.flush=Math.max(-.99,Math.min(.99,1.62*warm-.78+offset))
  p.shade=Math.max(.565,Math.min(1.15,p.shade*(.965+.13*warm)))
}

function ramp(a,b,v){
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return t*t*(3.-2.*t)
}
