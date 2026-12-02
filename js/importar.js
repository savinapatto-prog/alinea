/* =====================================================================
   Importar el Excel semanal del fixture
   Toma solo los partidos que se juegan en los estadios de la asociación
   (columna "Cancha", ver CONFIG.CANCHAS_FIXTURE) y los carga en Estadios.
   ===================================================================== */
(function(){
'use strict';
const App=window.Alinea, C=App.CONFIG, U=App.U, Clubes=App.Clubes, $=U.$, esc=U.esc;
const CAT={PRIMERA:'Primera',SEGUNDA:'Segunda',TERCERA:'Tercera',CUARTA:'Cuarta',QUINTA:'Quinta',SEXTA:'Sexta',SEPTIMA:'Séptima',OCTAVA:'Octava',NOVENA:'Novena',DECIMA:'Décima',INTERMEDIA:'Intermedia'};
const COLS={'PARTIDO NRO':'nro','FECHA NRO':'fechaNro','DIA':'dia','FECHA':'fecha','HORA':'hora','RAMA':'rama','DIVISION':'division','ZONA':'zona','CANCHA':'cancha','LOCAL':'local','VISITANTE':'visitante','ARBITRO':'arbitro'};

function estadioDe(cancha){
  const k=U.norm(cancha);
  for(const [est,alias] of Object.entries(C.CANCHAS_FIXTURE)) if(alias.some(a=>k===U.norm(a)||k.includes(U.norm(a)))) return est;
  return null;
}
function parse(rows){
  let torneo='', section='', map=null;
  const res={torneo:'',partidos:[],otras:0,sinFecha:0,total:0};
  rows.forEach((r,i)=>{
    if(!r) return;
    const cells=r.map(x=>x==null?'':x);
    const strs=cells.filter(x=>typeof x==='string'&&x.trim());
    if(!torneo&&strs.length===1&&/TORNEO|APERTURA|CLAUSURA/i.test(strs[0])){ torneo=strs[0].replace(/\s{2,}/g,' · ').trim(); res.torneo=torneo; return; }
    if(cells.some(x=>U.norm(x)==='PARTIDO NRO')){ map={}; cells.forEach((x,j)=>{ const k=COLS[U.norm(x)]; if(!k) return; if(k==='arbitro'){ (map.arbitros=map.arbitros||[]).push(j); } else map[k]=j; }); return; }
    if(strs.length===1&&cells.filter(x=>x!=='').length===1){ section=strs[0].trim(); return; }
    if(!map) return;
    const nro=cells[map.nro]; if(typeof nro!=='number') return;
    res.total++;
    const est=estadioDe(cells[map.cancha]); if(!est){ res.otras++; return; }
    const f=cells[map.fecha], h=cells[map.hora];
    if(typeof f!=='number'||typeof h!=='number'){ res.sinFecha++; return; }
    const desde=window.XLSX_LITE.toTime(h), cat=CAT[U.norm(cells[map.division])]||U.cap(String(cells[map.division]||'').toLowerCase());
    let rama=String(cells[map.rama]||''); if(!/damas|caballeros/i.test(rama)) rama=/DAMAS/i.test(section)?'Damas':/CABALLEROS/i.test(section)?'Caballeros':rama;
    rama=U.cap(rama.toLowerCase());
    const L=Clubes.fromFixture(cells[map.local]), V=Clubes.fromFixture(cells[map.visitante]);
    const arb=(map.arbitros||[]).map(j=>cells[j]).filter(x=>typeof x==='string'&&x.trim()&&!/\([A-Z]\)$/.test(x.trim()));
    res.partidos.push({tipo:'Partido',area:'torneo',estadio:est,fecha:window.XLSX_LITE.toDate(f),desde,hasta:U.toHM(Math.min(U.toMin(desde)+window.Estadios.dur(cat),1440)),cancha:'E',
      local:L.id,localEq:L.equipo,visitante:V.id,visitanteEq:V.equipo,categoria:cat,rama,nro:String(nro),fechaNro:cells[map.fechaNro]!==''?String(cells[map.fechaNro]):'',zona:cells[map.zona]||'',
      arbitros:arb.join(' · '),obs:/REPRO/i.test(section)?'Reprogramado':'',origen:'fixture',torneo});
  });
  // dos partidos a la misma hora en el mismo estadio = media cancha cada uno
  const g={}; res.partidos.forEach(p=>{ const k=p.estadio+p.fecha+p.desde; (g[k]=g[k]||[]).push(p); });
  Object.values(g).forEach(l=>{ if(l.length===2){ l[0].cancha='A'; l[1].cancha='B'; } });
  res.partidos.sort((a,b)=>(a.fecha+a.desde+a.estadio).localeCompare(b.fecha+b.desde+b.estadio));
  return res;
}

let parsed=null;
function statusOf(p){
  const ex=window.Estadios.Act.items.find(x=>x.nro&&x.nro===p.nro);
  if(!ex) return {st:'new'};
  const same=['fecha','desde','estadio','local','visitante','cancha'].every(k=>ex[k]===p[k]);
  return {st:same?'same':'upd',ex};
}
function open(){
  if(App.current&&App.current.id!=='estadios'){ App.go('estadios'); setTimeout(open,50); return; }
  App.openSheet(`<h2 id="sheetTitle">Importar fixture</h2>
   <p class="sub3">Subí el Excel semanal del fixture. Se cargan solos los partidos que se juegan en ${C.ESTADIOS.join(' y ')}; el resto se ignora.</p>
   <label class="drop" id="drop"><b>Elegir archivo Excel</b>o arrastralo acá (.xlsx)<input type="file" id="fxFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
   <div id="impOut"></div>`);
  const drop=$('#drop'),inp=$('#fxFile');
  inp.onchange=()=>inp.files[0]&&read(inp.files[0]);
  drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('over')});
  drop.addEventListener('dragleave',()=>drop.classList.remove('over'));
  drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('over');const f=e.dataTransfer.files[0];if(f)read(f)});
}
async function read(file){
  const out=$('#impOut');out.innerHTML='<p class="empty">Leyendo el archivo…</p>';
  try{ parsed=parse(await window.XLSX_LITE.readFirstSheet(file)); }
  catch(err){ out.innerHTML=`<div class="warnbox on">No pude leer el archivo: ${esc(err.message)}. Revisá que sea el Excel del fixture (.xlsx).</div>`; return; }
  preview(file.name);
}
function preview(name){
  const out=$('#impOut'),P=parsed.partidos,E=window.Estadios;
  const sts=P.map(statusOf), nNew=sts.filter(s=>s.st==='new').length, nUpd=sts.filter(s=>s.st==='upd').length;
  let h=`<p class="sub3" style="margin:-4px 0 10px"><b>${esc(parsed.torneo||name)}</b></p>
   <div class="stats"><div class="stat"><b>${P.length}</b><span>partidos en nuestros estadios</span></div><div class="stat"><b>${nNew}</b><span>nuevos${nUpd?` · ${nUpd} con cambios`:''}</span></div>
   <div class="stat"><b>${parsed.otras}</b><span>en otras canchas (se ignoran)</span></div><div class="stat"><b>${parsed.sinFecha}</b><span>sin fecha u hora (a reprogramar)</span></div></div>`;
  if(!P.length) h+=`<div class="warnbox on">No encontré partidos en ${C.ESTADIOS.join(' ni ')} en este archivo.</div>`;
  let day='';
  P.forEach((p,i)=>p._tmp='imp'+i);
  P.forEach((p,i)=>{
    if(p.fecha!==day){ day=p.fecha; h+=`<div class="imp-day">${U.cap(U.fmtDia(p.fecha))}</div>`; }
    const s=sts[i];
    const others=[...E.Act.items.filter(x=>!(s.ex&&x.id===s.ex.id)),...P.filter(q=>q!==p).map(q=>Object.assign({},q,{id:q._tmp}))];
    const bad=others.some(o=>E.clash(Object.assign({},p,{id:p._tmp}),o));
    const tag=s.st==='new'?'<span class="tag new">Nuevo</span>':s.st==='upd'?`<span class="tag upd">Cambió (antes ${esc(s.ex.fecha.slice(8)+'/'+s.ex.fecha.slice(5,7)+' '+s.ex.desde)})</span>`:'<span class="tag same">Ya cargado</span>';
    h+=`<label class="imp-row"><input type="checkbox" data-i="${i}" ${s.st==='same'?'disabled':'checked'}><span class="tm">${p.desde}</span>
      <span class="who2">${Clubes.crest(p.local,18)} ${esc(Clubes.get(p.local).corto+(p.localEq?' '+p.localEq:''))} <span style="color:var(--faint)">vs</span> ${Clubes.crest(p.visitante,18)} ${esc(Clubes.get(p.visitante).corto+(p.visitanteEq?' '+p.visitanteEq:''))}</span>
      <span class="meta"><span class="tag torneo">${esc(p.categoria+' '+p.rama)}</span><span class="tag plain">${esc(p.estadio)}${p.cancha!=='E'?' · ½ '+p.cancha:''}</span>${tag}${bad?'<span class="tag bad">Superposición</span>':''}</span></label>`;
  });
  if(P.length) h+=`<div class="actions" style="margin-top:16px"><button class="btn" id="impCancel">Cancelar</button><button class="btn primary" id="impGo">Cargar partidos</button></div>`;
  out.innerHTML=h;
  const upd=()=>{ const n=out.querySelectorAll('input[type=checkbox]:checked').length; const b=$('#impGo'); if(b){ b.textContent=n?`Cargar ${U.plural(n,'partido','partidos')}`:'Nada para cargar'; b.disabled=!n; } };
  out.querySelectorAll('input[type=checkbox]').forEach(c=>c.onchange=upd); upd();
  if(P.length){ $('#impCancel').onclick=()=>App.closeSheet(); $('#impGo').onclick=apply; }
}
async function apply(){
  const E=window.Estadios, sel=[...$('#impOut').querySelectorAll('input[type=checkbox]:checked')].map(c=>parsed.partidos[+c.dataset.i]);
  const btn=$('#impGo'); btn.disabled=true; btn.textContent='Guardando…';
  try{ await Clubes.flush(); }catch(e){ App.toast('No pude guardar los clubes nuevos: '+App.errMsg(e)); btn.disabled=false; return; }
  const nuevos=[],cambiados=[];
  sel.forEach(p=>{ const q=Object.assign({},p); delete q._tmp; const s=statusOf(q);
    if(s.st==='upd') cambiados.push(Object.assign({},s.ex,q,{id:s.ex.id,creado:s.ex.creado,editado:Date.now()}));
    else if(s.st==='new') nuevos.push(Object.assign(q,{id:E.newId(),creado:Date.now()})); });
  App.closeSheet();
  if(nuevos.length) await E.Act.add(nuevos);
  for(const c of cambiados) await E.Act.update(c);
  const saved=[...nuevos,...cambiados];
  if(saved.length){ E.S.day=saved[0].fecha; E.S.view='semana'; E.S.stadium=saved[0].estadio; }
  E.render();
  E.notifyClashes(saved, [nuevos.length?U.plural(nuevos.length,'partido nuevo','partidos nuevos'):'', cambiados.length?U.plural(cambiados.length,'actualizado','actualizados'):''].filter(Boolean).join(' · ')||'Sin cambios');
}
window.FixtureImport={open,parse};
})();
