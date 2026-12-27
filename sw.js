var C='adhkar-v82';
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return Promise.all(['./','index.html','fonts.css?v=82','style.css?v=82','data.js?v=82','prayer.js?v=82','icons.js?v=82','push.js?v=82','app.js?v=82','sounds/bead.mp3','sounds/pen.mp3','sounds/bead2.mp3','manifest.webmanifest','icons/icon-192.png','icons/icon-180.png','icons/icon-512.png','icons/icon-maskable-512.png','fonts/Amiri-400-arabic.woff','fonts/Amiri-700-arabic.woff','fonts/IBMPlexSansArabic-400-arabic.woff','fonts/IBMPlexSansArabic-500-arabic.woff','fonts/IBMPlexSansArabic-600-arabic.woff','fonts/Rakkas-400-arabic.woff2'].map(function(u){return fetch(new Request(u,{cache:'reload'})).then(function(r){if(!r.ok)throw 0;return c.put(u,r)})}))}));self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C&&x.indexOf('adhkar-v')===0}).map(function(x){return caches.delete(x)}))}).then(function(){return clients.claim()}))});
self.addEventListener('fetch',function(e){var r=e.request;if(r.method!=='GET')return;
 if(r.mode==='navigate'){e.respondWith(fetch(r,{cache:'no-cache'}).then(function(n){var cp=n.clone();caches.open(C).then(function(c){c.put('index.html',cp)});return n}).catch(function(){return caches.match('index.html')}));return}
 /* v81: anything carrying a version query (?v=) goes to the network first, so a new release is
    never served from an old cache. Fonts, sounds and icons stay cache-first. */
 if(/[?&]v=\d+/.test(r.url)){e.respondWith(fetch(r).then(function(n){var cp=n.clone();caches.open(C).then(function(c){c.put(r,cp)});return n}).catch(function(){return caches.match(r)}));return}
 e.respondWith(caches.match(r).then(function(h){return h||fetch(r).then(function(n){var cp=n.clone();caches.open(C).then(function(c){c.put(r,cp)});return n})}))});
self.addEventListener('push',function(e){var d={};try{d=e.data.json()}catch(x){}e.waitUntil(self.registration.showNotification(d.title||'اذكر الله',{body:d.body||'',icon:'icons/icon-192.png',dir:'rtl',lang:'ar',tag:d.tag||'adhkar',data:{go:d.go||''}}))});
/* Tapping a reminder must open what it is about, not the home screen. A window that is already
   open gets focused and told where to go; a closed app is opened at ?go=… so the very first
   render after a cold start is the right screen. */
self.addEventListener('notificationclick',function(e){
 e.notification.close();
 var go=(e.notification.data&&e.notification.data.go)||'';
 var url='./'+(go?('?go='+encodeURIComponent(go)):'');
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
  for(var i=0;i<l.length;i++){var c=l[i];
   if('focus' in c){try{c.postMessage({go:go})}catch(x){}return c.focus()}}
  if(clients.openWindow)return clients.openWindow(url);
 }))});
