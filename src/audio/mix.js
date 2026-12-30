import { clamp, SOUND_SPEED, pressure, relative } from './acoustics.js'

const level = (ctx, to, amount) => {
  const node = ctx.createGain()
  node.gain.value = amount
  node.connect(to)
  return node
}

const filter = (ctx, to, cutoff) => {
  const node = ctx.createBiquadFilter()
  node.type = 'lowpass'
  node.frequency.value = cutoff
  node.Q.value = -3
  node.connect(to)
  return node
}

export function slew(param, value, now, seconds = .04) {
  param.setTargetAtTime(value, now, seconds)
}

// Two synthetic early/late reflection fields. Room first taps correspond to
// sightlines in the studio and nearby partitions. Outside returns belong to
// trees and opposite façades, never an implausibly near ceiling.
function impulse(ctx, exterior) {
  const sr = ctx.sampleRate
  const decay = exterior ? 1.2 : .38
  const distances = exterior ? [10,24,32,47,79,91] : [2.8,4.1,5.7,7.1,8.3,10.3,13.35]
  const ir = ctx.createBuffer(2, Math.floor(sr*decay), sr)
  let seed = exterior ? 3067 : 97
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let channel = 0; channel < 2; channel++) {
    const samples = ir.getChannelData(channel)
    let energy = 0, wall = 0
    for (let i = Math.floor(sr*(exterior ? .095 : .021)); i < samples.length; ++i) {
      wall += (.57 - i/samples.length*.48) * (rand()*2-1-wall)
      samples[i] = wall * Math.exp(-6.908*i/samples.length)
      energy += samples[i]*samples[i]
    }
    const trim = .69 / Math.sqrt(energy)
    for (let i = 0; i < samples.length; ++i) samples[i] *= trim
    distances.forEach((length,i) => {
      const offset = Math.round(sr * (length/SOUND_SPEED + rand()*.0011))
      samples[offset] += (i%2 === channel ? .44 : -.26) / (1 + i*.45)
    })
  }
  return ir
}

function reflected(ctx, destination, exterior, prepare) {
  const conv = ctx.createConvolver()
  conv.normalize = false
  prepare(() => { conv.buffer = impulse(ctx, exterior) })
  conv.connect(filter(ctx, destination, exterior ? 3850 : 6800))
  return conv
}

function panner(ctx, to) {
  const p = ctx.createStereoPanner()
  p.connect(to)
  return p
}

// Use a head-relative position for HRTF. Both the camera and the floor can
// rotate around the habitat axis. We never modify a shared global listener.
function spatial(ctx, to) {
  const p = ctx.createPanner()
  if (!p.positionX) return panner(ctx, to)
  p.panningModel = 'HRTF'
  p.distanceModel = 'inverse'
  p.rolloffFactor = 0
  p.connect(to)
  return p
}

function point(p, rel, now) {
  if (p.pan) {
    slew(p.pan, rel.side*.83, now, .018)
  } else {
    slew(p.positionX, rel.side, now, .015)
    slew(p.positionY, rel.vertical, now, .015)
    slew(p.positionZ, -rel.front, now, .015)
  }
}

// Thrash-free fader. Recording changes on moving sources are sparse, even
// with 144 Hz visuals. Web Audio performs the continuous interpolation.
function fader(param, threshold) {
  let last = Infinity
  return (value, now, lag) => {
    if (Math.abs(last-value) > threshold || (value === 0 && value !== last)) {
      slew(param, value, now, lag)
      last = value
    }
  }
}

function compressor(ctx, output) {
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -9
  limiter.knee.value = 6
  limiter.ratio.value = 7
  limiter.attack.value = .002
  limiter.release.value = .15
  limiter.connect(output)
  return limiter
}

export function createMixer(ctx, destination = ctx.destination, portable=false, deferReflections=false) {
  // Context activation needs the trusted gesture. The two impulse
  // responses can be prepared independently while recordings load.
  // Offline rendering and browsers without idle callbacks stay synchronous.
  const pending = []
  const prepare = deferReflections && globalThis.requestIdleCallback
    ? run => pending.push(run) : run => run()
  function next() {
    if (!pending.length) return
    pending.shift()()
    if (pending.length) requestIdleCallback(next)
  }

  const master = level(ctx, destination, 0)
  const sum = level(ctx, compressor(ctx, master), 1.345)

  // Enclosed and outside sources have independent sends. A sliding door
  // attenuates the street's reflections along with its direct sound.
  const apert = level(ctx, sum, 0)
  const shade = filter(ctx, apert, 1100)
  const sky = panner(ctx, shade)
  const outside = level(ctx, shade, 1)
  const local = level(ctx, sum, 1)
  const roomSend = level(ctx, reflected(ctx, sum, false, prepare), .2)
  const streetSend = level(ctx, reflected(ctx, shade, true, prepare), .224)
  if (pending.length) requestIdleCallback(next)
  // Skylit halls use both the short wall returns and the longer façade
  // tail. Their direct sources sit inside the street aperture.
  const vault = level(ctx, local, 1)
  vault.connect(level(ctx, streetSend, 1.81))
  local.connect(roomSend)
  outside.connect(streetSend)

  const clips = Object.create(null)
  const moving = new Set()
  const tracks = new Map()
  const gainApert = fader(apert.gain, .0001)
  const freqApert = fader(shade.frequency, 2)
  const aim = fader(sky.pan, .001)
  const roomWet = fader(roomSend.gain, .001)
  let count = 0,generated = 0

  function openView(mask, now) {
    gainApert(mask.gain, now, .067)
    freqApert(mask.cutoff, now, .057)
    aim(mask.pan, now, .028)
    roomWet(mask.room, now, .093)
  }

  function loop(name, route, origin, source) {
    const clip = clips[source]
    if (!clip?.loop) return null
    const voice = ctx.createBufferSource()
    const bus = route === 'street' || route === 'point' ? outside : route === 'sky' ? sky :
      route === 'vault' || route === 'fixture' ? vault : local
    const speaker = route === 'speaker' || route === 'fixture' || route === 'point'
    const pan = speaker && !portable ? spatial(ctx, bus) : panner(ctx, bus)
    const lowpass = filter(ctx, pan, 13200)
    const gain = level(ctx, lowpass, 0)
    voice.buffer = clip.buffer
    voice.loop = true
    voice.loopStart = clip.offset
    voice.loopEnd = clip.offset + clip.duration
    voice.connect(gain)
    const track = {
      voice, name, trim:clip.gain, speaker, last: ctx.currentTime,
      amp: fader(gain.gain, .00009), tone: fader(lowpass.frequency, 22),
      side: speaker ? (rel,now) => point(pan,rel,now) : fader(pan.pan, .003),
      rate: fader(voice.playbackRate, .0006)
    }
    tracks.set(name, track)
    // Per-cue start times differ, so independent winds and birds never reset
    // together when returning through an entrance. A timed broadcast retains
    // its own start time after its inaudible voice has been released.
    const phase = (ctx.currentTime - (origin ?? -clip.offset*7.32)) % clip.duration
    voice.start(ctx.currentTime, clip.offset + phase)
    voice.onended = () => {
      voice.disconnect()
      gain.disconnect()
      lowpass.disconnect()
      pan.disconnect()
    }
    return track
  }

  function set(now, name, route, gain, pan=0, hz=13800, rate=1, tau=.105, origin, source=name) {
    const track = tracks.get(name) || (gain > .00017 && loop(name, route, origin, source))
    if (!track) return
    if (gain > .00015) track.last = now
    track.amp(track.trim * gain, now, tau)
    if (!gain) return
    track.side(track.speaker ? pan : clamp(pan,-1,1), now, .028)
    track.tone(hz, now, .066)
    track.rate(rate, now, .077)
  }

  function once(view, name, volume, { position, pan = 0, rate = 1, wet = false,
                radius=1.8, hz=13500, seconds, spatialize=true, move, trace, hall=false,
                slice, delay=0 } = {}) {
    const clip = clips[name]
    if (!clip || clip.loop && !slice || moving.size >= 20 || !(volume > 0)) return
    const offset=slice?.from??0,duration=slice?.length??clip.duration
    if (offset<0 || duration<=0 || offset+duration>clip.duration) return
    const now = ctx.currentTime
    const emitter = position && {
      x:position.x ?? position[0], y:position.y ?? position[1], z:position.z ?? position[2]
    }
    const rel = emitter && trace ? trace(view,emitter) : relative(view,emitter)
    const direct = rel.gain ?? 1
    const lag = rel.distance/SOUND_SPEED + delay
    if (lag > 1.75 || volume*pressure(rel.distance,radius) < .0006) return
    const bus = hall ? vault : wet ? outside : local
    const target = position && spatialize && !portable ? spatial(ctx,bus) : panner(ctx,bus)
    const dull = filter(ctx, target, hz * (.18+.82*direct))
    const gain = level(ctx, dull, clip.gain * volume * direct * pressure(rel.distance, radius))
    const voice = ctx.createBufferSource()
    voice.buffer = clip.buffer
    voice.playbackRate.value = seconds ? clamp(duration/seconds, .43, 2.3) : rate
    if (slice) {
      // A splash uses one transient from a longer water recording. Shape
      // the two cut points separately from the spatial attenuation.
      const start=now+lag,len=duration/voice.playbackRate.value
      const shape=level(ctx,gain,0)
      shape.gain.setValueAtTime(0,start)
      shape.gain.linearRampToValueAtTime(1,start+len*slice.rise)
      shape.gain.exponentialRampToValueAtTime(.54,start+len*slice.body)
      shape.gain.exponentialRampToValueAtTime(.0001,start+len)
      voice.connect(shape)
    } else voice.connect(gain)
    const cue = { emitter, voice, target, dull, gain, radius, hz, move, trace, at:now+lag, volume: clip.gain*volume }
    if (emitter) point(target, rel, now)
    else target.pan.value = pan
    moving.add(cue)
    voice.onended = () => {
      moving.delete(cue)
      voice.disconnect()
      gain.disconnect()
      dull.disconnect()
      target.disconnect()
    }
    voice.start(now + lag, clip.offset+offset, duration)
    count++
  }

  function poll(view, now) {
    for (const [id, track] of tracks) {
      if (now-track.last > 1.8) {
        track.voice.stop()
        tracks.delete(id)
      }
    }
    for (const cue of moving) {
      if (!cue.emitter) continue
      if (cue.move) cue.move(cue.emitter,Math.max(0,now-cue.at))
      const rel = cue.trace ? cue.trace(view,cue.emitter) : relative(view,cue.emitter)
      const direct = rel.gain ?? 1
      point(cue.target, rel, now)
      slew(cue.gain.gain, cue.volume * direct * pressure(rel.distance,cue.radius), now, .04)
      const freq = cue.hz * (.18+.82*direct) / (1 + .005 * rel.distance)
      slew(cue.dull.frequency, freq, now, .045)
    }
  }

  return {
    install(additions) {
      // No clip can play before both wet paths are ready.
      while (pending.length) pending.shift()()
      for (const clip of Object.values(additions)) {
        if (clip.generated) generated+=4*clip.buffer.length*clip.buffer.numberOfChannels
      }
      Object.assign(clips, additions)
      if (additions.plaza) clips.aisle=additions.plaza
    },
    ready: name => Boolean(clips[name]),
    openView, set, once, poll,
    setVolume(value) { slew(master.gain, value, ctx.currentTime, value ? .083 : .008) },
    stats: () => ({ tracks:tracks.size, voices:moving.size, played:count,generated }),
    dispose() {
      pending.length = 0
      for (const { voice } of moving) voice.stop()
      for (const { voice } of tracks.values()) voice.stop()
      master.disconnect()
    }
  }
}
