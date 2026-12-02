/* =====================================================================
   Feriados y días bloqueados (finales, eventos de todo el día…)
   Tabla: dias_especiales {fecha, tipo:'feriado'|'bloqueo', motivo, estadio|null (= todos), area}
   ===================================================================== */
(function(){
'use strict';
const App=window.Alinea, C=App.CONFIG, U=App.U, DB=App.DB, $=U.$, esc=U.esc;
const SEED=[['2026-12-08','Inmaculada Concepción de María'],['2026-12-25','Navidad'],['2027-01-01','Año Nuevo'],['2027-02-08','Carnaval'],['2027-02-09','Carnaval'],
  ['2027-03-24','Día de la Memoria por la Verdad y la Justicia'],['2027-03-25','Jueves Santo (no laborable)'],['2027-03-26','Viernes Santo'],['2027-04-02','Día del Veterano y de los Caídos en Malvinas'],
  ['2027-05-01','Día del Trabajador'],['2027-05-25','Revolución de Mayo'],['2027-06-20','Paso a la Inmortalidad del Gral. Belgrano'],['2027-06-21','Paso a la Inmortalidad del Gral. Güemes'],
  ['2027-07-09','Día de la Independencia'],['2027-08-16','Paso a la Inmortalidad del Gral. San Martín'],['2027-10-11','Día del Respeto a la Diversidad Cultural'],['2027-11-20','Día de la Soberanía Nacional'],
  ['2027-12-08','Inmaculada Concepción de María'],['2027-12-25','Navidad']];
const newId=()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():U.uid()+U.uid();

const Dias={
  items:[], unsub:null,
  async load(){
    DB.seed('dias_especiales', SEED.map(([fecha,motivo])=>({id:newId(),fecha,tipo:'feriado',motivo,estadio:null,area:null})));
    try{ this.items=(await DB.list('dias_especiales'))||[]; }catch(e){ this.items=[]; }
  },
  listen(fn){ if(this.unsub) this.unsub(); this.unsub=DB.subscribe('dias_especiales',async()=>{ await this.load(); fn(); }); },
  // días especiales que afectan a una fecha y estadio ('Ambos' = cualquiera)
  of(fecha, est){ return this.items.filter(d=>d.fecha===fecha && (!d.estadio || !est || est==='Ambos' || d.estadio===est)); },
  label(d){ return (d.tipo==='feriado'?'Feriado':'Bloqueado')+' · '+d.motivo+(d.estadio?' ('+d.estadio+')':''); },
  canDelete(d){ return !App.Net.online || (App.perfil&&App.perfil.es_admin) || d.area===App.user; },
  open(){
    const hoy=U.iso(U.addDays(new Date(),-7));
    const prox=this.items.filter(d=>d.fecha>=hoy).sort((a,b)=>a.fecha.localeCompare(b.fecha));
    App.openSheet(`<h2 id="sheetTitle">Feriados y días bloqueados</h2>
      <p class="sub3">Se marcan en el calendario. Si cargan algo en un día bloqueado, la app avisa.</p>
      <form id="diaF" novalidate class="blk">
        <div class="f"><span class="lbl">Tipo</span><div class="chips" data-name="tipo"><button type="button" data-v="bloqueo" aria-pressed="true">Día bloqueado</button><button type="button" data-v="feriado" aria-pressed="false">Feriado</button></div></div>
        <div class="pair"><div class="f"><label for="dDesde">Fecha</label><input type="date" id="dDesde" value="${window.Estadios?window.Estadios.S.day:U.iso(new Date())}"></div><div class="f"><label for="dHasta">Hasta (opcional)</label><input type="date" id="dHasta"></div></div>
        <div class="f"><label for="dMot">Motivo</label><input id="dMot" placeholder="Final Primera Damas"><div class="err" id="dErr">Escribí el motivo.</div></div>
        <div class="f"><span class="lbl">Estadio</span><div class="chips" data-name="est"><button type="button" data-v="" aria-pressed="true">Todos</button>${C.ESTADIOS.map(e=>`<button type="button" data-v="${esc(e)}" aria-pressed="false">${esc(e)}</button>`).join('')}</div></div>
        <div class="actions"><button class="btn primary" type="submit">Marcar</button></div>
      </form>
      <div class="dlist">${prox.length?prox.map(d=>`<div class="drow"><span class="dbadge ${d.tipo}">${d.tipo==='feriado'?'Feriado':'Bloqueado'}</span><div><b>${U.cap(U.fmtDiaC(d.fecha))}</b> · ${esc(d.motivo)}<small>${d.estadio?esc(d.estadio):'Todos los estadios'}</small></div>${this.canDelete(d)?`<button class="x" data-id="${d.id}" aria-label="Quitar ${esc(d.motivo)}">×</button>`:''}</div>`).join(''):'<p class="empty">No hay días marcados.</p>'}</div>
      <div class="actions" style="margin-top:14px"><button class="btn" id="dClose">Cerrar</button></div>`);
    const f=$('#diaF'), pick=n=>f.querySelector(`.chips[data-name="${n}"] [aria-pressed="true"]`).dataset.v;
    f.querySelectorAll('.chips').forEach(g=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))}));
    $('#dClose').onclick=()=>App.closeSheet();
    f.onsubmit=async e=>{ e.preventDefault();
      const mot=$('#dMot').value.trim(); if(!mot){ $('#dErr').classList.add('on'); return; }
      const d0=$('#dDesde').value, d1=$('#dHasta').value||d0; if(!d0) return;
      const rows=[]; for(let d=U.fromIso(d0); d<=U.fromIso(d1) && rows.length<60; d=U.addDays(d,1)) rows.push({id:newId(),fecha:U.iso(d),tipo:pick('tipo'),motivo:mot,estadio:pick('est')||null,area:App.user});
      try{ await DB.insert('dias_especiales',rows); this.items.push(...rows); App.toast(rows.length>1?`${rows.length} días marcados`:'Día marcado'); this.open(); window.Estadios&&window.Estadios.render(); }
      catch(err){ App.toast('No se guardó: '+App.errMsg(err)); } };
    $('#sheet').querySelectorAll('.drow .x').forEach(b=>b.onclick=async()=>{ try{ await DB.remove('dias_especiales',[b.dataset.id]); this.items=this.items.filter(d=>d.id!==b.dataset.id); this.open(); window.Estadios&&window.Estadios.render(); }catch(err){ App.toast('No se pudo quitar: '+App.errMsg(err)); } });
  }
};
window.Dias=Dias;
})();
