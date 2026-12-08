# CaloriesDekho - Features and Schema

## 1) User Features

### Onboarding and First-Run
- Intro onboarding carousel with multi-screen walkthrough.
- Intro resume support (returns to last viewed intro slide).
- Intro A/B variant copy handling.
- Auth gate flow from intro: create account or log in.
- Full health onboarding flow:
  - basic info (age/sex/height/weight/activity),
  - metabolism info,
  - goal setup (lose/maintain/gain),
  - target and pace,
  - safety guardrail step,
  - summary and save.
- Re-open onboarding in edit mode from Account (health profile updates).
- Manual input confirm/cancel behavior in onboarding input flows.

### Authentication
- Email/password sign up and sign in.
- Password strength indicator on sign up.
- Email confirmation pending flow.
- Forgot password email flow.
- Magic link sign-in.
- Social auth entry buttons (Google/Apple).

### Core App Navigation
- Bottom tab app with 5 primary tabs:
  - Daily
  - Add
  - Progress
  - Community
  - Account

### Daily Tab
- 7-day date strip for recent day selection.
- Per-meal sections: breakfast, lunch, snack, dinner.
- Add food per meal (search or favorites quick add intent).
- Edit logged food quantity directly from meal section.
- Delete logged food entry.
- Nutrition rings for calories, protein, carbs, fat.
- Manual daily nutrition adjustment support.
- Daily summary card showing consumed vs target values.
- Manual-adjusted indicator in summary.

### Add Tab
- Food search from database.
- Dish details modal/card with nutrition, quantity controls, and meal selection.
- Quantity controls with direct numeric input and step controls.
- Per-serving and per-100g nutrition modes.
- Add selected dish to log for selected meal/date.
- Favorites list (auth-gated).
- Recent foods list.
- Frequent foods list derived from recent logging history.
- Custom dish creation and logging.

### Progress Tab
- Current progress dashboard.
- Streak and consistency indicators.
- 7-day logging/adherence history.
- Goal progress % visualization.
- Days-to-goal display (uses logged intake trend when sufficient data is available).
- Nutrition overview and trend summaries.

### Community Tab
- Featured content feed.
- Tips and myth-buster sections.
- Request/feedback submission flow.
- Login guard for submission actions.
- Fallback content behavior if remote content is unavailable.

### Account Tab
- Profile and health stats view.
- Membership section with current plan/status.
- Open membership/payment screen.
- Update daily targets (calories/macros/goal weight).
- Unit preferences (metric/imperial).
- Reminder preferences.
- Password reset action.
- Data summary/export options (JSON/CSV).
- Data reset flow with strong confirmation.
- Privacy policy, terms of service, and about sections.
- Sign out.

### Membership and Payments
- Premium access flow through Apple App Store and Google Play in-app purchases.
- Server-side receipt validation for subscription activation.
- Restore purchases support for existing App Store / Google Play subscriptions.
- Premium access gating after the signup trial expires.

### User-Visible Reliability and UX
- Local-first behavior for daily logs.
- Retry-friendly behavior for failed write actions via queue.
- Profile load retry state in root gate.
- Accessibility labels/roles on key controls.

## 2) Developer-Facing Features

### Tech Stack and Architecture
- React Native + Expo + TypeScript.
- Supabase backend (auth + database + RPC).
- App shell flow:
  - root layout,
  - auth provider/session,
  - root gate,
  - tabbed main app.
- Zustand-backed profile state with persistence helpers.

### Key Services
- `userService`: profile fetch/update/upsert and model mapping.
- `supabaseAuth`: sign in/up/reset/magic link/social auth helpers.
- `dailyLogService`: local log CRUD + date-range rules + queue integration.
- `nutritionService`: macro/calorie aggregation and utility calculations.
- `nutritionTargetsService`: read/write calorie and macro targets.
- `goalProgress` and `goalEtaService`: goal progress %, ETA logic.
- `paymentService`: premium status and access checks.
- `communityService`: content and request submission APIs.
- `favoriteService`: favorites persistence/retrieval.
- `notificationService`: reminder settings and notifications.
- `localUserDataService`: local cache cleanup after account deletion.
- `analyticsService`: local analytics event recording.
- `offlineActionQueueService`: persistent failed-action queue and flush.

### State, Storage, and Data Flow
- Generic local storage hook (`useStorage`) for persisted app data.
- Session and profile bootstrap from auth + profile services.
- Local-first daily logging with optional backend sync path.
- Analytics and offline queue persisted in AsyncStorage.

### Quality and Testing
- Jest + ts-jest setup.
- Service-level tests:
  - goal ETA
  - nutrition targets
  - daily log smoke
  - analytics and offline queue
  - goal progress

## 3) TypeScript App Schema

Primary domain types in `types/index.ts`:

- `User`
  - identity/contact, body metrics, goals, targets, preferences, subscription.
- `Nutrition`
  - calories/macros plus optional micro-nutrient fields.
- `Food`
  - food metadata + nutrition + serving definitions.
- `FoodEntry`
  - logged food item with amount (grams), meal, and date.
- `ManualNutrition`
  - manual day-level nutrition adjustment.
- `DailyLog`
  - date + entries + optional manual nutrition and extra fields.
- `FeaturedContent`, `Tip`, `Myth`, `Feedback`, `ContentSeen`.
- `Achievement`, `WeeklyProgress`, `NutritionInsights`.
- `RequestTypeOption`.

## 4) Supabase Database Schema

Canonical table set used by current code and setup scripts:

- `personal_profile`
  - user identity and preferences, subscription fields, favorites/content seen JSON.
- `health_profile`
  - body/goal/target fields, activity values, BMR/TDEE, ETA fields.
- `food_database`
  - food catalog, nutrition per 100g/serving, metadata and serving descriptors.
- `daily_logs`
  - per-entry meal logs (food snapshot, grams, calories/macros, manual flag).
- `weight_logs`
  - date + weight tracking.
- `featured_content`
- `tips_content`
- `mythbusters_content`
- `user_feedback`

Schema sources:
- `supabase/setup.sql`
- `supabase/adjustments_1.sql`
- `supabase/adjustments_2.sql`
- `supabase/adjustments_3.sql`

Legacy/older naming also exists in migration history:
- `supabase/create-schema.sql` (older table names like `personal_info`, `featured`, `tips`, `myths`, `feedback`).

## 5) RPC, Triggers, and Security

### RPC
- `has_premium_access(user_uuid uuid)` for premium gating.

### Trigger/Function Highlights
- `handle_new_user` auto-creates profile rows for new auth users.
- `update_updated_at` updates `updated_at` on profile table updates.
- `food_db_fill_id` ensures `food_database.id` auto-fills when missing.

### RLS
- Row Level Security enabled for user-owned tables.
- User-scoped policies based on `auth.uid()`.
- Authenticated read policies for shared content/food tables.

## 6) Local Storage Keys

Observed keys and patterns:

- `dailyLogs`
- `offline_action_queue_v1`
- `analytics_events_v1`
- `@caloriesdekho_profile`
- `caloriesdekho_last_welcome_date`
- `caloriesdekho_intro_seen_v2`
- `intro_resume_idx_v1`
- `intro_ab_variant_v1`
- `emulated_device` (web utility key)
- `caloriesdekho_trial_alert_<userId>` (dynamic per-user key)
- Additional reset-cleared keys:
  - `recentFoods`
  - `userPreferences`
  - `cachedProfile`
  - `nutritionInsights`
  - `achievements`

## 7) Notes

- The app currently mixes local-first logging with Supabase-backed profile/content/payment systems.
- Some legacy schema artifacts exist for backward compatibility, but runtime code uses the canonical table names listed above.
