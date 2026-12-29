import { banks, sampleRate } from './cues.js'

// The published MP3s contain unrelated sounds separated by silent guards.
// A second guard repeats the beginning of each loop after its nominal end.
// Splice that guard back into the start *after* decoding so codec-block
// differences and inconsistent gapless handling cannot produce regular ticks.
export function indexBank(name, buffer) {
  const { frames, cues } = banks[name]
  const ratio = buffer.sampleRate / sampleRate
  const excess = buffer.length / ratio - frames
  if (excess < -32 || excess > 3456) throw new Error('Truncated or invalid audio bank ' + name)
  const pad = excess > 576 ? Math.min(1105, excess) : 0
  const clips = {}
  for (const [cue, [frame, count, gain, loop]] of Object.entries(cues)) {
    const start = Math.round((frame+pad)*ratio), size = Math.round(count*ratio)
    if (loop) {
      const n = Math.floor(.092*buffer.sampleRate)
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const raw = buffer.getChannelData(channel)
        for (let i = 0; i < n; i++) {
          const t = i/n
          const k = t*t*(3-2*t)
          raw[start+i] = raw[start+i]*k + raw[start+size+i]*(1-k)
        }
      }
    }
    clips[cue] = { buffer, offset: start/buffer.sampleRate, duration: size/buffer.sampleRate, gain, loop }
  }
  return clips
}

export function createLoader(context, ready, portable=false) {
  // Decoding directly at the asset rate avoids upsampling resident buffers
  // to e.g. 96 kHz on a professional interface or a phone.
  const rate = portable ? 24000 : sampleRate
  const decoder = typeof OfflineAudioContext !== 'undefined'
    ? new OfflineAudioContext(2, 1, rate) : context
  const abort = new AbortController()
  const jobs = new Map()
  const failed = new Set()
  let bytes = 0
  let resident = 0
  let decoded = 0

  async function request(name) {
    try {
      const response = await fetch('/audio/' + name + '.mp3', {
        signal: abort.signal, priority: name === 'room' ? 'auto' : 'low'
      })
      if (!response.ok) throw new Error('Audio HTTP ' + response.status)
      const raw = await response.arrayBuffer()
      bytes += raw.byteLength
      const audio = await decoder.decodeAudioData(raw)
      if (abort.signal.aborted) return false
      ready(indexBank(name, audio))
      failed.delete(name)
      decoded++
      resident += audio.numberOfChannels * audio.length * 4
      return true
    } catch {
      // Keep all other layers available if one file is missing. Retry on the
      // next explicit unlock, never in response to the continuous scene loop.
      if (!abort.signal.aborted) failed.add(name)
      return false
    }
  }
  function get(name) {
    if (!jobs.has(name)) jobs.set(name, request(name))
    return jobs.get(name)
  }
  return {
    start() {
      for (const name of failed) jobs.delete(name)
      const near = get('room')
      get('horizon')
      get('garden')
      near.then(() => {
        if (abort.signal.aborted) return
        get('calls')
        get('crossing')
      })
      return near
    },
    // Room visits alone never request the bedside field recording.
    update(view) {
      if (view.radio) get('archive')
      if (view.nearDistrict) get('district')
      if (view.day < .985 || view.sunset > .07) get('dusk')
      if (view.zone === 'street' || view.zone === 'hall' || view.zone === 'elevator' ||
          view.zone === 'away' && view.height < 170 || view.ride) {
        get('quay')
        get('line')
      }
    },
    status: () => ({ bytes, resident, decoded, missing: Array.from(failed) }),
    dispose: () => abort.abort()
  }
}
