import { useCallback, useEffect, useState } from 'react';
import { isManagerOrAdmin, type AuthSessionResponse } from '../shared/types';
import { api, ApiError, clearStoredIdToken, setStoredIdToken } from './lib/api';
import { LoginScreen } from './components/LoginScreen';
import { UnauthorizedScreen } from './components/UnauthorizedScreen';
import { Header, type ActiveTab } from './components/Header';
import { RecordsDashboard } from './components/RecordsDashboard';
import { TeamManagement } from './components/TeamManagement';
import { ToastContainer, type ToastMessage } from './components/Toast';

export function App() {
  const [session, setSession] = useState<AuthSessionResponse | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [verifyingLogin, setVerifyingLogin] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('records');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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
        setActiveTab('records');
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        <p className="mt-3 text-sm font-medium text-slate-500">Đang kiểm tra phiên đăng nhập...</p>
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <LoginScreen
        error={loginError}
        verifying={verifyingLogin}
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
    <div className="min-h-screen bg-slate-50">
      <Header
        user={session.user}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {activeTab === 'team' && canManageTeam ? (
          <TeamManagement
            currentUser={session.user}
            onNotify={pushToast}
            onSessionExpired={refreshSession}
            onCurrentUserUpdated={refreshSession}
          />
        ) : (
          <RecordsDashboard
            user={session.user}
            onNotify={pushToast}
            onSessionExpired={refreshSession}
          />
        )}
      </main>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
