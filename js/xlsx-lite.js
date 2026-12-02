/* Lector mínimo de Excel (.xlsx) sin librerías externas.
   Devuelve la primera hoja como matriz de filas: [[celda, celda, …], …]
   Fechas y horas quedan como número de Excel (ver XLSX.toDate / XLSX.toTime). */
(function(){
'use strict';
async function inflate(bytes){
  const ds=new DecompressionStream('deflate-raw');
  const stream=new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function unzip(buf){
  const dv=new DataView(buf), u8=new Uint8Array(buf), files={};
  let eocd=-1; for(let i=u8.length-22;i>=Math.max(0,u8.length-66000);i--){ if(dv.getUint32(i,true)===0x06054b50){ eocd=i; break; } }
  if(eocd<0) throw new Error('No es un archivo Excel válido (.xlsx)');
  const n=dv.getUint16(eocd+10,true); let p=dv.getUint32(eocd+16,true);
  const td=new TextDecoder();
  for(let k=0;k<n;k++){
    const method=dv.getUint16(p+10,true), csize=dv.getUint32(p+20,true), nlen=dv.getUint16(p+28,true), elen=dv.getUint16(p+30,true), clen=dv.getUint16(p+32,true), off=dv.getUint32(p+42,true);
    const name=td.decode(u8.subarray(p+46,p+46+nlen));
    const lnl=dv.getUint16(off+26,true), lel=dv.getUint16(off+28,true), start=off+30+lnl+lel;
    files[name]={method,data:u8.subarray(start,start+csize)};
    p+=46+nlen+elen+clen;
  }
  return { async text(name){ const f=files[name]; if(!f) return null; const raw=f.method===8?await inflate(f.data):f.data; return td.decode(raw); }, names:Object.keys(files) };
}
const colIdx = ref => { const m=ref.match(/^[A-Z]+/)[0]; let n=0; for(const ch of m) n=n*26+(ch.charCodeAt(0)-64); return n-1; };
async function readFirstSheet(file){
  const zip=await unzip(await file.arrayBuffer());
  const P=new DOMParser();
  const ssXml=await zip.text('xl/sharedStrings.xml');
  const shared=[]; if(ssXml){ P.parseFromString(ssXml,'application/xml').querySelectorAll('si').forEach(si=>shared.push([...si.getElementsByTagName('t')].map(t=>t.textContent).join(''))); }
  let sheetPath='xl/worksheets/sheet1.xml';
  const wb=await zip.text('xl/workbook.xml'), rels=await zip.text('xl/_rels/workbook.xml.rels');
  if(wb&&rels){ const s=P.parseFromString(wb,'application/xml').getElementsByTagName('sheet')[0]; const rid=s&&(s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'));
    const r=[...P.parseFromString(rels,'application/xml').getElementsByTagName('Relationship')].find(x=>x.getAttribute('Id')===rid);
    if(r){ const t=r.getAttribute('Target').replace(/^\//,''); sheetPath=t.startsWith('xl/')?t:'xl/'+t; } }
  const xml=await zip.text(sheetPath); if(!xml) throw new Error('No encontré hojas en el archivo');
  const doc=P.parseFromString(xml,'application/xml'), rows=[];
  doc.querySelectorAll('sheetData > row').forEach(row=>{
    const r=+row.getAttribute('r')-1, arr=[];
    row.querySelectorAll('c').forEach(c=>{
      const t=c.getAttribute('t'), v=c.getElementsByTagName('v')[0]; let val=null;
      if(t==='s') val=v?shared[+v.textContent]:null;
      else if(t==='inlineStr') val=[...c.getElementsByTagName('t')].map(x=>x.textContent).join('');
      else if(t==='str'||t==='e') val=v?v.textContent:null;
      else if(t==='b') val=v?v.textContent==='1':null;
      else val=v?Number(v.textContent):null;
      arr[colIdx(c.getAttribute('r'))]=val;
    });
    rows[r]=arr;
  });
  return rows;
}
window.XLSX_LITE = {
  readFirstSheet,
  toDate(serial){ const d=new Date(Date.UTC(1899,11,30)+Math.round(serial)*864e5); return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0'); },
  toTime(frac){ const m=Math.round((frac%1)*1440); return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); }
};
})();
