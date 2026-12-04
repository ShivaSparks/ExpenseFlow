import type { AppTheme } from '../types/domain';

export function resolveDisplayColor(hex: string, theme: AppTheme = 'default'): string {
  if (theme === 'spiderman' && hex.trim().toUpperCase() === '#C6FF3D') {
    return '#3B82F6';
  }
  return hex;
}
