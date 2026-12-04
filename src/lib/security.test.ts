import { describe, expect, it } from 'vitest';
import authScreenRaw from '../components/auth/AuthScreen.tsx?raw';
import profileMenuRaw from '../components/layout/ProfileMenu.tsx?raw';
import appFileRaw from '../App.tsx?raw';
import migrationSql003Raw from '../../supabase/migrations/003_private_superuser.sql?raw';
import headersRaw from '../../public/_headers?raw';
import statusJsonRaw from '../../public/system-status.json?raw';
import { generateExpenseReportHtml } from './pdfExport';
import {
  escapeCsvCell,
  isSafeAvatarSrc,
  sanitizeAvatarFile,
  sanitizeHexColor,
  sanitizeNote,
  validateAmountPaise,
  validateDateString,
  validateHexColor,
  validateShortText,
} from './validation';

describe('Financial & input validation security guards', () => {
  it('rejects zero, negative, non-finite, and oversized amounts', () => {
    expect(() => validateAmountPaise(0)).toThrow();
    expect(() => validateAmountPaise(-500)).toThrow();
    expect(() => validateAmountPaise(Number.NaN)).toThrow();
    expect(() => validateAmountPaise(Number.POSITIVE_INFINITY)).toThrow();
    expect(() => validateAmountPaise(200_000_000_000)).toThrow();
    expect(validateAmountPaise(25050)).toBe(25050);
  });

  it('rejects impossible calendar dates and out-of-range years', () => {
    expect(() => validateDateString('2026-02-30')).toThrow();
    expect(() => validateDateString('1998-05-01')).toThrow();
    expect(() => validateDateString('2026/12/01')).toThrow();
    expect(validateDateString('2026-12-04')).toBe('2026-12-04');
  });

  it('rejects oversized notes and empty/overlong labels', () => {
    expect(sanitizeNote('   ')).toBeUndefined();
    expect(() => sanitizeNote('x'.repeat(281))).toThrow();
    expect(sanitizeNote('Coffee')).toBe('Coffee');
    expect(() => validateShortText('   ', 'Category')).toThrow();
    expect(() => validateShortText('a'.repeat(49), 'Category')).toThrow();
  });

  it('rejects CSS injection strings in hex colors', () => {
    const attack = 'red; background-image: url(https://evil.test/steal)';
    expect(() => validateHexColor(attack)).toThrow();
    expect(sanitizeHexColor(attack)).toBe('#94A3B8');
    expect(sanitizeHexColor('#EF4444')).toBe('#EF4444');
  });
});

describe('Avatar & XSS sanitization', () => {
  it('blocks SVG data URLs and javascript URIs while allowing safe raster & Google avatars', () => {
    expect(isSafeAvatarSrc('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+')).toBe(false);
    expect(isSafeAvatarSrc('javascript:alert(1)')).toBe(false);
    expect(isSafeAvatarSrc('https://evil.example.com/a.png')).toBe(false);
    expect(isSafeAvatarSrc('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeAvatarSrc('https://lh3.googleusercontent.com/a/avatar123')).toBe(true);
  });

  it('rejects SVG files in sanitizeAvatarFile', async () => {
    const svgFile = new File(['<svg onload="alert(1)"></svg>'], 'evil.svg', {
      type: 'image/svg+xml',
    });
    await expect(sanitizeAvatarFile(svgFile)).rejects.toThrow();
  });
});

describe('PDF statement HTML escaping & CSS neutralization', () => {
  it('escapes HTML tags in notes/profile and strips non-hex group colors', () => {
    const html = generateExpenseReportHtml({
      entries: [
        {
          id: 'e1',
          date: '2026-12-04',
          amountPaise: 50000,
          categoryId: 'c1',
          note: '<script>alert("xss")</script>',
          createdAt: 1,
        },
      ],
      categories: [
        {
          id: 'c1',
          name: '<img src=x onerror=alert(1)>',
          icon: 'coffee',
          lumpy: false,
          groupId: 'g1',
          archived: false,
        },
      ],
      groups: [
        {
          id: 'g1',
          name: 'Food',
          color: 'red;background-image:url(https://attacker.test/leak)',
        },
      ],
      profile: {
        id: 'local-user',
        name: '<svg onload=alert(1)>',
        email: 'user@example.com',
        demoEnabled: false,
      },
      periodLabel: 'December 2026',
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<svg onload');
    expect(html).not.toContain('attacker.test');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('background:#94A3B8');
  });
});

describe('CSV formula injection neutralization', () => {
  it('prefixes spreadsheet formula starters cleanly', () => {
    expect(escapeCsvCell('=HYPERLINK("http://evil.test","click")')).toBe(
      '"\'=HYPERLINK(""http://evil.test"",""click"")"'
    );
    expect(escapeCsvCell('+1+2')).toBe("'+1+2");
    expect(escapeCsvCell('-cmd|calc')).toBe("'-cmd|calc");
    expect(escapeCsvCell('@SUM(1,2)')).toBe('"\'@SUM(1,2)"');
    expect(escapeCsvCell('Coffee, Tea')).toBe('"Coffee, Tea"');
    expect(escapeCsvCell('Plain note')).toBe('Plain note');
  });
});

describe('Deployment & privacy invariants in client codebase', () => {
  it('never leaks service role keys or unapproved signup flows in public UI', () => {
    expect(authScreenRaw).not.toMatch(/auth\.signUp\s*\(/);
    expect(authScreenRaw).toContain('Google is the supported public registration method.');
    expect(profileMenuRaw).toContain('aria-label="Edit display name"');
    expect(profileMenuRaw).toContain('handleInstantSignOut');
    expect(profileMenuRaw).toContain('id="profile-avatar-upload"');
    expect(profileMenuRaw).not.toContain('Save name');
    expect(profileMenuRaw).not.toContain('id="profile-email"');
    expect(profileMenuRaw).not.toContain('type="email"');
    expect(migrationSql003Raw).toContain('singleton boolean primary key default true check (singleton = true)');
    for (const content of [authScreenRaw, profileMenuRaw, appFileRaw]) {
      expect(content.toLowerCase()).not.toContain('service_role');
      expect(content.toLowerCase()).not.toContain('superuser');
      expect(content.toLowerCase()).not.toContain('administrator');
    }
  });

  it('ships valid Cloudflare security headers and default non-maintenance status', () => {
    const statusJson = JSON.parse(statusJsonRaw) as { maintenance: boolean; message: string };

    expect(headersRaw).toContain('X-Frame-Options: DENY');
    expect(headersRaw).toContain('X-Content-Type-Options: nosniff');
    expect(headersRaw).toContain('Content-Security-Policy:');
    expect(headersRaw).toContain('Cache-Control: no-cache, no-store, must-revalidate');
    expect(statusJson.maintenance).toBe(false);
  });
});
