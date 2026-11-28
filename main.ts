/**
 * @file main.ts
 * @description Punto de entrada de la contenedora Vite vanilla-ts
 * 
 * La lógica principal reside en index.html como scripts inline
 * Este archivo sirve como punto de entrada de Vite
 */

// Verificación de compatibilidad del navegador
if (!localStorage) {
    console.error('LocalStorage no está disponible. El sistema requiere localStorage.');
    alert('Tu navegador no soporta localStorage. Por favor, usa un navegador moderno.');
}

console.log('🎨 INK & IRON - Sistema integrado cargado');
console.log('📦 Módulos disponibles: React (Catálogo), Vue (Reservas), Angular (Admin)');

interface OfflineStatus {
    online: boolean;
    cachedAt: string | null;
}

function mostrarEstadoSinConexion(status: OfflineStatus): void {
    const notice = document.getElementById('offline-copy-status');
    if (!notice) return;

    if (status.online || !status.cachedAt) {
        notice.hidden = true;
        notice.textContent = '';
        return;
    }

    const cachedAt = new Date(status.cachedAt);
    if (Number.isNaN(cachedAt.getTime())) {
        notice.hidden = true;
        notice.textContent = '';
        return;
    }

    const formattedDate = new Intl.DateTimeFormat('es-EC', {
        dateStyle: 'medium',
        timeStyle: 'short'
    }).format(cachedAt);
    notice.textContent = `Sin conexión. Mostrando una copia guardada el ${formattedDate}.`;
    notice.hidden = false;
}

export function registerServiceWorker(): void {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

    const requestOfflineStatus = (): void => {
        const controller = navigator.serviceWorker.controller;
        if (!controller) return;

        const channel = new MessageChannel();
        channel.port1.onmessage = (event: MessageEvent<OfflineStatus>) => {
            mostrarEstadoSinConexion(event.data);
            channel.port1.close();
        };
        controller.postMessage({ type: 'CHECK_OFFLINE_STATUS' }, [channel.port2]);
    };

    navigator.serviceWorker.addEventListener('message', (event: MessageEvent<OfflineStatus>) => {
        mostrarEstadoSinConexion(event.data);
    });
    navigator.serviceWorker.addEventListener('controllerchange', requestOfflineStatus, { once: true });
    window.addEventListener('online', requestOfflineStatus);
    window.addEventListener('offline', requestOfflineStatus);

    void navigator.serviceWorker.register('/sw.js')
        .then(requestOfflineStatus)
        .catch((error: unknown) => {
            console.error('No se pudo registrar el service worker:', error);
        });
}

