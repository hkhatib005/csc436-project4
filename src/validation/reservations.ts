import { HttpError } from '../middleware/errors.js';
import type { Database } from '../types/database.types.js';

type Insert = Database['public']['Tables']['reservations']['Insert'];
export type ReservationBody = Required<Pick<Insert,
  'student_name' | 'room_name' | 'start_time' | 'end_time' | 'status'>>;
export type Status = Database['public']['Enums']['reservation_status'];

export function validateId(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new HttpError(400, 'Invalid reservation UUID');
  }
  return value;
}

export function validateStatus(value: unknown): Status {
  if (value !== 'confirmed' && value !== 'cancelled') {
    throw new HttpError(400, 'Status must be confirmed or cancelled');
  }
  return value;
}

function validateDate(value: unknown, field: string): string {
  // Require an ISO timestamp with a timezone; reject JS date rollover (Feb 30).
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be an ISO timestamp with a timezone`);
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) throw new HttpError(400, `${field} must be an ISO timestamp with a timezone`);
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = match[7]!;
  const badOffset = offset !== 'Z' && (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(4)) > 59);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > daysInMonth ||
      Number(match[4]) > 23 || Number(match[5]) > 59 || Number(match[6]) > 59 ||
      badOffset || !Number.isFinite(Date.parse(value))) {
    throw new HttpError(400, `${field} is not a valid date`);
  }
  return new Date(value).toISOString();
}

export function validateReservation(body: unknown): ReservationBody {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Body must be a JSON object');
  }
  const input = body as Record<string, unknown>;
  const fields = ['student_name', 'room_name', 'start_time', 'end_time', 'status'];
  if (Object.keys(input).some(key => !fields.includes(key))) {
    throw new HttpError(400, 'Body contains unknown or read-only fields');
  }
  for (const field of fields) {
    if (input[field] === undefined || input[field] === null) throw new HttpError(400, `${field} is required`);
  }
  for (const field of ['student_name', 'room_name']) {
    if (typeof input[field] !== 'string' || !input[field].trim() || input[field].trim().length > 100) {
      throw new HttpError(400, `${field} must be text between 1 and 100 characters`);
    }
  }
  const start_time = validateDate(input.start_time, 'start_time');
  const end_time = validateDate(input.end_time, 'end_time');
  if (Date.parse(end_time) <= Date.parse(start_time)) {
    throw new HttpError(400, 'end_time must be after start_time');
  }
  return {
    student_name: (input.student_name as string).trim(),
    room_name: (input.room_name as string).trim(),
    start_time, end_time, status: validateStatus(input.status),
  };
}
