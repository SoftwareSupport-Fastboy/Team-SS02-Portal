import { ShieldCheck, LogOut, LayoutDashboard, Users } from 'lucide-react';
import { isManagerOrAdmin, type User } from '../../shared/types';
import { RoleBadge } from './Badges';
import { getInitials } from '../lib/format';

export type ActiveTab = 'records' | 'team';

interface HeaderProps {
  user: User;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onLogout: () => void;
  loggingOut?: boolean;
}

export function Header({
  user,
  activeTab,
  onTabChange,
  onLogout,
  loggingOut = false,
}: HeaderProps) {
  const canManageTeam = isManagerOrAdmin(user.role);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Brand & Desktop Nav */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                  SS-02 Portal
                </span>
                <span className="hidden text-[11px] font-medium text-slate-400 sm:block">
                  Quản lý & Duyệt Dữ liệu
                </span>
              </div>
            </div>

            {canManageTeam && (
              <nav className="hidden items-center gap-1 rounded-xl bg-slate-100/80 p-1 md:flex">
                <button
                  type="button"
                  onClick={() => onTabChange('records')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
                    activeTab === 'records'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Dữ liệu & Duyệt</span>
                </button>
                <button
                  type="button"
                  onClick={() => onTabChange('team')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
                    activeTab === 'team'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>Quản lý nhân sự</span>
                </button>
              </nav>
            )}
          </div>

          {/* User Info & Logout */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 sm:px-3">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  className="h-7 w-7 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {getInitials(user.name)}
                </div>
              )}
              <div className="hidden min-w-0 text-left sm:block">
                <p className="max-w-[160px] truncate text-xs font-semibold text-slate-800 lg:max-w-[220px]">
                  {user.name}
                </p>
                <p className="max-w-[160px] truncate text-[11px] text-slate-500 lg:max-w-[220px]">
                  {user.email}
                </p>
              </div>
              <RoleBadge role={user.role} />
            </div>

            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              title="Đăng xuất"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
            >
              <LogOut className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher for Manager & Admin */}
        {canManageTeam && (
          <div className="flex gap-1 pb-2.5 md:hidden">
            <button
              type="button"
              onClick={() => onTabChange('records')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition-all ${
                activeTab === 'records'
                  ? 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200'
                  : 'bg-slate-100/70 text-slate-600'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Dữ liệu & Duyệt</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('team')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition-all ${
                activeTab === 'team'
                  ? 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200'
                  : 'bg-slate-100/70 text-slate-600'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Quản lý nhân sự</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
