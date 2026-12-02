/* =====================================================================
   Exportar a Excel (.xlsx) lo que se está viendo (día, semana o mes).
   Escritor de .xlsx mínimo, sin librerías externas.
   ===================================================================== */
(function(){
'use strict';
const App=window.Alinea, C=App.CONFIG, U=App.U, Clubes=App.Clubes;

const CRC=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
const crc32=b=>{ let c=0xFFFFFFFF; for(let i=0;i<b.length;i++) c=CRC[(c^b[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; };
function zip(files){ // [{name, text}] sin compresión
  const enc=new TextEncoder(), parts=[], central=[]; let off=0;
  files.forEach(f=>{ const name=enc.encode(f.name), data=enc.encode(f.text), crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(8,0,true); h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true); h.setUint16(26,name.length,true);
    parts.push(new Uint8Array(h.buffer),name,data);
    const c=new DataView(new ArrayBuffer(46)); c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,name.length,true); c.setUint32(42,off,true);
    central.push(new Uint8Array(c.buffer),name); off+=30+name.length+data.length; });
  const size=central.reduce((s,p)=>s+p.length,0), e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,size,true); e.setUint32(16,off,true);
  return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const x=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const col=i=>{ let s=''; i++; while(i){ const m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; };
function sheetXml(rows, widths){
  const body=rows.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>`<c r="${col(ci)}${ri+1}" t="inlineStr"${ri===0?' s="1"':''}><is><t xml:space="preserve">${x(v)}</t></is></c>`).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><autoFilter ref="A1:${col(widths.length-1)}${rows.length}"/></worksheet>`;
}
function xlsx(nombreHoja, rows, widths){
  return zip([
    {name:'[Content_Types].xml',text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'},
    {name:'_rels/.rels',text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name:'xl/workbook.xml',text:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${x(nombreHoja.slice(0,31))}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${x(nombreHoja.slice(0,31))}'!$A$1:$${col(widths.length-1)}$${rows.length}</definedName></definedNames></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {name:'xl/styles.xml',text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF122C6B"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'},
    {name:'xl/worksheets/sheet1.xml',text:sheetXml(rows,widths)}
  ]);
}

function exportar(){
  const E=window.Estadios, S=E.S, d=U.fromIso(S.day);
  let r0,r1,nombre;
  if(S.view==='dia'){ r0=r1=S.day; nombre=S.day; }
  else if(S.view==='semana'){ const m=U.mondayOf(d); r0=U.iso(m); r1=U.iso(U.addDays(m,6)); nombre='Semana '+U.weekNum(m)+' '+m.getFullYear(); }
  else { r0=U.iso(new Date(d.getFullYear(),d.getMonth(),1)); r1=U.iso(new Date(d.getFullYear(),d.getMonth()+1,0)); nombre=U.cap(U.MESES[d.getMonth()])+' '+d.getFullYear(); }
  const its=E.Act.items.filter(x=>x.fecha>=r0&&x.fecha<=r1&&(S.stadium==='Ambos'||x.estadio===S.stadium)).sort((a,b)=>(a.fecha+a.estadio+a.desde).localeCompare(b.fecha+b.estadio+b.desde));
  if(!its.length){ App.toast('No hay actividades para exportar en lo que estás viendo.'); return; }
  const dd=s=>s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4);
  const rows=[['Fecha','Día','Estadio','Desde','Hasta','Cancha','Tipo','Categoría','Rama','Local','Visitante','Detalle','Área','Observaciones','Superposición','Día especial']];
  its.forEach(it=>{ const esp=(window.Dias?window.Dias.of(it.fecha,it.estadio):[]).map(z=>(z.tipo==='feriado'?'Feriado: ':'Bloqueado: ')+z.motivo).join(' / ');
    rows.push([dd(it.fecha),U.cap(U.DIAS_L[U.fromIso(it.fecha).getDay()]),it.estadio,it.desde,it.hasta,{E:'Entera',A:'Media A',B:'Media B'}[it.cancha],it.tipo,it.categoria||'',it.rama||'',
      it.local?Clubes.get(it.local).nombre+(it.localEq?' '+it.localEq:''):'', it.visitante?Clubes.get(it.visitante).nombre+(it.visitanteEq?' '+it.visitanteEq:''):'', it.nombre||'', C.AREAS[it.area]?C.AREAS[it.area].nombre:it.area, it.obs||'', E.clashesOf(it).length?'Sí':'', esp]); });
  const blob=xlsx(nombre,rows,[12,11,13,8,8,10,14,12,11,22,22,26,24,30,13,30]);
  const est=S.stadium==='Ambos'?'':' '+S.stadium, file=`Estadios${est} - ${nombre}.xlsx`.replace(/[\\/:*?"<>|]/g,'-');
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=file; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
  App.toast(`Excel descargado: ${U.plural(its.length,'actividad','actividades')}`);
}
window.Exportar={exportar, _xlsx:xlsx};
})();
