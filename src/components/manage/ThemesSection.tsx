import { Check, Palette } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppTheme } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';
import { CornerCobweb, SpiderManMaskBadge } from '../ui/SpiderMotifs';

interface ThemesSectionProps {
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme, origin?: { x: number; y: number }) => void;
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
    tagline: 'Pure obsidian surfaces, crimson glow & silk web transitions',
    swatches: ['#050507', '#E11D48', '#3B82F6'],
    badgeColor: '#E11D48',
  },
];

export function ThemesSection({ theme, onSelectTheme, onNotify }: ThemesSectionProps) {
  const handleSelect = (preset: ThemePresetMeta, event: React.MouseEvent<HTMLButtonElement>) => {
    if (theme === preset.id) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const hasPointerCoords = event.clientX !== 0 || event.clientY !== 0;
    const origin = hasPointerCoords
      ? { x: event.clientX, y: event.clientY }
      : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

    onSelectTheme(preset.id, origin);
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
            <motion.button
              key={preset.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={(e) => handleSelect(preset, e)}
              aria-pressed={active}
              className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                active
                  ? isSpidey
                    ? 'border-[#E11D48] bg-[#0D0A0E] ring-2 ring-[#E11D48]/40 shadow-[0_0_28px_rgba(225,29,72,0.26)]'
                    : 'border-[#C6FF3D] bg-[#141A10]/90 ring-2 ring-[#C6FF3D]/35 shadow-[0_0_28px_rgba(198,255,61,0.18)]'
                  : 'border-[#EDE8DF]/10 bg-[#0B0B10]/70 hover:border-[#EDE8DF]/25'
              }`}
            >
              {/* Subtle corner cobweb for Spider-Man card */}
              {isSpidey && (
                <CornerCobweb className="absolute right-0 top-0 w-24 h-24 text-white/15 group-hover:text-white/25 transition-colors pointer-events-none" />
              )}

              <div className="relative flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {isSpidey && <SpiderManMaskBadge className="w-5 h-5 shrink-0" />}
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
                        ? 'bg-[#E11D48] border-[#E11D48] text-white'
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
            </motion.button>
          );
        })}
      </div>
    </GlassCard>
  );
}
