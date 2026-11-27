import type { Appointment, Database } from '@/types';

export function getAppointmentCustomer(db: Database | null, appointment: Appointment) {
  return db?.customers.find((customer) => customer.id === appointment.customerId);
}

export function getAppointmentStaff(db: Database | null, appointment: Appointment) {
  return db?.staff.find((staff) => staff.id === appointment.staffId);
}

export function getAppointmentService(db: Database | null, appointment: Appointment) {
  return db?.services.find((service) => service.id === appointment.serviceId);
}
