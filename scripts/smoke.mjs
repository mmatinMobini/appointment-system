/**
 * End-to-end smoke test + screenshot capture for the Nobat demo.
 *
 * Prerequisites:
 *   1. npm run build
 *   2. npm run preview -- --port 4173 --strictPort
 *   3. npm run smoke
 *
 * Uses the locally installed Chrome/Edge so no browser download is required.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/appointment-system';
const SHOTS = path.resolve('docs/screenshots');
const CHROME =
  process.env.CHROME_PATH ??
  ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((candidate) =>
    fs.existsSync(candidate),
  );

if (!CHROME) throw new Error('Chrome or Edge was not found. Set CHROME_PATH.');
fs.mkdirSync(SHOTS, { recursive: true });

const consoleErrors = [];
const failures = [];
let passed = 0;

function watchConsole(page, label) {
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/favicon|ResizeObserver loop/i.test(text)) return;
    consoleErrors.push(`[${label}] ${text}`);
  });
  page.on('pageerror', (error) => {
    consoleErrors.push(`[${label}] pageerror: ${error.message}`);
  });
}

async function check(name, fn) {
  try {
    const detail = await fn();
    passed += 1;
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (error) {
    failures.push(`${name}: ${error.message.split('\n')[0]}`);
    console.error(`FAIL  ${name} — ${error.message.split('\n')[0]}`);
  }
}

async function shot(page, name, fullPage = false) {
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage });
  console.log(`SHOT  ${name}.png${fullPage ? ' (full page)' : ''}`);
}

async function goto(page, route) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
}

async function waitForApp(page) {
  await page.waitForFunction(
    () => {
      try {
        const raw = localStorage.getItem('nobat.db.v1');
        return raw ? Boolean(JSON.parse(raw).data?.users?.length) : false;
      } catch {
        return false;
      }
    },
    undefined,
    { timeout: 20_000 },
  );
}

async function readUsers(page) {
  return page.evaluate(() => {
    const envelope = JSON.parse(localStorage.getItem('nobat.db.v1'));
    return envelope.data.users.map((user) => ({
      id: user.id,
      fullName: user.fullName,
      role: user.role,
    }));
  });
}

async function readDb(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('nobat.db.v1')).data);
}

async function clearSession(page) {
  await page.evaluate(() => localStorage.removeItem('nobat.session.v1'));
}

async function demoLogin(page, role) {
  const users = await readUsers(page);
  const user = users.find((item) => item.role === role);
  if (!user) throw new Error(`No demo user with role ${role}.`);
  await clearSession(page);
  await goto(page, '/login');
  await page.getByRole('heading', { name: 'حساب‌های نمایشی' }).waitFor();
  await page.getByRole('button').filter({ hasText: user.fullName }).first().click();
  await page.waitForURL(/\/(admin|staff|account)/, { timeout: 15_000 });
  await page.waitForFunction(() => Boolean(localStorage.getItem('nobat.session.v1')));
  await page.waitForTimeout(400);
  return user;
}

function assertNoHorizontalOverflow(page) {
  return page.evaluate(() => {
    const width = document.documentElement.scrollWidth;
    const viewport = window.innerWidth;
    if (width > viewport + 1) {
      throw new Error(`Horizontal overflow: ${width}px > ${viewport}px`);
    }
    return `${width}px / ${viewport}px`;
  });
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
});

try {
  // ------------------------------------------------------------------ desktop
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'fa-IR',
    acceptDownloads: true,
  });
  const page = await context.newPage();
  watchConsole(page, 'desktop');

  await goto(page, '/');
  await waitForApp(page);

  await check('landing page renders Persian hero', async () => {
    await page.locator('h1').first().waitFor();
    await page.getByText('سالن زیبایی نیلا', { exact: false }).first().waitFor();
    return 'hero + business name visible';
  });
  await check('landing page has no horizontal overflow', () => assertNoHorizontalOverflow(page));
  await shot(page, '01-landing-desktop', true);

  await check('services page renders', async () => {
    await goto(page, '/services');
    await page.getByRole('heading', { name: 'خدمتی که به آن نیاز دارید' }).waitFor();
    return 'heading visible';
  });
  await shot(page, '02-services-desktop');

  await check('specialists page renders', async () => {
    await goto(page, '/specialists');
    await page.getByRole('heading', { name: 'متخصص مناسب خود را پیدا کنید' }).waitFor();
    return 'heading visible';
  });
  await shot(page, '03-specialists-desktop');

  await check('login page shows demo accounts', async () => {
    await goto(page, '/login');
    await page.getByRole('heading', { name: 'حساب‌های نمایشی' }).waitFor();
    return `${(await page.getByRole('button').filter({ hasText: 'مدیر' }).count())} admin button(s)`;
  });
  await shot(page, '04-login-desktop', true);

  await check('unauthenticated admin route redirects to login', async () => {
    await goto(page, '/admin');
    await page.waitForURL(/\/login\?next=/);
    return page.url();
  });

  // --------------------------------------------------------------- booking E2E
  await goto(page, '/booking');
  await check('booking wizard opens on step 1', async () => {
    await page.getByText('چه خدمتی می‌خواهید؟').waitFor();
    return 'service step visible';
  });
  await shot(page, '05-booking-step-1');

  await check('booking wizard completes a guest reservation', async () => {
    await page.getByRole('button').filter({ hasText: 'تومان' }).first().click();
    await page.getByRole('button', { name: 'ادامه', exact: true }).click();
    await page.getByText('چه متخصصی را ترجیح می‌دهید؟').waitFor();
    await page.getByRole('button', { name: 'ادامه', exact: true }).click();
    await page.getByText('چه روزی برایتان مناسب است؟').waitFor();
    await shot(page, '06-booking-calendar');

    const day = page.locator('button[aria-pressed]:not([disabled])').first();
    const dayLabel = await day.getAttribute('aria-label');
    await day.click();
    await page.getByRole('button', { name: 'ادامه', exact: true }).click();
    await page.getByText('چه ساعتی؟').waitFor();
    await shot(page, '07-booking-slots');

    const slot = page.locator('button[aria-pressed]').first();
    const slotLabel = (await slot.innerText()).split('\n')[0];
    await slot.click();
    await page.getByRole('button', { name: 'ادامه', exact: true }).click();
    await page.getByText('اطلاعات تماس').waitFor();
    await page.locator('#booking-name').fill('مشتری تست');
    await page.locator('#booking-mobile').fill('09125551234');
    await page.locator('#booking-note').fill('رزرو آزمایشی از طریق تست خودکار');
    await page.getByRole('button', { name: 'ادامه و بازبینی' }).click();
    await page.getByText('بازبینی و تأیید نهایی').waitFor();
    await shot(page, '08-booking-review');
    await page.getByRole('button', { name: 'ثبت نهایی نوبت' }).click();
    await page.waitForURL(/\/booking\/success\//, { timeout: 15_000 });
    await page.getByRole('heading', { name: 'نوبت شما ثبت شد' }).waitFor();
    return `${dayLabel} ${slotLabel}`;
  });
  await shot(page, '09-booking-success', true);

  await check('calendar file downloads from the success page', async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15_000 }),
      page.getByRole('button', { name: /افزودن به تقویم/ }).click(),
    ]);
    const calendarFile = path.join(os.tmpdir(), `nobat-calendar-${Date.now()}.ics`);
    await download.saveAs(calendarFile);
    const content = fs.readFileSync(calendarFile, 'utf8');
    if (!content.includes('BEGIN:VEVENT') || !content.includes('DTSTART:')) {
      throw new Error('Downloaded file is not a valid ICS event.');
    }
    return download.suggestedFilename();
  });

  await check('Google Calendar link is present', async () => {
    const href = await page
      .getByRole('link', { name: /Google Calendar/ })
      .first()
      .getAttribute('href');
    if (!href?.startsWith('https://calendar.google.com/calendar/render?')) {
      throw new Error(`Unexpected Google Calendar URL: ${href}`);
    }
    return 'valid template URL';
  });

  await check('guest booking created an appointment and a session', async () => {
    const db = await readDb(page);
    const appointment = db.appointments.find(
      (item) => item.customerId === db.customers.find((c) => c.mobile === '09125551234')?.id,
    );
    if (!appointment) throw new Error('Appointment not found in LocalStorage.');
    const session = await page.evaluate(() => localStorage.getItem('nobat.session.v1'));
    if (!session) throw new Error('Guest booking did not start a demo session.');
    return `${appointment.code} • ${appointment.status}`;
  });

  await check('customer dashboard shows the new booking', async () => {
    await goto(page, '/account');
    await page.getByRole('heading', { name: /^سلام/ }).waitFor();
    const db = await readDb(page);
    const customer = db.customers.find((item) => item.mobile === '09125551234');
    const appointment = db.appointments.find((item) => item.customerId === customer?.id);
    if (!appointment) throw new Error('New appointment not found in LocalStorage.');
    await page.getByText(appointment.code, { exact: true }).first().waitFor();
    return `${appointment.code} visible`;
  });
  await shot(page, '10-account-overview');

  // ------------------------------------------------------------------- OTP
  await check('mobile + OTP demo login works for a new customer', async () => {
    await clearSession(page);
    await goto(page, '/login');
    await page.locator('#login-mobile').fill('09125557788');
    await page.locator('#login-name').fill('مشتری آزمایشی');
    await page.getByRole('button', { name: /دریافت کد نمایشی/ }).click();
    await page.locator('#login-code').fill('12345');
    await page.getByRole('button', { name: 'ورود', exact: true }).last().click();
    await page.waitForURL(/\/account/, { timeout: 15_000 });
    await page.getByRole('heading', { name: /^سلام/ }).waitFor();
    return 'OTP 12345 accepted';
  });

  // ------------------------------------------------------------------- admin
  await check('admin demo login works', async () => {
    const user = await demoLogin(page, 'admin');
    await goto(page, '/admin');
    await page.getByRole('heading', { name: /^داشبورد/ }).waitFor();
    return user.fullName;
  });
  await check('admin overview renders charts without overflow', () => assertNoHorizontalOverflow(page));
  await shot(page, '11-admin-overview', true);

  const adminPages = [
    ['/admin/appointments', 'همه نوبت‌ها', '12-admin-appointments'],
    ['/admin/calendar', 'نمای روز، هفته و ماه', '13-admin-calendar'],
    ['/admin/services', 'خدمات و دسته‌بندی‌ها', '14-admin-services'],
    ['/admin/staff', 'متخصصان', '15-admin-staff'],
    ['/admin/customers', 'مشتریان', '16-admin-customers'],
  ];
  for (const [route, heading, screenshot] of adminPages) {
    await check(`admin route ${route} renders`, async () => {
      await goto(page, route);
      await page.getByRole('heading', { name: heading }).waitFor();
      return 'heading visible';
    });
    await shot(page, screenshot);
  }

  await check('admin settings renders', async () => {
    await goto(page, '/admin/settings');
    await page.getByRole('heading', { name: 'پیکربندی کسب‌وکار' }).waitFor();
    return 'heading visible';
  });
  await shot(page, '17-admin-settings', true);

  let exportFile;
  await check('JSON export downloads a valid backup', async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15_000 }),
      page.getByRole('button', { name: /خروجی JSON/ }).click(),
    ]);
    exportFile = path.join(os.tmpdir(), `nobat-export-${Date.now()}.json`);
    await download.saveAs(exportFile);
    const parsed = JSON.parse(fs.readFileSync(exportFile, 'utf8'));
    if (!parsed.data?.appointments?.length) throw new Error('Export has no appointments.');
    return `${download.suggestedFilename()} • ${parsed.data.appointments.length} appointments`;
  });

  await check('JSON import restores the backup', async () => {
    if (!exportFile) throw new Error('No export file available.');
    const before = (await readDb(page)).appointments.length;
    await page.locator('input[type=file]').setInputFiles(exportFile);
    await page.getByRole('button', { name: 'بله، جایگزین کن' }).click();
    await page.getByText('داده‌ها با موفقیت جایگزین شد.', { exact: false }).first().waitFor({
      timeout: 15_000,
    });
    const after = (await readDb(page)).appointments.length;
    if (after !== before) throw new Error(`Appointment count changed: ${before} -> ${after}`);
    return `${after} appointments preserved`;
  });

  await check('demo data reset works', async () => {
    await page.getByRole('button', { name: /بازسازی داده‌های نمایشی/ }).click();
    await page.getByRole('button', { name: 'بله، بازسازی کن' }).click();
    await page.waitForURL(/\/login/, { timeout: 15_000 });
    const db = await readDb(page);
    if (!db.users.some((user) => user.role === 'admin')) throw new Error('Admin user missing after reset.');
    return `reseeded with ${db.appointments.length} appointments`;
  });

  // ---------------------------------------------------------------- customer
  await check('customer role can open the customer portal', async () => {
    const user = await demoLogin(page, 'customer');
    await goto(page, '/account');
    await page.getByRole('heading', { name: /^سلام/ }).waitFor();
    return user.fullName;
  });
  await shot(page, '18-account-overview');
  await goto(page, '/account/appointments');
  await check('customer appointments page renders', async () => {
    await page.getByRole('heading', { name: 'نوبت‌های من' }).waitFor();
    return 'history visible';
  });
  await shot(page, '19-account-appointments');

  await check('customer is blocked from admin routes', async () => {
    await goto(page, '/admin');
    await page.getByRole('heading', { name: 'دسترسی ندارید' }).waitFor();
    return 'access denied screen shown';
  });

  // ------------------------------------------------------------------- staff
  await check('staff role can open the staff portal', async () => {
    const user = await demoLogin(page, 'staff');
    await goto(page, '/staff');
    await page.getByRole('heading', { name: /^برنامه امروز/ }).waitFor();
    return user.fullName;
  });
  await shot(page, '20-staff-today');
  await goto(page, '/staff/appointments');
  await check('staff appointments page renders', async () => {
    await page.getByRole('heading', { name: 'همه نوبت‌ها' }).waitFor();
    return 'appointment list visible';
  });
  await shot(page, '21-staff-appointments');

  await check('staff is blocked from admin routes', async () => {
    await goto(page, '/admin');
    await page.getByRole('heading', { name: 'دسترسی ندارید' }).waitFor();
    return 'access denied screen shown';
  });

  await context.close();

  // ------------------------------------------------------------------ mobile
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: 'fa-IR',
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobile.newPage();
  watchConsole(mobilePage, 'mobile');

  await goto(mobilePage, '/');
  await waitForApp(mobilePage);
  await check('mobile landing page has no horizontal overflow', () =>
    assertNoHorizontalOverflow(mobilePage),
  );
  await shot(mobilePage, '22-landing-mobile', true);

  await check('mobile booking wizard renders step 1', async () => {
    await goto(mobilePage, '/booking');
    await mobilePage.getByText('چه خدمتی می‌خواهید؟').waitFor();
    return 'service step visible';
  });
  await shot(mobilePage, '23-booking-mobile');

  await check('mobile login page has no horizontal overflow', async () => {
    await goto(mobilePage, '/login');
    await mobilePage.getByRole('heading', { name: 'حساب‌های نمایشی' }).waitFor();
    return assertNoHorizontalOverflow(mobilePage);
  });
  await shot(mobilePage, '24-login-mobile', true);

  await check('unknown route shows the 404 page', async () => {
    await goto(mobilePage, '/this-route-does-not-exist');
    await mobilePage.getByText('این صفحه پیدا نشد').waitFor();
    return '404 page visible';
  });

  await mobile.close();
} finally {
  await browser.close();
}

console.log('\n---------------------------------------------');
console.log(`Checks passed: ${passed}`);
console.log(`Checks failed: ${failures.length}`);
if (failures.length) failures.forEach((failure) => console.log(`  • ${failure}`));
console.log(`Console/page errors: ${consoleErrors.length}`);
if (consoleErrors.length) consoleErrors.forEach((error) => console.log(`  • ${error}`));
console.log('---------------------------------------------');

if (failures.length || consoleErrors.length) process.exitCode = 1;
