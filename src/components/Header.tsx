import {
  LogOut,
  LayoutDashboard,
  Users,
  Settings,
  Pencil,
  Eye,
  MessageSquareText,
} from 'lucide-react';
import {
  getRoleLabel,
  isManagerOrAdmin,
  USER_ROLES,
  type NotificationSummary,
  type RecordStatus,
  type User,
  type UserRole,
} from '../../shared/types';
import { RoleBadge } from './Badges';
import { BrandLogo } from './BrandLogo';
import { NotificationBell } from './NotificationBell';
import { getInitials } from '../lib/format';

export type ActiveTab = 'records' | 'team' | 'feedback' | 'settings';

interface HeaderProps {
  user: User;
  isRealAdmin?: boolean;
  viewAsRole?: UserRole;
  onViewAsChange?: (role: UserRole) => void;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  notifications: NotificationSummary;
  onNotificationNavigate: (tab: ActiveTab, statusFilter?: RecordStatus | '') => void;
  onEditProfile: () => void;
  onLogout: () => void;
  loggingOut?: boolean;
}

export function Header({
  user,
  isRealAdmin = false,
  viewAsRole = 'Admin',
  onViewAsChange,
  activeTab,
  onTabChange,
  notifications,
  onNotificationNavigate,
  onEditProfile,
  onLogout,
  loggingOut = false,
}: HeaderProps) {
  const canManageTeam = isManagerOrAdmin(user.role);

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'records', label: 'Duyệt Doc / Clip / SS', icon: LayoutDashboard },
    ...(canManageTeam ? [{ id: 'team' as const, label: 'Nhân sự', icon: Users }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Brand & Desktop Nav (lg+) */}
          <div className="flex min-w-0 items-center gap-5">
            <button
              type="button"
              onClick={() => onTabChange('records')}
              title="Về trang Duyệt Doc / Clip / SS"
              className="flex shrink-0 items-center gap-2.5 text-left transition-opacity hover:opacity-90"
            >
              <BrandLogo className="h-9 w-9 shrink-0 drop-shadow-xs" />
              <div className="leading-tight whitespace-nowrap">
                <span className="block text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-white">
                  SS-02 Portal
                </span>
                <span className="hidden text-[11px] font-medium text-slate-400 sm:block dark:text-slate-500">
                  Hỗ Trợ Team SS-02
                </span>
              </div>
            </button>

            <nav className="hidden shrink-0 items-center gap-1 rounded-xl bg-slate-100/80 p-1 lg:flex dark:bg-slate-800/80">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
                      active
                        ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Notification Bell + Feedback/Setting Icons + View-As + User Info + Logout */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <NotificationBell
              role={user.role}
              summary={notifications}
              onNavigate={onNotificationNavigate}
            />

            <button
              type="button"
              onClick={() => onTabChange('feedback')}
              title="Góp ý sửa / nâng cấp website"
              aria-label="Góp ý"
              className={`relative flex h-9 w-9 items-center justify-center rounded-xl border shadow-xs transition-colors ${
                activeTab === 'feedback'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/80 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300'
              }`}
            >
              <MessageSquareText className="h-4 w-4" />
              {notifications.openFeedbacks > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                  {notifications.openFeedbacks > 99 ? '99+' : notifications.openFeedbacks}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange('settings')}
              title="Setting (Giao diện & Tài khoản)"
              aria-label="Setting"
              className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-xs transition-colors ${
                activeTab === 'settings'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/80 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>

            {isRealAdmin && onViewAsChange && (
              <div
                title="Chuyển nhanh giao diện theo vai trò"
                className="hidden items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2 py-1 xl:flex dark:border-slate-700 dark:bg-slate-800/80"
              >
                <Eye className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
                <select
                  aria-label="Chuyển giao diện vai trò"
                  value={viewAsRole}
                  onChange={(e) => onViewAsChange(e.target.value as UserRole)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200"
                >
                  {USER_ROLES.map((r) => (
                    <option
                      key={r}
                      value={r}
                      className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {getRoleLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={onEditProfile}
              title="Bấm để đổi tên hiển thị"
              className="group flex min-w-0 items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 sm:gap-2.5 sm:px-3 dark:border-slate-800 dark:bg-slate-800/70 dark:hover:border-indigo-700 dark:hover:bg-slate-800"
            >
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {getInitials(user.name)}
                </div>
              )}
              <div className="hidden min-w-0 text-left sm:block">
                <p className="flex max-w-[140px] items-center gap-1 truncate text-xs font-semibold text-slate-800 group-hover:text-indigo-700 xl:max-w-[200px] dark:text-slate-100 dark:group-hover:text-indigo-300">
                  <span className="truncate">{user.name}</span>
                  <Pencil className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                </p>
                <p className="max-w-[140px] truncate text-[11px] text-slate-500 xl:max-w-[200px] dark:text-slate-400">
                  {user.email}
                </p>
              </div>
              <RoleBadge role={user.role} />
            </button>

            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              title="Đăng xuất"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet / Half-screen Tab Switcher (< lg) */}
        {(navItems.length > 1 || activeTab !== 'records') && (
          <div className="flex gap-1.5 pb-2.5 lg:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-300 dark:ring-indigo-800'
                      : 'bg-slate-100/70 text-slate-600 dark:bg-slate-800/70 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
