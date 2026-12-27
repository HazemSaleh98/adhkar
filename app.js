(function(){
var $=function(s){return document.querySelector(s)};
var KEY='adhkar.v2';
/* v82: the version on screen is the real one, and it moves with every release. */
var APPV='83';
var S=load();
/* v83: the once-a-day card key is gone. Delete it if an older build left it behind; nothing else is touched. */
if(S.miss){try{delete S.miss;save()}catch(e){}}
function load(){var d={};try{d=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
 return Object.assign({fav:{},prog:{},theme:'t1',tt:33,fs:30,dark:false,tas:0,m:{on:true,t:'05:30',auto:true},e:{on:true,t:'17:00',auto:true},iv:{on:false,min:15,from:'08:00',to:'22:00'},fired:{},next:0,city:'cairo',snd:true,tick:true,tickSnd:'tick',wl:false,name:'',hist:{},total:0,ctr:{ist:{d:'',n:0,g:100},sal:{d:'',n:0,g:100}},pr:{on:false},fast:{on:true},tm:'free',rs:{d:'',done:{},streak:0,last:''},sm:0,mine:[],fc:['morning','evening'],opened:{m:'',e:''}},d)}
function save(){localStorage.setItem(KEY,JSON.stringify(S))}
/* themes shipped in v51: night-gold is the default the app opens with */
var THEMES=[['t1','ليل وذهبي'],['t2','كريمي وبنّي'],['t3','أزرق ليلي'],['t4','فضي'],['t5','نبيتي'],['t6','فيروزي'],['t7','بنفسجي'],['t8','زيتوني']];
if(!/^t[1-8]$/.test(S.theme)){S.theme='t1';save()}
function dkey(d){return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function today(){return dkey(new Date())}
function esc(s){return s.replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})}
var AR='٠١٢٣٤٥٦٧٨٩';function an(n){return String(n).replace(/\d/g,function(d){return AR[d]})}
function p2(n){return (n<10?'0':'')+n}
var view={t:'home'};
/* Back navigation: every screen change pushes a history entry so the in-app back button, the
   browser back button and the iOS edge swipe all return to the previous screen. */
var histN=0,popIn=false,lastKey='';
function vkey(v){return v.t+(v.id?'|'+v.id:'')}
function syncHist(){if(popIn)return;var k=vkey(view);if(k===lastKey)return;lastKey=k;try{history.pushState({v:JSON.stringify(view)},'');histN++}catch(e){}}
function back(){if(histN>0)history.back();else{view={t:'home'};render()}}
window.addEventListener('popstate',function(e){popIn=true;var st=e.state&&e.state.v;try{view=st?JSON.parse(st):{t:'home'}}catch(x){view={t:'home'}}lastKey=vkey(view);histN=Math.max(0,histN-1);render();popIn=false});
function dayP(){if(!S.prog[today()])S.prog={},S.prog[today()]={};return S.prog[today()]}
function cnt(cat,id){return (dayP()[cat+'|'+id])||0}
function list(c){var l=c==='fav'?DH.filter(function(d){return S.fav[d.id]}):DH.filter(function(d){return d.c.indexOf(c)>=0});
 return l.filter(function(d){return !d.last}).concat(l.filter(function(d){return d.last}))}
function catProg(c){var l=list(c),done=0;l.forEach(function(d){if(cnt(c,d.id)>=d.k)done++});return{done:done,n:l.length}}
/* A reminder that never arrived is compensated inside the app, not by sending twice: a card on
   home the first time he opens the app that day, and a badge on the icon until the adhkar is
   opened. Both disappear the moment he opens that period. */
function dueNow(){var P=ptoday(),k=today(),mp=catProg('morning'),ep=catProg('evening'),o=[];
 if(!S.opened)S.opened={m:'',e:''};
 if(mp.n&&mp.done<mp.n&&P.now>=P.t.fajr+15&&S.opened.m!==k)o.push('m');
 if(ep.n&&ep.done<ep.n&&P.now>=P.t.maghrib&&S.opened.e!==k)o.push('e');return o}
function badgeSync(){try{if(!('setAppBadge' in navigator))return;
 var n=dueNow().length;
 if(n)navigator.setAppBadge(n);else navigator.clearAppBadge()}catch(e){}}
function missCard(){try{return missCard0()}catch(e){return ''}}
function missCard0(){var d=dueNow();if(!d.length)return '';
 var P=ptoday(),pr=P.now>=P.t.maghrib?'e':'m';
 if(d.indexOf(pr)<0)pr=d[0];
 var isM=pr==='m';
 return '<button class="scard mcard" data-read="'+(isM?'morning':'evening')+'"><span class="si">'+(isM?'\ud83c\udf24\ufe0f':'\ud83c\udf19')+'</span>'+
  '<span class="st"><b>'+(isM?'أذكار الصباح مستنية':'أذكار المساء مستنية')+'</b><small>لسه مفتتحتهاش النهاردة</small></span>'+
  '<span class="sn">'+IC('chev',18)+'</span></button>'}
function nm(){return (S.name||'').trim()}
function greet(){return nm()?'السلام عليكم يا '+nm():'السلام عليكم'}
function toast(t){var e=$('#toast');e.textContent=t;e.className='on';clearTimeout(toast.h);toast.h=setTimeout(function(){e.className=''},6000)}
function byId(id){id=+id;for(var i=0;i<DH.length;i++)if(DH[i].id===id)return DH[i]}
function catById(id){return id==='fav'?{id:'fav',n:'المفضلة',d:'أذكارك المحفوظة'}:CATS.filter(function(c){return c.id===id})[0]}
/* ---- prayer times ---- */
var PN=[['fajr','الفجر'],['sunrise','الشروق'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
function city(){return CITIES.filter(function(c){return c[0]===S.city})[0]||CITIES[0]}
var pcache={};
function ptimes(y,m,d){var c=city(),k=c[0]+y+'-'+m+'-'+d;return pcache[k]||(pcache[k]=PT.calc(y,m,d,c[2],c[3],c[4],c[5]))}
function ptoday(){var c=city(),n=PT.nowIn(c[4]),r=ptimes(n.y,n.m,n.d);return {t:r.t,now:n.min,method:r.method,n:n}}
function fmtT(min){var h=Math.floor(min/60)%24,m=Math.round(min)%60,h12=h%12||12;return an(h12)+':'+an(p2(m))+' '+(h<12?'ص':'م')}
function fmtLeft(min){min=Math.max(0,Math.ceil(min));var h=Math.floor(min/60),m=min%60;return h?an(h)+' س '+an(m)+' د':an(m)+' دقيقة'}
function cdHTML(min){min=Math.max(0,Math.ceil(min));var h=Math.floor(min/60),m=min%60;return h?'<b>'+an(h)+':'+an(p2(m))+'</b><small>ساعة/دقيقة</small>':'<b>'+an(m)+'</b><small>دقيقة</small>'}
function nextPrayer(){var P=ptoday(),i;for(i=0;i<PN.length;i++){if(PN[i][0]==='sunrise')continue;if(P.t[PN[i][0]]>P.now)return {k:PN[i][0],n:PN[i][1],at:P.t[PN[i][0]],left:P.t[PN[i][0]]-P.now}}
 var dt=new Date(P.n.y,P.n.m-1,P.n.d+1),r=ptimes(dt.getFullYear(),dt.getMonth()+1,dt.getDate());return {k:'fajr',n:'الفجر',at:r.t.fajr,left:1440-P.now+r.t.fajr}}
function lastPrayer(){var P=ptoday(),best=null;['fajr','dhuhr','asr','maghrib','isha'].forEach(function(k){if(P.t[k]<=P.now)best={k:k,n:PN.filter(function(x){return x[0]===k})[0][1],ago:P.now-P.t[k]}});return best}
function suggest(){var P=ptoday(),m=P.now,t=P.t,lp=lastPrayer();
 if(lp&&lp.ago<=40)return {id:'prayer',why:'بعد صلاة '+lp.n};
 if(m>=t.fajr&&m<t.dhuhr)return {id:'morning'};if(m>=t.asr&&m<t.isha)return {id:'evening'};if(m>=t.isha||m<t.fajr)return {id:'sleep'};return {id:'daily'}}
/* ---- hijri + occasions ---- */
function hijri(dt){var o={};new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'numeric',year:'numeric'}).formatToParts(dt).forEach(function(p){o[p.type]=+p.value});return {d:o.day,m:o.month,y:o.year}}
function occ(dt){var h=hijri(dt),w=dt.getDay(),o=[];
 if(h.m===9)o.push(['moon','شهر رمضان المبارك']);
 if(h.m===10&&h.d===1)o.push(['moon','عيد الفطر المبارك']);
 if(h.m===12&&h.d===10)o.push(['moon','عيد الأضحى المبارك']);
 if(h.m===12&&h.d===9)o.push(['sun','يوم عرفة، صيامه يكفّر سنتين لغير الحاج']);
 if(h.m===12&&h.d<=9)o.push(['moon','العشر الأوائل من ذي الحجة']);
 if(h.m===1&&h.d===10)o.push(['moon','يوم عاشوراء، صيامه يكفّر السنة الماضية']);
 if(w===5)o.push(['cal','يوم الجمعة: أكثر من الصلاة على النبي ﷺ واقرأ سورة الكهف']);
 var white=(h.d===13&&h.m!==12)||h.d===14||h.d===15;
 if(white)o.push(['moon','الأيام البيض: يُستحب صيام ١٣ و١٤ و١٥ من الشهر الهجري']);
 if((w===1||w===4)&&!white)o.push(['cal','اليوم '+(w===1?'الاثنين':'الخميس')+': سنة صيام الاثنين والخميس']);
 return o}
/* ---- stats ---- */
function histDay(k){return S.hist[k]||(S.hist[k]={n:0,d:false})}
function recordCount(n){n=n||1;S.total+=n;var h=histDay(today());h.n+=n;h.d=catProg('morning').done>=catProg('morning').n||catProg('evening').done>=catProg('evening').n||h.d;var ks=Object.keys(S.hist);if(ks.length>200){ks.sort(function(a,b){return new Date(a)-new Date(b)});delete S.hist[ks[0]]}}
function streaks(){var cur=0,best=0,run=0,d=new Date(),ks=Object.keys(S.hist).filter(function(k){return S.hist[k].d}).sort(function(a,b){return new Date(a)-new Date(b)}),prev=null;
 ks.forEach(function(k){var dt=new Date(k);if(prev&&Math.round((dt-prev)/864e5)===1)run++;else run=1;if(run>best)best=run;prev=dt});
 var t=new Date();if(!(S.hist[dkey(t)]&&S.hist[dkey(t)].d))t.setDate(t.getDate()-1);
 while(S.hist[dkey(t)]&&S.hist[dkey(t)].d){cur++;t.setDate(t.getDate()-1)}
 return {cur:cur,best:Math.max(best,cur)}}
function getC(m){var c=S.ctr[m];if(c.d!==today()){c.d=today();c.n=0}return c}
/* ===== أذكاري: المستخدم بيكتب الذكر والعدد بنفسه ===== */
function mineList(){if(!S.mine)S.mine=[];return S.mine}
function mineGet(id){return mineList().filter(function(x){return x.i===id})[0]}
function mineC(x){return (x.m==='d'&&x.d!==today())?0:(x.c||0)}
function mineBump(x){if(x.m==='d'&&x.d!==today()){x.d=today();x.c=0}x.c=(x.c||0)+1}
function mineDone(x){return mineC(x)>=x.n}
var mform={m:'d'}
function mineRow(){return '<button class="it" data-mine="1"><div class="ib">'+IC('beads',24)+'</div><div class="t"><b>أذكاري</b><span>'+(mineList().length?'ذكورك الخاصة · '+an(mineList().length):'اكتب ذكرك وحدد العدد')+'</span></div><div class="e">'+IC('chev',16)+'</div></button>'}
/* ===== استعداد رمضان: رجب · شعبان · رمضان ===== */
var TH={7:'t-rajab',8:'t-shaban',9:'t-ramadan'};
var SD={
 7:{n:'رجب',lbl:'رجب · شهر الزرع',
    msg:'رجب شهر الزرع: ازرع فيه استغفارًا وصدقًا، تحصد في رمضان قربًا.',
    wird:[['ist','استغفار','١٠٠ مرة · ورد رجب','١٠٠','beads'],['qur','قرآن','صفحتان يوميًا','٢','book'],['sawm','صيام','الاثنين والخميس','اليوم','sun'],['sdq','صدقة','ولو بجنيه','يومي','coin'],['qiy','قيام','ركعتان قبل النوم','١٠','moon']],
    rows:[['أذكار الاستغفار','ورد رجب','rj_ghufran','beads'],['دعاء رؤية الهلال','بداية الشهر','rj_hilal','moon'],['أذكار الثبات','تسابيح قصيرة','tasbih','beads'],['ختمة قصيرة','وردك القرآني','quran','book']]},
 8:{n:'شعبان',lbl:'شعبان · شهر الصيام والقرآن',
    msg:'شعبان يهيّئ القلب لرمضان: أكثر من الصيام والقرآن، فقد كان النبي ﷺ يكثر صيامه.',
    wird:[['sawm','صيام','الإثنين والخميس + البيض','اليوم','sun'],['qur','قرآن','٥ صفحات يوميًا','٥','book'],['ist','استغفار','١٠٠ مرة','١٠٠','beads'],['sdq','صدقة','يومية','يومي','coin'],['qiy','قيام','تهجّد خفيف','ليلة','moon']],
    rows:[['أذكار الصيام','ما يقول الصائم','sh_sawm','sun'],['قيام الليل','قنوت الوتر','sh_qiyam','moon'],['ختمة القرآن','وردك القرآني','quran','book'],['أذكار الاستغفار','ورد شعبان','rj_ghufran','beads']]},
 9:{n:'رمضان',lbl:'🌙 رمضان · شهر العمل',
    msg:'🌙 رمضان شهر القرآن والقيام: اجعل لك وردًا لا يتخلف، ولو قلّ.',
    wird:[['sawm','🍽️ صيام','اليوم','اليوم','sun'],['qur','📖 قرآن','٢٠ صفحة (ختمة)','٢٠','book'],['qiy','🕌 قيام','التراويح + التهجد','ليلة','moon'],['sdq','💧 صدقة','إفطار صائم','يومي','coin'],['ist','🤲 استغفار','١٠٠ مرة','١٠٠','beads']],
    rows:[['🍽️ أذكار الصيام','السحور والإفطار','rm_sawm','sun'],['🕌 قيام الليل والتراويح','قنوت الوتر','rm_qiyam','moon'],['🤲 العشر الأواخر وليلة القدر','دعاء العفو','rm_ashr','moon'],['📖 ختمة القرآن','٢٠ صفحة يوميًا','quran','book'],['🤲 أذكار الاستغفار','ورد رمضان','rj_ghufran','beads']]}
};
/* ?d= و?t= للاستعراض: بناخد الاستعلام وقت التحميل، لأن الـdeep link بيمسحه بعد أول رسم. */
var DEVQ=(function(){try{return location.search||''}catch(e){return ''}})();
function devNow(){var m=DEVQ.match(/[?&]d=(\d{4})-(\d{2})-(\d{2})/);if(m)return new Date(+m[1],+m[2]-1,+m[3],12,0,0);return new Date()}
function monthNow(){var h=hijri(devNow());return (h.m>=7&&h.m<=9)?h.m:0}
function daysTo(tm){var d=devNow(),i=0;for(;i<420;i++){if(hijri(new Date(d.getTime()+i*864e5)).m===tm)return i}return 0}
function daysLeft(){var d=devNow(),m=hijri(d).m,i=1;for(;i<40;i++){if(hijri(new Date(d.getTime()+i*864e5)).m!==m)return i-1}return 0}
function mlen(m){var d=devNow(),s=null,i;
 for(i=-140;i<420;i++){var x=new Date(d.getTime()+i*864e5),h=hijri(x);if(h.m===m&&h.d===1){s=x;break}}
 if(!s)return 30;var c=0;for(i=0;i<40;i++){if(hijri(new Date(s.getTime()+i*864e5)).m!==m)break;c++}return c}
function rs(){var k=today();if(!S.rs||S.rs.d!==k)S.rs={d:k,done:{},streak:(S.rs&&S.rs.streak)||0,last:(S.rs&&S.rs.last)||''};return S.rs}
function rsN(){var r=rs(),n=0;Object.keys(r.done).forEach(function(k){if(r.done[k])n++});return n}
function rsAll(){return rsN()>=5}
function rsToggle(k){var r=rs();r.done[k]=!r.done[k];
 if(rsAll()){var k2=today(),y=new Date(Date.now()-864e5),yk=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();
  if(r.last!==k2){r.streak=(r.last===yk?r.streak+1:1);r.last=k2}}
 save();render()}
function seasonCard(){var m=monthNow();if(!m)return '';
 var d=SD[m],left=daysLeft(),to=daysTo(9),h=hijri(devNow());
 var sub=m===9?('اليوم '+an(h.d)+' من رمضان · باقي '+an(left)):(('باقي '+an(to)+' يوم على رمضان')+' · '+(left>0?'باقي '+an(left)+' في '+d.n:'آخر يوم في '+d.n));
 return '<button class="scard '+TH[m]+'" data-season="1"><span class="si">'+(m===9?'🌙':IC('moon',20))+'</span>'+
  '<span class="st"><b>استعداد رمضان</b><small>'+sub+'</small></span>'+
  '<span class="sn">'+(m===9?'🌙':an(to))+'</span></button>'}
function seasonView(){var m=monthNow()||(+S.sm)||7;if(!SD[m])m=7;S.sm=m;
 var d=SD[m],r=rs(),n=rsN(),f=n/5,h=hijri(devNow());
 var track=[7,8,9].map(function(x){var L=mlen(x),isC=x===h.m;
  var txt=isC?('باقي '+an(daysLeft())+' يوم'):(an(L)+' يومًا');
  var pct=isC?Math.round(((L-daysLeft())/L)*100):0;
  return '<div class="seg'+(isC?' on':'')+'"><b>'+SD[x].n+'</b><span>'+txt+'</span><div class="bar"><i style="width:'+pct+'%"></i></div></div>'}).join('');
 var wrows=d.wird.map(function(w){var on=!!r.done[w[0]];
  return '<div class="wrow" data-sw="'+w[0]+'"><span class="sdot'+(on?' done':'')+'">'+(on?IC('check',14):'')+'</span>'+
   '<span class="wn">'+w[1]+'<small>'+w[2]+'</small></span><span class="wg">'+w[3]+'</span></div>'}).join('');
 var rows=d.rows.map(function(x){var nn=list(x[2]).length;return '<button class="it" data-read="'+x[2]+'"><span class="ib">'+IC(x[3],22)+'</span>'+
  '<span class="t"><b>'+x[0]+'</b><span>'+x[1]+' · '+an(nn)+'</span></span><span class="e">'+IC('chev',16)+'</span></button>'}).join('');
 var hh='<div class="scr rd season '+TH[m]+'"><div class="sorn"></div>'+
  '<div class="rtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>استعداد رمضان</h3><span style="width:42px"></span></div>'+
  '<div class="sbody">'+
   '<div class="shero"><div class="smotif"></div><div class="sname">'+d.n+'</div><div class="stag">'+d.lbl.split('·')[1].trim()+'</div>'+
    '<div class="sbig"><div class="snum">'+(m===9?an(daysLeft()):an(daysTo(9)))+'</div><div class="sunit">'+(m===9?'يومًا باقية من رمضان':'يومًا على رمضان')+'</div></div>'+
    '<div class="ssub">'+an(h.d)+' '+SD[m].n+' '+an(h.y)+' هـ · '+(m===9?'الشهر الكريم':'باقي '+an(daysLeft())+' يومًا في '+d.n)+'</div>'+
    '<div class="strack">'+track+'</div></div>'+
   '<button class="imsbtn" data-go="ims"><span class="ii">'+IC('moon',20)+'</span><span><b>إمساكية رمضان</b><small>'+city()[1]+' · الإمساك والإفطار لكل يوم</small></span><span class="ie">'+IC('chev',16)+'</span></button>'+
   '<div class="stabs">'+[7,8,9].map(function(x){return '<button class="'+(x===m?'on':'')+'" data-smonth="'+x+'">'+SD[x].n+'</button>'}).join('')+'</div>'+
   '<div class="scard2"><div class="sch"><b>ورد اليوم</b><span class="streak">'+an(r.streak)+' أيام متتالية</span></div>'+wrows+
    '<div class="pbar"><i style="width:'+Math.round(f*100)+'%"></i></div>'+
    '<div class="snote">'+(n>=5?'أتممت ورد اليوم':'أتممت '+an(n)+' من ٥')+'</div></div>'+
   '<div class="smsg"><div class="k">رسالة اليوم</div><p>'+d.msg+'</p></div>'+
   '<div class="sec">محتوى '+d.n+'</div><div class="list">'+rows+'</div>'+
   '<p class="note">الأذكار من حصن المسلم</p>'+
  '</div></div>';
 return hh}

/* ===== إمساكية رمضان ===== */
var IMS=10; /* دقائق الإمساك قبل الفجر */
var WDAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var GMON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
/* الشهر الحالي أو القادم: أول يوم وعدد الأيام حسب تقويم أم القرى (نفس تقويم التطبيق). */
function ramInfo(){
 var d=devNow(),i,x,s=null;
 for(i=-40;i<420;i++){x=new Date(d.getTime()+i*864e5);if(hijri(x).m===9){s=x;break}}
 if(!s)return null;
 while(hijri(new Date(s.getTime()-864e5)).m===9)s=new Date(s.getTime()-864e5);
 var len=0;for(i=0;i<40;i++){if(hijri(new Date(s.getTime()+i*864e5)).m!==9)break;len++}
 return {start:s,len:len,year:hijri(s).y};
}
function imsTimes(dt){var p=ptimes(dt.getFullYear(),dt.getMonth()+1,dt.getDate());return {i:p.t.fajr-IMS,f:p.t.maghrib}}
/* للاستعراض فقط: ?d=YYYY-MM-DD يثبّت اليوم، و?t=HH:MM يثبّت الساعة، عشان تشوف شكل الإمساكية في أي يوم. */
function devMin(){if(!/[?&]d=/.test(DEVQ))return PT.nowIn(city()[4]).min;
 var t=DEVQ.match(/[?&]t=(\d{1,2}):(\d{2})/);return t?(+t[1]*60+ +t[2]):720}
function imsView(){
 var R=ramInfo(),c=city(),todayK=dkey(devNow()),now=devMin();
 if(!R)return '<div class="scr imx"><div class="rtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>إمساكية رمضان</h3><span style="width:42px"></span></div><div class="sbody"><p class="note">تعذّر حساب الشهر.</p></div></div>';
 var rows='',cur=null;
 for(var i=0;i<R.len;i++){
  var dt=new Date(R.start.getTime()+i*864e5),hd=hijri(dt),t=imsTimes(dt),isT=dkey(dt)===todayK;
  if(isT)cur={dt:dt,hd:hd,t:t};
  var last10=hd.d>=21,odd=last10&&hd.d%2===1;
  rows+='<div class="imr'+(isT?' on':'')+(dt.getDay()===5?' fri':'')+(last10?' last10':'')+'">'+
   '<span class="imd"><b>'+an(hd.d)+'</b><span><small>'+WDAYS[dt.getDay()]+'</small><em>'+an(dt.getDate())+' '+GMON[dt.getMonth()]+(odd?' ✦':'')+'</em></span></span>'+
   '<span class="imt">'+fmtT(t.i)+'</span><span class="imt">'+fmtT(t.f)+'</span></div>';
 }
 var hero,cd=0,f=0,txt='';
 if(cur){
  var span=cur.t.f-cur.t.i;
  if(now<cur.t.i){f=0;cd=cur.t.i-now;txt='على الإمساك'}
  else if(now<cur.t.f){f=(now-cur.t.i)/span;cd=cur.t.f-now;txt='على الإفطار'}
  else {f=1;cd=1440-now+cur.t.i;txt='على إمساك بكرة'}
  hero='<div class="ihero"><div class="ih-row"><div><div class="ih-name">رمضان '+an(R.year)+' هـ</div><div class="ih-sub">'+an(R.len)+' يومًا · يبدأ '+WDAYS[R.start.getDay()]+' '+an(R.start.getDate())+' '+GMON[R.start.getMonth()]+'</div></div>'+
   '<div class="ih-pin">'+IC('pin',13)+c[1]+'</div></div>'+
   '<div class="ih-today">اليوم <b>'+an(cur.hd.d)+'</b> رمضان · '+WDAYS[cur.dt.getDay()]+' '+an(cur.dt.getDate())+' '+GMON[cur.dt.getMonth()]+'</div>'+
   '<div class="itimes"><div class="ibox"><small>الإمساك</small><b>'+fmtT(cur.t.i).replace(/ (ص|م)$/,'')+'</b><i>'+fmtT(cur.t.i).slice(-1)+'</i></div>'+
   '<div class="ibox"><small>الإفطار</small><b>'+fmtT(cur.t.f).replace(/ (ص|م)$/,'')+'</b><i>'+fmtT(cur.t.f).slice(-1)+'</i></div></div>'+
   '<div class="icd"><span>باقي <b>'+fmtLeft(cd)+'</b> '+txt+'</span><div class="ibar"><i style="width:'+Math.round(Math.max(0,Math.min(1,f))*100)+'%"></i></div></div></div>';
 }else{
  var d1=imsTimes(R.start),to=Math.round((R.start-devNow())/864e5);
  hero='<div class="ihero"><div class="ih-row"><div><div class="ih-name">رمضان '+an(R.year)+' هـ</div><div class="ih-sub">'+an(R.len)+' يومًا · يبدأ '+WDAYS[R.start.getDay()]+' '+an(R.start.getDate())+' '+GMON[R.start.getMonth()]+'</div></div>'+
   '<div class="ih-pin">'+IC('pin',13)+c[1]+'</div></div>'+
   '<div class="ih-today">باقي <b>'+an(to)+'</b> يوم على رمضان · أول يوم '+WDAYS[R.start.getDay()]+' '+an(R.start.getDate())+' '+GMON[R.start.getMonth()]+'</div>'+
   '<div class="itimes"><div class="ibox"><small>إمساك أول يوم</small><b>'+fmtT(d1.i).replace(/ (ص|م)$/,'')+'</b><i>'+fmtT(d1.i).slice(-1)+'</i></div>'+
   '<div class="ibox"><small>إفطار أول يوم</small><b>'+fmtT(d1.f).replace(/ (ص|م)$/,'')+'</b><i>'+fmtT(d1.f).slice(-1)+'</i></div></div></div>';
 }
 var h='<div class="scr imx"><div class="rtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>إمساكية رمضان</h3><button class="cb" data-go="pray" aria-label="مواقيت الصلاة">'+IC('mosque',18)+'</button></div>'+
  '<div class="sbody">'+hero+
  '<div class="sec">كل أيام رمضان</div>'+
  '<div class="imtab"><div class="imh"><span>اليوم</span><span>الإمساك</span><span>الإفطار</span></div>'+rows+'</div>'+
  '<p class="note">الإمساك قبل الفجر بـ'+an(IMS)+' دقائق · المواقيت محسوبة لمدينة '+c[1]+' بطريقة '+ptimes(devNow().getFullYear(),devNow().getMonth()+1,devNow().getDate()).method+' · تواريخ الشهر حسب تقويم أم القرى، ورمضان قد يبدأ يومًا قبله أو بعده حسب الرؤية.</p>'+
  '</div></div>';
 return h;
}
function imsTick(){if(view.t!=='ims')return;var R=ramInfo();if(!R)return;var c=city(),now=devMin(),k=dkey(devNow()),el=document.querySelector('.icd span');
 if(!el)return;for(var i=0;i<R.len;i++){var dt=new Date(R.start.getTime()+i*864e5);if(dkey(dt)!==k)continue;
  var t=imsTimes(dt),cd,txt;
  if(now<t.i){cd=t.i-now;txt='على الإمساك'}else if(now<t.f){cd=t.f-now;txt='على الإفطار'}else{cd=1440-now+t.i;txt='على إمساك بكرة'}
  el.innerHTML='باقي <b>'+fmtLeft(cd)+'</b> '+txt;var bar=document.querySelector('.ibar i');if(bar){var span=t.f-t.i;bar.style.width=Math.round(Math.max(0,Math.min(1,now<t.i?0:(now<t.f?(now-t.i)/span:1)))*100)+'%'}return}}

/* ---- ui ---- */
function ring(sz,sw,f,col,tr){var r=(sz-sw)/2,c=2*Math.PI*r;f=Math.max(0,Math.min(1,f));return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 0 '+sz+' '+sz+'"><circle cx="'+sz/2+'" cy="'+sz/2+'" r="'+r+'" fill="none" stroke="'+(tr||'rgba(255,255,255,.22)')+'" stroke-width="'+sw+'"/><circle class="pr" cx="'+sz/2+'" cy="'+sz/2+'" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+c*(1-f)+'" style="transition:stroke-dashoffset .35s ease"/></svg>'}
function tabs(){var T=[['home','home','الرئيسية'],['fav','heart','المفضلة'],['pray','mosque','الصلاة'],['tas','beads','المسبحة'],['stat','chart','إنجازك']];
 return '<div class="tabs">'+T.map(function(t){return '<button data-t="'+t[0]+'" class="'+(view.t===t[0]?'on':'')+'">'+IC(t[1],22)+t[2]+'</button>'}).join('')+'</div>'}
/* Fit the home screen to the real viewport: measure the scroller, shrink the
   spacing (--hs) and the type (--ht) until the last occasion line clears the tab bar. */
/* The app box must match what the phone actually shows: 100% of html is the layout
   viewport, which is taller than the visible area while Safari's bars are out. */
function fitAppHeight(){
 var vv=window.visualViewport,h=vv?vv.height:window.innerHeight;
 var ae=document.activeElement,typing=ae&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
 if(typing||!h)return;
 document.documentElement.style.setProperty('--app-h',Math.round(h)+'px');
}
function fitHome(){
 fitAppHeight();
 var root=document.documentElement,main=document.querySelector('.main'),tabs=document.querySelector('.tabs');
 root.style.setProperty('--hs','1');root.style.setProperty('--ht','1');
 if(!main||!tabs||!document.querySelector('.hbn'))return;
 var s=1,i=0;
 while(i++<6){
  var mTop=main.getBoundingClientRect().top,tTop=tabs.getBoundingClientRect().top;
  var tgt=main.querySelector('.occ')||main.querySelector('.scard')||main.querySelector('.hdy');
  if(!tgt)return;
  var need=tgt.getBoundingClientRect().bottom-mTop,avail=tTop-mTop-6;
  if(need<=avail)break;
  s=s*Math.min(1,(avail*0.995)/need);
  if(s<0.44)s=0.44;
  root.style.setProperty('--hs',s.toFixed(3));
  root.style.setProperty('--ht',Math.max(0.74,s).toFixed(3));
 }
}
/* A reminder knows where it should land: the morning one opens أذكار الصباح on the first
   unfinished dhikr, the evening one أذكار المساء, the every-N-minutes one the counter, and the
   Ramadan ones استعداد رمضان. The same map serves a notification tap on a warm app and a cold
   start from ?go=… when the app was closed. */
var PEND='adhkar.go',lastGo='';
function firstUnread(c){var l=list(c),i=0;for(;i<l.length;i++)if(cnt(c,l[i].id)<l[i].k)break;return i>=l.length?0:i}
function goTo(g){
 if(!g)return false;
 if(g==='morning'||g==='evening'||g==='sleep'||g==='wake'||g==='prayer'||g==='daily'||g==='quran'){view={t:'read',id:g,i:firstUnread(g)}}
 else if(g==='season'){view={t:'season'}}
 else if(g==='ims'){view={t:'ims'}}
 else if(g==='mine'){view={t:'mine'}}
 else if(g==='home'||g==='pray'||g==='tas'||g==='stat'||g==='set'||g==='fav'){view={t:g}}
 else return false;
 lastGo=g;render();return true}
function deepLink(){var m=(location.search+'&'+location.hash).match(/[?&#]go=([a-zA-Z]+)/);
 var g=m?m[1].toLowerCase():null;
 if(!g)try{g=sessionStorage.getItem(PEND)}catch(e){}
 if(!g)return false;
 try{sessionStorage.removeItem(PEND)}catch(e){}
 if(m)try{history.replaceState(history.state,'',location.pathname)}catch(e){}
 return goTo(g)}
/* The browser paints the status bar (and the TWA window) with theme-color. One fixed colour left a
   green band over cream screens, so the bar follows whatever screen is on display: the screen's own
   background if it has one, otherwise the app background for the current theme and dark mode. */
function syncBarColor(){
 var el=document.querySelector('.scr'),c='';
 if(el){var s=getComputedStyle(el).backgroundColor;if(s&&s!=='rgba(0, 0, 0, 0)'&&s!=='transparent')c=s}
 var bg=getComputedStyle(document.body).backgroundColor;
 /* The theme colours live on body, so the html layer kept the light cream and showed as a pale strip
    at the bottom edge (over the home-indicator area) whenever a screen was mid-transition. Paint the
    html layer with the same colour the body is using. */
 if(bg&&document.documentElement.style.backgroundColor!==bg)document.documentElement.style.backgroundColor=bg;
 if(!c)c=bg;
 var m=document.querySelector('meta[name="theme-color"]');
 if(m&&c&&m.getAttribute('content')!==c)m.setAttribute('content',c)}
function render(){
 document.body.className=((S.dark?'dark ':'')+(S.theme||'')).trim();document.documentElement.style.setProperty('--fs',S.fs+'px');
 var keep=view.t,m0=document.querySelector('.main'),r0=document.querySelector('.rbody'),c0=document.querySelector('.mc');
 var sc={main:m0?m0.scrollTop:0,rbody:r0?r0.scrollTop:0,mc:c0?c0.scrollTop:0};
 var h;
 if(view.t==='read'){h=readView()}else if(view.t==='season'){h=seasonView()}else if(view.t==='ims'){h=imsView()}else if(view.t==='mine'){h=mineView()}else if(view.t==='mineadd'){h=mineAddView()}else if(view.t==='minec'){h=mineCView()}else{var V={home:home,pray:prayView,tas:tasView,stat:statView,set:setView,fav:favView};h='<div class="scr"><div class="main"'+(view.t==='tas'?' data-tapall="tas"':'')+'>'+V[view.t]()+'</div>'+tabs()+'</div>'}
 syncHist();$('#app').innerHTML=h;bind();cd();
 if(keep===view.t){var a=document.querySelector('.main'),b=document.querySelector('.rbody'),d=document.querySelector('.mc');
  if(a&&sc.main)a.scrollTop=sc.main;if(b&&sc.rbody)b.scrollTop=sc.rbody;if(d&&sc.mc)d.scrollTop=sc.mc}
 syncBarColor();fitHome()}
function pill(){var n=nextPrayer();return '<div class="pill" data-gopray="1"><span class="ib">'+IC('mosque',20)+'</span><div class="t"><b>الصلاة القادمة: '+n.n+'</b><span>'+fmtT(n.at)+' · '+city()[1]+'</span></div><div class="cdb" data-cd2="1">'+cdHTML(n.left)+'</div></div>'}
function home(){
 var sg=suggest(),sc=sg.id,c=catById(sc),p=catProg(sc),r=POOL[Math.floor(Date.now()/36e5)%POOL.length],f=p.n?p.done/p.n:0;
 var now=new Date(),tm=new Date(now.getTime()+864e5),hij=now.toLocaleDateString('ar-EG-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'});
 var gt=greet(),wn=/^أذكار/.test(c.n)?c.n:'أذكار '+c.n;
 var h='<div class="hbn"><button class="hbn-gear" data-go="set" aria-label="الإعدادات">'+IC('cog',18)+'</button><div class="hbn-name">حصن المسلم</div><div class="hbn-date">'+IC('moon',12)+'<span class="hij">'+hij+'</span></div></div>';
 h+=missCard();
 h+='<div class="hwd"><div class="hwd-k">وردك الآن</div><div class="hwd-row"><h2 class="hwd-n">'+esc(wn)+'</h2><button class="hwd-go" data-read="'+sc+'">'+(p.done?'متابعة':'ابدأ')+'</button></div><div class="hwd-sub">'+esc(c.d)+'</div><div class="hwd-br"><div class="hwd-bar"><i style="width:'+Math.round(f*100)+'%"></i></div><span class="hwd-c">'+an(p.done)+' / '+an(p.n)+'</span></div></div>';
 h+=pill();
 var days=['أحد','اثن','ثلا','أرب','خمي','جمع','سبت'],wk='';
 for(var i=6;i>=0;i--){var d=new Date();d.setDate(now.getDate()-i);var rec=S.hist[dkey(d)]||{};wk+='<div class="hdy-d'+(i===0?' td':'')+'"><i class="'+(rec.d?'on':'')+'"></i><small>'+(i===0?'اليوم':days[d.getDay()])+'</small></div>'}
 var dc=[['morning','sun','الصباح'],['evening','sunset','المساء'],['sleep','bed','النوم'],['wake','sunrise','الاستيقاظ']].map(function(x){var q=catProg(x[0]),dn=q.n&&q.done>=q.n,pf=q.n?q.done/q.n:0;return '<button class="hdy-bt" data-read="'+x[0]+'"><span class="hdy-ic'+(dn?' dn':'')+'"><svg class="hdy-rg" viewBox="0 0 54 54"><circle class="tk" cx="27" cy="27" r="25"/><circle class="pv" cx="27" cy="27" r="25" style="stroke-dashoffset:'+(157.1*(1-pf)).toFixed(1)+'"/></svg>'+IC(x[1],21)+(dn?'<i class="hdy-ok">'+IC('check',11)+'</i>':'')+'</span><small>'+x[2]+'</small></button>'}).join('');
 h+='<div class="hdy"><div class="hdy-h">أذكار اليوم</div><div class="hdy-b">'+dc+'</div><div class="hdy-div"></div><div class="hdy-l">آخر ٧ أيام</div><div class="hdy-w">'+wk+'</div></div>';
 h+=seasonCard();
 var oc=occ(now).map(function(x){return ['اليوم',x]}).concat(occ(tm).map(function(x){return ['بكرة',x]})).slice(0,2);
 if(oc.length)h+='<div class="sec">مناسبات</div>'+oc.map(function(x){return '<div class="occ"><span class="occ-i">'+IC(x[1][0],14)+'</span><div class="occ-t"><span class="occ-w">'+x[0]+'</span> · '+x[1][1]+'</div></div>'}).join('');
 h+='<div class="sec">الأذكار</div><div class="list">'+(Object.keys(S.fav).length?'<button class="it" data-read="fav"><div class="ib">'+IC('heart',24)+'</div><div class="t"><b>المفضلة</b><span>'+an(Object.keys(S.fav).length)+' ذكر محفوظ</span></div></button>':'')+mineRow()+CATS.filter(function(c){return !c.hid}).map(function(c){var p=catProg(c.id),f=p.n?p.done/p.n:0;return '<button class="it" data-read="'+c.id+'"><div class="ib">'+IC(CATIC[c.id],24)+'</div><div class="t"><b>'+c.n+'</b><span>'+c.d+' · '+an(p.n)+'</span></div><div class="e">'+IC('chev',16)+'</div></button>'}).join('')+'</div>';
 h+='<div class="sec">ذكر الساعة</div><div class="quote"><div class="orn">'+IC('beads',14)+'</div><div class="tx">'+esc(r.t)+'</div><small>'+esc(r.s||'')+'</small></div>';return h}
function prayView(){var P=ptoday(),n=nextPrayer(),c=city(),now=new Date();
 var h='<h1 class="h1">مواقيت الصلاة</h1><p class="sub">'+c[1]+' · <span class="hij">'+now.toLocaleDateString('ar-EG-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'})+'</span></p>';
 h+='<div class="hero"><div class="k">'+IC('mosque',18)+'الصلاة القادمة</div><h2>'+n.n+'</h2><p>'+fmtT(n.at)+'</p><div class="row"><div class="cdl" data-cd="1">'+fmtLeft(n.left)+'</div><span style="opacity:.8;font-size:13px">متبقي</span></div></div>';
 h+='<div class="list">'+PN.map(function(x){var isN=x[0]===n.k,past=P.t[x[0]]<=P.now&&!isN;return '<div class="it prow'+(isN?' nx':'')+(past?' ps':'')+'" style="cursor:default"><div class="ib">'+IC(x[0]==='fajr'?'sunrise':x[0]==='sunrise'?'sun':x[0]==='maghrib'?'sunset':x[0]==='isha'?'moon':'sun',22)+'</div><div class="t"><b>'+x[1]+'</b></div><div class="e" style="font-size:16px;color:var(--ink)">'+fmtT(P.t[x[0]])+'</div></div>'}).join('')+'</div>';
 h+='<div class="list st"><label><span class="l"><span class="ib">'+IC('pin',18)+'</span>المدينة</span><select data-city="1">'+CITIES.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===S.city?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select></label></div>';
 return h}
function tasView(){var m=S.tm,seg='<div class="seg">'+[['free','حرة'],['ist','استغفار'],['sal','صلاة على النبي']].map(function(x){return '<button data-tm="'+x[0]+'" class="'+(m===x[0]?'on':'')+'">'+x[1]+'</button>'}).join('')+'</div>';
 var h='<h1 class="h1">المسبحة</h1><div class="tw">'+seg;
 if(m==='free'){var t=S.tt==null?33:S.tt,n=t?S.tas%t:S.tas,lap=t?Math.floor(S.tas/t):0,f=t?n/t:0;
  h+='<button class="big" data-tas="1">'+ring(260,7,f,'var(--gold)','var(--line)')+'<span class="n"><b>'+an(n)+'</b><small>'+(t?'من '+an(t):'')+'</small></span></button><div class="seg sm">'+[33,99,100,0].map(function(x){return '<button data-tt="'+x+'" class="'+(t===x?'on':'')+'">'+(x?an(x):'حر')+'</button>'}).join('')+'</div><div class="tot">الإجمالي '+an(S.tas)+(lap?' · '+an(lap)+' دورة':'')+'</div><button class="btn o" data-tasr="1" style="display:flex;gap:8px;align-items:center">'+IC('reset',18)+'تصفير</button>'}
 else{var c=getC(m),txt=m==='ist'?'أَسْتَغْفِرُ اللَّهَ':'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ';
  h+='<div class="ctxt">'+txt+'</div><button class="big" data-ctrm="'+m+'">'+ring(260,7,c.n/c.g,c.n>=c.g?'var(--acc2)':'var(--gold)','var(--line)')+'<span class="n"><b>'+an(c.n)+'</b><small>الهدف '+an(c.g)+'</small></span></button><div class="seg sm">'+[33,100,300,1000].map(function(x){return '<button data-goal="'+x+'" class="'+(c.g===x?'on':'')+'">'+an(x)+'</button>'}).join('')+'</div><div class="tot">'+(c.n>=c.g?'ما شاء الله، حققت هدف اليوم':'باقي '+an(c.g-c.n)+' لهدف اليوم')+'</div><button class="btn o" data-ctrr="'+m+'" style="display:flex;gap:8px;align-items:center">'+IC('reset',18)+'تصفير اليوم</button>'}
 return h+'</div>'}
function mineView(){var l=mineList();
 var h='<div class="mtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>أذكاري</h3><span style="width:42px"></span></div>';
 if(!l.length){
  h+='<div class="mempty"><div class="ic">'+IC('beads',26)+'</div><b>لسه مفيش أذكار خاصة</b></div>';
 }else{
  h+='<div class="list">'+l.map(function(x){var c=mineC(x),f=x.n?Math.min(1,c/x.n):0,dn=c>=x.n;
   return '<button class="mrow" data-mine-open="'+x.i+'"><div class="t"><b>'+esc(x.t)+'</b><span>'+an(c)+' من '+an(x.n)+(dn?' · تمّ':'')+'<i class="mbadge">'+(x.m==='d'?'ورد يومي'+(x.tm?' · '+fmtT(mins(x.tm)):''):'مرة واحدة')+'</i></span></div><div class="e"><span class="mini rg" style="width:30px;height:30px">'+ring(30,3,f,'var(--acc2)','var(--line)')+'</span>'+IC('chev',16)+'</div></button>'}).join('')+'</div>';
 }
 h+='<button class="madd" data-mine-add="1">'+IC('plus',18)+'أضف ذكرًا</button>';
 return h}
function mineAddView(){
 return '<div class="scr rd"><div class="mtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>ذكر جديد</h3><span style="width:42px"></span></div>'+
 '<div class="mc" style="align-items:stretch">'+
 '<div class="mlbl">نص الذكر</div><textarea class="mta" id="mtxt" maxlength="600" placeholder="اكتب الذكر هنا…"></textarea>'+
 '<div class="mlbl">العدد اللي عايزه</div><input class="mnum" id="mnum" type="text" inputmode="numeric" autocomplete="off" value="١٠٠">'+
'<div id="mtw"><div class="mlbl">معاد الإشعار كل يوم</div><input class="mnum" id="mtime" type="time" value="'+(mform.t||'08:00')+'"></div>'+
 '<div class="mlbl">يتكرر إمتى؟</div><div class="seg">'+[['d','كل يوم'],['o','مرة واحدة']].map(function(x){return '<button data-mm="'+x[0]+'" class="'+(mform.m===x[0]?'on':'')+'">'+x[1]+'</button>'}).join('')+'</div>'+
 
 '<button class="madd" data-msave="1">'+IC('check',18)+'احفظ الذكر</button>'+
 '</div></div>'}
function mineCView(){var x=mineGet(view.id);
 if(!x)return '<div class="scr rd"><div class="mtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>أذكاري</h3><span style="width:42px"></span></div><div class="mc"><p class="note">الذكر ده مش موجود.</p></div></div>';
 var c=mineC(x),dn=c>=x.n,f=x.n?Math.min(1,c/x.n):0,fs=x.t.length>220?18:x.t.length>120?20:23;
 return '<div class="scr rd" data-tapall="mine"><div class="mtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>'+(x.m==='d'?'ورد يومي'+(x.tm?' · '+fmtT(mins(x.tm)):''):'مرة واحدة')+'</h3><span style="width:42px"></span></div>'+
 '<div class="mc" style="justify-content:center">'+
 '<div class="mctext" style="font-size:'+fs+'px">'+esc(x.t)+'</div>'+
 '<button class="mctr'+(dn?' dn':'')+'" data-mine-tap="1">'+ring(260,7,f,dn?'var(--acc2)':'var(--gold)','var(--line)')+'<span class="n"><b>'+(dn?IC('check',40):an(c))+'</b><small>من '+an(x.n)+'</small></span></button>'+
 '<div class="mmeta">'+(dn?'ما شاء الله، خلصت الذكر':'باقي '+an(Math.max(0,x.n-c)))+'</div>'+
 '<div class="mrow2"><button class="btn o" data-mine-reset="1">تصفير</button><button class="btn o mdel" data-mine-del="1">حذف</button></div>'+
 '</div></div>'}
function favHas(id){return (S.fc||[]).indexOf(id)>=0}
function favView(){
 var fc=(S.fc||[]).filter(function(id){return catById(id)}),fl=list('fav');
 var h='<h1 class="h1">المفضلة</h1>';
 if(!fc.length&&!fl.length)return h+'<div class="card2"><p class="note" style="text-align:center;margin:0">لسه فاضي</p></div>';
 if(fc.length)h+='<div class="sec">أقسام</div><div class="list">'+fc.map(function(id){var c=catById(id),p=catProg(id),f=p.n?p.done/p.n:0;
  return '<div class="it rowc"><button class="rmain" data-read="'+id+'"><div class="ib">'+IC(CATIC[id],24)+'</div><div class="t"><b>'+c.n+'</b><span>'+c.d+' · '+an(p.done)+' من '+an(p.n)+'</span></div></button><button class="fhb on" data-fc="'+id+'">'+IC('heart',20)+'</button></div>'}).join('')+'</div>';
 if(fl.length)h+='<div class="sec">أذكار</div><div class="list">'+fl.map(function(d){var cn=(catById(d.c[0])||{}).n||'';
  return '<div class="it rowc"><button class="rmain" data-open="'+d.id+'"><div class="t"><b class="dhk">'+esc(d.t.length>64?d.t.slice(0,64)+'…':d.t)+'</b><span>'+cn+' · '+an(d.k)+' مرة</span></div></button><button class="fhb on" data-fav="'+d.id+'">'+IC('heart',20)+'</button></div>'}).join('')+'</div>';
 return h}
function statView(){var st=streaks(),days=['ح','ن','ث','ر','خ','ج','س'],bars=[],mx=1,i,t=new Date();
 for(i=6;i>=0;i--){var d=new Date();d.setDate(t.getDate()-i);var h=S.hist[dkey(d)]||{n:0,d:false};bars.push({l:days[d.getDay()],n:h.n,d:h.d,t:i===0});if(h.n>mx)mx=h.n}
 var mp=catProg('morning'),ep=catProg('evening'),I=getC('ist'),Sa=getC('sal');
 var h='<h1 class="h1">إنجازك</h1>';
 h+='<div class="hero"><div class="k">'+IC('flame',18)+'أيام متواصلة</div><h2 style="font-size:54px;margin:2px 0">'+an(st.cur)+'</h2><p class="stn">أطول سلسلة: '+an(st.best)+'</p></div>';
 h+='<div class="sec">آخر ٧ أيام</div><div class="card2"><div class="bars">'+bars.map(function(b){return '<div class="bc"><div class="bv'+(b.t?' tn':'')+'" style="height:'+Math.max(6,Math.round(b.n/mx*100))+'px"></div><small>'+an(b.n)+'</small><i class="'+(b.d?'dn':'')+'">'+b.l+'</i></div>'}).join('')+'</div></div>';
 h+='<div class="chips"><div class="chip"><span class="ci">'+IC('beads',22)+'</span><b>'+an(S.total)+'</b><small>إجمالي الأذكار</small></div><div class="chip"><span class="ci">'+IC('check',22)+'</span><b>'+an(Object.keys(S.hist).filter(function(k){return S.hist[k].d}).length)+'</b><small>أيام مكتملة</small></div></div>';
 h+='<div class="sec">اليوم</div><div class="list">'+[['sunrise','أذكار الصباح',mp.done,mp.n],['sunset','أذكار المساء',ep.done,ep.n],['moon','الاستغفار',I.n,I.g],['mosque','الصلاة على النبي ﷺ',Sa.n,Sa.g]].map(function(x){var f=x[3]?x[2]/x[3]:0;return '<div class="it" style="cursor:default"><div class="ib">'+IC(x[0],22)+'</div><div class="t"><b>'+x[1]+'</b><span>'+an(x[2])+' / '+an(x[3])+'</span></div><div class="e"><span class="mini rg" style="width:30px;height:30px">'+ring(30,3,f,'var(--acc2)','var(--line)')+'</span></div></div>'}).join('')+'</div>';return h}
function sizeFor(t){var n=t.length,b=S.fs;return n>420?Math.min(b,21):n>260?Math.min(b,24):n>150?Math.min(b,27):b}
function readView(){var l=list(view.id),c=catById(view.id);
 if(view.id==='morning'||view.id==='evening'){var _p=view.id==='morning'?'m':'e';if(!S.opened)S.opened={m:'',e:''};if(S.opened[_p]!==today()){S.opened[_p]=today();save();badgeSync()}}
 if(view.i>=l.length){return '<div class="scr rd"><div class="rtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>'+c.n+'</h3><span style="width:42px"></span></div><div class="fin"><div class="ck"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.8 10 17.5 19 7"/></svg></div><h2>تقبّل الله منك</h2><p>أتممت '+c.n+'</p><div class="row" style="display:flex;gap:10px;justify-content:center"><button class="btn o" data-again="1">من البداية</button><button class="btn" data-home="1">الرئيسية</button></div></div></div>'}
 var d=l[view.i],n=cnt(view.id,d.id),done=n>=d.k,f=n/d.k;
 var segs=l.map(function(x,j){var dn=cnt(view.id,x.id)>=x.k;return '<i class="'+(dn?'d':j===view.i?'c':'')+'"></i>'}).join('');
 return '<div class="scr rd"><div class="rtop"><button class="cb" data-back="1">'+IC('next',20)+'</button><h3>'+c.n+' · '+an(view.i+1)+'/'+an(l.length)+'</h3><button class="cb" data-share="'+d.id+'">'+IC('share',19)+'</button><button class="cb'+(S.fav[d.id]?' on':'')+'" data-fav="'+d.id+'">'+IC('heart',20)+'</button></div><div class="segs">'+segs+'</div>'+
 '<div class="rbody" data-tapzone="1"><div class="pcard" data-d="'+d.id+'"><div class="tx" style="font-size:'+sizeFor(d.t)+'px">'+esc(d.t)+'</div>'+(d.s?'<div class="src">'+esc(d.s)+'</div>':'')+(d.h?'<div class="fd">'+esc(d.h)+'</div>':'')+'</div></div>'+
 '<div class="dock"><button class="cb nv" data-nav="-1" '+(view.i<=0?'disabled':'')+'>'+IC('next',22)+'</button><button class="ctr'+(done?' dn':'')+'" data-ctr="1">'+ring(132,6,f,'var(--acc2)','var(--line)')+'<span class="n"><b>'+(done?IC('check',34):an(n))+'</b><small>'+(d.k>1?'من '+an(d.k):'مرة')+'</small></span></button><button class="cb nv" data-nav="1" '+(view.i>=l.length?'disabled':'')+'>'+IC('chev',22)+'</button></div></div>'}
function row(ic,t,ctl){return '<label><span class="l"><span class="ib">'+IC(ic,18)+'</span>'+t+'</span>'+ctl+'</label>'}
function sw(k,v){return '<input type="checkbox" class="sw" data-k="'+k+'" '+(v?'checked':'')+'>'}
/* 17:01 -> ٥:٠١ م · 05:30 -> ٥:٣٠ ص */
function arTime(hm){var q=String(hm||'00:00').split(':'),h=+q[0]||0,mi=+q[1]||0,suf=h<12?'ص':'م',h12=h%12;if(!h12)h12=12;return an(h12)+':'+an(p2(mi))+' '+suf}
function timeRow(k,label,ic,auto,val){
 return '<div class="srow"><span class="l"><span class="ib">'+IC(ic,18)+'</span>'+label+'</span>'+
  '<span class="tctl"><span class="twrap"><span class="tbtn">'+arTime(val)+'</span><input type="time" class="tinp" data-k="'+k+'.t" value="'+val+'"></span>'+
  (auto?'<span class="tbadge">تلقائي</span>':'<button class="tauto" data-auto="'+k+'">رجّع التلقائي</button>')+
  '</span></div>'}
function hhmm(x){x=((Math.round(x)%1440)+1440)%1440;return p2(Math.floor(x/60))+':'+p2(x%60)}
/* Background reminders: one at morning adhkar time (15 min after Fajr) and one at evening adhkar
   time (15 min after Asr), each once a day, and skipped for a period already finished today. */
function pushCfg(){var P=ptoday(),mp=catProg('morning'),ep=catProg('evening'),c=city();
 var hh=hijri(devNow()),fast=(hh.m===7||hh.m===8||hh.m===9),ashr=(hh.m===9&&hh.d>=21);
 return {tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||'Africa/Cairo'),interval:(S.iv.on?Math.max(1,Math.min(1440,+S.iv.min||15)):0),from:S.iv.from,to:S.iv.to,
  morning:S.m.on?(S.m.auto===false?S.m.t:hhmm(P.t.fajr+15)):null,evening:S.e.on?(S.e.auto===false?S.e.t:hhmm(P.t.maghrib)):null,
  mman:S.m.auto===false,eman:S.e.auto===false,
  sahoor:fast?hhmm(P.t.fajr-30):null,iftar:fast?hhmm(P.t.maghrib-10):null,ashr:ashr?hhmm(P.t.isha):null,
  lat:c[2],lon:c[3],method:c[5],moff:0,eoff:0,
  fastnight:S.fast.on!==false,
  done:{m:mp.n>0&&mp.done>=mp.n,e:ep.n>0&&ep.done>=ep.n},
  custom:mineList().filter(function(x){return x.m==='d'&&x.tm}).map(function(x){return {i:x.i,t:x.tm}})}}
function bgSec(){var P=window.AdhkarPush,on=P&&P.active(),av=P&&P.available();
 return '<div class="sec">إشعارات في الخلفية (تجريبي)</div><div class="list st"><button class="it" data-bgp="1"'+(av?'':' disabled')+'><div class="ib">'+IC('bell',22)+'</div><div class="t"><b>'+(on?'إلغاء الاشتراك وحذف بياناتي':'فعّل الإشعارات في الخلفية')+'</b><span id="bgs">'+bgTxt()+'</span></div></button></div>'+
 ''}
function bgTxt(){var P=window.AdhkarPush;if(!P||!P.available())return 'مش متاحة لسه';if(P.active())return 'شغّالة';if(!P.standalone())return 'محتاجة تثبيت التطبيق على الشاشة الرئيسية';return 'مش مفعّلة'}
/* One tap that fetches the newest release, drops only the old app caches, and reloads. The user's
   own data (localStorage: progress, favourites, settings) is never touched. */
function doUpdate(){try{toast('بنجيب آخر نسخة…')}catch(e){}
 var go=function(){setTimeout(function(){try{location.reload()}catch(e){}},700)};
 try{if(reg&&reg.update)reg.update()}catch(e){}
 try{caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('adhkar-v')===0&&k!=='adhkar-v'+APPV}).map(function(k){return caches.delete(k)}))}).then(go,go)}catch(e){go()}}
function updSec(){return '<div class="sec">التحديث</div><div class="list st"><button class="it" data-upd="1"><div class="ib">'+IC('cog',22)+'</div><div class="t"><b>تحديث التطبيق</b><span>نسخة '+an(APPV)+' — دوس لو الأرقام دي قديمة</span></div></button></div>'}
/* One honest line about push: on, off, or waiting on an iOS permission. */
function pushStateTxt(){var P=window.AdhkarPush;if(!P)return 'مش متاحة';
 var st=P.state?P.state():'noapi';
 var m={on:'مفعّل',denied:'مقفول',default:'محتاج إذن',granted:'محتاج تجديد',install:'محتاج تثبيت',
  unsupported:'مش مدعوم',noapi:'مش متاحة',inactive:'مقفول'};
 return m[st]||m.inactive}
function setView(){var iv=S.iv;
 return '<h1 class="h1">الإعدادات</h1>'+
 '<div class="sec">التذكيرات</div><div class="list st">'+row('sunrise','أذكار الصباح',sw('m.on',S.m.on))+timeRow('m','الوقت','clock',S.m.auto!==false,S.m.t)+row('sunset','أذكار المساء',sw('e.on',S.e.on))+timeRow('e','الوقت','clock',S.e.auto!==false,S.e.t)+row('moon','تذكير ليلة الصيام',sw('fast.on',S.fast.on))+row('mosque','تذكير بعد كل صلاة',sw('pr.on',S.pr.on))+'</div>'+
 '<div class="sec">ذكر كل فترة</div><div class="list st">'+row('bell','تفعيل',sw('iv.on',iv.on))+row('clock','كل','<select data-k="iv.min">'+[1,5,10,15,20,30,45,60,90,120].map(function(m){return '<option value="'+m+'"'+(iv.min==m?' selected':'')+'>'+an(m)+' دقيقة</option>'}).join('')+'</select>')+row('sun','من','<input type="time" data-k="iv.from" value="'+iv.from+'">')+row('moon','إلى','<input type="time" data-k="iv.to" value="'+iv.to+'">')+row('bell','صوت التنبيه',sw('snd',S.snd))+row('beads','صوت العدّ',sw('tick',S.tick))+row('clock','إبقاء الشاشة مفتوحة',sw('wl',S.wl))+'</div>'+
 '<div class="sec">صوت العدّ</div><div class="list st">'+[['tick','الحالي','نبضة قصيرة، زي الأول'],['bead','سبحة','خرزة سبحة حقيقية'],['pen','زرار','زرار بلاستيك زي عدّاد السبحة'],['bead2','سبحة أغمق','نفس الخرزة بنغمة أعمق']].map(function(x){var on=(S.tickSnd||'tick')===x[0];return '<button class="it" data-snd="'+x[0]+'"><div class="ib">'+IC(x[0]==='tick'?'bell':'beads',22)+'</div><div class="t"><b>'+x[1]+'</b><span>'+x[2]+'</span></div><div class="e">'+(on?IC('check',18):IC('chev',16))+'</div></button>'}).join('')+'</div>'+
 '<div class="sec">الإشعارات</div><div class="list st"><label><span class="l"><span class="ib">'+IC('bell',18)+'</span>الحالة</span><span id="pstate" style="font-size:12px;line-height:1.5;max-width:58%;text-align:left;color:var(--mut)">'+pushStateTxt()+'</span></label><button class="it" data-perm="1"><div class="ib">'+IC('bell',22)+'</div><div class="t"><b>السماح بالإشعارات</b><span id="pst">'+permTxt()+'</span></div></button><button class="it" data-test="1"><div class="ib">'+IC('check',22)+'</div><div class="t"><b>جرّب إشعار الآن</b><span id="tst"></span></div></button></div>'+
 
 bgSec()+
 '<div class="sec">الاسم</div><div class="list st">'+row('heart','اسمك (اختياري)','<input type="text" data-k="name" maxlength="20" placeholder="مثلاً حازم" value="'+esc(S.name||'').replace(/"/g,'&quot;')+'" style="width:48%">')+'</div>'+
 '<div class="sec">المدينة</div><div class="list st">'+row('pin','مواقيت الصلاة','<select data-city="1">'+CITIES.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===S.city?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select>')+'</div>'+
 '<div class="sec">المظهر</div><div class="list st">'+row('drop','الثيم','<select data-theme="1">'+THEMES.map(function(t){return '<option value="'+t[0]+'"'+(t[0]===S.theme?' selected':'')+'>'+t[1]+'</option>'}).join('')+'</select>')+row('moon','الوضع الليلي',sw('dark',S.dark))+row('type','حجم الخط','<input type="range" min="22" max="40" value="'+S.fs+'" data-k="fs">')+'</div>'+
 updSec()+'<p class="note" style="text-align:center;margin-top:0">نسخة '+an(APPV)+' · © Hazem Saleh</p>'}
function permTxt(){if(!('Notification' in window))return 'مش متاحة';return {granted:'مفعّلة',denied:'مرفوضة',default:'لسه ماتفعّلتش'}[Notification.permission]}
function cd(){var n=nextPrayer(),e=document.querySelectorAll('[data-cd]');e.forEach(function(x){x.textContent=fmtLeft(n.left)});var g=document.querySelectorAll('[data-cd2]');g.forEach(function(x){x.innerHTML=cdHTML(n.left)})}
setInterval(function(){if(view.t==='home'||view.t==='pray')cd();imsTick()},20000);
function advance(){view.i++;render()}
/* ---- share card ---- */
function wrapLines(ctx,text,maxW){var out=[];text.split('\n').forEach(function(par){var w=par.split(/\s+/),line='';w.forEach(function(x){var t=line?line+' '+x:x;if(ctx.measureText(t).width>maxW&&line){out.push(line);line=x}else line=t});if(line)out.push(line)});return out}
function drawCard(d){var W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var x=cv.getContext('2d');
 var g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#0c3a31');g.addColorStop(.6,'#17614f');g.addColorStop(1,'#1f7a64');x.fillStyle=g;x.fillRect(0,0,W,H);
 x.fillStyle='rgba(8,40,33,.55)';x.beginPath();x.roundRect?x.roundRect(70,110,W-140,H-220,60):x.rect(70,110,W-140,H-220);x.fill();
 x.strokeStyle='#d8b468';x.globalAlpha=.8;x.lineWidth=3;x.beginPath();x.moveTo(W/2-120,200);x.lineTo(W/2-18,200);x.moveTo(W/2+18,200);x.lineTo(W/2+120,200);x.stroke();x.beginPath();x.arc(W/2,200,8,0,7);x.stroke();x.globalAlpha=1;
 x.direction='rtl';x.textAlign='center';x.fillStyle='#fff';var size=72,lines,maxH=760;
 for(;size>=28;size-=2){x.font='400 '+size+'px Amiri, serif';lines=wrapLines(x,d.t,W-260);if(lines.length*size*1.95<=maxH)break}
 var lh=size*1.95,y0=260+(maxH-lines.length*lh)/2+lh*.7;lines.forEach(function(l,i){x.fillText(l,W/2,y0+i*lh)});
 x.font='400 34px "IBM Plex Sans Arabic", sans-serif';x.fillStyle='rgba(255,255,255,.7)';if(d.s){var sl=wrapLines(x,d.s.length>90?d.s.slice(0,90)+'…':d.s,W-300);sl.slice(0,2).forEach(function(l,i){x.fillText(l,W/2,1075+i*46)})}
 x.font='500 32px "IBM Plex Sans Arabic", sans-serif';x.fillStyle='#d8b468';x.fillText('أذكار',W/2,1185);
 return cv}
function openShare(d){var ov=document.createElement('div');ov.className='ov';ov.innerHTML='<div class="sh"><div class="shi"><div class="empty" style="padding:60px 0">جاري تجهيز البطاقة…</div></div><div class="row2"><button class="btn" data-do="share">مشاركة</button><button class="btn o" data-do="save">حفظ الصورة</button><button class="btn o" data-do="txt">نسخ النص</button></div><button class="cl" data-do="close">إغلاق</button></div>';document.body.appendChild(ov);
 var blob=null;
 var go=function(){var cv=drawCard(d);cv.toBlob(function(b){blob=b;var u=URL.createObjectURL(b);ov.querySelector('.shi').innerHTML='<img src="'+u+'">'},'image/png')};
 (document.fonts&&document.fonts.load?Promise.all([document.fonts.load('48px Amiri'),document.fonts.load('32px "IBM Plex Sans Arabic"')]):Promise.resolve()).then(go,go);
 ov.onclick=function(e){var a=e.target.getAttribute&&e.target.getAttribute('data-do');if(e.target===ov||a==='close'){ov.remove();return}
  if(a==='txt'){var t=d.t+(d.s?'\n['+d.s+']':'');if(navigator.clipboard){navigator.clipboard.writeText(t);toast('تم النسخ')}}
  if(!blob)return;
  if(a==='share'){var f=new File([blob],'dhikr.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(function(){});else if(navigator.share)navigator.share({text:d.t}).catch(function(){});else toast('استخدم حفظ الصورة')}
  if(a==='save'){var l=document.createElement('a');l.href=URL.createObjectURL(blob);l.download='dhikr.png';document.body.appendChild(l);l.click();l.remove()}}}
window.__share=openShare;
var lastSwipe=0;
/* Swipe on the reading screen: right = next dhikr, left = previous. A swipe that starts on a button
   (the counter, the arrows) is left alone, and a mostly-vertical drag stays a page scroll. */
function swipeRead(){var rd=document.querySelector('.scr.rd');if(!rd)return;var sx=0,sy=0,st=0,on=false;
 rd.addEventListener('touchstart',function(e){if(e.touches.length!==1){on=false;return}var t=e.touches[0];sx=t.clientX;sy=t.clientY;st=Date.now();on=!(e.target.closest&&e.target.closest('button'))},{passive:true});
 rd.addEventListener('touchend',function(e){if(!on)return;on=false;var t=e.changedTouches[0];if(!t)return;
  var dx=t.clientX-sx,dy=t.clientY-sy;if(Date.now()-st>900)return;
  if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.6)return;
  var l=list(view.id);
  if(dx>0){if(view.i<l.length){view.i++;lastSwipe=Date.now();render()}}
  else{if(view.i>0){view.i--;lastSwipe=Date.now();render()}}},{passive:true})}
function bind(){
 document.querySelectorAll('.tabs button').forEach(function(b){b.onclick=function(){view={t:b.dataset.t};render()}});
 document.querySelectorAll('[data-read]').forEach(function(b){b.onclick=function(){if(Date.now()-lpAt<700)return;var c=b.dataset.read,l=list(c),i=0;for(;i<l.length;i++)if(cnt(c,l[i].id)<l[i].k)break;view={t:'read',id:c,i:i>=l.length?0:i};render()}});
 document.querySelectorAll('[data-home]').forEach(function(b){b.onclick=function(){view={t:'home'};render()}});
 document.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){view={t:b.dataset.go};render()}});
 document.querySelectorAll('[data-back]').forEach(function(b){b.onclick=function(){back()}});
 var gp=document.querySelector('[data-gopray]');if(gp)gp.onclick=function(){view={t:'pray'};render()};
 var ag=document.querySelector('[data-again]');if(ag)ag.onclick=function(){var p=dayP();Object.keys(p).forEach(function(k){if(k.indexOf(view.id+'|')===0)delete p[k]});save();view.i=0;render();try{if(window.AdhkarPush)AdhkarPush.sync(pushCfg())}catch(e){}};
 document.querySelectorAll('[data-nav]').forEach(function(b){b.onclick=function(){view.i=Math.max(0,view.i+ +b.dataset.nav);render()}});
 var tap=function(){var l=list(view.id),d=l[view.i],p=dayP();if(!d)return;var k=view.id+'|'+d.id;if((p[k]||0)>=d.k)return;p[k]=(p[k]||0)+1;recordCount(1);save();if(navigator.vibrate)navigator.vibrate(12);tock();
  var done=p[k]>=d.k,c=document.querySelector('.ctr');c.classList.remove('pulse');void c.offsetWidth;c.classList.add('pulse');
  var pr=c.querySelector('.pr'),r=+pr.getAttribute('r'),C=2*Math.PI*r;pr.setAttribute('stroke-dashoffset',C*(1-p[k]/d.k));
  if(done){c.classList.add('dn');c.querySelector('b').innerHTML=IC('check',34);if(navigator.vibrate)navigator.vibrate([20,40,20]);if(view.id==='morning'||view.id==='evening'){try{if(window.AdhkarPush)AdhkarPush.sync(pushCfg())}catch(e){}}setTimeout(advance,650)}else c.querySelector('b').textContent=an(p[k])};
 var ct=document.querySelector('[data-ctr]');if(ct)ct.onclick=function(e){e.stopPropagation();tap()};
 document.querySelectorAll('[data-mine]').forEach(function(b){b.onclick=function(){view={t:'mine'};render()}});
 document.querySelectorAll('[data-mine-add]').forEach(function(b){b.onclick=function(){mform={m:'d'};view={t:'mineadd'};render()}});
 document.querySelectorAll('[data-mm]').forEach(function(b){b.onclick=function(){mform.m=b.dataset.mm;document.querySelectorAll('[data-mm]').forEach(function(o){o.classList.toggle('on',o.dataset.mm===mform.m)});var w=document.querySelector('#mtw');if(w)w.style.display=mform.m==='d'?'':'none'}});
 document.querySelectorAll('[data-msave]').forEach(function(b){b.onclick=function(){
  var ta=document.querySelector('#mtxt'),ni=document.querySelector('#mnum');
  var raw=((ni&&ni.value)||'').replace(/[\u0660-\u0669]/g,function(c){return String(c.charCodeAt(0)-0x660)}).replace(/[^0-9]/g,'');
  var t=((ta&&ta.value)||'').replace(/\s+$/,'').replace(/^\s+/,''),n=Math.round(+(raw||0));
  if(!t){toast('اكتب نص الذكر الأول');return}
  if(!(n>0)){toast('اكتب عدد صحيح أكبر من صفر');return}
  if(n>100000)n=100000;
  var ti=document.querySelector('#mtime'),tmv=(mform.m==='d'&&ti&&ti.value)?ti.value:'';
  mineList().push({i:'m'+Date.now().toString(36),t:t.slice(0,600),n:n,m:mform.m,tm:tmv,c:0,d:today()});
  save();view={t:'mine'};render();
  try{if(window.AdhkarPush)AdhkarPush.sync(pushCfg())}catch(e){}
  toast(tmv?'تم الحفظ · هيوصلك إشعار '+fmtT(mins(tmv)):'تم حفظ الذكر')}});
 document.querySelectorAll('[data-mine-open]').forEach(function(b){b.onclick=function(){view={t:'minec',id:b.dataset.mineOpen};render()}});
 var mt=document.querySelector('[data-mine-tap]');
 var mineTap=function(){var x=mineGet(view.id);if(!x||mineDone(x)||!mt)return;
  mineBump(x);recordCount(1);save();
  var c=mineC(x),dn=c>=x.n,pr=mt.querySelector('.pr'),r=+pr.getAttribute('r'),C=2*Math.PI*r;
  pr.setAttribute('stroke-dashoffset',C*(1-c/x.n));
  mt.querySelector('b').textContent=an(c);
  var mm=document.querySelector('.mmeta');if(mm)mm.textContent=dn?'ما شاء الله، خلصت الذكر':'باقي '+an(Math.max(0,x.n-c));
  if(navigator.vibrate)navigator.vibrate(dn?[30,50,30]:8);tock();
  if(dn){mt.classList.add('dn');pr.setAttribute('stroke','var(--acc2)');mt.querySelector('b').innerHTML=IC('check',40);toast('ما شاء الله، خلصت الذكر')}};
 if(mt)mt.onclick=function(e){e.stopPropagation();mineTap()};
 /* Tapping anywhere on a counter screen counts: the text and the empty space around the ring, not
    just the ring. Every button (back, reset, delete, the ring, the tabs, the segments) is
    excluded, and a scroll drag or a swipe is never counted as a tap. */
 var tasTap=function(){if(view.t!=='tas')return;
  var big=document.querySelector('.main .big'),pr=big&&big.querySelector('.pr'),num=big&&big.querySelector('.n b'),small=big&&big.querySelector('.n small'),tot=document.querySelector('.main .tot');
  var off=function(f){if(!pr)return;var r=+pr.getAttribute('r'),C=2*Math.PI*r;pr.setAttribute('stroke-dashoffset',C*(1-Math.max(0,Math.min(1,f))))};
  if(S.tm==='free'){S.tas++;recordCount(1);save();
   var t=S.tt==null?33:S.tt,n=t?S.tas%t:S.tas,lap=t?Math.floor(S.tas/t):0;
   if(num)num.textContent=an(n);if(small&&t)small.textContent='من '+an(t);
   off(t?n/t:0);if(tot)tot.textContent='الإجمالي '+an(S.tas)+(lap?' · '+an(lap)+' دورة':'');
   if(navigator.vibrate)navigator.vibrate(t&&S.tas%t===0?[30,50,30]:8)}
  else{var c=getC(S.tm),was=c.n>=c.g;c.n++;recordCount(1);save();
   if(num)num.textContent=an(c.n);off(c.n/c.g);
   if(c.n>=c.g&&pr)pr.setAttribute('stroke','var(--acc2)');
   if(tot)tot.textContent=c.n>=c.g?'ما شاء الله، حققت هدف اليوم':'باقي '+an(Math.max(0,c.g-c.n))+' لهدف اليوم';
   if(navigator.vibrate)navigator.vibrate(c.n===c.g?[30,50,30]:8);
   if(c.n===c.g&&!was)toast('ما شاء الله، حققت هدف اليوم')}
  tock()};
 var ta=document.querySelector('[data-tapall]');
 if(ta){var tx0=0,ty0=0,tmoved=false,tkind=ta.getAttribute('data-tapall');
  ta.addEventListener('touchstart',function(e){if(e.touches.length===1){tx0=e.touches[0].clientX;ty0=e.touches[0].clientY}tmoved=false},{passive:true});
  ta.addEventListener('touchmove',function(e){var t=e.touches[0];if(t&&(Math.abs(t.clientX-tx0)>10||Math.abs(t.clientY-ty0)>10))tmoved=true},{passive:true});
  ta.onclick=function(e){if(tmoved)return;if(e.target.closest&&e.target.closest('button'))return;if(tkind==='tas')tasTap();else mineTap()}}
 document.querySelectorAll('[data-mine-reset]').forEach(function(b){b.onclick=function(){var x=mineGet(view.id);if(!x)return;x.c=0;x.d=today();save();render()}});
 document.querySelectorAll('[data-mine-del]').forEach(function(b){b.onclick=function(){var x=mineGet(view.id);if(!x)return;if(!confirm('تحذف الذكر ده؟'))return;S.mine=mineList().filter(function(y){return y.i!==x.i});save();view={t:'mine'};render();try{if(window.AdhkarPush)AdhkarPush.sync(pushCfg())}catch(e){}}});
 document.querySelectorAll('[data-season]').forEach(function(b){b.onclick=function(){view={t:'season'};render()}});
 document.querySelectorAll('[data-smonth]').forEach(function(b){b.onclick=function(){S.sm=+b.dataset.smonth;save();render()}});
 document.querySelectorAll('[data-sw]').forEach(function(b){b.onclick=function(){rsToggle(b.dataset.sw)}});
 swipeRead();
 /* Long-press a section row to put it in the favourites (or take it out). A normal tap still
    opens the section: after a long-press the following click is swallowed. */
 var lpAt=0;
 document.querySelectorAll('[data-read]').forEach(function(b){
  var id=b.dataset.read,ok=CATS.some(function(c){return c.id===id}),t=null,sx=0,sy=0;
  if(!ok)return;
  var fire=function(){t=null;lpAt=Date.now();var i=(S.fc||[]).indexOf(id),on=i<0;
   if(on)S.fc.push(id);else S.fc.splice(i,1);save();
   b.classList.add('lpdone');setTimeout(function(){b.classList.remove('lpdone')},450);
   if(navigator.vibrate)navigator.vibrate(on?[18,45,18]:[12]);
   toast(on?'تمت الإضافة للمفضلة':'إزالة من المفضلة')};
  var start=function(e){var p=e.touches?e.touches[0]:e;if(!p)return;sx=p.clientX;sy=p.clientY;clearTimeout(t);t=setTimeout(fire,500)};
  var move=function(e){var p=e.touches?e.touches[0]:e;if(!p)return;if(Math.abs(p.clientX-sx)>10||Math.abs(p.clientY-sy)>10){clearTimeout(t);t=null}};
  var end=function(){if(t){clearTimeout(t);t=null}};
  b.addEventListener('touchstart',start,{passive:true});
  b.addEventListener('touchmove',move,{passive:true});
  b.addEventListener('touchend',end,{passive:true});
  b.addEventListener('touchcancel',end,{passive:true});
  b.addEventListener('mousedown',start);
  b.addEventListener('mousemove',move);
  b.addEventListener('mouseup',end);
  b.addEventListener('mouseleave',end);
  b.addEventListener('contextmenu',function(e){e.preventDefault()});
 });
 var tz=document.querySelector('.scr.rd');if(tz&&view.t==='read')tz.onclick=function(e){if(Date.now()-lastSwipe<500)return;if(e.target.closest&&e.target.closest('button'))return;tap()};
 document.querySelectorAll('[data-fc]').forEach(function(b){b.onclick=function(e){e.stopPropagation();var id=b.dataset.fc,i=(S.fc||[]).indexOf(id);if(i<0)S.fc.push(id);else S.fc.splice(i,1);save();render()}});
 document.querySelectorAll('[data-open]').forEach(function(b){b.onclick=function(){var d=byId(b.dataset.open),c=d.c[0],l=list(c),i=0;for(;i<l.length;i++)if(l[i].id===d.id)break;view={t:'read',id:c,i:i>=l.length?0:i};render()}});
 document.querySelectorAll('[data-fav]').forEach(function(b){b.onclick=function(){var id=+b.dataset.fav;S.fav[id]=!S.fav[id];if(!S.fav[id])delete S.fav[id];save();render()}});
 document.querySelectorAll('[data-share]').forEach(function(b){b.onclick=function(){openShare(byId(b.dataset.share))}});
 var tb=document.querySelector('[data-tas]');if(tb)tb.onclick=function(e){e.stopPropagation();tasTap()};
 var tr=document.querySelector('[data-tasr]');if(tr)tr.onclick=function(){S.tas=0;save();render()};
 document.querySelectorAll('[data-tt]').forEach(function(b){b.onclick=function(){S.tt=+b.dataset.tt;save();render()}});
 document.querySelectorAll('[data-tm]').forEach(function(b){b.onclick=function(){S.tm=b.dataset.tm;save();render()}});
 var cm=document.querySelector('[data-ctrm]');if(cm)cm.onclick=function(e){e.stopPropagation();tasTap()};
 document.querySelectorAll('[data-goal]').forEach(function(b){b.onclick=function(){getC(S.tm).g=+b.dataset.goal;save();render()}});
 var cr=document.querySelector('[data-ctrr]');if(cr)cr.onclick=function(){getC(cr.dataset.ctrr).n=0;save();render()};
 document.querySelectorAll('[data-city]').forEach(function(s){s.onchange=function(){S.city=s.value;save();render();try{if(window.AdhkarPush)AdhkarPush.sync(pushCfg())}catch(e){}}});
 document.querySelectorAll('[data-theme]').forEach(function(s){s.onchange=function(){S.theme=s.value;save();render()}});
 document.querySelectorAll('[data-snd]').forEach(function(b){b.onclick=function(){S.tickSnd=b.dataset.snd;save();preview(b.dataset.snd);render()}});
 document.querySelectorAll('[data-k]').forEach(function(i){i.onchange=i.oninput=function(){var p=i.dataset.k.split('.'),v=i.type==='checkbox'?i.checked:(i.type==='range'||i.tagName==='SELECT'?+i.value:i.value);
  if(p.length===2)S[p[0]][p[1]]=v;else S[p[0]]=v;if(p[0]==='iv')S.next=0;
  /* a time he set by hand wins and stays: the daily prayer-time refresh leaves it alone */
  if(p[0]==='m'||p[0]==='e'){if(p[1]==='t')S[p[0]].auto=false;save();render();try{if(window.AdhkarPush)AdhkarPush.sync(pushCfg())}catch(e){}return}
  save();if(window.AdhkarPush&&p[0] in {m:1,e:1,iv:1,fast:1})AdhkarPush.sync(pushCfg());if(i.type==='range'){document.documentElement.style.setProperty('--fs',S.fs+'px')}else if(p[0]==='dark')render()}});
 document.querySelectorAll('[data-auto]').forEach(function(b){b.onclick=function(){var k=b.dataset.auto,P=ptoday();S[k].auto=true;S[k].t=(k==='m')?hhmm(P.t.fajr+15):hhmm(P.t.maghrib);save();render();try{if(window.AdhkarPush)AdhkarPush.sync(pushCfg())}catch(e){}toast('رجع للتلقائي')}});
 var pm=document.querySelector('[data-perm]');if(pm)pm.onclick=function(){if(!('Notification' in window)){toast('أضف التطبيق للشاشة الرئيسية الأول');return}Notification.requestPermission().then(function(){var e=$('#pst');if(e)e.textContent=permTxt()})};
 document.querySelectorAll('[data-upd]').forEach(function(b){b.onclick=function(){doUpdate()}});
 var bg=document.querySelector('[data-bgp]');if(bg)bg.onclick=function(){var P=window.AdhkarPush;if(!P||!P.available())return;var go=P.active()?P.disable():P.enable(pushCfg());go.then(function(r){var m={install:'أضف التطبيق للشاشة الرئيسية وافتحه منها الأول',denied:'الإشعارات مرفوضة، فعّلها من إعدادات الآيفون',server:'السيرفر مش متاح دلوقتي، جرّب بعدين',error:'حصل خطأ، جرّب تاني',unsupported:'المتصفح ده مش بيدعم الإشعارات'};if(r&&r.ok)toast(P.active()?'تم تفعيل الإشعارات':'تم الإلغاء وحذف بياناتك من السيرفر');else toast((r&&m[r.why])||'ماتمش، جرّب تاني');render()})};
 var ts=document.querySelector('[data-test]');if(ts)ts.onclick=function(){
  var P=window.AdhkarPush,el=document.querySelector('#tst'),pe=document.querySelector('#pstate');
  if(!P){if(el)el.textContent='الإشعارات مش متاحة هنا';return}
  if(el)el.textContent='بيبعت…';
  P.test().then(function(r){
   var txt;
   if(r&&r.ok)txt='✅ السيرفر قبل الإشعار ('+r.status+')';
   else if(r&&r.why==='noauth')txt='مش مفعّل من التطبيق — فعّله من «إشعارات في الخلفية» تحت';
   else if(r&&r.why==='denied')txt='الإذن مقفول من إعدادات الآيفون ← الإشعارات ← أذكار';
   else if(r&&r.why==='gone')txt='الاشتراك ده بقى قديم، التطبيق بيسجّل من جديد — جرّب تاني';
   else if(r&&r.why==='install')txt='لازم تفتح التطبيق من الشاشة الرئيسية';
   else if(r&&r.why==='server')txt='السيرفر مش متاح دلوقتي، جرّب بعد شوية';
   else if(r&&r.status)txt='السيرفر رفض الإشعار ('+r.status+')';
   else txt='ماتمش، جرّب تاني';
   if(el)el.textContent=txt;
   if(pe)pe.textContent=pushStateTxt();
   toast(txt);
   if(r&&r.why==='gone'){try{P.recover(pushCfg())}catch(e){}}
  },function(){if(el)el.textContent='حصل خطأ في الاتصال، جرّب تاني'})}}
var reg=null;
var hadC=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('controllerchange',function(){if(hadC&&view.t!=='read'&&!document.querySelector('.ov')){try{if(lastGo)sessionStorage.setItem(PEND,lastGo)}catch(e){}location.reload()}});
/* v81: the phone must pick up a new version on its own. The service worker URL carries the
   version, so a new release is a brand new script (no update check needed, and GitHub Pages'
   10-minute cache cannot hide it), and the page reloads itself once when the new worker takes
   over. User data (localStorage) is never touched. */
var SWV=83;
if('serviceWorker' in navigator){var hadCtrl=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',function(){try{if(hadCtrl&&!sessionStorage.getItem('adh-sw-rl')){sessionStorage.setItem('adh-sw-rl','1');location.reload()}}catch(e){}});
 navigator.serviceWorker.register('sw.js?v='+SWV,{updateViaCache:'none'}).then(function(r){reg=r;try{r.update()}catch(e){}}).catch(function(){})};
/* A notification tapped while the app was already open: the worker focuses this window and posts
   the destination instead of opening a second one. */
if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('message',function(e){var g=e.data&&e.data.go;if(g)goTo(g)});
var AC=null;function unlock(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();loadSnd()}catch(e){}}
/* The three counter sounds ship with the app and are decoded once, so a tap never waits on the
   network. Only the chosen one is played; the built-in tick stays the default. */
var SB={},SBq={};
function loadSnd(){if(!AC)return;['bead','pen','bead2'].forEach(function(k){if(SB[k]||SBq[k])return;SBq[k]=1;
 fetch('sounds/'+k+'.mp3').then(function(r){return r.arrayBuffer()}).then(function(b){
  return new Promise(function(res,rej){try{AC.decodeAudioData(b,res,rej)}catch(e){rej(e)}})
 }).then(function(buf){SB[k]=buf}).catch(function(){})})}
function playBuf(k,g){var b=SB[k];if(!b||!AC)return false;try{
 var s=AC.createBufferSource(),g2=AC.createGain();s.buffer=b;g2.gain.value=g||0.18;s.connect(g2);g2.connect(AC.destination);s.start(0);return true}catch(e){return false}}
/* A short soft click for every count, built in the audio context (no file, no music). The first
   touch anywhere unlocks the context, so the very first tap already ticks. */
function tock(){if(!S.tick||!AC||AC.state!=='running')return;var sk=S.tickSnd;if(sk&&sk!=='tick'&&playBuf(sk,0.18))return;try{
 var t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
 o.type='triangle';o.frequency.setValueAtTime(1180,t);o.frequency.exponentialRampToValueAtTime(620,t+.055);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.085,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+.075);
 o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+.09)}catch(e){}}
function preview(k){try{if(!AC)unlock();if(AC&&AC.state==='suspended')AC.resume()}catch(e){}loadSnd();
 if(k==='tick'){var o=S.tick;S.tick=true;tock();S.tick=o;return}
 if(!playBuf(k,0.22))setTimeout(function(){playBuf(k,0.22)},400)}
['pointerdown','keydown'].forEach(function(ev){document.addEventListener(ev,unlock,{passive:true})});
document.addEventListener('pointerdown',function(){lastGo=''},{once:true,capture:true});
['touchstart','click'].forEach(function(n){document.addEventListener(n,unlock,{passive:true})});
function chime(){if(!S.snd||!AC||AC.state!=='running')return;try{[[660,0],[880,.22]].forEach(function(f){var o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+f[1];o.type='sine';o.frequency.value=f[0];g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.7);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+.75)})}catch(e){}}
var wlk=null;function applyWL(){if(!('wakeLock' in navigator))return;if(S.wl&&!document.hidden&&!wlk){navigator.wakeLock.request('screen').then(function(l){wlk=l;l.addEventListener('release',function(){wlk=null})}).catch(function(){})}else if(!S.wl&&wlk){wlk.release();wlk=null}}
/* force=1: a reminder the user set himself (the every-N-minutes dhikr). It must always show a
   visible notification, push on or off, and with its own tag so iOS never treats it as an update
   of an earlier one. The morning/evening pair is left to the server while push is on. */
function notify(title,body,force,go){if(nm())title=title+' يا '+nm();chime();if(navigator.vibrate)navigator.vibrate([200,100,200]);
 if('Notification' in window&&Notification.permission==='granted'&&(force||!(window.AdhkarPush&&AdhkarPush.active()))){
  try{var o={body:body,icon:'icons/icon-192.png',dir:'rtl',lang:'ar',tag:force?('adhkar-'+Date.now()):'adhkar',data:{go:go||''}};
   if(reg)reg.showNotification(title,o);else new Notification(title,o)}catch(e){}}}
function mins(t){var p=t.split(':');return +p[0]*60+ +p[1]}
function tick(){applyWL();var n=new Date(),m=n.getHours()*60+n.getMinutes(),k=today(),due=[];
 // Morning and evening adhkar follow the sun: Fajr+15 and Maghrib, recomputed when the day turns.
 try{if(S.td!==k){var P0=ptoday();S.td=k;if(S.m.auto!==false)S.m.t=hhmm(P0.t.fajr+15);if(S.e.auto!==false)S.e.t=hhmm(P0.t.maghrib);save()}}catch(e){}
 if(!S.fired[k]){S.fired={};S.fired[k]={}}
 [['m','أذكار الصباح','حان وقت أذكار الصباح 🌅'],['e','أذكار المساء','حان وقت أذكار المساء 🌇']].forEach(function(x){var c=S[x[0]];
  if(c.on&&!S.fired[k][x[0]]&&m>=mins(c.t)&&m<mins(c.t)+180){S.fired[k][x[0]]=1;due.push({at:mins(c.t),t:x[1],b:x[2],g:x[0]==='m'?'morning':'evening'})}});
 if(S.pr.on){var lp=lastPrayer();if(lp&&lp.ago<=4&&!S.fired[k]['p'+lp.k]){S.fired[k]['p'+lp.k]=1;due.push({at:m-lp.ago,t:'أذكار بعد الصلاة',b:'حان وقت أذكار بعد صلاة '+lp.n,g:'prayer'})}}
 var iv=S.iv,ivd=null;if(iv.on){var inW=m>=mins(iv.from)&&m<=mins(iv.to);
  if(!S.next)S.next=Date.now()+iv.min*6e4;
  if(Date.now()>=S.next){S.next=Date.now()+iv.min*6e4;if(inW){var d=POOL[Math.floor(Math.random()*POOL.length)];ivd={at:m,t:'ذكر',b:d.t,g:'tas'}}}}
 if(ivd&&!(window.AdhkarPush&&AdhkarPush.active())){ivd.f=1;due.push(ivd)}
 save();
 // Catch-up after the phone froze the page: several reminders can be due at once. Show only the latest one, never a burst.
 if(due.length&&Date.now()-(S.lastN||0)>20000){due.sort(function(a,b){return b.at-a.at});S.lastN=Date.now();save();notify(due[0].t,due[0].b,due[0].f,due[0].g)}}
setInterval(tick,15000);document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
setInterval(badgeSync,30000);document.addEventListener('visibilitychange',function(){if(!document.hidden)badgeSync()});badgeSync();
window.addEventListener('resize',fitHome);window.addEventListener('orientationchange',function(){setTimeout(fitHome,180)});
if(window.visualViewport)window.visualViewport.addEventListener('resize',fitHome);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitHome);
['gesturestart','gesturechange','gestureend'].forEach(function(n){[document,window,document.body].forEach(function(t){t.addEventListener(n,function(e){e.preventDefault()},{passive:false})})});document.addEventListener('touchstart',function(e){if(e.touches.length>1)e.preventDefault()},{passive:false});document.addEventListener('touchmove',function(e){if(e.touches.length>1)e.preventDefault()},{passive:false});
window.addEventListener('storage',function(e){if(e.key===KEY&&e.newValue){try{var n=JSON.parse(e.newValue);Object.keys(n).forEach(function(k){S[k]=n[k]})}catch(x){}}});
window.__adhkar={tick:tick,S:S,notify:notify,pushCfg:pushCfg};
if(!deepLink())render();tick();
try{if(window.AdhkarPush){AdhkarPush.recover(pushCfg());if(AdhkarPush.active())AdhkarPush.sync(pushCfg());document.addEventListener('visibilitychange',function(){if(document.visibilityState!=='visible')return;try{if(AdhkarPush.active())AdhkarPush.sync(pushCfg())}catch(e){}})}}catch(e){}

})();
