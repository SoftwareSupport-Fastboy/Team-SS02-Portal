export type UserRole = 'Admin' | 'Leader' | 'User';

export type RecordStatus = 'Pending' | 'Approved' | 'Denied';

export const USER_ROLES: UserRole[] = ['Admin', 'Leader', 'User'];

export const ROLE_LABELS: Record<UserRole, string> = {
  Admin: 'Admin',
  Leader: 'Leader',
  User: 'User',
};

export function getRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? role;
}

export const RECORD_STATUSES: RecordStatus[] = ['Pending', 'Approved', 'Denied'];

export const RECORD_CATEGORIES: string[] = [
  'Báo cáo công việc',
  'Đề xuất / Yêu cầu',
  'Hỗ trợ khách hàng',
  'Xử lý sự cố',
  'Cập nhật dữ liệu',
  'Tài liệu / Quy trình',
  'Khác',
];

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DataRecord {
  id: string;
  title: string;
  category: string;
  description: string;
  status: RecordStatus;
  reject_reason: string | null;
  created_by_name: string;
  created_by_email: string;
  reviewed_by_name: string | null;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecordStats {
  total: number;
  pending: number;
  approved: number;
  denied: number;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  authorized: boolean;
  user?: User;
  googleProfile?: {
    email: string;
    name: string;
    picture?: string;
  };
  oauthMode: 'google' | 'dev_simulator';
}

export function isManagerOrAdmin(role?: UserRole | string | null): boolean {
  return role === 'Admin' || role === 'Leader' || role === 'Manager';
}

export function canEditOrDeleteRecord(
  user: Pick<User, 'email' | 'role'> | null | undefined,
  record: Pick<DataRecord, 'created_by_email' | 'status'>
): boolean {
  if (!user) return false;
  if (isManagerOrAdmin(user.role)) return true;
  return (
    record.created_by_email.toLowerCase() === user.email.toLowerCase() &&
    record.status === 'Pending'
  );
}
