import { byId } from './areas.js'

export const clamp = (x, min=0, max=1) => Math.max(min, Math.min(max, x))
export const number = (x, decimals=2) => x.toLocaleString('en-US', {maximumFractionDigits:decimals})
export const area = value => number(value) + ' km²'
export function ratioText(value) {
  if (value > 0 && value < .01) return value.toLocaleString('en-US',{maximumSignificantDigits:2,useGrouping:false})
  return number(value)
}
export const percent = fraction => ratioText(fraction * 100) + '%'

// Use thousandths of a km² so repeated decimal areas leave no phantom container.
export function compare(ids, target, metric='total', values) {
  const units = id => Math.round((values ? values[id] : byId[id][metric]) * 1000)
  const volume = ids.reduce((sum,id) => sum + (Object.hasOwn(byId,id) ? units(id) : 0), 0)
  if (!target || !Object.hasOwn(byId, target)) {
    return { source: volume / 1000, target: 0, ratio: 0, full: 0, fraction: 0, remainder: 0, short: 0 }
  }
  const capacity = units(target)
  const full = Math.floor(volume / capacity)
  const rest = volume % capacity
  return {
    source: volume / 1000, target: capacity / 1000,
    ratio: volume / capacity, full, fraction: rest / capacity,
    remainder: rest / 1000, short: Math.max(0, capacity - volume) / 1000
  }
}

// A large pour has one representative stack and one exact, partial vessel.
export function vessels({full, fraction}) {
  const count = full + (fraction > 0 ? 1 : 0)
  if (count <= 10) return Array(Math.max(1,count)).fill(1)
  return fraction > 0 ? [full, 1] : [full]
}

export const MAX_SCROLL_HEIGHT = 1_000_000

export function copyCount({full, fraction}) {
  return Math.max(1, full + (fraction > 0 ? 1 : 0))
}

export function copyFill(index, total, comparison, progress) {
  if (progress <= 0) return 0
  if (progress >= 1) return index === total - 1 && comparison.fraction > 0 ? comparison.fraction : 1
  const filled = progress * comparison.ratio
  if (index + 1 <= filled) return 1
  if (index < filled) return clamp(filled - index)
  return 0
}

export function gridLayout(count, w, h, {minCell = 13, virtualCell = 18, scrollable = true} = {}) {
  const safeW = Math.max(1, w), safeH = Math.max(1, h)
  const fitCols = count === 1 ? 1 : Math.max(1, Math.min(count, Math.ceil(Math.sqrt(count * safeW / safeH))))
  const fitRows = Math.ceil(count / fitCols)
  const fitCw = safeW / fitCols
  const fitCh = safeH / fitRows

  if (count <= 10 || (fitCw >= minCell && fitCh >= minCell)) {
    return {
      count, cols: fitCols, rows: fitRows, cw: fitCw, ch: fitCh,
      virtual: false, truncated: false,
      contentHeight: safeH, scrollHeight: safeH,
      maxLogicalScroll: 0, maxDomScroll: 0
    }
  }

  if (!scrollable) {
    if (fitCw >= 7 && fitCh >= 7) {
      return {
        count, cols: fitCols, rows: fitRows, cw: fitCw, ch: fitCh,
        virtual: false, truncated: false,
        contentHeight: safeH, scrollHeight: safeH,
        maxLogicalScroll: 0, maxDomScroll: 0
      }
    }
    const cols = Math.max(1, Math.floor(safeW / 11))
    const rows = Math.max(1, Math.floor(safeH / 11))
    return {
      count, cols, rows, cw: safeW / cols, ch: safeH / rows,
      virtual: false, truncated: true,
      contentHeight: safeH, scrollHeight: safeH,
      maxLogicalScroll: 0, maxDomScroll: 0
    }
  }

  const cols = Math.max(1, Math.floor(safeW / virtualCell))
  const cw = safeW / cols
  const ch = Math.max(virtualCell, Math.min(26, cw))
  const rows = Math.ceil(count / cols)
  const contentHeight = rows * ch
  const scrollHeight = Math.min(contentHeight, MAX_SCROLL_HEIGHT)
  return {
    count, cols, rows, cw, ch,
    virtual: true, truncated: false,
    contentHeight, scrollHeight,
    maxLogicalScroll: Math.max(0, contentHeight - safeH),
    maxDomScroll: Math.max(0, scrollHeight - safeH)
  }
}

const rad = Math.PI/180
export function bounds(rings) {
  let x=Infinity, y=Infinity, right=-Infinity, bottom=-Infinity
  for (const ring of rings) for (const [a,b] of ring) {
    x=Math.min(x,a); y=Math.min(y,b)
    right=Math.max(right,a); bottom=Math.max(bottom,b)
  }
  return { x,y,w:right-x,h:bottom-y }
}

export function signedArea(ring) {
  let area=0, prev=ring.at(-1)
  for (const p of ring) {
    area += prev[0]*p[1]-p[0]*prev[1]
    prev=p
  }
  return area/2
}

// Lambert azimuthal equal-area, centred on the largest polygon. Keep islands
// on the far side of the date line close to their neighbours.
export function silhouette(raw) {
  const rings = raw.map(r => r.map(([x,y])=>[x/10000*rad,y/10000*rad]))
  const main = rings.reduce((a,b)=>Math.abs(signedArea(a))>Math.abs(signedArea(b))?a:b)
  const box = bounds([main])
  const lon = box.x+box.w/2
  const lat = box.y+box.h/2
  const s = Math.sin(lat), c = Math.cos(lat)
  const projected = rings.map(r=>r.map(([a,b])=>{
    const u=Math.cos(b), v=Math.sin(b), f=Math.cos(a-lon)
    const k=Math.sqrt(2/Math.max(1e-9,1+s*v+c*u*f))
    return [k*u*Math.sin(a-lon), k*(s*u*f-c*v)]
  }))
  // Omit distant minor outliers from the close-up only.
  const largest = projected[rings.indexOf(main)]
  const span = bounds([largest])
  const cutoff = Math.max(.025,Math.hypot(span.w,span.h)*1.05)
  const big = Math.abs(signedArea(largest)) * .015
  return projected.filter(ring => Math.abs(signedArea(ring))>=big ||
    ring.some(([x,y])=>Math.hypot(x,y)<cutoff))
}

// Intersect vertical scan lines with every ring. Even-odd pairing includes
// archipelagos and excludes lakes. Solve the moving surface for a requested
// area rather than setting its height as a percentage of the bounding box.
export function measure(rings, box=bounds(rings), resolution=360) {
  const dx=box.w/resolution
  const columns=Array.from({length:resolution},()=>[])
  for(const ring of rings) {
    let a=ring.at(-1)
    for(const b of ring) {
      const l=(Math.min(a[0],b[0])-box.x)/dx-.5
      const r=(Math.max(a[0],b[0])-box.x)/dx-.5
      for(let i=Math.ceil(l); i<r; i++){
        const x=box.x+dx*(i+.5)
        columns[i].push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]))
      }
      a=b
    }
  }
  const spans=[]
  let total=0
  columns.forEach((ys,i)=>{
    ys.sort((a,b)=>a-b)
    for(let j=1;j<ys.length;j+=2) {
      spans.push(i,ys[j-1],ys[j])
      total+=ys[j]-ys[j-1]
    }
  })
  function below(level,wave) {
    let sum=0
    for(let i=0;i<spans.length;i+=3){
      sum+=Math.max(0,spans[i+2]-Math.max(spans[i+1],level+(wave?.[spans[i]]??0)))
    }
    return sum/total
  }
  function surface(fill,wave) {
    let top=box.y-box.h*.1, bottom=box.y+box.h*1.1
    for(let i=0;i<20;i++){
      const mid=(top+bottom)/2
      if(below(mid,wave)>fill) top=mid
      else bottom=mid
    }
    return (top+bottom)/2
  }
  return {surface,below,resolution,total:total*dx}
}
