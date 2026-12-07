alter table public.appointments
  add column if not exists payment_method text not null default 'transfer',
  add column if not exists simulated_payment_amount numeric(10, 2),
  add column if not exists simulated_payment_reference text,
  add column if not exists deposit_amount_due numeric(10, 2),
  add column if not exists deposit_discount_code text,
  add column if not exists referral_source text,
  add column if not exists feedback_contact_consent boolean not null default false;

alter table public.appointments
  drop constraint if exists appointments_payment_method_check;
alter table public.appointments
  add constraint appointments_payment_method_check
  check (payment_method in ('transfer', 'simulated', 'none'));

alter table public.appointments
  drop constraint if exists appointments_simulated_payment_reference_check;
alter table public.appointments
  add constraint appointments_simulated_payment_reference_check
  check (simulated_payment_reference is null or length(simulated_payment_reference) <= 80);

alter table public.appointments
  drop constraint if exists appointments_deposit_discount_code_check;
alter table public.appointments
  add constraint appointments_deposit_discount_code_check
  check (deposit_discount_code is null or deposit_discount_code = 'BIENVENIDA10');

alter table public.appointments
  drop constraint if exists appointments_referral_source_check;
alter table public.appointments
  add constraint appointments_referral_source_check
  check (referral_source is null or referral_source ~ '^[a-z0-9_-]{1,40}$');

alter table public.appointments
  drop constraint if exists appointments_deposit_amount_due_check;
alter table public.appointments
  add constraint appointments_deposit_amount_due_check
  check (deposit_amount_due is null or deposit_amount_due > 0);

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
     and new.payment_verified_at is null then
    raise exception 'El admin debe revisar el pago antes de confirmar la cita.';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_appointment_payment_files_trigger on public.appointments;
create trigger validate_appointment_payment_files_trigger
  before insert or update of status, payment_verified_at, payment_method,
    simulated_payment_amount, simulated_payment_reference, deposit_amount_due,
    deposit_discount_code, referral_source, feedback_contact_consent
  on public.appointments
  for each row execute function public.validate_appointment_payment_files();

drop function if exists public.create_appointment_with_fair_artist(
  uuid, text, text, date, time, integer, numeric, text, integer, text,
  text, text, text, text, jsonb
);
drop function if exists public.create_appointment_with_fair_artist(
  uuid, text, text, date, time, integer, numeric, text, integer, text,
  text, text, text, text, jsonb, text, numeric, text
);
drop function if exists public.create_appointment_with_fair_artist(
  uuid, text, text, date, time, integer, numeric, text, integer, text,
  text, text, text, text, jsonb, text, numeric, text, numeric, text, text, boolean
);

create function public.create_appointment_with_fair_artist(
  p_id uuid,
  p_client_name text,
  p_style text,
  p_appointment_date date,
  p_start_time time,
  p_duration_minutes integer,
  p_price numeric,
  p_body_area text,
  p_size_cm integer,
  p_notes text,
  p_tattoo_reference_path text,
  p_catalog_design_id text,
  p_catalog_image_url text,
  p_payment_receipt_path text,
  p_ai_analysis jsonb,
  p_payment_method text,
  p_simulated_payment_amount numeric,
  p_simulated_payment_reference text,
  p_deposit_amount_due numeric,
  p_deposit_discount_code text,
  p_referral_source text,
  p_feedback_contact_consent boolean
)
returns text
language plpgsql
set search_path = public
as $$
declare
  v_artist text;
  v_artist_to_lock text;
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión antes de solicitar una cita.';
  end if;
  if p_start_time is null or p_duration_minutes is null or p_duration_minutes <= 0 then
    raise exception 'Selecciona un horario válido para la cita.';
  end if;

  perform pg_advisory_xact_lock(hashtext('fair-artist-assignment'));
  for v_artist_to_lock in
    select artist.name
    from public.artists artist
    where artist.active
    order by lower(artist.name)
  loop
    perform pg_advisory_xact_lock(
      hashtext(lower(trim(v_artist_to_lock))),
      hashtext(p_appointment_date::text)
    );
  end loop;

  select artist.name
  into v_artist
  from public.artists artist
  where artist.active
    and not exists (
      select 1
      from public.appointments occupied
      where lower(occupied.artist) = lower(artist.name)
        and occupied.appointment_date = p_appointment_date
        and occupied.status <> 'cancelada'
        and occupied.start_time is not null
        and (occupied.start_time, occupied.start_time + (occupied.duration_minutes || ' minutes')::interval)
          overlaps (p_start_time, p_start_time + (p_duration_minutes || ' minutes')::interval)
    )
  order by (
    select count(*)
    from public.appointments assigned
    where lower(assigned.artist) = lower(artist.name)
      and assigned.status in ('pendiente', 'confirmada')
      and assigned.appointment_date >= current_date
  ), random()
  limit 1;

  if v_artist is null then
    raise exception 'No hay tatuadores disponibles para ese horario. Elige otra hora.';
  end if;

  insert into public.appointments (
    id, user_id, client_name, artist, style, appointment_date, start_time,
    duration_minutes, body_area, size_cm, notes, price, status,
    tattoo_reference_path, catalog_design_id, catalog_image_url,
    payment_receipt_path, ai_analysis, payment_method,
    simulated_payment_amount, simulated_payment_reference, deposit_amount_due,
    deposit_discount_code, referral_source, feedback_contact_consent
  )
  values (
    p_id, auth.uid(), p_client_name, v_artist, p_style, p_appointment_date,
    p_start_time, p_duration_minutes, p_body_area, p_size_cm, p_notes, p_price,
    'pendiente', p_tattoo_reference_path, p_catalog_design_id,
    p_catalog_image_url, p_payment_receipt_path, p_ai_analysis,
    p_payment_method, p_simulated_payment_amount, p_simulated_payment_reference,
    p_deposit_amount_due, p_deposit_discount_code, p_referral_source,
    coalesce(p_feedback_contact_consent, false)
  );

  return v_artist;
end;
$$;

grant execute on function public.create_appointment_with_fair_artist(
  uuid, text, text, date, time, integer, numeric, text, integer, text,
  text, text, text, text, jsonb, text, numeric, text, numeric, text, text, boolean
) to authenticated;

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
    and status = 'pendiente'
    and (
      payment_receipt_path is not null
      or (
        payment_method = 'simulated'
        and simulated_payment_amount = deposit_amount_due
        and simulated_payment_amount > 0
        and simulated_payment_reference is not null
        and trim(simulated_payment_reference) <> ''
      )
    );

  if not found then
    raise exception 'No se encontró una cita pendiente con un pago para revisar.';
  end if;
end;
$$;

grant execute on function public.confirm_appointment_payment(uuid) to authenticated;

drop function if exists public.get_appointments_for_admin();
create function public.get_appointments_for_admin()
returns table (
  id uuid,
  client_name text,
  artist text,
  style text,
  appointment_date date,
  start_time time,
  duration_minutes integer,
  body_area text,
  size_cm integer,
  notes text,
  price numeric,
  status text,
  tattoo_reference_path text,
  catalog_design_id text,
  catalog_image_url text,
  payment_receipt_path text,
  ai_analysis jsonb,
  original_price numeric,
  discount_code_id uuid,
  payment_verified_at timestamptz,
  user_id uuid,
  payment_method text,
  simulated_payment_amount numeric,
  simulated_payment_reference text,
  deposit_amount_due numeric,
  deposit_discount_code text,
  referral_source text,
  feedback_contact_consent boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'admin@inkiorn.com' then
    raise exception 'No tienes permisos de administrador.';
  end if;

  return query
  select a.id, a.client_name, a.artist, a.style, a.appointment_date,
    a.start_time, a.duration_minutes, a.body_area, a.size_cm, a.notes,
    a.price, a.status, a.tattoo_reference_path, a.catalog_design_id,
    a.catalog_image_url, a.payment_receipt_path, a.ai_analysis, a.original_price,
    a.discount_code_id, a.payment_verified_at, a.user_id, a.payment_method,
    a.simulated_payment_amount, a.simulated_payment_reference, a.deposit_amount_due,
    a.deposit_discount_code, a.referral_source, a.feedback_contact_consent
  from public.appointments a
  order by a.appointment_date asc, a.start_time asc nulls last;
end;
$$;

grant execute on function public.get_appointments_for_admin() to authenticated;
