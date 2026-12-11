# Eklavya Bharat (repo: ArogyaManas)

> Start with `read.md`: the idea, architecture, data model, rules, known issues and roadmap in one place.

AI-assisted clinical intelligence for Indian psychiatrists. Digitises handwritten prescriptions with Gemini Vision and builds a longitudinal patient record.

## Stack
- Vite 6 + React 19 + TypeScript, single-page app. No router: views switch via `activeView` state in `App.tsx`.
- Tailwind via CDN (utility classes only), lucide-react icons, recharts for charts.
- Gemini runs on the server: `api/gemini.ts` + `api/_lib/geminiServer.ts` (Vercel Functions, also served by `npm run dev` via the plugin in `vite.config.ts`). `services/geminiService.ts` is a thin browser client. Google Places search goes through `api/places.ts`. See `docs/API_KEYS.md` for which key goes where.
- Supabase for patient data (`services/patientService.ts`). If env vars are missing the app falls back to mock data in `constants.ts`.
- Deployed on Vercel. Remote `eklavya` = https://github.com/saakshigoswami/EklavayaBharat.git, `origin` = ArogyaManas.

## Rules (always follow)
- NEVER claim a live government integration. We have no ABDM sandbox ID, no HIP registration, no ABHA integration, no UHI connection. Use forward-looking wording ("designed to", "ABHA-ready", "built to ABDM standards"). Never display Government of India / Digital India / ABDM / NHA emblems or logos. Naming a standard in text is fine.
- Patient data is sensitive. Never commit patient images, `.env*`, API keys, or anything in a `data/` folder. Never send prescription images anywhere new without asking.
- Do not commit or push unless asked. Never force-push.
- Scope discipline: landing-page work must not touch the authenticated app, and vice versa. Don't remove or break the existing prescription-digitisation flow; add alongside it.
- Any new AI output shown to a clinician must be reviewable/editable, and unreadable text must be marked "unclear", never guessed.
- Medical logic (dosing, interactions, severity) is never invented. Show only what the records contain.

## Quality bar for UI work
- Match existing style: rounded cards, slate/indigo palette, `clinical-shadow`, small uppercase tracking labels. Don't add a UI library.
- Every screen needs loading, empty and error states, and must work at phone width.
- Run `npx tsc --noEmit` before calling work done.

## Working agreement
- Small polish (spacing, copy, empty states, accessibility, obvious bugs): just do it and summarise.
- New features, schema changes, anything touching patient data, compliance wording or medical logic: propose a short plan first and wait for approval.

## Skills (in `.claude/skills/`)
- `frontend-design`: new screens and the patient app only. For the doctor app the "match existing style" rule above wins (it asks for a different look).
- `web-design-guidelines`: audit UI changes (accessibility, focus, forms, touch, i18n). Local pinned rules; never re-add a download step.
- `supabase` and `supabase-postgres-best-practices`: read before changing tables, RLS or migrations. Changes to the live project still need approval.
- `webapp-testing`: drive the running app with Playwright and take screenshots. Python Playwright is preinstalled in Claude's cloud workspace, not on the founder's laptop (see `.claude/skills/SOURCES.md`).
- `react-best-practices`: React performance (bundle size, re-renders, rendering). Skip its Next.js `server-` rules; this is a Vite SPA.
- Adding a skill: read all of it first, prefer Anthropic/Vercel/Supabase, reject anything that fetches and runs remote code or instructions, record it in `SOURCES.md`.

## Roadmap
See section 10 of `read.md` for the current priorities and open decisions.
