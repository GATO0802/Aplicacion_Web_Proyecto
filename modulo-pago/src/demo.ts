import './modulo-pago';

const eventList = document.querySelector<HTMLOListElement>('#eventos');
if (!eventList) throw new Error('No se encontró la lista de eventos de la demostración.');

for (const eventName of ['pago-completado', 'pago-rechazado']) {
  document.addEventListener(eventName, event => {
    const item = document.createElement('li');
    item.textContent = `${eventName}: ${JSON.stringify((event as CustomEvent<unknown>).detail)}`;
    eventList.append(item);
  });
}
