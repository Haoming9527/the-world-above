"""Surface relief in millimetres along the circumference and wheel profile."""
from math import tau

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

from pots import STONEWARE, RED, profile_v
from source import HEART
from PIL import Image


def smooth(a,b,p):
    t = np.clip((p-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)


def mix(a,b,t):
    return a + (np.asarray(b)-a)*t[...,None]


class Throw:
    def __init__(self, size, profile, seed):
        self.w,self.h = size
        self.rng = np.random.default_rng(seed)
        self.u,self.v = np.meshgrid(np.linspace(0,1,self.w),np.linspace(0,1,self.h))
        arcs = profile_v(profile,0,len(profile)-1)
        radius = np.interp(self.v,arcs[::-1],np.asarray(profile)[::-1,0])
        length = np.linalg.norm(np.diff(profile,axis=0),axis=1).sum()
        self.dx = tau*radius/(self.w-1)
        self.dy = length/(self.h-1)

    def field(self, rows, columns):
        # Wrap the throw at the seam. A broad run in the glaze can start
        # near either edge of the UV chart and continue on the other side.
        p = self.rng.standard_normal((rows+6,columns))
        return map_coordinates(p,[3.+rows*self.v,columns*self.u],order=3,mode='grid-wrap')

    def finish(self, rgb, height, rough, minimum=.225):
        slope = np.gradient(height,self.dy,axis=0)
        wrap = np.pad(height[:,:-1],((0,0),(1,2)),mode='wrap')
        around = .5*(wrap[:,2:]-wrap[:,:-2])/self.dx
        gain = .5/np.sqrt(1.+around**2+slope**2)
        normal = np.stack((.5-around*gain,.5+slope*gain,np.clip(rough,minimum,.97)),axis=2)
        return np.clip(rgb/255.,0.,1.),np.ones_like(height),normal


def oatmeal(size):
    """Iron flecks in pale dipping slip above an unglazed, sandy foot."""
    k = Throw(size,STONEWARE,41039)
    angle,v = tau*k.u,k.v
    body = k.field(6,14)
    clay = k.field(24,71)
    bloom = k.field(66,232)
    grain = k.field(k.h,k.w)
    grog = k.field(138,440)
    runs = k.field(4,122)
    slip = k.field(28,22)
    brush = k.field(151,12)
    # A tilted dip and a handful of heavier flows. The leading edge has
    # more thickness than the film above it, where wet slip ran downward.
    boundary = .666+.053*np.sin(angle-.89)+.012*np.sin(3*angle+.65)
    boundary += .010*k.field(1,19)+.0042*k.field(2,68)+.0012*bloom
    for u,reach,width in ((.081,.069,.014),(.297,.026,.006),(.454,.053,.013),
                          (.552,.096,.010),(.560,.018,.004),(.917,.046,.012)):
        r = np.cos(angle-tau*u)
        boundary += reach*np.exp((r-1.)/(tau*width)**2)
    d = (boundary-v)*503
    dipped = smooth(-1.6,1.2,d)
    bead = np.exp(-((d-2.)/3.2)**2)
    drained = np.exp(-((d-10.)/7.)**2)
    # The glaze thins on the raised crest. A little raw clay shows through
    # the ring left by the potter's finger just below the rolled lip.
    arc = v+.0024*body+.0013*clay+.00085*bloom
    rim = np.exp(-((arc-.108)/.010)**2)
    shoulder = np.exp(-((arc-.184)/.011)**2)
    grooves = np.exp(-((arc-.228)/.0048)**2)+.46*np.exp(-((arc-.243)/.0044)**2)
    throwing = np.sin((29.8*v+1.35*v*v+.035*slip+.018*clay)*tau)
    throwing *= .45+.36*slip+.23*body
    # Short finger impressions around the shoulder. Each swells along
    # the lower edge where the potter stopped pulling through the slip.
    strokes = np.mod(49.*k.u+.28*k.field(1,12)+.068*body+1.42*(v-.24),1.)-.5
    drag = ((v-.251+.006*body+.0025*clay)/.039)**2
    scallop = np.sqrt(drag+(strokes/.47)**2)
    tooth = np.exp(-((scallop-.86)/.16)**2)
    turn = smooth(.224,.275,v)
    edge = tooth*(.17+.81*turn)
    hollow = 1.-smooth(.06,1.,scallop)
    # Clustered iron inclusions fire through the coating. Only a subset of
    # the larger inclusions open a pit. Others bleed a warmer narrow halo.
    iron = np.maximum(smooth(1.76,2.43,1.05*grog+.22*bloom+.20*clay+.23*grain),
                      .96*smooth(1.84,2.72,grain+.16*body))
    halo = gaussian_filter(iron,(.78,1.66),mode='wrap')
    pit = np.maximum(0.,iron+.23*grog-1.12)
    breakage = smooth(.39,.88,.72*rim+.18*grooves+.65*edge+.097*clay+.14*bloom+.13*grain+.10*body)
    glaze = dipped*(1.-breakage)
    stone = np.array([169.,129.,103.])*(1.+.08*body+.045*clay+.047*bloom+.045*grain+.04*brush)[...,None]
    pale = np.array([223.,218.,209.])*(1.+.033*body+.018*clay+.012*bloom+.016*grain+
                                        .024*brush+.019*runs+.025*slip+.018*throwing)[...,None]
    pale += (bead-.6*drained-.78*rim+.51*shoulder-.69*grooves+.52*hollow-.51*edge)[...,None]*[20.,24.,22.]
    rgb = mix(stone,pale,glaze)
    rgb = mix(rgb,[122.,71.,36.],np.clip(1.56*halo,0.,.75))
    rgb = mix(rgb,[67.,39.,22.],iron)
    height = .36*body+.19*clay+.044*bloom+.125*throwing+.072*brush
    height += .11*runs+.053*grain+.07*grog-.37*pit
    height += .65*dipped+.55*bead-.12*drained-.53*grooves-.087*breakage
    height += .78*edge-.96*hollow
    # The glassy film can return a narrow reflection of the room. The
    # unglazed foot and the fired inclusions remain much rougher.
    rough = .779+glaze*(-.644+.016*body+.014*clay+.013*runs)+.021*grain+.19*iron-.038*bead
    return k.finish(rgb,height,rough,minimum=.11)


def terracotta(scans, size):
    """Keep the scanned scroll on the collar and add local evaporative stains."""
    k = Throw(size,RED,518)
    u,v = k.u,k.v
    arc = profile_v(RED,0,len(RED)-1)
    # The original exterior and lip islands have opposite orientations.
    # In both, U follows the profile and V follows the circumference.
    lower = v>=arc[14]
    side = np.clip((v-arc[14])/(arc[2]-arc[14]),0,1)
    lip = np.clip((arc[14]-v)/(arc[14]-arc[-2]),0,1)
    a = np.where(lower,.00249+.24257*side,.51075+.09325*lip)
    b = np.where(lower,.998-.992*u,.002+.994*u)

    def chart(name):
        im = scans.image(HEART,'pot_'+name).convert('RGB')
        src = np.asarray(im.resize((1536,k.w),Image.Resampling.LANCZOS))
        return np.stack([map_coordinates(channel,[b*(k.w-1),a*1535],order=1)
                         for channel in src.transpose(2,0,1)],axis=2).astype(float)

    base = chart('diff')
    n = (chart('nor_gl')-127.5)/255.
    ar = chart('arm')[:,:,1]/255.
    iron = k.field(9,21)
    mineral = k.field(24,72)
    fleck = k.field(110,284)
    wheel = k.field(126,9)
    runs = k.field(6,60)
    grain = k.field(k.h,k.w)
    crust = k.field(88,232)
    # Water escapes through the porous body. The strongest tide mark is
    # uneven, tending to persist in sheltered areas near the base.
    spray = k.field(3,11)
    tide = v-.701-.081*np.cos(tau*u+.44)-.058*spray-.021*iron-.010*runs-.008*mineral-.006*fleck
    belt = np.exp(-(tide/.016)**2)
    damp = smooth(-.13,.16,tide+.045*wheel)
    rim = np.exp(-((v-.136+.002*fleck)/.019)**2)
    shoulder = np.exp(-((v-.283)/.025)**2)
    lip_stain = np.exp(-((v-.105+.006*runs)/.007)**2)
    porous = smooth(.0,1.16,.54*mineral+.67*crust+.36*grain+.26*runs+.32*wheel)
    patch = smooth(-.16,1.05,.59*spray+.51*iron+.21*runs+.27*mineral)
    salts = porous*(.142+.57*damp+.48*belt+.19*shoulder)*(.37+.91*patch)
    salts += .49*belt*smooth(-.29,1.26,.37+mineral+.68*crust+.17*grain)
    salts += .46*lip_stain+.20*rim+.064*shoulder
    salts = np.clip(salts,0.,.91)
    band = np.exp(-((v-.321+.0016*fleck)/.0047)**2)
    band += .57*np.exp(-((v-.340+.0011*fleck)/.0037)**2)
    relief = np.cos(tau*(15*v+1.8*v*v+.011*runs+.002*fleck+.088*spray))
    stain = .108*damp+.078*band+.023*relief-.033*wheel-.051*iron-.042*spray
    rgb = (base-[173.,110.,74.])*(1.16+1.24*shoulder[...,None])+[185.,118.,85.]
    rgb *= (1-stain+.036*mineral+.027*grain+.062*rim)[...,None]
    rgb = mix(rgb,[229.,212.,182.],salts)
    height = .19*mineral+.056*fleck+.094*wheel+.051*grain+.26*relief-.55*band+.21*salts
    roughness = ar-.052+.026*iron+.079*damp+.15*salts-.34*rim+.029*grain
    rgb,alpha,nr = k.finish(rgb,height,roughness)
    nr[:,:,:2] += np.stack((n[:,:,1],-n[:,:,0]),axis=2)*np.where(lower,1.36,-1.36)[...,None]
    return rgb,alpha,nr
