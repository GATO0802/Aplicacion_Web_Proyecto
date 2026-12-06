# INK & IRON Studio - Sistema Integrado

**Un estudio de tatuajes profesional con arquitectura modular integrada**

## 📋 Descripción del Proyecto

Sistema de gestión para estudio de tatuajes que integra:
- 🎨 **React**: Catálogo profesional de diseños y galería
- 📅 **Vue**: Sistema de reservas, cotización y asistente Gemini
- ⚙️ **Angular**: Panel administrativo para artistas
- 💳 **Lit**: Microfrontend independiente de pago simulado

## 🏗️ Arquitectura

```
┌─────────────────────────────────────────────────────────┐
│         CONTENEDORA VITE (Login + Menú)                │
│  (Autenticación Supabase + localStorage compartido)     │
└──────────────┬──────────────┬───────────────┬───────────┘
               │              │               │
        ┌──────▼────┐  ┌─────▼────┐  ┌──────▼────────┐
        │  REACT    │  │   VUE    │  │    ANGULAR    │
        │ Catálogo  │  │ Reservas │  │     Admin     │
        │   /react/ │  │  /vue/   │  │   /angular/   │
        └───────────┘  └──────────┘  └───────────────┘
                            │
                     ┌──────▼──────┐
                     │ PAGO · LIT  │
                     │  separado  │
                     └─────────────┘
                     SUPABASE (BD compartida)
```

## 🚀 Inicio Rápido

### Instalación
```bash
npm install
cd modulo-react && npm install && cd ..
cd modulo_vue && npm install && cd ..
cd modulo_angular && npm install && cd ..
cd modulo-pago && npm install && cd ..
```

### Desarrollo
```bash
# Desde la raíz: inicia la contenedora, React, Vue, Angular y el módulo de pago
npm run dev

# Abre http://localhost:5173/
```

### Build para Producción
```bash
npm run build
# Genera: dist/ con estructura de subcarpetas
```

### Instalar y probar sin conexión
El manifiesto y el service worker se activan en el build de producción, no con `npm run dev`.

```bash
npm run build
npm run preview
# Abre http://localhost:4173/
```

La contenedora y los recursos estáticos de React, Vue y Angular se pueden abrir desde sus copias locales. Las lecturas autenticadas de Supabase y las escrituras no se guardan en caché: las citas contienen datos privados y cualquier cambio requiere conexión.

## 🔐 Autenticación

### Flujo
1. Usuario ingresa en login de contenedora
2. Supabase autentica y devuelve token
3. La sesión de Supabase se persiste y renueva automáticamente en `localStorage`.
4. Los módulos comparten esa sesión bajo el mismo origen; el token renovado también se sincroniza con los módulos que aún usan peticiones REST.
5. No fijes el access token en un header global: eso impide usar el token renovado y produce errores `JWT expired`.

### Implementación en Módulos

**React (verificación de sesión):**
```typescript
const token = localStorage.getItem('token');
if (!token) window.location.href = '/';
```

**Vue (router/index.ts - navigation guard):**
```typescript
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token');
  if (!token) window.location.href = '/';
  next();
});
```

**Angular (Guard de ruta):**
```typescript
@Injectable()
export class AuthGuard implements CanActivate {
  canActivate() {
    if (!localStorage.getItem('token')) {
      window.location.href = '/';
      return false;
    }
    return true;
  }
}
```

## 📁 Estructura de Carpetas

```
repo-emprendimiento/
├── index.html              # Login + menú principal
├── main.ts                 # Punto de entrada Vite
├── vite.config.ts          # Configuración contenedora
├── package.json            # Dependencias raíz
│
├── lib/
│   ├── supabase.ts         # Cliente Supabase compartido
│   └── auth-utils.ts       # Utilidades de autenticación
│
├── modulo-react/           # Catálogo (Vite + React)
│   ├── index.html
│   ├── vite.config.ts      # base: '/react/'
│   ├── src/
│   │   ├── main.tsx
│   │   └── App.tsx         # HashRouter configurado
│   └── package.json
│
├── modulo_vue/             # Reservas (Vite + Vue)
│   ├── index.html
│   ├── vite.config.ts      # base: '/vue/'
│   ├── src/
│   │   ├── main.ts
│   │   ├── router/
│   │   │   └── index.ts    # createWebHashHistory
│   │   └── App.vue
│   └── package.json
│
├── modulo_angular/         # Admin (Angular CLI)
│   ├── src/
│   │   ├── index.html      # base: '/angular/'
│   │   ├── main.ts
│   │   └── app/
│   │       ├── app.config.ts # withHashLocation()
│   │       └── app.routes.ts
│   ├── angular.json
│   └── package.json
│
├── modulo-pago/            # Microfrontend Lit (servicio estático independiente)
│   ├── src/modulo-pago.ts
│   ├── vite.config.ts
│   └── package.json
│
└── dist/                   # Build final (estructura desplegable)
    ├── index.html
    ├── assets/
    ├── react/
    ├── vue/
    └── angular/
```

## 🔧 Configuración Importante

### 1. Vite Config React (`modulo-react/vite.config.ts`)
```typescript
export default defineConfig({
  plugins: [react()],
  base: '/react/',
  build: { outDir: '../dist/react' }
});
```

### 2. Vite Config Vue (`modulo_vue/vite.config.ts`)
```typescript
export default defineConfig({
  plugins: [vue()],
  base: '/vue/',
  build: { outDir: '../dist/vue' }
});
```

### 3. React Router (`modulo-react/src/App.tsx`)
```typescript
import { HashRouter } from 'react-router-dom';

export default function App() {
  return (
    <HashRouter>
      {/* rutas */}
    </HashRouter>
  );
}
```

### 4. Vue Router (`modulo_vue/src/router/index.ts`)
```typescript
import { createWebHashHistory } from 'vue-router';

const router = createRouter({
  history: createWebHashHistory('/vue/'),
  routes
});
```

### 5. Angular (`modulo_angular/src/app/app.config.ts`)
```typescript
import { withHashLocation } from '@angular/router';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withHashLocation())
  ]
};
```

## 📦 Dependencias Clave

- **Vite 5**: Build tool para contenedora, React y Vue
- **Angular 19**: Framework para admin
- **React 19**: Librería UI para catálogo
- **Vue 3**: Framework progresivo para reservas
- **Supabase**: Backend y autenticación
- **Tailwind CSS**: Estilos de la contenedora
- **React Router DOM**: Enrutamiento React (con HashRouter)
- **Vue Router**: Enrutamiento Vue (con createWebHashHistory)
- **Lit**: Componente web reutilizable para pagos simulados

## 🌐 Rutas de Producción

Cuando se despliega en producción, la estructura es:

- `https://app.example.com/` → Contenedora (login + menú)
- `https://app.example.com/#/` → Inicio
- `https://app.example.com/react/#/` → Catálogo React
- `https://app.example.com/vue/#/` → Reservas Vue
- `https://app.example.com/angular/#/` → Admin Angular

## 🔑 Variables de Entorno

Crear un único archivo `.env` en la raíz del proyecto. React y Vue lo comparten; el panel Angular recibe esos mismos datos desde la contenedora:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
# En producción: URL pública del archivo modulo-pago.js del servicio estático
VITE_PAYMENT_WIDGET_URL=https://tu-sitio-de-pago.onrender.com/modulo-pago.js
```

`VITE_PAYMENT_WIDGET_URL` no es una clave secreta. En desarrollo, el módulo de pago se carga desde `localhost:5177`.

## Cotización por imagen, citas y abonos

1. Verifica que `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` apunten al mismo proyecto de Supabase. En el SQL Editor de ese proyecto, aplica `supabase/schema.sql` solo si aún no existe el esquema base y después aplica `supabase/appointment-design-payment-chat-discounts.sql`. Este último también crea y carga con los tatuadores históricos la lista `artists`, además de asignar equitativamente las solicitudes automáticas. Si ya aplicaste una versión anterior de esa migración, vuelve a ejecutar la versión actualizada: está preparada para volver a correrse.
   - Para habilitar la administración de citas y la protección contra cambios obsoletos del taller de la semana 10, aplica también `supabase/admin-appointments-management.sql`. El panel guarda los cambios mediante RPC autenticadas; no requiere una política de actualización directa sobre `appointments`.
   - Para el Hito 3, aplica al final `supabase/hito3-payment.sql`. Esta migración habilita el registro del pago simulado y mantiene las citas pendientes hasta la revisión manual del admin.
   - Antes de publicar el catálogo actualizado, compila con `npm run build` y aplica `supabase/catalogo-hito3.sql` en el SQL Editor del mismo proyecto. Esta migración agrega precios referenciales y registra los 20 trabajos cuyas imágenes se incluyen en `modulo-react/public/catalog/`. Los precios marcados como estimados deben confirmarse con el estudio antes de cotizar.
   - El catálogo anterior guardado en el navegador se migra al catálogo compartido cuando el administrador inicia sesión y abre Catálogo; no borres los datos locales del navegador antes de esa migración.
   - Comprueba que la tabla `artists` tenga al menos un tatuador activo. La migración agrega los tres nombres históricos usados por el proyecto sin borrar los registros ya existentes.
2. Despliega la función y configura la clave en Supabase (requiere Supabase CLI y una cuenta del proyecto):
   ```bash
   supabase functions deploy analyze-tattoo
   supabase secrets set OPENAI_API_KEY=tu_clave
   supabase functions deploy tattoo-intake-assistant
   supabase secrets set GEMINI_API_KEY=tu_clave GEMINI_MODELO=gemini-3.1-flash-lite
   ```
   También puedes hacerlo desde el panel: **Edge Functions → Secrets → Add or replace secrets**. Escribe `GEMINI_API_KEY` en **Name**, pega la clave obtenida en Google AI Studio en **Value** y pulsa **Save**. La lista **Custom secrets** muestra el nombre y la fecha, nunca el valor. No pegues la clave en el chat, el código, Render ni variables `VITE_*`.
   No agregues `OPENAI_API_KEY` ni `GEMINI_API_KEY` a variables `VITE_*` ni al navegador. Las funciones de Supabase procesan las solicitudes de IA; el asistente solo propone campos y no crea citas.
3. En el panel admin, configura los datos de la cuenta para transferencias. El abono se calcula como el 25 % de la cotización provisional. El cliente puede adjuntar un comprobante de transferencia o usar el módulo de pago de prueba. Este último no realiza cargos y la cita queda pendiente hasta que el admin revise y confirme el pago.
4. Cliente y admin pueden negociar por el chat de la cita. Después del acuerdo, el admin crea un código de un solo uso con el precio final; al aplicarlo, el cliente ve el precio anterior y el nuevo.

La lectura de un comprobante no demuestra que la transferencia ocurrió; la confirmación de pagos de Banco Pichincha es manual en este flujo. La cotización de IA es orientativa y el tatuador confirma el precio final.

Para comprobar el flujo simulado usa únicamente las tarjetas ficticias que aparecen en el formulario. La tarjeta `4242 4242 4242 4242` simula aprobación y `4000 0000 0000 0002` simula rechazo; usa una fecha futura MM/AA y cualquier CVC de tres dígitos. No ingreses tarjetas reales.

### Cupón y referencia de campaña

Un enlace como `https://tu-sitio.onrender.com/vue/?ref=instagram#/` guarda el origen de campaña (`instagram`) en el navegador. Al enviar la siguiente reserva se aplica automáticamente `BIENVENIDA10`: descuenta 10 % del abono calculado, no del precio total del tatuaje. El origen se adjunta a esa solicitud y el cupón se consume al guardarla. No se instala una herramienta de analítica ni se registran páginas visitadas.

### Pruebas del asistente

Después de desplegar `tattoo-intake-assistant` y configurar `GEMINI_API_KEY` como secreto en Supabase, prueba la función con una sesión de un usuario de prueba. En PowerShell, reemplaza los valores de ejemplo localmente; no guardes ni compartas el token:

```powershell
$url = "https://TU-PROYECTO.supabase.co"
$anonKey = "TU-ANON-KEY"
$accessToken = "TOKEN-DE-SESION-DE-PRUEBA"
curl.exe -i -X POST "$url/functions/v1/tattoo-intake-assistant" `
  -H "apikey: $anonKey" `
  -H "Authorization: Bearer $accessToken" `
  -H "Content-Type: application/json" `
  --data-raw '{"text":"Quiero un tatuaje blackwork pequeño en el antebrazo, de 8 cm."}'
```

La respuesta correcta es JSON con `clientName`, `style`, `bodyArea`, `sizeCm` y `notes`. Sin sesión debe responder 401; una petición vacía autenticada debe responder 400. La prueba completa de imagen y audio se hace desde el formulario y requiere que la función esté desplegada. No se considera validado el servicio externo hasta ejecutar estas pruebas contra el proyecto Supabase real.

### Publicación en Render

1. Crea los dos Static Sites con el Blueprint [`render.yaml`](./render.yaml); consulta [`DEPLOY.md`](./DEPLOY.md) para los pasos y variables.
2. Configura `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `VITE_PAYMENT_WIDGET_URL` en el servicio principal. El último valor debe ser la URL pública que Render asignó al módulo, terminada en `/modulo-pago.js`; vuelve a desplegar la aplicación después de guardarlo.
3. El Blueprint configura `Access-Control-Allow-Origin: *` para el widget público, necesario para cargar el módulo JavaScript desde el origen de la app.
4. Aplica la migración SQL y despliega las funciones de Supabase antes de probar reservas con el asistente. Las claves de IA se configuran únicamente como secretos de Supabase, no en Render ni en el navegador.

La declaración de alcance y la matriz para registrar resultados reales están en [`docs/hito3_hoja.md`](./docs/hito3_hoja.md).

## 📱 Responsive Design

- ✅ Contenedora: Tailwind CSS (mobile-first)
- ✅ React: CSS Modules + Tailwind
- ✅ Vue: CSS scoped + Tailwind
- ✅ Angular: Material Design + Tailwind

## 🚢 Deploy en Render

El archivo [`render.yaml`](./render.yaml) configura la app y el widget de pago como dos Static Sites, incluyendo el encabezado CORS requerido por el módulo JavaScript. Sigue [`DEPLOY.md`](./DEPLOY.md) para ingresar las variables públicas de Supabase, registrar el dominio en Supabase Auth y verificar los flujos antes de anunciar el sitio.

Para validar localmente:
```bash
npm run check
npm run verify
npm run build
npm test --prefix modulo_angular -- --watch=false
```

## 📚 Decisiones y Aprendizajes

### División de Módulos
- **React** → Catálogo/Galería (reactividad rápida, componentes visuales)
- **Vue** → Reservas/Bookings (formularios, state management sencillo)
- **Angular** → Admin (estructura robusta, RxJS para datos complejos)

### Desafíos Técnicos
1. **Enrutamiento compartido** → Solucionado con Hash History (sin config de servidor)
2. **Autenticación compartida** → localStorage compartido bajo mismo dominio
3. **Build modular** → Script copy-dist.js organiza estructura

### Qué Harías Distinto
- Usar monorepo (Nx, Turbo) para mejor manejo de dependencias
- Implementar shared components library con Web Components
- Agregar E2E tests con Playwright
- Configurar CI/CD automático (GitHub Actions)
- Usar MCP (Micro Frontend) para mejor aislamiento

## 👥 Integrantes y Módulos

| Integrante | Módulo | Responsabilidades |
|-----------|--------|------------------|
| Jandry Paul | React | Catálogo, Galería |
| Rosanna Annabell | Vue | Reservas, Bookings |
| Jose Gabriel | Angular | Admin, Gestión |

## 📞 Soporte

Para preguntas técnicas sobre la integración, revisar `/docs` o contactar al equipo.

---

**Última actualización**: Julio 2026 | **Versión**: 1.0.0
