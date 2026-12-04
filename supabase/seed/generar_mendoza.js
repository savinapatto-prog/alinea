// Genera los datos inventados de la demo de Seleccionados de Mendoza (AMHSC) y escribe mendoza_demo.sql
const crypto=require('crypto');
let s=11;const rnd=()=>{s=(s*9301+49297)%233280;return s/233280},pick=a=>a[Math.floor(rnd()*a.length)];
const NOMD=['Martina','Sofía','Valentina','Catalina','Julieta','Lucía','Agustina','Camila','Florencia','Milagros','Josefina','Paula','Victoria','Delfina','Abril','Candela','Pilar','Malena','Renata','Emilia','Guadalupe','Lourdes'];
const NOMC=['Tomás','Santiago','Joaquín','Facundo','Bautista','Mateo','Lautaro','Nicolás','Franco','Ignacio','Benjamín','Thiago','Agustín','Juan Cruz','Valentín','Ramiro','Gonzalo','Lucas','Felipe','Bruno'];
const APE=['Godoy','Lucero','Videla','Ponce','Correas','Funes','Gómez','Ortiz','Pérez','Fernández','Moyano','Puebla','Quiroga','Morales','Sosa','Guiñazú','Molina','Bustos','Rodríguez','Castro','Domínguez','Herrera','Arenas','Villegas','Benegas','Zapata'];
const CLUBES=['Alemán','Banco Mendoza','CABNA','Liceo','Los Tordos','Marista','Mendoza Rugby Club','Murialdo','Peumayén','Regatas Andino','Tacurú','UNCuyo','Obras Mendoza','C.D. Maipú','Marista San Rafael','San Rafael Tenis Club'];
// lesión: tipo, estado, hace cuántos días, vuelve en ~días
const LES=[['Esguince de tobillo','En recuperación',9,10],['Desgarro isquiotibial','En kinesiología',15,21],['Golpe en la rodilla','En diagnóstico',2,7],['Fractura de dedo','Vuelta progresiva',28,3],['Sobrecarga lumbar','En recuperación',6,8]];
const CATS=['Sub-14','Sub-16','Sub-18','Sub-21','Mayor'];
const uuid=k=>{const h=crypto.createHash('md5').update('alinea-amhsc-'+k).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`};
function tests(id,m){let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))%9973;const r=k=>((h*(k+7))%100)/100;
 const T=[['Yo-Yo test (nivel)',15.2+r(1)*3.6,14.8+r(2)*3.4,1,'nivel',1],['Sprint 30 m',(m?4.2:4.7)+r(3)*.5,(m?4.3:4.8)+r(4)*.5,-1,'s',2],['Salto CMJ',(m?38:30)+Math.round(r(5)*9),(m?36:29)+Math.round(r(6)*8),1,'cm',0],['Agilidad 5-10-5',(m?4.6:5.0)+r(7)*.5,(m?4.7:5.1)+r(8)*.5,-1,'s',2]];
 return T.map(t=>({n:t[0],v:+t[1].toFixed(t[5]),ant:+t[2].toFixed(t[5]),mejor:t[3],u:t[4]}))}
const POS0={0:'ARQ',1:'DCD',2:'VC',3:'DC'},POS34={ARQ:'ARQ',DCD:'LIB',VC:'VCD',DC:'DC'};
const out=[];let orden=0;
['D','C'].forEach(r=>CATS.forEach((c,ci)=>{const n=c==='Mayor'?24:22;const usados=new Set();
  for(let i=0;i<n;i++){let nm;do{nm=pick(r==='D'?NOMD:NOMC)+' '+pick(APE)}while(usados.has(nm));usados.add(nm);
    const st=i<18?'Seleccionado':i<20?'Preselección':'Seguimiento',les=(i===5+ci&&ci!==2)||(ci===3&&i===12);
    const ev={Técnica:3+Math.round(rnd()*2*10)/10,Táctica:2.5+Math.round(rnd()*2.4*10)/10,Física:2.6+Math.round(rnd()*2.3*10)/10,Actitud:3.4+Math.round(rnd()*1.6*10)/10};
    Object.keys(ev).forEach(k=>ev[k]=Math.min(5,Math.round(ev[k]*10)/10));
    const club=pick(CLUBES),pu=(i<2?0:1+Math.floor(rnd()*3)),asi=Math.round(62+rnd()*38);
    const nac=(2013-[0,2,4,7,13][ci]-Math.floor(rnd()*2))+'-'+String(1+Math.floor(rnd()*12)).padStart(2,'0')+'-'+String(1+Math.floor(rnd()*27)).padStart(2,'0');
    const aut=rnd()<.8,fm=rnd()<.86;const lz=les?pick(LES):null;
    const key=r+ci+'_'+i,p=POS0[pu];
    out.push({id:uuid(key),rama:r,categoria:c,nombre:nm,club,puesto:pu,estado:st,nacimiento:nac,asistencia_previa:asi,evaluacion:ev,
      tests:tests(key,r==='C'),posiciones:{esq:'4-3-3','4-3-3':[p],'3-4-3':[POS34[p]]},autorizacion:aut,ficha_medica:fm,
      lesion:lz?{tipo:lz[0],estado:lz[1],hace:lz[2],vuelve:lz[3]}:null,
      obs:'Buena lectura del juego y salida limpia desde atrás. Trabajar la resistencia para sostener la intensidad en el segundo tiempo.',orden:orden++});}
}));
const jug=out.find(j=>j.rama==='D'&&j.categoria==='Sub-16'&&!j.lesion&&j.estado==='Seleccionado'&&j.puesto>0);
const U=[['savinapatto@hotmail.com','Alejandro Savina','admin',null,null,null],
 ['headcoach.mendoza@demo-alinea.com','Head Coach','hc',null,null,null],
 ['entrenador.mayor.mendoza@demo-alinea.com','Entrenador Mayor','entrenador','D','Mayor',null],
 ['pf.sub18.mendoza@demo-alinea.com','PF Sub-18','pf','D','Sub-18',null],
 ['jugadora.sub16.mendoza@demo-alinea.com',jug.nombre,'jugadora',null,null,jug.id]];
const q=v=>v==null?'null':"'"+String(v).replace(/'/g,"''")+"'";
const sql=`-- Demo Seleccionados · Mendoza (AMHSC). DATOS INVENTADOS.
-- Generado con supabase/seed/generar_mendoza.js. Se puede correr más de una vez.
-- Estadios no se toca: solo se suma el módulo. Los usuarios de la demo no tienen área, así que no ven Estadios.
update public.asociaciones set modulos = array(select distinct unnest(modulos || '{seleccionados}'::text[])) where id='amhsc';

-- roles (las contraseñas NO van acá)
insert into public.sel_roles(email,asociacion_id,nombre,rol,rama,categoria,jugador_id) values
${U.map(u=>` (${q(u[0])},'amhsc',${q(u[1])},${q(u[2])},${q(u[3])},${q(u[4])},${q(u[5])})`).join(',\n')}
on conflict (email) do update set asociacion_id=excluded.asociacion_id, nombre=excluded.nombre, rol=excluded.rol, rama=excluded.rama, categoria=excluded.categoria, jugador_id=excluded.jugador_id;

insert into public.sel_demo_seed(asociacion_id,lugar,jugadores) values('amhsc','Estadio Provincial de Hockey',$json$${JSON.stringify(out)}$json$::jsonb)
on conflict (asociacion_id) do update set jugadores=excluded.jugadores, lugar=excluded.lugar;
select privado.sel_cargar_demo('amhsc');
`;
require('fs').writeFileSync(__dirname+'/mendoza_demo.sql',sql);
console.log(out.length,'jugadores; jugadora demo:',jug.nombre,jug.id);

