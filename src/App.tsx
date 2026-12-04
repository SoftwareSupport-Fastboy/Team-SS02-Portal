import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import {
  getRoleLabel,
  isManagerOrAdmin,
  type AuthSessionResponse,
  type NotificationSummary,
  type RecordStatus,
  type UserRole,
} from '../shared/types';
import { api, ApiError } from './lib/api';
import { supabase } from './lib/supabase';
import {
  applyThemeToDocument,
  getStoredTheme,
  setStoredTheme,
  type ThemeMode,
} from './lib/theme';
import { LoginScreen } from './components/LoginScreen';
import { UnauthorizedScreen } from './components/UnauthorizedScreen';
import { Header, type ActiveTab } from './components/Header';
import { RecordsDashboard } from './components/RecordsDashboard';
import { TeamManagement } from './components/TeamManagement';
import { FeedbackView } from './components/FeedbackView';
import { SettingsView } from './components/SettingsView';
import { ProfileEditModal } from './components/ProfileEditModal';
import { ToastContainer, type ToastMessage } from './components/Toast';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [isDark, setIsDark] = useState<boolean>(() => applyThemeToDocument(getStoredTheme()));

  const [session, setSession] = useState<AuthSessionResponse | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [verifyingLogin, setVerifyingLogin] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('records');
  const [viewAsRole, setViewAsRole] = useState<UserRole>('Admin');
  const [externalStatusFilter, setExternalStatusFilter] = useState<string>('');
  const [externalStatusNonce, setExternalStatusNonce] = useState(0);
  const [notifications, setNotifications] = useState<NotificationSummary>({
    totalBadge: 0,
    pendingRecords: 0,
    deniedRecords: 0,
    openFeedbacks: 0,
    repliedFeedbacks: 0,
    recentPending: [],
    recentDenied: [],
    recentFeedbacks: [],
  });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Apply theme and subscribe to OS color-scheme changes when in "system" mode
  useEffect(() => {
    setStoredTheme(theme);
    setIsDark(applyThemeToDocument(theme));

    if (theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setIsDark(applyThemeToDocument('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const pushToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await api.getSession();
      setSession(data);
      setLoginError(null);
      if (data.user && !isManagerOrAdmin(data.user.role)) {
        setActiveTab((prev) => (prev === 'team' ? 'records' : prev));
      }
    } catch (err) {
      setSession({ authenticated: false, authorized: false, oauthMode: 'google' });
      if (err instanceof ApiError) {
        setLoginError(err.message);
      } else {
        setLoginError('Không thể xác thực phiên đăng nhập. Vui lòng thử lại.');
      }
    } finally {
      setLoadingSession(false);
      setVerifyingLogin(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();

    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT') {
        refreshSession();
      }
    });

    return () => subscription.unsubscribe();
  }, [refreshSession]);

  async function handleGoogleSignIn() {
    setLoginError(null);
    setVerifyingLogin(true);
    try {
      await api.signInWithGoogle();
    } catch (err) {
      setVerifyingLogin(false);
      setLoginError(
        err instanceof Error ? err.message : 'Không thể mở trang đăng nhập Google.'
      );
    }
  }

  async function handleUpdateProfileName(newName: string) {
    setProfileSaving(true);
    try {
      const res = await api.updateProfile(newName);
      setSession((prev) => (prev ? { ...prev, user: res.user } : prev));
      setProfileModalOpen(false);
      pushToast('success', `Đã đổi tên hiển thị thành "${res.user.name}".`);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        setProfileModalOpen(false);
        refreshSession();
      }
      throw err;
    } finally {
      setProfileSaving(false);
    }
  }

  const realUser = session?.user;
  const isRealAdmin = realUser?.role === 'Admin';

  const effectiveUser = useMemo(() => {
    if (!realUser) return undefined;
    if (!isRealAdmin || viewAsRole === 'Admin') return realUser;
    return { ...realUser, role: viewAsRole };
  }, [realUser, isRealAdmin, viewAsRole]);

  // Live Realtime Notification Summary across doc_clip_ss & feedbacks
  const refreshNotifications = useCallback(async () => {
    if (!effectiveUser) return;
    try {
      const [recRes, fbRes] = await Promise.all([
        api.getRecords().catch(() => ({ records: [] })),
        api.getFeedbacks().catch(() => ({ feedbacks: [] })),
      ]);

      const role = effectiveUser.role;
      const email = effectiveUser.email.toLowerCase();
      const isRev = isManagerOrAdmin(role);

      const scopedRecords = isRev
        ? recRes.records
        : recRes.records.filter((r) => r.created_by_email.toLowerCase() === email);

      const scopedFeedbacks =
        role === 'Admin'
          ? fbRes.feedbacks
          : fbRes.feedbacks.filter((f) => f.created_by_email.toLowerCase() === email);

      const pendingList = scopedRecords.filter((r) => r.status === 'Pending');
      const deniedList = scopedRecords.filter((r) => r.status === 'Denied');
      const openFbList = scopedFeedbacks.filter((f) => f.status === 'Open');
      const repliedFbList = scopedFeedbacks.filter((f) => f.status === 'Replied');

      const totalBadge = isRev
        ? pendingList.length + openFbList.length
        : pendingList.length + deniedList.length + openFbList.length;

      setNotifications({
        totalBadge,
        pendingRecords: pendingList.length,
        deniedRecords: deniedList.length,
        openFeedbacks: openFbList.length,
        repliedFeedbacks: repliedFbList.length,
        recentPending: pendingList.slice(0, 5),
        recentDenied: deniedList.slice(0, 5),
        recentFeedbacks: scopedFeedbacks.slice(0, 5),
      });
    } catch {
      // Ignore silent notification errors
    }
  }, [effectiveUser]);

  useEffect(() => {
    if (!effectiveUser) return;
    refreshNotifications();
    const unsubRecords = api.subscribeToRecords(() => refreshNotifications());
    const unsubFeedbacks = api.subscribeToFeedbacks(() => refreshNotifications());
    return () => {
      unsubRecords?.();
      unsubFeedbacks?.();
    };
  }, [effectiveUser, refreshNotifications]);

  const handleNotificationNavigate = useCallback(
    (tab: ActiveTab, statusFilter?: RecordStatus | '') => {
      setActiveTab(tab);
      if (tab === 'records' && statusFilter !== undefined) {
        setExternalStatusFilter(statusFilter);
        setExternalStatusNonce((n) => n + 1);
      }
    },
    []
  );

  const handleViewAsChange = useCallback((nextRole: UserRole) => {
    setViewAsRole(nextRole);
    if (!isManagerOrAdmin(nextRole)) {
      setActiveTab((prev) => (prev === 'team' ? 'records' : prev));
    }
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.logout();
      setActiveTab('records');
      setViewAsRole('Admin');
      setLoginError(null);
      setSession({
        authenticated: false,
        authorized: false,
        oauthMode: 'google',
      });
    } catch {
      pushToast('error', 'Không thể đăng xuất. Vui lòng thử lại.');
    } finally {
      setLoggingOut(false);
    }
  }

  if (loadingSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent" />
        <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
          Đang kiểm tra phiên đăng nhập...
        </p>
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <LoginScreen
        error={loginError}
        verifying={verifyingLogin}
        onGoogleSignIn={handleGoogleSignIn}
      />
    );
  }

  if (!session.authorized || !effectiveUser || !realUser) {
    return (
      <UnauthorizedScreen
        email={session.googleProfile?.email}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
    );
  }

  const canManageTeam = isManagerOrAdmin(effectiveUser.role);
  const isPreviewingOtherRole = isRealAdmin && viewAsRole !== 'Admin';

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      {isPreviewingOtherRole && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/70 dark:text-amber-200">
          <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 sm:px-2 lg:px-4 2xl:px-6">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Eye className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              Đang xem thử giao diện dưới quyền{' '}
              <strong className="font-bold">{getRoleLabel(viewAsRole)}</strong> (tài khoản gốc vẫn
              là Admin).
            </span>
            <button
              type="button"
              onClick={() => handleViewAsChange('Admin')}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
            >
              <RotateCcw className="h-3 w-3" />
              Quay lại Admin
            </button>
          </div>
        </div>
      )}

      <Header
        user={effectiveUser}
        isRealAdmin={isRealAdmin}
        viewAsRole={viewAsRole}
        onViewAsChange={handleViewAsChange}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        notifications={notifications}
        onNotificationNavigate={handleNotificationNavigate}
        onEditProfile={() => setProfileModalOpen(true)}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />

      <main className="mx-auto max-w-[1680px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 2xl:px-10">
        {activeTab === 'settings' ? (
          <SettingsView
            user={effectiveUser}
            isRealAdmin={isRealAdmin}
            viewAsRole={viewAsRole}
            onViewAsChange={handleViewAsChange}
            theme={theme}
            isDark={isDark}
            onThemeChange={setTheme}
            onEditProfile={() => setProfileModalOpen(true)}
          />
        ) : activeTab === 'feedback' ? (
          <FeedbackView
            user={effectiveUser}
            onNotify={pushToast}
            onSessionExpired={refreshSession}
          />
        ) : activeTab === 'team' && canManageTeam ? (
          <TeamManagement
            currentUser={effectiveUser}
            onNotify={pushToast}
            onSessionExpired={refreshSession}
            onCurrentUserUpdated={refreshSession}
          />
        ) : (
          <RecordsDashboard
            user={effectiveUser}
            externalStatusFilter={externalStatusFilter}
            externalStatusNonce={externalStatusNonce}
            onNotify={pushToast}
            onSessionExpired={refreshSession}
          />
        )}
      </main>

      <ProfileEditModal
        open={profileModalOpen}
        user={realUser}
        submitting={profileSaving}
        onSubmit={handleUpdateProfileName}
        onClose={() => setProfileModalOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
