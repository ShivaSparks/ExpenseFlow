import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, RefreshCw, Shield, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { ProtectionState } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface SysOverview {
  registered_users: number;
  max_users: number;
  warn_threshold: number;
  invite_threshold: number;
  protection_state: ProtectionState;
  manual_registration_closed: boolean;
  manual_invite_only: boolean;
  maintenance_message: string;
  db_bytes: number;
  db_limit_bytes: number;
  total_entries: number;
  active_connections: number;
  events: {
    id: string;
    severity: string;
    event_type: string;
    details: string;
    created_at: string;
  }[];
  invites: {
    id: string;
    is_used: boolean;
    used_at: string | null;
    expires_at: string;
    created_at: string;
  }[];
}

interface SysUserRow {
  user_id: string;
  display_name: string;
  email: string;
  entry_count: number;
  created_at: string;
}

interface SysOpsPanelProps {
  onClose: () => void;
  onNotify: (msg: string, tone?: 'lime' | 'neutral' | 'coral') => void;
}

export default function SysOpsPanel({ onClose, onNotify }: SysOpsPanelProps) {
  const [overview, setOverview] = useState<SysOverview | null>(null);
  const [users, setUsers] = useState<SysUserRow[]>([]);
  const [maintDraft, setMaintDraft] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setBusy(true);
    try {
      const [{ data: ov, error: ovErr }, { data: us, error: usErr }] = await Promise.all([
        supabase.rpc('sys_get_overview'),
        supabase.rpc('sys_list_users'),
      ]);
      if (ovErr) throw new Error(ovErr.message);
      if (usErr) throw new Error(usErr.message);
      const parsed = ov as SysOverview;
      setOverview(parsed);
      setMaintDraft(parsed.maintenance_message || '');
      setUsers((us as SysUserRow[]) ?? []);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Unable to load system status.', 'coral');
    } finally {
      setBusy(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const applyPolicy = async (
    nextState: ProtectionState,
    closed: boolean,
    inviteOnly: boolean,
    message = maintDraft
  ) => {
    if (!supabase) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('sys_update_policy', {
        p_protection_state: nextState,
        p_manual_closed: closed,
        p_manual_invite_only: inviteOnly,
        p_maintenance_message: message,
      });
      if (error) throw new Error(error.message);
      setOverview(data as SysOverview);
      onNotify('Policy updated', 'lime');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Policy update failed', 'coral');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateInvite = async () => {
    if (!supabase) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('sys_generate_invite', { p_expires_hours: 72 });
      if (error) throw new Error(error.message);
      setGeneratedCode(String(data));
      await loadAll();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Invite creation failed', 'coral');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveUser = async (targetUserId: string, label: string) => {
    if (!supabase) return;
    setBusy(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account', {
        body: { targetUserId },
      });
      if (error) throw new Error(error.message);
      onNotify(`Removed ${label}`, 'neutral');
      await loadAll();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove user', 'coral');
    } finally {
      setBusy(false);
    }
  };

  const dbMb = overview ? (overview.db_bytes / (1024 * 1024)).toFixed(1) : '0.0';
  const dbLimitMb = overview ? Math.round(overview.db_limit_bytes / (1024 * 1024)) : 500;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <GlassCard className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="font-sans text-xl font-semibold text-[#EDE8DF]">System Control</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={busy}
              className="min-h-[36px] px-3 rounded-xl bg-[#14141F] border border-[#EDE8DF]/15 text-xs text-[#EDE8DF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="w-9 h-9 rounded-xl bg-[#14141F] text-[#8E92A4] hover:text-[#EDE8DF] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {overview && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#0B0B10]/75 border border-[#EDE8DF]/10 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-[#8E92A4]">Accounts</p>
                <p className="font-mono-num text-xl font-semibold text-[#EDE8DF] mt-1">
                  {overview.registered_users} / {overview.max_users}
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B0B10]/75 border border-[#EDE8DF]/10 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-[#8E92A4]">Database</p>
                <p className="font-mono-num text-xl font-semibold text-[#EDE8DF] mt-1">
                  {dbMb} / {dbLimitMb} MB
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B0B10]/75 border border-[#EDE8DF]/10 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-[#8E92A4]">Entries</p>
                <p className="font-mono-num text-xl font-semibold text-[#EDE8DF] mt-1">
                  {overview.total_entries}
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B0B10]/75 border border-[#EDE8DF]/10 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-[#8E92A4]">Connections</p>
                <p className="font-mono-num text-xl font-semibold text-[#EDE8DF] mt-1">
                  {overview.active_connections}
                </p>
              </div>
            </div>

            {/* Policy & Protection Controls */}
            <div className="rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/10 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8E92A4]">
                State & Registration Controls
              </p>
              <div className="flex flex-wrap gap-2">
                {(['NORMAL', 'WARNING', 'RESTRICTED', 'MAINTENANCE'] as ProtectionState[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyPolicy(
                        st,
                        overview.manual_registration_closed,
                        overview.manual_invite_only
                      )
                    }
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                      overview.protection_state === st
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                        : 'bg-[#14141F] text-[#8E92A4] border-[#EDE8DF]/12'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void applyPolicy(
                      overview.protection_state,
                      overview.manual_registration_closed,
                      !overview.manual_invite_only
                    )
                  }
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                    overview.manual_invite_only
                      ? 'bg-[#A78BFA]/20 text-[#A78BFA] border-[#A78BFA]'
                      : 'bg-[#14141F] text-[#8E92A4] border-[#EDE8DF]/12'
                  }`}
                >
                  Invite-Only: {overview.manual_invite_only ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void applyPolicy(
                      overview.protection_state,
                      !overview.manual_registration_closed,
                      overview.manual_invite_only
                    )
                  }
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                    overview.manual_registration_closed
                      ? 'bg-[#FF5A5F]/20 text-[#FF5A5F] border-[#FF5A5F]'
                      : 'bg-[#14141F] text-[#8E92A4] border-[#EDE8DF]/12'
                  }`}
                >
                  Signups: {overview.manual_registration_closed ? 'CLOSED' : 'OPEN'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={maintDraft}
                  onChange={(e) => setMaintDraft(e.target.value)}
                  placeholder="Optional maintenance message"
                  className="flex-1 min-h-[38px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/12 px-3 text-xs text-[#EDE8DF]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void applyPolicy(
                      overview.protection_state,
                      overview.manual_registration_closed,
                      overview.manual_invite_only,
                      maintDraft
                    )
                  }
                  className="min-h-[38px] px-4 rounded-xl bg-[#EDE8DF]/12 text-xs font-semibold text-[#EDE8DF] cursor-pointer"
                >
                  Save Message
                </button>
              </div>
            </div>

            {/* Single-Use Invites */}
            <div className="rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#8E92A4]">
                  Single-Use Invite Codes
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCreateInvite()}
                  className="min-h-[36px] px-3 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Generate Invite
                </button>
              </div>
              {generatedCode && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#14141F] border border-[var(--accent-border)] px-3 py-2">
                  <code className="font-mono-num text-xs text-[var(--accent)]">{generatedCode}</code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(generatedCode);
                      onNotify('Invite copied', 'lime');
                    }}
                    className="text-xs text-[#EDE8DF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                </div>
              )}
            </div>

            {/* Registered Accounts */}
            <div className="rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/10 p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8E92A4]">
                Accounts ({users.length})
              </p>
              <div className="divide-y divide-[#EDE8DF]/8 max-h-56 overflow-y-auto">
                {users.map((u) => (
                  <div key={u.user_id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="text-[#EDE8DF] font-medium truncate">{u.display_name}</p>
                      <p className="text-[#8E92A4] truncate">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-num text-[#8E92A4]">{u.entry_count} entries</span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveUser(u.user_id, u.email)}
                        aria-label={`Remove ${u.email}`}
                        className="w-8 h-8 rounded-lg text-[#8E92A4] hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
}
