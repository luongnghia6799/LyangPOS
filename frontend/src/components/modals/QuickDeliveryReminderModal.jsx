import React, { useState, useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { 
  Truck, 
  Clock, 
  X, 
  Check, 
  Calendar, 
  User, 
  Package, 
  Volume2, 
  ExternalLink,
  Sparkles
} from 'lucide-react';
import axios from 'axios';
import Portal from '../widgets/Portal';
import CustomDateTimePicker from '../forms/CustomDateTimePicker';
import { cn, playSuccessSound, normalizeUOM } from '../../lib/utils';
import { queryClient } from '../../lib/queryClient';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const QUICK_PRESETS = [
  { label: '+30 Phút', mins: 30 },
  { label: '+1 Giờ', mins: 60 },
  { label: '+2 Giờ', mins: 120 },
  { label: 'Chiều nay (14:00)', todayHour: 14 },
  { label: 'Chiều tối (16:30)', todayHour: 16, todayMin: 30 },
  { label: 'Sáng mai (08:00)', tomorrowHour: 8 },
  { label: 'Chiều mai (14:00)', tomorrowHour: 14 },
];

export default function QuickDeliveryReminderModal({
  isOpen,
  onClose,
  partner = null,
  fertilizerItems = [],
  onSuccess = null,
  onOpenFullReminder = null
}) {
  const partnerName = partner?.name || 'Khách lẻ';
  const partnerPhone = partner?.phone || '';
  const partnerAddress = partner?.address || '';

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [remindAt, setRemindAt] = useState('');
  const [ttsMessage, setTtsMessage] = useState('');
  const [priority, setPriority] = useState('high');
  const [activePresetIdx, setActivePresetIdx] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isGlassTheme = useGlassTheme();
  const rawModalGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const modalBackdropLayerStyle = isGlassTheme
    ? {
        backgroundColor: rawModalGlassStyle.backdropFilter
          ? rawModalGlassStyle.backgroundColor
          : (isDarkDoc ? 'rgba(14, 22, 16, 0.88)' : 'rgba(255, 255, 255, 0.88)'),
        ...(rawModalGlassStyle.backgroundImage ? { backgroundImage: rawModalGlassStyle.backgroundImage } : {}),
        backdropFilter: rawModalGlassStyle.backdropFilter || 'blur(20px)',
        WebkitBackdropFilter: rawModalGlassStyle.WebkitBackdropFilter || 'blur(20px)',
        transform: 'translateZ(0)',
        contain: 'strict',
      }
    : null;
  const modalBorderStyle = isGlassTheme
    ? {
        borderColor: rawModalGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
      }
    : {};

  // Helper to format Date into YYYY-MM-DDTHH:mm
  const formatDateTime = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d}T${h}:${min}`;
  };

  // Generate default values when opening
  useEffect(() => {
    if (isOpen) {
      const defaultTitle = `Chở phân cho ${partnerName}`;
      setTitle(defaultTitle);

      // Default time: 1 hour from now
      const defaultDate = new Date();
      defaultDate.setMinutes(defaultDate.getMinutes() + 60);
      setRemindAt(formatDateTime(defaultDate));

      // Build fertilizer item list description
      const lines = [];
      if (fertilizerItems && fertilizerItems.length > 0) {
        lines.push('📦 DANH SÁCH PHÂN CẦN GIAO:');
        fertilizerItems.forEach(item => {
          const qty = item.quantity !== undefined ? item.quantity : 1;
          const unit = item.unit ? ` ${normalizeUOM(item.unit)}` : '';
          const name = item.product_name || item.name || 'Phân bón';
          lines.push(`• ${qty}${unit} - ${name}`);
        });
      }

      const contactInfo = [];
      if (partnerName && partnerName !== 'Khách lẻ') {
        contactInfo.push(`Khách hàng: ${partnerName}`);
      }
      if (partnerPhone) {
        contactInfo.push(`SĐT: ${partnerPhone}`);
      }
      if (partnerAddress) {
        contactInfo.push(`Địa chỉ: ${partnerAddress}`);
      }

      if (contactInfo.length > 0) {
        lines.push('');
        lines.push('📍 THÔNG TIN GIAO HÀNG:');
        lines.push(contactInfo.join(' | '));
      }

      setDescription(lines.join('\n'));
      setTtsMessage(`Có nhắc nhở chở phân cho ${partnerName}`);
      setPriority('high');
      setError(null);
    }
  }, [isOpen, partnerName, partnerPhone, partnerAddress, fertilizerItems]);

  // Apply preset button
  const handleApplyPreset = (preset, idx) => {
    setActivePresetIdx(idx);
    const now = new Date();
    if (preset.mins) {
      now.setMinutes(now.getMinutes() + preset.mins);
    } else if (preset.todayHour !== undefined) {
      now.setHours(preset.todayHour, preset.todayMin || 0, 0, 0);
      if (now <= new Date()) {
        now.setDate(now.getDate() + 1);
      }
    } else if (preset.tomorrowHour !== undefined) {
      now.setDate(now.getDate() + 1);
      now.setHours(preset.tomorrowHour, preset.tomorrowMin || 0, 0, 0);
    }
    setRemindAt(formatDateTime(now));
  };

  // Submit Reminder
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề nhắc nhở');
      return;
    }
    if (!remindAt) {
      setError('Vui lòng chọn thời gian nhắc nhở');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        remind_at: remindAt,
        repeat_type: 'once',
        sound_theme: 'tts',
        tts_message: ttsMessage.trim() || title.trim(),
        priority,
        color: '#2d5016',
      };

      await axios.post('/api/reminders', payload);

      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      try {
        const syncChan = new BroadcastChannel('pos_data_sync');
        syncChan.postMessage({ type: 'REMINDER_UPDATED' });
        syncChan.close();
      } catch (e) {}
      window.dispatchEvent(new CustomEvent('pos_reminders_updated'));

      playSuccessSound();
      if (onSuccess) {
        onSuccess(`Đã tạo nhắc nhở: ${title.trim()}!`);
      }
      onClose();
    } catch (err) {
      console.error('Failed to create delivery reminder:', err);
      setError(err.response?.data?.message || err.message || 'Lỗi khi lưu nhắc nhở, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  // Open Full Reminder Modal with prefill
  const handleOpenAdvanced = () => {
    if (onOpenFullReminder) {
      onOpenFullReminder({
        title,
        description,
        remindAt,
        ttsMessage,
        priority,
        color: '#2d5016'
      });
    } else {
      window.dispatchEvent(new CustomEvent('pos_open_reminders', {
        detail: {
          title,
          description,
          remindAt,
          ttsMessage,
          priority,
          color: '#2d5016'
        }
      }));
    }
    onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 select-none font-sans">
            {/* Backdrop */}
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[4px] transform-gpu"
            />

            {/* Modal Dialog */}
            <m.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10, transition: { duration: 0.14 } }}
              transition={{ type: 'spring', stiffness: 440, damping: 32, mass: 0.75 }}
              style={modalBorderStyle}
              className={cn(
                'relative z-10 w-full max-w-[520px] rounded-[28px] shadow-[0_28px_80px_-18px_rgba(0,0,0,0.42)] border overflow-hidden flex flex-col max-h-[92vh] transform-gpu text-slate-900 dark:text-slate-100',
                !isGlassTheme && 'bg-[#fbf9f4] dark:bg-[#141816] border-black/10 dark:border-white/10'
              )}
            >
              {/* Isolated Static Glass Backdrop Layer */}
              {modalBackdropLayerStyle && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none z-0 rounded-[inherit]"
                  style={modalBackdropLayerStyle}
                />
              )}

              {/* Header */}
              <div className="relative z-10 px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                    <Truck size={20} strokeWidth={2.4} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-black text-slate-900 dark:text-white uppercase tracking-tight truncate">
                        Nhắc nhở chở phân
                      </h3>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 text-primary font-extrabold uppercase shrink-0">
                        Giao hàng
                      </span>
                    </div>
                    <p className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                      <User size={12} strokeWidth={2.4} className="text-primary shrink-0" />
                      <span>Đối tác: <span className="text-slate-900 dark:text-white font-extrabold">{partnerName}</span></span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-black/[0.045] hover:bg-black/[0.09] dark:bg-white/[0.06] dark:hover:bg-white/[0.14] text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="Đóng (ESC)"
                >
                  <X size={15} strokeWidth={2.5} />
                </button>
              </div>

              {/* Form Body */}
              <form
                onSubmit={handleSubmit}
                className="relative z-10 p-5 overflow-y-auto overscroll-contain space-y-4 flex-1 custom-scrollbar"
                style={{ willChange: 'scroll-position', transform: 'translateZ(0)' }}
              >
                {error && (
                  <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-bold">
                    {error}
                  </div>
                )}

                {/* Title */}
                <div>
                  <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 ml-1">
                    Tiêu đề nhắc nhở <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ví dụ: Chở phân cho Chú Ba..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.06] text-slate-900 dark:text-white text-sm font-bold outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-all"
                  />
                </div>

                {/* Quick Presets & DateTime Picker */}
                <div>
                  <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 ml-1 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Clock size={12} className="text-primary" />
                      <span>Thời gian nhắc nhở <span className="text-rose-500">*</span></span>
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold normal-case">
                      Chọn giờ nhanh
                    </span>
                  </label>

                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {QUICK_PRESETS.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleApplyPreset(p, idx)}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-[11px] font-extrabold transition-all active:scale-95 cursor-pointer',
                          activePresetIdx === idx
                            ? 'bg-primary text-white shadow-xs'
                            : 'bg-black/[0.045] dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-primary/12 hover:text-primary'
                        )}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <CustomDateTimePicker
                    value={remindAt}
                    onChange={(val) => {
                      setActivePresetIdx(-1);
                      setRemindAt(val);
                    }}
                    triggerClassName="bg-white/80 dark:bg-white/[0.06] border-black/[0.08] dark:border-white/[0.1] rounded-2xl py-2.5 px-3.5 hover:border-primary/40"
                    placeholder="Chọn ngày và giờ hẹn giao phân..."
                  />
                </div>

                {/* Delivery Details & Items */}
                <div>
                  <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 ml-1 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Package size={12} className="text-primary" />
                      <span>Chi tiết hàng hóa & thông tin giao</span>
                    </span>
                    {fertilizerItems && fertilizerItems.length > 0 && (
                      <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 text-primary">
                        {fertilizerItems.length} loại phân
                      </span>
                    )}
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Nội dung hàng hóa, ghi chú địa điểm giao, dặn dò..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.06] text-slate-900 dark:text-white text-xs font-medium outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-all font-sans leading-relaxed"
                  />
                </div>

                {/* TTS Voice Announcement Preview */}
                <div className="p-3.5 rounded-2xl bg-primary/[0.06] dark:bg-primary/[0.12] border border-primary/15">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Volume2 size={13} strokeWidth={2.4} />
                      <span>Giọng đọc AI nhắc qua loa</span>
                    </span>
                    <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-primary/12 text-primary">
                      Tự động phát
                    </span>
                  </div>
                  <input
                    type="text"
                    value={ttsMessage}
                    onChange={(e) => setTtsMessage(e.target.value)}
                    placeholder="Câu nói AI sẽ đọc qua loa..."
                    className="w-full px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white/85 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 text-xs font-semibold outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-all"
                  />
                </div>
              </form>

              {/* Footer Actions */}
              <div className="relative z-10 px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenAdvanced}
                  className="text-xs font-extrabold text-slate-500 dark:text-slate-400 hover:text-primary flex items-center gap-1 transition-colors cursor-pointer"
                  title="Mở toàn bộ giao diện quản lý nhắc nhở để đặt lặp lại, chọn chuông..."
                >
                  <span>Nâng cao</span>
                  <ExternalLink size={12} strokeWidth={2.4} />
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-2xl text-xs font-extrabold text-slate-600 dark:text-slate-300 bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
                  >
                    Hủy bỏ
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSubmit}
                    className="px-5 py-2 rounded-2xl text-xs font-black bg-primary hover:brightness-110 active:scale-95 text-white shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 uppercase tracking-wider"
                  >
                    {loading ? (
                      <span>Đang lưu...</span>
                    ) : (
                      <>
                        <Check size={14} strokeWidth={3} />
                        <span>Lưu nhắc nhở</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
