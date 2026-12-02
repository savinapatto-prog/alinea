# Alinea Asociaciones

Producto de **Alinea** para asociaciones deportivas. Una sola web y una sola base para todas las asociaciones: cada una ve solo sus datos, con su escudo y sus colores. Primer cliente: **A.M.H.S.C.** (Mendoza).

## Módulo Estadios

Prototipo funcional de la agenda de estadios (Godoy Cruz y Malvinas), armado para crecer con más secciones
(Seleccionados, Convocatorias, Asistencias…). HTML, CSS y JavaScript sin frameworks ni compilación.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura común: barra de secciones, zócalo con escudo, área de contenido, hojas y avisos. |
| `css/app.css` | Estilos de toda la web. Colores y medidas en variables al principio (`--n1`…`--n4` = azules del escudo). |
| `js/config.js` | Conexión a Supabase (URL y clave pública). |
| `js/core.js` | Núcleo compartido: `CONFIG` (áreas, estadios, categorías, duraciones), utilidades, `Clubes` (escudos), `DB` (datos), login y `App` (menú de secciones, usuario, hojas, avisos). |
| `js/estadios.js` | Módulo Estadios: vistas Día / Semana / Mes, carga de actividades, superposiciones y avisos por WhatsApp. |
| `js/dias.js` | Feriados y días bloqueados. |
| `js/cambios.js` | Panel de últimos cambios. |
| `js/exportar.js` | Exportar lo que se ve a Excel (.xlsx), sin librerías. |
| `js/importar.js` | Importa el Excel semanal del fixture y carga solo los partidos de nuestros estadios. |
| `js/xlsx-lite.js` | Lector de .xlsx sin librerías externas. |
| `js/app.js` | Registra las secciones (el orden define el menú) y arranca la app. |
| `img/escudo.png` | Escudo de la asociación con fondo transparente. |

## Cómo sumar una sección nueva (ej. Convocatorias)

1. Crear `js/convocatorias.js`:
   ```js
   AMHSC.register({
     id: 'convocatorias', nombre: 'Convocatorias', listo: true,
     mount(root, app) {
       app.setHero('Convocatorias', 'Listas y avisos a jugadores');
       app.setSubtabs([{id:'abiertas',label:'Abiertas'},{id:'historial',label:'Historial'}], 'abiertas', v => {/*…*/});
       root.innerHTML = '…';
     }
   });
   ```
2. Incluirlo en `index.html` antes de `js/app.js` y sacar su `App.placeholder(...)` de `js/app.js`.
3. Usar lo compartido: `AMHSC.Clubes`, `AMHSC.DB`, `AMHSC.CONFIG`, `AMHSC.user`, y desde Estadios
   `Estadios.Act.items` (por ejemplo, para vincular una convocatoria a un entrenamiento).

## Datos: Supabase (proyecto "AMHSC", región São Paulo)

- `js/config.js` tiene la URL y la clave *publishable* (es pública por diseño; los permisos los pone la base).
- Si la base responde, la app pide login (mail + contraseña, o link por mail) y trabaja en línea, con cambios en tiempo real.
- Si no responde o `config.js` está vacío, queda en **modo demostración** (datos en el navegador). Así funciona la vista previa en Claude.
- Toda la lectura/escritura pasa por `DB` en `js/core.js` (`list`, `insert`, `update`, `remove`, `subscribe`). Un módulo nuevo usa lo mismo con su tabla.
- Las migraciones están en el proyecto (Database → Migrations). Para bajarlas al repo: `supabase link --project-ref yzbhpwijuwnimkcuktqo` y `supabase db pull`.

### Tablas
Todas llevan `asociacion_id`; la base filtra sola por la asociación del usuario (RLS) y, al cargar desde la web, completa la asociación sola.

| Tabla | Para qué |
|---|---|
| `asociaciones` | cada cliente: nombre, sigla, ciudad, `escudo_url`, colores (`color_1`…`color_4`), plan y módulos |
| `areas` | torneo / sel / adm, con color y teléfono de WhatsApp |
| `estadios` | canchas (nombre, abreviatura, cómo aparecen en el fixture, `orden`). Para sumar una cancha alcanza con agregar una fila |
| `clubes` | clubes, alias del fixture y `escudo_url` (archivos en el bucket público `escudos`) |
| `usuarios_autorizados` | mail → área. Al crear el usuario en Auth, su perfil toma el área sola |
| `perfiles` | uno por usuario: nombre, área, `es_admin` |
| `actividades` | la agenda (ver campos abajo) |
| `cambios` | historial automático de altas, ediciones y bajas: quién, qué y cuándo (se ve en "Últimos cambios") |
| `dias_especiales` | feriados y días bloqueados (finales, eventos). `estadio` vacío = todos |

### Permisos (RLS)
- Todos los usuarios con login ven toda la agenda.
- Cada uno carga, edita y borra **solo actividades de su área** (lo controla la base, no solo la pantalla).
- `es_admin` puede todo. Nadie sin login ve nada.

### Alta de usuarios
1. Cargar el mail y el área en `usuarios_autorizados` (o pedírselo a Claude).
2. En Supabase → Authentication → Users → *Add user* (mail + contraseña, o *Invite*).
3. Recomendado: en Authentication → Sign In / Providers, desactivar *Allow new users to sign up*.
4. Si se usa el link por mail: en Authentication → URL Configuration, poner la dirección donde quede publicada la web.

### Colección `actividades`
| Campo | Ejemplo | Notas |
|---|---|---|
| `id` | uuid | único |
| `area` | `torneo` · `sel` · `adm` | quién la cargó; solo esa área la edita |
| `tipo` | `Partido` · `Entrenamiento` · `Evento` | |
| `estadio` | `Godoy Cruz` · `Malvinas` | |
| `fecha` / `desde` / `hasta` | `2026-11-14` / `09:15` / `10:15` | horario libre |
| `cancha` | `E` · `A` · `B` | entera o media cancha |
| `local` / `visitante` | `marista` / `bmz` | id de club |
| `localEq` / `visitanteEq` | `B` | equipo B, C… (vacío = A) |
| `categoria` / `rama` | `Séptima` / `Damas` | |
| `nombre` | `Selección Sub-16 Damas` | entrenamientos y eventos |
| `nro` / `fechaNro` / `zona` / `arbitros` | `9022` / `15` / `A` | vienen del fixture |
| `obs` | `Pedido de Comisión Directiva` | |
| `creado` / `editado` | timestamp | fecha de carga y de última edición |
| `serie` | `s1` | actividades repetidas cada semana |
| `origen` | `fixture` | si vino del Excel |

## Importación del fixture

- Lee el Excel tal como lo genera la asociación (encabezados "Partido Nro", "Fecha", "Hora", "División", "Cancha", "Local", "Visitante", "ARBITRO").
- Toma solo las filas cuya "Cancha" coincide con `CONFIG.CANCHAS_FIXTURE`. Las filas sin fecha u hora (reprogramar) se cuentan aparte.
- Duración por división en `CONFIG.DURACION`. Dos partidos a la misma hora en el mismo estadio se asignan a media cancha A y B.
- Si un partido ya estaba cargado (mismo "Partido Nro") y cambió fecha u hora, se actualiza; si no cambió, no se duplica.
- Clubes nuevos se agregan solos con escudo provisorio.

## Pendiente
- Publicar la web en un hosting (archivos estáticos: sirve el sitio de la AMHSC, Netlify, Vercel o GitHub Pages).
- Dar de alta los 3 usuarios y cargar los teléfonos de WhatsApp en la tabla `areas`.
- Subir los escudos reales de los clubes desde la app.

## Sumar una asociación nueva
1. `insert into asociaciones (id, nombre, sigla, ciudad, escudo_url, color_1..color_4)` (id corto, ej. `asanjuan`). El escudo va en `img/asociaciones/<id>.svg` o en el bucket `escudos`.
2. Cargar sus `areas` (torneo, sel, adm), `estadios` y `clubes` con ese `asociacion_id`.
3. Autorizar usuarios en `usuarios_autorizados` (mail, área, `asociacion_id`) y crearlos en Authentication.
Al entrar, cada usuario ve solo su asociación.
