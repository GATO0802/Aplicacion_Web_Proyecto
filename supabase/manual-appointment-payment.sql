create or replace function public.submit_manual_appointment_payment(
  p_id uuid,
  p_payment_receipt_path text
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_price numeric(10, 2);
  v_deposit numeric(10, 2);
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para adjuntar el comprobante.';
  end if;

  select price
  into v_price
  from public.appointments
  where id = p_id
    and user_id = auth.uid()
    and status = 'pendiente'
    and payment_method = 'none'
    and price > 0
    and payment_receipt_path is null
    and payment_verified_at is null
  for update;

  if not found then
    raise exception 'La cita no está pendiente de pago o todavía no tiene un precio acordado.';
  end if;

  v_deposit := round(v_price * 0.25, 2);
  if v_deposit <= 0 then
    raise exception 'El precio acordado es demasiado bajo para calcular un abono válido.';
  end if;

  if p_payment_receipt_path is null
     or (storage.foldername(p_payment_receipt_path))[1] <> auth.uid()::text
     or (storage.foldername(p_payment_receipt_path))[2] <> p_id::text
     or not exists (
       select 1
       from storage.objects
       where bucket_id = 'tattoo-attachments'
         and name = p_payment_receipt_path
     ) then
    raise exception 'No se encontró el comprobante cargado en tu carpeta de esta cita.';
  end if;

  update public.appointments
  set payment_receipt_path = p_payment_receipt_path
  where id = p_id
    and user_id = auth.uid()
    and status = 'pendiente'
    and payment_method = 'none'
    and price = v_price
    and payment_receipt_path is null
    and payment_verified_at is null;

  if not found then
    raise exception 'La cita cambió mientras se enviaba el comprobante. Recarga el historial e inténtalo otra vez.';
  end if;

  return v_deposit;
end;
$$;

revoke all on function public.submit_manual_appointment_payment(uuid, text) from public;
grant execute on function public.submit_manual_appointment_payment(uuid, text) to authenticated;
