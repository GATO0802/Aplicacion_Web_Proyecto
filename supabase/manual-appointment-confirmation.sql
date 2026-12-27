create or replace function public.validate_appointment_payment_files()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and lower(coalesce(auth.jwt() ->> 'email', '')) <> 'admin@inkiorn.com'
     and (
       new.payment_method is distinct from old.payment_method
       or new.simulated_payment_amount is distinct from old.simulated_payment_amount
       or new.simulated_payment_reference is distinct from old.simulated_payment_reference
       or new.deposit_amount_due is distinct from old.deposit_amount_due
       or new.deposit_discount_code is distinct from old.deposit_discount_code
       or new.referral_source is distinct from old.referral_source
       or new.feedback_contact_consent is distinct from old.feedback_contact_consent
     ) then
    raise exception 'No puedes modificar los datos del pago después de enviar la cita.';
  end if;

  if tg_op = 'INSERT'
     and lower(coalesce(auth.jwt() ->> 'email', '')) <> 'admin@inkiorn.com'
     and auth.uid() = new.user_id then
    declare
      v_expected_deposit numeric(10, 2);
    begin
      if new.payment_method = 'none' then
        if new.price <> 0
           or new.deposit_amount_due is not null
           or new.deposit_discount_code is not null
           or new.referral_source is not null
           or new.simulated_payment_amount is not null
           or new.simulated_payment_reference is not null
           or new.payment_receipt_path is not null then
          raise exception 'La solicitud manual debe guardarse sin precio, abono ni datos de pago.';
        end if;
      elsif new.payment_method in ('transfer', 'simulated') then
        v_expected_deposit := round(new.price * 0.25, 2);
        if new.deposit_discount_code = 'BIENVENIDA10' then
          if new.referral_source is null then
            raise exception 'El cupón de bienvenida requiere una referencia de campaña.';
          end if;
          v_expected_deposit := round(v_expected_deposit * 0.90, 2);
        elsif new.deposit_discount_code is not null then
          raise exception 'El cupón de abono no es válido.';
        end if;

        if new.deposit_amount_due is distinct from v_expected_deposit then
          raise exception 'El abono no coincide con el 25 por ciento de la cotización y su descuento válido.';
        end if;

        if new.tattoo_reference_path is null and new.catalog_design_id is null then
          raise exception 'Adjunta una referencia del diseño antes de enviar la cita.';
        end if;

        if new.payment_method = 'transfer' then
          if new.payment_receipt_path is null
             or (storage.foldername(new.payment_receipt_path))[1] <> auth.uid()::text
             or not exists (
               select 1 from storage.objects
               where bucket_id = 'tattoo-attachments' and name = new.payment_receipt_path
             ) then
            raise exception 'Adjunta el comprobante del abono antes de enviar la cita.';
          end if;
          new.simulated_payment_amount := null;
          new.simulated_payment_reference := null;
        elsif new.payment_receipt_path is not null
           or new.simulated_payment_reference is null
           or trim(new.simulated_payment_reference) = ''
           or new.simulated_payment_amount is null
           or new.simulated_payment_amount <> new.deposit_amount_due then
          raise exception 'El pago simulado debe coincidir con el abono calculado.';
        end if;
      else
        raise exception 'El método de pago no es válido.';
      end if;

      if new.tattoo_reference_path is not null and (
        (storage.foldername(new.tattoo_reference_path))[1] <> auth.uid()::text
        or not exists (
          select 1 from storage.objects
          where bucket_id = 'tattoo-attachments' and name = new.tattoo_reference_path
        )
      ) then
        raise exception 'La referencia debe ser un archivo cargado por tu cuenta.';
      end if;
    end;

    new.status := 'pendiente';
    new.payment_verified_at := null;
    new.original_price := null;
    new.discount_code_id := null;
  end if;

  if new.status = 'confirmada'
     and old.status is distinct from new.status
     and new.payment_verified_at is null
     and not (
       lower(coalesce(auth.jwt() ->> 'email', '')) = 'admin@inkiorn.com'
       and new.payment_method = 'none'
       and new.price > 0
       and new.payment_receipt_path is null
     ) then
    raise exception 'El admin debe revisar el pago antes de confirmar la cita.';
  end if;

  return new;
end;
$$;

create or replace function public.confirm_manual_appointment(
  p_id uuid,
  p_price numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'admin@inkiorn.com' then
    raise exception 'No tienes permisos de administrador.';
  end if;

  if p_price is null or p_price <= 0 then
    raise exception 'Registra un precio acordado mayor que cero antes de confirmar la cita.';
  end if;

  update public.appointments
  set price = p_price,
      status = 'confirmada'
  where id = p_id
    and status = 'pendiente'
    and payment_method = 'none'
    and payment_receipt_path is null
    and payment_verified_at is null;

  if not found then
    raise exception 'No se encontró una solicitud manual pendiente sin comprobante para confirmar.';
  end if;
end;
$$;

revoke all on function public.confirm_manual_appointment(uuid, numeric) from public;
grant execute on function public.confirm_manual_appointment(uuid, numeric) to authenticated;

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
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para adjuntar el comprobante.';
  end if;

  select price
  into v_price
  from public.appointments
  where id = p_id
    and user_id = auth.uid()
    and status in ('pendiente', 'confirmada')
    and payment_method = 'none'
    and price > 0
    and payment_receipt_path is null
    and payment_verified_at is null
  for update;

  if not found then
    raise exception 'La cita no está pendiente de pago o todavía no tiene un precio acordado.';
  end if;

  if round(v_price * 0.25, 2) <= 0 then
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
    and status in ('pendiente', 'confirmada')
    and payment_method = 'none'
    and price = v_price
    and payment_receipt_path is null
    and payment_verified_at is null;

  if not found then
    raise exception 'La cita cambió mientras se enviaba el comprobante. Recarga el historial e inténtalo otra vez.';
  end if;

  return round(v_price * 0.25, 2);
end;
$$;

revoke all on function public.submit_manual_appointment_payment(uuid, text) from public;
grant execute on function public.submit_manual_appointment_payment(uuid, text) to authenticated;

create or replace function public.confirm_appointment_payment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'admin@inkiorn.com' then
    raise exception 'No tienes permisos de administrador.';
  end if;

  update public.appointments
  set payment_verified_at = now(),
      status = 'confirmada'
  where id = p_id
    and payment_verified_at is null
    and (
      (
        status = 'pendiente'
        and (
          payment_receipt_path is not null
          or (
            payment_method = 'simulated'
            and simulated_payment_amount = deposit_amount_due
            and simulated_payment_amount > 0
            and simulated_payment_reference is not null
            and trim(simulated_payment_reference) <> ''
          )
        )
      )
      or (
        payment_method = 'none'
        and status in ('pendiente', 'confirmada')
        and price > 0
        and payment_receipt_path is not null
      )
    );

  if not found then
    raise exception 'No se encontró una cita con un pago pendiente de revisión.';
  end if;
end;
$$;

revoke all on function public.confirm_appointment_payment(uuid) from public;
grant execute on function public.confirm_appointment_payment(uuid) to authenticated;
