// Client-side checks are for quick feedback only; the API validates everything again.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Canadian postal codes never use D, F, I, O, Q or U, and W/Z are not a first letter.
const POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] \d[ABCEGHJ-NPRSTV-Z]\d$/;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export const validateName = (v: string) => (v.trim().length < 2 ? 'Enter your name.' : undefined);

export const validateEmail = (v: string) => {
  const t = v.trim();
  if (!t) return 'Enter your email.';
  return EMAIL_RE.test(t) ? undefined : 'Enter a valid email address.';
};

export const validateNewPassword = (v: string) => {
  if (v.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (v.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  return undefined;
};

/** Upper-cases, drops anything but letters and digits, and inserts the space: "l3r0g5" -> "L3R 0G5". */
export function formatPostalCode(raw: string): string {
  const s = raw.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6);
  return s.length > 3 ? `${s.slice(0, 3)} ${s.slice(3)}` : s;
}

export const isValidPostalCode = (formatted: string) => POSTAL_RE.test(formatted);
