export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

export function optionsResponse(): Response {
  return new Response('ok', { headers: CORS_HEADERS });
}

export function methodNotAllowed(): Response {
  return jsonResponse({ error: 'Method not allowed' }, 405);
}

export function unauthorized(message = 'Unauthorized'): Response {
  return jsonResponse({ error: message }, 401);
}

export function badRequest(message: string, details?: unknown): Response {
  return jsonResponse({ error: message, details }, 400);
}

export function serverError(message = 'Internal error'): Response {
  return jsonResponse({ error: message }, 500);
}
