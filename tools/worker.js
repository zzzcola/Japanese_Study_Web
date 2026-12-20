const cacheName='lunch-japanese-__VERSION__'
const files=__FILES__
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 for(let n=0;n<files.length;n+=12){
  await cache.addAll(files.slice(n,n+12).map(url=>new Request(url,{cache:'reload'})))
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('lunch-japanese-')&&k!==cacheName)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  const response=await cache.match(req.mode==='navigate'?'index.html':req.url,{ignoreSearch:true})
  if(!response)return fetch(req)
  const range=req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
  if(!range||!req.url.endsWith('.mp3'))return response
  const buf=await response.arrayBuffer()
  const start=Number(range[1]),end=Math.min(buf.byteLength-1,range[2]?Number(range[2]):buf.byteLength-1)
  if(end<start)return new Response(null,{status:416})
  return new Response(buf.slice(start,end+1),{status:206,headers:{
   'Content-Type':'audio/mpeg','Content-Length':String(end-start+1),'Accept-Ranges':'bytes',
   'Content-Range':`bytes ${start}-${end}/${buf.byteLength}`
  }})
 })())
})
