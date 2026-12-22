import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
  Megaphone,
  Volume2,
  VolumeX,
  Square,
  X,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Check,
  RotateCcw,
  Send,
  SlidersHorizontal
} from 'lucide-react';
import Portal from '@/components/widgets/Portal';
import {
  cn,
  getQuickVoicePhrases,
  saveQuickVoicePhrases,
  DEFAULT_QUICK_VOICE_PHRASES,
  speakQuickPhrase,
  precacheQuickPhrase,
  stopAllTTS,
  QUICK_VOICE_PHRASES_KEY
} from '@/lib/utils';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';

const AUTO_CLOSE_KEY = 'pos_quick_voice_auto_close';

function QuickVoicePhrasesPopoverContent({ onClose, anchorRect, isMuted = false, onToggleMute }) {
  const isGlass = useGlassTheme();
  const popoverGlassStyle = useCardGlassStyle({
    opacity: 0.96,
    blur: 18,
    shadow: '0 18px 48px -12px rgba(0, 0, 0, 0.34), 0 0 0 1px rgba(0, 0, 0, 0.06)',
    borderOpacity: 0.3
  });

  const [phrases, setPhrases] = useState(() => getQuickVoicePhrases());
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [speakingId, setSpeakingId] = useState(null);
  const [isManageMode, setIsManageMode] = useState(false);
  const [autoClose, setAutoClose] = useState(() => localStorage.getItem(AUTO_CLOSE_KEY) !== 'false');

  const [customText, setCustomText] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newText, setNewText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  const [editText, setEditText] = useState('');

  const popoverRef = useRef(null);
  const quickInputRef = useRef(null);
  const addTextInputRef = useRef(null);
  const speakingTimerRef = useRef(null);

  // Compute smart clamped popover position (never clips past bottom or top of viewport)
  const positionInfo = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const width = Math.min(390, vw - 24);
    const maxH = Math.min(540, vh - 32);

    if (anchorRect && typeof anchorRect.right === 'number') {
      let left = anchorRect.right + 14;
      if (left + width > vw - 12) {
        left = Math.max(12, anchorRect.left - width - 14);
      }

      // If anchor is in the lower half of the viewport, anchor by `bottom` so it never overflows below screen
      const anchorCenterY = (anchorRect.top + anchorRect.bottom) / 2;
      if (anchorCenterY > vh * 0.45) {
        const bottom = Math.max(16, Math.min(vh - maxH - 16, vh - anchorRect.bottom - 24));
        return {
          style: { position: 'fixed', left, bottom, width, maxHeight: vh - bottom - 16 },
          originClass: 'origin-bottom-left'
        };
      }

      const top = Math.max(16, anchorRect.top - 8);
      return {
        style: { position: 'fixed', left, top, width, maxHeight: Math.min(maxH, vh - top - 16) },
        originClass: 'origin-top-left'
      };
    }

    // Fallback near sidebar left edge
    return {
      style: { position: 'fixed', left: 84, bottom: 16, width, maxHeight: maxH },
      originClass: 'origin-bottom-left'
    };
  }, [anchorRect]);

  // Close when clicking outside the popover
  useEffect(() => {
    const onMouseDown = (e) => {
      if (!popoverRef.current) return;
      if (popoverRef.current.contains(e.target)) return;
      // Let toggle button handle its own click without double-toggling
      if (e.target?.closest?.('[data-quick-voice-trigger="true"]')) return;
      onClose?.();
    };
    document.addEventListener('mousedown', onMouseDown, true);
    return () => document.removeEventListener('mousedown', onMouseDown, true);
  }, [onClose]);

  // Keep synced with other tabs / settings changes
  useEffect(() => {
    const sync = () => setPhrases(getQuickVoicePhrases());
    window.addEventListener('pos-quick-phrases-updated', sync);
    const onStorage = (e) => {
      if (e.key === QUICK_VOICE_PHRASES_KEY) sync();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('pos-quick-phrases-updated', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (speakingTimerRef.current) clearTimeout(speakingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (selectedIndex >= phrases.length && phrases.length > 0) {
      setSelectedIndex(phrases.length - 1);
    }
  }, [phrases.length, selectedIndex]);

  const triggerSpeak = useCallback((phrase, shouldAutoClose = autoClose) => {
    if (!phrase?.text) return;
    setSpeakingId(phrase.id || '__custom__');
    speakQuickPhrase(phrase.text);
    if (speakingTimerRef.current) clearTimeout(speakingTimerRef.current);
    speakingTimerRef.current = setTimeout(() => {
      setSpeakingId(null);
    }, 2200);

    if (shouldAutoClose && !isManageMode) {
      onClose?.();
    }
  }, [autoClose, isManageMode, onClose]);

  const handleSpeakCustom = useCallback(() => {
    const clean = customText.trim();
    if (!clean) return;
    triggerSpeak({ id: '__custom__', text: clean }, autoClose);
    setCustomText('');
  }, [customText, triggerSpeak, autoClose]);

  const handleSaveCustomAsPhrase = useCallback(() => {
    const clean = customText.trim();
    if (!clean) return;
    const item = {
      id: `qp_${Date.now()}`,
      label: clean.length > 24 ? `${clean.slice(0, 24)}…` : clean,
      text: clean
    };
    const next = saveQuickVoicePhrases([...phrases, item]);
    setPhrases(next);
    setCustomText('');
    precacheQuickPhrase(clean);
  }, [customText, phrases]);

  const handleAddPhrase = useCallback((e) => {
    e?.preventDefault();
    const cleanText = newText.trim();
    if (!cleanText) return;
    const item = {
      id: `qp_${Date.now()}`,
      label: newLabel.trim(),
      text: cleanText
    };
    const next = saveQuickVoicePhrases([...phrases, item]);
    setPhrases(next);
    setNewLabel('');
    setNewText('');
    precacheQuickPhrase(cleanText);
    addTextInputRef.current?.focus();
  }, [newLabel, newText, phrases]);

  const handleStartEdit = useCallback((item) => {
    setEditingId(item.id);
    setEditLabel(item.label || '');
    setEditText(item.text || '');
  }, []);

  const handleSaveEdit = useCallback(() => {
    const cleanText = editText.trim();
    if (!cleanText) return;
    const next = saveQuickVoicePhrases(
      phrases.map((p) =>
        p.id === editingId ? { ...p, label: editLabel.trim(), text: cleanText } : p
      )
    );
    setPhrases(next);
    setEditingId(null);
    precacheQuickPhrase(cleanText);
  }, [editingId, editLabel, editText, phrases]);

  const handleDeletePhrase = useCallback((id) => {
    const next = saveQuickVoicePhrases(phrases.filter((p) => p.id !== id));
    setPhrases(next);
    if (editingId === id) setEditingId(null);
  }, [phrases, editingId]);

  const handleMovePhrase = useCallback((index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= phrases.length) return;
    const copy = [...phrases];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    const next = saveQuickVoicePhrases(copy);
    setPhrases(next);
    setSelectedIndex(target);
  }, [phrases]);

  const handleResetDefaults = useCallback(() => {
    const next = saveQuickVoicePhrases(DEFAULT_QUICK_VOICE_PHRASES);
    setPhrases(next);
    next.forEach((p) => precacheQuickPhrase(p.text));
  }, []);

  const toggleAutoClose = useCallback(() => {
    setAutoClose((prev) => {
      const next = !prev;
      localStorage.setItem(AUTO_CLOSE_KEY, String(next));
      return next;
    });
  }, []);

  // Keyboard shortcuts while popover is open (Type B)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (editingId) {
          setEditingId(null);
          return;
        }
        if (isTyping) {
          e.target.blur();
          return;
        }
        onClose?.();
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        e.stopPropagation();
        quickInputRef.current?.focus();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && !isManageMode) {
        let num = null;
        if (e.key >= '1' && e.key <= '9') {
          num = parseInt(e.key, 10);
        } else if (e.code?.startsWith('Digit') && e.code.length === 6) {
          const d = parseInt(e.code[5], 10);
          if (d >= 1 && d <= 9) num = d;
        } else if (e.code?.startsWith('Numpad') && e.code.length === 7) {
          const d = parseInt(e.code[6], 10);
          if (d >= 1 && d <= 9) num = d;
        }
        if (num !== null) {
          const target = phrases[num - 1];
          if (target) {
            e.preventDefault();
            e.stopPropagation();
            setSelectedIndex(num - 1);
            triggerSpeak(target, !e.shiftKey && autoClose);
          }
          return;
        }
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        if (phrases.length > 0) {
          setSelectedIndex((prev) => (prev + 1) % phrases.length);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        if (phrases.length > 0) {
          setSelectedIndex((prev) => (prev - 1 + phrases.length) % phrases.length);
        }
      } else if (e.key === 'Enter' && !isManageMode) {
        const target = phrases[selectedIndex];
        if (target) {
          e.preventDefault();
          e.stopPropagation();
          triggerSpeak(target, !e.shiftKey && autoClose);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [phrases, selectedIndex, isManageMode, editingId, autoClose, triggerSpeak, onClose]);

  return (
    <m.div
      ref={popoverRef}
      initial={{ opacity: 0, scale: 0.9, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 8 }}
      transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.78 }}
      style={{ ...positionInfo.style, ...popoverGlassStyle }}
      className={cn(
        'z-[310000] rounded-2xl border p-3.5 space-y-2.5 text-foreground max-h-[76vh] flex flex-col transform-gpu no-print',
        positionInfo.originClass,
        !isGlass && 'bg-[var(--card-bg)] border-[var(--border-color)] shadow-2xl'
      )}
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
            <Megaphone size={15} strokeWidth={2.4} />
          </div>
          <span className="font-black text-xs uppercase tracking-wide text-foreground truncate">
            Đọc Loa Nhanh
          </span>
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-primary/12 text-primary shrink-0">
            Alt+L
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopAllTTS();
              setSpeakingId(null);
            }}
            className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-black flex items-center gap-1 transition-colors cursor-pointer"
            title="Dừng loa đang phát"
          >
            <Square size={9} fill="currentColor" />
            <span>Dừng</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsManageMode((v) => !v);
              setEditingId(null);
            }}
            className={cn(
              'px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition-colors cursor-pointer',
              isManageMode
                ? 'bg-primary text-white'
                : 'bg-black/[0.05] dark:bg-white/[0.07] text-foreground/80 hover:text-primary'
            )}
            title="Thêm / Sửa / Sắp xếp câu mẫu"
          >
            <SlidersHorizontal size={11} />
            <span>{isManageMode ? 'Xong' : 'Sửa'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-lg flex items-center justify-center text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
            title="Đóng (Esc)"
          >
            <X size={14} strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {/* Notification Sound Mute Toggle */}
      {onToggleMute && (
        <button
          type="button"
          onClick={onToggleMute}
          className={cn(
            'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors cursor-pointer select-none',
            isMuted
              ? 'bg-rose-500/[0.08] border-rose-500/25 hover:bg-rose-500/[0.13]'
              : 'bg-primary/[0.06] border-primary/20 hover:bg-primary/[0.11]'
          )}
          title={isMuted ? 'Bấm để bật lại âm thanh thông báo' : 'Bấm để tắt tiếng âm thanh thông báo'}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={cn(
                'w-6 h-6 rounded-lg flex items-center justify-center shrink-0',
                isMuted
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-primary/15 text-primary'
              )}
            >
              {isMuted ? <VolumeX size={13} strokeWidth={2.5} /> : <Volume2 size={13} strokeWidth={2.5} />}
            </div>
            <div className="flex flex-col items-start leading-tight min-w-0">
              <span className="text-[11px] font-black text-foreground truncate">
                Âm thanh thông báo
              </span>
              <span
                className={cn(
                  'text-[9.5px] font-bold',
                  isMuted ? 'text-rose-600 dark:text-rose-400' : 'text-primary'
                )}
              >
                {isMuted ? 'Đang tắt tiếng' : 'Đang bật'}
              </span>
            </div>
          </div>

          <div
            className={cn(
              'w-8 h-4.5 rounded-full p-0.5 transition-colors duration-200 shrink-0 flex items-center',
              isMuted ? 'bg-rose-500/35 justify-start' : 'bg-primary justify-end'
            )}
          >
            <div className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
          </div>
        </button>
      )}

      {/* Ad-hoc quick speak bar */}
      <div className="flex items-center gap-1.5">
        <input
          ref={quickInputRef}
          type="text"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSpeakCustom();
            }
          }}
          placeholder="Gõ câu bất kỳ + Enter... (phím /)"
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary transition-colors"
        />
        <button
          type="button"
          onClick={handleSpeakCustom}
          disabled={!customText.trim()}
          className="px-2.5 py-1.5 rounded-xl bg-primary hover:brightness-105 disabled:opacity-40 text-white text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer shrink-0"
          title="Đọc câu vừa gõ (Enter)"
        >
          <Send size={12} />
          <span>Đọc</span>
        </button>
        {customText.trim() && (
          <button
            type="button"
            onClick={handleSaveCustomAsPhrase}
            className="px-2 py-1.5 rounded-xl bg-primary/12 hover:bg-primary text-primary hover:text-white text-[11px] font-black flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
            title="Lưu thành câu mẫu"
          >
            <Plus size={12} />
            <span>Lưu</span>
          </button>
        )}
      </div>

      {/* Add form when in Manage Mode */}
      {isManageMode && (
        <form
          onSubmit={handleAddPhrase}
          className="p-2.5 rounded-xl bg-primary/[0.06] border border-primary/20 space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-primary uppercase tracking-wide">
              Thêm câu mẫu mới
            </span>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-[10px] font-bold text-muted-foreground hover:text-primary flex items-center gap-1 cursor-pointer"
              title="Khôi phục mặc định"
            >
              <RotateCcw size={10} />
              <span>Mặc định</span>
            </button>
          </div>
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Tên nút ngắn (tùy chọn)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-white/85 dark:bg-black/30 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
          />
          <div className="flex items-center gap-1.5">
            <input
              ref={addTextInputRef}
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Nội dung đọc ra loa..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/85 dark:bg-black/30 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={!newText.trim()}
              className="px-2.5 py-1.5 rounded-lg bg-primary hover:brightness-105 disabled:opacity-40 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus size={12} />
              <span>Thêm</span>
            </button>
          </div>
        </form>
      )}

      {/* Phrase list */}
      <div className="overflow-y-auto pr-0.5 space-y-1 flex-1 min-h-[120px]">
        {phrases.length === 0 ? (
          <div className="py-6 text-center text-xs font-bold text-muted-foreground">
            Chưa có câu mẫu nào. Bấm <span className="text-primary">Sửa</span> để thêm.
          </div>
        ) : (
          phrases.map((item, idx) => {
            const isSelected = !isManageMode && idx === selectedIndex;
            const isSpeaking = speakingId === item.id;
            const isEditing = isManageMode && editingId === item.id;
            const shortcutNum = idx < 9 ? idx + 1 : null;

            if (isEditing) {
              return (
                <div
                  key={item.id}
                  className="p-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-primary/40 space-y-1.5"
                >
                  <input
                    type="text"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    placeholder="Tên nút ngắn"
                    className="w-full px-2 py-1 rounded-lg bg-white/90 dark:bg-black/30 border border-black/10 dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveEdit();
                      }
                    }}
                    placeholder="Nội dung đọc ra loa"
                    autoFocus
                    className="w-full px-2 py-1 rounded-lg bg-white/90 dark:bg-black/30 border border-black/10 dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                  />
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-2 py-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] text-[10px] font-bold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="px-2.5 py-1 rounded-lg bg-primary text-white text-[10px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Check size={11} />
                      <span>Lưu</span>
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                onMouseEnter={() => !isManageMode && setSelectedIndex(idx)}
                onClick={() => !isManageMode && triggerSpeak(item, autoClose)}
                className={cn(
                  'group flex items-center gap-2 px-2.5 py-2 rounded-xl border transition-all select-none',
                  !isManageMode && 'cursor-pointer',
                  isSpeaking
                    ? 'bg-primary/15 border-primary/50'
                    : isSelected
                      ? 'bg-primary/[0.08] border-primary/40'
                      : 'bg-black/[0.02] dark:bg-white/[0.04] border-black/[0.05] dark:border-white/[0.07] hover:border-primary/30'
                )}
              >
                <div
                  className={cn(
                    'w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 transition-colors',
                    isSpeaking
                      ? 'bg-primary text-white'
                      : shortcutNum
                        ? isSelected
                          ? 'bg-primary text-white'
                          : 'bg-primary/12 text-primary'
                        : 'bg-black/[0.05] dark:bg-white/[0.08] text-muted-foreground'
                  )}
                >
                  {isSpeaking ? (
                    <Volume2 size={11} className="animate-pulse" />
                  ) : (
                    shortcutNum || '•'
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  {item.label ? (
                    <>
                      <div className="text-xs font-black text-foreground truncate leading-tight">
                        {item.label}
                      </div>
                      <div className="text-[10px] font-medium text-muted-foreground truncate">
                        {item.text}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs font-bold text-foreground truncate">
                      {item.text}
                    </div>
                  )}
                </div>

                {isManageMode && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => triggerSpeak(item, false)}
                      className="w-6 h-6 rounded-md bg-primary/10 hover:bg-primary hover:text-white text-primary flex items-center justify-center transition-colors cursor-pointer"
                      title="Nghe thử"
                    >
                      <Volume2 size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMovePhrase(idx, -1)}
                      disabled={idx === 0}
                      className="w-6 h-6 rounded-md bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/10 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      title="Đưa lên"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMovePhrase(idx, 1)}
                      disabled={idx === phrases.length - 1}
                      className="w-6 h-6 rounded-md bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/10 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      title="Đưa xuống"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      className="w-6 h-6 rounded-md bg-black/[0.04] dark:bg-white/[0.06] hover:text-primary flex items-center justify-center cursor-pointer"
                      title="Sửa"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePhrase(item.id)}
                      className="w-6 h-6 rounded-md bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                      title="Xóa"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Compact footer */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-muted-foreground">
        <div className="flex items-center gap-2 truncate">
          <span><kbd className="px-1 py-0.5 rounded bg-black/[0.06] dark:bg-white/10 text-foreground font-black">1–9</kbd> Đọc</span>
          <span><kbd className="px-1 py-0.5 rounded bg-black/[0.06] dark:bg-white/10 text-foreground font-black">/</kbd> Gõ</span>
          <span><kbd className="px-1 py-0.5 rounded bg-black/[0.06] dark:bg-white/10 text-foreground font-black">Esc</kbd> Đóng</span>
        </div>

        <button
          type="button"
          onClick={toggleAutoClose}
          className={cn(
            'px-2 py-0.5 rounded-md text-[10px] font-black transition-colors cursor-pointer shrink-0',
            autoClose
              ? 'bg-primary/12 text-primary'
              : 'bg-black/[0.05] dark:bg-white/[0.07] text-muted-foreground'
          )}
          title="Tự động đóng popover sau khi đọc"
        >
          {autoClose ? 'Tự đóng: Bật' : 'Tự đóng: Tắt'}
        </button>
      </div>
    </m.div>
  );
}

const QuickVoicePhrasesModal = React.memo(function QuickVoicePhrasesModal({
  isOpen = false,
  onClose,
  anchorRect = null,
  isMuted = false,
  onToggleMute
}) {
  return (
    <Portal zIndex={310000}>
      <AnimatePresence>
        {isOpen && (
          <QuickVoicePhrasesPopoverContent
            key="quick-voice-phrases-popover"
            onClose={onClose}
            anchorRect={anchorRect}
            isMuted={isMuted}
            onToggleMute={onToggleMute}
          />
        )}
      </AnimatePresence>
    </Portal>
  );
});

export default QuickVoicePhrasesModal;
