<template>
  <main class="privacy-page">
    <h1>Aviso de privacidad</h1>
    <p>Este aviso explica qué información se usa al solicitar una cita en INK &amp; IRON.</p>

    <section>
      <h2>Qué datos pedimos</h2>
      <p>
        Para gestionar una reserva usamos el nombre, correo de tu cuenta, fecha, horario, detalles del diseño y el
        tatuador. Si adjuntas una referencia o un comprobante, también se almacena el archivo. Si llegaste mediante una
        campaña, guardamos el origen de esa referencia junto a la solicitud. El consentimiento de contacto para una
        encuesta es opcional. Mientras completas el formulario, el navegador conserva temporalmente un borrador de
        algunos campos en el almacenamiento de sesión; se elimina al enviar la cita o al cerrar la pestaña.
      </p>
    </section>

    <section>
      <h2>Para qué los usamos</h2>
      <p>
        Usamos tus datos para cotizar, gestionar el horario, revisar el abono, comunicarnos sobre la cita y conservar
        su historial. Si aceptas la casilla opcional del formulario, podremos enviarte un solo correo para pedir
        comentarios sobre la experiencia.
      </p>
    </section>

    <section>
      <h2>Quién los ve</h2>
      <p>
        El administrador del estudio puede consultar los datos necesarios para atender la cita. La información y
        archivos de la reserva se guardan en Supabase. Los servicios de IA reciben únicamente el contenido que envías
        para solicitar sus propuestas.
      </p>
    </section>

    <section>
      <h2>Analítica</h2>
      <p>
        No hay una herramienta de analítica de terceros instalada en este sitio. Si llegas mediante un enlace que
        contiene un origen de campaña (por ejemplo, <code>?ref=instagram</code>), guardamos ese origen en la solicitud
        para saber qué enlace generó la reserva; no registra por sí solo las páginas que visitas.
      </p>
    </section>

    <section>
      <h2>Inteligencia artificial</h2>
      <p>
        Si usas el asistente, el texto, audio y foto seleccionados se envían a Google Gemini a través de una función de
        Supabase para proponer datos de la reserva. Si solicitas una cotización por imagen, la foto se envía además al
        servicio de análisis de diseños configurado por el estudio. Las respuestas son propuestas y debes revisarlas.
        No envíes imágenes de otras personas ni información sensible. Puedes completar la reserva sin el asistente.
      </p>
    </section>

    <section>
      <h2>Contacto</h2>
      <p>
        El contacto para pedir comentarios es opcional y requiere que marques expresamente la casilla del formulario.
        Si no la marcas, no utilizaremos tu correo para esa encuesta. Para consultar o corregir una solicitud existente,
        inicia sesión y comunícate con el estudio desde el chat de la cita.
      </p>
    </section>

    <section>
      <h2>Pagos</h2>
      <p>
        El pago simulado es solo una demostración académica: no se conecta a un banco ni realiza cargos. Usa únicamente
        los números ficticios indicados en el formulario y no ingreses tarjetas reales. El sitio no guarda los números
        de tarjeta, vencimiento ni CVC. La transferencia bancaria requiere que el admin revise el comprobante.
      </p>
    </section>

    <router-link to="/">Volver a la reserva</router-link>
  </main>
</template>

<style scoped>
.privacy-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 28px 20px;
  color: #f5f5f5;
  line-height: 1.65;
}

h1,
h2 {
  color: #fff;
}

section {
  margin: 24px 0;
  padding: 18px;
  border: 1px solid #29292e;
  border-radius: 8px;
  background: #1a1a1e;
}

a {
  color: #ff7777;
}
</style>
