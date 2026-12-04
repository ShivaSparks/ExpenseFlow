import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="glass-card rounded-3xl p-8 sm:p-12 text-center flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)]">
        {icon ?? <Sparkles className="w-5 h-5" />}
      </div>
      <div className="max-w-md space-y-1.5">
        <h3 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">{title}</h3>
        <p className="text-sm text-[#8E92A4] leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
