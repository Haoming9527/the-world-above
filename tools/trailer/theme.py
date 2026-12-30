"""The World Above • opening and coda stems.
Run python tools/trailer/theme.py [path.wav] with numpy and scipy.
All instruments, atmospheres and impulse responses are synthesized here.
"""
from pathlib import Path
import sys
import numpy as np
from scipy import signal as s
from scipy.io import wavfile

SR, seconds = 48000, 22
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

# Wake and passing wind on the loggia. Distant birds return by the water.
air(-1.8,9,3.5,.021,310,1900)
air(-.65,6.8,2.6,.011,3800,9500)
bird(.24,-.49,.021)
bird(2.13,.66,.014)
bird(3.41,-.21,.016)
bird(15.38,.65,.012)
for at in (3.2,3.86,4.55,5.26):
    air(at,.36,.042,.025,80,260)
    air(at-.038,.32,.072,.009,740,3300)
for at in (14.73,15.16,15.39,15.93,16.42,16.89):
    air(at,.83,.29,.025,560,4620)

# Key of A, half-time pulse. Chord boundaries coincide with each cut.
cues=[
 (-.62,3.70,[38,45,57,61,64,66],.49,1.4),
 ( 2.88,2.77,[40,47,56,61,64,71],.56,1.55),
 ( 5.82,2.22,[33,45,52,59,61,64,69],1,.36),
 ( 7.88,2.13,[37,44,52,56,59,64,68],.92,.52),
 ( 9.92,2.56,[38,45,54,57,61,64,69],.82,.50),
 (12.42,2.53,[42,49,57,61,64,68,73],.98,.54),
 (14.94,2.44,[40,47,56,61,64,66],.62,.48),
 (17.31,4.03,[33,45,52,59,61,64,69],1.05,.43)]
for start,dur,chord,strength,rise in cues:
    for i,n in enumerate(chord):
        bow(start,dur,n,strength*[.38,.225,.20,.147,.132,.115,.106][i],
            [0,-.14,.24,-.4,.47,.08,-.3][i],rise*rand(.83,1.14))
    if start>5:
        hit(round(start*2)/2,chord[0],.64*strength)
for at,n in ((6.00,69),(6.025,76),(10,73),(12.5,76),(17.5,69),(17.54,76)):
    bow(at,1.92,n,.086,-.33,.66,1.43)

# Felt keys above the score, with a descending reply at blue hour.
for at,n,a in [
 (.07,69,.41),(.56,76,.35),(1.28,78,.48),(2.29,76,.33),(2.54,73,.24),
 (3.03,69,.37),(3.83,73,.26),(4.28,76,.37),(4.78,78,.39),(5.27,80,.273),
 (6.00,81,.55),(7.03,85,.31),(7.41,83,.27),(8.04,81,.39),(9.18,76,.32),
 (10.04,78,.38),(11.18,76,.35),(11.78,73,.37),(12.52,80,.37),(13.58,81,.37),
 (14.21,80,.29),(14.57,76,.25),(15.04,78,.44),(15.78,73,.24),(16.50,71,.34),
 (17.53,69,.49),(18.03,76,.39),(18.78,78,.35),(19.30,76,.30),(20.01,81,.27)]:
    chime(at,n,a,rand(-.4,.4))
for at,chord in [(3,[52,59,64,68]),(6,[57,64,69,73]),(8,[56,59,64,68]),
                 (10,[54,57,61,64]),(12.5,[57,61,64,68]),(17.5,[52,59,61,64])]:
    for j,n in enumerate(chord):
        chime(at+.027*j,n,.19 if at>=6 else .11,(j-1.5)*.24)

# Bowed bass pulses and a syncopated ascending figure from the square.
for start,bass,notes,beats in [(6,45,[52,59,61,64],8),(8,49,[56,59,64,68],8),
                              (10,50,[57,61,64,69],10),(12.5,42,[57,61,64,68],10),
                              (17.5,45,[52,59,61,64],8)]:
    for j in range(beats):
        a=start+j*.25+rand(-.009,.009)
        index=[0,1,2,0,3,1,2,1,3,2][j]
        pluck(a,notes[index],.15 if start in (10,12.5) else .085,rand(-.42,.42))
        if j%3==0: pluck(a,bass,.23,0)
        if 10<=start<=12.5:
            air(a-.025,.144,.029,.018 if j%2 else .027,4900,10400)
            air(a+.107,.086,.017,.011,4300,8800)
            if j in (2,6):
                air(a-.004,.34,.011,.072,140,650)
                air(a-.005,.17,.021,.025,1500,4710)

for at,amp in ((3,.48),(6,1),(10,.56),(12.5,.78),(15,.51),(17.5,.94)):
    air(at-1.66,2.41,1.69,.092*amp,95,670)
    air(at-1.22,2.66,1.24,.036*amp,700,6400)
    air(at-.09,2.76,.124,.129*amp,31,131)
air(5.37,4.92,1.26,.02,1100,5900)
air(10.47,4.47,2.13,.022,430,2100)
air(17.05,4.95,1.23,.019,1170,7700)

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
dry*=smooth(t,0,.042)*smooth(t,22,20.58)
# Linked dynamics retain the acoustic shifts between indoor and outdoor space.
level=np.sqrt(np.maximum(0,s.fftconvolve(np.mean(dry**2,axis=0),np.ones(14400)/14400,'same')))
dry/=(1+(level/.29)**2)**.21
dry*=1-.21*smooth(t,14.91,15.5)*smooth(t,17.48,17.12)
dry=.90*np.tanh(dry*.66)
outfile=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[3]/'private/trailer/theme.wav'
outfile.parent.mkdir(exist_ok=True,parents=True)
wavfile.write(outfile,SR,np.rint(dry.T*32767).astype(np.int16))
print(outfile, 'RMS',20*np.log10(np.mean(dry**2)**.5),'peak',20*np.log10(np.max(abs(dry))))
