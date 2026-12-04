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

export const RECORD_CATEGORIES: string[] = ['Solving Skill', 'Doc / Clip'];

export const CRITERIA_OPTIONS: string[] = [
  'Support Case',
  'Doc / Clip',
  'Troubleshooting',
  'Hướng dẫn / Guide',
  'Khác',
];

export const SS_SCORE_OPTIONS: string[] = [
  '1/10 Solving Skill (0.1)',
  '2/10 Solving Skill (0.2)',
  '3/10 Solving Skill (0.3)',
  '4/10 Solving Skill (0.4)',
  '5/10 Solving Skill (0.5)',
  '6/10 Solving Skill (0.6)',
  '7/10 Solving Skill (0.7)',
  '8/10 Solving Skill (0.8)',
  '9/10 Solving Skill (0.9)',
  '10/10 Solving Skill (1.0)',
];

export const SERVICE_OPTIONS: string[] = [
  'POS',
  'Check-in',
  'Booking',
  'App',
  'Website',
  'Marketing',
  'Thiết bị / Hardware',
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
  title: string; // Vấn đề
  category: string; // Loại duyệt: Solving Skill / Document / Video Clip
  description: string; // Ghi chú / Phản hồi
  status: RecordStatus;
  reject_reason: string | null;
  created_by_name: string;
  created_by_email: string;
  reviewed_by_name: string | null;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  // Structured fields for Duyệt Doc / Clip / SS
  criteria?: string;
  case_id?: string;
  ss_score?: string;
  service?: string;
  ticket_url?: string;
  doc_url?: string;
  is_solved?: boolean;
  images?: string[];
}

export type FeedbackStatus = 'Open' | 'Replied';

export const FEEDBACK_CATEGORIES: string[] = [
  'Báo lỗi website',
  'Nâng cấp / Thêm tính năng',
  'Cải thiện giao diện (UI/UX)',
  'Tối ưu tốc độ / Hiển thị',
  'Khác',
];

export interface FeedbackItem {
  id: string;
  title: string;
  category: string;
  content: string;
  status: FeedbackStatus;
  admin_reply: string | null;
  replied_by_name: string | null;
  replied_by_email: string | null;
  replied_at: string | null;
  images?: string[];
  reply_images?: string[];
  created_by_name: string;
  created_by_email: string;
  created_by_role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface NotificationSummary {
  totalBadge: number;
  pendingRecords: number;
  deniedRecords: number;
  openFeedbacks: number;
  repliedFeedbacks: number;
  recentPending: Array<Pick<DataRecord, 'id' | 'title' | 'category' | 'created_by_name' | 'created_at'>>;
  recentDenied: Array<Pick<DataRecord, 'id' | 'title' | 'reject_reason' | 'updated_at'>>;
  recentFeedbacks: Array<
    Pick<FeedbackItem, 'id' | 'title' | 'status' | 'created_by_name' | 'admin_reply' | 'updated_at'>
  >;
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
  sessionToken?: string;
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
