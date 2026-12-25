/* «Сөз астары» курсының ортақ бөлігі: аккаунт, нәтижені сақтау, Шатасбай (жіп шумағы) */
const SB_CFG=/*__SUPABASE__*/null, LOGIN_DOMAIN="oqushy.tilkz.app";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const store={get(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let sb=null, USER=null, NAME="", TEACHER=false;

/* Шатасбай: ұпайы көбейген сайын шумағы қалыңдайды */
function knot(mood="sly",loops=9){
  let d=""; const N=loops*46;
  for(let i=0;i<=N;i++){ const t=i/N*Math.PI*2*loops, a=t*1.0+Math.sin(t*.37)*.9, r=36*(.62+.38*Math.abs(Math.sin(t*.61+.6))), x=50+r*Math.cos(a), y=50+r*.94*Math.sin(a*1.13+.4); d+=(i?"L":"M")+x.toFixed(1)+" "+y.toFixed(1); }
  const eye=(x,o)=>`<circle cx="${x}" cy="46" r="10" fill="#fff" stroke="#16233A" stroke-width="1.5"/><circle cx="${x+o}" cy="${mood==="sad"?49:46}" r="4.4" fill="#16233A"/>`;
  const brow=mood==="sad"?`<path d="M26 37l15-5M74 37l-15-5"/>`:mood==="sly"?`<path d="M27 31l15 5M73 31l-15 5"/>`:`<path d="M27 31q7-5 14 0M59 31q7-5 14 0"/>`;
  const mouth=mood==="sad"?`<path d="M42 69q8-7 16 0"/>`:mood==="joy"?`<path d="M38 62q12 16 24 0z" fill="#fff"/>`:`<path d="M41 65q9 7 18-2"/>`;
  return `<svg class="knot" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="33" fill="var(--yarn)" opacity=".22"/><path d="${d}" fill="none" stroke="var(--yarn)" stroke-width="2.6" stroke-linejoin="round"/><path d="M78 74q8 14 20 10" fill="none" stroke="var(--yarn)" stroke-width="2.6" stroke-linecap="round"/><g fill="none" stroke="#16233A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${brow}</g>${eye(38,mood==="sly"?2:0)}${eye(62,mood==="sly"?2:0)}<g fill="none" stroke="#16233A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${mouth}</g></svg>`;
}

/* ---------- аккаунт ---------- */
const normPhone=v=>{let d=(v||"").replace(/\D/g,"");if(d.length===11&&d[0]==="8")d="7"+d.slice(1);if(d.length===10)d="7"+d;return /^7\d{10}$/.test(d)?d:null;};
const loginEmail=v=>{v=v.trim().toLowerCase();if(v.includes("@"))return v;if(!/[a-z]/.test(v)){const p=normPhone(v);if(p)v=p;}return v+"@"+LOGIN_DOMAIN;};
async function whoami(user){
  USER=user; NAME=""; TEACHER=false;
  try{const r=await sb.from("teachers").select("user_id").eq("user_id",user.id).maybeSingle();TEACHER=!!r.data;}catch(e){}
  try{const r=await sb.from("students").select("first_name").eq("user_id",user.id).maybeSingle();NAME=(r.data&&r.data.first_name)||"";}catch(e){}
}
async function connect(){
  if(!(SB_CFG&&window.supabase)) return;
  sb=window.supabase.createClient(SB_CFG.url,SB_CFG.key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:"tilkz-auth"}});
  try{const {data:{session}}=await sb.auth.getSession();if(session)await whoami(session.user);}catch(e){console.warn(e);}
}
function openAuth(mode,done){
  let dlg=$("#authDlg"); if(!dlg){dlg=document.createElement("dialog");dlg.id="authDlg";document.body.append(dlg);}
  const reg=mode==="reg";
  dlg.innerHTML=`<h2>${reg?"Регистрация":"Вход"}</h2><p class="muted">Учитель увидит твой результат.</p>
  <form class="af" novalidate>${reg?`<div class="row2"><label>Имя<input name="first_name" maxlength="60" autocomplete="given-name"></label><label>Фамилия<input name="last_name" maxlength="60" autocomplete="family-name"></label></div>
    <label>Класс<select name="grade"><option value="" selected disabled>Выбери класс</option>${[4,5,6,7,8,9,10,11].map(n=>`<option value="${n}">${n} класс</option>`).join("")}</select></label>
    <label>Твой номер WhatsApp<input name="phone" type="tel" inputmode="tel" autocomplete="username" placeholder="+7 701 123 45 67"><small>Нет своего номера? Укажи номер родителей. Этот номер – твой логин.</small></label>
    <label>Номер WhatsApp родителей<input name="parent_phone" type="tel" inputmode="tel" autocomplete="off" placeholder="+7 701 123 45 67"></label>
    <label>Придумай пароль<input name="password" type="password" autocomplete="new-password"><small>Не меньше 6 символов. Запиши его, чтобы не забыть.</small></label>
    <small>Регистрируясь, ты и родители соглашаетесь с <a href="/privacy/" target="_blank" rel="noopener">политикой конфиденциальности</a>.</small>`
   :`<label>Логин или номер WhatsApp<input name="login" autocomplete="username" autocapitalize="none" spellcheck="false"></label><label>Пароль<input name="password" type="password" autocomplete="current-password"></label>`}
    <p class="err" role="alert"></p><button class="btn primary block" type="submit">${reg?"Зарегистрироваться":"Войти"}</button>
    <button class="link" type="button" data-sw>${reg?"У меня есть аккаунт. Войти":"Нет аккаунта. Зарегистрироваться"}</button><button class="link" type="button" data-x>Закрыть</button></form>`;
  $("[data-sw]",dlg).onclick=()=>openAuth(reg?"login":"reg",done); $("[data-x]",dlg).onclick=()=>dlg.close();
  $("form",dlg).onsubmit=async e=>{
    e.preventDefault(); const f=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,String(v).trim()])), b=$("[type=submit]",dlg), lab=b.textContent;
    const fail=m=>{$(".err",dlg).textContent=m;b.disabled=false;b.textContent=lab;}, NET="Нет связи. Проверь интернет и попробуй ещё раз.";
    if(!sb) return fail(NET); $(".err",dlg).textContent=""; b.disabled=true; b.textContent="Подожди…";
    try{ let r;
      if(!reg){ if(!f.login||!f.password) return fail("Введи логин и пароль.");
        r=await sb.auth.signInWithPassword({email:loginEmail(f.login),password:f.password}); if(r.error) return fail(/fetch|network/i.test(r.error.message)?NET:"Неверный логин или пароль."); }
      else{ if(!f.first_name||!f.last_name||!f.grade||!f.password) return fail("Заполни все поля.");
        const ph=normPhone(f.phone),pp=normPhone(f.parent_phone); if(!ph) return fail("Проверь свой номер. Пример: +7 701 123 45 67"); if(!pp) return fail("Проверь номер родителей. Пример: +7 701 123 45 67");
        if(f.password.length<6) return fail("Пароль должен быть не короче 6 символов.");
        const l=await sb.rpc("login_available",{p_login:ph}); if(l.error) return fail(NET); if(!l.data) return fail("С этим номером уже есть аккаунт. Нажми «Войти».");
        r=await sb.auth.signUp({email:loginEmail(ph),password:f.password,options:{data:{role:"student",mode:"open",phone:ph,parent_phone:pp,first_name:f.first_name,last_name:f.last_name,grade:f.grade,consent:"true"}}});
        if(r.error) return fail(/fetch|network/i.test(r.error.message)?NET:"Не получилось зарегистрироваться. Проверь данные и попробуй ещё раз."); if(!r.data.session) return fail("Регистрация не завершена. Напиши учителю."); }
      await whoami(r.data.user); dlg.close(); done();
    }catch(x){console.warn(x);fail(NET);}
  };
  if(!dlg.open) dlg.showModal();
}

/* ---------- нәтижені сақтау: attempts / answers (мұғалім кабинеті соны оқиды). Байланыс үзілсе, кезекте күтеді ---------- */
function recorder(bank){
  const key=()=>`${bank}-rec:${USER?USER.id:"guest"}`; let R=null, busy=null, again=false;
  const load=()=>R||(R=store.get(key())||{attempt:null,dirty:{},fin:null}), keep=()=>store.set(key(),R);
  const api={
    reset(){ load(); if(Object.keys(R.dirty).length||R.fin) return api.flush().then(ok=>{ if(ok){R={attempt:null,dirty:{},fin:null};keep();} return ok; }); R={attempt:null,dirty:{},fin:null}; keep(); return Promise.resolve(true); },
    add(row){ if(!USER) return; load().dirty[row.item_id]={level:1,...row}; keep(); api.flush(); },
    finish(first,total){ if(!USER) return Promise.resolve(false); load().fin={first_correct:first,total,finished_at:new Date().toISOString()}; keep(); return api.flush(); },
    flush(){ if(!USER||!sb) return Promise.resolve(false); if(busy){again=true;return busy;}
      busy=(async()=>{ load(); do{ again=false; const rows=Object.values(R.dirty); if(!rows.length&&!R.fin) break;
          if(!R.attempt){ const {data,error}=await sb.from("attempts").insert({bank_id:bank,mode:"practice"}).select("id").single(); if(error) throw error; R.attempt=data.id; keep(); }
          if(rows.length){ const now=new Date().toISOString(); const {error}=await sb.from("answers").upsert(rows.map(r=>({...r,attempt_id:R.attempt,bank_id:bank,updated_at:now}))); if(error) throw error; rows.forEach(r=>{if(R.dirty[r.item_id]===r) delete R.dirty[r.item_id];}); keep(); }
          if(R.fin&&!Object.keys(R.dirty).length){ const {error}=await sb.from("attempts").update(R.fin).eq("id",R.attempt); if(error) throw error; R.fin=null; keep(); }
        }while(again||Object.keys(R.dirty).length); return true;
      })().catch(e=>{console.warn(e);return false;}).finally(()=>{busy=null;}); return busy; }
  };
  addEventListener("online",()=>api.flush()); return api;
}

/* ---------- сөздің осы сөйлемдегі аудармасы ----------
   GLOSS: «тіркес немесе сөз» → орысша мағынасы (content/astar-N.json, gloss). Ең ұзын тіркес бірінші сәйкеседі, сондықтан
   «құлағына ілмеді» бір бүтін болып аударылады. Тінтуір: жақындатқанда. Саусақ: мәтінде басқанда, батырма ішінде ұстап тұрғанда. */
/* HIDE – қазір сұралып тұрған тіркестер: аудармасы жауап бергеннен кейін ғана ашылады (hide өрісі) */
let GLOSS={}, HIDE=new Set(); const LOCK="Это спрашивают в задании. Перевод откроется после ответа.";
function kk(s){
  s=String(s); const T=[...s.matchAll(/[\p{L}\p{N}-]+/gu)].map(m=>({t:m[0].toLowerCase(),a:m.index,b:m.index+m[0].length})); let out="", pos=0;
  for(let i=0;i<T.length;){ let n=Math.min(7,T.length-i), hit="", key="";
    for(;n>0;n--){ let ok=true; for(let k=i;k<i+n-1;k++) if(s.slice(T[k].b,T[k+1].a)!==" "){ok=false;break;} if(!ok) continue;
      key=T.slice(i,i+n).map(x=>x.t).join(" "); hit=GLOSS[key]||""; if(hit) break; }
    if(!hit){ i++; continue; }
    out+=esc(s.slice(pos,T[i].a))+`<span class="w" data-ru="${esc(HIDE.has(key)?LOCK:hit)}">${esc(s.slice(T[i].a,T[i+n-1].b))}</span>`; pos=T[i+n-1].b; i+=n; }
  return out+esc(s.slice(pos));
}
(()=>{ const tip=document.createElement("div"); tip.id="tip"; tip.setAttribute("role","tooltip"); tip.hidden=true; document.body.append(tip);
  let on=null, hold=null, eat=false;
  const hide=()=>{ on&&on.classList.remove("on"); on=null; tip.hidden=true; };
  const show=(w,x,y)=>{ hide(); on=w; w.classList.add("on"); tip.textContent=w.dataset.ru; tip.hidden=false;
    const R=[...w.getClientRects()], r=R.find(q=>x>=q.left-2&&x<=q.right+2&&y>=q.top-2&&y<=q.bottom+2)||R[0], t=tip.getBoundingClientRect();
    tip.style.left=Math.max(8,Math.min(innerWidth-t.width-8,r.left+r.width/2-t.width/2))+"px"; tip.style.top=(r.top-t.height-8<8?r.bottom+8:r.top-t.height-8)+"px"; };
  const W=e=>e.target.closest&&e.target.closest(".w");
  document.addEventListener("pointerover",e=>{ if(e.pointerType!=="mouse") return; const w=W(e); if(!w) hide(); else if(w!==on) show(w,e.clientX,e.clientY); });
  document.documentElement.addEventListener("pointerleave",hide);
  document.addEventListener("pointerdown",e=>{ eat=false; clearTimeout(hold); if(e.pointerType==="mouse") return; const w=W(e); hide(); if(w&&w.closest("button")) hold=setTimeout(()=>{eat=true;show(w,e.clientX,e.clientY);},380); });
  for(const n of ["pointerup","pointercancel"]) document.addEventListener(n,()=>clearTimeout(hold));
  document.addEventListener("contextmenu",e=>{ if(W(e)&&e.target.closest("button")) e.preventDefault(); });
  document.addEventListener("click",e=>{ if(eat){ eat=false; e.preventDefault(); e.stopPropagation(); return; } const w=W(e); if(w&&!w.closest("button,summary")) show(w,e.clientX,e.clientY); else hide(); },true);
  addEventListener("scroll",hide,true);
})();
