import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { UserPlus, Pencil, Trash2, X, Shield, Users as UsersIcon, Mail } from 'lucide-react';
import { USER_ROLES, type User, type UserRole } from '../../shared/types';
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

  // Add/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('Member');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick role updating indicator
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  // Delete confirmation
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
  }, [fetchUsers]);

  function openAddModal() {
    setEditingUser(null);
    setName('');
    setEmail('');
    setRole('Member');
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
        await api.updateUser(editingUser.id, {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
        });
        onNotify('success', `Đã cập nhật thông tin cho ${name.trim()}.`);
        if (editingUser.id === currentUser.id) {
          onCurrentUserUpdated();
        }
      } else {
        await api.createUser({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
        });
        onNotify('success', `Đã thêm ${name.trim()} vào danh sách truy cập.`);
      }
      setModalOpen(false);
      await fetchUsers();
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

  async function handleInlineRoleChange(target: User, nextRole: UserRole) {
    if (target.role === nextRole) return;
    setUpdatingRoleId(target.id);
    try {
      await api.updateUser(target.id, { role: nextRole });
      onNotify('success', `Đã đổi vai trò của ${target.name} sang ${nextRole}.`);
      await fetchUsers();
      if (target.id === currentUser.id) {
        onCurrentUserUpdated();
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể cập nhật vai trò.');
    } finally {
      setUpdatingRoleId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingUser) return;
    setDeleteLoading(true);
    try {
      await api.deleteUser(deletingUser.id);
      onNotify('success', `Đã xóa ${deletingUser.name} khỏi danh sách truy cập.`);
      setDeletingUser(null);
      await fetchUsers();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa nhân viên.');
    } finally {
      setDeleteLoading(false);
    }
  }

  const adminCount = users.filter((u) => u.role === 'Admin').length;
  const managerCount = users.filter((u) => u.role === 'Manager').length;
  const memberCount = users.filter((u) => u.role === 'Member').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Quản lý nhân sự (Whitelist)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý danh sách email Google được phép truy cập hệ thống nội bộ và phân quyền vai trò.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>Thêm nhân viên</span>
        </button>
      </div>

      {/* Role Summary Pills */}
      <div className="grid grid-cols-3 gap-3 sm:max-w-lg">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Admin</span>
          <p className="mt-1 text-2xl font-bold text-violet-700">{adminCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Manager</span>
          <p className="mt-1 text-2xl font-bold text-sky-700">{managerCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Member</span>
          <p className="mt-1 text-2xl font-bold text-slate-800">{memberCount}</p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500">Đang tải danh sách nhân sự...</p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs md:block">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Thành viên
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Email Google
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Vai trò (Role)
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Ngày thêm
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className="transition-colors hover:bg-slate-50/70">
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
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                              {getInitials(u.name)}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">{u.name}</span>
                              {isSelf && (
                                <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600">
                                  Bạn
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600">
                        {u.email}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Đổi vai trò cho ${u.name}`}
                            value={u.role}
                            disabled={updatingRoleId === u.id}
                            onChange={(e) => handleInlineRoleChange(u, e.target.value as UserRole)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:opacity-50"
                          >
                            {USER_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                          <RoleBadge role={u.role} />
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                        {formatShortDate(u.created_at)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            title="Chỉnh sửa"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeletingUser(u)}
                            title={
                              isSelf
                                ? 'Không thể tự xóa tài khoản đang đăng nhập'
                                : 'Xóa khỏi danh sách truy cập'
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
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

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {users.map((u) => {
              const isSelf = u.id === currentUser.id;
              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                        {getInitials(u.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-semibold text-slate-900">{u.name}</p>
                          {isSelf && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600">
                              Bạn
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                    <RoleBadge role={u.role} />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <select
                      aria-label={`Đổi vai trò cho ${u.name}`}
                      value={u.role}
                      disabled={updatingRoleId === u.id}
                      onChange={(e) => handleInlineRoleChange(u, e.target.value as UserRole)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      {USER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-600"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Sửa
                      </button>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => setDeletingUser(u)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 disabled:opacity-40"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <UsersIcon className="h-4 w-4" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  {editingUser ? 'Chỉnh sửa nhân viên' : 'Thêm nhân viên mới'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="user-name" className="block text-sm font-medium text-slate-700">
                  Tên hiển thị <span className="text-rose-500">*</span>
                </label>
                <input
                  id="user-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Nguyen Van A (SS-02)"
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="user-email" className="block text-sm font-medium text-slate-700">
                  Email Google <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="user-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@fastboy.net"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="user-role" className="block text-sm font-medium text-slate-700">
                  Vai trò (Role) <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Shield className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    id="user-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  >
                    {USER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Admin & Manager có quyền duyệt dữ liệu và quản lý danh sách nhân sự.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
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
