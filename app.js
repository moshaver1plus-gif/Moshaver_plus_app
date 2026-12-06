var CATS=["بازدید ملک","تماس","قرارداد و سند","پیگیری مشتری","سایر","بروزرسانی فایل","شهرداری","دفترخانه","جلسه مشاورین","فایل‌یابی"],ORDER=[0,3,1,5,9,6,7,2,8,4];
var KEY="re_planner_v2",store={notes:{}};
try{store=JSON.parse(localStorage.getItem(KEY))||store}catch(e){}
if(!store.notes)store.notes={};
function save(){try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}}
try{var old=JSON.parse(localStorage.getItem("re_tasks_v1"));if(old&&old.length&&!store.migrated){old.forEach(function(t){(store.notes[t.date]=store.notes[t.date]||[]).push({id:t.id,text:t.title,cat:t.cat,time:t.time,note:t.note,done:t.done})});store.migrated=1;save()}}catch(e){}

function iso(d){return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function P(s){return new Date(s+"T12:00:00")}
function add(d,n){var r=new Date(d);r.setDate(r.getDate()+n);return r}
function weekStart(d){return add(d,-((d.getDay()+1)%7))}
function L(d,o){try{return d.toLocaleDateString("fa-IR",o)}catch(e){return iso(d)}}
function fd(t){return String(t).replace(/\d/g,function(x){return"۰۱۲۳۴۵۶۷۸۹"[x]})}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

var FJ,FI,O={year:"numeric",month:"numeric",day:"numeric"};
try{FJ=new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn",O);FI=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn",O)}catch(e){}
function pr(f,d){var o={};try{f.formatToParts(d).forEach(function(p){if(p.type==="month"||p.type==="day")o[p.type]=+p.value;else if(p.type==="year"||p.type==="relatedYear")o.year=+p.value})}catch(e){}return o}
var LUN=[[1,9],[1,10],[2,20],[2,28],[3,17],[6,3],[7,13],[7,27],[8,15],[9,21],[10,1],[10,2],[10,25],[12,10],[12,18]];
function autoHol(d){
  var j=pr(FJ,d),m=j.month,x=j.day;
  if(m===1&&(x<=4||x===12||x===13))return true;
  if(m===3&&(x===14||x===15))return true;
  if(m===11&&x===22)return true;
  if(m===12&&x===29)return true;
  var h=pr(FI,d);
  if(h.month===2&&pr(FI,add(d,1)).month!==2)return true;
  return LUN.some(function(v){return v[0]===h.month&&v[1]===h.day});
}
function isHol(k){return (store.set||{}).hol===false?false:autoHol(P(k))}
function isRed(d,k){return (store.set||{}).hol===false?false:(d.getDay()===5||isHol(k))}
function mstart(d){var x=new Date(d);x.setHours(12,0,0,0);for(var i=0;i<32&&pr(FJ,x).day!==1;i++)x.setDate(x.getDate()-1);return x}
function mlen(ms){var m=pr(FJ,ms).month,n=0,x=new Date(ms);while(pr(FJ,x).month===m&&n<32){n++;x.setDate(x.getDate()+1)}return n}

var TODAY=iso(new Date()),ws=weekStart(new Date()),ms=mstart(new Date()),cur=null,view="week",from="week",cat=0,imp=false,editId=null,lp=null,lpFired=false;
var app=document.getElementById("app"),bar=document.getElementById("bar");
function notes(d){return store.notes[d]||[]}
function pend(d){return notes(d).filter(function(n){return!n.done}).length}
function applyPrefs(){var r=document.documentElement;if(store.theme&&store.theme!=="auto")r.setAttribute("data-theme",store.theme);else r.removeAttribute("data-theme");r.style.setProperty("--fz",(store.fz||16)+"px")}
applyPrefs();

function impBox(){
  var a=[];Object.keys(store.notes).sort().forEach(function(d){notes(d).forEach(function(n){if(n.imp&&!n.done)a.push({d:d,n:n})})});
  var h='<div class="box"><div class="bh"><span>⚑ پیگیری‌های مهم</span><span class="bd '+(a.length?'l':'')+'">'+fd(a.length)+'</span></div>';
  h+=a.length?a.map(function(x){return'<div class="ri" data-id="'+x.n.id+'" data-d="'+x.d+'"><input type="checkbox" data-a="itick" aria-label="انجام شد"><button class="rt" data-a="nview" data-d="'+x.d+'"><span class="ti">'+esc(x.n.text)+'</span><span class="meta">'+CATS[x.n.cat]+'، '+L(P(x.d),{weekday:"long",day:"numeric",month:"long"})+(x.n.time?'، ساعت '+fd(x.n.time):'')+'</span></button></div>'}).join(""):'<div class="mu">مورد مهمی ثبت نشده. هنگام نوشتن یادداشت، گزینه «پیگیری مهم» را روشن کنید.</div>';
  return h+'</div>';
}

function week(){
  cur=null;from="week";view="week";bar.style.display="";
  var e=add(ws,6),h='<div class="brand">مشاور<span>پلاس</span></div><h1 style="font-size:1.1rem;color:var(--mute);font-weight:600">برنامه هفته</h1><div class="top"><button class="back" data-a="settings">⚙ تنظیمات</button><button class="back" data-a="menu">☰ منو</button><button class="back" data-a="ads">🏷 آگهی‌های من</button><button class="back" data-a="month">📅 ماه جاری</button></div><p class="sub">'+L(ws,{day:"numeric",month:"long"})+' تا '+L(e,{day:"numeric",month:"long",year:"numeric"})+'</p>';
  var late=Object.keys(store.notes).filter(function(d){return d<TODAY&&pend(d)}).sort();
  if(late.length){var c=late.reduce(function(a,d){return a+pend(d)},0);h+='<button class="alert" data-a="latepg">پیگیری‌های معوقه: '+fd(c)+' مورد. برای دیدن همه بزنید.</button>'}
  h+=impBox()+'<div class="days">';
  for(var i=0;i<7;i++){
    var d=add(ws,i),k=iso(d),t=notes(k).length,p=pend(k),b="",dc=(store.dayColors||{})[k];
    if(t){b=p?'<span class="bd '+(k<TODAY?'l':'p')+'">'+fd(p)+'</span>':'<span class="bd">✓</span>'}
    h+='<button class="day'+(k===TODAY?' now':'')+(isRed(d,k)?' red':'')+(dc?' dc':'')+'" '+(dc?'style="--dc:'+dc+'" ':'')+'data-a="open" data-d="'+k+'"><span class="g"><div class="n">'+L(d,{weekday:"long"})+(k===TODAY?' (امروز)':'')+(isHol(k)?' · تعطیل':'')+'</div><div class="dt">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</div></span>'+b+'</button>';
  }
  app.innerHTML=h+'</div><div class="box2 wnb" style="margin-top:12px"><div class="sh">یادداشت عمومی این هفته</div><textarea id="wn" rows="3" readonly placeholder="برای نوشتن، اینجا را لمس کنید...">'+esc((store.wn||{})[iso(ws)]||'')+'</textarea></div>';
}

function month(){
  cur=null;from="month";bar.style.display="none";
  var len=mlen(ms),off=(ms.getDay()+1)%7,tot=0,dn=0,pn=0,od=0,c="",i;
  for(i=0;i<off;i++)c+='<div></div>';
  for(i=0;i<len;i++){
    var d=add(ms,i),k=iso(d),a=notes(k),n=a.length,dd=a.filter(function(x){return x.done}).length,pd=n-dd,ov=k<TODAY?pd:0,pw=pd-ov;
    tot+=n;dn+=dd;pn+=pd;od+=ov;
    c+='<button class="mc'+(k===TODAY?' now':'')+(isRed(d,k)?' red':'')+'" data-a="mopen" data-d="'+k+'"><span class="mn">'+L(d,{day:"numeric"})+'</span>'+(n?'<span class="cn">'+(dd?'<b class="g">'+fd(dd)+'</b>':'')+(pw?'<b class="p">'+fd(pw)+'</b>':'')+(ov?'<b class="o">'+fd(ov)+'</b>':'')+'</span><span class="tt">'+fd(n)+' کار</span>':'')+'</button>';
  }
  var wd=["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
  app.innerHTML='<div class="top"><button class="back" data-a="back">🏠 صفحه اصلی</button></div><h1>'+L(ms,{month:"long",year:"numeric"})+'</h1>'+
  '<div class="mnav"><button data-a="mprev">‹ ماه قبل</button><button class="me" data-a="mnow">ماه جاری</button><button data-a="mnext">ماه بعد ›</button></div>'+
  '<div class="sum"><span>کل پیگیری‌ها: '+fd(tot)+'</span><span class="g">پیگیری‌های انجام‌شده: '+fd(dn)+'</span><span class="p">پیگیری انجام‌نشده: '+fd(pn-od)+'</span><span class="o">پیگیری معوقه: '+fd(od)+'</span></div>'+
  '<div class="grid">'+wd.map(function(x,j){return'<div class="wd'+(j===6?' red':'')+'">'+x+'</div>'}).join("")+c+'</div>'+
  '<p class="mu">در هر روز: عدد سبز پیگیری‌های انجام شده، آبی پیگیری انجام‌نشده، قرمز پیگیری معوقه می‌باشد. تعطیلات رسمی قرمز هستند (تعطیلات قمری تقریبی‌اند).</p>';
  window.scrollTo(0,0);
}

function open(k){
  cur=k;editId=null;bar.style.display="none";var d=P(k);
  app.innerHTML='<div class="top"><button class="back" data-a="back">🏠 صفحه اصلی</button>'+(from==="month"?'<button class="back" data-a="month">📅 تقویم ماه</button>':'')+'<span class="sp"></span><button class="ar" data-a="dprev" aria-label="روز قبل">›</button><button class="ar" data-a="dnext" aria-label="روز بعد">‹</button></div>'+
  '<h1'+(isRed(d,k)?' style="color:var(--warn)"':'')+'>'+L(d,{weekday:"long"})+(isHol(k)?' (تعطیل)':'')+'</h1><p class="sub">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</p>'+
  '<div class="add"><input id="title" placeholder="یادداشت جدید، مثلاً بازدید ملک آقای رضایی" maxlength="120" autocomplete="off"><div class="chips" id="cats"></div>'+
  '<div class="row"><label class="lb">ساعت (اختیاری)<input id="time" type="time"></label><label class="lb">شماره تماس (اختیاری)<input id="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="off"></label></div><textarea id="note" placeholder="توضیح یا شماره تماس (اختیاری)" rows="2"></textarea><button class="go" id="sv" data-a="save">ثبت یادداشت</button><button class="chip" id="cx" data-a="cancel" style="display:none">انصراف از ویرایش</button></div>'+
  '<div class="list" id="list"></div>';
  chips();list();window.scrollTo(0,0);
}
function chips(){document.getElementById("cats").innerHTML='<button type="button" class="chip f" data-a="impflag" aria-pressed="'+imp+'">⚑ پیگیری مهم</button>'+ORDER.map(function(i){return'<button type="button" class="chip" data-a="cat" data-c="'+i+'" aria-pressed="'+(i===cat)+'">'+CATS[i]+'</button>'}).join("")}
function formMode(){var s=document.getElementById("sv"),c=document.getElementById("cx");s.textContent=editId?"ذخیره تغییرات":"ثبت یادداشت";c.style.display=editId?"":"none"}
function list(){
  var a=notes(cur).slice().sort(function(x,y){return x.done-y.done});
  document.getElementById("list").innerHTML=a.length?a.map(function(n){
    return'<div class="t'+(n.done?' done':'')+(n.imp&&!n.done?' imp':'')+'" data-id="'+n.id+'"><input type="checkbox" data-a="tick" aria-label="انجام شد"'+(n.done?' checked':'')+'><div class="b" data-a="nview"><div class="ti">'+esc(n.text)+'</div><div class="meta"><span>'+CATS[n.cat]+'</span>'+(n.imp?'<span style="color:var(--warn);font-weight:600">⚑ پیگیری مهم</span>':'')+(n.time?'<span>ساعت '+fd(n.time)+'</span>':'')+(n.phone?'<span dir="ltr">'+esc(n.phone)+'</span>':'')+'</div>'+(n.note?'<div class="note">'+esc(n.note)+'</div>':'')+'</div><button class="x" data-a="edit" aria-label="ویرایش">✎</button><button class="x'+(n.imp?' on':'')+'" data-a="star" aria-label="پیگیری مهم">⚑</button><button class="x" data-a="del" aria-label="حذف">×</button></div>'
  }).join(""):'<div class="empty">برای این روز یادداشتی ثبت نشده است. بالا اولین یادداشت را بنویسید.</div>';
}
function saveNote(){
  var ti=document.getElementById("title"),t=ti.value.trim();
  if(!t){ti.focus();return}
  var tm=document.getElementById("time").value,nt=document.getElementById("note").value.trim(),ph=document.getElementById("phone").value.trim();
  if(editId){notes(cur).forEach(function(n){if(n.id===editId){n.text=t;n.cat=cat;n.time=tm;n.note=nt;n.imp=imp;n.phone=ph}});editId=null}
  else(store.notes[cur]=store.notes[cur]||[]).push({id:Date.now(),text:t,cat:cat,time:tm,note:nt,phone:ph,done:false,imp:imp});
  save();ti.value="";document.getElementById("note").value="";document.getElementById("time").value="";document.getElementById("phone").value="";imp=false;formMode();chips();list();ti.focus();
}
function go(k){ws=weekStart(P(k));open(k)}

var DCOL=["#E57373","#FFB74D","#FFD54F","#81C784","#4DB6AC","#64B5F6","#BA68C8","#F48FB1"];
function colorSheet(k){
  var o=document.createElement("div");o.className="ov";
  o.innerHTML='<div class="sheet"><div class="sh">رنگ '+L(P(k),{weekday:"long",day:"numeric",month:"long"})+'</div><div class="cols">'+DCOL.map(function(c){return'<button class="cb" data-c="'+c+'" style="background:'+c+'" aria-label="رنگ"></button>'}).join("")+'<button class="cb none" data-c="" aria-label="بدون رنگ">×</button></div><button class="chip" data-x="1" style="margin-top:10px">بستن</button></div>';
  var t0=Date.now();o.addEventListener("click",function(e){if(Date.now()-t0<450)return;var b=e.target.closest(".cb");if(b){store.dayColors=store.dayColors||{};if(b.dataset.c)store.dayColors[k]=b.dataset.c;else delete store.dayColors[k];save();document.body.removeChild(o);view==="ads"?adsWeek():week()}else if(e.target===o||(e.target.dataset&&e.target.dataset.x))document.body.removeChild(o)});
  document.body.appendChild(o);setTimeout(function(){lpFired=false},700);
}
function settings(){
  cur=null;bar.style.display="none";
  var th=[["auto","پیش‌فرض","#0B7A6B"],["white","سفید","#FFFFFF"],["black","مشکی","#0A0A0A"],["gray","طوسی","#C9CDD2"],["quince","زرد","#F2D96B"],["rose","صورتی مات","#D8A9B4"],["violet","بنفش مات","#B5A8D6"],["blue","آبی","#7FB0E6"]],fs=[["کوچک",14],["معمولی",16],["بزرگ",19],["خیلی بزرگ",22]],t=store.theme||"auto",z=store.fz||16;
  app.innerHTML='<div class="top"><button class="back" data-a="back">🏠 صفحه اصلی</button></div><h1>تنظیمات</h1><p class="sub">تغییرات همان لحظه اعمال و ذخیره می‌شود.</p>'+
  '<div class="box2"><div class="sh">جستجو در یادداشت‌ها و آگهی‌ها</div><input id="q" placeholder="نام، شماره تماس یا بخشی از متن" autocomplete="off"><div class="list" id="qr" style="margin-top:10px"></div></div>'+
  '<div class="box2"><div class="sh">تم رنگی</div><div class="sw">'+th.map(function(x){return'<button class="swb" data-a="theme" data-t="'+x[0]+'" aria-pressed="'+(x[0]===t)+'"><span class="dot" style="background:'+x[2]+'"></span>'+x[1]+'</button>'}).join("")+'</div></div>'+
  '<div class="box2"><div class="sh">اندازه فونت</div><div class="chips">'+fs.map(function(x){return'<button class="chip" data-a="fz" data-f="'+x[1]+'" aria-pressed="'+(x[1]===z)+'">'+x[0]+'</button>'}).join("")+'</div><p class="mu">نمونه متن: بازدید ملک آقای رضایی، ساعت ۱۰</p></div>'+
  '<div class="box2"><div class="sh">رنگ روزها</div><p class="mu">در صفحه اصلی، انگشت را روی هر روز نگه دارید تا رنگ همان روز عوض شود.</p><button class="go" data-a="resetdays">حذف رنگ همه روزها</button></div>';
}

app.addEventListener("pointerdown",function(e){lpFired=false;var d=e.target.closest(".day,.pn,#list .t,.mi[data-k]");if(!d)return;lp=setTimeout(function(){lpFired=true;if(d.classList.contains("pn"))pbColor(d.dataset.id);else if(d.classList.contains("mi"))catMenu(d.dataset.k);else if(d.classList.contains("t"))noteMenu(+d.dataset.id);else colorSheet(d.dataset.d)},550)});
["pointerup","pointerleave","pointercancel"].forEach(function(t){app.addEventListener(t,function(){clearTimeout(lp);if(lpFired)setTimeout(function(){lpFired=false},80)})});
app.addEventListener("contextmenu",function(e){if(e.target.closest(".day,.pn,#list .t,.mi[data-k]"))e.preventDefault()});

app.addEventListener("click",function(e){
  var b=e.target.closest("[data-a]");if(!b)return;var a=b.dataset.a;
  if(lpFired)return;
  if(a==="open"||a==="late"){from="week";open(b.dataset.d)}
  else if(a==="mopen"){from="month";open(b.dataset.d)}
  else if(a==="back")week();
  else if(a==="month"){ms=mstart(cur?P(cur):new Date());month()}
  else if(a==="mprev"){ms=mstart(add(ms,-1));month()}
  else if(a==="mnext"){ms=add(ms,mlen(ms));month()}
  else if(a==="mnow"){ms=mstart(new Date());month()}
  else if(a==="dprev")go(iso(add(P(cur),-1)));
  else if(a==="dnext")go(iso(add(P(cur),1)));
  else if(a==="cat"){cat=+b.dataset.c;chips()}
  else if(a==="impflag"){imp=!imp;chips()}
  else if(a==="edit"){noteForm(cur,+b.closest("[data-id]").dataset.id)}
  else if(a==="cancel"){open(cur)}
  else if(a==="settings"){settings();window.scrollTo(0,0)}
  else if(a==="theme"){askChange("theme",b.dataset.t)}
  else if(a==="fz"){askChange("fz",+b.dataset.f)}
  else if(a==="resetdays"){askChange("resetdays")}
  else if(a==="itick"){var r=b.closest("[data-id]"),rid=+r.dataset.id;notes(r.dataset.d).forEach(function(n){if(n.id===rid)n.done=b.checked});save();if(view==="late")latePage();else week()}
  else if(a==="save")saveNote();
  else{var el=b.closest("[data-id]");if(!el)return;var id=+el.dataset.id;
    if(a==="del"){store.notes[cur]=notes(cur).filter(function(n){return n.id!==id});if(!store.notes[cur].length)delete store.notes[cur]}
    else if(a==="star")notes(cur).forEach(function(n){if(n.id===id)n.imp=!n.imp});
    else if(a==="tick")notes(cur).forEach(function(n){if(n.id===id)n.done=b.checked});
    save();list()}
});
app.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target.id==="title")saveNote()});
bar.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(!b)return;var a=b.dataset.a;
  if(a==="prev")ws=add(ws,-7);else if(a==="next")ws=add(ws,7);else ws=weekStart(new Date());if(view==="ads")adsWeek();else week()});
document.getElementById("jump").addEventListener("change",function(e){if(e.target.value){if(view==="ads")adGo(e.target.value);else go(e.target.value)}});
var TYPES=[["rk","رهن کامل","r"],["re","رهن و اجاره","e"],["ft","فروش تجاری","s"],["fm","فروش مستقل","s"],["fa","فروش آپارتمان","s"],["fe","فروش اداری","s"],["ae","اجاره اداری","e"],["at","اجاره تجاری","e"],["fz","ویلا خارج از شهر","s"],["fs","فروش صنعتی","s"],["fk","فروش کشاورزی","s"],["as","اجاره سوله","e"]];
var HIDE=["rk","re","ae","at","fa","fe"];
var TG1=[["master","خواب مستر"],["parking","پارکینگ"],["storage","انباری"],["elevator","آسانسور"],["pet","پت خانگی"],["lustre","لوستر"],["terrace","تراس"],["wc_ir","سرویس ایرانی"],["wc_fr","سرویس فرنگی"],["closet","کلوزد روم"],["laundry","لاندری"],["terr2","تراس قابل چیدمان"],["reno","بازسازی‌شده"]];
var TG2=[["pool","استخر"],["sauna","سونا"],["jac","جکوزی"],["gym","سالن جیم"],["guard","نگهبانی"],["janitor","سرایدار مقیم"],["tech","مسئول تأسیسات"],["selfpark","پارکینگ خودمزاحم"],["hall","سالن اجتماعات"],["roof","روف"],["lobby","لابی"]];
var AF=[["owner","نام مالک","text"],["phone","شماره تماس","tel"],["addr","آدرس","text"],["area","متراژ","text"],["beds","تعداد خواب","text"],["fl","تعداد طبقات","text"],["pf","تعداد واحد در هر طبقه","text"],["yr","سال ساخت","text"],["deed","نوع سند","sel"],["land","متراژ زمین","text"],["front","طول بر زمین","text"],["wid","عرض زمین","text"],["cab","جنس کابینت","text"],["heat","نوع سیستم گرمایش و سرمایش","text"],["vac","تاریخ تخلیه","date"],["deliv","تاریخ تحویل","date"],["vnm","نام هماهنگ‌کننده","text"],["vph","شماره تماس برای هماهنگی بازدید","tel"],["hrs","ساعات عمومی بازدید","text"]];
var DEEDS=["تک‌برگ","منگوله‌دار","قولنامه‌ای"],MN=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"],WD=["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
var af=null,adId=null,adCur=null,adFrom="week";
function ads(d){return(store.ads||{})[d]||[]}
function cnt(n){return n===1?"یک آگهی":fd(n)+" آگهی"}
function num(s){var t=norm(s).replace(/[^\d.]/g,"");return t?+t:0}
function toman(n){return n.toLocaleString("fa-IR")+" تومان"}
function newAf(){return{t:{},tg:{}}}
function adGo(k){ws=weekStart(P(k));adOpen(k)}
function topBar(x){return'<div class="top"><button class="back" data-a="back">🏠 صفحه اصلی</button>'+(x||"")+'</div>'}
function mtxt(t,o){return t[2]==="s"?(o.a?'قیمت '+mon(o.a):''):t[2]==="r"?(o.a?'رهن '+mon(o.a):''):[o.a?'رهن '+mon(o.a):'',o.b?'اجاره '+mon(o.b):''].filter(Boolean).join(" و ")}
function adPrice(x){var a=TYPES.filter(function(t){return x.t&&x.t[t[0]]}).map(function(t){return mtxt(t,x.t[t[0]])}).filter(Boolean);return a.length?a.slice(0,2).join(" / "):(x.iqp?'قیمت '+x.iqp:'')}

function adsWeek(){
  cur=null;view="ads";bar.style.display="";
  var e=add(ws,6),h='<h1>آگهی‌های من</h1>'+topBar('<button class="back" data-a="admonth">📅 دیده‌بان آگهی‌ها این ماه</button>')+'<p class="sub">'+L(ws,{day:"numeric",month:"long"})+' تا '+L(e,{day:"numeric",month:"long",year:"numeric"})+'</p><div class="days">';
  for(var i=0;i<7;i++){
    var d=add(ws,i),k=iso(d),a=ads(k),n=a.length,dc=(store.dayColors||{})[k],msg=k===TODAY?(n?'امروز '+cnt(n)+' دارید':'امروز آگهی ندارید'):(n?cnt(n):'آگهی ندارید');
    var ln=a.slice(0,3).map(function(x){var p=adPrice(x);return'<div class="dt" style="color:'+(x.sold?'var(--warn)':'var(--ink)')+'">'+(x.sold?'✗ ':'')+esc(x.owner||"بدون نام")+(x.addr?'، '+esc(x.addr):'')+(p?'، <span class="rd">'+esc(p)+'</span>':'')+'</div>'}).join("")+(n>3?'<div class="dt">و '+fd(n-3)+' مورد دیگر</div>':'');
    h+='<button class="day'+(k===TODAY?' now':'')+(isRed(d,k)?' red':'')+(dc?' dc':'')+'" '+(dc?'style="--dc:'+dc+'" ':'')+'data-a="adopen" data-d="'+k+'"><span class="g"><div class="n">'+L(d,{weekday:"long"})+(k===TODAY?' (امروز)':'')+(isHol(k)?' · تعطیل':'')+'</div><div class="dt">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</div><div class="dt" style="font-weight:600;color:'+(n?'var(--acc)':'var(--mute)')+'">'+msg+'</div>'+ln+'</span>'+(n?'<span class="bd p">'+fd(n)+'</span>':'')+'</button>';
  }
  app.innerHTML=h+'</div>';
}
function adMonth(){
  cur=null;view="ads";bar.style.display="none";
  var len=mlen(ms),off=(ms.getDay()+1)%7,tot=0,sold=0,c="",i;
  for(i=0;i<off;i++)c+='<div></div>';
  for(i=0;i<len;i++){var d=add(ms,i),k=iso(d),a=ads(k),n=a.length,sl=a.filter(function(x){return x.sold}).length;tot+=n;sold+=sl;
    c+='<button class="mc'+(k===TODAY?' now':'')+(isRed(d,k)?' red':'')+'" data-a="amopen" data-d="'+k+'"><span class="mn">'+L(d,{day:"numeric"})+'</span>'+(n?'<span class="cn">'+(n-sl?'<b class="p">'+fd(n-sl)+'</b>':'')+(sl?'<b class="o">'+fd(sl)+'</b>':'')+'</span><span class="tt">'+fd(n)+' آگهی</span>':'')+'</button>'}
  app.innerHTML=topBar('<button class="back" data-a="ads">🏷 آگهی‌ها</button>')+'<h1>آگهی‌های '+L(ms,{month:"long",year:"numeric"})+'</h1><div class="mnav"><button data-a="amprev">‹ ماه قبل</button><button class="me" data-a="amnow">ماه جاری</button><button data-a="amnext">ماه بعد ›</button></div>'+
  '<div class="sum"><span>تعداد آگهی‌های ماه: '+fd(tot)+'</span><span class="p">فعال: '+fd(tot-sold)+'</span><span class="o">معامله‌شده: '+fd(sold)+'</span></div><div class="grid">'+WD.map(function(x,j){return'<div class="wd'+(j===6?' red':'')+'">'+x+'</div>'}).join("")+c+'</div><p class="mu">عدد آبی آگهی فعال و عدد قرمز آگهی معامله‌شده است. روی هر روز بزنید تا آگهی‌های آن روز باز شود.</p>';
  window.scrollTo(0,0);
}

function fld(k,lb,ty){
  var v=af[k]||"";
  if(ty==="date")return'<label class="lb">'+lb+'<input class="dp" data-f="'+k+'" value="'+esc(v)+'" readonly placeholder="انتخاب تاریخ" autocomplete="off"></label>';
  if(ty==="sel")return'<label class="lb">'+lb+'<select data-f="'+k+'"><option value="">انتخاب کنید</option>'+DEEDS.map(function(x){return'<option'+(v===x?' selected':'')+'>'+x+'</option>'}).join("")+'</select></label>';
  return'<label class="lb">'+lb+'<input data-f="'+k+'" value="'+esc(v)+'"'+(ty==="tel"?' type="tel" inputmode="tel" dir="ltr"':'')+' autocomplete="off"></label>';
}
function F(k){var x=AF.filter(function(a){return a[0]===k})[0];return fld(x[0],x[1],x[2])}
function R(n,ks){return'<div class="r'+n+'">'+ks.map(F).join("")+'</div>'}
function hideLand(){return TYPES.some(function(t){return af.t[t[0]]&&HIDE.indexOf(t[0])>-1})}
function landRow(){return hideLand()?R(1,["land"]):R(3,["land","front","wid"])}
function convTxt(o){var B=num(o.a),R0=num(o.b),rt=(o.rt==null||o.rt==="")?3:num(o.rt),D=(o.v!=null&&o.v!=="")?+o.v:B,r=Math.max(0,R0+(B-D)/1e8*rt*1e6);return'رهن: '+toman(Math.round(D))+' | اجاره: '+toman(Math.round(r))}
function convUpdate(k){var o=af.t[k],sl=document.getElementById("sl_"+k),out=document.getElementById("out_"+k);if(!sl)return;var mn=num(o.mn),mx=Math.max(num(o.mx),mn);sl.min=mn;sl.max=mx;sl.disabled=!(mx>mn);sl.value=(o.v!=null&&o.v!=="")?o.v:num(o.a);out.textContent=convTxt(o)}
function amts(){
  return TYPES.filter(function(t){return af.t[t[0]]}).map(function(t){
    var k=t[0],o=af.t[k],ia=function(lb,f,v){var mm=f!=="rt";return'<label class="lb">'+lb+'<input data-f="t.'+k+'.'+f+'" inputmode="numeric"'+(mm?' data-money="1"':'')+' value="'+esc(v||"")+'" autocomplete="off">'+(mm?'<span class="at">'+moneyTxt(v)+'</span>':'')+'</label>'};
    var h='<div class="am"><div class="sh">'+t[1]+' (به تومان)</div>'+(t[2]==="s"?ia("قیمت فروش","a",o.a):t[2]==="r"?ia("مبلغ رهن","a",o.a):'<div class="r2">'+ia("مبلغ رهن","a",o.a)+ia("مبلغ اجاره","b",o.b)+'</div>');
    if(t[2]!=="s"){
      h+='<button type="button" class="chip ck" data-a="adconv" data-k="'+k+'" aria-pressed="'+!!o.cv+'">قابل تبدیل</button>';
      if(o.cv){var mn=num(o.mn),mx=Math.max(num(o.mx),mn);h+='<div class="r3">'+ia("حداقل رهن","mn",o.mn)+ia("حداکثر رهن","mx",o.mx)+ia("اجاره به ازای هر ۱۰۰ میلیون (میلیون)","rt",o.rt==null?"3":o.rt)+'</div><input type="range" dir="ltr" id="sl_'+k+'" data-sl="'+k+'" min="'+mn+'" max="'+mx+'" step="1000000" value="'+((o.v!=null&&o.v!=="")?o.v:num(o.a))+'"'+(mx>mn?'':' disabled')+'><div class="cvo" id="out_'+k+'">'+convTxt(o)+'</div>'}
    }
    return h+'</div>';
  }).join("");
}
function adFormDraw(){
  document.getElementById("adform").innerHTML='<div class="sh">'+(adId?'ویرایش آگهی':'ثبت آگهی جدید')+'</div>'+R(2,["owner","phone"])+R(1,["addr"])+
  '<div class="sh">نوع آگهی (چند مورد را می‌توانید تیک بزنید)</div><div class="chips">'+TYPES.map(function(t){return'<button type="button" class="chip ck" data-a="adtype" data-k="'+t[0]+'" aria-pressed="'+!!af.t[t[0]]+'">'+t[1]+'</button>'}).join("")+'</div><div class="fg" id="amts">'+amts()+'</div>'+
  '<div class="sh">مشخصات ملک</div>'+R(3,["area","beds","fl"])+R(3,["pf","yr","deed"])+'<div id="landrow">'+landRow()+'</div>'+R(2,["cab","heat"])+R(2,["vac","deliv"])+R(2,["vnm","vph"])+R(1,["hrs"])+
  '<div class="sh">امکانات (سبز یعنی دارد، قرمز یعنی ندارد)</div><div class="tgw">'+TG1.map(function(t){return'<button type="button" class="tg '+(af.tg[t[0]]?'on':'off')+'" data-a="adtg" data-k="'+t[0]+'">'+t[1]+'</button>'}).join("")+'</div>'+
  '<div id="parkrow">'+parkRow()+'</div><div class="sh">مشاعات</div><div class="tgw">'+TG2.map(function(t){return'<button type="button" class="tg '+(af.tg[t[0]]?'on':'off')+'" data-a="adtg" data-k="'+t[0]+'">'+t[1]+'</button>'}).join("")+'</div>'+
  '<label class="lb">مشخصات کلی<textarea data-f="desc" rows="3" placeholder="هر نکته دیگری که لازم است">'+esc(af.desc||"")+'</textarea></label>'+
  '<button class="go" data-a="adsave">'+(adId?'ذخیره تغییرات':'ثبت آگهی')+'</button>'+(adId?'<button class="chip" data-a="adcancel">انصراف از ویرایش</button>':'');
}
function adCard(x){
  var ty=TYPES.filter(function(t){return x.t&&x.t[t[0]]}).map(function(t){var o=x.t[t[0]],m=mtxt(t,o);return'<span class="chip" style="background:var(--acc);color:var(--acc-ink)">'+t[1]+(m?': '+esc(m):'')+(o.cv?' (قابل تبدیل'+(o.mn||o.mx?' از '+mon(o.mn||"؟")+' تا '+mon(o.mx||"؟"):'')+')':'')+'</span>'}).join("");
  var det=AF.filter(function(f){return f[0]!=="owner"&&f[0]!=="phone"&&x[f[0]]}).map(function(f){return f[1]+': '+esc(x[f[0]])}).join("، ");
  var tg=TG1.map(function(t){return'<span class="tgs '+(x.tg&&x.tg[t[0]]?'on':'off')+'">'+t[1]+'</span>'}).join("")+TG2.filter(function(t){return x.tg&&x.tg[t[0]]}).map(function(t){return'<span class="tgs on">'+t[1]+'</span>'}).join("");
  return'<div class="t adc'+(x.sold?' sold':'')+'" data-aid="'+x.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-a="adsold" aria-label="معامله شد"'+(x.sold?' checked':'')+'><div class="b"><div class="ti">'+esc(x.owner||"بدون نام")+(x.phone?' <span dir="ltr" class="mu">'+esc(x.phone)+'</span>':'')+'</div><div class="sd">'+(x.sold?'معامله شد؛ این فایل دیگر موجود نیست':'<span class="mu">تیک بزنید اگر معامله شد</span>')+'</div></div><button class="x" data-a="adedit" aria-label="ویرایش">✎</button><button class="x" data-a="addel" aria-label="حذف">×</button></div>'+(ty?'<div class="chips">'+ty+'</div>':'')+(det?'<div class="note">'+det+'</div>':'')+'<div class="chips">'+tg+'</div>'+(x.desc?'<div class="note">'+esc(x.desc)+'</div>':'')+'</div>';
}
function adList(){var a=ads(adCur);document.getElementById("adlist").innerHTML=a.length?a.map(adCard).join(""):'<div class="empty">برای این روز آگهی ثبت نشده است.</div>'}
function adOpen(k){
  adCur=k;view="ads";cur=null;adId=null;bar.style.display="none";af=newAf();var d=P(k);
  app.innerHTML=topBar('<button class="back" data-a="ads">🏷 آگهی‌ها</button>'+(adFrom==="month"?'<button class="back" data-a="admonth2">📅 ماه جاری</button>':'')+'<span class="sp"></span><button class="ar" data-a="adprev" aria-label="روز قبل">›</button><button class="ar" data-a="adnext" aria-label="روز بعد">‹</button>')+
  '<h1'+(isRed(d,k)?' style="color:var(--warn)"':'')+'>'+L(d,{weekday:"long"})+(isHol(k)?' (تعطیل)':'')+'</h1><p class="sub">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</p><div class="add" id="adform"></div><div class="list" id="adlist"></div>';
  adFormDraw();adList();window.scrollTo(0,0);
}
function adSave(){
  if(!(af.owner||"").trim()&&!(af.phone||"").trim()){document.querySelector('[data-f="owner"]').focus();return}
  var o=JSON.parse(JSON.stringify(af));store.ads=store.ads||{};
  if(adId){var a=ads(adCur);for(var i=0;i<a.length;i++)if(a[i].id===adId){o.id=adId;o.sold=a[i].sold;a[i]=o}adId=null}
  else{o.id=Date.now();(store.ads[adCur]=store.ads[adCur]||[]).push(o)}
  save();af=newAf();adFormDraw();adList();
}

function norm(s){return String(s||"").replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632}).replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/\u200c/g," ").toLowerCase()}
function hit(tx,q,ph){var nq=norm(q).trim(),d=nq.replace(/\D/g,"");if(norm(tx).indexOf(nq)>-1)return true;return d.length>=3&&ph.some(function(p){return norm(p).replace(/\D/g,"").indexOf(d)>-1})}
var iy=null,im=1,iid=null;
function ikey(m){return iy+"-"+m}
function iarr(m){return(store.inc||{})[ikey(m)]||[]}
function isum(m){return iarr(m).reduce(function(s,r){return s+r.amt},0)}
function incYear(){
  cur=null;view="inc";bar.style.display="none";if(!iy)iy=pr(FJ,new Date()).year;
  var tot=0,rows=MN.map(function(n,i){var s=isum(i+1);tot+=s;return'<button class="mi" data-a="incm" data-m="'+(i+1)+'"><span class="g"><div class="n">'+n+'</div><div class="dt">'+fd(iarr(i+1).length)+' قرارداد</div></span><b>'+(s?toman(s):'—')+'</b></button>'}).join("");
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>درآمد سال '+fd(iy)+'</h1><div class="box2"><div class="sh">جمع درآمد سال</div><b>'+toman(tot)+'</b></div><div class="mnav"><button data-a="incprev">‹ سال قبل</button><button class="me" data-a="incnow">سال جاری</button><button data-a="incnext">سال بعد ›</button></div><div class="days">'+rows+'</div>';
  window.scrollTo(0,0);
}
var PBC=[["cl","مشتری‌های ثابت"],["bd","سازندگان"],["co","همکاران املاک"],["dr","دکترها"],["fc","کارخانه‌دارها"],["gd","طلافروش‌ها"],["cr","نمایشگاه‌های خودرو"],["br","دلالان املاک"],["rn","بازسازی و اجرا"]],pbk=null,pbid=null;
function pbArr(k){return(store.pb||{})[k]||[]}
function pbHome(){cur=null;view="pb";bar.style.display="none";app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>دفترچه تلفن</h1><div class="days">'+PBL().map(function(c){return'<button class="mi" data-a="pbc" data-k="'+c[0]+'"><span class="g"><div class="n">'+c[1]+'</div></span><span class="bd p">'+fd(pbArr(c[0]).length)+'</span></button>'}).join("")+'</div>'}
function pbCat(k){
  pbk=k;pbid=null;cur=null;view="pb";bar.style.display="none";
  var nm=PBL().filter(function(c){return c[0]===k})[0][1];
  app.innerHTML=topBar('<button class="back" data-a="pb">📒 دفترچه تلفن</button>')+'<h1>'+nm+'</h1><div class="add"><div class="r3"><label class="lb">نام<input id="pn_n" autocomplete="off"></label><label class="lb">شماره تماس<input id="pn_p" type="tel" inputmode="tel" dir="ltr" autocomplete="off"></label><label class="lb">آخرین تماس<input id="pn_d" class="dp" readonly placeholder="انتخاب تاریخ" autocomplete="off"></label></div><div class="row"><button class="chip" data-a="pbtoday">تماس امروز</button><button class="go" id="pbsv" data-a="pbsave">ثبت</button></div></div><div id="pbt" style="overflow-x:auto"></div><p class="mu">برای تغییر رنگ هر ردیف، انگشت را روی نام نگه دارید.</p>';
  pbDraw();
}
function pbDraw(){
  var a=pbArr(pbk);
  document.getElementById("pbt").innerHTML=a.length?'<table class="tb"><tr><th>نام</th><th>شماره تماس</th><th>آخرین تماس</th><th></th></tr>'+a.map(function(r){return'<tr data-pid="'+r.id+'"'+(r.color?' style="background:color-mix(in srgb,'+r.color+' 35%,var(--card))"':'')+'><td class="pn" data-id="'+r.id+'">'+esc(r.name)+'</td><td dir="ltr">'+esc(r.phone||"")+'</td><td>'+esc(r.date||"")+'</td><td style="white-space:nowrap"><button class="x" data-a="pbedit" aria-label="ویرایش">✎</button><button class="x" data-a="pbdel" aria-label="حذف">×</button></td></tr>'}).join("")+'</table>':'<div class="empty">هنوز مخاطبی ثبت نشده است.</div>';
}
function pbSave(){
  var n=document.getElementById("pn_n").value.trim();if(!n){document.getElementById("pn_n").focus();return}
  var p=document.getElementById("pn_p").value.trim(),d=document.getElementById("pn_d").value.trim();
  store.pb=store.pb||{};var a=store.pb[pbk]=store.pb[pbk]||[];
  if(pbid){a.forEach(function(r){if(r.id===pbid){r.name=n;r.phone=p;r.date=d}});pbid=null}else a.push({id:Date.now(),name:n,phone:p,date:d});
  save();["pn_n","pn_p","pn_d"].forEach(function(i){document.getElementById(i).value=""});document.getElementById("pbsv").textContent="ثبت";pbDraw();
}
function pickColor(title,cb){
  var o=document.createElement("div");o.className="ov";
  o.innerHTML='<div class="sheet"><div class="sh">'+title+'</div><div class="cols">'+DCOL.map(function(c){return'<button class="cb" data-c="'+c+'" style="background:'+c+'" aria-label="رنگ"></button>'}).join("")+'<button class="cb none" data-c="" aria-label="بدون رنگ">×</button></div><button class="chip" data-x="1" style="margin-top:10px">بستن</button></div>';
  var t0=Date.now();o.addEventListener("click",function(e){if(Date.now()-t0<450)return;var b=e.target.closest(".cb");if(b){document.body.removeChild(o);cb(b.dataset.c)}else if(e.target===o||(e.target.dataset&&e.target.dataset.x))document.body.removeChild(o)});
  document.body.appendChild(o);setTimeout(function(){lpFired=false},700);
}
function pbColor(id){pickColor("رنگ این ردیف",function(c){pbArr(pbk).forEach(function(r){if(String(r.id)===String(id)){if(c)r.color=c;else delete r.color}});save();pbDraw()})}

function latePage(){
  cur=null;view="late";bar.style.display="none";var a=[];
  Object.keys(store.notes).sort().forEach(function(d){if(d<TODAY)notes(d).forEach(function(n){if(!n.done)a.push({d:d,n:n})})});
  app.innerHTML=topBar()+'<h1>پیگیری‌های معوقه</h1><p class="sub">'+fd(a.length)+' مورد، به ترتیب تاریخ</p><div class="list">'+(a.length?a.map(function(x){return'<div class="t'+(x.n.imp?' imp':'')+'" data-id="'+x.n.id+'" data-d="'+x.d+'"><input type="checkbox" data-a="itick" aria-label="انجام شد"><button class="rt" data-a="nview" data-d="'+x.d+'"><span class="ti">'+esc(x.n.text)+'</span><span class="meta"><span>'+L(P(x.d),{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</span><span>'+CATS[x.n.cat]+'</span>'+(x.n.phone?'<span dir="ltr">'+esc(x.n.phone)+'</span>':'')+'</span></button></div>'}).join(""):'<div class="empty">پیگیری معوقه‌ای ندارید.</div>')+'</div>';
}

app.addEventListener("input",function(e){
  var t=e.target,f=t.dataset&&t.dataset.f;
  if(t.dataset&&t.dataset.money){var s2=t.parentNode.querySelector(".at");if(s2)s2.textContent=moneyTxt(t.value)}
  if(t.dataset&&t.dataset.sl&&af){var k=t.dataset.sl,o=af.t[k];o.v=t.value;document.getElementById("out_"+k).textContent=convTxt(o)}
  else if(f&&af){var p=f.split(".");if(p.length===3){af.t[p[1]]=af.t[p[1]]||{};af.t[p[1]][p[2]]=t.value;convUpdate(p[1])}else af[f]=t.value}
  else if(t.dataset&&t.dataset.sup){store.sup=store.sup||{};store.sup[t.dataset.sup]=t.value;save()}
  else if(t.id==="q")search(t.value);
});
app.addEventListener("click",function(e){
  if(e.target.id==="wn"&&e.target.readOnly){wnEdit(e.target);return}
  var dpe=e.target.closest(".dp");if(dpe){openDP(dpe);return}
  var b=e.target.closest("[data-a]");if(!b||lpFired)return;var a=b.dataset.a;
  if(a==="ads")adsWeek();
  else if(a==="adopen"){adFrom="week";adOpen(b.dataset.d)}
  else if(a==="amopen"){adFrom="month";adOpen(b.dataset.d)}
  else if(a==="admonth"){ms=mstart(new Date());adMonth()}
  else if(a==="admonth2"){ms=mstart(P(adCur));adMonth()}
  else if(a==="amprev"){ms=mstart(add(ms,-1));adMonth()}
  else if(a==="amnext"){ms=add(ms,mlen(ms));adMonth()}
  else if(a==="amnow"){ms=mstart(new Date());adMonth()}
  else if(a==="adprev")adGo(iso(add(P(adCur),-1)));
  else if(a==="adnext")adGo(iso(add(P(adCur),1)));
  else if(a==="adtype"){var k=b.dataset.k;if(af.t[k])delete af.t[k];else af.t[k]={};b.setAttribute("aria-pressed",!!af.t[k]);document.getElementById("amts").innerHTML=amts();document.getElementById("landrow").innerHTML=landRow()}
  else if(a==="adconv"){var o=af.t[b.dataset.k];o.cv=!o.cv;document.getElementById("amts").innerHTML=amts()}
  else if(a==="adtg"){var g=b.dataset.k;af.tg[g]=!af.tg[g];b.className="tg "+(af.tg[g]?"on":"off");if(g==="parking")document.getElementById("parkrow").innerHTML=parkRow()}
  else if(a==="adsave")adSave();
  else if(a==="adcancel"){adOpen(adCur)}
  else if(a==="adsold"){var sid=+b.closest("[data-aid]").dataset.aid;ads(adCur).forEach(function(y){if(y.id===sid)y.sold=b.checked});save();adList()}
  else if(a==="adedit"){var id=+b.closest("[data-aid]").dataset.aid,x=ads(adCur).filter(function(y){return y.id===id})[0];if(x){af=JSON.parse(JSON.stringify(x));af.t=af.t||{};af.tg=af.tg||{};adId=id;adForm()}}
  else if(a==="addel"){var id2=+b.closest("[data-aid]").dataset.aid;store.ads[adCur]=ads(adCur).filter(function(y){return y.id!==id2});if(!store.ads[adCur].length)delete store.ads[adCur];save();adList()}
  else if(a==="sres"){from="week";if(b.dataset.k==="a")adOpen(b.dataset.d);else if(b.dataset.k==="p")pbCat(b.dataset.c);else if(b.dataset.k==="c"){colList()}else if(b.dataset.k==="f"){ffk=b.dataset.w||"ff";var pp=b.dataset.c.split("-");fy=+pp[0];ffMonth(+pp[1])}else open(b.dataset.d)}
  else if(a==="menu")menu();
  else if(a==="latepg")latePage();
  else if(a==="inc")incYear();
  else if(a==="incm")incMonth(+b.dataset.m);
  else if(a==="incprev"){iy--;incYear()}
  else if(a==="incnext"){iy++;incYear()}
  else if(a==="incnow"){iy=pr(FJ,new Date()).year;incYear()}
  else if(a==="incsave")incSave();
  else if(a==="incedit"){incForm(im,+b.closest("[data-iid]").dataset.iid)}
  else if(a==="incdel"){var did=+b.closest("[data-iid]").dataset.iid;store.inc[ikey(im)]=iarr(im).filter(function(y){return y.id!==did});save();incMonth(im)}
  else if(a==="pb")pbHome();
  else if(a==="pbc")pbCat(b.dataset.k);
  else if(a==="pbtoday")document.getElementById("pn_d").value=L(new Date(),{year:"numeric",month:"2-digit",day:"2-digit"});
  else if(a==="pbsave")pbSave();
  else if(a==="pbedit"){pbForm(pbk,+b.closest("[data-pid]").dataset.pid)}
  else if(a==="pbdel"){var pd=+b.closest("[data-pid]").dataset.pid;store.pb[pbk]=pbArr(pbk).filter(function(y){return y.id!==pd});save();pbDraw()}
});
var U1=["","یک","دو","سه","چهار","پنج","شش","هفت","هشت","نه","ده","یازده","دوازده","سیزده","چهارده","پانزده","شانزده","هفده","هجده","نوزده"],U2=["","","بیست","سی","چهل","پنجاه","شصت","هفتاد","هشتاد","نود"],U3=["","صد","دویست","سیصد","چهارصد","پانصد","ششصد","هفتصد","هشتصد","نهصد"],SC=["","هزار","میلیون","میلیارد","تریلیون"];
function w3(n){var p=[],h=Math.floor(n/100),r=n%100;if(h)p.push(U3[h]);if(r){if(r<20)p.push(U1[r]);else{p.push(U2[Math.floor(r/10)]);if(r%10)p.push(U1[r%10])}}return p.join(" و ")}
function words(n){n=Math.floor(n);if(n<=0)return"صفر";var parts=[],i=0;while(n>0&&i<5){var g=n%1000;if(g)parts.unshift(w3(g)+(SC[i]?" "+SC[i]:""));n=Math.floor(n/1000);i++}return parts.join(" و ")}
function mon(v){var n=num(v);return n?toman(Math.round(n)):esc(v)}
function moneyTxt(v){var n=num(v);return n?toman(Math.round(n))+" ("+words(n)+" تومان)":""}

function pad2(n){return(n<10?"0":"")+n}
function dfmt(y,m,d){return fd(y+"/"+pad2(m)+"/"+pad2(d))}
function jord(m,d){return(m<=6?(m-1)*31:186+(m-7)*30)+d}
function j2g(y,m,d){var x=new Date(y+621,2,21,12);for(var i=0;i<4;i++){var p=pr(FJ,x);x=add(x,(y-p.year)*365+(jord(m,d)-jord(p.month,p.day)))}return x}
function parseJ(v){var m=norm(v).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);return m?[+m[1],+m[2],+m[3]]:null}
function openDP(el){
  var pj=parseJ(el.value),start=pj?mstart(j2g(pj[0],pj[1],pj[2])):mstart(new Date()),o=document.createElement("div"),t0=Date.now();
  o.className="ov";
  function setv(v){el.value=v;try{el.dispatchEvent(new Event("input",{bubbles:true}))}catch(e){}document.body.removeChild(o)}
  function draw(){
    var j=pr(FJ,start),len=mlen(start),off=(start.getDay()+1)%7,c="",i;
    for(i=0;i<off;i++)c+='<div></div>';
    for(i=1;i<=len;i++){var g=add(start,i-1);c+='<button type="button" class="dpd'+(g.getDay()===5||isHol(iso(g))?' red':'')+(iso(g)===TODAY?' now':'')+'" data-y="'+j.year+'" data-m="'+j.month+'" data-d="'+i+'">'+fd(i)+'</button>'}
    o.innerHTML='<div class="sheet"><div class="mnav"><button data-p="-1">ماه قبل</button><div class="sh" style="flex:2;text-align:center;margin:0;align-self:center">'+MN[j.month-1]+' '+fd(j.year)+'</div><button data-p="1">ماه بعد</button></div><div class="grid">'+WD.map(function(x,k){return'<div class="wd'+(k===6?' red':'')+'">'+x.slice(0,1)+'</div>'}).join("")+c+'</div><div class="row" style="margin-top:10px"><button class="chip" data-t="1">امروز</button><button class="chip" data-x="1">پاک کردن</button><button class="chip" data-q="1">بستن</button></div></div>';
  }
  o.addEventListener("click",function(e){
    if(Date.now()-t0<300)return;
    var b=e.target.closest("button"),t=e.target;
    if(!b){if(t===o)document.body.removeChild(o);return}
    var ds=b.dataset;
    if(ds.p){start=ds.p==="1"?add(start,mlen(start)):mstart(add(start,-1));draw()}
    else if(ds.y)setv(dfmt(+ds.y,+ds.m,+ds.d));
    else if(ds.t){var q=pr(FJ,new Date());setv(dfmt(q.year,q.month,q.day))}
    else if(ds.x)setv("");
    else if(ds.q)document.body.removeChild(o);
  });
  draw();document.body.appendChild(o);
}

var IK=[["s","خرید و فروش"],["r","اجاره"],["p","مشارکت در ساخت"]],ik=null,ipt=false;
function ikChips(){return IK.map(function(x){return'<button type="button" class="chip ck" data-a="ikind" data-k="'+x[0]+'" aria-pressed="'+(ik===x[0])+'">'+x[1]+'</button>'}).join("")+'<button type="button" class="chip ck" data-a="ipart" aria-pressed="'+ipt+'">یک‌سر با همکار</button>'}
function incMonth(m){
  im=m;iid=null;ik=null;ipt=false;cur=null;view="inc";bar.style.display="none";var a=iarr(m);
  app.innerHTML=topBar('<button class="back" data-a="inc">‹ ماه‌های سال</button>')+'<h1>درآمد '+MN[m-1]+' '+fd(iy)+'</h1><div class="box2"><div class="sh">جمع درآمد این ماه</div><b>'+toman(isum(m))+'</b></div>'+
  '<div class="add"><div class="chips" id="ikc">'+ikChips()+'</div><div class="r2"><label class="lb">تاریخ قرارداد<input id="icd" class="dp" readonly placeholder="انتخاب تاریخ"></label><label class="lb">تاریخ تسویه<input id="isd" class="dp" readonly placeholder="انتخاب تاریخ"></label></div><label class="lb">مبلغ دریافتی (تومان)<input id="iamt" inputmode="numeric" data-money="1" autocomplete="off"><span class="at"></span></label><p class="mu" id="ierr" style="color:var(--warn);margin:0"></p><button class="go" id="isv" data-a="incsave">ثبت</button></div>'+
  '<div class="list">'+(a.length?a.map(function(r){var ch=[];IK.forEach(function(x){if(r.k===x[0])ch.push(x[1])});if(r.pt)ch.push("یک‌سر با همکار");return'<div class="t adc" data-iid="'+r.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><div class="b"><div class="ti">'+toman(r.amt)+'</div><div class="meta"><span>قرارداد: '+esc(r.cd||"—")+'</span><span>تسویه: '+esc(r.sd||"—")+'</span></div></div><button class="x" data-a="incedit" aria-label="ویرایش">✎</button><button class="x" data-a="incdel" aria-label="حذف">×</button></div>'+(ch.length?'<div class="chips">'+ch.map(function(c){return'<span class="chip" style="background:var(--acc);color:var(--acc-ink)">'+c+'</span>'}).join("")+'</div>':'')+'</div>'}).join(""):'<div class="empty">برای این ماه درآمدی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function incSave(){
  var cd=document.getElementById("icd").value.trim(),sd=document.getElementById("isd").value.trim(),am=num(document.getElementById("iamt").value);
  if(!am){document.getElementById("ierr").textContent="مبلغ دریافتی را به تومان وارد کنید.";return}
  store.inc=store.inc||{};var a=store.inc[ikey(im)]=store.inc[ikey(im)]||[];
  if(iid){a.forEach(function(r){if(r.id===iid){r.cd=cd;r.sd=sd;r.amt=am;r.k=ik;r.pt=ipt}})}else a.push({id:Date.now(),cd:cd,sd:sd,amt:am,k:ik,pt:ipt});
  save();incMonth(im);
}

var FU=["مسکونی","تجاری","اداری","صنعتی","کشاورزی","زمین باغی","سایر"],fy=null,fm=1,fid=null;
function fkey(y,m){return y+"-"+m}
function farr(k){return(store[ffk]||{})[k]||[]}
function ffI(id,lb,ty){return'<label class="lb">'+lb+'<input id="'+id+'"'+(ty==="dp"?' class="dp" readonly placeholder="انتخاب تاریخ"':ty==="tel"?' type="tel" inputmode="tel" dir="ltr"':'')+' autocomplete="off"></label>'}
function ffYear(){
  cur=null;view="ff";bar.style.display="none";if(!fy)fy=pr(FJ,new Date()).year;
  var tot=0,rows=MN.map(function(n,i){var c=farr(fkey(fy,i+1)).length;tot+=c;return'<button class="mi" data-a="ffm" data-m="'+(i+1)+'"><span class="g"><div class="n">'+n+'</div></span><b>'+(c?fd(c)+' فایل':'—')+'</b></button>'}).join("");
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>فایل‌یابی سال '+fd(fy)+'</h1><div class="box2"><div class="sh">تعداد کل فایل‌های فایل‌یابی‌شده در سال</div><b>'+fd(tot)+' فایل</b></div><div class="mnav"><button data-a="ffprev">‹ سال قبل</button><button class="me" data-a="ffnow">سال جاری</button><button data-a="ffnext">سال بعد ›</button></div><div class="days">'+rows+'</div>';
  window.scrollTo(0,0);
}
function ffCard(r){
  var ls=[r.phone,r.area&&'منطقه: '+r.area,r.use&&'کاربری: '+r.use,r.m&&'متراژ: '+r.m,r.fdt&&'تاریخ فایل‌یابی: '+r.fdt,r.deliv&&'تاریخ تحویل: '+r.deliv,r.addr&&'آدرس: '+r.addr].filter(Boolean).map(esc).join("، ");
  return'<div class="t adc" data-fid="'+r.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><div class="b"><div class="ti">'+esc(r.owner||r.area||r.phone||"فایل")+'</div></div><button class="x" data-a="ffedit" aria-label="ویرایش">✎</button><button class="x" data-a="ffdel" aria-label="حذف">×</button></div><div class="note">'+ls+'</div></div>';
}
function ffMonth(m){
  fm=m;fid=null;cur=null;view="ff";bar.style.display="none";var a=farr(fkey(fy,m));
  app.innerHTML=topBar('<button class="back" data-a="ff">‹ ماه‌های سال</button>')+'<h1>فایل‌یابی '+MN[m-1]+' '+fd(fy)+'</h1><div class="box2"><div class="sh">تعداد فایل‌های فایل‌یابی‌شده این ماه</div><b>'+fd(a.length)+' فایل</b></div>'+
  '<div class="add"><div class="r2">'+ffI("ff_d","تاریخ فایل‌یابی","dp")+ffI("ff_t","تاریخ تحویل","dp")+'</div><div class="r2">'+ffI("ff_a","منطقه فایل‌یابی")+'<label class="lb">کاربری ملک<select id="ff_u"><option value="">انتخاب کنید</option>'+FU.map(function(x){return'<option>'+x+'</option>'}).join("")+'</select></label></div><div class="r2">'+ffI("ff_m","متراژ")+ffI("ff_p","شماره تماس","tel")+'</div><div class="r2">'+ffI("ff_o","نام مالک")+ffI("ff_r","آدرس")+'</div><button class="go" id="ffsv" data-a="ffsave">ثبت</button></div>'+
  '<div class="list">'+(a.length?a.map(ffCard).join(""):'<div class="empty">برای این ماه فایلی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function ffSave(){
  var g=function(i){return document.getElementById(i).value.trim()},r={fdt:g("ff_d"),deliv:g("ff_t"),area:g("ff_a"),use:g("ff_u"),m:g("ff_m"),phone:g("ff_p"),owner:g("ff_o"),addr:g("ff_r")};
  if(!r.area&&!r.owner&&!r.phone){document.getElementById("ff_a").focus();return}
  var pj=parseJ(r.fdt),y=fy,m=fm;if(pj){y=pj[0];m=pj[1]}
  store[ffk]=store[ffk]||{};
  if(fid){var old=store[ffk][fkey(fy,fm)]||[];store[ffk][fkey(fy,fm)]=old.filter(function(x){return x.id!==fid});r.id=fid}else r.id=Date.now();
  (store[ffk][fkey(y,m)]=store[ffk][fkey(y,m)]||[]).push(r);
  save();fy=y;ffMonth(m);
}

function search(q){
  var box=document.getElementById("qr");if(!box)return;
  if(!norm(q).trim()){box.innerHTML="";return}
  var A=[],B=[],C=[];
  Object.keys(store.notes).forEach(function(d){notes(d).forEach(function(n){if(hit([n.text,n.note,n.phone,CATS[n.cat]].join(" "),q,[n.phone]))A.push({d:d,k:"n",t:n.text,ty:"یادداشت",ls:[n.phone,n.note,CATS[n.cat]]})})});
  Object.keys(store.ads||{}).forEach(function(d){ads(d).forEach(function(x){var pr0=adPrice(x);if(hit(AF.map(function(f){return x[f[0]]}).concat([x.desc,pr0]).join(" "),q,[x.phone,x.vph]))A.push({d:d,k:"a",t:x.owner||"آگهی",ty:"آگهی",ls:[x.phone,x.addr,pr0,x.vnm&&x.vph?x.vnm+": "+x.vph:x.vph,x.area&&"متراژ: "+x.area]})})});
  A.sort(function(a,b){return a.d<b.d?1:a.d>b.d?-1:0});
  PBL().forEach(function(c){pbArr(c[0]).forEach(function(r){if(hit([r.name,r.phone,r.date].join(" "),q,[r.phone]))B.push({d:"",k:"p",c:c[0],t:r.name,ty:"دفترچه تلفن",ls:[c[1],r.phone,r.date&&"آخرین تماس: "+r.date]})})});
  Object.keys(store[ffk]||{}).forEach(function(key){farr(key).forEach(function(r){if(hit([r.owner,r.area,r.use,r.phone,r.addr,r.m].join(" "),q,[r.phone]))C.push({d:"",k:"f",c:key,t:r.owner||r.area||"فایل",ty:"فایل‌یابی",ls:[r.phone,r.area&&"منطقه: "+r.area,r.use,r.addr,r.m&&"متراژ: "+r.m]})})});
  (store.col||[]).forEach(function(x){if(hit([x.ag,x.adv,x.ph,x.addr,x.area,x.desc,x.t,x.u].join(" "),q,[x.ph]))C.push({d:"",k:"c",c:x.id,t:x.ag||x.adv||"آگهی همکار",ty:"آگهی همکار",ls:[x.adv&&"مشاور: "+x.adv,x.ph,x.addr]})});var out=A.concat(B,C);
  box.innerHTML=out.length?out.slice(0,80).map(function(r){return'<button class="sr" data-a="sres" data-k="'+r.k+'" data-d="'+r.d+'" data-c="'+(r.c||"")+'"><span class="ti">'+esc(r.t)+'</span><span class="meta"><span>'+r.ty+'</span>'+(r.d?'<span>'+L(P(r.d),{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</span>':'')+r.ls.filter(Boolean).map(function(l){return'<span>'+esc(l)+'</span>'}).join("")+'</span></button>'}).join(""):'<div class="mu">موردی پیدا نشد.</div>';
}
function menu(){
  cur=null;view="menu";bar.style.display="none";
  var it=[["inc","💰 درآمد","قرارداد، تسویه و مبلغ دریافتی هر ماه"],["pb","📒 دفترچه تلفن","مشتری‌های ثابت، سازندگان، همکاران و..."],["ff","🔎 فایل‌یابی","فایل‌های فایل‌یابی‌شده هر ماه"],["srch","🔍 جستجو","نام، شماره تماس یا آدرس"],["bk","💾 پشتیبان‌گیری","ذخیره و بازیابی همه اطلاعات"],["guide","📖 راهنمای اپلیکیشن","آموزش بخش‌های برنامه"],["sup","☎ پشتیبانی","تماس با پشتیبان"]];
  app.innerHTML=topBar()+'<h1>منو</h1><div class="days">'+it.map(function(x){return'<button class="mi" data-a="'+x[0]+'"><span class="g"><div class="n">'+x[1]+'</div><div class="dt">'+x[2]+'</div></span></button>'}).join("")+'</div>';
}
function searchPage(){
  cur=null;view="srch";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>جستجو</h1><p class="sub">نام، شماره تماس یا آدرس و محدوده را بنویسید. همه موارد پیدا‌شده زیر هم نمایش داده می‌شود.</p><div class="add"><input id="q" placeholder="جست‌وجوی سریع" autocomplete="off"></div><div class="list" id="qr"></div>';
  document.getElementById("q").focus();
}
function supportPage(){
  cur=null;view="sup";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>پشتیبانی</h1><div class="box2"><div class="sh">شفیعی</div><p class="mu">برای گزارش مشکل یا ارائه پیشنهاد با شماره زیر تماس بگیرید.</p><a class="go" style="display:block;text-align:center;text-decoration:none" href="tel:09188602462" dir="ltr">09188602462</a></div>';
}
function guidePage(){
  var g=[["شروع کار","صفحه اصلی هفته را نشان می‌دهد. روی هر روز بزنید تا پیگیری‌های آن روز را ثبت کنید. با نگه داشتن انگشت روی هر روز، رنگ همان روز عوض می‌شود و هر بار می‌توانید دوباره عوضش کنید. پایین صفحه، یادداشت عمومی هفته است؛ برای نوشتن آن را لمس کنید."],["پیگیری‌ها","برای هر پیگیری عنوان، دسته، ساعت و شماره تماس ثبت کنید. تیک کنار هر مورد یعنی انجام شد. پرچم ⚑ آن را مهم می‌کند و در کادر بالای صفحه اصلی دیده می‌شود. پیگیری‌هایی که از تاریخشان گذشته و تیک نخورده‌اند در «پیگیری‌های معوقه» جمع می‌شوند."],["ماه جاری","تقویم ماه را نشان می‌دهد: عدد سبز پیگیری‌های انجام‌شده، آبی انجام‌نشده و قرمز معوقه است. روز تعطیل قرمز است (تعطیلات قمری تقریبی‌اند)."],["آگهی‌های من","هر روز آگهی‌های ثبت‌شده را می‌بینید. با تیک «معامله شد» رنگ آگهی قرمز می‌شود. برای رهن و اجاره، گزینه «قابل تبدیل» اسلایدر تبدیل رهن به اجاره را فعال می‌کند. با وارد کردن هر مبلغ، معادل آن به تومان و حروف زیرش نوشته می‌شود. تقویم ماه آگهی‌ها هم کنار آن است."],["تاریخ‌ها","هر جا که تاریخ لازم است، روی کادر تاریخ بزنید تا تقویم کوچک باز شود و روز را انتخاب کنید."],["درآمد","از منو «درآمد» را بزنید، ماه را انتخاب کنید، نوع (خرید و فروش، اجاره، مشارکت در ساخت و در صورت لزوم یک‌سر با همکار)، تاریخ قرارداد، تاریخ تسویه و مبلغ را ثبت کنید. جمع هر ماه کنار نام ماه نوشته می‌شود."],["دفترچه تلفن","از منو «دفترچه تلفن» را باز کنید، دسته را انتخاب کنید و نام، شماره و تاریخ آخرین تماس را ثبت کنید. با نگه داشتن انگشت روی نام، رنگ ردیف عوض می‌شود."],["فایل‌یابی","از منو «فایل‌یابی» را بزنید و ماه را انتخاب کنید. تاریخ فایل‌یابی، منطقه، کاربری، تاریخ تحویل، متراژ، شماره تماس، نام مالک و آدرس را ثبت کنید. تعداد فایل‌های هر ماه نمایش داده می‌شود."],["جستجو","از منو «جستجو» را بزنید و نام، شماره یا آدرس را بنویسید تا یادداشت‌ها، آگهی‌ها، دفترچه تلفن و فایل‌یابی جستجو شوند."],["پشتیبان‌گیری","از منو «پشتیبان‌گیری» همه اطلاعات را به‌صورت یک فایل ذخیره کنید و هر وقت لازم شد (یا روی دستگاه دیگر) با «بارگذاری اطلاعات» برگردانید. بهتر است هر چند وقت یک‌بار پشتیبان بگیرید."],["نکته مهم","اطلاعات فقط در همین مرورگر روی همین دستگاه ذخیره می‌شود. پاک‌کردن داده‌های مرورگر، اطلاعات را حذف می‌کند و پشتیبان‌گیری خودکار وجود ندارد."]];
  cur=null;view="guide";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>راهنمای اپلیکیشن</h1><div class="box2">'+g.map(function(x){return'<details class="gd"><summary>'+x[0]+'</summary><p class="mu">'+x[1]+'</p></details>'}).join("")+'</div>';
}

app.addEventListener("click",function(e){
  var b=e.target.closest("[data-a]");if(!b||lpFired)return;var a=b.dataset.a;
  if(a==="ikind"){ik=ik===b.dataset.k?null:b.dataset.k;document.getElementById("ikc").innerHTML=ikChips()}
  else if(a==="ipart"){ipt=!ipt;document.getElementById("ikc").innerHTML=ikChips()}
  else if(a==="ff")ffYear();
  else if(a==="ffm")ffMonth(+b.dataset.m);
  else if(a==="ffprev"){fy--;ffYear()}
  else if(a==="ffnext"){fy++;ffYear()}
  else if(a==="ffnow"){fy=pr(FJ,new Date()).year;ffYear()}
  else if(a==="ffsave")ffSave();
  else if(a==="ffedit"){ffForm(fm,+b.closest("[data-fid]").dataset.fid)}
  else if(a==="ffdel"){var d2=+b.closest("[data-fid]").dataset.fid;store[ffk][fkey(fy,fm)]=farr(fkey(fy,fm)).filter(function(x){return x.id!==d2});save();ffMonth(fm)}
  else if(a==="srch")searchPage();
  else if(a==="guide")guidePage();
  else if(a==="sup")supportPage();
});
var bkPending=null;
function bkPage(){
  cur=null;view="bk";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>پشتیبان‌گیری</h1><p class="sub">همه اطلاعات برنامه (یادداشت‌ها، آگهی‌ها، درآمد، دفترچه تلفن، فایل‌یابی و تنظیمات) را می‌توانید به‌صورت یک فایل ذخیره کنید و روی گوشی اندروید، آیفون یا لپ‌تاپ دوباره بازیابی کنید.</p>'+
  '<div class="box2"><div class="sh">ذخیره اطلاعات</div><p class="mu">یک فایل پشتیبان می‌سازد. در رایانه پنجره انتخاب محل ذخیره باز می‌شود؛ در آیفون و اندروید پنجره اشتراک‌گذاری باز می‌شود و می‌توانید «ذخیره در فایل‌ها» (Save to Files) یا هر محل دیگری را انتخاب کنید.</p><button class="go" data-a="bksave">ذخیره اطلاعات</button><div class="mu" id="bkm1" style="margin-top:6px"></div><button class="chip" data-a="bkshow" style="margin-top:8px">نمایش متن پشتیبان برای کپی</button><textarea id="bkt" rows="4" readonly dir="ltr" style="display:none;margin-top:8px"></textarea></div>'+
  '<div class="box2"><div class="sh">بارگذاری اطلاعات</div><p class="mu">فایل پشتیبان قبلی را انتخاب کنید. اطلاعات فعلی با اطلاعات فایل جایگزین می‌شود.</p><input type="file" id="bkf" accept=".json,application/json,text/plain"><p class="mu" style="margin-top:8px">یا متن پشتیبان را این‌جا بچسبانید:</p><textarea id="bkp" rows="3" dir="ltr" placeholder="متن پشتیبان"></textarea><button class="chip" data-a="bkpaste" style="margin-top:6px">بررسی متن</button><div id="bkm2"></div></div>';
}
function bkData(){return JSON.stringify({app:"moshaver-plus",v:1,saved:new Date().toISOString(),data:store})}
function bkName(){var q=pr(FJ,new Date());return"moshaver-plus-backup-"+q.year+"-"+pad2(q.month)+"-"+pad2(q.day)+".json"}
function bkSave(){
  var m=document.getElementById("bkm1"),alt=" از «نمایش متن پشتیبان» استفاده کنید و متن را جایی کپی کنید.";
  m.textContent="";
  var c;try{c=window.claude&&window.claude.use?window.claude.use("downloads"):Promise.resolve(null)}catch(e){c=Promise.resolve(null)}
  c.then(function(d){
    if(!d){m.textContent="ذخیره مستقیم در این نمایش ممکن نیست."+alt;return}
    d.save({filename:bkName(),data:bkData()}).then(function(){m.textContent="فایل پشتیبان ذخیره شد ✓"}).catch(function(e){var cd=e&&e.code;m.textContent=cd==="declined"?"ذخیره لغو شد.":cd==="host_unavailable"?"این برنامه امکان ذخیره فایل ندارد. صفحه را در مرورگر باز کنید یا"+alt:"ذخیره انجام نشد."+alt});
  }).catch(function(){m.textContent="ذخیره انجام نشد."+alt});
}
function bkCheck(txt){
  var m=document.getElementById("bkm2"),o,bad='<p class="mu" style="color:var(--warn)">فایل یا متن پشتیبان معتبر نیست.</p>';
  try{o=JSON.parse(txt)}catch(e){m.innerHTML=bad;toast(false);return}
  var d=o&&o.app==="moshaver-plus"&&o.data&&typeof o.data.notes==="object"?o.data:null;
  if(!d){m.innerHTML=bad;toast(false);return}
  bkPending=d;
  var c=function(x){return Object.keys(x||{}).reduce(function(s,k){return s+((x[k]||[]).length||0)},0)};
  m.innerHTML='<div class="box2" style="margin-top:8px"><div class="sh">این پشتیبان شامل است از:</div><div class="meta"><span>'+fd(c(d.notes))+' یادداشت</span><span>'+fd(c(d.ads))+' آگهی</span><span>'+fd(c(d.inc))+' درآمد</span><span>'+fd(c(d.ff))+' فایل‌یابی</span><span>'+fd(c(d.pb))+' مخاطب</span></div><p class="mu">با تأیید، همه اطلاعات فعلی حذف و با این اطلاعات جایگزین می‌شود.</p><div class="row"><button class="go" data-a="bkok">تأیید و بازیابی</button><button class="chip" data-a="bkno">انصراف</button></div></div>';
}
app.addEventListener("change",function(e){
  if(e.target.id==="bkf"){var f=e.target.files&&e.target.files[0];if(!f)return;var r=new FileReader();r.onload=function(){bkCheck(String(r.result))};r.readAsText(f)}
});
app.addEventListener("click",function(e){
  var b=e.target.closest("[data-a]");if(!b||lpFired)return;var a=b.dataset.a;
  if(a==="bk")bkPage();
  else if(a==="bksave")bkSave();
  else if(a==="bkshow"){var t=document.getElementById("bkt");t.value=bkData();t.style.display="block";t.focus();t.select()}
  else if(a==="bkpaste")bkCheck(document.getElementById("bkp").value);
  else if(a==="bkno"){bkPending=null;document.getElementById("bkm2").innerHTML=""}
  else if(a==="bkok"&&bkPending){store=bkPending;bkPending=null;if(!store.notes)store.notes={};save();applyPrefs();toast(true);document.getElementById("bkm2").innerHTML='<p class="mu" style="color:var(--acc);font-weight:600">اطلاعات بازیابی شد ✓ برای دیدن آن‌ها به صفحه اصلی بروید.</p>'}
});
var THN={auto:"پیش‌فرض",white:"سفید",black:"مشکی",gray:"طوسی",quince:"زرد",rose:"صورتی مات",violet:"بنفش مات",blue:"آبی"},wnOrig="";
function applyPrefs(th,fz){var r=document.documentElement,t=th!==undefined?th:store.theme,z=fz!==undefined?fz:(store.fz||16);if(t&&t!=="auto")r.setAttribute("data-theme",t);else r.removeAttribute("data-theme");r.style.setProperty("--fz",z+"px")}
function modal(msg,ok,no,yes){
  var o=document.createElement("div"),t0=Date.now();o.className="ov";
  o.innerHTML='<div class="sheet"><div class="sh">'+msg+'</div><div class="row" style="margin-top:12px"><button class="go" data-y="1">'+(yes||"ذخیره")+'</button><button class="chip" data-n="1">لغو</button></div></div>';
  o.addEventListener("click",function(e){if(Date.now()-t0<300)return;var b=e.target.closest("button");if(!b)return;document.body.removeChild(o);if(b.dataset.y)ok();else no()});
  document.body.appendChild(o);
}
function askChange(kind,val){
  var back=function(){applyPrefs();settings()};
  if(kind==="theme"){applyPrefs(val);modal('تم «'+THN[val]+'» ذخیره شود؟',function(){store.theme=val;save();applyPrefs();settings()},back)}
  else if(kind==="fz"){applyPrefs(undefined,val);modal("اندازه فونت جدید ذخیره شود؟",function(){store.fz=val;save();applyPrefs();settings()},back)}
  else modal("رنگ همه روزها حذف شود؟",function(){store.dayColors={};save();settings()},function(){},"بله، حذف شود");
}
function wnEdit(t){wnOrig=t.value;t.readOnly=false;t.focus();document.getElementById("wnb").style.display="flex"}

function week(){
  cur=null;from="week";view="week";bar.style.display="";
  var e=add(ws,6),h='<h1>برنامه هفته</h1><div class="top"><button class="back" data-a="ads">🏷 آگهی‌های من</button><button class="back" data-a="month">📅 دیده‌بان این ماه</button><button class="back" data-a="map">🗺 نقشه</button></div><p class="sub">'+L(ws,{day:"numeric",month:"long"})+' تا '+L(e,{day:"numeric",month:"long",year:"numeric"})+'</p>';
  var late=Object.keys(store.notes).filter(function(d){return d<TODAY&&pend(d)}).sort();
  if(late.length){var c=late.reduce(function(a,d){return a+pend(d)},0);h+='<button class="alert" data-a="latepg">پیگیری‌های معوقه: '+fd(c)+' مورد. برای دیدن همه بزنید.</button>'}
  h+=impBox()+'<div class="days">';
  for(var i=0;i<7;i++){
    var d=add(ws,i),k=iso(d),t=notes(k).length,ps=notes(k).filter(function(n){return!n.done}),p=ps.length,b="",dc=(store.dayColors||{})[k];
    if(t){b=p?'<span class="bd '+(k<TODAY?'l':'p')+'">'+fd(p)+'</span>':'<span class="bd">✓</span>'}
    var ln=S("details",true)===false?"":ps.slice(0,6).map(function(n){return'<div class="dt" style="color:'+(n.imp?'var(--warn)':'var(--ink)')+'">• '+(n.imp?'⚑ ':'')+esc(n.text)+'</div>'}).join("")+(p>6?'<div class="dt">و '+fd(p-6)+' مورد دیگر</div>':'');
    h+='<button class="day'+(k===TODAY?' now':'')+(isRed(d,k)?' red':'')+(dc?' dc':'')+'" '+(dc?'style="--dc:'+dc+'" ':'')+'data-a="open" data-d="'+k+'"><span class="g"><div class="n">'+L(d,{weekday:"long"})+(k===TODAY?' (امروز)':'')+(isHol(k)?' · تعطیل':'')+'</div><div class="dt">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</div>'+ln+'</span>'+b+'</button>';
  }
  app.innerHTML=h+'</div>'+(S("wnote",true)===false?'':'<div class="box2 wnb" style="margin-top:12px"><div class="sh">یادداشت عمومی این هفته</div><textarea id="wn" rows="3" readonly placeholder="برای نوشتن، اینجا را لمس کنید...">'+esc((store.wn||{})[iso(ws)]||"")+'</textarea><div class="row" id="wnb" style="display:none;margin-top:8px"><button class="go" data-a="wnok">ذخیره</button><button class="chip" data-a="wncancel">انصراف</button></div></div>');
}

function open(k){
  cur=k;editId=null;bar.style.display="none";var d=P(k);
  app.innerHTML='<div class="top"><button class="back" data-a="back">🏠 صفحه اصلی</button>'+(from==="month"?'<button class="back" data-a="month">📅 دیده‌بان این ماه</button>':'')+'<span class="sp"></span><button class="ar" data-a="dprev" aria-label="روز قبل">›</button><button class="ar" data-a="dnext" aria-label="روز بعد">‹</button></div>'+
  '<h1'+(isRed(d,k)?' style="color:var(--warn)"':'')+'>'+L(d,{weekday:"long"})+(isHol(k)?' (تعطیل)':'')+'</h1><p class="sub">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</p><div class="list" id="list"></div><button class="newb" data-a="newnote"><span class="pl">+</span>ثبت یادداشت جدید</button>';
  list();window.scrollTo(0,0);
}
function noteForm(k,id){
  cur=k;editId=id||null;bar.style.display="none";var d=P(k),n=id?notes(k).filter(function(x){return x.id===id})[0]:null;
  cat=n?n.cat:0;imp=n?!!n.imp:false;
  app.innerHTML=topBar('<button class="back" data-a="cancel">‹ بازگشت به یادداشت‌ها</button>')+'<h1>'+(id?'ویرایش یادداشت':'ثبت یادداشت جدید')+'</h1><p class="sub">'+DT(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</p>'+
  '<div class="add"><input id="title" placeholder="عنوان، مثلاً بازدید ملک آقای رضایی" maxlength="120" autocomplete="off"><div class="chips" id="cats"></div><div class="row"><label class="lb">ساعت (اختیاری)<input id="time" type="time"></label><label class="lb">شماره تماس (اختیاری)<input id="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="off"></label></div><textarea id="note" placeholder="توضیح (اختیاری)" rows="2"></textarea><button class="go" id="sv" data-a="save">'+(id?'ذخیره تغییرات':'ثبت یادداشت')+'</button></div>';
  if(n){document.getElementById("title").value=n.text;document.getElementById("time").value=n.time||"";document.getElementById("phone").value=n.phone||"";document.getElementById("note").value=n.note||""}
  chips();window.scrollTo(0,0);document.getElementById("title").focus();
}
function saveNote(){
  var ti=document.getElementById("title"),t=ti.value.trim();if(!t){ti.focus();return}
  var tm=document.getElementById("time").value,nt=document.getElementById("note").value.trim(),ph=document.getElementById("phone").value.trim();
  if(editId){notes(cur).forEach(function(n){if(n.id===editId){n.text=t;n.cat=cat;n.time=tm;n.note=nt;n.imp=imp;n.phone=ph}});editId=null}
  else(store.notes[cur]=store.notes[cur]||[]).push({id:Date.now(),text:t,cat:cat,time:tm,note:nt,phone:ph,done:false,imp:imp});
  save();imp=false;open(cur);
}

function adCard(x){
  var rows=[];function row(l,v,c){rows.push('<tr><th>'+l+'</th><td'+(c?' class="'+c+'"':'')+'>'+v+'</td></tr>')}
  if(x.owner)row("نام مالک",esc(x.owner));
  if(x.phone)row("شماره تماس",'<span dir="ltr">'+esc(x.phone)+'</span>');
  if(x.addr)row("آدرس",esc(x.addr));
  TYPES.filter(function(t){return x.t&&x.t[t[0]]}).forEach(function(t){var o=x.t[t[0]],m=mtxt(t,o);row(t[1],(m?esc(m):"—")+(o.cv?'<div class="mu">قابل تبدیل'+(o.mn||o.mx?' (رهن از '+mon(o.mn||"؟")+' تا '+mon(o.mx||"؟")+')':'')+'</div>':''),"rd")});
  AF.forEach(function(f){if(["owner","phone","addr"].indexOf(f[0])<0&&x[f[0]])row(f[1],esc(x[f[0]]))});
  if(x.tg&&x.tg.parking&&x.parkn)row("تعداد پارکینگ",esc(x.parkn));var tg=TG1.concat(TG2).filter(function(t){return x.tg&&x.tg[t[0]]}).map(function(t){return'<span class="tgs on">'+t[1]+'</span>'}).join("");
  if(tg)row("امکانات و مشاعات",'<div class="chips">'+tg+'</div>');
  if(x.desc)row("مشخصات کلی",esc(x.desc));
  return'<div class="adw'+(x.sold?' sold':'')+'" data-aid="'+x.id+'"><div class="adh"><input type="checkbox" data-a="adsold" aria-label="معامله شد"'+(x.sold?' checked':'')+'><span class="'+(x.sold?'sd':'mu')+'">'+(x.sold?'معامله شد؛ این فایل دیگر موجود نیست':'تیک بزنید اگر معامله شد')+'</span><span class="sp"></span><button class="x" data-a="adedit" aria-label="ویرایش">✎</button><button class="x" data-a="addel" aria-label="حذف">×</button></div><table class="tb adt">'+rows.join("")+'</table></div>';
}
function adOpen(k){
  adCur=k;view="ads";cur=null;adId=null;bar.style.display="none";var d=P(k);
  app.innerHTML=topBar('<button class="back" data-a="ads">🏷 آگهی‌ها</button>'+(adFrom==="month"?'<button class="back" data-a="admonth2">📅 دیده‌بان آگهی‌ها این ماه</button>':'')+'<span class="sp"></span><button class="ar" data-a="adprev" aria-label="روز قبل">›</button><button class="ar" data-a="adnext" aria-label="روز بعد">‹</button>')+
  '<h1'+(isRed(d,k)?' style="color:var(--warn)"':'')+'>'+L(d,{weekday:"long"})+(isHol(k)?' (تعطیل)':'')+'</h1><p class="sub">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</p><div class="list" id="adlist"></div><button class="newb" data-a="newad"><span class="pl">+</span>ثبت آگهی جدید</button>';
  adList();window.scrollTo(0,0);
}
function adForm(){
  var d=P(adCur);
  app.innerHTML=topBar('<button class="back" data-a="adcancel">‹ بازگشت به آگهی‌ها</button>')+'<h1>'+(adId?'ویرایش آگهی':'ثبت آگهی جدید')+'</h1><p class="sub">'+DT(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</p><div class="add" id="adform"></div>';
  adFormDraw();window.scrollTo(0,0);
}
function adSave(){
  if(!(af.owner||"").trim()&&!(af.phone||"").trim()){document.querySelector('[data-f="owner"]').focus();return}
  var o=JSON.parse(JSON.stringify(af));store.ads=store.ads||{};
  if(adId){var a=ads(adCur);for(var i=0;i<a.length;i++)if(a[i].id===adId){o.id=adId;o.sold=a[i].sold;a[i]=o}adId=null}
  else{o.id=Date.now();(store.ads[adCur]=store.ads[adCur]||[]).push(o)}
  save();af=newAf();adOpen(adCur);
}

function newBtn(act,txt){return'<button class="newb" data-a="'+act+'"><span class="pl">+</span>'+txt+'</button>'}
function incMonth(m){
  im=m;iid=null;ik=null;ipt=false;cur=null;view="inc";bar.style.display="none";var a=iarr(m);
  app.innerHTML=topBar('<button class="back" data-a="inc">‹ ماه‌های سال</button>')+'<h1>درآمد '+MN[m-1]+' '+fd(iy)+'</h1><div class="box2"><div class="sh">جمع درآمد این ماه</div><b>'+toman(isum(m))+'</b></div>'+newBtn("newinc","ثبت درآمد جدید")+
  '<div class="list">'+(a.length?a.map(function(r){var ch=[];IK.forEach(function(x){if(r.k===x[0])ch.push(x[1])});if(r.pt)ch.push("یک‌سر با همکار");return'<div class="t adc" data-iid="'+r.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><div class="b"><div class="ti">'+toman(r.amt)+'</div><div class="meta"><span>قرارداد: '+esc(r.cd||"—")+'</span><span>تسویه: '+esc(r.sd||"—")+'</span></div></div><button class="x" data-a="incedit" aria-label="ویرایش">✎</button><button class="x" data-a="incdel" aria-label="حذف">×</button></div>'+(ch.length?'<div class="chips">'+ch.map(function(c){return'<span class="chip" style="background:var(--acc);color:var(--acc-ink)">'+c+'</span>'}).join("")+'</div>':'')+'</div>'}).join(""):'<div class="empty">برای این ماه درآمدی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function incForm(m,id){
  im=m;iid=id||null;cur=null;view="inc";bar.style.display="none";
  var r=id?iarr(m).filter(function(x){return x.id===id})[0]:null;ik=r?(r.k||null):null;ipt=r?!!r.pt:false;
  app.innerHTML=topBar('<button class="back" data-a="formback" data-w="inc">‹ بازگشت</button>')+'<h1>'+(id?'ویرایش درآمد':'ثبت درآمد جدید')+'</h1><p class="sub">'+MN[m-1]+' '+fd(iy)+'</p><div class="add"><div class="chips" id="ikc">'+ikChips()+'</div><div class="r2"><label class="lb">تاریخ قرارداد<input id="icd" class="dp" readonly placeholder="انتخاب تاریخ"></label><label class="lb">تاریخ تسویه<input id="isd" class="dp" readonly placeholder="انتخاب تاریخ"></label></div><label class="lb">مبلغ دریافتی (تومان)<input id="iamt" inputmode="numeric" data-money="1" autocomplete="off"><span class="at"></span></label><p class="mu" id="ierr" style="color:var(--warn);margin:0"></p><button class="go" id="isv" data-a="incsave">'+(id?'ذخیره تغییرات':'ثبت')+'</button></div>';
  if(r){document.getElementById("icd").value=r.cd||"";document.getElementById("isd").value=r.sd||"";document.getElementById("iamt").value=r.amt;var at=document.getElementById("iamt").parentNode.querySelector(".at");if(at)at.textContent=moneyTxt(r.amt)}
  window.scrollTo(0,0);
}

function pbCat(k){
  pbk=k;pbid=null;cur=null;view="pb";bar.style.display="none";
  var nm=PBL().filter(function(c){return c[0]===k})[0][1];
  app.innerHTML=topBar('<button class="back" data-a="pb">📒 دفترچه تلفن</button>')+'<h1>'+nm+'</h1>'+newBtn("newpb","ثبت تلفن جدید")+'<div id="pbt" style="overflow-x:auto"></div><p class="mu">برای تغییر رنگ هر ردیف، انگشت را روی نام نگه دارید.</p>';
  pbDraw();window.scrollTo(0,0);
}
function pbForm(k,id){
  pbk=k;pbid=id||null;cur=null;view="pb";bar.style.display="none";
  var nm=PBL().filter(function(c){return c[0]===k})[0][1],r=id?pbArr(k).filter(function(x){return x.id===id})[0]:null;
  app.innerHTML=topBar('<button class="back" data-a="formback" data-w="pb">‹ بازگشت</button>')+'<h1>'+(id?'ویرایش تلفن':'ثبت تلفن جدید')+'</h1><p class="sub">'+nm+'</p><div class="add"><label class="lb">نام<input id="pn_n" autocomplete="off"></label><label class="lb">شماره تماس<input id="pn_p" type="tel" inputmode="tel" dir="ltr" autocomplete="off"></label><label class="lb">آخرین تماس<input id="pn_d" class="dp" readonly placeholder="انتخاب تاریخ" autocomplete="off"></label><div class="row"><button class="chip" data-a="pbtoday">تماس امروز</button><button class="go" id="pbsv" data-a="pbsave">'+(id?'ذخیره تغییرات':'ثبت')+'</button></div></div>';
  if(r){document.getElementById("pn_n").value=r.name;document.getElementById("pn_p").value=r.phone||"";document.getElementById("pn_d").value=r.date||""}
  window.scrollTo(0,0);
}
function pbSave(){
  var n=document.getElementById("pn_n").value.trim();if(!n){document.getElementById("pn_n").focus();return}
  var p=document.getElementById("pn_p").value.trim(),d=document.getElementById("pn_d").value.trim();
  store.pb=store.pb||{};var a=store.pb[pbk]=store.pb[pbk]||[];
  if(pbid){a.forEach(function(r){if(r.id===pbid){r.name=n;r.phone=p;r.date=d}});pbid=null}else a.push({id:Date.now(),name:n,phone:p,date:d});
  save();pbCat(pbk);
}

function ffMonth(m){
  fm=m;fid=null;cur=null;view="ff";bar.style.display="none";var a=farr(fkey(fy,m));
  app.innerHTML=topBar('<button class="back" data-a="ff">‹ ماه‌های سال</button>')+'<h1>فایل‌یابی '+MN[m-1]+' '+fd(fy)+'</h1><div class="box2"><div class="sh">تعداد فایل‌های فایل‌یابی‌شده این ماه</div><b>'+fd(a.length)+' فایل</b></div>'+newBtn("newff","ثبت فایل‌یابی")+'<div class="list">'+(a.length?a.map(ffCard).join(""):'<div class="empty">برای این ماه فایلی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function ffForm(m,id){
  fm=m;fid=id||null;cur=null;view="ff";bar.style.display="none";
  var r=id?farr(fkey(fy,m)).filter(function(x){return x.id===id})[0]:null;
  app.innerHTML=topBar('<button class="back" data-a="formback" data-w="ff">‹ بازگشت</button>')+'<h1>'+(id?'ویرایش فایل‌یابی':'ثبت فایل‌یابی')+'</h1><p class="sub">'+MN[m-1]+' '+fd(fy)+'</p>'+
  '<div class="add"><div class="r2">'+ffI("ff_d","تاریخ فایل‌یابی","dp")+ffI("ff_t","تاریخ تحویل","dp")+'</div><div class="r2">'+ffI("ff_a","منطقه فایل‌یابی")+'<label class="lb">کاربری ملک<select id="ff_u"><option value="">انتخاب کنید</option>'+FU.map(function(x){return'<option>'+x+'</option>'}).join("")+'</select></label></div><div class="r2">'+ffI("ff_m","متراژ")+ffI("ff_p","شماره تماس","tel")+'</div><div class="r2">'+ffI("ff_o","نام مالک")+ffI("ff_r","آدرس")+'</div><button class="go" id="ffsv" data-a="ffsave">'+(id?'ذخیره تغییرات':'ثبت')+'</button></div>';
  if(r){var s=function(i,v){document.getElementById(i).value=v||""};s("ff_d",r.fdt);s("ff_t",r.deliv);s("ff_a",r.area);s("ff_u",r.use);s("ff_m",r.m);s("ff_p",r.phone);s("ff_o",r.owner);s("ff_r",r.addr)}
  window.scrollTo(0,0);
}

function guidePage(){
  var st=["روی یک روز در صفحه اصلی بزنید.","«ثبت یادداشت جدید» را بزنید و پیگیری را بنویسید.","بعد از انجام، تیک کنار آن را بزنید تا از صفحه اصلی کنار برود.","برای بخش‌های دیگر، دکمه «☰ منو» بالای صفحه را بزنید."];
  var g=[
   ["🏠","صفحه اصلی و هفته","هفته از شنبه تا جمعه",["زیر هر روز، عنوان پیگیری‌های انجام‌نشده نوشته می‌شود. با زدن تیک، آن مورد از صفحه اصلی حذف می‌شود.","عدد کنار هر روز تعداد انجام‌نشده‌هاست: آبی یعنی در موعد، قرمز یعنی از تاریخش گذشته.","انگشت را روی یک روز نگه دارید تا رنگ همان روز عوض شود؛ هر بار می‌توانید دوباره تغییرش دهید.","کادر «پیگیری‌های مهم» همه موارد دارای پرچم ⚑ را از همه روزها جمع می‌کند.","اگر پیگیری معوقه دارید، کادر قرمز آن بالا می‌آید؛ با زدنش همه موارد به ترتیب تاریخ دیده می‌شوند.","یادداشت عمومی هفته: کادر را لمس کنید، بنویسید و «ذخیره» یا «انصراف» را بزنید."]],
   ["📝","ثبت یادداشت","پیگیری‌های روزانه",["داخل هر روز، یادداشت‌های ثبت‌شده بالا هستند و «ثبت یادداشت جدید» زیر آن‌هاست.","عنوان و دسته را انتخاب کنید؛ ساعت و شماره تماس اختیاری‌اند.","⚑ پیگیری را مهم می‌کند. ✎ ویرایش و × حذف است."]],
   ["📅","دیده‌بان این ماه","تقویم ماه شمسی",["در هر روز: عدد سبز پیگیری‌های انجام‌شده، آبی انجام‌نشده و قرمز معوقه است.","بالای صفحه تعداد کل، انجام‌شده، انجام‌نشده و معوقه ماه نوشته می‌شود.","جمعه‌ها و تعطیلات رسمی قرمزند. تعطیلات قمری تقریبی‌اند و ممکن است یک یا دو روز با تقویم رسمی فرق کنند."]],
   ["🏷","آگهی‌های من","هر روز، آگهی‌های همان روز",["هر روز را باز کنید؛ آگهی‌های ثبت‌شده به‌صورت جدول بالا هستند و «ثبت آگهی جدید» زیر آن‌هاست.","چند نوع آگهی (رهن، اجاره، فروش) را همزمان تیک بزنید و برای هرکدام مبلغ بنویسید؛ معادل تومان و حروف زیر آن می‌آید و قیمت قرمز نمایش داده می‌شود.","«قابل تبدیل» اسلایدری می‌سازد: با کم یا زیادشدن رهن، اجاره به ازای هر ۱۰۰ میلیون به اندازه نرخ (پیش‌فرض ۳ میلیون) تغییر می‌کند.","امکانات و مشاعاتِ انتخاب‌شده سبز نمایش داده می‌شوند.","تیک «معامله شد» آگهی را قرمز می‌کند تا معلوم باشد فایل دیگر موجود نیست.","«دیده‌بان آگهی‌ها این ماه» تعداد آگهی‌های هر روز ماه را نشان می‌دهد."]],
   ["💰","درآمد","از منو",["ماه سال را انتخاب کنید؛ جمع هر ماه کنار نامش و جمع سال بالای صفحه است.","«ثبت درآمد جدید» را بزنید: نوع (خرید و فروش، اجاره یا مشارکت در ساخت و در صورت نیاز یک‌سر با همکار)، تاریخ قرارداد، تاریخ تسویه و مبلغ."]],
   ["📒","دفترچه تلفن","از منو",["یک دسته را باز کنید و «ثبت تلفن جدید» را بزنید: نام، شماره و تاریخ آخرین تماس.","مخاطبان به‌صورت جدول نمایش داده می‌شوند. انگشت را روی نام نگه دارید تا رنگ ردیف عوض شود."]],
   ["🔎","فایل‌یابی","از منو",["ماه را انتخاب کنید و «ثبت فایل‌یابی» را بزنید: تاریخ فایل‌یابی و تحویل، منطقه، کاربری، متراژ، شماره، نام مالک و آدرس.","تعداد فایل‌های هر ماه و کل سال نمایش داده می‌شود."]],
   ["🔍","جستجو","از منو یا تنظیمات",["نام، شماره تماس یا بخشی از آدرس را بنویسید؛ یادداشت‌ها، آگهی‌ها، دفترچه تلفن و فایل‌یابی همه زیر هم نشان داده می‌شوند. با زدن هر مورد به صفحه‌اش می‌روید."]],
   ["💾","پشتیبان‌گیری","از منو",["«ذخیره اطلاعات» یک فایل از همه اطلاعات می‌سازد؛ «بارگذاری اطلاعات» آن را برمی‌گرداند و اطلاعات فعلی را جایگزین می‌کند.","هر چند وقت یک‌بار پشتیبان بگیرید. اطلاعات فقط روی همین دستگاه ذخیره است و پاک‌شدن داده‌های مرورگر آن را از بین می‌برد."]],
   ["🗺","نقشه","از صفحه اصلی",["شهر مورد نظر را انتخاب یا بنویسید و «نمایش نقشه» را بزنید تا نقشه همان شهر در مرورگر باز شود؛ با زوم‌کردن، نام خیابان‌ها و کوچه‌ها دیده می‌شود."]],["💸","خرج‌کرد","کنار درآمد",["در «درآمد و خرج‌کرد» برگه «خرج‌کرد» را بزنید، ماه را باز کنید و «ثبت خرج‌کرد جدید» را بزنید: مبلغ، تاریخ (اختیاری) و دسته‌ها (خرید فروشگاهی، پوشاک، پزشکی، اجاره، تعمیرات، بدهی، قسط، وام، چک، سایر).","مبلغ درآمد سبز و مبلغ خرج‌کرد نارنجی است و جمع هر ماه بالای همان ماه نوشته می‌شود."]],["↕","جابه‌جایی و ویرایش","با نگه‌داشتن انگشت",["در دفترچه تلفن انگشت را روی هر دفترچه نگه دارید تا نامش را ویرایش کنید یا آن را بالا و پایین ببرید. تا ۷ دفترچه جدید هم می‌توانید بسازید.","در یادداشت‌های هر روز هم انگشت را روی یک یادداشت نگه دارید تا بالا یا پایین برود."]],["⚙","تنظیمات","چرخ‌دنده بالای صفحه",["تم رنگی و اندازه فونت را انتخاب کنید؛ پیش از ذخیره، پنجره تأیید می‌آید و می‌توانید لغو کنید.","هر کجا تاریخ لازم است، روی کادر بزنید تا تقویم کوچک باز شود."]]
  ];
  cur=null;view="guide";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>راهنمای اپلیکیشن</h1><div class="gh"><div class="sh" style="color:#fff">شروع سریع با <b>مشاور پلاس</b></div>'+st.map(function(x,i){return'<div class="gs"><span class="gn">'+fd(i+1)+'</span><span>'+x+'</span></div>'}).join("")+'</div>'+
  g.map(function(x){return'<details class="gc"><summary><span class="gi">'+x[0]+'</span><span class="gt"><b>'+x[1]+'</b><small>'+x[2]+'</small></span></summary><ol>'+x[3].map(function(l){return'<li>'+l+'</li>'}).join("")+'</ol></details>'}).join("");
}

app.addEventListener("click",function(e){
  var b=e.target.closest("[data-a]");if(!b||lpFired)return;var a=b.dataset.a;
  if(a==="newnote")noteForm(cur);
  else if(a==="newad"){af=newAf();adId=null;adForm()}
  else if(a==="newinc")incForm(im);
  else if(a==="newpb")pbForm(pbk);
  else if(a==="newff")ffForm(fm);
  else if(a==="formback"){var w=b.dataset.w;if(w==="inc")incMonth(im);else if(w==="exp")expMonth(im);else if(w==="pb")pbCat(pbk);else ffMonth(fm)}
  else if(a==="wnok"){var t=document.getElementById("wn");store.wn=store.wn||{};store.wn[iso(ws)]=t.value;save();t.readOnly=true;document.getElementById("wnb").style.display="none"}
  else if(a==="wncancel"){var t2=document.getElementById("wn");t2.value=wnOrig;t2.readOnly=true;document.getElementById("wnb").style.display="none"}
});
document.getElementById("hd").addEventListener("click",function(e){
  var b=e.target.closest("[data-h]");if(!b)return;var h=b.dataset.h;
  if(h==="home")week();else if(h==="settings"){settings();window.scrollTo(0,0)}else if(h==="menu"){menu();window.scrollTo(0,0)}
});
function S(k,d){var s=store.set||{};return s[k]===undefined?d:s[k]}
function DT(d,o){var s=store.set||{},a=[];if(s.shams!==false||!s.greg)a.push(L(d,o));if(s.greg){try{a.push(d.toLocaleDateString("fa-IR-u-ca-gregory",o))}catch(e){}}return a.join(" - ")}
var APPURL="https://claude.ai/artifact/As4ngt3PWZt9s5mVJ38HTZ",APPTXT="مشاور پلاس، دستیار و همراه همیشگی مشاورین املاک";
function dlSave(name,data,m,okTxt){
  var c;try{c=window.claude&&window.claude.use?window.claude.use("downloads"):Promise.resolve(null)}catch(e){c=Promise.resolve(null)}
  c.then(function(d){
    if(!d){m.textContent="ذخیره فایل در این نمایش ممکن نیست. در چت به من بگویید «ساعت … آلارم بگذار» تا در ساعت گوشی تنظیم کنم.";return}
    d.save({filename:name,data:data}).then(function(){m.textContent=okTxt}).catch(function(e){var cd=e&&e.code;m.textContent=cd==="declined"?"ذخیره لغو شد.":cd==="host_unavailable"?"این برنامه امکان ذخیره فایل ندارد؛ صفحه را در مرورگر باز کنید.":"ذخیره انجام نشد."});
  }).catch(function(){m.textContent="ذخیره انجام نشد."});
}

/* ---------- reminders / notifications ---------- */
var due=[],nal=false;
function icsEsc(t){return String(t||"").replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;")}
function icsT(z){return z.getFullYear()+pad2(z.getMonth()+1)+pad2(z.getDate())+"T"+pad2(z.getHours())+pad2(z.getMinutes())+"00"}
function buildICS(list){
  var o=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Moshaver Plus//FA","CALSCALE:GREGORIAN"],u=new Date(),st=u.getUTCFullYear()+pad2(u.getUTCMonth()+1)+pad2(u.getUTCDate())+"T"+pad2(u.getUTCHours())+pad2(u.getUTCMinutes())+pad2(u.getUTCSeconds())+"Z";
  list.forEach(function(x){var p=P(x.d),t=x.n.time.split(":");p.setHours(+t[0],+t[1],0,0);var e=new Date(p.getTime()+30*60000);
    o.push("BEGIN:VEVENT","UID:"+x.n.id+"@moshaver-plus","DTSTAMP:"+st,"DTSTART:"+icsT(p),"DTEND:"+icsT(e),"SUMMARY:"+icsEsc(x.n.text),"DESCRIPTION:"+icsEsc([x.n.note,x.n.phone].filter(Boolean).join(" - ")),"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+icsEsc(x.n.text),"TRIGGER:-PT"+(x.n.rem||0)+"M","END:VALARM","END:VEVENT")});
  o.push("END:VCALENDAR");return o.join("\r\n");
}
function icsList(from,only){var out=[];Object.keys(store.notes).sort().forEach(function(d){if(only&&d!==only)return;if(from&&d<from)return;notes(d).forEach(function(n){if(n.al&&n.time&&!n.done)out.push({d:d,n:n})})});return out}
function icsSave(list,m){if(!list.length){m.textContent="یادداشتی با «یادآور فعال» و ساعت پیدا نشد.";return}dlSave("moshaver-plus-reminders.ics",buildICS(list),m,"فایل ذخیره شد. آن را باز کنید و «افزودن به تقویم» را بزنید تا خود گوشی در ساعت تعیین‌شده یادآور بدهد.")}
function fireAt(n,d){var p=P(d),t=n.time.split(":");p.setHours(+t[0],+t[1],0,0);return p.getTime()-(n.rem||0)*60000}
function ring(){try{navigator.vibrate&&navigator.vibrate([300,150,300])}catch(e){}try{var c=new (window.AudioContext||window.webkitAudioContext)();[0,.35].forEach(function(t){var o=c.createOscillator(),g=c.createGain();o.frequency.value=880;o.connect(g);g.connect(c.destination);g.gain.value=.2;o.start(c.currentTime+t);o.stop(c.currentTime+t+.2)})}catch(e){}}
function showDue(){var r=document.getElementById("rm");if(!r)return;r.innerHTML=due.map(function(x){return'<div class="rb" data-id="'+x.id+'" data-d="'+x.d+'"><div class="ti">🔔 '+esc(x.text)+'</div><div class="meta">ساعت '+fd(x.time)+'</div><div class="row" style="margin-top:6px"><button class="chip" data-r="done">انجام شد</button><button class="chip" data-r="snz">۱۰ دقیقه بعد</button><button class="chip" data-r="x">بستن</button></div></div>'}).join("")}
function checkRem(){
  if(!S("notif",false))return;
  var now=Date.now(),ch=false;
  Object.keys(store.notes).forEach(function(d){notes(d).forEach(function(n){
    if(n.done||!n.al||!n.time||n.fired)return;var f=n.snz||fireAt(n,d);if(now<f)return;n.fired=true;ch=true;
    if(now-f<172800000){due.push({id:n.id,d:d,text:n.text,time:n.time});try{if(window.Notification&&Notification.permission==="granted")new Notification("یادآوری: "+n.text)}catch(e){}}
  })});
  if(ch){save();showDue();if(due.length)ring()}
}

/* ---------- notes: form, detail page ---------- */
function open(k){
  cur=k;editId=null;bar.style.display="none";var d=P(k),nb=newBtn("newnote","ثبت یادداشت جدید"),tp=S("newTop",false);
  app.innerHTML='<div class="top"><button class="back" data-a="back">🏠 صفحه اصلی</button>'+(from==="month"?'<button class="back" data-a="month">📅 دیده‌بان این ماه</button>':'')+'<span class="sp"></span><button class="ar" data-a="dprev" aria-label="روز قبل">›</button><button class="ar" data-a="dnext" aria-label="روز بعد">‹</button></div>'+
  '<h1'+(isRed(d,k)?' style="color:var(--warn)"':'')+'>'+L(d,{weekday:"long"})+(isHol(k)?' (تعطیل)':'')+'</h1><p class="sub">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</p>'+(tp?nb:'')+'<div class="list" id="list"></div>'+(tp?'':nb)+'<div id="icbox"></div>';
  list();icBox();window.scrollTo(0,0);
}
function icBox(){var e=document.getElementById("icbox");if(!e)return;e.innerHTML=icsList(null,cur).length?'<button class="chip" data-a="icsday" style="margin-top:6px">📲 افزودن یادآور‌های این روز به تقویم گوشی</button><div class="mu" id="icm"></div>':''}
function noteForm(k,id){
  cur=k;editId=id||null;bar.style.display="none";var d=P(k),n=id?notes(k).filter(function(x){return x.id===id})[0]:null;
  cat=n?n.cat:0;imp=n?!!n.imp:false;nal=n?!!n.al:false;
  app.innerHTML=topBar('<button class="back" data-a="cancel">‹ بازگشت به یادداشت‌ها</button>')+'<h1>'+(id?'ویرایش یادداشت':'ثبت یادداشت جدید')+'</h1><p class="sub">'+DT(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</p>'+
  '<div class="add"><input id="title" placeholder="عنوان، مثلاً بازدید ملک آقای رضایی" maxlength="120" autocomplete="off"><div class="chips" id="cats"></div><div class="row"><label class="lb">ساعت (اختیاری)<input id="time" type="time"></label><label class="lb">شماره تماس (اختیاری)<input id="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="off"></label></div>'+
  '<div class="chips"><button type="button" class="chip ck" data-a="nal" aria-pressed="'+nal+'">🔔 فعال کردن یادآور</button></div><div id="alr" style="display:'+(nal?'block':'none')+'"><label class="lb">زمان یادآور<select id="nrem"><option value="0">همان ساعت</option><option value="10">۱۰ دقیقه قبل</option><option value="30">۳۰ دقیقه قبل</option><option value="60">۱ ساعت قبل</option><option value="1440">۱ روز قبل</option></select></label><p class="mu">برای یادآور داخل برنامه، «یادآور‌ها» را در تنظیمات روشن کنید. برای یادآور خود گوشی، بعد از ثبت از دکمه «افزودن به تقویم گوشی» در صفحه همان روز استفاده کنید.</p></div><p class="mu" id="nerr" style="color:var(--warn);margin:0"></p>'+
  '<textarea id="note" placeholder="توضیح (اختیاری)" rows="2"></textarea><button class="go" id="sv" data-a="save">'+(id?'ذخیره تغییرات':'ثبت یادداشت')+'</button></div>';
  if(n){document.getElementById("title").value=n.text;document.getElementById("time").value=n.time||"";document.getElementById("phone").value=n.phone||"";document.getElementById("note").value=n.note||"";document.getElementById("nrem").value=String(n.rem||0)}
  chips();window.scrollTo(0,0);document.getElementById("title").focus();
}
function saveNote(){
  var ti=document.getElementById("title"),t=ti.value.trim();if(!t){ti.focus();return}
  var tm=document.getElementById("time").value,nt=document.getElementById("note").value.trim(),ph=document.getElementById("phone").value.trim(),rm2=+document.getElementById("nrem").value||0;
  if(nal&&!tm){document.getElementById("nerr").textContent="برای یادآور، ساعت را انتخاب کنید.";document.getElementById("time").focus();return}
  if(editId){notes(cur).forEach(function(n){if(n.id===editId){n.text=t;n.cat=cat;n.time=tm;n.note=nt;n.imp=imp;n.phone=ph;n.al=nal;n.rem=rm2;n.fired=false;delete n.snz}});editId=null}
  else(store.notes[cur]=store.notes[cur]||[]).push({id:Date.now(),text:t,cat:cat,time:tm,note:nt,phone:ph,done:false,imp:imp,al:nal,rem:rm2});
  if(nal&&S("notif",false)&&window.Notification&&Notification.permission==="default"){try{Notification.requestPermission()}catch(e){}}
  save();imp=false;open(cur);
}
function noteView(k,id){
  var n=notes(k).filter(function(x){return x.id===id})[0];if(!n){open(k);return}
  cur=k;bar.style.display="none";var d=P(k),rows=[];
  function row(l,v){if(v)rows.push('<tr><th>'+l+'</th><td>'+v+'</td></tr>')}
  row("روز",DT(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"}));row("دسته",CATS[n.cat]);row("ساعت",n.time?fd(n.time):"");row("شماره تماس",n.phone?'<span dir="ltr">'+esc(n.phone)+'</span>':"");
  row("یادآور",n.al?'فعال، '+(n.rem?fd(n.rem)+' دقیقه قبل':'همان ساعت'):"");row("توضیح",n.note?esc(n.note):"");
  app.innerHTML=topBar('<button class="back" data-a="nback" data-d="'+k+'">‹ یادداشت‌های این روز</button>')+'<h1>'+(n.imp?'⚑ ':'')+esc(n.text)+'</h1><div class="adw'+(n.done?' sold':'')+'" style="margin-top:8px"><div class="adh"><input type="checkbox" data-a="ndone" data-d="'+k+'" data-i="'+id+'" aria-label="انجام شد"'+(n.done?' checked':'')+'><span class="'+(n.done?'sd':'mu')+'">'+(n.done?'این پیگیری انجام شده است':'تیک بزنید اگر انجام شد')+'</span></div><table class="tb adt">'+rows.join("")+'</table></div><div class="row" style="margin-top:10px"><button class="go" data-a="nedit" data-d="'+k+'" data-i="'+id+'">ویرایش</button><button class="chip" data-a="ndel" data-d="'+k+'" data-i="'+id+'">حذف</button></div>';
  window.scrollTo(0,0);
}

/* ---------- ads: new-button position ---------- */
function adOpen(k){
  adCur=k;view="ads";cur=null;adId=null;bar.style.display="none";var d=P(k),nb=newBtn("newad","ثبت آگهی جدید"),tp=S("newTop",false);
  app.innerHTML=topBar('<button class="back" data-a="ads">🏷 آگهی‌ها</button>'+(adFrom==="month"?'<button class="back" data-a="admonth2">📅 دیده‌بان آگهی‌ها این ماه</button>':'')+'<span class="sp"></span><button class="ar" data-a="adprev" aria-label="روز قبل">›</button><button class="ar" data-a="adnext" aria-label="روز بعد">‹</button>')+
  '<h1'+(isRed(d,k)?' style="color:var(--warn)"':'')+'>'+L(d,{weekday:"long"})+(isHol(k)?' (تعطیل)':'')+'</h1><p class="sub">'+DT(d,{day:"numeric",month:"long",year:"numeric"})+'</p>'+(tp?nb:'')+'<div class="list" id="adlist"></div>'+(tp?'':nb);
  adList();window.scrollTo(0,0);
}

/* ---------- settings ---------- */
function swr(k,lb,def,desc){var on=S(k,def);return'<div class="swr"><div><div class="sl">'+lb+'</div>'+(desc?'<div class="mu">'+desc+'</div>':'')+'</div><button class="tgl'+(on?' on':'')+'" data-a="setopt" data-k="'+k+'" data-v="'+(on?0:1)+'" aria-pressed="'+on+'" aria-label="'+lb+'"><i></i></button></div>'}
function settings(){
  cur=null;bar.style.display="none";view="settings";
  var th=[["auto","پیش‌فرض","#0B7A6B"],["white","سفید","#FFFFFF"],["black","مشکی","#0A0A0A"],["gray","طوسی","#C9CDD2"],["quince","زرد","#F2D96B"],["rose","صورتی مات","#D8A9B4"],["violet","بنفش مات","#B5A8D6"],["blue","آبی","#7FB0E6"]],fs=[["کوچک",14],["معمولی",16],["بزرگ",19],["خیلی بزرگ",22]],t=store.theme||"auto",z=store.fz||16,tp=S("newTop",false);
  app.innerHTML=topBar()+'<h1>تنظیمات</h1><p class="sub">هر تغییر پیش از ذخیره از شما تأیید می‌گیرد.</p>'+
  '<div class="box2"><div class="sh">پوسته</div><div class="sw">'+th.map(function(x){return'<button class="swb" data-a="theme" data-t="'+x[0]+'" aria-pressed="'+(x[0]===t)+'"><span class="dot" style="background:'+x[2]+'"></span>'+x[1]+'</button>'}).join("")+'</div></div>'+
  '<div class="box2"><div class="sh">اندازه فونت</div><div class="chips">'+fs.map(function(x){return'<button class="chip" data-a="fz" data-f="'+x[1]+'" aria-pressed="'+(x[1]===z)+'">'+x[0]+'</button>'}).join("")+'</div><p class="mu">نمونه متن: '+APPTXT+'</p></div>'+
  '<div class="box2"><div class="sh">رنگ روزها</div><p class="mu">در صفحه اصلی، انگشت را روی هر روز نگه دارید تا رنگ همان روز عوض شود.</p><button class="go" data-a="resetdays">حذف رنگ همه روزها</button></div>'+
  '<div class="box2"><div class="sh">نمایش</div>'+swr("shams","نمایش تاریخ شمسی",true)+swr("greg","نمایش تاریخ میلادی",false)+swr("details","نمایش جزئیات یادداشت‌ها در صفحه اصلی",true,"عنوان یادداشت‌ها زیر هر روز")+swr("hol","نمایش تعطیلات",true)+swr("wnote","یادداشت هفتگی در صفحه اصلی",true)+
  '<div class="swr" style="display:block"><div class="sl">جای دکمه «ثبت یادداشت/آگهی جدید»</div><div class="chips" style="margin-top:6px"><button class="chip" data-a="setopt" data-k="newTop" data-v="1" aria-pressed="'+tp+'">بالای صفحه</button><button class="chip" data-a="setopt" data-k="newTop" data-v="0" aria-pressed="'+!tp+'">پایین صفحه</button></div></div></div>'+
  '<div class="box2"><div class="sh">یادآور‌ها</div>'+swr("notif","فعال‌سازی یادآور",false,"یادآور داخل برنامه در ساعت یادداشت‌هایی که یادآورشان روشن است (وقتی برنامه باز است)")+'<p class="mu">برای یادآور خود گوشی، حتی وقتی برنامه بسته است، یادداشت‌های دارای یادآور را به تقویم گوشی بفرستید:</p><button class="go" data-a="icsall">افزودن همه یادآور‌های پیش‌رو به تقویم گوشی</button><div class="mu" id="icm" style="margin-top:6px"></div><details class="gd"><summary>یادآور چطور کار می‌کند؟</summary><p class="mu">یادآور دو حالت دارد. ۱) داخل برنامه: وقتی «مشاور پلاس» باز است، در ساعت یادداشت پیام و صدا می‌دهد. ۲) روی گوشی: بعد از ثبت یادداشتِ دارای یادآور، «افزودن به تقویم گوشی» را بزنید و فایل را در تقویم گوشی باز کنید. از آن به بعد خود گوشی در ساعت مقرر، حتی وقتی برنامه بسته است یا گوشی در جیب شماست، با صدای تقویم یادآوری می‌کند. دلیل این دو حالت: صفحه‌ای که داخل مرورگر باز می‌شود، بعد از بسته‌شدن اجازه ندارد خودش صدا بدهد.</p></details></div>'+
  '<div class="box2"><div class="sh">امنیت دستیار</div><p class="mu">قفل ورود با نام کاربری و رمز، و باز شدن با اثر انگشت یا چهره.</p><button class="go" data-a="sec">ورود به تنظیمات امنیت</button></div>'+
  '<div class="box2"><div class="sh">اشتراک‌گذاری و معرفی به دیگران</div><p class="mu">مشاور پلاس را به همکاران خود معرفی کنید. هر نفر اطلاعات جداگانه و خصوصی خودش را دارد. برای باز شدن لینک توسط دیگران، ابتدا از گزینه «اشتراک‌گذاری» خود Claude این صفحه را عمومی/قابل‌اشتراک کنید.</p><div class="row"><button class="go" data-a="share">اشتراک‌گذاری</button><button class="chip" data-a="copylink">کپی لینک</button></div><textarea id="shbox" rows="3" readonly style="display:none;margin-top:8px" dir="ltr"></textarea><div class="mu" id="shm" style="margin-top:6px"></div></div>';
}

/* ---------- security ---------- */
function sha(s){try{return crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)).then(function(h){return Array.prototype.map.call(new Uint8Array(h),function(x){return("0"+x.toString(16)).slice(-2)}).join("")})}catch(e){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return Promise.resolve("d"+h)}}
function b64(buf){var s="";new Uint8Array(buf).forEach(function(x){s+=String.fromCharCode(x)});return btoa(s)}
function unb64(t){var s=atob(t),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function bioEnroll(){
  if(!(window.PublicKeyCredential&&navigator.credentials&&navigator.credentials.create))return Promise.reject(new Error("unsupported"));
  return navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:"Moshaver Plus"},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:"moshaver",displayName:"Moshaver Plus"},pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required"},timeout:60000}}).then(function(c){return b64(c.rawId)});
}
function bioAuth(cid){
  if(!(navigator.credentials&&navigator.credentials.get))return Promise.reject(new Error("unsupported"));
  return navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:"public-key",id:unb64(cid)}],userVerification:"required",timeout:60000}});
}
function secPage(){
  cur=null;view="sec";bar.style.display="none";var sc=store.sec||{},on=!!sc.on,bio=sc.bio||{};
  app.innerHTML=topBar('<button class="back" data-a="settings2">‹ تنظیمات</button>')+'<h1>امنیت دستیار</h1>'+
  '<div class="box2"><div class="sh">قفل ورود با نام کاربری و رمز عبور</div>'+(on?'<p class="mu">قفل فعال است. نام کاربری: <b>'+esc(sc.u)+'</b></p><label class="lb">رمز عبور فعلی<input id="sp0" type="password" autocomplete="off"></label><button class="go" data-a="secoff" style="margin-top:8px">غیرفعال کردن قفل</button>':'<label class="lb">نام کاربری<input id="su" autocomplete="off"></label><label class="lb">رمز عبور<input id="sp1" type="password" autocomplete="off"></label><label class="lb">تکرار رمز عبور<input id="sp2" type="password" autocomplete="off"></label><button class="go" data-a="secon" style="margin-top:8px">فعال‌سازی و ذخیره</button>')+
  '<div class="mu" id="secm" style="margin-top:6px"></div><p class="secwarn">نکته مهم: در صورت فراموشی رمز عبور، امکان بازیابی رمز وجود نخواهد داشت.</p><p class="mu">نام کاربری و رمز دست‌کم ۴ نویسه و هر ترکیبی (حرف، عدد یا نماد) باشد. با فعال‌بودن قفل، هر بار برنامه از اول باز شود ورود خواسته می‌شود. این قفل روی همین دستگاه کار می‌کند و جایگزین رمزگذاری کامل اطلاعات نیست.</p></div>'+
  '<div class="box2"><div class="sh">باز شدن با ویژگی‌های گوشی</div>'+(on?'<div class="swr"><div><div class="sl">باز شدن با اثر انگشت</div></div><button class="tgl'+(bio.f?' on':'')+'" data-a="bio" data-k="f" aria-pressed="'+!!bio.f+'" aria-label="اثر انگشت"><i></i></button></div><div class="swr"><div><div class="sl">باز شدن با چهره</div></div><button class="tgl'+(bio.c?' on':'')+'" data-a="bio" data-k="c" aria-pressed="'+!!bio.c+'" aria-label="چهره"><i></i></button></div><p class="mu">از همان اثر انگشت یا چهره‌ای استفاده می‌شود که روی خود گوشی فعال کرده‌اید. اگر این نمایش اجازه دسترسی به آن را ندهد، فعال نمی‌شود و ورود با رمز باقی می‌ماند.</p><div class="mu" id="biom"></div>':'<p class="mu">ابتدا قفل ورود را فعال کنید.</p>')+'</div>';
}
function secOn(){
  var u=document.getElementById("su").value,p1=document.getElementById("sp1").value,p2=document.getElementById("sp2").value,m=document.getElementById("secm");
  if(u.length<4||p1.length<4){m.style.color="var(--warn)";m.textContent="نام کاربری و رمز عبور باید دست‌کم ۴ نویسه باشند.";return}
  if(p1!==p2){m.style.color="var(--warn)";m.textContent="رمز عبور و تکرار آن یکسان نیست.";return}
  var salt=String(Date.now())+Math.random();
  sha(salt+p1).then(function(h){store.sec={on:true,u:u,s:salt,h:h};save();secPage();document.getElementById("secm").style.color="var(--acc)";document.getElementById("secm").textContent="قفل فعال و ذخیره شد ✓"});
}
function secOff(){
  var sc=store.sec,m=document.getElementById("secm");
  sha(sc.s+document.getElementById("sp0").value).then(function(h){if(h===sc.h){delete store.sec;save();secPage()}else{m.style.color="var(--warn)";m.textContent="رمز عبور درست نیست."}});
}
function bioToggle(k,b){
  var sc=store.sec,m=document.getElementById("biom");sc.bio=sc.bio||{};
  if(sc.bio[k]){sc.bio[k]=false;if(!sc.bio.f&&!sc.bio.c)delete sc.cid;save();secPage();return}
  var go=function(){sc.bio[k]=true;save();secPage()};
  if(sc.cid){go();return}
  bioEnroll().then(function(id){sc.cid=id;go()}).catch(function(){m.style.color="var(--warn)";m.textContent="فعال‌سازی در این نمایش ممکن نشد. ممکن است این محیط اجازه استفاده از اثر انگشت یا چهره را ندهد؛ ورود با رمز عبور فعال می‌ماند."});
}
function showLock(){
  var sc=store.sec;if(!sc||!sc.on)return;
  var o=document.createElement("div"),bio=sc.bio&&(sc.bio.f||sc.bio.c)&&sc.cid;o.id="lk";o.className="lock";
  o.innerHTML='<div class="lkb"><div class="lgt" style="text-align:center">مشاور<b>پلاس</b></div><div class="lge" style="text-align:center">MOSHAVER PLUS</div><label class="lb">نام کاربری<input id="lu" autocomplete="off"></label><label class="lb">رمز عبور<input id="lp" type="password" autocomplete="off"></label><div class="mu" id="lm" style="color:var(--warn)"></div><button class="go" data-l="in">ورود</button>'+(bio?(sc.bio.f?'<button class="chip" data-l="bio">باز کردن با اثر انگشت</button>':'')+(sc.bio.c?'<button class="chip" data-l="bio">باز کردن با چهره</button>':''):'')+'</div>';
  function tryIn(){sha(sc.s+document.getElementById("lp").value).then(function(h){if(document.getElementById("lu").value===sc.u&&h===sc.h)document.body.removeChild(o);else document.getElementById("lm").textContent="نام کاربری یا رمز عبور درست نیست."})}
  o.addEventListener("click",function(e){var b=e.target.closest("[data-l]");if(!b)return;if(b.dataset.l==="in")tryIn();else bioAuth(sc.cid).then(function(){document.body.removeChild(o)}).catch(function(){document.getElementById("lm").textContent="تأیید با گوشی انجام نشد. با رمز عبور وارد شوید."})});
  o.addEventListener("keydown",function(e){if(e.key==="Enter")tryIn()});
  document.body.appendChild(o);
}

/* ---------- guide ---------- */
function guidePage(){
  var st=["روی یک روز در صفحه اصلی بزنید.","«ثبت یادداشت جدید» را بزنید و پیگیری را بنویسید.","بعد از انجام، تیک کنار آن را بزنید تا از صفحه اصلی کنار برود.","برای بخش‌های دیگر، دکمه «☰ منو» بالای صفحه را بزنید."];
  var g=[
   ["🏠","صفحه اصلی و هفته","هفته از شنبه تا جمعه",["زیر هر روز، عنوان پیگیری‌های انجام‌نشده نوشته می‌شود. با زدن تیک، آن مورد از صفحه اصلی حذف می‌شود.","عدد کنار هر روز تعداد انجام‌نشده‌هاست: آبی یعنی در موعد، قرمز یعنی از تاریخش گذشته.","انگشت را روی یک روز نگه دارید تا رنگ همان روز عوض شود؛ هر بار می‌توانید دوباره تغییرش دهید.","کادر «پیگیری‌های مهم» همه موارد دارای پرچم ⚑ را از همه روزها جمع می‌کند.","اگر پیگیری معوقه دارید، کادر قرمز آن بالا می‌آید؛ با زدنش همه موارد به ترتیب تاریخ دیده می‌شوند.","یادداشت عمومی هفته: کادر را لمس کنید، بنویسید و «ذخیره» یا «انصراف» را بزنید."]],
   ["📝","یادداشت‌ها","پیگیری‌های روزانه",["داخل هر روز، یادداشت‌ها بالا هستند و «ثبت یادداشت جدید» زیر آن‌هاست (جایش را در تنظیمات می‌توانید به بالا ببرید).","روی هر یادداشت بزنید تا صفحه جداگانه‌اش با همه جزئیات باز شود؛ ویرایش، حذف و تیک انجام از همان‌جا هم ممکن است.","عنوان و دسته را انتخاب کنید؛ ساعت و شماره تماس اختیاری‌اند. ⚑ پیگیری را مهم می‌کند.","«فعال کردن یادآور» با ساعت، یادآوری می‌سازد. برای یادآور خود گوشی، دکمه «افزودن به تقویم گوشی» را در همان روز بزنید و فایل را در تقویم باز کنید."]],
   ["📅","دیده‌بان این ماه","تقویم ماه شمسی",["در هر روز: عدد سبز پیگیری‌های انجام‌شده، آبی انجام‌نشده و قرمز معوقه است.","بالای صفحه تعداد کل، انجام‌شده، انجام‌نشده و معوقه ماه نوشته می‌شود.","جمعه‌ها و تعطیلات رسمی قرمزند (در تنظیمات قابل خاموش‌کردن). تعطیلات قمری تقریبی‌اند و ممکن است یک یا دو روز با تقویم رسمی فرق کنند."]],
   ["🏷","آگهی‌های من","هر روز، آگهی‌های همان روز",["آگهی‌های ثبت‌شده به‌صورت جدول نمایش داده می‌شوند و «ثبت آگهی جدید» کنار آن‌هاست.","چند نوع آگهی (رهن، اجاره، فروش) را همزمان تیک بزنید و برای هرکدام مبلغ بنویسید؛ معادل تومان و حروف زیر آن می‌آید و قیمت قرمز نمایش داده می‌شود.","«قابل تبدیل» اسلایدری می‌سازد: با کم یا زیادشدن رهن، اجاره به ازای هر ۱۰۰ میلیون به اندازه نرخ (پیش‌فرض ۳ میلیون) تغییر می‌کند.","امکانات و مشاعاتِ انتخاب‌شده سبز نمایش داده می‌شوند.","تیک «معامله شد» آگهی را قرمز می‌کند تا معلوم باشد فایل دیگر موجود نیست.","«دیده‌بان آگهی‌ها این ماه» تعداد آگهی‌های هر روز ماه را نشان می‌دهد."]],
   ["💰","درآمد","از منو",["ماه سال را انتخاب کنید؛ جمع هر ماه کنار نامش و جمع سال بالای صفحه است.","«ثبت درآمد جدید» را بزنید: نوع (خرید و فروش، اجاره یا مشارکت در ساخت و در صورت نیاز یک‌سر با همکار)، تاریخ قرارداد، تاریخ تسویه و مبلغ."]],
   ["📒","دفترچه تلفن","از منو",["یک دسته را باز کنید و «ثبت تلفن جدید» را بزنید: نام، شماره و تاریخ آخرین تماس.","مخاطبان به‌صورت جدول نمایش داده می‌شوند. انگشت را روی نام نگه دارید تا رنگ ردیف عوض شود."]],
   ["🔎","فایل‌یابی","از منو",["ماه را انتخاب کنید و «ثبت فایل‌یابی» را بزنید: تاریخ فایل‌یابی و تحویل، منطقه، کاربری، متراژ، شماره، نام مالک و آدرس.","تعداد فایل‌های هر ماه و کل سال نمایش داده می‌شود."]],
   ["🔍","جستجو","از منو",["نام، شماره تماس یا بخشی از آدرس را بنویسید؛ یادداشت‌ها، آگهی‌ها، دفترچه تلفن و فایل‌یابی همه زیر هم نشان داده می‌شوند. با زدن هر مورد به صفحه‌اش می‌روید."]],
   ["💾","پشتیبان‌گیری","از منو",["«ذخیره اطلاعات» یک فایل از همه اطلاعات می‌سازد؛ «بارگذاری اطلاعات» آن را برمی‌گرداند و اطلاعات فعلی را جایگزین می‌کند.","هر چند وقت یک‌بار پشتیبان بگیرید. اطلاعات فقط روی همین دستگاه ذخیره است و پاک‌شدن داده‌های مرورگر آن را از بین می‌برد."]],
   ["🗺","نقشه","از صفحه اصلی",["شهر مورد نظر را انتخاب یا بنویسید و «نمایش نقشه» را بزنید تا نقشه همان شهر در مرورگر باز شود؛ با زوم‌کردن، نام خیابان‌ها و کوچه‌ها دیده می‌شود."]],["💸","خرج‌کرد","کنار درآمد",["در «درآمد و خرج‌کرد» برگه «خرج‌کرد» را بزنید، ماه را باز کنید و «ثبت خرج‌کرد جدید» را بزنید: مبلغ، تاریخ (اختیاری) و دسته‌ها (خرید فروشگاهی، پوشاک، پزشکی، اجاره، تعمیرات، بدهی، قسط، وام، چک، سایر).","مبلغ درآمد سبز و مبلغ خرج‌کرد نارنجی است و جمع هر ماه بالای همان ماه نوشته می‌شود."]],["↕","جابه‌جایی و ویرایش","با نگه‌داشتن انگشت",["در دفترچه تلفن انگشت را روی هر دفترچه نگه دارید تا نامش را ویرایش کنید یا آن را بالا و پایین ببرید. تا ۷ دفترچه جدید هم می‌توانید بسازید.","در یادداشت‌های هر روز هم انگشت را روی یک یادداشت نگه دارید تا بالا یا پایین برود."]],["⚙","تنظیمات","چرخ‌دنده بالای صفحه",["پوسته، اندازه فونت، نمایش تاریخ شمسی یا میلادی، تعطیلات، جزئیات یادداشت‌ها و یادداشت هفتگی را تنظیم کنید. هر تغییر با پنجره «ذخیره یا لغو» تأیید می‌شود.","امنیت دستیار: قفل ورود با نام کاربری و رمز (دست‌کم ۴ نویسه). رمز فراموش‌شده قابل بازیابی نیست.","اشتراک‌گذاری و معرفی برنامه به دیگران هم در تنظیمات است."]]
  ];
  cur=null;view="guide";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>راهنمای اپلیکیشن</h1><div class="gh"><div class="sh" style="color:#fff">شروع سریع با <b>مشاور پلاس</b></div>'+st.map(function(x,i){return'<div class="gs"><span class="gn">'+fd(i+1)+'</span><span>'+x+'</span></div>'}).join("")+'</div>'+
  g.map(function(x){return'<details class="gc"><summary><span class="gi">'+x[0]+'</span><span class="gt"><b>'+x[1]+'</b><small>'+x[2]+'</small></span></summary><ol>'+x[3].map(function(l){return'<li>'+l+'</li>'}).join("")+'</ol></details>'}).join("");
}

/* ---------- handlers ---------- */
app.addEventListener("click",function(e){
  var b=e.target.closest("[data-a]");if(!b||lpFired)return;var a=b.dataset.a;
  if(a==="nview"){var el=b.closest("[data-id]");if(el)noteView(b.dataset.d||el.dataset.d||cur,+el.dataset.id)}
  else if(a==="nback")open(b.dataset.d);
  else if(a==="ndone"){var k=b.dataset.d,i=+b.dataset.i;notes(k).forEach(function(n){if(n.id===i)n.done=b.checked});save();noteView(k,i)}
  else if(a==="nedit")noteForm(b.dataset.d,+b.dataset.i);
  else if(a==="ndel"){var k2=b.dataset.d,i2=+b.dataset.i;modal("این یادداشت حذف شود؟",function(){store.notes[k2]=notes(k2).filter(function(n){return n.id!==i2});if(!store.notes[k2].length)delete store.notes[k2];save();open(k2)},function(){},"بله، حذف شود")}
  else if(a==="nal"){nal=!nal;b.setAttribute("aria-pressed",nal);document.getElementById("alr").style.display=nal?"block":"none"}
  else if(a==="icsday")icsSave(icsList(null,cur),document.getElementById("icm"));
  else if(a==="icsall")icsSave(icsList(TODAY,null),document.getElementById("icm"));
  else if(a==="setopt"){
    var key=b.dataset.k,v=b.dataset.v==="1",s=store.set||{};
    if((key==="greg"&&!v&&s.shams===false)||(key==="shams"&&!v&&!s.greg)){modal("حداقل یکی از دو تاریخ (شمسی یا میلادی) باید فعال بماند.",function(){},function(){},"باشه");return}
    modal("این تغییر ذخیره شود؟",function(){store.set=store.set||{};store.set[key]=v;save();if(key==="notif"&&v&&window.Notification&&Notification.permission==="default"){try{Notification.requestPermission()}catch(e){}}settings()},function(){})
  }
  else if(a==="sec")secPage();
  else if(a==="settings2")settings();
  else if(a==="secon")secOn();
  else if(a==="secoff")secOff();
  else if(a==="bio")bioToggle(b.dataset.k,b);
  else if(a==="share"){var m=document.getElementById("shm");if(navigator.share){navigator.share({title:"مشاور پلاس",text:APPTXT,url:APPURL}).catch(function(){})}else{var t=document.getElementById("shbox");t.value=APPTXT+"\n"+APPURL;t.style.display="block";t.select();m.textContent="متن بالا را کپی و برای دیگران بفرستید."}}
  else if(a==="copylink"){var m2=document.getElementById("shm"),tx=APPTXT+"\n"+APPURL,box=document.getElementById("shbox");function fb(){box.value=tx;box.style.display="block";box.select();m2.textContent="متن بالا را کپی کنید."}try{navigator.clipboard.writeText(tx).then(function(){m2.textContent="لینک کپی شد ✓"}).catch(fb)}catch(e){fb()}}
});
(function(){var r=document.createElement("div");r.id="rm";document.body.appendChild(r);
 r.addEventListener("click",function(e){var b=e.target.closest("[data-r]");if(!b)return;var w=b.closest(".rb"),id=+w.dataset.id,d=w.dataset.d,a=b.dataset.r;
  if(a==="done")notes(d).forEach(function(n){if(n.id===id)n.done=true});
  else if(a==="snz")notes(d).forEach(function(n){if(n.id===id){n.fired=false;n.snz=Date.now()+600000}});
  due=due.filter(function(x){return x.id!==id});save();showDue()})})();
setInterval(checkRem,20000);checkRem();
showLock();
/* ===== pickers & helpers ===== */
var PBC0=null;
function pbcats(){if(!store.pbcats)store.pbcats=PBC.map(function(c){return{k:c[0],n:c[1]}});return store.pbcats}
function PBL(){return pbcats().map(function(c){return[c.k,c.n]})}
function pbName(k){var c=pbcats().filter(function(x){return x.k===k})[0];return c?c.n:""}
function pickMenu(title,items){
  var o=document.createElement("div"),t0=Date.now();o.className="ov";
  o.innerHTML='<div class="sheet"><div class="sh">'+esc(title)+'</div><div style="display:grid;gap:8px">'+items.map(function(x,i){return'<button class="chip" data-i="'+i+'" style="padding:10px;font-size:1rem">'+x.t+'</button>'}).join("")+'<button class="chip" data-x="1">بستن</button></div></div>';
  o.addEventListener("click",function(e){if(Date.now()-t0<450)return;var b=e.target.closest("button");if(!b){if(e.target===o)document.body.removeChild(o);return}document.body.removeChild(o);if(b.dataset.i!==undefined)items[+b.dataset.i].f()});
  document.body.appendChild(o);setTimeout(function(){lpFired=false},700);
}
function askText(title,val,ok){
  var o=document.createElement("div"),t0=Date.now();o.className="ov";
  o.innerHTML='<div class="sheet"><div class="sh">'+title+'</div><input id="atx" value="'+esc(val||"")+'" maxlength="40" autocomplete="off"><div class="row" style="margin-top:10px"><button class="go" data-y="1">ذخیره</button><button class="chip" data-n="1">لغو</button></div></div>';
  o.addEventListener("click",function(e){if(Date.now()-t0<300)return;var b=e.target.closest("button");if(!b)return;var v=document.getElementById("atx").value;document.body.removeChild(o);if(b.dataset.y)ok(v)});
  document.body.appendChild(o);document.getElementById("atx").focus();
}
function catMenu(k){
  var cs=pbcats(),i=cs.findIndex(function(c){return c.k===k}),c=cs[i];if(!c)return;var cust=k.indexOf("c_")===0,it=[];
  if(i>0)it.push({t:"⬆ بالا ببر",f:function(){cs.splice(i-1,0,cs.splice(i,1)[0]);save();pbHome()}});
  if(i<cs.length-1)it.push({t:"⬇ پایین ببر",f:function(){cs.splice(i+1,0,cs.splice(i,1)[0]);save();pbHome()}});
  it.push({t:"✎ ویرایش نام",f:function(){askText("ویرایش نام دفترچه",c.n,function(v){v=v.trim();if(v){c.n=v;save()}pbHome()})}});
  if(cust)it.push({t:"🗑 حذف دفترچه",f:function(){modal("«"+esc(c.n)+"» و همه مخاطبان داخلش حذف شود؟",function(){cs.splice(i,1);if(store.pb)delete store.pb[k];save();pbHome()},function(){},"بله، حذف شود")}});
  pickMenu(c.n,it);
}
function noteMenu(id){
  var a=store.notes[cur]||[],i=a.findIndex(function(n){return n.id===id}),it=[];
  if(i>0)it.push({t:"⬆ بالا ببر",f:function(){a.splice(i-1,0,a.splice(i,1)[0]);save();list()}});
  if(i>-1&&i<a.length-1)it.push({t:"⬇ پایین ببر",f:function(){a.splice(i+1,0,a.splice(i,1)[0]);save();list()}});
  if(it.length)pickMenu("جابه‌جایی یادداشت",it);
}
function pbHome(){
  cur=null;view="pb";bar.style.display="none";var cs=pbcats(),cust=cs.filter(function(c){return c.k.indexOf("c_")===0}).length;
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>دفترچه تلفن</h1><p class="mu">برای ویرایش نام، جابه‌جایی یا حذف، انگشت را روی هر دفترچه نگه دارید.</p>'+(cust<7?newBtn("pbnewcat","افزودن دفترچه جدید"):'<div class="mu">به سقف ۷ دفترچه اضافه رسیده‌اید.</div>')+'<div class="days">'+cs.map(function(c){return'<button class="mi" data-a="pbc" data-k="'+c.k+'"><span class="g"><div class="n">'+esc(c.n)+'</div></span><span class="bd p">'+fd(pbArr(c.k).length)+'</span></button>'}).join("")+'</div>';
}

/* ===== ads: select fields ===== */
function numOpts(a,b){var r=[];for(var i=a;i<=b;i++)r.push(fd(i));return r}
var FLO=numOpts(1,30).concat(["بالاتر از سی"]),PFO=numOpts(1,10),PKO=numOpts(1,10),CAB=["های‌گلاس","ممبران","نئوکلاسیک","ام‌دی‌اف","چوب","فلز"];
function yrOpts(){var y=pr(FJ,new Date()).year,r=[];for(;y>=1340;y--)r.push(fd(y));return r}
function selF(k,lb,v,arr){return'<label class="lb">'+lb+'<select data-f="'+k+'"><option value="">انتخاب کنید</option>'+arr.map(function(x){return'<option'+(v===x?' selected':'')+'>'+x+'</option>'}).join("")+'</select></label>'}
function fld(k,lb,ty){
  var v=af[k]||"";
  if(ty==="date")return'<label class="lb">'+lb+'<input class="dp" data-f="'+k+'" value="'+esc(v)+'" readonly placeholder="انتخاب تاریخ" autocomplete="off"></label>';
  if(k==="cab"){var man=v&&CAB.indexOf(v)<0;return'<label class="lb">'+lb+'<select data-sel="cab"><option value="">انتخاب کنید</option>'+CAB.map(function(x){return'<option'+(v===x?' selected':'')+'>'+x+'</option>'}).join("")+'<option value="__m"'+(man?' selected':'')+'>وارد کردن دستی</option></select><input data-f="cab" id="cabm" value="'+esc(man?v:"")+'" placeholder="نوع جنس کابینت" autocomplete="off" style="margin-top:4px;display:'+(man?'block':'none')+'"></label>'}
  if(k==="deed")return selF(k,lb,v,DEEDS);
  if(k==="fl")return selF(k,lb,v,FLO);
  if(k==="pf")return selF(k,lb,v,PFO);
  if(k==="yr")return selF(k,lb,v,yrOpts());
  return'<label class="lb">'+lb+'<input data-f="'+k+'" value="'+esc(v)+'"'+(ty==="tel"?' type="tel" inputmode="tel" dir="ltr"':'')+' autocomplete="off"></label>';
}
function parkRow(){return af.tg&&af.tg.parking?selF("parkn","تعداد پارکینگ",af.parkn||"",PKO):""}

/* ===== income & expenses ===== */
var imode="inc",ek=[],eid=null,EXC=[["sh","خرید فروشگاهی"],["cl","خرید پوشاک"],["md","پزشکی"],["rn","اجاره"],["rp","تعمیرات"],["db","بدهی"],["in","قسط"],["ln","وام"],["ck","چک"],["ot","سایر"]];
function earr(m){return(store.exp||{})[ikey(m)]||[]}
function esum(m){return earr(m).reduce(function(s,r){return s+r.amt},0)}
function ekName(c){var x=EXC.filter(function(e){return e[0]===c})[0];return x?x[1]:c}
function ekChips(){return EXC.map(function(x){return'<button type="button" class="chip ck" data-a="ekind" data-k="'+x[0]+'" aria-pressed="'+(ek.indexOf(x[0])>-1)+'">'+x[1]+'</button>'}).join("")}
function incYear(){
  cur=null;view="inc";bar.style.display="none";if(!iy)iy=pr(FJ,new Date()).year;
  var ex=imode==="exp",tot=0,rows=MN.map(function(n,i){var s=ex?esum(i+1):isum(i+1),c=(ex?earr(i+1):iarr(i+1)).length;tot+=s;return'<button class="mi" data-a="'+(ex?"expm":"incm")+'" data-m="'+(i+1)+'"><span class="g"><div class="n">'+n+'</div><div class="dt">'+fd(c)+(ex?' خرج‌کرد':' قرارداد')+'</div></span><b class="'+(ex?'or':'gn2')+'">'+(s?toman(s):'—')+'</b></button>'}).join("");
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>'+(ex?'خرج‌کرد':'درآمد')+' سال '+fd(iy)+'</h1><div class="chips" style="margin-bottom:8px"><button class="chip" data-a="imode" data-v="inc" aria-pressed="'+!ex+'">💰 درآمد</button><button class="chip" data-a="imode" data-v="exp" aria-pressed="'+ex+'">💸 خرج‌کرد</button></div><div class="box2"><div class="sh">'+(ex?'جمع خرج‌کرد سال':'جمع درآمد سال')+'</div><b class="'+(ex?'or':'gn2')+'">'+toman(tot)+'</b></div><div class="mnav"><button data-a="incprev">‹ سال قبل</button><button class="me" data-a="incnow">سال جاری</button><button data-a="incnext">سال بعد ›</button></div><div class="days">'+rows+'</div>';
  window.scrollTo(0,0);
}
function incMonth(m){
  im=m;iid=null;ik=null;ipt=false;cur=null;view="inc";imode="inc";bar.style.display="none";var a=iarr(m);
  app.innerHTML=topBar('<button class="back" data-a="inc">‹ ماه‌های سال</button>')+'<h1>درآمد '+MN[m-1]+' '+fd(iy)+'</h1><div class="box2"><div class="sh">جمع درآمد این ماه</div><b class="gn2">'+toman(isum(m))+'</b></div>'+newBtn("newinc","ثبت درآمد جدید")+
  '<div class="list">'+(a.length?a.map(function(r){var ch=[];IK.forEach(function(x){if(r.k===x[0])ch.push(x[1])});if(r.pt)ch.push("یک‌سر با همکار");return'<div class="t adc" data-iid="'+r.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><div class="b"><div class="ti gn2">'+toman(r.amt)+'</div><div class="meta"><span>قرارداد: '+esc(r.cd||"—")+'</span><span>تسویه: '+esc(r.sd||"—")+'</span></div></div><button class="x" data-a="incedit" aria-label="ویرایش">✎</button><button class="x" data-a="incdel" aria-label="حذف">×</button></div>'+(ch.length?'<div class="chips">'+ch.map(function(c){return'<span class="chip" style="background:var(--acc);color:var(--acc-ink)">'+c+'</span>'}).join("")+'</div>':'')+'</div>'}).join(""):'<div class="empty">برای این ماه درآمدی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function expMonth(m){
  im=m;eid=null;ek=[];cur=null;view="inc";imode="exp";bar.style.display="none";var a=earr(m);
  app.innerHTML=topBar('<button class="back" data-a="inc">‹ ماه‌های سال</button>')+'<h1>خرج‌کرد '+MN[m-1]+' '+fd(iy)+'</h1><div class="box2"><div class="sh">جمع خرج‌کرد این ماه</div><b class="or">'+toman(esum(m))+'</b></div>'+newBtn("newexp","ثبت خرج‌کرد جدید")+
  '<div class="list">'+(a.length?a.map(function(r){return'<div class="t adc" data-eid="'+r.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><div class="b"><div class="ti or">'+toman(r.amt)+'</div>'+(r.d?'<div class="meta"><span>تاریخ: '+esc(r.d)+'</span></div>':'')+'</div><button class="x" data-a="expedit" aria-label="ویرایش">✎</button><button class="x" data-a="expdel" aria-label="حذف">×</button></div>'+((r.k&&r.k.length)?'<div class="chips">'+r.k.map(function(c){return'<span class="chip" style="background:#E07B16;color:#fff">'+esc(ekName(c))+'</span>'}).join("")+'</div>':'')+'</div>'}).join(""):'<div class="empty">برای این ماه خرج‌کردی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function expForm(m,id){
  im=m;eid=id||null;cur=null;view="inc";imode="exp";bar.style.display="none";
  var r=id?earr(m).filter(function(x){return x.id===id})[0]:null;ek=r&&r.k?r.k.slice():[];
  app.innerHTML=topBar('<button class="back" data-a="formback" data-w="exp">‹ بازگشت</button>')+'<h1>'+(id?'ویرایش خرج‌کرد':'ثبت خرج‌کرد جدید')+'</h1><p class="sub">'+MN[m-1]+' '+fd(iy)+'</p><div class="add"><div class="chips" id="ekc">'+ekChips()+'</div><label class="lb">تاریخ (اختیاری)<input id="exd" class="dp" readonly placeholder="انتخاب تاریخ"></label><label class="lb">مبلغ (تومان)<input id="exa" inputmode="numeric" data-money="1" autocomplete="off"><span class="at"></span></label><p class="mu" id="exe" style="color:var(--warn);margin:0"></p><button class="go" data-a="expsave">'+(id?'ذخیره تغییرات':'ثبت')+'</button></div>';
  if(r){document.getElementById("exd").value=r.d||"";document.getElementById("exa").value=r.amt;var at=document.getElementById("exa").parentNode.querySelector(".at");if(at)at.textContent=moneyTxt(r.amt)}
  window.scrollTo(0,0);
}
function expSave(){
  var am=num(document.getElementById("exa").value),d=document.getElementById("exd").value.trim();
  if(!am){document.getElementById("exe").textContent="مبلغ را به تومان وارد کنید.";return}
  store.exp=store.exp||{};var a=store.exp[ikey(im)]=store.exp[ikey(im)]||[];
  if(eid){a.forEach(function(r){if(r.id===eid){r.amt=am;r.d=d;r.k=ek.slice()}})}else a.push({id:Date.now(),amt:am,d:d,k:ek.slice()});
  save();expMonth(im);
}

/* ===== file finding: own files + customer referrals ===== */
var ffk="ff";
function ffT(){return ffk==="fr"?"فایل‌های معرفی‌شده توسط مشتری":"فایل‌یابی"}
function ffHome(){
  cur=null;view="ff";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>فایل‌یابی</h1><div class="days"><button class="mi" data-a="ffk" data-w="ff"><span class="g"><div class="n">🔎 فایل‌یابی</div><div class="dt">فایل‌هایی که خودتان پیدا کرده‌اید</div></span></button><button class="mi" data-a="ffk" data-w="fr"><span class="g"><div class="n">🤝 فایل‌های معرفی‌شده توسط مشتری</div><div class="dt">فایل‌هایی که مشتریان معرفی کرده‌اند</div></span></button></div>';
}
function ffYear(){
  cur=null;view="ff";bar.style.display="none";if(!fy)fy=pr(FJ,new Date()).year;
  var tot=0,rows=MN.map(function(n,i){var c=farr(fkey(fy,i+1)).length;tot+=c;return'<button class="mi" data-a="ffm" data-m="'+(i+1)+'"><span class="g"><div class="n">'+n+'</div></span><b>'+(c?fd(c)+' فایل':'—')+'</b></button>'}).join("");
  app.innerHTML=topBar('<button class="back" data-a="ffh">‹ فایل‌یابی</button>')+'<h1>'+ffT()+' سال '+fd(fy)+'</h1><div class="box2"><div class="sh">تعداد کل فایل‌ها در سال</div><b>'+fd(tot)+' فایل</b></div><div class="mnav"><button data-a="ffprev">‹ سال قبل</button><button class="me" data-a="ffnow">سال جاری</button><button data-a="ffnext">سال بعد ›</button></div><div class="days">'+rows+'</div>';
  window.scrollTo(0,0);
}
function ffCard(r){
  var ls=[r.cust&&'مشتری معرف: '+r.cust,r.phone,r.area&&'منطقه: '+r.area,r.use&&'کاربری: '+r.use,r.m&&'متراژ: '+r.m,r.fdt&&'تاریخ: '+r.fdt,r.deliv&&'تاریخ تحویل: '+r.deliv,r.addr&&'آدرس: '+r.addr].filter(Boolean).map(esc).join("، ");
  return'<div class="t adc" data-fid="'+r.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><div class="b"><div class="ti">'+esc(r.owner||r.area||r.phone||"فایل")+'</div></div><button class="x" data-a="ffedit" aria-label="ویرایش">✎</button><button class="x" data-a="ffdel" aria-label="حذف">×</button></div><div class="note">'+ls+'</div></div>';
}
function ffMonth(m){
  fm=m;fid=null;cur=null;view="ff";bar.style.display="none";var a=farr(fkey(fy,m));
  app.innerHTML=topBar('<button class="back" data-a="ff">‹ ماه‌های سال</button>')+'<h1>'+ffT()+' '+MN[m-1]+' '+fd(fy)+'</h1><div class="box2"><div class="sh">تعداد فایل‌های این ماه</div><b>'+fd(a.length)+' فایل</b></div>'+newBtn("newff",ffk==="fr"?"ثبت فایل معرفی‌شده":"ثبت فایل‌یابی")+'<div class="list">'+(a.length?a.map(ffCard).join(""):'<div class="empty">برای این ماه فایلی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function ffForm(m,id){
  fm=m;fid=id||null;cur=null;view="ff";bar.style.display="none";
  var r=id?farr(fkey(fy,m)).filter(function(x){return x.id===id})[0]:null;
  app.innerHTML=topBar('<button class="back" data-a="formback" data-w="ff">‹ بازگشت</button>')+'<h1>'+(id?'ویرایش':'ثبت')+' '+ffT()+'</h1><p class="sub">'+MN[m-1]+' '+fd(fy)+'</p>'+
  '<div class="add">'+(ffk==="fr"?'<div class="r1">'+ffI("ff_c","نام مشتری معرف")+'</div>':'')+'<div class="r2">'+ffI("ff_d","تاریخ","dp")+ffI("ff_t","تاریخ تحویل","dp")+'</div><div class="r2">'+ffI("ff_a","منطقه")+'<label class="lb">کاربری ملک<select id="ff_u"><option value="">انتخاب کنید</option>'+FU.map(function(x){return'<option>'+x+'</option>'}).join("")+'</select></label></div><div class="r2">'+ffI("ff_m","متراژ")+ffI("ff_p","شماره تماس","tel")+'</div><div class="r2">'+ffI("ff_o","نام مالک")+ffI("ff_r","آدرس")+'</div><button class="go" id="ffsv" data-a="ffsave">'+(id?'ذخیره تغییرات':'ثبت')+'</button></div>';
  if(r){var s=function(i,v){document.getElementById(i).value=v||""};s("ff_c",r.cust);s("ff_d",r.fdt);s("ff_t",r.deliv);s("ff_a",r.area);s("ff_u",r.use);s("ff_m",r.m);s("ff_p",r.phone);s("ff_o",r.owner);s("ff_r",r.addr)}
  window.scrollTo(0,0);
}
function ffSave(){
  var g=function(i){var e=document.getElementById(i);return e?e.value.trim():""},r={cust:g("ff_c"),fdt:g("ff_d"),deliv:g("ff_t"),area:g("ff_a"),use:g("ff_u"),m:g("ff_m"),phone:g("ff_p"),owner:g("ff_o"),addr:g("ff_r")};
  if(!r.area&&!r.owner&&!r.phone&&!r.cust){document.getElementById("ff_a").focus();return}
  var pj=parseJ(r.fdt),y=fy,m=fm;if(pj){y=pj[0];m=pj[1]}
  store[ffk]=store[ffk]||{};
  if(fid){var old=store[ffk][fkey(fy,fm)]||[];store[ffk][fkey(fy,fm)]=old.filter(function(x){return x.id!==fid});r.id=fid}else r.id=Date.now();
  (store[ffk][fkey(y,m)]=store[ffk][fkey(y,m)]||[]).push(r);
  save();fy=y;ffMonth(m);
}

/* ===== search (all sections) ===== */
function search(q){
  var box=document.getElementById("qr");if(!box)return;
  if(!norm(q).trim()){box.innerHTML="";return}
  var A=[],B=[],C=[];
  Object.keys(store.notes).forEach(function(d){notes(d).forEach(function(n){if(hit([n.text,n.note,n.phone,CATS[n.cat]].join(" "),q,[n.phone]))A.push({d:d,k:"n",t:n.text,ty:"یادداشت",ls:[n.phone,n.note,CATS[n.cat]]})})});
  Object.keys(store.ads||{}).forEach(function(d){ads(d).forEach(function(x){var pr0=adPrice(x);if(hit(AF.map(function(f){return x[f[0]]}).concat([x.desc,pr0]).join(" "),q,[x.phone,x.vph]))A.push({d:d,k:"a",t:x.owner||"آگهی",ty:"آگهی",ls:[x.phone,x.addr,pr0,x.vnm&&x.vph?x.vnm+": "+x.vph:x.vph,x.area&&"متراژ: "+x.area]})})});
  A.sort(function(a,b){return a.d<b.d?1:a.d>b.d?-1:0});
  PBL().forEach(function(c){pbArr(c[0]).forEach(function(r){if(hit([r.name,r.phone,r.date].join(" "),q,[r.phone]))B.push({d:"",k:"p",c:c[0],t:r.name,ty:"دفترچه تلفن",ls:[c[1],r.phone,r.date&&"آخرین تماس: "+r.date]})})});
  var old=ffk;
  ["ff","fr"].forEach(function(kk){ffk=kk;Object.keys(store[kk]||{}).forEach(function(key){farr(key).forEach(function(r){if(hit([r.owner,r.area,r.use,r.phone,r.addr,r.m,r.cust,r.colh,r.note].join(" "),q,[r.phone]))C.push({d:"",k:"f",c:key,w:kk,t:r.owner||r.area||r.cust||"فایل",ty:kk==="fr"?"فایل معرفی‌شده":"فایل‌یابی",ls:[r.cust&&"مشتری معرف: "+r.cust,r.phone,r.area&&"منطقه: "+r.area,r.use,r.addr,r.m&&"متراژ: "+r.m]})})})});
  ffk=old;
  (store.col||[]).forEach(function(x){if(hit([x.ag,x.adv,x.ph,x.addr,x.area,x.desc,x.t,x.u].join(" "),q,[x.ph]))C.push({d:"",k:"c",c:x.id,t:x.ag||x.adv||"آگهی همکار",ty:"آگهی همکار",ls:[x.adv&&"مشاور: "+x.adv,x.ph,x.addr]})});var out=A.concat(B,C);
  box.innerHTML=out.length?out.slice(0,80).map(function(r){return'<button class="sr" data-a="sres" data-k="'+r.k+'" data-d="'+r.d+'" data-c="'+(r.c||"")+'" data-w="'+(r.w||"")+'"><span class="ti">'+esc(r.t)+'</span><span class="meta"><span>'+r.ty+'</span>'+(r.d?'<span>'+L(P(r.d),{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</span>':'')+r.ls.filter(Boolean).map(function(l){return'<span>'+esc(l)+'</span>'}).join("")+'</span></button>'}).join(""):'<div class="mu">موردی پیدا نشد.</div>';
}

/* ===== menu & map ===== */
function menu(){
  cur=null;view="menu";bar.style.display="none";
  var it=[["inc0","💰 درآمد و خرج‌کرد","درآمد سبز، خرج‌کرد نارنجی، جمع هر ماه"],["pb","📒 دفترچه تلفن","دفترچه‌های قابل ویرایش و جابه‌جایی"],["ffh","🔎 فایل‌یابی","فایل‌یابی و فایل‌های معرفی‌شده توسط مشتری"],["srch","🔍 جستجو","نام، شماره تماس یا آدرس"],["bk","💾 پشتیبان‌گیری","ذخیره و بازیابی همه اطلاعات"],["guide","📖 راهنمای اپلیکیشن","آموزش بخش‌های برنامه"],["sup","☎ پشتیبانی","تماس با پشتیبان"]];
  app.innerHTML=topBar()+'<h1>منو</h1><div class="days">'+it.map(function(x){return'<button class="mi" data-a="'+x[0]+'"><span class="g"><div class="n">'+x[1]+'</div><div class="dt">'+x[2]+'</div></span></button>'}).join("")+'</div>';
}
var CITIES=["تهران","مشهد","اصفهان","کرج","شیراز","تبریز","قم","اهواز","کرمانشاه","ارومیه","رشت","زاهدان","همدان","کرمان","یزد","اردبیل","بندرعباس","اراک","زنجان","سنندج","قزوین","خرم‌آباد","گرگان","ساری","بجنورد","بوشهر","بیرجند","ایلام","شهرکرد","سمنان","یاسوج"];
function mapPage(){
  cur=null;view="map";bar.style.display="none";var c=store.mapCity||"";
  app.innerHTML=topBar()+'<h1>نقشه</h1><p class="sub">کدام شهر را می‌خواهید؟</p><div class="add"><input id="mcity" list="mcl" placeholder="مثلاً اراک" value="'+esc(c)+'" autocomplete="off"><datalist id="mcl">'+CITIES.map(function(x){return'<option value="'+x+'">'}).join("")+'</datalist><div class="chips">'+CITIES.slice(0,14).map(function(x){return'<button class="chip" data-a="mcity" data-c="'+x+'">'+x+'</button>'}).join("")+'</div><button class="go" data-a="mapgo">نمایش نقشه</button></div><div id="mres"></div>';
  if(c)mapShow(c);
}
function mapShow(c){
  var q=encodeURIComponent(c+" ایران");
  document.getElementById("mres").innerHTML='<div class="box2"><div class="sh">نقشه '+esc(c)+'</div><a class="go" style="display:block;text-align:center;text-decoration:none;margin-bottom:8px" href="https://www.google.com/maps/search/?api=1&query='+q+'" target="_blank" rel="noopener">باز کردن نقشه گوگل</a><a class="go" style="display:block;text-align:center;text-decoration:none" href="https://www.openstreetmap.org/search?query='+q+'" target="_blank" rel="noopener">باز کردن نقشه OpenStreetMap</a><p class="mu">نقشه شهر انتخابی در مرورگر یا برنامه نقشه گوشی باز می‌شود و با زوم‌کردن، نام خیابان‌ها و کوچه‌ها دیده می‌شود. نمایش نقشه داخل خود برنامه در این محیط ممکن نیست، چون این صفحه اجازه بارگذاری نقشه و محتوای خارجی را ندارد.</p></div>';
}

/* ===== handlers ===== */
app.addEventListener("input",function(e){
  var t=e.target;
  if(t.dataset&&t.dataset.sel==="cab"&&af){var m=document.getElementById("cabm");if(t.value==="__m"){m.style.display="block";af.cab=m.value;m.focus()}else{m.style.display="none";af.cab=t.value}}
});
app.addEventListener("click",function(e){
  var b=e.target.closest("[data-a]");if(!b||lpFired)return;var a=b.dataset.a;
  if(a==="inc0"){imode="inc";incYear()}
  else if(a==="imode"){imode=b.dataset.v;incYear()}
  else if(a==="expm")expMonth(+b.dataset.m);
  else if(a==="newexp")expForm(im);
  else if(a==="ekind"){var k=b.dataset.k,i=ek.indexOf(k);if(i<0)ek.push(k);else ek.splice(i,1);document.getElementById("ekc").innerHTML=ekChips();var gb=document.getElementById("egb");if(gb)gb.innerHTML=egHtml()}
  else if(a==="expsave")expSave();
  else if(a==="expedit")expForm(im,+b.closest("[data-eid]").dataset.eid);
  else if(a==="expdel"){var d=+b.closest("[data-eid]").dataset.eid;store.exp[ikey(im)]=earr(im).filter(function(x){return x.id!==d});save();expMonth(im)}
  else if(a==="pbnewcat")askText("نام دفترچه جدید","",function(v){v=v.trim();if(v){pbcats().push({k:"c_"+Date.now(),n:v});save()}pbHome()});
  else if(a==="ffh")ffHome();
  else if(a==="ffk"){ffk=b.dataset.w;ffYear()}
  else if(a==="map")mapPage();
  else if(a==="mcity")document.getElementById("mcity").value=b.dataset.c;
  else if(a==="mapgo"){var c=document.getElementById("mcity").value.trim();if(c){store.mapCity=c;save();mapShow(c)}}
});
/* ===== toast + save chain ===== */
function toast(ok,msg){
  try{var t=document.getElementById("ts");if(!t){t=document.createElement("div");t.id="ts";document.body.appendChild(t)}
  t.className="ts "+(ok?"ok":"bad");t.textContent=msg||(ok?"عملیات موفق بود ✓":"عملیات ناموفق بود ✗");void t.offsetWidth;t.classList.add("show");clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove("show")},2000)}catch(e){}
}
function dlSave(name,data,m,okTxt,mime){
  mime=mime||"application/octet-stream";
  function done(ok,msg){if(m)m.textContent=msg||"";toast(ok)}
  function viaCap(){
    var c;try{c=window.claude&&window.claude.use?window.claude.use("downloads"):Promise.resolve(null)}catch(e){c=Promise.resolve(null)}
    return c.then(function(d){if(!d){var u=URL.createObjectURL(new Blob([data],{type:mime})),aa=document.createElement("a");aa.href=u;aa.download=name;document.body.appendChild(aa);aa.click();document.body.removeChild(aa);setTimeout(function(){URL.revokeObjectURL(u)},1000);return}return d.save({filename:name,data:data})}).then(function(){done(true,okTxt)}).catch(function(e){var cd=e&&e.code;done(false,cd==="declined"?"ذخیره لغو شد.":cd==="host_unavailable"?"این برنامه امکان ذخیره فایل ندارد؛ صفحه را در مرورگر باز کنید یا از «نمایش متن» استفاده کنید.":"ذخیره انجام نشد.")});
  }
  function viaShare(){
    try{var f=new File([data],name,{type:mime});if(navigator.canShare&&navigator.canShare({files:[f]}))return navigator.share({files:[f],title:name}).then(function(){done(true,okTxt)}).catch(function(e){if(e&&e.name==="AbortError"){done(false,"ذخیره لغو شد.");return}return viaCap()})}catch(e){}
    return viaCap();
  }
  if(window.showSaveFilePicker){return window.showSaveFilePicker({suggestedName:name}).then(function(h){return h.createWritable().then(function(w){return w.write(data).then(function(){return w.close()})})}).then(function(){done(true,okTxt)}).catch(function(e){if(e&&e.name==="AbortError"){done(false,"ذخیره لغو شد.");return}return viaShare()})}
  return viaShare();
}
function bkSave(){dlSave(bkName(),bkData(),document.getElementById("bkm1"),"فایل پشتیبان ذخیره شد ✓","application/json")}
function icsSave(list,m){if(!list.length){if(m)m.textContent="یادداشتی با «یادآور فعال» و ساعت پیدا نشد.";toast(false,"یادآوری برای افزودن پیدا نشد");return}dlSave("moshaver-plus-reminders.ics",buildICS(list),m,"فایل ذخیره شد. آن را باز کنید و «افزودن به تقویم» را بزنید تا خود گوشی در ساعت مقرر صدا بدهد.","text/calendar")}

/* ===== picker sheets (replace plain selects) ===== */
function pkOpts(key){
  var m=function(a){return a.map(function(x){return[x,x]})};
  if(key==="deed")return m(DEEDS);if(key==="fl")return m(FLO);if(key==="pf")return m(PFO);if(key==="parkn")return m(PKO);if(key==="yr")return m(yrOpts());
  if(key==="cab")return m(CAB).concat([["__m","وارد کردن دستی"]]);
  if(key==="ffu")return m(FU);
  if(key==="nrem")return[["0","همان ساعت"],["10","۱۰ دقیقه قبل"],["30","۳۰ دقیقه قبل"],["60","۱ ساعت قبل"],["1440","۱ روز قبل"]];
  return[];
}
function pkF(key,lb,v,o){
  var man=key==="cab"&&v&&pkOpts("cab").every(function(x){return x[0]!==v}),opt=pkOpts(key).filter(function(x){return x[0]===v})[0],shown=man?"وارد کردن دستی":(opt?opt[1]:(v||"انتخاب کنید"));
  return'<div class="lb">'+lb+'<input type="hidden" '+(o.f?'data-f="'+o.f+'"':o.c?'data-c="'+o.c+'"':'id="'+o.id+'"')+' value="'+esc(v||"")+'"><button type="button" class="pk'+(v?' has':'')+'" data-a="pick" data-o="'+key+'" data-t="'+esc(lb)+'">'+esc(shown)+'</button>'+(key==="cab"?'<input id="cabm" value="'+esc(man?v:"")+'" placeholder="نوع جنس کابینت" autocomplete="off" style="margin-top:4px;display:'+(man?'block':'none')+'">':'')+'</div>';
}
function pickSheet(key,title,cur,cb){
  var o=document.createElement("div"),t0=Date.now(),opts=pkOpts(key);o.className="ov";
  o.innerHTML='<div class="sheet"><div class="sh">'+esc(title)+'</div><div class="pkg">'+opts.map(function(x,i){return'<button type="button" class="opt'+(x[0]===cur?' sel':'')+'" data-i="'+i+'">'+esc(x[1])+'</button>'}).join("")+'</div><button class="chip" data-x="1" style="margin-top:10px">بستن</button></div>';
  o.addEventListener("click",function(e){if(Date.now()-t0<300)return;var b=e.target.closest("button");if(!b){if(e.target===o)document.body.removeChild(o);return}document.body.removeChild(o);if(b.dataset.i!==undefined)cb(opts[+b.dataset.i])});
  document.body.appendChild(o);
}
function fld(k,lb,ty){
  var v=af[k]||"";
  if(ty==="date")return'<label class="lb">'+lb+'<input class="dp" data-f="'+k+'" value="'+esc(v)+'" readonly placeholder="انتخاب تاریخ" autocomplete="off"></label>';
  if(k==="deed"||k==="fl"||k==="pf"||k==="yr"||k==="cab")return pkF(k,lb,v,{f:k});
  return'<label class="lb">'+lb+'<input data-f="'+k+'" value="'+esc(v)+'"'+(ty==="tel"?' type="tel" inputmode="tel" dir="ltr"':'')+' autocomplete="off"></label>';
}
function parkRow(){return af.tg&&af.tg.parking?pkF("parkn","تعداد پارکینگ",af.parkn||"",{f:"parkn"}):""}

/* ===== notes: reminder wording, calendar prompt ===== */
function noteForm(k,id){
  cur=k;editId=id||null;bar.style.display="none";var d=P(k),n=id?notes(k).filter(function(x){return x.id===id})[0]:null;
  cat=n?n.cat:0;imp=n?!!n.imp:false;nal=n?!!n.al:false;
  app.innerHTML=topBar('<button class="back" data-a="cancel">‹ بازگشت به یادداشت‌ها</button>')+'<h1>'+(id?'ویرایش یادداشت':'ثبت یادداشت جدید')+'</h1><p class="sub">'+DT(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</p>'+
  '<div class="add"><input id="title" placeholder="عنوان، مثلاً بازدید ملک آقای رضایی" maxlength="120" autocomplete="off"><div class="chips" id="cats"></div><div class="row"><label class="lb">ساعت (اختیاری)<input id="time" type="time"></label><label class="lb">شماره تماس (اختیاری)<input id="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="off"></label></div>'+
  '<div class="chips"><button type="button" class="chip ck" data-a="nal" aria-pressed="'+nal+'">🔔 فعال کردن یادآور</button></div><div id="alr" style="display:'+(nal?'block':'none')+'">'+pkF("nrem","زمان یادآور",n?String(n.rem||0):"0",{id:"nrem"})+'<p class="mu">بعد از ثبت، پیشنهاد افزودن به تقویم گوشی نشان داده می‌شود تا گوشی در ساعت مقرر صدا بدهد، حتی وقتی برنامه بسته است.</p></div><p class="mu" id="nerr" style="color:var(--warn);margin:0"></p>'+
  '<textarea id="note" placeholder="توضیح (اختیاری)" rows="2"></textarea><button class="go" id="sv" data-a="save">'+(id?'ذخیره تغییرات':'ثبت یادداشت')+'</button></div>';
  if(n){document.getElementById("title").value=n.text;document.getElementById("time").value=n.time||"";document.getElementById("phone").value=n.phone||"";document.getElementById("note").value=n.note||""}
  chips();window.scrollTo(0,0);document.getElementById("title").focus();
}
function saveNote(){
  var ti=document.getElementById("title"),t=ti.value.trim();if(!t){ti.focus();return}
  var tm=document.getElementById("time").value,nt=document.getElementById("note").value.trim(),ph=document.getElementById("phone").value.trim(),rm2=+document.getElementById("nrem").value||0,obj=null;
  if(nal&&!tm){document.getElementById("nerr").textContent="برای یادآور، ساعت را انتخاب کنید.";document.getElementById("time").focus();return}
  if(editId){notes(cur).forEach(function(n){if(n.id===editId){n.text=t;n.cat=cat;n.time=tm;n.note=nt;n.imp=imp;n.phone=ph;n.al=nal;n.rem=rm2;n.fired=false;delete n.snz;obj=n}});editId=null}
  else{obj={id:Date.now(),text:t,cat:cat,time:tm,note:nt,phone:ph,done:false,imp:imp,al:nal,rem:rm2};(store.notes[cur]=store.notes[cur]||[]).push(obj)}
  if(nal&&S("notif",false)&&window.Notification&&Notification.permission==="default"){try{Notification.requestPermission()}catch(e){}}
  save();imp=false;var k=cur;open(cur);
  if(nal&&obj)modal("این یادآور به تقویم گوشی هم اضافه شود تا حتی وقتی برنامه بسته است، گوشی در ساعت مقرر صدا بدهد؟",function(){icsSave([{d:k,n:obj}],null)},function(){},"افزودن به تقویم گوشی");
}

/* ===== menu (search first), map ===== */
function menu(){
  cur=null;view="menu";bar.style.display="none";
  var it=[["inc0","💰 درآمد و خرج‌کرد","درآمد، خرج‌کرد و دخل و خرج هر ماه"],["pb","📒 دفترچه تلفن","دفترچه‌های قابل ویرایش و جابه‌جایی"],["ffh","🔎 فایل‌یابی","فایل‌یابی من و فایل‌های معرفی‌شده توسط مشتری"],["bk","💾 پشتیبان‌گیری","ذخیره و بازیابی همه اطلاعات"],["guide","📖 راهنمای اپلیکیشن","آموزش بخش‌های برنامه"],["sup","☎ پشتیبانی","تماس با پشتیبان"]];
  app.innerHTML=topBar()+'<h1>منو</h1><button class="srbar" data-a="srch">🔍 جست‌وجو کنید</button><div class="days">'+it.map(function(x){return'<button class="mi" data-a="'+x[0]+'"><span class="g"><div class="n">'+x[1]+'</div><div class="dt">'+x[2]+'</div></span></button>'}).join("")+'</div>';
}
var CITIES=[["تهران","تهران"],["مشهد","خراسان رضوی"],["اصفهان","اصفهان"],["شیراز","فارس"],["تبریز","آذربایجان شرقی"],["اهواز","خوزستان"],["کرمانشاه","کرمانشاه"],["ارومیه","آذربایجان غربی"],["رشت","گیلان"],["زاهدان","سیستان و بلوچستان"],["همدان","همدان"],["کرمان","کرمان"],["یزد","یزد"],["اردبیل","اردبیل"],["بندرعباس","هرمزگان"],["اراک","مرکزی"],["زنجان","زنجان"],["سنندج","کردستان"],["قزوین","قزوین"],["خرم‌آباد","لرستان"],["گرگان","گلستان"],["ساری","مازندران"],["بجنورد","خراسان شمالی"],["بوشهر","بوشهر"],["بیرجند","خراسان جنوبی"],["ایلام","ایلام"],["شهرکرد","چهارمحال و بختیاری"],["سمنان","سمنان"],["یاسوج","کهگیلویه و بویراحمد"],["قم","قم"],["کرج","البرز"]];
function mapPage(){
  cur=null;view="map";bar.style.display="none";var c=store.mapCity||"";
  app.innerHTML=topBar()+'<h1>نقشه</h1><p class="sub">مرکز استان یا هر شهر دیگر را انتخاب کنید.</p><div class="add"><input id="mcity" placeholder="نام شهر، مثلاً اراک" value="'+esc(c)+'" autocomplete="off"><button class="go" data-a="mapgo">نمایش نقشه</button></div><div id="mres"></div><div class="box2"><div class="sh">مراکز استان‌ها</div><div class="cg">'+CITIES.map(function(x){return'<button class="cgi" data-a="mcity" data-c="'+x[0]+'"><b>'+x[0]+'</b><small>'+x[1]+'</small></button>'}).join("")+'</div></div>';
  if(c)mapShow(c);
}
function mapShow(c){
  var q=encodeURIComponent(c+" ایران");
  document.getElementById("mres").innerHTML='<div class="box2"><div class="sh">نقشه '+esc(c)+'</div><a class="go lk" href="https://balad.ir" target="_blank" rel="noopener">باز کردن بلد</a><a class="go lk" href="https://neshan.org" target="_blank" rel="noopener">باز کردن نشان</a><a class="go lk" href="https://www.google.com/maps/search/?api=1&query='+q+'" target="_blank" rel="noopener">باز کردن نقشه گوگل</a><a class="go lk" href="https://www.openstreetmap.org/search?query='+q+'" target="_blank" rel="noopener">باز کردن OpenStreetMap</a><button class="chip" data-a="mcopy" data-c="'+esc(c)+'" style="margin-top:8px">کپی نام شهر</button><div class="mu" id="mcm"></div><p class="mu">گوگل و OpenStreetMap مستقیم روی شهر انتخابی باز می‌شوند. برای «بلد» و «نشان» سایت اصلی باز می‌شود؛ نام شهر را کپی کنید و آن‌جا جستجو کنید. با زوم‌کردن، نام خیابان‌ها و کوچه‌ها دیده می‌شود. نمایش نقشه داخل خود برنامه در این محیط ممکن نیست، چون این صفحه اجازه بارگذاری نقشه خارجی ندارد.</p></div>';
}

/* ===== income / expenses / net ===== */
EXC=[["sh","خرید فروشگاهی"],["cl","خرید پوشاک"],["md","پزشکی"],["rn","اجاره"],["rp","تعمیرات"],["db","بدهی"],["in","قسط"],["ln","وام"],["ck","چک"],["gd","خرید طلا"],["sv","پس‌انداز"],["ot","سایر"]];
var GT=[["coin","سکه بهار آزادی"],["melt","آب‌شده"],["raw","طلای بدون اجرت"]],eg=null,ew="",es=null,eusd="";
function egHtml(){
  var h="";
  if(ek.indexOf("gd")>-1)h+='<div class="am"><div class="sh">نوع طلا</div><div class="chips">'+GT.map(function(x){return'<button type="button" class="chip ck" data-a="egt" data-k="'+x[0]+'" aria-pressed="'+(eg===x[0])+'">'+x[1]+'</button>'}).join("")+'</div><label class="lb">'+(eg==="coin"?"تعداد سکه":"وزن (گرم)")+'<input id="ew" inputmode="decimal" value="'+esc(ew)+'" autocomplete="off"></label></div>';
  if(ek.indexOf("sv")>-1)h+='<div class="am"><div class="sh">نوع پس‌انداز</div><div class="chips"><button type="button" class="chip ck" data-a="esv" data-k="rial" aria-pressed="'+(es==="rial")+'">ریالی</button><button type="button" class="chip ck" data-a="esv" data-k="usd" aria-pressed="'+(es==="usd")+'">دلاری</button></div>'+(es==="usd"?'<label class="lb">مقدار دلار (اختیاری)<input id="eusd" inputmode="decimal" value="'+esc(eusd)+'" autocomplete="off"></label>':'')+'</div>';
  return h;
}
function goldSum(m){var c=0,g=0;earr(m).forEach(function(r){if((r.k||[]).indexOf("gd")>-1&&r.g){var w=num(r.g.w);if(r.g.t==="coin")c+=w;else g+=w}});return{c:c,g:g}}
function svSum(m){var t=0,u=0;earr(m).forEach(function(r){if((r.k||[]).indexOf("sv")>-1){t+=r.amt;if(r.sv==="usd")u+=num(r.usd)}});return{t:t,u:u}}
function goldTxt(x){var a=[];if(x.c)a.push(fd(x.c)+" سکه");if(x.g)a.push(fd(x.g)+" گرم");return a.join("، ")}
function dkRow(m){
  var inc=isum(m),exs=esum(m),rem=inc-exs,gs=goldSum(m),sv=svSum(m);
  return'<button class="mi" data-a="dkm" data-m="'+m+'"><span class="g"><div class="n">'+MN[m-1]+'</div><div class="dt">پس‌انداز: '+(sv.t?toman(sv.t)+(sv.u?" ("+fd(sv.u)+" دلار)":""):"—")+' | طلا: '+(goldTxt(gs)||"—")+'</div></span><b class="'+(rem<0?'neg':'gn2')+'">'+((inc||exs)?toman(rem):"—")+'</b></button>';
}
function incYear(){
  cur=null;view="inc";bar.style.display="none";if(!iy)iy=pr(FJ,new Date()).year;
  var ex=imode==="exp",dk=imode==="dk",tot=0,rows;
  if(dk)rows=MN.map(function(n,i){tot+=isum(i+1)-esum(i+1);return dkRow(i+1)}).join("");
  else rows=MN.map(function(n,i){var s=ex?esum(i+1):isum(i+1),c=(ex?earr(i+1):iarr(i+1)).length;tot+=s;return'<button class="mi" data-a="'+(ex?"expm":"incm")+'" data-m="'+(i+1)+'"><span class="g"><div class="n">'+n+'</div><div class="dt">'+fd(c)+(ex?' خرج‌کرد':' قرارداد')+'</div></span><b class="'+(ex?'or':'gn2')+'">'+(s?toman(s):'—')+'</b></button>'}).join("");
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>'+(dk?'دخل و خرج':ex?'خرج‌کرد':'درآمد')+' سال '+fd(iy)+'</h1><div class="chips" style="margin-bottom:8px"><button class="chip" data-a="imode" data-v="inc" aria-pressed="'+(imode==="inc")+'">💰 درآمد</button><button class="chip" data-a="imode" data-v="exp" aria-pressed="'+ex+'">💸 خرج‌کرد</button><button class="chip" data-a="imode" data-v="dk" aria-pressed="'+dk+'">⚖ دخل و خرج</button></div><div class="box2"><div class="sh">'+(dk?'مانده سال (درآمد منهای خرج‌کرد)':ex?'جمع خرج‌کرد سال':'جمع درآمد سال')+'</div><b class="'+(dk?(tot<0?'neg':'gn2'):ex?'or':'gn2')+'">'+toman(tot)+'</b></div><div class="mnav"><button data-a="incprev">‹ سال قبل</button><button class="me" data-a="incnow">سال جاری</button><button data-a="incnext">سال بعد ›</button></div><div class="days">'+rows+'</div>';
  window.scrollTo(0,0);
}
function dkMonth(m){
  im=m;cur=null;view="inc";imode="dk";bar.style.display="none";var inc=isum(m),exs=esum(m),rem=inc-exs,gs=goldSum(m),sv=svSum(m);
  function row(l,v,c){return'<tr><th>'+l+'</th><td class="'+(c||"")+'">'+v+'</td></tr>'}
  app.innerHTML=topBar('<button class="back" data-a="inc">‹ ماه‌های سال</button>')+'<h1>دخل و خرج '+MN[m-1]+' '+fd(iy)+'</h1><table class="tb adt">'+row("درآمد",toman(inc),"gn2")+row("خرج‌کرد",toman(exs),"or")+row("مانده (درآمد منهای خرج‌کرد)",toman(rem),rem<0?"neg":"gn2")+row("پس‌انداز",sv.t?toman(sv.t)+(sv.u?" ("+fd(sv.u)+" دلار)":""):"—")+row("طلا",goldTxt(gs)||"—")+'</table><p class="mu">پس‌انداز و خرید طلا جزو خرج‌کرد حساب می‌شوند و جداگانه هم نمایش داده شده‌اند.</p>';
  window.scrollTo(0,0);
}
function expMonth(m){
  im=m;eid=null;ek=[];cur=null;view="inc";imode="exp";bar.style.display="none";var a=earr(m);
  app.innerHTML=topBar('<button class="back" data-a="inc">‹ ماه‌های سال</button>')+'<h1>خرج‌کرد '+MN[m-1]+' '+fd(iy)+'</h1><div class="box2"><div class="sh">جمع خرج‌کرد این ماه</div><b class="or">'+toman(esum(m))+'</b></div>'+newBtn("newexp","ثبت خرج‌کرد جدید")+
  '<div class="list">'+(a.length?a.map(function(r){var ch=(r.k||[]).map(function(c){var x=ekName(c);if(c==="gd"&&r.g){var gt=GT.filter(function(g){return g[0]===r.g.t})[0];x+=": "+(gt?gt[1]:"")+(r.g.w?" — "+fd(r.g.w)+(r.g.t==="coin"?" عدد":" گرم"):"")}if(c==="sv"&&r.sv)x+=": "+(r.sv==="usd"?"دلاری"+(r.usd?" — "+fd(r.usd)+" دلار":""):"ریالی");return'<span class="chip" style="background:#E07B16;color:#fff">'+esc(x)+'</span>'}).join("");return'<div class="t adc" data-eid="'+r.id+'"><div style="display:flex;gap:8px;align-items:flex-start"><div class="b"><div class="ti or">'+toman(r.amt)+'</div>'+(r.d?'<div class="meta"><span>تاریخ: '+esc(r.d)+'</span></div>':'')+'</div><button class="x" data-a="expedit" aria-label="ویرایش">✎</button><button class="x" data-a="expdel" aria-label="حذف">×</button></div>'+(ch?'<div class="chips">'+ch+'</div>':'')+'</div>'}).join(""):'<div class="empty">برای این ماه خرج‌کردی ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}
function expForm(m,id){
  im=m;eid=id||null;cur=null;view="inc";imode="exp";bar.style.display="none";
  var r=id?earr(m).filter(function(x){return x.id===id})[0]:null;ek=r&&r.k?r.k.slice():[];eg=r&&r.g?r.g.t:null;ew=r&&r.g?(r.g.w||""):"";es=r?(r.sv||null):null;eusd=r?(r.usd||""):"";
  app.innerHTML=topBar('<button class="back" data-a="formback" data-w="exp">‹ بازگشت</button>')+'<h1>'+(id?'ویرایش خرج‌کرد':'ثبت خرج‌کرد جدید')+'</h1><p class="sub">'+MN[m-1]+' '+fd(iy)+'</p><div class="add"><div class="chips" id="ekc">'+ekChips()+'</div><div id="egb" class="fg">'+egHtml()+'</div><label class="lb">تاریخ (اختیاری)<input id="exd" class="dp" readonly placeholder="انتخاب تاریخ"></label><label class="lb">مبلغ (تومان)<input id="exa" inputmode="numeric" data-money="1" autocomplete="off"><span class="at"></span></label><p class="mu" id="exe" style="color:var(--warn);margin:0"></p><button class="go" data-a="expsave">'+(id?'ذخیره تغییرات':'ثبت')+'</button></div>';
  if(r){document.getElementById("exd").value=r.d||"";document.getElementById("exa").value=r.amt;var at=document.getElementById("exa").parentNode.querySelector(".at");if(at)at.textContent=moneyTxt(r.amt)}
  window.scrollTo(0,0);
}
function expSave(){
  var am=num(document.getElementById("exa").value),d=document.getElementById("exd").value.trim();
  if(!am){document.getElementById("exe").textContent="مبلغ را به تومان وارد کنید.";return}
  var o={amt:am,d:d,k:ek.slice()};
  if(ek.indexOf("gd")>-1&&eg)o.g={t:eg,w:ew};
  if(ek.indexOf("sv")>-1&&es){o.sv=es;if(es==="usd"&&eusd)o.usd=eusd}
  store.exp=store.exp||{};var a=store.exp[ikey(im)]=store.exp[ikey(im)]||[];
  if(eid){a.forEach(function(r){if(r.id===eid){r.amt=o.amt;r.d=o.d;r.k=o.k;delete r.g;delete r.sv;delete r.usd;if(o.g)r.g=o.g;if(o.sv)r.sv=o.sv;if(o.usd)r.usd=o.usd}})}else{o.id=Date.now();a.push(o)}
  save();expMonth(im);
}

/* ===== colleague listings ===== */
var CST=["کلنگی","آپارتمان","اداری یا تجاری","زمین باغی","ویلا خارج از شهر","سایر"],CRU=["مسکونی","تجاری","اداری","سایر"],CRS=["آپارتمان","مستقل"],col=null,colId=null,colTab="sale";
function cin(k,lb,o){o=o||{};var v=col[k]||"";return'<label class="lb">'+lb+'<input data-c="'+k+'"'+(o.dp?' class="dp" readonly placeholder="انتخاب تاریخ"':'')+(o.tel?' type="tel" inputmode="tel" dir="ltr"':'')+(o.money?' inputmode="numeric" data-money="1"':'')+' value="'+esc(v)+'" autocomplete="off">'+(o.money?'<span class="at">'+moneyTxt(v)+'</span>':'')+'</label>'}
function cpk(k,lb){return pkF(k,lb,col[k]||"",{c:k})}
function chp(act,list,cur2){return'<div class="chips">'+list.map(function(x){return'<button type="button" class="chip" data-a="'+act+'" data-v="'+x+'" aria-pressed="'+(cur2===x)+'">'+x+'</button>'}).join("")+'</div>'}
function colFields(){
  var sale=col.k==="sale",h='<div class="r2">'+cin("ag","نام املاک")+cin("adv","نام مشاور")+'</div><div class="r2">'+cin("ph","شماره تماس",{tel:1})+cin("dt","تاریخ اعلام فایل",{dp:1})+'</div>';
  if(sale){var nb=col.t==="زمین باغی"||col.t==="کلنگی";h+=cin("price","قیمت (تومان)",{money:1})+'<div class="r3">'+cin("area","متراژ")+(nb?'':cpk("yr","سال ساخت")+cpk("fl","طبقه"))+'</div><div class="r1">'+cin("front","طول بر ملک")+'</div>'}
  else{h+='<div class="r3">'+cin("area","متراژ")+cpk("fl","طبقه")+cin("unit","واحد")+'</div><div class="r2">'+(col.u==="مسکونی"?cin("beds","تعداد خواب"):'<div></div>')+'<div class="lb">&nbsp;<button type="button" class="chip ck" data-a="colreno" aria-pressed="'+!!col.reno+'" style="width:100%;padding:9px">بازسازی‌شده</button></div></div><div class="r1">'+cin("addr","آدرس")+'</div><div class="sh">قیمت (رهن و اجاره)</div><div class="fg" id="amts">'+amts()+'</div>'}
  return h+'<label class="lb">توضیحات<textarea data-c="desc" rows="3" placeholder="توضیحات">'+esc(col.desc||"")+'</textarea></label><button class="go" data-a="colsave">'+(colId?'ذخیره تغییرات':'ثبت آگهی همکار')+'</button>';
}
function colDraw(){
  var h='<div class="sh">نوع معامله</div>'+chp("colk",["فروش","رهن و اجاره"],col.k==="sale"?"فروش":col.k==="rent"?"رهن و اجاره":"");
  if(col.k==="sale")h+='<div class="sh">نوع ملک</div>'+chp("colt",CST,col.t);
  if(col.k==="rent"){h+='<div class="sh">کاربری</div>'+chp("colu",CRU,col.u);if(col.u==="مسکونی")h+=chp("cols",CRS,col.s)}
  if((col.k==="sale"&&col.t)||(col.k==="rent"&&col.u&&(col.u!=="مسکونی"||col.s))){if(col.k==="rent"&&!af.t.re)af.t.re={};h+=colFields()}
  document.getElementById("colbody").innerHTML=h;
}
function colForm(id){
  colId=id||null;var x=id?(store.col||[]).filter(function(y){return y.id===id})[0]:null;
  col=x?JSON.parse(JSON.stringify(x)):{k:"",t:"",u:"",s:"",reno:false};af=newAf();af.t={};if(x&&x.re)af.t.re=JSON.parse(JSON.stringify(x.re));
  app.innerHTML=topBar('<button class="back" data-a="col">‹ آگهی همکار</button>')+'<h1>'+(id?'ویرایش آگهی همکار':'ثبت آگهی همکار')+'</h1><div class="add" id="colbody"></div>';
  colDraw();window.scrollTo(0,0);
}
function colSave(){
  if(!col.k||(col.k==="sale"&&!col.t)||(col.k==="rent"&&!col.u))return;
  if(!(col.ag||"").trim()&&!(col.adv||"").trim()&&!(col.ph||"").trim()){var f=document.querySelector('[data-c="ag"]');if(f)f.focus();return}
  var o=JSON.parse(JSON.stringify(col)),pj=parseJ(o.dt||"");o.sd=pj?iso(j2g(pj[0],pj[1],pj[2])):TODAY;
  if(o.k==="rent")o.re=JSON.parse(JSON.stringify(af.t.re||{}));
  store.col=store.col||[];
  if(colId){o.id=colId;store.col=store.col.map(function(y){return y.id===colId?o:y})}else{o.id=Date.now();store.col.push(o)}
  save();colTab=o.k;colList();
}
function colCard(x){
  var rows=[],sale=x.k==="sale";function row(l,v,c){if(v)rows.push('<tr><th>'+l+'</th><td'+(c?' class="'+c+'"':'')+'>'+v+'</td></tr>')}
  row("نوع",esc(sale?"فروش — "+x.t:"رهن و اجاره — "+x.u+(x.s?" ("+x.s+")":"")));row("نام املاک",esc(x.ag));row("نام مشاور",esc(x.adv));row("شماره تماس",x.ph?'<span dir="ltr">'+esc(x.ph)+'</span>':"");row("تاریخ اعلام",esc(x.dt));
  if(sale)row("قیمت",x.price?mon(x.price):"","rd");else{var o=x.re||{},m=mtxt(["re","","e"],o);row("قیمت",m?esc(m)+(o.cv?'<div class="mu">قابل تبدیل'+(o.mn||o.mx?' (رهن از '+mon(o.mn||"؟")+' تا '+mon(o.mx||"؟")+')':'')+'</div>':''):"","rd")}
  row("متراژ",esc(x.area));row("سال ساخت",esc(x.yr));row("طبقه",esc(x.fl));row("واحد",esc(x.unit));row("تعداد خواب",esc(x.beds));row("بازسازی‌شده",x.reno?"✓":"");row("طول بر ملک",esc(x.front));row("آدرس",esc(x.addr));row("توضیحات",esc(x.desc));
  return'<div class="adw" data-cid="'+x.id+'"><div class="adh"><span class="mu">'+esc(x.dt||"")+'</span><span class="sp"></span><button class="x" data-a="coledit" aria-label="ویرایش">✎</button><button class="x" data-a="coldel" aria-label="حذف">×</button></div><table class="tb adt">'+rows.join("")+'</table></div>';
}
function colList(){
  cur=null;view="ads";bar.style.display="none";
  var a=(store.col||[]).filter(function(x){return x.k===colTab}).sort(function(p,q){return p.sd<q.sd?1:p.sd>q.sd?-1:q.id-p.id});
  app.innerHTML=topBar('<button class="back" data-a="ads">🏷 آگهی‌های من</button>')+'<h1>آگهی همکار</h1><div class="chips" style="margin-bottom:8px"><button class="chip" data-a="coltab" data-v="sale" aria-pressed="'+(colTab==="sale")+'">فروش</button><button class="chip" data-a="coltab" data-v="rent" aria-pressed="'+(colTab==="rent")+'">رهن و اجاره</button></div>'+newBtn("colnew","ثبت آگهی همکار")+'<p class="mu">فایل‌ها از جدید به قدیم نمایش داده می‌شوند.</p><div class="list">'+(a.length?a.map(colCard).join(""):'<div class="empty">آگهی همکاری ثبت نشده است.</div>')+'</div>';
  window.scrollTo(0,0);
}

/* ===== file finding: mine / with colleague / table + detail ===== */
function ffT(){return ffk==="fr"?"فایل‌های معرفی‌شده توسط مشتری":"فایل‌یابی من"}
var ffwc=false,ffnOrig="";
function ffHome(){
  cur=null;view="ff";bar.style.display="none";
  app.innerHTML=topBar('<button class="back" data-a="menu">☰ منو</button>')+'<h1>فایل‌یابی</h1><div class="days"><button class="mi" data-a="ffk" data-w="ff"><span class="g"><div class="n">🔎 فایل‌یابی من</div><div class="dt">فایل‌هایی که خودتان پیدا کرده‌اید</div></span></button><button class="mi" data-a="ffk" data-w="fr"><span class="g"><div class="n">🤝 فایل‌های معرفی‌شده توسط مشتری</div><div class="dt">فایل‌هایی که مشتریان معرفی کرده‌اند</div></span></button></div>';
}
function ffMonth(m){
  fm=m;fid=null;cur=null;view="ff";bar.style.display="none";var a=farr(fkey(fy,m));
  app.innerHTML=topBar('<button class="back" data-a="ff">‹ ماه‌های سال</button>')+'<h1>'+ffT()+' '+MN[m-1]+' '+fd(fy)+'</h1><div class="box2"><div class="sh">تعداد فایل‌های این ماه</div><b>'+fd(a.length)+' فایل</b></div>'+newBtn("newff",ffk==="fr"?"ثبت فایل معرفی‌شده":"ثبت فایل‌یابی")+
  (a.length?'<div style="overflow-x:auto"><table class="tb"><tr><th>نام مالک</th><th>منطقه</th><th>متراژ</th><th>تاریخ</th></tr>'+a.map(function(r){return'<tr class="clk" data-a="ffview" data-fid="'+r.id+'"><td>'+esc(r.owner||r.cust||"—")+(r.wc?' 🤝':'')+'</td><td>'+esc(r.area||"")+'</td><td>'+esc(r.m||"")+'</td><td>'+esc(r.fdt||"")+'</td></tr>'}).join("")+'</table></div><p class="mu">برای دیدن جزئیات کامل، روی هر ردیف بزنید.</p>':'<div class="empty">برای این ماه فایلی ثبت نشده است.</div>');
  window.scrollTo(0,0);
}
function ffView(id){
  var r=farr(fkey(fy,fm)).filter(function(x){return x.id===id})[0];if(!r){ffMonth(fm);return}
  cur=null;view="ff";bar.style.display="none";ffnOrig=r.note||"";var rows=[];
  function row(l,v){if(v)rows.push('<tr><th>'+l+'</th><td>'+v+'</td></tr>')}
  row("نام مالک",esc(r.owner));row("شماره تماس",r.phone?'<span dir="ltr">'+esc(r.phone)+'</span>':"");row("مشتری معرف",esc(r.cust));row("فایل‌یابی با همکار",esc(r.colh));row("منطقه",esc(r.area));row("کاربری",esc(r.use));row("متراژ",esc(r.m));row("تاریخ",esc(r.fdt));row("تاریخ تحویل",esc(r.deliv));row("آدرس",esc(r.addr));
  app.innerHTML=topBar('<button class="back" data-a="ffback">‹ جدول '+ffT()+'</button>')+'<h1>'+esc(r.owner||r.area||r.cust||"فایل")+'</h1><div class="adw" data-fid="'+id+'"><table class="tb adt">'+rows.join("")+'</table><div class="adh" style="border-top:1px solid var(--line);border-bottom:0"><button class="go" data-a="ffedit" style="flex:1">ویرایش</button><button class="chip" data-a="ffdel">حذف</button></div></div>'+
  '<div class="box2" style="margin-top:12px"><div class="sh">یادداشتی برای این فایل‌یابی وارد کنید</div><textarea id="ffn" rows="3" placeholder="یادداشت...">'+esc(r.note||"")+'</textarea><div class="row" id="ffnb" style="display:none;margin-top:8px"><button class="go" data-a="ffnok" data-i="'+id+'">ذخیره</button><button class="chip" data-a="ffncancel">انصراف</button></div></div>';
  window.scrollTo(0,0);
}
function ffForm(m,id){
  fm=m;fid=id||null;cur=null;view="ff";bar.style.display="none";
  var r=id?farr(fkey(fy,m)).filter(function(x){return x.id===id})[0]:null;ffwc=!!(r&&r.wc);
  app.innerHTML=topBar('<button class="back" data-a="formback" data-w="ff">‹ بازگشت</button>')+'<h1>'+(id?'ویرایش':'ثبت')+' '+ffT()+'</h1><p class="sub">'+MN[m-1]+' '+fd(fy)+'</p>'+
  '<div class="add">'+(ffk==="fr"?'<div class="r1">'+ffI("ff_c","نام مشتری معرف")+'</div>':'')+'<div class="r2">'+ffI("ff_d","تاریخ","dp")+ffI("ff_t","تاریخ تحویل","dp")+'</div><div class="r2">'+ffI("ff_a","منطقه")+pkF("ffu","کاربری ملک",r?(r.use||""):"",{id:"ff_u"})+'</div><div class="r2">'+ffI("ff_m","متراژ")+ffI("ff_p","شماره تماس","tel")+'</div><div class="r2">'+ffI("ff_o","نام مالک")+ffI("ff_r","آدرس")+'</div>'+
  '<div class="r2"><button type="button" class="chip ck" data-a="ffwc" aria-pressed="'+ffwc+'" style="padding:10px">🤝 فایل‌یابی با همکار</button><input id="ff_h" placeholder="نام همکار" autocomplete="off" style="display:'+(ffwc?'block':'none')+'"></div><button class="go" id="ffsv" data-a="ffsave">'+(id?'ذخیره تغییرات':'ثبت')+'</button></div>';
  if(r){var s=function(i,v){var e=document.getElementById(i);if(e)e.value=v||""};s("ff_c",r.cust);s("ff_d",r.fdt);s("ff_t",r.deliv);s("ff_a",r.area);s("ff_m",r.m);s("ff_p",r.phone);s("ff_o",r.owner);s("ff_r",r.addr);s("ff_h",r.colh)}
  window.scrollTo(0,0);
}
function ffSave(){
  var g=function(i){var e=document.getElementById(i);return e?e.value.trim():""},r={cust:g("ff_c"),fdt:g("ff_d"),deliv:g("ff_t"),area:g("ff_a"),use:g("ff_u"),m:g("ff_m"),phone:g("ff_p"),owner:g("ff_o"),addr:g("ff_r"),wc:ffwc,colh:ffwc?g("ff_h"):""};
  if(!r.area&&!r.owner&&!r.phone&&!r.cust){document.getElementById("ff_a").focus();return}
  var pj=parseJ(r.fdt),y=fy,m=fm;if(pj){y=pj[0];m=pj[1]}
  store[ffk]=store[ffk]||{};
  if(fid){var old=store[ffk][fkey(fy,fm)]||[],ex=old.filter(function(x){return x.id===fid})[0];if(ex&&ex.note)r.note=ex.note;store[ffk][fkey(fy,fm)]=old.filter(function(x){return x.id!==fid});r.id=fid}else r.id=Date.now();
  (store[ffk][fkey(y,m)]=store[ffk][fkey(y,m)]||[]).push(r);
  save();fy=y;ffMonth(m);
}

/* ===== ticker on home ===== */
var TK=["حتماً در پایان هر روز پشتیبان‌گیری جدیدی انجام دهید","مشاور پلاس هر چیزی که ممکن است یادتان برود، یادتان می‌اندازد","با ثبت آگهی‌های خود در مشاور پلاس، وقتی مشتری تماس می‌گیرد و اطلاعات آگهی را فراموش کرده‌اید، دسترسی سریع‌تری به پیدا کردن آگهی دارید و همچنین وقتی‌هایی که دفتر نیستید و به شماره مالک آگهی خودتان نیاز دارید، همه چیز در دسترس شماست"],tki=0,tkTok=0;
function tickStart(){
  var tok=++tkTok;
  function run(){
    if(tok!==tkTok)return;var el=document.getElementById("tkt");if(!el||!el.parentNode)return;
    el.textContent=TK[tki%TK.length];tki++;
    var bw=el.parentNode.clientWidth||200,tw=el.scrollWidth||200,dur=(bw+tw)/55*1000,go=function(){setTimeout(run,2000)};
    if(el.animate){var an=el.animate([{transform:"translateX("+(-tw)+"px)"},{transform:"translateX("+bw+"px)"}],{duration:dur,easing:"linear",fill:"forwards"});an.onfinish=go}else setTimeout(go,dur);
  }
  run();
}
function wkInject(){
  if(!app.querySelector)return;var p=app.querySelector("p.sub");if(!p||!p.parentNode)return;
  var w=document.createElement("div");w.className="wkr";p.parentNode.insertBefore(w,p);w.appendChild(p);
  var t=document.createElement("div");t.className="tkr";t.innerHTML='<div class="tkt" id="tkt"></div>';w.appendChild(t);tickStart();
}
var __wk=week;week=function(){__wk();wkInject()};
var __aw=adsWeek;adsWeek=function(){__aw();if(app.querySelector){var t=app.querySelector(".top");if(t){var b=document.createElement("button");b.className="back";b.setAttribute("data-a","col");b.textContent="🤝 آگهی همکار";t.appendChild(b)}}};

/* ===== handlers ===== */
app.addEventListener("input",function(e){
  var t=e.target;
  if(t.dataset&&t.dataset.c&&col)col[t.dataset.c]=t.value;
  else if(t.id==="cabm"){var h=t.parentNode.querySelector('input[type=hidden]');if(h){h.value=t.value;try{h.dispatchEvent(new Event("input",{bubbles:true}))}catch(x){}}}
  else if(t.id==="ew")ew=t.value;
  else if(t.id==="eusd")eusd=t.value;
  else if(t.id==="ffn"){var b=document.getElementById("ffnb");if(b)b.style.display=t.value!==ffnOrig?"flex":"none"}
});
app.addEventListener("click",function(e){
  var b=e.target.closest("[data-a]");if(!b||lpFired)return;var a=b.dataset.a;
  if(a==="pick"){
    var key=b.dataset.o,hid=b.parentNode.querySelector('input[type=hidden]');
    pickSheet(key,b.dataset.t,hid.value,function(x){var v=x[0];
      if(key==="cab"){var m=document.getElementById("cabm");if(v==="__m"){m.style.display="block";v=m.value;b.textContent="وارد کردن دستی";m.focus()}else{m.style.display="none";b.textContent=x[1]}}else b.textContent=x[1];
      hid.value=v;b.classList.add("has");try{hid.dispatchEvent(new Event("input",{bubbles:true}))}catch(er){}});
  }
  else if(a==="mcopy"){var mm=document.getElementById("mcm"),tx=b.dataset.c;try{navigator.clipboard.writeText(tx).then(function(){mm.textContent="نام شهر کپی شد ✓"}).catch(function(){mm.textContent="نام شهر: "+tx})}catch(er){mm.textContent="نام شهر: "+tx}}
  else if(a==="dkm")dkMonth(+b.dataset.m);
  else if(a==="egt"){eg=eg===b.dataset.k?null:b.dataset.k;document.getElementById("egb").innerHTML=egHtml()}
  else if(a==="esv"){es=es===b.dataset.k?null:b.dataset.k;document.getElementById("egb").innerHTML=egHtml()}
  else if(a==="col"){colList()}
  else if(a==="coltab"){colTab=b.dataset.v;colList()}
  else if(a==="colnew")colForm();
  else if(a==="coledit")colForm(+b.closest("[data-cid]").dataset.cid);
  else if(a==="coldel"){var cid=+b.closest("[data-cid]").dataset.cid;modal("این آگهی همکار حذف شود؟",function(){store.col=(store.col||[]).filter(function(x){return x.id!==cid});save();colList()},function(){},"بله، حذف شود")}
  else if(a==="colk"){var v1=b.dataset.v==="فروش"?"sale":"rent";if(col.k!==v1){col.k=v1;col.t="";col.u="";col.s=""}colDraw()}
  else if(a==="colt"){col.t=b.dataset.v;colDraw()}
  else if(a==="colu"){col.u=b.dataset.v;if(col.u!=="مسکونی")col.s="";colDraw()}
  else if(a==="cols"){col.s=b.dataset.v;colDraw()}
  else if(a==="colreno"){col.reno=!col.reno;b.setAttribute("aria-pressed",col.reno)}
  else if(a==="colsave")colSave();
  else if(a==="ffview")ffView(+b.dataset.fid);
  else if(a==="ffback")ffMonth(fm);
  else if(a==="ffwc"){ffwc=!ffwc;b.setAttribute("aria-pressed",ffwc);var hh=document.getElementById("ff_h");hh.style.display=ffwc?"block":"none";if(ffwc)hh.focus()}
  else if(a==="ffnok"){var id=+b.dataset.i,tv=document.getElementById("ffn").value;farr(fkey(fy,fm)).forEach(function(r){if(r.id===id)r.note=tv});save();ffnOrig=tv;document.getElementById("ffnb").style.display="none";toast(true,"یادداشت ذخیره شد ✓")}
  else if(a==="ffncancel"){document.getElementById("ffn").value=ffnOrig;document.getElementById("ffnb").style.display="none"}
});
week();
