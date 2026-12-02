/* Arranque: registra los módulos (el orden define el menú) y abre la app.
   Para sumar un módulo nuevo: crear js/<modulo>.js que llame a AMHSC.register({...})
   e incluirlo en index.html antes de este archivo. */
(function(){
const App=window.AMHSC;
App.register(App.placeholder('seleccionados','Seleccionados','Planteles y cuerpos técnicos',[
  'Planteles por categoría (Sub-14 a Mayor, Damas y Caballeros)','Ficha de cada jugador/a con club de origen','Cuerpo técnico y contactos']));
App.register(App.placeholder('convocatorias','Convocatorias','Listas y avisos a jugadores',[
  'Armar convocatorias desde el plantel','Enviar la lista por WhatsApp a jugadores y clubes','Vincular cada convocatoria con un entrenamiento o partido de Estadios']));
App.register(App.placeholder('asistencias','Asistencias','Presentes en entrenamientos y partidos',[
  'Tomar asistencia desde el celular en cada entrenamiento','Porcentaje de asistencia por jugador/a','Se arma solo a partir de los entrenamientos cargados en Estadios']));
App.start();
})();
