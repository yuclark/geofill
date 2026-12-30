// Keep the full atlas usable without a connection. Optional datasets are
// cached on first use so installing does not force a satellite download.
const name = 'geofill-shell-v2'
const core = ['/atlas.json','/relief.webp','/manifest.webmanifest','/app-192.png','/app-512.png']
const optional = ['/population.json','/population-history.json','/satellite.webp']

async function saveHome(response){
  if(!response.ok || !response.headers.get('content-type')?.includes('text/html'))return
  const html=await response.clone().text()
  const assets=[...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)]
    .map(m=>m[1].replaceAll('&amp;','&')))]
  const cache=await caches.open(name)
  if(!assets.length)return
  await Promise.all(assets.map(async url=>{
    if(!await cache.match(url))await cache.add(url)
  }))
  await cache.put('/',response)
}

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name)
  await Promise.all([cache.addAll(core),fetch('/').then(saveHome)])
})()))

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()){
    if(key.startsWith('geofill-shell-')&&key!==name)await caches.delete(key)
  }
  await self.clients.claim()
})()))

self.addEventListener('fetch',event=>{
  const req=event.request
  const url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('RSC'))return
  if(req.mode==='navigate'){
    const network=fetch(req)
    if(url.pathname==='/')event.waitUntil(network.then(r=>saveHome(r.clone())).catch(()=>{}))
    event.respondWith(network.catch(async()=>await caches.match('/')||Response.error()))
    return
  }
  const immutable=url.pathname.startsWith('/_next/static/')
  if(!immutable&&!core.includes(url.pathname)&&!optional.includes(url.pathname))return
  event.respondWith((async()=>{
    const cache=await caches.open(name)
    const cached=await cache.match(req)
    if(immutable&&cached)return cached
    try{
      const response=await fetch(req)
      if(response.ok)await cache.put(req,response.clone())
      return response.ok?response:cached||response
    }catch{return cached||Response.error()}
  })())
})
