import { LitElement, css, html } from 'lit';

const TARJETA_APROBADA = '4242424242424242';
const TARJETA_RECHAZADA = '4000000000000002';
const CUPONES: Record<string, number> = { BIENVENIDA10: 10 };

export interface PagoCompletado {
  pedido: string;
  monto: number;
  cupon: string | null;
  referencia: string;
}

type EstadoPago = 'listo' | 'procesando' | 'aprobado' | 'rechazado';

function dinero(valor: number): string {
  return valor.toLocaleString('es-EC', { style: 'currency', currency: 'USD' });
}

export class ModuloPago extends LitElement {
  static properties = {
    monto: { type: Number },
    pedido: { type: String },
    cupon: { type: String },
    estado: { state: true },
    mensaje: { state: true }
  };

  declare monto: number;
  declare pedido: string;
  declare cupon: string;
  declare estado: EstadoPago;
  declare mensaje: string;

  constructor() {
    super();
    this.monto = 0;
    this.pedido = '';
    this.cupon = '';
    this.estado = 'listo';
    this.mensaje = '';
  }

  private get cuponValido(): string | null {
    const code = (this.cupon ?? '').trim().toUpperCase();
    return Object.prototype.hasOwnProperty.call(CUPONES, code) ? code : null;
  }

  private get descuento(): number {
    const code = this.cuponValido;
    return code ? Math.round(this.monto * CUPONES[code]) / 100 : 0;
  }

  private get total(): number {
    return Math.round((this.monto - this.descuento) * 100) / 100;
  }

  protected willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has('monto') || changed.has('pedido') || changed.has('cupon')) {
      this.estado = 'listo';
      this.mensaje = '';
    }
  }

  private async pagar(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const datos = new FormData(form);
    const numero = String(datos.get('numero') ?? '').replace(/\s/g, '');
    const vence = String(datos.get('vence') ?? '').trim();
    const cvc = String(datos.get('cvc') ?? '').trim();

    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(vence) || !/^\d{3}$/.test(cvc)) {
      this.estado = 'rechazado';
      this.mensaje = 'Usa una fecha MM/AA y un CVC de tres dígitos de prueba.';
      return;
    }
    if (numero !== TARJETA_APROBADA && numero !== TARJETA_RECHAZADA) {
      this.estado = 'rechazado';
      this.mensaje = 'Solo se aceptan tarjetas de prueba; no ingreses datos reales.';
      return;
    }
    if (!Number.isFinite(this.monto) || this.monto <= 0 || !this.pedido) {
      this.estado = 'rechazado';
      this.mensaje = 'No se pudo validar el monto o la cita.';
      return;
    }

    this.estado = 'procesando';
    this.mensaje = 'Procesando pago de prueba...';
    await new Promise(resolve => window.setTimeout(resolve, 700));

    if (numero === TARJETA_RECHAZADA) {
      this.estado = 'rechazado';
      this.mensaje = 'Pago de prueba rechazado. No se creó ningún cargo.';
      this.dispatchEvent(new CustomEvent('pago-rechazado', {
        bubbles: true,
        composed: true,
        detail: { pedido: this.pedido, motivo: this.mensaje }
      }));
      return;
    }

    const detalle: PagoCompletado = {
      pedido: this.pedido,
      monto: this.total,
      cupon: this.cuponValido,
      referencia: `SIM-${crypto.randomUUID().toUpperCase()}`
    };
    this.estado = 'aprobado';
    this.mensaje = 'Pago de prueba aprobado. La cita quedará pendiente de revisión del admin.';
    this.dispatchEvent(new CustomEvent<PagoCompletado>('pago-completado', {
      bubbles: true,
      composed: true,
      detail: detalle
    }));
  }

  protected render() {
    return html`
      <section aria-labelledby="titulo-pago">
        <h3 id="titulo-pago">Pago simulado del abono</h3>
        <p class="warning">Demostración académica: no se conecta a un banco ni realiza cargos.</p>
        <dl>
          <dt>Abono (25 % de la cotización)</dt><dd>${dinero(this.monto || 0)}</dd>
          ${this.cuponValido ? html`
            <dt>Cupón ${this.cuponValido}</dt><dd>-${dinero(this.descuento)}</dd>
          ` : ''}
          <dt>Total simulado</dt><dd class="amount"><strong>${dinero(this.total)}</strong></dd>
        </dl>
        ${this.cupon && !this.cuponValido ? html`
          <p class="warning">El cupón no es válido; se simulará el abono completo.</p>
        ` : ''}
        <form @submit=${this.pagar}>
          <label for="numero">Tarjeta de prueba</label>
          <input id="numero" name="numero" inputmode="numeric" autocomplete="off" maxlength="19" aria-describedby="ayuda-numero" required />
          <small>Aprobada: 4242 4242 4242 4242 · Rechazada: 4000 0000 0000 0002</small>
          <small id="ayuda-numero">Solo acepta números de tarjeta ficticios. Nunca ingreses datos reales.</small>
          <div class="row">
            <div>
              <label for="vence">Vencimiento (MM/AA)</label>
              <input id="vence" name="vence" inputmode="numeric" placeholder="12/30" maxlength="5" required />
            </div>
            <div>
              <label for="cvc">CVC de prueba</label>
              <input id="cvc" name="cvc" inputmode="numeric" maxlength="3" required />
            </div>
          </div>
          <button type="submit" ?disabled=${this.estado === 'procesando' || this.estado === 'aprobado'}>
            ${this.estado === 'procesando' ? 'Procesando...' : this.estado === 'aprobado' ? 'Pago aprobado' : 'Simular pago'}
          </button>
          <p class=${this.estado === 'rechazado' ? 'error' : 'status'} role="status">${this.mensaje}</p>
        </form>
      </section>
    `;
  }

  static styles = css`
    :host { display: block; color: #f5f5f5; font: inherit; }
    section { display: grid; gap: 12px; padding: 18px; border: 1px solid #444; border-radius: 10px; background: #121214; }
    h3, p { margin: 0; }
    h3 { font-size: 1.05rem; }
    .warning, small { color: #c6c6ce; line-height: 1.5; }
    dl { display: grid; grid-template-columns: 1fr auto; gap: 7px 12px; margin: 0; }
    dd { margin: 0; text-align: right; }
    .amount { color: #fbbf24; }
    form { display: grid; gap: 8px; }
    label { color: #ddd; font-size: .85rem; }
    input { box-sizing: border-box; width: 100%; padding: 10px; border: 1px solid #555; border-radius: 6px; background: #1a1a1e; color: white; font: inherit; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .row > div { display: grid; gap: 8px; }
    button { padding: 11px 14px; border: 0; border-radius: 6px; background: #e23e3e; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    button:disabled { cursor: not-allowed; opacity: .65; }
    .status { color: #9ee6ad; }
    .error { color: #ff7777; }
    @media (max-width: 440px) { .row { grid-template-columns: 1fr; } }
  `;
}

if (!customElements.get('modulo-pago')) {
  customElements.define('modulo-pago', ModuloPago);
}
