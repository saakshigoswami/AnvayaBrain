# Eklavya Bharat: Clinical Intelligence & Patient Wellness Update

Enhancing the clinical depth for doctors while providing patients with a modern, trusted wellness companion. This update digitizes daily health logs and streamlines the visual language of the entire platform.

## User Review & Critical Decisions

> [!IMPORTANT] 
> This update introduces **Daily Logs** for patients. To ensure data persistence without requiring a complex database migration immediately, we will use a hybrid storage approach (JSON-based Supabase payload with local cache fallback).

- **Confirmed Aesthetic**: **Clinical & Trusted** (Precision-focused, high-contrast, clean).
- **Confirmed Animation Style**: **Dynamic & Engaging** (Entrance animations, scroll-reveals).
- **Medication Checklist**: Simple "Mark as Taken" for today's medications.
- **Mood Tracking**: Detailed (Emotions, energy levels, and narrative notes).

## 1. Overview & Core Concept

### What It Does
- **For Doctors**: A more streamlined, professional dashboard with better clinical focus.
- **For Patients**: A dedicated "Daily Log" tab to track medication adherence and mental well-being (mood/energy).
- **Brand Presence**: A high-impact landing page that conveys clinical authority and ABDM-readiness through precision typography and motion.

## 2. User Experience & Visual Design

### Key User Flows
1. **Patient Daily Check-in**: 
   - Patient logs in.
   - Home screen shows a "Today's Checklist" summary.
   - Navigates to "Daily Log" to check off meds and record a detailed mood entry.
2. **Landing Page Experience**:
   - Smooth entrance animations as the visitor scrolls.
   - Clear value propositions for both Doctors and Patients.

### Visual Identity & Theme
- **Aesthetic**: Minimalist editorial style.
- **Typography**: 
  - **Plus Jakarta Sans**: Headlines and UI controls (Modern, approachable).
  - **Inter**: Body text (Highly legible).
  - **Monospace**: For medical IDs and dosage values.
- **Color Palette**: 
  - **Canvas**: Clean Slate-50 / White.
  - **Accents**: Indigo-600 (Primary Action), Emerald-600 (Health/Success), Rose-600 (Urgent Help).
- **Component Styling**: Hairline borders (1px Slate-200), consistent 24px corner radius for cards, subtle clinical shadows.

### Interactive Feedback & Motion
- **Scroll Reveals**: Sections fade and slide into view as the user scrolls down the landing page.
- **Haptic-like Micro-interactions**: Smooth transitions when marking medications as taken.
- **Skeleton States**: Refined loading states for a "seamless" feel.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Unified Daily Log View**
  - *Chosen Approach*: Combining Medication Checklist and Mood Tracking into a single "Daily Log" tab.
  - *Why*: Reduces cognitive load for patients; encourages complete daily logging in one visit.
- **Decision 2: Local-First State for Logs**
  - *Chosen Approach*: Persist daily logs in Supabase JSON payload but use `localStorage` for immediate optimistic updates.
  - *Why*: Ensures a "snappy" UI even on slow mobile connections common in rural clinics.

## 4. Technical Architecture & Data Strategy

```unicode
┌───────────────────────────────────────────────────────────┐
│                    App.tsx (Root View)                    │
│   ┌───────────────────┬───────────────────────────────┐   │
│   │   Landing Page    │         Dashboard App         │   │
│   │  (Scroll Reveals) │     (Doctor/Patient Modes)    │   │
│   └─────────┬─────────┴───────────────┬───────────────┘   │
│             │                         │                   │
└─────────────┼─────────────────────────┼───────────────────┘
              ▼                         ▼
    ┌──────────────────┐      ┌──────────────────┐
    │  DailyLog View   │      │ patientService   │
    │ (Stateful Check) │◄────►│ (Supabase / Mock)│
    └──────────────────┘      └──────────────────┘
```

### Data Model & State
- **MedicationLog**: `{ date: YYYY-MM-DD, medId: string, taken: boolean }`
- **MoodEntry**: `{ id: string, date: ISO, emotion: enum, energy: 1-10, notes: string }`

### Component Mapping
- **`PatientApp.tsx`**: Add `Daily Log` to navigation.
- **`DailyLog.tsx`**: New component combining checklist and mood form.
- **`LandingPage.tsx`**: Revamped with Tailwind animations and optimized layout.
