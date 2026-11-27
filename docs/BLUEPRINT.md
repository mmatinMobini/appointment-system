# Nobat — Software Project Blueprint

**Project:** Nobat (نوبت) — online appointment booking for service businesses  
**Version:** 1.0  
**Date:** 2026-11-27  
**Status:** Phase 1 complete — awaiting owner approval before implementation  
**Owner:** Matin  
**Technical lead:** AI Senior Engineer / Frontend Architect / UI-UX / QA

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [Requirements analysis](#2-requirements-analysis)
3. [Architecture](#3-architecture)
4. [Data model](#4-data-model)
5. [Time, Jalali calendar, money](#5-time-jalali-calendar-money)
6. [Booking engine](#6-booking-engine)
7. [User flows](#7-user-flows)
8. [Pages and navigation](#8-pages-and-navigation)
9. [UI/UX design system](#9-uiux-design-system)
10. [State and data access](#10-state-and-data-access)
11. [Search, filtering, pagination](#11-search-filtering-pagination)
12. [Dashboard analytics](#12-dashboard-analytics)
13. [Demo data](#13-demo-data)
14. [Authentication and RBAC](#14-authentication-and-rbac)
15. [Testing and QA](#15-testing-and-qa)
16. [Performance and accessibility](#16-performance-and-accessibility)
17. [Risks and mitigations](#17-risks-and-mitigations)
18. [Roadmap](#18-roadmap)
19. [MVP vs future](#19-mvp-vs-future)
20. [Documentation and deployment](#20-documentation-and-deployment)
21. [Definition of done](#21-definition-of-done)
22. [Assumptions requiring confirmation](#22-assumptions-requiring-confirmation)

---

## 1. Executive summary

Nobat is a **100% frontend-only**, Persian-first, RTL appointment booking application for a demo beauty salon, designed so the same domain layer can later serve clinics, barbershops, and other appointment businesses.

The product has four surfaces:

| Surface | Purpose |
|---|---|
| Public site | Landing, services, specialists, booking wizard |
| Customer portal | Own appointments, cancel/reschedule, profile |
| Admin dashboard | Overview, appointments, calendar, services, staff, customers, settings |
| Staff portal | Own schedule, own appointments, permitted status changes |

**Core engineering idea:** the booking engine is a pure, tested domain module. UI components never calculate availability, never write to `localStorage`, and never enforce business rules. Repositories own persistence; services orchestrate transactions; Zustand exposes read models to React.

**Key decisions made in this blueprint:**

1. **Zustand** for global state (not Context + `useReducer`) — many independent domains, selector-based subscriptions, fewer re-renders.
2. **One versioned localStorage document** behind a repository interface — atomic writes, trivial export/import, replaceable by a real API later.
3. **UTC instants + fixed Tehran offset (+03:30)** — Iran abolished DST in 2022; all display and slot math is deterministic and testable.
4. **`jalaali-js` + small formatters** instead of a heavy date framework — pure integer conversion, no hidden timezone semantics.
5. **Custom Jalali calendar** (month/week/day + mobile agenda) — full control over RTL, accessibility, and design.
6. **Demo authentication** via account picker and simulated OTP — explicitly labeled as insecure, with role checks in services, not only in navigation.
7. **Appointment snapshots + unified history** — price/duration changes never rewrite history; every status change and reschedule is auditable.
8. **No runtime CDN** — Vazirmatn font, icons, and all assets are bundled locally.

**Non-goals:** real backend, real authentication, real payments, SMS/email, multi-device sync, server-grade security. These are documented limitations, not hidden gaps.

---

## 2. Requirements analysis

### 2.1 Personas

| Persona | Primary goals | Pain points the product solves |
|---|---|---|
| Customer | Find a service, pick a specialist and time, book in under 2 minutes, manage changes | Phone-call booking, unclear availability, forgotten appointments |
| Salon owner / admin | See today's schedule, prevent double booking, manage prices/staff/hours, understand revenue | Paper agendas, overlapping bookings, scattered price lists |
| Specialist / staff | Know today's appointments and customer contact, update status | Walking to reception to check the book |

### 2.2 Scope

**In scope (v1):**

- Public landing, services, specialists, FAQ, contact, working hours.
- Six-step booking wizard with dynamic availability.
- Customer dashboard: upcoming/history, details, cancel, reschedule, profile.
- Admin: statistics + charts, appointment CRUD, day/week/month calendar, service/category CRUD, staff + schedules + breaks + days off, customer CRUD, business settings, JSON export/import/reset.
- Staff: own schedule, own appointments, allowed status transitions, own services.
- Persian/RTL/Jalali/Toman/Tehran timezone.
- Responsive 360 / 768 / 1024 / 1440.
- Unit + component tests for critical logic; production build.

**Out of scope (v1):**

- Backend, database, cloud, real auth, payments, SMS, email, push.
- Multi-branch, multi-language, multi-service cart, recurring appointments.
- Real-time cross-device sync.
- Uploaded photos (local icon/color selection only, to protect localStorage quota).
- Dark mode (tokens prepared, not shipped).

### 2.3 Functional requirements matrix

| # | Requirement | Priority | Where implemented |
|---|---|---|---|
| F1 | Public business info from settings | Must | Landing, footer, contact |
| F2 | Service list/search/filter/sort/details | Must | `/services` |
| F3 | Specialist list, skills, supported services | Must | `/specialists` |
| F4 | Six-step booking flow | Must | `/booking` |
| F5 | Dynamic slot calculation | Must | Domain engine |
| F6 | Double-booking prevention | Must | Domain + service |
| F7 | Revalidation before save | Must | Booking service |
| F8 | Customer cancel with policy | Must | Customer + service |
| F9 | Customer reschedule with history | Must | Customer + service |
| F10 | Admin stats and charts from real data | Must | `/admin` |
| F11 | Admin appointment management | Must | `/admin/appointments` |
| F12 | Admin calendar day/week/month + mobile agenda | Must | `/admin/calendar` |
| F13 | Service/category management + snapshots | Must | `/admin/services` |
| F14 | Staff management with independent schedules | Must | `/admin/staff` |
| F15 | Customer management + duplicate prevention | Must | `/admin/customers` |
| F16 | Business settings + holidays + policy | Must | `/admin/settings` |
| F17 | Role-based route and operation checks | Must | Guards + services |
| F18 | Search/filter/sort/pagination/empty states | Must | Shared table hook |
| F19 | LocalStorage persistence, versioning, recovery | Must | Storage layer |
| F20 | JSON export/import with validation | Must | Data settings |
| F21 | Demo data seeded once | Must | Seed module |
| F22 | Persian normalization (ی/ک/digits) | Must | Search utils |
| F23 | Toasts, confirmations, loading/error states | Must | UI kit |
| F24 | Staff portal | Must | `/staff` |
| F25 | Accessibility + reduced motion | Should | All surfaces |
| F26 | Screenshots + README | Must | Phase 6 |

### 2.4 Non-functional requirements

- **Offline after load:** no runtime network calls for core features; local font and icons.
- **Data safety:** write-through only after validation; automatic backup before destructive actions.
- **Determinism:** injectable clock; all slot tests use a fixed `now`.
- **Maintainability:** domain logic independent of React and storage.
- **Responsiveness:** no horizontal page scroll at 360px; touch targets ≥ 44px.
- **Performance:** route-level code splitting; initial JS target < 300 KB gzip.
- **Accessibility:** WCAG 2.1 AA for primary flows; keyboard-operable calendar, modal focus trap, visible focus.
- **Browser support:** current Chrome, Edge, Firefox, Safari (desktop + mobile). LocalStorage required.

### 2.5 Assumptions (documented, not hidden)

1. One business, one branch, one timezone (`Asia/Tehran`), one currency (Toman).
2. One appointment = one service, one specialist.
3. Customer bookings default to **pending**; admin bookings default to **confirmed** (setting can auto-confirm customer bookings).
4. Cancellation window default **12 hours**; reschedule uses the same window (separate configurable field).
5. Slot granularity **15 minutes**; working ranges do not cross midnight.
6. Buffer applies **between appointments**, not around breaks; service buffer overrides business default when set.
7. Completed / cancelled / no-show are terminal states.
8. Entities referenced by appointments are deactivated, not hard-deleted.
9. Holidays are explicit dates (not an automatic national-holiday service).
10. Demo data is relative to first launch; a reset action reseeds it.
11. No photo uploads; services use bundled icons/colors, staff use initials or bundled avatars.
12. Import replaces the entire dataset (no merge) in v1.

---

## 3. Architecture

### 3.1 Layers

```
┌─────────────────────────────────────────────────────────────┐
│ UI (React)                                                  │
│ pages, layouts, feature components, forms, calendar, charts │
└───────────────────────────┬─────────────────────────────────┘
                            │ hooks / store selectors
┌───────────────────────────▼─────────────────────────────────┐
│ Application services                                        │
│ bookingService, appointmentService, authService,            │
│ dataTransferService, statsService, customerService          │
│ - authorization, orchestration, revalidation, transactions  │
└───────────────┬─────────────────────────────┬───────────────┘
                │                             │
┌───────────────▼──────────────┐  ┌───────────▼───────────────┐
│ Pure domain                  │  │ Repositories              │
│ availability, overlap,       │  │ databaseRepository        │
│ status machine, policies,    │  │ (only localStorage owner) │
│ time/Jalali, normalization   │  └───────────┬───────────────┘
└──────────────────────────────┘              │
                                  ┌───────────▼───────────────┐
                                  │ Storage adapter           │
                                  │ localStorage (swappable)  │
                                  └───────────────────────────┘
```

**Rules:**

- UI → hooks → services. UI never imports repositories or `localStorage`.
- Services → domain + repositories. Services are the only place that mutates data.
- Domain functions are pure, synchronous, and unit-tested.
- Repository methods are **async** even though localStorage is synchronous, so a real API can replace them without changing call sites.
- Zustand holds the current `Database` snapshot for rendering; after every successful write the store is refreshed from the repository. This prevents stale in-memory state from bypassing invariants.

### 3.2 Data flow

```
User action
  → form validation (Zod / RHF)
  → service method (authorization + domain validation + transaction)
  → repository.save(nextDatabase)   [throws on quota/corruption]
  → store.applyDatabase(nextDatabase)
  → toast + navigation
```

On startup:

```
storage.load
  → parse → migrate → validate
  → success: hydrate store
  → failure: preserve raw backup, seed demo, show recovery notice
```

Cross-tab: `window.storage` event → reload database → refresh store. Booking submission always revalidates against the freshest repository state.

### 3.3 Why Zustand

- The app has six independent domains (data, session, booking draft, preferences, toasts, UI).
- Selector subscriptions avoid re-rendering the whole tree when one appointment changes.
- No server cache is needed, so React Query would be unnecessary.
- Context + reducer would either become one large reducer or many nested providers; Zustand is simpler at this scale and still framework-idiomatic.

React Context is still used for the router/error boundary/toaster composition, but **not** as the domain store.

### 3.4 Folder structure

```
src/
├── app/
│   ├── App.tsx
│   ├── router.tsx
│   ├── providers/
│   └── layouts/
│       ├── PublicLayout.tsx
│       ├── CustomerLayout.tsx
│       ├── AdminLayout.tsx
│       └── StaffLayout.tsx
├── components/
│   ├── ui/            # Button, Input, Select, Modal, Badge, Card…
│   ├── layout/        # Header, Sidebar, Footer, MobileDrawer
│   ├── forms/         # Field, FormError, JalaliDatePicker, TimeRangeEditor
│   ├── calendar/      # MonthGrid, WeekView, DayView, AgendaList, SlotGrid
│   ├── tables/        # DataTable, MobileCardList, Pagination, SortHeader
│   └── feedback/      # Toast, ConfirmDialog, EmptyState, ErrorState, Skeleton
├── features/
│   ├── auth/
│   ├── landing/
│   ├── services/
│   ├── specialists/
│   ├── booking/
│   │   ├── components/
│   │   ├── steps/
│   │   └── hooks/
│   ├── customer/
│   ├── appointments/
│   ├── staff/
│   ├── dashboard/
│   └── settings/
├── domain/
│   ├── booking/       # availability, overlap, slot validation
│   ├── appointments/  # status machine, cancellation policy
│   ├── shared/        # time, jalali, money, ids, search normalization
│   └── validation/    # shared Zod schemas
├── repositories/
│   ├── databaseRepository.ts
│   ├── customerRepository.ts
│   └── …              # thin typed queries over the database
├── services/
│   ├── bookingService.ts
│   ├── appointmentService.ts
│   ├── customerService.ts
│   ├── authService.ts
│   ├── statsService.ts
│   └── dataTransferService.ts
├── storage/
│   ├── adapter.ts
│   ├── localStorageAdapter.ts
│   ├── schema.ts
│   ├── migrations.ts
│   ├── seed.ts
│   └── backup.ts
├── store/
│   ├── useAppStore.ts
│   ├── selectors.ts
│   └── slices/
├── hooks/
├── types/
├── constants/
├── utils/
├── styles/
│   ├── tokens.css
│   ├── fonts.css
│   └── globals.css
├── assets/
└── test/
    ├── setup.ts
    ├── factories.ts
    └── …
```

**Deviation from the suggested tree:** a `domain/` folder is added. It is the single home for pure business rules shared by the customer booking flow, admin flows, and tests. This is a deliberate separation, not extra abstraction.

### 3.5 Dependencies

| Package | Why | Alternative rejected |
|---|---|---|
| `react`, `react-dom` | UI runtime | — |
| `vite`, `@vitejs/plugin-react` | Build/dev server | CRA (unmaintained) |
| `typescript` | Type safety | — |
| `tailwindcss` + `@tailwindcss/vite` | Design system utilities + tokens | CSS-in-JS (runtime cost) |
| `react-router` | Routing, lazy routes, guards | TanStack Router (more setup than needed) |
| `zustand` | Global state | Context/reducer (re-render cost) |
| `zod` | Form + storage + import validation | Yup (weaker TS inference) |
| `react-hook-form` | Performant forms | Formik (older, heavier) |
| `@hookform/resolvers` | Zod integration | Manual validation |
| `jalaali-js` | Pure Jalali ↔ Gregorian conversion, leap years, month length | date-fns-jalali (heavier, local-Date semantics) |
| `lucide-react` | Tree-shaken local icons | Icon fonts / CDN |
| `@fontsource-variable/vazirmatn` | Self-hosted Persian font | Google Fonts CDN (forbidden) |
| `recharts` | Admin charts, lazy-loaded | Custom SVG (more effort; charts are not the differentiator) |
| `clsx` + `tailwind-merge` | Conditional classes without conflicts | Manual string joining |
| `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom` | Unit/component tests | Jest (slower, more config) |
| `eslint`, `typescript-eslint`, `prettier` | Code quality | — |

**Not installed:** date-fns, dayjs, moment, framer-motion, react-query, axios, uuid, toast libraries, table libraries, calendar libraries. Each is either unnecessary or replaceable by a small local implementation.

Versions are pinned after `npm view` peer-dependency checks at scaffold time. No CDN or runtime download.

---

## 4. Data model

### 4.1 Relationships

```mermaid
erDiagram
  CATEGORY ||--o{ SERVICE : contains
  SERVICE }o--o{ STAFF : "supported by"
  CUSTOMER ||--o{ APPOINTMENT : books
  STAFF ||--o{ APPOINTMENT : serves
  SERVICE ||--o{ APPOINTMENT : "snapshot source"
  USER |o--o| CUSTOMER : "demo account"
  USER |o--o| STAFF : "demo account"
```

### 4.2 TypeScript models

```ts
export type ID = string;
export type ISODateTime = string; // UTC instant: 2026-11-27T06:30:00.000Z
export type DateKey = string;     // Gregorian date used internally: 2026-11-27 (Tehran wall date)
export type TimeOfDay = string;   // "09:30" (Tehran wall clock, 24h)
export type Role = 'admin' | 'staff' | 'customer';
export type AppointmentStatus =
  | 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Saturday … 6 = Friday

export interface TimeRange { start: TimeOfDay; end: TimeOfDay; }
export type WeeklySchedule = Record<Weekday, TimeRange[]>;

export interface User {
  id: ID;
  fullName: string;
  username: string;          // demo identifier, not a real credential
  role: Role;
  isActive: boolean;
  customerId?: ID;           // for role = customer
  staffId?: ID;              // for role = staff
  createdAt: ISODateTime;
}

export interface Customer {
  id: ID;
  fullName: string;
  mobile: string;            // normalized: 09xxxxxxxxx
  email?: string;
  notes?: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ServiceCategory {
  id: ID;
  title: string;
  description?: string;
  sortOrder: number;
}

export interface Service {
  id: ID;
  title: string;
  description: string;
  categoryId: ID;
  price: number;             // Toman, integer
  durationMinutes: number;
  bufferMinutes?: number;    // overrides settings.bufferMinutes when set
  icon: string;              // key from bundled local icon set
  color: string;             // design-token key for accents
  isActive: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface StaffBreak {
  id: ID;
  weekday: Weekday;
  start: TimeOfDay;
  end: TimeOfDay;
  label?: string;
}

export interface Staff {
  id: ID;
  fullName: string;
  title: string;
  bio: string;
  avatar?: string;           // bundled asset key; fallback initials
  serviceIds: ID[];
  workingHours: WeeklySchedule;
  breaks: StaffBreak[];
  daysOff: DateKey[];        // specific dates
  isActive: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type AppointmentEventType =
  | 'created' | 'status_changed' | 'rescheduled' | 'cancelled';

export interface AppointmentEvent {
  id: ID;
  type: AppointmentEventType;
  at: ISODateTime;
  byUserId?: ID;
  fromStatus?: AppointmentStatus;
  toStatus?: AppointmentStatus;
  fromStart?: ISODateTime;
  toStart?: ISODateTime;
  note?: string;
}

export interface Appointment {
  id: ID;
  code: string;              // NB-1405-0042
  customerId: ID;
  staffId: ID;
  serviceId: ID;
  startAt: ISODateTime;      // UTC instant
  endAt: ISODateTime;        // startAt + durationSnapshot
  serviceNameSnapshot: string;
  priceSnapshot: number;
  durationSnapshot: number;
  bufferSnapshot: number;
  status: AppointmentStatus;
  note?: string;
  source: 'customer' | 'admin' | 'staff';
  createdByUserId?: ID;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  cancelledAt?: ISODateTime;
  cancellationReason?: string;
  history: AppointmentEvent[];
}

export interface Holiday {
  date: DateKey;
  title: string;
}

export interface CancellationPolicy {
  minHoursBefore: number;
  minHoursBeforeReschedule: number;
  allowCustomerCancel: boolean;
}

export interface BusinessSettings {
  businessName: string;
  tagline?: string;
  description: string;
  address: string;
  phone: string;
  establishedYear?: number;  // Jalali year, for landing stats
  workingHours: WeeklySchedule;
  holidays: Holiday[];
  cancellationPolicy: CancellationPolicy;
  bufferMinutes: number;
  slotStepMinutes: number;
  minLeadTimeMinutes: number;
  autoConfirmCustomerBookings: boolean;
  currency: 'IRT';           // Toman
  dateDisplay: 'jalali';
  weekStart: 6;              // Saturday
  faq: { id: ID; question: string; answer: string }[];
  terms?: string;
}

export interface AppPreferences {
  persianDigits: boolean;
  showGregorianDates: boolean;
}

export interface Database {
  schemaVersion: number;     // starts at 1
  users: User[];
  customers: Customer[];
  categories: ServiceCategory[];
  services: Service[];
  staff: Staff[];
  appointments: Appointment[];
  settings: BusinessSettings;
  meta: {
    demoSeededAt?: ISODateTime;
    appointmentSequence: number;
    lastBackupAt?: ISODateTime;
  };
}
```

### 4.3 Invariants

1. IDs are unique within each collection; `crypto.randomUUID()` with a fallback.
2. `Customer.mobile` is unique after normalization.
3. Every `serviceId`, `staffId`, `customerId`, `categoryId` reference exists.
4. `endAt === startAt + durationSnapshot minutes`.
5. `priceSnapshot >= 0`, `durationSnapshot > 0`.
6. Working ranges: `start < end`, no overlaps, all within `00:00–23:59`.
7. Breaks: valid ranges, at least partially inside a working range.
8. Staff `serviceIds` reference existing services (inactive allowed for history).
9. No two **pending/confirmed** appointments for the same staff conflict, including required buffer.
10. Cancelled appointments never block slots.
11. Historical appointments keep their snapshots even if the service changes.
12. `code` is unique and monotonically sequenced per Jalali year.

### 4.4 Deletion rules

| Entity | Rule |
|---|---|
| Service | Hard delete only if no appointment references it; otherwise offer deactivate |
| Category | Hard delete only if no services reference it |
| Staff | Hard delete only if no appointments; otherwise deactivate |
| Customer | No delete in v1 (appointments are history); edit only |
| Appointment | No hard delete; cancel instead |
| Holiday / FAQ | Direct delete with confirmation |

### 4.5 Storage envelope and versioning

Single key: `nobat.db.v1`

```json
{
  "app": "nobat",
  "schemaVersion": 1,
  "appVersion": "1.0.0",
  "savedAt": "2026-11-27T10:00:00.000Z",
  "data": { "...Database" }
}
```

- `migrations.ts` contains ordered `{ from, to, migrate }` steps. Current version is 1; the mechanism exists from day one.
- On load: parse → migrate → Zod-validate → hydrate. On any failure, the raw payload is copied to `nobat.corrupt.<timestamp>`, demo data is seeded, and a recoverable warning is shown.
- Export format is the same envelope plus `exportedAt`; import validates app marker, version, schema, referential integrity, and appointment conflicts before replacing data.
- Automatic backup (`nobat.backup.<timestamp>`) is written before import and reset.
- Sessions and preferences use separate keys: `nobat.session.v1`, `nobat.prefs.v1`.

---

## 5. Time, Jalali calendar, money

### 5.1 Canonical time model

- **Storage:** all appointment instants are UTC ISO strings (`startAt`, `endAt`, event timestamps).
- **Business timezone:** `Asia/Tehran`, fixed **UTC+03:30** (Iran abolished DST in 2022).
- **Wall-clock conversion:** `instant = Date.UTC(y, m-1, d, h, min) - 210 minutes`.
- **Reading Tehran now:** `new Date(Date.now() + 210 minutes)` and read UTC getters. The user's device timezone never affects business logic.
- **Date keys** used for schedules/holidays are Gregorian `YYYY-MM-DD` in Tehran wall time, converted to Jalali only for display.
- **Single constant:** `TEHRAN_OFFSET_MINUTES = 210`. If Iran ever reinstates DST, only this module and its tests change. Historical pre-2022 dates are out of scope.

This avoids a timezone dependency entirely and removes the most common source of booking bugs.

### 5.2 Jalali utilities

`jalaali-js` provides `toJalaali`, `toGregorian`, `isLeapJalaaliYear`, `jalaaliMonthLength`. Local utilities add:

- `gregorianToJalali(dateKey)` / `jalaliToGregorian(jy, jm, jd)`
- `formatJalali(dateKey, { weekday?, short? })`
- `formatJalaliDateTime(instant)`
- `getJalaliMonthGrid(jy, jm)` → 6×7 cells starting Saturday, with `isToday`, `isPast`, `isHoliday`
- `addJalaliMonths`, `startOfJalaliMonth`, `endOfJalaliMonth`
- `formatRelativeDate(dateKey)` → امروز / فردا / دیروز / weekday + date
- `toPersianDigits`, `formatToman`, `formatNumberFa`

**Worked example:** `2026-11-27` → `۶ آذر ۱۴۰۵` (Friday). Weekday derived deterministically via `Date.UTC(...).getUTCDay()` and mapped to the Persian week (Saturday = 0).

### 5.3 Money

- Integer Toman, no decimals.
- `formatToman(450000)` → `۴۵۰٬۰۰۰ تومان`.
- Grouping and digit conversion are implemented locally for deterministic tests (no locale-dependent output).

---

## 6. Booking engine

### 6.1 Responsibilities

Pure functions in `src/domain/booking/`:

- `getStaffDayAvailability(...)`
- `getDayAvailability(...)` (union for “any specialist”)
- `isSlotAvailable(...)`
- `overlaps(a, b, gapMinutes)`
- `validateAppointmentSlot(...)`
- `getMonthAvailability(...)`

Inputs are plain data (`settings`, `staff`, `service`, `appointments`, `dateKey`, `now`). No React, no storage, no side effects.

### 6.2 Slot algorithm

```
getSlots(dateKey, service, staffMember, settings, appointments, now):
  1. If dateKey < today(Tehran) → [].
  2. If dateKey is a business holiday → [].
  3. If staff inactive, or service not in staff.serviceIds → [].
  4. If dateKey in staff.daysOff → [].
  5. ranges = intersect(staff.workingHours[weekday], settings.workingHours[weekday])
     If empty → [].
  6. breaks = staff.breaks where weekday matches.
  7. occupied = appointments where
       staffId matches AND status ∈ {pending, confirmed}
       AND dateKey matches (Tehran).
  8. For each range, for start from range.start to range.end - duration step slotStep:
       end = start + duration
       a. end <= range.end
       b. [start, end) does not intersect any break
       c. no conflict with occupied (see 6.3)
       d. startInstant >= now + minLeadTimeMinutes
       → keep slot
  9. Return sorted slots with start/end instants.
```

For “Any Available Specialist”: run per eligible active staff, union by start time, and attach `availableStaffIds`. A slot exists if at least one staff member is free. At confirmation, assign the eligible staff with the fewest non-cancelled appointments that day; tie-break by staff ID for determinism.

**Calendar availability:** a date is marked available if the union has at least one slot. Computed per visible month and memoized by a database revision counter.

### 6.3 Overlap and buffer algorithm

Required gap between two appointments = `max(candidate.buffer, existing.bufferSnapshot)`.

```
conflict = candidate.start < existing.end + gap
        && candidate.end + gap > existing.start
```

Properties:

- Back-to-back with zero buffer is allowed (`11:00` end, `11:00` start).
- A 15-minute buffer rejects `11:10` after an `11:00` end and accepts `11:15`.
- Cancelled appointments are excluded; pending and confirmed block.
- Completed/no-show appointments do not block future slots (they are terminal/historical).
- The same function is used for create, reschedule (excluding the appointment itself), import validation, and demo-data generation.

**Worked example:** staff works 10:00–18:00, break 13:00–14:00, service 90 min, buffer 15, existing 16:00–17:00.

- 11:30–13:00 is allowed (touches break start).
- 11:45–13:15 is blocked (crosses break).
- 14:00–15:30 is allowed (30 min gap).
- 14:15–15:45 is allowed (15 min gap).
- 14:30–16:00 is blocked (no gap).
- After 17:00, 17:15–18:45 does not fit before closing.

### 6.4 Booking service transaction

`bookingService.create(input)`:

1. Validate payload with Zod (name, mobile, note, IDs, start).
2. Acquire the in-tab write lock (prevents double submit).
3. Load the freshest database from the repository.
4. Authorize the actor (customer/admin/staff).
5. Resolve customer by normalized mobile or create one (duplicate check).
6. Validate service active, staff active, staff supports service.
7. Recompute the exact slot from scratch; for “any”, pick an available staff.
8. Build snapshots (`serviceName`, `price`, `duration`, `buffer`), code, history `created` event.
9. Persist once (single atomic localStorage key write). If the write fails, do not update the store; show a storage error.
10. Return the appointment and the new database snapshot.

**No UI component may call this with precomputed availability as trusted input.** The service always recomputes.

### 6.5 Reschedule

`appointmentService.reschedule(id, newStart, actor)`:

1. Load fresh; authorize (customer owns it / admin / assigned staff).
2. Status must be `pending` or `confirmed`; policy check for customers.
3. Exclude the appointment itself from occupancy.
4. Validate the new slot (staff, service, hours, break, holiday, lead time, overlap).
5. If any check fails: return a typed error, **write nothing**. The original appointment remains untouched.
6. On success: update `startAt`/`endAt`, append a `rescheduled` event with `fromStart`/`toStart`, set `updatedAt`, persist.
7. Status is preserved (confirmed stays confirmed); history is shown in both portals.

### 6.6 Cancellation

- Customer: only `pending`/`confirmed`, only if `allowCustomerCancel`, and only if `startAt - now >= minHoursBefore`.
- Admin: may override the time window with a reason; terminal states still cannot change.
- Staff: own appointments, with reason; policy override disabled by default.
- Result: `status = cancelled`, `cancelledAt`, `cancellationReason`, history event. Slot becomes available immediately.

### 6.7 Status machine

```
pending ──→ confirmed ──→ completed
   │            │
   ├──→ cancelled ←──┤
   │            │
   └──→ no_show ←┘

completed / cancelled / no_show = terminal
```

- Customers cannot change status directly; they cancel or reschedule.
- Staff may confirm, complete, no-show, or cancel their own appointments.
- Admin may perform any valid transition.
- Reschedule allowed only for `pending`/`confirmed`.

### 6.8 Double-submit and concurrency

- In-tab mutex serializes writes; a second concurrent create is rejected with `BUSY`.
- Submit buttons disable while pending; RHF `isSubmitting` is a second guard.
- Multi-tab: `storage` events refresh the store; the final create still revalidates against fresh data. A true race across tabs remains theoretically possible because localStorage has no transactions — documented limitation, not hidden.
- Import validates all pending/confirmed appointments for conflicts before accepting.

---

## 7. User flows

### 7.1 Customer booking (happy path)

1. Landing → “رزرو نوبت” (or service/specialist CTA with query prefill).
2. **Service:** search/filter, select; shows duration and price.
3. **Specialist:** eligible active staff only + “هر متخصص آزاد”.
4. **Date:** Jalali month calendar; past dates, holidays, closed days disabled; available days marked.
5. **Time:** slots grouped morning/afternoon/evening, Tehran time; “any” shows how many staff are free.
6. **Details:** name, mobile, optional email/note; Zod validation; mobile normalized.
7. **Review:** service, specialist, date/time, duration, price, customer info.
8. Submit → service revalidates → appointment created (`pending`) → success screen with code.
9. Customer is signed into a demo session for that mobile; “مشاهده در داشبورد” opens the appointment.

**Conflict at submit:** Persian error “این زمان دیگر در دسترس نیست” + action “انتخاب زمان دیگر” returns to step 4 with refreshed slots; entered customer data is preserved.

### 7.2 Customer cancel

Dashboard → appointment detail → “لغو نوبت” → policy check → confirmation dialog with consequence text → cancel → toast + list refresh. If outside policy: disabled action with explanation (“تا ۱۲ ساعت قبل از نوبت امکان لغو وجود دارد”).

### 7.3 Customer reschedule

Appointment detail → “تغییر زمان” → date/time picker (same engine, excluding self) → review → confirm → history updated → toast. Failure keeps the original appointment and shows the reason.

### 7.4 Admin manual booking

Appointments → “نوبت جدید” → select/search customer (or create inline with duplicate check) → service → staff (filtered by service) → date/time → status (pending/confirmed) → note → save. Same slot engine; admin cannot create overlaps.

### 7.5 Staff status update

Staff portal → own appointment → allowed status buttons (confirm / complete / no-show / cancel with reason) → optimistic disabled state → toast; admin dashboard reflects immediately (same local database).

---

## 8. Pages and navigation

### 8.1 Route map

| Route | Access | Layout | Purpose |
|---|---|---|---|
| `/` | Public | Public | Landing |
| `/services` | Public | Public | Service catalog |
| `/specialists` | Public | Public | Staff directory |
| `/booking` | Public | Public (focused) | Six-step wizard |
| `/booking/success/:id` | Public/session | Public | Confirmation |
| `/login` | Public | Auth | Demo account picker + simulated OTP |
| `/account` | Customer | Customer | Overview |
| `/account/appointments` | Customer | Customer | Upcoming/history |
| `/account/appointments/:id` | Customer | Customer | Detail + actions |
| `/account/profile` | Customer | Customer | Profile edit |
| `/admin` | Admin | Admin | Overview |
| `/admin/appointments` | Admin | Admin | Appointment management |
| `/admin/calendar` | Admin | Admin | Day/week/month calendar |
| `/admin/services` | Admin | Admin | Services + categories |
| `/admin/staff` | Admin | Admin | Staff + schedules |
| `/admin/customers` | Admin | Admin | Customer management |
| `/admin/settings` | Admin | Admin | Business + data settings |
| `/staff` | Staff | Staff | Today / schedule |
| `/staff/appointments` | Staff | Staff | Own appointments |
| `/staff/services` | Staff | Staff | Assigned services (read-only) |
| `*` | Public | Public | Persian 404 |

Guards: `<RequireAuth>` and `<RequireRole roles={[...]}>`; `next` redirect preserved. Unauthorized direct URL access renders a Persian “دسترسی ندارید” page, not a blank screen.

### 8.2 Navigation

- **Public header:** خانه، خدمات، متخصصان، ساعات کاری، سوالات متداول + “رزرو نوبت” + “ورود”.
- **Customer:** header with account menu; sub-nav tabs (داشبورد، نوبتها، پروفایل); mobile bottom nav.
- **Admin sidebar:** داشبورد، نوبتها، تقویم، خدمات، متخصصان، مشتریان، تنظیمات. Collapsible on desktop, drawer on mobile.
- **Staff sidebar:** امروز، نوبتهای من، خدمات من.
- **Breadcrumbs** on admin subpages; active nav state; skip link.

---

## 9. UI/UX design system

### 9.1 Direction

“Warm modern clinic/salon”: ivory background, deep pine-teal brand, brass accent, generous whitespace, editorial typography, subtle borders and shadows. No neon gradients, no glassmorphism except a restrained sticky header blur. The same tokens serve a clinic or barbershop by changing copy/data, not layout.

### 9.2 Tokens

| Token | Value |
|---|---|
| `brand-50…900` | `#EEF7F5` → `#052B27`; primary `#0F5C55` |
| `accent` | `#B9854A`; accent-soft `#F6EDE1` |
| `bg` | `#F7F5F1` |
| `surface` | `#FFFFFF`; surface-2 `#FBF9F6` |
| `border` | `#E8E3DB` |
| `ink` | `#1F1B18`; muted `#726A62` |
| `success` | `#15803D` |
| `warning` | `#B45309` |
| `danger` | `#BE123C` |
| `info` | `#0E7490` |
| Radius | 8 / 12 / 16 / 24 / full |
| Spacing | 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96 |
| Shadows | xs, sm, md, lg (warm-tinted, low opacity) |
| Focus | `0 0 0 3px rgba(15,92,85,.18)` |

Status colors:

| Status | Background | Text |
|---|---|---|
| Pending | `#FEF3C7` | `#92400E` |
| Confirmed | `#CFFAFE` | `#155E75` |
| Completed | `#DCFCE7` | `#166534` |
| Cancelled | `#FFE4E6` | `#9F1239` |
| No-show | `#E7E5E4` | `#44403C` |

### 9.3 Typography

- Vazirmatn Variable (self-hosted): 400 body, 500 medium, 600 semibold, 700 display.
- Body 14–16px, line-height 1.75; labels 13px; captions 12px.
- H1 36–44px desktop / 30–32 mobile; H2 24–30; H3 20; card title 16–18.
- Persian digits by default (preference toggles Latin digits).
- Numbers in tables use tabular spacing where available.

### 9.4 Components

**Primitives:** Button (primary/secondary/outline/ghost/danger; sm/md/lg; loading), IconButton, Input, Textarea, Select, Checkbox, Switch, Radio, Field (label/help/error), Badge, Avatar, Card, Divider, Tooltip, Skeleton.

**Feedback:** Toast (success/error/info, aria-live), ConfirmDialog, EmptyState, ErrorState, PageLoader, InlineAlert, DemoBadge.

**Navigation:** Header, Sidebar, MobileDrawer, Tabs, Breadcrumbs, Pagination, Stepper.

**Data:** StatCard, DataTable (sortable, sticky header, responsive card mode), FilterBar, SearchInput (debounced), DateRangePresets, ChartCard.

**Booking:** ServiceCard, SpecialistCard, JalaliCalendar, SlotGrid, BookingSummary, PriceTag, DurationTag.

**Calendar:** MonthGrid, WeekView, DayView, AgendaList, AppointmentBlock, CalendarToolbar, StatusLegend.

**Modals:** desktop centered dialog, mobile bottom sheet; focus trap, Escape, scroll lock, focus return.

### 9.5 Layout rules

| Breakpoint | Behavior |
|---|---|
| 360–639 | Single column; bottom sheets; cards instead of tables; agenda instead of grid; admin drawer; stacked filters; sticky booking CTA |
| 640–1023 | 2-column grids; collapsible sidebar; tables may become cards; calendar agenda on <900 |
| 1024–1439 | Fixed admin sidebar; full tables; week/day calendar; 3–4 column card grids |
| 1440+ | Max content width 1280–1320; increased section spacing; no stretched text |

- Use CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`) so RTL is native, not mirrored hacks.
- No horizontal page overflow; wide tables scroll inside their container.
- Touch targets ≥ 44×44px; inputs ≥ 44px height on mobile.
- Charts resize with `ResizeObserver` and stay inside the viewport.

### 9.6 Accessibility

- Semantic landmarks, one H1 per page, labeled inputs, `aria-describedby` for errors.
- Modal focus trap + return; Escape closes; background inert.
- Calendar keyboard support: arrows move day, Enter selects, PageUp/PageDown change month.
- Toast `role="status"` / `aria-live="polite"`; errors `assertive`.
- Contrast AA; never color-only status (icon + label).
- `prefers-reduced-motion` disables transitions/animations.
- Visible focus ring on all interactive elements; icon-only buttons have `aria-label`.

---

## 10. State and data access

### 10.1 Store shape

```ts
interface AppState {
  db: Database | null;
  dbRevision: number;          // memoization key for derived data
  status: 'loading' | 'ready' | 'error';
  session: Session | null;
  preferences: AppPreferences;
  bookingDraft: BookingDraft | null;
  toasts: Toast[];
  // actions: hydrate, applyDatabase, setSession, setPreferences,
  //          setDraft, pushToast, dismissToast, reset
}
```

Selectors derive appointments, stats, filters, and permissions. Components subscribe narrowly (`useShallow` for arrays).

### 10.2 Repositories

- `databaseRepository.load()`, `.save(db)`, `.transaction(mutator)`, `.reset(seed)`.
- Entity repositories provide typed queries (`listAppointments`, `findCustomerByMobile`, …) over a snapshot.
- Only the repository imports the storage adapter.
- `localStorageAdapter` implements a minimal `StorageAdapter` (`get`, `set`, `remove`, `keys`) so tests can inject an in-memory adapter and a future backend can implement the same interface.

### 10.3 Service authorization

Every mutating service receives the current session/user and calls `authorize(action, resource)`:

- Customer: own appointments only; book/cancel/reschedule within policy.
- Staff: own appointments; permitted transitions; read customer contact only for own appointments.
- Admin: all operations.

UI hiding is cosmetic; services throw `FORBIDDEN`. Because the app is frontend-only, a user can still edit localStorage in DevTools — documented explicitly.

### 10.4 Error model

`AppError` with code + Persian message:

| Code | Example message |
|---|---|
| `VALIDATION` | «شماره موبایل معتبر نیست.» |
| `SLOT_TAKEN` | «این زمان دیگر در دسترس نیست. لطفاً زمان دیگری انتخاب کنید.» |
| `OUTSIDE_HOURS` | «زمان انتخابی خارج از ساعات کاری است.» |
| `STAFF_UNAVAILABLE` | «متخصص در این روز فعالیت ندارد.» |
| `SERVICE_INACTIVE` | «این خدمت در حال حاضر فعال نیست.» |
| `POLICY` | «امکان لغو کمتر از ۱۲ ساعت قبل از نوبت وجود ندارد.» |
| `FORBIDDEN` | «شما به این بخش دسترسی ندارید.» |
| `NOT_FOUND` | «نوبت مورد نظر یافت نشد.» |
| `STORAGE` | «ذخیره‌سازی داده‌ها ناموفق بود. فضای مرورگر را بررسی کنید.» |
| `IMPORT_INVALID` | «فایل ورودی معتبر نیست.» |
| `BUSY` | «درخواست قبلی در حال ثبت است.» |

Hooks catch typed errors and route them to field errors, toasts, or blocking states.

---

## 11. Search, filtering, pagination

- Shared `useDataTable` hook: debounced search (300ms), filters, sort, page, pageSize; pure query functions per entity.
- Search keys: customer name/mobile, service title, staff name, appointment code.
- Normalization pipeline: Persian/Arabic digits → ASCII, `ي/ى → ی`, `ك → ک`, `ۀ/ة → ه`, remove ZWNJ, collapse whitespace, trim. Displayed text is preserved; only the search key is normalized.
- Filters: status, service, specialist, date/date range (Tehran boundaries), category, active state.
- Sort: date, price, name, created; stable tie-break by ID.
- Pagination: 10 default / 20 / 50; reset to page 1 on filter change; clamp when data shrinks.
- Empty state distinguishes “no data” from “no results for filters” with a clear-filters action.
- Result count always visible; URL query params for admin filters (shareable/back-button friendly).
- Mobile: filter drawer; active filter chips with individual remove.

---

## 12. Dashboard analytics

All values are derived from the current database; nothing is hardcoded.

| Metric | Definition |
|---|---|
| Total appointments | All appointments |
| Today's appointments | `startAt` on today's Tehran date, status ≠ cancelled |
| Confirmed / Pending | Counts by status |
| Cancelled | Count in selected period (default current Jalali month) |
| Estimated revenue | Sum of `priceSnapshot` for `confirmed + completed` (pending excluded; cancelled/no-show excluded) |
| Total customers | Customer count |
| Cancellation rate | Cancelled ÷ (all non-pending? define: all appointments in period) |
| Popular services | Non-cancelled count per service, top 5 |
| Recent appointments | Latest 5 by `createdAt` |
| Today's schedule | Today's non-cancelled, sorted by time |
| Staff overview | Today's appointment count per active staff |

Charts (lazy-loaded):

1. Appointments per day, last 14 days (area/line).
2. Status distribution, last 30 days (donut).
3. Estimated revenue per month, last 6 Jalali months (bar).
4. Top services by bookings (horizontal bar).

Rules: empty/zero states rendered intentionally; RTL axes mirrored; tooltips localized; charts responsive; no chart library loaded on public routes.

---

## 13. Demo data

Seeded once on first launch, with a seeded PRNG for reproducibility and dates relative to “now”.

- **Business:** “سالن زیبایی نیلا”, Tehran, fictional address/phone, established 1396.
- **Categories (5):** مو، ناخن، پوست، آرایش، ابرو و مژه.
- **Services (8):** کوتاهی مو، رنگ مو، کراتین، مانیکور، پدیکور، فیشیال، میکاپ عروس، اصلاح ابرو — realistic Toman prices and 20–180 minute durations.
- **Staff (4):** نرگس (مدیر/آرایشگر)، سارا (رنگ)، مریم (ناخن)، الهام (پوست) — different weekly hours, breaks, days off, service sets.
- **Customers (12):** fictional Persian names and reserved-looking mobiles (`09120000001`…).
- **Appointments (20+):** spread from −21 to +14 days; past = completed/cancelled/no-show; future = confirmed/pending/cancelled; today has a live schedule. Generated through the slot engine so no overlaps exist.
- **Users:** 1 admin, 2 staff logins, 3 customer demo logins linked to seeded customers.
- **Holidays:** one upcoming fictional holiday + one past.
- **FAQ:** 5 realistic questions.

Refreshing never reseeds. “بازنشانی داده‌های نمایشی” in settings is the only reseed path (with confirmation + automatic backup). If the app is opened months later, dates are stale; the reset action is the documented remedy.

---

## 14. Authentication and RBAC

### 14.1 Demo authentication

- `/login` has two paths:
  1. **Demo accounts:** cards for admin, staff, and sample customers — one click, no password.
  2. **Customer mobile:** enter mobile → simulated OTP (code `12345` shown on screen with a “حالت نمایشی” label) → sign in or create a customer profile.
- Session stored in `nobat.session.v1` with `userId`, `issuedAt`, `expiresAt` (30 days); validated on load.
- Booking auto-creates/links the customer and starts a demo session so the success screen can open the dashboard.
- **No password hashing theatre:** the UI clearly states that this is a demo and not real authentication.

### 14.2 Role matrix

| Capability | Admin | Staff | Customer |
|---|---|---|---|
| View all appointments | ✅ | own only | own only |
| Create appointment | ✅ | — | ✅ |
| Reschedule | ✅ | own (if allowed) | own within policy |
| Cancel | ✅ + override | own + reason | own within policy |
| Status transitions | all valid | permitted, own | — |
| Manage services/categories | ✅ | — | — |
| Manage staff/schedules | ✅ | — | — |
| Manage customers | ✅ | view contact for own appointments | own profile |
| Business settings | ✅ | — | — |
| Export/import/reset | ✅ | — | — |
| View reports | ✅ | own stats | — |

Guards exist at **route level** and **service level**. Frontend-only checks are UX boundaries, not security; this is stated in the README, login page, and settings.

---

## 15. Testing and QA

### 15.1 Unit tests (Vitest)

**Overlap/buffer**

- Back-to-back with 0 buffer allowed.
- 15-min buffer: 11:10 rejected, 11:15 accepted.
- Pending and confirmed block; cancelled does not; completed/no-show do not.
- Reschedule excludes the appointment itself.
- Touching intervals and asymmetric ordering.

**Availability**

- Service fits exactly at closing time.
- Service crosses closing time → rejected.
- Break intersection (touch allowed, cross rejected).
- Day off, holiday, inactive staff/service.
- Past date and same-day lead time.
- Slot step alignment and duration > working range.
- “Any specialist” union and assignment.
- Buffer snapshot respected.

**Booking service**

- Happy path snapshots + code + history.
- Double submit → one success, one `BUSY`.
- Stale slot → `SLOT_TAKEN`, nothing written.
- Inactive service/staff → typed error.
- Storage quota failure → no store update.

**Appointments**

- Cancel within/outside policy; completed/cancelled blocked; admin override.
- Reschedule success + history; failure preserves original; status preserved.
- Status machine valid/invalid transitions.
- Revenue/stat selectors exclude cancelled and pending correctly.

**Time/Jalali**

- Known conversions (e.g., 2026-03-21 ↔ 1 Farvardin 1405).
- Leap years (1403, 1408), month lengths, weekday mapping.
- Tehran offset conversion round-trip; DST-free assumption.
- Relative labels at midnight boundaries.

**Storage/import**

- Seed once; reload keeps data; no duplicate seed.
- Corrupt JSON → backup + recovery.
- Migration path; invalid schema rejected.
- Import: bad app marker/version/references/overlaps rejected; valid file replaces data.
- Export/import round-trip equality.

**Search**

- Persian/Arabic Ya/Kaf, Persian/Arabic digits, ZWNJ, extra spaces.
- Mobile normalization across `+98`, `0098`, `09`, spaces/dashes.

### 15.2 Component/integration tests (RTL)

- Booking wizard happy path with mocked clock.
- Conflict error returns to time step without losing data.
- Customer sees only own appointments; direct URL to another customer’s appointment is blocked.
- Admin route guard redirects unauthenticated users.
- Cancel confirmation + policy-disabled state.
- Service price edit does not alter historical appointment snapshot.
- Import confirmation flow.
- Responsive behavior is manually tested; jsdom cannot validate layout.

### 15.3 Manual QA matrix

- 360, 768, 1024, 1440 widths for: landing, services, booking (all steps), login, customer dashboard, admin overview, appointments, calendar (3 views), services, staff editor, customers, settings, staff portal, 404.
- Keyboard-only pass on booking and modals.
- Refresh persistence, private window (storage disabled), corrupted storage, quota simulation.
- Production build + preview, no console errors, no network requests to external origins.

---

## 16. Performance and accessibility

- Route-level `React.lazy`; charts split into their own chunk.
- Local font with `font-display: swap` and preload of the primary weight.
- Local SVG/icon assets; avatars as initials; no large photos.
- Memoized slot/stat computations keyed by `dbRevision` + inputs; no recomputation on unrelated renders.
- Debounced search; paginated tables; no virtualization needed at demo scale.
- Stable layout dimensions for cards/calendar cells to avoid CLS.
- `React.memo` only where measurement shows a need; avoid premature memoization.
- Lighthouse targets: performance ≥ 90, accessibility ≥ 95 on key pages (best effort, measured in Phase 5).
- Reduced motion, focus visibility, contrast, labels, keyboard calendar, modal focus trap, skip link.

---

## 17. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Tehran timezone/DST assumptions | Wrong slots | Fixed +03:30 module, injectable clock, boundary tests; single constant to change |
| Jalali conversion bugs | Wrong dates | `jalaali-js` + known-date/leap-year tests; conversion round-trips |
| LocalStorage quota/corruption | Data loss | Small dataset, single-blob validation, automatic backups, export, recovery banner |
| Multi-tab/simultaneous booking race | Double booking | Storage-event refresh, in-tab mutex, revalidation before write; documented limit |
| Demo auth mistaken for security | Privacy expectations | Persistent demo labels, README limitation, no real PII, service-level guards |
| Calendar complexity (3 views + RTL + mobile) | Schedule/time | Custom focused components, agenda fallback, build month first then week/day |
| Bundle size (charts, forms, font) | Slow first load | Lazy routes/charts, tree-shaken icons, subset font, budget check |
| Persian search inconsistencies | Poor results | Normalization pipeline + dedicated tests |
| Price/duration edits rewriting history | Broken records | Snapshots in appointment + tests |
| Stale in-memory state | Invariant bypass | Services read fresh repository, save first, then update store |
| Scope creep | Unfinished core | MVP/future list, phase gates, no dark mode/multi-service in v1 |
| Storage disabled (private mode) | App unusable | Startup storage probe + clear Persian blocking screen |
| Clock skew / device time | Wrong “now” | Use device clock; document; injectable for tests |
| Overlapping imported data | Corrupt schedule | Import conflict scan with detailed rejection |

---

## 18. Roadmap

### Phase 1 — Requirements & blueprint (complete)

This document. No implementation files yet.

**Gate:** owner approves key decisions and visual direction.

### Phase 2 — Foundation

**Build:** Vite + React + TS scaffold, Tailwind v4 + tokens, Vazirmatn, router shells, four layouts, UI primitives, feedback components, test/lint/typecheck config, `.gitignore`.

**Gate:** app runs in RTL, responsive shell at 360/768/1024/1440, `npm run build`, `typecheck`, `lint`, and a smoke test pass.

### Phase 3 — Core features (data + domain)

**Build:** types, Zod schemas, storage adapter/envelope/migrations/seed, repositories, Zustand store, auth/session, time/Jalali utils, slot engine, overlap, booking/cancel/reschedule services, stats selectors, import/export service, error model.

**Gate:** all domain/storage unit tests green; a scripted booking → cancel → reschedule → reload scenario preserves data; seed runs once.

### Phase 4 — User interfaces

**Build order:** landing → services/specialists → booking wizard + success → login → customer dashboard → admin shell/overview → appointments → calendar → services → staff → customers → settings → staff portal.

**Gate:** every route functional with real data; no dead buttons; booking end-to-end; admin CRUD end-to-end; role guards verified; mobile pass on each page.

### Phase 5 — Validation and hardening

**Build:** full test suite, responsive matrix, accessibility pass, performance pass, corrupted-storage/quota/import tests, bug fixes, empty/error/loading state audit.

**Gate:** tests, typecheck, lint, production build pass; no horizontal overflow at 360; keyboard booking works; Lighthouse targets reviewed.

### Phase 6 — Finalization

**Build:** README (features, stack, setup, demo accounts, limitations, structure, testing, screenshots), screenshots, deployment config (SPA fallback), final build, repository cleanup, DoD audit.

**Gate:** fresh clone → install → dev/build works; README accurate; screenshots match UI; DoD checklist complete.

---

## 19. MVP vs future

**Essential (v1, this roadmap):** everything in the specification — public site, booking engine, customer portal, admin dashboard/calendar/CRUD/settings, staff portal, demo auth, persistence, import/export, tests, docs.

**Future enhancements (explicitly not v1):**

- Real backend + database + server-side conflict prevention.
- Real authentication/OTP/SMS/email and password reset.
- Online payments/deposits.
- Multi-branch, multi-service cart, recurring appointments, waitlist.
- Customer reviews, loyalty, discount codes.
- Drag-and-drop calendar rescheduling.
- CSV/Excel reports, payroll, inventory.
- Push notifications, calendar sync (ICS/Google).
- PWA/offline install, dark mode, English/Arabic localization.
- Photo uploads with compression and quota management.
- National holiday API and automatic Jalali holiday calendar.

---

## 20. Documentation and deployment

### README.md sections

1. Project overview + screenshots
2. Features
3. Tech stack + why
4. Demo accounts
5. Local setup and scripts
6. Booking rules (short)
7. Data storage + versioning + import/export
8. Frontend-only limitations (no real security/sync)
9. Project structure
10. Testing
11. Deployment
12. Roadmap/credits

### Deployment

- Static SPA build: `npm run build` → `dist/`.
- Recommended: Vercel/Netlify with SPA rewrite to `index.html`.
- GitHub Pages: set Vite `base`, add `404.html` fallback; if clean URLs are not possible, switch to `HashRouter` (documented).
- No environment variables, no server, no external services.
- `public/_redirects` (Netlify) and `vercel.json` rewrite included.
- Optional GitHub Actions: install → lint → typecheck → test → build.

### Git

- `.gitignore`: `node_modules`, `dist`, `coverage`, `.env*`, editor/OS files.
- Commit per phase/feature with conventional messages; no secrets or personal data.
- Screenshots stored in `docs/screenshots/` as optimized WebP.

---

## 21. Definition of done

- [ ] Modern, professional, consistent UI across public/customer/admin/staff.
- [ ] Fully responsive at 360, 768, 1024, 1440; no horizontal overflow.
- [ ] Six-step booking flow works end-to-end.
- [ ] Slots computed from real settings, staff schedules, breaks, days off, holidays, duration, buffer, existing appointments.
- [ ] Overlaps prevented within the browser; revalidation before every save.
- [ ] Customers can view, cancel (policy), and reschedule; original preserved on failure.
- [ ] Admin can manage appointments, services, staff, customers, settings.
- [ ] Admin calendar day/week/month + mobile agenda works.
- [ ] Search/filter/sort/pagination/empty states work; Persian normalization.
- [ ] Data persists across refresh; demo seed runs once; versioning + recovery.
- [ ] JSON export/import validates and backs up.
- [ ] Role guards at route and service level; limitations documented.
- [ ] All buttons perform real actions; forms validated; toasts/confirmations/error states.
- [ ] Unit tests for slots, overlap, booking, reschedule, cancellation, storage, search.
- [ ] `typecheck`, `lint`, `test`, `build` pass.
- [ ] README, screenshots, demo accounts, limitations complete.
- [ ] No backend, external API, CDN, or runtime download required.

---

## 22. Assumptions requiring confirmation

These defaults are chosen and will be implemented unless changed before Phase 2:

1. **Visual direction:** warm ivory + deep pine-teal + brass accent (instead of purple SaaS or rose-gold clichés).
2. **Customer bookings are pending** until admin confirms; admin can enable auto-confirm in settings.
3. **Cancellation/reschedule window:** 12 hours by default.
4. **Single service per appointment**; multi-service cart is a future enhancement.
5. **Demo login:** account cards for admin/staff, simulated OTP (`12345`) for customers; no passwords.
6. **No photo uploads:** bundled icons/colors for services, initials/avatars for staff.
7. **Slot step:** 15 minutes; business hours do not cross midnight.

Changing any of these is cheap now and expensive later, so this is the moment to decide.

---

*End of blueprint. Implementation begins with Phase 2 after approval.*
