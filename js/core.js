/* =====================================================================
   Alinea Asociaciones · núcleo compartido por todos los módulos
   - CONFIG: datos fijos de la asociación (áreas, estadios, categorías)
   - U: utilidades de fechas, texto y formato
   - Clubes: registro de clubes y escudos
   - DB: capa de datos (hoy navegador; mañana Google Sheets / base de datos)
   - App: shell (usuario, menú de módulos, hojas, avisos)
   ===================================================================== */
(function(){
'use strict';

/* ---------- CONFIG ---------- */
const CONFIG = {
  AREAS: {
    torneo: { nombre:'Programación deportiva', corto:'Torneo', cls:'torneo', color:'var(--torneo)', tel:'' },
    sel:    { nombre:'Head coach seleccionados', corto:'Seleccionado', cls:'sel', color:'var(--sel)', tel:'' },
    adm:    { nombre:'Administración', corto:'Administración', cls:'adm', color:'var(--adm)', tel:'' }
  },
  ESTADIOS: ['Godoy Cruz','Malvinas'],
  ABBR: { 'Godoy Cruz':'GC', 'Malvinas':'MV' },
  // cómo aparece cada estadio en la columna "Cancha" del Excel del fixture
  CANCHAS_FIXTURE: { 'Godoy Cruz':['ESTADIO GODOY CRUZ','GODOY CRUZ'], 'Malvinas':['ESTADIO MALVINAS','MALVINAS'] },
  CAT_CLUB: ['Primera','Segunda','Quinta','Sexta','Séptima','Octava','Novena','Décima'],
  CAT_SEL: ['Sub-14','Sub-16','Sub-18','Sub-21','Mayor'],
  RAMAS: ['Damas','Caballeros'],
  // minutos que ocupa la cancha cada división (incluye entrada en calor corta)
  DURACION: { 'Primera':75,'Segunda':75,'Quinta':75,'Sexta':75,'Séptima':60,'Octava':50,'Novena':50,'Décima':50 },
  DURACION_DEF: 90,
  HORA_INI: 8, HORA_FIN: 24
};

/* ---------- utilidades ---------- */
const U = {};
U.$ = s => document.querySelector(s);
U.pad = n => String(n).padStart(2,'0');
U.iso = d => d.getFullYear()+'-'+U.pad(d.getMonth()+1)+'-'+U.pad(d.getDate());
U.fromIso = s => { const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); };
U.addDays = (d,n) => { const x=new Date(d); x.setDate(x.getDate()+n); return x; };
U.mondayOf = d => U.addDays(d, -((d.getDay()+6)%7));
U.toMin = t => { const [h,m]=t.split(':').map(Number); return h*60+m; };
U.toHM = m => U.pad(Math.floor(m/60))+':'+U.pad(m%60);
U.DIAS = ['dom','lun','mar','mié','jue','vie','sáb'];
U.DIAS_L = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
U.MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
U.MES3 = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
U.cap = s => s.charAt(0).toUpperCase()+s.slice(1);
U.fmtDia = s => { const d=U.fromIso(s); return U.DIAS_L[d.getDay()]+' '+d.getDate()+'/'+(d.getMonth()+1); };
U.fmtDiaC = s => { const d=U.fromIso(s); return U.DIAS[d.getDay()]+'. '+d.getDate()+' '+U.MES3[d.getMonth()]; };
U.fmtStamp = ts => { const d=new Date(ts); return U.pad(d.getDate())+'/'+U.pad(d.getMonth()+1)+' '+U.pad(d.getHours())+':'+U.pad(d.getMinutes()); };
U.esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
U.uid = () => Math.random().toString(36).slice(2,10);
U.plural = (n,s,p) => n+' '+(n===1?s:p);
U.norm = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
U.weekNum = d => { const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())); const day=t.getUTCDay()||7; t.setUTCDate(t.getUTCDate()+4-day); const y=new Date(Date.UTC(t.getUTCFullYear(),0,1)); return Math.ceil(((t-y)/864e5+1)/7); };
U.store = { get(k,def){ try{ const v=localStorage.getItem(k); return v==null?def:JSON.parse(v); }catch(e){ return def; } }, set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} } };

/* ---------- clubes ---------- */
// Escudos provisorios (iniciales y colores genéricos) hasta subir el real en "Clubes y escudos".
const CLUBES_BASE = [
  ['sel','Selección Mendoza','Mendoza',['SELECCION MENDOZA','MENDOZA SELECCION']],
  ['aleman','Alemán','Alemán',['ALEMAN']],
  ['bmz','Banco Mendoza','Banco Mza',['BCO MZA','BANCO MENDOZA']],
  ['cabna','CABNA','CABNA',['CABNA']],
  ['liceo','Liceo','Liceo',['LICEO']],
  ['tordos','Los Tordos','Los Tordos',['LOS TORDOS']],
  ['marista','Marista','Marista',['MARISTA']],
  ['maristasr','Marista San Rafael','Marista SR',['MARISTA S RAFAEL']],
  ['mrc','Mendoza Rugby Club','Mendoza RC',['MENDOZA R C','MENDOZA RUGBY CLUB']],
  ['murialdo','Murialdo','Murialdo',['MURIALDO']],
  ['peumayen','Peumayén','Peumayén',['PEUMAYEN']],
  ['regatas','Regatas Andino','Regatas',['REGATAS ANDINO']],
  ['tacuru','Tacurú','Tacurú',['TACURU']],
  ['uncuyo','UNCuyo','UNCuyo',['U N CUYO','UNCUYO']],
  ['vistalba','Vistalba','Vistalba',['VISTALBA']],
  ['obras','Obras Mendoza','Obras',['OBRAS MENDOZA','OBRAS']],
  ['quimera','Quimera','Quimera',['QUIMERA']],
  ['sjrugby','San Juan Rugby','SJ Rugby',['SAN JUAN RUGBY']],
  ['unsj','Univ. Nacional San Juan','UNSJ',['U N S JUAN']],
  ['barreal','Barreal-Universitario','Barreal-Univ.',['BARREAL UNIVERSITARIO','BARREAL']],
  ['teque','Teqüé Rugby Club','Teqüé',['TEQUE RUGBY CLUB','TEQUE']],
  ['maipu','C.D. Maipú','Maipú',['MAIPU C D','C D MAIPU']],
  ['sanjorge','San Jorge S.R.','San Jorge',['SAN JORGE S R']],
  ['srtc','San Rafael Tenis Club','SR Tenis',['SAN RAFAEL TENIS CLUB']],
  ['tupungato','Municipio Tupungato','Tupungato',['MUNICIPIO TUPUNGATO']],
  ['lasheras','Muni. Las Heras','Las Heras',['MUNI LAS HERAS']],
  ['pumai','Pumai Rugby Club','Pumai',['PUMAI RUGBY CLUB']],
  ['ypf','Petroleros YPF','Petroleros',['PETROLEROS YPF']],
  ['rivadavia','Rivadavia','Rivadavia',['RIVADAVIA']],
  ['acsm','Atlético Club San Martín','At. San Martín',['ATLETICO CLUB SAN MARTIN']],
  ['sjseleccion','Selección San Juan','San Juan',['SELECCION SAN JUAN']]
];
const PALETA = [['#0B3A7E','#5BB6F2'],['#1F6F43','#F2F2F2'],['#7A1730','#F0F0F0'],['#123E8C','#D7263D'],['#5B2C83','#F5D000'],['#0F7C7C','#FFFFFF'],['#222222','#F28C00'],['#C8102E','#FFFFFF'],['#0D2C6C','#E21B23'],['#3A3A3A','#9AD0F5']];
const hash = s => { let h=0; for(const c of s) h=(h*31+c.charCodeAt(0))>>>0; return h; };

/* ---------- asociación (cliente) ----------
   En línea sale de la tabla asociaciones según el usuario. En demo, AMHSC. */
const ASOC_DEMO = { id:'amhsc', nombre:'Asociación Mendocina de Hockey sobre Césped', sigla:'A.M.H.S.C.', ciudad:'Mendoza',
  escudo_url:'img/asociaciones/amhsc.svg', color_1:'#122C6B', color_2:'#1F55B3', color_3:'#3E8EE0', color_4:'#6FC3F5', modulos:['estadios'] };
let ASOC = ASOC_DEMO;
const ALINEA = { nombre:'Alinea', producto:'Asociaciones', logo:'img/alinea.svg' };
/* login propio por asociación: …/?salta muestra el ingreso con los colores y el escudo de Salta.
   Solo cambia cómo se ve la pantalla de ingreso; adentro manda la asociación del usuario. */
const LOGIN_MARCAS = {
  salta: { id:'salta', nombre:'Asociación Salteña de Hockey', sigla:'A.S.H.', ciudad:'Salta', escudo_url:'img/asociaciones/salta.png',
    color_1:'#5c1209', color_2:'#801a0e', color_3:'#a8402c', color_4:'#d9826e',
    usuarios:{ admin:'alejandro.salta', headcoach:'headcoach.salta', entrenador:'entrenador.mayores.salta', pf:'pf.sub19.salta', jugadora:'jugadora.sub16.salta' } },
  mendoza: Object.assign({}, ASOC_DEMO, { usuarios:{ headcoach:'headcoach.mendoza', entrenador:'entrenador.mayor.mendoza', pf:'pf.sub18.mendoza', jugadora:'jugadora.sub16.mendoza' } })
};
LOGIN_MARCAS.amhsc = LOGIN_MARCAS.mendoza;
// usuario corto de la demo ("headcoach") -> su mail; si ya es un mail, queda igual
const mailLogin = (txt, mk) => { const t=String(txt||'').trim().toLowerCase().replace(/\s+/g,'');
  if(!mk||!t||t.includes('@')) return t; const u=(mk.usuarios||{})[t]; return (u||t)+(u?'':'.'+mk.id)+'@demo-alinea.com'; };
const marcaLogin = () => {
  const q=new URLSearchParams(location.search), k=(q.get('a')||[...q.keys()].find(x=>LOGIN_MARCAS[x.toLowerCase()])||'').toLowerCase();
  return LOGIN_MARCAS[k]||null;
};

/* ---------- conexión a Supabase ----------
   Si js/config.js tiene URL y clave, y el servidor responde, la app trabaja en línea con login.
   Si no (por ejemplo dentro de la vista previa de Claude), queda en "modo demostración" en este dispositivo. */
const CFG = window.ALINEA_CONFIG || {};
const Net = { sb:null, online:false };
async function conectar(){
  if(!CFG.SUPABASE_URL||!CFG.SUPABASE_KEY||!window.supabase) return false;
  try{
    const ctl=new AbortController(); const t=setTimeout(()=>ctl.abort(),4000);
    const r=await fetch(CFG.SUPABASE_URL+'/auth/v1/health',{headers:{apikey:CFG.SUPABASE_KEY},signal:ctl.signal}); clearTimeout(t);
    if(!r.ok) return false;
  }catch(e){ return false; }
  Net.sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_KEY); Net.online=true; return true;
}

/* ---------- clubes ---------- */
const Clubes = {
  list: [], pending: [],
  _deco(c){ const [c1,c2]=PALETA[hash(c.id)%PALETA.length]; const img=c.id==='sel'?ASOC.escudo_url:(c.escudo_url||c.img||null); return Object.assign({c1,c2},c,{img}); },
  async load(){
    if(Net.online){
      const {data,error}=await Net.sb.from('clubes').select('*').order('nombre');
      if(!error){ this.list=data.map(c=>this._deco(c)); return; }
    }
    const extra=U.store.get('amhsc-clubs-extra',[]), imgs=U.store.get('amhsc-clubs',{});
    this.list=[...CLUBES_BASE.map(([id,nombre,corto,alias])=>({id,nombre,corto,alias})),...extra].map(c=>this._deco(Object.assign(c,imgs[c.id]?{img:imgs[c.id]}:{})));
  },
  get(id){ return this.list.find(c=>c.id===id) || {id, nombre:id||'?', corto:id||'?', c1:'#888', c2:'#ccc'}; },
  // "MARISTA-SEPTIMA (B)" -> {id:'marista', equipo:'B'}. Si el club no existe lo crea (queda pendiente hasta flush()).
  fromFixture(raw){
    let s=String(raw||'').trim(), equipo='';
    const m=s.match(/\(([A-Z])\)\s*$/); if(m){ equipo=m[1]; s=s.slice(0,m.index).trim(); }
    s=s.replace(/-(PRIMERA|SEGUNDA|QUINTA|SEXTA|SEPTIMA|SÉPTIMA|OCTAVA|NOVENA|DECIMA|DÉCIMA)$/i,'').trim();
    const k=U.norm(s);
    let c=this.list.find(c=>(c.alias||[]).some(a=>a===k)) || this.list.find(c=>U.norm(c.nombre)===k);
    if(!c){
      const nombre=k.split(' ').map(w=>w.length<=3?w:U.cap(w.toLowerCase())).join(' ');
      c=this._deco({id:'x'+hash(k).toString(36),nombre,corto:nombre.length>12?nombre.slice(0,12):nombre,alias:[k]});
      this.list.push(c); this.pending.push(c);
    }
    return { id:c.id, equipo: equipo && equipo!=='A' ? equipo : '' };
  },
  async flush(){
    const nuevos=this.pending.splice(0); if(!nuevos.length) return;
    const rows=nuevos.map(({id,nombre,corto,alias})=>({asociacion_id:ASOC.id,id,nombre,corto,alias}));
    if(Net.online){ const {error}=await Net.sb.from('clubes').upsert(rows,{onConflict:'asociacion_id,id',ignoreDuplicates:true}); if(error) throw error; }
    else { const extra=U.store.get('amhsc-clubs-extra',[]); rows.forEach(r=>{ if(!extra.some(e=>e.id===r.id)) extra.push(r); }); U.store.set('amhsc-clubs-extra',extra); }
  },
  async setImg(id, blob, dataUrl){
    if(Net.online){
      const path=ASOC.id+'/'+id+'-'+Date.now()+'.png';
      const up=await Net.sb.storage.from('escudos').upload(path,blob,{contentType:'image/png',upsert:true}); if(up.error) throw up.error;
      const url=Net.sb.storage.from('escudos').getPublicUrl(path).data.publicUrl;
      const {error}=await Net.sb.from('clubes').update({escudo_url:url}).eq('id',id); if(error) throw error;
    } else { const s=U.store.get('amhsc-clubs',{}); s[id]=dataUrl; U.store.set('amhsc-clubs',s); }
    await this.load();
  },
  initials(n){ const w=n.replace(/^(Club|Selección|C\.D\.|Univ\.)\s+/i,'').split(/[\s-]+/).filter(Boolean); return (w.length>1?w[0][0]+w[1][0]:w[0].slice(0,3)).toUpperCase(); },
  crest(id,w,h){
    const c=this.get(id); w=w||22; h=h||Math.round(w*1.22);
    if(c.img) return `<span class="crest" style="width:${w}px;height:${h}px"><img alt="" src="${c.img}"></span>`;
    const ini=this.initials(c.nombre), fs=ini.length>2?9:11;
    return `<span class="crest" style="width:${w}px;height:${h}px"><svg viewBox="0 0 32 39" aria-hidden="true"><path d="M2 2h28v15c0 11-7.5 17.5-14 20C9.5 34.5 2 28 2 17z" fill="${c.c1}" stroke="#fff" stroke-width="1.6" style="filter:drop-shadow(0 1px 1px rgba(0,0,0,.25))"/><path d="M2 21 30 11v6c0 1.4-.1 2.7-.4 4L3.6 30.5C2.6 28 2 25 2 21.5z" fill="${c.c2}" opacity=".9"/><text x="16" y="${ini.length>2?17:18}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="${fs}" fill="#fff" stroke="${c.c1}" stroke-width=".6" paint-order="stroke">${ini}</text></svg></span>`;
  }
};

/* ---------- capa de datos ----------
   Misma interfaz para todas las colecciones (tablas). Con Supabase usa la base; si no, el navegador.
   list(tabla) · insert(tabla, filas) · update(tabla, id, cambios) · remove(tabla, ids) · subscribe(tabla, fn) */
const DB = {
  _k: t => 'amhsc-v2-'+t,
  _local(t){ return U.store.get(this._k(t), null); },
  async list(t){
    if(Net.online){ const {data,error}=await Net.sb.from(t).select('*').limit(10000); if(error) throw error; return data; }
    return this._local(t);
  },
  async insert(t, rows){
    if(Net.online){ const {data,error}=await Net.sb.from(t).insert(rows).select(); if(error) throw error; return data; }
    U.store.set(this._k(t), [...(this._local(t)||[]), ...rows]); return rows;
  },
  async update(t, id, patch){
    if(Net.online){ const {data,error}=await Net.sb.from(t).update(patch).eq('id',id).select(); if(error) throw error; if(!data.length) throw new Error('Sin permiso para editar'); return data[0]; }
    U.store.set(this._k(t), (this._local(t)||[]).map(r=>r.id===id?Object.assign({},r,patch):r)); return patch;
  },
  async remove(t, ids){
    if(Net.online){ const {error}=await Net.sb.from(t).delete().in('id',ids); if(error) throw error; return; }
    U.store.set(this._k(t), (this._local(t)||[]).filter(r=>!ids.includes(r.id)));
  },
  seed(t, rows){ if(!Net.online && this._local(t)==null) U.store.set(this._k(t), rows); },
  subscribe(t, fn){
    if(!Net.online) return ()=>{};
    const ch=Net.sb.channel('rt-'+t).on('postgres_changes',{event:'*',schema:'public',table:t},()=>fn()).subscribe();
    return ()=>Net.sb.removeChannel(ch);
  }
};
const errMsg = e => { const m=(e&&e.message)||String(e); if(/row-level security|permission|Sin permiso/i.test(m)) return 'No tenés permiso para cambiar esto (es de otra área).'; if(/fetch|network/i.test(m)) return 'Sin conexión. Probá de nuevo en un momento.'; return m; };

/* ---------- App (shell) ---------- */
const App = {
  CONFIG, U, Clubes, DB, Net, errMsg, ALINEA,
  get asoc(){ return ASOC; },
  modules: [], current: null,
  user: U.store.get('amhsc-user','torneo'),
  perfil: null,
  menuExtras: [],
  register(mod){ this.modules.push(mod); },
  go(id){ location.hash = id; },
  // marca: Alinea afuera (login), la asociación adentro
  brand(modo){
    const r=document.documentElement.style, crest=U.$('.crest-big'), kick=U.$('.kick');
    if(modo==='alinea'){
      crest.src=ALINEA.logo; crest.alt='Alinea'; crest.classList.add('is-alinea');
      kick.textContent='ALINEA · '+ALINEA.producto.toUpperCase();
      [['--n1','#12263F'],['--n2','#1C3A5E'],['--n3','#2F5A86'],['--n4','#9BE23A']].forEach(([k,v])=>r.setProperty(k,v));
      document.documentElement.classList.remove('pre');
      return;
    }
    crest.src=ASOC.escudo_url||ALINEA.logo; crest.alt='Escudo '+ASOC.sigla+' '+(ASOC.ciudad||''); crest.classList.remove('is-alinea');
    kick.textContent=[ASOC.sigla,(ASOC.ciudad||'').toUpperCase()].filter(Boolean).join(' · ');
    r.setProperty('--n1',ASOC.color_1); r.setProperty('--n2',ASOC.color_2); r.setProperty('--n3',ASOC.color_3); r.setProperty('--n4',ASOC.color_4);
    try{ U.store.set('alinea-marca',[ASOC.color_1,ASOC.color_2,ASOC.color_3,ASOC.color_4]); }catch(e){}
    document.documentElement.classList.remove('pre');
  },
  setHero(title, sub){ U.$('#heroT').textContent=title; U.$('#heroS').textContent=sub||''; },
  setSubtabs(items, active, onPick){
    const box=U.$('#subtabs');
    box.innerHTML=(items||[]).map(i=>`<button role="tab" data-v="${i.id}" aria-selected="${i.id===active}">${U.esc(i.label)}</button>`).join('');
    box.querySelectorAll('button').forEach(b=>b.onclick=()=>onPick(b.dataset.v));
    if(!items||!items.length) U.$('#subtools').innerHTML='';
  },
  renderShell(){
    U.$('.hright').style.visibility=this.perfil===false?'hidden':'';
    U.$('#modnav').innerHTML=this.perfil===false||this.modules.length<2?'':this.modules.map(m=>`<a href="#${m.id}" ${this.current&&this.current.id===m.id?'aria-current="page"':''}>${U.esc(m.nombre)}${m.listo?'':' <small>Pronto</small>'}</a>`).join('');
    const a=CONFIG.AREAS[this.user]||{corto:'Sin área',color:'#8893AA',nombre:'Sin área asignada'};
    U.$('#whoDot').style.background=a.color; U.$('#whoDot').textContent=(this.perfil&&this.perfil.nombre||a.corto)[0].toUpperCase();
    U.$('#whoName').textContent=Net.online&&this.perfil?this.perfil.nombre:a.corto; U.$('#whoBtn').title=a.nombre;
    const m=U.$('#whoMenu');
    const puedeElegir=this.conEstadios!==false&&(!Net.online||(this.perfil&&this.perfil.es_admin));
    if(Net.online) m.innerHTML=this.perfil?`<small>${U.esc(this.perfil.email||'')}<br>${this.conEstadios===false?U.esc(ASOC.nombre):this.perfil.es_admin?'Administrador · cargando como '+U.esc(a.corto):U.esc(a.nombre)}</small>`:'';
    if(puedeElegir){
      if(!Net.online) m.innerHTML='<small>Modo demostración: elegí con qué área probar</small>';
      Object.entries(CONFIG.AREAS).forEach(([k,v])=>{
        const b=document.createElement('button'); b.setAttribute('role','menuitemradio'); b.setAttribute('aria-checked',k===this.user);
        b.innerHTML=`<span class="av" style="background:${v.color}">${v.corto[0]}</span>${U.esc(v.nombre)}`;
        b.onclick=()=>{ this.user=k; U.store.set('amhsc-user',k); this.closeMenu(); this.renderShell(); this.current&&this.current.refresh&&this.current.refresh(); };
        m.appendChild(b);
      });
    }
    const extras=[...(this.perfil===false?[]:this.menuExtras)];
    if(Net.online&&this.perfil) extras.push({label:'Cerrar sesión',run:async()=>{ await Net.sb.auth.signOut(); location.reload(); }});
    if(extras.length){ m.insertAdjacentHTML('beforeend','<hr>'); extras.forEach(x=>{ const b=document.createElement('button'); b.textContent=x.label; b.onclick=()=>{ this.closeMenu(); x.run(); }; m.appendChild(b); }); }
  },
  closeMenu(){ U.$('#whoMenu').classList.remove('open'); U.$('#whoBtn').setAttribute('aria-expanded','false'); },
  route(){
    if(this.perfil===false) return;
    const id=(location.hash||'').slice(1)||this.modules[0].id;
    const mod=this.modules.find(m=>m.id===id)||this.modules[0];
    if(this.current&&this.current.unmount) this.current.unmount();
    this.current=mod; this.menuExtras=mod.menu||[];
    const root=U.$('#app'); root.innerHTML='';
    this.setSubtabs([]);
    mod.mount(root, this);
    this.renderShell();
    document.title=mod.nombre+' · '+ASOC.sigla.replace(/\./g,'')+' · Alinea';
  },
  openSheet(html){ U.$('#sheet').innerHTML='<div class="grab"></div>'+html; U.$('#scrim').classList.add('open'); U.$('#sheet').scrollTop=0; },
  closeSheet(){ U.$('#scrim').classList.remove('open'); },
  toast(msg, extra){ const t=U.$('#toast'); t.innerHTML=`<span>${U.esc(msg)}</span>${extra||''}`; t.classList.add('on'); clearTimeout(this._tt); this._tt=setTimeout(()=>t.classList.remove('on'), extra?9000:3200); },

  /* ----- login ----- */
  showLogin(msg){
    const mk=marcaLogin();
    this.perfil=false; if(mk){ ASOC=Object.assign({},ASOC,mk); this.brand(); } else this.brand('alinea');
    this.renderShell(); this.setSubtabs([]); this.setHero('Ingresar',mk?mk.nombre:''); document.title='Ingresar · '+(mk?'Seleccionados '+mk.sigla:'Alinea Asociaciones');
    document.body.classList.toggle('login-full',!!mk);
    U.$('#app').innerHTML=mk?`<form class="lx" id="loginF" novalidate>
      <img class="lx-crest" src="${U.esc(mk.escudo_url)}" alt="Escudo ${U.esc(mk.sigla)}">
      <div class="lx-kick">${U.esc(mk.nombre)}</div><h2>Seleccionados</h2><p class="lx-sub">Ingresá con tu cuenta</p>
      ${msg?`<div class="warnbox on">${U.esc(msg)}</div>`:''}
      <div class="f"><label for="lMail">Usuario</label><input id="lMail" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Ej.: headcoach" required></div>
      <div class="f"><label for="lPass">Contraseña</label><input id="lPass" type="password" autocomplete="current-password"></div>
      <div class="err" id="lErr"></div>
      <button class="lx-btn" type="submit">Ingresar</button>
      <button class="lx-btn2" type="button" id="lFace">Ingresar con Face ID</button>
      <p class="lx-foot"><button type="button" id="lLink">¿Olvidaste tu contraseña?</button> · Alinea</p>
    </form>`:`<form class="login" id="loginF" novalidate>
      <img class="login-logo" src="img/alinea.svg" alt=""><h2>Alinea Asociaciones</h2><p class="sub3">Ingresá con el mail y la contraseña que te dio tu asociación.</p>
      ${msg?`<div class="warnbox on">${U.esc(msg)}</div>`:''}
      <div class="f"><label for="lMail">Mail</label><input id="lMail" type="email" autocomplete="email" required></div>
      <div class="f"><label for="lPass">Contraseña</label><input id="lPass" type="password" autocomplete="current-password"></div>
      <div class="err" id="lErr"></div>
      <div class="actions" style="justify-content:space-between;margin-top:6px"><button type="button" class="btn" id="lLink">Mandarme un link</button><button class="btn primary" type="submit">Ingresar</button></div>
    </form>`;
    const err=t=>{ const e=U.$('#lErr'); e.textContent=t; e.classList.toggle('on',!!t); };
    U.$('#loginF').onsubmit=async e=>{ e.preventDefault(); err('');
      const {error}=await Net.sb.auth.signInWithPassword({email:mailLogin(U.$('#lMail').value,mk),password:U.$('#lPass').value});
      if(error){ err('Mail o contraseña incorrectos.'); return; }
      try{ if(window.PasswordCredential) await navigator.credentials.store(new PasswordCredential({id:U.$('#lMail').value.trim(),password:U.$('#lPass').value})); }catch(e){}
      location.reload(); };
    if(U.$('#lFace')) U.$('#lFace').onclick=async()=>{ err('');
      try{ if(window.PasswordCredential&&navigator.credentials){ const c=await navigator.credentials.get({password:true,mediation:'required'});
          if(c&&c.password){ U.$('#lMail').value=c.id; U.$('#lPass').value=c.password; U.$('#loginF').requestSubmit(); return; } } }catch(e){}
      U.$('#lMail').focus(); err('Tocá el campo Usuario y elegí tu usuario guardado: el teléfono te lo completa con Face ID o huella.'); };
    U.$('#lLink').onclick=async()=>{ const email=mailLogin(U.$('#lMail').value,mk); if(!email) return err('Escribí tu usuario primero.');
      const {error}=await Net.sb.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.href.split('#')[0]}});
      err(error?'No pude enviar el link: '+error.message:''); if(!error) this.toast('Te mandamos un link a '+email); };
  },
  async start(){
    U.$('#whoBtn').onclick=e=>{ e.stopPropagation(); const m=U.$('#whoMenu'), o=!m.classList.contains('open'); m.classList.toggle('open',o); U.$('#whoBtn').setAttribute('aria-expanded',o); };
    document.addEventListener('click',e=>{ if(!e.target.closest('.who')) this.closeMenu(); });
    U.$('#scrim').addEventListener('click',e=>{ if(e.target.id==='scrim') this.closeSheet(); });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ this.closeSheet(); this.closeMenu(); } });
    U.$('#app').innerHTML='<p class="empty" style="text-align:center;padding:40px 0">Cargando…</p>';
    await conectar();
    document.body.classList.toggle('demo',!Net.online);
    if(Net.online){
      const {data:{session}}=await Net.sb.auth.getSession();
      if(!session){ this.showLogin(); return; }
      const [{data:perfil},{data:areas}]=await Promise.all([Net.sb.from('perfiles').select('*').eq('id',session.user.id).single(),Net.sb.from('areas').select('*')]);
      const {data:asoc}=await Net.sb.from('asociaciones').select('*').eq('id',perfil&&perfil.asociacion_id||'').maybeSingle();
      // link de otra asociación (…/?salta con una sesión de Mendoza): se cierra la sesión y se muestra el ingreso de ese link
      const mkL=marcaLogin(); if(mkL&&asoc&&mkL.id!==asoc.id){ await Net.sb.auth.signOut(); this.showLogin(); return; }
      if(asoc) ASOC=asoc;
      if(areas&&areas.length){ const prev=CONFIG.AREAS; CONFIG.AREAS={};
        areas.forEach(a=>{ CONFIG.AREAS[a.id]={nombre:a.nombre,corto:a.corto,cls:prev[a.id]?prev[a.id].cls:a.id,color:prev[a.id]?prev[a.id].color:a.color,tel:a.telefono||''}; }); }
      // estadios: salen de la tabla, así sumar una cancha es agregar una fila
      const {data:est}=await Net.sb.from('estadios').select('*').order('orden');
      if(est&&est.length){ CONFIG.ESTADIOS=est.map(x=>x.nombre); CONFIG.ABBR={}; CONFIG.CANCHAS_FIXTURE={}; est.forEach(x=>{ CONFIG.ABBR[x.nombre]=x.abreviatura; CONFIG.CANCHAS_FIXTURE[x.nombre]=x.alias_fixture||[x.nombre.toUpperCase()]; }); }
      // usuarios solo de Seleccionados (sin área de Estadios): entran si la asociación tiene el módulo
      const soloSel=!!(perfil&&!perfil.area&&asoc&&(asoc.modulos||[]).includes('seleccionados'));
      if(!perfil||(!perfil.area&&!soloSel)||!asoc){ await Net.sb.auth.signOut(); this.showLogin('Tu usuario todavía no tiene un área asignada. Pedile al administrador que la configure.'); return; }
      this.perfil=perfil; this.soloSel=soloSel; this.user=soloSel?null:perfil.es_admin?U.store.get('amhsc-user',perfil.area):perfil.area; if(!CONFIG.AREAS[this.user]) this.user=perfil.area;
    }
    document.body.classList.remove('login-full'); document.documentElement.classList.remove('lf'); this.brand();
    // módulos según la asociación: los que no contrató se ven como "Pronto" (si tienen vista previa) o no se ven
    const mods=(ASOC.modulos||['estadios']).filter(m=>!(this.soloSel&&m==='estadios'));
    this.modules=this.modules.map(m=>mods.includes(m.id)?m:(m.pronto?App.placeholder(m.id,m.pronto.nombre,m.pronto.sub,m.pronto.items):null)).filter(Boolean);
    this.conEstadios=mods.includes('estadios');
    await Clubes.load();
    window.addEventListener('hashchange',()=>this.route());
    this.route();
  }
};

/* placeholder para módulos que todavía no están construidos */
App.placeholder = (id, nombre, sub, items) => ({
  id, nombre, listo:false,
  mount(root, app){ app.setHero(nombre, sub); root.innerHTML=`<div class="soon"><h2>${U.esc(nombre)}</h2><p>Este módulo está en preparación. Va a compartir los mismos usuarios, clubes y datos que Estadios.</p><ul>${items.map(i=>`<li>${U.esc(i)}</li>`).join('')}</ul></div>`; }
});

window.Alinea = App;
})();

/* Si hay una versión nueva publicada, la página se actualiza sola (Safari guarda la anterior un rato). */
(function(){
  if(/[?&]act=/.test(location.search)){ const q=location.search.slice(1).split('&').filter(x=>x&&!x.startsWith('act=')); history.replaceState(null,'',location.pathname+(q.length?'?'+q.join('&'):'')+location.hash); }
  const firma=d=>[...d.querySelectorAll('script[src],link[rel=stylesheet]')].map(e=>(e.getAttribute('src')||e.getAttribute('href')||'').split('?v=')[1]||'').join('|');
  let mia='', ult=0;
  async function revisar(){
    if(!mia||Date.now()-ult<60000) return; ult=Date.now();
    try{
      const t=await fetch(location.pathname+'?u='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'');
      if(!t) return; const nueva=firma(new DOMParser().parseFromString(t,'text/html'));
      if(nueva&&nueva!==mia&&sessionStorage.getItem('alinea-act')!==nueva&&!document.querySelector('#sheet.open, .sheet.open')){ sessionStorage.setItem('alinea-act',nueva); const q=location.search.slice(1).split('&').filter(x=>x&&!x.startsWith('act=')); q.push('act='+Date.now()); location.replace(location.pathname+'?'+q.join('&')+location.hash); }
    }catch(e){}
  }
  window.addEventListener('load',()=>{ mia=firma(document); setTimeout(revisar,1500); });
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') revisar(); });
})();
