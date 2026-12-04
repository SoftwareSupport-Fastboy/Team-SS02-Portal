import { AlertCircle, Wrench } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  error?: string | null;
  verifying?: boolean;
  onGoogleSignIn: () => void;
}

export function LoginScreen({
  error,
  verifying = false,
  onGoogleSignIn,
}: LoginScreenProps) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 dark:bg-slate-950">
      {/* Subtle minimalist ambient background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.12), transparent 45%), radial-gradient(circle at 80% 80%, rgba(14, 165, 233, 0.12), transparent 45%)',
        }}
      />

      <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/50 sm:p-10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-14 w-14 drop-shadow-md" />

          <span className="mt-5 inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
            TEAM SS-02 • INTERNAL PORTAL
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Hỗ Trợ Team SS-02
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Đăng nhập bằng tài khoản Google công ty để truy cập không gian làm việc nội bộ của team
            SS-02.
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-left text-xs leading-relaxed text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
            <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Chưa cấu hình{' '}
              <code className="rounded bg-white/80 px-1 py-0.5 font-mono dark:bg-slate-900/80">
                VITE_SUPABASE_URL
              </code>{' '}
              và{' '}
              <code className="rounded bg-white/80 px-1 py-0.5 font-mono dark:bg-slate-900/80">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              trong GitHub Variables hoặc file <code className="font-mono">.env</code>.
            </span>
          </div>
        )}

        {error && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-left text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-8">
          <button
            type="button"
            disabled={verifying || !isSupabaseConfigured}
            onClick={onGoogleSignIn}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition-all hover:border-slate-400 hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-700"
          >
            {verifying ? (
              <>
                <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent" />
                <span>Đang chuyển tới Google...</span>
              </>
            ) : (
              <>
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.29A7.12 7.12 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Đăng nhập với Google</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-6 space-y-2 text-center text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          <p className="font-medium text-slate-500 dark:text-slate-400">
            Tự động lưu phiên đăng nhập trên thiết bị này (30 ngày) cho đến khi bạn bấm Đăng xuất.
          </p>
          <p>
            Chỉ các email được cấp quyền trong danh sách Whitelist mới có thể truy cập hệ thống.
          </p>
        </div>
      </div>
    </div>
  );
}
