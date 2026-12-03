import { useCallback, useEffect, useState } from 'react';
import { isManagerOrAdmin, type AuthSessionResponse } from '../shared/types';
import { api, ApiError, clearStoredIdToken, setStoredIdToken } from './lib/api';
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
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileVersion, setProfileVersion] = useState(0);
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
      clearStoredIdToken();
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
  }, [refreshSession]);

  async function handleGoogleCredential(idToken: string) {
    setLoginError(null);
    setVerifyingLogin(true);
    setStoredIdToken(idToken);
    await refreshSession();
  }

  async function handleUpdateProfileName(newName: string) {
    setProfileSaving(true);
    try {
      const res = await api.updateProfile(newName);
      setSession((prev) => (prev ? { ...prev, user: res.user } : prev));
      setProfileVersion((v) => v + 1);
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

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.logout();
      setActiveTab('records');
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
        isDark={isDark}
        onGoogleCredential={handleGoogleCredential}
      />
    );
  }

  if (!session.authorized || !session.user) {
    return (
      <UnauthorizedScreen
        email={session.googleProfile?.email}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
    );
  }

  const canManageTeam = isManagerOrAdmin(session.user.role);

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      <Header
        user={session.user}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onEditProfile={() => setProfileModalOpen(true)}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {activeTab === 'settings' ? (
          <SettingsView
            user={session.user}
            theme={theme}
            isDark={isDark}
            onThemeChange={setTheme}
            onEditProfile={() => setProfileModalOpen(true)}
          />
        ) : activeTab === 'team' && canManageTeam ? (
          <TeamManagement
            key={`team-${profileVersion}`}
            currentUser={session.user}
            onNotify={pushToast}
            onSessionExpired={refreshSession}
            onCurrentUserUpdated={refreshSession}
          />
        ) : (
          <RecordsDashboard
            key={`records-${profileVersion}`}
            user={session.user}
            onNotify={pushToast}
            onSessionExpired={refreshSession}
          />
        )}
      </main>

      <ProfileEditModal
        open={profileModalOpen}
        user={session.user}
        submitting={profileSaving}
        onSubmit={handleUpdateProfileName}
        onClose={() => setProfileModalOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
