import { useState } from 'react';
import {
  X,
  Calendar,
  User as UserIcon,
  Tag,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  ExternalLink,
  Image as ImageIcon,
  Check,
  ZoomIn,
  CopyPlus,
} from 'lucide-react';
import {
  canEditOrDeleteRecord,
  extractMergedSourceIds,
  isManagerOrAdmin,
  parseSolvingSkillTickets,
  stripMergedMarker,
  type DataRecord,
  type User,
} from '../../shared/types';
import { StatusBadge } from './Badges';
import { formatDateTime } from '../lib/format';
import { ImageLightbox } from './ImageLightbox';

interface RecordDetailModalProps {
  record: DataRecord | null;
  user: User;
  onClose: () => void;
  onEdit: (record: DataRecord) => void;
  onDelete: (record: DataRecord) => void;
  onApprove: (record: DataRecord) => void;
  onDeny: (record: DataRecord) => void;
  onResubmit: (record: DataRecord) => void;
}

export function RecordDetailModal({
  record,
  user,
  onClose,
  onEdit,
  onDelete,
  onApprove,
  onDeny,
  onResubmit,
}: RecordDetailModalProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (!record) return null;

  const isReviewer = isManagerOrAdmin(user.role);
  const canModify = canEditOrDeleteRecord(user, record);
  const canResubmit =
    record.status === 'Denied' &&
    record.created_by_email.toLowerCase() === user.email.toLowerCase();
  const images = Array.isArray(record.images) ? record.images : [];
  const ssTickets =
    record.category === 'Solving Skill'
      ? parseSolvingSkillTickets(record.ticket_url, record.ss_score)
      : [];
  const mergedSourceIds = extractMergedSourceIds(record.description);
  const cleanDescription = stripMergedMarker(record.description);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={record.status} />
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                <Tag className="h-3 w-3" />
                {record.category}
              </span>
              {record.case_id && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  #{record.case_id}
                </span>
              )}
              {record.is_solved && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <Check className="h-3 w-3" />
                  Đã Solve Ticket
                </span>
              )}
              {mergedSourceIds.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
                  Gom từ {mergedSourceIds.length} mục lẻ
                </span>
              )}
            </div>
            <h2 className="text-lg font-semibold leading-snug text-slate-900 dark:text-white">
              {record.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Structured Metadata Grid */}
          {(record.criteria ||
            record.service ||
            record.ss_score ||
            record.doc_url ||
            record.ticket_url) && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
              {record.criteria && (
                <div>
                  <span className="block text-slate-400 dark:text-slate-500">Tiêu chí</span>
                  <span className="mt-0.5 block font-semibold text-slate-800 dark:text-slate-100">
                    {record.criteria}
                  </span>
                </div>
              )}
              {record.service && (
                <div>
                  <span className="block text-slate-400 dark:text-slate-500">Dịch vụ</span>
                  <span className="mt-0.5 block font-semibold text-slate-800 dark:text-slate-100">
                    {record.service}
                  </span>
                </div>
              )}
              {record.ss_score && (
                <div>
                  <span className="block text-slate-400 dark:text-slate-500">
                    Loại Solving Skill
                  </span>
                  <span className="mt-0.5 block font-semibold text-indigo-600 dark:text-indigo-400">
                    {record.ss_score}
                  </span>
                </div>
              )}
              {record.doc_url && (
                <div className="border-t border-slate-200/70 pt-2.5 sm:col-span-3 dark:border-slate-700/70">
                  <span className="block text-slate-400 dark:text-slate-500">
                    Link Doc / Clip
                  </span>
                  <a
                    href={
                      /^https?:\/\//i.test(record.doc_url)
                        ? record.doc_url
                        : `https://${record.doc_url}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 break-all font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <span>{record.doc_url}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              )}
              {record.category === 'Solving Skill' && ssTickets.length > 0 ? (
                <div className="border-t border-slate-200/70 pt-2.5 sm:col-span-3 dark:border-slate-700/70">
                  <span className="block text-slate-400 dark:text-slate-500">
                    Ticket Solving Skill ({ssTickets.length} ticket)
                  </span>
                  <div className="mt-1.5 space-y-1.5">
                    {ssTickets.map((t, idx) => (
                      <div
                        key={`${idx}-${t.url}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 dark:border-slate-700/70 dark:bg-slate-900/70"
                      >
                        <a
                          href={/^https?:\/\//i.test(t.url) ? t.url : `https://${t.url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-w-0 flex-1 items-center gap-1.5 break-all font-medium text-sky-600 hover:underline dark:text-sky-400"
                        >
                          <span className="shrink-0 font-mono text-[11px] text-slate-400">
                            #{idx + 1}
                          </span>
                          <span className="truncate">{t.url}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                        <span className="shrink-0 rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
                          {t.score}/10 SS
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : record.ticket_url ? (
                <div className="border-t border-slate-200/70 pt-2.5 sm:col-span-3 dark:border-slate-700/70">
                  <span className="block text-slate-400 dark:text-slate-500">
                    Ticket tài liệu
                  </span>
                  <a
                    href={
                      /^https?:\/\//i.test(record.ticket_url)
                        ? record.ticket_url
                        : `https://${record.ticket_url}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 break-all font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    <span>{record.ticket_url}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              ) : null}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Leader phản hồi / Ghi chú
            </h3>
            <div className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
              {cleanDescription || (
                <span className="italic text-slate-400 dark:text-slate-500">
                  Không có ghi chú chi tiết.
                </span>
              )}
            </div>
          </div>

          {images.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                <ImageIcon className="h-3.5 w-3.5" />
                Ảnh đính kèm ({images.length}) — bấm để phóng to / xoay / tải
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((src, idx) => (
                  <button
                    key={`${idx}-${src.slice(0, 32)}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-left dark:border-slate-700 dark:bg-slate-800"
                  >
                    <img
                      src={src}
                      alt={`Ảnh minh chứng ${idx + 1}`}
                      className="aspect-video w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white">
                        <ZoomIn className="h-3.5 w-3.5" />
                        Xem lớn
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {record.status === 'Denied' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/40">
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                Lý do từ chối
              </p>
              <p className="mt-1 text-sm text-rose-900 dark:text-rose-200">
                {record.reject_reason || 'Không ghi chú lý do cụ thể.'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4 text-xs text-slate-600 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
            <div className="flex items-start gap-2">
              <UserIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <div>
                <span className="block text-slate-400 dark:text-slate-500">Người tạo</span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {record.created_by_name}
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {record.created_by_email}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <div>
                <span className="block text-slate-400 dark:text-slate-500">Thời gian tạo</span>
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {formatDateTime(record.created_at)}
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Cập nhật: {formatDateTime(record.updated_at)}
                </span>
              </div>
            </div>
            {record.reviewed_by_name && (
              <div className="border-t border-slate-200/70 pt-2.5 sm:col-span-2 dark:border-slate-800">
                <span className="text-slate-400 dark:text-slate-500">Người xử lý: </span>
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {record.reviewed_by_name}
                </span>
                <span className="text-slate-400 dark:text-slate-500">
                  {' '}
                  • {formatDateTime(record.reviewed_at)}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/30">
          <div className="flex flex-wrap items-center gap-2">
            {isReviewer && record.status === 'Pending' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onApprove(record);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDeny(record);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
                >
                  <XCircle className="h-4 w-4" />
                  Deny
                </button>
              </>
            )}

            {canResubmit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onResubmit(record);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
              >
                <CopyPlus className="h-4 w-4" />
                Tạo lại yêu cầu mới
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {canModify && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(record);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Sửa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(record);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>

      {lightboxIndex !== null && images.length > 0 && (
        <ImageLightbox
          images={images}
          initialIndex={lightboxIndex}
          title={record.title}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}
