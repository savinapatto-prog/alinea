/* =====================================================================
   Últimos cambios: quién cargó, cambió o borró qué y cuándo.
   En línea lo registra la base sola (tabla cambios). En modo demo se guarda en el navegador.
   ===================================================================== */
(function(){
'use strict';
const App=window.Alinea, C=App.CONFIG, U=App.U, DB=App.DB, Clubes=App.Clubes, $=U.$, esc=U.esc;
const KEY='amhsc-cambios-visto';
const yo=()=>App.Net.online&&App.perfil?App.perfil.id:'demo';

function resumen(r){
  if(!r) return '';
  const det=r.tipo==='Partido'?`${r.categoria||''}${r.rama?' '+r.rama:''} · ${Clubes.get(r.local).corto}${r.local_eq?' '+r.local_eq:''} vs ${Clubes.get(r.visitante).corto}${r.visitante_eq?' '+r.visitante_eq:''}`:(r.nombre||r.tipo);
  return `${det} — ${r.estadio}, ${U.fmtDiaC(String(r.fecha))} ${String(r.desde).slice(0,5)}`;
}
function diff(a,b){
  const out=[], hm=x=>String(x||'').slice(0,5);
  if(a.fecha!==b.fecha) out.push(`fecha ${U.fmtDiaC(a.fecha)} → ${U.fmtDiaC(b.fecha)}`);
  if(hm(a.desde)!==hm(b.desde)||hm(a.hasta)!==hm(b.hasta)) out.push(`horario ${hm(a.desde)}–${hm(a.hasta)} → ${hm(b.desde)}–${hm(b.hasta)}`);
  if(a.estadio!==b.estadio) out.push(`estadio ${a.estadio} → ${b.estadio}`);
  if(a.cancha!==b.cancha) out.push(`cancha ${a.cancha} → ${b.cancha}`);
  if((a.obs||'')!==(b.obs||'')) out.push('observaciones');
  return out.join(' · ')||'otros datos';
}
const hace=ts=>{ const m=Math.round((Date.now()-Date.parse(ts))/60000); if(m<1)return'recién'; if(m<60)return`hace ${m} min`; const h=Math.round(m/60); if(h<24)return`hace ${h} h`; return U.fmtStamp(Date.parse(ts)); };

const Cambios={
  rows:[], nombres:{},
  async load(){
    try{
      if(App.Net.online){
        const [{data,error},{data:ps}]=await Promise.all([App.Net.sb.from('cambios').select('*').order('cuando',{ascending:false}).limit(150),App.Net.sb.from('perfiles').select('id,nombre')]);
        if(error) throw error; this.rows=data||[]; (ps||[]).forEach(p=>this.nombres[p.id]=p.nombre);
      } else { this.rows=((await DB.list('cambios'))||[]).sort((a,b)=>b.cuando.localeCompare(a.cuando)).slice(0,150); }
    }catch(e){ this.rows=[]; }
    this.badge();
  },
  // en modo demo: registrar a mano lo que en línea hace la base
  log(accion, antes, despues){ if(App.Net.online) return; const r=despues||antes;
    DB.insert('cambios',[{id:U.uid(),actividad_id:r.id,accion,area:App.user,usuario:'demo',antes,despues,cuando:new Date().toISOString()}]).then(()=>this.load()); },
  noVistos(){ const v=U.store.get(KEY,''); return this.rows.filter(r=>r.cuando>v && r.usuario!==yo()).length; },
  badge(){ this.panel(); },
  agrupar(){
    const out=[];
    this.rows.forEach(r=>{ const d=r.despues||{}, last=out[out.length-1];
      if(r.accion==='INSERT'&&d.origen==='fixture'&&last&&last.grupo&&last.usuario===r.usuario&&Math.abs(Date.parse(last.cuando)-Date.parse(r.cuando))<180000){ last.n++; return; }
      out.push(Object.assign({},r,{grupo:r.accion==='INSERT'&&d.origen==='fixture',n:1})); });
    return out;
  },
  quien(r){ if(r.usuario==='demo') return C.AREAS[r.area]?C.AREAS[r.area].corto:'Alguien'; return this.nombres[r.usuario]||(C.AREAS[r.area]?C.AREAS[r.area].corto:'Alguien'); },
  item(r, visto){
    const a=C.AREAS[r.area]||{color:'#8893AA'}, nuevo=r.cuando>visto&&r.usuario!==yo();
    let txt;
    if(r.grupo) txt=`importó <b>${r.n} partido${r.n>1?'s':''}</b> del fixture`;
    else if(r.accion==='INSERT') txt=`cargó <b>${esc(resumen(r.despues))}</b>`;
    else if(r.accion==='DELETE') txt=`borró <b>${esc(resumen(r.antes))}</b>`;
    else txt=`cambió <b>${esc(resumen(r.despues))}</b><small>${esc(diff(r.antes,r.despues))}</small>`;
    return `<div class="chg${nuevo?' nuevo':''}"><i style="background:${a.color}"></i><div><span class="who">${esc(this.quien(r))}</span> ${txt}<small class="when">${hace(r.cuando)}</small></div></div>`;
  },
  // tarjeta fija debajo de Superposiciones
  panel(){
    const el=$('#chgSide'); if(!el) return;
    const visto=U.store.get(KEY,''), lista=this.agrupar().slice(0,6), n=this.noVistos();
    el.innerHTML=`<h3>Últimos cambios ${n?`<span class="count">${n} nuevo${n>1?'s':''}</span>`:''}</h3>
      <div class="chglist">${lista.length?lista.map(r=>this.item(r,visto)).join(''):'<p class="empty">Todavía no hay cambios.</p>'}</div>
      ${lista.length?`<div class="chgfoot">${n?'<button class="linkbtn" id="cSeen">Marcar como vistos</button>':''}<button class="linkbtn" id="cAll">Ver todos</button></div>`:''}`;
    const s=$('#cSeen'); if(s) s.onclick=()=>{ U.store.set(KEY,new Date().toISOString()); this.panel(); };
    const all=$('#cAll'); if(all) all.onclick=()=>this.open();
  },
  async open(){
    await this.load();
    const visto=U.store.get(KEY,''), lista=this.agrupar();
    App.openSheet(`<h2 id="sheetTitle">Últimos cambios</h2><p class="sub3">Todo lo que se cargó, movió o borró en los estadios. Lo nuevo desde tu última visita aparece resaltado.</p>
      <div class="chglist">${lista.length?lista.map(r=>this.item(r,visto)).join(''):'<p class="empty">Todavía no hay cambios.</p>'}</div>
      <div class="actions" style="margin-top:14px"><button class="btn primary" id="cClose">Listo</button></div>`);
    $('#cClose').onclick=()=>{ App.closeSheet(); this.panel(); };
    U.store.set(KEY,new Date().toISOString());
  }
};
window.Cambios=Cambios;
})();
