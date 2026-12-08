import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { requireUser } from '../_shared/auth.ts';
import {
  badRequest,
  jsonResponse,
  methodNotAllowed,
  optionsResponse,
  serverError,
} from '../_shared/http.ts';
import { validateFeedbackBody } from '../_shared/validate.ts';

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

  const validated = validateFeedbackBody(body);
  if (typeof validated === 'string') return badRequest(validated);

  const { error } = await auth.client.from('user_feedback').insert({
    user_id: auth.user.id,
    request_type: validated.requestType,
    subject: validated.subject,
    message: validated.message,
    status: 'pending',
  });

  if (error) {
    console.error('submit-feedback insert:', error.message);
    return serverError('Could not submit feedback');
  }

  return jsonResponse({ ok: true });
});
