import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Check, KeyRound, LogOut, Pencil, Trash2 } from 'lucide-react';
import { authService, expenseRepository } from '../../data/repositoryClient';
import { updateAuthenticatedPassword } from '../../data/supabaseRepository';
import { isSupabaseConfigured } from '../../lib/supabase';
import { isSafeAvatarSrc, sanitizeAvatarFile } from '../../lib/validation';
import type { UserProfile } from '../../types/domain';

interface ProfileMenuProps {
  profile: UserProfile;
  onNotify: (message: string, tone?: 'lime' | 'neutral' | 'coral') => void;
  onSignedOut?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfileMenu({ profile, onNotify, onSignedOut }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameDraft(profile.name);
  }, [profile.name]);

  useEffect(() => {
    if (editingName) {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    }
  }, [editingName]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingName(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingName) {
          setEditingName(false);
          setNameDraft(profile.name);
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, editingName, profile.name]);

  const commitNameEdit = async () => {
    const cleanName = nameDraft.trim() || 'Student';
    setEditingName(false);
    if (cleanName === profile.name) return;
    try {
      await expenseRepository.updateProfile({ name: cleanName });
      onNotify(isSupabaseConfigured ? 'Name updated' : 'Name updated locally', 'lime');
    } catch (err: unknown) {
      setNameDraft(profile.name);
      onNotify(err instanceof Error ? err.message : 'Unable to save display name', 'coral');
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const cleanDataUrl = await sanitizeAvatarFile(file);
      await expenseRepository.updateProfile({ avatarDataUrl: cleanDataUrl });
      onNotify('Icon updated', 'lime');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Invalid image file', 'coral');
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      await expenseRepository.updateProfile({ avatarDataUrl: undefined });
      onNotify('Reverted to initials icon', 'neutral');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not remove icon', 'coral');
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    try {
      await updateAuthenticatedPassword(newPassword);
      setNewPassword('');
      setShowPasswordForm(false);
      onNotify('Password saved. You can now sign in with email + password or Google.', 'lime');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not update password.', 'coral');
    } finally {
      setPwBusy(false);
    }
  };

  const handleInstantSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const res = await authService.logout();
      setEditingName(false);
      setOpen(false);
      onSignedOut?.();
      onNotify(res.localOnly ? 'Signed out cleanly' : res.message, 'neutral');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Sign out failed. Please try again.', 'coral');
    } finally {
      setSigningOut(false);
    }
  };

  const initials = getInitials(profile.name);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open account menu"
        className="w-11 h-11 rounded-full flex items-center justify-center p-0.5 border border-[#EDE8DF]/15 hover:border-[var(--accent-border)] transition-colors cursor-pointer bg-[#14141F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        {isSafeAvatarSrc(profile.avatarDataUrl) ? (
          <img
            src={profile.avatarDataUrl}
            alt={profile.name}
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <span className="w-full h-full rounded-full bg-[#1C1C2B] text-[#EDE8DF] text-xs font-semibold tracking-wider flex items-center justify-center">
            {initials}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Account menu"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="absolute right-0 mt-2.5 w-[284px] max-w-[calc(100vw-2rem)] max-h-[82dvh] overflow-y-auto rounded-2xl bg-[#13141C]/95 backdrop-blur-2xl border border-[#EDE8DF]/16 p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.92)] z-50"
          >
            {/* Header Avatar + Minimal Inline Name Edit + Read-only Email */}
            <div className="flex items-center gap-3 pb-3 border-b border-[#EDE8DF]/10">
              <div className="relative w-11 h-11 rounded-full bg-[#1C1C2B] border border-[#EDE8DF]/15 flex items-center justify-center overflow-hidden shrink-0">
                {isSafeAvatarSrc(profile.avatarDataUrl) ? (
                  <img
                    src={profile.avatarDataUrl}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-semibold text-[var(--accent)]">{initials}</span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                {editingName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void commitNameEdit();
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      ref={nameInputRef}
                      id="profile-display-name"
                      name="displayName"
                      type="text"
                      maxLength={48}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onBlur={() => void commitNameEdit()}
                      aria-label="Edit display name"
                      className="w-full min-w-0 h-7 rounded-lg bg-[#0B0B10] border border-[var(--accent-border)] px-2 text-xs font-semibold text-[#EDE8DF] focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Confirm name"
                      className="w-7 h-7 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <p className="text-sm font-semibold text-[#EDE8DF] truncate">{profile.name}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(profile.name);
                        setEditingName(true);
                      }}
                      aria-label="Edit display name"
                      className="p-1 rounded-md text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <p className="text-xs text-[#8E92A4] truncate">{profile.email}</p>
              </div>
            </div>

            {/* Icon / Photo Edit */}
            <div className="flex items-center gap-2 py-2.5 border-b border-[#EDE8DF]/8">
              <input
                ref={fileInputRef}
                id="profile-avatar-upload"
                name="avatarUpload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(ev) => void handleAvatarUpload(ev)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EDE8DF]/6 hover:bg-[#EDE8DF]/12 text-xs font-medium text-[#EDE8DF] transition-colors cursor-pointer px-3"
              >
                <Camera className="w-3.5 h-3.5 text-[var(--accent)]" />
                {profile.avatarDataUrl ? 'Change icon' : 'Upload icon'}
              </button>
              {profile.avatarDataUrl && (
                <button
                  type="button"
                  onClick={() => void handleRemoveAvatar()}
                  aria-label="Remove profile icon"
                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl bg-[#FF5A5F]/10 hover:bg-[#FF5A5F]/20 text-[#FF5A5F] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Optional password setup for authenticated Google accounts */}
            {isSupabaseConfigured && (
              <div className="py-2 border-b border-[#EDE8DF]/8 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordForm((v) => !v)}
                  className="w-full min-h-[34px] rounded-xl flex items-center justify-between px-2.5 text-xs font-medium text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/6 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
                    {showPasswordForm ? 'Hide password setup' : 'Set login password'}
                  </span>
                </button>

                {showPasswordForm && (
                  <form
                    onSubmit={(ev) => void handleSetPassword(ev)}
                    className="rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 p-2.5 space-y-2"
                  >
                    <input
                      id="profile-new-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={10}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 10 chars)"
                      className="w-full min-h-[34px] rounded-lg bg-[#14141F] border border-[#EDE8DF]/12 px-2.5 text-xs text-[#EDE8DF] focus:outline-none focus:border-[var(--accent-border)]"
                    />
                    <button
                      type="submit"
                      disabled={pwBusy || newPassword.length < 10}
                      className="w-full min-h-[34px] rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] disabled:opacity-40 text-xs font-semibold transition-all cursor-pointer"
                    >
                      {pwBusy ? 'Saving...' : 'Save password'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Instant Sign out */}
            <div className="pt-2">
              <button
                type="button"
                role="menuitem"
                disabled={signingOut}
                onClick={() => void handleInstantSignOut()}
                className="w-full min-h-[38px] rounded-xl flex items-center justify-between px-2.5 text-xs font-medium text-[#EDE8DF] hover:bg-[#EF4444]/14 hover:text-[#FCA5A5] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <LogOut className="w-3.5 h-3.5 text-[#EF4444]" />
                  {signingOut ? 'Signing out...' : 'Sign out'}
                </span>
                <span className="font-mono-num text-[10px] text-[#5B5F71]">
                  {isSupabaseConfigured ? 'CLOUD' : 'LOCAL'}
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
