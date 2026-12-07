/** "18:30" → "6:30 pm" */
export function time12(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const [h, m] = value.split(':').map(Number);
  const suffix = h < 12 ? 'am' : 'pm';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** ₹120, ₹1,250, ₹99.50 (Indian digit grouping). */
export function rupees(value: number | null | undefined): string {
  if (value == null) {
    return '';
  }
  const [whole, paise] = Math.abs(value).toFixed(2).split('.');
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? `${rest},${last3}` : last3;
  return `${value < 0 ? '-' : ''}₹${grouped}${paise === '00' ? '' : `.${paise}`}`;
}

const IST_OFFSET_MS = 330 * 60_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The wall clock in India for a UTC instant (India has no daylight saving). */
function india(iso: string): Date {
  return new Date(Date.parse(iso) + IST_OFFSET_MS);
}

/** "8:05 pm" in Indian time. */
export function istTime(iso: string): string {
  const d = india(iso);
  return time12(`${d.getUTCHours()}:${d.getUTCMinutes()}`);
}

/** "17 Nov, 8:05 pm" in Indian time. */
export function istDateTime(iso: string): string {
  const d = india(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${istTime(iso)}`;
}

/** "Mon 17 Nov, 8:05 pm" in Indian time. */
export function istDayDateTime(iso: string): string {
  return `${DAYS[india(iso).getUTCDay()]} ${istDateTime(iso)}`;
}

/** The hour of the day in India, for greetings. */
export function indiaHour(now = Date.now()): number {
  return new Date(now + IST_OFFSET_MS).getUTCHours();
}

export function greeting(hour: number): string {
  return hour < 5
    ? 'Good evening'
    : hour < 12
      ? 'Good morning'
      : hour < 17
        ? 'Good afternoon'
        : 'Good evening';
}

/** "+91 98200 00001" from "+919820000001". */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/^\+91/, '');
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
}
