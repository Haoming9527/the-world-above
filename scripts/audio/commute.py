"""Tamarind Quay, the tram and the Gannet. All inputs are in sources.json."""
import numpy as np
import scipy.signal as sig
from scipy.ndimage import uniform_filter1d

from dsp import Bank, SR, band, cut, fade, join, rms, to_samples, unit


def time(length):
    return np.arange(to_samples(length))/SR


def noise(random, seconds, low, high):
    return unit(band(random.standard_normal(to_samples(seconds)),low,high))


def put(track, at, sound, gain=1):
    begin = to_samples(at)
    track[begin:begin+len(sound)] += gain*sound


def impact(random, seconds, pitch, modes, rasp=.137):
    """Short excitation of a body with independently damped resonances."""
    t = time(seconds)
    y = rasp*noise(random,seconds,760,5700)*np.exp(-t/.007)
    for mode, level, decay in modes:
        p = 2*np.pi*pitch*mode*(t + .00012*(1-np.exp(-t/.011)))
        y += level*np.sin(p)*np.exp(-t/decay)
    return fade(y,.0009,.018)


def footsteps(bank,src,random):
    # Different landings from the indoor set. Deck boards respond in the
    # low midrange. A grating adds a second, much shorter heel/toe rattle.
    boards = [(1,.9,.072),(1.83,.65,.037),(3.22,.22,.021),(5.51,.135,.012)]
    plate = [(1,.82,.074),(1.62,.57,.053),(3.65,.46,.052),(6.73,.371,.04)]
    planks = [6.715,9.798,11.145,14.019,16.84,19.046,20.38]
    shoes = [.344,1.038,2.149,3.865,4.669,6.723,8.176]
    for i,(a,b) in enumerate(zip(planks,shoes)):
        board = unit(band(cut(src['1516'],a,.347),80,4250))
        body = unit(impact(random,.26,random.uniform(112,135),boards))
        put(board,.047,body,.67)
        bank.add('deck'+str(i),board,attack=.012,release=.071)
        step = unit(band(cut(src['0514'],b,.301),108,5270))
        metal = step.copy()
        for at,gain,f in [(.061,1.15,324),(.119,.42,494)]:
            put(metal,at,unit(impact(random,.172,f*random.uniform(.96,1.043),plate)),gain)
        bank.add('metal'+str(i),metal,attack=.008,release=.049)
        mat = unit(band(step,62,1242)) + .32*step
        put(mat,.049,body[:to_samples(.212)],.44)
        bank.add('rubber'+str(i),mat,attack=.013,release=.059)


def carriage(bank,src,random):
    # A cabin microphone follows the bogie. Remove the rising and falling
    # amplitude of a wayside tram pass before using its wheel texture.
    rolling = join(cut(src['0278'],2.52,4.9),cut(src['0278'],2.96,5.17,rate=.918),.612)
    power = uniform_filter1d(rolling**2,size=to_samples(.14))
    rolling /= np.sqrt(power+.12*rms(rolling)**2)
    rolling = np.tanh(rolling*.81)
    length = len(rolling)/SR
    body = noise(random,length,48,186)
    floor = unit(band(rolling,89,1530)) + .64*body + .236*noise(random,length,488,2380)
    bank.add('bogie',floor,overlap=.878)
    # Reflections in a narrow bore, heard through the body and windows.
    reflected = np.zeros(to_samples(5.205))
    for metres,gain in [(2.14,.52),(4.3,-.46),(7.16,.36),(12.2,.31),
                        (20.18,.24),(30.8,-.22),(43.4,.176)]:
        start = round(metres*SR/344.4)
        reflected += gain*floor[start:start+len(reflected)]
    bank.add('bore',unit(band(reflected,126,2730)) +
             .48*noise(random,5.205,265,1740),overlap=.8)
    # Traction motor and rotor sidebands. Playback rate follows actual
    # axle speed. Most of the steady running sound remains unpitched.
    seconds = 4.08
    t = time(seconds)
    p = 2*np.pi*169.9*t + .3*np.sin(9.5*t)
    stator = .325*np.sin(p)+.161*np.sin(p*1.984)+.112*np.sin(p*3)
    air = noise(random,seconds,110,920)
    shaft = unit(band(cut(src['1232'],3.33,seconds),81,731))
    bank.add('traction',stator+.63*shaft+.54*air,overlap=.569)
    joint = np.zeros(to_samples(.349))
    for at, gain in [(.008,1),(.079,.84)]:
        put(joint,at,impact(random,.251,108,[(1,.94,.047),(2.42,.48,.037),
                                            (4.23,.28,.024),(9.21,.082,.017)]),gain)
    bank.add('joint',joint,attack=.008,release=.04)

    # Local closing signal in the same key as the archive miniature.
    chime = noise(random,1.59,335,4360)*.012
    for at,pitch,accent in [(.089,587.33,.73),(.343,739.99,.67),(.615,493.88,.83)]:
        pulse = impact(random,.947,pitch,[(1,.85,.187),(1.002,.17,.155),
                                          (2.019,.246,.092),(3.052,.078,.058)],.033)
        put(chime,at,fade(pulse,.018,.14),accent)
    chime = np.tanh(.91*band(chime,286,4890))
    bank.add('intercom',chime,attack=.045,release=.127)


def harbor(bank,src,random):
    # A twin-hull ferry. Each screw excites the deck at slightly different
    # blade pass frequencies. Load and speed remain independent at runtime.
    length = 5.177
    t = time(length)
    prop = noise(random,length,48,235) + .282*noise(random,length,175,1390)
    for hz in (66.14,67.27):
        p = 2*np.pi*hz*t + .25*np.sin(.67*t)
        prop += .212*np.sin(p) + .128*np.sin(2*p+.07) + .043*np.sin(4*p)
    bank.add('screw',prop,overlap=.736)
    wash = unit(band(cut(src['1445'],127.355,10.71),188,8750))
    spray = unit(band(cut(src['2754'],31.4,10.71),491,6500))
    bank.add('bow',wash+.409*spray,overlap=1.16)
    for i,(at,rate) in enumerate([(158.84,.855),(197.33,1.136)]):
        wash = band(cut(src['1445'],at,1.23,rate=rate),110,6280)
        bank.add(f'slap{i}',wash,attack=.119,release=.538)

    # A rubber fender takes the berth load, followed by a quieter second
    # contact as the mooring strains and the building wave reaches the pier.
    length = 1.53
    dock = fade(unit(band(cut(src['1445'],58.3,length),94,4830)),.493,.485)*.49
    for at,level,pitch in [(.048,1.11,77),(.274,.354,113)]:
        strike = impact(random,.49,pitch,[(1,.94,.105),(2.23,.53,.047),
                         (3.49,.37,.045),(4.21,.16,.022)],.081)
        put(dock,at,unit(fade(strike,.013,.061)),level)
    catch = band(cut(src['1712'],34.637,.76,rate=.754),100,2030)
    put(dock,.015,unit(fade(catch,.039,.166)),.76)
    t = time(.621)
    creep = np.sin(2*np.pi*(191*t+41*t*t)+.16*np.sin(92*t))
    put(dock,.091,fade((.34*creep+noise(random,.621,195,683))*(1+.4*np.cos(88*t)),.125,.212),.51)
    bank.add('dock',dock,release=.194)
    cleat = .061*fade(noise(random,1.49,223,1670),.2,.599)
    pull = band(cut(src['1712'],34.955,.781,rate=1.343),336,5390)
    put(cleat,.168,unit(fade(pull,.033,.143)),.149)
    for at,level,pitch in [(.211,.16,793),(.245,.27,938),(.288,.15,851),
                          (.774,.145,701),(.818,.096,941),(.841,.058,881)]:
        put(cleat,at,impact(random,.498,pitch,[(1,.65,.027),(2.23,.64,.031),
                          (3.35,.58,.046),(5.91,.47,.021)]),level)
    bank.add('cleat',cleat,attack=.084,release=.291)


def market(bank,src,random):
    # Different excerpts for the covered market and the tram arcade. Several
    # conversations at different distances, without intelligible dialogue.
    visitors = sum(cut(src['3515'],at,15.94,rate=rate)
                   for at,rate in [(16.83,1.016),(46.76,.964),(73.12,1.048)])
    bank.add('market',band(visitors,211,3260),overlap=1.705)
    bowl = [(1,1,.082),(2.41,.51,.048),(4.06,.14,.072)]
    for i,(at,pitch) in enumerate([(6.057,1383),(19.483,1169)]):
        china = unit(band(cut(src['1204'],at,.97),296,7320))
        for when,gain,ratio in [(.077,.97,1),(.233,.58,1.14),(.48,.31,.87)]:
            put(china,when,unit(impact(random,.367,pitch*ratio,bowl)),gain)
        bank.add(f'china{i}',china,attack=.009,release=.214)
    # Hot water from the recovered-heat urn, settling in a ceramic cup.
    length = 2.466
    pour = .36*fade(noise(random,length,1080,9450),.243,.472)
    put(pour,.138,fade(unit(band(cut(src['0652'],7.817,2.07),465,6440)),.134,.382))
    for k in range(29):
        at = random.uniform(.169,2.026)
        put(pour,at,impact(random,.094,791+at*412,[(1,.92,.011),(1.648,.41,.014)]),1.5)
    bank.add('urn',pour,attack=.036,release=.185)


def commute(src):
    bank = Bank('line',bitrate=96)
    random = np.random.default_rng(20681)
    footsteps(bank,src,random)
    carriage(bank,src,random)
    harbor(bank,src,random)
    market(bank,src,random)
    return bank
