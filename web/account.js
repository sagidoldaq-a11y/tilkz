/* Аккаунт күйі – барлық бетке ортақ: кірмегенде «Кіру», кіргенде жасыл нүкте, есім және «Шығу».
   aitilAccount(el, {user, name, lang, sb, login}) – күйді салады.
   aitilAccountAuto(el, {lang, cfg, login, sb}) – сессияны өзі тексеріп салады (басты бет, «Қазақша. Старт»). */
(function(){
  const KEY="tilkz-auth", T={kk:{in:"Кіру",out:"Шығу",on:"Аккаунтқа кіріп тұрсыз",t:"Мұғалім",me:"Кірдіңіз"},ru:{in:"Войти",out:"Выйти",on:"Вы вошли в аккаунт",t:"Учитель",me:"Вы вошли"}};
  const st=document.createElement("style");
  st.textContent=`.acc{display:inline-flex;align-items:center;gap:8px;min-width:0}
.acc[hidden]{display:none}
.acc-n{display:inline-flex;align-items:center;gap:7px;min-width:0;font-size:15px;font-weight:600;color:inherit}
.acc-n i{flex:none;width:9px;height:9px;border-radius:50%;background:#1FA463;box-shadow:0 0 0 3px rgba(31,164,99,.2)}
.acc-n span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:200px}
.acc-b{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 14px;border-radius:12px;border:1.5px solid var(--line);background:transparent;color:inherit;font:inherit;font-size:15px;font-weight:600;text-decoration:none;white-space:nowrap;cursor:pointer}
.acc-b:hover{border-color:var(--accent)}.acc-b:disabled{opacity:.55}
@media (max-width:520px){.acc{gap:6px}.acc-n{gap:6px;font-size:14px}.acc-n i{width:8px;height:8px;box-shadow:0 0 0 2px rgba(31,164,99,.2)}.acc-n span{max-width:84px}.acc-b{padding:0 9px;font-size:14px}}`;
  document.head.appendChild(st);
  const stored=()=>{ try{ return JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){ return null; } };
  async function out(sb){
    try{ if(sb) await sb.auth.signOut(); }catch(e){}
    try{ localStorage.removeItem(KEY); }catch(e){}          // байланыс болмаса да осы құрылғыдан шығады
    location.reload();
  }
  window.aitilAccount=function(el,o){
    const L=T[o.lang==="ru"?"ru":"kk"]; el.classList.add("acc"); el.replaceChildren(); el.hidden=!o.user&&!o.login;
    if(!o.user){ if(o.login){ const a=document.createElement("a"); a.className="acc-b"; a.href=o.login; a.textContent=L.in; el.append(a); } return; }
    const nm=o.teacher?L.t:(o.name||L.me), n=document.createElement("span"), i=document.createElement("i"), s=document.createElement("span"), b=document.createElement("button");
    n.className="acc-n"; n.title=L.on+": "+nm; i.setAttribute("role","img"); i.setAttribute("aria-label",L.on); s.textContent=nm; n.append(i,s);
    b.type="button"; b.className="acc-b"; b.textContent=L.out; b.onclick=()=>{ b.disabled=true; out(typeof o.sb==="function"?o.sb():o.sb); };
    el.append(n,b);
  };
  const lib=()=>window.supabase?Promise.resolve():new Promise((ok,no)=>{ const s=document.createElement("script"); s.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"; s.onload=ok; s.onerror=no; document.head.appendChild(s); });
  window.aitilAccountAuto=function(el,o){
    const a=stored(), S={user:a&&a.user||null,name:"",teacher:false,sb:o.sb||null,lang:o.lang,login:o.login};
    const paint=()=>aitilAccount(el,{...S,sb:()=>S.sb}); paint();
    const done=S.user?(async()=>{
      try{
        if(!S.sb){ await lib(); S.sb=window.supabase.createClient(o.cfg.url,o.cfg.key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:KEY}}); }
        const {data:{session},error}=await S.sb.auth.getSession();
        if(!session){ if(!error||!stored()){ S.user=null; paint(); } return; }
        S.user=session.user;
        const p=await S.sb.from("students").select("first_name").eq("user_id",S.user.id).maybeSingle();
        if(p.data) S.name=p.data.first_name;
        else if(!p.error){ const t=await S.sb.from("teachers").select("user_id").eq("user_id",S.user.id).maybeSingle(); S.teacher=!!t.data; }
        paint();
      }catch(e){ console.warn(e); }
    })():Promise.resolve();
    return {lang(l){ S.lang=l; paint(); },done};
  };
})();
