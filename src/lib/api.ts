import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  AuthSessionResponse,
  DataRecord,
  RecordStats,
  RecordStatus,
  User,
  UserRole,
} from '../../shared/types';
import { isSupabaseConfigured, supabase } from './supabase';

const RECORDS_TABLE = 'doc_clip_ss';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function requireClient() {
  if (!supabase || !isSupabaseConfigured) {
    throw new ApiError(
      'Chưa cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY. Vui lòng thêm vào GitHub Variables hoặc file .env.',
      500,
      'MISSING_SUPABASE_CONFIG'
    );
  }
  return supabase;
}

function mapSupabaseError(err: { message?: string; code?: string } | null, fallback: string): ApiError {
  if (!err) return new ApiError(fallback, 500);
  if (err.code === '23505') {
    return new ApiError('Email này đã tồn tại trong danh sách truy cập.', 409, 'DUPLICATE_EMAIL');
  }
  if (err.code === '42501') {
    return new ApiError('Bạn không có quyền thực hiện thao tác này.', 403, 'FORBIDDEN');
  }
  return new ApiError(err.message || fallback, 400, err.code);
}

function normalizeRecord(row: Record<string, unknown>): DataRecord {
  let rawImages: unknown = row.images;
  if (typeof rawImages === 'string') {
    try {
      rawImages = JSON.parse(rawImages);
    } catch {
      rawImages = [];
    }
  }
  const images = Array.isArray(rawImages)
    ? rawImages.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];

  return {
    id: String(row.id),
    title: String(row.title || ''),
    category: String(row.category || 'Solving Skill'),
    description: String(row.description || ''),
    status: (row.status as RecordStatus) || 'Pending',
    reject_reason: row.reject_reason ? String(row.reject_reason) : null,
    created_by_name: String(row.created_by_name || ''),
    created_by_email: String(row.created_by_email || '').toLowerCase(),
    reviewed_by_name: row.reviewed_by_name ? String(row.reviewed_by_name) : null,
    reviewed_by_email: row.reviewed_by_email ? String(row.reviewed_by_email) : null,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
    criteria: row.criteria ? String(row.criteria) : '',
    case_id: row.case_id ? String(row.case_id) : '',
    ss_score: row.ss_score ? String(row.ss_score) : '',
    service: row.service ? String(row.service) : '',
    ticket_url: row.ticket_url ? String(row.ticket_url) : '',
    doc_url: row.doc_url ? String(row.doc_url) : '',
    is_solved: Boolean(row.is_solved),
    images,
  };
}

function normalizeUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    email: String(row.email || '').toLowerCase(),
    role: (row.role as UserRole) || 'User',
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const base64 = match[2];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  return { blob: new Blob([bytes], { type: mime }), ext };
}

async function uploadImagesToStorage(images?: string[]): Promise<string[]> {
  if (!images || images.length === 0) return [];
  const client = requireClient();

  const uploaded = await Promise.all(
    images.slice(0, 8).map(async (item) => {
      const trimmed = item.trim();
      if (!trimmed) return null;
      if (/^https?:\/\//i.test(trimmed)) return trimmed;

      const parsed = dataUrlToBlob(trimmed);
      if (!parsed) return null;

      const uniquePart =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : Math.random().toString(36).slice(2, 12);
      const filePath = `uploads/${Date.now()}_${uniquePart}.${parsed.ext}`;
      const { error } = await client.storage
        .from('record-images')
        .upload(filePath, parsed.blob, {
          contentType: parsed.blob.type,
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        throw new ApiError(`Không thể tải ảnh lên Storage: ${error.message}`, 500);
      }

      const { data: pub } = client.storage.from('record-images').getPublicUrl(filePath);
      return pub.publicUrl;
    })
  );

  return uploaded.filter((u): u is string => Boolean(u));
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

export interface RecordsResponse {
  records: DataRecord[];
  stats: RecordStats;
  creators: Array<{ name: string; email: string }>;
}

export const api = {
  isConfigured(): boolean {
    return isSupabaseConfigured;
  },

  async signInWithGoogle(): Promise<void> {
    const client = requireClient();
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      throw new ApiError(error.message || 'Không thể khởi tạo đăng nhập Google.', 500);
    }
  },

  async getSession(): Promise<AuthSessionResponse> {
    if (!supabase || !isSupabaseConfigured) {
      return { authenticated: false, authorized: false, oauthMode: 'google' };
    }

    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user?.email) {
      return { authenticated: false, authorized: false, oauthMode: 'google' };
    }

    const authUser = data.session.user;
    const email = authUser.email!.trim().toLowerCase();
    const picture =
      (authUser.user_metadata?.avatar_url as string | undefined) ||
      (authUser.user_metadata?.picture as string | undefined);
    const fullName =
      (authUser.user_metadata?.full_name as string | undefined) ||
      (authUser.user_metadata?.name as string | undefined) ||
      email;

    const googleProfile = { email, name: fullName, picture };

    const { data: userRow, error: userErr } = await supabase
      .from('users')
      .select('*')
      .ilike('email', email)
      .maybeSingle();

    if (userErr) {
      throw mapSupabaseError(userErr, 'Không thể kiểm tra quyền truy cập.');
    }

    if (!userRow) {
      return {
        authenticated: true,
        authorized: false,
        googleProfile,
        oauthMode: 'google',
      };
    }

    const user = normalizeUser(userRow);

    // Sync Google avatar URL silently if updated
    if (picture && user.avatar_url !== picture) {
      supabase
        .from('users')
        .update({ avatar_url: picture })
        .eq('id', user.id)
        .then(() => { });
      user.avatar_url = picture;
    }

    return {
      authenticated: true,
      authorized: true,
      user,
      googleProfile,
      oauthMode: 'google',
    };
  },

  async logout(): Promise<{ ok: boolean }> {
    const client = requireClient();
    await client.auth.signOut();
    return { ok: true };
  },

  async updateProfile(name: string): Promise<{ user: User }> {
    const client = requireClient();
    const trimmed = name.trim();
    if (!trimmed) throw new ApiError('Vui lòng nhập tên hiển thị.', 400);

    const { data: sess } = await client.auth.getSession();
    const email = sess.session?.user?.email?.toLowerCase();
    if (!email) throw new ApiError('Phiên đăng nhập đã hết hạn.', 401, 'UNAUTHENTICATED');

    const { data, error } = await client
      .from('users')
      .update({ name: trimmed })
      .ilike('email', email)
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Không thể cập nhật tên hiển thị.');
    }
    return { user: normalizeUser(data) };
  },

  async getRecords(): Promise<RecordsResponse> {
    const client = requireClient();

    const [{ data: recordRows, error: recErr }, { data: userRows }] = await Promise.all([
      client.from(RECORDS_TABLE).select('*').order('created_at', { ascending: false }),
      client.from('users').select('name, email').order('name', { ascending: true }),
    ]);

    if (recErr) {
      throw mapSupabaseError(recErr, 'Không thể tải danh sách dữ liệu.');
    }

    const records = (recordRows || []).map((r) => normalizeRecord(r as Record<string, unknown>));

    const stats: RecordStats = {
      total: records.length,
      pending: records.filter((r) => r.status === 'Pending').length,
      approved: records.filter((r) => r.status === 'Approved').length,
      denied: records.filter((r) => r.status === 'Denied').length,
    };

    const creatorMap = new Map<string, { name: string; email: string }>();
    for (const u of userRows || []) {
      const email = String(u.email).toLowerCase();
      creatorMap.set(email, { name: String(u.name), email });
    }
    for (const r of records) {
      if (!creatorMap.has(r.created_by_email)) {
        creatorMap.set(r.created_by_email, {
          name: r.created_by_name,
          email: r.created_by_email,
        });
      }
    }

    const creators = Array.from(creatorMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    return { records, stats, creators };
  },

  async createRecord(payload: RecordInputPayload): Promise<{ record: DataRecord }> {
    const client = requireClient();
    const uploadedImages = await uploadImagesToStorage(payload.images);

    const { data, error } = await client
      .from(RECORDS_TABLE)
      .insert({
        title: payload.title.trim(),
        category: payload.category,
        description: payload.description.trim(),
        criteria: payload.criteria || '',
        case_id: payload.case_id || '',
        ss_score: payload.ss_score || '',
        service: payload.service || '',
        ticket_url: payload.ticket_url || '',
        doc_url: payload.doc_url || '',
        is_solved: Boolean(payload.is_solved),
        images: uploadedImages,
        // Trigger overwrites these securely from DB user & forces Pending
        created_by_name: '',
        created_by_email: '',
        status: 'Pending',
      })
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Không thể tạo bản ghi mới.');
    }
    return { record: normalizeRecord(data) };
  },

  async updateRecord(id: string, payload: RecordInputPayload): Promise<{ record: DataRecord }> {
    const client = requireClient();
    const uploadedImages = await uploadImagesToStorage(payload.images);

    const updateBody: Record<string, unknown> = {
      title: payload.title.trim(),
      category: payload.category,
      description: payload.description.trim(),
      criteria: payload.criteria || '',
      case_id: payload.case_id || '',
      ss_score: payload.ss_score || '',
      service: payload.service || '',
      ticket_url: payload.ticket_url || '',
      doc_url: payload.doc_url || '',
      is_solved: Boolean(payload.is_solved),
      images: uploadedImages,
    };

    if (payload.status) {
      updateBody.status = payload.status;
      updateBody.reject_reason =
        payload.status === 'Denied' ? payload.reject_reason || null : null;
    }

    const { data, error } = await client
      .from(RECORDS_TABLE)
      .update(updateBody)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Không thể cập nhật bản ghi.');
    }
    return { record: normalizeRecord(data) };
  },

  async reviewRecord(
    id: string,
    payload: { status: RecordStatus; reject_reason?: string }
  ): Promise<{ record: DataRecord }> {
    const client = requireClient();
    const { data, error } = await client
      .from(RECORDS_TABLE)
      .update({
        status: payload.status,
        reject_reason:
          payload.status === 'Denied' ? (payload.reject_reason || '').trim() || null : null,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Không thể duyệt bản ghi.');
    }
    return { record: normalizeRecord(data) };
  },

  async deleteRecord(id: string): Promise<{ ok: boolean; id: string }> {
    const client = requireClient();
    const { error } = await client.from(RECORDS_TABLE).delete().eq('id', id);
    if (error) {
      throw mapSupabaseError(error, 'Không thể xóa bản ghi.');
    }
    return { ok: true, id };
  },

  async getUsers(): Promise<{ users: User[] }> {
    const client = requireClient();
    const { data, error } = await client.from('users').select('*');
    if (error) {
      throw mapSupabaseError(error, 'Không thể tải danh sách nhân sự.');
    }
    const order: Record<string, number> = { Admin: 1, Leader: 2, User: 3 };
    const users = (data || [])
      .map((u) => normalizeUser(u as Record<string, unknown>))
      .sort((a, b) => {
        const diff = (order[a.role] || 9) - (order[b.role] || 9);
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      });
    return { users };
  },

  async createUser(payload: {
    name: string;
    email: string;
    role: UserRole;
  }): Promise<{ user: User }> {
    const client = requireClient();
    const { data, error } = await client
      .from('users')
      .insert({
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        role: payload.role,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Không thể thêm nhân viên.');
    }
    return { user: normalizeUser(data) };
  },

  async updateUser(
    id: string,
    payload: { name?: string; email?: string; role?: UserRole }
  ): Promise<{ user: User }> {
    const client = requireClient();
    const body: Record<string, unknown> = {};
    if (payload.name !== undefined) body.name = payload.name.trim();
    if (payload.email !== undefined) body.email = payload.email.trim().toLowerCase();
    if (payload.role !== undefined) body.role = payload.role;

    const { data, error } = await client
      .from('users')
      .update(body)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Không thể cập nhật nhân viên.');
    }
    return { user: normalizeUser(data) };
  },

  async deleteUser(id: string): Promise<{ ok: boolean; id: string }> {
    const client = requireClient();
    const { error } = await client.from('users').delete().eq('id', id);
    if (error) {
      throw mapSupabaseError(error, 'Không thể xóa nhân viên.');
    }
    return { ok: true, id };
  },

  subscribeToRecords(onChange: () => void): (() => void) | undefined {
    const client = supabase;
    if (!client) return undefined;
    const channel: RealtimeChannel = client
      .channel('ss02-records-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: RECORDS_TABLE },
        () => {
          onChange();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  },

  subscribeToUsers(onChange: () => void): (() => void) | undefined {
    const client = supabase;
    if (!client) return undefined;
    const channel: RealtimeChannel = client
      .channel('ss02-users-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users' },
        () => {
          onChange();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  },
};
