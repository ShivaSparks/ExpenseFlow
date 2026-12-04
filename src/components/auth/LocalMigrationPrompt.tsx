import { useState } from 'react';
import { CheckCircle2, Download, UploadCloud, X } from 'lucide-react';
import { db } from '../../data/db';
import { dexieExpenseRepository, supabaseExpenseRepository } from '../../data/repositoryClient';
import { emitDataChanged } from '../../lib/dataEvents';
import { formatINR } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { sanitizeNote, validateAmountPaise, validateDateString, validateShortText } from '../../lib/validation';
import type { Category, Entry, Group } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

export interface LegacyMigrationSummary {
  validEntries: Entry[];
  invalidEntryCount: number;
  groups: Group[];
  categories: Category[];
  totalPaise: number;
  earliestDate: string;
  latestDate: string;
}

export async function inspectLegacyIndexedDB(): Promise<LegacyMigrationSummary | null> {
  try {
    const [entries, categories, groups] = await Promise.all([
      dexieExpenseRepository.listEntries(),
      dexieExpenseRepository.listCategories(true),
      dexieExpenseRepository.listGroups(),
    ]);

    const realEntries = entries.filter((e) => !e.isDemo);
    if (realEntries.length === 0) return null;

    const validEntries: Entry[] = [];
    let invalidEntryCount = 0;

    for (const e of realEntries) {
      try {
        validEntries.push({
          ...e,
          date: validateDateString(e.date),
          amountPaise: validateAmountPaise(e.amountPaise),
          categoryId: validateShortText(e.categoryId, 'Category ID', 80),
          note: sanitizeNote(e.note),
        });
      } catch {
        invalidEntryCount += 1;
      }
    }

    if (validEntries.length === 0) return null;

    const dates = validEntries.map((e) => e.date).sort();
    const totalPaise = validEntries.reduce((s, e) => s + e.amountPaise, 0);

    return {
      validEntries,
      invalidEntryCount,
      groups,
      categories,
      totalPaise,
      earliestDate: dates[0],
      latestDate: dates[dates.length - 1],
    };
  } catch {
    return null;
  }
}

interface LocalMigrationPromptProps {
  userId: string;
  summary: LegacyMigrationSummary;
  onPostpone: () => void;
  onCompleted: (importedCount: number) => void;
  onNotify: (msg: string, tone?: 'lime' | 'neutral' | 'coral') => void;
}

export function LocalMigrationPrompt({
  userId,
  summary,
  onPostpone,
  onCompleted,
  onNotify,
}: LocalMigrationPromptProps) {
  const [migrating, setMigrating] = useState(false);
  const [serverConfirmed, setServerConfirmed] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [exportedRecovery, setExportedRecovery] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDownloadRecovery = async () => {
    try {
      const payload = await dexieExpenseRepository.exportJSON();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expenseflow-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportedRecovery(true);
      onNotify('Local JSON backup downloaded', 'lime');
    } catch {
      onNotify('Failed to export local backup', 'coral');
    }
  };

  const handleMigrate = async () => {
    setErrorMsg(null);
    setMigrating(true);
    try {
      const [cloudGroups, cloudCategories] = await Promise.all([
        supabaseExpenseRepository.listGroups(),
        supabaseExpenseRepository.listCategories(true),
      ]);

      const groupByName = new Map(
        cloudGroups.map((g) => [g.name.trim().toLowerCase(), g.id])
      );
      const legacyGroupIdToCloud = new Map<string, string>();

      for (const lg of summary.groups) {
        const cleanName = lg.name.trim();
        const existingId = groupByName.get(cleanName.toLowerCase());
        if (existingId) {
          legacyGroupIdToCloud.set(lg.id, existingId);
        } else {
          const created = await supabaseExpenseRepository.addGroup({
            name: cleanName,
            color: /^#[0-9A-Fa-f]{6}$/.test(lg.color) ? lg.color : '#94A3B8',
          });
          groupByName.set(created.name.toLowerCase(), created.id);
          legacyGroupIdToCloud.set(lg.id, created.id);
        }
      }

      const fallbackGroupId =
        groupByName.get('other') ?? cloudGroups[0]?.id ?? Array.from(groupByName.values())[0];

      const catByName = new Map(
        cloudCategories.map((c) => [c.name.trim().toLowerCase(), c.id])
      );
      const legacyCatIdToCloud = new Map<string, string>();

      for (const lc of summary.categories) {
        const cleanName = lc.name.trim();
        const existingId = catByName.get(cleanName.toLowerCase());
        if (existingId) {
          legacyCatIdToCloud.set(lc.id, existingId);
        } else {
          const targetGroupId = legacyGroupIdToCloud.get(lc.groupId) ?? fallbackGroupId;
          const created = await supabaseExpenseRepository.addCategory({
            name: cleanName,
            icon: lc.icon,
            lumpy: Boolean(lc.lumpy),
            groupId: targetGroupId,
          });
          catByName.set(created.name.toLowerCase(), created.id);
          legacyCatIdToCloud.set(lc.id, created.id);
        }
      }

      const fallbackCatId =
        catByName.get('misc') ?? cloudCategories[0]?.id ?? Array.from(catByName.values())[0];

      let inserted = 0;
      const prepared = summary.validEntries.map((entry) => ({
        entry_date: entry.date,
        amount_paise: entry.amountPaise,
        category_id: legacyCatIdToCloud.get(entry.categoryId) ?? fallbackCatId,
        note: entry.note ?? null,
        idempotency_key: `legacy-${userId.slice(0, 8)}-${entry.id}`.slice(0, 64),
      }));

      if (supabase) {
        // Atomic batched RPC avoids per-entry 30/min rate limits during historical import
        for (let i = 0; i < prepared.length; i += 250) {
          const chunk = prepared.slice(i, i + 250);
          const { data: batchInserted, error: rpcErr } = await supabase.rpc('import_legacy_entries', {
            p_entries: chunk,
          });
          if (rpcErr) throw new Error(rpcErr.message);
          inserted += Number(batchInserted ?? 0);
        }
        emitDataChanged();
      } else {
        for (const item of prepared) {
          try {
            await supabaseExpenseRepository.addEntry({
              date: item.entry_date,
              amountPaise: item.amount_paise,
              categoryId: item.category_id,
              note: item.note ?? undefined,
              idempotencyKey: item.idempotency_key,
            });
            inserted += 1;
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message.toLowerCase() : '';
            if (!msg.includes('duplicate') && !msg.includes('unique')) {
              throw err;
            }
          }
        }
      }

      // Server writes succeeded; confirm explicitly before letting user wipe local data
      setImportedCount(inserted);
      setServerConfirmed(true);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? `Import paused cleanly (local data kept untouched): ${err.message}`
          : 'Import failed — local data was NOT deleted.'
      );
    } finally {
      setMigrating(false);
    }
  };

  const handleConfirmCleanup = async () => {
    if (!serverConfirmed) return;
    try {
      await db.delete();
    } catch {
      if (typeof indexedDB !== 'undefined' && indexedDB.deleteDatabase) {
        await new Promise<void>((resolve) => {
          const req = indexedDB.deleteDatabase('expenseflow_db');
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
          req.onblocked = () => resolve();
        });
      }
    }
    onCompleted(importedCount);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <GlassCard className="w-full max-w-lg p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UploadCloud className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="font-sans text-xl font-semibold text-[#EDE8DF]">
              Import Local Browser Data?
            </h2>
          </div>
          {!migrating && !serverConfirmed && (
            <button
              type="button"
              onClick={onPostpone}
              aria-label="Postpone migration"
              className="w-8 h-8 rounded-full text-[#8E92A4] hover:text-[#EDE8DF] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Record Preview */}
        <div className="rounded-2xl bg-[#0B0B10]/75 border border-[#EDE8DF]/10 p-4 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[#8E92A4]">Validated entries</span>
            <span className="font-mono-num text-[#EDE8DF] font-semibold">
              {summary.validEntries.length}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E92A4]">Total amount</span>
            <span className="font-mono-num text-[var(--accent)] font-semibold">
              {formatINR(summary.totalPaise)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E92A4]">Date span</span>
            <span className="font-mono-num text-[#EDE8DF]">
              {summary.earliestDate} → {summary.latestDate}
            </span>
          </div>
          {summary.invalidEntryCount > 0 && (
            <p className="text-[#FFB020] pt-1">
              {summary.invalidEntryCount} invalid local record(s) skipped by validation.
            </p>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#FF5A5F]/12 border border-[#FF5A5F]/35 px-3.5 py-2.5 text-xs text-[#FF5A5F]">
            {errorMsg}
          </div>
        )}

        {serverConfirmed ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-[var(--accent)] font-medium">
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirmed {importedCount} new entries saved to your cloud account.</span>
            </div>
            <p className="text-xs text-[#8E92A4]">
              You can now safely clear the old local copy or download a JSON backup first.
            </p>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => void handleDownloadRecovery()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#14141F] border border-[#EDE8DF]/15 text-xs text-[#EDE8DF] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {exportedRecovery ? 'Backup Saved' : 'Download Backup'}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCleanup()}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer"
              >
                Clear Local Copy & Continue
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => void handleDownloadRecovery()}
              className="w-full min-h-[38px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/14 text-xs text-[#EDE8DF] inline-flex items-center justify-center gap-1.5 hover:border-[#EDE8DF]/30 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {exportedRecovery ? 'Local Backup Downloaded' : 'Download Recovery Backup First (JSON)'}
            </button>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={migrating}
                onClick={onPostpone}
                className="min-h-[42px] px-4 rounded-xl bg-[#EDE8DF]/8 text-xs font-medium text-[#8E92A4] hover:text-[#EDE8DF] cursor-pointer"
              >
                Remind Me Later
              </button>
              <button
                type="button"
                disabled={migrating}
                onClick={() => void handleMigrate()}
                className="min-h-[42px] px-5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {migrating ? 'Importing safely...' : 'Import to My Account'}
              </button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
