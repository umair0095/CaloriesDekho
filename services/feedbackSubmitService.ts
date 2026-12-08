import type { RequestTypeOption } from '../types';
import { VALIDATION } from '../constants/validation';
import { sanitizeForDatabaseText, sanitizeText } from '../utils/sanitize';
import { submitFeedbackViaEdge } from './edgeApiService';

export interface FeedbackSubmitInput {
  userId: string;
  requestType: RequestTypeOption;
  subject: string;
  message: string;
}

/** Client sanitization + server validation via Edge Function. */
export async function submitUserFeedback(input: FeedbackSubmitInput): Promise<{ error: Error | null }> {
  const subject = sanitizeText(input.subject, VALIDATION.subject.maxLength);
  const message = sanitizeForDatabaseText(input.message, VALIDATION.message.maxLength);

  if (!subject || !message) {
    return { error: new Error('Subject and message are required') };
  }

  return submitFeedbackViaEdge({
    requestType: input.requestType,
    subject,
    message,
  });
}
