import type { Appointment, AppointmentStatus, Database } from '@/types';
import { addDaysKey, dateKeyFromInstant, todayKey } from '@/utils/time';
import {
  currentJalaliMonth,
  formatJalaliDayMonth,
  formatJalaliMonthTitle,
  keyToJalali,
  shiftJalaliMonth,
} from '@/utils/jalali';
import { STATUS_META } from '@/constants';

export interface DashboardStats {
  totalAppointments: number;
  todayCount: number;
  pendingCount: number;
  confirmedCount: number;
  cancelledCount: number;
  completedCount: number;
  monthRevenue: number;
  totalCustomers: number;
  cancellationRate: number;
  last14: { key: string; label: string; count: number }[];
  statusDistribution: { status: AppointmentStatus; label: string; value: number; color: string }[];
  revenueByMonth: { label: string; value: number }[];
  topServices: { name: string; count: number; revenue: number }[];
  todayList: Appointment[];
  recent: Appointment[];
  staffToday: { staffId: string; name: string; count: number }[];
}

const REVENUE_STATUSES: AppointmentStatus[] = ['confirmed', 'completed'];

export function getDashboardStats(db: Database, now: Date = new Date()): DashboardStats {
  const today = todayKey(now);
  const month = currentJalaliMonth(now);
  const appointments = db.appointments;

  const todayAppointments = appointments.filter(
    (appointment) =>
      dateKeyFromInstant(appointment.startAt) === today &&
      appointment.status !== 'cancelled',
  );

  const monthAppointments = appointments.filter((appointment) => {
    const j = keyToJalali(dateKeyFromInstant(appointment.startAt));
    return j.jy === month.jy && j.jm === month.jm;
  });

  const monthRevenue = monthAppointments
    .filter((appointment) => REVENUE_STATUSES.includes(appointment.status))
    .reduce((sum, appointment) => sum + appointment.priceSnapshot, 0);

  const last30 = appointments.filter(
    (appointment) =>
      dateKeyFromInstant(appointment.startAt) >= addDaysKey(today, -29) &&
      dateKeyFromInstant(appointment.startAt) <= today,
  );
  const cancelledLast30 = last30.filter(
    (appointment) => appointment.status === 'cancelled',
  ).length;

  const last14 = Array.from({ length: 14 }, (_, index) => {
    const key = addDaysKey(today, index - 13);
    return {
      key,
      label: formatJalaliDayMonth(key),
      count: appointments.filter(
        (appointment) =>
          dateKeyFromInstant(appointment.startAt) === key &&
          appointment.status !== 'cancelled',
      ).length,
    };
  });

  const statusDistribution = (
    ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as AppointmentStatus[]
  ).map((status) => ({
    status,
    label: STATUS_META[status].label,
    value: last30.filter((appointment) => appointment.status === status).length,
    color: STATUS_META[status].chart,
  }));

  const revenueByMonth = Array.from({ length: 6 }, (_, index) => {
    const target = shiftJalaliMonth(month.jy, month.jm, index - 5);
    const value = appointments
      .filter((appointment) => {
        const j = keyToJalali(dateKeyFromInstant(appointment.startAt));
        return (
          j.jy === target.jy &&
          j.jm === target.jm &&
          REVENUE_STATUSES.includes(appointment.status)
        );
      })
      .reduce((sum, appointment) => sum + appointment.priceSnapshot, 0);
    return { label: formatJalaliMonthTitle(target.jy, target.jm), value };
  });

  const serviceMap = new Map<string, { count: number; revenue: number }>();
  for (const appointment of appointments) {
    if (appointment.status === 'cancelled') continue;
    const current = serviceMap.get(appointment.serviceNameSnapshot) ?? {
      count: 0,
      revenue: 0,
    };
    current.count += 1;
    current.revenue += appointment.priceSnapshot;
    serviceMap.set(appointment.serviceNameSnapshot, current);
  }
  const topServices = [...serviceMap.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const staffToday = db.staff
    .filter((member) => member.isActive)
    .map((member) => ({
      staffId: member.id,
      name: member.fullName,
      count: todayAppointments.filter(
        (appointment) =>
          appointment.staffId === member.id && appointment.status !== 'cancelled',
      ).length,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    totalAppointments: appointments.length,
    todayCount: todayAppointments.length,
    pendingCount: appointments.filter((appointment) => appointment.status === 'pending').length,
    confirmedCount: appointments.filter((appointment) => appointment.status === 'confirmed')
      .length,
    cancelledCount: monthAppointments.filter(
      (appointment) => appointment.status === 'cancelled',
    ).length,
    completedCount: appointments.filter((appointment) => appointment.status === 'completed')
      .length,
    monthRevenue,
    totalCustomers: db.customers.length,
    cancellationRate: last30.length ? (cancelledLast30 / last30.length) * 100 : 0,
    last14,
    statusDistribution,
    revenueByMonth,
    topServices,
    todayList: todayAppointments.sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    ),
    recent: [...appointments]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6),
    staffToday,
  };
}
