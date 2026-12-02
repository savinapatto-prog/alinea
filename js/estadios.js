/* =====================================================================
   Módulo ESTADIOS · agenda de Godoy Cruz y Malvinas
   ===================================================================== */
(function(){
'use strict';
const App=window.AMHSC, C=App.CONFIG, U=App.U, Clubes=App.Clubes, DB=App.DB, $=U.$, esc=U.esc;
const {HORA_INI,HORA_FIN}=C;

/* ---------- actividades ----------
   Partido: {tipo:'Partido', local, visitante, localEq, visitanteEq, categoria, rama, nro?, fechaNro?, arbitros?}
   Entrenamiento / Evento: {tipo, nombre, categoria?}
   Todas: {id, area, fecha, estadio, desde, hasta, cancha:'E'|'A'|'B', obs, creado, editado?, serie?, origen?} */
const isMatch=it=>it.tipo==='Partido';
const teamName=(id,eq)=>Clubes.get(id).corto+(eq?' '+eq:'');
const title=it=>isMatch(it)?`${teamName(it.local,it.localEq)} vs ${teamName(it.visitante,it.visitanteEq)}`:it.nombre;
const lbl=it=>isMatch(it)?`${it.categoria}${it.rama?' '+it.rama:''}`:it.tipo+(it.categoria?' '+it.categoria:'');
const dur=cat=>C.DURACION[cat]||C.DURACION_DEF;

const newId=()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():U.uid()+U.uid();
const FIELDS=['id','area','tipo','estadio','fecha','desde','hasta','cancha','local','visitante','categoria','rama','nombre','nro','zona','arbitros','torneo','obs','serie','origen'];
function toRow(it){
  const r={}; FIELDS.forEach(k=>{ r[k]=it[k]===undefined||it[k]===''&&(k==='local'||k==='visitante'||k==='nro'||k==='serie')?null:it[k]; });
  r.local_eq=it.localEq||''; r.visitante_eq=it.visitanteEq||''; r.fecha_nro=it.fechaNro||'';
  if(r.hasta==='24:00') r.hasta='23:59';
  r.creado=new Date(it.creado||Date.now()).toISOString(); if(it.editado) r.editado=new Date(it.editado).toISOString();
  return r;
}
function fromRow(r){
  const it={}; FIELDS.forEach(k=>{ if(r[k]!=null&&r[k]!=='') it[k]=r[k]; });
  it.desde=String(r.desde).slice(0,5); it.hasta=String(r.hasta).slice(0,5); if(it.hasta==='23:59') it.hasta='24:00';
  it.localEq=r.local_eq||''; it.visitanteEq=r.visitante_eq||''; it.fechaNro=r.fecha_nro||''; it.cancha=r.cancha||'E';
  it.creado=Date.parse(r.creado)||Date.now(); if(r.editado) it.editado=Date.parse(r.editado);
  return it;
}
const Act={
  items:[], unsub:null,
  async load(){
    DB.seed('actividades', seed().map(toRow));
    try{ this.items=((await DB.list('actividades'))||[]).map(fromRow); }
    catch(e){ App.toast('No pude cargar las actividades: '+App.errMsg(e)); }
  },
  listen(onChange){ if(this.unsub) this.unsub(); let t; this.unsub=DB.subscribe('actividades',()=>{ clearTimeout(t); t=setTimeout(async()=>{ await this.load(); onChange(); },400); }); },
  async add(list){
    this.items.push(...list);
    try{ await DB.insert('actividades', list.map(toRow)); window.Cambios&&list.forEach(x=>Cambios.log('INSERT',null,toRow(x))); }
    catch(e){ const ids=new Set(list.map(x=>x.id)); this.items=this.items.filter(x=>!ids.has(x.id)); render(); App.toast('No se guardó: '+App.errMsg(e)); }
  },
  async update(it){
    const i=this.items.findIndex(x=>x.id===it.id), prev=this.items[i]; if(i>-1) this.items[i]=it;
    const row=toRow(it); delete row.id; delete row.creado; delete row.editado;
    try{ await DB.update('actividades', it.id, row); window.Cambios&&prev&&Cambios.log('UPDATE',toRow(prev),toRow(it)); }
    catch(e){ if(i>-1) this.items[i]=prev; render(); App.toast('No se guardó: '+App.errMsg(e)); }
  },
  async remove(ids){
    ids=[].concat(ids); const prev=this.items; this.items=this.items.filter(x=>!ids.includes(x.id));
    const gone=prev.filter(x=>ids.includes(x.id));
    try{ await DB.remove('actividades', ids); window.Cambios&&gone.forEach(x=>Cambios.log('DELETE',toRow(x),null)); }
    catch(e){ this.items=prev; render(); App.toast('No se borró: '+App.errMsg(e)); }
  }
};
function seed(){
  const mon=U.mondayOf(new Date()),t0=Date.now()-864e5*2,out=[];
  const base=(area,day,est,desde,hasta,cancha,tipo,ago,o)=>out.push(Object.assign({id:newId(),area,fecha:U.iso(U.addDays(mon,day)),estadio:est,desde,hasta,cancha,tipo,obs:'',creado:t0-ago*36e5},o));
  const match=(day,est,desde,loc,vis,cat,rama,cancha)=>base('torneo',day,est,desde,U.toHM(U.toMin(desde)+dur(cat)),cancha||'E','Partido',100,{local:loc,visitante:vis,categoria:cat,rama});
  const cl=['aleman','bmz','cabna','liceo','tordos','marista','murialdo','peumayen','regatas','tacuru','uncuyo','vistalba'];
  for(let w=-1;w<5;w++){
    for(const d of [0,2,4]) base('sel',w*7+d,'Godoy Cruz','19:00','21:00','E','Entrenamiento',300,{nombre:'Selección Mayor Damas',categoria:'Mayor',serie:'s1'});
    for(const d of [1,3]) base('sel',w*7+d,'Malvinas','18:00','20:00','A','Entrenamiento',300,{nombre:'Selección Sub-16 Varones',categoria:'Sub-16',serie:'s2'});
    const r=i=>cl[(i+w*5+60)%cl.length];
    const bloque=(day,est,a,b,rama)=>{ [['09:15','Séptima'],['10:15','Octava'],['11:15','Novena','A'],['11:15','Décima','B'],['12:15','Sexta'],['13:45','Quinta'],['15:15','Segunda'],['16:45','Primera']].forEach(([h,c,half])=>match(day,est,h,a,b,c,rama,half)); };
    bloque(w*7+5,'Godoy Cruz',r(0),r(1),'Damas');
    bloque(w*7+6,'Godoy Cruz',r(2),r(3),'Caballeros');
    [['09:15','Séptima'],['10:15','Octava'],['12:15','Sexta'],['13:45','Quinta']].forEach(([h,c])=>match(w*7+5,'Malvinas',h,r(4),r(5),c,'Damas'));
  }
  base('adm',2,'Malvinas','09:00','12:00','E','Evento',30,{nombre:'Mantenimiento de riego',obs:'Bloqueo por proveedor'});
  base('adm',3,'Godoy Cruz','10:00','13:00','E','Evento',20,{nombre:'Clínica de arbitraje',obs:'Pedido de Comisión Directiva'});
  base('adm',5,'Godoy Cruz','17:30','19:30','E','Evento',2,{nombre:'Presentación sponsor',obs:'Pedido de Comisión Directiva'});
  base('sel',5,'Malvinas','11:00','13:00','A','Entrenamiento',30,{nombre:'Selección Sub-18 Damas',categoria:'Sub-18'});
  base('sel',6,'Malvinas','11:00','12:30','E','Partido',40,{local:'sel',visitante:'sjseleccion',categoria:'Sub-21',rama:'Damas',obs:'Amistoso preparación Regional'});
  base('adm',16,'Godoy Cruz','08:00','24:00','E','Evento',50,{nombre:'Torneo Nacional de Clubes',obs:'Bloqueo todo el día · Confederación'});
  base('adm',17,'Godoy Cruz','08:00','24:00','E','Evento',50,{nombre:'Torneo Nacional de Clubes',obs:'Bloqueo todo el día · Confederación'});
  return out;
}

/* ---------- superposiciones ---------- */
const halvesOverlap=(a,b)=>a==='E'||b==='E'||a===b;
const clash=(a,b)=>a.id!==b.id&&a.fecha===b.fecha&&a.estadio===b.estadio&&halvesOverlap(a.cancha,b.cancha)&&U.toMin(a.desde)<U.toMin(b.hasta)&&U.toMin(b.desde)<U.toMin(a.hasta);
const clashesOf=it=>Act.items.filter(o=>clash(it,o));
function conflicts(filter){const its=Act.items.filter(filter),out=[];for(let i=0;i<its.length;i++)for(let j=i+1;j<its.length;j++)if(clash(its[i],its[j]))out.push([its[i],its[j]]);return out.sort((p,q)=>(p[0].fecha+p[0].desde).localeCompare(q[0].fecha+q[0].desde))}

/* ---------- WhatsApp ---------- */
const WA='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
function waBtn(target,mine,other){
  const ln=x=>`• ${lbl(x)} – ${title(x)} (${C.AREAS[x.area].corto}) de ${x.desde} a ${x.hasta}`;
  const txt=`Hola! Te aviso desde Estadios AMHSC: hay una superposición en ${mine.estadio}, ${U.fmtDia(mine.fecha)}.\n\n${ln(mine)}\n${ln(other)}\n\n¿Lo resolvemos?`;
  return `<a class="wa" href="https://wa.me/${(C.AREAS[target].tel||'').replace(/\D/g,'')}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${WA}Avisar a ${esc(C.AREAS[target].corto)}</a>`;
}

/* ---------- estado ---------- */
const S={view:U.store.get('amhsc-view','dia'),day:U.iso(new Date()),stadium:'Ambos',dayMode:U.store.get('amhsc-daymode','lista')};
const user=()=>App.user;
const E1=()=>C.ESTADIOS[0];
const todosLbl=()=>C.ESTADIOS.length>2?'Todos':'Los dos';
const todosTxt=()=>C.ESTADIOS.length>2?'Todos los estadios':C.ESTADIOS.join(' y ');
const inSt=x=>S.stadium==='Ambos'||x.estadio===S.stadium;
function range(){const d=U.fromIso(S.day);if(S.view==='dia')return[S.day,S.day];if(S.view==='semana'){const m=U.mondayOf(d);return[U.iso(m),U.iso(U.addDays(m,6))]}return[U.iso(new Date(d.getFullYear(),d.getMonth(),1)),U.iso(new Date(d.getFullYear(),d.getMonth()+1,0))]}

const TEMPLATE=`
  <div class="ctrl">
    <div class="pager">
      <button class="circ" id="prevB" aria-label="Anterior"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
      <div class="t"><b id="pT"></b><span id="pS"></span></div>
      <button class="circ" id="nextB" aria-label="Siguiente"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>
      <button class="today" id="todayBtn">Hoy</button>
      <div id="alert"></div>
      <div class="pbtns"><button class="fbtn ghost" id="chgBtn">Últimos cambios <span class="cbadge" id="chgBadge" hidden></span></button><button class="fbtn ghost" id="xlsBtn">Exportar Excel</button><button class="fbtn ghost" id="impBtn">Importar fixture</button></div>
    </div>
  </div>
  <div class="board"><div id="view"></div><aside><div class="card" id="side"></div></aside></div>
  <button class="fab" id="addBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Cargar</button>`;

/* ---------- controles ---------- */
function renderChrome(){
  App.setSubtabs([{id:'dia',label:'Día'},{id:'semana',label:'Semana'},{id:'mes',label:'Mes'}],S.view,v=>{S.view=v;render()});
  if(S.view==='semana'&&S.stadium==='Ambos')S.stadium=E1();
  const opts=S.view==='semana'?C.ESTADIOS:['Ambos',...C.ESTADIOS];
  const st=$('#subtools');st.setAttribute('role','group');st.setAttribute('aria-label','Estadio');
  st.innerHTML=opts.map(o=>`<button class="spill" data-st="${o}" aria-pressed="${o===S.stadium}">${o==='Ambos'?todosLbl():o}</button>`).join('');
  st.querySelectorAll('button').forEach(b=>b.onclick=()=>{S.stadium=b.dataset.st;render()});
  const d=U.fromIso(S.day);let t,s;
  if(S.view==='dia'){t=U.cap(U.DIAS_L[d.getDay()])+' '+d.getDate()+' '+U.MES3[d.getMonth()];s=S.stadium==='Ambos'?todosTxt():S.stadium}
  else if(S.view==='semana'){const mo=U.mondayOf(d),e=U.addDays(mo,6);t='Semana '+U.weekNum(mo);s=`${U.fmtDiaC(U.iso(mo))} – ${U.fmtDiaC(U.iso(e))}`}
  else{t=U.cap(U.MESES[d.getMonth()])+' '+d.getFullYear();s=S.stadium==='Ambos'?todosTxt():S.stadium}
  $('#pT').textContent=t;$('#pS').textContent=s;
  $('#impBtn').hidden=user()!=='torneo';
}

/* ---------- filas tipo fixture ---------- */
function fxRow(it,o){
  o=o||{};const a=C.AREAS[it.area],bad=clashesOf(it).length>0;
  const tags=`<div class="tags">${o.est?`<span class="tag plain">${esc(it.estadio)}</span>`:''}<span class="tag ${a.cls}">${a.cls==='sel'?'★ ':''}${esc(lbl(it))}</span>${it.cancha!=='E'?`<span class="tag plain">½ ${it.cancha}</span>`:''}${bad?'<span class="tag bad">Superposición</span>':''}</div>`;
  const body=isMatch(it)
    ?`<div class="row"><span class="team h"><span>${esc(teamName(it.local,it.localEq))}</span>${Clubes.crest(it.local,26)}</span><span class="tm">${it.desde}</span><span class="team">${Clubes.crest(it.visitante,26)}<span>${esc(teamName(it.visitante,it.visitanteEq))}</span></span></div>`
    :`<div class="title"><span class="tm">${it.desde}</span>${esc(it.nombre)}</div>`;
  return `<button class="fx ${a.cls}${bad?' clash':''}" data-id="${it.id}" aria-label="${esc(lbl(it)+': '+title(it)+', '+it.desde+' a '+it.hasta)}">${body}${tags}</button>`;
}
const bindFx=root=>root.querySelectorAll('.fx').forEach(b=>b.onclick=()=>openDetail(b.dataset.id));
function freeGaps(its){const iv=its.map(x=>[U.toMin(x.desde),U.toMin(x.hasta)]).sort((a,b)=>a[0]-b[0]);const g=[];let cur=HORA_INI*60;iv.forEach(([s,e])=>{if(s-cur>=60)g.push([cur,s]);cur=Math.max(cur,e)});if(HORA_FIN*60-cur>=60)g.push([cur,HORA_FIN*60]);return g}

/* ---------- vista día ---------- */
function renderDay(v){
  (S.stadium==='Ambos'?C.ESTADIOS:[S.stadium]).forEach(est=>{
    const its=Act.items.filter(x=>x.fecha===S.day&&x.estadio===est).sort((a,b)=>U.toMin(a.desde)-U.toMin(b.desde));
    const c=document.createElement('section');c.className='card';c.style.marginBottom='16px';
    const fl=(window.Dias?Dias.of(S.day,est):[]).map(d=>`<div class="dflag ${d.tipo}">${esc(Dias.label(d))}</div>`).join('');
    c.innerHTML=`<div class="chead"><div><h2>${est}</h2><p>${U.plural(its.length,'actividad','actividades')}</p></div><div class="seg" role="group" aria-label="Formato"><button data-m="lista" aria-pressed="${S.dayMode==='lista'}">Lista</button><button data-m="cancha" aria-pressed="${S.dayMode==='cancha'}">Cancha</button></div></div>${fl?`<div class="dflags">${fl}</div>`:''}`;
    c.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{S.dayMode=b.dataset.m;U.store.set('amhsc-daymode',S.dayMode);render()});
    if(S.dayMode==='lista'){
      const g=document.createElement('div');g.className='daygroup';const gaps=freeGaps(its);let h='',gi=0;
      const gapBtn=([s,e])=>`<button class="free" data-est="${est}" data-s="${U.toHM(s)}" data-e="${U.toHM(e)}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Libre ${U.toHM(s)}–${e===1440?'24:00':U.toHM(e)}</button>`;
      its.forEach(it=>{while(gi<gaps.length&&gaps[gi][1]<=U.toMin(it.desde))h+=gapBtn(gaps[gi++]);h+=fxRow(it)});while(gi<gaps.length)h+=gapBtn(gaps[gi++]);
      g.innerHTML=h||'<p class="empty">Sin actividades.</p>';bindFx(g);
      g.querySelectorAll('.free').forEach(b=>b.onclick=()=>openForm({estadio:b.dataset.est,fecha:S.day,desde:b.dataset.s,hasta:U.toHM(Math.min(U.toMin(b.dataset.s)+90,U.toMin(b.dataset.e)))}));
      c.appendChild(g);
    }else{
      const H=36;c.insertAdjacentHTML('beforeend','<div class="halves"><span></span><span>Media A</span><span>Media B</span></div>');
      const g=document.createElement('div');g.className='pgrid';g.style.setProperty('--hh',H+'px');g.innerHTML=hoursCol(H);
      const turf=document.createElement('div');turf.className='turf';turf.style.height=((HORA_FIN-HORA_INI)*H)+'px';
      slots(turf,H,est,S.day);const pos=layoutColumn(its);its.forEach(it=>turf.appendChild(evBtn(it,pos.get(it.id),H,false)));
      g.appendChild(turf);c.appendChild(g);
    }
    v.appendChild(c);
  });
}
const hoursCol=H=>{let s='<div class="hours">';for(let h=HORA_INI;h<HORA_FIN;h++)s+=`<div style="height:${H}px">${U.pad(h)}:00</div>`;return s+'</div>'};
function slots(col,H,est,fecha){for(let h=HORA_INI;h<HORA_FIN;h++){const s=document.createElement('button');s.className='slot';s.style.top=((h-HORA_INI)*H)+'px';s.style.height=H+'px';s.setAttribute('aria-label',`Cargar en ${est}, ${U.fmtDia(fecha)} a las ${U.pad(h)}:00`);s.onclick=()=>openForm({estadio:est,fecha,desde:U.pad(h)+':00',hasta:U.toHM(Math.min(h*60+90,1440))});col.appendChild(s)}}
function layoutColumn(items){
  const sorted=[...items].sort((a,b)=>U.toMin(a.desde)-U.toMin(b.desde)||U.toMin(b.hasta)-U.toMin(a.hasta));const groups=[],seen=new Set(),pos=new Map();
  sorted.forEach(it=>{if(seen.has(it.id))return;const g=[],q=[it];seen.add(it.id);while(q.length){const c=q.shift();g.push(c);sorted.forEach(o=>{if(!seen.has(o.id)&&clash(c,o)){seen.add(o.id);q.push(o)}})}g.sort((a,b)=>U.toMin(a.desde)-U.toMin(b.desde));groups.push(g)});
  groups.forEach(g=>{if(g.length===1){const it=g[0];pos.set(it.id,{l:it.cancha==='B'?50:0,w:it.cancha==='E'?100:50});return}
    const lanes=[];g.forEach(it=>{let i=lanes.findIndex(e=>e<=U.toMin(it.desde));if(i<0){i=lanes.length;lanes.push(0)}lanes[i]=U.toMin(it.hasta);it._l=i});const n=lanes.length;g.forEach(it=>{pos.set(it.id,{l:it._l*100/n,w:100/n});delete it._l})});
  return pos;
}
function evBtn(it,p,H,compact){
  const a=C.AREAS[it.area],bad=clashesOf(it).length>0,top=(U.toMin(it.desde)-HORA_INI*60)/60*H,h=(U.toMin(it.hasta)-U.toMin(it.desde))/60*H;
  const b=document.createElement('button');b.className=`ev ${a.cls}${bad?' clash':''}${h<52?' short':''}${!compact&&p.w<40?' narrow':''}`;
  b.style.cssText=`top:${top+1}px;height:${h-2}px;left:calc(${p.l}% + 2px);width:calc(${p.w}% - 4px)`;
  const t=isMatch(it)?`${Clubes.crest(it.local,14)}${esc(it.categoria)}${Clubes.crest(it.visitante,14)}`:esc(it.nombre);
  b.innerHTML=`${bad?'<span class="flag" aria-hidden="true">!</span>':''}<span class="t">${a.cls==='sel'&&!isMatch(it)?'★ ':''}${t}</span><span class="s">${esc(isMatch(it)?title(it):it.tipo)}</span><span class="h">${it.desde}–${it.hasta}${it.cancha!=='E'?' · ½ '+it.cancha:''}</span>`;
  b.setAttribute('aria-label',`${a.corto}: ${lbl(it)}, ${title(it)}, ${it.estadio}, de ${it.desde} a ${it.hasta}${bad?', superpuesto':''}`);
  b.onclick=e=>{e.stopPropagation();openDetail(it.id)};return b;
}

/* ---------- vista semana ---------- */
function renderWeek(v,H){
  H=H||32;const mon=U.mondayOf(U.fromIso(S.day)),today=U.iso(new Date()),est=S.stadium;
  const c=document.createElement('section');c.className='card';
  const tot=Act.items.filter(x=>x.estadio===est&&x.fecha>=U.iso(mon)&&x.fecha<=U.iso(U.addDays(mon,6))).length;
  c.innerHTML=`<div class="chead"><div><h2>${est}</h2><p>${U.plural(tot,'actividad','actividades')} en la semana</p></div></div>`;
  const wk=document.createElement('div');wk.className='wk';let hd='<div class="wkhead"><div></div>';
  const espW=k=>window.Dias?Dias.of(k,est):[];
  for(let i=0;i<7;i++){const d=U.addDays(mon,i),k=U.iso(d),bad=conflicts(x=>x.fecha===k&&x.estadio===est).length>0,sp=espW(k);
    hd+=`<button data-d="${k}" class="${k===today?'is-today':''}${bad?' hasbad':''}${sp.length?' esp-'+sp[0].tipo:''}" ${sp.length?`title="${esc(sp.map(Dias.label).join(' / '))}"`:''} aria-label="Ver ${U.DIAS_L[d.getDay()]} ${d.getDate()}${sp.length?', '+esc(Dias.label(sp[0])):''}"><span class="dw">${U.DIAS[d.getDay()]}</span><span class="dn">${d.getDate()}</span></button>`}
  wk.innerHTML=hd+'</div>';
  const body=document.createElement('div');body.className='wkbody';body.style.setProperty('--hh',H+'px');body.innerHTML=hoursCol(H);
  for(let i=0;i<7;i++){const k=U.iso(U.addDays(mon,i)),sp=espW(k);const col=document.createElement('div');col.className='wkcol'+(sp.length?' esp-'+sp[0].tipo:'');
    if(sp.length) col.insertAdjacentHTML('beforeend',`<span class="esplbl">${esc(sp[0].motivo)}</span>`);col.style.height=((HORA_FIN-HORA_INI)*H)+'px';slots(col,H,est,k);
    const its=Act.items.filter(x=>x.fecha===k&&x.estadio===est),pos=layoutColumn(its);its.forEach(it=>col.appendChild(evBtn(it,pos.get(it.id),H,true)));body.appendChild(col)}
  wk.appendChild(body);c.appendChild(wk);v.appendChild(c);
  wk.querySelectorAll('.wkhead button').forEach(b=>b.onclick=()=>{S.day=b.dataset.d;S.view='dia';render()});
  // la semana entra completa en la pantalla: alto de cada hora según el espacio disponible
  if(!renderWeek._fit){
    const top=body.getBoundingClientRect().top;
    const H2=Math.max(20,Math.min(60,Math.floor((window.innerHeight-top-16)/(HORA_FIN-HORA_INI))));
    if(Math.abs(H2-H)>1){renderWeek._fit=true;v.innerHTML='';renderWeek(v,H2);renderWeek._fit=false;}
  }
}
window.addEventListener('resize',()=>{if(S.view==='semana'){clearTimeout(renderWeek._t);renderWeek._t=setTimeout(()=>render(),200)}});

/* ---------- vista mes ---------- */
function renderMonth(v){
  const d0=U.fromIso(S.day),first=new Date(d0.getFullYear(),d0.getMonth(),1),start=U.mondayOf(first),today=U.iso(new Date()),last=new Date(d0.getFullYear(),d0.getMonth()+1,0);
  const weeks=Math.ceil((Math.round((last-start)/864e5)+1)/7);const[r0,r1]=range();
  const c=document.createElement('section');c.className='card';
  c.innerHTML=`<div class="chead"><div><h2>${S.stadium==='Ambos'?todosTxt():S.stadium}</h2><p>${U.plural(Act.items.filter(x=>inSt(x)&&x.fecha>=r0&&x.fecha<=r1).length,'actividad','actividades')} en el mes</p></div></div>`;
  const mo=document.createElement('div');mo.className='mo';mo.innerHTML='<div class="mohead">'+['lun','mar','mié','jue','vie','sáb','dom'].map(x=>`<div>${x}</div>`).join('')+'</div>';
  const grid=document.createElement('div');grid.className='mogrid';
  for(let i=0;i<weeks*7;i++){const d=U.addDays(start,i),k=U.iso(d);
    const its=Act.items.filter(x=>x.fecha===k&&inSt(x)).sort((a,b)=>U.toMin(a.desde)-U.toMin(b.desde)),bad=conflicts(x=>x.fecha===k&&inSt(x)).length>0;
    const b=document.createElement('button');b.className='mcell'+(d.getMonth()!==d0.getMonth()?' out':'')+(k===today?' is-today':'');
    b.setAttribute('aria-label',`${U.DIAS_L[d.getDay()]} ${d.getDate()}: ${U.plural(its.length,'actividad','actividades')}${bad?', con superposiciones':''}`);
    const sp=window.Dias?Dias.of(k,S.stadium):[];
    if(sp.length){b.classList.add('esp-'+sp[0].tipo);b.title=sp.map(Dias.label).join(' / ');}
    let h=`<span class="n"><span>${d.getDate()}</span>${sp.length?`<em class="dl">${esc(sp[0].tipo==='feriado'?'Feriado':'Bloqueado')}</em>`:''}${bad?'<i class="bd"></i>':''}</span>`;
    its.slice(0,6).forEach(it=>{h+=`<span class="chip ${C.AREAS[it.area].cls}${clashesOf(it).length?' clash':''}"><b>${it.desde}</b> ${S.stadium==='Ambos'?C.ABBR[it.estadio]+' · ':''}${esc(isMatch(it)?it.categoria+' '+title(it):it.nombre)}</span>`});
    if(its.length>6)h+=`<span class="more">+${its.length-6} más</span>`;b.dataset.n=its.length;
    h+=`<span class="bars">${its.slice(0,4).map(it=>`<i style="background:${clashesOf(it).length?'var(--bad)':C.AREAS[it.area].color}"></i>`).join('')}</span>`;
    b.innerHTML=h;b.onclick=()=>openDayList(k);grid.appendChild(b)}
  mo.appendChild(grid);c.appendChild(mo);v.appendChild(c);
  fitMonth();
}
// el mes entra completo en la pantalla: alto de fila según el espacio disponible
function fitMonth(){
  const g=document.querySelector('.mogrid');if(!g)return;
  const rows=Math.round(g.children.length/7),top=g.getBoundingClientRect().top+window.scrollY;
  const avail=window.innerHeight-(top-window.scrollY)-14;
  const small=window.innerWidth<=700;let rowH=Math.max(small?48:58,Math.floor((avail-(rows-1)*4)/rows));
  if(small) rowH=Math.min(rowH,64);
  const fitAll=Math.floor((rowH-28)/23),fitMore=Math.max(1,Math.floor((rowH-28-16)/23));
  g.style.gridAutoRows=rowH+'px';
  [...g.children].forEach(cell=>{const chips=[...cell.querySelectorAll('.chip')],more=cell.querySelector('.more'),total=+(cell.dataset.n||0),maxChips=total<=fitAll?fitAll:fitMore;
    chips.forEach((ch,i)=>ch.style.display=i<maxChips?'':'none');
    const hidden=total-Math.min(maxChips,chips.length);
    if(hidden>0){ if(more){more.textContent='+'+hidden+' más';more.style.display=''} else cell.insertAdjacentHTML('beforeend',`<span class="more">+${hidden} más</span>`) } else if(more) more.style.display='none';});
}
window.addEventListener('resize',()=>{clearTimeout(fitMonth._t);fitMonth._t=setTimeout(fitMonth,150)});
function openDayList(k){
  const its=Act.items.filter(x=>x.fecha===k&&inSt(x)).sort((a,b)=>(a.estadio+a.desde).localeCompare(b.estadio+b.desde));
  App.openSheet(`<h2 id="sheetTitle">${U.cap(U.fmtDiaC(k))}</h2><p class="sub3">${S.stadium==='Ambos'?todosTxt():S.stadium} · ${U.plural(its.length,'actividad','actividades')}</p>
   <div class="daygroup" style="padding:0">${its.length?its.map(i=>fxRow(i,{est:S.stadium==='Ambos'})).join(''):'<p class="empty">Día libre.</p>'}</div>
   <div class="actions" style="margin-top:14px"><button class="btn" id="goDay">Ver el día</button><button class="btn primary" id="addHere">Cargar en este día</button></div>`);
  bindFx($('#sheet'));$('#goDay').onclick=()=>{S.day=k;S.view='dia';App.closeSheet();render()};
  $('#addHere').onclick=()=>openForm({fecha:k,estadio:S.stadium==='Ambos'?E1():S.stadium});
}

/* ---------- panel de superposiciones ---------- */
function renderSide(){
  const[r0,r1]=range(),cs=conflicts(x=>x.fecha>=r0&&x.fecha<=r1&&inSt(x)),scope=S.view==='dia'?'este día':S.view==='semana'?'esta semana':'este mes';
  $('#alert').innerHTML=cs.length?`<div class="alert"><span><b>${U.plural(cs.length,'superposición','superposiciones')}</b> ${scope}</span><button id="seeC">Ver</button></div>`:'';
  if(cs.length)$('#seeC').onclick=()=>$('#side').scrollIntoView({behavior:'smooth',block:'start'});
  let h=`<h3>Superposiciones <span class="count${cs.length?'':' ok'}">${cs.length}</span></h3><p class="sub2">${U.cap(scope)} · ${S.stadium==='Ambos'?(C.ESTADIOS.length>2?'todos los estadios':'los dos estadios'):S.stadium}</p>`;
  if(!cs.length)h+='<p class="empty">No hay superposiciones. Todo en orden.</p>';
  cs.forEach(([a,b])=>{const mine=[a,b].find(x=>x.area===user()),other=mine?(mine===a?b:a):null;
    h+=`<div class="cf"><div class="when">${esc(a.estadio)} · ${U.cap(U.fmtDiaC(a.fecha))}</div>${fxRow(a)}${fxRow(b)}`;
    if(other&&other.area!==user())h+=waBtn(other.area,mine,other);else if(!mine)h+='<p class="empty" style="font-size:13px">No involucra a tu área.</p>';h+='</div>'});
  $('#side').innerHTML=h;bindFx($('#side'));
}
function render(){U.store.set('amhsc-view',S.view);renderChrome();const v=$('#view');v.innerHTML='';
  v.className='view-'+S.view;
  if(S.view==='dia')renderDay(v);else if(S.view==='semana')renderWeek(v);else renderMonth(v);renderSide()}

/* ---------- detalle ---------- */
function openDetail(id){
  const it=Act.items.find(x=>x.id===id);if(!it)return;const a=C.AREAS[it.area],own=it.area===user(),cl=clashesOf(it);
  let h=`<span class="tag ${a.cls}">${a.cls==='sel'?'★ ':''}${esc(a.nombre)}</span>`;
  h+=isMatch(it)?`<div class="bigfx"><div class="row"><div>${Clubes.crest(it.local,56,68)}<div class="nm">${esc(Clubes.get(it.local).nombre+(it.localEq?' '+it.localEq:''))}</div></div><div class="tm">${it.desde}</div><div>${Clubes.crest(it.visitante,56,68)}<div class="nm">${esc(Clubes.get(it.visitante).nombre+(it.visitanteEq?' '+it.visitanteEq:''))}</div></div></div></div><h2 id="sheetTitle" style="font-size:22px;margin-top:12px">${esc(lbl(it))}</h2>`
    :`<h2 id="sheetTitle" style="margin-top:10px">${esc(it.nombre)}</h2><p class="sub3">${esc(it.tipo)}${it.categoria?' · '+esc(it.categoria):''}</p>`;
  h+=`<dl class="dl"><dt>Cuándo</dt><dd>${U.cap(U.fmtDia(it.fecha))}, ${it.desde} a ${it.hasta}</dd><dt>Dónde</dt><dd>${esc(it.estadio)} · ${{E:'Cancha entera',A:'Media cancha A',B:'Media cancha B'}[it.cancha]}</dd>
  ${it.nro?`<dt>Fixture</dt><dd>Partido ${esc(it.nro)}${it.fechaNro?' · Fecha '+esc(it.fechaNro):''}${it.zona?' · Zona '+esc(it.zona):''}</dd>`:''}
  ${it.arbitros?`<dt>Árbitros</dt><dd>${esc(it.arbitros)}</dd>`:''}
  <dt>Observaciones</dt><dd>${it.obs?esc(it.obs):'<span style="color:var(--faint)">Sin observaciones</span>'}</dd>
  <dt>Cargado</dt><dd>${U.fmtStamp(it.creado)} por ${esc(a.corto)}${it.origen==='fixture'?' (desde el Excel del fixture)':''}${it.editado?'<br><span style="color:var(--faint)">Editado '+U.fmtStamp(it.editado)+'</span>':''}</dd>${it.serie?'<dt>Repetición</dt><dd>Se repite cada semana</dd>':''}</dl>`;
  if(cl.length){h+='<div class="warnbox on"><b>Se superpone con:</b>';cl.forEach(o=>{h+=`<div style="margin-top:6px">${esc(C.AREAS[o.area].corto)} · ${esc(lbl(o))} ${esc(title(o))} · ${o.desde}–${o.hasta}</div>${own&&o.area!==user()?waBtn(o.area,it,o):''}`});h+='</div>'}
  if(!own)h+=`<div class="lock">Esta actividad es de ${esc(a.corto)}. Solo esa área puede editarla o borrarla.</div>`;
  h+=`<div class="actions">${own?'<button class="btn danger" id="delBtn">Eliminar</button><button class="btn" id="editBtn">Editar</button>':''}<button class="btn primary" id="closeBtn">Cerrar</button></div>`;
  App.openSheet(h);$('#closeBtn').onclick=()=>App.closeSheet();
  if(own){$('#editBtn').onclick=()=>openForm(it);
    $('#delBtn').onclick=()=>{const box=$('#sheet .actions');box.innerHTML=`<span style="margin-right:auto;align-self:center;font-size:14.5px">¿Eliminar ${it.serie?'esta fecha o toda la serie':'esta actividad'}?</span><button class="btn" id="noDel">Cancelar</button>${it.serie?'<button class="btn danger" id="allDel">Toda la serie</button>':''}<button class="btn danger" id="yesDel">${it.serie?'Solo esta':'Eliminar'}</button>`;
      $('#noDel').onclick=()=>openDetail(id);$('#yesDel').onclick=()=>{Act.remove(id);App.closeSheet();render();App.toast('Actividad eliminada')};
      if(it.serie)$('#allDel').onclick=()=>{const ids=Act.items.filter(x=>x.serie===it.serie&&x.fecha>=it.fecha).map(x=>x.id);Act.remove(ids);App.closeSheet();render();App.toast(`${ids.length} actividades eliminadas`)}}}
}

/* ---------- formulario de carga ---------- */
const chipGroup=(name,opts,val,labels)=>`<div class="chips" role="group" data-name="${name}">${opts.map(o=>`<button type="button" data-v="${o}" aria-pressed="${o===val}">${labels?labels[o]:o}</button>`).join('')}</div>`;
const clubOptions=sel=>`<option value="">Elegir club…</option>`+[...Clubes.list].sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(c=>`<option value="${c.id}"${c.id===sel?' selected':''}>${esc(c.nombre)}</option>`).join('');
const catOptions=(sel,area)=>`<option value="">Elegir…</option>`+(area==='sel'?C.CAT_SEL:C.CAT_CLUB).map(c=>`<option${c===sel?' selected':''}>${c}</option>`).join('');

function openForm(pre){
  const editing=pre&&pre.id,u=user();
  const defTipo=u==='torneo'?'Bloque':u==='sel'?'Entrenamiento':'Evento';
  const v=Object.assign({estadio:S.stadium==='Ambos'?E1():S.stadium,fecha:S.day,desde:'09:00',hasta:'10:30',cancha:'E',tipo:editing?pre.tipo:defTipo,categoria:'',rama:'Damas',nombre:'',obs:'',local:u==='sel'?'sel':'',visitante:''},pre||{});
  if(!editing&&pre&&pre.desde&&!pre.tipo)v.tipo=defTipo;
  const a=C.AREAS[u],tipos=editing?[v.tipo]:['Bloque','Partido','Entrenamiento','Evento'];
  App.openSheet(`<h2 id="sheetTitle">${editing?'Editar':'Cargar'}</h2><p class="sub3">Se guarda a nombre de <b style="color:${a.color}">${esc(a.nombre)}</b></p>
  <form id="form" novalidate>
    <div class="f"><span class="lbl">Qué vas a cargar</span>${chipGroup('tipo',tipos,v.tipo,{Bloque:'Bloque de partidos',Partido:'Partido',Entrenamiento:'Entrenamiento',Evento:'Evento / bloqueo'})}</div>
    <div class="f"><span class="lbl">Estadio</span>${chipGroup('estadio',C.ESTADIOS,v.estadio)}</div>
    <div class="pair"><div class="f"><label for="fFecha">Fecha</label><input type="date" id="fFecha" value="${v.fecha}"></div><div class="f"><span class="lbl">Cancha</span>${chipGroup('cancha',['E','A','B'],v.cancha,{E:'Entera',A:'½ A',B:'½ B'})}</div></div>
    <div id="dyn"></div>
    <div class="f"><label for="fObs">Observaciones</label><textarea id="fObs" placeholder="Pedido de Comisión Directiva">${esc(v.obs)}</textarea></div>
    <div id="espBox"></div><div class="warnbox" id="clashBox"></div>
    <div class="actions"><button type="button" class="btn" id="cancelBtn">Cancelar</button><button type="submit" class="btn primary" id="saveBtn">Guardar</button></div>
  </form>`);
  const form=$('#form'),ch=n=>form.querySelector(`.chips[data-name="${n}"] [aria-pressed="true"]`).dataset.v;
  let rows=[{local:'',visitante:'',c1:'Primera',c2:'Segunda'}],times=null,hastaTouched=!!editing;
  function dyn(){
    const t=ch('tipo'),d=$('#dyn');
    if(t==='Bloque'){
      d.innerHTML=`<div class="f"><span class="lbl">Rama</span>${chipGroup('rama',C.RAMAS,v.rama)}</div>
        <div class="trio"><div class="f"><label for="bDesde">Desde</label><input type="time" id="bDesde" value="${v.desde}"></div><div class="f"><label for="bHasta">Hasta</label><input type="time" id="bHasta" value="${U.toMin(v.hasta)-U.toMin(v.desde)>90?v.hasta:'20:00'}"></div><div class="f"><label for="bDur">Min. por partido</label><input type="number" id="bDur" min="30" max="240" step="5" value="75"></div></div>
        <div id="rows"></div><button type="button" class="addrow" id="addRow">+ Agregar cruce</button>
        <div class="f"><span class="lbl">Horarios (podés cambiar cualquiera)</span><div id="bprev"></div></div>`;
      d.querySelector('.chips[data-name="rama"]').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;d.querySelectorAll('.chips[data-name="rama"] button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
      drawRows();['bDesde','bDur'].forEach(id=>$('#'+id).addEventListener('input',()=>{times=null;drawPrev()}));$('#bHasta').addEventListener('input',drawPrev);
      $('#addRow').onclick=()=>{rows.push({local:'',visitante:'',c1:'Primera',c2:'Segunda'});times=null;drawRows()};
    }else if(t==='Partido'){
      d.innerHTML=`<div class="vsbox"><div class="pick"><span id="cL">${Clubes.crest(v.local||'?',52,64)}</span><select id="pL" aria-label="Local">${clubOptions(v.local)}</select></div><span class="vs">vs</span><div class="pick"><span id="cV">${Clubes.crest(v.visitante||'?',52,64)}</span><select id="pV" aria-label="Visitante">${clubOptions(v.visitante)}</select></div></div>
        <div class="err" id="eTeams" style="margin:-6px 0 12px">Elegí dos clubes distintos.</div>
        <div class="f"><span class="lbl">Rama</span>${chipGroup('rama',C.RAMAS,v.rama||'Damas')}</div>
        <div class="trio"><div class="f"><label for="fCat">Categoría</label><select id="fCat">${catOptions(v.categoria,u)}</select></div><div class="f"><label for="fDesde">Desde</label><input type="time" id="fDesde" value="${v.desde}"></div><div class="f"><label for="fHasta">Hasta</label><input type="time" id="fHasta" value="${v.hasta}"></div></div>
        <div class="err" id="eCat" style="margin:-6px 0 12px">Elegí la categoría.</div><div class="err" id="eHora" style="margin:-6px 0 12px">La hora de fin tiene que ser posterior a la de inicio.</div>`;
      d.querySelector('.chips[data-name="rama"]').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;d.querySelectorAll('.chips[data-name="rama"] button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
      $('#pL').onchange=()=>{$('#cL').innerHTML=Clubes.crest($('#pL').value||'?',52,64);$('#eTeams').classList.remove('on');check()};
      $('#pV').onchange=()=>{$('#cV').innerHTML=Clubes.crest($('#pV').value||'?',52,64);$('#eTeams').classList.remove('on');check()};
      $('#fCat').addEventListener('change',()=>{if(!hastaTouched&&$('#fCat').value)$('#fHasta').value=U.toHM(Math.min(U.toMin($('#fDesde').value)+dur($('#fCat').value),1439));check()});
      wireTimes();
    }else{
      d.innerHTML=`<div class="f"><label for="fNom">${t==='Evento'?'Nombre del evento o motivo del bloqueo':'Grupo que entrena'}</label><input id="fNom" value="${esc(v.nombre)}" placeholder="${t==='Evento'?'Presentación sponsor':'Selección Sub-16 Damas'}"><div class="err" id="eNom">Completá este dato.</div></div>
        <div class="trio"><div class="f"><label for="fCat">Categoría</label><select id="fCat">${t==='Evento'?'<option value="">Ninguna</option>'+[...C.CAT_SEL,...C.CAT_CLUB].map(c=>`<option${c===v.categoria?' selected':''}>${c}</option>`).join(''):catOptions(v.categoria,u)}</select></div><div class="f"><label for="fDesde">Desde</label><input type="time" id="fDesde" value="${v.desde}"></div><div class="f"><label for="fHasta">Hasta</label><input type="time" id="fHasta" value="${v.hasta}"></div></div>
        <div class="err" id="eHora" style="margin:-6px 0 12px">La hora de fin tiene que ser posterior a la de inicio.</div>
        ${editing?'':`<div class="f"><label for="fRep">Repetir cada semana hasta (opcional)</label><input type="date" id="fRep"></div>`}`;
      $('#fNom').addEventListener('input',()=>$('#eNom').classList.remove('on'));if(!editing)$('#fRep').addEventListener('change',check);wireTimes();
    }
    $('#saveBtn').textContent=editing?'Guardar cambios':t==='Bloque'?'Guardar bloque':'Guardar';check();
  }
  function wireTimes(){
    $('#fDesde').addEventListener('input',()=>{if(!hastaTouched&&$('#fDesde').value){const c=$('#fCat')&&$('#fCat').value;$('#fHasta').value=U.toHM(Math.min(U.toMin($('#fDesde').value)+(ch('tipo')==='Partido'?dur(c):60),1439))}$('#eHora').classList.remove('on');check()});
    $('#fHasta').addEventListener('input',()=>{hastaTouched=true;$('#eHora').classList.remove('on');check()});
    const e=$('#eCat');if(e)$('#fCat').addEventListener('change',()=>e.classList.remove('on'));
  }
  function drawRows(){
    $('#rows').innerHTML=rows.map((r,i)=>`<div class="blk" data-i="${i}"><div class="top"><b>Cruce ${i+1}</b>${rows.length>1?`<button type="button" class="x" aria-label="Quitar cruce ${i+1}">×</button>`:''}</div>
      <div class="teams"><select class="mini" data-k="local" aria-label="Local">${clubOptions(r.local)}</select><span>vs</span><select class="mini" data-k="visitante" aria-label="Visitante">${clubOptions(r.visitante)}</select></div>
      <div class="pair"><select class="mini" data-k="c1" aria-label="Primera categoría">${catOptions(r.c1,'torneo')}</select><select class="mini" data-k="c2" aria-label="Segunda categoría">${catOptions(r.c2,'torneo')}</select></div></div>`).join('');
    $('#rows').querySelectorAll('.blk').forEach(b=>{const i=+b.dataset.i;b.querySelectorAll('select').forEach(s=>s.onchange=()=>{rows[i][s.dataset.k]=s.value;drawPrev()});const x=b.querySelector('.x');if(x)x.onclick=()=>{rows.splice(i,1);times=null;drawRows()}});
    drawPrev();
  }
  function blockMatches(){
    const du=Math.max(15,+$('#bDur').value||75);let t=U.toMin($('#bDesde').value||'09:00');const out=[];
    rows.forEach(r=>[r.c1,r.c2].filter(Boolean).forEach(c=>{out.push({local:r.local,visitante:r.visitante,categoria:c,desde:t,hasta:t+du});t+=du}));
    if(times&&times.length===out.length)out.forEach((m,i)=>{m.desde=times[i];m.hasta=times[i]+du});return out;
  }
  function drawPrev(){
    const ms=blockMatches(),hasta=U.toMin($('#bHasta').value||'23:59'),p=$('#bprev');
    p.innerHTML=ms.map((m,i)=>`<div class="prow"><input type="time" class="mini" data-i="${i}" value="${U.toHM(Math.min(m.desde,1439))}" aria-label="Inicio partido ${i+1}"><span>${Clubes.crest(m.local||'?',18)} ${esc(m.local?Clubes.get(m.local).corto:'Local')} vs ${esc(m.visitante?Clubes.get(m.visitante).corto:'Visitante')} ${Clubes.crest(m.visitante||'?',18)} · <b>${esc(m.categoria)}</b>${m.hasta>hasta?' <span class="tag bad">pasa del horario</span>':''}</span></div>`).join('')||'<p class="empty">Agregá al menos un cruce.</p>';
    p.querySelectorAll('input').forEach(inp=>inp.addEventListener('change',()=>{const cur=blockMatches().map(m=>m.desde);cur[+inp.dataset.i]=U.toMin(inp.value);times=cur;drawPrev()}));check();
  }
  function collect(){
    const t=ch('tipo'),common={area:u,estadio:ch('estadio'),cancha:ch('cancha'),fecha:$('#fFecha').value,obs:$('#fObs').value.trim()};
    if(t==='Bloque'){const rama=ch('rama');return blockMatches().map(m=>Object.assign({},common,{tipo:'Partido',rama,local:m.local,visitante:m.visitante,categoria:m.categoria,desde:U.toHM(m.desde),hasta:U.toHM(Math.min(m.hasta,1440))}))}
    const x=Object.assign({},editing?pre:{},common,{tipo:t,desde:$('#fDesde').value,hasta:$('#fHasta').value,categoria:$('#fCat').value});
    if(t==='Partido'){x.local=$('#pL').value;x.visitante=$('#pV').value;x.rama=ch('rama');delete x.nombre}else{x.nombre=$('#fNom').value.trim();delete x.local;delete x.visitante}
    const rep=!editing&&$('#fRep')&&$('#fRep').value;if(!rep)return[x];
    const out=[];let d=U.fromIso(x.fecha);const end=U.fromIso(rep);while(d<=end&&out.length<80){out.push(Object.assign({},x,{fecha:U.iso(d)}));d=U.addDays(d,7)}return out;
  }
  function check(){
    const box=$('#clashBox');let list;try{list=collect()}catch(e){return}
    const cl=[];list.forEach(x=>{if(!x.fecha||!x.desde||!x.hasta||U.toMin(x.hasta)<=U.toMin(x.desde))return;Act.items.forEach(o=>{if(clash(Object.assign({},x,{id:x.id||'_n'}),o))cl.push(o)})});
    const esp=[];if(window.Dias)list.forEach(x=>Dias.of(x.fecha,x.estadio).forEach(d=>{if(!esp.includes(d))esp.push(d)}));
    const espHtml=esp.length?`<div class="dflags" style="margin-bottom:10px">${esp.slice(0,3).map(d=>`<div class="dflag ${d.tipo}">${U.cap(U.fmtDiaC(d.fecha))} · ${esc(Dias.label(d))}</div>`).join('')}</div>`:'';
    $('#espBox').innerHTML=espHtml;
    if(cl.length){box.innerHTML=`<b>Se va a superponer con ${U.plural(cl.length,'actividad','actividades')}:</b>`+cl.slice(0,4).map(o=>`<div style="margin-top:4px">${U.cap(U.fmtDiaC(o.fecha))} · ${esc(C.AREAS[o.area].corto)} · ${esc(lbl(o))} ${esc(title(o))} · ${o.desde}–${o.hasta}</div>`).join('')+(cl.length>4?`<div style="margin-top:4px">y ${cl.length-4} más</div>`:'')+'<div style="margin-top:6px">Podés guardar igual: queda marcado y podés avisar por WhatsApp.</div>';box.classList.add('on')}else box.classList.remove('on');
  }
  form.querySelectorAll(':scope > .f > .chips').forEach(g=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));if(g.dataset.name==='tipo'){hastaTouched=false;dyn()}else check()}));
  form.querySelectorAll('.pair .chips').forEach(g=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));check()}));
  $('#fFecha').addEventListener('change',check);$('#cancelBtn').onclick=()=>App.closeSheet();dyn();
  form.addEventListener('submit',e=>{e.preventDefault();const t=ch('tipo');let ok=true;
    if(t==='Bloque'){const bad=rows.findIndex(r=>!r.local||!r.visitante||r.local===r.visitante);if(bad>-1){App.toast(`Revisá el cruce ${bad+1}: elegí dos clubes distintos`);return}}
    else{
      if(!$('#fDesde').value||!$('#fHasta').value||U.toMin($('#fHasta').value)<=U.toMin($('#fDesde').value)){$('#eHora').classList.add('on');ok=false}
      if(t==='Partido'){if(!$('#pL').value||!$('#pV').value||$('#pL').value===$('#pV').value){$('#eTeams').classList.add('on');ok=false}if(!$('#fCat').value){$('#eCat').classList.add('on');ok=false}}
      else if(!$('#fNom').value.trim()){$('#eNom').classList.add('on');ok=false}
    }
    if(!$('#fFecha').value){App.toast('Elegí la fecha');return}if(!ok)return;
    let saved=collect();
    if(editing){saved[0].editado=Date.now();Act.update(saved[0])}
    else{const serie=saved.length>1&&t!=='Bloque'?U.uid():undefined;saved=saved.map(x=>Object.assign(x,{id:newId(),creado:Date.now(),serie}));Act.add(saved)}
    App.closeSheet();S.day=saved[0].fecha;if(S.stadium!=='Ambos')S.stadium=saved[0].estadio;render();
    notifyClashes(saved,editing?'Cambios guardados':saved.length>1?`${saved.length} ${t==='Bloque'?'partidos':'actividades'} guardados`:'Guardado');
  });
}
function notifyClashes(saved,msg){
  const cl=[],seen=new Set();saved.forEach(s=>clashesOf(s).forEach(o=>{const k=[s.id,o.id].sort().join();if(!seen.has(k)){seen.add(k);cl.push([s,o])}}));const o=cl.find(([s,o])=>o.area!==user());
  if(cl.length)App.toast(`${msg} · ${U.plural(cl.length,'superposición','superposiciones')}`,o?waBtn(o[1].area,o[0],o[1]):'');else App.toast(msg);
}

/* ---------- clubes y escudos ---------- */
function openClubs(){
  App.openSheet(`<h2 id="sheetTitle">Clubes y escudos</h2><p class="sub3">Los escudos con iniciales son provisorios. Subí la imagen del escudo real de cada club (PNG con fondo transparente queda mejor).</p>
  <div class="clubs">${[...Clubes.list].sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(c=>`<div class="c">${Clubes.crest(c.id,34,42)}<div><b>${esc(c.nombre)}</b><small>${c.img?'Escudo cargado':'Escudo provisorio'}</small></div>${c.id==='sel'?'':`<label class="up">Subir escudo<input type="file" accept="image/*" data-id="${c.id}"></label>`}</div>`).join('')}</div>
  <div class="actions" style="margin-top:14px"><button class="btn primary" id="closeBtn">Listo</button></div>`);
  $('#closeBtn').onclick=()=>{App.closeSheet();render()};
  $('#sheet').querySelectorAll('input[type=file]').forEach(inp=>inp.onchange=()=>{const f=inp.files[0];if(!f)return;const img=new Image(),r=new FileReader();
    r.onload=()=>{img.onload=()=>{const k=Math.min(1,160/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);cv.toBlob(async blob=>{try{await Clubes.setImg(inp.dataset.id,blob,cv.toDataURL('image/png'));App.toast('Escudo actualizado');openClubs()}catch(e){App.toast('No se pudo subir: '+App.errMsg(e))}},'image/png')};img.src=r.result};r.readAsDataURL(f)});
}

/* ---------- registro del módulo ---------- */
const Estadios={
  id:'estadios', nombre:'Estadios', listo:true,
  // API para otros módulos (importador, y a futuro Seleccionados/Convocatorias)
  Act, newId, clash, clashesOf, conflicts, lbl, title, dur, render:()=>render(), notifyClashes, S,
  menu:[{label:'Feriados y días bloqueados',run:()=>window.Dias.open()},{label:'Clubes y escudos',run:openClubs},{label:'Importar fixture (Excel)',run:()=>App.user==='torneo'?window.FixtureImport.open():App.toast('El fixture lo importa Programación deportiva.')}],
  mount(root,app){
    app.setHero('Estadios','');
    root.innerHTML=TEMPLATE;
    $('#prevB').onclick=()=>shift(-1);$('#nextB').onclick=()=>shift(1);
    $('#todayBtn').onclick=()=>{S.day=U.iso(new Date());render()};
    $('#addBtn').onclick=()=>openForm();
    $('#impBtn').onclick=()=>window.FixtureImport.open();
    $('#view').innerHTML='<p class="empty" style="text-align:center;padding:30px 0">Cargando agenda…</p>';
    $('#chgBtn').onclick=()=>window.Cambios.open();
    $('#xlsBtn').onclick=()=>window.Exportar.exportar();
    Promise.all([Act.load(),window.Dias.load()]).then(()=>{ if(App.current===Estadios) render(); window.Cambios.load(); });
    window.Dias.listen(()=>{ if(App.current===Estadios) render(); });
    Act.listen(()=>{ window.Cambios.load(); if(App.current===Estadios&&!$('#scrim').classList.contains('open')) render(); });
  },
  unmount(){ if(Act.unsub){ Act.unsub(); Act.unsub=null; } },
  refresh(){ render(); }
};
function shift(n){const d=U.fromIso(S.day);if(S.view==='dia')S.day=U.iso(U.addDays(d,n));else if(S.view==='semana')S.day=U.iso(U.addDays(d,7*n));else S.day=U.iso(new Date(d.getFullYear(),d.getMonth()+n,1));render()}
window.Estadios=Estadios;
App.register(Estadios);
})();
