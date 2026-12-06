<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { applyDepositCoupon } from '../services/tattooQuote';

interface PaymentCompleted {
  pedido: string;
  monto: number;
  cupon: string | null;
  referencia: string;
}

const props = defineProps<{
  amount: number;
  order: string;
  coupon: string | null;
}>();

const emit = defineEmits<{
  completed: [payment: PaymentCompleted];
}>();

const host = ref<HTMLElement | null>(null);
const error = ref('');
let paymentElement: HTMLElementTagNameMap['modulo-pago'] | null = null;
let onPaymentCompleted: ((event: Event) => void) | null = null;

function paymentScriptUrl(): string {
  const configuredUrl = import.meta.env.VITE_PAYMENT_WIDGET_URL?.trim();
  if (configuredUrl) return configuredUrl;
  return import.meta.env.DEV ? 'http://localhost:5177/src/modulo-pago.ts' : '';
}

const PAYMENT_LOAD_TIMEOUT_MS = 8000;

async function loadPaymentWidget(): Promise<void> {
  if (customElements.get('modulo-pago')) return;
  if (window.__inkIronPaymentWidgetPromise) return window.__inkIronPaymentWidgetPromise;

  const scriptUrl = paymentScriptUrl();
  if (!scriptUrl) {
    throw new Error('Configura VITE_PAYMENT_WIDGET_URL con la URL del módulo de pago publicado.');
  }

  window.__inkIronPaymentWidgetPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = scriptUrl;
    script.async = true;
    const timeoutId = window.setTimeout(() => {
      script.remove();
      reject(new Error('El módulo de pago tardó demasiado. Comprueba tu conexión e inténtalo de nuevo.'));
    }, PAYMENT_LOAD_TIMEOUT_MS);
    script.onload = () => {
      window.clearTimeout(timeoutId);
      if (customElements.get('modulo-pago')) resolve();
      else reject(new Error('El módulo se cargó, pero no registró el componente de pago.'));
    };
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      script.remove();
      reject(new Error('No se pudo cargar el módulo de pago.'));
    };
    document.head.appendChild(script);
  });

  try {
    await window.__inkIronPaymentWidgetPromise;
    if (!customElements.get('modulo-pago')) {
      throw new Error('El módulo se cargó, pero no registró el componente de pago.');
    }
  } catch (loadError) {
    delete window.__inkIronPaymentWidgetPromise;
    throw loadError;
  }
}

function updatePaymentElement(): void {
  if (!paymentElement) return;
  paymentElement.monto = props.amount;
  paymentElement.pedido = props.order;
  paymentElement.cupon = props.coupon ?? '';
}

onMounted(async () => {
  try {
    await loadPaymentWidget();
    if (!host.value) return;
    paymentElement = document.createElement('modulo-pago');
    updatePaymentElement();
    onPaymentCompleted = (event: Event) => {
      const detail = (event as CustomEvent<PaymentCompleted>).detail;
      const expectedPayment = applyDepositCoupon(props.amount, props.coupon).total;
      if (
        !detail
        || detail.pedido !== props.order
        || detail.monto !== expectedPayment
        || detail.cupon !== (props.coupon ?? null)
        || !detail.referencia
      ) {
        error.value = 'La respuesta del módulo de pago no coincide con esta cotización.';
        return;
      }
      emit('completed', detail);
    };
    paymentElement.addEventListener('pago-completado', onPaymentCompleted);
    host.value.appendChild(paymentElement);
  } catch (loadError) {
    error.value = loadError instanceof Error ? loadError.message : 'No se pudo cargar el módulo de pago.';
  }
});

watch(() => [props.amount, props.order, props.coupon], updatePaymentElement);

onUnmounted(() => {
  if (paymentElement && onPaymentCompleted) {
    paymentElement.removeEventListener('pago-completado', onPaymentCompleted);
  }
  paymentElement?.remove();
});
</script>

<template>
  <div ref="host" class="payment-widget-host"></div>
  <p v-if="error" class="payment-widget-error" role="alert">{{ error }}</p>
</template>

<style scoped>
.payment-widget-error {
  color: #ff7777;
  font-size: 0.85rem;
  line-height: 1.5;
}
</style>
