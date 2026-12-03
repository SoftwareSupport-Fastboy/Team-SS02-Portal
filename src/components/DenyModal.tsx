import { useEffect, useState, type FormEvent } from 'react';
import { XCircle, X } from 'lucide-react';
import type { DataRecord } from '../../shared/types';

interface DenyModalProps {
  record: DataRecord | null;
  submitting: boolean;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}

const QUICK_REASONS = [
  'Thiếu thông tin chi tiết',
  'Sai định dạng / dữ liệu chưa chính xác',
  'Trùng lặp với bản ghi khác',
];

export function DenyModal({ record, submitting, onConfirm, onClose }: DenyModalProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (record) {
      setReason(record.reject_reason || '');
    }
  }, [record]);

  if (!record) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onConfirm(reason.trim());
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Từ chối bản ghi (Deny)
              </h3>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                {record.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="deny-reason"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Lý do từ chối{' '}
              <span className="font-normal text-slate-400 dark:text-slate-500">
                (không bắt buộc)
              </span>
            </label>
            <textarea
              id="deny-reason"
              rows={3}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Nhập lý do từ chối ngắn gọn để thành viên nắm thông tin..."
              className="mt-1.5 block w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              autoFocus
            />

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  onClick={() => setReason(qr)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                >
                  + {qr}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? 'Đang xử lý...' : 'Xác nhận Deny'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
