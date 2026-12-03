import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  RECORD_CATEGORIES,
  RECORD_STATUSES,
  isManagerOrAdmin,
  type DataRecord,
  type RecordStatus,
  type User,
} from '../../shared/types';

interface RecordFormModalProps {
  open: boolean;
  user: User;
  record: DataRecord | null;
  submitting: boolean;
  onSubmit: (payload: {
    title: string;
    category: string;
    description: string;
    status?: RecordStatus;
    reject_reason?: string | null;
  }) => Promise<void>;
  onClose: () => void;
}

export function RecordFormModal({
  open,
  user,
  record,
  submitting,
  onSubmit,
  onClose,
}: RecordFormModalProps) {
  const isEditing = Boolean(record);
  const canEditStatus = isEditing && isManagerOrAdmin(user.role);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(RECORD_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<RecordStatus>('Pending');
  const [rejectReason, setRejectReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (record) {
      setTitle(record.title);
      setCategory(record.category || RECORD_CATEGORIES[0]);
      setDescription(record.description || '');
      setStatus(record.status);
      setRejectReason(record.reject_reason || '');
    } else {
      setTitle('');
      setCategory(RECORD_CATEGORIES[0]);
      setDescription('');
      setStatus('Pending');
      setRejectReason('');
    }
    setError(null);
  }, [open, record]);

  if (!open) return null;

  const categories = RECORD_CATEGORIES.includes(category)
    ? RECORD_CATEGORIES
    : [category, ...RECORD_CATEGORIES];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề / nội dung công việc.');
      return;
    }
    setError(null);

    try {
      await onSubmit({
        title: title.trim(),
        category,
        description: description.trim(),
        ...(canEditStatus
          ? {
              status,
              reject_reason: status === 'Denied' ? rejectReason.trim() || null : null,
            }
          : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu dữ liệu.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {isEditing ? 'Chỉnh sửa dữ liệu' : 'Tạo mới dữ liệu'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isEditing
                ? `Người tạo: ${record?.created_by_name}`
                : `Tự động gắn người tạo: ${user.name} • Trạng thái mặc định: Pending`}
            </p>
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

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="record-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Tiêu đề / Nội dung công việc <span className="text-rose-500">*</span>
            </label>
            <input
              id="record-title"
              type="text"
              required
              maxLength={250}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Cập nhật báo cáo khách hàng tuần này..."
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="record-category"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Phân loại <span className="text-rose-500">*</span>
            </label>
            <select
              id="record-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="record-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Chi tiết / Ghi chú
            </label>
            <textarea
              id="record-description"
              rows={4}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nhập thông tin chi tiết, link tài liệu hoặc ghi chú bổ sung..."
              className="mt-1.5 block w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          {canEditStatus && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              <div>
                <label
                  htmlFor="record-status"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >
                  Trạng thái duyệt (Manager / Admin)
                </label>
                <select
                  id="record-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RecordStatus)}
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {RECORD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {status === 'Denied' && (
                <div>
                  <label
                    htmlFor="record-reject-reason"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Lý do từ chối
                  </label>
                  <input
                    id="record-reject-reason"
                    type="text"
                    maxLength={1000}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Nhập lý do từ chối ngắn gọn..."
                    className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Tạo bản ghi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
