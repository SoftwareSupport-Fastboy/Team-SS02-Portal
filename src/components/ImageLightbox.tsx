import { useEffect, useRef, useState, type MouseEvent, type WheelEvent } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react';

interface ImageLightboxProps {
  images: string[];
  initialIndex: number;
  title?: string;
  onClose: () => void;
}

export function ImageLightbox({
  images,
  initialIndex,
  title,
  onClose,
}: ImageLightboxProps) {
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1))
  );
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  const currentSrc = images[index];

  function resetTransform() {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }

  function goPrev() {
    setIndex((prev) => (prev - 1 + images.length) % images.length);
    resetTransform();
  }

  function goNext() {
    setIndex((prev) => (prev + 1) % images.length);
    resetTransform();
  }

  function zoomIn() {
    setScale((s) => Math.min(4, Number((s + 0.35).toFixed(2))));
  }

  function zoomOut() {
    setScale((s) => {
      const next = Math.max(0.5, Number((s - 0.35).toFixed(2)));
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  }

  function handleDoubleClick() {
    if (scale > 1) {
      resetTransform();
    } else {
      setScale(2.2);
    }
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    if (e.deltaY < 0) {
      zoomIn();
    } else {
      zoomOut();
    }
  }

  function handleMouseDown(e: MouseEvent) {
    if (scale <= 1) return;
    e.preventDefault();
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  }

  function handleMouseMove(e: MouseEvent) {
    if (!dragging) return;
    setOffset({
      x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.y),
    });
  }

  function handleMouseUp() {
    setDragging(false);
  }

  function handleDownload() {
    if (!currentSrc) return;
    const ext = currentSrc.includes('image/webp')
      ? 'webp'
      : currentSrc.includes('image/png')
        ? 'png'
        : 'jpg';
    const a = document.createElement('a');
    a.href = currentSrc;
    a.download = `ss02-image-${index + 1}.${ext}`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && images.length > 1) goPrev();
      else if (e.key === 'ArrowRight' && images.length > 1) goNext();
      else if (e.key === '+' || e.key === '=') zoomIn();
      else if (e.key === '-') zoomOut();
      else if (e.key === '0') resetTransform();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentSrc) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950/92 text-white backdrop-blur-sm"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-900/70 px-4 py-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">
            {title || 'Xem ảnh đính kèm'}
          </p>
          <p className="text-xs text-slate-400">
            Ảnh {index + 1} / {images.length} • {Math.round(scale * 100)}% (Cuộn chuột hoặc nhấp
            đúp để phóng to)
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={zoomOut}
            title="Thu nhỏ (-)"
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetTransform}
            title="Đặt lại 100% (0)"
            className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            onClick={zoomIn}
            title="Phóng to (+)"
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            title="Xoay 90°"
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          {(scale !== 1 || rotation !== 0) && (
            <button
              type="button"
              onClick={resetTransform}
              title="Khôi phục gốc"
              className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            title="Tải ảnh xuống"
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Đóng (Esc)"
            className="ml-1 rounded-lg bg-white/10 p-2 text-white hover:bg-rose-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Interactive Stage */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-4"
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {images.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            title="Ảnh trước (←)"
            className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/75 text-white ring-1 ring-white/15 backdrop-blur-sm hover:bg-indigo-600"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        <img
          src={currentSrc}
          alt={`Ảnh ${index + 1}`}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            handleDoubleClick();
          }}
          onMouseDown={handleMouseDown}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale}) rotate(${rotation}deg)`,
            transition: dragging ? 'none' : 'transform 150ms ease-out',
            cursor: scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
          }}
          className="max-h-full max-w-full rounded-xl object-contain shadow-2xl select-none"
        />

        {images.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            title="Ảnh tiếp (→)"
            className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/75 text-white ring-1 ring-white/15 backdrop-blur-sm hover:bg-indigo-600"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      {images.length > 1 && (
        <div
          className="flex items-center justify-center gap-2 overflow-x-auto border-t border-white/10 bg-slate-900/70 px-4 py-3"
          onClick={(e) => e.stopPropagation()}
        >
          {images.map((src, i) => (
            <button
              key={`${i}-${src.slice(0, 24)}`}
              type="button"
              onClick={() => {
                setIndex(i);
                resetTransform();
              }}
              className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                i === index
                  ? 'border-indigo-400 opacity-100 ring-2 ring-indigo-400/40'
                  : 'border-transparent opacity-55 hover:opacity-90'
              }`}
            >
              <img src={src} alt={`Thumb ${i + 1}`} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
