# 🍎 CaloriesDekho - Complete Nutrition Tracking App

A comprehensive nutrition tracking app built with React Native, Expo, and Supabase.

## ✨ Features Implemented

### 🎯 Comprehensive Onboarding (NEW)
- **7-Step Wizard**: Guided setup with progress tracking
- **Personalized Calculations**: BMR & TDEE using Mifflin-St Jeor formula
- **Smart Goal Setting**: Weight loss, maintenance, or muscle gain
- **Safety Checks**: Validates calorie targets against safe ranges
- **Dual Units**: Metric (cm, kg) and Imperial (ft/in, lbs) support
- **Real-time Updates**: All calculations update instantly
- **Educational**: Explains BMR, TDEE, and calorie calculations

### 🔧 Account Management
- **Manual Daily Targets**: Users can now manually edit their daily calorie and macro targets
- **Notification Settings**: Fully functional toggle switches for meal and water reminders
- **Measurement Units**: Complete unit switching between Metric and Imperial systems
- **Profile Management**: Complete user profile with measurements and preferences

### 📊 Progress Tracking
- **Calories Logged Since Start**: Shows total calories logged since user's first entry
- **Weight Progress**: Comprehensive weight tracking with trends and goals
- **Nutrition Analytics**: Weekly and monthly progress insights
- **Achievement System**: Progress milestones and achievements

### 🍽️ Food Management
- **Custom Dish Creation**: When search returns no results, users can create custom dishes
- **Food Search**: Advanced search with favorites and recent foods
- **Nutrition Tracking**: Real-time calorie and macro calculations
- **Meal Logging**: Breakfast, lunch, dinner, and snack tracking

### 🎨 User Interface
- **Responsive Design**: Works on iOS and Android
- **Modern UI**: Clean, intuitive interface with smooth animations
- **Accessibility**: Proper contrast and readable text
- **Error Handling**: Comprehensive error messages and validation

## 🚀 Quick Start

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Set up Environment**
   ```bash
   cp .env.example .env
   # Add your Supabase credentials to .env
   ```

3. **Set up Database**
   - Go to your Supabase dashboard
   - Run the SQL migrations from the `supabase/migrations/` directory

4. **Run the App**
   ```bash
   npm run dev    # For mobile development
   ```

## 📱 App Structure

```
├── app/
│   ├── _layout.tsx          # Root layout with navigation
│   └── index.tsx            # Main app screen
├── onboarding/              # NEW: Complete onboarding flow
│   ├── components/          # Reusable onboarding components
│   ├── screens/             # 7 onboarding steps
│   ├── state/               # Context-based state management
│   └── OnboardingNavigator.tsx
├── components/
│   ├── tabs/                # Tab components
│   │   ├── AccountTab.tsx   # Account management
│   │   ├── AddTab.tsx       # Food logging
│   │   ├── DailyTab.tsx     # Daily overview
│   │   ├── ProgressTab.tsx  # Progress tracking
│   │   └── CommunityTab.tsx # Community features
│   └── ...                  # Shared components
├── lib/                     # NEW: Core libraries
│   ├── healthCalculations.ts  # BMR, TDEE, safety checks
│   └── profilePersistence.ts  # Supabase + AsyncStorage
├── services/                # Business logic
├── hooks/                   # Custom React hooks
├── utils/                   # Utility functions
└── types/                   # TypeScript definitions
```

## 🎯 Key Features

### ✅ Manual Daily Targets
- Edit daily calorie target (kcal), protein/carbs/fat (g/day), and goal weight (kg or lb)
- Real-time validation (ranges, required fields) and error handling
- Persistent storage in `User_Nutrition_Targets` (Supabase); loaded on app start
- **Days to Goal**: Trend-based ETA from last 7 days of intake; confidence (High/Med/Low); handles insufficient data, maintaining, and trending away

### ✅ Notification Settings
- Toggle meal reminders on/off
- Toggle water reminders on/off
- Settings persist across sessions

### ✅ Measurement Units
- Switch between Metric and Imperial
- Automatic conversion of displayed values
- Consistent unit display throughout app

### ✅ Calories Logged Tracking
- Shows total calories since first entry
- Displays start date and average per day
- Motivational progress display

### ✅ Custom Dish Creation
- Create dishes when search returns no results
- Add to favorites automatically
- Full nutrition information support

## 🔧 Technical Implementation

- **Frontend**: React Native with Expo
- **Backend**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **State Management**: React hooks and context
- **Type Safety**: Full TypeScript implementation
- **Error Handling**: Comprehensive error logging

## 📊 Database Schema

The app uses the current consolidated Supabase schema:

- **personal_profile**: user identity, preferences, favorites, subscription
- **health_profile**: body metrics, goals, BMR/TDEE, macro targets
- **food_database**: food catalogue
- **daily_logs**: user meal logs
- **weight_logs**: user weight history
- **featured_content**, **tips_content**, **mythbusters_content**: admin content
- **user_feedback**: feedback/request submissions

## 🧪 Testing

- **Unit tests**: `npm test` (Jest). Covers `GoalEtaService` (computeGoalEta) and `NutritionTargetsService` (get/upsert, PGRST205 handling).
- **Goal ETA**: Losing with deficit, gaining with surplus, maintenance, insufficient data, trending away, goal reached.
- **Integration (manual)**: Set targets in Account → Daily Targets, save, then refresh/restart; targets persist and show on Account tab.

## 🎉 Release Status

Current project validation status:

- ✅ TypeScript: `npm run typecheck`
- ✅ Unit tests: `npm test`
- ✅ CI workflow: `.github/workflows/ci.yml`
- ✅ Remote error + analytics tables (`error_logs`, `analytics`)
- ✅ EAS production scripts: `npm run eas:build:ios` / `eas:build:android`
- 📋 Store copy template: `store/listing.json`

**Before App Store / Play submission (manual):**

1. Create subscription `com.caloriesdekho.app.premium.monthly` in both consoles
2. Configure App Store / Play **promotional offers** for creator 50% codes (optional)
3. Run `eas build` and test purchase + restore on a physical device
4. Deploy a public site at `EXPO_PUBLIC_WEB_BASE_URL` (privacy policy URL for store listing)
5. Upload screenshots and fill listing using `store/listing.json`

## 📚 Documentation

- **PRD.md**: Complete Product Requirements Document
- **ONBOARDING_IMPLEMENTATION.md**: Detailed onboarding implementation guide
- **DATABASE_DESIGN.md**: Database schema and design decisions
- **TO_DO.txt**: Manual setup steps (Supabase configuration)