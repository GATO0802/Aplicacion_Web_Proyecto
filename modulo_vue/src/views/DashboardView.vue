<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
    AUTO_ASSIGN_ARTIST,
    analyzeTattooDesign,
    assistTattooIntake,
    createAppointment,
    getActiveArtists,
    getArtistSchedule,
    getPaymentSettings,
    type Artist,
    type PaymentSettings,
    type TattooAnalysis,
    type TattooIntakeProposal
} from '../services/clientPortal';
import { calculateDepositBreakdown, estimateTattooPrice, isFullBackArea, isValidTattooSize, type TattooPriceEstimate } from '../services/tattooQuote';
import { getCatalogDesigns, type CatalogDesign } from '../../../lib/tattoo-catalog';
import PaymentWidget from '../components/PaymentWidget.vue';
import { consumeReferralCoupon, receiveReferralCoupon, type ReferralCoupon } from '../services/referralCoupon';

const route = useRoute();
const esAdmin = computed(() => localStorage.getItem('user_role') === 'admin');

// Campos del simulador de cotización
const cliente = ref<string>('');
const artista = ref<string>(AUTO_ASSIGN_ARTIST);
const estilo = ref<string>('');
const fecha = ref<string>(new Date().toISOString().split('T')[0]);
const tamanoCm = ref<number>(0);
const zonaCuerpo = ref<string>('Espalda');
const notas = ref<string>('');
const notasManuales = ref<string>('');
const notasAsistente = ref<string>('');
const precioSimulado = ref<number | null>(null);
const rangoCotizado = ref<TattooPriceEstimate | null>(null);
const imagenDiseno = ref<File | null>(null);
const imagenPreviewUrl = ref('');
const analisisImagen = ref<TattooAnalysis | null>(null);
const disenosCatalogo = ref<CatalogDesign[]>([]);
const disenoCatalogoId = ref('');
const cargandoCatalogo = ref(false);
const errorImagen = ref('');
const avisoCotizacion = ref('');
const analizandoImagen = ref(false);
const errorCotizacion = ref('');
const manualBooking = ref(false);
const imagenComprobante = ref<File | null>(null);
const nombreComprobante = ref('');
const datosPago = ref<PaymentSettings | null>(null);
const errorDatosPago = ref('');
const cargandoDatosPago = ref(false);
const paymentMethod = ref<'transfer' | 'simulated'>('transfer');
const simulatedPayment = ref<{ amount: number; coupon: string | null; reference: string } | null>(null);
const simulatedPaymentMessage = ref('');
const referralCoupon = ref<ReferralCoupon | null>(esAdmin.value ? null : receiveReferralCoupon());
const feedbackContactConsent = ref(false);
const assistantText = ref('');
const assistantAudio = ref<Blob | null>(null);
const assistantRecording = ref(false);
const assistantLoading = ref(false);
const assistantMessage = ref('');
const paymentOrder = ref(crypto.randomUUID());
let assistantRecorder: MediaRecorder | null = null;
let assistantAudioStream: MediaStream | null = null;

// Campos del formulario de agendamiento lateral
const agendaCliente = ref<string>('');
const agendaFecha = ref<string>(new Date().toISOString().split('T')[0]);
const agendaArtista = ref<string>('');
const agendaHora = ref<string>('');
const agendaEstilo = ref<string>('');
const agendaZonaCuerpo = ref<string>('');
const agendaTamanoCm = ref<number>(0);
const agendaObservaciones = ref<string>('');
const agendaEstado = ref<'pendiente' | 'confirmada' | 'completada' | 'cancelada'>('pendiente');
const agendaPrecioManual = ref<number>(0);
const horariosOcupados = ref<Array<{ start_time: string; duration_minutes: number }>>([]);
const horariosPorArtista = ref<Record<string, Array<{ start_time: string; duration_minutes: number }>>>({});
const disponibilidadError = ref('');
const cargandoHorarios = ref(false);
const tatuadores = ref<Artist[]>([]);
const cargandoTatuadores = ref(true);
const errorTatuadores = ref('');
const asignacionAutomatica = computed(() => artista.value === AUTO_ASSIGN_ARTIST);

interface AppointmentDraft {
    cliente: string;
    artista: string;
    estilo: string;
    fecha: string;
    tamanoCm: number;
    zonaCuerpo: string;
    notas: string;
    notasManuales?: string;
    notasAsistente?: string;
    disenoCatalogoId: string;
    agendaCliente: string;
    agendaFecha: string;
    agendaArtista: string;
    agendaHora: string;
    agendaEstilo: string;
    agendaZonaCuerpo: string;
    agendaObservaciones: string;
    agendaEstado: 'pendiente' | 'confirmada' | 'completada' | 'cancelada';
    agendaPrecioManual: number;
    feedbackContactConsent?: boolean;
}

const usuarioBorrador = localStorage.getItem('user_email')?.toLowerCase() || 'anonimo';
const BORRADOR_CITA_KEY = `inkiron.cita.borrador.${esAdmin.value ? 'admin' : 'cliente'}.${usuarioBorrador}`;
const ESTADOS_CITA = new Set(['pendiente', 'confirmada', 'completada', 'cancelada']);

function readAppointmentDraft(): AppointmentDraft | null {
    const saved = sessionStorage.getItem(BORRADOR_CITA_KEY);
    if (saved === null) return null;

    let draft: unknown;
    try {
        draft = JSON.parse(saved);
    } catch {
        sessionStorage.removeItem(BORRADOR_CITA_KEY);
        return null;
    }

    if (
        typeof draft !== 'object' ||
        draft === null ||
        !('cliente' in draft) ||
        !('artista' in draft) ||
        !('estilo' in draft) ||
        !('fecha' in draft) ||
        !('tamanoCm' in draft) ||
        !('zonaCuerpo' in draft) ||
        !('notas' in draft) ||
        !('disenoCatalogoId' in draft) ||
        !('agendaCliente' in draft) ||
        !('agendaFecha' in draft) ||
        !('agendaArtista' in draft) ||
        !('agendaHora' in draft) ||
        !('agendaEstilo' in draft) ||
        !('agendaZonaCuerpo' in draft) ||
        !('agendaObservaciones' in draft) ||
        !('agendaEstado' in draft) ||
        !('agendaPrecioManual' in draft)
    ) {
        sessionStorage.removeItem(BORRADOR_CITA_KEY);
        return null;
    }

    const value = draft as AppointmentDraft;
    if ('feedbackContactConsent' in value && typeof value.feedbackContactConsent !== 'boolean') {
        sessionStorage.removeItem(BORRADOR_CITA_KEY);
        return null;
    }
    if (
        ('notasManuales' in value && typeof value.notasManuales !== 'string')
        || ('notasAsistente' in value && typeof value.notasAsistente !== 'string')
    ) {
        sessionStorage.removeItem(BORRADOR_CITA_KEY);
        return null;
    }
    const textFields: Array<keyof AppointmentDraft> = [
        'cliente', 'artista', 'estilo', 'fecha', 'zonaCuerpo', 'notas',
        'disenoCatalogoId', 'agendaCliente', 'agendaFecha', 'agendaArtista',
        'agendaHora', 'agendaEstilo', 'agendaZonaCuerpo', 'agendaObservaciones'
    ];
    if (
        textFields.some(field => typeof value[field] !== 'string') ||
        !isValidTattooSize(value.tamanoCm, value.zonaCuerpo) ||
        !Number.isFinite(value.agendaPrecioManual) ||
        value.agendaPrecioManual < 0 ||
        !ESTADOS_CITA.has(value.agendaEstado)
    ) {
        sessionStorage.removeItem(BORRADOR_CITA_KEY);
        return null;
    }

    return value;
}

const borradorGuardado = readAppointmentDraft();
if (borradorGuardado) {
    cliente.value = borradorGuardado.cliente;
    artista.value = borradorGuardado.artista;
    estilo.value = borradorGuardado.estilo;
    fecha.value = borradorGuardado.fecha;
    tamanoCm.value = borradorGuardado.tamanoCm;
    zonaCuerpo.value = borradorGuardado.zonaCuerpo;
    notas.value = borradorGuardado.notas;
    notasManuales.value = borradorGuardado.notasManuales ?? borradorGuardado.notas;
    notasAsistente.value = borradorGuardado.notasAsistente ?? '';
    disenoCatalogoId.value = borradorGuardado.disenoCatalogoId;
    agendaCliente.value = borradorGuardado.agendaCliente;
    agendaFecha.value = borradorGuardado.agendaFecha;
    agendaArtista.value = borradorGuardado.agendaArtista;
    agendaHora.value = borradorGuardado.agendaHora;
    agendaEstilo.value = borradorGuardado.agendaEstilo;
    agendaZonaCuerpo.value = borradorGuardado.agendaZonaCuerpo;
    agendaObservaciones.value = borradorGuardado.agendaObservaciones;
    agendaEstado.value = borradorGuardado.agendaEstado;
    agendaPrecioManual.value = borradorGuardado.agendaPrecioManual;
    feedbackContactConsent.value = borradorGuardado.feedbackContactConsent ?? false;
}

watch(
    [
        cliente, artista, estilo, fecha, tamanoCm, zonaCuerpo, notas, notasManuales, notasAsistente, disenoCatalogoId,
        agendaCliente, agendaFecha, agendaArtista, agendaHora, agendaEstilo,
        agendaZonaCuerpo, agendaObservaciones, agendaEstado, agendaPrecioManual,
        feedbackContactConsent
    ],
    () => {
        const draft: AppointmentDraft = {
            cliente: cliente.value,
            artista: artista.value,
            estilo: estilo.value,
            fecha: fecha.value,
            tamanoCm: tamanoCm.value,
            zonaCuerpo: zonaCuerpo.value,
            notas: notas.value,
            notasManuales: notasManuales.value,
            notasAsistente: notasAsistente.value,
            disenoCatalogoId: disenoCatalogoId.value,
            agendaCliente: agendaCliente.value,
            agendaFecha: agendaFecha.value,
            agendaArtista: agendaArtista.value,
            agendaHora: agendaHora.value,
            agendaEstilo: agendaEstilo.value,
            agendaZonaCuerpo: agendaZonaCuerpo.value,
            agendaObservaciones: agendaObservaciones.value,
            agendaEstado: agendaEstado.value,
            agendaPrecioManual: agendaPrecioManual.value,
            feedbackContactConsent: feedbackContactConsent.value
        };
        sessionStorage.setItem(BORRADOR_CITA_KEY, JSON.stringify(draft));
    },
    { flush: 'sync' }
);

function mensajeError(error: unknown, fallback: string): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
        return error.message;
    }
    return fallback;
}

function capitalizarPrimeraLetra(valor: string): string {
    const texto = valor.trim();
    return texto ? texto.charAt(0).toLocaleUpperCase('es-EC') + texto.slice(1) : '';
}

function actualizarNotasManuales(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    notasManuales.value = value;
    notasAsistente.value = '';
    notas.value = value;
}

function capitalizarNotas(): void {
    const currentNotes = notas.value.trim();
    const assistantNotes = notasAsistente.value.trim();
    if (assistantNotes && currentNotes.endsWith(assistantNotes)) {
        const manualNotes = currentNotes.slice(0, -assistantNotes.length).trim();
        notasManuales.value = capitalizarPrimeraLetra(manualNotes);
        notasAsistente.value = capitalizarPrimeraLetra(assistantNotes);
        notas.value = [notasManuales.value, notasAsistente.value].filter(Boolean).join('\n');
        return;
    }

    notasManuales.value = capitalizarPrimeraLetra(currentNotes);
    notasAsistente.value = '';
    notas.value = notasManuales.value;
}

const disenoCatalogoSeleccionado = computed(() => disenosCatalogo.value.find(diseno => diseno.id === disenoCatalogoId.value) ?? null);
const disenoH3Seleccionado = computed(() => disenoCatalogoSeleccionado.value?.id.toLowerCase() === 'h-3');

function seleccionarImagen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    precioSimulado.value = null;
    rangoCotizado.value = null;
    analisisImagen.value = null;
    errorImagen.value = '';
    avisoCotizacion.value = '';
    errorCotizacion.value = '';
    limpiarComprobante();
    simulatedPayment.value = null;
    simulatedPaymentMessage.value = '';
    paymentOrder.value = crypto.randomUUID();
    imagenDiseno.value = file;
    disenoCatalogoId.value = '';

    if (imagenPreviewUrl.value) URL.revokeObjectURL(imagenPreviewUrl.value);
    imagenPreviewUrl.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        errorImagen.value = 'Elige una imagen JPG, PNG o WebP.';
        imagenDiseno.value = null;
        input.value = '';
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        errorImagen.value = 'La imagen no debe superar 5 MB.';
        imagenDiseno.value = null;
        input.value = '';
        return;
    }

    imagenPreviewUrl.value = URL.createObjectURL(file);
}

function seleccionarDisenoCatalogo(event?: Event): void {
    precioSimulado.value = null;
    rangoCotizado.value = null;
    analisisImagen.value = null;
    errorImagen.value = '';
    avisoCotizacion.value = '';
    errorCotizacion.value = '';
    limpiarComprobante();
    simulatedPayment.value = null;
    simulatedPaymentMessage.value = '';
    paymentOrder.value = crypto.randomUUID();
    imagenDiseno.value = null;
    if (imagenPreviewUrl.value) URL.revokeObjectURL(imagenPreviewUrl.value);
    imagenPreviewUrl.value = '';
    const imageInput = document.querySelector<HTMLInputElement>('#imagen-diseno');
    if (imageInput) imageInput.value = '';
    const typedId = event
        ? (event.target as HTMLInputElement).value.trim()
        : disenoCatalogoId.value.trim();
    disenoCatalogoId.value = typedId;
    const matchingDesign = disenosCatalogo.value.find(diseno => diseno.id.toLowerCase() === typedId.toLowerCase());
    if (matchingDesign && matchingDesign.id !== disenoCatalogoId.value) {
        disenoCatalogoId.value = matchingDesign.id;
    }
    if (disenoCatalogoSeleccionado.value && !estilo.value.trim()) {
        estilo.value = disenoCatalogoSeleccionado.value.style;
    }
}

function seleccionarComprobante(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    imagenComprobante.value = null;
    nombreComprobante.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
        errorCotizacion.value = 'El comprobante debe ser JPG, PNG, WebP o PDF.';
        input.value = '';
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        errorCotizacion.value = 'El comprobante no debe superar 5 MB.';
        input.value = '';
        return;
    }
    imagenComprobante.value = file;
    nombreComprobante.value = file.name;
    errorCotizacion.value = '';
}

function limpiarComprobante(): void {
    imagenComprobante.value = null;
    nombreComprobante.value = '';
    const input = document.querySelector<HTMLInputElement>('#comprobante-abono');
    if (input) input.value = '';
}

onUnmounted(() => {
    if (imagenPreviewUrl.value) URL.revokeObjectURL(imagenPreviewUrl.value);
    if (assistantRecorder?.state === 'recording') assistantRecorder.stop();
    assistantAudioStream?.getTracks().forEach(track => track.stop());
});

watch([tamanoCm, zonaCuerpo, estilo, disenoCatalogoId], () => {
    precioSimulado.value = null;
    rangoCotizado.value = null;
    analisisImagen.value = null;
    avisoCotizacion.value = '';
    simulatedPayment.value = null;
    simulatedPaymentMessage.value = '';
    paymentOrder.value = crypto.randomUUID();
    limpiarComprobante();
});

watch(paymentMethod, () => {
    simulatedPayment.value = null;
    simulatedPaymentMessage.value = '';
    if (paymentMethod.value === 'simulated') {
        limpiarComprobante();
    }
});

async function proponerDatosCita(): Promise<void> {
    if (assistantLoading.value) return;
    assistantLoading.value = true;
    assistantMessage.value = 'La IA está preparando una propuesta; revisa los campos antes de continuar.';
    try {
        const proposal: TattooIntakeProposal = await assistTattooIntake(
            assistantText.value,
            imagenDiseno.value,
            assistantAudio.value
        );
        const filled: string[] = [];
        if (proposal.clientName) {
            cliente.value = proposal.clientName;
            agendaCliente.value = proposal.clientName;
            filled.push('nombre');
        }
        if (proposal.style) {
            estilo.value = proposal.style;
            filled.push('estilo');
        }
        if (proposal.bodyArea) {
            zonaCuerpo.value = proposal.bodyArea;
            filled.push('zona del cuerpo');
        }
        const proposedSize = proposal.sizeCm.trim() ? Number(proposal.sizeCm) : Number.NaN;
        if (Number.isInteger(proposedSize) && isValidTattooSize(proposedSize, proposal.bodyArea || zonaCuerpo.value)) {
            tamanoCm.value = proposedSize;
            filled.push('tamaño');
        }
        if (proposal.notes) {
            filled.push('notas');
        }
        notasAsistente.value = proposal.notes.trim();
        notas.value = [notasManuales.value.trim(), notasAsistente.value].filter(Boolean).join('\n');
        if (!filled.length) {
            assistantMessage.value = 'No se encontró información suficiente para llenar los campos. Complétalos manualmente.';
        } else {
            assistantMessage.value = `Propuesta aplicada en: ${filled.join(', ')}. Revísala y corrígela si hace falta; no se envió ninguna cita.`;
        }
        assistantText.value = '';
        assistantAudio.value = null;
    } catch (error) {
        console.error('No se pudo proponer los datos de la cita:', error);
        assistantMessage.value = error instanceof Error
            ? error.message
            : 'No se pudo usar el asistente. Completa el formulario manualmente.';
    } finally {
        assistantLoading.value = false;
    }
}

async function toggleAssistantRecording(): Promise<void> {
    if (assistantRecorder) {
        assistantRecorder.stop();
        return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        assistantMessage.value = 'Este navegador no permite grabar audio. Puedes escribir la descripción o adjuntar una foto.';
        return;
    }
    try {
        assistantAudioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks: Blob[] = [];
        assistantRecorder = new MediaRecorder(assistantAudioStream);
        assistantRecorder.ondataavailable = event => {
            if (event.data.size) chunks.push(event.data);
        };
        assistantRecorder.onstop = () => {
            const audio = new Blob(chunks, { type: assistantRecorder?.mimeType || 'audio/webm' });
            assistantAudioStream?.getTracks().forEach(track => track.stop());
            assistantAudioStream = null;
            assistantRecorder = null;
            assistantRecording.value = false;
            if (audio.size > 5 * 1024 * 1024) {
                assistantAudio.value = null;
                assistantMessage.value = 'El audio supera 5 MB. Graba uno más corto.';
                return;
            }
            assistantAudio.value = audio;
            assistantMessage.value = 'Audio listo. Pulsa “Proponer con IA” para revisar los datos sugeridos.';
        };
        assistantRecorder.start();
        assistantRecording.value = true;
        assistantMessage.value = 'Grabando... pulsa “Detener grabación” al terminar.';
    } catch (error) {
        console.error('No se pudo iniciar la grabación:', error);
        assistantAudioStream?.getTracks().forEach(track => track.stop());
        assistantAudioStream = null;
        assistantMessage.value = 'No se pudo acceder al micrófono. Escribe la descripción o adjunta una foto.';
    }
}

function registrarPagoSimulado(payment: { pedido: string; monto: number; cupon: string | null; referencia: string }): void {
    if (
        payment.pedido !== paymentOrder.value
        || payment.monto !== montoAbono.value
        || payment.cupon !== (referralCoupon.value?.code ?? null)
    ) {
        simulatedPayment.value = null;
        simulatedPaymentMessage.value = 'El pago no coincide con la cotización actual. Vuelve a simularlo.';
        return;
    }
    simulatedPayment.value = { amount: payment.monto, coupon: payment.cupon, reference: payment.referencia };
    simulatedPaymentMessage.value = 'Pago de prueba listo. La cita quedará pendiente hasta la revisión del admin.';
}

const resumenCotizacion = computed(() => [
    cliente.value ? `Cliente: ${cliente.value}` : 'Cliente sin definir',
    `Tatuador: ${artista.value === AUTO_ASSIGN_ARTIST ? 'Asignación automática' : artista.value}`,
    `Estilo: ${estilo.value}`,
    `Fecha: ${fecha.value}`,
    `Zona: ${zonaCuerpo.value}`
].join(' · '));

const agendaPrecioAutomatico = computed(() => {
    if (!rangoCotizado.value) return 0;
    return Number(((rangoCotizado.value.min + rangoCotizado.value.max) / 2).toFixed(2));
});

const agendaPrecio = computed(() => esAdmin.value ? agendaPrecioManual.value : agendaPrecioAutomatico.value);
const detalleAbono = computed(() => calculateDepositBreakdown(
    agendaPrecioAutomatico.value,
    referralCoupon.value?.code ?? null
));
const montoAbono = computed(() => detalleAbono.value.total);

const duracionEstimada = computed(() => {
    const size = esAdmin.value ? tamanoCm.value : agendaTamanoCm.value;
    const area = esAdmin.value ? zonaCuerpo.value : agendaZonaCuerpo.value;
    if (size === 0 && isFullBackArea(area)) return 180;
    if (size <= 10) return 60;
    if (size <= 20) return 90;
    if (size <= 30) return 120;
    return 180;
});

const opcionesHorario = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'];

function minutosDesdeHora(hora: string): number {
    const [horas, minutos] = hora.slice(0, 5).split(':').map(Number);
    return horas * 60 + minutos;
}

const horariosDisponibles = computed(() => opcionesHorario.filter(hora => {
    const inicio = minutosDesdeHora(hora);
    const fin = inicio + duracionEstimada.value;
    if (fin > 18 * 60) return false;
    if (asignacionAutomatica.value) {
        return tatuadores.value.some(tatuador => {
            const ocupados = horariosPorArtista.value[tatuador.name] ?? [];
            return !ocupados.some(cita => {
                const ocupadoInicio = minutosDesdeHora(cita.start_time);
                const ocupadoFin = ocupadoInicio + cita.duration_minutes;
                return inicio < ocupadoFin && fin > ocupadoInicio;
            });
        });
    }
    return !horariosOcupados.value.some(cita => {
        const ocupadoInicio = minutosDesdeHora(cita.start_time);
        const ocupadoFin = ocupadoInicio + cita.duration_minutes;
        return inicio < ocupadoFin && fin > ocupadoInicio;
    });
}));

async function cargarDisponibilidad(): Promise<void> {
    agendaHora.value = '';
    disponibilidadError.value = '';
    if (!agendaArtista.value.trim() || !agendaFecha.value) {
        horariosOcupados.value = [];
        return;
    }

    cargandoHorarios.value = true;
    try {
        if (agendaArtista.value === AUTO_ASSIGN_ARTIST) {
            const schedules = await Promise.all(tatuadores.value.map(async tatuador => [
                tatuador.name,
                await getArtistSchedule(tatuador.name, agendaFecha.value)
            ] as const));
            horariosPorArtista.value = Object.fromEntries(schedules);
            horariosOcupados.value = [];
        } else {
            horariosPorArtista.value = {};
            horariosOcupados.value = await getArtistSchedule(agendaArtista.value, agendaFecha.value);
        }
    } catch {
        disponibilidadError.value = 'No se pudo consultar la disponibilidad. Intenta nuevamente.';
        horariosOcupados.value = [];
        horariosPorArtista.value = {};
    } finally {
        cargandoHorarios.value = false;
    }
}

watch([agendaArtista, agendaFecha], cargarDisponibilidad);

watch(fecha, (nuevaFecha) => {
    agendaFecha.value = nuevaFecha;
});

watch(artista, (nuevoTatuador) => {
    agendaArtista.value = nuevoTatuador;
});

onMounted(async () => {
    const results = await Promise.allSettled([
        getActiveArtists(),
        getCatalogDesigns()
    ]);
    if (results[0].status === 'fulfilled') tatuadores.value = results[0].value;
    else errorTatuadores.value = mensajeError(results[0].reason, 'No se pudo cargar la lista de tatuadores.');
    cargandoTatuadores.value = false;
    if (!esAdmin.value && !agendaArtista.value) {
        agendaArtista.value = AUTO_ASSIGN_ARTIST;
    }
    if (tatuadores.value.length) {
        void cargarDisponibilidad();
    }
    if (results[1].status === 'fulfilled') {
        disenosCatalogo.value = results[1].value;
        const selectedId = typeof route.query.designId === 'string' ? route.query.designId : '';
        if (selectedId && disenosCatalogo.value.some(diseno => diseno.id === selectedId)) {
            disenoCatalogoId.value = selectedId;
        }
    } else {
        errorImagen.value = mensajeError(results[1].reason, 'No se pudo cargar el catálogo.');
    }
    cargandoCatalogo.value = false;

    if (!esAdmin.value) {
        cargandoDatosPago.value = true;
        try {
            datosPago.value = await getPaymentSettings();
        } catch (error) {
            errorDatosPago.value = error instanceof Error ? error.message : 'No se pudieron cargar los datos de pago.';
        } finally {
            cargandoDatosPago.value = false;
        }
    }
});

function copiarDatosSimuladorACita(): void {
    agendaCliente.value = cliente.value.trim();
    agendaFecha.value = fecha.value;
    agendaArtista.value = artista.value.trim();
    agendaEstilo.value = estilo.value.trim();
    agendaZonaCuerpo.value = zonaCuerpo.value;
    agendaTamanoCm.value = tamanoCm.value;
    agendaObservaciones.value = notas.value.trim();
}

function activarAgendamientoManual(): void {
    copiarDatosSimuladorACita();
    manualBooking.value = true;
    errorCotizacion.value = '';
    limpiarComprobante();
    simulatedPayment.value = null;
    simulatedPaymentMessage.value = '';
}

const mostrarCotizacion = async (): Promise<void> => {
    errorCotizacion.value = '';
    errorImagen.value = '';
    if (!cliente.value.trim()) {
        errorCotizacion.value = 'Escribe el nombre del cliente para generar la cotización.';
        return;
    }
    if (disenoCatalogoId.value.trim() && !disenoCatalogoSeleccionado.value) {
        errorImagen.value = 'No encontramos ese ID en el catálogo. Verifica el código o sube una foto.';
        return;
    }
    if (!isValidTattooSize(tamanoCm.value, zonaCuerpo.value)) {
        errorCotizacion.value = 'Indica un tamaño entre 1 y 40 cm. Deja 0 cm únicamente si eliges espalda completa.';
        return;
    }
    const imageUrl = disenoCatalogoSeleccionado.value?.image_url ?? null;
    if (!imagenDiseno.value && !imageUrl) {
        errorImagen.value = 'Sube una foto o selecciona un diseño del catálogo por su ID.';
        return;
    }

    copiarDatosSimuladorACita();
    manualBooking.value = false;
    analizandoImagen.value = true;
    errorImagen.value = '';
    avisoCotizacion.value = '';
    errorCotizacion.value = '';
    simulatedPayment.value = null;
    simulatedPaymentMessage.value = '';
    paymentOrder.value = crypto.randomUUID();
    limpiarComprobante();
    precioSimulado.value = null;
    rangoCotizado.value = null;
    try {
        analisisImagen.value = await analyzeTattooDesign(
            imagenDiseno.value,
            imageUrl,
            estilo.value.trim(),
            tamanoCm.value,
            zonaCuerpo.value
        );
        const sesionesEstimadas = disenoH3Seleccionado.value
            ? { estimatedSessionsMin: 2, estimatedSessionsMax: 3 }
            : analisisImagen.value;
        rangoCotizado.value = estimateTattooPrice(
            tamanoCm.value,
            zonaCuerpo.value,
            sesionesEstimadas,
            disenoH3Seleccionado.value
        );
        precioSimulado.value = Number(((rangoCotizado.value.min + rangoCotizado.value.max) / 2).toFixed(2));
    } catch (error) {
        console.error('No se pudo analizar el diseño:', error);
        analisisImagen.value = null;
        precioSimulado.value = null;
        rangoCotizado.value = null;
        avisoCotizacion.value = 'No se pudo conectar con el servicio de análisis. Puedes completar la cita manualmente sin cotización ni pago.';
        manualBooking.value = true;
    } finally {
        analizandoImagen.value = false;
    }

    if (precioSimulado.value === null || !rangoCotizado.value) return;

    const detalleImagen = analisisImagen.value && rangoCotizado.value
        ? `Análisis IA: ${analisisImagen.value.explanation}. Elementos: ${analisisImagen.value.elements.join(', ') || 'no identificados'}. Cotización preliminar: $${rangoCotizado.value.min.toFixed(2)}–$${rangoCotizado.value.max.toFixed(2)} USD (${rangoCotizado.value.estimatedSessionsMin}–${rangoCotizado.value.estimatedSessionsMax} sesiones cuando aplica). Importe provisional registrado: $${precioSimulado.value?.toFixed(2)} USD; el artista debe confirmar el precio final antes de aceptar la cita.`
        : '';
    agendaObservaciones.value = [notas.value.trim(), detalleImagen].filter(Boolean).join('\n');

    alert(`Rango preliminar para ${cliente.value}: $${rangoCotizado.value.min.toFixed(2)}–$${rangoCotizado.value.max.toFixed(2)} USD. El artista debe confirmar el precio final. No se guardó ninguna cita.`);
};

const agendarCita = async (): Promise<void> => {
    if (
        !agendaCliente.value.trim() ||
        !agendaFecha.value ||
        !agendaArtista.value.trim() ||
        !agendaHora.value ||
        !agendaEstilo.value.trim() ||
        !agendaZonaCuerpo.value.trim()
    ) {
        alert('Completa todos los campos del formulario para agendar la cita.');
        return;
    }
    const appointmentSize = esAdmin.value ? tamanoCm.value : agendaTamanoCm.value;
    if (!isValidTattooSize(appointmentSize, agendaZonaCuerpo.value)) {
        alert('Indica un tamaño entre 1 y 40 cm. Deja 0 cm únicamente si la zona es espalda completa.');
        return;
    }

    if (!esAdmin.value && !manualBooking.value && (precioSimulado.value === null || !rangoCotizado.value)) {
        alert('Primero presiona "Simular Cita" para generar el precio automático.');
        return;
    }
    if (!esAdmin.value && !manualBooking.value && paymentMethod.value === 'transfer' && !imagenComprobante.value) {
        errorCotizacion.value = 'Adjunta el comprobante del abono antes de enviar la solicitud.';
        return;
    }
    if (!esAdmin.value && !manualBooking.value && paymentMethod.value === 'simulated' && (
        !simulatedPayment.value
        || simulatedPayment.value.amount !== montoAbono.value
        || simulatedPayment.value.coupon !== (referralCoupon.value?.code ?? null)
        || !simulatedPayment.value.reference
    )) {
        simulatedPaymentMessage.value = 'Completa el pago de prueba del abono mostrado antes de enviar la cita.';
        return;
    }
    const configuracionPago = datosPago.value;
    if (!esAdmin.value && !manualBooking.value && paymentMethod.value === 'transfer' && (!configuracionPago
        || !configuracionPago.account_holder.trim()
        || !configuracionPago.account_type.trim()
        || !configuracionPago.account_number.trim()
        || !configuracionPago.account_id_number.trim())) {
        errorCotizacion.value = 'El admin todavía no configuró todos los datos de la cuenta para transferencias.';
        return;
    }
    if (!esAdmin.value && !manualBooking.value && !imagenDiseno.value && !disenoCatalogoSeleccionado.value) {
        errorCotizacion.value = 'Adjunta una referencia o selecciona un diseño del catálogo.';
        return;
    }
    if (disenoCatalogoId.value.trim() && !disenoCatalogoSeleccionado.value) {
        errorImagen.value = 'No encontramos ese ID en el catálogo. Verifica el código o borra el campo para continuar sin diseño.';
        return;
    }

    try {
        const { assignedArtist } = await createAppointment({
            client_name: agendaCliente.value.trim(),
            artist: agendaArtista.value.trim(),
            style: agendaEstilo.value.trim(),
            appointment_date: agendaFecha.value,
            start_time: agendaHora.value,
            duration_minutes: duracionEstimada.value,
            price: manualBooking.value ? 0 : agendaPrecio.value,
            body_area: agendaZonaCuerpo.value.trim(),
            size_cm: appointmentSize,
            notes: [
                agendaObservaciones.value.trim(),
                manualBooking.value ? 'Solicitud manual: precio pendiente de cotización; no se solicitó abono.' : ''
            ].filter(Boolean).join('\n') || null,
            tattoo_reference_path: null,
            catalog_design_id: disenoCatalogoSeleccionado.value?.id ?? null,
            catalog_image_url: disenoCatalogoSeleccionado.value?.image_url ?? null,
            payment_receipt_path: null,
            ai_analysis: manualBooking.value ? null : analisisImagen.value,
            original_price: null,
            discount_code_id: null,
            payment_method: esAdmin.value ? 'transfer' : manualBooking.value ? 'none' : paymentMethod.value,
            simulated_payment_amount: !esAdmin.value && !manualBooking.value && paymentMethod.value === 'simulated' ? montoAbono.value : null,
            simulated_payment_reference: !esAdmin.value && !manualBooking.value && paymentMethod.value === 'simulated'
                ? simulatedPayment.value?.reference ?? null
                : null,
            deposit_amount_due: !esAdmin.value && !manualBooking.value ? montoAbono.value : null,
            deposit_discount_code: !esAdmin.value && !manualBooking.value ? referralCoupon.value?.code ?? null : null,
            referral_source: !esAdmin.value && !manualBooking.value ? referralCoupon.value?.source ?? null : null,
            feedback_contact_consent: !esAdmin.value && feedbackContactConsent.value,
            status: esAdmin.value ? agendaEstado.value : 'pendiente'
        }, imagenDiseno.value, imagenComprobante.value);

        const appliedWelcomeCoupon = !manualBooking.value && !esAdmin.value && referralCoupon.value !== null;
        if (!manualBooking.value && !esAdmin.value && referralCoupon.value) {
            consumeReferralCoupon();
            referralCoupon.value = null;
        }
        alert(esAdmin.value
            ? 'Cita agendada correctamente.'
            : manualBooking.value
                ? `Solicitud manual enviada${assignedArtist ? ` y asignada a ${assignedArtist}` : ''}, sin pago. El estudio confirmará el precio y los detalles.`
                : `Solicitud enviada${assignedArtist ? ` y asignada a ${assignedArtist}` : ''}. El abono equivale al 25 % de la cotización${appliedWelcomeCoupon ? ' con descuento de bienvenida' : ''} y la cita quedará pendiente de revisión administrativa.`);
        agendaCliente.value = '';
        agendaFecha.value = new Date().toISOString().split('T')[0];
        agendaArtista.value = esAdmin.value ? '' : AUTO_ASSIGN_ARTIST;
        if (!esAdmin.value) {
            artista.value = AUTO_ASSIGN_ARTIST;
        }
        agendaHora.value = '';
        agendaEstilo.value = '';
        agendaZonaCuerpo.value = '';
        agendaTamanoCm.value = 0;
        agendaObservaciones.value = '';
        imagenDiseno.value = null;
        imagenComprobante.value = null;
        nombreComprobante.value = '';
        disenoCatalogoId.value = '';
        if (imagenPreviewUrl.value) URL.revokeObjectURL(imagenPreviewUrl.value);
        imagenPreviewUrl.value = '';
        precioSimulado.value = null;
        rangoCotizado.value = null;
        analisisImagen.value = null;
        avisoCotizacion.value = '';
        agendaEstado.value = 'pendiente';
        agendaPrecioManual.value = 0;
        feedbackContactConsent.value = false;
        paymentMethod.value = 'transfer';
        simulatedPayment.value = null;
        simulatedPaymentMessage.value = '';
        manualBooking.value = false;
        paymentOrder.value = crypto.randomUUID();
        sessionStorage.removeItem(BORRADOR_CITA_KEY);
    } catch (error) {
        errorCotizacion.value = error instanceof Error ? error.message : 'No se pudo guardar la cita.';
    }
};
</script>

<template>
    <div class="dashboard-container">
        <div v-if="!esAdmin" class="grid-contenido">
            <section class="panel-formulario">
                <h2>Simulador de Cotización</h2>
                <section class="asistente-cita" aria-labelledby="titulo-asistente-cita">
                    <h3 id="titulo-asistente-cita">Asistente para describir tu tatuaje</h3>
                    <p>Cuéntanos tu idea por texto, adjunta la referencia de diseño de abajo o graba un audio. La IA propone nombre (si lo indicas), estilo, zona, tamaño y notas; revisa todo antes de cotizar.</p>
                    <label for="descripcion-asistente">Describe tu idea</label>
                    <textarea id="descripcion-asistente" v-model="assistantText" rows="3" maxlength="2000" placeholder="Ej.: quiero una rosa en líneas finas en el antebrazo, de unos 8 cm"></textarea>
                    <button type="button" class="boton-secundario" :disabled="assistantLoading" @click="toggleAssistantRecording">
                        {{ assistantRecording ? 'Detener grabación' : 'Grabar audio' }}
                    </button>
                    <small v-if="assistantAudio" class="nota-cotizacion">Audio listo para analizar.</small>
                    <button type="button" :disabled="assistantLoading || assistantRecording" @click="proponerDatosCita">
                        {{ assistantLoading ? 'Preparando propuesta...' : 'Proponer datos con IA' }}
                    </button>
                    <p class="nota-cotizacion" role="status">{{ assistantMessage }}</p>
                    <small class="nota-cotizacion">
                        Al usar el asistente, el texto, audio y la foto cargada se envían a Google Gemini. La propuesta no se guarda ni envía como cita hasta que la revises.
                        <router-link to="/privacidad">Aviso de privacidad</router-link>.
                    </small>
                </section>
                <form @submit.prevent="mostrarCotizacion">
                    <div class="campo">
                        <label>Cliente *</label>
                        <input type="text" v-model="cliente" @blur="cliente = capitalizarPrimeraLetra(cliente)" :disabled="analizandoImagen" required />
                    </div>
                    <div class="campo">
                        <label>Tatuador</label>
                        <select v-model="artista" :disabled="analizandoImagen || cargandoTatuadores || !tatuadores.length" required>
                            <option :value="AUTO_ASSIGN_ARTIST">Al azar</option>
                            <option v-for="tatuador in tatuadores" :key="tatuador.id" :value="tatuador.name">{{ tatuador.name }}</option>
                        </select>
                        <small v-if="errorTatuadores" class="nota-cotizacion">{{ errorTatuadores }}</small>
                        <small v-else-if="!cargandoTatuadores && !tatuadores.length" class="nota-cotizacion">No hay tatuadores disponibles.</small>
                    </div>
                    <div class="campo">
                        <label>Estilo</label>
                        <input type="text" v-model="estilo" @blur="estilo = capitalizarPrimeraLetra(estilo)" :disabled="analizandoImagen" />
                    </div>
                    <div class="campo">
                        <label>Fecha</label>
                        <input type="date" v-model="fecha" :disabled="analizandoImagen" />
                    </div>
                    <div class="campo">
                        <label>Tamaño (cm): {{ tamanoCm === 0 ? '0 · espalda completa' : tamanoCm }}</label>
                        <input type="range" min="0" max="40" step="1" v-model.number="tamanoCm" :disabled="analizandoImagen" />
                        <small class="nota-cotizacion">0 cm significa espalda completa y solo se acepta con esa zona. Para otras zonas, indica entre 1 y 40 cm.</small>
                    </div>
                    <div class="campo">
                        <label for="zona-cuerpo">Zona del cuerpo</label>
                        <input id="zona-cuerpo" v-model="zonaCuerpo" list="zonas-cuerpo" placeholder="Elige o escribe una zona" :disabled="analizandoImagen" required />
                        <datalist id="zonas-cuerpo">
                            <option value="Brazo"></option>
                            <option value="Brazo superior"></option>
                            <option value="Brazo inferior"></option>
                            <option value="Antebrazo"></option>
                            <option value="Muñeca"></option>
                            <option value="Mano"></option>
                            <option value="Dedos"></option>
                            <option value="Hombro"></option>
                            <option value="Pecho"></option>
                            <option value="Costillas"></option>
                            <option value="Abdomen"></option>
                            <option value="Espalda"></option>
                            <option value="Espalda completa"></option>
                            <option value="Espalda alta"></option>
                            <option value="Espalda baja"></option>
                            <option value="Cuello"></option>
                            <option value="Nuca"></option>
                            <option value="Cabeza"></option>
                            <option value="Muslo"></option>
                            <option value="Rodilla"></option>
                            <option value="Pantorrilla"></option>
                            <option value="Tobillo"></option>
                            <option value="Pie"></option>
                        </datalist>
                    </div>
                    <div class="campo">
                        <label for="diseno-catalogo">ID del diseño del catálogo (opcional)</label>
                        <input id="diseno-catalogo" v-model.trim="disenoCatalogoId" type="text" list="disenos-catalogo"
                            :disabled="cargandoCatalogo || analizandoImagen"
                            placeholder="Escribe el ID del diseño" @input="seleccionarDisenoCatalogo" />
                        <datalist id="disenos-catalogo">
                            <option v-for="diseno in disenosCatalogo" :key="diseno.id" :value="diseno.id" :label="`${diseno.name} · ${diseno.style}`"></option>
                        </datalist>
                        <small class="nota-cotizacion">{{ cargandoCatalogo ? 'Cargando catálogo...' : 'Escribe el ID o elígelo entre las sugerencias.' }}</small>
                        <label for="imagen-diseno">O sube una foto del diseño</label>
                        <input id="imagen-diseno" type="file" accept="image/jpeg,image/png,image/webp" :disabled="analizandoImagen" @change="seleccionarImagen" />
                        <small class="nota-cotizacion">Foto JPG, PNG o WebP · Máximo 5 MB. La IA la analiza al cotizar; se guarda con la solicitud de cita.</small>
                        <small v-if="analizandoImagen" class="nota-cotizacion">La IA está analizando estilo, color, líneas, sombras y complejidad...</small>
                        <small v-if="errorImagen" class="nota-cotizacion error-imagen">{{ errorImagen }}</small>
                        <div v-if="imagenPreviewUrl || disenoCatalogoSeleccionado" class="vista-previa-diseno">
                            <img :src="imagenPreviewUrl || disenoCatalogoSeleccionado?.image_url" alt="Vista previa del diseño de tatuaje" />
                            <small v-if="disenoCatalogoSeleccionado">ID de catálogo: {{ disenoCatalogoSeleccionado.id }}</small>
                        </div>
                    </div>
                    <div class="campo">
                        <label>Notas</label>
                        <textarea :value="notas" @input="actualizarNotasManuales" @blur="capitalizarNotas" rows="3" placeholder="Detalles opcionales del diseño" :disabled="analizandoImagen"></textarea>
                    </div>
                    <div class="contenedor-costo">
                        <span>{{ avisoCotizacion ? 'Cotización no disponible' : 'Rango preliminar estimado' }}</span>
                        <strong v-if="rangoCotizado">${{ rangoCotizado.min.toFixed(2) }} – ${{ rangoCotizado.max.toFixed(2) }}</strong>
                        <strong v-else>—</strong>
                    </div>
                    <p v-if="avisoCotizacion" class="nota-cotizacion">{{ avisoCotizacion }}</p>
                    <p v-if="rangoCotizado" class="nota-cotizacion">
                        El importe provisional guardado será el punto medio (${{ agendaPrecioAutomatico.toFixed(2) }}). El rango completo queda anotado para que el artista confirme el precio final antes de aceptar la cita.
                        <span v-if="tamanoCm > 15 || (tamanoCm === 0 && isFullBackArea(zonaCuerpo)) || disenoH3Seleccionado">
                            Sesiones estimadas: {{ rangoCotizado.estimatedSessionsMin }}–{{ rangoCotizado.estimatedSessionsMax }}.
                        </span>
                    </p>
                    <div v-if="analisisImagen" class="resumen-analisis">
                        <strong>{{ analisisImagen.style || estilo || 'Estilo por definir' }} · Complejidad {{ analisisImagen.complexity.replace('_', ' ') }}</strong>
                        <span>Colores: {{ analisisImagen.colors.join(', ') || 'monocromático' }}</span>
                        <span>Líneas: {{ analisisImagen.lineDetail }} · Sombreado: {{ analisisImagen.shading }}</span>
                        <span>Elementos: {{ analisisImagen.elements.join(', ') || 'sin identificar' }}</span>
                        <small>{{ analisisImagen.explanation }}</small>
                    </div>
                    <p class="nota-cotizacion">
                        Referencia de mercado de Ecuador (2025): 3–5 cm $30–$60, 8–15 cm $70–$150 y proyectos grandes $180–$350 por sesión. Para 6–7 cm se muestra un intervalo amplio entre categorías. La fuente indica que mano, cuello, costillas y pie pueden aumentar el precio, pero no define un recargo fijo; el artista confirmará cualquier ajuste. En proyectos grandes, la IA estima sesiones considerando imagen, tamaño y zona. No es una tarifa definitiva:
                        <a href="https://naocarabela.com/precios-tatuajes-ecuador/" target="_blank" rel="noopener noreferrer">fuente de referencia</a>.
                    </p>
                    <p class="nota-cotizacion">La imagen no se guarda durante la cotización. Se guardará con la solicitud de cita, junto al comprobante que adjuntes.</p>
                    <p class="nota-cotizacion nota-cotizacion-secundaria">{{ resumenCotizacion }}</p>
                    <p v-if="errorCotizacion" class="nota-cotizacion error-imagen">{{ errorCotizacion }}</p>
                    <button type="submit" :disabled="analizandoImagen">{{ analizandoImagen ? 'Analizando diseño...' : 'Generar cotización' }}</button>
                </form>
            </section>

            <section class="panel-listado panel-agendamiento">
                <h2>Agendar Cita</h2>
                <p v-if="!manualBooking" class="nota-cotizacion">
                    Puedes completar esta solicitud manualmente si todavía no tienes una cotización.
                </p>
                <button
                    v-if="!manualBooking && !rangoCotizado"
                    type="button"
                    class="boton-secundario"
                    @click="activarAgendamientoManual"
                >
                    Agendar sin cotización ni pago
                </button>
                <p v-if="manualBooking" class="nota-cotizacion" role="status">
                    Solicitud manual: no se requiere cotización, diseño ni pago. El estudio revisará la solicitud y confirmará el precio.
                </p>
                <form @submit.prevent="agendarCita">
                    <div class="form-grid-agenda">
                        <div class="campo">
                            <label>Cliente</label>
                            <input type="text" v-model="agendaCliente" @blur="agendaCliente = capitalizarPrimeraLetra(agendaCliente)" placeholder="Nombre del cliente" required />
                        </div>
                        <div class="campo">
                            <label>Fecha</label>
                            <input type="date" v-model="agendaFecha" required />
                        </div>
                        <div class="campo">
                            <label>Tatuador</label>
                            <select v-model="agendaArtista" :disabled="cargandoTatuadores || !tatuadores.length" required>
                                <option :value="AUTO_ASSIGN_ARTIST">Al azar</option>
                                <option v-for="tatuador in tatuadores" :key="tatuador.id" :value="tatuador.name">{{ tatuador.name }}</option>
                            </select>
                        </div>
                        <div class="campo">
                            <label>Hora disponible</label>
                            <select v-model="agendaHora" :disabled="!agendaArtista || cargandoHorarios || !horariosDisponibles.length" required>
                                <option value="">{{ cargandoHorarios ? 'Consultando horarios...' : 'Selecciona una hora' }}</option>
                                <option v-for="hora in horariosDisponibles" :key="hora" :value="hora">{{ hora }}</option>
                            </select>
                            <small v-if="agendaArtista && !cargandoHorarios && !horariosDisponibles.length" class="nota-cotizacion">No hay horarios disponibles para esta fecha.</small>
                            <small v-else-if="agendaArtista" class="nota-cotizacion">
                                {{ asignacionAutomatica ? 'Se elegirá al tatuador menos ocupado que tenga libre el horario.' : 'Duración estimada: ' + duracionEstimada + ' minutos.' }}
                            </small>
                            <small v-if="disponibilidadError" class="nota-cotizacion">{{ disponibilidadError }}</small>
                        </div>
                        <div class="campo">
                            <label>Estilo</label>
                            <input type="text" v-model="agendaEstilo" @blur="agendaEstilo = capitalizarPrimeraLetra(agendaEstilo)" placeholder="Estilo de tatuaje" required />
                        </div>
                        <div class="campo">
                            <label>Zona del cuerpo</label>
                            <input type="text" v-model="agendaZonaCuerpo" @blur="agendaZonaCuerpo = capitalizarPrimeraLetra(agendaZonaCuerpo)" placeholder="Ej: Brazo, espalda" required />
                        </div>
                        <div class="campo">
                            <label>Precio</label>
                            <strong>{{ manualBooking ? 'Pendiente de cotización · sin abono' : rangoCotizado ? `$${agendaPrecioAutomatico.toFixed(2)} provisional` : 'Genera una cotización o elige el modo manual' }}</strong>
                        </div>
                        <div class="campo">
                            <label>Tamaño (cm): {{ agendaTamanoCm === 0 ? '0 · espalda completa' : agendaTamanoCm }}</label>
                            <input type="range" min="0" max="40" step="1" v-model.number="agendaTamanoCm" />
                            <small class="nota-cotizacion">0 cm significa espalda completa.</small>
                        </div>
                    </div>
                    <div class="campo">
                        <label>Observaciones</label>
                        <textarea v-model="agendaObservaciones" @blur="agendaObservaciones = capitalizarPrimeraLetra(agendaObservaciones)" rows="3" placeholder="Notas para el artista o el cliente"></textarea>
                    </div>
                    <div class="campo">
                        <label>Vincular datos del simulador</label>
                        <small class="nota-cotizacion">Tamaño: {{ tamanoCm }} cm · Zona: {{ zonaCuerpo }} · Diseño: {{ disenoCatalogoSeleccionado?.id || (imagenDiseno ? imagenDiseno.name : 'Sin referencia') }}</small>
                    </div>
                    <div v-if="!manualBooking" class="campo datos-abono">
                        <label for="metodo-abono">Método para pagar el abono</label>
                        <select id="metodo-abono" v-model="paymentMethod">
                            <option value="transfer">Transferencia bancaria</option>
                            <option value="simulated">Pago de prueba (simulado)</option>
                        </select>
                        <strong class="monto-abono">
                            Abono solicitado:
                            {{ rangoCotizado ? `$${montoAbono.toFixed(2)}` : 'Genera la cotización primero' }}
                        </strong>
                        <small class="nota-cotizacion">Se calcula automáticamente como el 25 % de la cotización provisional. El precio final lo confirma el artista.</small>
                        <div v-if="referralCoupon && rangoCotizado" class="cupon-referencia">
                            Llegaste desde <strong>{{ referralCoupon.source }}</strong>:
                            cupón <strong>{{ referralCoupon.code }}</strong> aplicado, 10 % menos en este abono.
                            Antes: ${{ detalleAbono.subtotal.toFixed(2) }} · Descuento: ${{ detalleAbono.discount.toFixed(2) }}.
                        </div>
                        <template v-if="paymentMethod === 'transfer'">
                            <p v-if="cargandoDatosPago" class="nota-cotizacion">Cargando datos de transferencia...</p>
                            <p v-else-if="errorDatosPago" class="nota-cotizacion error-imagen">{{ errorDatosPago }}</p>
                            <template v-else-if="datosPago">
                                <small class="nota-cotizacion">Titular: {{ datosPago.account_holder || 'Pendiente de configurar' }}</small>
                                <small class="nota-cotizacion">Banco: {{ datosPago.bank_name }} · Tipo: {{ datosPago.account_type || 'Pendiente de configurar' }}</small>
                                <small class="nota-cotizacion">Cuenta: {{ datosPago.account_number || 'Pendiente de configurar' }}</small>
                                <small v-if="datosPago.account_id_number" class="nota-cotizacion">Identificación: {{ datosPago.account_id_number }}</small>
                            </template>
                            <label for="comprobante-abono">Comprobante de transferencia *</label>
                            <input id="comprobante-abono" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" @change="seleccionarComprobante" />
                            <small class="nota-cotizacion">JPG, PNG, WebP o PDF · Máximo 5 MB. El admin revisará la transferencia antes de confirmar.</small>
                            <small v-if="nombreComprobante" class="nota-cotizacion">Archivo: {{ nombreComprobante }}</small>
                        </template>
                        <template v-else>
                            <PaymentWidget
                                v-if="rangoCotizado && montoAbono > 0"
                                :amount="detalleAbono.subtotal"
                                :order="paymentOrder"
                                :coupon="referralCoupon?.code ?? null"
                                @completed="registrarPagoSimulado"
                            />
                            <small v-else class="nota-cotizacion">Genera la cotización para habilitar el pago de prueba.</small>
                            <p v-if="simulatedPaymentMessage" class="nota-cotizacion" role="status">{{ simulatedPaymentMessage }}</p>
                        </template>
                    </div>
                    <p v-else class="nota-cotizacion">
                        No se enviará comprobante ni pago de prueba. La cita quedará pendiente para que el estudio revise la idea y acuerde el precio.
                    </p>
                    <label class="consentimiento-contacto">
                        <input v-model="feedbackContactConsent" type="checkbox" />
                        Acepto que el estudio me contacte una sola vez por correo para pedir comentarios sobre este proceso. Es opcional.
                    </label>
                    <p v-if="errorCotizacion" class="nota-cotizacion error-imagen">{{ errorCotizacion }}</p>
                    <button type="submit">{{ manualBooking ? 'Solicitar cita manual' : 'Guardar Cita' }}</button>
                </form>
            </section>
        </div>

        <section v-else class="panel-listado panel-admin-lista">
            <h2>Crear nueva cita</h2>
            <form @submit.prevent="agendarCita">
                <div class="form-grid-agenda">
                    <div class="campo"><label>Cliente</label><input type="text" v-model="agendaCliente" @blur="agendaCliente = capitalizarPrimeraLetra(agendaCliente)" placeholder="Nombre del cliente" required /></div>
                    <div class="campo"><label>Fecha</label><input type="date" v-model="agendaFecha" required /></div>
                    <div class="campo">
                        <label>Tatuador</label>
                        <select v-model="agendaArtista" :disabled="cargandoTatuadores || !tatuadores.length" required>
                            <option value="">{{ cargandoTatuadores ? 'Cargando tatuadores...' : 'Selecciona un tatuador' }}</option>
                            <option v-for="tatuador in tatuadores" :key="tatuador.id" :value="tatuador.name">{{ tatuador.name }}</option>
                        </select>
                        <small v-if="errorTatuadores" class="nota-cotizacion">{{ errorTatuadores }}</small>
                        <small v-else-if="!cargandoTatuadores && !tatuadores.length" class="nota-cotizacion">No hay tatuadores disponibles.</small>
                    </div>
                    <div class="campo">
                        <label>Hora disponible</label>
                        <select v-model="agendaHora" :disabled="!agendaArtista || cargandoHorarios || !horariosDisponibles.length" required>
                            <option value="">{{ cargandoHorarios ? 'Consultando horarios...' : 'Selecciona una hora' }}</option>
                            <option v-for="hora in horariosDisponibles" :key="hora" :value="hora">{{ hora }}</option>
                        </select>
                        <small v-if="agendaArtista && !cargandoHorarios && !horariosDisponibles.length" class="nota-cotizacion">No hay horarios disponibles para esta fecha.</small>
                        <small v-else-if="agendaArtista" class="nota-cotizacion">Duración estimada: {{ duracionEstimada }} minutos.</small>
                        <small v-if="disponibilidadError" class="nota-cotizacion">{{ disponibilidadError }}</small>
                    </div>
                    <div class="campo"><label>Estilo</label><input type="text" v-model="agendaEstilo" @blur="agendaEstilo = capitalizarPrimeraLetra(agendaEstilo)" placeholder="Estilo de tatuaje" required /></div>
                    <div class="campo"><label>Zona del cuerpo</label><input type="text" v-model="agendaZonaCuerpo" @blur="agendaZonaCuerpo = capitalizarPrimeraLetra(agendaZonaCuerpo)" placeholder="Ej: Brazo, espalda" required /></div>
                    <div class="campo"><label>Tamaño (cm): {{ tamanoCm }}</label><input type="range" min="0" max="40" step="1" v-model.number="tamanoCm" /><small class="nota-cotizacion">0 cm solo representa espalda completa.</small></div>
                    <div class="campo"><label>Precio</label><input type="number" min="0" v-model.number="agendaPrecioManual" required /></div>
                </div>
                <div class="campo"><label>Observaciones</label><textarea v-model="agendaObservaciones" @blur="agendaObservaciones = capitalizarPrimeraLetra(agendaObservaciones)" rows="3" placeholder="Notas para el artista o el cliente"></textarea></div>
                <button type="submit">Añadir cita</button>
            </form>
        </section>
    </div>
</template>
<style scoped>
@import "../styles/dashboard.css";
</style>