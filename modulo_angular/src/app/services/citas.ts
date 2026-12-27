import { Injectable, signal } from '@angular/core';
import { CitaTatuaje } from '../models/cita.model';

class SessionExpiredError extends Error {
  constructor() {
    super('Tu sesión ha vencido. Se está comprobando si puede restaurarse.');
    this.name = 'SessionExpiredError';
  }
}

const STORAGE_KEY = 'moduloAngularCitas';
const STORAGE_MIGRATION_KEY = 'moduloAngularCitasSinDatosDemoV1';
const PENDING_STATUS_UPDATES_KEY = 'inkiron.admin.pending-status-updates.v1';

interface PendingStatusUpdate {
  id: string;
  expectedStatus: string;
  nextStatus: string;
  state: 'pending' | 'conflict';
}

export interface Tatuador {
  id: string;
  nombre: string;
  activo: boolean;
}

export interface MensajeCita {
  id: string;
  appointment_id: string;
  sender_role: 'cliente' | 'admin';
  body: string;
  created_at: string;
}

export interface ConfiguracionPago {
  bank_name: string;
  account_holder: string;
  account_type: string;
  account_number: string;
  account_id_number: string;
}

@Injectable({
  providedIn: 'root'
})
export class CitasService {
  private defaultCitas: CitaTatuaje[] = [];
  readonly syncMessage = signal('');
  readonly pendingStatusUpdates = signal<PendingStatusUpdate[]>(this.readPendingStatusUpdates());
  private syncingStatusUpdates = false;

  /* Citas de demostración retiradas: las citas reales se guardan en Supabase.
    {
      id: '1',
      cliente: 'Jandry Sanchez',
      fecha: '2026-07-05',
      estilo: 'Blackwork',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Antebrazo',
      estado: 'Confirmada',
      precio: 180,
      observaciones: 'Requiere diseño geométrico de referencia.'
    },
    {
      id: '2',
      cliente: 'Jordan Solorzano',
      fecha: '2026-07-06',
      estilo: 'Tradicional',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Pecho',
      estado: 'Pendiente',
      precio: 140,
      observaciones: 'Pendiente de confirmar abono.'
    },
    {
      id: '3',
      cliente: 'Carlos Mendoza',
      fecha: '2026-07-08',
      estilo: 'Realismo',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Espalda',
      estado: 'En diseño',
      precio: 260,
      observaciones: 'Sesión en dos jornadas.'
    },
    {
      id: '4',
      cliente: 'Valeria Paredes',
      fecha: '2026-07-09',
      estilo: 'Minimalista',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Muneca',
      estado: 'Pendiente',
      precio: 95,
      observaciones: 'Primera cita del cliente.'
    },
    {
      id: '5',
      cliente: 'Andres Zambrano',
      fecha: '2026-07-10',
      estilo: 'Tribal',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Hombro',
      estado: 'Confirmada',
      precio: 185,
      observaciones: 'Diseno aprobado por WhatsApp.'
    },
    {
      id: '6',
      cliente: 'Melissa Alcivar',
      fecha: '2026-07-11',
      estilo: 'Blackwork',
      tatuador: 'Jordan Solorzano',
      zonaCuerpo: 'Antebrazo',
      estado: 'En diseño',
      precio: 210,
      observaciones: 'Falta definir detalles de sombras.'
    },
    {
      id: '7',
      cliente: 'Luis Intriago',
      fecha: '2026-07-12',
      estilo: 'Realismo',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Pecho',
      estado: 'Cancelada',
      precio: 300,
      observaciones: 'Cliente reagendara en agosto.'
    },
    {
      id: '8',
      cliente: 'Karen Vera',
      fecha: '2026-07-13',
      estilo: 'Lettering',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Costillas',
      estado: 'Pendiente',
      precio: 120,
      observaciones: 'Pendiente pago de reserva.'
    },
    {
      id: '9',
      cliente: 'Diego Cevallos',
      fecha: '2026-07-14',
      estilo: 'Neo tradicional',
      tatuador: 'Jordan Solorzano',
      zonaCuerpo: 'Pierna',
      estado: 'Confirmada',
      precio: 240,
      observaciones: 'Sesion de 4 horas.'
    },
    {
      id: '10',
      cliente: 'Fernanda Pincay',
      fecha: '2026-07-15',
      estilo: 'Acuarela',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Tobillo',
      estado: 'En diseño',
      precio: 160,
      observaciones: 'Cliente envio referencias nuevas.'
    },
    {
      id: '11',
      cliente: 'Ruben Cardenas',
      fecha: '2026-07-16',
      estilo: 'Black and grey',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Espalda',
      estado: 'Confirmada',
      precio: 380,
      observaciones: 'Proyecto grande por sesiones.'
    },
    {
      id: '12',
      cliente: 'Camila Loor',
      fecha: '2026-07-17',
      estilo: 'Minimalista',
      tatuador: 'Jordan Solorzano',
      zonaCuerpo: 'Cuello',
      estado: 'Pendiente',
      precio: 110,
      observaciones: 'Solo linea fina.'
    },
    {
      id: '13',
      cliente: 'Esteban Mero',
      fecha: '2026-07-18',
      estilo: 'Biomecanico',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Brazo',
      estado: 'Cancelada',
      precio: 290,
      observaciones: 'Sin respuesta del cliente.'
    },
    {
      id: '14',
      cliente: 'Sofia Choez',
      fecha: '2026-07-19',
      estilo: 'Dotwork',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Clavicula',
      estado: 'Confirmada',
      precio: 175,
      observaciones: 'Llega con referencia impresa.'
    },
    {
      id: '15',
      cliente: 'Martin Delgado',
      fecha: '2026-07-20',
      estilo: 'Tradicional',
      tatuador: 'Jordan Solorzano',
      zonaCuerpo: 'Pantorrilla',
      estado: 'Pendiente',
      precio: 200,
      observaciones: 'Cotizacion aceptada, falta abono.'
    },
    {
      id: '16',
      cliente: 'Paola Santana',
      fecha: '2026-07-21',
      estilo: 'Fineline',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Costillas',
      estado: 'En diseño',
      precio: 150,
      observaciones: 'Diseno floral en progreso.'
    },
    {
      id: '17',
      cliente: 'Javier Quijije',
      fecha: '2026-07-22',
      estilo: 'Old school',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Antebrazo',
      estado: 'Confirmada',
      precio: 230,
      observaciones: 'Sesion agendada por la tarde.'
    },
    {
      id: '18',
      cliente: 'Nicole Solis',
      fecha: '2026-07-23',
      estilo: 'Acuarela',
      tatuador: 'Jordan Solorzano',
      zonaCuerpo: 'Espalda',
      estado: 'Cancelada',
      precio: 275,
      observaciones: 'Cliente viaja fuera de la ciudad.'
    },
    {
      id: '19',
      cliente: 'Daniel Bravo',
      fecha: '2026-07-24',
      estilo: 'Blackwork',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Brazo',
      estado: 'Pendiente',
      precio: 205,
      observaciones: 'Pendiente confirmacion final.'
    },
    {
      id: '20',
      cliente: 'Lucia Anchundia',
      fecha: '2026-07-25',
      estilo: 'Realismo',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Muslo',
      estado: 'Confirmada',
      precio: 340,
      observaciones: 'Proyecto con sombreado completo.'
    },
    {
      id: '21',
      cliente: 'Bruno Zamora',
      fecha: '2026-07-26',
      estilo: 'Geometrico',
      tatuador: 'Jordan Solorzano',
      zonaCuerpo: 'Hombro',
      estado: 'En diseño',
      precio: 220,
      observaciones: 'Diseno pendiente de ajustes.'
    },
    {
      id: '22',
      cliente: 'Alejandra Moreira',
      fecha: '2026-07-27',
      estilo: 'Minimalista',
      tatuador: 'Jesus Macias',
      zonaCuerpo: 'Tobillo',
      estado: 'Pendiente',
      precio: 98,
      observaciones: 'Cliente solicita cita matutina.'
    },
    {
      id: '23',
      cliente: 'Gustavo Pino',
      fecha: '2026-07-28',
      estilo: 'Tribal',
      tatuador: 'Jehu Villamar',
      zonaCuerpo: 'Pecho',
      estado: 'Confirmada',
      precio: 260,
      observaciones: 'Abono registrado en caja.'
    }
  */

  citas = signal<CitaTatuaje[]>(this.loadCitas());
  tatuadores = signal<Tatuador[]>([]);
  private readonly estadoRemotoPorCita = new Map<string, string>();

  private getRemoteConfig(): { url: string; key: string; token: string } | null {
    const params = new URLSearchParams(window.location.search);
    const url = localStorage.getItem('supabase_url') || params.get('supabaseUrl');
    const key = localStorage.getItem('supabase_key') || params.get('supabaseKey');
    const token = localStorage.getItem('token');
    return url && key && token ? { url, key, token } : null;
  }

  private async getResponseError(response: Response, fallbackMessage: string): Promise<Error> {
    if (response.status === 401) {
      (window.top ?? window).location.assign('/');
      return new SessionExpiredError();
    }

    const body = await response.text();
    if (!body) return new Error(fallbackMessage);

    try {
      const details = JSON.parse(body) as { message?: string; hint?: string; details?: string };
      const message = [details.message, details.hint, details.details].filter(Boolean).join(' ');
      return new Error(message || fallbackMessage);
    } catch {
      return new Error(body);
    }
  }

  async cargarCitasRemotas(): Promise<void> {
    const config = this.getRemoteConfig();
    if (!config) return;

    const response = await fetch(`${config.url}/rest/v1/rpc/get_appointments_for_admin`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json'
      },
      body: '{}'
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudieron cargar las citas de clientes.');

    const data = await response.json() as Array<{
      id: string; client_name: string; appointment_date: string; artist: string;
      style: string; body_area: string; status: string; price: number; notes: string | null;
      size_cm: number | null; tattoo_reference_path: string | null; catalog_design_id: string | null;
      catalog_image_url: string | null; payment_receipt_path: string | null; ai_analysis: CitaTatuaje['aiAnalysis'];
      original_price: number | null; payment_verified_at: string | null; user_id: string;
      payment_method: 'transfer' | 'simulated' | 'none'; simulated_payment_amount: number | null;
      simulated_payment_reference: string | null;
      deposit_amount_due: number | null; deposit_discount_code: string | null;
      referral_source: string | null; feedback_contact_consent: boolean;
    }>;
    const citas = await Promise.all(data.map(async (cita) => ({
      id: cita.id,
      cliente: cita.client_name,
      fecha: cita.appointment_date,
      tatuador: cita.artist,
      estilo: cita.style,
      zonaCuerpo: cita.body_area,
      estado: cita.status.charAt(0).toUpperCase() + cita.status.slice(1),
      precio: Number(cita.price),
      observaciones: cita.notes ?? '',
      sizeCm: cita.size_cm,
      tattooReferenceUrl: await this.getPrivateFileUrl(cita.tattoo_reference_path),
      catalogDesignId: cita.catalog_design_id,
      catalogImageUrl: cita.catalog_image_url,
      paymentReceiptUrl: await this.getPrivateFileUrl(cita.payment_receipt_path),
      paymentMethod: cita.payment_method,
      simulatedPaymentAmount: cita.simulated_payment_amount,
      simulatedPaymentReference: cita.simulated_payment_reference,
      depositAmountDue: cita.deposit_amount_due,
      depositDiscountCode: cita.deposit_discount_code,
      referralSource: cita.referral_source,
      feedbackContactConsent: cita.feedback_contact_consent,
      aiAnalysis: cita.ai_analysis,
      originalPrice: cita.original_price,
      paymentVerifiedAt: cita.payment_verified_at,
      userId: cita.user_id
    })));
    this.estadoRemotoPorCita.clear();
    for (const cita of data) {
      this.estadoRemotoPorCita.set(cita.id, cita.status);
    }
    this.citas.set(citas);
    this.saveCitas(citas);
  }

  private async getPrivateFileUrl(path: string | null): Promise<string | null> {
    if (!path) return null;
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const encodedPath = path.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(`${config.url}/storage/v1/object/sign/tattoo-attachments/${encodedPath}`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ expiresIn: 600 })
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo abrir un archivo adjunto.');
    const data = await response.json() as { signedURL?: string };
    if (!data.signedURL) throw new Error('Supabase no devolvió el enlace temporal del archivo.');
    if (/^https?:\/\//i.test(data.signedURL)) return data.signedURL;

    const signedPath = data.signedURL.replace(/^\/+/, '');
    const storagePath = signedPath.startsWith('storage/v1/')
      ? signedPath
      : `storage/v1/${signedPath}`;
    return new URL(`/${storagePath}`, config.url).toString();
  }

  async confirmarPago(id: string): Promise<void> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const response = await fetch(`${config.url}/rest/v1/rpc/confirm_appointment_payment`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_id: id })
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo confirmar el pago.');
    await this.cargarCitasRemotas();
  }

  async confirmarCitaManual(id: string, price: number): Promise<void> {
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error('Registra un precio acordado mayor que cero antes de confirmar la cita.');
    }

    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const response = await fetch(`${config.url}/rest/v1/rpc/confirm_manual_appointment`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_id: id, p_price: price })
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo confirmar la cita manual.');
    await this.cargarCitasRemotas();
  }

  async crearCodigoDescuento(appointmentId: string, finalPrice: number): Promise<string> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const response = await fetch(`${config.url}/rest/v1/rpc/create_discount_code_for_admin`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_appointment_id: appointmentId, p_final_price: finalPrice })
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo crear el código de descuento.');
    return await response.json() as string;
  }

  async getMensajesCita(appointmentId: string): Promise<MensajeCita[]> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const query = new URLSearchParams({
      select: 'id,appointment_id,sender_role,body,created_at',
      appointment_id: `eq.${appointmentId}`,
      order: 'created_at.asc'
    });
    const response = await fetch(`${config.url}/rest/v1/appointment_messages?${query}`, {
      headers: { apikey: config.key, Authorization: `Bearer ${config.token}` }
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo cargar la conversación.');
    return await response.json() as MensajeCita[];
  }

  async enviarMensajeCita(appointmentId: string, body: string): Promise<void> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const response = await fetch(`${config.url}/rest/v1/appointment_messages`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ appointment_id: appointmentId, sender_role: 'admin', body: body.trim() })
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo enviar el mensaje.');
  }

  async getConfiguracionPago(): Promise<ConfiguracionPago> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const response = await fetch(`${config.url}/rest/v1/studio_payment_settings?id=eq.true&select=bank_name,account_holder,account_type,account_number,account_id_number`, {
      headers: { apikey: config.key, Authorization: `Bearer ${config.token}` }
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo cargar la configuración de abonos.');
    const data = await response.json() as ConfiguracionPago[];
    if (!data.length) throw new Error('No existe una configuración de pago.');
    return data[0];
  }

  async guardarConfiguracionPago(settings: ConfiguracionPago): Promise<void> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');
    const response = await fetch(`${config.url}/rest/v1/studio_payment_settings`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({ id: true, ...settings, updated_at: new Date().toISOString() })
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo guardar la configuración de abonos.');
  }

  async cargarTatuadoresRemotos(): Promise<void> {
    const config = this.getRemoteConfig();
    if (!config) return;

    const response = await fetch(`${config.url}/rest/v1/rpc/get_artists_for_admin`, {
      method: 'POST',
      headers: { apikey: config.key, Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      body: '{}'
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudieron cargar los tatuadores.');

    const data = await response.json() as Array<{ id: string; name: string; active: boolean }>;
    this.tatuadores.set(data.map((tatuador) => ({
      id: tatuador.id,
      nombre: tatuador.name,
      activo: tatuador.active
    })));
  }

  async agregarTatuador(nombre: string): Promise<void> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');

    const response = await fetch(`${config.url}/rest/v1/rpc/add_artist_for_admin`, {
      method: 'POST',
      headers: { apikey: config.key, Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_name: nombre.trim() })
    });
    if (!response.ok) throw new Error('No se pudo agregar el tatuador.');
    await this.cargarTatuadoresRemotos();
  }

  async retirarTatuador(id: string): Promise<void> {
    const config = this.getRemoteConfig();
    if (!config) throw new Error('No se encontró la configuración de Supabase.');

    const response = await fetch(`${config.url}/rest/v1/rpc/remove_artist_for_admin`, {
      method: 'POST',
      headers: { apikey: config.key, Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id })
    });
    if (!response.ok) throw new Error('No se pudo retirar el tatuador.');
    await this.cargarTatuadoresRemotos();
  }

  private saveCitas(citas: CitaTatuaje[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(citas));
  }

  private loadCitas(): CitaTatuaje[] {
    if (localStorage.getItem(STORAGE_MIGRATION_KEY) !== 'true') {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.setItem(STORAGE_MIGRATION_KEY, 'true');
      return [];
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [...this.defaultCitas];
    }
    try {
      const parsed = JSON.parse(raw) as CitaTatuaje[];
      if (!Array.isArray(parsed)) {
        return [...this.defaultCitas];
      }
      // Migración defensiva para datos antiguos guardados sin nuevos campos.
      return parsed.map((cita) => ({
        ...cita,
        precio: Number(cita.precio ?? 0),
        observaciones: cita.observaciones ?? ''
      }));
    } catch {
      return [...this.defaultCitas];
    }
  }

  private updateAndSave(updateFn: (current: CitaTatuaje[]) => CitaTatuaje[]) {
    const next = updateFn(this.citas());
    this.citas.set(next);
    this.saveCitas(next);
  }

  obtenerCitaPorId(id: string): CitaTatuaje | undefined {
    return this.citas().find(c => c.id === id);
  }

  agregarCita(cita: CitaTatuaje) {
    this.updateAndSave(list => [...list, cita]);
  }

  async eliminarCita(id: string) {
    const config = this.getRemoteConfig();
    if (config) {
      const response = await fetch(`${config.url}/rest/v1/rpc/delete_appointment_for_admin`, {
        method: 'POST',
        headers: { apikey: config.key, Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_id: id })
      });
      if (!response.ok) throw await this.getResponseError(response, 'No se pudo eliminar la cita.');
    }
    this.updateAndSave(list => list.filter(c => c.id !== id));
  }

  async actualizarCita(updated: CitaTatuaje) {
    const config = this.getRemoteConfig();
    if (config) {
      if (!navigator.onLine) {
        return this.guardarEstadoPendiente(updated);
      }

      const expectedStatus = this.estadoRemotoPorCita.get(updated.id);
      if (expectedStatus === undefined) {
        await this.cargarCitasRemotas();
        throw new Error('Se actualizó el listado para verificar la cita. Revísala y vuelve a guardar.');
      }

      const saved = await this.actualizarCitaRemota(updated, expectedStatus, config);
      if (saved !== true) {
        try {
          await this.cargarCitasRemotas();
        } catch (error) {
          const reason = error instanceof Error ? error.message : 'error desconocido';
          throw new Error(`Otra persona modificó esta cita. No se pudo actualizar el listado: ${reason}`);
        }
        throw new Error('Otra persona modificó esta cita. Se actualizó el listado; revisa los datos antes de volver a guardar.');
      }

      this.estadoRemotoPorCita.set(updated.id, updated.estado.toLowerCase());
      this.removePendingStatusUpdate(updated.id);
      this.syncMessage.set('');
    }
    this.updateAndSave(list => list.map(c => c.id === updated.id ? updated : c));
    return 'saved';
  }

  async sincronizarEstadosPendientes(): Promise<void> {
    if (!navigator.onLine || this.syncingStatusUpdates) return;
    const pending = this.pendingStatusUpdates().filter(update => update.state === 'pending');
    if (pending.length === 0) return;

    const config = this.getRemoteConfig();
    if (!config) {
      this.syncMessage.set('Hay cambios pendientes, pero no se encontró una sesión válida para sincronizarlos.');
      return;
    }

    this.syncingStatusUpdates = true;
    try {
      await this.cargarCitasRemotas();
      for (const update of pending) {
        const remoteStatus = this.estadoRemotoPorCita.get(update.id);
        const current = this.citas().find(cita => cita.id === update.id);
        if (!current || remoteStatus !== update.expectedStatus) {
          this.markStatusUpdateConflict(update);
          continue;
        }

        const updated = { ...current, estado: this.formatStatus(update.nextStatus) };
        const saved = await this.actualizarCitaRemota(updated, update.expectedStatus, config);
        if (!saved) {
          await this.cargarCitasRemotas();
          this.markStatusUpdateConflict(update);
          continue;
        }

        this.estadoRemotoPorCita.set(update.id, update.nextStatus);
        this.updateAndSave(list => list.map(cita => cita.id === update.id ? updated : cita));
        this.removePendingStatusUpdate(update.id);
      }

      if (this.pendingStatusUpdates().some(update => update.state === 'pending')) {
        this.syncMessage.set('No se pudieron sincronizar todos los cambios. Se mantienen guardados en este dispositivo.');
      } else if (this.pendingStatusUpdates().some(update => update.state === 'conflict')) {
        this.syncMessage.set('Conflicto: otra sesión cambió una cita. No se sobrescribió; revisa el estado actual y guarda otra vez.');
      } else {
        this.syncMessage.set('Los cambios sin conexión se sincronizaron.');
      }
    } catch (error) {
      console.error('No se pudieron sincronizar los cambios offline de citas:', error);
      this.syncMessage.set('No se pudo sincronizar. El cambio sigue guardado en este dispositivo y se reintentará al volver la conexión.');
    } finally {
      this.syncingStatusUpdates = false;
    }
  }

  private async guardarEstadoPendiente(updated: CitaTatuaje): Promise<'queued'> {
    if (localStorage.getItem('user_role') !== 'admin') {
      throw new Error('Solo una cuenta administradora puede cambiar el estado de una cita.');
    }

    const current = this.citas().find(cita => cita.id === updated.id);
    if (!current) throw new Error('No hay una copia local de esta cita para guardar el cambio offline.');
    if (
      current.cliente !== updated.cliente
      || current.fecha !== updated.fecha
      || current.tatuador !== updated.tatuador
      || current.estilo !== updated.estilo
      || current.zonaCuerpo !== updated.zonaCuerpo
      || current.precio !== updated.precio
      || current.observaciones !== updated.observaciones
    ) {
      throw new Error('Sin conexión solo se puede cambiar el estado. Los demás cambios necesitan conexión.');
    }

    const existing = this.pendingStatusUpdates().find(item => item.id === updated.id);
    const expectedStatus = existing?.state === 'pending'
      ? existing.expectedStatus
      : this.estadoRemotoPorCita.get(updated.id) ?? current.estado.toLowerCase();
    const nextStatus = updated.estado.toLowerCase();
    const queue = this.pendingStatusUpdates().filter(item => item.id !== updated.id);
    queue.push({ id: updated.id, expectedStatus, nextStatus, state: 'pending' });
    this.savePendingStatusUpdates(queue);
    this.updateAndSave(list => list.map(cita => cita.id === updated.id ? updated : cita));
    this.syncMessage.set('Cambio guardado en este dispositivo; se sincronizará cuando vuelva la conexión.');
    return 'queued';
  }

  private async actualizarCitaRemota(
    updated: CitaTatuaje,
    expectedStatus: string,
    config: { url: string; key: string; token: string }
  ): Promise<boolean> {
    const response = await fetch(`${config.url}/rest/v1/rpc/update_appointment_for_admin`, {
      method: 'POST',
      headers: { apikey: config.key, Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_id: updated.id,
        p_artist: updated.tatuador,
        p_style: updated.estilo,
        p_date: updated.fecha,
        p_start_time: null,
        p_body_area: updated.zonaCuerpo,
        p_status: updated.estado.toLowerCase(),
        p_price: updated.precio,
        p_notes: updated.observaciones,
        p_expected_status: expectedStatus
      })
    });
    if (!response.ok) throw await this.getResponseError(response, 'No se pudo guardar la cita.');
    return await response.json() as boolean;
  }

  private readPendingStatusUpdates(): PendingStatusUpdate[] {
    const raw = localStorage.getItem(PENDING_STATUS_UPDATES_KEY);
    if (!raw) return [];

    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        !Array.isArray(parsed)
        || parsed.some(item =>
          typeof item !== 'object'
          || item === null
          || !('id' in item)
          || typeof item.id !== 'string'
          || !('expectedStatus' in item)
          || typeof item.expectedStatus !== 'string'
          || !('nextStatus' in item)
          || typeof item.nextStatus !== 'string'
          || !('state' in item)
          || (item.state !== 'pending' && item.state !== 'conflict')
        )
      ) {
        throw new Error('El formato de la cola de cambios offline no es válido.');
      }
      return parsed as PendingStatusUpdate[];
    } catch (error) {
      console.error('No se pudo leer la cola de cambios offline:', error);
      this.syncMessage.set('No se pudo leer la cola de cambios offline. No se eliminaron sus datos.');
      return [];
    }
  }

  private savePendingStatusUpdates(updates: PendingStatusUpdate[]): void {
    localStorage.setItem(PENDING_STATUS_UPDATES_KEY, JSON.stringify(updates));
    this.pendingStatusUpdates.set(updates);
  }

  private removePendingStatusUpdate(id: string): void {
    this.savePendingStatusUpdates(this.pendingStatusUpdates().filter(update => update.id !== id));
  }

  private markStatusUpdateConflict(update: PendingStatusUpdate): void {
    this.savePendingStatusUpdates(this.pendingStatusUpdates().map(item =>
      item.id === update.id ? { ...item, state: 'conflict' } : item
    ));
  }

  private formatStatus(status: string): string {
    return status.charAt(0).toLocaleUpperCase('es-EC') + status.slice(1);
  }

  restaurarCitas() {
    this.citas.set([]);
    this.saveCitas([]);
  }
}