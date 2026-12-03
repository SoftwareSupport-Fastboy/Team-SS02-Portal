import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Wrench } from 'lucide-react';
import { APPS_SCRIPT_URL, GOOGLE_CLIENT_ID } from '../lib/api';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  error?: string | null;
  verifying?: boolean;
  isDark?: boolean;
  onGoogleCredential: (idToken: string) => void;
}

export function LoginScreen({
  error,
  verifying = false,
  isDark = false,
  onGoogleCredential,
}: LoginScreenProps) {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const callbackRef = useRef(onGoogleCredential);
  const [gisReady, setGisReady] = useState(false);
  const [gisLoadError, setGisLoadError] = useState(false);

  callbackRef.current = onGoogleCredential;

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;

    function initGoogleButton() {
      if (cancelled) return;
      const gsi = window.google?.accounts?.id;
      const container = buttonContainerRef.current;

      if (!gsi || !container) {
        attempts += 1;
        if (attempts > 60) {
          setGisLoadError(true);
          return;
        }
        setTimeout(initGoogleButton, 150);
        return;
      }

      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (response.credential) {
            callbackRef.current(response.credential);
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      container.innerHTML = '';
      gsi.renderButton(container, {
        theme: isDark ? 'filled_black' : 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width: 300,
        locale: 'vi',
      });

      setGisReady(true);
    }

    initGoogleButton();
    return () => {
      cancelled = true;
    };
  }, [isDark]);

  const missingBackend = !APPS_SCRIPT_URL;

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
            Quản lý & Duyệt Dữ liệu
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Đăng nhập bằng tài khoản Google công ty để truy cập không gian làm việc nội bộ của team
            SS-02.
          </p>
        </div>

        {missingBackend && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-left text-xs leading-relaxed text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
            <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Chưa cấu hình{' '}
              <code className="rounded bg-white/80 px-1 py-0.5 font-mono dark:bg-slate-900/80">
                VITE_APPS_SCRIPT_URL
              </code>
              . Hãy deploy Apps Script và dán Web App URL vào biến môi trường.
            </span>
          </div>
        )}

        {error && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-left text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Keep GIS container permanently mounted to avoid DOM conflicts when toggling loading state.
            Set colorScheme: 'light' on the wrapper so Chrome keeps Google's cross-origin iframe transparent in dark mode. */}
        <div className="mt-8 flex w-full flex-col items-center">
          <div
            ref={buttonContainerRef}
            style={{ colorScheme: 'light' }}
            className={
              verifying
                ? 'hidden'
                : 'flex min-h-[44px] w-full items-center justify-center overflow-hidden'
            }
          />

          {verifying && (
            <div className="flex h-11 w-full max-w-[300px] items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent" />
              <span className="whitespace-nowrap">Đang xác thực tài khoản Google...</span>
            </div>
          )}

          {!verifying && !gisReady && !gisLoadError && (
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              Đang tải nút Đăng nhập với Google...
            </p>
          )}
          {!verifying && gisLoadError && (
            <p className="mt-2 text-center text-xs text-rose-600 dark:text-rose-400">
              Không tải được Google Sign-In. Vui lòng kiểm tra kết nối mạng hoặc tắt trình chặn
              script rồi tải lại trang.
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          Chỉ các email được cấp quyền trong danh sách Whitelist mới có thể truy cập hệ thống.
        </p>
      </div>
    </div>
  );
}
