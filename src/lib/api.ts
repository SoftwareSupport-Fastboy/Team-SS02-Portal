import type {
  AuthSessionResponse,
  DataRecord,
  RecordStats,
  RecordStatus,
  User,
  UserRole,
} from '../../shared/types';

export const GOOGLE_CLIENT_ID = (
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '616072276757-nf2kr9luq47ll1vvnvmaa7h13qjboba1.apps.googleusercontent.com'
).trim();

export const APPS_SCRIPT_URL = (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim();

const SESSION_STORAGE_KEY = 'ss02_session_token';
const PENDING_ID_TOKEN_KEY = 'ss02_pending_google_id_token';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredSessionToken(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string): void {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function getStoredIdToken(): string | null {
  try {
    return sessionStorage.getItem(PENDING_ID_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredIdToken(token: string): void {
  try {
    sessionStorage.setItem(PENDING_ID_TOKEN_KEY, token);
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function clearStoredIdToken(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(PENDING_ID_TOKEN_KEY);
    sessionStorage.removeItem('ss02_google_id_token');
  } catch {
    // Ignore
  }
}

async function callAppsScript<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (!APPS_SCRIPT_URL) {
    throw new ApiError(
      'Chưa cấu hình VITE_APPS_SCRIPT_URL. Vui lòng dán Web App URL của Google Apps Script vào file .env (hoặc GitHub Variables).',
      500,
      'MISSING_APPS_SCRIPT_URL'
    );
  }

  const idToken = getStoredIdToken();
  const sessionToken = getStoredSessionToken();
  if (!idToken && !sessionToken) {
    throw new ApiError('Vui lòng đăng nhập bằng tài khoản Google.', 401, 'UNAUTHENTICATED');
  }

  let res: Response;
  try {
    // Use text/plain to avoid CORS preflight OPTIONS requests on Google Apps Script Web Apps
    res = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        ...(idToken ? { idToken } : { sessionToken }),
        payload,
      }),
    });
  } catch {
    throw new ApiError(
      'Không thể kết nối tới Google Apps Script backend. Vui lòng kiểm tra mạng hoặc cấu hình Web App (Who has access: Anyone).',
      0,
      'NETWORK_ERROR'
    );
  }

  const data = (await res.json().catch(() => null)) as
    | ({ ok?: boolean; status?: number; code?: string; error?: string } & T)
    | null;

  if (!res.ok || !data || data.ok === false) {
    const status = data?.status || res.status || 500;
    const code = data?.code;
    if (status === 401 || code === 'TOKEN_EXPIRED' || code === 'UNAUTHENTICATED') {
      clearStoredIdToken();
    }
    throw new ApiError(
      data?.error || 'Đã xảy ra lỗi không xác định từ Google Sheets backend.',
      status,
      code
    );
  }

  return data as T;
}

export interface RecordFilters {
  search?: string;
  status?: string;
  createdBy?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface RecordsResponse {
  records: DataRecord[];
  stats: RecordStats;
  creators: Array<{ name: string; email: string }>;
}

export interface RecordInputPayload {
  title: string;
  category: string;
  description: string;
  criteria?: string;
  case_id?: string;
  ss_score?: string;
  service?: string;
  ticket_url?: string;
  doc_url?: string;
  is_solved?: boolean;
  images?: string[];
  status?: RecordStatus;
  reject_reason?: string | null;
}

export const api = {
  isBackendConfigured(): boolean {
    return Boolean(APPS_SCRIPT_URL);
  },

  async getSession(): Promise<AuthSessionResponse> {
    const idToken = getStoredIdToken();
    const sessionToken = getStoredSessionToken();
    if (!idToken && !sessionToken) {
      return {
        authenticated: false,
        authorized: false,
        oauthMode: 'google',
      };
    }

    try {
      const res = await callAppsScript<AuthSessionResponse>('session');
      if (res.sessionToken) {
        setStoredSessionToken(res.sessionToken);
        try {
          sessionStorage.removeItem(PENDING_ID_TOKEN_KEY);
        } catch {
          // Ignore
        }
      }
      return res;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return {
          authenticated: false,
          authorized: false,
          oauthMode: 'google',
        };
      }
      throw err;
    }
  },

  async logout(): Promise<{ ok: boolean }> {
    clearStoredIdToken();
    try {
      window.google?.accounts?.id?.disableAutoSelect();
    } catch {
      // Ignore if GIS not loaded
    }
    return { ok: true };
  },

  updateProfile(name: string): Promise<{ user: User }> {
    return callAppsScript<{ user: User }>('updateProfile', { name });
  },

  getRecords(filters: RecordFilters = {}): Promise<RecordsResponse> {
    return callAppsScript<RecordsResponse>('getRecords', {
      search: filters.search || '',
      status: filters.status || '',
      createdBy: filters.createdBy || '',
      category: filters.category || '',
      dateFrom: filters.dateFrom || '',
      dateTo: filters.dateTo || '',
    });
  },

  createRecord(payload: RecordInputPayload): Promise<{ record: DataRecord }> {
    return callAppsScript<{ record: DataRecord }>('createRecord', { ...payload });
  },

  updateRecord(id: string, payload: RecordInputPayload): Promise<{ record: DataRecord }> {
    return callAppsScript<{ record: DataRecord }>('updateRecord', { id, ...payload });
  },

  reviewRecord(
    id: string,
    payload: { status: RecordStatus; reject_reason?: string }
  ): Promise<{ record: DataRecord }> {
    return callAppsScript<{ record: DataRecord }>('reviewRecord', { id, ...payload });
  },

  deleteRecord(id: string): Promise<{ ok: boolean; id: string }> {
    return callAppsScript<{ ok: boolean; id: string }>('deleteRecord', { id });
  },

  getUsers(): Promise<{ users: User[] }> {
    return callAppsScript<{ users: User[] }>('getUsers');
  },

  createUser(payload: {
    name: string;
    email: string;
    role: UserRole;
  }): Promise<{ user: User }> {
    return callAppsScript<{ user: User }>('createUser', payload);
  },

  updateUser(
    id: string,
    payload: { name?: string; email?: string; role?: UserRole }
  ): Promise<{ user: User }> {
    return callAppsScript<{ user: User }>('updateUser', { id, ...payload });
  },

  deleteUser(id: string): Promise<{ ok: boolean; id: string }> {
    return callAppsScript<{ ok: boolean; id: string }>('deleteUser', { id });
  },
};
