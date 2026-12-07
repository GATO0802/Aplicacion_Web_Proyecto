## Semana 13 · instalar y abrir sin señal

### D1 · Qué se guarda al instalar

- `BASE` en `public/sw.js` incluye `/`, el manifiesto, los dos íconos y las entradas `/react/`, `/vue/` y `/angular/`. Son los archivos que permiten abrir la experiencia INK & IRON y sus tres módulos.
- Los bundles cambian de nombre en cada compilación. `guardarBase()` lee las referencias `src` y `href` de las páginas compiladas y guarda los recursos locales encontrados, incluido el CSS compilado; por eso los archivos de `/assets/` no se escriben a mano en `BASE`.
- No se guardan respuestas de otros orígenes, las solicitudes con cabecera `Authorization` ni escrituras. En particular, los datos privados de Supabase no se conservan en caché: compartir la computadora no debe exponer citas o sesiones de otro usuario.

### D2 · Primero la caché o primero la red

| Petición | Estrategia | Por qué |
| --- | --- | --- |
| Bundles y recursos estáticos del mismo origen | Caché primero; se obtienen de la red y se guardan si aún no existen. | Sus nombres incluyen el hash del build y `guardarBase()` lee las rutas reales de cada HTML generado. |
| `/` y las entradas HTML de los módulos | Red primero; si no responde, se entrega la copia guardada. | Así una actualización publicada se ve con red y la aplicación puede abrir sin señal. |
| Lecturas de Supabase | Red, sin guardar respuestas privadas. | Los endpoints son de otro origen y pueden contener información personal de las citas. |
| Escrituras (POST, PATCH, DELETE) | Solo red; el service worker no las intercepta. | No se debe fingir que una escritura sin conexión se guardó; la cola de escrituras pertenece a la semana 14. |

### D3 · Lo que ve el usuario sin red

- Con una visita previa, el HTML y los recursos de la contenedora y de los módulos que estaban en las páginas iniciales se precargan durante `install`. La visita que instala el service worker todavía no queda controlada por él; se debe recargar para probar la copia. Los datos de citas no se precargan por privacidad.
- Una escritura sin red falla porque el service worker deja pasar los métodos distintos de GET. No se muestra una confirmación falsa; la sincronización de escrituras fuera de línea no corresponde a esta semana.
- Tras cerrar sesión, recargar sin conexión no debe restablecer la sesión: se borra `localStorage` de autenticación en `cerrarSesion()` de `index.html`. El HTML puede abrir desde caché, pero se verá el inicio de sesión; en una computadora compartida no se debe mostrar una cuenta anterior.
- En mi comprobación en Brave sin conexión, vi la pantalla de inicio y el aviso con la fecha de la copia. No inicié sesión ni comprobé citas o lecturas privadas de Supabase.

> Las pruebas del caso 5 y del cierre de sesión quedaron registradas en `docs/taller13/casos.md` y `docs/taller13/reto.md`. La cita no se guardó sin conexión: después de reconectar y recargar permaneció Pendiente (`docs/taller13/capturas/caso5_verificacion_online.png`). El cierre de sesión sin red mostró el formulario de acceso (`docs/taller13/capturas/sesion_cerrada_sin_red.png`).

### D4 · La copia dice de cuándo es (reto)

- El service worker sabe que falló la red al ejecutar la estrategia red primero. Conserva la hora en `X-Ink-Iron-Cached-At` junto a la respuesta guardada y responde a `CHECK_OFFLINE_STATUS` con esa hora.
- La página consulta al service worker usando `MessageChannel`; el propio JavaScript de la contenedora muestra u oculta el texto en un elemento `role="status"`. El service worker no manipula el DOM.
- Los archivos de esta decisión son `public/sw.js`, `main.ts`, `index.html` y `style/style.css`.
- En Brave, observé: «Sin conexión. Mostrando una copia guardada el 27 nov 2026, 3:26 p. m.». Al desactivar Offline y recargar, el aviso desapareció.

> Guardé las capturas de la prueba sin conexión y con conexión en `docs/taller13/capturas/reto_sin_red.png` y `docs/taller13/capturas/reto_con_red.png`.

## Hito 3 · asistente de reserva y pago de prueba

- El asistente se integra al formulario Vue de reservas, no se copia como una pantalla Svelte independiente. Puede recibir texto, audio y la foto de referencia; solo propone estilo, zona, tamaño y notas. La persona revisa la propuesta y decide cuándo cotizar y enviar la cita.
- El asistente usa una función de Supabase con la clave Gemini guardada como secreto. El texto y los archivos no se escriben en la cita por el solo hecho de pedir una propuesta. La cotización visual existente sigue usando su función `analyze-tattoo`.
- El módulo Lit de pago es independiente y se publica como sitio estático separado. El abono se calcula como el 25 % de la cotización provisional; el módulo no procesa dinero real. El admin debe revisar la solicitud antes de confirmar la cita, igual que con una transferencia.
- Las cuentas bancarias se mantienen como alternativa de transferencia. La clave publicable de Supabase y la URL del widget no son secretos; las claves de IA nunca deben entrar en variables `VITE_*`.
- La guía requiere completar pruebas con personas y aportar evidencia real de publicación, accesibilidad y analítica. Esas evidencias quedan pendientes hasta ejecutarlas; no se deben completar con resultados inventados.
- Para la demostración offline, el admin puede encolar localmente solo el cambio de estado de una cita existente. Al reconectar, el guardado usa el estado remoto esperado; si otra sesión ya lo cambió, se refresca la cita y se conserva el conflicto sin sobrescribir. La creación de reservas y la carga de archivos siguen requiriendo conexión.
