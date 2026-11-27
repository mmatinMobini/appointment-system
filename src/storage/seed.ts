import type {
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  Customer,
  Database,
  Service,
  ServiceCategory,
  Staff,
  StaffBreak,
  TimeRange,
  User,
  Weekday,
} from '@/types';
import { getDaySlots } from '@/domain/booking';
import { newId } from '@/utils/id';
import { addDaysKey, dateKeyFromInstant, instantFrom, todayKey, toISO } from '@/utils/time';
import { keyToJalali } from '@/utils/jalali';
import { scheduleFrom } from './schema';

const HOURS = (start: string, end: string): TimeRange => ({ start, end });

function mulberry32(seed: number): () => number {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(random: () => number, items: T[]): T =>
  items[Math.floor(random() * items.length)];

export function seedDatabase(now: Date = new Date()): Database {
  const nowIso = now.toISOString();
  const today = todayKey(now);
  const random = mulberry32(1405);

  const categoryTitles = ['مو', 'ناخن', 'پوست', 'آرایش', 'ابرو و مژه'];
  const categories: ServiceCategory[] = categoryTitles.map((title, index) => ({
    id: newId(),
    title,
    sortOrder: index,
  }));
  const cat = (title: string) => categories.find((item) => item.title === title)!.id;

  const serviceSeeds = [
    {
      title: 'کوتاهی و براشینگ مو',
      description: 'کوتاهی حرفه‌ای، براشینگ و حالت‌دهی متناسب با فرم صورت.',
      category: 'مو',
      price: 480_000,
      duration: 45,
      buffer: 10,
      icon: 'scissors',
      color: 'teal',
    },
    {
      title: 'رنگ و مش',
      description: 'رنگ‌آمیزی تخصصی با متریال سالم و مشاوره رنگ رایگان.',
      category: 'مو',
      price: 1_850_000,
      duration: 120,
      buffer: 15,
      icon: 'brush',
      color: 'rose',
    },
    {
      title: 'کراتین و احیای مو',
      description: 'صافی، درخشندگی و ترمیم عمیق موهای آسیب‌دیده.',
      category: 'مو',
      price: 3_200_000,
      duration: 180,
      buffer: 15,
      icon: 'sparkles',
      color: 'amber',
    },
    {
      title: 'مانیکور',
      description: 'فرم‌دهی، پاکسازی و رنگ ناخن با ژل مخصوص.',
      category: 'ناخن',
      price: 650_000,
      duration: 45,
      buffer: 10,
      icon: 'hand',
      color: 'rose',
    },
    {
      title: 'پدیکور',
      description: 'مراقبت کامل پا، پاکسازی و لاک‌ژل با ماساژ.',
      category: 'ناخن',
      price: 780_000,
      duration: 60,
      buffer: 10,
      icon: 'droplets',
      color: 'sky',
    },
    {
      title: 'فیشیال و پاکسازی پوست',
      description: 'پاکسازی عمیق، آبرسانی و ماسک تخصصی متناسب با پوست.',
      category: 'پوست',
      price: 1_250_000,
      duration: 60,
      buffer: 15,
      icon: 'sparkles',
      color: 'emerald',
    },
    {
      title: 'میکاپ عروس',
      description: 'میکاپ ماندگار عروس همراه با شنیون و مشاوره ظاهری.',
      category: 'آرایش',
      price: 4_500_000,
      duration: 180,
      buffer: 30,
      icon: 'heart',
      color: 'violet',
    },
    {
      title: 'اصلاح و طراحی ابرو',
      description: 'اصلاح دقیق، رنگ و طراحی ابرو متناسب با چهره.',
      category: 'ابرو و مژه',
      price: 280_000,
      duration: 20,
      buffer: 10,
      icon: 'eye',
      color: 'amber',
    },
  ];

  const services: Service[] = serviceSeeds.map((seed) => ({
    id: newId(),
    title: seed.title,
    description: seed.description,
    categoryId: cat(seed.category),
    price: seed.price,
    durationMinutes: seed.duration,
    bufferMinutes: seed.buffer,
    icon: seed.icon,
    color: seed.color,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
  const serviceByTitle = (title: string) => services.find((item) => item.title === title)!;

  const breakItem = (weekday: Weekday, start: string, end: string, label: string): StaffBreak => ({
    id: newId(),
    weekday,
    start,
    end,
    label,
  });

  const staffSeeds = [
    {
      name: 'نرگس احمدی',
      title: 'مدیر سالن و متخصص مو',
      bio: 'بیش از ۱۲ سال تجربه در کوتاهی، رنگ و میکاپ عروس. عاشق خلق ظاهرهای طبیعی و ماندگار.',
      services: ['کوتاهی و براشینگ مو', 'رنگ و مش', 'میکاپ عروس', 'اصلاح و طراحی ابرو'],
      hours: scheduleFrom({
        0: [HOURS('10:00', '19:00')],
        1: [HOURS('10:00', '19:00')],
        2: [HOURS('10:00', '19:00')],
        3: [HOURS('10:00', '19:00')],
        4: [HOURS('10:00', '19:00')],
        5: [HOURS('10:00', '16:00')],
      }),
      breaks: [breakItem(0, '13:30', '14:00', 'استراحت'), breakItem(2, '13:30', '14:00', 'استراحت')],
    },
    {
      name: 'سارا محمدی',
      title: 'متخصص رنگ و کراتین',
      bio: 'متخصص رنگ‌های خلاقانه، بالیاژ و ترمیم مو. مشاوره رنگ قبل از هر نوبت رایگان است.',
      services: ['رنگ و مش', 'کراتین و احیای مو', 'کوتاهی و براشینگ مو'],
      hours: scheduleFrom({
        0: [HOURS('09:30', '18:00')],
        2: [HOURS('09:30', '18:00')],
        4: [HOURS('09:30', '18:00')],
        5: [HOURS('10:00', '15:00')],
      }),
      breaks: [breakItem(0, '12:30', '13:00', 'ناهار'), breakItem(4, '12:30', '13:00', 'ناهار')],
    },
    {
      name: 'مریم رضایی',
      title: 'متخصص ناخن',
      bio: 'طراحی ناخن، مانیکور و پدیکور با رعایت کامل بهداشت و متریال باکیفیت.',
      services: ['مانیکور', 'پدیکور'],
      hours: scheduleFrom({
        1: [HOURS('10:00', '18:00')],
        2: [HOURS('10:00', '18:00')],
        3: [HOURS('10:00', '18:00')],
        5: [HOURS('10:00', '18:00')],
      }),
      breaks: [breakItem(1, '14:00', '14:30', 'استراحت')],
    },
    {
      name: 'الهام شریفی',
      title: 'متخصص پوست و ابرو',
      bio: 'کارشناس پوست و متخصص فیشیال، پاکسازی و طراحی ابرو با نگاه به ویژگی‌های هر پوست.',
      services: ['فیشیال و پاکسازی پوست', 'اصلاح و طراحی ابرو'],
      hours: scheduleFrom({
        0: [HOURS('11:00', '19:00')],
        3: [HOURS('11:00', '19:00')],
        5: [HOURS('11:00', '17:00')],
      }),
      breaks: [breakItem(3, '15:00', '15:30', 'استراحت')],
    },
  ];

  const staff: Staff[] = staffSeeds.map((seed) => ({
    id: newId(),
    fullName: seed.name,
    title: seed.title,
    bio: seed.bio,
    serviceIds: seed.services.map((title) => serviceByTitle(title).id),
    workingHours: seed.hours,
    breaks: seed.breaks,
    daysOff: [],
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  const customerNames = [
    'زهرا کریمی',
    'مریم رضایی',
    'نگین موسوی',
    'الهام شریفی',
    'سحر احمدی',
    'پریسا نادری',
    'یاسمن قاسمی',
    'رها کاظمی',
    'مهسا اکبری',
    'آیدا صادقی',
    'نیلوفر رحیمی',
    'شیدا مرادی',
  ];
  const customers: Customer[] = customerNames.map((fullName, index) => ({
    id: newId(),
    fullName,
    mobile: `0912${String(index + 1).padStart(7, '0')}`,
    email: index % 3 === 0 ? `demo${index + 1}@example.com` : undefined,
    notes: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  const users: User[] = [
    {
      id: newId(),
      fullName: 'مدیر سالن',
      username: 'admin',
      role: 'admin',
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: newId(),
      fullName: staff[0].fullName,
      username: 'narges',
      role: 'staff',
      isActive: true,
      staffId: staff[0].id,
      createdAt: nowIso,
    },
    {
      id: newId(),
      fullName: staff[1].fullName,
      username: 'sara',
      role: 'staff',
      isActive: true,
      staffId: staff[1].id,
      createdAt: nowIso,
    },
    ...customers.slice(0, 3).map((customer, index) => ({
      id: newId(),
      fullName: customer.fullName,
      username: `customer${index + 1}`,
      role: 'customer' as const,
      isActive: true,
      customerId: customer.id,
      createdAt: nowIso,
    })),
  ];

  const settings: BusinessSettings = {
    businessName: 'سالن زیبایی نیلا',
    tagline: 'زیبایی، در زمان شما',
    description:
      'نیلا یک سالن زیبایی مدرن در تهران است که با تیمی از متخصصان باتجربه، خدمات مو، ناخن، پوست و آرایش را با کیفیت و آرامش ارائه می‌دهد.',
    address: 'تهران، سعادت‌آباد، خیابان علامه شمالی، پلاک ۱۲، طبقه دوم',
    phone: '021-12345678',
    establishedYear: 1396,
    workingHours: scheduleFrom({
      0: [HOURS('09:00', '19:00')],
      1: [HOURS('09:00', '19:00')],
      2: [HOURS('09:00', '19:00')],
      3: [HOURS('09:00', '19:00')],
      4: [HOURS('09:00', '19:00')],
      5: [HOURS('09:00', '17:00')],
      6: [],
    }),
    holidays: [
      { date: addDaysKey(today, 7), title: 'تعطیلی نمونه سالن' },
      { date: addDaysKey(today, -5), title: 'تعطیلی گذشته' },
    ],
    cancellationPolicy: {
      minHoursBefore: 12,
      minHoursBeforeReschedule: 12,
      allowCustomerCancel: true,
    },
    bufferMinutes: 10,
    slotStepMinutes: 15,
    minLeadTimeMinutes: 30,
    autoConfirmCustomerBookings: false,
    currency: 'IRT',
    dateDisplay: 'jalali',
    weekStart: 6,
    faq: [
      {
        id: newId(),
        question: 'چطور نوبت رزرو کنم؟',
        answer:
          'از صفحه خدمات یا دکمه «رزرو نوبت» شروع کنید؛ خدمت، متخصص، تاریخ و ساعت را انتخاب کنید و اطلاعات خود را وارد کنید. تأیید نهایی بلافاصله صادر می‌شود.',
      },
      {
        id: newId(),
        question: 'آیا می‌توانم نوبتم را لغو کنم؟',
        answer:
          'بله، تا ۱۲ ساعت قبل از زمان نوبت می‌توانید از داشبورد خود نوبت را لغو کنید. پس از این بازه، لطفاً با سالن تماس بگیرید.',
      },
      {
        id: newId(),
        question: 'اگر متخصص مورد نظرم آزاد نباشد چه می‌شود؟',
        answer:
          'می‌توانید گزینه «هر متخصص آزاد» را انتخاب کنید تا اولین متخصص آزاد برای همان خدمت به شما اختصاص یابد.',
      },
      {
        id: newId(),
        question: 'پرداخت هزینه چگونه است؟',
        answer:
          'این نسخه نمایشی است و پرداخت آنلاین ندارد؛ هزینه خدمات در محل سالن پرداخت می‌شود.',
      },
      {
        id: newId(),
        question: 'اطلاعات من کجا ذخیره می‌شود؟',
        answer:
          'تمام داده‌ها فقط در همین مرورگر و روی همین دستگاه ذخیره می‌شوند. این نسخه نمایشی به سرور متصل نیست.',
      },
    ],
    terms:
      'لطفاً ۱۰ دقیقه قبل از زمان نوبت حضور داشته باشید. در صورت تأخیر بیش از ۱۵ دقیقه، نوبت ممکن است لغو شود.',
  };

  const base: Database = {
    schemaVersion: 1,
    users,
    customers,
    categories,
    services,
    staff,
    appointments: [],
    settings,
    meta: {
      demoSeededAt: nowIso,
      appointmentSequence: 0,
      lastBackupAt: undefined,
    },
  };

  const appointments: Appointment[] = [];
  let sequence = 0;

  const createSeedAppointment = (dateKey: string): Appointment | null => {
    const isPast = dateKey < today;
    const fakeNow = isPast
      ? new Date(new Date(`${dateKey}T00:00:00+03:30`).getTime() - 60 * 86_400_000)
      : now;
    const member = pick(random, staff);
    const eligibleServices = services.filter((service) => member.serviceIds.includes(service.id));
    if (!eligibleServices.length) return null;
    const service = pick(random, eligibleServices);
    const slots = getDaySlots(dateKey, service, [member], {
      settings,
      staff,
      appointments,
      now: fakeNow,
    });
    if (!slots.length) return null;
    const slot = pick(random, slots);
    const jy = keyToJalali(dateKey).jy;
    sequence += 1;
    const startAt = instantFrom(dateKey, slot.start);
    const endAt = instantFrom(dateKey, slot.end);
    return {
      id: newId(),
      code: `NB-${jy}-${String(sequence).padStart(4, '0')}`,
      customerId: pick(random, customers).id,
      staffId: member.id,
      serviceId: service.id,
      startAt: toISO(startAt),
      endAt: toISO(endAt),
      serviceNameSnapshot: service.title,
      priceSnapshot: service.price,
      durationSnapshot: service.durationMinutes,
      bufferSnapshot: service.bufferMinutes ?? settings.bufferMinutes,
      status: 'confirmed',
      source: 'customer',
      createdAt: toISO(new Date(startAt.getTime() - 2 * 86_400_000)),
      updatedAt: nowIso,
      history: [
        {
          id: newId(),
          type: 'created',
          at: toISO(new Date(startAt.getTime() - 2 * 86_400_000)),
          toStatus: 'confirmed',
        },
      ],
    };
  };

  for (let offset = -14; offset <= 14; offset += 1) {
    const dateKey = addDaysKey(today, offset);
    const perDay = offset % 3 === 0 ? 2 : 1;
    for (let index = 0; index < perDay; index += 1) {
      const appointment = createSeedAppointment(dateKey);
      if (appointment) appointments.push(appointment);
    }
  }

  // Guarantee enough demo history even if random choices collide with closed days.
  let extraOffset = 15;
  while (appointments.length < 18 && extraOffset < 40) {
    const appointment = createSeedAppointment(addDaysKey(today, extraOffset));
    if (appointment) appointments.push(appointment);
    extraOffset += 1;
  }

  const finalAppointments = appointments.map((appointment) => {
    const dateKey = dateKeyFromInstant(appointment.startAt);
    const isPast = dateKey < today;
    let status: AppointmentStatus;
    if (isPast) {
      const roll = random();
      status = roll < 0.68 ? 'completed' : roll < 0.86 ? 'cancelled' : 'no_show';
    } else {
      const roll = random();
      status = roll < 0.48 ? 'confirmed' : roll < 0.84 ? 'pending' : 'cancelled';
    }
    return {
      ...appointment,
      status,
      cancelledAt: status === 'cancelled' ? toISO(new Date(Date.now() - 86_400_000)) : undefined,
      cancellationReason: status === 'cancelled' ? 'لغو توسط مشتری' : undefined,
    };
  });

  return {
    ...base,
    appointments: finalAppointments,
    meta: {
      ...base.meta,
      appointmentSequence: sequence,
    },
  };
}
