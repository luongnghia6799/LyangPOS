import React, { useState, useEffect, useRef, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { Bell, Check, Clock, X, Volume2, Calendar, AlertTriangle, ArrowRight } from 'lucide-react';
import axios from 'axios';
import { cn } from '../../lib/utils';
import { playReminderSound } from '../../lib/reminderSound';
import { queryClient } from '../../lib/queryClient';
import Portal from '../widgets/Portal';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function GlobalReminderAlert({ onOpenManager }) {
  const isGlassTheme = useGlassTheme();
  const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const cardGlassStyle = isGlassTheme
    ? {
        ...rawGlassStyle,
        backgroundColor: rawGlassStyle.backdropFilter
          ? rawGlassStyle.backgroundColor
          : (isDarkDoc ? 'rgba(14, 22, 16, 0.88)' : 'rgba(255, 255, 255, 0.88)'),
        backdropFilter: rawGlassStyle.backdropFilter || 'blur(20px)',
        WebkitBackdropFilter: rawGlassStyle.WebkitBackdropFilter || 'blur(20px)',
        borderColor: rawGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
      }
    : undefined;
  const [activeAlerts, setActiveAlerts] = useState([]);
  const alertedIdsRef = useRef(new Set());
  const soundIntervalRef = useRef(null);

  const fetchDueReminders = useCallback(async () => {
    try {
      const res = await axios.get('/api/reminders?status=pending');
      const list = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.data) ? res.data.data : []);
      const now = new Date();

      const dues = list.filter((item) => {
        if (!item.remind_at) return false;
        const dt = new Date(item.remind_at);
        return dt <= now;
      });

      if (dues.length > 0) {
        // Find new ones that haven't been alerted in this session
        const newDues = dues.filter((item) => !alertedIdsRef.current.has(item.id));
        if (newDues.length > 0) {
          newDues.forEach((item) => {
            alertedIdsRef.current.add(item.id);
            // Trigger sound & TTS for the newest reminder
            playReminderSound(
              item.sound_theme || 'tts',
              item.title,
              item.tts_message
            );
          });

          setActiveAlerts((prev) => {
            const map = new Map();
            [...prev, ...newDues].forEach((r) => map.set(r.id, r));
            return Array.from(map.values());
          });
        }
      }
    } catch (e) {
      // Backend may be starting up
    }
  }, []);

  // 1. Initial check & interval polling every 5s (as fallback if WS reconnects)
  useEffect(() => {
    fetchDueReminders();
    const timer = setInterval(fetchDueReminders, 6000);
    return () => clearInterval(timer);
  }, [fetchDueReminders]);

  // 2. Real-time WebSocket Event Listener for immediate alert
  useEffect(() => {
    const handleReminderEvent = (e) => {
      const event = e.detail;
      if (event && event.type === 'REMINDER_DUE') {
        const item = event.payload;
        if (item && item.id) {
          if (!alertedIdsRef.current.has(item.id)) {
            alertedIdsRef.current.add(item.id);
            playReminderSound(
              item.sound_theme || 'tts',
              item.title,
              item.tts_message
            );
          }
          setActiveAlerts((prev) => {
            const exists = prev.some((p) => p.id === item.id);
            if (exists) return prev;
            return [item, ...prev];
          });
        }
      } else if (event && (event.type === 'REMINDER_UPDATED' || event.type === 'REMINDER_DELETED')) {
        const item = event.payload;
        if (item && item.id) {
          if (item.status === 'completed' || item.status === 'dismissed' || event.type === 'REMINDER_DELETED') {
            setActiveAlerts((prev) => prev.filter((r) => r.id !== item.id));
          }
        }
      }
    };

    window.addEventListener('pos_reminder_event', handleReminderEvent);
    return () => {
      window.removeEventListener('pos_reminder_event', handleReminderEvent);
    };
  }, []);

  // 3. Repeat sound every 25s if active alerts are unacknowledged
  useEffect(() => {
    if (activeAlerts.length > 0) {
      if (!soundIntervalRef.current) {
        soundIntervalRef.current = setInterval(() => {
          if (activeAlerts.length > 0) {
            const topItem = activeAlerts[0];
            playReminderSound(topItem?.sound_theme || 'tts', topItem?.title, topItem?.tts_message);
          }
        }, 25000);
      }
    } else {
      if (soundIntervalRef.current) {
        clearInterval(soundIntervalRef.current);
        soundIntervalRef.current = null;
      }
    }
    return () => {
      if (soundIntervalRef.current) {
        clearInterval(soundIntervalRef.current);
      }
    };
  }, [activeAlerts]);

  // Actions
  const handleComplete = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await axios.post(`/api/reminders/${id}/complete`);
      setActiveAlerts((prev) => prev.filter((r) => r.id !== id));
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      queryClient.invalidateQueries({ queryKey: ['reminder-counts'] });
    } catch (err) {
      console.error('Failed to complete reminder:', err);
    }
  };

  const handleSnooze = async (id, minutes, e) => {
    if (e) e.stopPropagation();
    try {
      await axios.post(`/api/reminders/${id}/snooze`, { minutes });
      alertedIdsRef.current.delete(id); // Allow re-alerting when snooze expires
      setActiveAlerts((prev) => prev.filter((r) => r.id !== id));
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      queryClient.invalidateQueries({ queryKey: ['reminder-counts'] });
    } catch (err) {
      console.error('Failed to snooze reminder:', err);
    }
  };

  const handleDismiss = (id, e) => {
    if (e) e.stopPropagation();
    setActiveAlerts((prev) => prev.filter((r) => r.id !== id));
  };

  if (activeAlerts.length === 0) return null;

  return (
    <Portal>
      <div className="fixed top-5 right-5 z-[9999999] flex flex-col gap-3 max-w-sm sm:max-w-[420px] w-full pointer-events-none px-3 select-none">
        <AnimatePresence mode="popLayout">
          {activeAlerts.map((reminder) => (
            <m.div
              key={reminder.id}
              layout
              initial={{ opacity: 0, x: 48, scale: 0.94, y: -6 }}
              animate={{ opacity: 1, x: 0, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, x: 60, transition: { duration: 0.16, ease: 'easeOut' } }}
              transition={{ type: 'spring', stiffness: 400, damping: 30, mass: 0.78 }}
              style={cardGlassStyle}
              className={cn(
                'pointer-events-auto relative overflow-hidden rounded-[24px] p-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.28)] border transform-gpu text-slate-800 dark:text-slate-100',
                !isGlassTheme && 'bg-[#fbf9f4]/95 dark:bg-[#141816]/95 border-black/10 dark:border-white/10 backdrop-blur-xl'
              )}
            >
              {/* Header Info */}
              <div className="flex items-start justify-between gap-2.5 relative z-10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                    <Bell size={19} strokeWidth={2.4} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 text-primary">
                        Nhắc nhở đến hạn
                      </span>
                      {reminder.repeat_type && reminder.repeat_type !== 'once' && (
                        <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 uppercase">
                          {reminder.repeat_type === 'daily'
                            ? 'Hàng ngày'
                            : reminder.repeat_type === 'weekly'
                            ? 'Hàng tuần'
                            : 'Hàng tháng'}
                        </span>
                      )}
                    </div>
                    <h4 className="text-[15px] font-black text-slate-900 dark:text-white leading-snug mt-1 truncate">
                      {reminder.title}
                    </h4>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDismiss(reminder.id, e)}
                  className="w-7 h-7 rounded-full bg-black/[0.045] hover:bg-black/[0.09] dark:bg-white/[0.06] dark:hover:bg-white/[0.14] text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  title="Đóng cảnh báo"
                >
                  <X size={14} strokeWidth={2.5} />
                </button>
              </div>

              {/* Description Body */}
              {reminder.description && (
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-2.5 pl-1 relative z-10 line-clamp-2 leading-relaxed">
                  {reminder.description}
                </p>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-2 mt-3.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] relative z-10 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => handleSnooze(reminder.id, 5, e)}
                    className="px-3 py-1.5 bg-black/[0.045] hover:bg-primary/12 dark:bg-white/[0.06] dark:hover:bg-primary/20 text-slate-700 dark:text-slate-200 hover:text-primary rounded-full text-[11px] font-extrabold uppercase tracking-wider transition-colors active:scale-95 flex items-center gap-1 cursor-pointer"
                  >
                    <Clock size={12} strokeWidth={2.4} />
                    +5p
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleSnooze(reminder.id, 15, e)}
                    className="px-3 py-1.5 bg-black/[0.045] hover:bg-primary/12 dark:bg-white/[0.06] dark:hover:bg-primary/20 text-slate-700 dark:text-slate-200 hover:text-primary rounded-full text-[11px] font-extrabold uppercase tracking-wider transition-colors active:scale-95 flex items-center gap-1 cursor-pointer"
                  >
                    <Clock size={12} strokeWidth={2.4} />
                    +15p
                  </button>
                </div>

                <div className="flex items-center gap-1.5 ml-auto">
                  {onOpenManager && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenManager();
                      }}
                      className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-primary hover:bg-primary/10 rounded-full transition-colors cursor-pointer"
                    >
                      Chi tiết
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleComplete(reminder.id, e)}
                    className="px-4 py-1.5 bg-primary hover:brightness-110 text-white rounded-full text-[11px] font-black uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check size={13} strokeWidth={3} />
                    Xong
                  </button>
                </div>
              </div>
            </m.div>
          ))}
        </AnimatePresence>
      </div>
    </Portal>
  );
}
