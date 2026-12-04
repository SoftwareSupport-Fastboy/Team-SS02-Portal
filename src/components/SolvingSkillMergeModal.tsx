import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  X,
  Trophy,
  Layers,
  Check,
  Sparkles,
  ExternalLink,
  AlertTriangle,
  Info,
} from 'lucide-react';
import {
  SERVICE_OPTIONS,
  appendMergedMarker,
  canEditOrDeleteRecord,
  formatSsScore,
  parseSolvingSkillTickets,
  parseSsScoreValue,
  serializeSolvingSkillTickets,
  type DataRecord,
  type SolvingSkillTicket,
  type User,
} from '../../shared/types';
import type { RecordInputPayload } from '../lib/api';
import { StatusBadge } from './Badges';
import { formatDateTime } from '../lib/format';

interface SolvingSkillMergeModalProps {
  open: boolean;
  user: User;
  targetOwner: { name: string; email: string } | null;
  candidates: DataRecord[];
  submitting: boolean;
  onConfirm: (
    payload: RecordInputPayload,
    meta: { selectedIds: string[]; sourceIdsToDelete: string[]; isForOtherUser: boolean }
  ) => Promise<void>;
  onClose: () => void;
}

/**
 * Pick an exact 10/10 subset from candidates (preferring Approved & oldest first).
 * Falls back to greedy <= 10 if no exact 10/10 subset exists.
 */
function pickOptimalTenIds(candidates: DataRecord[]): string[] {
  const ordered = [...candidates].sort((a, b) => {
    const aApp = a.status === 'Approved' ? 0 : 1;
    const bApp = b.status === 'Approved' ? 0 : 1;
    if (aApp !== bApp) return aApp - bApp;
    return String(a.created_at).localeCompare(String(b.created_at));
  });

  // Subset-sum DP for exact 10
  const dp: Array<string[] | null> = Array(11).fill(null);
  dp[0] = [];
  for (const rec of ordered) {
    const score = parseSsScoreValue(rec.ss_score);
    if (score <= 0 || score >= 10) continue;
    for (let s = 10; s >= score; s--) {
      if (dp[s] === null && dp[s - score] !== null) {
        dp[s] = [...dp[s - score]!, rec.id];
      }
    }
    if (dp[10] !== null) return dp[10];
  }

  // Fallback: highest sum <= 10
  for (let s = 10; s >= 1; s--) {
    if (dp[s] !== null) return dp[s]!;
  }
  return [];
}

function buildDefaultSummary(selected: DataRecord[]): string {
  return selected
    .map((rec, idx) => {
      const score = parseSsScoreValue(rec.ss_score) || 1;
      const idPart = rec.case_id ? ` (#${rec.case_id})` : '';
      return `${idx + 1}. [${score}/10] ${rec.title}${idPart}`;
    })
    .join('\n');
}

function pickMostFrequentService(selected: DataRecord[]): string {
  const counts = new Map<string, number>();
  for (const rec of selected) {
    if (rec.service) {
      counts.set(rec.service, (counts.get(rec.service) || 0) + 1);
    }
  }
  let best = SERVICE_OPTIONS[0];
  let bestCount = 0;
  for (const [svc, cnt] of counts.entries()) {
    if (cnt > bestCount) {
      best = svc;
      bestCount = cnt;
    }
  }
  return best;
}

export function SolvingSkillMergeModal({
  open,
  user,
  targetOwner,
  candidates,
  submitting,
  onConfirm,
  onClose,
}: SolvingSkillMergeModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [service, setService] = useState(SERVICE_OPTIONS[0]);
  const [description, setDescription] = useState('');
  const [deleteSources, setDeleteSources] = useState(true);
  const [hasCustomTitle, setHasCustomTitle] = useState(false);
  const [hasCustomDesc, setHasCustomDesc] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const initialIds = pickOptimalTenIds(candidates);
    const initialSelected = candidates.filter((c) => initialIds.includes(c.id));
    setSelectedIds(initialIds);
    setTitle(`Gom 10/10 Solving Skill (${initialSelected.length} mục)`);
    setService(pickMostFrequentService(initialSelected));
    setDescription(buildDefaultSummary(initialSelected));
    setDeleteSources(true);
    setHasCustomTitle(false);
    setHasCustomDesc(false);
    setError(null);
  }, [open, candidates]);

  const selectedRecords = useMemo(
    () => candidates.filter((c) => selectedIds.includes(c.id)),
    [candidates, selectedIds]
  );

  const totalScore = useMemo(
    () => selectedRecords.reduce((sum, rec) => sum + parseSsScoreValue(rec.ss_score), 0),
    [selectedRecords]
  );

  const combinedTickets = useMemo<SolvingSkillTicket[]>(() => {
    const list: SolvingSkillTicket[] = [];
    for (const rec of selectedRecords) {
      const parsed = parseSolvingSkillTickets(rec.ticket_url, rec.ss_score);
      if (parsed.length > 0) {
        list.push(...parsed);
      }
    }
    return list;
  }, [selectedRecords]);

  const combinedImages = useMemo<string[]>(() => {
    const imgs: string[] = [];
    for (const rec of selectedRecords) {
      if (Array.isArray(rec.images)) {
        for (const img of rec.images) {
          if (imgs.length < 8) imgs.push(img);
        }
      }
    }
    return imgs;
  }, [selectedRecords]);

  const deletableSelectedIds = useMemo(
    () => selectedRecords.filter((rec) => canEditOrDeleteRecord(user, rec)).map((rec) => rec.id),
    [selectedRecords, user]
  );

  useEffect(() => {
    if (!open) return;
    if (!hasCustomTitle) {
      setTitle(
        `Gom ${Math.min(10, totalScore)}/10 Solving Skill (${selectedRecords.length} mục)`
      );
    }
    if (!hasCustomDesc) {
      setDescription(buildDefaultSummary(selectedRecords));
    }
    if (selectedRecords.length > 0) {
      setService(pickMostFrequentService(selectedRecords));
    }
  }, [open, selectedRecords, totalScore, hasCustomTitle, hasCustomDesc]);

  if (!open || !targetOwner) return null;

  function toggleRecord(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setError(null);
  }

  function handleAutoPickTen() {
    setSelectedIds(pickOptimalTenIds(candidates));
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedRecords.length === 0) {
      setError('Vui lòng chọn ít nhất 1 mục Solving Skill lẻ để gom.');
      return;
    }
    if (totalScore > 10) {
      setError(
        `Tổng điểm đang chọn là ${totalScore}/10 (vượt quá 10/10). Vui lòng bỏ chọn bớt ${totalScore - 10}/10 để gom đúng tối đa 10/10.`
      );
      return;
    }
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề cho mục gom Solving Skill.');
      return;
    }
    if (combinedTickets.length === 0) {
      setError('Các mục đã chọn không có link Ticket Solving Skill nào.');
      return;
    }

    setError(null);

    const caseIds = Array.from(
      new Set(selectedRecords.map((r) => (r.case_id || '').trim()).filter(Boolean))
    ).join(', ');

    const isAllSolved =
      selectedRecords.length > 0 && selectedRecords.every((r) => Boolean(r.is_solved));

    const isForOtherUser =
      Boolean(targetOwner) &&
      targetOwner!.email.toLowerCase() !== user.email.toLowerCase();
    const selectedOrderIds = selectedRecords.map((r) => r.id);
    const idsToDelete = deleteSources
      ? isForOtherUser
        ? selectedOrderIds.slice(1)
        : deletableSelectedIds
      : [];
    const remainingTrackedIds = selectedOrderIds.filter(
      (id, idx) => !(isForOtherUser && idx === 0) && !idsToDelete.includes(id)
    );

    const finalDescription = appendMergedMarker(description.trim(), remainingTrackedIds);

    const payload: RecordInputPayload = {
      title: title.trim(),
      category: 'Solving Skill',
      description: finalDescription,
      criteria: selectedRecords[0]?.criteria || 'Support Case',
      case_id: caseIds.slice(0, 100),
      ss_score: formatSsScore(totalScore),
      service,
      ticket_url: serializeSolvingSkillTickets(combinedTickets),
      doc_url: '',
      is_solved: isAllSolved,
      images: combinedImages,
      ...(isForOtherUser && selectedRecords.every((r) => r.status === 'Approved')
        ? { status: 'Approved' as const }
        : {}),
    };

    try {
      await onConfirm(payload, {
        selectedIds: selectedOrderIds,
        sourceIdsToDelete: idsToDelete,
        isForOtherUser,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gom Solving Skill.');
    }
  }

  const isExactTen = totalScore === 10;
  const isOverTen = totalScore > 10;
  const progressPct = Math.min(100, Math.round((totalScore / 10) * 100));

  const inputClass =
    'block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:placeholder:text-slate-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-xs sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                Gom Solving Skill thành 10/10
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nhân sự: <strong className="text-slate-700 dark:text-slate-200">{targetOwner.name}</strong> • Gộp nhiều mục lẻ kèm toàn bộ link ticket
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Live Progress Card */}
          <div
            className={`rounded-xl border p-3.5 ${
              isOverTen
                ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/40'
                : isExactTen
                  ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/40'
                  : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isOverTen ? (
                  <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                ) : (
                  <Trophy
                    className={`h-4 w-4 ${
                      isExactTen
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                )}
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Đã chọn: {totalScore}/10 Solving Skill ({(totalScore / 10).toFixed(1)})
                </span>
              </div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {selectedRecords.length} mục lẻ • {combinedTickets.length} ticket
              </span>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOverTen
                    ? 'bg-rose-500'
                    : isExactTen
                      ? 'bg-emerald-500'
                      : 'bg-amber-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <p className="mt-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {isExactTen
                ? 'Tuyệt vời! Đã chọn vừa đủ 10/10 Solving Skill (1.0) để gom thành 1 mục hoàn chỉnh.'
                : isOverTen
                  ? `Đang dư ${totalScore - 10}/10 — hãy bỏ chọn bớt mục lẻ để tổng không vượt quá 10/10.`
                  : `Còn thiếu ${10 - totalScore}/10 nữa để đạt đủ 10/10 (vẫn có thể gom nếu muốn).`}
            </p>
          </div>

          {/* Candidate Selection List */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Chọn các mục Solving Skill lẻ ({candidates.length} mục khả dụng)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoPickTen}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
                >
                  <Sparkles className="h-3 w-3" />
                  Tự chọn đủ 10/10
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Bỏ chọn hết
                </button>
              </div>
            </div>

            <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2 dark:border-slate-700 dark:bg-slate-800/40">
              {candidates.map((rec) => {
                const checked = selectedIds.includes(rec.id);
                const score = parseSsScoreValue(rec.ss_score) || 1;
                const ticketsCount = parseSolvingSkillTickets(rec.ticket_url, rec.ss_score).length;

                return (
                  <label
                    key={rec.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition-colors ${
                      checked
                        ? 'border-indigo-400 bg-indigo-50/70 dark:border-indigo-500/80 dark:bg-indigo-950/50'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900/70 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRecord(rec.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {rec.title}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[11px] font-bold text-violet-700 dark:bg-violet-950/80 dark:text-violet-300">
                            {score}/10 SS
                          </span>
                          <StatusBadge status={rec.status} />
                        </div>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.case_id && <span className="font-mono">#{rec.case_id}</span>}
                        {rec.service && <span>{rec.service}</span>}
                        <span>{ticketsCount} ticket</span>
                        <span>• {formatDateTime(rec.created_at)}</span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Merged Record Details */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="merge-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Vấn đề / Tên mục gom <span className="text-rose-500">*</span>
              </label>
              <input
                id="merge-title"
                type="text"
                required
                maxLength={250}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setHasCustomTitle(true);
                }}
                className={`mt-1.5 ${inputClass}`}
              />
            </div>

            <div>
              <label
                htmlFor="merge-service"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Dịch vụ chính
              </label>
              <select
                id="merge-service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                className={`mt-1.5 ${inputClass}`}
              >
                {SERVICE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Combined Tickets Preview */}
          {combinedTickets.length > 0 && (
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Danh sách Ticket Solving Skill sẽ gộp ({combinedTickets.length} ticket)
              </span>
              <div className="mt-1.5 max-h-32 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/40">
                {combinedTickets.map((t, i) => (
                  <div key={`${i}-${t.url}`} className="flex items-center justify-between gap-2">
                    <a
                      href={/^https?:\/\//i.test(t.url) ? t.url : `https://${t.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 flex-1 items-center gap-1 text-sky-600 hover:underline dark:text-sky-400"
                    >
                      <span className="font-mono text-[11px] text-slate-400">#{i + 1}</span>
                      <span className="truncate">{t.url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    <span className="shrink-0 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:bg-violet-950/80 dark:text-violet-300">
                      {t.score}/10
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Combined Summary Note */}
          <div>
            <label
              htmlFor="merge-desc"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Ghi chú tổng hợp
            </label>
            <textarea
              id="merge-desc"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setHasCustomDesc(true);
              }}
              className={`mt-1.5 resize-y ${inputClass}`}
            />
          </div>

          {/* Cleanup / Post-merge behavior */}
          {deletableSelectedIds.length > 0 ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
              <input
                type="checkbox"
                checked={deleteSources}
                onChange={(e) => setDeleteSources(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
              />
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">
                  Xóa {deletableSelectedIds.length} mục lẻ sau khi gom thành công
                </strong>
                {deletableSelectedIds.length < selectedRecords.length
                  ? ` (${selectedRecords.length - deletableSelectedIds.length} mục đã Approved sẽ được tự động đánh dấu "Đã gom 10/10" để không bị tính trùng).`
                  : ' (giúp danh sách gọn gàng, chỉ giữ lại 1 mục 10/10 hoàn chỉnh).'}
              </span>
            </label>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3 text-xs text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <span>
                Các mục lẻ đã <strong>Approved</strong> sẽ tự động được đánh dấu{' '}
                <strong>Đã gom 10/10</strong> để hệ thống không nhắc trùng nữa, và bản ghi 10/10 mới
                sẽ được gửi duyệt (Pending) cho Leader/Admin.
              </span>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={submitting || selectedRecords.length === 0 || isOverTen}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Đang gom Solving Skill...'
                  : `Gom thành ${Math.min(10, totalScore)}/10 Solving Skill`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
