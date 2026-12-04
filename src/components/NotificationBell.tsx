import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  XCircle,
  MessageSquareText,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import type { NotificationSummary, RecordStatus, UserRole } from '../../shared/types';
import type { ActiveTab } from './Header';

interface NotificationBellProps {
  role: UserRole;
  summary: NotificationSummary;
  onNavigate: (tab: ActiveTab, statusFilter?: RecordStatus | '') => void;
}

export function NotificationBell({ role, summary, onNavigate }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const isAdmin = role === 'Admin';
  const isLeader = role === 'Leader';
  const badgeText = summary.totalBadge > 99 ? '99+' : String(summary.totalBadge);

  function go(tab: ActiveTab, statusFilter?: RecordStatus | '') {
    setOpen(false);
    onNavigate(tab, statusFilter);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Thông báo công việc cần làm & đang chờ"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <Bell className="h-4 w-4" />
        {summary.totalBadge > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Thông báo & Việc cần làm
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tổng cộng{' '}
                <strong className="text-slate-800 dark:text-slate-100">
                  {summary.totalBadge}
                </strong>{' '}
                mục đang cần xử lý / chờ duyệt
              </p>
            </div>
          </div>

          <div className="max-h-[70vh] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {/* 1. Admin / Leader: Pending records to review */}
            {(isAdmin || isLeader) && (
              <button
                type="button"
                onClick={() => go('records', 'Pending')}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Doc / Clip / SS chờ duyệt
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {summary.pendingRecords > 0
                        ? `Có ${summary.pendingRecords} mục đang chờ bạn duyệt`
                        : 'Không còn mục nào chờ duyệt'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      summary.pendingRecords > 0
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {summary.pendingRecords}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </div>
              </button>
            )}

            {/* 2. User: Denied records needing resubmission */}
            {!isAdmin && !isLeader && (
              <>
                <button
                  type="button"
                  onClick={() => go('records', 'Denied')}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400">
                      <XCircle className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        Bị từ chối — Cần chỉnh & gửi lại
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {summary.deniedRecords > 0
                          ? `Có ${summary.deniedRecords} mục cần xem lý do & tạo lại`
                          : 'Không có mục nào bị từ chối'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        summary.deniedRecords > 0
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {summary.deniedRecords}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => go('records', 'Pending')}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        Đang chờ Leader / Admin duyệt
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {summary.pendingRecords > 0
                          ? `${summary.pendingRecords} mục của bạn đang ở trạng thái Pending`
                          : 'Không có mục nào đang chờ duyệt'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        summary.pendingRecords > 0
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {summary.pendingRecords}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </button>
              </>
            )}

            {/* 3. Feedbacks */}
            <button
              type="button"
              onClick={() => go('feedback')}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                  <MessageSquareText className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {isAdmin ? 'Góp ý từ team chờ phản hồi' : 'Góp ý của bạn gửi Admin'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {isAdmin
                      ? summary.openFeedbacks > 0
                        ? `Có ${summary.openFeedbacks} góp ý chưa được trả lời`
                        : 'Đã phản hồi hết tất cả góp ý'
                      : `${summary.openFeedbacks} đang chờ • ${summary.repliedFeedbacks} đã có phản hồi`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    summary.openFeedbacks > 0
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {summary.openFeedbacks}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>

            {/* Quick preview of latest actionable items */}
            {summary.totalBadge === 0 && (
              <div className="flex items-center gap-2.5 bg-emerald-50/50 px-4 py-3 text-xs text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Tuyệt vời! Bạn không còn việc tồn đọng nào cần xử lý.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
