import { Check, Palette } from 'lucide-react';
import type { AppTheme } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface ThemesSectionProps {
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
  onNotify: (message: string, tone?: 'lime' | 'neutral' | 'coral') => void;
}

interface ThemePresetMeta {
  id: AppTheme;
  name: string;
  tagline: string;
  swatches: [string, string, string];
  badgeColor: string;
}

const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'default',
    name: 'Midnight Lime',
    tagline: 'Editorial obsidian canvas with electric lime accents',
    swatches: ['#0B0B10', '#C6FF3D', '#EDE8DF'],
    badgeColor: '#C6FF3D',
  },
  {
    id: 'spiderman',
    name: 'Spider-Man',
    tagline: 'Deep suit navy, crimson red & webbed highlights',
    swatches: ['#070A14', '#EF4444', '#2563EB'],
    badgeColor: '#EF4444',
  },
];

function SpiderMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="10" r="2.1" fill="currentColor" />
      <ellipse cx="12" cy="14.6" rx="2.7" ry="3.4" fill="currentColor" />
      <path
        d="M9.5 10.5L5.2 6.8M9.3 12.2L4.2 11.4M9.5 14L4.6 16.8M10.4 15.8L7.2 20.2M14.5 10.5L18.8 6.8M14.7 12.2L19.8 11.4M14.5 14L19.4 16.8M13.6 15.8L16.8 20.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ThemesSection({ theme, onSelectTheme, onNotify }: ThemesSectionProps) {
  const handleSelect = (preset: ThemePresetMeta) => {
    if (theme === preset.id) return;
    onSelectTheme(preset.id);
    onNotify(`Switched to ${preset.name} theme`, preset.id === 'spiderman' ? 'coral' : 'lime');
  };

  return (
    <GlassCard className="p-5 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5">
        <Palette className="w-5 h-5 text-[var(--accent)]" />
        <h2 className="font-sans text-xl font-semibold tracking-tight text-[#EDE8DF]">Themes</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {THEME_PRESETS.map((preset) => {
          const active = theme === preset.id;
          const isSpidey = preset.id === 'spiderman';

          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelect(preset)}
              aria-pressed={active}
              className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                active
                  ? isSpidey
                    ? 'border-[#EF4444] bg-[#160B14]/90 ring-2 ring-[#EF4444]/40 shadow-[0_0_28px_rgba(239,68,68,0.24)]'
                    : 'border-[#C6FF3D] bg-[#141A10]/90 ring-2 ring-[#C6FF3D]/35 shadow-[0_0_28px_rgba(198,255,61,0.18)]'
                  : 'border-[#EDE8DF]/10 bg-[#0B0B10]/70 hover:border-[#EDE8DF]/25'
              }`}
            >
              {/* Subtle corner emblem for Spider-Man */}
              {isSpidey && (
                <SpiderMark className="absolute -right-2 -bottom-2 w-20 h-20 text-[#EF4444]/10 group-hover:text-[#EF4444]/18 transition-colors pointer-events-none" />
              )}

              <div className="relative flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {isSpidey && <SpiderMark className="w-4 h-4 text-[#EF4444]" />}
                    <span className="font-sans text-base font-semibold text-[#EDE8DF]">
                      {preset.name}
                    </span>
                  </div>
                  <p className="text-xs text-[#8E92A4] leading-relaxed">{preset.tagline}</p>
                </div>

                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                    active
                      ? isSpidey
                        ? 'bg-[#EF4444] border-[#EF4444] text-white'
                        : 'bg-[#C6FF3D] border-[#C6FF3D] text-[#0B0B10]'
                      : 'border-[#EDE8DF]/15 bg-transparent text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
              </div>

              {/* Palette swatches */}
              <div className="relative flex items-center gap-2 mt-4 pt-3 border-t border-[#EDE8DF]/8">
                {preset.swatches.map((hex) => (
                  <span
                    key={hex}
                    className="w-5 h-5 rounded-full border border-[#EDE8DF]/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <span className="ml-auto text-[11px] font-medium text-[#8E92A4]">
                  {active ? 'Active' : 'Apply'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </GlassCard>
  );
}
