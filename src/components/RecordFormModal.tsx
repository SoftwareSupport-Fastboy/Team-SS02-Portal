import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  X,
  Trophy,
  FileText,
  ClipboardPaste,
  ImagePlus,
  Trash2,
  Save,
  Check,
  ZoomIn,
  Plus,
} from 'lucide-react';
import {
  CRITERIA_OPTIONS,
  RECORD_CATEGORIES,
  RECORD_STATUSES,
  SERVICE_OPTIONS,
  SS_SCORE_OPTIONS,
  appendMergedMarker,
  extractMergedSourceIds,
  formatSsScore,
  isManagerOrAdmin,
  parseSolvingSkillTickets,
  parseSsScoreValue,
  serializeSolvingSkillTickets,
  stripMergedMarker,
  type DataRecord,
  type RecordStatus,
  type SolvingSkillTicket,
  type User,
} from '../../shared/types';
import type { RecordInputPayload } from '../lib/api';
import { ImageLightbox } from './ImageLightbox';

interface RecordFormModalProps {
  open: boolean;
  user: User;
  record: DataRecord | null;
  cloneFrom?: DataRecord | null;
  submitting: boolean;
  onSubmit: (payload: RecordInputPayload) => Promise<void>;
  onClose: () => void;
}

const MAX_IMAGES = 8;

async function compressImageFile(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File ảnh không hợp lệ.'));
      img.onload = () => {
        const maxWidth = 1080;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Prefer ultra-compact WebP Base64 (typically 20-50KB), fallback to JPEG
        const webp = canvas.toDataURL('image/webp', 0.72);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp);
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function RecordFormModal({
  open,
  user,
  record,
  cloneFrom = null,
  submitting,
  onSubmit,
  onClose,
}: RecordFormModalProps) {
  const isEditing = Boolean(record);
  const isCloning = !isEditing && Boolean(cloneFrom);
  const canEditStatus = isEditing && isManagerOrAdmin(user.role);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [category, setCategory] = useState<string>('Solving Skill');
  const [criteria, setCriteria] = useState<string>(CRITERIA_OPTIONS[0]);
  const [caseId, setCaseId] = useState<string>('');
  const [ssScore, setSsScore] = useState<string>(SS_SCORE_OPTIONS[0]);
  const [service, setService] = useState<string>(SERVICE_OPTIONS[0]);
  const [title, setTitle] = useState<string>('');
  const [docUrl, setDocUrl] = useState<string>('');
  const [ticketUrl, setTicketUrl] = useState<string>('');
  const [ssTickets, setSsTickets] = useState<SolvingSkillTicket[]>([{ url: '', score: 1 }]);
  const [preservedMergedIds, setPreservedMergedIds] = useState<string[]>([]);
  const [description, setDescription] = useState<string>('');
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [images, setImages] = useState<string[]>([]);

  const [status, setStatus] = useState<RecordStatus>('Pending');
  const [rejectReason, setRejectReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const source = record || cloneFrom;
    if (source) {
      const normalizedCat =
        source.category === 'Document' || source.category === 'Video Clip'
          ? 'Doc / Clip'
          : source.category || 'Solving Skill';
      setCategory(normalizedCat);
      setCriteria(source.criteria || CRITERIA_OPTIONS[0]);
      setCaseId(source.case_id || '');
      setSsScore(
        source.ss_score && SS_SCORE_OPTIONS.includes(source.ss_score)
          ? source.ss_score
          : SS_SCORE_OPTIONS[0]
      );
      setService(source.service || SERVICE_OPTIONS[0]);
      setTitle(source.title || '');
      setDocUrl(source.doc_url || '');
      setTicketUrl(source.ticket_url || '');
      const parsedTickets = parseSolvingSkillTickets(source.ticket_url, source.ss_score);
      setSsTickets(
        parsedTickets.length > 0
          ? parsedTickets
          : [{ url: '', score: parseSsScoreValue(source.ss_score) || 1 }]
      );
      setPreservedMergedIds(record ? extractMergedSourceIds(record.description) : []);
      setDescription(stripMergedMarker(source.description || ''));
      setIsSolved(Boolean(source.is_solved));
      setImages(Array.isArray(source.images) ? source.images : []);
      setStatus(record ? record.status : 'Pending');
      setRejectReason(record ? record.reject_reason || '' : '');
    } else {
      setCategory('Solving Skill');
      setCriteria('Support Case');
      setCaseId('');
      setSsScore(SS_SCORE_OPTIONS[0]);
      setService(SERVICE_OPTIONS[0]);
      setTitle('');
      setDocUrl('');
      setTicketUrl('');
      setSsTickets([{ url: '', score: 1 }]);
      setPreservedMergedIds([]);
      setDescription('');
      setIsSolved(false);
      setImages([]);
      setStatus('Pending');
      setRejectReason('');
    }
    setError(null);
  }, [open, record, cloneFrom]);

  async function addImageFiles(files: Array<File | Blob>) {
    if (files.length === 0) return;
    setProcessingImage(true);
    setError(null);
    try {
      const remaining = Math.max(0, MAX_IMAGES - images.length);
      if (remaining === 0) {
        setError(`Chỉ được đính kèm tối đa ${MAX_IMAGES} ảnh.`);
        return;
      }
      const selected = files.slice(0, remaining);
      const compressed = await Promise.all(selected.map((f) => compressImageFile(f)));
      setImages((prev) => [...prev, ...compressed].slice(0, MAX_IMAGES));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý ảnh.');
    } finally {
      setProcessingImage(false);
    }
  }

  // Global Ctrl+V paste handler while modal is open
  useEffect(() => {
    if (!open) return;
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageBlobs: Blob[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) imageBlobs.push(blob);
        }
      }
      if (imageBlobs.length > 0) {
        e.preventDefault();
        addImageFiles(imageBlobs);
      }
    }
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  });

  if (!open) return null;

  async function handlePasteField(setter: (val: string) => void) {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setter(text.trim());
    } catch {
      // Clipboard API may be blocked if permission not granted
    }
  }

  function handleCategorySelect(nextCat: string) {
    setCategory(nextCat);
    if (!isEditing) {
      if (nextCat === 'Doc / Clip') {
        setCriteria('Doc / Clip');
      } else {
        setCriteria('Support Case');
        setSsScore(SS_SCORE_OPTIONS[0]);
      }
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (fileList && fileList.length > 0) {
      addImageFiles(Array.from(fileList));
    }
    e.target.value = '';
  }

  function handleSsScoreDropdownChange(nextScoreStr: string) {
    setSsScore(nextScoreStr);
    const nextVal = parseSsScoreValue(nextScoreStr) || 1;
    if (ssTickets.length === 1) {
      setSsTickets([{ ...ssTickets[0], score: nextVal }]);
    }
  }

  function handleAddSsTicket() {
    if (ssTickets.length >= 10) return;
    const targetVal = parseSsScoreValue(ssScore) || 1;
    const currentSum = ssTickets.reduce((s, t) => s + t.score, 0);
    const defaultNewScore =
      targetVal > currentSum ? Math.min(10, Math.max(1, targetVal - currentSum)) : 1;
    const next = [...ssTickets, { url: '', score: defaultNewScore }];
    setSsTickets(next);
    const nextSum = next.reduce((s, t) => s + t.score, 0);
    if (nextSum >= 1 && nextSum <= 10) {
      setSsScore(formatSsScore(nextSum));
    }
  }

  function handleUpdateSsTicketUrl(index: number, url: string) {
    setSsTickets((prev) => prev.map((t, i) => (i === index ? { ...t, url } : t)));
  }

  function handleUpdateSsTicketScore(index: number, score: number) {
    const clamped = Math.min(10, Math.max(1, score));
    const next = ssTickets.map((t, i) => (i === index ? { ...t, score: clamped } : t));
    setSsTickets(next);
    const nextSum = next.reduce((s, t) => s + t.score, 0);
    if (nextSum >= 1 && nextSum <= 10) {
      setSsScore(formatSsScore(nextSum));
    }
  }

  function handleRemoveSsTicket(index: number) {
    if (ssTickets.length <= 1) return;
    const next = ssTickets.filter((_, i) => i !== index);
    setSsTickets(next);
    const nextSum = next.reduce((s, t) => s + t.score, 0);
    if (nextSum >= 1 && nextSum <= 10) {
      setSsScore(formatSsScore(nextSum));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError(
        category === 'Solving Skill'
          ? 'Vui lòng nhập Vấn đề.'
          : 'Vui lòng nhập Tên Doc / Clip.'
      );
      return;
    }

    let finalTicketUrl = ticketUrl.trim();
    let finalSsScore = ssScore;

    if (category === 'Solving Skill') {
      const hasEmptyRow = ssTickets.some((t) => !t.url.trim());
      const validTickets = ssTickets.filter((t) => t.url.trim().length > 0);
      if (validTickets.length === 0) {
        setError('Vui lòng nhập ít nhất 1 Ticket Solving Skill.');
        return;
      }
      if (hasEmptyRow) {
        setError('Vui lòng điền đủ link cho tất cả các dòng Ticket Solving Skill (hoặc xóa dòng trống).');
        return;
      }
      const totalScore = validTickets.reduce((s, t) => s + t.score, 0);
      if (totalScore > 10) {
        setError(
          `Tổng điểm các Ticket Solving Skill đang là ${totalScore}/10 (vượt quá 10/10). Vui lòng điều chỉnh lại điểm từng ticket hoặc tách sang mục mới.`
        );
        return;
      }
      finalTicketUrl = serializeSolvingSkillTickets(validTickets);
      finalSsScore = formatSsScore(totalScore);
    } else if (!docUrl.trim()) {
      setError('Vui lòng nhập Link Doc / Clip.');
      return;
    }
    setError(null);

    const finalDescription =
      preservedMergedIds.length > 0
        ? appendMergedMarker(description.trim(), preservedMergedIds)
        : description.trim();

    try {
      await onSubmit({
        title: title.trim(),
        category,
        description: finalDescription,
        criteria: category === 'Solving Skill' ? criteria : 'Doc / Clip',
        case_id: category === 'Solving Skill' ? caseId.trim() : '',
        ss_score: category === 'Solving Skill' ? finalSsScore : '',
        service: category === 'Solving Skill' ? service : '',
        ticket_url: finalTicketUrl,
        doc_url: category === 'Solving Skill' ? '' : docUrl.trim(),
        is_solved: category === 'Solving Skill' ? isSolved : false,
        images,
        ...(canEditStatus
          ? {
              status,
              reject_reason: status === 'Denied' ? rejectReason.trim() || null : null,
            }
          : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu dữ liệu.');
    }
  }

  const criteriaList = CRITERIA_OPTIONS.includes(criteria)
    ? CRITERIA_OPTIONS
    : [criteria, ...CRITERIA_OPTIONS];
  const scoreList = SS_SCORE_OPTIONS.includes(ssScore)
    ? SS_SCORE_OPTIONS
    : [ssScore, ...SS_SCORE_OPTIONS];
  const serviceList = SERVICE_OPTIONS.includes(service)
    ? SERVICE_OPTIONS
    : [service, ...SERVICE_OPTIONS];

  const headingLabel = category === 'Solving Skill' ? 'Solving Skill (SS)' : 'Doc / Clip';

  const inputClass =
    'block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:placeholder:text-slate-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-xs sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
              {category === 'Solving Skill' ? (
                <Trophy className="h-5 w-5" />
              ) : (
                <FileText className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                {isEditing
                  ? `Chỉnh sửa ${headingLabel}`
                  : isCloning
                    ? `Tạo lại yêu cầu ${headingLabel}`
                    : `Thêm ${headingLabel}`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditing
                  ? `Người tạo: ${record?.created_by_name}`
                  : isCloning
                    ? 'Khởi tạo thành 1 yêu cầu mới (Pending) với toàn bộ thông tin cũ'
                    : `Người tạo: ${user.name} • Trạng thái mặc định: Pending`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          {isCloning && cloneFrom?.reject_reason && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
              <strong className="font-semibold">Góp ý từ lần bị từ chối trước:</strong>{' '}
              {cloneFrom.reject_reason}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Type switcher: Solving Skill / Doc / Clip */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Loại duyệt
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {RECORD_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySelect(cat)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500/30 dark:border-indigo-500 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {cat === 'Solving Skill' ? (
                      <Trophy className="h-4 w-4 shrink-0" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {category === 'Solving Skill' ? (
            <>
              {/* Row 1: Tiêu chí | ID | Loại Solving Skill */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="rec-criteria"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Tiêu chí
                  </label>
                  <select
                    id="rec-criteria"
                    value={criteria}
                    onChange={(e) => setCriteria(e.target.value)}
                    className={`mt-1.5 ${inputClass}`}
                  >
                    {criteriaList.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rec-case-id"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    ID
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="rec-case-id"
                      type="text"
                      value={caseId}
                      onChange={(e) => setCaseId(e.target.value)}
                      placeholder="VD: 13352"
                      className={`${inputClass} pr-9`}
                    />
                    <button
                      type="button"
                      onClick={() => handlePasteField(setCaseId)}
                      title="Dán từ clipboard"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                    >
                      <ClipboardPaste className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="rec-score"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Loại Solving Skill
                  </label>
                  <select
                    id="rec-score"
                    value={ssScore}
                    onChange={(e) => handleSsScoreDropdownChange(e.target.value)}
                    className={`mt-1.5 ${inputClass}`}
                  >
                    {scoreList.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Dịch vụ */}
              <div>
                <label
                  htmlFor="rec-service"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Dịch vụ
                </label>
                <select
                  id="rec-service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className={`mt-1.5 ${inputClass}`}
                >
                  {serviceList.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Row 3: Vấn đề */}
              <div>
                <label
                  htmlFor="record-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Vấn đề <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="record-title"
                    type="text"
                    required
                    maxLength={250}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Kết nối POS và Clover..."
                    className={`${inputClass} pr-9`}
                  />
                  <button
                    type="button"
                    onClick={() => handlePasteField(setTitle)}
                    title="Dán từ clipboard"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Row 4: Danh sách Ticket Solving Skill (bắt buộc, hỗ trợ nhiều ticket 1-10/10 SS) */}
              {(() => {
                const totalTicketScore = ssTickets.reduce((s, t) => s + t.score, 0);
                const isComplete = totalTicketScore === 10;
                const isOver = totalTicketScore > 10;
                return (
                  <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Ticket Solving Skill <span className="text-rose-500">*</span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isOver
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300'
                              : isComplete
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                                : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300'
                          }`}
                        >
                          {ssTickets.length} ticket • Tổng: {totalTicketScore}/10 SS
                          {isComplete ? ' (Đủ 1.0!)' : isOver ? ' (Vượt 10/10)' : ''}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={ssTickets.length >= 10}
                        onClick={handleAddSsTicket}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-800/80 dark:bg-slate-800 dark:text-indigo-300 dark:hover:bg-indigo-950/70"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Thêm ticket</span>
                      </button>
                    </div>

                    <div className="mt-2.5 space-y-2">
                      {ssTickets.map((ticket, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col gap-2 sm:flex-row sm:items-center"
                        >
                          <div className="relative flex-1">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                              #{idx + 1}
                            </span>
                            <input
                              type="text"
                              required
                              value={ticket.url}
                              onChange={(e) => handleUpdateSsTicketUrl(idx, e.target.value)}
                              placeholder="https://crm.fastboy.dev/tickets/detail/1553641"
                              className={`${inputClass} pl-9 pr-9`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handlePasteField((val) => handleUpdateSsTicketUrl(idx, val))
                              }
                              title="Dán link từ clipboard"
                              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                            >
                              <ClipboardPaste className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Điểm SS cho ticket ${idx + 1}`}
                              value={ticket.score}
                              onChange={(e) =>
                                handleUpdateSsTicketScore(idx, Number(e.target.value))
                              }
                              className="rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"
                            >
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <option key={n} value={n}>
                                  {n}/10 SS
                                </option>
                              ))}
                            </select>

                            {ssTickets.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSsTicket(idx)}
                                title="Xóa dòng ticket này"
                                className="rounded-xl border border-rose-200 bg-white p-2.5 text-rose-500 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Có thể thêm nhiều ticket (mỗi ticket từ 1/10 đến 10/10 SS). Tổng điểm tự
                      động cộng vào Loại Solving Skill (tối đa 10/10).
                    </p>
                  </div>
                );
              })()}
            </>
          ) : (
            <>
              {/* Doc / Clip fields: Tên Doc / Clip | Link Doc / Clip | Ticket tài liệu */}
              <div>
                <label
                  htmlFor="record-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Tên Doc / Clip <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="record-title"
                    type="text"
                    required
                    maxLength={250}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Lot Management hoặc Video Demo Volt POS"
                    className={`${inputClass} pr-9`}
                  />
                  <button
                    type="button"
                    onClick={() => handlePasteField(setTitle)}
                    title="Dán từ clipboard"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="rec-doc-url"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Link Doc / Clip <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="rec-doc-url"
                    type="text"
                    required
                    value={docUrl}
                    onChange={(e) => setDocUrl(e.target.value)}
                    placeholder="https://docs.google.com/... hoặc https://canva.link/..."
                    className={`${inputClass} pr-9`}
                  />
                  <button
                    type="button"
                    onClick={() => handlePasteField(setDocUrl)}
                    title="Dán link từ clipboard"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="rec-ticket-url"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Ticket tài liệu{' '}
                  <span className="font-normal text-slate-400 dark:text-slate-500">
                    (không bắt buộc)
                  </span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="rec-ticket-url"
                    type="text"
                    value={ticketUrl}
                    onChange={(e) => setTicketUrl(e.target.value)}
                    placeholder="https://crm.fastboy.dev/tickets/detail/..."
                    className={`${inputClass} pr-9`}
                  />
                  <button
                    type="button"
                    onClick={() => handlePasteField(setTicketUrl)}
                    title="Dán link từ clipboard"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Row 5: Leader phản hồi + Đã Solve Ticket */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="record-description"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Leader phản hồi / Ghi chú (chữ hoặc dán ảnh chụp Chat)
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={isSolved}
                  onChange={(e) => setIsSolved(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
                />
                <span className="inline-flex items-center gap-1">
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  Đã Solve Ticket
                </span>
              </label>
            </div>
            <textarea
              id="record-description"
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú phản hồi của Leader (hoặc bấm Ctrl + V để dán trực tiếp ảnh chụp tin nhắn duyệt)..."
              className={`mt-1.5 resize-y ${inputClass}`}
            />
          </div>

          {/* Row 6: Ảnh minh chứng / Leader phản hồi */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ảnh Leader phản hồi / Minh chứng
                </span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                  {images.length} ảnh
                </span>
              </div>

              <button
                type="button"
                disabled={processingImage || images.length >= MAX_IMAGES}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ImagePlus className="h-3.5 w-3.5 text-indigo-500" />
                <span>Chọn ảnh</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="mt-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
              {processingImage ? (
                <span>Đang nén ảnh...</span>
              ) : (
                <span>
                  Nhấn <strong className="text-slate-700 dark:text-slate-200">Ctrl + V</strong> để
                  dán trực tiếp ảnh chụp màn hình (tự động nén WebP sang mã Base64 siêu nhẹ — không
                  tốn Supabase Storage).
                </span>
              )}
            </div>

            {images.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {images.map((src, idx) => (
                  <div
                    key={`${idx}-${src.slice(0, 32)}`}
                    className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewIdx(idx)}
                      title="Bấm để phóng to xem ảnh"
                      className="block h-full w-full"
                    >
                      <img
                        src={src}
                        alt={`Ảnh đính kèm ${idx + 1}`}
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
                      className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white opacity-90 hover:bg-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {canEditStatus && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              <div>
                <label
                  htmlFor="record-status"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >
                  Trạng thái duyệt (Leader / Admin)
                </label>
                <select
                  id="record-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RecordStatus)}
                  className={`mt-1.5 ${inputClass}`}
                >
                  {RECORD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {status === 'Denied' && (
                <div>
                  <label
                    htmlFor="record-reject-reason"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Lý do từ chối
                  </label>
                  <input
                    id="record-reject-reason"
                    type="text"
                    maxLength={1000}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Nhập lý do từ chối ngắn gọn..."
                    className={`mt-1 ${inputClass}`}
                  />
                </div>
              )}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={submitting || processingImage}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Đang lưu...'
                  : isEditing
                    ? 'Lưu thay đổi'
                    : `Lưu ${headingLabel}`}
              </span>
            </button>
          </div>
        </form>
      </div>

      {previewIdx !== null && images.length > 0 && (
        <ImageLightbox
          images={images}
          initialIndex={previewIdx}
          title={title || 'Xem trước ảnh đính kèm'}
          onClose={() => setPreviewIdx(null)}
        />
      )}
    </div>
  );
}
