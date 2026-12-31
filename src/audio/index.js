import { createMixer } from './mix.js'
import { createLoader } from './buffers.js'
import { createField } from './field.js'

// Construction is silent. Call unlock() from the same trusted action as
// pointer lock / first touch. The render loop never waits for an asset.
export function createAudio({ portable } = {}) {
  portable ??= Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches ||
    (globalThis.navigator?.deviceMemory && navigator.deviceMemory <= 4))
  let ctx, mixer, field, loader
  let enabled = true, dead = false, resumeAfterHide = false
  let suspension, request, lastState

  function pause() {
    if (!ctx) return
    mixer.setVolume(0)
    clearTimeout(suspension)
    suspension = setTimeout(() => {
      if (!dead && (!enabled || document.hidden)) ctx.suspend().catch(() => {})
    }, 97)
  }

  function wake() {
    clearTimeout(suspension)
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    mixer.setVolume(1)
  }

  function visibility() {
    if (dead || !enabled || !ctx) return
    if (document.hidden) {
      resumeAfterHide = ctx.state === 'running'
      pause()
    } else if (resumeAfterHide) {
      resumeAfterHide = false
      wake()
    }
  }

  function unlock() {
    if (dead || !enabled) return Promise.resolve(false)
    if (!ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Context) return Promise.resolve(false)
      try {
        ctx = new Context({ latencyHint:'interactive' })
        mixer = createMixer(ctx,ctx.destination,portable,true)
        field = createField(ctx,mixer)
        loader = createLoader(ctx,mixer.install,portable)
        document.addEventListener('visibilitychange', visibility)
      } catch {
        ctx?.close().catch(() => {})
        ctx = null
        return Promise.resolve(false)
      }
    }
    wake()
    if (!request || loader.status().missing.length) request = loader.start()
    if (lastState) update({ ...lastState, distance:0, bikeEvent:null })
    return request
  }

  function update(state) {
    lastState = state
    if (!ctx || dead || !enabled || document.hidden) return
    const view = field.update(state)
    loader.update(view)
  }

  function setEnabled(on) {
    if (dead) return
    enabled = !!on
    if (!enabled) pause()
    else if (ctx && !dead) unlock()
  }

  function play(name, worldXYZ, gain=1, durationOverrideSeconds) {
    if (ctx && enabled && !dead && !document.hidden) {
      field.play(name,worldXYZ,gain,durationOverrideSeconds)
    }
  }

  function dispose() {
    if (dead) return
    dead = true
    clearTimeout(suspension)
    if (ctx) {
      document.removeEventListener('visibilitychange',visibility)
      loader.dispose()
      mixer.dispose()
      ctx.close().catch(() => {})
    }
  }

  return { unlock, setEnabled, update, play, dispose,
    status: () => ({ enabled, portable, state: ctx?.state || 'locked', ...loader?.status(), ...mixer?.stats() }) }
}
