'use strict';
// 只在当前项目路径内缓存明确列出的公共文件。笔记和实验报告不会加入缓存。
const ROOT = new URL('./', self.location.href);
const PREFIX = 'ascend-study:site:' + ROOT.pathname + ':';
const NAME = PREFIX + '6f2fb4922d4ffb6f71';
const assets = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','phone-qr.png'];
const urlOf = name => new URL(name, ROOT).href;
const files = new Set(assets.map(urlOf));
const entry = urlOf('index.html');
async function saveEntry(cache){
  const res=await fetch(entry,{cache:'no-store',credentials:'omit'});
  if(!res.ok||res.redirected||!res.headers.get('content-type')?.includes('text/html'))throw Error('课程首页不可用');
  const raw=await res.clone().text();
  if(!raw.includes('name="ascend-course" content="public-v1"')||!raw.includes('id="snapshot">null</script>')||!raw.trimEnd().endsWith('</html>'))throw Error('只允许缓存完整的公开课程');
  await cache.put(entry,res);
}
self.addEventListener('install',event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(NAME);
    try{await saveEntry(cache)}catch{await saveEntry(cache)}
    // 课程正文全部内联。单个图标失败不应阻止第一课离线可用。
    await Promise.all(assets.slice(1).map(async file=>{
      const get=()=>cache.add(new Request(urlOf(file),{cache:'reload',credentials:'omit'}));
      try{await get()}catch{try{await get()}catch{}}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==NAME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==ROOT.origin)return;
  if(req.mode==='navigate') url.search='';
  url.hash='';
  const file=url.href===ROOT.href?entry:url.href;
  if(!files.has(file))return;
  event.respondWith((async()=>{
    const cache=await caches.open(NAME);
    const saved=await cache.match(file);
    if(!saved)return fetch(req);
    if(file!==entry)return saved;
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),3400);
    try{
      const result=await fetch(entry,{cache:'no-cache',credentials:'omit',signal:ctrl.signal});
      if(result.ok && !result.redirected && result.headers.get('content-type')?.includes('text/html')){
        const text=await result.clone().text();
        if(text.includes('name="ascend-course" content="public-v1"')&&text.includes('id="snapshot">null</script>')&&text.trimEnd().endsWith('</html>'))return result;
      }
    }catch{}
    finally{clearTimeout(timer)}
    return saved;
  })());
});
