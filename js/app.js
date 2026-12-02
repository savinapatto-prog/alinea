/* Arranque: registra los módulos (el orden define el menú) y abre la app.
   Para sumar un módulo nuevo: crear js/<modulo>.js que llame a Alinea.register({...})
   e incluirlo en index.html antes de este archivo. */
(function(){
const App=window.Alinea;
App.register(App.placeholder('seleccionados','Seleccionado','Planteles y cuerpos técnicos',[
  'Planteles por categoría (Sub-14 a Mayor, Damas y Caballeros)','Ficha de cada jugador/a con club de origen','Cuerpo técnico y contactos']));
App.start();
})();
