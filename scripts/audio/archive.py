"""East Bank 07 • Orchard at Night. Original miniature for the bedside radio."""
import numpy as np
import scipy.signal as sig

from dsp import SR, Bank, band, cut, fade, loudness_rms, rms, to_samples, unit

LENGTH = 116
SPEED = 344.4


def path(n, *points):
    """Smooth microphone motion and changing shelter, time in seconds."""
    t, values = np.array(points).T
    return np.interp(np.arange(n), t*SR, values)


def put(track, when, sound, level=1):
    start = to_samples(when)
    track[start:start+len(sound)] += sound*level


def pluck(random, key, stop, touch, slide=0):
    """Damped strings on a wooden soundboard, plucked with a fingertip."""
    f = 440 * 2**((key-69+random.normal(0,.024))/12)
    t = np.arange(to_samples(stop))/SR
    y = np.zeros_like(t)
    # Plucking position cancels certain partials. A small release bend falls
    # back to pitch as tension relaxes. The low partials beat and decay twice.
    x = random.uniform(.102,.21)
    stiffness = random.uniform(.000021,.000065)
    bend = t + .00036*touch*(1 - np.exp(-t/.034))
    if slide:
        # A stopped string can glide up from just below the pitch and be
        # gently rocked with the fretting hand. Open strings do neither.
        pressure = np.sin(2*np.pi*(5.12*t+.21*t*t)) * (1-np.exp(-t/.355))
        cents = -slide*np.exp(-(t/.088)**2) + 6.2*pressure
        bend += np.cumsum(np.exp2(cents/1200)-1)/SR
    for k in range(1,min(32, int(7900/f))):
        partial = f*k*np.sqrt((1 + stiffness*k*k)/(1 + stiffness))
        strength = np.sin(np.pi*x*k) / (k**.916 * (1+(partial/4200)**2))
        coupling = sum(.48/(1+((partial-hz)/width)**2)
                       for hz,width in [(182,28),(287,49),(444,60),(635,74),(1090,120)])
        decay = (1.49 + .00091*partial + .00000091*partial**2 + .57*coupling)
        phase = 2*np.pi*partial*bend + random.normal(0,.127)
        mode = np.exp(-t*decay)*np.cos(phase)
        if k <= 3:
            phase += 2*np.pi*random.uniform(.42,1.08)*t + random.uniform(-.6,.6)
            mode += .283*np.exp(-.54*t*decay)*np.cos(phase)
        y += strength*(.72 + coupling)*mode
    # Finger sliding free and a small mechanical knock through the bridge.
    noise = random.standard_normal(len(t))
    y += .294*unit(band(noise,1230,5350))*np.exp(-t/.019)
    y += .34*unit(band(noise,130,465))*np.exp(-t/.024)
    # The soundboard rings at fixed frequencies, independently of the
    # player's tuning. The resonances die before most of the string modes.
    for hz, level in [(179,.097),(290,-.134),(443,.096),(621,-.116),
                      (818,.074),(938,.094),(1413,-.077),(1795,.058)]:
        y += level*np.sin(2*np.pi*hz*t)*np.exp(-t*(18+hz*.035))
    y *= 1 - np.exp(-t/.0011)
    return touch*fade(y,.0018,min(stop*.27,.35)) / rms(y[:to_samples(.11)])


def pavilion(random, n):
    # A three-note question on an open D tuning. The same player is still
    # trying out its answer when the recorder comes back under the eaves.
    # Each note specifies onset, MIDI pitch, damping time and finger pressure.
    score = [
        (.94,57,3.1,.57),(1.036,69,2.2,.82),(1.785,66,1.97,.68),(2.858,64,3.19,.74),
        (4.97,47,2.81,.49),(5.093,59,2.2,.72),(6.76,62,3.4,.56),(8.36,57,3.13,.49),
        (17.54,50,3.8,.52),(17.656,69,1.86,.71),(18.41,66,2.36,.62),(19.518,64,1.72,.72),
        (20.885,69,.39,.31),(21.22,71,3.3,.84),(22.994,73,.61,.49),(23.638,69,2.83,.79),
        (25.758,55,3.4,.59),(25.834,66,2.52,.77),(26.89,64,1.7,.48),(28.87,62,3.4,.45),
        (40.58,54,2.44,.53),(41.183,57,2.1,.4),(42.351,64,2.92,.38),
        (50.066,47,3.45,.49),(50.137,66,1.8,.72),(50.94,64,1.56,.56),(52.117,62,2.58,.63),
        (55.793,57,3.64,.48),(55.929,64,3.4,.52),(57.693,66,.373,.35),(57.962,69,2.21,.66),
        (59.313,55,3.13,.43),(59.396,71,2.98,.76),(61.575,66,1.33,.56),
        (62.684,50,3.54,.62),(62.762,64,2.84,.61),(64.27,62,3.05,.41),
        (75.38,59,2.22,.51),(76.24,62,2.4,.44),(77.41,66,3.13,.6),
        (87.771,50,3.8,.59),(87.851,69,2.25,.77),(88.579,66,2.45,.67),(89.664,64,3.3,.82),
        (91.719,55,2.78,.55),(91.804,59,2.2,.63),(93.483,62,3.2,.58),
        (95.311,57,2.96,.47),(95.417,64,2.68,.65),(97.147,50,3.7,.42),(97.256,62,3.53,.51)
    ]
    line = np.zeros(n)
    slides = {1.785:31,5.093:46,18.41:26,21.22:88,25.834:34,42.351:29,
              50.137:39,57.962:58,59.396:71,61.575:46,77.41:52,88.579:42,91.804:62}
    for at, note, duration, touch in score:
        put(line,at,pluck(random,note,duration,touch,slides.get(at,0)))
    for at, length, density in [(4.64,.171,1050),(16.98,.136,1400),(25.483,.16,870),
                                (49.8,.137,1110),(59.031,.135,980),(91.49,.181,1220)]:
        t = np.arange(to_samples(length))/SR
        rate = density*(.4 + np.sin(np.pi*t/length)**2 + .16*random.standard_normal(len(t)))
        friction = np.sin(2*np.pi*np.cumsum(rate)/SR)
        rub = band(random.standard_normal(len(t)),480,2140)
        put(line,at,fade(friction+.93*rub,.034,length*.64),.139)

    # Move the microphone from the first row of trees, across to the
    # boardwalk, under the eaves in the shower and back into the orchard.
    d = path(n,(0,17),(6,17),(15,22),(29,11),(42,13),(49,13),
             (60,8),(73,8),(82,9),(102,24),(116,26))
    i = np.arange(n)
    direct = np.interp(i-d*SR/SPEED,i,line,left=0)
    # First reflection off the shallow water under the pavilion.
    water = np.interp(i-np.hypot(d,2.57)*SR/SPEED,i,line,left=0)
    dry = direct + .36*band(water,110,2700)
    # Timber posts, the screen behind the musician, and the opposite bank.
    t = np.arange(SR*2)/SR
    ir = band(random.standard_normal(len(t)),103,3700)
    ir *= np.exp(-t/.238) * (1-np.exp(-t/.053))**2
    ir *= .48/np.linalg.norm(ir)
    for distance, level in [(3.9,.21),(6.8,-.17),(12.79,.22),(30.3,.14),(68.1,-.113),(99.6,.087)]:
        ir[round(SR*distance/SPEED)] += level
    reflections = band(sig.oaconvolve(direct,ir)[:n],95,2900)
    shade = np.clip((d-7)/20,0,1)
    dry += shade*(band(dry,112,1640)-dry)
    # In the heaviest rain the recorder turns from the pavilion toward
    # the edge of the roof before looking back at the last phrase.
    facing = path(n,(0,.86),(14,.86),(20,1),(27,.95),(37,.65),(49,.94),
                  (61,1),(69,.63),(77,.41),(82,.51),(89,.89),(102,.84))
    return facing*17*dry/np.hypot(6,d) + reflections*19/np.hypot(15,d)


def surroundings(src,n):
    def clip(key, start, seconds, lo, hi, rate=1):
        return unit(band(cut(src[key],start,seconds,rate=rate),lo,hi))

    # One continuous take of wind. Two overlapping colonies come in and out
    # of earshot. The isolated field cricket falls quiet as footsteps arrive.
    trees = clip('0904',36.6,LENGTH,155,6410,.864)
    trees *= path(n,(0,.73),(25,.52),(50,.78),(70,.32),(85,.55),(105,.86))
    insects = np.zeros(n)
    for at,start,length,rate,level in [
            (0,1.06,48.8,.926,.292),(31,4.31,48.5,.815,.172),(69.8,.9,46.2,.981,.314)]:
        swarm = clip('3002',start,length,3100,9100,rate)
        put(insects,at,fade(swarm,1.4 if not at else 14,14 if at<65 else 1.7),level)
    for at,start,length,rate,level in [
            (.08,11.4,5.38,.963,.335),(10.82,2.6,8.64,1.028,.213),
            (26.74,19.1,8.46,.935,.145),(44.72,4.76,8.3,.992,.226),
            (78.21,17.86,8.6,1.019,.148),(97.11,.7,12.69,.967,.286)]:
        cricket = clip('1020',start,length,2970,7820,rate)
        put(insects,at,fade(cricket,.53,1.32),level)

    # A wet walk, close to the mic. The tram crossing the river already
    # contains the change of pitch and a distant decay in the field take.
    close = np.zeros(n)
    for at,start,length,level in [(9.4,2.11,5.6,.32),(29.2,9.8,4.5,.235),(96.1,19,6.49,.259)]:
        put(close,at,fade(clip('0854',start,length,206,4860),.44,.65),level)
    deck = clip('1516',12.107,4.8,148,2160,.927)
    put(close,54.44,fade(deck,.24,.63),.231)
    water = clip('1445',110,63,219,3760)
    put(close,21.14,fade(water,9,20),.226)
    rail = clip('0278',.025,14,93,2020,.924)
    put(close,32.15,fade(rail,.52,2.3),1.43)

    # A distant shower crosses the island and reaches the hard terrace.
    # After it passes, water keeps falling from the canopy.
    rain = np.zeros(n)
    here = clip('1019',14.06,65,182,8350)
    shelter = path(len(here),(0,0),(12,.095),(19,.19),(27,.55),(38,.85),
                   (43,1.26),(50,1.03),(56,.54),(62,.135),(65,0))
    put(rain,32.76,here*shelter)
    put(rain,86.59,fade(clip('0555',.12,28.97,148,7120),7.1,6.3),.512)
    return trees + insects + close + rain


def cabinet(track):
    # A single small full-range driver behind a cloth grille. Roll off bass,
    # let the cabinet reinforce the low midrange, and keep a soft ceiling on
    # the hardest raindrops. Receiver orientation is applied live.
    x = band(track,151,8680)
    x += .247*band(x,176,443,order=1)
    return np.tanh(unit(x)*.124)


def orchard(src):
    n = to_samples(LENGTH)
    air = surroundings(src,n)
    instrument = pavilion(np.random.default_rng(6327),n)
    mix = air + .547*loudness_rms(air)/loudness_rms(instrument)*instrument
    bank = Bank('archive',bitrate=80)
    bank.add('orchard',cabinet(mix),overlap=1.46)
    return bank
