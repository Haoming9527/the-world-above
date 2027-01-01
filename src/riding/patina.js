import {cycleCentroids} from '../civic/spokes.js';
import {brassReflection,closeBrass} from './brass.js';
import {tubeWear} from './alloy.js';
import {smooth} from '../base/space.js';
import {BB,DRIVE_LINE,PITCH} from '../cycles/drive.js';
import {valveAngle} from '../cycles/wheels.js';
import {serviceAge} from '../cycles/service.js';
import {service,guardFinish} from './road-use.js';

function leverAxis(rear){
  const a=valveAngle(rear);
  return `vec2(${(-Math.cos(a)).toFixed(6)},${(-Math.sin(a)).toFixed(6)})`;
}

// Keep the wear in bind space. Dirt follows the tyre as it turns,
// while the bag rails and saddle retain their own contact marks.
const chart=/*glsl*/`
  vWorkshop=vec4(position,skinIndex.x);
  // Preserve the separate chart for the painted body. Both the cover
  // and the tube beneath it use the lacquer swatch, with different UVs.
  if(skinIndex.x==0.&&skinIndex.w==4.)vWorkshop.w=-1.;
  // Only the outer hide runs from nose to tail. The rolled hem and
  // underside have separate UV charts on the same saddle joint.
  if(skinIndex.x==8.&&skinIndex.w==6.)vWorkshop.w=8.25;
  if(skinIndex.x==1.&&skinIndex.w==8.)vWorkshop.w=1.25;
  // Swept bars store axial distance in U. Keep the photographed steel
  // running lengthwise, and turn the drawn grain of the relief to match.
  if(skinIndex.x==1.&&position.y>1.024&&all(equal(floor(4.*uv),vec2(1.,3.)))){
    vNormalMapUv=vRoughnessMapUv=vMetalnessMapUv=vMapUv.yx+vec2(-.5,.5);
  }
  if(all(equal(floor(4.*uv),vec2(0.,2.)))){
    // The basket and luggage rack use two different widths of oak.
    // Cut neighbouring boards from adjacent strips of the wood chart.
    float u=.5+position.x*(position.z>.5?5.9:2.96);
    vMapUv.x=mix(vMapUv.x,(12.+232.*u)/1024.,.91*uWear);
    vRoughnessMapUv.x=vMetalnessMapUv.x=vNormalMapUv.x=vMapUv.x;
  }
`;

const finish=/*glsl*/`
  vec2 tubeSlope=vec2(0.);
  float burnish=0.,linkShelter=0.;
  // The roller assembly starts after the frame, controls and stand.
  // Its bare links never receive the clear coat used on the bike.
  bool chainLink=vWorkshop.w>16.5;
  if(uWear>0.){
    vec3 p=vWorkshop.xyz;
    float x=abs(p.x);
    int joint=int(vWorkshop.w+.5);
    int tile=int(floor(vMapUv.x*4.))+4*(3-int(floor(vMapUv.y*4.)));
    vec3 stain=diffuseColor.rgb;
    float rough=roughnessFactor;
    float metal=metalnessFactor;
    float viewRange=length(vViewPosition);
    float closeUp=1.-smoothstep(.88,1.95,viewRange);
    // Use the existing etched finish as small-scale surface variation.
    // The mirrored lookup is continuous even across atlas chart seams.
    vec2 track=p.xz*vec2(4.6,3.67)+p.y*vec2(1.03,4.22);
    bool guard=tile==0&&x<.032&&p.y<.57&&
      ((joint==11&&p.z>.29)||(joint==0&&p.z>1.42));
    // The last rivulets dry along the guard rather than across it.
    if(guard)track=vec2(p.x*2.65+.25,p.y*.91+.02*p.z);
    // Each link has its own local origin, so start on a different
    // part of the chart before the bone carries it around the gears.
    if(chainLink)track+=float(joint)*vec2(.382,.146);
    if(abs(vWorkshop.w-1.25)<.05){
      // Drawing through the die elongates the fine grain along the
      // length of the tube. Wrap it continuously around the crown.
      float roll=(vMapUv.y*1024.-780.)*(6.283185/232.);
      track=vec2(1.4*p.x+.012*sin(roll),.25+.177*sin(roll-.32)+.13*p.x);
    }
    vec2 gritUV=(vec2(780.,12.)+232.*abs(fract(track)*2.-1.))/1024.;
    float grit=clamp((texture2D(map,gritUV).r-.562)*4.8,-1.,1.);
    if(tile==0){
      // Enamel is protected by a harder clear coat. The sprayed colour
      // remains visible in the shadow of awnings and transit decks.
      stain*=vec3(1.19,1.31,1.25);
      rough*=.65+.042*grit;
      // Grime caught below the gasket and fine rubs made by the lock
      // sliding against the outer face of the broad down tube.
      if(vWorkshop.w<-.5&&p.z>.208&&p.z<.58&&x<.052){
        vec2 strip=(vMapUv*1024.-vec2(12.,780.))/232.;
        float side=abs(strip.x-.5)*6.283185;
        float end=.022*pow(min(1.,side/.569),3.);
        float border=max((side-.569)*.04,(abs(strip.y-.736)-.174+end)*.945);
        float rim=1.-smoothstep(.0007,.0063,abs(border-.00088+.0011*grit));
        float travel=dot(p.yz,vec2(-.812,.584));
        float reach=smoothstep(.43,.51,p.y)*(1.-smoothstep(.667,.748,p.y));
        float drag=p.x+.0028*sin(43.*travel)+.09*travel+.0004*grit;
        float cut=(1.-smoothstep(.0002,.00092,abs(drag-.009)))*max(0.,.57+.69*grit);
        float scuff=reach*closeUp*cut;
        stain*=(1.-.19*rim+.035*grit);
        stain+=vec3(.104,.103,.082)*scuff;
        rough+=.11*rim+.12*scuff+.022*grit;
      }
      // Fine mineral deposits collect below the fork and along the
      // bead of each mudguard. Keep the crowns and head tube clean.
      float radius=length(vec2(p.y-.35,min(abs(p.z),abs(p.z-1.14))));
      float bead=smoothstep(.019,.032,x)*(1.-smoothstep(.033,.051,x))*
        (1.-smoothstep(.006,.018,abs(radius-.357)));
      float film=(1.-smoothstep(.24,.512,p.y+.018*grit))*(.047+.091*bead);
      float drip=clamp(.33+grit,0.,1.)*smoothstep(.028,.078,x);
      float deposit=(film+.057*bead)*(.83+.71*grit+drip);
      // On the trailing third of the pressed guards, runoff reaches
      // the rolled edges and two flap screws before drying. U follows
      // the arc of the guard, including when the fork is steered.
      if(guard){
        float end=(244.-1024.*vMapUv.x)/232.*(joint==11?1.08:1.29);
        float splash=1.-smoothstep(.025,.29,end+.059*grit);
        float seat=length(vec2(x-.019,end-.0066));
        float seam=1.-smoothstep(.003,.015,seat+.002*grit);
        float tip=1.-smoothstep(.001,.009,end+.002*grit);
        deposit+=.11*tip;
        stain*=1.-.36*seam;
        rough+=.12*splash+.14*seam;
      }
      stain=mix(stain,vec3(.226,.159,.104),deposit);
      if(guard)mudguardWear(p,vMapUv.x,grit,stain,rough);
      rough+=.46*deposit;
      metal*=1.-deposit;
      // Oil thrown off the return run lands on the drive-side stay.
      // The two stays nearest the sprocket get tacky at the dropout,
      // where the washer shelters a narrow ring of compacted road dust.
      if(joint==0&&p.x>.02&&p.z>.734&&p.y<.455){
        float axle=length(p.yz-vec2(.35,1.14));
        float seat=1.-smoothstep(.018,.065,axle+.011*grit);
        float line=abs(p.x-${DRIVE_LINE}+.005*grit);
        float spray=(1.-smoothstep(.009,.031,line))*
          (1.-smoothstep(.013,.096,abs(p.y-.329)))*smoothstep(.785,1.055,p.z);
        float oil=clamp(.19+1.81*grit,.0,1.)*(.58+.41*uServiceAge);
        float residue=clamp(.72*seat+spray*(.16+.72*oil),0.,.89);
        stain=mix(stain,vec3(.023,.014,.008),residue);
        rough+=.17*residue-.24*oil*spray;
        metal*=1.-.64*residue;
      }
    }else if(tile==2&&p.y<.222&&x<.027&&
        ((joint==11&&p.z>.26)||(joint==0&&p.z>1.44))){
      // Splash flaps flex clear at the top, but retain a dusty tide
      // along the lower edge. These are distinct from the tyre rubber.
      float height=p.y-(joint==11?.093:.142);
      float tide=1.-smoothstep(.003,.047,height+.013*grit);
      float silt=(.052+.27*tide+.085*smoothstep(.019,.026,x))*(1.+.94*grit);
      stain=mix(stain,vec3(.181,.126,.085),silt);
      rough+=.106+.065*grit;
    }else if(tile==3){
      float polish=0.;
      if(joint==8&&vWorkshop.w>8.1){
        // Matched polished hollows on the suspended hide, plus chafe
        // on the nose where the rider steps across the frame.
        vec2 pad=(vec2(x,p.z)-vec2(.052,.887))/vec2(.046,.064);
        pad.x-=.26*pad.y;
        float seat=1.-smoothstep(.03,1.52,dot(pad,pad)+.13*grit);
        float nose=(1.-smoothstep(.767,.85,p.z))*smoothstep(.005,.021,x);
        // The thigh crosses the skirt ahead of the pressure hollows.
        // Leave the central ridge and rear fringe more porous.
        vec2 cut=(1024.*vMapUv-780.)/232.;
        float side=abs(cut.x-.5);
        float skirt=smoothstep(.17,.36,side);
        float sweep=skirt*(1.-smoothstep(.016,.075,abs(p.z-.813+.007*grit)));
        polish=max(seat*.92,max(nose*.73,sweep*.71));
        float rolled=smoothstep(.36,.5,side);
        // A folded edge takes wax differently from the face.
        stain*=1.+.088*rolled+.165*grit;
        rough+=.075*rolled;
        // A narrow compression line follows the return of the hide.
        // Wax darkens the fold, while the high lip rubs lighter and
        // smoother where the rider's thigh passes over the saddle.
        vec2 border=min(cut,1.-cut);
        float margin=min(border.x*.092,border.y*(.26-.1*rolled));
        float crease=1.-smoothstep(.00065,.0032,abs(margin-.0056+.00052*grit));
        float glaze=1.-smoothstep(.0009,.005,margin+.00084*grit);
        float rub=glaze*(.38+.56*grit+.34*rolled+.74*sweep);
        stain*=1.-vec3(.44,.56,.62)*crease+vec3(.32,.54,.72)*rub;
        rough+=.15*crease-.13*rub;
        // Wax collects at the edge of each flush brass stud.
        vec2 h=vec2(x,p.z);
        float ring=min(min(distance(h,vec2(.014,.7382)),distance(h,vec2(.0907,.8875))),
          min(distance(h,vec2(.0863,.9311)),distance(h,vec2(.0534,.9540))));
        float seal=1.-smoothstep(.0039,.0102,ring+.0007*grit);
        float rim=1.-smoothstep(.0005,.0024,abs(ring-.0084));
        stain*=1.-.59*seal+.083*rim;
        rough+=.077*seal-.077*rim;
        // A shallow, stretched crease runs out of the rear stud at
        // an angle to the grain. Fade the minute channels in the distance.
        float wrinkle=abs(x-.087+(.931-p.z)*.68+.00052*grit);
        float pull=(1.-smoothstep(.0003,.0024,wrinkle))*
          (1.-smoothstep(.007,.029,ring))*smoothstep(.008,.014,ring);
        stain*=1.-.31*pull;
        rough+=.14*pull;
      }else if(p.y>1.04){
        // Measure along each swept grip. The heel of the palm polishes
        // the upper leather, leaving the underside and both ends dull.
        vec3 grip=vec3(x,p.yz)-vec3(.218,1.083,.223);
        const vec3 axis=vec3(.089,.020,.099);
        float along=dot(grip,axis)/dot(axis,axis);
        float palm=1.-smoothstep(.065,.408,abs(along-.514+.026*grit));
        float crown=grip.y-axis.y*along;
        polish=palm*(.36+.64*smoothstep(-.012,.009,crown));
        // A little hand oil collects on each side of the ten raised
        // washers. Let the geometry take over at street distance.
        float jointGap=abs(fract((along-.1065)/.085+.5)-.5);
        float detail=1.-smoothstep(1.8,3.45,viewRange);
        float recess=(1.-smoothstep(.035,.21,jointGap))*step(along,.91)*detail;
        float lip=(1.-smoothstep(.04,.18,abs(jointGap-.19)))*detail;
        stain*=1.+grit*.175-.37*recess+.23*lip*polish;
        rough+=.09*recess;
      }else if(p.y>.96&&p.z<0.){
        // The folding basket bail takes less pressure than the grips.
        float hand=1.-smoothstep(.021,.063,x+.004*grit);
        polish=hand*(.59-.26*smoothstep(.989,1.001,p.y));
        float seam=abs(fract(p.x/.009+.5)-.5);
        stain*=1.+grit*.15-.34*(1.-smoothstep(.05,.24,seam))*hand;
      }
      polish*=.75+.25*uServiceAge;
      stain*=mix(vec3(1.),vec3(.39,.29,.22),polish);
      rough=mix(rough,.256,polish)+.068*grit;
      burnish=.55*polish;
    }else if(tile==4){
      bool cargo=p.z>.5;
      float width=cargo?.045:.061;
      float board=round(p.x/width);
      float edge=smoothstep(width*.36,width*.49,abs(p.x-board*width));
      float z=p.z-(cargo?1.203:-.092);
      float ends=smoothstep(.76,.996,abs(z)/(cargo?.2225:.1085));
      float top=smoothstep(0.,.002,p.y-(cargo?.760:.769));
      // Bleached board ends and worn outer edges.
      float grain=clamp(stain.r/max(.08,vColor.r)-.51,-.29,.29);
      float tone=.924+1.04*grain+.091*grit+.088*board+.136*edge;
      stain*=mix(vec3(1.,.87,.72),vec3(1.21,1.12,.97),ends)*tone;
      rough+=.099*ends+.066*grit;
      // The through-fasteners compress the fibres and the surrounding
      // end grain holds water. The two decks use different cross rails.
      float bore=length(vec2(p.x-board*width,abs(z)-(cargo?.174:.082)));
      float halo=top*(1.-smoothstep(.003,.012,bore+.0012*grit));
      stain*=1.-vec3(.4,.53,.61)*halo;
      rough+=.11*halo;
      // Shallow, interrupted sliding marks through the oiled finish.
      float path=cargo?p.x+.008-.096*z:p.x-.055+.29*z;
      float score=1.-smoothstep(.0003,.0017,abs(path+.00025*grit));
      score*=top*closeUp*(1.-ends)*max(0.,.5+.74*grit);
      stain*=1.+vec3(.22,.31,.42)*score;
      rough+=.14*score;
      if(cargo){
        // Exposed end grain, compressed wood beneath the cords and the
        // darker oiled fibres on the unbleached faces of the planks.
        cargoWear(p,grit,stain,rough);
        float pale=smoothstep(.48,.92,vColor.r);
        vec3 oil=mix(vec3(.86,.754,.638),vec3(.728,.559,.417),pale);
        // Water wicks farther along the open fibres than across them.
        // The centre board retains more oil under a strapped load.
        vec2 seep=vec2((p.x-board*width+.0014*grit)*2.64,abs(z)-.174);
        float wick=1.-smoothstep(.005,.027,length(seep)+.003*grit);
        float middle=(1.-abs(board))*top*(1.-ends);
        float soak=.21*middle+.39*wick;
        stain*=oil*(1.-vec3(.68,.91,1.08)*soak);
        stain*=1.+.92*grain+.073*grit+.16*edge-.13*ends;
        // A sliding load abrades the polish on the long faces, while
        // the narrow beam below each cord retains a glossier stripe.
        rough+=.153-.041*top+.076*grit+.067*middle+.148*wick;
        // Cases slide over the two outer edges from the rear.
        // Pale lifted fibres are bordered by compressed, oiled grain.
        float streak=abs(p.x+.008*z)-.061-.011*z+.0013*grit;
        float load=top*smoothstep(-.111,.047,z+.042*grit)*(1.-ends);
        load*=clamp(.92+1.6*grain+.22*grit,.28,1.14);
        float scuff=(1.-smoothstep(.0013,.0058,abs(streak)))*load;
        float rim=(1.-smoothstep(.001,.0069,abs(streak+.0066)))*load;
        stain*=1.+vec3(.41,.78,1.14)*scuff-vec3(.49,.6,.66)*rim;
        rough+=.21*scuff-.113*rim;
      }
    }else if(joint==8&&tile==6&&p.y<.938&&p.z>.89){
      // Nickel springs. At both ends the last fraction of a turn sits
      // in a dark thrust washer. The exposed middle sees the sky, the
      // inside of the helix primarily sees the adjacent turns.
      float endGap=min(p.y-.855,.932-p.y);
      float washer=1.-smoothstep(.003,.019,endGap+.001*grit);
      float r=length(vec2(x-.053,p.z-.923));
      float inside=1.-smoothstep(.016,.023,r);
      stain*=vec3(.81,.823,.85)*(1.-.44*washer-.23*inside+.11*grit);
      rough+=.088+.103*washer+.036*inside+.066*grit;
      metal-=.089*washer;
    }else if(tile==5&&p.x<-.087&&p.z>1.){
      // On the courier's pannier, the straps shelter narrow strips of
      // dark canvas. Folded corners lose wax and the base catches spray.
      float offset=abs(p.z-1.217);
      float cover=1.-smoothstep(.009,.021,abs(offset-.101)+.002*grit);
      float fade=smoothstep(.124,.16,offset+.007*grit);
      float spray=1.-smoothstep(.461,.535,p.y+.012*grit);
      stain*=1.+.115*grit+.18*fade-.26*cover;
      stain=mix(stain,vec3(.161,.104,.063),.24*spray);
      rough+=.073*fade-.065*cover;
    }else if(joint==2||joint==3){
      float r=length(p.yz-vec2(.35,joint==2?0.:1.14));
      // The tyre compound is shared with the passing fleet in rubber.js.
      if(tile==2&&r>.314&&r<.327){
        casingWear(r,grit,stain,rough);
      }else if(tile==1&&abs(p.x+(joint==2?.041:.055))<.002&&r>.064&&r<.081){
        // Disc pads sweep a bright track, leaving a dull unswept web.
        float swept=smoothstep(.066,.070,r)*(1.-smoothstep(.078,.080,r));
        stain*=.78+.31*swept;
        rough*=1.09-.37*swept;
        metal+=.09*swept;
      }else if(tile==1&&r>.284){
        float lip=smoothstep(.302,.311,r);
        stain=mix(stain*(.92+lip*.24),vec3(.136,.105,.081),(.036+.023*grit)*(1.-lip));
        rough*=.96-.41*lip+.11*grit;
        metal+=.107*lip;
        // A spoke bed traps dust. The polished lip takes short marks
        // from a lever starting opposite the valve on the outer face.
        float well=1.-smoothstep(.295,.306,r+.0017*grit);
        float rimDirt=well*clamp(.23+.62*grit+.12*uServiceAge,.03,.55);
        vec2 axis=joint==2?${leverAxis(false)}:${leverAxis(true)};
        float arc=length(p.yz-vec2(.35,joint==2?0.:1.14)-axis*.31);
        float nick=(1.-smoothstep(.013,.036,arc+.014*grit))*lip*smoothstep(.012,.014,p.x);
        stain=mix(stain,vec3(.056,.032,.016),rimDirt);
        stain*=1.-.39*nick+.145*grit;
        rough+=.12*rimDirt+.22*nick+.084*grit;
        metal*=1.-.42*rimDirt;
      }else if((tile==1||tile==6)&&r<.062){
        // Dark bearing seals collect dirt where they meet the axle.
        float flange=1.-smoothstep(.006,.022,abs(x-(joint==2?.031:.046)));
        float seat=flange*(1.-smoothstep(.029,.049,r));
        stain*=.96-.32*seat+.082*grit;
        rough+=.046*grit+.082*seat;
      }
    }else if((joint==6||joint==7)&&(tile==2||tile==7)){
      // The upper chevrons and blocks use rubber. The narrow lower
      // ribs use the felt swatch. Both follow the same pedal spindle,
      // with different initial crank angles for the two frame types.
      float reach=(p.y-.29)*p.x>0.?.17*sin(.68):.17*sin(2.32);
      float offset=abs(p.z-${BB[2]})-reach;
      float width=abs(abs(offset)-.032);
      float edge=smoothstep(.004,.0087,width+.0009*grit);
      float sole=1.-smoothstep(.009,.038,abs(x-.145+.18*offset+.0032*grit));
      float channel=1.-smoothstep(.008,.03,vColor.r);
      float polish=sole*(1.-edge)*(1.-channel);
      float dust=(.012+.102*edge+.18*(1.-sole))*(1.+.96*grit);
      stain=mix(stain*(1.-.59*polish),vec3(.162,.113,.078),dust)*(1.-.57*channel);
      rough+=.13-.346*polish+.068*grit+.085*channel;
    }else if(chainLink){
      // Roller oil is drawn into the annulus around each rivet.
      // Pin centres and the raised lips rub bright, while the narrow
      // contact faces stay dark. Work in each individual link's frame.
      float pin=length(vec2(p.y,min(abs(p.z),abs(p.z-${PITCH}))));
      float film=.68+.24*cos(float(joint)*2.837)+.079*sin(float(joint)*.46);
      float groove=1.-smoothstep(.00039,.00138,abs(pin-.00208));
      float roller=1.-smoothstep(.00233,.00331,x);
      float bright=smoothstep(.00408,.00446,x);
      float shoulder=smoothstep(.0026,.0039,abs(p.y))*(1.-roller);
      float lube=min(.96,film*(.52+.55*groove+.39*roller)*(1.-bright));
      stain*=mix(vec3(.75,.685,.586),vec3(1.),bright)*(1.-lube);
      // Outer chamfers touch the guides. Inside them the lubricant
      // traps fine grit pressed off the teeth into the groove.
      float trackWidth=1.-smoothstep(.00116,.00168,x);
      float contact=trackWidth*smoothstep(.00258,.00313,pin);
      float head=bright*(1.-smoothstep(.00117,.00186,pin));
      stain+=vec3(.078,.065,.054)*shoulder*(1.-groove);
      stain+=vec3(.188,.17,.136)*(head+.39*contact)*(1.51-.91*film);
      stain*=1.+.17*grit-.43*groove*(1.-bright);
      rough*=.89-.32*bright-.26*contact;
      rough+=.14*lube-.044*shoulder+.041*grit+.093*(film-.68);
      metal=max(0.,metal+.108-.39*lube+.10*contact);
      // The cheeks screen the sky from the rollers between them.
      // Preserve highlights along the outside lip and on each pin.
      float inside=1.-smoothstep(.00296,.00408,x);
      linkShelter=(.61*inside+.21*lube)*(1.-.42*contact);
    }else if(abs(vWorkshop.w-1.25)<.05){
      ${tubeWear}
    }else if(tile==1&&p.y>1.){
      // A sleeve polishes the exposed crown between each clamp and
      // the stem. Water and dust gather against the collars.
      float band=max(1.-smoothstep(.018,.046,x),smoothstep(.165,.202,x));
      stain*=1.-.23*band+.064*grit;
      rough*=.693+.29*band+.089*grit;
      if(joint==1&&p.y>1.034&&p.z<.212&&x>.036&&x<.20){
        // The old brake collar twisted as it was loosened. Only a few
        // high spots rubbed the grain, on opposite sides of each lip.
        vec2 strip=(vMapUv*1024.-vec2(268.,780.))/232.;
        float arc=sin(6.283185*strip.y+.8);
        float old=strip.x-(p.x<0.?.695:.719)+.0051*arc+.0011*grit;
        float soft=clamp(footprint.x,.0007,.019);
        float spot=sin(18.84956*strip.y+1.2)*sign(old);
        float rub=smoothstep(.43,.96,spot+.37*grit);
        rub*=1.-smoothstep(.0014,.0054+.53*soft,abs(abs(old)-.0184));
        float dull=1.-smoothstep(.008,.027+.55*soft,abs(old));
        float marks=closeUp*clamp(.51+.53*grit-.22*arc,0.,1.);
        rough+=marks*(.029*dull-.073*rub);
        stain*=1.+marks*(.126*rub-.043*dull);
        float grain=clamp((sampledDiffuseColor.r-.755)*4.,-.42,.42);
        stain*=1.+grain*.32*closeUp;
        rough+=.107*grain*closeUp;
      }
    }
    if(tile==1&&p.y<1.&&!chainLink){
      // The anodised rim and cranks still reflect through the oxide.
      // Lift only the darkened alloy, leaving the bare steel distinct.
      float dark=1.-smoothstep(.044,.21,stain.r);
      stain+=vec3(.063,.072,.075)*dark*(joint==8?.46:1.);
      rough*=1.-.2*dark;
      if(joint==0&&abs(x-.082)<.008&&abs(p.y-.749)<.008&&p.z>1.){
        // Sliding pannier hooks abrade the high shoulder of the rail.
        // A narrow dark witness remains beside the rear cord anchor.
        float mount=abs(abs(p.z-1.217)-.101);
        float hook=1.-smoothstep(.008,.043,mount+.006*grit);
        float grime=1.-smoothstep(.01,.03,abs(p.z-1.37)+.004*grit);
        float rub=smoothstep(.75,.755,p.y+.0018*grit)*smoothstep(.081,.087,x);
        rub*=smoothstep(.05,.37,grit+.31*hook)*(.31+.69*hook)*(1.-grime);
        stain=stain*(1.-.56*grime)+vec3(.183,.17,.13)*rub;
        rough+=.13*grime-.083*rub;
      }
    }
    float k=uWear*(1.-smoothstep(3.8,7.5,viewRange));
    burnish*=k;
    linkShelter*=k;
    diffuseColor.rgb=mix(diffuseColor.rgb,stain,k);
    roughnessFactor=mix(roughnessFactor,clamp(rough,.119,1.),k);
    metalnessFactor=mix(metalnessFactor,min(1.,metal),k);
  }
`;

// The varnish has its own narrower reflection lobe. Reuse the plaza
// probe and the current geometric horizon instead of a fixed edge tint.
const varnish=/*glsl*/`
  // A rear carrier stay can span a single sample. Resolve its broad
  // range of normals against a wider probe lobe than the frame tubes.
  float wireWidth=smoothstep(.11,.56,geometryRoughness);
  if(uWear>0.&&!chainLink&&(all(equal(finishTile,vec2(0.,3.)))||all(equal(finishTile,vec2(1.,3.))))){
    float ndv=clamp(dot(geometryViewDir,geometryNormal),0.,1.);
    float coat=.051+.949*pow(1.-ndv,5.);
    float share=uWear*(1.-smoothstep(3.8,7.5,length(vViewPosition)));
    vec3 image=sampleLane(place,wNor,ray,mix(.097,.58,wireWidth));
    image+=fittings.rgb-image*fittings.a;
    outgoingLight=mix(outgoingLight,image,coat*share*(1.-.58*wireWidth));
  }
`;

export function roadFinish(material,hasProbe){
  const wear={value:1},age={value:serviceAge[0]};
  const mirror=hasProbe?brassReflection(material):null;
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-patina-14-'+Number(hasProbe);
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uWear=wear;
    shader.uniforms.uServiceAge=age;
    const head='uniform float uWear;\ncentroid varying vec4 vWorkshop;\n';
    shader.vertexShader=head+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\n'+chart);
    if(mirror)Object.assign(shader.uniforms,mirror.uniforms);
    shader.fragmentShader=head+service+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          // Compression flattens the pores on polished leather.
          if(burnish>0.)normal=normalize(mix(normal,nonPerturbedNormal,burnish));
          if(abs(vWorkshop.w-1.25)<.05){
            // Replace part of the broad metal relief with the finer
            // longitudinal brushing, keeping the original curvature.
            normal=normalize(mix(normal,nonPerturbedNormal,.39*uWear)+tbn[0]*tubeSlope.x+tbn[1]*tubeSlope.y);
          }
        #endif
      `)
      .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectSpecular*=1.-linkShelter;')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+finish);
    if(hasProbe)shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_pars_begin>','#include <lights_pars_begin>\n'+closeBrass)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        vec2 cover=thumbShade(vWorkshop.xyz,uWorldToBars*wNor,uWorldToBars*uLocalKey);
        reflectedLight.indirectDiffuse*=1.-cover.x;
        reflectedLight.indirectSpecular*=1.-.47*cover.x;
        reflectedLight.directDiffuse*=1.-cover.y;
        reflectedLight.directSpecular*=1.-cover.y;
      `)
      .replace('#include <opaque_fragment>',varnish+'#include <opaque_fragment>');
    // At an MSAA silhouette the pixel centre can miss the tube. Sample
    // its normal inside the covered portion to avoid grazing-angle sparks.
    guardFinish(shader);
    cycleCentroids(shader);
  };
  let pickup;
  return function update(state,signal){
    age.value=serviceAge[state.index]??serviceAge[0];
    mirror?.update(state,signal);
    // Ease in inspection detail as a previously instanced bike rolls
    // out of a rack. Already claimed bicycles retain it on remount.
    pickup??=state.riding;
    if(pickup){
      wear.value=state.riding?smooth(0,.63,state.mountBlend??1):1;
      if(wear.value===1)pickup=false;
    }
  };
}
