import { makeRefCode } from '../utils/reportIssue';

export type FormattedAppError = {
  refCode: string;
  title: string;
  message: string;
  /** Technical detail for __DEV__ or support */
  detail: string;
};

export function formatAppError(error: unknown, context: string): FormattedAppError {
  const refCode = makeRefCode();
  const msg = error instanceof Error ? error.message : String(error);
  const detail = error instanceof Error && error.stack ? `${msg}\n${error.stack}` : msg;
  return {
    refCode,
    title: 'Something went wrong',
    message:
      'Please try again. If this keeps happening, contact support with the code below.',
    detail: `[${context}] ${detail}`,
  };
}
