import { X, Calendar, User as UserIcon, Tag, CheckCircle2, XCircle, Pencil, Trash2 } from 'lucide-react';
import {
  canEditOrDeleteRecord,
  isManagerOrAdmin,
  type DataRecord,
  type User,
} from '../../shared/types';
import { StatusBadge } from './Badges';
import { formatDateTime } from '../lib/format';

interface RecordDetailModalProps {
  record: DataRecord | null;
  user: User;
  onClose: () => void;
  onEdit: (record: DataRecord) => void;
  onDelete: (record: DataRecord) => void;
  onApprove: (record: DataRecord) => void;
  onDeny: (record: DataRecord) => void;
}

export function RecordDetailModal({
  record,
  user,
  onClose,
  onEdit,
  onDelete,
  onApprove,
  onDeny,
}: RecordDetailModalProps) {
  if (!record) return null;

  const isReviewer = isManagerOrAdmin(user.role);
  const canModify = canEditOrDeleteRecord(user, record);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={record.status} />
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                <Tag className="h-3 w-3" />
                {record.category}
              </span>
            </div>
            <h2 className="text-lg font-semibold leading-snug text-slate-900">{record.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Chi tiết / Ghi chú
            </h3>
            <div className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-700">
              {record.description || <span className="italic text-slate-400">Không có ghi chú chi tiết.</span>}
            </div>
          </div>

          {record.status === 'Denied' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
                Lý do từ chối
              </p>
              <p className="mt-1 text-sm text-rose-900">
                {record.reject_reason || 'Không ghi chú lý do cụ thể.'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4 text-xs text-slate-600 sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <UserIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <span className="block text-slate-400">Người tạo</span>
                <span className="font-semibold text-slate-800">{record.created_by_name}</span>
                <span className="block text-[11px] text-slate-500">{record.created_by_email}</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <span className="block text-slate-400">Thời gian tạo</span>
                <span className="font-medium text-slate-800">{formatDateTime(record.created_at)}</span>
                <span className="block text-[11px] text-slate-500">
                  Cập nhật: {formatDateTime(record.updated_at)}
                </span>
              </div>
            </div>
            {record.reviewed_by_name && (
              <div className="sm:col-span-2 border-t border-slate-200/70 pt-2.5">
                <span className="text-slate-400">Người xử lý: </span>
                <span className="font-medium text-slate-800">{record.reviewed_by_name}</span>
                <span className="text-slate-400"> • {formatDateTime(record.reviewed_at)}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {isReviewer && (
              <>
                {record.status !== 'Approved' && (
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
                )}
                {record.status !== 'Denied' && (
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
                )}
              </>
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
