export {};

declare global {
  interface HTMLElementTagNameMap {
    'modulo-pago': HTMLElement & {
      monto: number;
      pedido: string;
      cupon: string;
    };
  }

  interface Window {
    __inkIronPaymentWidgetPromise?: Promise<void>;
  }
}
