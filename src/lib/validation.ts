export const MAX_ENTRY_AMOUNT_PAISE = 100_000_000_000; // ₹100 Cr hard invariant
export const MAX_NOTE_LENGTH = 280;
export const MAX_NAME_LENGTH = 48;
export const MAX_IMPORT_ENTRIES = 5_000;
export const ALLOWED_AVATAR_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const SAFE_GOOGLE_AVATAR_RE = /^https:\/\/lh3\.googleusercontent\.com\/.+$/;

export function validateAmountPaise(raw: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error('Amount must be a finite number.');
  }
  const rounded = Math.round(raw);
  if (rounded <= 0 || rounded > MAX_ENTRY_AMOUNT_PAISE) {
    throw new Error('Amount must be between ₹0.01 and ₹100,00,00,000.');
  }
  return rounded;
}

export function validateDateString(dateStr: string): string {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr)) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD.');
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 2000 || y > 2100) {
    throw new Error('Date year out of supported range (2000–2100).');
  }
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    throw new Error('Invalid calendar date.');
  }
  return dateStr;
}

export function validateMonthKey(monthKey: string): string {
  if (typeof monthKey !== 'string' || !MONTH_KEY_RE.test(monthKey)) {
    throw new Error('Invalid month key. Expected YYYY-MM.');
  }
  return monthKey;
}

export function sanitizeHexColor(raw: string | undefined, fallback = '#94A3B8'): string {
  if (typeof raw === 'string' && HEX_COLOR_RE.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

export function validateHexColor(raw: string): string {
  if (typeof raw !== 'string' || !HEX_COLOR_RE.test(raw.trim())) {
    throw new Error('Color must be a 6-digit hex code like #C6FF3D.');
  }
  return raw.trim();
}

export function validateShortText(
  raw: string,
  fieldName: string,
  maxLen = MAX_NAME_LENGTH
): string {
  if (typeof raw !== 'string') {
    throw new Error(`${fieldName} must be text.`);
  }
  const clean = raw.trim();
  if (clean.length === 0 || clean.length > maxLen) {
    throw new Error(`${fieldName} must be between 1 and ${maxLen} characters.`);
  }
  return clean;
}

export function sanitizeNote(raw: string | undefined): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') {
    throw new Error('Note must be text.');
  }
  const clean = raw.trim();
  if (clean.length === 0) return undefined;
  if (clean.length > MAX_NOTE_LENGTH) {
    throw new Error(`Note cannot exceed ${MAX_NOTE_LENGTH} characters.`);
  }
  return clean;
}

export function isSafeAvatarSrc(src: string | undefined | null): src is string {
  if (typeof src !== 'string' || src.length === 0 || src.length > 65536) return false;
  return SAFE_DATA_IMAGE_RE.test(src) || SAFE_GOOGLE_AVATAR_RE.test(src);
}

/**
 * Accepts only raster images (PNG, JPEG, WebP), explicitly rejects SVG/XML,
 * and re-encodes through an offscreen canvas to strip any embedded scripts or metadata.
 */
export async function sanitizeAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_AVATAR_MIME.has(file.type)) {
    throw new Error('Only PNG, JPEG, or WebP images are supported.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Choose an image under 2 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid or corrupted image file.'));
      el.src = bitmapUrl;
    });

    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/webp', 0.85);
    const fallbackUrl = dataUrl.startsWith('data:image/webp')
      ? dataUrl
      : canvas.toDataURL('image/png');
    if (!SAFE_DATA_IMAGE_RE.test(fallbackUrl)) {
      throw new Error('Failed to encode sanitized avatar.');
    }
    return fallbackUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

/**
 * Escapes CSV cells safely against delimiter breakage and Excel/Sheets formula injection.
 */
export function escapeCsvCell(raw: string): string {
  const value = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
