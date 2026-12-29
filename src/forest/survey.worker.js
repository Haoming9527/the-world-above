import {expand} from './plan.js'

self.onmessage=event=>{
  const {plots,compact}=event.data
  const plan=expand(plots,compact)
  self.postMessage(plan,[plots.buffer,plan.density.buffer,...plan.tiles.map(t=>t.data.buffer)])
}
