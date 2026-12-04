import {
  Monitor,
  Sun,
  Moon,
  Check,
  Shield,
  Mail,
  User as UserIcon,
  Pencil,
  Eye,
  MessageSquareText,
} from 'lucide-react';
import {
  getRoleLabel,
  USER_ROLES,
  type User,
  type UserRole,
} from '../../shared/types';
import type { ThemeMode } from '../lib/theme';
import { RoleBadge } from './Badges';
import { getInitials } from '../lib/format';

interface SettingsViewProps {
  user: User;
  isRealAdmin?: boolean;
  viewAsRole?: UserRole;
  onViewAsChange?: (role: UserRole) => void;
  theme: ThemeMode;
  isDark: boolean;
  onThemeChange: (mode: ThemeMode) => void;
  onEditProfile: () => void;
}

const THEME_OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  subtitle: string;
  icon: typeof Monitor;
}> = [
  {
    mode: 'system',
    label: 'Hệ thống',
    subtitle: 'Tự động theo cài đặt giao diện của máy tính hoặc điện thoại.',
    icon: Monitor,
  },
  {
    mode: 'light',
    label: 'White',
    subtitle: 'Giao diện nền trắng sáng tối giản, sắc nét vào ban ngày.',
    icon: Sun,
  },
  {
    mode: 'dark',
    label: 'Dark',
    subtitle: 'Giao diện nền tối dịu mắt, giảm mỏi mắt khi làm việc lâu.',
    icon: Moon,
  },
];

export function SettingsView({
  user,
  isRealAdmin = false,
  viewAsRole = 'Admin',
  onViewAsChange,
  theme,
  isDark,
  onThemeChange,
  onEditProfile,
}: SettingsViewProps) {
  const rolePermissions: Array<{
    title: string;
    description: string;
    icon: typeof Shield;
  }> =
    user.role === 'Admin'
      ? [
          {
            title: 'Toàn quyền dữ liệu & Góp ý',
            description:
              'Xem, lọc, tạo, sửa, xóa, duyệt (Approve / Deny) mọi bản ghi, gom Solving Skill 10/10 và phản hồi góp ý nâng cấp website.',
            icon: Shield,
          },
          {
            title: 'Quản lý nhân sự & Hệ thống',
            description:
              'Thêm, sửa, phân quyền (Admin, Leader, User), xóa tài khoản trong Whitelist và chuyển giao diện xem thử theo từng vai trò.',
            icon: UserIcon,
          },
        ]
      : user.role === 'Leader'
        ? [
            {
              title: 'Quyền hạn dữ liệu',
              description:
                'Xem, lọc, tạo, sửa, xóa và duyệt (Approve / Deny) các bản ghi đang Pending của toàn bộ thành viên, đồng thời hỗ trợ gom Solving Skill 10/10.',
              icon: Shield,
            },
            {
              title: 'Quản lý nhân sự',
              description:
                'Thêm nhân sự mới, chỉnh sửa thông tin, phân quyền (Leader / User) và xóa tài khoản khỏi danh sách Whitelist.',
              icon: UserIcon,
            },
          ]
        : [
            {
              title: 'Duyệt Doc / Clip / SS',
              description:
                'Gửi yêu cầu mới (mặc định Pending), theo dõi tiến độ duyệt của bản thân, sửa/xóa khi đang Pending, tạo lại mục bị từ chối và gom Solving Skill khi đủ 10/10.',
              icon: Shield,
            },
            {
              title: 'Góp ý & Cá nhân hóa',
              description:
                'Gửi góp ý sửa lỗi / nâng cấp website (kèm ảnh minh họa), theo dõi phản hồi và tùy chỉnh tên hiển thị, giao diện cá nhân.',
              icon: MessageSquareText,
            },
          ];

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
          Cài đặt (Setting)
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tùy chỉnh giao diện hiển thị và xem thông tin tài khoản nội bộ của bạn.
        </p>
      </div>

      {/* Admin-only View-As Role Switcher */}
      {isRealAdmin && onViewAsChange && (
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-xs sm:p-6 dark:border-indigo-900/60 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <Eye className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Chuyển giao diện xem thử (Chỉ dành cho Admin)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Xem giao diện hệ thống dưới góc nhìn của Leader hoặc User để kiểm tra hiển thị và
                phân quyền.
              </p>
            </div>
            <RoleBadge role={viewAsRole} />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {USER_ROLES.map((r) => {
              const selected = viewAsRole === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => onViewAsChange(r)}
                  className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition-all ${
                    selected
                      ? 'border-indigo-500 bg-indigo-50/70 text-indigo-700 ring-2 ring-indigo-500/25 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="text-sm font-semibold">{getRoleLabel(r)}</span>
                  <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {r === 'Admin'
                      ? 'Toàn quyền gốc'
                      : r === 'Leader'
                        ? 'Giao diện Leader'
                        : 'Giao diện User'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      {/* Appearance / Theme Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 xl:col-span-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Giao diện (Theme)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Chọn chế độ hiển thị phù hợp. Cài đặt được lưu tự động trên trình duyệt này.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Đang hiển thị:{' '}
            <strong className="text-slate-900 dark:text-white">
              {isDark ? 'Dark' : 'White'}
            </strong>
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = theme === opt.mode;

            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => onThemeChange(opt.mode)}
                className={`group relative flex flex-col rounded-2xl border p-4 text-left transition-all ${
                  selected
                    ? 'border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-500/25 dark:border-indigo-400 dark:bg-indigo-950/40 dark:ring-indigo-400/25'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
                }`}
              >
                {/* Mini Theme Preview */}
                <div className="mb-3.5 h-16 w-full overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-700/80">
                  {opt.mode === 'light' && (
                    <div className="flex h-full flex-col bg-slate-50 p-2">
                      <div className="flex items-center justify-between">
                        <div className="h-2 w-10 rounded-full bg-indigo-500" />
                        <div className="h-2 w-5 rounded-full bg-slate-200" />
                      </div>
                      <div className="mt-2 grid flex-1 grid-cols-2 gap-1.5">
                        <div className="rounded-md border border-slate-200 bg-white" />
                        <div className="rounded-md border border-slate-200 bg-white" />
                      </div>
                    </div>
                  )}

                  {opt.mode === 'dark' && (
                    <div className="flex h-full flex-col bg-slate-950 p-2">
                      <div className="flex items-center justify-between">
                        <div className="h-2 w-10 rounded-full bg-indigo-400" />
                        <div className="h-2 w-5 rounded-full bg-slate-700" />
                      </div>
                      <div className="mt-2 grid flex-1 grid-cols-2 gap-1.5">
                        <div className="rounded-md border border-slate-800 bg-slate-900" />
                        <div className="rounded-md border border-slate-800 bg-slate-900" />
                      </div>
                    </div>
                  )}

                  {opt.mode === 'system' && (
                    <div className="grid h-full grid-cols-2">
                      <div className="flex flex-col bg-slate-50 p-2">
                        <div className="h-2 w-7 rounded-full bg-indigo-500" />
                        <div className="mt-2 flex-1 rounded-md border border-slate-200 bg-white" />
                      </div>
                      <div className="flex flex-col bg-slate-950 p-2">
                        <div className="h-2 w-7 rounded-full bg-indigo-400" />
                        <div className="mt-2 flex-1 rounded-md border border-slate-800 bg-slate-900" />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`h-4 w-4 ${
                        selected
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {opt.label}
                    </span>
                  </div>
                  {selected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white dark:bg-indigo-500">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {opt.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Account Info Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Thông tin tài khoản
        </h2>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.name}
                className="h-12 w-12 rounded-full object-cover ring-2 ring-slate-100 dark:ring-slate-800"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {getInitials(user.name)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  {user.name}
                </p>
                <RoleBadge role={user.role} />
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Mail className="h-3.5 w-3.5" />
                {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-slate-700"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Đổi tên hiển thị</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2 dark:border-slate-800">
          {rolePermissions.map((item) => {
            const PermIcon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
              >
                <PermIcon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{item.title}</p>
                  <p className="mt-0.5 leading-relaxed text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      </div>
    </div>
  );
}
