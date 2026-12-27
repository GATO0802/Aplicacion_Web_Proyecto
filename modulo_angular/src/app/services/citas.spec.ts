import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { CitasService } from './citas';

describe('CitasService', () => {
  let service: CitasService;

  const makeLocalAppointment = (status = 'Pendiente') => ({
    id: 'appointment-1',
    cliente: 'Test client',
    fecha: '2026-11-12',
    tatuador: 'Test artist',
    estilo: 'Blackwork',
    zonaCuerpo: 'Arm',
    estado: status,
    precio: 100,
    observaciones: ''
  });

  const makeRemoteAppointment = (status: string) => ({
    id: 'appointment-1',
    client_name: 'Test client',
    appointment_date: '2026-11-12',
    artist: 'Test artist',
    style: 'Blackwork',
    body_area: 'Arm',
    status,
    price: 100,
    notes: null,
    size_cm: 10,
    tattoo_reference_path: null,
    catalog_design_id: null,
    catalog_image_url: null,
    payment_receipt_path: null,
    ai_analysis: null,
    original_price: null,
    payment_verified_at: null,
    user_id: 'test-user',
    payment_method: 'transfer',
    simulated_payment_amount: null,
    simulated_payment_reference: null,
    deposit_amount_due: null,
    deposit_discount_code: null,
    referral_source: null,
    feedback_contact_consent: false
  });

  const seedAdminAppointment = () => {
    localStorage.setItem('user_role', 'admin');
    localStorage.setItem('supabase_url', 'https://example.supabase.co');
    localStorage.setItem('supabase_key', 'public-test-key');
    localStorage.setItem('token', 'test-token');
    service.citas.set([makeLocalAppointment()]);
  };

  const setOnline = (online: boolean) => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: online });
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(CitasService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('keeps the storage API prefix when building signed attachment URLs', async () => {
    localStorage.setItem('supabase_url', 'https://example.supabase.co');
    localStorage.setItem('supabase_key', 'public-test-key');
    localStorage.setItem('token', 'test-token');

    const appointment = {
      ...makeRemoteAppointment('pendiente'),
      payment_receipt_path: 'user-1/appointment-1/receipt.jpg'
    };
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify([appointment]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        signedURL: '/object/sign/tattoo-attachments/user-1/appointment-1/receipt.jpg?token=test'
      }), { status: 200 }));

    await service.cargarCitasRemotas();

    expect(service.citas()[0].paymentReceiptUrl).toBe(
      'https://example.supabase.co/storage/v1/object/sign/tattoo-attachments/user-1/appointment-1/receipt.jpg?token=test'
    );
  });

  it('confirms a manual appointment using its agreed price without verifying payment', async () => {
    seedAdminAppointment();
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        ...makeRemoteAppointment('confirmada'),
        payment_method: 'none'
      }]), { status: 200 }));

    await service.confirmarCitaManual('appointment-1', 150);

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[0][0])).toContain('/rpc/confirm_manual_appointment');
    expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body))).toEqual({
      p_id: 'appointment-1',
      p_price: 150
    });
    expect(service.citas()[0].estado).toBe('Confirmada');
    expect(service.citas()[0].paymentVerifiedAt).toBeNull();
  });

  it('rejects manual confirmation without a positive agreed price', async () => {
    seedAdminAppointment();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(service.confirmarCitaManual('appointment-1', 0)).rejects.toThrow(
      'Registra un precio acordado mayor que cero antes de confirmar la cita.'
    );

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('refreshes the appointment and rejects a save based on a stale status', async () => {
    localStorage.setItem('supabase_url', 'https://example.supabase.co');
    localStorage.setItem('supabase_key', 'public-test-key');
    localStorage.setItem('token', 'test-token');

    const makeAppointment = (status: string) => ({
      id: 'appointment-1',
      client_name: 'Test client',
      appointment_date: '2026-11-12',
      artist: 'Test artist',
      style: 'Blackwork',
      body_area: 'Arm',
      status,
      price: 100,
      notes: null,
      size_cm: 10,
      tattoo_reference_path: null,
      catalog_design_id: null,
      catalog_image_url: null,
      payment_receipt_path: null,
      ai_analysis: null,
      original_price: null,
      payment_verified_at: null,
      user_id: 'test-user'
    });
    const listResponse = (status: string) => new Response(JSON.stringify([makeAppointment(status)]), { status: 200 });
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(listResponse('pendiente'))
      .mockResolvedValueOnce(new Response('false', { status: 200 }))
      .mockResolvedValueOnce(listResponse('completada'));

    await service.cargarCitasRemotas();
    const staleCopy = { ...service.citas()[0], estado: 'Confirmada' };

    await expect(service.actualizarCita(staleCopy)).rejects.toThrow(
      'Otra persona modificó esta cita. Se actualizó el listado'
    );

    expect(JSON.parse(String(fetchSpy.mock.calls[1][1]?.body)).p_expected_status).toBe('pendiente');
    expect(service.citas()[0].estado).toBe('Completada');
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('queues an admin status change offline and synchronizes it when the connection returns', async () => {
    seedAdminAppointment();
    setOnline(false);

    const result = await service.actualizarCita({ ...service.citas()[0], estado: 'Confirmada' });

    expect(result).toBe('queued');
    expect(service.citas()[0].estado).toBe('Confirmada');
    expect(service.pendingStatusUpdates()).toEqual([{
      id: 'appointment-1',
      expectedStatus: 'pendiente',
      nextStatus: 'confirmada',
      state: 'pending'
    }]);

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify([makeRemoteAppointment('pendiente')]), { status: 200 }))
      .mockResolvedValueOnce(new Response('true', { status: 200 }));
    setOnline(true);
    await service.sincronizarEstadosPendientes();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetchSpy.mock.calls[1][1]?.body))).toMatchObject({
      p_id: 'appointment-1',
      p_status: 'confirmada',
      p_expected_status: 'pendiente'
    });
    expect(service.pendingStatusUpdates()).toEqual([]);
    expect(service.citas()[0].estado).toBe('Confirmada');
    expect(service.syncMessage()).toContain('sincronizaron');
  });

  it('keeps a stale offline change as a conflict and refreshes the remote status', async () => {
    seedAdminAppointment();
    setOnline(false);
    await service.actualizarCita({ ...service.citas()[0], estado: 'Confirmada' });

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify([makeRemoteAppointment('cancelada')]), { status: 200 }));
    setOnline(true);
    await service.sincronizarEstadosPendientes();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(service.pendingStatusUpdates()[0]).toMatchObject({
      id: 'appointment-1',
      state: 'conflict'
    });
    expect(service.citas()[0].estado).toBe('Cancelada');
    expect(service.syncMessage()).toContain('Conflicto');
  });

  it('does not queue unrelated appointment edits while offline', async () => {
    seedAdminAppointment();
    setOnline(false);

    await expect(service.actualizarCita({
      ...service.citas()[0],
      estado: 'Confirmada',
      observaciones: 'Changed offline'
    })).rejects.toThrow('Sin conexión solo se puede cambiar el estado');

    expect(service.pendingStatusUpdates()).toEqual([]);
    expect(service.citas()[0].estado).toBe('Pendiente');
  });

  it('does not let a client queue an offline status change', async () => {
    seedAdminAppointment();
    localStorage.setItem('user_role', 'cliente');
    setOnline(false);

    await expect(service.actualizarCita({
      ...service.citas()[0],
      estado: 'Confirmada'
    })).rejects.toThrow('Solo una cuenta administradora puede cambiar el estado');

    expect(service.pendingStatusUpdates()).toEqual([]);
    expect(service.citas()[0].estado).toBe('Pendiente');
  });
});
