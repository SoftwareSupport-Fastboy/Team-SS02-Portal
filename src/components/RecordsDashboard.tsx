import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Check,
  X,
  Pencil,
  Trash2,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  Layers,
  FilterX,
  RefreshCw,
  MessageSquareWarning,
  Image as ImageIcon,
  ExternalLink,
  CopyPlus,
  Trophy,
  Sparkles,
} from 'lucide-react';
import {
  RECORD_CATEGORIES,
  RECORD_STATUSES,
  canEditOrDeleteRecord,
  extractMergedSourceIds,
  isManagerOrAdmin,
  parseSolvingSkillTickets,
  parseSsScoreValue,
  stripMergedMarker,
  type DataRecord,
  type RecordStats,
  type User,
} from '../../shared/types';
import { api, ApiError, type RecordInputPayload } from '../lib/api';
import { StatusBadge } from './Badges';
import { formatDateTime, getInitials } from '../lib/format';
import { RecordFormModal } from './RecordFormModal';
import { DenyModal } from './DenyModal';
import { RecordDetailModal } from './RecordDetailModal';
import { ConfirmModal } from './ConfirmModal';
import { ImageLightbox } from './ImageLightbox';
import { SolvingSkillMergeModal } from './SolvingSkillMergeModal';

interface RecordsDashboardProps {
  user: User;
  externalStatusFilter?: string;
  externalStatusNonce?: number;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onSessionExpired: () => void;
}

function computeStats(list: DataRecord[]): RecordStats {
  let pending = 0;
  let approved = 0;
  let denied = 0;
  for (const r of list) {
    if (r.status === 'Pending') pending++;
    else if (r.status === 'Approved') approved++;
    else if (r.status === 'Denied') denied++;
  }
  return { total: list.length, pending, approved, denied };
}

export function RecordsDashboard({
  user,
  externalStatusFilter,
  externalStatusNonce,
  onNotify,
  onSessionExpired,
}: RecordsDashboardProps) {
  const isReviewer = isManagerOrAdmin(user.role);

  // Full cached dataset — all filtering happens instantaneously (0ms) on client!
  const [allRecords, setAllRecords] = useState<DataRecord[]>([]);
  const [creators, setCreators] = useState<Array<{ name: string; email: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters (0ms instant client-side filtering)
  const [search, setSearch] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [creatorFilter, setCreatorFilter] = useState<string>('');

  useEffect(() => {
    if (externalStatusNonce && externalStatusFilter !== undefined) {
      setStatusFilter(externalStatusFilter);
    }
  }, [externalStatusFilter, externalStatusNonce]);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Modals & action state
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DataRecord | null>(null);
  const [cloningRecord, setCloningRecord] = useState<DataRecord | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);

  const [denyingRecord, setDenyingRecord] = useState<DataRecord | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const [viewingRecord, setViewingRecord] = useState<DataRecord | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);

  const [deletingRecord, setDeletingRecord] = useState<DataRecord | null>(null);
  const [mergeTargetOwner, setMergeTargetOwner] = useState<{ name: string; email: string } | null>(
    null
  );
  const [mergeSubmitting, setMergeSubmitting] = useState(false);

  const fetchRecords = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const res = await api.getRecords();
        if (isReviewer) {
          setAllRecords(res.records);
          setCreators(res.creators);
        } else {
          const ownRecords = res.records.filter(
            (r) => r.created_by_email.toLowerCase() === user.email.toLowerCase()
          );
          setAllRecords(ownRecords);
          setCreators([{ name: user.name, email: user.email }]);
        }
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
          onSessionExpired();
          return;
        }
        if (!silent) {
          onNotify('error', err instanceof Error ? err.message : 'Không thể tải danh sách dữ liệu.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isReviewer, user.email, user.name, onNotify, onSessionExpired]
  );

  useEffect(() => {
    fetchRecords(false);
  }, [fetchRecords]);

  // True Realtime WebSocket subscription via Supabase Realtime (<150ms live updates across all devices!)
  useEffect(() => {
    const unsubscribe = api.subscribeToRecords(() => {
      fetchRecords(true);
    });
    return () => {
      unsubscribe?.();
    };
  }, [fetchRecords]);

  const stats = useMemo(() => computeStats(allRecords), [allRecords]);

  // Track fractional Solving Skill records already referenced inside a merged 10/10 record
  const alreadyMergedIds = useMemo(() => {
    const set = new Set<string>();
    for (const rec of allRecords) {
      if (rec.status === 'Denied') continue;
      if (rec.category !== 'Solving Skill') continue;
      for (const id of extractMergedSourceIds(rec.description)) {
        set.add(id);
      }
    }
    return set;
  }, [allRecords]);

  // Group unmerged fractional Solving Skill (< 10/10, non-Denied) per employee
  const ssAccumulationByUser = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        name: string;
        totalScore: number;
        approvedScore: number;
        pendingScore: number;
        records: DataRecord[];
      }
    >();

    for (const rec of allRecords) {
      if (rec.category !== 'Solving Skill') continue;
      if (rec.status === 'Denied') continue;
      if (alreadyMergedIds.has(rec.id)) continue;
      const score = parseSsScoreValue(rec.ss_score);
      if (score <= 0 || score >= 10) continue;

      const emailKey = rec.created_by_email.toLowerCase();
      const existing = map.get(emailKey) || {
        email: emailKey,
        name: rec.created_by_name,
        totalScore: 0,
        approvedScore: 0,
        pendingScore: 0,
        records: [],
      };
      existing.totalScore += score;
      if (rec.status === 'Approved') existing.approvedScore += score;
      else existing.pendingScore += score;
      existing.records.push(rec);
      map.set(emailKey, existing);
    }

    return map;
  }, [allRecords, alreadyMergedIds]);

  const readyToMergeMembers = useMemo(
    () =>
      Array.from(ssAccumulationByUser.values())
        .filter((m) => m.totalScore >= 10)
        .sort((a, b) => b.totalScore - a.totalScore),
    [ssAccumulationByUser]
  );

  const focusedSsOwnerEmail = useMemo(() => {
    if (!isReviewer) return user.email.toLowerCase();
    if (creatorFilter) return creatorFilter.toLowerCase();
    return user.email.toLowerCase();
  }, [isReviewer, creatorFilter, user.email]);

  const focusedSsSummary = useMemo(
    () => ssAccumulationByUser.get(focusedSsOwnerEmail) || null,
    [ssAccumulationByUser, focusedSsOwnerEmail]
  );

  const mergeCandidates = useMemo(() => {
    if (!mergeTargetOwner) return [];
    const entry = ssAccumulationByUser.get(mergeTargetOwner.email.toLowerCase());
    return entry ? entry.records : [];
  }, [mergeTargetOwner, ssAccumulationByUser]);

  // Instant 0ms client-side filtering (supports multi-select categories!)
  const records = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRecords.filter((rec) => {
      if (statusFilter && rec.status !== statusFilter) return false;
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(rec.category)
      ) {
        return false;
      }
      if (isReviewer && creatorFilter) {
        if (rec.created_by_email.toLowerCase() !== creatorFilter.toLowerCase()) {
          return false;
        }
      }
      const day = String(rec.created_at || '').slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (q) {
        const hay = [
          rec.title,
          rec.description,
          rec.category,
          rec.criteria || '',
          rec.case_id || '',
          rec.service || '',
          rec.ticket_url || '',
          rec.doc_url || '',
          rec.created_by_name,
          rec.created_by_email,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRecords, search, selectedCategories, statusFilter, creatorFilter, dateFrom, dateTo, isReviewer]);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        search.trim() ||
          selectedCategories.length > 0 ||
          statusFilter ||
          creatorFilter ||
          dateFrom ||
          dateTo
      ),
    [search, selectedCategories, statusFilter, creatorFilter, dateFrom, dateTo]
  );

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  function clearFilters() {
    setSearch('');
    setSelectedCategories([]);
    setStatusFilter('');
    setCreatorFilter('');
    setDateFrom('');
    setDateTo('');
  }

  function handleOpenCreate() {
    setEditingRecord(null);
    setCloningRecord(null);
    setFormOpen(true);
  }

  function handleOpenEdit(record: DataRecord) {
    setCloningRecord(null);
    setEditingRecord(record);
    setFormOpen(true);
  }

  function handleOpenResubmit(record: DataRecord) {
    setEditingRecord(null);
    setCloningRecord(record);
    setFormOpen(true);
  }

  async function handleFormSubmit(payload: RecordInputPayload) {
    setFormSubmitting(true);
    try {
      if (editingRecord) {
        const res = await api.updateRecord(editingRecord.id, payload);
        setAllRecords((prev) =>
          prev.map((r) => (r.id === res.record.id ? res.record : r))
        );
        onNotify('success', 'Đã cập nhật bản ghi thành công.');
      } else {
        const res = await api.createRecord(payload);
        setAllRecords((prev) => [res.record, ...prev]);
        onNotify('success', 'Đã tạo mới bản ghi (trạng thái Pending).');
      }
      setFormOpen(false);
      setEditingRecord(null);
      setCloningRecord(null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
      }
      throw err;
    } finally {
      setFormSubmitting(false);
    }
  }

  // Optimistic instant Approve (0ms UI update, syncs to Google Sheets in background)
  async function handleQuickApprove(record: DataRecord) {
    const previous = allRecords;
    const now = new Date().toISOString();
    setAllRecords((prev) =>
      prev.map((r) =>
        r.id === record.id
          ? {
              ...r,
              status: 'Approved',
              reject_reason: null,
              reviewed_by_name: user.name,
              reviewed_by_email: user.email,
              reviewed_at: now,
              updated_at: now,
            }
          : r
      )
    );
    onNotify('success', `Đã duyệt (Approved): "${record.title}"`);

    setReviewingId(record.id);
    try {
      const res = await api.reviewRecord(record.id, { status: 'Approved' });
      setAllRecords((prev) => prev.map((r) => (r.id === res.record.id ? res.record : r)));
    } catch (err) {
      setAllRecords(previous);
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể duyệt bản ghi.');
    } finally {
      setReviewingId(null);
    }
  }

  // Optimistic instant Deny (0ms UI update, syncs to Google Sheets in background)
  async function handleConfirmDeny(reason: string) {
    if (!denyingRecord) return;
    const target = denyingRecord;
    const previous = allRecords;
    const now = new Date().toISOString();

    setDenyingRecord(null);
    setAllRecords((prev) =>
      prev.map((r) =>
        r.id === target.id
          ? {
              ...r,
              status: 'Denied',
              reject_reason: reason || null,
              reviewed_by_name: user.name,
              reviewed_by_email: user.email,
              reviewed_at: now,
              updated_at: now,
            }
          : r
      )
    );
    onNotify('success', `Đã từ chối (Denied): "${target.title}"`);

    setReviewingId(target.id);
    try {
      const res = await api.reviewRecord(target.id, {
        status: 'Denied',
        reject_reason: reason,
      });
      setAllRecords((prev) => prev.map((r) => (r.id === res.record.id ? res.record : r)));
    } catch (err) {
      setAllRecords(previous);
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể từ chối bản ghi.');
    } finally {
      setReviewingId(null);
    }
  }

  async function handleConfirmMerge(
    payload: RecordInputPayload,
    meta: { selectedIds: string[]; sourceIdsToDelete: string[]; isForOtherUser: boolean }
  ) {
    setMergeSubmitting(true);
    try {
      let savedRecord: DataRecord;
      if (meta.isForOtherUser && meta.selectedIds.length > 0) {
        // Update oldest selected record so original employee ownership is preserved by DB trigger
        const primaryId = meta.selectedIds[0];
        const res = await api.updateRecord(primaryId, payload);
        savedRecord = res.record;
      } else {
        const res = await api.createRecord(payload);
        savedRecord = res.record;
      }

      if (meta.sourceIdsToDelete.length > 0) {
        await Promise.all(meta.sourceIdsToDelete.map((id) => api.deleteRecord(id)));
      }

      const deletedSet = new Set(meta.sourceIdsToDelete);
      setAllRecords((prev) => {
        const withoutDeleted = prev.filter((r) => !deletedSet.has(r.id));
        if (meta.isForOtherUser) {
          return withoutDeleted.map((r) => (r.id === savedRecord.id ? savedRecord : r));
        }
        return [savedRecord, ...withoutDeleted];
      });

      setMergeTargetOwner(null);
      onNotify(
        'success',
        `Đã gom thành công "${savedRecord.title}" (${savedRecord.ss_score || '10/10 Solving Skill'}).`
      );
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
      }
      throw err;
    } finally {
      setMergeSubmitting(false);
    }
  }

  // Optimistic instant Delete (0ms UI update, syncs to Google Sheets in background)
  async function handleConfirmDelete() {
    if (!deletingRecord) return;
    const target = deletingRecord;
    const previous = allRecords;

    setDeletingRecord(null);
    setAllRecords((prev) => prev.filter((r) => r.id !== target.id));
    onNotify('success', 'Đã xóa bản ghi.');

    try {
      await api.deleteRecord(target.id);
    } catch (err) {
      setAllRecords(previous);
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa bản ghi.');
    }
  }

  const statCards: Array<{
    key: string;
    label: string;
    value: number;
    icon: typeof Layers;
    filterValue: string;
    iconBg: string;
    activeRing: string;
  }> = [
    {
      key: 'total',
      label: 'Tổng số mục',
      value: stats.total,
      icon: Layers,
      filterValue: '',
      iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400',
      activeRing: 'ring-indigo-500 border-indigo-300 dark:border-indigo-500',
    },
    {
      key: 'pending',
      label: 'Đang chờ duyệt',
      value: stats.pending,
      icon: Clock,
      filterValue: 'Pending',
      iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400',
      activeRing: 'ring-amber-500 border-amber-300 dark:border-amber-500',
    },
    {
      key: 'approved',
      label: 'Đã duyệt',
      value: stats.approved,
      icon: CheckCircle2,
      filterValue: 'Approved',
      iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400',
      activeRing: 'ring-emerald-500 border-emerald-300 dark:border-emerald-500',
    },
    {
      key: 'denied',
      label: 'Từ chối',
      value: stats.denied,
      icon: XCircle,
      filterValue: 'Denied',
      iconBg: 'bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400',
      activeRing: 'ring-rose-500 border-rose-300 dark:border-rose-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top heading + Primary CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Duyệt Doc / Clip / SS
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isReviewer
              ? 'Theo dõi, lọc và duyệt nhanh Document, Video Clip và Solving Skill từ toàn bộ thành viên team SS-02.'
              : 'Gửi duyệt Document, Video Clip, Solving Skill của bạn. Bạn chỉ xem được dữ liệu của bản thân và chỉ sửa/xóa khi đang Pending.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchRecords(true)}
            disabled={refreshing}
            title="Đồng bộ dữ liệu mới nhất"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-700 active:scale-[0.99] sm:flex-initial"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Tạo mới</span>
          </button>
        </div>
      </div>

      {/* Quick Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          const isSelected =
            statusFilter === card.filterValue && (card.filterValue !== '' || !statusFilter);
          return (
            <button
              key={card.key}
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === card.filterValue ? '' : card.filterValue))
              }
              className={`group flex flex-col justify-between rounded-2xl border bg-white p-4 text-left shadow-xs transition-all hover:shadow-md sm:p-5 dark:bg-slate-900 ${
                isSelected && card.filterValue !== ''
                  ? `ring-2 ${card.activeRing}`
                  : 'border-slate-200/80 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                  {card.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {card.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Solving Skill 10/10 Accumulation Reminder & Quick Merge Banner */}
      {(() => {
        const showTeamReadyBanner =
          isReviewer && !creatorFilter && readyToMergeMembers.length > 0;
        const showFocusedBanner =
          focusedSsSummary &&
          focusedSsSummary.totalScore > 0 &&
          (!showTeamReadyBanner ||
            !readyToMergeMembers.some((m) => m.email === focusedSsSummary.email));

        if (!showTeamReadyBanner && !showFocusedBanner) return null;

        return (
          <div className="space-y-3">
            {showTeamReadyBanner && (
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white p-4 shadow-xs dark:border-emerald-900/70 dark:from-emerald-950/50 dark:via-teal-950/30 dark:to-slate-900">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                        Có {readyToMergeMembers.length} thành viên đã tích lũy đủ ≥ 10/10 Solving
                        Skill!
                      </h3>
                      <p className="mt-0.5 text-xs text-emerald-700/90 dark:text-emerald-300/80">
                        Bấm vào thành viên bên dưới để gom các mục lẻ thành 1 bản ghi 10/10 hoàn
                        chỉnh (kèm toàn bộ ticket) để xử lý ngay.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {readyToMergeMembers.map((member) => (
                    <button
                      key={member.email}
                      type="button"
                      onClick={() =>
                        setMergeTargetOwner({ name: member.name, email: member.email })
                      }
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/80 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 shadow-xs transition-all hover:bg-emerald-600 hover:text-white dark:border-emerald-800 dark:bg-slate-900/90 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{member.name}</span>
                      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300">
                        {member.totalScore}/10 ({member.records.length} mục)
                      </span>
                      <span>• Gom ngay</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showFocusedBanner && focusedSsSummary && (
              <div
                className={`rounded-2xl border p-4 shadow-xs ${
                  focusedSsSummary.totalScore >= 10
                    ? 'border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white dark:border-emerald-900/70 dark:from-emerald-950/50 dark:via-teal-950/30 dark:to-slate-900'
                    : 'border-indigo-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        focusedSsSummary.totalScore >= 10
                          ? 'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'
                          : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400'
                      }`}
                    >
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-sm font-bold ${
                            focusedSsSummary.totalScore >= 10
                              ? 'text-emerald-900 dark:text-emerald-200'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {focusedSsSummary.totalScore >= 10
                            ? `Đã đủ 10/10 Solving Skill! (${focusedSsSummary.totalScore}/10 từ ${focusedSsSummary.records.length} mục lẻ)`
                            : `Tích lũy Solving Skill lẻ${isReviewer && creatorFilter ? ` (${focusedSsSummary.name})` : ''}: ${focusedSsSummary.totalScore}/10`}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {focusedSsSummary.approvedScore > 0 && (
                            <span className="rounded-md bg-emerald-100/90 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                              Approved: {focusedSsSummary.approvedScore}/10
                            </span>
                          )}
                          {focusedSsSummary.pendingScore > 0 && (
                            <span className="rounded-md bg-amber-100/90 px-2 py-0.5 font-semibold text-amber-700 dark:bg-amber-950/80 dark:text-amber-300">
                              Pending: {focusedSsSummary.pendingScore}/10
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {focusedSsSummary.totalScore >= 10
                          ? 'Bạn đã tích lũy đủ 10/10 Solving Skill (1.0). Bấm nút bên cạnh để gom các mục lẻ kèm toàn bộ link ticket thành 1 mục 10/10 để xử lý luôn.'
                          : `Còn thiếu ${10 - focusedSsSummary.totalScore}/10 nữa để đạt đủ 1 Solving Skill hoàn chỉnh (10/10).`}
                      </p>
                      <div className="mt-2 h-2 w-full max-w-md overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            focusedSsSummary.totalScore >= 10 ? 'bg-emerald-500' : 'bg-indigo-500'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.round((focusedSsSummary.totalScore / 10) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {(focusedSsSummary.totalScore >= 10 || focusedSsSummary.records.length >= 2) && (
                    <button
                      type="button"
                      onClick={() =>
                        setMergeTargetOwner({
                          name: focusedSsSummary.name,
                          email: focusedSsSummary.email,
                        })
                      }
                      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xs transition-all ${
                        focusedSsSummary.totalScore >= 10
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/70'
                      }`}
                    >
                      <Layers className="h-4 w-4" />
                      <span>
                        {focusedSsSummary.totalScore >= 10
                          ? 'Gom đủ 10/10 để xử lý'
                          : 'Gom mục lẻ'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {/* Multi-select Category Pills (pick 1 or multiple at once!) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Loại:</span>
          <button
            type="button"
            onClick={() => setSelectedCategories([])}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              selectedCategories.length === 0
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            Tất cả
          </button>
          {RECORD_CATEGORIES.map((cat) => {
            const active = selectedCategories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                <span>{cat}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search */}
          <div
            className={`relative sm:col-span-2 ${isReviewer ? 'lg:col-span-4' : 'lg:col-span-6'}`}
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isReviewer
                  ? 'Tìm vấn đề, ID, dịch vụ, người tạo...'
                  : 'Tìm vấn đề, ID, dịch vụ của bạn...'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
          </div>

          {/* Employee filter — ONLY shown for Leader & Admin */}
          {isReviewer && (
            <div className="lg:col-span-3">
              <select
                aria-label="Lọc theo tên nhân viên"
                value={creatorFilter}
                onChange={(e) => setCreatorFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:bg-slate-800"
              >
                <option value="">Tất cả nhân viên</option>
                {creators.map((c) => (
                  <option key={c.email} value={c.email}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Status filter */}
          <div className="lg:col-span-2">
            <select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:bg-slate-800"
            >
              <option value="">Tất cả trạng thái</option>
              {RECORD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Date range */}
          <div
            className={`grid grid-cols-2 gap-2 ${isReviewer ? 'sm:col-span-2' : 'sm:col-span-1'} lg:col-span-3`}
          >
            <input
              type="date"
              aria-label="Từ ngày"
              title="Từ ngày"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:focus:bg-slate-800"
            />
            <input
              type="date"
              aria-label="Đến ngày"
              title="Đến ngày"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:focus:bg-slate-800"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Đang hiển thị{' '}
              <strong className="text-slate-800 dark:text-slate-100">{records.length}</strong> /{' '}
              {allRecords.length} bản ghi
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              <FilterX className="h-3.5 w-3.5" />
              Xóa bộ lọc
            </button>
          </div>
        )}
      </div>

      {/* Records List: Loading / Empty / Desktop Table + Mobile Cards */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Đang tải dữ liệu...</p>
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <Layers className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-semibold text-slate-800 dark:text-slate-100">
            {hasActiveFilters ? 'Không tìm thấy bản ghi phù hợp' : 'Chưa có dữ liệu nào'}
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {hasActiveFilters
              ? 'Hãy thử thay đổi từ khóa hoặc xóa bớt điều kiện lọc.'
              : 'Nhấn nút "Tạo mới" để thêm mục đầu tiên.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FilterX className="h-4 w-4" />
              Xóa bộ lọc
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Tạo mới ngay
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table (xl+) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs xl:block dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50/80 dark:bg-slate-800/60">
                  <tr>
                    <th className="min-w-[280px] px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Nội dung / Phân loại
                    </th>
                    <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Người tạo
                    </th>
                    <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Trạng thái
                    </th>
                    <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Ngày tạo
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                  {records.map((rec) => {
                    const canModify = canEditOrDeleteRecord(user, rec);
                    const canResubmit =
                      rec.status === 'Denied' &&
                      rec.created_by_email.toLowerCase() === user.email.toLowerCase();
                    const isBusy = reviewingId === rec.id;
                    const ssTickets =
                      rec.category === 'Solving Skill'
                        ? parseSolvingSkillTickets(rec.ticket_url, rec.ss_score)
                        : [];
                    const mergedCount = extractMergedSourceIds(rec.description).length;
                    const isAlreadyMerged = alreadyMergedIds.has(rec.id);
                    const cleanDesc = stripMergedMarker(rec.description);

                    return (
                      <tr
                        key={rec.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-4 align-top">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-start gap-2">
                              <button
                                type="button"
                                onClick={() => setViewingRecord(rec)}
                                className="text-left text-sm font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                              >
                                {rec.title}
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                                {rec.category}
                              </span>
                              {rec.case_id && (
                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  #{rec.case_id}
                                </span>
                              )}
                              {rec.service && (
                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {rec.service}
                                </span>
                              )}
                              {rec.is_solved && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                                  <Check className="h-3 w-3" />
                                  Solved
                                </span>
                              )}
                              {rec.images && rec.images.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxState({
                                      images: rec.images!,
                                      index: 0,
                                      title: rec.title,
                                    })
                                  }
                                  title="Bấm để xem ảnh đính kèm"
                                  className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/70"
                                >
                                  <ImageIcon className="h-3 w-3" />
                                  {rec.images.length} ảnh
                                </button>
                              )}
                              {rec.ss_score && rec.category === 'Solving Skill' && (
                                <span className="inline-flex items-center rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                                  {rec.ss_score}
                                </span>
                              )}
                              {mergedCount > 0 && (
                                <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  Gom từ {mergedCount} mục
                                </span>
                              )}
                              {isAlreadyMerged && (
                                <span className="inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                                  Đã gom 10/10
                                </span>
                              )}
                              {rec.doc_url && (
                                <a
                                  href={
                                    /^https?:\/\//i.test(rec.doc_url)
                                      ? rec.doc_url
                                      : `https://${rec.doc_url}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:underline dark:bg-emerald-950/60 dark:text-emerald-300"
                                >
                                  Link Doc / Clip
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {rec.category === 'Solving Skill' && ssTickets.length > 1 ? (
                                <button
                                  type="button"
                                  onClick={() => setViewingRecord(rec)}
                                  className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/70"
                                >
                                  <span>{ssTickets.length} Tickets</span>
                                  <ExternalLink className="h-3 w-3" />
                                </button>
                              ) : rec.ticket_url ? (
                                <a
                                  href={
                                    /^https?:\/\//i.test(
                                      ssTickets[0]?.url || rec.ticket_url
                                    )
                                      ? ssTickets[0]?.url || rec.ticket_url
                                      : `https://${ssTickets[0]?.url || rec.ticket_url}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:underline dark:bg-sky-950/60 dark:text-sky-300"
                                >
                                  Ticket
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : null}
                            </div>
                            {cleanDesc && (
                              <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                                {cleanDesc}
                              </p>
                            )}
                            {rec.status === 'Denied' && rec.reject_reason && (
                              <div className="mt-1 flex items-start gap-1.5 rounded-lg border border-rose-200/70 bg-rose-50/70 px-2.5 py-1.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                                <MessageSquareWarning className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
                                <span>
                                  <strong className="font-semibold">Lý do:</strong>{' '}
                                  {rec.reject_reason}
                                </span>
                              </div>
                            )}
                            {canResubmit && (
                              <div className="mt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenResubmit(rec)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 transition-colors hover:bg-indigo-600 hover:text-white dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800/80 dark:hover:bg-indigo-600 dark:hover:text-white"
                                >
                                  <CopyPlus className="h-3.5 w-3.5" />
                                  <span>Tạo lại yêu cầu mới</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {getInitials(rec.created_by_name)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                                {rec.created_by_name}
                              </p>
                              <p className="text-xs text-slate-400 dark:text-slate-500">
                                {rec.created_by_email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={rec.status} />
                            {rec.reviewed_by_name && (
                              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                bởi {rec.reviewed_by_name}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-slate-600 dark:text-slate-400">
                          <div>{formatDateTime(rec.created_at)}</div>
                          {rec.updated_at !== rec.created_at && (
                            <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                              Sửa: {formatDateTime(rec.updated_at)}
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isReviewer && rec.status === 'Pending' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleQuickApprove(rec)}
                                  title="Approve (Duyệt)"
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 transition-colors hover:bg-emerald-600 hover:text-white disabled:opacity-50 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/80 dark:hover:bg-emerald-600 dark:hover:text-white"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setDenyingRecord(rec)}
                                  title="Deny (Từ chối)"
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-50 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800/80 dark:hover:bg-rose-600 dark:hover:text-white"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  <span>Deny</span>
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => setViewingRecord(rec)}
                              title="Xem chi tiết"
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            {canModify && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(rec)}
                                  title="Sửa"
                                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-400"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingRecord(rec)}
                                  title="Xóa"
                                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/70 dark:hover:text-rose-400"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile, Tablet & Half-Screen Card Layout (< xl) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
            {records.map((rec) => {
              const canModify = canEditOrDeleteRecord(user, rec);
              const canResubmit =
                rec.status === 'Denied' &&
                rec.created_by_email.toLowerCase() === user.email.toLowerCase();
              const isBusy = reviewingId === rec.id;
              const ssTickets =
                rec.category === 'Solving Skill'
                  ? parseSolvingSkillTickets(rec.ticket_url, rec.ss_score)
                  : [];
              const mergedCount = extractMergedSourceIds(rec.description).length;
              const isAlreadyMerged = alreadyMergedIds.has(rec.id);
              const cleanDesc = stripMergedMarker(rec.description);

              return (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                        {rec.category}
                      </span>
                      {rec.case_id && (
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          #{rec.case_id}
                        </span>
                      )}
                      {rec.service && (
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {rec.service}
                        </span>
                      )}
                      {rec.images && rec.images.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxState({
                              images: rec.images!,
                              index: 0,
                              title: rec.title,
                            })
                          }
                          title="Bấm để xem ảnh đính kèm"
                          className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/70"
                        >
                          <ImageIcon className="h-3 w-3" />
                          {rec.images.length} ảnh
                        </button>
                      )}
                      {rec.ss_score && rec.category === 'Solving Skill' && (
                        <span className="inline-flex items-center rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                          {rec.ss_score}
                        </span>
                      )}
                      {mergedCount > 0 && (
                        <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Gom từ {mergedCount} mục
                        </span>
                      )}
                      {isAlreadyMerged && (
                        <span className="inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                          Đã gom 10/10
                        </span>
                      )}
                      {rec.doc_url && (
                        <a
                          href={
                            /^https?:\/\//i.test(rec.doc_url)
                              ? rec.doc_url
                              : `https://${rec.doc_url}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:underline dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          Doc / Clip
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {rec.category === 'Solving Skill' && ssTickets.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/70"
                        >
                          <span>{ssTickets.length} Tickets</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      ) : rec.ticket_url ? (
                        <a
                          href={
                            /^https?:\/\//i.test(ssTickets[0]?.url || rec.ticket_url)
                              ? ssTickets[0]?.url || rec.ticket_url
                              : `https://${ssTickets[0]?.url || rec.ticket_url}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:underline dark:bg-sky-950/60 dark:text-sky-300"
                        >
                          Ticket
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                    <StatusBadge status={rec.status} />
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewingRecord(rec)}
                    className="mt-2 block text-left text-base font-semibold leading-snug text-slate-900 dark:text-white"
                  >
                    {rec.title}
                  </button>

                  {cleanDesc && (
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {cleanDesc}
                    </p>
                  )}

                  {rec.status === 'Denied' && rec.reject_reason && (
                    <div className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-rose-200/70 bg-rose-50/70 p-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                      <MessageSquareWarning className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
                      <span>
                        <strong className="font-semibold">Lý do:</strong> {rec.reject_reason}
                      </span>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <div className="min-w-0 truncate">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {rec.created_by_name}
                      </span>
                    </div>
                    <span className="shrink-0">{formatDateTime(rec.created_at)}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {isReviewer && rec.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleQuickApprove(rec)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setDenyingRecord(rec)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Deny
                        </button>
                      </>
                    )}

                    {canResubmit && (
                      <button
                        type="button"
                        onClick={() => handleOpenResubmit(rec)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <CopyPlus className="h-3.5 w-3.5" />
                        Tạo lại yêu cầu mới
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setViewingRecord(rec)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Xem
                    </button>

                    {canModify && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(rec)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-400"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRecord(rec)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modals */}
      <RecordFormModal
        open={formOpen}
        user={user}
        record={editingRecord}
        cloneFrom={cloningRecord}
        submitting={formSubmitting}
        onSubmit={handleFormSubmit}
        onClose={() => {
          setFormOpen(false);
          setEditingRecord(null);
          setCloningRecord(null);
        }}
      />

      <DenyModal
        record={denyingRecord}
        submitting={reviewingId !== null}
        onConfirm={handleConfirmDeny}
        onClose={() => setDenyingRecord(null)}
      />

      <RecordDetailModal
        record={viewingRecord}
        user={user}
        onClose={() => setViewingRecord(null)}
        onEdit={handleOpenEdit}
        onDelete={setDeletingRecord}
        onApprove={handleQuickApprove}
        onDeny={setDenyingRecord}
        onResubmit={handleOpenResubmit}
      />

      <ConfirmModal
        open={Boolean(deletingRecord)}
        title="Xóa bản ghi này?"
        description={
          deletingRecord
            ? `Bạn có chắc chắn muốn xóa bản ghi "${deletingRecord.title}"? Hành động này không thể hoàn tác.`
            : ''
        }
        confirmLabel="Xóa bản ghi"
        loading={false}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingRecord(null)}
      />

      <SolvingSkillMergeModal
        open={Boolean(mergeTargetOwner)}
        user={user}
        targetOwner={mergeTargetOwner}
        candidates={mergeCandidates}
        submitting={mergeSubmitting}
        onConfirm={handleConfirmMerge}
        onClose={() => setMergeTargetOwner(null)}
      />

      {lightboxState && (
        <ImageLightbox
          images={lightboxState.images}
          initialIndex={lightboxState.index}
          title={lightboxState.title}
          onClose={() => setLightboxState(null)}
        />
      )}
    </div>
  );
}
