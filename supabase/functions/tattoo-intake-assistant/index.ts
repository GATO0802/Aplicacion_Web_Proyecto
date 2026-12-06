const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MODEL = Deno.env.get('GEMINI_MODELO') ?? 'gemini-3.1-flash-lite';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

interface IntakeFile {
  data: string;
  mimeType: string;
}

interface IntakeRequest {
  text?: string;
  image?: IntakeFile;
  audio?: IntakeFile;
}

function respond(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

const INSTRUCTION = `Eres un asistente para preparar una solicitud de tatuaje de INK & IRON.
Con el texto, audio o foto, propones únicamente datos que la persona haya indicado o que sean evidentes en la referencia.
- style: estilo del tatuaje, o "" si no se puede determinar.
- clientName: nombre del cliente solo si la persona lo indicó, o "" si no aparece.
- bodyArea: zona del cuerpo mencionada, o "" si no se indicó.
- sizeCm: tamaño en centímetros como número entero escrito en texto (por ejemplo "12"), o "" si no se indicó. No inventes un tamaño.
- notes: resumen breve de la idea y detalles indicados, sin agregar datos.
Responde en español. No establezcas precios ni diagnostiques la piel. La persona revisará la propuesta antes de enviar la solicitud.`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    clientName: { type: 'string' },
    style: { type: 'string' },
    bodyArea: { type: 'string' },
    sizeCm: { type: 'string' },
    notes: { type: 'string' }
  },
  required: ['clientName', 'style', 'bodyArea', 'sizeCm', 'notes']
};

function isValidFile(file: IntakeFile | undefined, kind: 'image' | 'audio'): boolean {
  if (!file) return true;
  if (typeof file.data !== 'string' || file.data.length === 0 || file.data.length > 7_000_000) return false;
  if (kind === 'image') return ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimeType);
  return ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/m4a', 'audio/wav', 'audio/mpeg'].includes(file.mimeType);
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (request.method !== 'POST') return respond({ error: 'Solo se permite POST.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  const authorization = request.headers.get('Authorization') ?? '';
  if (!supabaseUrl || !anonKey || !geminiKey) {
    console.error('Missing Supabase or Gemini secrets for tattoo-intake-assistant.');
    return respond({ error: 'El asistente todavía no está configurado en el servidor.' }, 503);
  }
  if (!authorization.startsWith('Bearer ')) {
    return respond({ error: 'Inicia sesión para usar el asistente.' }, 401);
  }

  let authResponse: Response;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: authorization },
      signal: AbortSignal.timeout(8000)
    });
  } catch (error) {
    console.error('Supabase authentication check failed:', error);
    return respond({ error: 'No se pudo validar la sesión.' }, 503);
  }
  if (!authResponse.ok) return respond({ error: 'La sesión no es válida.' }, 401);

  let input: IntakeRequest;
  try {
    input = await request.json() as IntakeRequest;
  } catch {
    return respond({ error: 'La solicitud del asistente no es válida.' }, 400);
  }
  if (typeof input !== 'object' || input === null) {
    return respond({ error: 'La solicitud del asistente no es válida.' }, 400);
  }

  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (text.length > 2000) return respond({ error: 'La descripción supera los 2000 caracteres.' }, 413);
  if (!text && !input.image && !input.audio) {
    return respond({ error: 'Describe tu idea, adjunta una imagen o graba un audio.' }, 400);
  }
  if (!isValidFile(input.image, 'image') || !isValidFile(input.audio, 'audio')) {
    return respond({ error: 'El archivo no tiene un formato permitido o supera el tamaño máximo.' }, 413);
  }

  const parts: Array<Record<string, string>> = [{ type: 'text', text: text || '(sin texto)' }];
  if (input.image) {
    parts.push({ type: 'image', data: input.image.data, mime_type: input.image.mimeType });
  }
  if (input.audio) {
    parts.push({ type: 'audio', data: input.audio.data, mime_type: input.audio.mimeType });
  }

  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: {
        'x-goog-api-key': geminiKey,
        'Content-Type': 'application/json',
        'Api-Revision': '2026-05-20'
      },
      body: JSON.stringify({
        model: MODEL,
        system_instruction: INSTRUCTION,
        input: parts,
        response_format: { type: 'text', mime_type: 'application/json', schema: RESPONSE_SCHEMA },
        generation_config: { thinking_level: 'low' },
        store: false
      }),
      signal: AbortSignal.timeout(25_000)
    });
  } catch (error) {
    console.error('Gemini request failed:', error);
    return respond({ error: 'El asistente no respondió a tiempo.' }, 504);
  }
  if (!geminiResponse.ok) {
    console.error('Gemini returned an error:', geminiResponse.status, await geminiResponse.text());
    return respond({ error: 'El asistente no está disponible ahora.' }, 503);
  }

  try {
    const result: unknown = await geminiResponse.json();
    if (typeof result !== 'object' || result === null || !('steps' in result) || !Array.isArray(result.steps)) {
      throw new Error('Gemini returned no interaction steps.');
    }
    const output = result.steps.find((step: unknown) =>
      typeof step === 'object' && step !== null && 'type' in step && step.type === 'model_output'
    );
    if (typeof output !== 'object' || output === null || !('content' in output) || !Array.isArray(output.content)) {
      throw new Error('Gemini returned no model output.');
    }
    const textContent = output.content.find((part: unknown) =>
      typeof part === 'object' && part !== null && 'type' in part && part.type === 'text'
    );
    if (typeof textContent !== 'object' || textContent === null || !('text' in textContent) || typeof textContent.text !== 'string') {
      throw new Error('Gemini returned no text proposal.');
    }

    const proposal: unknown = JSON.parse(textContent.text);
    if (typeof proposal !== 'object' || proposal === null) throw new Error('Gemini proposal was not an object.');
    const fields = proposal as Record<string, unknown>;
    if (['clientName', 'style', 'bodyArea', 'sizeCm', 'notes'].some(field => typeof fields[field] !== 'string')) {
      throw new Error('Gemini proposal was incomplete.');
    }

    return respond({
      clientName: String(fields.clientName).trim().slice(0, 80),
      style: String(fields.style).trim().slice(0, 80),
      bodyArea: String(fields.bodyArea).trim().slice(0, 80),
      sizeCm: String(fields.sizeCm).trim().slice(0, 3),
      notes: String(fields.notes).trim().slice(0, 500)
    });
  } catch (error) {
    console.error('Could not validate Gemini proposal:', error);
    return respond({ error: 'El asistente no devolvió una propuesta válida.' }, 502);
  }
});
