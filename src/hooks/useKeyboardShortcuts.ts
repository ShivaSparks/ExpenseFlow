import { useEffect } from 'react';

export type AppPage = 'dashboard' | 'analytics' | 'manage';

interface UseKeyboardShortcutsOptions {
  onNavigate: (page: AppPage) => void;
  onOpenQuickAdd: () => void;
  onFocusSearch: () => void;
  onEscape: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export function useKeyboardShortcuts({
  onNavigate,
  onOpenQuickAdd,
  onFocusSearch,
  onEscape,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onEscape();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === 'n') {
        e.preventDefault();
        onOpenQuickAdd();
      } else if (key === '1') {
        e.preventDefault();
        onNavigate('dashboard');
      } else if (key === '2') {
        e.preventDefault();
        onNavigate('analytics');
      } else if (key === '3') {
        e.preventDefault();
        onNavigate('manage');
      } else if (e.key === '/') {
        e.preventDefault();
        onFocusSearch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNavigate, onOpenQuickAdd, onFocusSearch, onEscape]);
}
