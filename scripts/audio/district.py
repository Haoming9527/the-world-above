"""Swift House, Quay Works and the river walk. Uses only the project's CC0 library."""
from pathlib import Path
import json
import subprocess

import numpy as np
from scipy import ndimage, signal

from commute import impact, noise, put, time
from resonator import salvage
from dsp import Bank, SR, band, cut, fade, to_samples, unit


def phase(hz):
    return np.cumsum(hz) * (2*np.pi/SR)


def change(random, timeline, hz):
    """Aperiodic fluctuations, normalized to roughly unit RMS."""
    knots = np.arange(0, timeline[-1]+2/hz, 1/hz)
    return np.interp(timeline, knots, random.normal(0, 1.12, size=len(knots)))


def swift(random, fast):
    """A call at the roof vent. Model the two trill rhythms of Apus apus."""
    vowel = .345 if fast else .388
    t = time(vowel)
    p = t/vowel
    path = np.interp(p,[0,.054,.16,.31,.63,.85,1],
                     [1540,1880,2340,2670,2610,2540,2410])
    path *= 1.038 if fast else .956
    fundamental = phase(path + change(random,t,260)*32 + change(random,t,70)*51)
    rough = phase(214 + change(random,t,43)*16)
    onset = np.interp(p,[.0,.09,.24,.46,1],[.025,.28,.99,.835,.65])
    # Broadband breath and the two vibrating components share one envelope.
    air = noise(random,vowel,2250,7650)
    y = (.58*np.sin(fundamental) + np.sin(2*fundamental+.7) +
         .10*np.sin(3*fundamental) + .22*air)
    y *= (.697 + .3*np.sin(rough)) * onset * (1+.13*change(random,t,90))
    out = np.zeros(to_samples(.687))
    put(out,.019,fade(y,.03,.02))
    at = vowel+.027
    count = 9 if fast else 6
    for i in range(count):
        seconds = random.uniform(.0086,.0124) if fast else random.uniform(.0113,.0161)
        t = time(seconds)
        f = (2390-497*i/count) * (1.012 if fast else .94)
        q = phase(f + 88-change(random,t,291)*35-227*(t/seconds))
        v = .6*np.sin(q)+np.sin(2*q+.8)+.21*noise(random,seconds,2740,6380)
        put(out,at,fade(v,.0019,.0027),.39*(1-i/count)**.53)
        at += seconds + (random.uniform(.0042,.007) if fast else random.uniform(.01,.013))
    # Early returns from the side of the high vent break up the direct call.
    y = out.copy()
    for gap,amplitude in [(.0143,.212),(.0237,-.194),(.044,.126),(.061,.101)]:
        put(y,gap,out[:-to_samples(gap)],amplitude)
    return band(y,1750,7680)


def pollinator(random, variant):
    """Brief flights through blossom with a pause as the insect alights."""
    length = 1.824 if variant else 1.417
    t = time(length)
    u = t/length
    base = 225 if variant else 203
    profile = np.interp(u, [0,.1,.24,.29,.48,.65,.82,1],
                        [-6,3,0,-9,5,1,-2,-12])
    p = phase(base + profile + 2.71*change(random,t,37) + change(random,t,157))
    sound = noise(random,length,250,1900)*.17
    # Rotational and stroke reversal components, unequal on the two strokes.
    for k, level in enumerate([.87,.79,.47,.468,.34,.253,.148,.115,.047],1):
        angle = change(random,t,8) * (.361+.036*k)
        sound += level*np.sin(k*p+angle) * (1+.178*change(random,t,29))
    envelope = np.interp(u,[0,.098,.213,.294,.512,.61,.676,.821,1],
                         [0,.215,.736,.532,.739,1,.482,.344,0])
    if variant:
        envelope *= np.interp(u,[.39,.442,.485,.549],[1,0,0,1])
    return band(sound*envelope,128,3200)


def remove_calls(x):
    """Suppress tonal bird calls so the tree is still usable after dark."""
    freq,_,stft = signal.stft(x,fs=SR,nperseg=1536,noverlap=1280)
    energy = np.abs(stft)
    floor = np.median(energy,axis=1)[:,None]
    ratio = ndimage.gaussian_filter((energy+1.e-9)/(floor+1.e-9),(2.3,2.9))
    keep = 1/np.maximum(1,ratio/1.48)
    keep[freq<980] = 1
    _,y = signal.istft(stft*keep,fs=SR,nperseg=1536,noverlap=1280)
    return y[:len(x)]


def vegetation(bank,src,random):
    # A second canopy recording. Filter the very low wind rumble separately
    # to allow the mic to pass between the high crown and the undergrowth.
    length = 17.67
    t = time(length)
    wind = remove_calls(cut(src['0904'],113.65,length))
    soft = unit(band(wind,101,890))
    leaves = unit(band(wind,970,11020))
    high = unit(band(remove_calls(cut(src['0904'],66.61,length)),4450,12300))
    swell = .85+.126*np.sin(t*2.29)+.092*change(random,t,2.4)
    bank.add('canopy',soft+.657*leaves+.276*high*swell,overlap=2.437)
    for i in range(2):
        bank.add(f'bee{i}',pollinator(random,i),attack=.068,release=.107)
        bank.add(f'swift{i}',swift(random,i),attack=.011,release=.053)


def wind(bank,random):
    # Cross-flow on 44 mm stays. At modest wind speeds the main shedding
    # frequency is close to the lower hearing limit. Leave it as modulation
    # of the turbulent wake with only weak higher modes of the structure.
    length = 13.79
    t = time(length)
    velocity = 3.48 + .43*np.sin(t*1.26) + .16*change(random,t,2)
    eddies = phase(.20*velocity/.044)
    wind = noise(random,length,73,394)+.442*noise(random,length,342,1630)
    wind += .28*noise(random,length,1460,6770)
    wind *= 1+.078*np.sin(eddies)+.037*np.sin(eddies*2.017)
    for i,weight in [(3,.073),(4,.087),(5,.048)]:
        wind += weight*np.cos(i*eddies + .59*change(random,t,5))
    # Briefly accentuate the fine handrail hardware in each passing gust.
    for lo,hi in [(174,199),(264,286),(541,571)]:
        flutter = noise(random,length,lo,hi)
        flutter *= np.maximum(.01, .237+.182*change(random,t,1.09))
        wind += flutter
    bank.add('stays',wind*velocity**1.37,overlap=1.385)

    # Subtle dry bearing and cup noise. Rotation rate and the three small
    # pressure pulses per turn are driven by the animation at playback.
    length = 3.79
    y = .61*noise(random,length,352,1871)+.497*noise(random,length,1196,3978)
    y += 1.06*noise(random,length,273,316)+.94*noise(random,length,684,717)
    for at in (.231,.593,.699,1.062,1.209,1.786,2.188,2.414,3.186):
        put(y,at,impact(random,.082,671,[(1,.5,.014),(1.54,.39,.007)]),2.61)
    bank.add('cups',y,overlap=.54)


def flowers(bank,src,random):
    # Large paper and tissue have different weights. The spring opens the
    # secateurs more slowly than the cutting edge hits the anvil.
    paper = unit(band(cut(src['1250'],1.901,1.614,rate=.872),260,8700))
    bank.add('wrap',paper,attack=.148,release=.351)
    length = 2.123
    trim = .39*unit(band(cut(src['1250'],4.296,length),363,7860))
    blade = [(1,.89,.009),(1.644,.77,.007),(3.218,.526,.008)]
    for at,level in [(.122,1),(.575,.77),(1.389,.924)]:
        draw = noise(random,.106,1680,8380) * np.linspace(.04,.88,to_samples(.106))
        put(trim,at,fade(draw,.034,.006),level)
        put(trim,at+.100,unit(impact(random,.151,1053,blade,.76)),1.1*level)
        put(trim,at+.217,unit(impact(random,.175,720,blade,.51)),.39*level)
    bank.add('shears',trim,attack=.017,release=.176)

    # Awning crank. The pawl clicks in rhythm with the turning ratchet.
    length = 1.335
    t = time(length)
    speed = 4*(t/length)*(1-t/length)
    bearing = unit(band(cut(src['0336'],.764,length),155,1240))
    p = phase(226+208*speed+51*np.sin(10.63*t)+7*change(random,t,42))
    grab = .12 + .65*np.maximum(0,np.cos(13*t+1.771))**2
    shaft = (.41*bearing + (.894*np.sin(p)+.38*np.sin(2.03*p))*grab)*speed
    cloth = unit(band(cut(src['1250'],7.168,1.091,rate=.763),875,5780))
    cloth /= .57 + np.sqrt(ndimage.uniform_filter1d(cloth**2,to_samples(.059)))
    put(shaft,.191,fade(cloth,.212,.156),.61)
    spin = np.cumsum(speed*15/SR)
    for k in range(1,int(spin[-1])+1):
        at = np.searchsorted(spin,k)/SR
        click = impact(random,.082,355,[(1,.85,.015),(2.209,.431,.013),
                                         (3.173,.36,.008)],.23)
        put(shaft,at,click[:len(shaft)-to_samples(at)],random.uniform(.91,1.446))
    bank.add('flowerRoll',shaft,attack=.048,release=.062)
    latch = .27*unit(band(cut(src['1516'],6.676,.419),132,3307))
    for at,gain,pitch in [(.067,1,217),(.11,.42,274),(.179,.21,529)]:
        put(latch,at,unit(impact(random,.219,pitch,[(1,.94,.025),(1.681,.67,.013),
                        (3.146,.39,.017),(5.343,.237,.012)])),gain)
    bank.add('flowerLatch',latch,attack=.037,release=.073)


def gate(bank,src,random):
    # Twin cedar leaves, 2.312 m of travel on 51 mm rollers. The
    # reference recording moves at 1 m/s. The app applies the speed
    # profile of each visible leaf, including safety reversals.
    length = 3.892
    t = time(length)
    angle = t/.051
    texture = unit(band(cut(src['0336'],.386,length,rate=.436),86,819))
    y = .459*texture + noise(random,length,112,693)
    y += .311*noise(random,length,1174,4216)
    y *= (1+.117*np.cos(angle)+.083*np.sin(angle*1.018+1))
    p = phase(153+1.37*change(random,t,9))
    y += .388*np.sin(p)+.264*np.sin(2*p)+.077*np.sin(5*p)
    for rev in range(12):
        at = np.searchsorted(angle,2*np.pi*rev+1.311)/SR
        tap = impact(random,.137,179,[(1,.91,.036),(1.763,.579,.017),
                                      (3.255,.38,.009)],.19)
        put(y,at,unit(tap),.483)
    bank.add('cedar',y,overlap=.779)


def machinery(bank,src,random):
    length = 7.536
    t = time(length)
    rotor = phase(48.75+.096*change(random,t,.68)+.03*np.sin(.784*t))
    load = unit(band(cut(src['1232'],5.128,length),61,1737))
    cavitate = noise(random,length,416,2100)
    pump = load*(1+.063*np.sin(rotor*4))+.231*cavitate
    pump += .33*np.sin(rotor)+.52*np.sin(2*rotor)+.218*np.cos(4*rotor)
    bank.add('pump',pump,overlap=.817)

    # Brass-clad steel striking the rubber pad through a glass front.
    # Most energy transmitted out of the low-pressure case travels through
    # its bedplate. No fictitious whistling on the way down.
    drop = np.zeros(to_samples(5.169))
    brass = [(1,.81,.057),(1.791,.45,.029),(2.647,.39,.047),
             (5.033,.23,.043),(8.752,.176,.026)]
    for at,gain,freq in [(.013,.836,108),(.026,.341,341),(.077,.122,221)]:
        pulse = unit(impact(random,.617,freq,brass,.453))
        put(drop,at,fade(pulse,.004,.279),gain)
    for (at,hz) in [(.014,481),(.03,1026),(.047,331)]:
        thud = noise(random,.289,97,hz)*np.exp(-time(.289)/.039)
        put(drop,at,unit(fade(thud,.004,.074)),.759)
    for begin,end,gain in [(.734,3.24,.471),(3.324,4.91,.291)]:
        # Derivative of the smooth cubic lift used by the actual mechanism.
        t = time(end-begin)
        u = t/(end-begin)
        speed = 6*3.8*u*(1-u)/(end-begin)
        p = phase(94+82*speed+1.1*change(random,t,11))
        drive = noise(random,end-begin,119,1976)+.34*noise(random,end-begin,517,612)
        drive += .656*np.sin(p)+.329*np.sin(2*p)+.217*np.sin(3*p+.32*np.sin(27*t))
        put(drop,begin,drive*np.sqrt(speed/2.274),gain)
    put(drop,4.924,unit(impact(random,.223,215,brass,.325)),.217)
    bank.add('dropHit',band(drop,81,3140),release=.097)

    # Fine escapement. Opposite pallet faces tick with unequal resonances.
    for i,pitch in enumerate((832,1041)):
        tick = np.zeros(to_samples(.237))
        for at,gain in [(.006,1),(.031,.272)]:
            pulse = impact(random,.187,pitch,[(1,.63,.017),(2.287,.8,.019),
                           (4.319,.24,.011)],.273)
            put(tick,at,pulse,gain)
        bank.add(f'escapement{i}',tick)


def water(bank,src,random):
    # Bubble entrainment at the two returns. At one atmosphere a 1 mm
    # spherical air bubble rings close to 3.28 kHz in still water.
    length = 10.893
    t = time(length)
    jet = unit(band(cut(src['2754'],95.63,length),367,7630))
    body = unit(band(cut(src['1445'],91.413,length,rate=.914),172,1052))
    spray = .716*jet + .48*body
    for _ in range(1270):
        at = random.uniform(0,length-.047)
        radius = random.uniform(.53,3.3)
        freq = 3279/radius
        q = time(.045)
        plink = np.sin(2*np.pi*freq*(q+1.293*q*q))*np.exp(-q/(.0032*radius))
        put(spray,at,fade(plink,.0005,.017),random.uniform(.3,2.25))
    bank.add('rill',spray,overlap=1.132)

    # Rise and fall of the floating pier against the guide sleeves.
    length = 1.828
    t = time(length)
    brace = unit(band(cut(src['1712'],34.105,length,rate=.805),96,1570))
    p = phase(157+59*np.sin(4.085*t)+9*change(random,t,26))
    slide = .52*np.sin(p)+.12*np.cos(1.992*p)
    slide += .77*noise(random,length,192,715)
    slide *= .68+.22*np.sin(103*t+.7*np.sin(31*t))
    sound = .3*brace + slide*np.maximum(0,np.sin(t*5.993-.74))**.628
    for at,level in [(.215,.37),(.737,.617),(.893,.318),(1.521,.49)]:
        put(sound,at,unit(impact(random,.28,87,[(1,.9,.041),(1.89,.65,.02),
                           (3.277,.41,.017)])),level)
    bank.add('sleeve',sound,attack=.112,release=.233)


def mason(bank,random):
    # Red mason bee on Snyder 47. The mean peak of the second partial
    # exceeds that of the fundamental. Use a little turbulent broadband
    # energy above the first three spectral peaks. The visible wings
    # drive onset, pressure and stop independently of this loop.
    length = 3.769
    t = time(length)
    speed = 186.73+3.45*change(random,t,12)+2.71*change(random,t,38)
    p = phase(speed)
    wake = noise(random,length,538,2790)
    wing = .24*wake+.123*noise(random,length,227,770)
    for i,weight in enumerate([.42,1,.501,.252,.193,.12,.068,.053,.034,.018],1):
        wobble = (.233+.05*i)*change(random,t,36)
        strength = 1+.142*change(random,t,33)+.097*change(random,t,61)
        wing += weight*strength*np.sin(i*p+.43*i+wobble)
    wing *= 1+.119*change(random,t,11)
    bank.add('mason',band(wing,124,3660),overlap=.437)


def wash(bank,src,random):
    # Turbulent discharge of the larger branch. Splash level follows the
    # real bypass cross section at runtime. Keep this independent of waves
    # on the surface of the navigable river.
    length = 7.861
    t = time(length)
    stream = unit(band(cut(src['2754'],197.324,length,rate=.717),169,5360))
    spatter = unit(band(cut(src['1019'],36.68,length),898,5030))
    weight = .95+.043*np.sin(.794*t)+.048*change(random,t,3.1)
    pool = noise(random,length,195,661)*.45
    bank.add('bypass',weight*(stream+.39*spatter)+pool,overlap=.631)


def civic(bank,src):
    # Render the delayed impact from the same nozzle and rotating-frame
    # trajectory that drive the visible stream, at nominal rim elevation.
    code = """
import {jetPath} from './src/civic/flow.js'
import {civicTap} from './src/civic/fountain.js'
console.log(JSON.stringify([civicTap.duration,jetPath({s:0,h:0,z:0}).flight]))
"""
    length,fall = json.loads(subprocess.check_output(['node','--input-type=module','-e',code],
                                                    cwd=Path(__file__).resolve().parents[2]))
    random = np.random.default_rng(600419)
    opening,shut = .074,length-.284
    duration = shut-opening
    # Give the last droplet room to ring past the end of the cycle.
    sound = np.zeros(to_samples(max(length,shut+fall+.096)))
    spring = [(1,.92,.019),(1.87,.57,.013),(3.249,.42,.011),(6.47,.27,.008)]
    for at,level,freq in [(.028,.362,713),(.073,.712,543),(shut-.038,.578,519),
                          (shut+.026,.217,726)]:
        put(sound,at,unit(impact(random,.158,freq,spring,.371)),level)
    neck = noise(random,duration,2219,9080)
    put(sound,opening,fade(neck,.039,.046),.177)
    grille = unit(band(cut(src['0652'],8.73,duration,rate=1.031),390,8780))
    splash = unit(band(cut(src['2754'],151.53,duration),764,10480))
    cast = noise(random,duration,494,531)+.45*noise(random,duration,934,1013)
    jet = .739*grille+.512*splash+.205*cast
    put(sound,opening+fall,fade(jet,.027,.054))
    for i in range(147):
        q = time(.054)
        at = random.uniform(opening+fall,shut+fall+.032)
        f = random.uniform(1140,3870)
        ring = np.sin(2*np.pi*f*(q+1.72*q*q))*np.exp(-q/.0054)
        put(sound,at,fade(ring,.00071,.029),random.uniform(.64,2.4))
    for at,level in [(shut+fall-.011,1),(shut+fall+.027,.73),(shut+fall+.056,.47)]:
        put(sound,at,impact(random,.039,736,[(1,.91,.005),(1.81,.53,.007)],.971),level)
    bank.add('fountain',sound[:to_samples(length)],attack=.012,release=.012)
    bank.markers['fountain'] = dict(valve=to_samples(opening), grille=to_samples(opening+fall))


def district(src):
    bank = Bank('district',bitrate=80)
    random = np.random.default_rng(6435303)
    vegetation(bank,src,random)
    wind(bank,random)
    flowers(bank,src,random)
    gate(bank,src,random)
    machinery(bank,src,random)
    water(bank,src,random)
    mason(bank,random)
    wash(bank,src,random)
    salvage(bank)
    return bank
