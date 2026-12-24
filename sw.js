// Ласточка: установка на телефон и уведомления.
const C='lastochka-v5';
try{self.window=self;importScripts('config.js')}catch(x){}
const CFG=self.LASTOCHKA_FIREBASE||{},EMU=/^demo-/.test(CFG.projectId||'');
/* «Прочитано» прямо из уведомления: берём сохранённый вход Firebase (IndexedDB этого сайта) */
function idb(){return new Promise((ok,no)=>{const r=indexedDB.open('firebaseLocalStorageDb');r.onerror=()=>no(r.error);r.onupgradeneeded=()=>{try{r.transaction.abort()}catch(x){}};
 r.onsuccess=()=>{const db=r.result;try{const q=db.transaction('firebaseLocalStorage','readonly').objectStore('firebaseLocalStorage').getAll();
  q.onsuccess=()=>{db.close();const u=(q.result||[]).find(x=>String(x.fbase_key||'').startsWith('firebase:authUser:'));ok(u&&u.value)};q.onerror=()=>{db.close();no(q.error)}}catch(x){db.close();ok(null)}}})}
async function markRead(chat){if(!/^[A-Za-z0-9_]{3,200}$/.test(chat||''))return false;const u=await idb();
 if(!u||!u.uid||!u.stsTokenManager||!u.stsTokenManager.refreshToken||!CFG.apiKey)return false;
 const st=(EMU?'http://127.0.0.1:9099/':'https://')+'securetoken.googleapis.com/v1/token?key='+encodeURIComponent(CFG.apiKey);
 const t=await fetch(st,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(u.stsTokenManager.refreshToken)}).then(r=>r.ok?r.json():null);
 if(!t||!t.id_token)return false;
 const P=CFG.projectId,doc='projects/'+P+'/databases/(default)/documents/chats/'+chat,uid=u.uid;
 const r=await fetch((EMU?'http://127.0.0.1:8080':'https://firestore.googleapis.com')+'/v1/projects/'+P+'/databases/(default)/documents:commit',{method:'POST',
  headers:{'content-type':'application/json',Authorization:'Bearer '+t.id_token},
  body:JSON.stringify({writes:[{update:{name:doc,fields:{unread:{mapValue:{fields:{[uid]:{integerValue:'0'}}}}}},updateMask:{fieldPaths:['unread.`'+uid+'`']},
   updateTransforms:[{fieldPath:'seen.`'+uid+'`',setToServerValue:'REQUEST_TIME'}],currentDocument:{exists:true}}]})});
 return r.ok}
self.__markRead=markRead;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','app.js','config.js','icon-192.png'])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{
  if(!d.test&&ws.some(w=>w.visibilityState==='visible'))return;
  return self.registration.showNotification(d.title||'Ласточка',{body:d.body||'',tag:d.tag||'msg',renotify:true,icon:d.icon||'icon-192.png',badge:'badge-96.png',data:{chat:d.chat||''},requireInteraction:!!d.call,actions:d.call?[]:(d.test?[]:[{action:'read',title:'✓ Прочитано'},{action:'reply',title:'Ответить'}]),vibrate:d.call?[500,250,500,250,500,250,500]:[200,100,200]})}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const chat=e.notification.data&&e.notification.data.chat,reply=e.action==='reply';
 if(e.action==='read'){e.waitUntil(markRead(chat).catch(()=>false));return}
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{for(const w of ws){w.postMessage({chat,reply});return w.focus()}return self.clients.openWindow('./'+(reply?'?reply':'')+(chat?'#'+chat:''))}))});
