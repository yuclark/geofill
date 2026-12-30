import { countries,byId } from './areas.js'
import flags from './flags.js'
import { icon,addIcons } from './icons.js'
import { area,compare,percent,ratioText,clamp,number } from './engine.js'
import { loadAtlas,fit,drawGroup } from './liquid.js'

import { worldView } from './map.js'
let world
const $=id=>document.getElementById(id)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const state={ids:['PH'],target:'MN',metric:'total',mode:'compare',progress:0,playing:false,speed:1}
let ready=false, frame=0, last=0, messageTimer, value
const flag=id=>'<img class="flag" src="'+flags[id]+'" alt="">'
const name=id=>byId[id].name
const sourceName=()=>state.ids.length===1?name(state.ids[0]):state.ids.length+' countries'
const article=id=>['PH','US','GB','NL','AE','BS','MV','SC','DO','CF','CZ','CD','CG','GM','SB','MH'].includes(id)?'the '+name(id):name(id)
const capital=s=>s[0].toUpperCase()+s.slice(1)
const sourceText=()=>state.ids.length===1?capital(article(state.ids[0])):sourceName()

function contours(){
  let lines=''
  for(let i=0;i<24;i++){
    const d=i*15
    lines+='<path d="M-50 '+(100+d)+' C'+(270+d)+' '+(-70+d)+' '+(-60+d)+' '+(420+d)+' '+(80+d)+' '+(530+d)+' S'+(440+d)+' '+(750+d)+' '+(145+d)+' 1040"/>'
  }
  $('terrain').innerHTML='<g transform="translate(-245 -10)">'+lines+'</g><g transform="translate(1745 875) rotate(180)">'+lines+'</g>'
}
function notify(text){
  $('notice').textContent=text
  clearTimeout(messageTimer)
  messageTimer=setTimeout(()=>$('notice').textContent='',3200)
}
function modal(title,html){
  $('modal-title').textContent=title
  $('content').innerHTML=html
  if(!$('modal').open) $('modal').showModal()
}
const close=()=>$('modal').close()

const aliases={GB:'uk britain england',US:'usa america',PH:'pilipinas',KR:'korea republic',CZ:'czechia',TR:'türkiye',VN:'viet nam',TL:'east timor',CD:'drc congo kinshasa',CI:'cote d ivoire',MM:'burma',SZ:'swaziland',VA:'holy see'}
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function choose(which){
  const add=which==='add'
  const from=which==='from'
  modal(add?'Combine countries':from?'Pour from':'Fill into',
    '<div class="chips" id="combined"></div><input id="query" type="search" autocomplete="off" placeholder="Search countries…" aria-label="Search countries"><div class="list" id="options"></div>'+
    (add?'<button class="primary wide" id="done">Done</button>':''))
  function update(){
    const q=normalize($('query').value.trim())
    const blocked=add?[...state.ids,state.target]:from?[state.target]:state.ids
    const items=countries.filter(c=>!blocked.includes(c.id)&&
      (normalize(c.name+' '+(aliases[c.id]||'')).includes(q)||c.id.toLowerCase()===q))
    if(q) items.sort((a,b)=>Number(b.id.toLowerCase()===q)-Number(a.id.toLowerCase()===q) ||
      Number(normalize(b.name).startsWith(q))-Number(normalize(a.name).startsWith(q)))
    $('options').innerHTML=items.map(c=>'<button data-id="'+c.id+'">'+flag(c.id)+c.name+
      '<small>'+area(c[state.metric])+'</small></button>').join('')||'<p>No other countries found.</p>'
    $('options').scrollTop=0
    $('combined').hidden=!add
    if(add) $('combined').innerHTML=state.ids.map(id=>'<button data-remove="'+id+'" '+
      (state.ids.length===1?'disabled':'')+'>'+name(id)+icon('close')+'</button>').join('')
  }
  $('combined').onclick=e=>{
    const button=e.target.closest('[data-remove]')
    if(button&&state.ids.length>1){
      state.ids=state.ids.filter(id=>id!==button.dataset.remove)
      update(); refresh(false)
    }
  }
  $('query').oninput=update
  $('query').onkeydown=e=>{if(e.key==='Enter') $('options').querySelector('button')?.click()}
  $('options').onclick=e=>{
    const id=e.target.closest('button')?.dataset.id
    if(!id) return
    if(add){
      state.ids.push(id)
      $('query').value=''
      update();refresh(false);$('query').focus()
    }else{
      if(from) state.ids=[id]
      else state.target=id
      close();refresh()
      if(state.mode==='map')world.focus(id)
    }
  }
  if(add) $('done').onclick=()=>{close();refresh()}
  $('query').focus()
  update()
}

function selector(el,id,label,amount){
  el.innerHTML=flag(id)+'<span><b>'+label+'</b><small>'+area(amount)+'</small></span>'+icon('down')
  el.title=label
}
function describe(){
  const {full,fraction,ratio}=value
  const p=state.progress
  const subject=sourceText()
  const dest=article(state.target)
  const verb=state.ids.length===1?' fills ':' fill '
  const partial=ratio<=1
  const result=partial?percent(p*ratio):ratioText(p*ratio)+'×'
  const statement=subject+verb+'<strong>'+result+'</strong> '+(partial?'of ':'')+dest
  if($('statement').innerHTML!==statement)$('statement').innerHTML=statement
  let detail
  if(ratio<1) detail=capital(dest)+' is <b>'+ratioText(1/ratio)+'×</b> the size of '+(state.ids.length===1?article(state.ids[0]):'the selected countries combined')+'.'
  else if(ratio===1) detail='An exact match in '+state.metric+' area.'
  else detail='<b>'+number(full)+'</b> full '+(full===1?'container':'containers')+
    (fraction?' and <b>'+percent(fraction)+'</b> of the next one.':' with nothing left over.')
  $('detail').innerHTML=detail
  $('amount').textContent=area(p===1?value.source:Math.round(value.source*p*100)/100)+' poured'
  $('timeline').value=Math.round(p*1000)
  $('timeline').style.setProperty('--p',p*100+'%')
  $('timeline').setAttribute('aria-valuetext',percent(p)+' poured')
}
function playback(){
  const action=state.playing?'Pause':state.progress>=1?'Replay':'Play'
  $('play').innerHTML=icon(action.toLowerCase())+action
  $('play').setAttribute('aria-label',action+' animation')
  $('scene').classList.toggle('pouring',state.playing)
}
function draw(time){
  if(!ready)return
  if(state.mode==='map')return world.render(time,value)
  const {ctx,w,h}=fit($('vessels'))
  const width=w*(w<620?.45:.41)
  const center=(w-Math.min(60,w*.13))/4
  const left=Math.max(0,center-width/2)
  drawGroup(ctx,{x:left,y:0,w:width,h},state.ids,value,state.progress,time,true)
  drawGroup(ctx,{x:w-left-width,y:0,w:width,h},[state.target],value,state.progress,time,false)
}
function animate(now){
  frame=0
  if(!ready)return
  const elapsed=Math.min(60,now-last)
  if(elapsed<30&&!state.playing&&!reduced.matches){schedule();return}
  last=now
  if(state.playing){
    const duration=2350+Math.min(7,Math.floor(value.ratio))*380
    state.progress=clamp(state.progress+elapsed*state.speed/duration)
    if(state.progress===1){
      state.playing=false
      playback()
    }
    describe()
  }
  draw(reduced.matches?0:now/1000)
  const rippling=state.progress>0&&(state.progress<1||value.fraction>0)
  if(state.playing||(rippling&&!reduced.matches&&!$('modal').open))schedule()
}
function schedule(){
  if(!frame)frame=requestAnimationFrame(animate)
}
function refresh(auto=true){
  value=compare(state.ids,state.target,state.metric)
  selector($('from'),state.ids[0],sourceName(),value.source)
  selector($('to'),state.target,name(state.target),value.target)
  $('from').setAttribute('aria-label','Pour from '+state.ids.map(name).join(', ')+', '+area(value.source))
  $('to').setAttribute('aria-label','Fill into '+name(state.target)+', '+area(value.target))
  $('metric').value=state.metric
  state.playing=ready&&auto&&!reduced.matches
  state.progress=state.playing?0:1
  playback();describe();schedule()
}
function setMode(mode){
  state.mode=mode
  $('world').hidden=mode!=='map'
  $('scene').hidden=mode!=='compare'
  for(const id of ['compare','map'])$(id).setAttribute('aria-pressed',mode===id)
  if(mode==='map')world.reset()
  schedule()
}
function random(){
  const sample=arr=>arr[Math.floor(Math.random()*arr.length)]
  const a=sample(countries.filter(c=>c.total>10000))
  const b=sample(countries.filter(c=>c.id!==a.id&&c.total>a.total*.22&&c.total<a.total*12))
  state.ids=[a.id];state.target=b.id;refresh();world?.reset()
}
function challenges(){
  modal('Challenges',
    '<button class="game" id="guess">'+icon('help')+'<span>Guess the fill<small>Predict how much one country will fill another.</small></span></button>'+
    '<button class="game" id="match">'+icon('target')+'<span>Fill to 100%<small>Combine countries to match the target area.</small></span></button>')
  $('guess').onclick=()=>round('guess')
  $('match').onclick=()=>round('match')
}

function round(type){
  const guess=type==='guess'
  const sample=items=>items[Math.floor(Math.random()*items.length)]
  const size=id=>byId[id][state.metric]
  const target=sample(countries.filter(c=>size(c.id)>120000&&size(c.id)<3500000)).id
  const pool=countries.filter(c=>size(c.id)<size(target))
  const picks=guess?[sample(pool.filter(c=>size(c.id)>size(target)*.08)).id]:[]
  const label=id=>flag(id)+'<b>'+name(id)+'</b>'
  modal(guess?'Guess the fill':'Fill to 100%',
    '<p>'+(guess?'How much of '+article(target)+' will '+article(picks[0])+' fill?':
      'Combine two or more countries to fill '+article(target)+' as closely as possible.')+
    ' Using '+state.metric+' area.</p><div class="pair">'+(guess?label(picks[0])+' → ':'')+label(target)+'</div>'+
    (guess?'<strong id="estimate">50%</strong><input id="prediction" type="range" min="0" max="100" value="50" aria-label="Your guess">':
      '<div class="chips" id="picks"></div><input type="search" id="country" aria-label="Find a country" placeholder="Find a country…"><div id="pool" class="list"></div>')+
    '<button id="reveal" class="primary wide">'+(guess?'Reveal fill':'Check my combination')+'</button>')
  function list(){
    const query=normalize($('country').value.trim())
    $('pool').innerHTML=pool.filter(c=>!picks.includes(c.id)&&normalize(c.name+' '+c.id).includes(query))
      .map(c=>'<button data-pick="'+c.id+'">'+label(c.id)+icon('plus')+'</button>').join('')||'<p>No matches.</p>'
    $('picks').innerHTML=picks.map(id=>'<button data-pick="'+id+'">'+name(id)+icon('close')+'</button>').join('')
    $('reveal').disabled=picks.length<2
  }
  if(guess){
    $('prediction').style.setProperty('--p','50%')
    $('prediction').oninput=e=>{
      const display=e.target.value+'%'
      $('estimate').textContent=display
      e.target.style.setProperty('--p',display)
    }
  }else{
    $('country').oninput=list
    $('picks').onclick=$('pool').onclick=e=>{
      const id=e.target.closest('button')?.dataset.pick
      if(!id)return
      if(picks.includes(id))picks.splice(picks.indexOf(id),1)
      else picks.push(id)
      $('country').value=''
      list()
      $('country').focus()
    }
    list()
  }
  $('reveal').onclick=()=>{
    const expected=guess?Number($('prediction').value):100
    const result=compare(picks,target,state.metric).ratio
    const off=Math.abs(result*100-expected)
    const points=Math.max(0,100-Math.round(off))
    state.ids=picks;state.target=target
    setMode('compare'); refresh(false)
    modal(points===100?'Spot on!':'Your result',
      '<div class="score">'+points+'<small> / 100 points</small></div><p>'+
      (guess?'You guessed <b>'+expected+'%</b>. ':'')+sourceText()+(guess?' fills ':' fill ')+
      '<b>'+percent(result)+'</b> of '+article(target)+'.</p><p>'+number(off)+
      ' percentage points from '+(guess?'your guess':'the target')+'.</p>'+
      '<button id="watch" class="primary wide">'+icon('play')+'Watch the pour</button><button id="again" class="wide">Play again</button>')
    $('watch').onclick=()=>{close();refresh()}
    $('again').onclick=()=>round(type)
  }
}
$('games').onclick=challenges

function share(){
  const description=sourceText()+(state.ids.length>1?' fill ':' fills ')+percent(value.ratio)+' of '+article(state.target)+' by '+state.metric+' area.'
  const local=location.protocol==='file:'||['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  const url=new URL(location.href)
  url.search=new URLSearchParams({from:state.ids.join(','),to:state.target,area:state.metric})
  modal('Share comparison',
    '<canvas id="card" width="1200" height="630" aria-label="Comparison card"></canvas>'+
    '<a class="wide primary save" id="save" download="GeoFill-'+state.target+'.png">'+icon('download')+'Download PNG</a>'+
    '<button class="wide" id="copy">'+icon('link')+'Copy result</button>'+
    (location.protocol==='file:'?'':'<button class="wide" id="copy-url">'+icon('link')+'Copy comparison link</button>')+
    '<p id="hint">'+(local?'This preview is local. Use the PNG or result text to share it with someone else.':'')+'</p>')
  const card=$('card')
  const ctx=card.getContext('2d')
  const backdrop=ctx.createLinearGradient(0,0,1200,630)
  backdrop.addColorStop(0,'#132f50');backdrop.addColorStop(.55,'#0a182c');backdrop.addColorStop(1,'#112848')
  ctx.fillStyle=backdrop;ctx.fillRect(0,0,1200,630)
  ctx.fillStyle='#7da4cc36'
  for(let x=12;x<1200;x+=24)for(let y=12;y<630;y+=24)ctx.fillRect(x,y,2,2)
  const text=(msg,x,y,size,color,width=1000)=>{
    ctx.fillStyle=color;ctx.font='650 '+size+'px "Segoe UI", sans-serif'
    ctx.fillText(msg,x,y,width)
  }
  text('GeoFill',56,65,36,'#67d6ff')
  ctx.textAlign='right'
  text(state.metric==='total'?'TOTAL AREA':'LAND AREA',1144,62,21,'#b6cbe2')
  ctx.textAlign='center'
  drawGroup(ctx,{x:52,y:90,w:434,h:310},state.ids,value,1,0,true)
  drawGroup(ctx,{x:714,y:90,w:434,h:310},[state.target],value,1,0,false)
  text('→',600,265,78,'#5ebfff')
  text(sourceName(),269,452,34,'white',435)
  text(name(state.target),931,452,34,'white',435)
  text(area(value.source),269,490,24,'#adc3e0')
  text(area(value.target),931,490,24,'#adc3e0')
  text(value.ratio>1?ratioText(value.ratio)+'× the area':percent(value.ratio)+' filled',600,581,65,'#62ceff')
  $('save').href=card.toDataURL('image/png')
  async function copy(text){
    try{
      await navigator.clipboard.writeText(text)
      $('hint').textContent='Copied to the clipboard.'
    }catch{
      const field=document.createElement('input')
      field.readOnly=true;field.value=text
      $('hint').replaceChildren(field)
      field.select()
    }
  }
  $('copy').onclick=()=>copy(description+(state.ids.length>1?' Sources include '+state.ids.map(name).join(', ')+'.':''))
  if($('copy-url'))$('copy-url').onclick=()=>copy(url.href)
}
function sharedPair(){
  const params=new URLSearchParams(location.search)
  const ids=[...new Set((params.get('from')||'').split(','))]
  const target=params.get('to')
  if(ids.every(id=>Object.hasOwn(byId,id))&&Object.hasOwn(byId,target)&&!ids.includes(target)){
    state.ids=ids;state.target=target
    state.metric=params.get('area')==='land'?'land':'total'
  }
}
sharedPair()
$('share').onclick=()=>{if(ready)share()}

function help(){
  modal('How GeoFill works','<p>Pick a source on the left and a destination on the right. Water represents area in square kilometres. Use <b>+</b> to combine sources.</p>'+
    '<p>The source drains as the destination fills. Each extra outline holds another full country. After ten containers, a multiplier groups the full ones.</p>'+
    '<p>Outlines are scaled separately for readability. Water levels follow the area inside each outline, including islands. Remote outlying islands may be omitted in close-ups.</p>'+
    '<p>Total area includes water. Land area excludes it. Definitions vary by country.</p>'+
    '<p>Outlines by <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>. Figures adapted from <a href="https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_area" target="_blank" rel="noopener">Wikipedia contributors</a> (CC BY-SA 4.0), FAO and the World Factbook. Flags by Flagpedia.</p>')
}

addIcons()
$('share').disabled=true
contours()
document.querySelector('.area').insertAdjacentHTML('beforeend',icon('down'))
$('help').onclick=help
$('close').onclick=close
$('modal').onclick=e=>{if(e.target!==$('modal'))return
  const {left,top,right,bottom}=$('modal').getBoundingClientRect()
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)close()}
$('modal').onclose=schedule
$('from').onclick=()=>choose(state.ids.length===1?'from':'add')
$('add').onclick=()=>choose('add')
$('to').onclick=()=>choose('to')
$('swap').onclick=()=>{
  const first=state.ids[0]
  state.ids[0]=state.target
  state.target=first
  if(state.ids.length>1)notify('Swapped the first source with the destination.')
  if(state.mode==='map')world.focus(state.target)
  if(!reduced.matches) $('swap').animate([{rotate:'0deg'},{rotate:'180deg'}],{duration:350})
  refresh()
}
$('metric').onchange=e=>{state.metric=e.target.value;refresh()}
$('random').onclick=random
$('speed').onclick=()=>{
  const rates=[1,1.5,2,.5]
  state.speed=rates[(rates.indexOf(state.speed)+1)%rates.length]
  $('speed').textContent=state.speed+'×'
}
$('play').onclick=()=>{
  if(state.progress===1)state.progress=0
  state.playing=!state.playing
  playback();schedule()
}
$('timeline').oninput=e=>{
  state.progress=e.target.value/1000
  state.playing=false
  playback();describe();schedule()
}
window.addEventListener('resize',schedule)
reduced.addEventListener('change',schedule)
refresh(false)
try {
  const atlas=await loadAtlas()
  world=worldView($('world'),atlas,state,refresh,schedule,reduced)
  $('map').onclick=()=>setMode('map')
  $('compare').onclick=()=>setMode('compare')
  ready=true
  $('play').disabled=false
  $('share').disabled=false
  refresh()
} catch(error){
  console.error(error)
  $('statement').textContent='Could not load the atlas.'
  $('detail').textContent='Refresh this page to try again.'
}
