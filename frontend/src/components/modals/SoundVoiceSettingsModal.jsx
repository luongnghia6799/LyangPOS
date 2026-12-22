import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { motion as m, AnimatePresence } from 'framer-motion';
import {
  Volume2,
  VolumeX,
  X,
  Settings,
  Music,
  MessageSquareQuote,
  PackageCheck,
  Mic,
  Play,
  RefreshCw,
  LoaderCircle,
  Trash2,
  Check,
  SlidersHorizontal
} from 'lucide-react';
import Portal from '@/components/widgets/Portal';
import CustomSelect from '@/components/forms/CustomSelect';
import {
  cn,
  speakNumber,
  speakAudioSequence,
  speakChangeSpliced,
  stopAllTTS,
  playAddToCartSound,
  playSuccessSound,
  playPopSound as playActionSound,
  playTypingSound as playTypingSoundUtil,
  playErrorSound,
  precacheCommonTTS,
  precacheCommonAmounts,
  cancelPrecacheCommonTTS,
  clearTTSAudioCache
} from '@/lib/utils';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';

const DEFAULT_CIT_VOICES = [
  { id: 'Hải Đăng', name: 'Hải Đăng', gender: 'male', region: 'North' },
  { id: 'Mai Anh', name: 'Mai Anh', gender: 'female', region: 'North' },
  { id: 'Trúc Ly', name: 'Trúc Ly', gender: 'female', region: 'North' },
  { id: 'Thùy Dung', name: 'Thùy Dung', gender: 'female', region: 'South' },
  { id: 'Thiện Minh', name: 'Thiện Minh', gender: 'male', region: 'North' },
  { id: 'Ngọc Huyền', name: 'Ngọc Huyền', gender: 'female', region: 'North' },
  { id: 'Quang Sơn', name: 'Quang Sơn', gender: 'male', region: 'Central' },
  { id: 'Ngọc Trân', name: 'Ngọc Trân', gender: 'female', region: 'Central' },
  { id: 'Minh Đức', name: 'Minh Đức', gender: 'male', region: 'North' },
  { id: 'Thái Sơn', name: 'Thái Sơn', gender: 'male', region: 'South' },
  { id: 'Đoan Trang', name: 'Đoan Trang', gender: 'female', region: 'North' },
  { id: 'Thục Đoan', name: 'Thục Đoan', gender: 'female', region: 'South' },
  { id: 'Minh Triết', name: 'Minh Triết', gender: 'male', region: 'South' },
  { id: 'Mỹ Duyên', name: 'Mỹ Duyên', gender: 'female', region: 'South' },
  { id: 'Kim Thanh', name: 'Kim Thanh', gender: 'female', region: 'South' },
  { id: 'Quốc Tuấn', name: 'Quốc Tuấn', gender: 'male', region: 'North' }
];

const SOUND_OPTIONS = {
  cartAdd: [
    { value: 'dew_drop', label: 'Sương mai êm' },
    { value: 'zen_bamboo', label: 'Ống tre Zen' },
    { value: 'kalimba_pop', label: 'Đàn Kalimba' },
    { value: 'soft_bubble', label: 'Bong bóng êm' },
    { value: 'barcode_beep', label: 'Tít máy quét' },
    { value: 'bubble_drop', label: 'Giọt nước' },
    { value: 'laser_blip', label: 'Tia Laser' },
    { value: 'bell_ding', label: 'Chuông Ting' },
    { value: 'wood_click', label: 'Gõ thanh mộc' },
    { value: 'coin_drop', label: 'Thả đồng xu' },
    { value: 'cyber_pop', label: 'Cyber Pop' },
    { value: 'off', label: 'Tắt âm' }
  ],
  success: [
    { value: 'tibetan_bowl', label: 'Thiền 432Hz' },
    { value: 'lofi_chord', label: 'Lofi Jazz' },
    { value: 'crystal_harp', label: 'Rải Hạc cầm' },
    { value: 'gentle_chime', label: 'Chuông gió' },
    { value: 'chime', label: 'Chuông Triad ngân' },
    { value: 'cash_register', label: 'Két tiền Cha-ching' },
    { value: 'digital_pos', label: 'POS Điện tử' },
    { value: 'mario', label: 'Ăn xu Arcade' },
    { value: 'subtle_wood', label: 'Gỗ Mộc Marimba' },
    { value: 'fanfare', label: 'Khải hoàn Fanfare' },
    { value: 'zen_bell', label: 'Chuông Bát Thiền' },
    { value: 'coin_clink', label: 'Tiếng Xu Keng' },
    { value: 'off', label: 'Tắt âm' }
  ],
  action: [
    { value: 'soft_pebble', label: 'Đá cuội Zen' },
    { value: 'water_ripple', label: 'Gợn nước' },
    { value: 'paper_turn', label: 'Lật sổ giấy' },
    { value: 'pop_bubble', label: 'Bóng nước Pop' },
    { value: 'click_switch', label: 'Nút bấm sắc' },
    { value: 'tap_wooden', label: 'Gõ lách cách' },
    { value: 'beep_soft', label: 'Tít êm dịu' },
    { value: 'whoosh_subtle', label: 'Lướt gió Whoosh' },
    { value: 'camera_snap', label: 'Máy ảnh Snap' },
    { value: 'off', label: 'Tắt âm' }
  ],
  typing: [
    { value: 'mechanical', label: 'Phím cơ Blue' },
    { value: 'thock_deep', label: 'Phím Thocky' },
    { value: 'typewriter', label: 'Máy đánh chữ' },
    { value: 'soft_click', label: 'Màng phím nhẹ' },
    { value: 'bubble_typing', label: 'Bong bóng nước' },
    { value: 'retro_beep', label: 'Terminal cổ' },
    { value: 'off', label: 'Tắt âm' }
  ],
  error: [
    { value: 'buzz_low', label: 'Rè trầm báo động' },
    { value: 'glass_bonk', label: 'Gõ kính đanh' },
    { value: 'chord_warn', label: 'Hợp âm cảnh báo' },
    { value: 'off', label: 'Tắt âm' }
  ]
};

const broadcastSetting = (key, value) => {
  try {
    const ch = new BroadcastChannel('pos_data_sync');
    ch.postMessage({ type: 'UI_SETTING_UPDATED', key, value });
    ch.close();
  } catch {}
};

function SoundVoiceSettingsContent({ onClose, products = [] }) {
  const isGlass = useGlassTheme();
  const rawGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  const modalGlassStyle = isGlass
    ? {
        ...rawGlass,
        backgroundColor: rawGlass.backdropFilter
          ? rawGlass.backgroundColor
          : (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
              ? 'rgba(14, 22, 16, 0.84)'
              : 'rgba(255, 255, 255, 0.84)'),
        backdropFilter: rawGlass.backdropFilter || 'blur(18px)',
        WebkitBackdropFilter: rawGlass.WebkitBackdropFilter || 'blur(18px)',
      }
    : {};

  const [activeTab, setActiveTab] = useState('general');

  // Voice Engine
  const [ttsMode, setTtsMode] = useState(() => localStorage.getItem('pos_tts_mode') || 'female');
  const [speechRate, setSpeechRate] = useState(() => parseFloat(localStorage.getItem('pos_speech_rate')) || 1.4);
  const [speechPitch, setSpeechPitch] = useState(() => parseInt(localStorage.getItem('pos_speech_pitch')) || 0);
  const [speechGap, setSpeechGap] = useState(() => parseInt(localStorage.getItem('pos_speech_gap')) || 150);

  // CIT Voice Studio
  const [citBaseUrl, setCitBaseUrl] = useState(() => localStorage.getItem('pos_cit_base_url') || 'http://127.0.0.1:8001');
  const [citApiKey, setCitApiKey] = useState(() => localStorage.getItem('pos_cit_api_key') || '');
  const [citVoiceId, setCitVoiceId] = useState(() => localStorage.getItem('pos_cit_voice_id') || 'Hải Đăng');
  const [citSpeechRate, setCitSpeechRate] = useState(() => parseFloat(localStorage.getItem('pos_cit_speech_rate')) || 1.0);
  const [citTemperature, setCitTemperature] = useState(() => parseFloat(localStorage.getItem('pos_cit_temperature')) || 0.8);
  const [citPrecacheLimit, setCitPrecacheLimit] = useState(() => parseInt(localStorage.getItem('pos_cit_precache_limit') || '100', 10) || 100);
  const [citShowNetConfig, setCitShowNetConfig] = useState(false);
  const [citHealth, setCitHealth] = useState({ status: 'idle', message: '' });
  const [citLoading, setCitLoading] = useState(false);
  const [citVoices, setCitVoices] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('pos_cit_cached_voices') || 'null');
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {}
    return DEFAULT_CIT_VOICES;
  });

  // Content toggles
  const [readProduct, setReadProduct] = useState(() => localStorage.getItem('pos_tts_read_product') !== 'false');
  const [readQty, setReadQty] = useState(() => localStorage.getItem('pos_tts_read_qty') !== 'false');
  const [readTotal, setReadTotal] = useState(() => localStorage.getItem('pos_tts_read_total') !== 'false');
  const [readThanks, setReadThanks] = useState(() => localStorage.getItem('pos_tts_read_thanks') !== 'false');
  const [readChange, setReadChange] = useState(() => localStorage.getItem('pos_tts_read_change') !== 'false');
  const [typingSoundEnabled, setTypingSoundEnabled] = useState(() => localStorage.getItem('pos_typing_sound_enabled') !== 'false');

  // Packing
  const [packingSpeechFormat, setPackingSpeechFormat] = useState(() => localStorage.getItem('pos_packing_speech_format') || 'qty_unit_name');
  const [packingItemGap, setPackingItemGap] = useState(() => parseInt(localStorage.getItem('pos_packing_item_gap')) || 2000);
  const [packingReadUnit, setPackingReadUnit] = useState(() => localStorage.getItem('pos_packing_read_unit') !== 'false');
  const [packingRepeatItem, setPackingRepeatItem] = useState(() => localStorage.getItem('pos_packing_repeat_item') === '2');
  const [packingSpacebarControl, setPackingSpacebarControl] = useState(() => localStorage.getItem('pos_packing_spacebar_control') !== 'false');
  const [isTestingPacking, setIsTestingPacking] = useState(false);

  // Sound themes
  const [soundThemeCartAdd, setSoundThemeCartAdd] = useState(() => localStorage.getItem('pos_sound_theme_cart_add') || 'barcode_beep');
  const [soundThemeSuccess, setSoundThemeSuccess] = useState(() => localStorage.getItem('pos_sound_theme_success') || 'chime');
  const [soundThemeAction, setSoundThemeAction] = useState(() => localStorage.getItem('pos_sound_theme_action') || 'pop_bubble');
  const [soundThemeTyping, setSoundThemeTyping] = useState(() => localStorage.getItem('pos_sound_theme_typing') || 'mechanical');
  const [soundThemeError, setSoundThemeError] = useState(() => localStorage.getItem('pos_sound_theme_error') || 'buzz_low');

  // Templates
  const [speechOrder, setSpeechOrder] = useState(() => localStorage.getItem('pos_tts_cart_speech_order') || 'name_first');
  const [currencyTemplate, setCurrencyTemplate] = useState(() => localStorage.getItem('pos_tts_currency_template') || 'dạ {amount} đồng');
  const [currencyPartnerTemplate, setCurrencyPartnerTemplate] = useState(() => localStorage.getItem('pos_tts_currency_partner_template') || 'dạ {amount} đồng');
  const [thankyouTemplate, setThankyouTemplate] = useState(() => localStorage.getItem('pos_tts_thankyou_template') || 'Cảm ơn quý khách');
  const [thankyouPartnerTemplate, setThankyouPartnerTemplate] = useState(() => localStorage.getItem('pos_tts_thankyou_partner_template') || 'Cảm ơn {partner}');
  const [changeTemplate, setChangeTemplate] = useState(() => localStorage.getItem('pos_tts_change_template') || 'Dạ thối lại {amount} đồng');
  const [exactChangeTemplate, setExactChangeTemplate] = useState(() => {
    const saved = localStorage.getItem('pos_tts_exact_change_template');
    return saved !== null ? saved : 'Khách đưa vừa đủ';
  });

  // Precache progress
  const [precacheProgress, setPrecacheProgress] = useState(() =>
    window.ttsPrecacheProgress || { completed: 0, total: 0, active: false, currentText: '' }
  );

  useEffect(() => {
    const onProgress = (e) => {
      if (e?.detail) setPrecacheProgress(e.detail);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('tts-precache-progress', onProgress);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('tts-precache-progress', onProgress);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const checkCitConnection = useCallback(async (customUrl, customKey) => {
    const targetUrl = (customUrl ?? citBaseUrl).trim() || 'http://127.0.0.1:8001';
    const targetKey = (customKey ?? citApiKey).trim();
    setCitLoading(true);
    try {
      const q = new URLSearchParams({ base_url: targetUrl });
      if (targetKey) q.set('api_key', targetKey);
      const [healthRes, voicesRes] = await Promise.all([
        axios.get(`/api/tts/cit/health?${q.toString()}`),
        axios.get(`/api/tts/cit/voices?${q.toString()}`).catch(() => null)
      ]);
      setCitHealth({
        status: healthRes.data?.status === 'ok' ? 'ok' : 'offline',
        message: healthRes.data?.status === 'ok' ? (healthRes.data?.engine || 'Sẵn sàng') : 'Chưa sẵn sàng'
      });
      if (Array.isArray(voicesRes?.data) && voicesRes.data.length > 0) {
        setCitVoices(voicesRes.data);
        localStorage.setItem('pos_cit_cached_voices', JSON.stringify(voicesRes.data));
      }
    } catch {
      setCitHealth({ status: 'offline', message: 'Offline (vẫn phát cache)' });
    } finally {
      setCitLoading(false);
    }
  }, [citBaseUrl, citApiKey]);

  useEffect(() => {
    if (ttsMode === 'cit') checkCitConnection();
  }, [ttsMode, checkCitConnection]);

  const handleVoiceMode = (mode) => {
    stopAllTTS();
    setTtsMode(mode);
    localStorage.setItem('pos_tts_mode', mode);
    broadcastSetting('pos_tts_mode', mode);
    if (mode === 'female') {
      localStorage.setItem('pos_selected_voice', 'edge-vi-female');
      broadcastSetting('pos_selected_voice', 'edge-vi-female');
    } else if (mode === 'male') {
      localStorage.setItem('pos_selected_voice', 'edge-vi-male');
      broadcastSetting('pos_selected_voice', 'edge-vi-male');
    } else if (mode === 'cit') {
      const voiceParam = `cit:${citVoiceId || 'Hải Đăng'}`;
      localStorage.setItem('pos_selected_voice', voiceParam);
      broadcastSetting('pos_selected_voice', voiceParam);
    }
  };

  const handleSelectCitVoice = (voiceId) => {
    stopAllTTS();
    setCitVoiceId(voiceId);
    localStorage.setItem('pos_cit_voice_id', voiceId);
    const voiceParam = `cit:${voiceId}`;
    localStorage.setItem('pos_selected_voice', voiceParam);
    broadcastSetting('pos_selected_voice', voiceParam);
    if (ttsMode !== 'cit') {
      setTtsMode('cit');
      localStorage.setItem('pos_tts_mode', 'cit');
      broadcastSetting('pos_tts_mode', 'cit');
    }
    setTimeout(() => speakNumber('Cảm ơn quý khách'), 50);
  };

  const handleTestPacking = async () => {
    if (isTestingPacking) {
      stopAllTTS();
      setIsTestingPacking(false);
      return;
    }
    setIsTestingPacking(true);
    try {
      const sample = { qty: 2, unit: 'chai', name: 'nước khoáng' };
      const unitPart = packingReadUnit ? [sample.unit] : [];
      const seq =
        packingSpeechFormat === 'name_qty_unit'
          ? [sample.name, sample.qty, ...unitPart]
          : packingSpeechFormat === 'repeat_qty'
            ? [sample.qty, ...unitPart, sample.name, sample.qty]
            : [sample.qty, ...unitPart, sample.name];
      await speakAudioSequence(['Soạn hàng', ...seq]);
    } finally {
      setIsTestingPacking(false);
    }
  };

  const contentToggles = [
    { key: 'pos_tts_read_product', label: 'Tên món', val: readProduct, set: setReadProduct },
    { key: 'pos_tts_read_qty', label: 'Số lượng', val: readQty, set: setReadQty },
    { key: 'pos_tts_read_total', label: 'Tổng tiền', val: readTotal, set: setReadTotal },
    { key: 'pos_tts_read_thanks', label: 'Cảm ơn', val: readThanks, set: setReadThanks },
    { key: 'pos_tts_read_change', label: 'Tiền thối (F1)', val: readChange, set: setReadChange },
    { key: 'pos_typing_sound_enabled', label: 'Gõ phím (F2)', val: typingSoundEnabled, set: setTypingSoundEnabled }
  ];

  const soundRows = [
    {
      label: 'Thêm món',
      storageKey: 'pos_sound_theme_cart_add',
      val: soundThemeCartAdd,
      set: setSoundThemeCartAdd,
      options: SOUND_OPTIONS.cartAdd,
      play: () => playAddToCartSound()
    },
    {
      label: 'Lưu thành công',
      storageKey: 'pos_sound_theme_success',
      val: soundThemeSuccess,
      set: setSoundThemeSuccess,
      options: SOUND_OPTIONS.success,
      play: () => playSuccessSound()
    },
    {
      label: 'Thao tác nút',
      storageKey: 'pos_sound_theme_action',
      val: soundThemeAction,
      set: setSoundThemeAction,
      options: SOUND_OPTIONS.action,
      play: () => playActionSound()
    },
    {
      label: 'Gõ bàn phím',
      storageKey: 'pos_sound_theme_typing',
      val: soundThemeTyping,
      set: setSoundThemeTyping,
      options: SOUND_OPTIONS.typing,
      play: () => playTypingSoundUtil()
    },
    {
      label: 'Cảnh báo / Lỗi',
      storageKey: 'pos_sound_theme_error',
      val: soundThemeError,
      set: setSoundThemeError,
      options: SOUND_OPTIONS.error,
      play: () => playErrorSound()
    }
  ];

  return (
    <div className="fixed inset-0 z-[300000] flex items-center justify-center p-4">
      {/* Lightweight backdrop (no heavy blur) */}
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        className="fixed inset-0 bg-black/35"
        onClick={onClose}
      />

      {/* Airy, Fast, Single-Blur Settings Sheet */}
      <m.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        style={modalGlassStyle}
        className={cn(
          'relative z-10 w-full max-w-[560px] rounded-[1.75rem] border p-5 space-y-3.5 text-foreground shadow-[0_20px_50px_-16px_rgba(0,0,0,0.28)] max-h-[88vh] flex flex-col transform-gpu',
          !isGlass && 'bg-[var(--card-bg)] border-[var(--border-color)]'
        )}
      >
        {/* Minimal Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Volume2 size={17} strokeWidth={2.4} />
            </div>
            <h3 className="font-black text-sm uppercase tracking-wide text-foreground truncate">
              Âm thanh & Giọng đọc
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-xl flex items-center justify-center text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
            title="Đóng (Esc)"
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>

        {/* Slim Segmented Tabs */}
        <div className="grid grid-cols-4 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] gap-1">
          {[
            { id: 'general', label: 'Giọng đọc', icon: Settings },
            { id: 'packing', label: 'Soạn hàng', icon: PackageCheck },
            { id: 'sounds', label: 'Hiệu ứng', icon: Music },
            { id: 'templates', label: 'Mẫu câu', icon: MessageSquareQuote }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'py-1.5 px-2 rounded-lg text-[11px] font-black transition-colors flex items-center justify-center gap-1.5 cursor-pointer truncate',
                  active
                    ? 'bg-primary text-white'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon size={13} strokeWidth={2.4} className="shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="overflow-y-auto max-h-[58vh] pr-0.5 space-y-3 custom-scrollbar">
          {/* TAB 1: GIỌNG ĐỌC */}
          {activeTab === 'general' && (
            <>
              {/* 4-Way Voice Picker */}
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: 'off', label: 'Tắt', icon: VolumeX, activeCls: 'bg-rose-500 text-white border-rose-500' },
                  { id: 'female', label: 'Edge Nữ', icon: Volume2, activeCls: 'bg-primary text-white border-primary' },
                  { id: 'male', label: 'Edge Nam', icon: Volume2, activeCls: 'bg-indigo-600 text-white border-indigo-600' },
                  { id: 'cit', label: 'CIT AI', icon: Mic, activeCls: 'bg-amber-600 text-white border-amber-600' }
                ].map((opt) => {
                  const Icon = opt.icon;
                  const isSel = ttsMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleVoiceMode(opt.id)}
                      className={cn(
                        'py-2 px-2 rounded-xl text-[11px] font-black border flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                        isSel
                          ? opt.activeCls
                          : 'bg-black/[0.025] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-foreground/80 hover:border-primary/35'
                      )}
                    >
                      <Icon size={13} strokeWidth={2.4} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* CIT Voice Compact Panel */}
              {ttsMode === 'cit' && (
                <div className="p-3 rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-foreground">
                      <span className={cn('w-2 h-2 rounded-full', citHealth.status === 'ok' ? 'bg-emerald-500' : 'bg-amber-500')} />
                      <span>CIT Voice: {citVoiceId}</span>
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        ({citHealth.message || 'Sẵn sàng'})
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => checkCitConnection()}
                        className="p-1.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground hover:text-primary cursor-pointer"
                        title="Làm mới danh sách giọng"
                      >
                        <RefreshCw size={12} className={citLoading ? 'animate-spin' : ''} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCitShowNetConfig((v) => !v)}
                        className="p-1.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground hover:text-primary cursor-pointer"
                        title="Cấu hình Server URL / API Key"
                      >
                        <SlidersHorizontal size={12} />
                      </button>
                    </div>
                  </div>

                  {citShowNetConfig && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={citBaseUrl}
                        onChange={(e) => {
                          setCitBaseUrl(e.target.value);
                          localStorage.setItem('pos_cit_base_url', e.target.value.trim());
                        }}
                        placeholder="http://127.0.0.1:8001"
                        className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-[11px] font-mono outline-none focus:border-primary"
                      />
                      <input
                        type="password"
                        value={citApiKey}
                        onChange={(e) => {
                          setCitApiKey(e.target.value);
                          localStorage.setItem('pos_cit_api_key', e.target.value.trim());
                        }}
                        placeholder="API Key (tùy chọn)"
                        className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-[11px] font-mono outline-none focus:border-primary"
                      />
                    </div>
                  )}

                  <CustomSelect
                    value={citVoiceId}
                    onChange={(val) => handleSelectCitVoice(val)}
                    options={citVoices.map((v) => ({
                      value: v.id,
                      label: `${v.name}${v.region ? ` (${v.region === 'North' ? 'Bắc' : v.region === 'South' ? 'Nam' : 'Trung'})` : ''}`
                    }))}
                    className="w-full"
                    buttonClassName="bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 py-1.5 px-2.5 text-xs"
                  />
                </div>
              )}

              {/* Slim Inline Sliders Card */}
              <div className="rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {/* Speed */}
                <div className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="text-[11px] font-black text-foreground/80 w-24 shrink-0">Tốc độ</span>
                  <input
                    type="range"
                    min={ttsMode === 'cit' ? '0.75' : '1.0'}
                    max={ttsMode === 'cit' ? '1.5' : '2.0'}
                    step={ttsMode === 'cit' ? '0.05' : '0.1'}
                    value={ttsMode === 'cit' ? citSpeechRate : speechRate}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (ttsMode === 'cit') {
                        setCitSpeechRate(val);
                        localStorage.setItem('pos_cit_speech_rate', val.toString());
                      } else {
                        setSpeechRate(val);
                        localStorage.setItem('pos_speech_rate', val.toString());
                      }
                    }}
                    className="flex-1 accent-[var(--primary-color)] cursor-pointer h-1.5"
                  />
                  <span className="text-[11px] font-mono font-black text-primary w-12 text-right shrink-0">
                    {ttsMode === 'cit' ? `${citSpeechRate}x` : `${speechRate}x`}
                  </span>
                </div>

                {/* Pitch or CIT Temperature */}
                <div className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="text-[11px] font-black text-foreground/80 w-24 shrink-0">
                    {ttsMode === 'cit' ? 'Biểu cảm AI' : 'Tông giọng'}
                  </span>
                  {ttsMode === 'cit' ? (
                    <>
                      <input
                        type="range"
                        min="0.1"
                        max="1.5"
                        step="0.05"
                        value={citTemperature}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setCitTemperature(val);
                          localStorage.setItem('pos_cit_temperature', val.toString());
                        }}
                        className="flex-1 accent-[var(--primary-color)] cursor-pointer h-1.5"
                      />
                      <span className="text-[11px] font-mono font-black text-primary w-12 text-right shrink-0">
                        {citTemperature.toFixed(2).replace(/0$/, '')}
                      </span>
                    </>
                  ) : (
                    <>
                      <input
                        type="range"
                        min="-30"
                        max="30"
                        step="5"
                        value={speechPitch}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setSpeechPitch(val);
                          localStorage.setItem('pos_speech_pitch', val.toString());
                        }}
                        className="flex-1 accent-[var(--primary-color)] cursor-pointer h-1.5"
                      />
                      <span className="text-[11px] font-mono font-black text-primary w-12 text-right shrink-0">
                        {speechPitch > 0 ? `+${speechPitch}Hz` : `${speechPitch}Hz`}
                      </span>
                    </>
                  )}
                </div>

                {/* Gap */}
                <div className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="text-[11px] font-black text-foreground/80 w-24 shrink-0">Khoảng nghỉ</span>
                  <input
                    type="range"
                    min="0"
                    max="500"
                    step="25"
                    value={speechGap}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setSpeechGap(val);
                      localStorage.setItem('pos_speech_gap', val.toString());
                    }}
                    className="flex-1 accent-[var(--primary-color)] cursor-pointer h-1.5"
                  />
                  <span className="text-[11px] font-mono font-black text-primary w-12 text-right shrink-0">
                    {speechGap}ms
                  </span>
                </div>
              </div>

              {/* Airy Pill Toggles (6 chips) */}
              <div className="flex flex-wrap gap-1.5">
                {contentToggles.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      const next = !item.val;
                      item.set(next);
                      localStorage.setItem(item.key, next ? 'true' : 'false');
                      broadcastSetting(item.key, next ? 'true' : 'false');
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer',
                      item.val
                        ? 'bg-primary/10 border-primary/25 text-primary'
                        : 'bg-black/[0.025] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-muted-foreground'
                    )}
                  >
                    <Check size={12} strokeWidth={3} className={item.val ? 'opacity-100' : 'opacity-20'} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              {/* 1-Line Offline Cache Bar */}
              <div className="px-3.5 py-2.5 rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-foreground/85 truncate">
                      Cache offline ({products.length} món)
                    </div>
                    {ttsMode === 'cit' && (
                      <div className="flex items-center gap-1 mt-1">
                        {[100, 300, 1000].map((lim) => (
                          <button
                            key={lim}
                            type="button"
                            onClick={() => {
                              setCitPrecacheLimit(lim);
                              localStorage.setItem('pos_cit_precache_limit', String(lim));
                            }}
                            className={cn(
                              'px-1.5 py-0.5 rounded text-[9.5px] font-black cursor-pointer',
                              citPrecacheLimit === lim ? 'bg-primary text-white' : 'bg-black/[0.05] dark:bg-white/[0.06] text-muted-foreground'
                            )}
                          >
                            1–{lim}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={precacheProgress.active}
                      onClick={() =>
                        precacheCommonTTS(products, {
                          force: true,
                          limitNumbers: ttsMode === 'cit' ? citPrecacheLimit : 1000
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-primary/12 hover:bg-primary/20 text-primary text-[11px] font-black flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {precacheProgress.active ? (
                        <LoaderCircle size={13} className="animate-spin" />
                      ) : (
                        <RefreshCw size={13} />
                      )}
                      <span>{precacheProgress.active ? `${precacheProgress.completed}/${precacheProgress.total}` : 'Tải trước'}</span>
                    </button>
                    {!precacheProgress.active && (
                      <button
                        type="button"
                        onClick={() => precacheCommonAmounts()}
                        title="Tải trước đủ 10.000 mệnh giá số tiền: 1k → 10 triệu (bước nhảy 1.000đ)"
                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-black flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <RefreshCw size={12} />
                        <span>Tải số tiền</span>
                      </button>
                    )}
                    {precacheProgress.active && (
                      <button
                        type="button"
                        onClick={() => cancelPrecacheCommonTTS()}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-500/12 text-rose-600 text-[11px] font-black cursor-pointer"
                      >
                        Hủy
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => clearTTSAudioCache()}
                      className="p-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground hover:text-rose-500 transition-colors cursor-pointer"
                      title="Xóa cache âm thanh"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {precacheProgress.active && (
                  <div className="space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-200"
                        style={{
                          width: `${precacheProgress.total > 0 ? Math.min(100, Math.round((precacheProgress.completed / precacheProgress.total) * 100)) : 0}%`
                        }}
                      />
                    </div>
                    {precacheProgress.currentText && (
                      <div className="text-[10px] font-bold text-muted-foreground truncate">
                        Đang tải: {precacheProgress.currentText}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: SOẠN HÀNG */}
          {activeTab === 'packing' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-black uppercase tracking-wider text-muted-foreground">Kiểu đọc danh sách soạn</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'qty_unit_name', label: 'SL ➜ ĐVT ➜ Tên' },
                    { id: 'name_qty_unit', label: 'Tên ➜ SL ➜ ĐVT' },
                    { id: 'repeat_qty', label: 'SL ➜ Tên ➜ SL' }
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => {
                        setPackingSpeechFormat(fmt.id);
                        localStorage.setItem('pos_packing_speech_format', fmt.id);
                      }}
                      className={cn(
                        'py-2 px-2 rounded-xl text-[11px] font-black border transition-colors cursor-pointer',
                        packingSpeechFormat === fmt.id
                          ? 'bg-primary text-white border-primary'
                          : 'bg-black/[0.025] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-foreground/80'
                      )}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08]">
                <span className="text-[11px] font-black text-foreground/80 w-28 shrink-0">Nghỉ giữa món</span>
                <input
                  type="range"
                  min="500"
                  max="5000"
                  step="250"
                  value={packingItemGap}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setPackingItemGap(val);
                    localStorage.setItem('pos_packing_item_gap', String(val));
                  }}
                  className="flex-1 accent-[var(--primary-color)] cursor-pointer h-1.5"
                />
                <span className="text-[11px] font-mono font-black text-primary w-12 text-right shrink-0">
                  {(packingItemGap / 1000).toFixed(2).replace(/\.?0+$/, '')}s
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Đọc đơn vị tính',
                    val: packingReadUnit,
                    toggle: () => {
                      const next = !packingReadUnit;
                      setPackingReadUnit(next);
                      localStorage.setItem('pos_packing_read_unit', next ? 'true' : 'false');
                    }
                  },
                  {
                    label: 'Đọc lặp 2 lần mỗi món',
                    val: packingRepeatItem,
                    toggle: () => {
                      const next = !packingRepeatItem;
                      setPackingRepeatItem(next);
                      localStorage.setItem('pos_packing_repeat_item', next ? '2' : '1');
                    }
                  },
                  {
                    label: 'Phím Space đọc / dừng',
                    val: packingSpacebarControl,
                    toggle: () => {
                      const next = !packingSpacebarControl;
                      setPackingSpacebarControl(next);
                      localStorage.setItem('pos_packing_spacebar_control', next ? 'true' : 'false');
                    }
                  }
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={opt.toggle}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer',
                      opt.val
                        ? 'bg-primary/10 border-primary/25 text-primary'
                        : 'bg-black/[0.025] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-muted-foreground'
                    )}
                  >
                    <Check size={12} strokeWidth={3} className={opt.val ? 'opacity-100' : 'opacity-20'} />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: HIỆU ỨNG ÂM (5 clean CustomSelect rows + Play) */}
          {activeTab === 'sounds' && (
            <div className="rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {soundRows.map((row) => (
                <div key={row.storageKey} className="flex items-center gap-2.5 px-3.5 py-2">
                  <span className="text-[11px] font-black text-foreground/85 w-28 shrink-0 truncate">
                    {row.label}
                  </span>
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      value={row.val}
                      onChange={(val) => {
                        row.set(val);
                        localStorage.setItem(row.storageKey, val);
                        broadcastSetting(row.storageKey, val);
                        if (val !== 'off') setTimeout(() => row.play(), 20);
                      }}
                      options={row.options}
                      searchable={false}
                      className="w-full"
                      buttonClassName="bg-white/75 dark:bg-black/25 border border-black/[0.07] dark:border-white/10 py-1.5 px-2.5 text-[11.5px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => row.play()}
                    className="w-7 h-7 rounded-lg bg-primary/10 hover:bg-primary text-primary hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    title="Nghe thử"
                  >
                    <Play size={11} fill="currentColor" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: MẪU CÂU */}
          {activeTab === 'templates' && (
            <div className="space-y-3">
              {/* Thứ tự đọc khi quét */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08]">
                <span className="text-[11px] font-black text-foreground/85">Thứ tự đọc món</span>
                <div className="flex gap-1">
                  {[
                    { id: 'name_first', label: 'Tên ➜ SL' },
                    { id: 'qty_first', label: 'SL ➜ Tên' }
                  ].map((ord) => (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setSpeechOrder(ord.id);
                        localStorage.setItem('pos_tts_cart_speech_order', ord.id);
                      }}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer transition-colors',
                        speechOrder === ord.id ? 'bg-primary text-white' : 'bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground'
                      )}
                    >
                      {ord.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Đọc tiền thối lại (F1 + Enter) — ghép cache */}
              <div className="p-3 rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-primary">Đọc tiền thối lại (F1 + Enter)</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakChangeSpliced(150000, 'anh Nam', changeTemplate || 'Dạ thối lại {amount} đồng')}
                      className="px-2 py-0.5 rounded-lg bg-primary/10 hover:bg-primary text-primary hover:text-white text-[10px] font-black flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Play size={9} fill="currentColor" />
                      <span>Nghe thử</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !readChange;
                        setReadChange(next);
                        localStorage.setItem('pos_tts_read_change', next.toString());
                        broadcastSetting('pos_tts_read_change', next.toString());
                      }}
                      className={cn(
                        'px-2 py-0.5 rounded-lg text-[10px] font-black cursor-pointer transition-colors',
                        readChange ? 'bg-primary text-white' : 'bg-black/[0.05] dark:bg-white/[0.06] text-muted-foreground'
                      )}
                    >
                      {readChange ? 'Bật' : 'Tắt'}
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={changeTemplate}
                  onChange={(e) => {
                    setChangeTemplate(e.target.value);
                    localStorage.setItem('pos_tts_change_template', e.target.value);
                    broadcastSetting('pos_tts_change_template', e.target.value);
                  }}
                  placeholder="Dạ thối lại {amount} đồng"
                  className="w-full px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                />
                <div className="flex flex-wrap gap-1">
                  {['Dạ thối lại {amount} đồng', 'Thối lại {amount} đồng', 'Dạ thối lại {partner} {amount} đồng'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setChangeTemplate(preset);
                        localStorage.setItem('pos_tts_change_template', preset);
                        broadcastSetting('pos_tts_change_template', preset);
                      }}
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer',
                        changeTemplate === preset ? 'bg-primary/15 text-primary' : 'bg-black/[0.04] dark:bg-white/[0.05] text-muted-foreground'
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={exactChangeTemplate}
                  onChange={(e) => {
                    setExactChangeTemplate(e.target.value);
                    localStorage.setItem('pos_tts_exact_change_template', e.target.value);
                    broadcastSetting('pos_tts_exact_change_template', e.target.value);
                  }}
                  placeholder="Khi khách đưa vừa đủ (trống = không đọc)"
                  className="w-full px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                />
              </div>

              {/* Tổng tiền & Lời cảm ơn */}
              <div className="p-3 rounded-2xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] space-y-2">
                <span className="text-[11px] font-black text-foreground/85 block">Tổng tiền & Lời cảm ơn</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={currencyTemplate}
                    onChange={(e) => {
                      setCurrencyTemplate(e.target.value);
                      localStorage.setItem('pos_tts_currency_template', e.target.value);
                    }}
                    placeholder="Tổng tiền (khách lẻ): dạ {amount} đồng"
                    title="Mẫu tổng tiền (Khách lẻ) — dùng {amount}"
                    className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={currencyPartnerTemplate}
                    onChange={(e) => {
                      setCurrencyPartnerTemplate(e.target.value);
                      localStorage.setItem('pos_tts_currency_partner_template', e.target.value);
                    }}
                    placeholder="Tổng tiền (đối tác): dạ {amount} đồng"
                    title="Mẫu tổng tiền (Có tên đối tác) — dùng {partner}, {amount}"
                    className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={thankyouTemplate}
                    onChange={(e) => {
                      setThankyouTemplate(e.target.value);
                      localStorage.setItem('pos_tts_thankyou_template', e.target.value);
                    }}
                    placeholder="Cảm ơn (khách lẻ)"
                    title="Lời cảm ơn (Khách lẻ)"
                    className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={thankyouPartnerTemplate}
                    onChange={(e) => {
                      setThankyouPartnerTemplate(e.target.value);
                      localStorage.setItem('pos_tts_thankyou_partner_template', e.target.value);
                    }}
                    placeholder="Cảm ơn {partner}"
                    title="Lời cảm ơn (Có tên khách) — dùng {partner}"
                    className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/25 border border-black/[0.08] dark:border-white/10 text-xs font-bold outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Câu mẫu đọc loa nhanh (Alt+L) */}
              <div className="p-3 rounded-2xl bg-primary/[0.06] border border-primary/20 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-black text-primary">Bảng câu mẫu đọc loa nhanh</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-primary/15 text-primary">Alt + L</span>
                  </div>
                  <p className="text-[10px] font-medium text-muted-foreground mt-0.5">
                    Thêm, sửa, sắp xếp câu mẫu và bấm phím 1–9 để phát loa tức thì.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    window.dispatchEvent(new CustomEvent('pos-open-quick-voice'));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-primary hover:brightness-105 text-white text-[11px] font-black shrink-0 cursor-pointer transition-all"
                >
                  Mở bảng loa
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Minimal Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'packing') {
                handleTestPacking();
                return;
              }
              if (activeTab === 'templates') {
                speakChangeSpliced(150000, 'anh Nam', changeTemplate || 'Dạ thối lại {amount} đồng');
                return;
              }
              speakNumber('Đã thêm 2 chai nước khoáng, tổng tiền năm mươi nghìn đồng.');
            }}
            className="px-3.5 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 text-primary text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Volume2 size={14} className={isTestingPacking && activeTab === 'packing' ? 'animate-bounce' : ''} />
            <span>{activeTab === 'packing' ? (isTestingPacking ? 'Dừng thử' : 'Nghe thử soạn') : 'Nghe thử'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-primary hover:brightness-105 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
          >
            Xong
          </button>
        </div>
      </m.div>
    </div>
  );
}

// Zero-cost wrapper when closed: mounts nothing, 0 hooks, 0 localStorage reads
const SoundVoiceSettingsModal = React.memo(function SoundVoiceSettingsModal({
  isOpen = false,
  onClose,
  products = []
}) {
  return (
    <Portal>
      <AnimatePresence>
        {isOpen && <SoundVoiceSettingsContent onClose={onClose} products={products} />}
      </AnimatePresence>
    </Portal>
  );
});

export default SoundVoiceSettingsModal;
