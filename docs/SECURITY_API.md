# API keys and Edge Functions

## Client (Expo app) — safe to ship

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (RLS enforced) |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe **publishable** key only |
| `EXPO_PUBLIC_SENTRY_DSN` | Error reporting (public DSN) |
| `EXPO_PUBLIC_*` payment display | JazzCash / EasyPaisa / bank labels (not API secrets) |

Never put in the app: `SUPABASE_SERVICE_ROLE_KEY`, `USDA_API_KEY`, `APPLE_*`, `GOOGLE_SERVICE_ACCOUNT_KEY`, Apple shared secret.

## Server-only (Supabase Edge Function secrets)

Set in **Supabase Dashboard → Project Settings → Edge Functions → Secrets**:

- `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_SHARED_SECRET` (legacy receipts)
- `GOOGLE_SERVICE_ACCOUNT_KEY`
- `SUBSCRIPTION_RECONCILE_SECRET`, webhook secrets
- `USDA_API_KEY` (only if you add a USDA lookup Edge Function)

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically for hosted functions.

## Edge Functions (privileged operations)

| Function | Purpose |
|----------|---------|
| `submit-feedback` | Validated community / inbox messages |
| `search-foods` | Sanitized fuzzy food search (RPC) |
| `update-profile` | Validated profile & macro targets |
| `redeem-promo-code` | Sanitized promo redemption |
| `validate-iap-receipt` | App Store / Play validation (secrets on server) |
| `delete-user` | Account deletion (service role) |
| `google-subscription-webhook` / `apple-subscription-webhook` | Store webhooks |
| `reconcile-subscriptions` | Cron reconciliation |

Deploy after changes:

```bash
supabase functions deploy submit-feedback
supabase functions deploy search-foods
supabase functions deploy update-profile
supabase functions deploy redeem-promo-code
```

## Validation

- **Client:** `utils/sanitize.ts` + `constants/validation.ts` before any user input is sent.
- **Server:** `supabase/functions/_shared/validate.ts` mirrors the same limits inside Edge Functions.

Direct Supabase **reads** (food catalog, tips, daily logs) still use the anon client with RLS; **writes** for feedback, profile, promo, and fuzzy search go through Edge Functions.
