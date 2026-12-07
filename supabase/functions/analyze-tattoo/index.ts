const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

interface AnalysisRequest {
  imageBase64?: string;
  imageUrl?: string;
  mediaType?: string;
  style: string;
  sizeCm: number;
  bodyArea: string;
}

function isFullBackArea(bodyArea: string): boolean {
  const normalized = bodyArea.trim().toLowerCase();
  return normalized === 'espalda' || normalized === 'espalda completa';
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

const SYSTEM_INSTRUCTION = 'Analiza el diseño de tatuaje y estima cuántas sesiones profesionales requeriría realizarlo, considerando la imagen, el tamaño indicado y la zona del cuerpo. Devuelve solo JSON con: style (texto breve), colors (lista de colores dominantes), lineDetail (simple|medio|alto), shading (ninguno|medio|alto), complexity (simple|media|alta|muy_alta), elements (lista breve de elementos visibles), explanation (resumen breve), estimatedSessionsMin (entero de 1 a 8) y estimatedSessionsMax (entero de 1 a 8, mayor o igual que estimatedSessionsMin). No inventes detalles visuales ni prometas un precio exacto; las sesiones y la cotización son preliminares y el artista debe confirmarlas.';

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    style: { type: 'string' },
    colors: { type: 'array', items: { type: 'string' } },
    lineDetail: { type: 'string', enum: ['simple', 'medio', 'alto'] },
    shading: { type: 'string', enum: ['ninguno', 'medio', 'alto'] },
    complexity: { type: 'string', enum: ['simple', 'media', 'alta', 'muy_alta'] },
    elements: { type: 'array', items: { type: 'string' } },
    explanation: { type: 'string' },
    estimatedSessionsMin: { type: 'integer', minimum: 1, maximum: 8 },
    estimatedSessionsMax: { type: 'integer', minimum: 1, maximum: 8 }
  },
  required: [
    'style',
    'colors',
    'lineDetail',
    'shading',
    'complexity',
    'elements',
    'explanation',
    'estimatedSessionsMin',
    'estimatedSessionsMax'
  ]
};

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return Response.json({ error: 'Método no permitido.' }, { status: 405, headers: corsHeaders });
  }

  const authorization = request.headers.get('Authorization') ?? request.headers.get('authorization');
  if (!authorization) {
    return Response.json({ error: 'Inicia sesión para cotizar.' }, { status: 401, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  if (!supabaseUrl || !anonKey || !geminiKey) {
    console.error('Missing Supabase/Gemini env vars for analyze-tattoo');
    return Response.json({ error: 'La función de análisis no está configurada en el servidor.' }, { status: 503, headers: corsHeaders });
  }

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: authorization }
  });
  if (!authResponse.ok) {
    const authError = await authResponse.text();
    console.error('Supabase auth validation failed for analyze-tattoo:', authResponse.status, authError);
    return Response.json({ error: 'La sesión no es válida.' }, { status: 401, headers: corsHeaders });
  }

  let input: AnalysisRequest;
  try {
    input = await request.json() as AnalysisRequest;
  } catch {
    return Response.json({ error: 'La solicitud de análisis no es válida.' }, { status: 400, headers: corsHeaders });
  }

  if (typeof input !== 'object' || input === null) {
    return Response.json({ error: 'La solicitud de análisis no es válida.' }, { status: 400, headers: corsHeaders });
  }

  const hasImage = (typeof input.imageBase64 === 'string' && input.imageBase64.length > 0)
    || (typeof input.imageUrl === 'string' && input.imageUrl.length > 0);
  const validSize = Number.isFinite(input.sizeCm)
    && input.sizeCm >= 0
    && input.sizeCm <= 40
    && (input.sizeCm > 0 || (typeof input.bodyArea === 'string' && isFullBackArea(input.bodyArea)));
  if (!hasImage || !validSize || typeof input.bodyArea !== 'string' || !input.bodyArea.trim()) {
    return Response.json({ error: 'Incluye una imagen, una zona y un tamaño válido. 0 cm solo se permite para espalda completa.' }, { status: 400, headers: corsHeaders });
  }
  if (input.imageBase64 && input.imageBase64.length > 7_000_000) {
    return Response.json({ error: 'La imagen supera el tamaño admitido para analizar.' }, { status: 413, headers: corsHeaders });
  }
  if (input.imageUrl && !/^https:\/\/(images\.unsplash\.com|[^/]+\.supabase\.co\/storage\/v1\/object\/public\/tattoo-catalog)\//i.test(input.imageUrl)) {
    return Response.json({ error: 'La imagen del catálogo no proviene de una fuente admitida.' }, { status: 400, headers: corsHeaders });
  }

  const allowedMediaTypes = ['image/jpeg', 'image/png', 'image/webp'];
  let mediaType = input.mediaType || 'image/jpeg';
  let imageBase64 = input.imageBase64;
  if (imageBase64 && !allowedMediaTypes.includes(mediaType)) {
    return Response.json({ error: 'El formato de imagen no está admitido.' }, { status: 400, headers: corsHeaders });
  }

  if (!imageBase64 && input.imageUrl) {
    let imageResponse: Response;
    try {
      imageResponse = await fetch(input.imageUrl, {
        redirect: 'error',
        signal: AbortSignal.timeout(8000)
      });
    } catch (error) {
      console.error('Tattoo reference image fetch failed:', error);
      return Response.json({ error: 'No se pudo cargar la imagen de referencia.' }, { status: 502, headers: corsHeaders });
    }
    if (!imageResponse.ok) {
      console.error('Tattoo reference image fetch returned:', imageResponse.status);
      return Response.json({ error: 'No se pudo cargar la imagen de referencia.' }, { status: 502, headers: corsHeaders });
    }

    mediaType = imageResponse.headers.get('content-type')?.split(';')[0].trim() || '';
    const contentLength = Number(imageResponse.headers.get('content-length'));
    if (
      !allowedMediaTypes.includes(mediaType)
      || (Number.isFinite(contentLength) && contentLength > 5_000_000)
    ) {
      return Response.json({ error: 'La imagen supera el tamaño admitido o tiene un formato no válido.' }, { status: 413, headers: corsHeaders });
    }

    const imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
    if (imageBytes.length > 5_000_000) {
      return Response.json({ error: 'La imagen supera el tamaño admitido para analizar.' }, { status: 413, headers: corsHeaders });
    }
    imageBase64 = bytesToBase64(imageBytes);
  }
  if (!imageBase64) {
    return Response.json({ error: 'Incluye una imagen de referencia para cotizar.' }, { status: 400, headers: corsHeaders });
  }

  let response: Response;
  try {
    response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'x-goog-api-key': geminiKey,
        'Content-Type': 'application/json',
        'Api-Revision': '2026-05-20'
      },
      body: JSON.stringify({
        model: Deno.env.get('GEMINI_MODELO') ?? 'gemini-3.1-flash-lite',
        system_instruction: SYSTEM_INSTRUCTION,
        input: [
          { type: 'text', text: `Estilo indicado: ${input.style || 'sin indicar'}. Tamaño: ${input.sizeCm} cm. Zona: ${input.bodyArea}.` },
          { type: 'image', data: imageBase64, mime_type: mediaType }
        ],
        response_format: { type: 'text', mime_type: 'application/json', schema: RESPONSE_SCHEMA },
        generation_config: { thinking_level: 'low' },
        store: false
      }),
      signal: AbortSignal.timeout(25_000)
    });
  } catch (error) {
    console.error('Gemini tattoo analysis request failed:', error);
    return Response.json({ error: 'El servicio de análisis no respondió a tiempo.' }, { status: 504, headers: corsHeaders });
  }

  if (!response.ok) {
    const detail = await response.text();
    console.error('Gemini tattoo analysis failed:', response.status, detail);
    return Response.json({ error: 'No se pudo analizar la imagen. Inténtalo nuevamente.' }, { status: 502, headers: corsHeaders });
  }

  let content: string;
  try {
    const result: unknown = await response.json();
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
      throw new Error('Gemini returned no text analysis.');
    }
    content = textContent.text;
  } catch (error) {
    console.error('Gemini tattoo analysis response could not be read:', error);
    return Response.json({ error: 'El servicio de análisis devolvió una respuesta vacía.' }, { status: 502, headers: corsHeaders });
  }

  try {
    const analysis = JSON.parse(content) as Record<string, unknown>;
    const lineDetail = ['simple', 'medio', 'alto'].includes(String(analysis.lineDetail)) ? analysis.lineDetail : 'medio';
    const shading = ['ninguno', 'medio', 'alto'].includes(String(analysis.shading)) ? analysis.shading : 'medio';
    const complexity = ['simple', 'media', 'alta', 'muy_alta'].includes(String(analysis.complexity)) ? analysis.complexity : 'media';
    const colors = Array.isArray(analysis.colors) ? analysis.colors.filter((value): value is string => typeof value === 'string').slice(0, 6) : [];
    const elements = Array.isArray(analysis.elements) ? analysis.elements.filter((value): value is string => typeof value === 'string').slice(0, 6) : [];
    const estimatedSessionsMin = analysis.estimatedSessionsMin;
    const estimatedSessionsMax = analysis.estimatedSessionsMax;
    if (
      !Number.isInteger(estimatedSessionsMin)
      || !Number.isInteger(estimatedSessionsMax)
      || Number(estimatedSessionsMin) < 1
      || Number(estimatedSessionsMax) > 8
      || Number(estimatedSessionsMin) > Number(estimatedSessionsMax)
    ) {
      return Response.json({ error: 'El servicio no devolvió una estimación válida de sesiones.' }, { status: 502, headers: corsHeaders });
    }

    return Response.json({
      style: typeof analysis.style === 'string' ? analysis.style.slice(0, 80) : '',
      colors,
      lineDetail,
      shading,
      complexity,
      elements,
      estimatedSessionsMin,
      estimatedSessionsMax,
      explanation: typeof analysis.explanation === 'string' ? analysis.explanation.slice(0, 300) : ''
    }, { headers: corsHeaders });
  } catch {
    return Response.json({ error: 'No se pudo interpretar el análisis de la imagen.' }, { status: 502, headers: corsHeaders });
  }
});
