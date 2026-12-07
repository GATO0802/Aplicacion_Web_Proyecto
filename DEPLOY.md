# Despliegue de INK & IRON en Render

El repositorio incluye [`render.yaml`](./render.yaml), que define dos Static Sites:

- `ink-iron-app`: contenedora, catálogo, reservas y administración.
- `ink-iron-payment-widget`: demo de pago y componente Lit consumido desde Vue.

## Antes de publicar

- Ejecuta `npm run check`, `npm run verify`, `npm run build` y `npm test --prefix modulo_angular -- --watch=false`.
- Mantén vacíos los datos de transferencia hasta que la administradora configure su cuenta real desde el panel admin.
- Verifica que las políticas RLS de Supabase estén activas y que solo exista la cuenta administrativa prevista.
- No subas `.env`, claves de servicio de Supabase ni `GEMINI_API_KEY` al repositorio.
- El widget solo acepta tarjetas ficticias y nunca procesa cargos.

## Crear los sitios

1. En Render, crea un Blueprint desde el repositorio y acepta los dos servicios definidos en `render.yaml`.
2. En `ink-iron-app`, completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` cuando Render lo solicite. Usa la clave pública/anon de Supabase, nunca la `service_role`.
3. Configura `VITE_PAYMENT_WIDGET_URL` con la URL que Render asigna realmente al widget, terminada en `/modulo-pago.js`. Si todavía no conoces el dominio al crear el Blueprint, usa provisionalmente `https://example.invalid/modulo-pago.js`, cámbiala después y vuelve a desplegar la app; el pago simulado no funcionará hasta entonces.
4. El sitio del widget añade `Access-Control-Allow-Origin: *` para permitir que la app cargue su módulo JavaScript desde otro origen. El widget no recibe credenciales ni datos de pago reales.
5. En Supabase Auth, agrega el dominio de la app a las URLs de redirección permitidas y establece la URL de producción como `Site URL`.
6. La clave `GEMINI_API_KEY` debe existir únicamente en los secretos de la Edge Function `tattoo-intake-assistant` de Supabase.
7. En **Authentication > Providers > Email**, activa **Confirm email**. El registro del sitio exige que el correo esté confirmado antes de iniciar sesión.
8. La recuperación usa el enlace estándar de **Reset Password** de Supabase y no requiere editar la plantilla ni configurar SMTP propio. Comprueba que la URL de producción esté en las URLs de redirección permitidas; al abrir el enlace, la app permite establecer una contraseña nueva.
9. `delete-account` ya está desplegada en el proyecto Supabase activo. Si se modifica o se conecta otro proyecto, despliega desde la raíz con `supabase functions deploy delete-account --project-ref <PROJECT_REF>`. Conserva `SUPABASE_SERVICE_ROLE_KEY` solo en los secretos del entorno de servidor de Supabase; nunca la configures en Render ni en el navegador.

El Blueprint ejecuta el CLI de Angular directamente en Linux: el script local `npm run build` de Angular utiliza sintaxis de Windows. Ambos sitios usan Node 22.23.4 y la compilación Angular limita sus workers a uno.

## Comprobación posterior

Desde el dominio publicado, verifica:

- Inicio/cierre de sesión de cliente y administrador.
- Registro con confirmación del correo, recuperación mediante enlace y cambio de contraseña desde el perfil.
- Desactivación y anonimización de una cuenta de prueba; confirma que el acceso se bloquea y las citas existentes se conservan.
- Catálogo, imágenes y navegación a React, Vue y Angular.
- Asistente con texto, imagen y audio, con sesión de cliente.
- Cotización, cupón, pago ficticio aceptado/rechazado y estado pendiente de aprobación.
- Reserva por transferencia únicamente después de configurar los datos bancarios.
- CORS del widget en las herramientas de red del navegador; la respuesta de `/modulo-pago.js` debe incluir `Access-Control-Allow-Origin`.

No uses las tablas de producción para pruebas que creen citas o chats. Recopila evidencia de participantes únicamente después de publicar y con su consentimiento.

## Actualizaciones y rollback

Los cambios enviados a la rama conectada activan los despliegues automáticos de Render. Conserva el despliegue anterior hasta verificar el nuevo; ante un fallo, usa **Rollback** desde el historial de deploys del servicio afectado.
