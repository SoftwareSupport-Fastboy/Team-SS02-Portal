import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  MessageSquarePlus,
  Send,
  CheckCircle2,
  Clock,
  Reply,
  Trash2,
  RefreshCw,
  MessageSquareText,
  ImagePlus,
  ZoomIn,
} from 'lucide-react';
import {
  FEEDBACK_CATEGORIES,
  type FeedbackItem,
  type FeedbackStatus,
  type User,
} from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { compressImageToWebpBase64 } from '../lib/image';
import { RoleBadge } from './Badges';
import { formatDateTime, getInitials } from '../lib/format';
import { ConfirmModal } from './ConfirmModal';
import { ImageLightbox } from './ImageLightbox';

interface FeedbackViewProps {
  user: User;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onSessionExpired: () => void;
}

const MAX_IMAGES = 6;

export function FeedbackView({ user, onNotify, onSessionExpired }: FeedbackViewProps) {
  const isAdmin = user.role === 'Admin';
  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const replyFileInputRef = useRef<HTMLInputElement | null>(null);

  const [allFeedbacks, setAllFeedbacks] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | ''>('');

  // Create form state (Leader & User)
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(FEEDBACK_CATEGORIES[0]);
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [processingImage, setProcessingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Admin reply state
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyImages, setReplyImages] = useState<string[]>([]);
  const [replySubmitting, setReplySubmitting] = useState(false);

  // Lightbox & Delete state
  const [lightboxState, setLightboxState] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState<FeedbackItem | null>(null);

  const fetchFeedbacks = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await api.getFeedbacks();
        if (isAdmin) {
          setAllFeedbacks(res.feedbacks);
        } else {
          setAllFeedbacks(
            res.feedbacks.filter(
              (f) => f.created_by_email.toLowerCase() === user.email.toLowerCase()
            )
          );
        }
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
          onSessionExpired();
          return;
        }
        if (!silent) {
          onNotify('error', err instanceof Error ? err.message : 'Không thể tải danh sách góp ý.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin, user.email, onNotify, onSessionExpired]
  );

  useEffect(() => {
    fetchFeedbacks(false);
    const unsubscribe = api.subscribeToFeedbacks(() => {
      fetchFeedbacks(true);
    });
    return () => {
      unsubscribe?.();
    };
  }, [fetchFeedbacks]);

  async function addImagesToList(
    files: Array<File | Blob>,
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    if (files.length === 0) return;
    const remaining = Math.max(0, MAX_IMAGES - current.length);
    if (remaining === 0) {
      onNotify('error', `Chỉ được đính kèm tối đa ${MAX_IMAGES} ảnh.`);
      return;
    }
    setProcessingImage(true);
    try {
      const compressed = await Promise.all(
        files.slice(0, remaining).map((f) => compressImageToWebpBase64(f))
      );
      setter((prev) => [...prev, ...compressed].slice(0, MAX_IMAGES));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể xử lý ảnh.');
    } finally {
      setProcessingImage(false);
    }
  }

  // Ctrl + V screenshot paste support (routes to reply box if Admin is replying, else create form)
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      const blobs: Blob[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) blobs.push(blob);
        }
      }
      if (blobs.length === 0) return;

      if (isAdmin && replyingId) {
        e.preventDefault();
        addImagesToList(blobs, replyImages, setReplyImages);
      } else if (!isAdmin) {
        e.preventDefault();
        addImagesToList(blobs, images, setImages);
      }
    }
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  });

  const openCount = useMemo(
    () => allFeedbacks.filter((f) => f.status === 'Open').length,
    [allFeedbacks]
  );
  const repliedCount = useMemo(
    () => allFeedbacks.filter((f) => f.status === 'Replied').length,
    [allFeedbacks]
  );

  const visibleFeedbacks = useMemo(
    () => (statusFilter ? allFeedbacks.filter((f) => f.status === statusFilter) : allFeedbacks),
    [allFeedbacks, statusFilter]
  );

  function handleCreateFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      addImagesToList(Array.from(e.target.files), images, setImages);
    }
    e.target.value = '';
  }

  function handleReplyFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      addImagesToList(Array.from(e.target.files), replyImages, setReplyImages);
    }
    e.target.value = '';
  }

  async function handleCreateFeedback(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      onNotify('error', 'Vui lòng nhập đầy đủ Tiêu đề và Nội dung góp ý.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createFeedback({
        title: title.trim(),
        category,
        content: content.trim(),
        images,
      });
      setAllFeedbacks((prev) => [res.feedback, ...prev]);
      setTitle('');
      setContent('');
      setImages([]);
      setCategory(FEEDBACK_CATEGORIES[0]);
      onNotify('success', 'Đã gửi góp ý tới Admin thành công!');
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể gửi góp ý.');
    } finally {
      setSubmitting(false);
    }
  }

  function startReply(item: FeedbackItem) {
    setReplyingId(item.id);
    setReplyText(item.admin_reply || '');
    setReplyImages(Array.isArray(item.reply_images) ? item.reply_images : []);
  }

  async function handleSendReply(item: FeedbackItem) {
    if (!replyText.trim()) {
      onNotify('error', 'Vui lòng nhập nội dung phản hồi.');
      return;
    }

    setReplySubmitting(true);
    try {
      const res = await api.replyFeedback(item.id, replyText.trim(), replyImages);
      setAllFeedbacks((prev) => prev.map((f) => (f.id === res.feedback.id ? res.feedback : f)));
      setReplyingId(null);
      setReplyText('');
      setReplyImages([]);
      onNotify('success', `Đã gửi phản hồi cho ${item.created_by_name}.`);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'NOT_WHITELISTED')) {
        onSessionExpired();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Không thể gửi phản hồi.');
    } finally {
      setReplySubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingItem) return;
    const target = deletingItem;
    const previous = allFeedbacks;

    setDeletingItem(null);
    setAllFeedbacks((prev) => prev.filter((f) => f.id !== target.id));
    onNotify('success', 'Đã xóa góp ý.');

    try {
      await api.deleteFeedback(target.id);
    } catch (err) {
      setAllFeedbacks(previous);
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa góp ý.');
    }
  }

  const inputClass =
    'block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:placeholder:text-slate-500';

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            {isAdmin ? 'Hộp thư Góp ý nâng cấp Website' : 'Góp ý nâng cấp Website'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Theo dõi báo lỗi, yêu cầu chỉnh sửa và đề xuất tính năng mới cho website từ Leader & User.'
              : 'Báo lỗi, góp ý chỉnh sửa hoặc đề xuất tính năng mới để nâng cấp website Hỗ Trợ Team SS-02.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchFeedbacks(true)}
          disabled={refreshing}
          title="Làm mới góp ý"
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-xs hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      <div className={!isAdmin ? 'grid grid-cols-1 items-start gap-6 xl:grid-cols-12' : 'space-y-6'}>
      {/* Create Feedback Form (for Leader & User — left sticky column on desktop) */}
      {!isAdmin && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 xl:sticky xl:top-24 xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Gửi góp ý sửa / nâng cấp website
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dành riêng cho việc báo lỗi, góp ý chỉnh sửa hoặc đề xuất cập nhật website này (chỉ hiển thị giữa bạn và Admin).
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateFeedback} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="fb-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Tiêu đề góp ý <span className="text-rose-500">*</span>
                </label>
                <input
                  id="fb-title"
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Sửa lỗi hiển thị trên điện thoại hoặc thêm nút lọc nhanh..."
                  className={`mt-1.5 ${inputClass}`}
                />
              </div>

              <div>
                <label
                  htmlFor="fb-category"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Phân loại
                </label>
                <select
                  id="fb-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`mt-1.5 ${inputClass}`}
                >
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="fb-content"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Nội dung chi tiết <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="fb-content"
                rows={3}
                required
                maxLength={3000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Mô tả chi tiết lỗi gặp phải hoặc tính năng bạn muốn chỉnh sửa / cập nhật cho website (bấm Ctrl + V để dán ảnh chụp màn hình)..."
                className={`mt-1.5 resize-y ${inputClass}`}
              />
            </div>

            {/* Inline WebP Base64 Image Attachment */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ảnh đính kèm
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                    {images.length} ảnh
                  </span>
                </div>

                <button
                  type="button"
                  disabled={processingImage || images.length >= MAX_IMAGES}
                  onClick={() => createFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-indigo-500" />
                  <span>Chọn ảnh</span>
                </button>
                <input
                  ref={createFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleCreateFileChange}
                  className="hidden"
                />
              </div>

              <div className="mt-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
                {processingImage ? (
                  <span>Đang nén ảnh WebP...</span>
                ) : (
                  <span>
                    Nhấn <strong className="text-slate-700 dark:text-slate-200">Ctrl + V</strong> để
                    dán trực tiếp ảnh chụp màn hình (tự nén WebP sang mã Base64 siêu nhẹ — không
                    tốn Storage).
                  </span>
                )}
              </div>

              {images.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {images.map((src, idx) => (
                    <div
                      key={`${idx}-${src.slice(0, 28)}`}
                      className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxState({
                            images,
                            index: idx,
                            title: title || 'Xem trước ảnh góp ý',
                          })
                        }
                        className="block h-full w-full"
                      >
                        <img
                          src={src}
                          alt={`Ảnh góp ý ${idx + 1}`}
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition-opacity group-hover:opacity-100">
                          <ZoomIn className="h-5 w-5 text-white" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        title="Xóa ảnh"
                        className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || processingImage}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? 'Đang gửi...' : 'Gửi góp ý'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      <div className={!isAdmin ? 'space-y-6 xl:col-span-7' : 'space-y-6'}>
      {/* Filter Summary Cards */}
      <div className="grid grid-cols-3 gap-3 sm:max-w-xl">
        <button
          type="button"
          onClick={() => setStatusFilter('')}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all dark:bg-slate-900 ${
            statusFilter === ''
              ? 'border-indigo-400 ring-2 ring-indigo-500/30 dark:border-indigo-500'
              : 'border-slate-200/80 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng góp ý</span>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {allFeedbacks.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter((prev) => (prev === 'Open' ? '' : 'Open'))}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all dark:bg-slate-900 ${
            statusFilter === 'Open'
              ? 'border-amber-400 ring-2 ring-amber-500/30 dark:border-amber-500'
              : 'border-slate-200/80 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Chờ phản hồi
          </span>
          <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">{openCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter((prev) => (prev === 'Replied' ? '' : 'Replied'))}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all dark:bg-slate-900 ${
            statusFilter === 'Replied'
              ? 'border-emerald-400 ring-2 ring-emerald-500/30 dark:border-emerald-500'
              : 'border-slate-200/80 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Đã phản hồi
          </span>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {repliedCount}
          </p>
        </button>
      </div>

      {/* Feedback List */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Đang tải góp ý...</p>
        </div>
      ) : visibleFeedbacks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <MessageSquareText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-semibold text-slate-800 dark:text-slate-100">
            {statusFilter ? 'Không có góp ý nào trong mục này' : 'Chưa có góp ý nào'}
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Khi Leader hoặc User gửi góp ý, nội dung sẽ xuất hiện ngay tại đây.'
              : 'Hãy gửi góp ý đầu tiên của bạn bằng biểu mẫu phía trên.'}
          </p>
        </div>
      ) : (
        <div className={isAdmin ? 'grid grid-cols-1 gap-4 xl:grid-cols-2' : 'space-y-4'}>
          {visibleFeedbacks.map((fb) => {
            const isReplying = replyingId === fb.id;
            const canDelete = isAdmin || fb.status === 'Open';
            const fbImages = Array.isArray(fb.images) ? fb.images : [];
            const fbReplyImages = Array.isArray(fb.reply_images) ? fb.reply_images : [];

            return (
              <article
                key={fb.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {getInitials(fb.created_by_name)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {fb.created_by_name}
                        </span>
                        <RoleBadge role={fb.created_by_role} />
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {fb.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                        {fb.created_by_email} • {formatDateTime(fb.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {fb.status === 'Replied' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đã phản hồi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800/80">
                        <Clock className="h-3.5 w-3.5" />
                        Chờ Admin phản hồi
                      </span>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeletingItem(fb)}
                        title="Xóa góp ý"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="mt-3.5 text-base font-semibold text-slate-900 dark:text-white">
                  {fb.title}
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {fb.content}
                </p>

                {/* Feedback attached images (interactive Lightbox) */}
                {fbImages.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                    {fbImages.map((src, idx) => (
                      <button
                        key={`${idx}-${src.slice(0, 28)}`}
                        type="button"
                        onClick={() =>
                          setLightboxState({ images: fbImages, index: idx, title: fb.title })
                        }
                        className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <img
                          src={src}
                          alt={`Ảnh đính kèm ${idx + 1}`}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition-opacity group-hover:opacity-100">
                          <ZoomIn className="h-5 w-5 text-white" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Admin Reply Display */}
                {fb.admin_reply && !isReplying && (
                  <div className="mt-4 rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        Phản hồi từ {fb.replied_by_name || 'Admin'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDateTime(fb.replied_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                      {fb.admin_reply}
                    </p>
                    {fbReplyImages.length > 0 && (
                      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {fbReplyImages.map((src, idx) => (
                          <button
                            key={`${idx}-${src.slice(0, 28)}`}
                            type="button"
                            onClick={() =>
                              setLightboxState({
                                images: fbReplyImages,
                                index: idx,
                                title: `Phản hồi: ${fb.title}`,
                              })
                            }
                            className="group relative aspect-video overflow-hidden rounded-xl border border-indigo-200 bg-slate-100 dark:border-indigo-800 dark:bg-slate-800"
                          >
                            <img
                              src={src}
                              alt={`Ảnh phản hồi ${idx + 1}`}
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition-opacity group-hover:opacity-100">
                              <ZoomIn className="h-5 w-5 text-white" />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Admin Reply Action / Inline Editor (with optional Ctrl+V / image upload) */}
                {isAdmin && (
                  <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    {isReplying ? (
                      <div className="space-y-3">
                        <textarea
                          rows={3}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Nhập phản hồi của Admin (bấm Ctrl + V để dán thêm ảnh minh họa nếu cần)..."
                          autoFocus
                          className={`resize-y ${inputClass}`}
                        />

                        {replyImages.length > 0 && (
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                            {replyImages.map((src, idx) => (
                              <div
                                key={`${idx}-${src.slice(0, 28)}`}
                                className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxState({
                                      images: replyImages,
                                      index: idx,
                                      title: 'Xem trước ảnh phản hồi',
                                    })
                                  }
                                  className="block h-full w-full"
                                >
                                  <img
                                    src={src}
                                    alt={`Ảnh phản hồi ${idx + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplyImages((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-rose-600"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <button
                              type="button"
                              disabled={processingImage || replyImages.length >= MAX_IMAGES}
                              onClick={() => replyFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <ImagePlus className="h-3.5 w-3.5 text-indigo-500" />
                              <span>Đính kèm ảnh ({replyImages.length})</span>
                            </button>
                            <input
                              ref={replyFileInputRef}
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={handleReplyFileChange}
                              className="hidden"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={replySubmitting}
                              onClick={() => {
                                setReplyingId(null);
                                setReplyText('');
                                setReplyImages([]);
                              }}
                              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={replySubmitting || processingImage}
                              onClick={() => handleSendReply(fb)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>{replySubmitting ? 'Đang gửi...' : 'Gửi phản hồi'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startReply(fb)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 transition-colors hover:bg-indigo-600 hover:text-white dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800/80 dark:hover:bg-indigo-600 dark:hover:text-white"
                      >
                        <Reply className="h-3.5 w-3.5" />
                        <span>{fb.admin_reply ? 'Chỉnh sửa phản hồi' : 'Phản hồi góp ý này'}</span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      </div>
      </div>

      <ConfirmModal
        open={Boolean(deletingItem)}
        title="Xóa góp ý này?"
        description={
          deletingItem
            ? `Bạn có chắc chắn muốn xóa góp ý "${deletingItem.title}"?`
            : ''
        }
        confirmLabel="Xóa góp ý"
        loading={false}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingItem(null)}
      />

      {lightboxState && (
        <ImageLightbox
          images={lightboxState.images}
          initialIndex={lightboxState.index}
          title={lightboxState.title}
          onClose={() => setLightboxState(null)}
        />
      )}
    </div>
  );
}
