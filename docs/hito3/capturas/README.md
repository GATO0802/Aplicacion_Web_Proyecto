# Capturas de respaldo del Hito 3

Esta carpeta debe contener capturas auténticas de la versión publicada que se demostrará. La existencia de esta guía no significa que las capturas estén completas. No se deben fabricar imágenes ni reutilizar capturas de otro taller como si fueran evidencia del Hito 3.

## Evidencias que exige la guía de turnos

| Archivo sugerido | Qué debe quedar visible |
| --- | --- |
| `00-estado-git.png` | Terminal en la rama principal, `git status` limpio y `git log -1` del commit que corresponde al producto publicado. |
| `01-offline-sincronizacion-conflicto.png` | Cambiar el estado de una cita existente como admin sin conexión, recargar, cambiar ese mismo estado desde la segunda sesión online, reconectar la primera ventana y dejar visible el conflicto sin sobrescritura. |
| `02-pago-teclado-cupon-bloqueo.png` | Flujo de pago solo con teclado, monto antes/después del cupón, estado final; después, el comportamiento de la aplicación con la URL del módulo bloqueada y una vista adicional abierta. |
| `03-asistente-propuesta-bloqueo-guardado.png` | Propuesta del asistente antes de confirmar y petición en Red; luego, función bloqueada, formulario completado manualmente y guardado. |
| `04-tarea-solo-teclado.png` | Tarea sorteada completada sin mouse y resultado final visible. |
| `05-lector-pantalla-validacion.png` | Tarea sorteada con lector de pantalla y mensaje accesible al enviar vacío un campo obligatorio. |
| `06-pregunta-de-cambio.png` | Archivo y líneas señaladas para la opción A, B o C que se sortee. |
| `07-defensa.png` | Función o líneas señaladas para la pregunta de defensa. |

## Estado actual

- **Pendientes:** las ocho capturas de respaldo de esta lista no están en esta carpeta.
- Las imágenes existentes en `docs/taller13/capturas/` documentan otro taller y no prueban estos pasos.
- La cola de cambios de estado offline está implementada localmente, pero aún no se ha validado con dos sesiones, un ID real y el despliegue publicado. No hay sincronización offline para crear reservas ni subir archivos.
- Las capturas de pago, asistente, teclado, lector de pantalla y código también deben corresponder al commit publicado; las pruebas locales parciales no reemplazan la evidencia final.

Antes de guardar una captura, ocultar tokens, claves, datos personales y contraseñas. Usar cuentas y registros inventados para demostración. Mantener el ID real de prueba y las credenciales de demostración únicamente en la hoja final protegida según las instrucciones del curso.
