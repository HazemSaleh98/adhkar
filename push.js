// Background reminders via Web Push. Set PUSH_API to the Worker address to switch it on.
// Phone-side state: only a random id and a secret, kept in this browser (localStorage 'adhkar.push.v1').
(function(){
var PUSH_API='https://adhkar-push.adhkar-push-eg.workers.dev';
var K='adhkar.push.v1';
function st(){try{return JSON.parse(localStorage.getItem(K))||null}catch(e){return null}}
function put(v){if(v)localStorage.setItem(K,JSON.stringify(v));else localStorage.removeItem(K)}
function b64u(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var r=atob(s),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o}
function supported(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function standalone(){return window.navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)}
function post(path,body){return fetch(PUSH_API+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),keepalive:true})}
function available(){return !!PUSH_API}
function active(){return !!st()&&('Notification' in window)&&Notification.permission==='granted'}
// cfg: {tz,interval,from,to,fixed:[]}. Must be called from a tap.
async function enable(cfg){
  if(!PUSH_API)return {ok:false,why:'noapi'};
  if(!supported())return {ok:false,why:standalone()?'unsupported':'install'};
  if(!standalone())return {ok:false,why:'install'};
  var perm=await Notification.requestPermission();
  if(perm!=='granted')return {ok:false,why:'denied'};
  try{
    var reg=await navigator.serviceWorker.ready;
    var key=(await (await fetch(PUSH_API+'/vapid-public')).json()).key;
    var sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)});
    var r=await post('/subscribe',{subscription:sub.toJSON(),settings:cfg});
    if(r.status===409){await sub.unsubscribe();sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)});r=await post('/subscribe',{subscription:sub.toJSON(),settings:cfg})}
    if(!r.ok)return {ok:false,why:'server'};
    put(await r.json().then(function(j){return {id:j.id,token:j.token}}));
    return {ok:true};
  }catch(e){return {ok:false,why:'error'}}
}
// Unsubscribe and delete all server-side data for this phone.
async function disable(){
  var s=st(),del=true;
  try{if(s&&PUSH_API){var r=await post('/unsubscribe',{id:s.id,token:s.token});del=r.ok}}catch(e){del=false}
  try{var reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe()}catch(e){}
  if(del)put(null);
  return {ok:del};
}
// Keep the server's copy of this phone in step with the app the moment a setting changes: new
// reminder times, a rotated push endpoint, and whether today's adhkar is already finished. No
// debounce and no waiting for the next launch — a change he makes now is live now. If the phone
// lost its subscription, subscribe again; if the server forgot this phone, register it again.
function send(cfg){
  var s=st();if(!s||!PUSH_API)return Promise.resolve(false);
  return (async function(){
    try{
      var reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
      if(!sub){
        if(!('Notification' in window)||Notification.permission!=='granted')return false;
        var k=(await (await fetch(PUSH_API+'/vapid-public')).json()).key;
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(k)});
      }
      var r=await post('/subscribe',{id:s.id,token:s.token,subscription:sub.toJSON(),settings:cfg});
      if(r.status===404){put(null);await enable(cfg);return true}
      return !!r.ok;
    }catch(e){return false}
  })();
}
function sync(cfg){
  if(!st()||!PUSH_API)return;
  send(cfg).then(function(ok){
    // A network blip must not leave the server on the old setting: try once more, then let the
    // next change or the next launch put it right.
    if(!ok)setTimeout(function(){send(cfg)},4000);
  });
}
// A real push to this phone from the server, so the app can tell a phone problem from a server one.
async function test(){
  var s=st();if(!s)return {ok:false,why:'noauth'};
  if(!supported())return {ok:false,why:standalone()?'unsupported':'install'};
  if(!('Notification' in window)||Notification.permission!=='granted')return {ok:false,why:'denied'};
  try{
    var r=await post('/test',{id:s.id,token:s.token});
    var j=null;try{j=await r.json()}catch(e){}
    if(r.status===404){put(null);return {ok:false,why:'gone'}}
    if(!r.ok)return {ok:false,why:'server',status:r.status};
    if(j&&j.gone){put(null);return {ok:false,why:'gone',status:j.status}}
    return {ok:!!(j&&j.ok),status:j&&j.status,why:(j&&j.ok)?null:'rejected'};
  }catch(e){return {ok:false,why:'error'}}
}
// What the phone can honestly say about push right now.
function state(){
  if(!PUSH_API)return 'noapi';
  if(!supported())return standalone()?'unsupported':'install';
  if(!standalone())return 'install';
  if(('Notification' in window)&&Notification.permission==='denied')return 'denied';
  if(!st())return (('Notification' in window)&&Notification.permission==='granted')?'granted':'default';
  return 'on';
}
// Runs on every launch, with no tap: keeps this phone and the server in agreement.
// - the server forgot this phone (its row was deleted as invalid) -> register again
// - the phone lost its push subscription -> subscribe again
// - the phone holds nothing but permission is granted -> register
// A tap is only needed the first time, when the permission prompt has to be shown.
async function recover(cfg){
 if(!PUSH_API||!supported()||!standalone())return;
 if(!('Notification' in window)||Notification.permission!=='granted')return;
 try{
  var reg=await navigator.serviceWorker.ready;
  var sub=await reg.pushManager.getSubscription();
  var s=st();
  // The server is the truth: ask it whether this phone is still on its list. No notification is sent.
  if(s&&sub){
   var r=await post('/subscribe',{id:s.id,token:s.token,subscription:sub.toJSON(),settings:cfg||{}});
   if(r.status!==404)return;   // it knows us, or it is having a moment: leave it alone
   put(null);
  }
  if(!sub){var k=(await (await fetch(PUSH_API+'/vapid-public')).json()).key;sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(k)})}
  var r2=await post('/subscribe',{subscription:sub.toJSON(),settings:cfg||{}});
  // Another row still holds this endpoint: drop it and subscribe afresh.
  if(r2.status===409){
   try{await sub.unsubscribe()}catch(e){}
   var k2=(await (await fetch(PUSH_API+'/vapid-public')).json()).key;
   sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(k2)});
   r2=await post('/subscribe',{subscription:sub.toJSON(),settings:cfg||{}});
  }
  if(r2.ok){var j=await r2.json();if(j&&j.id)put({id:j.id,token:j.token})}
 }catch(e){}
}
window.AdhkarPush={enable:enable,disable:disable,sync:sync,test:test,state:state,recover:recover,supported:supported,standalone:standalone,available:available,active:active};
})();
