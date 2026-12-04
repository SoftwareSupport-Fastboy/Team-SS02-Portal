import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  UserPlus,
  Pencil,
  Trash2,
  X,
  Shield,
  Users as UsersIcon,
  Mail,
  FilterX,
} from 'lucide-react';
import { getRoleLabel, USER_ROLES, type User, type UserRole } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { RoleBadge } from './Badges';
import { formatShortDate, getInitials } from '../lib/format';
import { ConfirmModal } from './ConfirmModal';

interface TeamManagementProps {
  currentUser: User;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onSessionExpired: () => void;
  onCurrentUserUpdated: () => void;
}

export function TeamManagement({
  currentUser,
  onNotify,
  onSessionExpired,
  onCurrentUserUpdated,
}: TeamManagementProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('User');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getUsers();
      setUsers(res.users);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể tải danh sách nhân sự.');
    } finally {
      setLoading(false);
    }
  }, [onNotify, onSessionExpired]);

  useEffect(() => {
    fetchUsers();
    const unsubscribe = api.subscribeToUsers(() => {
      fetchUsers();
    });
    return () => {
      unsubscribe?.();
    };
  }, [fetchUsers]);

  function openAddModal() {
    setEditingUser(null);
    setName('');
    setEmail('');
    setRole('User');
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(target: User) {
    setEditingUser(target);
    setName(target.name);
    setEmail(target.email);
    setRole(target.role);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setFormError('Vui lòng nhập đầy đủ Tên và Email Google.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editingUser) {
        const res = await api.updateUser(editingUser.id, {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
        });
        setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
        onNotify('success', `Đã cập nhật thông tin cho ${name.trim()}.`);
        if (editingUser.id === currentUser.id) {
          onCurrentUserUpdated();
        }
      } else {
        const res = await api.createUser({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
        });
        setUsers((prev) => [...prev, res.user]);
        onNotify('success', `Đã thêm ${name.trim()} vào danh sách truy cập.`);
      }
      setModalOpen(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      setFormError(err instanceof Error ? err.message : 'Không thể lưu nhân viên.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingUser) return;
    const target = deletingUser;
    const previous = users;

    setDeletingUser(null);
    setUsers((prev) => prev.filter((u) => u.id !== target.id));
    onNotify('success', `Đã xóa ${target.name} khỏi danh sách truy cập.`);

    try {
      await api.deleteUser(target.id);
    } catch (err) {
      setUsers(previous);
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa nhân viên.');
    }
  }

  const isCurrentUserAdmin = currentUser.role === 'Admin';
  const selectableRoles = isCurrentUserAdmin
    ? USER_ROLES
    : USER_ROLES.filter((r) => r !== 'Admin');

  const adminCount = users.filter((u) => u.role === 'Admin').length;
  const leaderCount = users.filter((u) => u.role === 'Leader').length;
  const userCount = users.filter((u) => u.role === 'User').length;

  const filteredUsers = useMemo(() => {
    const list = roleFilter ? users.filter((u) => u.role === roleFilter) : [...users];
    return list.sort((a, b) => {
      if (a.id === currentUser.id) return -1;
      if (b.id === currentUser.id) return 1;
      return 0;
    });
  }, [users, roleFilter, currentUser.id]);

  const roleCards: Array<{
    role: UserRole;
    label: string;
    count: number;
    countClass: string;
    activeClass: string;
  }> = [
    {
      role: 'Admin',
      label: 'Admin',
      count: adminCount,
      countClass: 'text-violet-700 dark:text-violet-400',
      activeClass: 'border-violet-400 ring-2 ring-violet-500/40 dark:border-violet-500',
    },
    {
      role: 'Leader',
      label: 'Leader',
      count: leaderCount,
      countClass: 'text-sky-700 dark:text-sky-400',
      activeClass: 'border-sky-400 ring-2 ring-sky-500/40 dark:border-sky-500',
    },
    {
      role: 'User',
      label: 'User',
      count: userCount,
      countClass: 'text-slate-800 dark:text-slate-100',
      activeClass: 'border-indigo-400 ring-2 ring-indigo-500/40 dark:border-indigo-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Quản lý nhân sự (Whitelist)
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Quản lý danh sách email Google được phép truy cập hệ thống nội bộ và phân quyền vai trò.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>Thêm nhân viên</span>
        </button>
      </div>

      {/* Clickable Role Filter Cards */}
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3 sm:max-w-lg">
          {roleCards.map((card) => {
            const isSelected = roleFilter === card.role;
            return (
              <button
                key={card.role}
                type="button"
                onClick={() => setRoleFilter((prev) => (prev === card.role ? '' : card.role))}
                className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all hover:shadow-md dark:bg-slate-900 ${
                  isSelected
                    ? card.activeClass
                    : 'border-slate-200/80 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <p className={`mt-1 text-2xl font-bold ${card.countClass}`}>{card.count}</p>
              </button>
            );
          })}
        </div>

        {roleFilter && (
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Đang lọc theo vai trò:{' '}
              <strong className="text-slate-800 dark:text-slate-100">
                {getRoleLabel(roleFilter)}
              </strong>{' '}
              ({filteredUsers.length} thành viên)
            </span>
            <button
              type="button"
              onClick={() => setRoleFilter('')}
              className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              <FilterX className="h-3.5 w-3.5" />
              Xem tất cả
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Đang tải danh sách nhân sự...
          </p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <UsersIcon className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
            Không có nhân sự nào thuộc vai trò {roleFilter ? getRoleLabel(roleFilter) : ''}.
          </p>
          <button
            type="button"
            onClick={() => setRoleFilter('')}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FilterX className="h-3.5 w-3.5" />
            Xem tất cả nhân sự
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table (lg+) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Thành viên
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Email Google
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Vai trò (Role)
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Ngày thêm
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const isProtectedAdmin = !isCurrentUserAdmin && u.role === 'Admin';
                  const canEditTarget = !isProtectedAdmin;
                  const canDeleteTarget = !isSelf && !isProtectedAdmin;
                  return (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {u.avatar_url ? (
                            <img
                              src={u.avatar_url}
                              alt={u.name}
                              className="h-9 w-9 rounded-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                              {getInitials(u.name)}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {u.name}
                              </span>
                              {isSelf && (
                                <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-950/80 dark:text-indigo-300">
                                  Bạn
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600 dark:text-slate-300">
                        {u.email}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <RoleBadge role={u.role} />
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatShortDate(u.created_at)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canEditTarget}
                            onClick={() => openEditModal(u)}
                            title={
                              isProtectedAdmin
                                ? 'Leader không có quyền chỉnh sửa tài khoản Admin'
                                : 'Chỉnh sửa'
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-400"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!canDeleteTarget}
                            onClick={() => setDeletingUser(u)}
                            title={
                              isSelf
                                ? 'Không thể tự xóa tài khoản đang đăng nhập'
                                : isProtectedAdmin
                                  ? 'Leader không có quyền xóa tài khoản Admin'
                                  : 'Xóa khỏi danh sách truy cập'
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-rose-950/70 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & Tablet Cards (< lg) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUser.id;
              const isProtectedAdmin = !isCurrentUserAdmin && u.role === 'Admin';
              const canEditTarget = !isProtectedAdmin;
              const canDeleteTarget = !isSelf && !isProtectedAdmin;
              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {u.avatar_url ? (
                        <img
                          src={u.avatar_url}
                          alt={u.name}
                          className="h-10 w-10 rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {getInitials(u.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {u.name}
                          </p>
                          {isSelf && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-950/80 dark:text-indigo-300">
                              Bạn
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {u.email}
                        </p>
                      </div>
                    </div>
                    <RoleBadge role={u.role} />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      Thêm: {formatShortDate(u.created_at)}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!canEditTarget}
                        onClick={() => openEditModal(u)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-400"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Sửa
                      </button>
                      <button
                        type="button"
                        disabled={!canDeleteTarget}
                        onClick={() => setDeletingUser(u)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                  <UsersIcon className="h-4 w-4" />
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {editingUser ? 'Chỉnh sửa nhân viên' : 'Thêm nhân viên mới'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="user-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Tên hiển thị <span className="text-rose-500">*</span>
                </label>
                <input
                  id="user-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Nguyen Van A (SS-02)"
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="user-email"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Email Google <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  <input
                    id="user-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@fastboy.net"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="user-role"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Vai trò (Role) <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Shield className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  <select
                    id="user-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {selectableRoles.map((r) => (
                      <option key={r} value={r}>
                        {getRoleLabel(r)}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
                  Admin & Leader có quyền duyệt dữ liệu và quản lý danh sách nhân sự.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Đang lưu...' : editingUser ? 'Cập nhật' : 'Thêm nhân viên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingUser)}
        title="Xóa nhân viên khỏi danh sách truy cập?"
        description={
          deletingUser
            ? `${deletingUser.name} (${deletingUser.email}) sẽ ngay lập tức mất quyền truy cập hệ thống nội bộ.`
            : ''
        }
        confirmLabel="Xóa quyền truy cập"
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingUser(null)}
      />
    </div>
  );
}
