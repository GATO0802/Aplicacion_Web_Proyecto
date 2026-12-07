# Hito 3 · Hoja de adaptación y evidencias

## Datos obligatorios para el cierre

Estos campos deben contener valores reales y probados antes de entregar la hoja. Los estados de falta o no validación son una lista de trabajo, no una versión final para entregar.

| Dato requerido | Valor conocido | Estado |
| --- | --- | --- |
| Dirección pública completa del producto | https://ink-iron-app.onrender.com/ | PUBLICADA EN RENDER; falta completar la prueba privada de cierre |
| Dirección pública de la página del módulo de pago | https://ink-iron-payment-widget.onrender.com/ | PUBLICADA; página verificada y carga `<modulo-pago>`, no el archivo JavaScript |
| Ruta del registro | En la página raíz del producto (`/`), botón «Crear cuenta»; el registro es un formulario de esa página, no una ruta SPA independiente. | FORMULARIO VISIBLE EN PRODUCCIÓN; falta completar un registro de prueba |
| Ruta del aviso de privacidad | `/vue/#/privacidad` | VALIDAR EN PRODUCCIÓN |
| Usuario de demostración por rol | Cliente: `hito3.cliente.demo@example.com` (creado y acceso validado; clave comunicada por chat, no se guarda en el repositorio). Admin: `admin@inkiorn.com` (existe, pero el correo de recuperación fue rechazado como dirección inválida; no se cambió su clave). | PARCIAL; falta resolver una clave admin y registrar ambas por el canal privado de entrega |
| Identificador real de una cita de prueba | La limpieza documentada dejó cero citas. Crear una cita de prueba en el entorno acordado y copiar su ID real. | FALTA |
| Rol que no puede cambiar el estado de esa cita | Cliente: la política de Supabase no concede actualización directa y la RPC de edición exige admin. Falta probarlo con la cita real publicada. | CÓDIGO VALIDADO; FALTA PRUEBA EN PRODUCCIÓN |
| Operación offline para la demostración | Cambiar el estado de una cita existente como admin sin conexión; en la segunda sesión cambiar ese mismo estado; al reconectar, mostrar el conflicto sin sobrescribir el cambio remoto. | INCLUIDA EN EL DESPLIEGUE; falta validar con dos sesiones y una cita real |
| Rutas directas de las vistas de la parte 2 | El inventario inicial está abajo; las rutas protegidas y las que llevan identificador deben probarse con una sesión de demostración y un ID real. | FALTA VALIDACIÓN |

### Inventario inicial de rutas

- Catálogo: `/react/`
- Reservas: `/vue/`
- Perfil: `/vue/#/perfil`
- Historial: `/vue/#/historial`
- Aviso de privacidad: `/vue/#/privacidad`
- Detalle de una cita: `/vue/#/detalle/<ID_REAL>` — requiere reemplazar el marcador por un identificador existente.
- Administración: `/angular/`; acceso administrativo: `/angular/acceso`
- Registro: `/` y el botón «Crear cuenta».
- Prueba independiente de pago: https://ink-iron-payment-widget.onrender.com/; sirve la página que carga `<modulo-pago>`.

No entregar la hoja con marcadores, rutas sin probar, cuentas inexistentes o datos de prueba inventados. La guía de turnos indica que esos campos incompletos no se reponen durante la demostración.

## 4. Declaración de adaptación del Anexo A

La aplicación de INK & IRON usa una contenedora Vite, Vue para reservas, Angular para administración y un componente Lit para la demostración del pago. El ejemplo de la guía está adaptado a esa arquitectura; no se incorpora una segunda aplicación Svelte.

- **Uso sin conexión:** el service worker guarda la interfaz y recursos estáticos después de una primera visita. Los campos básicos del formulario se conservan temporalmente en `sessionStorage` mientras dura la pestaña.
- **Alcance de la sincronización:** Angular permite guardar localmente cambios de estado de citas hechos por admin y los reintenta al volver la conexión. La cola conserva el ID y los estados anterior/nuevo; si el estado remoto cambió, refresca la cita, conserva el conflicto y no sobrescribe el cambio. Crear reservas, subir archivos y otras escrituras siguen necesitando conexión.
- **Conflictos de agenda:** cuando la solicitud usa asignación automática, el backend asigna un artista disponible bajo bloqueos de transacción y rechaza el horario si no encuentra espacio. El cliente debe elegir otra hora tras ese rechazo. Este flujo no sincroniza borradores offline.
- **Pagos:** el widget acepta tarjetas ficticias solo para la demostración. No se conecta a un banco ni confirma la cita; un administrador debe revisar el comprobante o el registro de prueba y confirmar la solicitud.
- **Referencia del tatuaje:** para generar la cotización y enviar la solicitud, el cliente debe adjuntar una foto o seleccionar un diseño del catálogo. La referencia permite analizar el diseño y le da al tatuador una imagen concreta para revisar.
- **Privacidad:** no se almacenan respuestas privadas de Supabase en la caché del service worker. El asistente solo propone campos; la persona los revisa y decide si envía una reserva.

La cola offline de estados está implementada en el cliente, pero todavía requiere probarse con dos sesiones y una cita real del entorno publicado. No declara sincronización offline de nuevas reservas ni de archivos adjuntos. No afirmar cumplimiento del paso de demostración hasta guardar esa evidencia.

## 5. Registro de pruebas y evidencias

No completar resultados por anticipado. Adjuntar capturas o enlaces de la ejecución y anotar fecha, navegador y entorno utilizados.

| Prueba | Resultado | Evidencia |
| --- | --- | --- |
| Cálculo del abono y cupón en los helpers | Aprobada localmente: 25 % de la cotización, 10 % del abono, sin cupón y rechazo de importe negativo | Comando de aserciones Node sobre `modulo_vue/src/services/tattooQuote.ts`, 4 dic 2026 |
| Módulo de pago Lit aislado: aprobación con cupón y rechazo | Aprobada en navegador con datos ficticios: emitió `pago-completado` por $22,50 sobre un abono de $25 con BIENVENIDA10 y `pago-rechazado` sin cargo para la tarjeta rechazada | Preview de producción `http://127.0.0.1:4177/`, 6 dic 2026 |
| Validación final local | Aprobada: `npm run check`, `npm run verify` (27/27), `npm run build`, `npm run build:payment` y pruebas Angular (7/7). Las rutas de preview `/`, `/react/`, `/vue/`, `/angular/` y `/modulo-pago.js` respondieron HTTP 200. Se eliminó la referencia a la imagen de fondo inexistente; permanece solo la advertencia del presupuesto CSS de admin Angular | Consola local y preview de producción, 6 dic 2026 |
| Migración SQL del Hito 3 en Supabase | Aplicada correctamente; verificación de columnas, RPC de reserva, RPC administrativas `SECURITY DEFINER` y trigger: 4/4 comprobaciones aprobadas | SQL Editor del proyecto Supabase conectado, 5 dic 2026 |
| Despliegue de `analyze-tattoo` y endpoint de cotización | La prueba autenticada en producción devolvió HTTP 502; los logs de Supabase muestran que OpenAI respondió 429 por saldo de créditos agotado. El cambio local usa la clave Gemini ya configurada y preserva el esquema de respuesta, pero aún no se ha podido desplegar ni probar. No se generó cotización ni se creó una cita. | Supabase Edge Function logs y prueba del 7 dic 2026 |
| Pago ficticio aprobado; la cita queda pendiente hasta revisión administrativa | El widget aislado se aprobó; falta probar el flujo integrado con Supabase en un entorno de prueba autenticado | |
| Pago ficticio rechazado; no se crea una reserva | El widget aislado rechazó el pago sin cargo; falta verificar el flujo integrado y la ausencia de cita en un entorno de prueba autenticado | |
| Cupón `BIENVENIDA10` descuenta el 10 % del abono y registra el origen | El descuento del widget aislado se verificó; falta confirmar el registro del origen con una reserva en un entorno de prueba | |
| Despliegue inicial y secreto de `tattoo-intake-assistant` | Función desplegada y secreto `GEMINI_API_KEY` confirmado en Supabase | Paneles Edge Functions y Secrets del proyecto Supabase, 05 dic 2026 |
| Asistente Gemini con texto | Aprobada en la app local con sesión de cliente: la propuesta aplicó estilo, zona del cuerpo, tamaño y notas; no se indicó nombre y no se envió ninguna cita. Se desplegó el modelo predeterminado `gemini-3.1-flash-lite` con `thinking_level: low` antes de la prueba | Captura compartida por la usuaria desde `http://localhost:5173/#/vue`, 05 dic 2026; despliegue confirmado en Supabase Dashboard |
| Catálogo público del portafolio | Aplicado en Supabase con IDs simples y secuenciales: `h-1` a `h-23`. Los registros nuevos usan `h-4` a `h-23`; 5 tienen precios confirmados ($25, $8, $5, $10 y diseño floral de tres partes por $120 total / $40 por parte) y los demás siguen sin precio confirmado. Las imágenes reales están incluidas en el build local y la tabla remota cuenta con las columnas `price` y `price_note`. | SQL Editor de Supabase y archivos en `modulo-react/public/catalog/`, verificado 06 dic 2026 |
| Asistente Gemini con imagen | Aprobada en la app local con sesión de cliente: se adjuntó una imagen autorizada del catálogo; el asistente propuso estilo, zona y notas, sin enviar una cita | Navegador en `http://localhost:5173/#/vue`, 6 dic 2026 |
| Asistente Gemini con audio | Pendiente para después de publicar, según la usuaria: el micrófono del portátil no funciona | |
| Prueba de tareas con participantes y registro de observaciones | Pendiente: registrar participantes y resultados reales | |
| Comprobación de accesibilidad y analítica solicitada en la guía | Pendiente: adjuntar evidencia real; no hay herramienta de analítica instalada | |
| Publicación en Render y verificación de CORS del widget | Los dos Static Sites están publicados. El commit `d03ac98` desplegó la aplicación; se abrieron `https://ink-iron-app.onrender.com/` y `https://ink-iron-payment-widget.onrender.com/`, y ambas páginas respondieron con su interfaz. La página del widget contiene `<modulo-pago>`. Falta probar el flujo integrado desde la app y verificar CORS durante ese flujo | |
| Limpieza final de datos de prueba | El 6 dic se documentó la limpieza de citas, chats y descuentos; el 7 dic se creó una cuenta cliente ficticia para validar el acceso, sin crear citas. Las cuentas preexistentes no se modificaron. Confirmar el estado final de citas y Storage antes de cerrar. | Supabase Dashboard; verificación parcial, 7 dic 2026 |

Las pruebas locales de compilación no reemplazan las pruebas de integración con Supabase, la publicación en Render ni las evidencias con participantes.
