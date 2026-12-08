import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { requireUser } from '../_shared/auth.ts';
import {
  badRequest,
  jsonResponse,
  methodNotAllowed,
  optionsResponse,
  serverError,
} from '../_shared/http.ts';
import { validateSearchBody } from '../_shared/validate.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') return optionsResponse();
  if (req.method !== 'POST') return methodNotAllowed();

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest('Invalid JSON body');
  }

  const validated = validateSearchBody(body);
  if (typeof validated === 'string') return badRequest(validated);

  const { data, error } = await auth.client.rpc('fuzzy_search_food_database', {
    q: validated.query,
    lim: validated.limit,
  });

  if (error) {
    console.error('search-foods rpc:', error.message);
    return serverError('Search failed');
  }

  return jsonResponse({ foods: Array.isArray(data) ? data : [] });
});
