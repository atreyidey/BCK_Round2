# Patient Query & Smart Appointment System

Modern, industry-style healthcare SaaS UI for **patient queries** and **AI-powered appointment scheduling optimization**, combining a **Modern Classic** layout with a **Liquid Glass** aesthetic.

## What’s included

- **Hero video background**: autoplay + muted + loop with a premium glass overlay CTA.
- **Floating liquid-glass navbar**: sticky with blur/translucency and scroll refinement.
- **Patient Query interface**: structured medical inputs + urgency + local (client-side) file attachment metadata.
- **Appointment booking interface**: department + doctor selection, date/time slot, structured notes.
- **Dashboard cards**: quick navigation with subtle hover animations.
- **AI Appointment Load Balancer (mock “AI”)**:
  - Analyzes **availability**, **current load**, **estimated wait**, and **specialization match**
  - Auto-recommends and preselects the best doctor when a department/date/time changes
  - Shows a **glass suggestion panel** before confirmation
- **AI No-Show Predictor (mock “AI”)**:
  - Uses **time gap**, **time slot**, **age**, and **local attendance history**
  - Shows **Risk of No-Show** warnings + action suggestions (Reminder / Reschedule / Waitlist)
  - Displays **prediction labels** and a **risk score** in the appointment dashboard
- **Doctors & Availability** section: liquid-glass cards using the same scheduling data.
- **Fully responsive**: desktop/tablet/mobile with consistent glassmorphism.

## Tech stack

- **UI**: HTML5 + modern CSS (Tailwind utilities + custom glass utilities)
- **Logic**: TypeScript (client-side only)
- **Tooling**: Vite

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Start dev server:

```bash
npm run dev
```

3. Production build:

```bash
npm run build
```

4. Preview production build:

```bash
npm run preview
```

## Notes

- **AI logic is client-side mock logic** meant for UI + workflow demonstration. For production, you’d typically connect to a backend, real doctor rosters, and an ML model.
- **Video background** currently uses a hosted MP4 source in `index.html`. You can swap it for a local file (e.g. `public/hero.mp4`) and update the `<source>` URL.

## Design system

- **Palette**: white, soft blue, light grey, subtle gradient accents
- **Effects**: `backdrop-filter` blur, translucent layers, soft borders, shadow depth
- **Typography**: `Inter` for clear medical input readability
