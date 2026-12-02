# Nobat — Persian Appointment Booking System

**Nobat** (نوبت) is a full-featured, frontend-only appointment booking system built for Persian-speaking businesses. It runs entirely in the browser with **LocalStorage** as the data layer — no backend required.

## 🌐 Live Demo

**[https://mmatinmobini.github.io/appointment-system/](https://mmatinmobini.github.io/appointment-system/)**

The site is deployed automatically from `master` via GitHub Actions to the `gh-pages` branch.

---

## 🎯 Overview

| Feature | Description |
|---------|-------------|
| **Type** | Single-page application (SPA) |
| **Data persistence** | LocalStorage (client-side only) |
| **Language** | Persian (RTL), Jalali calendar |
| **Auth** | Role-based: Admin / Staff / Customer |
| **Stack** | React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand |

---

## ✨ Features

### 👥 Multi-Role Access
- **Admin** — Full business management: services, staff, appointments, customers, settings, calendar overview
- **Staff** — Personal schedule, today's appointments, service management
- **Customer** — Public booking flow, account dashboard, appointment history, profile

### 📅 Booking & Scheduling
- Jalali (Persian) calendar with Gregorian fallback
- Real-time slot availability per staff member
- Service categories, duration, pricing, buffers
- Staff working hours, breaks, days off
- Business holidays & weekly schedule
- Cancellation / reschedule policies
- **Add to calendar** — download a standard `.ics` event or open a pre-filled Google Calendar event

### 📆 Calendar Export
- **Download `.ics`** — compatible with Google Calendar, Outlook, Apple Calendar, and other iCalendar apps
- **Google Calendar** — one-click pre-filled event with service, time, staff, phone, and location
- Available on the booking success page and the customer appointment detail page
- Includes a 2-hour in-app reminder alarm and proper RFC 5545 text escaping / line folding

### 💾 Data & Persistence
- Full database schema in LocalStorage (`users`, `customers`, `services`, `staff`, `appointments`, `settings`, `meta`)
- Automatic demo data seeding on first load
- Import / Export JSON backup
- Corrupt-data recovery with backup preservation

### 🎨 UI/UX
- RTL-first design with **Vazirmatn** variable font
- Tailwind CSS v4 + CSS variables theming
- Toast notifications, loading states, skeletons
- Responsive layouts for mobile & desktop
- Accessible components (ARIA, focus management)

### 🧪 Quality
- TypeScript strict mode
- Vitest + React Testing Library (54 unit tests)
- Playwright smoke suite (34 checks: booking, calendar export, auth, roles, mobile)
- ESLint (React hooks, refresh)
- Path aliases (`@/` → `src/`)

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Development server
npm run dev

# Type-check + production build
npm run build

# Preview production build
npm run preview

# Run tests
npm test

# Lint
npm run lint
```

### Requirements
- Node.js 20+
- Modern browser with LocalStorage enabled (incognito/private mode may block storage)

---

## 📁 Project Structure

```
src/
├── app/                    # App root, routing, layouts
│   └── App.tsx
├── components/
│   ├── layout.tsx          # Public/Admin/Customer/Staff layouts, route guards
│   ├── ui.tsx              # Reusable UI primitives (Button, Input, Modal, Table, …)
│   ├── calendar.tsx        # Jalali calendar, slot grid
│   ├── calendar-actions.tsx # ICS download + Google Calendar button
│   ├── appointment.tsx     # Appointment card, status badge, timeline
│   └── admin.tsx           # Admin-specific components (stats, forms)
├── pages/
│   ├── public/             # Landing, Services, Specialists, Login, Booking, 404
│   ├── booking/            # Booking flow + success page
│   ├── customer/           # Account dashboard, appointments, profile
│   ├── admin/              # Overview, Appointments, Calendar, Services, Staff, Customers, Settings
│   └── staff/              # Today, Appointments, Services
├── services/               # Business logic (booking, auth, customer, management, data-transfer)
├── repositories/
│   └── databaseRepository.ts   # LocalStorage CRUD, migration, import/export
├── storage/
│   ├── schema.ts           # Zod schemas for validation
│   ├── adapter.ts          # LocalStorage availability check
│   ├── seed.ts             # Demo data generator
│   └── seed.test.ts
├── store/
│   ├── useAppStore.ts      # Zustand store: db, session, preferences, toasts
│   └── selectors.ts        # Memoized selectors
├── types/
│   └── index.ts            # All TypeScript interfaces (User, Appointment, Service, …)
├── utils/
│   ├── time.ts             # Jalali ↔ Gregorian, slot generation, formatting
│   ├── calendar.ts         # iCalendar (.ics) + Google Calendar URL builders
│   ├── jalali.ts           # Jalali calendar math
│   ├── normalize.ts        # Persian/Arabic digit & text normalization
│   ├── money.ts            # IRT formatting
│   ├── id.ts               # UUID-like IDs
│   ├── errors.ts           # Error code → Persian message
│   ├── cn.ts               # clsx + tailwind-merge helper
│   └── appointments.ts     # Appointment helpers
├── styles/
│   └── globals.css         # Tailwind v4 imports, CSS variables, RTL base
├── test/
│   ├── setup.ts            # Vitest globals, RTL matchers
│   └── fixtures.ts         # Test data factories
└── main.tsx                # Entry point
```

---

## 🔧 Configuration

### Business Settings (Admin → Settings)
All configurable via the admin UI and persisted in LocalStorage:

| Setting | Description |
|---------|-------------|
| `businessName`, `tagline`, `description` | Public-facing info |
| `address`, `phone` | Contact details |
| `workingHours` | Weekly schedule (Sat–Fri, 0–6) |
| `holidays` | Date + title (Jalali `YYYY-MM-DD`) |
| `cancellationPolicy` | Min hours before cancel/reschedule, customer cancel toggle |
| `bufferMinutes` | Default buffer between appointments |
| `slotStepMinutes` | Slot granularity (e.g., 15, 30) |
| `minLeadTimeMinutes` | Earliest booking window |
| `autoConfirmCustomerBookings` | Skip pending for customer bookings |
| `currency` | Fixed to `IRT` |
| `dateDisplay` | `jalali` \| `gregorian` |
| `weekStart` | `6` (Saturday) |
| `faq`, `terms` | Public content |

### App Preferences (per browser)
- `persianDigits` — Show Persian/Arabic numerals
- `showGregorianDates` — Dual calendar display

---

## 🧪 Demo Accounts (seeded on first load)

| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `admin123` |
| Staff | `staff1` | `staff123` |
| Customer | `customer1` | `cust123` |

> Passwords are stored in plain text for demo purposes only. **Do not use in production.**

---

## 📦 Data Model (High-Level)

```
Database
├── users[]              # Authentication + role
├── customers[]          # Client profiles
├── categories[]         # Service categories
├── services[]           # Services (price, duration, category, staff[])
├── staff[]              # Staff (workingHours, breaks, daysOff, serviceIds[])
├── appointments[]       # Bookings (status, history, snapshots)
├── settings             # BusinessSettings (see above)
└── meta                 # schemaVersion, appointmentSequence, demoSeededAt
```

All timestamps stored as **UTC ISO strings** (`ISODateTime`).  
Display dates use **Tehran wall time** (Jalali by default).

---

## 🛠 Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run preview` | Preview built output |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Run Vitest once |
| `npm run test:watch` | Vitest watch mode |
| `npm run lint` | ESLint |
| `npm run smoke` | Playwright smoke test (requires build) |

---

## 🧩 Key Libraries

| Package | Purpose |
|---------|---------|
| `react`, `react-dom` | UI framework |
| `react-router` | Client-side routing |
| `zustand` | Global state (DB, session, toasts) |
| `react-hook-form` + `zod` | Forms & validation |
| `jalaali-js` | Jalali ↔ Gregorian conversion |
| `recharts` | Admin dashboard charts |
| `lucide-react` | Icons |
| `@fontsource-variable/vazirmatn` | Persian font |
| `clsx` + `tailwind-merge` | Class composition |
| `tailwindcss` v4 | Styling |
| `vitest` + `testing-library` | Testing |

---

## 🌐 Deployment

Since this is a **static SPA**, deploy the `dist/` folder to any static host:

- Netlify, Vercel, Cloudflare Pages, GitHub Pages, Firebase Hosting, etc.
- Ensure `index.html` fallback for SPA routing (configure redirects/rewrites).
- HTTPS required for production (LocalStorage is origin-bound).

### GitHub Pages (configured)

Pushes to `master` deploy automatically via `.github/workflows/deploy.yml`:

**https://mmatinmobini.github.io/appointment-system/**

The build uses `base: /appointment-system/`, and `scripts/spa-fallback.mjs` copies
`index.html` to `404.html` after each build so client-side routes survive a refresh.

If GitHub Actions is unavailable, deploy manually from your machine:

```bash
npm run deploy
```

This builds the app and force-pushes `dist/` to the `gh-pages` branch.

### Example: Netlify
```toml
# netlify.toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

## 📝 License

Private project — all rights reserved.

---

## 🙋 Support

For questions or issues, open an issue in the repository or contact the maintainer.

---

<p align="center">
  Built with ❤️ for Persian-speaking businesses.<br>
  <strong>نوبت</strong> — نوبت‌دهی ساده، زیبا، و کاملاً فارسی.
</p>