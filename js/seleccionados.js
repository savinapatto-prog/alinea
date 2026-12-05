/* =====================================================================
   Módulo SELECCIONADOS
   Inicio por secciones · Panel del Head Coach · Seleccionados y perfiles ·
   Entrenamientos (crear, suspender, asistencia) · Listados (cortes) · Evaluaciones
   Permisos: los controla la base (tablas sel_*). La pantalla solo esconde lo que no corresponde.
   ===================================================================== */
(function(){
'use strict';
const App=window.Alinea, U=App.U, esc=U.esc, Net=App.Net;

// categorías: salen de los datos de cada asociación (Salta: Sub-12…Mayores; Mendoza: Sub-14…Mayor)
const ORDEN=['Sub-10','Sub-12','Sub-14','Sub-15','Sub-16','Sub-17','Sub-18','Sub-19','Sub-21','Mayores','Mayor'];
let GR={D:['Sub-12','Sub-14','Sub-16','Sub-19','Mayores'].map(c=>({c})),C:['Sub-12','Sub-14','Sub-16','Sub-19','Mayores'].map(c=>({c}))};
const ordenCat=(a,b)=>((ORDEN.indexOf(a)+1)||99)-((ORDEN.indexOf(b)+1)||99)||a.localeCompare(b,'es',{numeric:true});
const catsDe=r=>(GR[r]||[]).filter(x=>!x.oculto).map(x=>x.c);
function armarGrupos(jug,ent){
  const cfg=App.asoc&&App.asoc.sel_grupos, de=r=>jug.filter(j=>j.rama===r).map(j=>j.categoria).concat(ent.filter(e=>e.rama===r).map(e=>e.categoria));
  const todas=[...new Set(RAMAS.flatMap(([r])=>de(r)))].sort(ordenCat);
  RAMAS.forEach(([r])=>{
    let L=cfg&&Array.isArray(cfg[r])?cfg[r].filter(x=>x&&x.c).map(x=>({c:x.c,oculto:!!x.oculto})):[];
    const ya=new Set(L.map(x=>x.c)), base=cfg?[...new Set(de(r))].sort(ordenCat):(todas.length?todas:catsDe(r));
    L=L.concat(base.filter(c=>!ya.has(c)).map(c=>({c})));
    if(R().rama===r&&R().categoria&&!L.some(x=>x.c===R().categoria)) L.push({c:R().categoria});
    GR[r]=L; });
}
const RAMAS=[['D','Damas'],['C','Caballeros']];
const ESTADOS=['Seguimiento','Preselección','Seleccionado'];
const PUESTO={D:['Arquera','Defensora','Volante','Delantera'],C:['Arquero','Defensor','Volante','Delantero']};
const EVK=['Técnica','Táctica','Física','Actitud'];
const ROLES={admin:'Administrador',hc:'Head Coach',entrenador:'Entrenador/a',pf:'Preparador/a físico/a',jugadora:'Jugadora'};
const MOTIVOS=['Lluvia','Calor extremo','Cancha no disponible','Viaje del plantel','Otro'];

/* ---------- estado ---------- */
const S={rol:null,roles:[],ag:[],st:[],stf:'todos',ct:'plantel',jug:[],ent:[],asi:new Map(),v:'inicio',r:'D',c:'Sub-16',mes:null,cortes:{},unsub:[],root:null,sheet:null,loaded:false};
const hoy=()=>U.iso(new Date());
const ramaN=r=>r==='C'?'Caballeros':'Damas';
const jw=r=>r==='C'?'jugador':'jugadora';
const jws=r=>r==='C'?'jugadores':'jugadoras';
const ao=(r,a,o)=>r==='C'?o:a;
const ini=n=>String(n||'?').split(' ').filter(Boolean).map(x=>x[0]).slice(0,2).join('');
const pu=j=>PUESTO[j.rama][j.puesto]||'';
const col=v=>v>=4.3?['#e3f2e7','#2f7a45']:v>=3.5?['#eef5e0','#5b7a1f']:v>=2.8?['#fdf2dc','#b26a00']:['#fdeaea','#b3261e'];
const fx=f=>{const d=U.fromIso(f);return{d:d.getDate(),m:U.MES3[d.getMonth()],w:U.DIAS[d.getDay()]}};
const fCorta=f=>{const d=U.fromIso(f);return U.pad(d.getDate())+'/'+U.pad(d.getMonth()+1)};
const diasEntre=(a,b)=>Math.round((U.fromIso(b)-U.fromIso(a))/864e5);
const hm=t=>String(t||'').slice(0,5);
const toast=m=>App.toast(m);
const fail=e=>{ const m=(e&&e.message)||String(e); toast(/row-level|permission|permiso/i.test(m)?'No tenés permiso para cambiar esto.':/preparador/i.test(m)?m:/fetch|network/i.test(m)?'Sin conexión. Probá de nuevo.':m); };

const openS=(html,wide)=>{ App.openSheet(html); U.$('#sheet').classList.toggle('sx-wide',!!wide); };
/* ---------- rol y permisos (espejo de lo que controla la base) ---------- */
const R=()=>S.rol||{};
const esStaff=()=>['admin','hc','entrenador','pf'].includes(R().rol);
const esHC=()=>['admin','hc'].includes(R().rol);
const veGrupo=(r,c)=>esHC()||(['entrenador','pf'].includes(R().rol)&&(!R().rama||R().rama===r)&&(!R().categoria||R().categoria===c));
const editaGrupo=(r,c)=>esHC()||(R().rol==='entrenador'&&(!R().rama||R().rama===r)&&(!R().categoria||R().categoria===c));
const ramasVisibles=()=>RAMAS.filter(([k])=>catsDe(k).some(c=>veGrupo(k,c)));
const catsVisibles=r=>catsDe(r).filter(c=>veGrupo(r,c));
const puedeTests=j=>esHC()||((R().rol==='pf'||R().rol==='entrenador')&&veGrupo(j.rama,j.categoria));

/* ---------- datos ---------- */
async function all(t){
  let out=[],from=0;
  for(;;){ const {data,error}=await Net.sb.from(t).select('*').range(from,from+999); if(error) throw error; out=out.concat(data); if(data.length<1000) break; from+=1000; }
  return out;
}
async function cargar(){
  const email=String(App.perfil&&App.perfil.email||'').toLowerCase();
  const [roles,jug,ent,asi,ag,st,cv]=await Promise.all([all('sel_roles'),all('sel_jugadores'),all('sel_entrenamientos'),all('sel_asistencia'),all('sel_agenda').catch(()=>[]),all('sel_staff').catch(()=>[]),all('sel_convocatorias').catch(()=>[])]);
  S.cv=cv; S.rol=roles.find(x=>x.email===email&&x.activo!==false)||null; S.roles=roles; S.ag=ag; S.st=st.sort((a,b)=>a.orden-b.orden||a.nombre.localeCompare(b.nombre));
  S.jug=jug.sort((a,b)=>a.orden-b.orden||a.nombre.localeCompare(b.nombre));
  S.ent=ent.sort((a,b)=>a.fecha.localeCompare(b.fecha)||hm(a.hora).localeCompare(hm(b.hora)));
  S.asi=new Map(asi.map(a=>[a.entrenamiento_id+'|'+a.jugador_id,a.estado]));
  armarGrupos(jug,ent);
  // grupo por defecto según el rol
  if(!S.loaded){
    const rs=ramasVisibles(); if(rs.length&&!rs.some(x=>x[0]===S.r)) S.r=rs[0][0];
    if(R().rama) S.r=R().rama; if(R().categoria) S.c=R().categoria;
    if(!catsVisibles(S.r).includes(S.c)) S.c=catsVisibles(S.r)[0]||S.c;
  }
  S.loaded=true;
}
const grupo=(r,c)=>S.jug.filter(j=>j.rama===r&&j.categoria===c);
const activos=(r,c)=>grupo(r,c).filter(j=>j.estado!=='Cortado');
const entGrupo=(r,c)=>S.ent.filter(e=>e.rama===r&&e.categoria===c);
const yo=()=>S.jug.find(j=>j.id===R().jugador_id);
// asistencia real: presentes / marcados de entrenamientos ya hechos
function asisJug(j,desde,hasta){
  let p=0,n=0; const h=hasta||hoy();
  S.ent.forEach(e=>{ if(e.rama!==j.rama||e.categoria!==j.categoria||e.suspendido||e.fecha>h||(desde&&e.fecha<desde)) return;
    const a=S.asi.get(e.id+'|'+j.id); if(a==='P'){p++;n++;} else if(a==='A'||a==='N'){n++;} });
  return n?Math.round(p/n*100):(desde?null:(j.asistencia_previa??null));
}
const prom=a=>{const v=a.filter(x=>x!=null);return v.length?Math.round(v.reduce((s,x)=>s+x,0)/v.length):null};
const evProm=j=>{const v=EVK.map(k=>+((j.evaluacion||{})[k]||0)).filter(Boolean);return v.length?v.reduce((a,b)=>a+b,0)/v.length:0};

async function upd(j,patch,msg){
  try{ const {data,error}=await Net.sb.from('sel_jugadores').update(patch).eq('id',j.id).select(); if(error) throw error; if(!data.length) throw new Error('permission');
    Object.assign(j,data[0]); if(msg) toast(msg); return true; }
  catch(e){ fail(e); return false; }
}

/* ---------- cabecera del módulo ---------- */
const VISTAS=()=>{
  if(!esStaff()) return [{id:'inicio',label:'Inicio'}];
  return [{id:'inicio',label:'Inicio'},{id:'panel',label:'Panel del Head Coach'},{id:'planteles',label:'Seleccionados'},{id:'entr',label:'Entrenamientos'},{id:'listados',label:'Listados'},{id:'eval',label:'Evaluaciones'},{id:'cuerpo',label:'Cuerpo técnico'},{id:'comunicacion',label:'Comunicación'}]
    .filter(v=>v.id==='inicio'||(ve(v.id)&&(v.id!=='panel'||esHC())));
};
function go(v){ S.v=v; draw(); scrollTo(0,0); }
function filtros(){
  const rs=ramasVisibles(), cs=catsVisibles(S.r);
  const seg=rs.length>1?`<div class="sx-seg" role="group" aria-label="Rama">${rs.map(([k,n])=>`<button aria-pressed="${S.r===k}" onclick="SX.rama('${k}')">${n}</button>`).join('')}</div>`:`<span class="sx-pill b" style="font-size:14px;padding:7px 14px">${ramaN(S.r)}</span>`;
  const chips=cs.length>1?`<div class="sx-chips" role="group" aria-label="Seleccionado">${cs.map(c=>`<button class="sx-chip" aria-pressed="${S.c===c}" onclick="SX.cat('${c}')">${c}</button>`).join('')}</div>`:`<span class="sx-pill b" style="font-size:14px;padding:7px 14px">${S.c}</span>`;
  return `<div class="sx-filt">${seg}${chips}${esHC()?'<button class="sx-btn sm sx-gedit" onclick="SX.grupos()" title="Crear o editar seleccionados">✎ Editar</button>':''}</div>`;
}
function draw(){
  if(!S.root) return;
  const vs=VISTAS(); if(!vs.some(v=>v.id===S.v)) S.v='inicio';
  App.setHero('Seleccionados', esStaff()?(R().rol==='entrenador'||R().rol==='pf'?`${ROLES[R().rol]} · ${R().rama?ramaN(R().rama)+' ':''}${R().categoria||'todas las categorías'}`:'Seleccionados provinciales · '+App.asoc.nombre):'Selección '+(App.asoc.ciudad||''));
  App.setSubtabs(vs.length>1?vs:[], S.v, go);
  const V={inicio:esStaff()?inicio:jugHome,panel,planteles,entr,listados,eval:evalv,cuerpo,comunicacion}[S.v];
  S.root.innerHTML=`<div class="sx">${V()}</div>`;
}

/* ---------- inicio: cuadros por sección ---------- */
const IC={coach:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',team:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.5c2.5.2 4.3 1.8 5 4.5"/>',cal:'<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M9 15l2 2 4-4"/>',staff:'<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="10" r="3"/><path d="M7.5 18c.8-2.3 2.4-3.5 4.5-3.5s3.7 1.2 4.5 3.5"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6"/>',plan:'<circle cx="7" cy="7" r="2.5"/><path d="M5 17l4 4M9 17l-4 4"/><circle cx="17" cy="17" r="2.5"/><path d="M9.5 8.5c4 0 7 2 7 6"/>'};
function tile(t){
  return `<div class="sx-tile ${t.dev?'dev':''}"><div class="th" ${t.dev?'':`onclick="${t.on}"`}><span class="sx-ic" style="background:${t.bg};color:${t.c}"><svg viewBox="0 0 24 24">${IC[t.i]}</svg></span><span><b>${t.t}</b><small>${t.s}</small></span>${t.dev?'<span class="sx-dev" style="margin-left:auto">En desarrollo</span>':t.n?`<span class="sx-bdg">${t.n}</span>`:''}</div>
  ${t.it.map(y=>`<div class="sx-sub" ${t.dev?'':`onclick="${y[1]}"`}>${y[0]}${y[2]?`<span class="sx-bdg" style="height:24px;min-width:24px;font-size:12px">${y[2]}</span>`:'<i>›</i>'}</div>`).join('')}</div>`;
}
function inicio(){
  const r=S.r, vis=S.jug.filter(j=>j.rama===r&&veGrupo(j.rama,j.categoria)&&j.estado!=='Cortado'), les=vis.filter(j=>j.lesion).length;
  const fijo=R().categoria, nom=App.perfil&&App.perfil.nombre||ROLES[R().rol];
  const T=[];
  if(esHC()&&ve('panel')) T.push({t:'Panel del Head Coach',s:'Resumen de todos los seleccionados',i:'coach',c:'var(--n2)',bg:'var(--sx-t)',on:"SX.go('panel')",n:les,it:[['Asistencia',"SX.go('panel')",''],[ao(r,'Lesionadas','Lesionados'),"SX.go('panel')",les],['Semanas de entrenamiento',"SX.go('panel')",''],['Planificación',"SX.dev()",'']]});
  if(ve('planteles')) T.push({t:'Seleccionados',s:fijo?ramaN(r)+' '+fijo:vis.length+' '+jws(r)+' · '+ramaN(r),i:'team',c:'#2d4f9e',bg:'#e3eaf7',on:"SX.go('planteles')",it:[['Seleccionados',"SX.go('planteles')",''],['Perfiles',"SX.go('planteles')",''],['Listados',"SX.go('listados')",''],['Evaluaciones',"SX.go('eval')",'']]});
  if(ve('entr')) T.push({t:'Entrenamientos',s:'Martes y jueves 19 hs',i:'cal',c:'#2f8a78',bg:'#dff0ec',on:"SX.go('entr')",it:[['Entrenamientos y asistencia',"SX.go('entr')",''],['Crear',"SX.go('entr');SX.crear()",''],['Suspender',"SX.go('entr');SX.suspender()",'']]});
  if(ve('cuerpo')){ const pa=agendaItems().filter(a=>a.fecha>=hoy()&&a.fecha<=U.iso(U.addDays(new Date(),7))).length;
    const inc=stAct().filter(x=>faltan(x).length||certPend(x)).length;
    T.push({t:'Cuerpo técnico',s:esHC()?'Plantel, agenda y accesos':'Plantel y agenda',i:'staff',c:'#6b4fa0',bg:'#ece6f6',on:"SX.ctab('plantel')",it:[['Plantel',"SX.ctab('plantel')",esHC()&&inc?inc:''],['Agenda',"SX.ctab('agenda')",pa||''],...(esHC()?[['Accesos',"SX.ctab('accesos')",'']]:[])]}); }
  if(ve('comunicacion')) T.push({t:'Comunicación',s:'Convocatorias en PDF por WhatsApp',i:'msg',c:'#1f9d55',bg:'#e3f4ea',on:"SX.go('comunicacion')",it:[['Convocatorias',"SX.go('comunicacion')",(S.cv||[]).length||''],...(cvGrupos().length?[['Nueva convocatoria',"SX.cvNueva()",'']]:[])]});
  if(ve('torneos')) T.push({dev:1,t:'Torneos Argentinos',s:'Fixture, rivales y evaluación',i:'trophy',c:'#d58a1f',bg:'#fbeedb',it:[['Fixture'],['Análisis rival'],['Evaluaciones por partido']]});
  if(ve('planificacion')) T.push({dev:1,t:'Planificación',s:'Plan anual y microciclos',i:'plan',c:'#3a8a8a',bg:'#dff0f0',it:[['Plan anual y microciclos'],['Ejercicios y pizarra']]});
  const rs=ramasVisibles();
  return `<div class="sx-top"><div><h2>Hola, ${esc(nom)}</h2><p>${fijo?(R().rol==='pf'?'Preparador físico · ':'Entrenador · ')+ramaN(r)+' '+fijo:'Seleccionados de '+ramaN(r)} · temporada ${new Date().getFullYear()+1}</p></div><div class="sx-sp"></div>
  ${rs.length>1?`<div class="sx-seg">${rs.map(([k,n])=>`<button aria-pressed="${S.r===k}" onclick="SX.rama('${k}')">${n}</button>`).join('')}</div>`:''}</div>
  <div class="sx-tiles">${T.map(tile).join('')}</div>`;
}

/* ---------- panel del head coach ---------- */
function panel(){
  const r=S.r, h=hoy(), m30=U.iso(U.addDays(new Date(),-30));
  const por=catsDe(r).map(c=>[c,prom(activos(r,c).map(j=>asisJug(j,m30))),activos(r,c).length]);
  const todos=catsDe(r).flatMap(c=>activos(r,c)), les=todos.filter(j=>j.lesion);
  const mes=h.slice(0,7), entMes=S.ent.filter(e=>e.rama===r&&e.categoria===S.c&&e.fecha.startsWith(mes)&&!e.suspendido&&e.tipo==='Entrenamiento').length;
  const lun=U.mondayOf(new Date()), sem=[3,2,1,0].map(k=>{const a=U.iso(U.addDays(lun,-7*k)),b=U.iso(U.addDays(lun,-7*k+6));
    const es=S.ent.filter(e=>e.rama===r&&e.fecha>=a&&e.fecha<=b&&!e.suspendido);
    let p=0,n=0; es.filter(e=>e.fecha<h).forEach(e=>activos(r,e.categoria).forEach(j=>{const x=S.asi.get(e.id+'|'+j.id); if(x==='P'){p++;n++} else if(x){n++}}));
    return {a,b,ent:es.filter(e=>e.tipo==='Entrenamiento').length,con:new Set(es.filter(e=>e.tipo==='Concentración').map(e=>e.fecha)).size,pct:n?Math.round(p/n*100):null,curso:k===0}});
  const prox=[]; S.ent.filter(e=>e.rama===r&&e.tipo==='Concentración'&&e.fecha>=h).forEach(e=>{const k=e.fecha;let x=prox.find(p=>p.f===k);if(!x){x={f:k,cats:[],hora:hm(e.hora),lugar:e.lugar};prox.push(x)}x.cats.push(e.categoria)});
  return `<div class="sx-top"><div><h2>Panel del Head Coach</h2><p>Seleccionados de ${ramaN(r)}</p></div><div class="sx-sp"></div>${ramasVisibles().length>1?`<div class="sx-seg">${RAMAS.map(([k,n])=>`<button aria-pressed="${S.r===k}" onclick="SX.rama('${k}')">${n}</button>`).join('')}</div>`:''}</div>
  <div class="sx-kpis"><div class="sx-kpi"><b>${todos.length}</b><span>${jws(r)} en ${catsDe(r).length} seleccionados</span></div><div class="sx-kpi"><b>${prom(por.map(x=>x[1]))??'—'}%</b><span>asistencia de los últimos 30 días</span></div><div class="sx-kpi"><b>${les.length}</b><span>${ao(r,'lesionadas','lesionados')}</span></div><div class="sx-kpi"><b>${entMes}</b><span>entrenamientos este mes por seleccionado</span></div></div>
  <div class="sx-grid"><div>
  <div class="sx-card"><h3>Asistencia por seleccionado</h3><div class="s">Últimos 30 días · tocá uno para ver el plantel</div>
  ${por.map(([c,a,k])=>`<div class="sx-row sx-click" onclick="SX.cat('${c}');SX.go('planteles')"><b style="width:84px">${c}</b><div class="sx-bar" style="height:13px"><i style="width:${a||0}%;background:${a!=null&&a<78?'#d9822b':'var(--n2)'}"></i></div><b style="width:50px;text-align:right;color:${a!=null&&a<78?'#b26a00':'inherit'}">${a??'—'}%</b><span class="sx-hm" style="color:var(--muted);width:64px;text-align:right">${k} jug.</span></div>`).join('')}</div>
  <div class="sx-card"><h3>Semanas de entrenamiento</h3><div class="s">Todos los seleccionados de ${ramaN(r)}</div>
  <table class="sx-tbl"><tr><th>Semana</th><th style="text-align:center">Entren.</th><th style="text-align:center" class="sx-hm">Concentr.</th><th>Asistencia</th></tr>
  ${sem.map(w=>{const x=fx(w.a),y=fx(w.b);return `<tr><td><b>${x.d} ${x.m} al ${y.d} ${y.m}</b>${w.curso?' <span class="sx-pill b">Esta semana</span>':''}</td><td style="text-align:center">${w.ent}</td><td style="text-align:center" class="sx-hm">${w.con}</td><td>${w.pct==null?'<span style="color:var(--muted)">en curso</span>':`<div style="display:flex;align-items:center;gap:8px"><div class="sx-bar"><i style="width:${w.pct}%"></i></div><b>${w.pct}%</b></div>`}</td></tr>`}).join('')}</table></div>
  <div class="sx-card"><div style="display:flex;align-items:center;gap:10px"><h3 style="flex:1">Planificación</h3><span class="sx-dev">En desarrollo</span></div><div class="s">Plan anual por seleccionado, microciclos semanales y ejercicios con pizarra</div></div>
  </div><div>
  <div class="sx-card"><h3>${ao(r,'Lesionadas','Lesionados')}</h3><div class="s">${les.length} en todos los seleccionados</div>
  ${les.length?les.map(j=>`<div class="sx-row sx-click" onclick="SX.perfil('${j.id}')"><span class="sx-av">${ini(j.nombre)}</span><div class="t"><b>${esc(j.nombre)}</b><div>${j.categoria} · ${esc(j.lesion.tipo)}</div><div style="margin-top:4px"><span class="sx-pill ${j.lesion.estado==='En diagnóstico'?'rd':j.lesion.estado==='Vuelta progresiva'?'ok':'wa'}">${esc(j.lesion.estado)}</span> <small style="color:var(--muted)">${j.lesion.desde?'hace '+diasEntre(j.lesion.desde,h)+' días':''}${j.lesion.vuelve?' · vuelve ~'+fCorta(j.lesion.vuelve):''}</small></div></div></div>`).join(''):'<div class="sx-empty">Sin lesiones cargadas</div>'}</div>
  <div class="sx-card"><h3>Próximas concentraciones</h3>${prox.length?prox.slice(0,4).map(p=>{const x=fx(p.f);return `<div class="sx-row"><div class="sx-dt"><small>${x.w}</small><b>${x.d}</b><small>${x.m}</small></div><div class="t"><b>Concentración</b><div>${p.cats.length===catsDe(r).length?'Todas las categorías':p.cats.join(' y ')} · ${esc(p.lugar)} · ${p.hora} hs</div></div></div>`}).join(''):'<div class="sx-empty">No hay concentraciones cargadas</div>'}</div>
  </div></div>`;
}

/* ---------- seleccionados (plantel) ---------- */
const estPill=j=>j.lesion?`<span class="sx-pill rd">${ao(j.rama,'Lesionada','Lesionado')}</span>`:j.estado==='Seleccionado'?`<span class="sx-pill ok">${ao(j.rama,'Seleccionada','Seleccionado')}</span>`:j.estado==='Preselección'?'<span class="sx-pill b">Preselección</span>':j.estado==='Cortado'?'<span class="sx-pill g">Corte</span>':'<span class="sx-pill g">Seguimiento</span>';
function planteles(){
  const X=activos(S.r,S.c), ed=editaGrupo(S.r,S.c);
  return `${filtros()}<div class="sx-top"><div><h2>${ramaN(S.r)} ${S.c}</h2><p>${X.length} ${jws(S.r)} · ${X.filter(j=>j.estado==='Seleccionado').length} ${ao(S.r,'seleccionadas','seleccionados')} · ${new Set(X.map(j=>j.club)).size} clubes</p></div><div class="sx-sp"></div>
  ${ed?`<button class="sx-btn" onclick="SX.subir()">Subir listado</button><button class="sx-btn p" onclick="SX.alta()">+ Agregar</button>`:''}</div>
  <div class="sx-card" style="padding:6px 12px"><table class="sx-tbl"><tr><th>${U.cap(jw(S.r))}</th><th class="sx-hm">Club</th><th class="sx-hm">Puesto</th><th>Estado</th><th class="sx-hm">Asistencia</th></tr>
  ${X.length?X.map(j=>{const a=asisJug(j);return `<tr class="sx-click" onclick="SX.perfil('${j.id}')"><td><span class="sx-name"><span class="sx-av">${ini(j.nombre)}</span>${esc(j.nombre)}</span></td><td class="sx-hm">${esc(j.club)}</td><td class="sx-hm">${pu(j)}</td><td>${estPill(j)}</td><td class="sx-hm"><div style="display:flex;align-items:center;gap:8px"><div class="sx-bar"><i style="width:${a||0}%;background:${a!=null&&a<75?'#d9822b':'var(--n2)'}"></i></div><b>${a??'—'}%</b></div></td></tr>`}).join(''):`<tr><td colspan="5" class="sx-empty">Todavía no hay ${jws(S.r)} en este seleccionado</td></tr>`}</table></div>`;
}

/* ---------- perfil ---------- */
const ESQ={'4-3-3':[['ARQ','Arquera',32,181],['LD','Lateral derecha',150,60],['DCD','Central derecha',130,140],['DCI','Central izquierda',130,222],['LI','Lateral izquierda',150,302],['VD','Volante derecha',300,85],['VC','Volante central',280,181],['VI','Volante izquierda',300,277],['ED','Extremo derecho',460,70],['DC','Delantera centro',490,181],['EI','Extremo izquierdo',460,292]],
'3-4-3':[['ARQ','Arquera',32,181],['DD','Defensora derecha',140,90],['LIB','Líbero',115,181],['DI','Defensora izquierda',140,272],['VD','Volante derecha',300,55],['VCD','Volante central der.',275,140],['VCI','Volante central izq.',275,222],['VI','Volante izquierda',300,307],['ED','Extremo derecho',460,70],['DC','Delantera centro',490,181],['EI','Extremo izquierdo',460,292]]};
const posN=(r,s)=>r==='C'?s.replace('Arquera','Arquero').replace('Defensora','Defensor').replace('Delantera','Delantero').replace(/ derecha/,' derecho').replace(/ izquierda/,' izquierdo'):s;
function cancha(j,ed){
  const P=j.posiciones||{}, E=P.esq||'4-3-3', Sx=P[E]||[];
  const fld=`<svg viewBox="0 0 600 362" style="width:100%;display:block;border-radius:14px" role="img" aria-label="Cancha ${E}"><rect width="600" height="362" fill="#2f7d4a"/>${[0,1,2,3,4,5].map(i=>`<rect x="${i*100}" width="50" height="362" fill="#2a7244"/>`).join('')}
  <g fill="none" stroke="#fff" stroke-width="2.5" opacity=".9"><rect x="6" y="6" width="588" height="350"/><line x1="300" y1="6" x2="300" y2="356"/><line x1="153" y1="6" x2="153" y2="356"/><line x1="447" y1="6" x2="447" y2="356"/><path d="M6 110 A96 96 0 0 1 102 181 A96 96 0 0 1 6 252"/><path d="M594 110 A96 96 0 0 0 498 181 A96 96 0 0 0 594 252"/></g>
  ${ESQ[E].map(([c,n,x,y0])=>{const y=362-y0,on=Sx.includes(c);return `<g ${ed?`style="cursor:pointer" onclick="SX.pos('${j.id}','${c}')"`:''}><title>${posN(j.rama,n)}</title><circle cx="${x}" cy="${y}" r="23" fill="${on?'var(--n2)':'#fff'}" stroke="${on?'#fff':'var(--n2)'}" stroke-width="3"/><text x="${x}" y="${y+5}" text-anchor="middle" font-family="Outfit,system-ui" font-weight="700" font-size="${c.length>2?12:14}" fill="${on?'#fff':'var(--n2)'}">${c}</text></g>`}).join('')}</svg>`;
  return `<div class="sx-h">Posiciones en la selección<span class="sx-sp"></span><div class="sx-seg">${Object.keys(ESQ).map(k=>`<button aria-pressed="${k===E}" onclick="SX.esq('${j.id}','${k}')">${k}</button>`).join('')}</div></div>${fld}
  <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center">${ed?'<small style="color:var(--muted)">Tocá las posiciones que puede jugar (puede ser más de una):</small>':''}${Sx.length?Sx.map(c=>{const x=ESQ[E].find(z=>z[0]===c);return `<span class="sx-pill b">${x?posN(j.rama,x[1]):c}</span>`}).join(''):'<span class="sx-pill g">Sin posiciones</span>'}</div>`;
}
function perfilHTML(j){
  const ed=editaGrupo(j.rama,j.categoria), st=veGrupo(j.rama,j.categoria), tst=puedeTests(j), a=asisJug(j), ev=j.evaluacion||{}, h=hoy();
  const meses=[3,2,1,0].map(k=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-k);const a1=U.iso(d),d2=new Date(d);d2.setMonth(d2.getMonth()+1);d2.setDate(0);return [U.MES3[d.getMonth()],asisJug(j,a1,U.iso(d2)<h?U.iso(d2):h)]});
  const conv=S.ent.filter(e=>e.rama===j.rama&&e.categoria===j.categoria&&e.tipo==='Concentración'&&e.fecha<=h&&S.asi.get(e.id+'|'+j.id)==='P').length;
  const T=j.tests||[];
  return `<div class="sx-pf"><span class="sx-av">${ini(j.nombre)}</span><div style="flex:1;min-width:0"><h2>${esc(j.nombre)}</h2><div style="color:var(--muted)">${ramaN(j.rama)} ${j.categoria} · ${pu(j)} · ${esc(j.club)}</div>
  <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${estPill(j)}${j.lesion?`<span class="sx-pill rd">${esc(j.lesion.tipo)} · ${esc(j.lesion.estado)}</span>`:''}${j.nacimiento?`<span class="sx-pill g">Nac. ${j.nacimiento.split('-').reverse().join('/')}</span>`:''}</div></div></div>
  ${ed&&j.estado!=='Cortado'?`<div class="f"><label>Estado</label><div class="sx-opts">${ESTADOS.map(e=>`<label><input type="radio" name="sxst" ${j.estado===e?'checked':''} onchange="SX.estado('${j.id}','${e}')"> ${e==='Seleccionado'?ao(j.rama,'Seleccionada','Seleccionado'):e}</label>`).join('')}</div></div>`:''}
  <div class="sx-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:6px"><div class="sx-kpi"><b>${a??'—'}%</b><span>asistencia</span></div><div class="sx-kpi"><b>${conv}</b><span>concentraciones</span></div><div class="sx-kpi"><b>${evProm(j).toFixed(1)}</b><span>evaluación promedio</span></div></div>
  <div class="sx-h">Evaluación ${ed?'<small>· de 1 a 5, se guarda sola</small>':''}</div>
  ${EVK.map(k=>{const v=+ev[k]||0,c=col(v);return ed?`<div class="sx-ev"><b>${k}</b><input type="range" min="1" max="5" step="0.1" value="${v||3}" aria-label="${k}" oninput="this.parentNode.querySelector('.sx-n5').textContent=(+this.value).toFixed(1)" onchange="SX.ev('${j.id}','${k}',this.value)"><span class="sx-n5" style="background:${c[0]};color:${c[1]}">${v?v.toFixed(1):'—'}</span></div>`:`<div class="sx-ev"><b>${k}</b><div class="sx-bar" style="height:12px"><i style="width:${v*20}%;background:${c[1]}"></i></div><span class="sx-n5" style="background:${c[0]};color:${c[1]}">${v?v.toFixed(1):'—'}</span></div>`}).join('')}
  ${st?cancha(j,ed):''}
  <div class="sx-h">Tests físicos <small>· los carga el PF</small>${tst?`<button class="sx-btn sm" onclick="SX.tests('${j.id}')">Cargar test</button>`:''}</div>
  <div class="sx-tests">${T.length?T.map(t=>{const d=(t.v-t.ant)*t.mejor,eq=Math.abs(d)<.005;return `<div class="sx-kpi"><span style="font-size:13px">${esc(t.n)}</span><b>${t.v}<small style="font-size:13px;color:var(--muted);font-weight:500"> ${t.u==='nivel'?'':t.u}</small></b><small style="color:${eq?'var(--muted)':d>0?'var(--ok)':'var(--rd)'}">${eq?'= igual':d>0?'▲ mejoró':'▼ bajó'} · antes ${t.ant}</small></div>`}).join(''):'<div class="sx-empty">Sin tests cargados</div>'}</div>
  <div class="sx-h">Asistencia por mes</div><div class="sx-meses">${meses.map(([m,v])=>`<div><i style="height:${(v||0)*.6}px;${v!=null&&v<75?'background:#d9822b':''}"></i><small>${m} · <b>${v??'—'}${v!=null?'%':''}</b></small></div>`).join('')}</div>
  <div class="sx-h">Lesión${st?`<button class="sx-btn sm" onclick="SX.lesion('${j.id}')">${j.lesion?'Actualizar':'Cargar lesión'}</button>`:''}</div>
  ${j.lesion?`<div class="sx-ro"><b>${esc(j.lesion.tipo)}</b> · ${esc(j.lesion.estado)}${j.lesion.desde?' · desde el '+fCorta(j.lesion.desde):''}${j.lesion.vuelve?' · vuelve ~'+fCorta(j.lesion.vuelve):''}</div>`:'<div class="sx-ro">Sin lesiones</div>'}
  <div class="sx-h">Documentación</div><div class="sx-tgl">${[['autorizacion','Autorización de padres'],['ficha_medica','Ficha médica']].map(([k,n])=>`<button class="${j[k]?'on':'off'}" ${ed?`onclick="SX.doc('${j.id}','${k}')"`:'disabled'}>${j[k]?'✓ '+n:'Falta '+n.toLowerCase()}</button>`).join('')}</div>
  ${st?`<div class="sx-h">Observaciones del cuerpo técnico</div>${ed?`<textarea class="sx-obs" onchange="SX.obs('${j.id}',this.value)">${esc(j.obs)}</textarea>`:`<div class="sx-ro">${esc(j.obs)||'—'}</div>`}`:''}
  ${ed&&j.estado!=='Cortado'?`<div class="actions" style="margin-top:18px;justify-content:space-between"><button class="btn danger" onclick="SX.baja('${j.id}')">Borrar del sistema</button><button class="btn" onclick="App_close()">Cerrar</button></div>`:`<div class="actions" style="margin-top:18px"><button class="btn" onclick="App_close()">Cerrar</button></div>`}`;
}
function perfil(id){ const j=S.jug.find(x=>x.id===id); if(!j) return; S.sheet={t:'perfil',id}; openS(perfilHTML(j),1);  }
function refreshSheet(){
  if(!U.$('#scrim').classList.contains('open')||!S.sheet) return;
  const sc=U.$('#sheet').scrollTop;
  if(S.sheet.t==='perfil'){ const j=S.jug.find(x=>x.id===S.sheet.id); if(j) U.$('#sheet').innerHTML='<div class="grab"></div>'+perfilHTML(j); }
  if(S.sheet.t==='asis'){ const b=U.$('#sxAsb'); if(b) b.innerHTML=asisBody(S.sheet.id); }
  U.$('#sheet').scrollTop=sc;
}

/* ---------- entrenamientos ---------- */
function entr(){
  if(!S.mes){ const d=new Date(); S.mes=new Date(d.getFullYear(),d.getMonth(),1); }
  const m=S.mes, h=hoy(), es=entGrupo(S.r,S.c), off=(m.getDay()+6)%7, dim=new Date(m.getFullYear(),m.getMonth()+1,0).getDate();
  let cal=['lun','mar','mié','jue','vie','sáb','dom'].map(x=>`<div class="h">${x}</div>`).join('');
  for(let i=0;i<off;i++) cal+='<div class="sx-day o"></div>';
  for(let d=1;d<=dim;d++){ const f=U.iso(new Date(m.getFullYear(),m.getMonth(),d)), its=es.filter(e=>e.fecha===f);
    const tx=its.map(e=>{ if(e.suspendido) return `<span class="sx-it x">${e.tipo==='Concentración'?'Concentración':hm(e.hora)+' hs'} · ${esc(e.motivo||'Suspendido')}</span>`;
      const X=activos(S.r,S.c).filter(j=>!j.lesion), mk=X.filter(j=>['P','A'].includes(S.asi.get(e.id+'|'+j.id))).length;
      return `<span class="sx-it ${e.tipo==='Concentración'?'c':f<h&&mk>=X.length&&X.length?'ok':''}">${e.tipo==='Concentración'?'Concentración':e.tipo==='Amistoso'?'Amistoso '+hm(e.hora):'Entren. '+hm(e.hora)}${f<=h&&mk?` · ${mk}/${X.length}`:''}</span>`; }).join('');
    cal+=`<button class="sx-day ${f===h?'hoy':''}" ${its.length?`onclick="SX.asis('${its[0].id}')"`:'disabled style="cursor:default"'} aria-label="${d} ${U.MESES[m.getMonth()]}"><b>${d}</b>${tx}</button>`; }
  const low=activos(S.r,S.c).map(j=>[j,asisJug(j,U.iso(U.addDays(new Date(),-30)))]).filter(x=>x[1]!=null).sort((a,b)=>a[1]-b[1]).slice(0,6);
  const prox=es.filter(e=>e.fecha>=h).slice(0,1)[0];
  return `${filtros()}<div class="sx-top"><div><h2>${U.cap(U.MESES[m.getMonth()])} ${m.getFullYear()}</h2><p>${ramaN(S.r)} ${S.c} · tocá un día para tomar asistencia</p></div>
  <div style="display:flex;gap:6px"><button class="sx-btn sm" onclick="SX.mesMov(-1)" aria-label="Mes anterior">‹</button><button class="sx-btn sm" onclick="SX.mesMov(0)">Hoy</button><button class="sx-btn sm" onclick="SX.mesMov(1)" aria-label="Mes siguiente">›</button></div><div class="sx-sp"></div>
  <button class="sx-btn p" onclick="SX.crear()">+ Crear entrenamiento</button><button class="sx-btn r" onclick="SX.suspender()">Suspender</button></div>
  <div class="sx-grid"><div><div class="sx-card" style="padding:14px"><div class="sx-cal">${cal}</div></div></div>
  <div>${prox?`<div class="sx-card"><h3>Próximo</h3><div class="sx-row sx-click" onclick="SX.asis('${prox.id}')"><div class="sx-dt"><small>${fx(prox.fecha).w}</small><b>${fx(prox.fecha).d}</b><small>${fx(prox.fecha).m}</small></div><div class="t"><b>${prox.tipo}${prox.suspendido?' · suspendido':''}</b><div>${hm(prox.hora)} hs · ${esc(prox.lugar)}</div>${(()=>{const n=activos(S.r,S.c).filter(j=>S.asi.get(prox.id+'|'+j.id)==='N').length;return n?`<div style="margin-top:4px"><span class="sx-pill wa">${n} avisaron que no van</span></div>`:''})()}</div></div></div>`:''}
  <div class="sx-card"><h3>Menos asistencia</h3><div class="s">Últimos 30 días</div>${low.length?low.map(([j,a])=>`<div class="sx-row sx-click" onclick="SX.perfil('${j.id}')"><span class="sx-av">${ini(j.nombre)}</span><div class="t"><b>${esc(j.nombre)}</b><div>${esc(j.club)}</div></div><b style="color:${a<75?'#b26a00':'var(--ok)'}">${a}%</b></div>`).join(''):'<div class="sx-empty">Todavía no hay asistencias tomadas</div>'}</div></div></div>`;
}
function asisBody(eid){
  const e=S.ent.find(x=>x.id===eid); if(!e) return '';
  const X=activos(e.rama,e.categoria), LS=X.filter(j=>j.lesion), Q=X.filter(j=>!j.lesion), st=j=>S.asi.get(e.id+'|'+j.id);
  const pen=Q.filter(j=>!['P','A'].includes(st(j))), pr=Q.filter(j=>st(j)==='P'), au=Q.filter(j=>st(j)==='A'), done=pr.length+au.length;
  const row=j=>`<div class="sx-ast"><span class="sx-av">${ini(j.nombre)}</span><span class="n">${esc(j.nombre)}<small>${esc(j.club)}${st(j)==='N'?' · <b style="color:#b26a00">avisó que no va</b>':''}</small></span><button class="sx-tg ${st(j)==='P'?'pr':''}" onclick="SX.mk('${e.id}','${j.id}','P')">Presente</button><button class="sx-tg ${st(j)==='A'?'au':''}" onclick="SX.mk('${e.id}','${j.id}','A')">Ausente</button></div>`;
  const sec=(t,c,L)=>L.length?`<div class="sx-sec" style="color:${c}"><span style="background:${c}"></span>${t}<span>${L.length}</span></div>${L.map(row).join('')}`:'';
  return `<div class="sx-sum"><b style="font-size:18px">${pr.length} presentes de ${Q.length}</b> <span style="color:var(--muted)">· ${pen.length?'faltan marcar '+pen.length:'todas marcadas ✓'}</span><div class="sx-bar" style="height:10px;margin-top:10px"><i style="width:${Q.length?done/Q.length*100:0}%;background:${pen.length?'var(--n2)':'var(--ok)'}"></i></div></div>
  ${sec('Por marcar','#d58a1f',pen)}${sec('Presentes','#2f7a45',pr)}${sec('Ausentes','#b3261e',au)}
  ${LS.length?`<div class="sx-sec" style="color:var(--muted)"><span style="background:#b9c0bb"></span>${ao(e.rama,'Lesionadas','Lesionados')}<span>${LS.length}</span></div>`+LS.map(j=>`<div class="sx-ast" style="opacity:.7"><span class="sx-av">${ini(j.nombre)}</span><span class="n">${esc(j.nombre)}<small>${esc(j.lesion.tipo)}</small></span><span class="sx-pill rd">Lesión</span></div>`).join(''):''}`;
}
function asis(eid){
  const e=S.ent.find(x=>x.id===eid); if(!e) return; const x=fx(e.fecha);
  S.sheet={t:'asis',id:eid};
  openS(`<div style="display:flex;align-items:flex-start;gap:10px"><div style="flex:1"><h2>${e.tipo} · ${x.w} ${x.d} ${x.m}</h2><p class="sub3">${ramaN(e.rama)} ${e.categoria} · ${hm(e.hora)} hs · ${esc(e.lugar)}</p></div></div>
  ${e.suspendido?`<div class="sx-lock">Suspendido${e.motivo?' por '+esc(e.motivo).toLowerCase():''}. <button class="sx-btn sm" onclick="SX.reactivar('${e.id}')">Reactivar</button></div>`:`<div id="sxAsb">${asisBody(eid)}</div>`}
  <div class="actions" style="margin-top:16px;justify-content:space-between">${!e.suspendido&&e.fecha>=hoy()?`<button class="btn danger" onclick="SX.suspender('${e.id}')">Suspender</button>`:'<span></span>'}<button class="btn primary" onclick="App_close();SX.draw()">Listo</button></div>`,1);
  
}
async function mk(eid,jid,v){
  const k=eid+'|'+jid, prev=S.asi.get(k);
  try{
    if(prev===v){ const {error}=await Net.sb.from('sel_asistencia').delete().eq('entrenamiento_id',eid).eq('jugador_id',jid); if(error) throw error; S.asi.delete(k); }
    else { const {error}=await Net.sb.from('sel_asistencia').upsert({entrenamiento_id:eid,jugador_id:jid,estado:v,asociacion_id:App.asoc.id,editado:new Date().toISOString()}); if(error) throw error; S.asi.set(k,v); }
  }catch(e){ fail(e); }
  refreshSheet();
}
/* ---------- crear entrenamientos (como en la app de clubes) ---------- */
const TIPOS_E=['Entrenamiento','Amistoso','Concentración'], HORAS=['18:30','19:00','20:00'], DLET=['L','M','M','J','V','S','D'];
const IC_S={cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',calp:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v6M9 16h6"/>',hora:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',lugar:'<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',desc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',rep:'<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',grupo:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/>'};
const icS=k=>`<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC_S[k]}</svg>`;
const lugaresUsados=r=>[...new Set(S.ent.filter(e=>e.rama===r&&e.lugar).sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(e=>e.lugar))].slice(0,4);
function crHasta(c){ const f=U.fromIso(c.fecha);
  if(c.hasta==='mes') return U.iso(new Date(f.getFullYear(),f.getMonth()+1,0));
  if(c.hasta==='2m') return U.iso(new Date(f.getFullYear(),f.getMonth()+2,f.getDate()));
  if(c.hasta==='sem') return U.iso(f.getMonth()<6?new Date(f.getFullYear(),5,30):new Date(f.getFullYear(),11,31));
  return c.hastaF||c.fecha; }
const concDias=c=>{ const L=[]; for(let d=U.fromIso(c.fecha);U.iso(d)<=c.cHasta&&L.length<21;d=U.addDays(d,1)) L.push(U.iso(d)); return L; };
function concAjustar(){ const c=S.cr; if(!c.cHasta||c.cHasta<c.fecha) c.cHasta=U.iso(U.addDays(U.fromIso(c.fecha),2)); c.cHoras=c.cHoras||{};
  const ds=concDias(c), base=(ds.map(f=>c.cHoras[f]).find(x=>x&&x.length)||['10:00','17:00']).slice(); ds.forEach(f=>{ if(!c.cHoras[f]) c.cHoras[f]=base.slice(); }); }
function crFilas(){ const c=S.cr, hora=c.hora, lugar=(c.lugar||'').trim(), rows=[];
  if(c.tipo==='Concentración'){ const ds=concDias(c);
    ds.forEach(f=>(c.cHoras[f]||[]).slice().sort().forEach(h=>c.cats.forEach(cat=>{ if(!entGrupo(S.r,cat).some(e=>e.fecha===f&&hm(e.hora)===h)) rows.push({asociacion_id:App.asoc.id,rama:S.r,categoria:cat,fecha:f,hora:h,lugar:lugar||null,tipo:'Concentración',descripcion:(c.desc||'').trim()||null,rival:null}); })));
    return {rows,fechas:ds}; }
  const fechas=[]; if(!c.rep) fechas.push(c.fecha); else { const fin=crHasta(c); for(let d=U.fromIso(c.fecha);U.iso(d)<=fin&&fechas.length<400;d=U.addDays(d,1)) if(c.dias.includes((d.getDay()+6)%7)) fechas.push(U.iso(d)); }
  fechas.forEach(f=>c.cats.forEach(cat=>{ if(!entGrupo(S.r,cat).some(e=>e.fecha===f&&hm(e.hora)===hora)) rows.push({asociacion_id:App.asoc.id,rama:S.r,categoria:cat,fecha:f,hora,lugar:lugar||null,tipo:c.tipo,descripcion:(c.desc||'').trim()||null,rival:c.tipo==='Amistoso'&&(c.rival||'').trim()||null}); }));
  return {rows,fechas}; }
const crNom=(t,n)=>t==='Amistoso'?(n===1?'amistoso':'amistosos'):t==='Concentración'?(n===1?'concentración':'concentraciones'):(n===1?'entrenamiento':'entrenamientos');
function crResumen(){ const c=S.cr, {rows}=crFilas(), n=rows.length, f=U.fromIso(c.fecha), esHoy=c.fecha===hoy();
  if(c.tipo==='Concentración'){ const ds=concDias(c), turnos=ds.reduce((a,x)=>a+(c.cHoras[x]||[]).length,0), R_=U.$('#crRes'), B=U.$('#crBtn'), ff=U.fromIso(c.cHasta);
    if(R_) R_.innerHTML=`<b>Concentración de ${U.plural(ds.length,'día','días')}</b><span>${n?esc([`Del ${U.DIAS[f.getDay()]} ${fCorta(c.fecha)} al ${U.DIAS[ff.getDay()]} ${fCorta(c.cHasta)}`,U.plural(turnos,'turno','turnos')+' de entrenamiento',(c.lugar||'').trim(),c.cats.length>1?c.cats.length+' seleccionados':''].filter(Boolean).join(' · ')):c.cats.length?(turnos?'Ya existen esos horarios.':'Poné al menos un horario.'):'Elegí al menos un seleccionado.'}</span>`;
    if(B){ B.disabled=!n; B.textContent=n?`Crear concentración (${U.plural(turnos,'turno','turnos')})`:'Crear'; } return; }
  const det=[`Desde ${esHoy?'Hoy':U.cap(U.DIAS[f.getDay()])} ${fCorta(c.fecha)}`,c.hora,(c.lugar||'').trim(),c.rep?'hasta '+fCorta(crHasta(c))+'/'+crHasta(c).slice(0,4):'',c.cats.length>1?c.cats.length+' seleccionados':''].filter(Boolean).join(' · ');
  const R_=U.$('#crRes'), B=U.$('#crBtn');
  if(R_) R_.innerHTML=`<b>${n?n+' '+crNom(c.tipo,n):'Nada para crear'}</b><span>${n?esc(det):c.cats.length?'Ya existen en esas fechas y horario.':'Elegí al menos un seleccionado.'}</span>`;
  if(B){ B.disabled=!n; B.textContent=n?`Crear ${n} ${crNom(c.tipo,n)}`:'Crear'; } }
function crUI(){
  const c=S.cr, cs=catsVisibles(S.r).filter(x=>editaGrupo(S.r,x)), h=hoy(), dias=[0,1,2,3,4].map(i=>U.iso(U.addDays(U.fromIso(h),i))), fueraDias=!dias.includes(c.fecha), lugs=lugaresUsados(S.r), otraH=!HORAS.includes(c.hora);
  const sec=(ic,t,extra)=>`<div class="sx-crh">${icS(ic)}<b>${t}</b>${extra||''}</div>`;
  const T_=U.$('#crTit'); if(T_) T_.textContent=c.tipo==='Amistoso'?'Nuevo amistoso':c.tipo==='Concentración'?'Nueva concentración':'Nuevo entrenamiento';
  U.$('#crUI').innerHTML=`
  <div class="sx-crt">${TIPOS_E.map(t=>`<button aria-pressed="${c.tipo===t}" onclick="SX.crSet('tipo','${t}')">${t}</button>`).join('')}</div>
  ${cs.length>1?`<div class="sx-crc">${sec('grupo','Seleccionados')}<div class="sx-crb wr">${cs.map(x=>`<button aria-pressed="${c.cats.includes(x)}" onclick="SX.crCat('${x}')">${x}</button>`).join('')}</div></div>`:''}
  <div class="sx-crc">${c.tipo==='Concentración'?concUI(sec,dias,h):`${sec('cal','Día')}
   <div class="sx-crb dias">${dias.map((f,i)=>{ const d=U.fromIso(f); return `<button aria-pressed="${c.fecha===f}" onclick="SX.crSet('fecha','${f}')"><small>${i?U.DIAS[d.getDay()].toUpperCase():'HOY'}</small><b>${d.getDate()}</b></button>`; }).join('')}
    <label class="sx-crcal" aria-pressed="${fueraDias}">${fueraDias?`<small>${U.DIAS[U.fromIso(c.fecha).getDay()].toUpperCase()}</small><b>${U.fromIso(c.fecha).getDate()}/${U.fromIso(c.fecha).getMonth()+1}</b>`:icS('calp')}<input type="date" min="${h}" value="${c.fecha}" onchange="if(this.value)SX.crSet('fecha',this.value)" aria-label="Elegir otra fecha"></label></div>
   ${sec('hora','Hora')}
   <div class="sx-crb">${HORAS.map(x=>`<button aria-pressed="${c.hora===x}" onclick="SX.crSet('hora','${x}')">${x}</button>`).join('')}<label class="sx-crotra" aria-pressed="${otraH}"><span>${otraH?c.hora:'Otra'}</span><input type="time" value="${c.hora}" onchange="if(this.value)SX.crSet('hora',this.value)" aria-label="Otra hora"></label></div>`}
   ${sec('lugar','Lugar')}
   ${lugs.length?`<div class="sx-crb wr">${lugs.map(x=>`<button aria-pressed="${c.lugar===x}" onclick="SX.crSet('lugar',${esc(JSON.stringify(x))})">${esc(x)}</button>`).join('')}</div>`:''}
   <input class="sx-cri" value="${esc(c.lugar||'')}" placeholder="Escribí el lugar" oninput="SX.crTxt('lugar',this.value)">
   ${c.tipo==='Amistoso'?`${sec('grupo','Rival',' <i>· opcional</i>')}<input class="sx-cri" value="${esc(c.rival||'')}" placeholder="Ej. Selección de Tucumán" oninput="SX.crTxt('rival',this.value)">`:''}</div>
  <div class="sx-crc">${sec('desc','Descripción',' <i>· opcional</i>')}<input class="sx-cri" value="${esc(c.desc||'')}" placeholder="Qué se va a trabajar" oninput="SX.crTxt('desc',this.value)"></div>
  ${c.tipo==='Concentración'?'':`<div class="sx-crc">${sec('rep','Repetir',`<label class="sx-sw"><input type="checkbox" ${c.rep?'checked':''} onchange="SX.crSet('rep',this.checked)" aria-label="Repetir"><i></i></label>`)}<p class="sx-crsub">Crear varios de una vez</p>
   ${c.rep?`<div class="sx-crb sem">${DLET.map((l,i)=>`<button aria-pressed="${c.dias.includes(i)}" onclick="SX.crDia(${i})" aria-label="${U.DIAS_L[(i+1)%7]}">${l}</button>`).join('')}</div>
   <div class="sx-crh" style="margin-top:12px"><b>Hasta</b></div>
   <div class="sx-crb">${[['mes','Fin de mes'],['2m','2 meses'],['sem','Semestre']].map(([k,n])=>`<button aria-pressed="${c.hasta===k}" onclick="SX.crSet('hasta','${k}')">${n}</button>`).join('')}<label class="sx-crotra" aria-pressed="${c.hasta==='fecha'}"><span>${c.hasta==='fecha'&&c.hastaF?fCorta(c.hastaF):'Fecha'}</span><input type="date" min="${c.fecha}" value="${c.hastaF||c.fecha}" onchange="if(this.value){SX.crSet('hastaF',this.value);SX.crSet('hasta','fecha');}" aria-label="Hasta una fecha"></label></div>`:''}</div>`}
  <div class="sx-crres" id="crRes"></div>
  <button class="sx-crgo" id="crBtn" onclick="SX.crearGo(this)">Crear</button>
  <button class="btn" style="width:100%;margin-top:8px" onclick="App_close()">Cancelar</button>`;
  crResumen();
}
function concUI(sec,dias,h){ const c=S.cr; concAjustar(); const ds=concDias(c), fin=[1,2,3,4].map(i=>U.iso(U.addDays(U.fromIso(c.fecha),i))), finFuera=!fin.includes(c.cHasta)&&c.cHasta!==c.fecha;
  const db=(f,k,lbl)=>{ const d=U.fromIso(f); return `<button aria-pressed="${(k==='fecha'?c.fecha:c.cHasta)===f}" onclick="SX.crSet('${k==='fecha'?'fecha':'cHasta'}','${f}')"><small>${lbl||U.DIAS[d.getDay()].toUpperCase()}</small><b>${d.getDate()}</b></button>`; };
  const cal=(k,v,fuera,min)=>`<label class="sx-crcal" aria-pressed="${fuera}">${fuera?`<small>${U.DIAS[U.fromIso(v).getDay()].toUpperCase()}</small><b>${U.fromIso(v).getDate()}/${U.fromIso(v).getMonth()+1}</b>`:icS('calp')}<input type="date" min="${min}" value="${v}" onchange="if(this.value)SX.crSet('${k}',this.value)" aria-label="Elegir fecha"></label>`;
  return `${sec('cal','Empieza')}<div class="sx-crb dias">${dias.map((f,i)=>db(f,'fecha',i?'':'HOY')).join('')}${cal('fecha',c.fecha,!dias.includes(c.fecha),h)}</div>
   ${sec('cal','Termina')}<div class="sx-crb dias">${db(c.fecha,'cHasta','MISMO')}${fin.map(f=>db(f,'cHasta')).join('')}${cal('cHasta',c.cHasta,finFuera,c.fecha)}</div>
   ${sec('hora','Horarios de entrenamiento')}<p class="sx-crsub" style="margin-top:-4px">Uno o varios por día (por ejemplo, mañana y tarde).</p>
   <div class="sx-cdl">${ds.map(f=>{ const d=U.fromIso(f), H=(c.cHoras[f]||[]).slice().sort();
     return `<div class="sx-cd"><div class="sx-cdd"><small>${U.DIAS[d.getDay()].toUpperCase()}</small><b>${d.getDate()}/${d.getMonth()+1}</b></div>
     <div class="sx-cdh">${H.map(x=>`<span class="sx-cdt">${x}<button onclick="SX.cQuitar('${f}','${x}')" aria-label="Quitar ${x}">✕</button></span>`).join('')||'<span class="sx-libre">Sin entrenamiento</span>'}
     <label class="sx-cdadd">+ Hora<input type="time" onchange="if(this.value)SX.cAgregar('${f}',this.value)" aria-label="Agregar horario el ${U.fmtDia(f)}"></label></div></div>`; }).join('')}</div>
   ${ds.length>1?`<button class="sx-btn sm" style="margin-top:8px" onclick="SX.cCopiar()">Usar los horarios del ${U.DIAS_L[U.fromIso(c.fecha).getDay()]} en todos los días</button>`:''}`;
}
function crear(){
  const cs=catsVisibles(S.r).filter(x=>editaGrupo(S.r,x)); if(!cs.length) return toast('No tenés seleccionados a cargo.');
  const lugs=lugaresUsados(S.r), hoyD=(U.fromIso(hoy()).getDay()+6)%7;
  S.cr={tipo:'Entrenamiento',cats:[cs.includes(S.c)?S.c:cs[0]],fecha:hoy(),hora:'19:00',lugar:lugs[0]||'',desc:'',rival:'',rep:false,dias:[hoyD],hasta:'mes',hastaF:''};
  S.sheet={t:'crear'};
  openS(`<div class="sx-crtop"><span class="sx-pill b">${ramaN(S.r).slice(0,3).toUpperCase()}</span><h2 id="crTit" style="margin:0">Nuevo entrenamiento</h2></div><div id="crUI"></div>`);
  crUI();
}
async function crearGo(b){
  const {rows}=crFilas(); if(!rows.length) return toast('No hay nada para crear.');
  b.disabled=true;
  try{ const {data,error}=await Net.sb.from('sel_entrenamientos').insert(rows).select(); if(error) throw error; S.ent=S.ent.concat(data).sort((a,b)=>a.fecha.localeCompare(b.fecha)||hm(a.hora).localeCompare(hm(b.hora))); draw(); const c=S.cr, n=data.length, txt=crWa(c,data);
    openS(`<h2>¡Listo! ${c.tipo==='Concentración'?'Concentración creada':U.cap(U.plural(n,crNom(c.tipo,1),crNom(c.tipo,2)))}</h2><p class="sub3">Avisales por WhatsApp. Este es el mensaje:</p><div class="sx-wa">${esc(txt)}</div>
    <div class="actions" style="margin-top:14px"><button class="btn" onclick="App_close()">Cerrar</button><a class="btn primary" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(txt)}">Mandar por WhatsApp</a></div>`); }
  catch(e){ b.disabled=false; fail(e); }
}
function crWa(c,data){
  if(c.tipo==='Concentración'){ const cats=[...new Set(data.map(e=>e.categoria))], by={}; data.forEach(e=>{ const L=by[e.fecha]=by[e.fecha]||[]; if(!L.includes(hm(e.hora))) L.push(hm(e.hora)); }); const fs=Object.keys(by).sort();
    return [`*SELECCIÓN ${(App.asoc.ciudad||'').toUpperCase()} ${ramaN(S.r).toUpperCase()} ${cats.join(' / ').toUpperCase()}*`,`Concentración del ${U.fmtDia(fs[0])} al ${U.fmtDia(fs[fs.length-1])}`,data[0].lugar?`📍 ${data[0].lugar}`:'','',...fs.map(f=>`📅 ${U.cap(U.fmtDia(f))}: ${by[f].sort().join(' y ')} hs`),data[0].descripcion?`\n📝 ${data[0].descripcion}`:'',`— ${App.asoc.sigla||App.asoc.nombre} · Seleccionados`].filter(x=>x!==null&&x!==undefined).join('\n').replace(/\n{3,}/g,'\n\n'); } const fs=[...new Set(data.map(e=>e.fecha))].sort(), cats=[...new Set(data.map(e=>e.categoria))], e=data[0];
  return [`*SELECCIÓN ${(App.asoc.ciudad||'').toUpperCase()} ${ramaN(S.r).toUpperCase()} ${cats.join(' / ').toUpperCase()}*`,
    `${c.tipo==='Amistoso'?'Amistoso'+(e.rival?' vs. '+e.rival:''):c.tipo}${fs.length>1?'s':''}:`,
    ...fs.slice(0,12).map(f=>`📅 ${U.cap(U.fmtDia(f))} · ${hm(e.hora)} hs`),fs.length>12?`…y ${fs.length-12} más`:'',
    e.lugar?`📍 ${e.lugar}`:'',e.descripcion?`📝 ${e.descripcion}`:'',`— ${App.asoc.sigla||App.asoc.nombre} · Seleccionados`].filter(Boolean).join('\n'); }
const CRX={
  crSet(k,v){ const c=S.cr; c[k]=v; if(k==='fecha'&&c.cHasta&&c.cHasta<v) c.cHasta=U.iso(U.addDays(U.fromIso(v),2)); if(k==='fecha'){ const d=(U.fromIso(v).getDay()+6)%7; if(!c.rep) c.dias=[d]; if(c.hastaF&&c.hastaF<v) c.hastaF=''; } crUI(); },
  crTxt(k,v){ S.cr[k]=v; crResumen(); const L=U.$('#crUI'); if(k==='lugar'&&L) L.querySelectorAll('.sx-crc .sx-crb button').forEach(b=>{ if(b.getAttribute('onclick').includes("'lugar'")) b.setAttribute('aria-pressed',String(b.textContent===v)); }); },
  cAgregar(f,h){ const L=S.cr.cHoras[f]=S.cr.cHoras[f]||[]; if(!L.includes(h)) L.push(h); crUI(); },
  cQuitar(f,h){ S.cr.cHoras[f]=(S.cr.cHoras[f]||[]).filter(x=>x!==h); crUI(); },
  cCopiar(){ const c=S.cr, b=(c.cHoras[c.fecha]||[]).slice(); concDias(c).forEach(f=>c.cHoras[f]=b.slice()); crUI(); toast('Horarios copiados'); },
  crCat(x){ const c=S.cr, i=c.cats.indexOf(x); i>=0?c.cats.splice(i,1):c.cats.push(x); crUI(); },
  crDia(i){ const c=S.cr, k=c.dias.indexOf(i); k>=0?c.dias.splice(k,1):c.dias.push(i); crUI(); }
};
function msgSusp(e,mot){ return `*SELECCIÓN ${(App.asoc.ciudad||'').toUpperCase()} ${ramaN(e.rama).toUpperCase()} ${e.categoria.toUpperCase()}*\nSe suspende ${e.tipo==='Concentración'?'la concentración':'el entrenamiento'} del ${U.fmtDia(e.fecha)} (${hm(e.hora)} hs) por ${mot.toLowerCase()}. Les avisamos la próxima fecha.`; }
function suspender(eid){
  const fs=entGrupo(S.r,S.c).filter(e=>e.fecha>=hoy()&&!e.suspendido);
  if(!fs.length) return toast('No hay entrenamientos próximos para suspender.');
  const sel=eid||fs[0].id;
  S.sheet={t:'susp'};
  openS(`<h2>Suspender</h2><p class="sub3">${ramaN(S.r)} ${S.c}</p>
  <div class="f"><label for="sxSd">Día</label><select id="sxSd">${fs.map(e=>`<option value="${e.id}" ${e.id===sel?'selected':''}>${U.cap(U.fmtDia(e.fecha))} · ${hm(e.hora)} hs · ${e.tipo}</option>`).join('')}</select></div>
  <div class="f"><span class="lbl">Motivo</span><div class="sx-opts">${MOTIVOS.map((m,i)=>`<label><input type="radio" name="sxmo" value="${m}" ${i===0?'checked':''}> ${m}</label>`).join('')}</div></div>
  <div class="sx-wa" id="sxWa"></div>
  <div class="actions" style="margin-top:14px"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" style="background:#b3261e" onclick="SX.suspGo(this)">Suspender y avisar</button></div>`);
  const up=()=>{ const e=S.ent.find(x=>x.id===U.$('#sxSd').value), m=U.$('#sheet').querySelector('[name=sxmo]:checked').value; U.$('#sxWa').textContent=msgSusp(e,m); };
  U.$('#sxSd').onchange=up; U.$('#sheet').querySelectorAll('[name=sxmo]').forEach(r=>r.onchange=up); up();
}
async function suspGo(b){
  const e=S.ent.find(x=>x.id===U.$('#sxSd').value), m=U.$('#sheet').querySelector('[name=sxmo]:checked').value, txt=msgSusp(e,m);
  b.disabled=true;
  try{ const {data,error}=await Net.sb.from('sel_entrenamientos').update({suspendido:true,motivo:m}).eq('id',e.id).select(); if(error) throw error; if(!data.length) throw new Error('permission');
    Object.assign(e,data[0]); App.closeSheet(); draw();
    App.toast('Suspendido. Avisá por WhatsApp:',`<a class="wa" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(txt)}">Abrir WhatsApp</a>`); }
  catch(err){ b.disabled=false; fail(err); }
}
async function reactivar(eid){
  const e=S.ent.find(x=>x.id===eid);
  try{ const {data,error}=await Net.sb.from('sel_entrenamientos').update({suspendido:false,motivo:null}).eq('id',eid).select(); if(error) throw error; if(!data.length) throw new Error('permission'); Object.assign(e,data[0]); asis(eid); draw(); toast('Entrenamiento reactivado'); }
  catch(err){ fail(err); }
}

/* ---------- listados: cortes ---------- */
function listados(){
  const X=grupo(S.r,S.c), act=X.filter(j=>j.estado!=='Cortado'), cor=X.filter(j=>j.estado==='Cortado'), k=S.r+S.c, M=S.cortes[k]=S.cortes[k]||{}, nc=act.filter(j=>M[j.id]).length, ed=editaGrupo(S.r,S.c);
  return `${filtros()}<div class="sx-top"><div><h2>Listado · ${ramaN(S.r)} ${S.c}</h2><p>${ed?'Marcá quiénes siguen entrenando a partir de hoy y quiénes quedan afuera':'Solo el entrenador del seleccionado y el Head Coach hacen cortes'}</p></div></div>
  <div class="sx-grid"><div><div class="sx-card" style="padding:6px 16px">${act.map(j=>`<div class="sx-ast"><span class="sx-av">${ini(j.nombre)}</span><span class="n">${esc(j.nombre)}<small>${pu(j)} · ${esc(j.club)} · asistencia ${asisJug(j)??'—'}%</small></span>${j.lesion?'<span class="sx-pill rd sx-hm">Lesión</span>':''}${ed?`<button class="sx-tg ${M[j.id]?'':'pr'}" onclick="SX.ct('${j.id}',0)">Sigue</button><button class="sx-tg ${M[j.id]?'au':''}" onclick="SX.ct('${j.id}',1)">Corte</button>`:''}</div>`).join('')||`<div class="sx-empty">Sin ${jws(S.r)}</div>`}</div></div>
  <div>${ed?`<div class="sx-card"><h3>Resumen</h3><div class="sx-kpis" style="grid-template-columns:1fr 1fr;margin:10px 0"><div class="sx-kpi"><b style="color:var(--ok)">${act.length-nc}</b><span>siguen entrenando</span></div><div class="sx-kpi"><b style="color:var(--rd)">${nc}</b><span>quedan afuera</span></div></div>
  <button class="sx-btn p" style="width:100%" ${nc?'':'disabled'} onclick="SX.ctGo(this)">Confirmar cortes desde hoy</button><p style="color:var(--muted);font-size:13.5px;margin:10px 0 0">Los que quedan afuera dejan de aparecer en la asistencia. Se guarda la fecha y queda en su perfil.</p></div>`:''}
  <div class="sx-card"><h3>Cortes anteriores</h3>${cor.length?cor.map(j=>`<div class="sx-row"><span class="sx-av">${ini(j.nombre)}</span><div class="t"><b>${esc(j.nombre)}</b><div>Corte del ${j.corte_fecha?fCorta(j.corte_fecha):'—'} · ${esc(j.club)}</div></div>${ed?`<button class="sx-btn sm" onclick="SX.volver('${j.id}')">Reincorporar</button>`:''}</div>`).join(''):'<div class="s" style="margin:0">Todavía no hubo cortes en esta categoría</div>'}</div></div></div>`;
}
async function ctGo(b){
  const M=S.cortes[S.r+S.c]||{}, ids=Object.keys(M); if(!ids.length) return toast('Marcá primero quiénes quedan afuera.');
  b.disabled=true; let n=0;
  for(const id of ids){ const j=S.jug.find(x=>x.id===id); if(j&&await upd(j,{estado:'Cortado',estado_previo:j.estado,corte_fecha:hoy()})) n++; }
  S.cortes[S.r+S.c]={}; draw(); toast(U.plural(n,'corte confirmado','cortes confirmados'));
}
async function volver(id){ const j=S.jug.find(x=>x.id===id); if(await upd(j,{estado:j.estado_previo&&j.estado_previo!=='Cortado'?j.estado_previo:'Seguimiento',estado_previo:null,corte_fecha:null},j.nombre+' vuelve a entrenar')) draw(); }

/* ---------- evaluaciones ---------- */
function evalv(){
  const X=activos(S.r,S.c).slice().sort((a,b)=>evProm(b)-evProm(a));
  const t=(j,n)=>{const x=(j.tests||[]).find(z=>z.n.startsWith(n));return x?x.v:'—'};
  return `${filtros()}<div class="sx-top"><div><h2>Evaluaciones · ${ramaN(S.r)} ${S.c}</h2><p>El entrenador carga técnica, táctica y actitud; el PF la parte física y los tests. Tocá un nombre para cargar.</p></div></div>
  <div class="sx-card" style="padding:6px 12px;overflow-x:auto"><table class="sx-tbl"><tr><th>${U.cap(jw(S.r))}</th>${EVK.map(k=>`<th style="text-align:center">${k}</th>`).join('')}<th style="text-align:center">Prom.</th><th class="sx-hm" style="text-align:center">Yo-Yo</th><th class="sx-hm" style="text-align:center">Sprint 30 m</th></tr>
  ${X.map(j=>`<tr class="sx-click" onclick="SX.perfil('${j.id}')"><td><span class="sx-name"><span class="sx-av sx-hm">${ini(j.nombre)}</span>${esc(j.nombre)}</span></td>${EVK.map(k=>{const v=+(j.evaluacion||{})[k]||0,c=col(v);return `<td style="text-align:center"><span class="sx-n5" style="background:${c[0]};color:${c[1]}">${v?v.toFixed(1):'—'}</span></td>`}).join('')}<td style="text-align:center"><b style="font-size:17px">${evProm(j).toFixed(1)}</b></td><td class="sx-hm" style="text-align:center">${t(j,'Yo-Yo')}</td><td class="sx-hm" style="text-align:center">${t(j,'Sprint')} s</td></tr>`).join('')}</table></div>`;
}

/* ---------- vista de la jugadora ---------- */
function jugHome(){
  const j=yo();
  if(!j) return `<div class="soon"><h2>Hola</h2><p>Tu usuario todavía no está vinculado a un perfil de ${jw('D')}. Pedile al Head Coach que lo configure.</p></div>`;
  const h=hoy(), prox=entGrupo(j.rama,j.categoria).filter(e=>e.fecha>=h).slice(0,4), ev=j.evaluacion||{}, a=asisJug(j), yy=(j.tests||[]).find(t=>t.n.startsWith('Yo-Yo'));
  const sus=entGrupo(j.rama,j.categoria).filter(e=>e.fecha>=h&&e.suspendido).slice(0,3);
  return `<div style="max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:18px">
  <div class="sx-card" style="display:flex;gap:16px;align-items:center;background:linear-gradient(115deg,#fff 60%,var(--sx-t))"><span class="sx-av" style="width:68px;height:68px;font-size:23px">${ini(j.nombre)}</span><div style="flex:1;min-width:0"><h2 style="margin:0">Hola, ${esc(j.nombre.split(' ')[0])}</h2><div style="color:var(--muted)">Selección ${esc(App.asoc.ciudad||'')} · ${ramaN(j.rama)} ${j.categoria} · ${esc(j.club)}</div><div style="margin-top:6px">${estPill(j)}</div></div></div>
  <div class="sx-card"><h3>Próximos entrenamientos</h3><div class="s">Si no podés ir, avisá con tiempo</div>
  ${prox.length?prox.map(e=>{const x=fx(e.fecha),st=S.asi.get(e.id+'|'+j.id);return `<div class="sx-row"><div class="sx-dt"><small>${x.w}</small><b>${x.d}</b><small>${x.m}</small></div><div class="t"><b>${e.tipo}</b><div>${hm(e.hora)} hs · ${esc(e.lugar)}</div></div>${e.suspendido?`<span class="sx-pill rd">Suspendido</span>`:st==='N'?`<span class="sx-pill wa">Avisaste que no vas</span><button class="sx-btn sm" onclick="SX.voy('${e.id}')">Deshacer</button>`:st==='P'?'<span class="sx-pill ok">Presente</span>':st==='A'?'<span class="sx-pill rd">Ausente</span>':`<button class="sx-btn sm" onclick="SX.novoy('${e.id}')">No voy</button>`}</div>`}).join(''):'<div class="sx-empty">No hay entrenamientos cargados</div>'}</div>
  ${sus.length?`<div class="sx-card"><h3>Avisos</h3>${sus.map(e=>`<div class="sx-row"><span class="sx-pill rd">!</span><div class="t"><b>Se suspende ${e.tipo==='Concentración'?'la concentración':'el entrenamiento'} del ${U.fmtDia(e.fecha)}</b><div>${esc(e.motivo||'')}</div></div></div>`).join('')}</div>`:''}
  <div class="sx-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:0"><div class="sx-kpi"><b>${a??'—'}%</b><span>mi asistencia</span></div><div class="sx-kpi"><b>${evProm(j).toFixed(1)}</b><span>mi evaluación</span></div><div class="sx-kpi"><b>${yy?yy.v:'—'}</b><span>Yo-Yo test</span></div></div>
  <div class="sx-card"><h3>Mi evaluación</h3>${EVK.map(k=>{const v=+ev[k]||0,c=col(v);return `<div class="sx-ev"><b>${k}</b><div class="sx-bar" style="height:12px"><i style="width:${v*20}%;background:${c[1]}"></i></div><span class="sx-n5" style="background:${c[0]};color:${c[1]}">${v?v.toFixed(1):'—'}</span></div>`}).join('')}</div>
  <div class="sx-card"><h3>Mi documentación</h3>${[['autorizacion','Autorización de padres'],['ficha_medica','Ficha médica']].map(([k,n])=>`<div class="sx-row"><div class="t"><b>${n}</b></div>${j[k]?'<span class="sx-pill ok">✓ Entregada</span>':'<span class="sx-pill rd">Falta entregar</span>'}</div>`).join('')}</div>
  <button class="sx-btn" style="width:100%" onclick="SX.perfil('${j.id}')">Ver mi perfil completo</button></div>`;
}
async function novoy(eid){ const j=yo(); try{ const {error}=await Net.sb.from('sel_asistencia').insert({entrenamiento_id:eid,jugador_id:j.id,estado:'N',asociacion_id:App.asoc.id}); if(error) throw error; S.asi.set(eid+'|'+j.id,'N'); draw(); toast('Le avisamos al cuerpo técnico'); }catch(e){ fail(e); } }
async function voy(eid){ const j=yo(); try{ const {error}=await Net.sb.from('sel_asistencia').delete().eq('entrenamiento_id',eid).eq('jugador_id',j.id); if(error) throw error; S.asi.delete(eid+'|'+j.id); draw(); toast('Listo, quedás como que vas'); }catch(e){ fail(e); } }

/* ---------- altas ---------- */
function alta(){
  S.sheet={t:'alta'};
  openS(`<h2>Agregar ${jw(S.r)}</h2><p class="sub3">${ramaN(S.r)} ${S.c} · solo datos de ejemplo en esta demo</p>
  <div class="f"><label for="sxN">Nombre y apellido</label><input id="sxN" autocomplete="off"></div>
  <div class="pair"><div class="f"><label for="sxC">Club</label><input id="sxC" autocomplete="off"></div><div class="f"><label for="sxP">Puesto</label><select id="sxP">${PUESTO[S.r].map((p,i)=>`<option value="${i}" ${i===1?'selected':''}>${p}</option>`).join('')}</select></div></div>
  <div class="f"><label for="sxE">Estado</label><select id="sxE">${ESTADOS.map(e=>`<option>${e}</option>`).join('')}</select></div>
  <div class="actions"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" onclick="SX.altaGo(this)">Agregar</button></div>`);
  setTimeout(()=>U.$('#sxN').focus(),50);
}
async function insertar(rows,b){
  b.disabled=true;
  try{ const {data,error}=await Net.sb.from('sel_jugadores').insert(rows).select(); if(error) throw error; S.jug=S.jug.concat(data); App.closeSheet(); draw(); toast(U.plural(data.length,jw(S.r)+' agregad'+ao(S.r,'a','o'),jws(S.r)+' agregad'+ao(S.r,'as','os'))); }
  catch(e){ b.disabled=false; fail(e); }
}
const base=()=>({asociacion_id:App.asoc.id,rama:S.r,categoria:S.c,orden:9999,evaluacion:{},tests:[],posiciones:{esq:'4-3-3','4-3-3':[],'3-4-3':[]}});
function altaGo(b){ const n=U.$('#sxN').value.trim(); if(!n) return toast('Escribí el nombre.'); insertar([Object.assign(base(),{nombre:n,club:U.$('#sxC').value.trim(),puesto:+U.$('#sxP').value,estado:U.$('#sxE').value})],b); }
function subir(){
  S.sheet={t:'subir'};
  openS(`<h2>Subir listado</h2><p class="sub3">${ramaN(S.r)} ${S.c} · copiá las columnas desde Excel y pegalas acá</p>
  <div class="f"><label for="sxLst">Una persona por renglón: <b>Nombre y apellido</b> · <b>Club</b> (separados por tabulación, punto y coma o coma)</label><textarea id="sxLst" rows="8" placeholder="Ana Pérez&#9;Club Ejemplo"></textarea></div>
  <div class="actions"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" onclick="SX.subirGo(this)">Agregar a Seguimiento</button></div>`);
}
function subirGo(b){
  const rows=U.$('#sxLst').value.split(/\r?\n/).map(l=>l.split(/\t|;|,/).map(x=>x.trim())).filter(x=>x[0]).map(([n,c])=>Object.assign(base(),{nombre:n,club:c||'',puesto:1,estado:'Seguimiento'}));
  if(!rows.length) return toast('Pegá al menos un nombre.'); insertar(rows,b);
}

/* ---------- edición de perfil ---------- */
const J=id=>S.jug.find(x=>x.id===id);
async function ev(id,k,v){ const j=J(id), e=Object.assign({},j.evaluacion||{}); e[k]=Math.round(+v*10)/10; if(await upd(j,{evaluacion:e},'Evaluación guardada')) refreshSheet(); }
async function estado(id,e){ const j=J(id); if(await upd(j,{estado:e},'Estado: '+e)){ refreshSheet(); draw(); } }
async function doc(id,k){ const j=J(id), p={}; p[k]=!j[k]; if(await upd(j,p,'Documentación actualizada')) refreshSheet(); }
async function obs(id,v){ await upd(J(id),{obs:v},'Observaciones guardadas'); }
async function esqSet(id,k){ const j=J(id), P=Object.assign({'4-3-3':[],'3-4-3':[]},j.posiciones||{}); P.esq=k; if(editaGrupo(j.rama,j.categoria)) await upd(j,{posiciones:P}); else j.posiciones=P; refreshSheet(); }
async function pos(id,c){ const j=J(id), P=JSON.parse(JSON.stringify(Object.assign({esq:'4-3-3','4-3-3':[],'3-4-3':[]},j.posiciones||{}))), L=P[P.esq]=P[P.esq]||[], i=L.indexOf(c); if(i>=0) L.splice(i,1); else L.push(c); if(await upd(j,{posiciones:P})) refreshSheet(); }
async function baja(id){ const j=J(id); if(!confirmar('¿Borrar a '+j.nombre+' del sistema? Se pierde su historial. Para sacarl'+ao(j.rama,'a','o')+' del plantel usá Listados → Corte.')) return;
  try{ const {error}=await Net.sb.from('sel_jugadores').delete().eq('id',id); if(error) throw error; S.jug=S.jug.filter(x=>x.id!==id); App.closeSheet(); draw(); toast('Borrad'+ao(j.rama,'a','o')); }catch(e){ fail(e); } }
// sin diálogos del navegador: doble toque para confirmar
let _conf=null; function confirmar(m){ if(_conf===m){ _conf=null; return true; } _conf=m; toast(m+' Tocá de nuevo para confirmar.'); setTimeout(()=>{ if(_conf===m) _conf=null; },6000); return false; }
function tests(id){
  const j=J(id), T=(j.tests&&j.tests.length?j.tests:[{n:'Yo-Yo test (nivel)',u:'nivel',mejor:1},{n:'Sprint 30 m',u:'s',mejor:-1},{n:'Salto CMJ',u:'cm',mejor:1},{n:'Agilidad 5-10-5',u:'s',mejor:-1}]);
  S.sheet={t:'tests',id};
  openS(`<h2>Cargar test físico</h2><p class="sub3">${esc(j.nombre)} · el valor actual pasa a "antes"</p>
  ${T.map((t,i)=>`<div class="prow"><label for="sxT${i}">${esc(t.n)}</label><input id="sxT${i}" type="number" step="0.01" inputmode="decimal" value="${t.v??''}" placeholder="${t.u==='nivel'?'nivel':t.u}"></div>`).join('')}
  <div class="actions" style="margin-top:14px"><button class="btn" onclick="SX.perfil('${id}')">Volver</button><button class="btn primary" onclick="SX.testsGo('${id}',this)">Guardar</button></div>`);
  S._T=T;
}
async function testsGo(id,b){
  const j=J(id), T=S._T.map((t,i)=>{ const v=U.$('#sxT'+i).value; if(v===''||+v===t.v) return t; return Object.assign({},t,{ant:t.v??+v,v:+v}); });
  b.disabled=true; if(await upd(j,{tests:T},'Test guardado')) perfil(id); else b.disabled=false;
}
function lesion(id){
  const j=J(id), L=j.lesion||{}, d=L.vuelve?Math.max(0,diasEntre(hoy(),L.vuelve)):7;
  S.sheet={t:'lesion',id};
  openS(`<h2>${j.lesion?'Actualizar lesión':'Cargar lesión'}</h2><p class="sub3">${esc(j.nombre)}</p>
  <div class="f"><label for="sxLt">Lesión</label><input id="sxLt" value="${esc(L.tipo||'')}" placeholder="Ej. esguince de tobillo"></div>
  <div class="pair"><div class="f"><label for="sxLe">Estado</label><select id="sxLe">${['En diagnóstico','En kinesiología','En recuperación','Vuelta progresiva'].map(x=>`<option ${L.estado===x?'selected':''}>${x}</option>`).join('')}</select></div>
  <div class="f"><label for="sxLv">Vuelve en (días)</label><input id="sxLv" type="number" min="0" value="${d}"></div></div>
  <div class="actions" style="justify-content:space-between">${j.lesion?`<button class="btn" onclick="SX.alta_med('${id}')">Dar el alta</button>`:'<span></span>'}<span style="display:flex;gap:10px"><button class="btn" onclick="SX.perfil('${id}')">Volver</button><button class="btn primary" onclick="SX.lesionGo('${id}',this)">Guardar</button></span></div>`);
}
async function lesionGo(id,b){
  const j=J(id), t=U.$('#sxLt').value.trim(); if(!t) return toast('Escribí la lesión.');
  b.disabled=true; const L={tipo:t,estado:U.$('#sxLe').value,desde:(j.lesion&&j.lesion.desde)||hoy(),vuelve:U.iso(U.addDays(new Date(),+U.$('#sxLv').value||0))};
  if(await upd(j,{lesion:L},'Lesión guardada')){ perfil(id); draw(); } else b.disabled=false;
}
async function altaMed(id){ const j=J(id); if(await upd(j,{lesion:null},'Alta médica guardada')){ perfil(id); draw(); } }

/* ---------- secciones: qué perfil ve qué (lo elige el admin, por asociación) ---------- */
const SECC=[
  ['panel','Panel del Head Coach',['hc']],
  ['planteles','Seleccionados y perfiles',['hc','entrenador','pf']],
  ['entr','Entrenamientos y asistencia',['hc','entrenador','pf']],
  ['listados','Listados y cortes',['hc','entrenador','pf']],
  ['eval','Evaluaciones',['hc','entrenador','pf']],
  ['cuerpo','Cuerpo técnico (plantel y agenda)',['hc','entrenador','pf']],
  ['comunicacion','Comunicación',['hc','entrenador','pf','jugadora']],
  ['torneos','Torneos Argentinos',['hc','entrenador']],
  ['planificacion','Planificación',['hc']]
];
const PERF=[['hc','Head Coach'],['entrenador','Entrenador/a'],['pf','PF'],['jugadora','Jugadora']];
const secRoles=k=>{ const m=(App.asoc&&App.asoc.sel_secciones)||{}; return Array.isArray(m[k])?m[k]:(SECC.find(s=>s[0]===k)||[,,[]])[2]; };
const ve=k=>R().rol==='admin'||secRoles(k).includes(R().rol);
function secciones(){
  S.sheet={t:'secc'};
  openS(`<h2>Secciones</h2><p class="sub3">Elegí qué ve cada perfil en ${esc(App.asoc.nombre)}. Vos, como administrador, ves todo.</p>
  <div class="sx-sectbl"><div class="sx-secrow h"><span></span>${PERF.map(p=>`<b>${p[1]}</b>`).join('')}</div>
  ${SECC.map(([k,n])=>`<div class="sx-secrow"><span>${n}</span>${PERF.map(([r])=>`<label><input type="checkbox" data-k="${k}" data-r="${r}" ${secRoles(k).includes(r)?'checked':''} aria-label="${n}: ${r}"></label>`).join('')}</div>`).join('')}</div>
  <p class="sub3" style="margin-top:10px">Los permisos de la base no cambian: esto solo muestra u oculta las secciones.</p>
  <div class="actions"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" onclick="SX.seccGo(this)">Guardar</button></div>`,true);
}
async function seccGo(b){
  const m={}; SECC.forEach(([k])=>m[k]=[...U.$('#sheet').querySelectorAll(`[data-k="${k}"]:checked`)].map(x=>x.dataset.r));
  b.disabled=true;
  try{ const {error}=await Net.sb.rpc('sel_guardar_secciones',{p:m}); if(error) throw error; App.asoc.sel_secciones=m; App_close(); draw(); toast('Secciones guardadas'); }
  catch(e){ b.disabled=false; fail(e); }
}

/* ---------- cuerpo técnico: agenda y accesos ---------- */
const TIPOS_AG=['Reunión','Viaje','Partido','Otro'];
const agCol={Reunión:['#ece6f6','#6b4fa0'],Viaje:['#e3eaf7','#2d4f9e'],Partido:['#fbeedb','#b26a00'],Otro:['#f0eeee','#55627E'],Concentración:['#dff0ec','#2f8a78']};
const grupoTxt=(r,c)=>c?ramaN(r)+' '+c:'Todo el cuerpo técnico';
function cuerpo(){
  const sub=S.ct||'plantel', T=[['plantel','Plantel'],['agenda','Agenda'],...(esHC()?[['accesos','Accesos']]:[])];
  const tabs=`<div class="sx-seg" role="group" aria-label="Cuerpo técnico">${T.map(([k,n])=>`<button aria-pressed="${sub===k}" onclick="SX.ctab('${k}')">${n}</button>`).join('')}</div>`;
  return sub==='accesos'&&esHC()?accesos(tabs):sub==='agenda'?agenda(tabs):plantel(tabs);
}
/* ---------- plantel del cuerpo técnico (fichas) ---------- */
const FUNC=['Entrenador/a principal','Asistente','Preparador/a físico/a','Kinesiólogo/a','Médico/a','Jefe de equipo','Videoanalista','Coordinación','Otro'];
const telWa=t=>{ let d=String(t||'').replace(/\D/g,''); if(!d) return ''; if(d.startsWith('0')) d=d.slice(1); if(!d.startsWith('54')) d='549'+d; return d; };
const miEmail=()=>String(App.perfil&&App.perfil.email||'').toLowerCase();
const yoStaff=()=>S.st.find(x=>String(x.email||'').toLowerCase()===miEmail());
const faltan=x=>[!x.foto&&'foto',!x.telefono&&'teléfono',!x.dni&&'DNI',!x.nacimiento&&'fecha de nacimiento'].filter(Boolean);
function certEstado(x){
  if(!x.cert_fecha) return ['Sin certificado','wa'];
  const d=diasEntre(x.cert_fecha,hoy());
  if(d>365) return ['Vencido','rd'];
  return ['Vigente hasta '+fCorta(U.iso(U.addDays(U.fromIso(x.cert_fecha),365))),'ok'];
}
const certPend=x=>certEstado(x)[1]!=='ok';
const gruposTxt=g=>{ g=g||[]; if(!g.length) return ''; if(g.length>3) return g.length+' seleccionados';
  return g.map(x=>{ const [r,c]=x.split('|'); return ramaN(r)+' '+c; }).join(', '); };
const avatar=(x,big)=>x.foto?`<img class="sx-foto${big?' big':''}" src="${esc(x.foto)}" alt="">`:`<span class="sx-ini${big?' big':''}">${ini(x.nombre)}</span>`;
const stAct=()=>S.st.filter(x=>!x.baja), fBaja=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
const editaFicha=x=>esHC()||(R().rol==='entrenador'&&(x.grupos||[]).length&&x.grupos.every(g=>{ const [r,c]=g.split('|'); return editaGrupo(r,c); }));
function plantel(tabs){
  const F=S.stf||'todos', L=stAct(), B=S.st.filter(x=>x.baja), inc=L.filter(x=>faltan(x).length), cp=L.filter(certPend), q=U.norm(S.stq||'');
  const V=(F==='inc'?inc:F==='cert'?cp:F==='baja'?B:L).filter(x=>!q||U.norm(x.nombre+' '+x.funcion).includes(q));
  const ed=esHC()||R().rol==='entrenador';
  const row=x=>{ const fa=faltan(x), ce=certEstado(x), tw=telWa(x.telefono), mio=String(x.email||'').toLowerCase()===miEmail();
    return `<div class="sx-stf ${editaFicha(x)||mio?'sx-click':''}" ${editaFicha(x)||mio?`onclick="SX.stEdit('${x.id}')"`:''}>${avatar(x)}
    <div class="t"><b>${esc(x.nombre)}${mio?' <span class="sx-pill b">Vos</span>':''}</b><div>${esc(x.funcion)}${x.grupos&&x.grupos.length?' · '+esc(gruposTxt(x.grupos)):''}</div>
    ${x.baja?`<span class="sx-pill g sx-cert">Dado de baja el ${fBaja(x.baja)}</span>`:`${fa.length?`<div class="sx-falta">Falta: ${fa.join(', ')}</div>`:''}<span class="sx-pill ${ce[1]} sx-cert">Certificado: ${ce[0].toLowerCase()}</span>`}</div>
    <div class="sx-stb">${tw?`<a class="sx-wabtn" target="_blank" rel="noopener" href="https://wa.me/${tw}" onclick="event.stopPropagation()">WhatsApp</a><a class="sx-callbtn" href="tel:${esc(String(x.telefono).replace(/[^\d+]/g,''))}" onclick="event.stopPropagation()">Llamar</a>`:'<span class="sx-pill g">Sin teléfono</span>'}</div></div>`; };
  const yo=yoStaff();
  return `<div class="sx-top"><div><h2>Plantel del cuerpo técnico</h2><p>${esHC()?'Todos los seleccionados de '+esc(App.asoc.nombre):'Tu seleccionado'} · tocá una persona para ver su ficha</p></div><div class="sx-sp"></div>${tabs}</div>
  <div class="sx-stbar"><div class="sx-chips" role="group" aria-label="Filtro">
   <button class="sx-chip" aria-pressed="${F==='todos'}" onclick="SX.stf('todos')">Todos · ${L.length}</button>
   <button class="sx-chip" aria-pressed="${F==='inc'}" onclick="SX.stf('inc')">Datos incompletos · ${inc.length}</button>
   <button class="sx-chip" aria-pressed="${F==='cert'}" onclick="SX.stf('cert')">Certificado pendiente · ${cp.length}</button>${B.length&&ed?`<button class="sx-chip" aria-pressed="${F==='baja'}" onclick="SX.stf('baja')">Dados de baja · ${B.length}</button>`:''}</div>
   <div class="sx-sp"></div><input class="sx-buscar" id="sxStq" type="search" placeholder="Buscar por nombre" value="${esc(S.stq||'')}" oninput="SX.stq(this.value)" aria-label="Buscar por nombre"><button class="sx-btn sm" onclick="SX.miPerfil()">Mi perfil</button>${ed?'<button class="sx-btn p sm" onclick="SX.stEdit()">+ Sumar</button>':''}</div>
  <div class="sx-stlist" id="sxStL">${V.map(row).join('')||'<div class="sx-empty">'+(q?'No encontré a nadie con ese nombre':'No hay nadie en esta lista')+'</div>'}</div>${F==='baja'&&B.length?'<p class="sx-note">Las fichas dadas de baja quedan guardadas. Tocá una para verla o volver a sumarla.</p>':''}`;
}
function miPerfil(){ const y=yoStaff(); if(y) return stEdit(y.id); stEdit(null,true); }
function stEdit(id,propio){
  const x=id?S.st.find(y=>y.id===id):(propio?{nombre:App.perfil&&App.perfil.nombre||'',funcion:{entrenador:'Entrenador/a principal',pf:'Preparador/a físico/a',hc:'Coordinación',admin:'Coordinación'}[R().rol]||'Asistente',email:miEmail(),grupos:R().categoria?[R().rama+'|'+R().categoria]:[]}:{funcion:'Asistente',grupos:[S.r+'|'+S.c]});
  if(!x) return;
  const mio=String(x.email||'').toLowerCase()===miEmail()&&!!miEmail(), full=!id?(!propio||esHC()):editaFicha(x), ce=certEstado(x);
  S.sheet={t:'st',id,propio:!!propio}; S._foto=x.foto||null; S._cert=null; S._dni=null; S._tit=(x.titulos_archivos||[]).slice(); S._titN=[];
  const grupos=RAMAS.flatMap(([r])=>catsDe(r).map(c=>[r+'|'+c,ramaN(r)+' '+c])).filter(([g])=>{ const [r,c]=g.split('|'); return esHC()||editaGrupo(r,c)||(x.grupos||[]).includes(g); });
  openS(`<p class="sub3" style="margin:0 0 10px">${mio?'Tus datos los ve solo el cuerpo técnico de la asociación.':'Ficha del cuerpo técnico'}</p>
  <div class="sx-card sx-fic"><div class="sx-fichead"><label class="sx-fotobtn" title="Cambiar foto">${avatar(x,true).replace('class="sx-','id="sxFotoV" class="sx-')}<input type="file" accept="image/*" onchange="SX.stFoto(this)" hidden></label>
   <div><b class="sx-fn">${esc(x.nombre||'Persona nueva')}</b><div class="s" style="margin:0">${esc(x.funcion)}</div><small class="s">Tocá la foto para cambiarla</small></div></div>
   ${full?`<div class="f"><label for="sxSn">Nombre</label><input id="sxSn" value="${esc(x.nombre||'')}" placeholder="Nombre y apellido"></div>
   <div class="pair"><div class="f"><label for="sxSf">Función</label><select id="sxSf">${FUNC.map(f=>`<option ${x.funcion===f?'selected':''}>${f}</option>`).join('')}</select></div>
   <div class="f"><label for="sxSm">Mail</label><input id="sxSm" type="email" value="${esc(x.email||'')}" placeholder="Opcional" autocapitalize="none"></div></div>
   <div class="f"><span class="lbl">Seleccionados a cargo</span><div class="sx-opts">${grupos.map(([g,n])=>`<label><input type="checkbox" data-g="${g}" ${(x.grupos||[]).includes(g)?'checked':''}> ${n}</label>`).join('')}</div></div>`:''}
   <div class="f"><label for="sxSt">Teléfono / WhatsApp <i class="sx-req">*</i></label><input id="sxSt" type="tel" value="${esc(x.telefono||'')}" placeholder="Ej. 261 555 1234"></div>
   <div class="pair"><div class="f"><label for="sxSd">DNI <i class="sx-req">*</i></label><input id="sxSd" inputmode="numeric" value="${esc(x.dni||'')}"></div>
   <div class="f"><label for="sxSb">Nacimiento <i class="sx-req">*</i></label><input id="sxSb" type="date" value="${x.nacimiento||''}"></div></div>
   <div class="f"><span class="lbl">Foto del DNI</span><div class="sx-files">${x.dni_archivo?`<button class="sx-file" onclick="SX.verArch('${esc(x.dni_archivo)}')">📄 Ver foto del DNI</button>`:''}
    <label class="sx-btn sm sx-uplb" id="sxDniL"><span>${x.dni_archivo?'Cambiar foto':'Subir foto (frente y dorso)'}</span><input type="file" accept="image/*,application/pdf" onchange="SX.stArch(this,'dni')" hidden></label></div></div></div>
  <div class="sx-card sx-fic"><h3 style="font-size:17px">Más datos</h3>
   <div class="f"><label for="sxSe">Contacto de emergencia</label><input id="sxSe" value="${esc(x.emergencia||'')}" placeholder="Nombre y teléfono"></div>
   <div class="f"><label for="sxSc">Títulos y cursos</label><input id="sxSc" value="${esc(x.titulos||'')}" placeholder="Ej. Entrenador/a nivel 2, Prof. de Educación Física"></div>
   <div class="f"><span class="lbl">Archivos de títulos y cursos</span><div class="sx-files" id="sxTitF">${(x.titulos_archivos||[]).map((a,i)=>`<span class="sx-file"><button onclick="SX.verArch('${esc(a.path)}')">📄 ${esc(a.nombre)}</button><button class="x" aria-label="Quitar" onclick="SX.titQuitar(${i})">✕</button></span>`).join('')}
    <label class="sx-btn sm sx-uplb"><span>+ Subir título o curso</span><input type="file" accept="application/pdf,image/*" multiple onchange="SX.stArch(this,'tit')" hidden></label></div>
    <small class="s" style="display:block;margin-top:6px">Para los Torneos Argentinos piden la titulación de entrenadores y PF.</small></div>
   <div class="f"><span class="lbl">Certificado de buena conducta <span class="sx-pill ${ce[1]}">${ce[0]}</span></span>
    <div class="pair" style="align-items:end"><div class="f" style="margin:0"><label for="sxSk" style="font-weight:500">Fecha de emisión</label><input id="sxSk" type="date" value="${x.cert_fecha||''}"></div>
    <div class="f" style="margin:0"><label class="sx-btn sx-upl" id="sxCertL">${x.cert_archivo?'Cambiar PDF o foto':'Subir PDF o foto'}<input type="file" accept="application/pdf,image/*" onchange="SX.stCert(this)" hidden></label></div></div>
    ${x.cert_archivo?`<button class="sx-lnk" onclick="SX.stVerCert('${x.id}')">Ver el certificado cargado</button>`:''}
    <small class="s" style="display:block;margin-top:6px">Se pide una vez al año. Al presentarlo tiene que tener menos de 5 días desde la emisión.</small></div>
   <div class="f"><label for="sxSo">Notas</label><textarea id="sxSo" rows="2">${esc(x.obs||'')}</textarea></div></div>
  <button class="sx-btn p" style="width:100%;margin-top:4px" onclick="SX.stGo(this)">Guardar</button>
  ${mio?'<button class="sx-btn" style="width:100%;margin-top:10px" onclick="SX.clave()">Cambiar mi contraseña</button>':''}
  <div class="actions" style="justify-content:space-between;margin-top:10px">${id&&editaFicha(x)&&!(String(x.email||'').toLowerCase()===miEmail()&&miEmail())?(x.baja?`<button class="btn" style="color:var(--ok)" onclick="SX.stAlta('${id}')">Volver a sumar al plantel</button>`:`<button class="btn" style="color:var(--rd)" onclick="SX.stDel('${id}')">Sacar del plantel</button>`):'<span></span>'}<button class="btn" onclick="App_close()">Cerrar</button></div>`,true);
}
function stArch(inp,tipo){ const fs=[...(inp.files||[])]; if(!fs.length) return; if(fs.some(f=>f.size>5*1024*1024)) return toast('Cada archivo tiene que pesar menos de 5 MB.');
  if(tipo==='dni'){ S._dni=fs[0]; const l=U.$('#sxDniL span'); if(l) l.textContent='✓ '+fs[0].name.slice(0,28); return; }
  S._titN=S._titN.concat(fs); const box=U.$('#sxTitF'); if(box) box.insertAdjacentHTML('afterbegin',fs.map(f=>`<span class="sx-file new">📎 ${esc(f.name.slice(0,40))}</span>`).join('')); inp.value=''; }
function titQuitar(i){ S._tit.splice(i,1); const box=U.$('#sxTitF'); if(box&&box.children[i+S._titN.length]) box.children[i+S._titN.length].remove(); toast('Se quita al guardar.'); }
async function verArch(path){ try{ const {data,error}=await Net.sb.storage.from('sel-docs').createSignedUrl(path,300); if(error) throw error; window.open(data.signedUrl,'_blank'); }catch(e){ fail(e); } }
// foto: se achica en el teléfono antes de guardarla
function stFoto(inp){ const f=inp.files&&inp.files[0]; if(!f) return; const img=new Image(), u=URL.createObjectURL(f);
  img.onload=()=>{ const s=240, c=document.createElement('canvas'), k=Math.max(s/img.width,s/img.height); c.width=c.height=s; const g=c.getContext('2d');
    g.drawImage(img,(s-img.width*k)/2,(s-img.height*k)/2,img.width*k,img.height*k); S._foto=c.toDataURL('image/jpeg',.82); URL.revokeObjectURL(u);
    const v=U.$('#sxFotoV'); if(v) v.outerHTML=`<img id="sxFotoV" class="sx-foto big" src="${S._foto}" alt="">`; };
  img.onerror=()=>toast('No pude leer esa imagen.'); img.src=u; }
function stCert(inp){ const f=inp.files&&inp.files[0]; if(!f) return; if(f.size>5*1024*1024) return toast('El archivo pesa más de 5 MB.');
  S._cert=f; const l=U.$('#sxCertL'); if(l) l.firstChild.textContent='✓ '+f.name.slice(0,28); }
async function stVerCert(id){ const x=S.st.find(y=>y.id===id); if(!x||!x.cert_archivo) return;
  try{ const {data,error}=await Net.sb.storage.from('sel-docs').createSignedUrl(x.cert_archivo,300); if(error) throw error; window.open(data.signedUrl,'_blank'); }catch(e){ fail(e); } }
async function stGo(b){
  const sh=S.sheet||{}, id=sh.id, x=id?S.st.find(y=>y.id===id):null, v=k=>{ const e=U.$(k); return e?e.value.trim():null; };
  const row={telefono:v('#sxSt')||null,dni:(v('#sxSd')||'').replace(/\D/g,'')||null,nacimiento:v('#sxSb')||null,emergencia:v('#sxSe')||null,titulos:v('#sxSc')||null,obs:v('#sxSo')||null,foto:S._foto||null,cert_fecha:v('#sxSk')||null};
  if(U.$('#sxSn')){ row.nombre=v('#sxSn'); if(!row.nombre) return toast('Escribí el nombre.'); row.funcion=v('#sxSf'); row.email=(v('#sxSm')||'').toLowerCase()||null;
    row.grupos=[...U.$('#sheet').querySelectorAll('[data-g]:checked')].map(e=>e.dataset.g); if(!row.grupos.length&&!esHC()) return toast('Elegí al menos un seleccionado.'); row.orden=FUNC.indexOf(row.funcion); }
  else if(!id){ row.nombre=App.perfil&&App.perfil.nombre||miEmail(); row.email=miEmail(); row.funcion={entrenador:'Entrenador/a principal',pf:'Preparador/a físico/a'}[R().rol]||'Coordinación'; }
  if(S._cert&&!row.cert_fecha) return toast('Poné la fecha de emisión del certificado.');
  if(S._cert&&diasEntre(row.cert_fecha,hoy())>5) return toast('El certificado tiene que tener menos de 5 días desde la emisión.');
  if(row.cert_fecha&&row.cert_fecha>hoy()) return toast('La fecha de emisión no puede ser futura.');
  b.disabled=true; b.textContent='Guardando…';
  try{
    const sube=async(f,tipo)=>{ const ext=(f.name.split('.').pop()||'pdf').toLowerCase().replace(/[^a-z0-9]/g,''), path=`${App.asoc.id}/${tipo}/${id||'nuevo'}-${Date.now()}-${Math.random().toString(36).slice(2,7)}.${ext}`;
      const {error:ue}=await Net.sb.storage.from('sel-docs').upload(path,f,{upsert:true,contentType:f.type||undefined}); if(ue) throw ue; return path; };
    if(S._dni) row.dni_archivo=await sube(S._dni,'dni');
    const tit=S._tit.slice(); for(const f of S._titN) tit.push({path:await sube(f,'titulos'),nombre:f.name.slice(0,60)}); row.titulos_archivos=tit;
    if(S._cert){ const ext=(S._cert.name.split('.').pop()||'pdf').toLowerCase().replace(/[^a-z0-9]/g,''), path=`${App.asoc.id}/certificados/${id||'nuevo'}-${Date.now()}.${ext}`;
      const {error:ue}=await Net.sb.storage.from('sel-docs').upload(path,S._cert,{upsert:true,contentType:S._cert.type||undefined}); if(ue) throw ue; row.cert_archivo=path; }
    const q=id?Net.sb.from('sel_staff').update(row).eq('id',id):Net.sb.from('sel_staff').insert(Object.assign({asociacion_id:App.asoc.id},row));
    const {data,error}=await q.select(); if(error) throw error; if(!data.length) throw new Error('permission');
    S.st=S.st.filter(y=>y.id!==data[0].id).concat(data).sort((a,c)=>a.orden-c.orden||a.nombre.localeCompare(c.nombre)); App_close(); draw(); toast('Ficha guardada'); }
  catch(e){ b.disabled=false; b.textContent='Guardar'; fail(e); }
}
const accDe=x=>x.email&&S.roles.find(r=>r.email===String(x.email).toLowerCase()&&r.rol!=='admin');
async function stDel(id){ const x=S.st.find(y=>y.id===id); if(!x) return;
  const ac=accDe(x)&&accDe(x).activo!==false;
  if(!confirmar('¿Sacar a '+x.nombre+' del plantel? Su ficha no se borra: queda guardada en "Dados de baja" y la podés volver a sumar cuando quieras.'+(ac?' Además deja de poder entrar a la app.':''))) return;
  try{ const {data,error}=await Net.sb.rpc('sel_staff_baja',{p_id:id,p_baja:true}); if(error) throw error;
    x.baja=U.iso(new Date()); if(data==='acceso_cortado'){ const a=accDe(x); if(a) a.activo=false; }
    App_close(); draw(); toast(data==='acceso_cortado'?'Dado de baja y sin acceso a la app':'Dado de baja'); }catch(e){ fail(e); } }
async function stAlta(id){ const x=S.st.find(y=>y.id===id); if(!x) return;
  try{ const {data,error}=await Net.sb.rpc('sel_staff_baja',{p_id:id,p_baja:false}); if(error) throw error;
    x.baja=null; if(data==='acceso_vuelto'){ const a=accDe(x); if(a) a.activo=true; }
    if(!S.st.some(y=>y.baja)) S.stf='todos'; App_close(); draw(); toast(data==='acceso_vuelto'?'De vuelta en el plantel, con acceso a la app':'De vuelta en el plantel'); }catch(e){ fail(e); } }
function clave(){
  S.sheet={t:'clave'};
  openS(`<h2>Cambiar mi contraseña</h2><p class="sub3">La vas a usar la próxima vez que entres</p>
  <div class="f"><label for="sxP1">Contraseña nueva</label><input id="sxP1" type="password" autocomplete="new-password"></div>
  <div class="f"><label for="sxP2">Repetila</label><input id="sxP2" type="password" autocomplete="new-password"></div>
  <div class="actions"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" onclick="SX.claveGo(this)">Cambiar</button></div>`);
}
async function claveGo(b){ const a=U.$('#sxP1').value, c=U.$('#sxP2').value;
  if(a.length<6) return toast('Tiene que tener al menos 6 caracteres.'); if(a!==c) return toast('Las dos no coinciden.');
  b.disabled=true; try{ const {error}=await Net.sb.auth.updateUser({password:a}); if(error) throw error; App_close(); toast('Contraseña cambiada'); }catch(e){ b.disabled=false; fail(e); } }
const agSel=()=>S.agG&&S.agG.length?S.agG:null;
const agFil=L=>{ const g=agSel(); return g?L.filter(a=>!a.grupos.length||a.grupos.some(x=>g.includes(x))):L; };
const agSelTxt=()=>{ const g=agSel(); return g?g.map(k=>{ const [r,c]=k.split('|'); return grupoTxt(r,c); }).join(', '):''; };
function agendaItems(){
  const visto=new Set();
  const conc=S.ent.filter(e=>e.tipo==='Concentración'&&!e.suspendido&&veGrupo(e.rama,e.categoria)).map(e=>{ const k=e.fecha+e.hora+e.lugar; const cats=S.ent.filter(x=>x.tipo==='Concentración'&&!x.suspendido&&x.fecha===e.fecha&&x.hora===e.hora&&x.lugar===e.lugar&&veGrupo(x.rama,x.categoria));
    if(visto.has(k)) return null; visto.add(k);
    return {conc:1,grupos:cats.map(x=>x.rama+'|'+x.categoria),fecha:e.fecha,hora:e.hora,tipo:'Concentración',titulo:'Concentración',lugar:e.lugar,quien:cats.length>2?'Varios seleccionados':cats.map(x=>grupoTxt(x.rama,x.categoria)).join(' y ')}; }).filter(Boolean);
  return S.ag.map(a=>Object.assign({quien:grupoTxt(a.rama,a.categoria),grupos:a.categoria?[a.rama+'|'+a.categoria]:[]},a)).concat(conc).sort((a,b)=>a.fecha.localeCompare(b.fecha)||hm(a.hora).localeCompare(hm(b.hora)));
}
const diaLargo=f=>{ const d=U.fromIso(f); return ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][d.getDay()]+' '+d.getDate()+'/'+(d.getMonth()+1); };
function waTxt(a){ return [`*${a.titulo}*${a.tipo!=='Otro'&&a.tipo!==a.titulo?' ('+a.tipo.toLowerCase()+')':''}`,`📅 ${diaLargo(a.fecha)}${a.hora?' · '+hm(a.hora)+' hs':''}`,a.lugar?`📍 ${a.lugar}`:'',`👥 ${a.quien||grupoTxt(a.rama,a.categoria)}`,a.notas?`📝 ${a.notas}`:'',`— ${App.asoc.sigla||App.asoc.nombre} · Seleccionados`].filter(Boolean).join('\n'); }
const waAg=a=>'https://api.whatsapp.com/send?text='+encodeURIComponent(waTxt(a));
const WA_IC='<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>';
const agRango=()=>{ const f=U.fromIso(S.agF||hoy());
  if((S.agV||'semana')==='mes'){ const p=new Date(f.getFullYear(),f.getMonth(),1), u=new Date(f.getFullYear(),f.getMonth()+1,0); return [U.iso(p),U.iso(u)]; }
  const m=U.mondayOf(f); return [U.iso(m),U.iso(U.addDays(m,6))]; };
function waPerTxt(){ const [r0,r1]=agRango(), L=agFil(agendaItems()).filter(a=>a.fecha>=r0&&a.fecha<=r1), mes=S.agV==='mes';
  const tit=mes?`*AGENDA DE ${U.MESES[U.fromIso(r0).getMonth()].toUpperCase()}*`:`*AGENDA DE LA SEMANA* (${fCorta(r0)} al ${fCorta(r1)})`;
  const by={}; L.forEach(a=>(by[a.fecha]=by[a.fecha]||[]).push(a));
  const dias=Object.keys(by).sort().map(k=>`\n📅 *${U.cap(diaLargo(k))}*\n`+by[k].map(a=>`• ${a.hora?hm(a.hora)+' hs · ':''}${a.titulo}${a.lugar?' · '+a.lugar:''}${a.quien&&a.quien!=='Todo el cuerpo técnico'?' ('+a.quien+')':''}`).join('\n'));
  return [tit+(agSel()?'\n👥 '+agSelTxt():''),...(dias.length?dias:['\nNo hay nada agendado.']),`\n— ${App.asoc.sigla||App.asoc.nombre} · Seleccionados`].join('\n'); }
function agCard(a,min){ const c=agCol[a.tipo]||agCol.Otro;
  return `<div class="sx-ae ${a.conc?'':'sx-click'}${min?' min':''}" style="--ev:${c[1]};--evb:${c[0]}" ${a.conc?'':`onclick="SX.agEdit('${a.id}')"`}>
   <div class="sx-aeh"><span class="sx-aet">${a.hora?hm(a.hora):'Todo el día'}</span><span class="sx-aek">${a.tipo}</span></div>
   <b>${esc(a.titulo)}</b>${a.lugar?`<span class="sx-ael">📍 ${esc(a.lugar)}</span>`:''}<span class="sx-ael">👥 ${esc(a.quien)}</span>${!min&&a.notas?`<span class="sx-ael">📝 ${esc(a.notas)}</span>`:''}
   <a class="sx-aewa" target="_blank" rel="noopener" href="${waAg(a)}" onclick="event.stopPropagation()" aria-label="Mandar por WhatsApp">${WA_IC}<span>WhatsApp</span></a></div>`; }
/* ---------- placa de la agenda (imagen para WhatsApp) ---------- */
function rrect(x,X,Y,W,H,r){ x.beginPath(); x.moveTo(X+r,Y); x.arcTo(X+W,Y,X+W,Y+H,r); x.arcTo(X+W,Y+H,X,Y+H,r); x.arcTo(X,Y+H,X,Y,r); x.arcTo(X,Y,X+W,Y,r); x.closePath(); }
function corta(x,t,w){ t=String(t||''); if(x.measureText(t).width<=w) return t; while(t.length>1&&x.measureText(t+'…').width>w) t=t.slice(0,-1); return t+'…'; }
const cargaImg=src=>new Promise(r=>{ if(!src) return r(null); const i=new Image(); i.onload=()=>r(i); i.onerror=()=>r(null); i.src=src; });
async function placaAgenda(){
  const [r0,r1]=agRango(), mes=S.agV==='mes', L=agFil(agendaItems()).filter(a=>a.fecha>=r0&&a.fecha<=r1);
  const by={}; L.forEach(a=>(by[a.fecha]=by[a.fecha]||[]).push(a)); const dias=Object.keys(by).sort();
  const cs=getComputedStyle(document.documentElement), c1=cs.getPropertyValue('--n1').trim()||'#12263F', c2=cs.getPropertyValue('--n2').trim()||'#1C3A5E', c3=cs.getPropertyValue('--n3').trim()||'#2F5A86';
  const F='Outfit, system-ui, -apple-system, sans-serif'; try{ await document.fonts.load('700 40px Outfit'); await document.fonts.load('500 30px Outfit'); }catch(e){}
  const W=1080, P=56, HH=330, n=L.length, EH=n>12?92:122, DH=72, GAP=14;
  let H=HH+40+dias.length*(DH+10)+n*(EH+GAP)+(n?0:160)+150; H=Math.max(H,1350);
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const x=cv.getContext('2d');
  x.fillStyle='#f3f4f8'; x.fillRect(0,0,W,H);
  const g=x.createLinearGradient(0,0,W,HH); g.addColorStop(0,c1); g.addColorStop(.55,c2); g.addColorStop(1,c3); x.fillStyle=g; x.fillRect(0,0,W,HH);
  x.globalAlpha=.08; x.strokeStyle='#fff'; x.lineWidth=2; for(let i=-H;i<W;i+=70){ x.beginPath(); x.moveTo(i,HH); x.lineTo(i+HH*.9,0); x.stroke(); } x.globalAlpha=1;
  const esc_=await cargaImg(App.asoc.escudo_url);
  let tx=P; if(esc_){ const s_=170, k=Math.min(s_/esc_.width,s_/esc_.height); x.drawImage(esc_,P,(HH-esc_.height*k)/2,esc_.width*k,esc_.height*k); tx=P+s_+34; }
  x.fillStyle='rgba(255,255,255,.85)'; x.font=`700 28px ${F}`; x.fillText(((App.asoc.sigla||'')+' · '+(App.asoc.ciudad||'')).toUpperCase()+' · SELECCIONADOS',tx,118);
  x.fillStyle='#fff'; x.font=`800 64px ${F}`; x.fillText(mes?'Agenda de '+U.MESES[U.fromIso(r0).getMonth()]:'Agenda de la semana',tx,192);
  x.font=`500 34px ${F}`; x.fillStyle='rgba(255,255,255,.9)'; x.fillText(corta(x,(mes?String(U.fromIso(r0).getFullYear()):`Del ${fCorta(r0)} al ${fCorta(r1)}`)+(agSel()?'  ·  '+agSelTxt():''),W-tx-P),tx,244);
  let y=HH+40;
  if(!n){ x.fillStyle='#8a93a6'; x.font=`600 38px ${F}`; x.textAlign='center'; x.fillText('No hay nada agendado',W/2,y+90); x.textAlign='left'; y+=160; }
  for(const k of dias){ const d=U.fromIso(k);
    x.fillStyle=c2; x.font=`800 34px ${F}`; x.fillText(U.cap(U.DIAS_L[d.getDay()])+' '+d.getDate()+'/'+(d.getMonth()+1),P,y+44);
    x.fillStyle='rgba(0,0,0,.08)'; const tw=x.measureText(U.cap(U.DIAS_L[d.getDay()])+' '+d.getDate()+'/'+(d.getMonth()+1)).width; x.fillRect(P+tw+20,y+33,W-P*2-tw-20,2);
    y+=DH+10;
    for(const a of by[k]){ const c=agCol[a.tipo]||agCol.Otro;
      x.save(); x.shadowColor='rgba(15,25,50,.08)'; x.shadowBlur=18; x.shadowOffsetY=4; x.fillStyle='#fff'; rrect(x,P,y,W-P*2,EH,22); x.fill(); x.restore();
      x.save(); rrect(x,P,y,W-P*2,EH,22); x.clip(); x.fillStyle=c[1]; x.fillRect(P,y,12,EH); x.restore();
      const hx=P+40; x.fillStyle=c[1]; x.font=`800 ${EH>100?40:34}px ${F}`; x.fillText(a.hora?hm(a.hora):'—',hx,y+(EH>100?58:52));
      const bx=hx+150; x.fillStyle='#14213d'; x.font=`700 ${EH>100?34:30}px ${F}`; x.fillText(corta(x,a.titulo,W-P*2-(bx-P)-190),bx,y+(EH>100?54:44));
      x.fillStyle='#5b6478'; x.font=`500 ${EH>100?26:23}px ${F}`; x.fillText(corta(x,[a.lugar,a.quien].filter(Boolean).join('  ·  '),W-P*2-(bx-P)-30),bx,y+(EH>100?94:76));
      x.font=`700 22px ${F}`; const tt=a.tipo.toUpperCase(), tw2=x.measureText(tt).width+30; x.fillStyle=c[0]; rrect(x,W-P-tw2-24,y+22,tw2,40,20); x.fill(); x.fillStyle=c[1]; x.fillText(tt,W-P-tw2-24+15,y+50);
      y+=EH+GAP; }
    y+=6; }
  x.fillStyle='#9aa1b1'; x.font=`600 24px ${F}`; x.textAlign='center'; x.fillText((App.asoc.nombre||'')+' · hecho con Alinea',W/2,H-56); x.textAlign='left';
  return cv;
}
async function agPlaca(){
  openS(`<h2>Mandar ${S.agV==='mes'?'el mes':'la semana'}</h2><p class="sub3">Armando la imagen…</p>`);
  let cv; try{ cv=await placaAgenda(); }catch(e){ return fail(e); }
  const blob=await new Promise(r=>cv.toBlob(r,'image/png')), nom=`agenda-${S.agV==='mes'?'mes':'semana'}-${agRango()[0]}.png`;
  S._placa=new File([blob],nom,{type:'image/png'}); const url=URL.createObjectURL(blob); S._placaUrl=url;
  const comp=!!(navigator.canShare&&navigator.canShare({files:[S._placa]}));
  openS(`<h2>Mandar ${S.agV==='mes'?'el mes':'la semana'}</h2><p class="sub3">${comp?'Tocá "Compartir" y elegí WhatsApp.':'Descargá la imagen y adjuntala en WhatsApp (o arrastrala a WhatsApp Web).'}</p>
   <img class="sx-placa" src="${url}" alt="Agenda en imagen">
   <div class="actions" style="flex-wrap:wrap;gap:10px;justify-content:flex-end">
    <a class="btn" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(waPerTxt())}">Mandar como texto</a>
    ${comp?'':`<a class="btn" href="${url}" download="${nom}">Descargar imagen</a>`}
    ${comp?'<button class="btn primary sx-wap" onclick="SX.agCompartir()">Compartir</button>':`<a class="btn primary sx-wap" target="_blank" rel="noopener" href="https://web.whatsapp.com/" onclick="SX.agBajar()">Descargar y abrir WhatsApp</a>`}</div>`,true);
}
async function agCompartir(){ try{ await navigator.share({files:[S._placa]}); }catch(e){ if(e&&e.name!=='AbortError') toast('No se pudo compartir. Probá con "Descargar".'); } }
function agBajar(){ const a=document.createElement('a'); a.href=S._placaUrl; a.download=S._placa.name; document.body.appendChild(a); a.click(); a.remove(); }
/* ---------- crear y editar seleccionados ---------- */
const NOM_OK=/^[\p{L}\p{N} .+\-]{1,30}$/u;
function grupos(){
  S.gd=S.gd||{r:S.r,L:Object.fromEntries(RAMAS.map(([r])=>[r,GR[r].map(x=>({c:x.c,orig:x.c,oculto:!!x.oculto}))]))};
  const d=S.gd, r=d.r, L=d.L[r], n=c=>grupo(r,c).length, ne=c=>entGrupo(r,c).length;
  S.sheet={t:'grupos'};
  openS(`<h2>Seleccionados</h2><p class="sub3">Creá, renombrá, ordená u ocultá los seleccionados de ${esc(App.asoc.nombre)}. Para cambiar un nombre, tocalo y escribí.</p>
  <div class="sx-seg" role="group" aria-label="Rama" style="margin-bottom:12px">${RAMAS.map(([k,nm])=>`<button aria-pressed="${r===k}" onclick="SX.grRama('${k}')">${nm}</button>`).join('')}</div>
  <div class="sx-grl">${L.map((x,i)=>{ const o=x.orig?n(x.orig):0;
    return `<div class="sx-gr ${x.oculto?'off':''}"><span class="sx-grord"><button onclick="SX.grMover(${i},-1)" ${i?'':'disabled'} aria-label="Subir">▲</button><button onclick="SX.grMover(${i},1)" ${i<L.length-1?'':'disabled'} aria-label="Bajar">▼</button></span>
    <div class="t"><input value="${esc(x.c)}" maxlength="30" aria-label="Nombre" oninput="SX.grNom(${i},this.value)"><small>${x.orig?`${o} ${jws(r)} · ${ne(x.orig)} entrenamientos`:'Nuevo'}${x.orig&&x.c!==x.orig?` · antes "${esc(x.orig)}"`:''}${x.oculto?' · oculto':''}</small></div>
    ${x.orig&&(o||ne(x.orig))?`<button class="sx-btn sm" onclick="SX.grOcultar(${i})">${x.oculto?'Mostrar':'Ocultar'}</button>`:`<button class="sx-btn sm" style="color:var(--rd)" onclick="SX.grQuitar(${i})">Quitar</button>`}</div>`; }).join('')}</div>
  <div class="sx-gradd"><input id="grNuevo" maxlength="30" placeholder="Ej. Sub-14 B" onkeydown="if(event.key==='Enter')SX.grAgregar()"><button class="sx-btn p sm" onclick="SX.grAgregar()">+ Agregar</button></div>
  <p class="sub3" style="margin-top:10px">Si le cambiás el nombre, se cambia en todos lados: ${jws(r)}, entrenamientos, accesos, agenda y convocatorias. Ocultar lo saca de las pestañas sin borrar nada.</p>
  <div class="actions"><button class="btn" onclick="SX.grCancelar()">Cancelar</button><button class="btn primary" onclick="SX.grGuardar(this)">Guardar</button></div>`,true);
}
async function grGuardar(b){
  const d=S.gd, ren=[], cfg={};
  for(const [r] of RAMAS){ const L=d.L[r], vistos=new Set();
    for(const x of L){ x.c=String(x.c||'').trim().replace(/\s+/g,' ');
      if(!NOM_OK.test(x.c)) return toast(`"${x.c||'(vacío)'}" no es un nombre válido. Usá letras, números, espacios o guiones.`);
      if(vistos.has(x.c.toLowerCase())) return toast(`Hay dos seleccionados "${x.c}" en ${ramaN(r)}.`); vistos.add(x.c.toLowerCase());
      if(x.orig&&x.c!==x.orig) ren.push([r,x.orig,x.c]); }
    cfg[r]=L.map(x=>x.oculto?{c:x.c,oculto:true}:{c:x.c}); }
  b.disabled=true;
  try{
    for(const [r,de,a] of ren){ const {error}=await Net.sb.rpc('sel_renombrar_grupo',{p_rama:r,p_de:de,p_a:a}); if(error) throw error; if(S.r===r&&S.c===de) S.c=a; }
    const {error}=await Net.sb.rpc('sel_guardar_grupos',{p:cfg}); if(error) throw error;
    App.asoc.sel_grupos=cfg; S.gd=null; await cargar(); if(!catsVisibles(S.r).includes(S.c)) S.c=catsVisibles(S.r)[0]||S.c;
    App_close(); draw(); toast(ren.length?'Seleccionados guardados y renombrados':'Seleccionados guardados');
  }catch(e){ b.disabled=false; fail(e); }
}
const GRX={
  grupos(){ S.gd=null; grupos(); },
  grRama(r){ S.gd.r=r; grupos(); },
  grNom(i,v){ S.gd.L[S.gd.r][i].c=v; },
  grMover(i,k){ const L=S.gd.L[S.gd.r], j=i+k; if(j<0||j>=L.length) return; [L[i],L[j]]=[L[j],L[i]]; grupos(); },
  grOcultar(i){ const x=S.gd.L[S.gd.r][i]; x.oculto=!x.oculto; grupos(); },
  grQuitar(i){ S.gd.L[S.gd.r].splice(i,1); grupos(); },
  grAgregar(){ const v=String((U.$('#grNuevo')||{}).value||'').trim().replace(/\s+/g,' '); if(!v) return toast('Escribí el nombre.');
    if(!NOM_OK.test(v)) return toast('Usá letras, números, espacios o guiones.');
    const L=S.gd.L[S.gd.r]; if(L.some(x=>x.c.toLowerCase()===v.toLowerCase())) return toast('Ya existe ese seleccionado.');
    L.push({c:v,orig:null,oculto:false}); grupos(); setTimeout(()=>{ const i=U.$('#grNuevo'); if(i) i.focus(); },50); },
  grCancelar(){ S.gd=null; App_close(); },
  grGuardar
};
/* ---------- Comunicación: convocatorias en PDF ---------- */
const CV_IMP=['Documentación: traer DNI y carnet de la obra social. Quien no la presente no podrá participar.','Menores de edad: presentar la autorización firmada por madre, padre o tutor.','Indumentaria: ropa de entrenamiento, palo, canilleras y protector bucal.','Traslados: a cargo de cada familia, salvo que se avise otra cosa.'].join('\n');
const cvGrupos=()=>ramasVisibles().flatMap(([r])=>catsVisibles(r).filter(c=>editaGrupo(r,c)).map(c=>[r,c]));
const cvFecha=f=>{ if(!f) return ''; const d=U.fromIso(f); return U.DIAS_L[d.getDay()]+' '+d.getDate()+' de '+U.MESES[d.getMonth()]; };
const cvFH=(f,h)=>f?cvFecha(f)+(h?' a las '+hm(h)+' hs':''):'';
function cvNueva(r,c){
  const g=cvGrupos(); if(!r){ const def=g.find(([a,b])=>a===S.r&&b===S.c)||g[0]; if(!def) return toast('No tenés seleccionados a cargo.'); [r,c]=def; }
  const h=hoy(), ents=S.ent.filter(e=>e.rama===r&&e.categoria===c&&!e.suspendido&&e.fecha>=h).slice(0,6);
  const st=stAct().filter(x=>(x.grupos||[]).includes(r+'|'+c));
  const yo=App.perfil&&App.perfil.nombre||'';
  return {rama:r,categoria:c,numero:'',titulo:`Convocatoria ${ramaN(r)} ${c}`,para:'A los clubes afiliados',
    intro:`Se convoca a ${ao(r,'las siguientes jugadoras','los siguientes jugadores')} para entrenar con el seleccionado ${ramaN(r)} ${c} de ${App.asoc.nombre}.`,
    lugar:ents[0]&&ents[0].lugar||'',desde_f:ents[0]&&ents[0].fecha||h,desde_h:ents[0]&&hm(ents[0].hora)||'',hasta_f:ents.length?ents[ents.length-1].fecha:h,hasta_h:'',
    entr:ents.map(e=>({dia:U.cap(cvFecha(e.fecha)),hora:hm(e.hora)+' hs',lugar:e.lugar||''})),
    staff:st.map(x=>({funcion:x.funcion,nombre:x.nombre})),
    importante:CV_IMP, jug:S.jug.filter(j=>j.rama===r&&j.categoria===c&&j.estado==='Seleccionado').map(j=>j.id),
    cols:{club:true,nac:false}, firma_nombre:yo, firma_cargo:esHC()?'Head Coach':(R().rol==='entrenador'?'Entrenador/a':''), emitida:h};
}
function comunicacion(){
  if(S.cvE) return cvEditor();
  const L=(S.cv||[]).filter(x=>veGrupo(x.rama,x.categoria)).sort((a,b)=>String(b.editado||'').localeCompare(String(a.editado||'')));
  const pued=cvGrupos().length;
  return `<div class="sx-top"><div><h2>Comunicación</h2><p>Convocatorias en PDF, listas para mandar por WhatsApp</p></div><div class="sx-sp"></div>${pued?'<button class="sx-btn p" onclick="SX.cvNueva()">+ Nueva convocatoria</button>':''}</div>
  <div class="sx-card"><h3>Convocatorias</h3>${L.map(x=>{ const d=x.datos||{};
    return `<div class="sx-row sx-click" onclick="SX.cvAbrir('${x.id}')"><span class="sx-ic" style="background:#e3f4ea;color:#1f9d55;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg></span>
    <div class="t"><b>${esc(d.titulo||'Convocatoria')}</b><div>${esc(grupoTxt(x.rama,x.categoria))} · ${(d.jug||[]).length} ${jws(x.rama)}${d.desde_f?' · '+fCorta(d.desde_f)+(d.hasta_f&&d.hasta_f!==d.desde_f?' al '+fCorta(d.hasta_f):''):''}</div></div><i style="color:var(--muted)">›</i></div>`; }).join('')||`<div class="sx-empty">Todavía no hay convocatorias.${pued?' Tocá "+ Nueva convocatoria" para armar la primera.':''}</div>`}</div>`;
}
const cvIn=(k,lab,v,t,ph)=>`<div class="f"><label for="cv_${k}">${lab}</label><input id="cv_${k}" ${t?`type="${t}"`:''} value="${esc(v||'')}" ${ph?`placeholder="${esc(ph)}"`:''} oninput="SX.cvSet('${k}',this.value)"></div>`;
function cvEditor(){
  const d=S.cvE, ed=editaGrupo(d.rama,d.categoria), g=cvGrupos();
  const jugs=S.jug.filter(j=>j.rama===d.rama&&j.categoria===d.categoria&&j.estado!=='Cortado').sort((a,b)=>a.nombre.localeCompare(b.nombre)), sel=new Set(d.jug);
  const fila=(arr,i,campos)=>`<div class="sx-cvrow">${campos.map(([k,ph,w])=>`<input value="${esc(arr[i][k]||'')}" placeholder="${ph}" style="flex:${w||1}" oninput="SX.cvFila('${arr===d.entr?'entr':'staff'}',${i},'${k}',this.value)">`).join('')}<button class="x" onclick="SX.cvQuitar('${arr===d.entr?'entr':'staff'}',${i})" aria-label="Quitar">✕</button></div>`;
  return `<div class="sx-top"><div><a class="sx-back" onclick="SX.cvCerrar()">‹ Comunicación</a><h2>${d.id?'Convocatoria':'Nueva convocatoria'}</h2><p>Completá los datos. A la derecha ves cómo queda el PDF.</p></div></div>
  <div class="sx-cv">
  <div class="sx-cvf">
   <div class="sx-card"><h3>Datos</h3>
    ${d.id?'':`<div class="f"><label for="cv_g">Seleccionado</label><select id="cv_g" onchange="SX.cvGrupo(this.value)">${g.map(([r,c])=>`<option value="${r}|${c}" ${r===d.rama&&c===d.categoria?'selected':''}>${ramaN(r)} ${c}</option>`).join('')}</select></div>`}
    ${cvIn('titulo','Título',d.titulo)}
    <div class="pair">${cvIn('numero','Nº de circular',d.numero,'','Opcional')}${cvIn('para','Dirigida a',d.para)}</div>
    <div class="f"><label for="cv_intro">Texto</label><textarea id="cv_intro" rows="3" oninput="SX.cvSet('intro',this.value)">${esc(d.intro||'')}</textarea></div>
    ${cvIn('lugar','Lugar',d.lugar,'','Ej. Complejo Provincial de Hockey')}
    <div class="pair">${cvIn('desde_f','Desde',d.desde_f,'date')}${cvIn('desde_h','Hora',d.desde_h,'time')}</div>
    <div class="pair">${cvIn('hasta_f','Hasta',d.hasta_f,'date')}${cvIn('hasta_h','Hora',d.hasta_h,'time')}</div></div>
   <div class="sx-card"><div class="sx-h" style="margin-top:0"><h3 style="margin:0">Entrenamientos</h3><span style="display:flex;gap:6px"><button class="sx-btn sm" onclick="SX.cvTraer()">Traer de Entrenamientos</button><button class="sx-btn sm" onclick="SX.cvAgregar('entr')">+ Agregar</button></span></div>
    ${d.entr.map((x,i)=>fila(d.entr,i,[['dia','Día y fecha',1.3],['hora','Horario',.7],['lugar','Lugar',1.3]])).join('')||'<p class="sx-note">Sin entrenamientos cargados.</p>'}</div>
   <div class="sx-card"><div class="sx-h" style="margin-top:0"><h3 style="margin:0">Cuerpo técnico a cargo</h3><button class="sx-btn sm" onclick="SX.cvAgregar('staff')">+ Agregar</button></div>
    ${d.staff.map((x,i)=>fila(d.staff,i,[['funcion','Función'],['nombre','Nombre',1.4]])).join('')||'<p class="sx-note">No hay nadie del plantel en este seleccionado.</p>'}</div>
   <div class="sx-card"><h3>Importante</h3><p class="sx-note" style="margin-top:0">Un punto por renglón. Lo que va antes de los dos puntos sale en negrita.</p>
    <textarea class="sx-cvta" rows="6" oninput="SX.cvSet('importante',this.value)">${esc(d.importante||'')}</textarea></div>
   <div class="sx-card"><div class="sx-h" style="margin-top:0"><h3 style="margin:0">Convocad${ao(d.rama,'as','os')} · ${sel.size}</h3><span style="display:flex;gap:6px"><button class="sx-btn sm" onclick="SX.cvTodos(1)">Todas</button><button class="sx-btn sm" onclick="SX.cvTodos(0)">Ninguna</button></span></div>
    <div class="sx-opts" style="margin-bottom:10px"><label><input type="checkbox" ${d.cols.club?'checked':''} onchange="SX.cvCol('club',this.checked)"> Mostrar club</label><label><input type="checkbox" ${d.cols.nac?'checked':''} onchange="SX.cvCol('nac',this.checked)"> Mostrar fecha de nacimiento</label></div>
    <div class="sx-cvj">${jugs.map(j=>`<label class="${sel.has(j.id)?'on':''}"><input type="checkbox" ${sel.has(j.id)?'checked':''} onchange="SX.cvJug('${j.id}',this.checked)"><span>${esc(j.nombre)}</span><small>${esc(j.club||'')}${j.estado!=='Seleccionado'?' · '+esc(j.estado):''}</small></label>`).join('')}</div></div>
   <div class="sx-card"><h3>Firma</h3><div class="pair">${cvIn('firma_nombre','Nombre',d.firma_nombre)}${cvIn('firma_cargo','Cargo',d.firma_cargo)}</div>${cvIn('emitida','Fecha de emisión',d.emitida,'date')}</div>
  </div>
  <div class="sx-cvp"><div class="sx-cvbar">${ed?'<button class="sx-btn" onclick="SX.cvGuardar()">Guardar</button>':''}<button class="sx-btn p" onclick="SX.cvMandar()">${WA_IC} Mandar PDF</button></div><div id="cvPrev">${cvHtml(d)}</div>
   ${d.id&&ed?`<button class="btn" style="color:var(--rd);margin-top:10px" onclick="SX.cvBorrar()">Borrar convocatoria</button>`:''}</div>
  </div>`;
}
const cvImpL=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>{ const i=x.indexOf(':'); return i>0&&i<40?[x.slice(0,i+1),x.slice(i+1).trim()]:['',x]; });
const cvJugs=d=>{ const m=new Map(S.jug.map(j=>[j.id,j])); return d.jug.map(id=>m.get(id)).filter(Boolean).sort((a,b)=>a.nombre.localeCompare(b.nombre)); };
function cvHtml(d){
  const J=cvJugs(d);
  return `<div class="sx-paper"><div class="pp-h"><img src="${esc(App.asoc.escudo_url||'')}" alt=""><div><b>${esc(App.asoc.nombre)}</b><span>Seleccionados · ${esc(App.asoc.sigla||'')}</span></div>${d.numero?`<em>Circular Nº ${esc(d.numero)}</em>`:''}</div>
  <div class="pp-b"><small class="pp-k">CONVOCATORIA</small><h1>${esc(d.titulo)}</h1>${d.para?`<p class="pp-para">${esc(d.para)}</p>`:''}<p>${esc(d.intro)}</p>
  <div class="pp-box"><div><small>Lugar</small><b>${esc(d.lugar||'—')}</b></div><div><small>Fecha</small><b>${d.desde_f?esc(U.cap(cvFH(d.desde_f,d.desde_h))):'—'}${d.hasta_f&&(d.hasta_f!==d.desde_f||d.hasta_h)?'<br>hasta el '+esc(cvFH(d.hasta_f,d.hasta_h)):''}</b></div></div>
  ${d.entr.length?`<h4>Entrenamientos</h4><table><tr><th>Día</th><th>Horario</th><th>Lugar</th></tr>${d.entr.map(x=>`<tr><td>${esc(x.dia)}</td><td>${esc(x.hora)}</td><td>${esc(x.lugar)}</td></tr>`).join('')}</table>`:''}
  ${d.staff.length?`<h4>Cuerpo técnico a cargo</h4><p class="pp-st">${d.staff.filter(x=>x.nombre).map(x=>`<b>${esc(x.funcion)}:</b> ${esc(x.nombre)}`).join('<br>')}</p>`:''}
  ${cvImpL(d.importante).length?`<h4>Importante</h4><ul>${cvImpL(d.importante).map(([a,b])=>`<li>${a?`<b>${esc(a)}</b> `:''}${esc(b)}</li>`).join('')}</ul>`:''}
  <h4>${ao(d.rama,'Jugadoras convocadas','Jugadores convocados')} (${J.length})</h4>
  <table class="pp-j"><tr><th>Nº</th><th>${ao(d.rama,'Jugadora','Jugador')}</th>${d.cols.club?'<th>Club</th>':''}${d.cols.nac?'<th>Nacimiento</th>':''}</tr>${J.map((j,i)=>`<tr><td>${i+1}</td><td>${esc(j.nombre)}</td>${d.cols.club?`<td>${esc(j.club||'')}</td>`:''}${d.cols.nac?`<td>${j.nacimiento?fCorta(j.nacimiento)+'/'+j.nacimiento.slice(0,4):''}</td>`:''}</tr>`).join('')}</table>
  <div class="pp-f"><span></span><b>${esc(d.firma_nombre||'')}</b><small>${esc(d.firma_cargo||'')}</small></div>
  <p class="pp-em">Emitida el ${esc(cvFecha(d.emitida||hoy()))} de ${String(d.emitida||hoy()).slice(0,4)}.</p></div></div>`;
}
const hex2rgb=h=>{ h=String(h||'').trim().replace('#',''); if(h.length===3) h=h.split('').map(x=>x+x).join(''); const n=parseInt(h||'1C3A5E',16); return [(n>>16)&255,(n>>8)&255,n&255]; };
let jsPdfP=null;
const cargaJsPdf=()=>jsPdfP||(jsPdfP=new Promise((ok,no)=>{ if(window.jspdf) return ok(window.jspdf); const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js'; s.onload=()=>ok(window.jspdf); s.onerror=()=>{ jsPdfP=null; no(new Error('No pude cargar el generador de PDF. Revisá la conexión.')); }; document.head.appendChild(s); }));
async function escudoPng(){ const i=await cargaImg(App.asoc.escudo_url); if(!i) return null; const k=300/Math.max(i.naturalWidth||i.width,i.naturalHeight||i.height), cv=document.createElement('canvas'); cv.width=Math.round((i.naturalWidth||i.width)*k); cv.height=Math.round((i.naturalHeight||i.height)*k); cv.getContext('2d').drawImage(i,0,0,cv.width,cv.height); return {u:cv.toDataURL('image/png'),w:cv.width,h:cv.height}; }
async function cvPdf(d){
  const {jsPDF}=await cargaJsPdf(), doc=new jsPDF({unit:'mm',format:'a4'}), W=210, M=18, cs=getComputedStyle(document.documentElement);
  const C1=hex2rgb(cs.getPropertyValue('--n1')), C2=hex2rgb(cs.getPropertyValue('--n2')), TX=[20,33,61], GR=[95,103,120], LN=[222,226,234];
  const esc_=await escudoPng(); let y=0;
  const cab=()=>{ doc.setFillColor(...C2); doc.rect(0,0,W,30,'F'); doc.setFillColor(...C1); doc.rect(0,28,W,2,'F');
    if(esc_){ const h=22, w=esc_.w/esc_.h*h; doc.addImage(esc_.u,'PNG',M,4,w,h); }
    doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(13); doc.text(App.asoc.nombre||'',M+30,14);
    doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.text('Seleccionados · '+(App.asoc.sigla||''),M+30,20);
    if(d.numero){ doc.setFont('helvetica','bold'); doc.setFontSize(10); doc.text('CIRCULAR Nº '+d.numero,W-M,14,{align:'right'}); }
    y=42; };
  const lugar=h=>{ if(y+h>275){ doc.addPage(); cab(); } };
  const tit=t=>{ lugar(16); doc.setTextColor(...C2); doc.setFont('helvetica','bold'); doc.setFontSize(11.5); doc.text(t.toUpperCase(),M,y); doc.setDrawColor(...C2); doc.setLineWidth(.5); doc.line(M,y+1.8,M+doc.getTextWidth(t.toUpperCase()),y+1.8); y+=8; };
  const parr=(t,sz,col,bold)=>{ doc.setFont('helvetica',bold?'bold':'normal'); doc.setFontSize(sz); doc.setTextColor(...col); doc.splitTextToSize(String(t||''),W-M*2).forEach(l=>{ lugar(6); doc.text(l,M,y); y+=sz*.45; }); };
  const tabla=(head,rows,ws)=>{ const rh=7.2, x0=M, tw=W-M*2;
    const hdr=()=>{ doc.setFillColor(...C2); doc.rect(x0,y,tw,rh,'F'); doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(9.5); let x=x0; head.forEach((h,i)=>{ doc.text(h,x+2.5,y+4.9); x+=ws[i]*tw; }); y+=rh; };
    lugar(rh*2); hdr();
    rows.forEach((r,k)=>{ if(y+rh>275){ doc.addPage(); cab(); hdr(); }
      if(k%2){ doc.setFillColor(245,246,250); doc.rect(x0,y,tw,rh,'F'); }
      doc.setDrawColor(...LN); doc.setLineWidth(.2); doc.line(x0,y+rh,x0+tw,y+rh);
      doc.setTextColor(...TX); doc.setFont('helvetica','normal'); doc.setFontSize(9.5); let x=x0;
      r.forEach((c,i)=>{ const mw=ws[i]*tw-4; let s=String(c==null?'':c); while(s.length>1&&doc.getTextWidth(s)>mw) s=s.slice(0,-1); doc.text(s,x+2.5,y+4.9); x+=ws[i]*tw; }); y+=rh; });
    y+=6; };
  cab();
  doc.setTextColor(...C2); doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.text('CONVOCATORIA',M,y); y+=8;
  parr(d.titulo,19,TX,true); y+=1.5;
  if(d.para){ parr(d.para,10.5,GR,false); y+=2; }
  parr(d.intro,10.5,TX,false); y+=4;
  // recuadro lugar y fecha
  const fecha=(d.desde_f?U.cap(cvFH(d.desde_f,d.desde_h)):'—')+(d.hasta_f&&(d.hasta_f!==d.desde_f||d.hasta_h)?'\nhasta el '+cvFH(d.hasta_f,d.hasta_h):'');
  doc.setFontSize(10.5); const lw=(W-M*2)/2-10, l1=doc.splitTextToSize(d.lugar||'—',lw), l2=doc.splitTextToSize(fecha,lw), bh=12+Math.max(l1.length,l2.length)*5;
  lugar(bh+4); doc.setFillColor(243,244,248); doc.roundedRect(M,y,W-M*2,bh,3,3,'F'); doc.setFillColor(...C2); doc.rect(M,y,1.6,bh,'F');
  doc.setTextColor(...GR); doc.setFont('helvetica','bold'); doc.setFontSize(8.5); doc.text('LUGAR',M+6,y+7); doc.text('FECHA',M+6+(W-M*2)/2,y+7);
  doc.setTextColor(...TX); doc.setFontSize(10.5); doc.text(l1,M+6,y+13); doc.text(l2,M+6+(W-M*2)/2,y+13); y+=bh+9;
  if(d.entr.length){ tit('Entrenamientos'); tabla(['Día','Horario','Lugar'],d.entr.map(x=>[x.dia,x.hora,x.lugar]),[.38,.2,.42]); }
  const st=d.staff.filter(x=>x.nombre); if(st.length){ tit('Cuerpo técnico a cargo'); st.forEach(x=>{ lugar(6); doc.setFontSize(10.5); doc.setTextColor(...TX); doc.setFont('helvetica','bold'); const f=(x.funcion||'')+': ', fw=doc.getTextWidth(f); doc.text(f,M,y); doc.setFont('helvetica','normal'); doc.text(x.nombre,M+fw,y); y+=5.6; }); y+=4; }
  const imp=cvImpL(d.importante); if(imp.length){ tit('Importante'); imp.forEach(([a,b])=>{ doc.setFontSize(10.5); doc.setTextColor(...TX); const tw=W-M*2-5;
      doc.setFont('helvetica','bold'); const aw=a?doc.getTextWidth(a+' '):0; doc.setFont('helvetica','normal');
      const first=doc.splitTextToSize(b,tw-aw)[0]||'', rest=doc.splitTextToSize(b.slice(first.length).trim(),tw);
      lugar(6); doc.setFillColor(...C2); doc.circle(M+1.2,y-1.3,.9,'F');
      if(a){ doc.setFont('helvetica','bold'); doc.text(a,M+5,y); doc.setFont('helvetica','normal'); } doc.text(first,M+5+aw,y); y+=5.2;
      rest.forEach(l=>{ if(!l) return; lugar(6); doc.text(l,M+5,y); y+=5.2; }); y+=1.2; }); y+=3; }
  const J=cvJugs(d); tit(ao(d.rama,'Jugadoras convocadas','Jugadores convocados')+' ('+J.length+')');
  const head=['Nº',ao(d.rama,'Jugadora','Jugador')], ws=[.08]; const rest=1-.08-(d.cols.club?.32:0)-(d.cols.nac?.2:0); ws.push(rest);
  if(d.cols.club){ head.push('Club'); ws.push(.32); } if(d.cols.nac){ head.push('Nacimiento'); ws.push(.2); }
  tabla(head,J.map((j,i)=>[i+1,j.nombre,...(d.cols.club?[j.club||'']:[]),...(d.cols.nac?[j.nacimiento?j.nacimiento.slice(8,10)+'/'+j.nacimiento.slice(5,7)+'/'+j.nacimiento.slice(0,4):'']:[])]),ws);
  lugar(34); y+=12; doc.setDrawColor(...GR); doc.setLineWidth(.3); doc.line(W-M-70,y,W-M,y); y+=5;
  doc.setTextColor(...TX); doc.setFont('helvetica','bold'); doc.setFontSize(10.5); doc.text(d.firma_nombre||'',W-M-35,y,{align:'center'}); y+=5;
  doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(...GR); doc.text(d.firma_cargo||'',W-M-35,y,{align:'center'}); y+=10;
  doc.setFontSize(9.5); doc.text('Emitida el '+cvFecha(d.emitida||hoy())+' de '+String(d.emitida||hoy()).slice(0,4)+'.',M,y);
  const n=doc.getNumberOfPages(); for(let i=1;i<=n;i++){ doc.setPage(i); doc.setFontSize(8.5); doc.setTextColor(150,156,170); doc.setFont('helvetica','normal');
    doc.text((App.asoc.nombre||'')+' · hecho con Alinea',M,289); doc.text('Página '+i+' de '+n,W-M,289,{align:'right'}); }
  return doc.output('blob');
}
const cvNom=d=>(d.titulo||'Convocatoria').replace(/[\\/:*?"<>|]/g,'').trim()+'.pdf';
const cvWa=d=>[`*${d.titulo}*`,d.lugar?`📍 ${d.lugar}`:'',d.desde_f?`📅 ${U.cap(cvFH(d.desde_f,d.desde_h))}${d.hasta_f&&d.hasta_f!==d.desde_f?' al '+cvFH(d.hasta_f,d.hasta_h):''}`:'',`Te mandamos la convocatoria en PDF con ${ao(d.rama,'las convocadas','los convocados')} y toda la información.`,`— ${App.asoc.sigla||App.asoc.nombre} · Seleccionados`].filter(Boolean).join('\n');
async function cvMandar(){
  const d=S.cvE; if(!d.jug.length) return toast('Elegí al menos '+ao(d.rama,'una jugadora','un jugador')+'.');
  openS(`<h2>Mandar convocatoria</h2><p class="sub3">Armando el PDF…</p>`);
  let blob; try{ blob=await cvPdf(d); }catch(e){ App_close(); return fail(e); }
  const f=new File([blob],cvNom(d),{type:'application/pdf'}), url=URL.createObjectURL(blob); S._cvF=f; S._cvU=url;
  const comp=!!(navigator.canShare&&navigator.canShare({files:[f]}));
  openS(`<h2>Mandar convocatoria</h2><p class="sub3">${comp?'Tocá "Compartir" y elegí WhatsApp.':'Descargá el PDF y adjuntalo en WhatsApp.'}</p>
   <div class="sx-pdfok"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg><div><b>${esc(f.name)}</b><span>${Math.max(1,Math.round(blob.size/1024))} KB · <a href="${url}" target="_blank" rel="noopener">Ver PDF</a></span></div></div>
   <div class="actions" style="flex-wrap:wrap;gap:10px;justify-content:flex-end">
    <a class="btn" href="${url}" download="${esc(f.name)}">Descargar</a>
    ${comp?'<button class="btn primary" onclick="SX.cvCompartir()">Compartir</button>':`<a class="btn primary" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(cvWa(d))}" onclick="SX.cvBajar()">Descargar y abrir WhatsApp</a>`}</div>`);
}
async function cvCompartir(){ try{ await navigator.share({files:[S._cvF],text:cvWa(S.cvE)}); }catch(e){ if(e&&e.name!=='AbortError') toast('No se pudo compartir. Probá con "Descargar".'); } }
function cvBajar(){ const a=document.createElement('a'); a.href=S._cvU; a.download=S._cvF.name; document.body.appendChild(a); a.click(); a.remove(); }
function cvPrev(){ const p=U.$('#cvPrev'); if(p) p.innerHTML=cvHtml(S.cvE); }
async function cvGuardar(){
  const d=S.cvE, row={rama:d.rama,categoria:d.categoria,datos:Object.assign({},d,{id:undefined})};
  try{ const q=d.id?Net.sb.from('sel_convocatorias').update(row).eq('id',d.id):Net.sb.from('sel_convocatorias').insert(Object.assign({asociacion_id:App.asoc.id},row));
    const {data,error}=await q.select(); if(error) throw error; const x=data[0]; d.id=x.id; S.cv=(S.cv||[]).filter(y=>y.id!==x.id).concat(x); draw(); toast('Convocatoria guardada'); }catch(e){ fail(e); }
}
async function cvBorrar(){ const d=S.cvE; if(!d.id||!confirmar('¿Borrar esta convocatoria?')) return;
  try{ const {error}=await Net.sb.from('sel_convocatorias').delete().eq('id',d.id); if(error) throw error; S.cv=S.cv.filter(y=>y.id!==d.id); S.cvE=null; draw(); toast('Borrada'); }catch(e){ fail(e); } }
const CV={
  cvNueva(){ const d=cvNueva(); if(!d) return; S.cvE=d; go('comunicacion'); },
  cvAbrir(id){ const x=(S.cv||[]).find(y=>y.id===id); if(!x) return; S.cvE=Object.assign(cvNueva(x.rama,x.categoria)||{},x.datos||{},{id:x.id,rama:x.rama,categoria:x.categoria}); S.cvE.entr=S.cvE.entr||[]; S.cvE.staff=S.cvE.staff||[]; S.cvE.cols=S.cvE.cols||{club:true}; draw(); scrollTo(0,0); },
  cvCerrar(){ S.cvE=null; draw(); scrollTo(0,0); },
  cvGrupo(v){ const [r,c]=v.split('|'); S.cvE=cvNueva(r,c); draw(); },
  cvSet(k,v){ S.cvE[k]=v; cvPrev(); },
  cvFila(t,i,k,v){ S.cvE[t][i][k]=v; cvPrev(); },
  cvAgregar(t){ S.cvE[t].push(t==='entr'?{dia:'',hora:'',lugar:S.cvE.lugar||''}:{funcion:'',nombre:''}); draw(); },
  cvQuitar(t,i){ S.cvE[t].splice(i,1); draw(); },
  cvTraer(){ const d=S.cvE, e=S.ent.filter(x=>x.rama===d.rama&&x.categoria===d.categoria&&!x.suspendido&&x.fecha>=(d.desde_f||hoy())&&(!d.hasta_f||x.fecha<=d.hasta_f));
    if(!e.length) return toast('No hay entrenamientos cargados en esas fechas.'); d.entr=e.map(x=>({dia:U.cap(cvFecha(x.fecha)),hora:hm(x.hora)+' hs',lugar:x.lugar||''})); draw(); toast(e.length+' entrenamientos'); },
  cvJug(id,on){ const s=new Set(S.cvE.jug); on?s.add(id):s.delete(id); S.cvE.jug=[...s]; draw(); },
  cvTodos(on){ const d=S.cvE; d.jug=on?S.jug.filter(j=>j.rama===d.rama&&j.categoria===d.categoria&&j.estado!=='Cortado').map(j=>j.id):[]; draw(); },
  cvCol(k,on){ S.cvE.cols[k]=on; cvPrev(); },
  cvMandar,cvCompartir,cvBajar,cvGuardar,cvBorrar
};
function agenda(tabs){
  const h=hoy(), V=S.agV||'semana', F=S.agF||h, [r0,r1]=agRango(), all=agFil(agendaItems()), en=all.filter(a=>a.fecha>=r0&&a.fecha<=r1);
  const dia=k=>en.filter(a=>a.fecha===k);
  const f0=U.fromIso(r0), titulo=V==='mes'?U.cap(U.MESES[f0.getMonth()])+' '+f0.getFullYear():`${fCorta(r0)} al ${fCorta(r1)}`;
  let cuerpo='';
  if(V==='semana'){
    cuerpo=`<div class="sx-wk">${[0,1,2,3,4,5,6].map(i=>{ const d=U.addDays(f0,i), k=U.iso(d), L=dia(k);
      return `<div class="sx-wkd${k===h?' hoy':''}${L.length?'':' vacio'}"><div class="sx-wkh"><span>${U.DIAS[d.getDay()]}</span><b>${d.getDate()}</b>${k===h?'<em>Hoy</em>':''}<button class="sx-wkadd" onclick="SX.agEdit(null,'${k}')" aria-label="Agregar el ${U.fmtDia(k)}">+</button></div>
      <div class="sx-wkl">${L.map(a=>agCard(a,1)).join('')||'<span class="sx-libre">Libre</span>'}</div></div>`; }).join('')}</div>`;
  } else {
    const ini=U.mondayOf(f0), fin=U.fromIso(r1), sem=Math.ceil((Math.round((fin-ini)/864e5)+1)/7), sel=S.agD&&S.agD>=r0&&S.agD<=r1?S.agD:(h>=r0&&h<=r1?h:r0);
    let g='';
    for(let i=0;i<sem*7;i++){ const d=U.addDays(ini,i), k=U.iso(d), fuera=d.getMonth()!==f0.getMonth(), L=fuera?[]:dia(k);
      g+=`<button class="sx-mc${fuera?' out':''}${k===h?' hoy':''}${k===sel?' sel':''}" ${fuera?'disabled':`onclick="SX.agDia('${k}')"`} aria-label="${U.fmtDia(k)}: ${L.length} en la agenda"><span class="n">${d.getDate()}</span>
       <span class="sx-mcl">${L.slice(0,3).map(a=>{ const c=agCol[a.tipo]||agCol.Otro; return `<i style="--ev:${c[1]};--evb:${c[0]}"><b>${a.hora?hm(a.hora)+' ':''}</b>${esc(a.titulo)}</i>`; }).join('')}${L.length>3?`<small>+${L.length-3}</small>`:''}</span></button>`; }
    const Ls=dia(sel);
    cuerpo=`<div class="sx-mo"><div class="sx-moh">${['lun','mar','mié','jue','vie','sáb','dom'].map(x=>`<span>${x}</span>`).join('')}</div><div class="sx-mog">${g}</div></div>
    <div class="sx-mod"><div class="sx-h" style="margin:0 0 10px"><h3 style="margin:0">${U.cap(diaLargo(sel))}</h3><button class="sx-btn sm" onclick="SX.agEdit(null,'${sel}')">+ Agregar</button></div>
    <div class="sx-mdl">${Ls.map(a=>agCard(a)).join('')||'<div class="sx-empty" style="padding:14px">Día libre</div>'}</div></div>`;
  }
  return `<div class="sx-top"><div><h2>Agenda del cuerpo técnico</h2><p>Reuniones, viajes y partidos${esHC()?'':' de tu seleccionado'} · las concentraciones salen de Entrenamientos</p></div><div class="sx-sp"></div>${tabs}</div>
  <div class="sx-card sx-agc">
   <div class="sx-agbar"><div class="sx-seg" role="group" aria-label="Vista"><button aria-pressed="${V==='semana'}" onclick="SX.agV('semana')">Semana</button><button aria-pressed="${V==='mes'}" onclick="SX.agV('mes')">Mes</button></div>
    <div class="sx-agnav"><button class="sx-btn sm" onclick="SX.agMov(-1)" aria-label="Anterior">‹</button><b>${titulo}</b><button class="sx-btn sm" onclick="SX.agMov(1)" aria-label="Siguiente">›</button>${F!==h&&!(h>=r0&&h<=r1)?'<button class="sx-btn sm" onclick="SX.agHoy()">Hoy</button>':''}</div>
    <div class="sx-sp"></div><button class="sx-wabtn sx-wabig" onclick="SX.agPlaca()">${WA_IC} Mandar ${V==='mes'?'el mes':'la semana'}</button><button class="sx-btn p sm" onclick="SX.agEdit()">+ Nuevo</button></div>
   ${(()=>{ const G=ramasVisibles().flatMap(([r])=>catsVisibles(r).map(c=>[r+'|'+c,(ramasVisibles().length>1?ramaN(r)+' ':'')+c])); if(G.length<2) return ''; const g=agSel()||[];
     return `<div class="sx-agfil"><span class="lbl">Categorías</span><div class="sx-chips" role="group" aria-label="Filtrar por categoría"><button class="sx-chip" aria-pressed="${!g.length}" onclick="SX.agG()">Todas</button>${G.map(([k,n])=>`<button class="sx-chip" aria-pressed="${g.includes(k)}" onclick="SX.agG('${k}')">${n}</button>`).join('')}</div></div>${g.length?'<p class="sx-note" style="margin:6px 0 0">Se muestran las de '+esc(agSelTxt())+' y lo que es para todo el cuerpo técnico. Lo que mandes por WhatsApp sale con este filtro.</p>':''}`; })()}
   <div class="sx-agley">${['Reunión','Viaje','Partido','Concentración','Otro'].map(t=>`<span style="--ev:${agCol[t][1]}"><i></i>${t}</span>`).join('')}<span class="sx-agcnt">${en.length?en.length+' en '+(V==='mes'?'el mes':'la semana'):'Nada agendado'}</span></div>
   ${cuerpo}</div>`;
}
function agEdit(id,fd){
  const a=id?S.ag.find(x=>x.id===id):{fecha:fd||hoy(),hora:'20:30',tipo:'Reunión',rama:esHC()?null:R().rama||S.r,categoria:esHC()?null:R().categoria||S.c};
  if(!a) return;
  const ops=[...(esHC()?[['','Todo el cuerpo técnico']]:[]),...ramasVisibles().flatMap(([r])=>catsVisibles(r).map(c=>[r+'|'+c,ramaN(r)+' '+c]))];
  const cur=a.categoria?a.rama+'|'+a.categoria:'';
  S.sheet={t:'ag',id};
  openS(`<h2>${id?'Editar':'Nuevo en la agenda'}</h2><p class="sub3">Lo ve el cuerpo técnico del grupo que elijas</p>
  <div class="f"><span class="lbl">Tipo</span><div class="sx-opts">${TIPOS_AG.map(t=>`<label><input type="radio" name="sxAt" value="${t}" ${a.tipo===t?'checked':''}> ${t}</label>`).join('')}</div></div>
  <div class="f"><label for="sxAti">Título</label><input id="sxAti" value="${esc(a.titulo||'')}" placeholder="Ej. Reunión de cuerpo técnico"></div>
  <div class="pair"><div class="f"><label for="sxAf">Fecha</label><input id="sxAf" type="date" value="${a.fecha}"></div><div class="f"><label for="sxAh">Hora</label><input id="sxAh" type="time" value="${hm(a.hora)}"></div></div>
  <div class="f"><label for="sxAl">Lugar</label><input id="sxAl" value="${esc(a.lugar||'')}" placeholder="Opcional"></div>
  <div class="f"><label for="sxAg">Para</label><select id="sxAg">${ops.map(([v,n])=>`<option value="${v}" ${v===cur?'selected':''}>${n}</option>`).join('')}</select></div>
  <div class="f"><label for="sxAn">Notas</label><textarea id="sxAn" rows="2" placeholder="Opcional">${esc(a.notas||'')}</textarea></div>
  <div class="actions" style="justify-content:space-between">${id?`<button class="btn" style="color:var(--rd)" onclick="SX.agDel('${id}')">Borrar</button>`:'<span></span>'}<span style="display:flex;gap:10px"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" onclick="SX.agGo(this)">Guardar</button></span></div>`);
}
async function agGo(b){
  const id=S.sheet&&S.sheet.id, t=U.$('#sxAti').value.trim(), f=U.$('#sxAf').value; if(!t) return toast('Escribí un título.'); if(!f) return toast('Elegí la fecha.');
  const [rama,categoria]=(U.$('#sxAg').value||'|').split('|');
  const row={titulo:t,fecha:f,hora:U.$('#sxAh').value||null,tipo:U.$('#sheet').querySelector('[name=sxAt]:checked').value,lugar:U.$('#sxAl').value.trim()||null,notas:U.$('#sxAn').value.trim()||null,rama:rama||null,categoria:categoria||null};
  b.disabled=true;
  try{ const q=id?Net.sb.from('sel_agenda').update(row).eq('id',id):Net.sb.from('sel_agenda').insert(Object.assign({asociacion_id:App.asoc.id,creado_por:App.perfil&&App.perfil.email},row));
    const {data,error}=await q.select(); if(error) throw error; if(!data.length) throw new Error('permission');
    S.ag=S.ag.filter(x=>x.id!==data[0].id).concat(data); draw(); const it=data[0];
    S.sheet={t:'agok'};
    openS(`<h2>${id?'Guardado':'Agregado a la agenda'}</h2><p class="sub3">¿Lo mandás por WhatsApp?</p><pre class="sx-wa">${esc(waTxt(it))}</pre>
    <div class="actions"><button class="btn" onclick="App_close()">Cerrar</button><a class="btn primary" style="background:#1f9d55" target="_blank" rel="noopener" href="${waAg(it)}" onclick="App_close()">Enviar por WhatsApp</a></div>`); }
  catch(e){ b.disabled=false; fail(e); }
}
async function agDel(id){ const a=S.ag.find(x=>x.id===id); if(!a||!confirmar('¿Borrar "'+a.titulo+'"?')) return;
  try{ const {error}=await Net.sb.from('sel_agenda').delete().eq('id',id); if(error) throw error; S.ag=S.ag.filter(x=>x.id!==id); App_close(); draw(); toast('Borrado'); }catch(e){ fail(e); } }

const linkAsoc=()=>location.origin+location.pathname+'?'+({amhsc:'mendoza'}[App.asoc.id]||App.asoc.id);
const alcance=x=>x.rol==='jugadora'?(()=>{ const j=S.jug.find(y=>y.id===x.jugador_id); return j?ramaN(j.rama)+' '+j.categoria:'—'; })():x.categoria?ramaN(x.rama)+' '+x.categoria:'Todos los seleccionados';
function accesos(tabs){
  const L=S.roles.slice().sort((a,b)=>((b.activo!==false)-(a.activo!==false))||(['admin','hc','entrenador','pf','jugadora'].indexOf(a.rol)-['admin','hc','entrenador','pf','jugadora'].indexOf(b.rol))||a.nombre.localeCompare(b.nombre));
  const row=x=>`<div class="sx-row sx-click" onclick="SX.acEdit('${esc(x.email)}')"><span class="sx-av">${ini(x.nombre)}</span><div class="t"><b>${esc(x.nombre)}</b><div>${esc(x.email)}</div></div>
    <div class="sx-acc"><span class="sx-pill ${(x.activo!==false)?'b':'g'}">${ROLES[x.rol]||x.rol}</span><small>${(x.activo!==false)?esc(alcance(x)):'Dado de baja'}</small></div></div>`;
  const staff=L.filter(x=>x.rol!=='jugadora'), jug=L.filter(x=>x.rol==='jugadora');
  return `<div class="sx-top"><div><h2>Accesos</h2><p>Quién entra a Seleccionados y qué ve cada uno</p></div><div class="sx-sp"></div>${tabs}</div>
  <div class="sx-grid"><div><div class="sx-card"><div class="sx-h" style="margin-top:0"><h3 style="margin:0">Cuerpo técnico</h3><small>${U.plural(staff.filter(x=>x.activo!==false).length,'activo','activos')}</small><button class="sx-btn p sm" onclick="SX.acEdit()">+ Sumar persona</button></div>${staff.map(row).join('')}</div></div>
  <div><div class="sx-card"><h3>Jugadoras y jugadores</h3><div class="s">Con usuario para avisar si no van</div>${jug.map(row).join('')||'<div class="s" style="margin:0">Todavía nadie</div>'}</div>
  <div class="sx-card"><h3>Link de ingreso</h3><div class="s">Es el que mandás para entrar</div><div class="sx-link">${esc(linkAsoc())}</div></div></div></div>`;
}
function acEdit(email){
  const x=email?S.roles.find(r=>r.email===email):{rol:'entrenador',rama:S.r,categoria:S.c,activo:true};
  if(!x) return;
  const soyYo=email&&email===R().email, roles=[...(R().rol==='admin'?['admin']:[]),'hc','entrenador','pf','jugadora'].filter(r=>x.rol==='admin'||r!=='admin'||R().rol==='admin');
  const grupos=RAMAS.flatMap(([r])=>catsDe(r).map(c=>[r+'|'+c,ramaN(r)+' '+c]));
  const jugs=S.jug.filter(j=>j.estado!=='Cortado').sort((a,b)=>(a.rama+a.categoria+a.nombre).localeCompare(b.rama+b.categoria+b.nombre));
  S.sheet={t:'acc',email};
  openS(`<h2>${email?esc(x.nombre):'Sumar persona'}</h2><p class="sub3">${email?'Cambiá su rol o lo que ve':'Le creás el usuario y la clave para que entre'}</p>
  <div class="f"><label for="sxCn">Nombre</label><input id="sxCn" value="${esc(x.nombre||'')}" placeholder="Nombre y apellido"></div>
  <div class="f"><label for="sxCm">Mail</label><input id="sxCm" type="email" value="${esc(x.email||'')}" ${email?'readonly':''} placeholder="nombre@mail.com" autocapitalize="none"></div>
  <div class="pair"><div class="f"><label for="sxCr">Rol</label><select id="sxCr" onchange="SX.acRol()" ${soyYo?'disabled':''}>${roles.map(r=>`<option value="${r}" ${x.rol===r?'selected':''}>${ROLES[r]}</option>`).join('')}</select></div>
  <div class="f"><label for="sxCt">Teléfono</label><input id="sxCt" type="tel" value="${esc(x.telefono||'')}" placeholder="Opcional"></div></div>
  <div class="f" id="sxCgW"><label for="sxCg">Seleccionado que ve</label><select id="sxCg">${grupos.map(([v,n])=>`<option value="${v}" ${v===x.rama+'|'+x.categoria?'selected':''}>${n}</option>`).join('')}</select></div>
  <div class="f" id="sxCjW"><label for="sxCj">Jugadora o jugador</label><select id="sxCj">${jugs.map(j=>`<option value="${j.id}" ${j.id===x.jugador_id?'selected':''}>${esc(j.nombre)} · ${ramaN(j.rama)} ${j.categoria}</option>`).join('')}</select></div>
  <div class="f"><label for="sxCk">${email?'Clave nueva':'Clave para entrar'}</label><input id="sxCk" type="text" autocomplete="off" autocapitalize="none" placeholder="${email?'Dejala vacía para no cambiarla':'Mínimo 4 caracteres'}"></div>
  <div class="actions" style="justify-content:space-between">${email&&!soyYo?`<button class="btn" style="color:${(x.activo!==false)?'var(--rd)':'var(--ok)'}" onclick="SX.acBaja(${(x.activo!==false)?0:1})">${(x.activo!==false)?'Dar de baja':'Reactivar'}</button>`:'<span></span>'}<span style="display:flex;gap:10px"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" onclick="SX.acGo(this)">Guardar</button></span></div>`);
  acRol();
}
function acRol(){ const r=U.$('#sxCr').value; U.$('#sxCgW').style.display=['entrenador','pf'].includes(r)?'':'none'; U.$('#sxCjW').style.display=r==='jugadora'?'':'none'; }
async function acGo(b){
  const email=(S.sheet&&S.sheet.email)||U.$('#sxCm').value.trim().toLowerCase(), rol=U.$('#sxCr').value, [rama,categoria]=U.$('#sxCg').value.split('|'), clave=U.$('#sxCk').value.trim(), nombre=U.$('#sxCn').value.trim();
  if(!nombre) return toast('Escribí el nombre.'); if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Revisá el mail.');
  if(!S.sheet.email&&clave.length<4) return toast('Poné una clave de al menos 4 caracteres.');
  b.disabled=true;
  try{ const {error}=await Net.sb.rpc('sel_guardar_acceso',{p_email:email,p_nombre:nombre,p_rol:rol,p_rama:rama||null,p_categoria:categoria||null,p_jugador:rol==='jugadora'?U.$('#sxCj').value:null,p_telefono:U.$('#sxCt').value.trim()||null,p_clave:clave||null});
    if(error) throw error; S.roles=await all('sel_roles'); draw();
    if(clave) acListo(nombre,email,clave,U.$('#sxCt').value.trim()); else { App_close(); toast('Guardado'); } }
  catch(e){ b.disabled=false; fail(e); }
}
function acListo(nombre,email,clave,tel){
  const txt=`Hola ${nombre.split(' ')[0]}! Ya tenés acceso a Seleccionados de ${App.asoc.nombre}.\n${linkAsoc()}\nUsuario: ${email}\nClave: ${clave}`;
  S.sheet={t:'acok'};
  openS(`<h2>Acceso listo</h2><p class="sub3">Mandale estos datos por WhatsApp</p><pre class="sx-wa">${esc(txt)}</pre>
  <div class="actions"><button class="btn" onclick="App_close()">Cerrar</button><a class="btn primary" style="background:#1f9d55" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?phone=${String(tel||'').replace(/\D/g,'')}&text=${encodeURIComponent(txt)}">Enviar por WhatsApp</a></div>`);
}
async function acBaja(act){
  const email=S.sheet&&S.sheet.email, x=S.roles.find(r=>r.email===email); if(!x) return;
  if(!act&&!confirmar('¿Dar de baja a '+x.nombre+'? Deja de poder entrar.')) return;
  try{ const {error}=await Net.sb.rpc('sel_baja_acceso',{p_email:email,p_activo:!!act}); if(error) throw error; S.roles=await all('sel_roles'); App_close(); draw(); toast(act?'Reactivado':'Dado de baja'); }
  catch(e){ fail(e); }
}

/* ---------- reiniciar demo (solo admin) ---------- */
function reiniciar(){
  openS(`<h2>Reiniciar demo</h2><p class="sub3">Borra todo lo que se cargó en Seleccionados de ${esc(App.asoc.nombre)} y vuelve a poner los datos de ejemplo. No se puede deshacer.</p>
  <div class="actions"><button class="btn" onclick="App_close()">Cancelar</button><button class="btn primary" style="background:#b3261e" onclick="SX.reiniciarGo(this)">Reiniciar</button></div>`);
}
async function reiniciarGo(b){
  b.disabled=true; b.textContent='Reiniciando…';
  try{ const {error}=await Net.sb.rpc('sel_reiniciar_demo'); if(error) throw error; S.cortes={}; await cargar(); App.closeSheet(); draw(); toast('Demo reiniciada'); }
  catch(e){ b.disabled=false; b.textContent='Reiniciar'; fail(e); }
}

/* ---------- tiempo real: lo que carga otro aparece solo ---------- */
let _rt=null;
function enVivo(){
  const re=()=>{ clearTimeout(_rt); _rt=setTimeout(async()=>{ try{ await cargar(); if(!U.$('#scrim').classList.contains('open')) draw(); else refreshSheet(); }catch(e){} },700); };
  S.unsub=['sel_jugadores','sel_entrenamientos','sel_asistencia','sel_agenda','sel_roles','sel_staff'].map(t=>App.DB.subscribe(t,re));
}

window.App_close=()=>{ App.closeSheet(); S.sheet=null; };
window.SX={...CV,...GRX,...CRX,go,draw,dev:()=>toast('Esta sección está en desarrollo.'),
  rama(k){ S.r=k; if(!catsVisibles(k).includes(S.c)) S.c=catsVisibles(k)[0]; draw(); },
  cat(c){ S.c=c; draw(); },
  mesMov(n){ const m=S.mes; S.mes=n?new Date(m.getFullYear(),m.getMonth()+n,1):null; draw(); },
  perfil,asis,mk,crear,crearGo,suspender,suspGo,reactivar,
  ct(id,v){ const M=S.cortes[S.r+S.c]=S.cortes[S.r+S.c]||{}; if(v) M[id]=1; else delete M[id]; draw(); },
  ctab(t){ S.ct=t; go('cuerpo'); },agEdit,agGo,agDel,agG(k){ if(!k){ S.agG=[]; } else { const g=(S.agG||[]).slice(), i=g.indexOf(k); i>=0?g.splice(i,1):g.push(k); S.agG=g; } draw(); },agPlaca,agCompartir,agBajar,agV(v){ S.agV=v; draw(); },agMov(n){ const f=U.fromIso(S.agF||hoy()); S.agF=U.iso(S.agV==='mes'?new Date(f.getFullYear(),f.getMonth()+n,1):U.addDays(f,7*n)); S.agD=null; draw(); },agHoy(){ S.agF=hoy(); S.agD=null; draw(); },agDia(k){ S.agD=k; draw(); },stEdit,stGo,stDel,stAlta,stFoto,stCert,stVerCert,stArch,titQuitar,verArch,stq(v){ S.stq=v; const L=U.$('#sxStL'); if(!L) return draw(); const pos=U.$('#sxStq').selectionStart; draw(); const i=U.$('#sxStq'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} } },miPerfil,clave,claveGo,stf(f){ S.stf=f; draw(); },acEdit,acRol,acGo,acBaja,secciones,seccGo,
  ctGo,volver,novoy,voy,alta,altaGo,subir,subirGo,ev,estado,doc,obs,esq:esqSet,pos,baja,tests,testsGo,lesion,lesionGo,alta_med:altaMed,reiniciar,reiniciarGo};

/* ---------- registro ---------- */
App.register({
  id:'seleccionados', nombre:'Seleccionados', listo:true,
  // si la asociación no tiene el módulo, se muestra como "Pronto"
  pronto:{nombre:'Seleccionado',sub:'Planteles y cuerpos técnicos',items:['Planteles por categoría (Sub-14 a Mayor, Damas y Caballeros)','Ficha de cada jugador/a con club de origen','Cuerpo técnico y contactos']},
  async mount(root,app){
    S.root=root;
    if(!Net.online){ root.innerHTML='<div class="soon"><h2>Seleccionados</h2><p>Este módulo necesita conexión con la base de datos.</p></div>'; return; }
    app.setHero('Seleccionados','Cargando…');
    root.innerHTML='<p class="empty" style="text-align:center;padding:40px 0">Cargando…</p>';
    try{ await cargar(); }catch(e){ root.innerHTML=`<div class="soon"><h2>No pude cargar Seleccionados</h2><p>${esc(App.errMsg(e))}</p></div>`; return; }
    if(!S.rol){ root.innerHTML='<div class="soon"><h2>Seleccionados</h2><p>Tu usuario todavía no tiene un rol en Seleccionados. Pedile al Head Coach que lo configure.</p></div>'; return; }
    app.menuExtras=[...(esStaff()?[{label:'Mi perfil',run:()=>miPerfil()}]:[]),...(esHC()?[{label:'Seleccionados',run:()=>{ S.gd=null; grupos(); }}]:[]),...(R().rol==='admin'?[{label:'Secciones',run:secciones},{label:'Reiniciar demo',run:reiniciar}]:[])];
    app.renderShell();
    draw(); enVivo();
  },
  unmount(){ S.unsub.forEach(f=>f()); S.unsub=[]; S.root=null; },
  refresh(){ draw(); }
});
})();
