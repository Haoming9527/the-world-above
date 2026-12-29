"""Original mechanics, wind and partials of the suspended ceramic signals."""
import numpy as np

from dsp import SR, to_samples, rng, unit, band, fade


def timeline(seconds):
    return np.arange(to_samples(seconds), dtype=float) / SR


def strike(seconds, fundamental, modes, impact=0.007):
    t = timeline(seconds)
    y = np.zeros_like(t)
    for ratio, gain, tau in modes:
        f = ratio * fundamental
        phase = 2 * np.pi * f * (t + .000031 * (1 - np.exp(-t/.021)))
        # Different damping constants let the ceramic partials drift apart.
        y += gain * np.exp(-t/tau) * np.sin(phase)
    noise = band(rng.standard_normal(len(t)), 630, 5250)
    return y * (1 - np.exp(-t/.002)) + noise * np.exp(-t/impact) * .12


def motor(seconds, root=45):
    t = timeline(seconds)
    # A quiet stator, with a much louder but diffuse driven belt.
    wheel = np.minimum(1, np.minimum(t/.24, (seconds-t)/.27))
    wheel = wheel * wheel * (3 - 2 * wheel)
    w = np.cumsum(2 * np.pi * root * (.4 + .6 * wheel) / SR)
    body = np.sin(2*w) + .32 * np.sin(3.02*w) + .22 * np.sin(8*w)
    grit = unit(band(rng.standard_normal(len(t)), 130, 1900))
    shush = unit(band(rng.standard_normal(len(t)), 650, 5540))
    return (.5 * body + grit * (.74 + .06 * np.sin(.38*w)) + .18 * shush) * wheel


def rollers(track, length):
    y = motor(length, root=49)
    y += .58 * fade(unit(track), .115, .21)
    catch = strike(.14, 147, [(1, .9, .030), (2.3, .42, .018), (7.34, .3, .006)])
    y[-len(catch):] += catch * 3.5
    y[:len(catch)] += catch * 1.34
    return y


def pressure(seconds):
    """Broad, low air-handler bed. Decoupled from the time of day."""
    t = timeline(seconds)
    flow = band(rng.standard_normal(len(t)), 64, 1050, order=3)
    plenum = band(rng.standard_normal(len(t)), 38, 162, order=3)
    fan = (np.sin(2*np.pi*84*t + .43*np.sin(.7*t)) +
           .5*np.sin(2*np.pi*128*t + .34*np.sin(.47*t)))
    return (.58 * unit(flow) + unit(plenum) + .12 * fan) * (.86 + .07*np.sin(1.13*t+.8))


def vehicle(seconds, fundamental, land):
    t = timeline(seconds)
    fm = .2 * np.sin(2*np.pi*t*1.058) + .35 * np.sin(2*np.pi*t*.374)
    phase = 2*np.pi*fundamental*t + fm
    whine = (.35*np.sin(phase) + .08*np.sin(phase*2.002) +
             .042*np.sin(phase*5) + .05*np.sin(phase*1.036))
    rush = band(rng.standard_normal(len(t)), 58 if land else 119, 2380, order=2)
    swirl = band(rng.standard_normal(len(t)), 57, 312, order=3)
    envelope = .95 + .03*np.cos(phase*.5) + .06*np.cos(phase*.25)
    return (.50 * unit(rush) + unit(swirl) + whine) * envelope


def heel(seconds, shoe, damping):
    """Brief low-frequency excitation of a sole and the surface under it."""
    t = timeline(seconds)
    tone = np.exp(-t/.037)*np.sin(2*np.pi*shoe*t + (1-np.exp(-t/.02)))
    shuff = unit(band(rng.standard_normal(len(t)), 61, 350))
    pressure = tone + .72 * shuff * np.exp(-t/.047)
    return unit(pressure * (1 - np.exp(-t/.005))) * damping


def add_signals(bank):
    ceramic = [(1, 1, .30), (1.006, .16, .26), (2.67, .155, .17),
               (4.42, .054, .087), (6.112, .014, .046)]
    metal = [(1, .6, .048), (2.29, .56, .023), (4.74, .26, .012),
             (7.33, .29, .01)]
    first = strike(1.46, 701, ceramic)
    second = strike(1.07, 467.3, ceramic)
    first[-len(second):] += second * .79
    bank.add('chime', first, release=.12)
    bank.add('bell', strike(1.12, 912, ceramic))
    bank.add('call', strike(.46, 595, metal))
    bank.add('switch', strike(.15, 238, metal, .003), attack=.001)
    bank.add('latch', strike(.26, 166, metal), attack=.002)
