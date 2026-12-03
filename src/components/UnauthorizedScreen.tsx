import { ShieldOff, LogOut } from 'lucide-react';

interface UnauthorizedScreenProps {
  email?: string;
  onLogout: () => void;
  loggingOut?: boolean;
}

export function UnauthorizedScreen({
  email,
  onLogout,
  loggingOut = false,
}: UnauthorizedScreenProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-200/50 sm:p-10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-900/60">
          <ShieldOff className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-white">
          Chưa được cấp quyền truy cập
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Tài khoản của bạn chưa được cấp quyền truy cập hệ thống nội bộ. Vui lòng liên hệ Admin hoặc
          Manager.
        </p>

        {email && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-400">
            Email đang đăng nhập:{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-100">{email}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          <LogOut className="h-4 w-4" />
          <span>{loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
        </button>
      </div>
    </div>
  );
}
