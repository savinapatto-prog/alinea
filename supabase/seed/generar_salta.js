// Genera los datos inventados de Salta igual que la demo navegable
const crypto=require('crypto');
let s=7;const rnd=()=>{s=(s*9301+49297)%233280;return s/233280},pick=a=>a[Math.floor(rnd()*a.length)];
const NOMD=['Martina','Sofía','Valentina','Catalina','Julieta','Lucía','Agustina','Camila','Florencia','Milagros','Josefina','Paula','Victoria','Delfina','Abril','Candela','Pilar','Malena','Renata','Emilia','Guadalupe','Lourdes'];
const NOMC=['Tomás','Santiago','Joaquín','Facundo','Bautista','Mateo','Lautaro','Nicolás','Franco','Ignacio','Benjamín','Thiago','Agustín','Juan Cruz','Valentín','Ramiro','Gonzalo','Lucas','Felipe','Bruno'];
const APE=['Arias','Cornejo','Saravia','Figueroa','Gutiérrez','Patrón Costas','Zerda','Aráoz','Uriburu','López','Mena','Romero','Ovejero','Chávez','Tejerina','Guzmán','Martínez','Cruz','Vargas','Isasmendi','Torino','Sosa','Medina','Palermo','Aguirre','Quiroga'];
const CLUBES=['Los Lapachos HC','Club Cerro San Bernardo','Valle de Lerma HC','Tres Cerritos','Club Güemes','Lerma Rugby & Hockey','Atlético Castañares','San Lorenzo HC'];
// lesión: tipo, estado, hace cuántos días, vuelve en ~días
const LES=[['Esguince de tobillo','En recuperación',9,10],['Desgarro isquiotibial','En kinesiología',15,21],['Golpe en la rodilla','En diagnóstico',2,7],['Fractura de dedo','Vuelta progresiva',28,3],['Sobrecarga lumbar','En recuperación',6,8]];
const CATS=['Sub-12','Sub-14','Sub-16','Sub-19','Mayores'];
const uuid=k=>{const h=crypto.createHash('md5').update('alinea-salta-'+k).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`};
function tests(id,m){let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))%9973;const r=k=>((h*(k+7))%100)/100;
 const T=[['Yo-Yo test (nivel)',15.2+r(1)*3.6,14.8+r(2)*3.4,1,'nivel',1],['Sprint 30 m',(m?4.2:4.7)+r(3)*.5,(m?4.3:4.8)+r(4)*.5,-1,'s',2],['Salto CMJ',(m?38:30)+Math.round(r(5)*9),(m?36:29)+Math.round(r(6)*8),1,'cm',0],['Agilidad 5-10-5',(m?4.6:5.0)+r(7)*.5,(m?4.7:5.1)+r(8)*.5,-1,'s',2]];
 return T.map(t=>({n:t[0],v:+t[1].toFixed(t[5]),ant:+t[2].toFixed(t[5]),mejor:t[3],u:t[4]}))}
const POS0={0:'ARQ',1:'DCD',2:'VC',3:'DC'},POS34={ARQ:'ARQ',DCD:'LIB',VC:'VCD',DC:'DC'};
const out=[];let orden=0;
['D','C'].forEach(r=>CATS.forEach((c,ci)=>{const n=c==='Mayores'?24:22;const usados=new Set();
  for(let i=0;i<n;i++){let nm;do{nm=pick(r==='D'?NOMD:NOMC)+' '+pick(APE)}while(usados.has(nm));usados.add(nm);
    const st=i<18?'Seleccionado':i<20?'Preselección':'Seguimiento',les=(i===5+ci&&ci!==2)||(ci===3&&i===12);
    const ev={Técnica:3+Math.round(rnd()*2*10)/10,Táctica:2.5+Math.round(rnd()*2.4*10)/10,Física:2.6+Math.round(rnd()*2.3*10)/10,Actitud:3.4+Math.round(rnd()*1.6*10)/10};
    Object.keys(ev).forEach(k=>ev[k]=Math.min(5,Math.round(ev[k]*10)/10));
    const club=pick(CLUBES),pu=(i<2?0:1+Math.floor(rnd()*3)),asi=Math.round(62+rnd()*38);
    const nac=(2014-[0,2,4,7,12][ci]-Math.floor(rnd()*2))+'-'+String(1+Math.floor(rnd()*12)).padStart(2,'0')+'-'+String(1+Math.floor(rnd()*27)).padStart(2,'0');
    const aut=rnd()<.8,fm=rnd()<.86;const lz=les?pick(LES):null;
    const key=r+ci+'_'+i,p=POS0[pu];
    out.push({id:uuid(key),rama:r,categoria:c,nombre:nm,club,puesto:pu,estado:st,nacimiento:nac,asistencia_previa:asi,evaluacion:ev,
      tests:tests(key,r==='C'),posiciones:{esq:'4-3-3','4-3-3':[p],'3-4-3':[POS34[p]]},autorizacion:aut,ficha_medica:fm,
      lesion:lz?{tipo:lz[0],estado:lz[1],hace:lz[2],vuelve:lz[3]}:null,
      obs:'Buena lectura del juego y salida limpia desde atrás. Trabajar la resistencia para sostener la intensidad en el segundo tiempo.',orden:orden++});}
}));
process.stdout.write(JSON.stringify(out));
