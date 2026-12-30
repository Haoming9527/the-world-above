"""The World Above • original 82-second score and foley.
Run python tools/trailer/score.py --groove [path.wav] with numpy and scipy.
Use --groove to add the electronic arrangement. Optional --stem path.wav
loads an existing orchestral stem for the electronic arrangement.
The instruments and impulse responses are synthesized here.
"""
from pathlib import Path
import sys, subprocess, tempfile
import numpy as np
from scipy import signal as s
from scipy.io import wavfile

SR, seconds = 48000, 82
N = SR * seconds
dry = np.zeros((2,N))
room = dry.copy()
rng = np.random.default_rng(270421)
rand = rng.uniform
tau = 2*np.pi

def timeline(length):
    return np.arange(round(length*SR))/SR

def filt(x,cut,kind='lowpass',order=2):
    return s.sosfilt(s.butter(order,cut,btype=kind,fs=SR,output='sos'),x)

def noise(t,lo,hi):
    q = filt(rng.standard_normal(t.size), [lo,hi],'bandpass')
    return q / max(np.std(q),1e-10)

def haze(t,speed):
    k = 2+int(speed*t[-1])
    return np.interp(t,np.linspace(0,t[-1],k),rng.standard_normal(k))

def smooth(t,a,b):
    q = np.clip((t-a)/(b-a),0,1)
    return q*q*(3-2*q)

def hz(pitch): return 440*2**((pitch-69)/12)

def play(at,src,level,pan=0,send=.3):
    first=round(at*SR)
    left,right=max(first,0),min(first+len(src),N)
    if right <= left: return
    amp = np.sqrt((1+np.array([-pan,pan]))*.5)*level
    for ch in (0,1):
        d = amp[ch]*src[left-first:right-first]
        dry[ch,left:right] += d
        room[ch,left:right] += d*send

def groove(master):
    """Electro-orchestral mix. Mono kicks and bass, wide delayed treble."""
    clock=timeline(seconds)
    sidechain=np.ones(N)
    active=np.zeros(N)
    keys=np.zeros(N)
    beat=np.zeros_like(master)
    # Separate stream for bit-identical rebuilds from a cached orchestral stem.
    gen=np.random.default_rng(44471)
    def fizz(t,lo,hi):
        q=filt(gen.standard_normal(t.size),[lo,hi],'bandpass')
        return q/np.std(q)
    def bus(at,src,pan=0):
        i=round(at*SR)
        beat[:,i:i+len(src)] += np.array([[1-pan],[1+pan]])*src
    def kick(at,v):
        t=timeline(.43)
        ph=tau*(51*t+1.42*(1-np.exp(-53*t))+.27*(1-np.exp(-380*t)))
        w=np.sin(ph)+.28*np.sin(2*ph)*np.exp(-14*t)
        y=.60*np.tanh(1.46*w)*np.exp(-8.9*t)
        y+=.073*fizz(t,1030,5800)*np.exp(-170*t)
        bus(at,y*smooth(t,0,.0013)*smooth(t,.43,.27)*v)
        i=round((at-.014)*SR)
        sidechain[i:i+len(t)]*=1-.55*v*smooth(t,0,.014)*smooth(t,.248,.058)
    def clap(at,v):
        t=timeline(.44)
        body=.206*np.sin(tau*(181*t+.59*(1-np.exp(-102*t))))*np.exp(-24*t)
        bus(at,v*body*smooth(t,0,.002))
        for pan in [-.41,.41]:
            grains=sum(np.exp(-np.maximum(0,t-a)*d)*smooth(t,a,a+.0015)
                       for a,d in ((0,227),(.009,204),(.016,141),(.024,21)))
            y=fizz(t,820,7500)*grains
            bus(at,v*.061*y,pan)
            bus(at+.1875,v*.011*y,-pan)
    def bass(at,n,gate,v):
        t=timeline(gate+.038)
        i=round(at*SR)
        ph=tau*hz(n)*(t+.00034*(1-np.exp(-99*t)))
        # Pulse/saw hybrid with a plucked filter envelope. The second and
        # third harmonics carry the bass rhythm on phone-sized speakers.
        tone=np.sin(ph)+.50*np.sin(2*ph-.2)+.29*np.sin(3*ph)
        edge=sum(np.sin(h*ph)*np.exp(-2.5*h*t)/h for h in range(4,17))
        y=.22*np.tanh(1.24*(tone+1.48*edge))*smooth(t,0,.004)*smooth(t,t[-1],gate-.017)
        keys[i:i+len(t)] += v*y*np.exp(-t*1.9)
    # Quarter-note pulse with a rotating syncopated pickup in five.
    sections=[
      (6,33,.56),(8,37,.51),(15,35,.30),(17.5,40,.48),
      (20,33,.90),(22.5,42,.82),(25,38,.88),(27.5,40,.83),(30,40,.88),
      (32.5,37,.77),(35,38,.81),(37.5,42,.83),(40,35,.90),
      (42.5,38,.31),(45,35,.56),(47.5,42,.74),(50,38,.91),
      (52.5,40,1),(55,42,1),(57.5,38,1),(60,40,.94),
      (67.5,35,.54),(70,38,.82),(72.5,40,.98),(75,33,1),(77.5,33,.83)]
    for bar,(a,root,v) in enumerate(sections):
        k=round((a-.19)*SR)
        end=2.0 if a<10 else 2.5
        t=timeline(end+.4)
        active[k:k+len(t)]=np.maximum(active[k:k+len(t)],v*smooth(t,0,.18)*smooth(t,t[-1],end+.12))
        # Single bass ostinato. The last notes turn upward toward the train.
        fifth=7
        seq=[(0,0,.19,1),(2,0,.23,.92),(5,12,.09,.81),(6,fifth,.21,.79),
             (8,0,.29,1),(11,12,.10,.75),(12,0,.18,.95),(14,0,.20,.84),
             (16,fifth,.17,.81),(18,12,.15,.70)]
        if bar%2:
            seq[3]=(6,0,.29,.90)
            seq[6]=(12,fifth,.17,.86)
            seq[8]=(17,0,.10,.92)
        for j,n,l,w in seq:
            if j*.125>=end or (v<.58 and j not in (0,2,6,8,12,16)):continue
            bass(a+j*.125,root+n,l,v*w)
        if v<.6: pattern=[0,8]
        elif 52.5<=a<62.5 or 70<=a<77.5:pattern=[0,4,8,12,16]
        else:pattern=[0,6,10,16] if bar%2 else [0,4,8,14,16]
        for j in pattern:kick(a+j*.125,v*(1 if j==0 else .86))
        if v>.58:
            for j in (4,12):clap(a+.125*j+.009,v)
            for j in range(1,20):
                if j%2 and j not in (3,7,13,17,19):continue
                t=timeline(.18)
                opened=j in (6,14,18)
                y=fizz(t,6600,14900)*np.exp(-t*(25 if opened else 83))
                bus(a+j*.125+.011*(j%2),v*y*(.037 if opened else .014),.27*(-1)**(j//2))
            if a in (30,40,50,60,75):
                for j in range(4):clap(a+2+j*.125,.18+.12*j)
    kick(80,.41)
    # Pull back the orchestral lows during the drop. Keep bass mono and
    # carve space for each attack without ducking the entire string chord.
    band=s.sosfiltfilt(s.butter(2,142,fs=SR,output='sos'),master)
    bed=(master-.54*band*active)*(1-.11*active)*(.44+.56*sidechain)
    mix=bed+beat+keys*sidechain
    return .90*np.tanh(mix*1.17)

groovy='--groove' in sys.argv
if groovy:sys.argv.remove('--groove')

def save(master):
    default='score.wav' if groovy else 'score-orchestral.wav'
    outfile=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[3]/'private/trailer'/default
    outfile.parent.mkdir(exist_ok=True,parents=True)
    if groovy:master=groove(master)
    assert np.max(np.abs(master))<.99
    wavfile.write(outfile,SR,np.rint(master.T*32767).astype(np.int16))
    print(outfile,'RMS',20*np.log10(np.mean(master**2)**.5),'peak',20*np.log10(np.max(abs(master))))

if '--stem' in sys.argv:
    i=sys.argv.index('--stem')
    rate,base=wavfile.read(sys.argv[i+1])
    del sys.argv[i:i+2]
    assert groovy and rate==SR and base.shape==(N,2)
    save(base.T/32767)
    sys.exit(0)

def chime(at,pitch,level,pan=0,short=False):
    # Felt contact and inharmonic metallic modes, split treble strings.
    t=timeline(1.75 if short else 4.1)
    f=hz(pitch)
    length=(.29 if short else 1.04)*(440/f)**.35
    w=t*tau*f
    y=np.zeros_like(t)
    for h,a,d in ((1,.69,1),(1.0016,.35,.86),(2.0006,.29,.40),(3.004,.157,.29),
                  (4.012,.074,.56),(4.903,.081,.42),(6.025,.055,.18),(9.31,.044,.11)):
        y += a*np.exp(-t/(length*d))*np.sin(w*h+rand(-.28,.28))
    y+=.04*noise(t,440,5100)*np.exp(-120*t)+.14*np.sin(tau*202*t)*np.exp(-48*t)
    y*=smooth(t,0,.006)*smooth(t,t[-1],t[-1]-.16)
    play(at,y,level,pan,.39 if not short else .28)
    play(at+.376,filt(y,2400),level*.235,-pan*.9,.46)
    play(at+.751,filt(y,1800),level*.095,pan,.42)

def bow(at,duration,pitch,level,pan,rise=.75,tail=.70):
    # Independent bow envelopes, vibrato, pressure drift and resonant body.
    t=timeline(duration+tail)
    f=hz(pitch)
    env = smooth(t,0,rise)*smooth(t,t[-1],duration-.09)
    for side in (-1,1):
        k=rand(4.1,5.4)
        drift=rand(0,2)+t*tau*k+.5*haze(t,2.6)
        cents=2.2*haze(t,5)+side*4.3+6*np.sin(drift)*smooth(t,.1,.64)+1.2*haze(t,80)
        phase=(tau*f/SR)*np.cumsum(1+cents*.000578)
        y=np.zeros_like(t)
        swell=np.clip(.62+.14*haze(t,1.7)+.36*smooth(t,.2,duration),.18,1.38)
        for n in range(1,min(17,int(5000/f))):
            freq=f*n
            formant=1+.76*np.exp(-((freq-470)/95)**2)+.46*np.exp(-((freq-2270)/540)**2)
            color=1/(1+(freq/2250)**2)
            y+=formant*color*rand(.74,1.1)*n**-1.38*np.sin(phase*n+rand(0,tau))*(swell if n>=3 else 1)
        y+=.016*noise(t,1300,5500)*swell
        play(at+rand(-.035,.035),env*y*(1+.06*haze(t,3)),level*.66,pan+side*.39,.46)

def air(at,duration,peak,level,low,high):
    t=timeline(duration)
    env=smooth(t,0,peak)**2*smooth(t,duration,peak)**2
    for side in (-1,1):
        play(at,noise(t,low,high)*env*(.87+.09*haze(t,7)),level,side*.87,.32)

def hit(at,pitch,level):
    t=timeline(2.8)
    f=hz(pitch)
    env=smooth(t,0,.008)*np.exp(-t/.56)*smooth(t,2.75,2.)
    w=tau*(f*t+3.04*(1-np.exp(-34*t)))
    y=(np.sin(w)+.30*np.sin(2.003*w)+.14*np.sin(3*w))*env
    play(at,y,level,0,.185)
    play(at,noise(t,70,235)*env*np.exp(-t*4),level*.23,.1,.55)
    play(at,noise(t,410,3400)*env*np.exp(-t*37),level*.086,-.18,.51)

def pluck(at,pitch,level,pan):
    t=timeline(1.2)
    w=hz(pitch)*tau*t
    y=sum(np.sin(w*(i+.001*i*i))*np.exp(-t*(4+1.9*i))/i for i in range(1,9))
    y+=.08*noise(t,1300,5600)*np.exp(-58*t)
    play(at,y*smooth(t,0,.009),level,pan,.45)

def bird(at,pan,level):
    for onset,length,a,b in ((0,.075,2450,3510),(.126,.154,3100,1880),(.33,.094,2380,3090)):
        t=timeline(length)
        freq=a+(b-a)*smooth(t,0,length)+100*np.sin(t*125)
        w=tau/SR*np.cumsum(freq)
        y=(np.sin(w)+.16*np.sin(w*2.01))*np.sin(t*np.pi/length)**2
        play(at+onset,y,level,pan,.7)


def flute(at,n,duration,level,pan):
    t=timeline(duration+.21)
    breath=np.clip(1+.05*haze(t,6)+.013*haze(t,45),.40,1.42)
    pitch=hz(n)*(1+.004*np.sin(t*tau*rand(4,5.5))*smooth(t,.1,.49)
                 +.0015*haze(t,14)-.021*np.exp(-32*t))
    w=tau*np.cumsum(pitch)/SR
    env=smooth(t,0,min(duration*.31,.119))*smooth(t,t[-1],duration*.80)
    y=breath*(np.sin(w)+.22*np.sin(2*w+.46)+.08*breath*np.sin(3*w+.15)+.023*np.sin(4*w))
    y+=noise(t,1700,8400)*(.027+.26*np.exp(-31*t))
    play(at,env*y,level,pan,.57)

def horn(at,n,duration,level):
    # Two differently aimed bells, with the lip and bore settling into pitch.
    for side in (-1,1):
        t=timeline(duration+.34)
        env=smooth(t,.0,.24)*smooth(t,t[-1],.8*duration)
        f=hz(n)*(1+.0016*side+.00075*haze(t,6)-.017*np.exp(-t*24))
        w=tau*np.cumsum(f)/SR
        drive=(.45+.535*smooth(t,.1,duration*.8)+.041*haze(t,5))*env
        resonance=np.zeros_like(t)
        for k in range(1,14):
            shape=1+.54*np.exp(-((k*hz(n)-810)/398)**2)
            resonance+=np.sin(k*w-.41*k)*shape/k**1.21*(drive if k>2 else 1)
        y=env*(resonance+.013*noise(t,550,2180))
        play(at+rand(-.022,.022),y,level*.65,.49*side,.47)

def skin(at,f,level,pan):
    # Skin modes are not integer partials. A soft drag at the edge produces
    # the short pitched rattle behind the attack.
    t=timeline(1.4)
    w=tau*f*(t+.006*(1-np.exp(-t*78)))
    y=np.zeros_like(t)
    for ratio,amp,decay in ((1,.91,.287),(1.6,.47,.201),(2.14,.33,.15),
                            (2.917,.18,.153),(3.52,.13,.094),(4.02,.077,.061)):
        y+=amp*np.sin(ratio*w)*np.exp(-t/decay)
    y+=.28*noise(t,600,2900)*np.exp(-t*41)+.19*noise(t,116,650)*np.exp(-t*11)
    play(at,y*smooth(t,0,.002)*smooth(t,1.39,1.14),level,pan,.42)

def sweep(at,amount,length=1.5):
    air(at-length,length+.83,length+.031,.091*amount,95,670)
    air(at-length*.72,length*.72+1.12,length*.72+.026,.034*amount,700,6400)
    air(at-.08,2.06,.104,.127*amount,32,132)

# A five-beat figure responds to the movement from one room to the next.
# The rail accelerates the subdivision, then rhythm drops away at the pier.
harmonies={
 'D': [38,45,54,57,61,64,69], 'A':[33,45,52,59,61,64,69],
 'C#':[37,44,52,56,59,64,68], 'F#':[42,49,57,61,64,68,73],
 'B': [35,42,50,57,61,62,66], 'E':[40,47,56,59,64,66,71],
 'G': [43,50,55,59,62,66,69], 'D/F#':[42,45,54,57,62,64,69],
 'A/E':[40,45,52,57,61,64,69], 'Em':[40,47,55,59,62,66,71],
 'D/A':[33,45,50,57,62,66,69]}
# Cue, harmony, string level, lead-in, pulse level, drum level.
cues=[
 (10,   'D',   .51,.65,.15,0),    (12.5, 'A',  .44,.72,.39,0),
 (15,   'B',   .57,.69,.43,.19),  (17.5, 'E',  .62,.75,.53,.30),
 (20,   'A',   .81,.38,.91,.61),  (32.5, 'C#', .63,.41,.73,.49),
 (35,   'D',   .70,.52,.81,.55),  (37.5, 'F#', .72,.46,.80,.41),
 (40,   'B',   .74,.63,.96,.60),  (52.5, 'E',  .82,.43,1,.72),
 (55,   'F#',  .89,.27,1,.99),    (57.5, 'D',  .89,.30,1,.98),
 (60,   'A/E', .79,.48,.83,.63),  (62.5, 'G',  .47,.75,.10,0),
 (65,   'Em',  .51,.74,.12,0),    (67.5, 'B',  .63,.51,.55,.36),
 (70,   'D',   .84,.41,.88,.84),  (72.5, 'E',  .91,.29,1,.90),
 (75,   'D/A', .96,.32,1,1)]
def ensemble(start,name,dynamic,rise,pulse,drums):
    chord=harmonies[name]
    for i,n in enumerate(chord):
        if i>=5 and dynamic<.62:continue
        bow(start-.17,2.66,n,dynamic*[.34,.204,.179,.133,.114,.105,.092][i],
            [0,-.14,.24,-.4,.47,.08,-.3][i],rise*rand(.83,1.16),.64)
    if drums:
        hit(start,chord[0],.66*drums)
        skin(start,93,.28*drums,-.18)
        skin(start+.77,138,.21*drums,.29)
        skin(start+1.49,105,.23*drums,.09)
        skin(start+2.01,162,.127*drums,-.35)
        for j in range(10):
            a=start+j*.25+rand(-.008,.008)
            air(a-.026,.133,.028,(.021 if j%2 else .026)*drums,4400,10400)
            air(a+.103,.096,.022,.016*drums,4300,8800)
            if j in (2,6):
                air(a-.005,.31,.016,.049*drums,140,650)
                air(a-.008,.18,.017,.018*drums,1480,4700)
    for j,index in enumerate([2,3,4,2,5,3,4,3,5,4]):
        a=start+.25*j+rand(-.009,.009)
        pluck(a,chord[index],.18*pulse,rand(-.47,.47))
        if j%3==0:pluck(a,chord[0]+12,.23*pulse,0)
        if 52.5<=start<60 or start>=70:
            pluck(a+.125,chord[3+(j%3)]+12,.061*pulse,-.44 if j%2 else .44)
    if start>=20 and dynamic>.73:
        for i,n in enumerate(chord[2:6]):chime(start+.025*i,n,.12,(i-1.5)*.23,True)

for cue in cues:ensemble(*cue)

# A small domestic sound leads to the lift. The next phrase comes back in
# the final climb, first in low brass and then an octave above in the flute.
for at,n,amp in [
 (10.77,69,.28),(11.53,76,.30),(12.05,78,.34),(12.58,76,.32),(13.5,73,.31),
 (14.31,71,.23),(15.02,66,.35),(15.77,69,.26),(16.27,71,.32),(16.77,73,.29),
 (17.52,76,.31),(18.28,71,.23),(18.78,76,.28),(19.27,80,.31),
 (20.01,81,.38),(21.06,76,.27),(21.81,73,.245),(32.56,68,.28),
 (33.03,73,.22),(33.81,76,.24),(34.56,80,.22),(35.02,81,.34),(36.02,78,.28),
 (37.52,73,.31),(38.53,76,.29),(39.3,80,.30),(40.02,78,.33),(41.04,73,.24),
 (41.56,74,.31),(52.53,76,.37),(53.29,78,.31),(53.79,80,.27),(54.29,83,.31),
 (55.04,85,.34),(56.29,81,.29),(57.57,78,.33),(58.28,76,.31),(59.02,73,.32),
 (60.02,69,.39),(61.3,76,.35),(62.53,74,.27),(63.54,71,.29),(64.54,66,.30),
 (65.06,67,.32),(66.53,71,.27),(67.52,73,.34),(68.53,74,.33),(69.27,78,.28),
 (70.05,81,.34),(71.55,78,.26),(72.54,76,.29),(73.31,78,.27),(74.28,80,.35),
 (75.02,81,.47),(75.76,85,.33),(76.03,83,.29),(76.53,81,.29)]:
    chime(at,n,amp,rand(-.38,.38))
for at,n,dur,amp in [
 (12.51,64,.73,.13),(13.26,61,.52,.12),(14.01,59,.82,.11),(15.06,57,1.41,.13),
 (19.78,64,.23,.15),(20.02,69,.97,.20),(21.05,71,.26,.15),(21.31,73,.77,.18),
 (22.12,71,.32,.14),(32.48,68,1.01,.17),(33.56,64,.46,.13),(34.06,66,.36,.14),
 (34.51,68,.41,.16),(35.03,69,1.17,.17),(36.25,66,.45,.16),(36.77,64,.41,.15),
 (37.53,61,.98,.15),(38.53,64,.64,.13),(39.26,68,.66,.17),(40.04,66,1.14,.18),
 (41.26,62,.48,.14),(41.77,61,.45,.13),(52.51,59,1.66,.17),
 (59.81,64,.20,.15),(60.03,69,1.14,.19),(61.3,64,.78,.15),
 (65.56,59,.59,.11),(66.29,62,.96,.11),(67.55,66,1.20,.13),
 (72.51,76,.74,.13),(73.28,78,.69,.15),(74.05,80,.75,.17),(75.04,81,1.57,.145)]:
    flute(at,n,dur,amp,rand(-.29,.07))
for at,n,dur,amp in [(52.5,52,1.91,.135),(54.6,56,.38,.111),(55.03,57,1.38,.175),
                     (56.52,61,.95,.148),(57.52,62,1.17,.185),(58.77,61,.52,.151),
                     (59.36,57,.55,.151),(60.02,52,1.91,.139),(67.5,42,1.93,.119),
                     (69.53,52,.47,.136),(70.03,57,1.52,.172),(71.58,54,.86,.162),
                     (72.51,52,.70,.161),(73.24,54,.72,.158),(74.03,56,.88,.171),
                     (75.01,57,2.03,.185)]:
    horn(at,n,dur,amp)
for at,amt,length in [(15,.34,.61),(17.5,.47,.87),(20,.83,1.36),(32.5,.4,.6),
                      (35,.44,.55),(37.5,.45,.77),(40,.67,.7),(52.5,.86,1.33),
                      (55,.94,1.17),(57.5,.59,.94),(60,.65,.78),(62.5,.40,.79),
                      (65,.33,1.46),(67.5,.43,.84),(70,.82,1.57),(72.5,.85,1.81),
                      (75,1.0,1.62),(77.5,1,1.51)]:
    sweep(at,amt,length)
for step,level in [(54,.43),(69,.44),(74,.55),(76.75,.48)]:
    for j in range(6):
        skin(step+j/8,105+3*j,(.09+.035*j)*level,(-1)**j*.46)

# Foley. Each ceramic has its own inharmonic modes and each droplet chirps up
# as the cavity collapses. Neither requires a recording.
def ceramic(at,f,level,pan):
    t=timeline(.56)
    out=np.zeros_like(t)
    for r,q,d in ((1,.61,.08),(1.462,.48,.055),(2.704,.33,.077),(3.996,.22,.031)):
        out+=np.sin(t*tau*f*r)*q*np.exp(-t/d)
    play(at,out+noise(t,1200,5700)*np.exp(-150*t)*.17,level,pan,.24)

def water(at,duration,level,flow=False):
    t=timeline(duration)
    for side in (-1,1):
        y=np.zeros_like(t)
        for _ in range(int(duration*(172 if flow else 57))):
            pos=int(rand(0,len(t)))
            f=rand(720,2600) if flow else rand(260,1450)
            x=timeline(.048)[:len(t)-pos]
            wave=np.sin(x*tau*f*(1+14*x))*np.exp(-x*rand(125,285))
            y[pos:pos+len(x)]+=wave*rand(.02,.36)
        y+=.16*noise(t,1200,6100)+.22*noise(t,410,1650)
        if flow:y+=.19*noise(t,4900,11200)
        else:y*=.75+.27*haze(t,2.5)
        gate=smooth(t,0,.045 if flow else .41)*smooth(t,duration,duration-(.09 if flow else .46))
        play(at,y*gate,level,side*(.21 if flow else .81),.24)

def motor(at,duration,f1,f2,level):
    t=timeline(duration)
    pitch=f1+(f2-f1)*smooth(t,.15,duration-.17)
    w=tau*np.cumsum(pitch)/SR
    y=np.sin(w)+.26*np.sin(2.01*w)+.21*np.sin(4.01*w)+.17*np.sin(6.99*w)+.25*noise(t,110,790)
    play(at,y*smooth(t,.0,.4)*smooth(t,duration,duration-.34),level,0,.23)

def door(at,travel):
    for time in (at,at+travel):
        air(time-.017,.135,.022,.058,1200,4500)
        air(time-.004,.21,.019,.079,122,710)
    air(at,travel,.39*travel,.034,210,1880)
    motor(at,travel,262,206,.031)

air(10.17,2.39,.91,.017,615,1450)
air(10.71,.43,.23,.012,3100,11600)
ceramic(11.14,1630,.082,-.49)
ceramic(11.225,1215,.052,-.35)
ceramic(12.62,2144,.067,.21)
water(12.65,1.135,.099,True)
door(13.77,.83)
motor(14.87,2.83,142,70,.093)
air(14.91,2.62,1.43,.039,40,270)
door(17.64,.91)
chime(17.52,83,.091,.37,True)
for at in [18.51,19.07,19.63,20.24,20.79,21.32,21.87]:
    air(at,.29,.043,.034,100,310)
    air(at-.015,.193,.048,.014,770,4900)
bird(19.93,-.53,.024)
bird(21.31,.34,.018)
for a in [32.91,32.97,33.44,33.63,34.68]:
    ceramic(a,rand(890,1640),rand(.071,.153),rand(-.57,.46))
for i in [35.18,36.18,37.18]:
    air(i,.149,.011,.037,1800,7200)
    ceramic(i,2364,.053,-.26)
air(36.81,4.24,1.92,.026,550,5200)
bird(37.71,-.43,.032)
bird(38.59,.63,.017)
water(39.77,2.9,.066)
air(52.22,1.9,.4,.037,450,4100)
door(53.16,.88)
motor(54.31,3.39,91,170,.12)
for i in range(17):
    at=54.92+i*.305
    air(at,.18,.019,.084,110,560)
    air(at+.072,.14,.022,.042,510,2870)
air(57.08,3.21,1.36,.063,80,1210)
motor(57.38,2.76,199,124,.073)
motor(59.87,2.94,84,101,.092)
water(59.82,5.50,.086)
bird(63.06,.59,.019)
air(64.32,5.34,2.97,.017,145,1200)
for i in range(12):
    a=rand(65.72,69.86)
    air(a,.25,.12,.0047,5240,5460)
air(69.38,7.68,3.76,.057,61,885)
air(71.19,5.78,2.66,.028,1620,5140)


# Keep the original players' timing and the same hall response across edits.
# A second ensemble doubles the upper melody as the camera leaves the street.
hall_state=rng.bit_generator.state
for cue in [
    (22.5,'F#', .76,.36,.85,.62),(25,  'D',  .81,.48,.85,.65),
    (27.5,'A/E',.77,.45,.74,.56),(30,  'E',  .75,.42,.84,.60),
    (42.5,'D',  .60,.66,.49,.33),(45,  'B',  .69,.46,.78,.56),
    (47.5,'F#', .75,.43,.86,.70),(50,  'D',  .80,.38,.98,.83)]:
    ensemble(*cue)
for at,n,dur,amp in [
    (22.53,73,1.03,.16),(23.61,71,.37,.14),(24.02,69,.67,.16),
    (24.79,66,.22,.12),(25.03,69,1.52,.19),(26.63,71,.33,.13),
    (27.01,73,.42,.15),(27.55,76,1.22,.15),(28.83,73,.66,.16),
    (29.55,71,.40,.14),(30.08,68,1.07,.164),(31.24,66,.48,.14),
    (31.81,64,.47,.12),(42.62,66,1.14,.14),(43.81,69,.77,.127),
    (45.02,71,1.03,.157),(46.18,73,.48,.16),(46.77,74,.56,.162)]:
    flute(at,n,dur,amp,rand(-.42,.06))
for at,n,amp in [
    (22.55,81,.33),(23.56,76,.29),(24.33,73,.26),(25.02,74,.32),
    (25.77,76,.26),(26.32,78,.31),(27.55,81,.35),(28.60,83,.22),
    (29.07,85,.25),(30.02,83,.29),(30.78,80,.28),(31.57,76,.24),
    (42.51,78,.25),(43.78,76,.21),(44.53,73,.25),(45.05,74,.21),
    (46.04,73,.23),(47.52,69,.32),(48.33,73,.31),(48.84,76,.26),
    (49.26,80,.22),(50.02,81,.34),(50.82,78,.27),(51.56,74,.31)]:
    chime(at,n,amp,rand(-.43,.43))
for at,n,dur,amp in [(22.5,54,1.79,.115),(25,57,2.06,.125),(27.5,61,1.44,.129),
                     (29,57,.87,.122),(30,56,1.83,.108),(47.5,49,1.76,.113),
                     (49.34,52,.51,.119),(50,54,1.25,.138),(51.35,57,.89,.129)]:
    horn(at,n,dur,amp)
for at,gain in [(22.5,.4),(25,.71),(27.5,.61),(30,.59),
                (42.5,.39),(45,.57),(47.5,.62),(50,.78)]:
    sweep(at,gain,.6 if at==22.5 else 1.02)
air(22.51,7.07,4.07,.027,125,880)
bird(23.08,-.56,.018)
bird(30.68,.53,.023)
# Baths. Pitched water percussion picks up the pulse and becomes a train rhythm.
water(42.41,4.78,.112)
water(44.91,2.41,.068,True)
motor(45.15,1.94,86,117,.052)
air(47.31,4.85,2.28,.039,100,640)
for j in range(20):
    a=42.55+j*.25
    if j%3==2:continue
    f=hz([74,78,81,85,88][(j*3)%5])*2
    ceramic(a,f,.105 if j%3==0 else .078,rand(-.67,.67))
    chime(a+.012,[62,66,69,73,76][(j*3)%5],.124,rand(-.53,.54),True)
for j in range(40):
    a=47.51+j*.125
    strength=.32+.68*(j/39)
    if j%2==1 or j<15:
        notes=[57,61,64,68,73] if j<20 else [54,57,61,64,69]
        pluck(a,notes[(j*2)%5],strength*.126,(-1)**(j//2)*.52)
    air(a-.012,.077,.014,.034*strength,510,2870)
    if j%5 in (0,2):skin(a,133+3*(j%7),strength*.12,(-1)**j*.35)
rng.bit_generator.state=hall_state

# Hall with separate stereo early reflections and a frequency-dependent tail.
t=timeline(4.5)
for i in range(2):
    ir=np.zeros_like(t)
    for lo,hi,decay,mix in [(85,950,1.02,.6),(950,4200,.82,.49),(4200,9700,.52,.21)]:
        reflection=noise(t,lo,hi)*np.exp(-t/decay)*smooth(t,.034,.123)
        ir+=mix*reflection/np.linalg.norm(reflection)
    for j,at in enumerate((.024,.037,.052,.078,.091,.126)):
        ir[round((at+rand(-.004,.004))*SR)]+=(1 if j%2 else -1)*.14
    src=.72*room[i]+.28*room[1-i]
    dry[i]+=s.fftconvolve(src,ir)[:N]
    dry[i]=filt(dry[i],29,'highpass')
    # Broad midrange dip for small speakers and a little air above the bow.
    dry[i]-=.22*s.sosfiltfilt(s.butter(1,[355,1400],fs=SR,btype='bandpass',output='sos'),dry[i])
    dry[i]+=.58*s.sosfiltfilt(s.butter(2,2050,fs=SR,btype='highpass',output='sos'),dry[i])
t=timeline(seconds)
# Linked dynamics retain the acoustic shifts between indoor and outdoor space.
level=np.sqrt(np.maximum(0,s.fftconvolve(np.mean(dry**2,axis=0),np.ones(14400)/14400,'same')))
dry/=(1+(level/.29)**2)**.21
dry*=1-.19*smooth(t,62.25,62.91)*smooth(t,67.43,66.82)
dry=.90*np.tanh(dry*.65)

# Preserve the short trailer's exact mix on the two unchanged sequences.
# Crossfade only beyond the apartment cut and before the final ascent.
with tempfile.TemporaryDirectory() as tmp:
    stem=Path(tmp)/'short.wav'
    subprocess.run([sys.executable,str(Path(__file__).parent/'theme.py'),str(stem)],check=True)
    rate,source=wavfile.read(stem)
assert rate==SR and source.shape==(22*SR,2)
source=source.T/32767
for dst,src,x in [(slice(None,11*SR),slice(None,11*SR),smooth(t[:11*SR],10.,10.77)),
                  (slice(76*SR,None),slice(16*SR,None),smooth(t[76*SR:],77.50,76.97))]:
    dry[:,dst]=dry[:,dst]*np.sin(x*np.pi/2)+source[:,src]*np.cos(x*np.pi/2)
save(np.rint(dry*32767)/32767)
