# Taller 13 · Reto: la copia dice de cuándo es

`public/sw.js` guarda en cada respuesta cacheada la fecha ISO de guardado, en la cabecera `X-Ink-Iron-Cached-At`. Cuando la página consulta al service worker, este intenta una solicitud de red sin caché; si falla, responde con la fecha de la copia de `/`. `main.ts` formatea esa fecha y la escribe en el aviso accesible de `index.html`, marcado con `role="status"`.

Con conexión, la comprobación debe responder `online: true` y ocultar el aviso. Al detectar el evento `offline`, la página vuelve a consultar el estado; no se usa `navigator.onLine` como única prueba de conectividad.

| Estado de red | Texto observado |
| --- | --- |
| Con red | En Brave seleccioné `No throttling` en Network y recargué la aplicación. Vi el catálogo sin el aviso de desconexión; Network mostró respuestas exitosas y guardé la evidencia en `capturas/reto_con_red.png`. |
| Sin red | Vi la pantalla de inicio y el aviso: «Sin conexión. Mostrando una copia guardada el 27 nov 2026, 3:26 p. m.». No inicié sesión ni comprobé datos de Supabase. |
| Al volver la red y recargar | Recargué después de desactivar Offline y el aviso desapareció. |
| Sesión cerrada y sin red | Cerré sesión, activé Offline y recargué. Se mostró el formulario de acceso y no apareció el panel admin ni información privada. Evidencia: `capturas/sesion_cerrada_sin_red.png`. |

Archivos modificados: `public/sw.js`, `main.ts`, `index.html` y `style/style.css`.

Capturas:

- Guardada: `capturas/reto_sin_red.png`.
- Guardada: `capturas/reto_con_red.png`.
- Guardada: `capturas/sesion_cerrada_sin_red.png`.
