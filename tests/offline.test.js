import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { Script } from 'node:vm'

execFileSync(process.execPath,['scripts/offline.js'])
const html=readFileSync('dist/GeoFill.html','utf8')
const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]

test('offline preview has no network or module dependency',()=>{
  assert.doesNotMatch(script,/^import |^export |fetch\(/m)
  assert.doesNotMatch(html,/(?:src|href)="\.\//)
  assert.match(html,/data:image\/svg\+xml;base64,/)
})

// Smoke-test bundled event handlers with DOM and canvas test doubles.
// Visual appearance and real pointer hit testing still require a browser.
function environment(){
  const els=new Map(), frames=[]
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
    get(obj,k){return obj[k]??(()=>{})}
  })
  class Element {
    constructor(){
      this.style={setProperty(){}}
      this.classList={toggle(){}}
      this.clientWidth=980; this.clientHeight=360
      this.value=''
    }
    querySelector(){return new Element()}
    querySelectorAll(){return [new Element(),new Element(),new Element()]}
    set innerHTML(html){
      this.html=html
      for(const [,id] of html.matchAll(/ id="([^"]+)"/g))els.set(id,new Element())
    }
    get innerHTML(){return this.html}
    getContext(){return ctx}
    toDataURL(){return 'data:image/png;base64,test'}
    setAttribute(){}
    insertAdjacentHTML(){}
    showModal(){this.open=true}
    close(){this.open=false;this.onclose?.()}
    focus(){}
    click(){this.onclick?.({target:this})}
  }
  const document=new Element()
  document.innerHTML=html.replace(script,'')
  document.getElementById=id=>els.get(id)
  document.querySelectorAll=()=>[]
  document.createElement=()=>new Element()
  const globals={
    document,window:{addEventListener(){}},location:new URL('file:///GeoFill.html'),
    matchMedia:()=>({matches:true,addEventListener(){}}),performance,
    URL,URLSearchParams,console,devicePixelRatio:1,Path2D:class {moveTo(){} lineTo(){} closePath(){}},
    requestAnimationFrame:f=>frames.push(f),setTimeout(){},clearTimeout(){}
  }
  return {globals,get:document.getElementById,tick:()=>frames.shift()?.(performance.now()+1000)}
}

test('offline workflow loads, swaps, changes units, renders the map, scores a guess and exports',async()=>{
  const {globals,get,tick}=environment()
  await new Script('(async()=>{'+script+'})()').runInNewContext(globals)
  tick()
  assert.match(get('statement').innerHTML,/19\.18%/)
  get('swap').click();tick()
  assert.match(get('detail').innerHTML,/21\.37%/)
  get('metric').onchange({target:{value:'land'}});tick()
  assert.match(get('from').innerHTML,/1,557,507/)
  get('map').click();tick()
  assert.equal(get('world').hidden,false)
  get('compare').click();tick()
  get('add').click()
  get('options').onclick({target:{closest:()=>({dataset:{id:'JP'}})}})
  get('done').click();tick()
  assert.match(get('from').innerHTML,/2 countries/)
  get('games').click();get('guess').click()
  assert.doesNotMatch(get('content').innerHTML,/points/)
  get('prediction').value='40'
  get('reveal').click()
  assert.match(get('content').innerHTML,/40%/)
  get('watch').click();tick()
  get('share').click()
  assert.match(get('save').href,/^data:image\/png/)
  get('close').click()
  get('games').click();get('match').click()
  assert.equal(get('reveal').disabled,true)
  for (const id of ['VA','MC']){
    get('pool').onclick({target:{closest:()=>({dataset:{pick:id}})}})
  }
  assert.equal(get('reveal').disabled,false)
  get('reveal').click();tick()
  assert.match(get('content').innerHTML,/points/)
})

test('shared pairs validate IDs, deduplicate sources and handle extreme overflow',async()=>{
  const {globals,get,tick}=environment()
  globals.location=new URL('http://localhost/?from=RU,RU&to=VA&area=total')
  await new Script('(async()=>{'+script+'})()').runInNewContext(globals)
  tick()
  assert.match(get('from').innerHTML,/Russia/)
  assert.match(get('detail').innerHTML,/38,859,650/)
  get('swap').click();tick()
  assert.doesNotMatch(get('statement').innerHTML,/>0%/)
})
