// Prayer times for the reminders: the same algorithm the app uses (praytimes.org).
export const PT=(function(){
var d2r=Math.PI/180,r2d=180/Math.PI;
function sin(d){return Math.sin(d*d2r)}function cos(d){return Math.cos(d*d2r)}function tan(d){return Math.tan(d*d2r)}
function asin(x){return r2d*Math.asin(x)}function acos(x){return r2d*Math.acos(x)}function atan2(y,x){return r2d*Math.atan2(y,x)}function acot(x){return r2d*Math.atan(1/x)}
function fa(a){a=a-360*Math.floor(a/360);return a<0?a+360:a}function fh(h){h=h-24*Math.floor(h/24);return h<0?h+24:h}
var METHODS={egypt:{n:'الهيئة المصرية العامة للمساحة',f:19.5,i:17.5},makkah:{n:'جامعة أم القرى، مكة المكرمة',f:18.5,i:'90 min'},mwl:{n:'رابطة العالم الإسلامي',f:18,i:17},isna:{n:'الجمعية الإسلامية لأمريكا الشمالية',f:15,i:15}};
function julian(y,m,d){if(m<=2){y-=1;m+=12}var A=Math.floor(y/100),B=2-A+Math.floor(A/4);return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5}
function sunPos(jd){var D=jd-2451545.0,g=fa(357.529+0.98560028*D),q=fa(280.459+0.98564736*D),L=fa(q+1.915*sin(g)+0.020*sin(2*g)),e=23.439-0.00000036*D,RA=atan2(cos(e)*sin(L),cos(L))/15;return{decl:asin(sin(e)*sin(L)),eqt:q/15-fh(RA)}}
function offset(tz,y,m,d){try{var dt=new Date(Date.UTC(y,m-1,d,12)),p=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(dt),o={};p.forEach(function(x){o[x.type]=+x.value});var l=Date.UTC(o.year,o.month-1,o.day,o.hour,o.minute);return (l-dt.getTime())/36e5}catch(e){return -new Date(y,m-1,d).getTimezoneOffset()/60}}
function calc(y,m,d,lat,lon,tz,method){var M=METHODS[method]||METHODS.mwl,jd=julian(y,m,d)-lon/(15*24),tzo=offset(tz,y,m,d);
 function mid(t){return fh(12-sunPos(jd+t).eqt)}
 function ang(a,t,ccw){var dc=sunPos(jd+t).decl,n=mid(t),v=1/15*acos((-sin(a)-sin(dc)*sin(lat))/(cos(dc)*cos(lat)));return n+(ccw?-v:v)}
 function asr(t){var dc=sunPos(jd+t).decl;return ang(-acot(1+tan(Math.abs(lat-dc))),t)}
 var t={fajr:5/24,sunrise:6/24,dhuhr:.5,asr:13/24,sunset:18/24,isha:18/24},r={};
 for(var k=0;k<2;k++){
  r.fajr=ang(M.f,t.fajr,true);r.sunrise=ang(0.833,t.sunrise,true);r.dhuhr=mid(t.dhuhr);r.asr=asr(t.asr);r.maghrib=ang(0.833,t.sunset);
  r.isha=typeof M.i==='string'?r.maghrib+parseFloat(M.i)/60:ang(M.i,t.isha);
  Object.keys(r).forEach(function(n){t[n==='maghrib'?'sunset':n]=r[n]/24})}
 Object.keys(r).forEach(function(n){r[n]=fh(r[n]+tzo-lon/15)});
 var o={};Object.keys(r).forEach(function(n){o[n]=Math.round(r[n]*60)});return {t:o,method:M.n,tzo:tzo}}
function nowIn(tz){try{var p=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(new Date()),o={};p.forEach(function(x){o[x.type]=+x.value});return {y:o.year,m:o.month,d:o.day,min:o.hour*60+o.minute+o.second/60}}catch(e){var n=new Date();return {y:n.getFullYear(),m:n.getMonth()+1,d:n.getDate(),min:n.getHours()*60+n.getMinutes()+n.getSeconds()/60}}}
return {calc:calc,nowIn:nowIn,METHODS:METHODS}})();
export const calc=(y,m,d,lat,lon,tz,method)=>PT.calc(y,m,d,lat,lon,tz,method);
