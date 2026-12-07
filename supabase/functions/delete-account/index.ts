const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

async function requestSupabase(
  url: string,
  serviceRoleKey: string,
  init: RequestInit,
  action: string
): Promise<Response> {
  const response = await fetch(url, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...init.headers
    }
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Account deactivation failed during ${action}:`, response.status, detail);
    throw new Error(`No se pudo completar la acción de cuenta (${action}).`);
  }
  return response;
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método no permitido.' }, 405);

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Inicia sesión para desactivar tu cuenta.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('Missing Supabase environment variables for delete-account.');
    return jsonResponse({ error: 'La función de eliminación no está configurada en el servidor.' }, 503);
  }

  let input: { confirmation?: unknown };
  try {
    input = await request.json() as { confirmation?: unknown };
  } catch {
    return jsonResponse({ error: 'La solicitud de eliminación no es válida.' }, 400);
  }
  if (input.confirmation !== 'ELIMINAR') {
    return jsonResponse({ error: 'Confirma la acción antes de continuar.' }, 400);
  }

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: authorization }
    });
    if (!userResponse.ok) {
      console.error('Could not validate user for delete-account:', userResponse.status);
      return jsonResponse({ error: 'La sesión no es válida. Inicia sesión nuevamente.' }, 401);
    }

    const user = await userResponse.json() as { id?: string };
    if (!user.id || !/^[0-9a-f-]{36}$/i.test(user.id)) {
      return jsonResponse({ error: 'No se pudo identificar la cuenta autenticada.' }, 401);
    }

    const revokeResponse = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user.id)}/logout?scope=global`,
      {
        method: 'POST',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json'
        }
      }
    );
    if (!revokeResponse.ok) {
      const detail = await revokeResponse.text();
      console.error('Could not revoke all sessions for account deactivation:', revokeResponse.status, detail);
      throw new Error('No se pudieron cerrar todas las sesiones de la cuenta.');
    }

    const avatarListResponse = await requestSupabase(
      `${supabaseUrl}/storage/v1/object/list/avatars`,
      serviceRoleKey,
      {
        method: 'POST',
        body: JSON.stringify({ prefix: user.id, limit: 100 })
      },
      'listar las fotos de perfil'
    );
    const avatarFiles = await avatarListResponse.json() as Array<{ name?: string; id?: string | null }>;
    const avatarPaths = (avatarFiles ?? [])
      .filter(file => typeof file.name === 'string' && file.name.length > 0 && file.id)
      .map(file => `${user.id}/${file.name}`);

    if (avatarPaths.length) {
      await requestSupabase(
        `${supabaseUrl}/storage/v1/object/avatars`,
        serviceRoleKey,
        {
          method: 'DELETE',
          body: JSON.stringify({ prefixes: avatarPaths })
        },
        'eliminar las fotos de perfil'
      );
    }

    await requestSupabase(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}`,
      serviceRoleKey,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          email: `deleted-${user.id}@deleted.invalid`,
          full_name: 'Cuenta eliminada',
          phone: null,
          avatar_url: null,
          updated_at: new Date().toISOString()
        })
      },
      'anonimizar el perfil'
    );

    await requestSupabase(
      `${supabaseUrl}/rest/v1/appointments?user_id=eq.${encodeURIComponent(user.id)}`,
      serviceRoleKey,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ client_name: 'Cliente eliminado' })
      },
      'anonimizar el historial de citas'
    );

    await requestSupabase(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user.id)}`,
      serviceRoleKey,
      {
        method: 'DELETE',
        body: JSON.stringify({ should_soft_delete: true })
      },
      'eliminar y anonimizar la cuenta de autenticación'
    );

    return jsonResponse({
      success: true,
      message: 'El acceso fue desactivado; los datos personales se anonimizaron y el historial de citas se conservó.',
      removedAvatarCount: avatarPaths.length
    });
  } catch (error) {
    console.error('Account deactivation failed:', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'No se pudo completar la solicitud. Intenta de nuevo.'
    }, 500);
  }
});
