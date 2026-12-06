# Módulo de pago de INK & IRON

Microfrontend Lit independiente. La demostración acepta únicamente tarjetas ficticias y nunca realiza cargos.

```powershell
npm install
npm run dev
npm run build
npm run preview
```

Contrato del elemento:

```html
<modulo-pago monto="25" pedido="cita-uuid" cupon="BIENVENIDA10"></modulo-pago>
```

`monto` es el abono calculado antes del descuento. El cupón de bienvenida descuenta 10 % del abono.

- `pago-completado`: `{ pedido, monto, cupon, referencia }`
- `pago-rechazado`: `{ pedido, motivo }`

`monto` dentro del evento es el total simulado después del cupón. La página de prueba local muestra los eventos recibidos.
