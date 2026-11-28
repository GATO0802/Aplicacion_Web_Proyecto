# Taller 13 · Pendientes de evidencia manual

Completé las verificaciones técnicas y las pruebas manuales en Brave (Chromium). En DevTools confirmé el manifiesto y `sw.js` activo (`#512`). Registré únicamente los resultados observados:

1. [x] Ejecutar `npm run build` y `npm run preview`; abrir `http://localhost:4173`.
2. [x] Revisar Aplicación → Manifiesto y guardar `capturas/manifiesto.png`.
3. [x] Confirmar `sw.js` activo y ejecutándose (versión `#512`) y guardar `capturas/service_worker.png`.
4. [x] Ejecutar los casos 1–5 descritos en `casos.md`. En el caso 5, el intento de guardar sin conexión produjo `Failed to fetch`; al reconectar y recargar, confirmé que la cita seguía Pendiente. Evidencias: `capturas/caso5.png` y `capturas/caso5_verificacion_online.png`.
5. [x] Comprobar el aviso sin conexión y que desaparezca al volver a conectarme y recargar. Guardé `capturas/reto_sin_red.png` y `capturas/reto_con_red.png`.
6. [x] Confirmar que la sesión no se restaura tras cerrar sesión y recargar sin red. Se mostró la pantalla de acceso sin datos privados; evidencia: `capturas/sesion_cerrada_sin_red.png`.

No se ejecutó el caso de las citas con datos reales en este entorno ni se han agregado imágenes de evidencia ficticias.
