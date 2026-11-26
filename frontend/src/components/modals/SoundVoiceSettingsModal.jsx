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
  ShoppingCart, 
  ReceiptText, 
  Sparkles, 
  Search, 
  TriangleAlert, 
  CircleCheck,
  Banknote,
  Trash2,
  RefreshCw,
  LoaderCircle,
  PackageCheck,
  Clock,
  Mic,
  Radio,
  Play,
  KeyRound,
  Globe
} from 'lucide-react';
import Portal from '@/components/widgets/Portal';
import { cn, speakNumber, speakAudioSequence, stopAllTTS } from '@/lib/utils';
import { 
  playAddToCartSound, 
  playSuccessSound, 
  playPopSound as playActionSound, 
  playTypingSound as playTypingSoundUtil, 
  playErrorSound,
  precacheCommonTTS,
  cancelPrecacheCommonTTS,
  clearTTSAudioCache
} from '@/lib/utils';

const DEFAULT_CIT_PRESET_VOICES = [
  { id: 'Hải Đăng', name: 'Hải Đăng', gender: 'male', region: 'North', description: 'Nam · Bắc · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Mai Anh', name: 'Mai Anh', gender: 'female', region: 'North', description: 'Nữ · Bắc · Tin tức · 48 kHz', isCloned: false },
  { id: 'Trúc Ly', name: 'Trúc Ly', gender: 'female', region: 'North', description: 'Nữ · Bắc · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Thùy Dung', name: 'Thùy Dung', gender: 'female', region: 'South', description: 'Nữ · Nam · Tin tức · 48 kHz', isCloned: false },
  { id: 'Thiện Minh', name: 'Thiện Minh', gender: 'male', region: 'North', description: 'Nam · Bắc · Kể chuyện · 48 kHz', isCloned: false },
  { id: 'Ngọc Huyền', name: 'Ngọc Huyền', gender: 'female', region: 'North', description: 'Nữ · Bắc · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Quang Sơn', name: 'Quang Sơn', gender: 'male', region: 'Central', description: 'Nam · Trung · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Ngọc Trân', name: 'Ngọc Trân', gender: 'female', region: 'Central', description: 'Nữ · Trung · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Adam bựa', name: 'Adam bựa', gender: 'male', region: 'North', description: 'Nam · Bắc · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Thiền Tâm Đức', name: 'Thiền Tâm Đức', gender: 'male', region: 'North', description: 'Nam · Bắc · Kể chuyện · 48 kHz', isCloned: false },
  { id: 'Minh Đức', name: 'Minh Đức', gender: 'male', region: 'North', description: 'Nam · Bắc · Tin tức · 48 kHz', isCloned: false },
  { id: 'Phạm Tuyên', name: 'Phạm Tuyên', gender: 'male', region: 'North', description: 'Nam · Bắc · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Thái Sơn', name: 'Thái Sơn', gender: 'male', region: 'South', description: 'Nam · Nam · Kể chuyện · 48 kHz', isCloned: false },
  { id: 'Xuân Vĩnh', name: 'Xuân Vĩnh', gender: 'male', region: 'North', description: 'Nam · Bắc · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Thanh Bình', name: 'Thanh Bình', gender: 'male', region: 'North', description: 'Nam · Bắc · Kể chuyện · 48 kHz', isCloned: false },
  { id: 'Ngọc Linh', name: 'Ngọc Linh', gender: 'female', region: 'North', description: 'Nữ · Bắc · Kể chuyện · 48 kHz', isCloned: false },
  { id: 'Đoan Trang', name: 'Đoan Trang', gender: 'female', region: 'North', description: 'Nữ · Bắc · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Thục Đoan', name: 'Thục Đoan', gender: 'female', region: 'South', description: 'Nữ · Nam · Kể chuyện · 48 kHz', isCloned: false },
  { id: 'Minh Triết', name: 'Minh Triết', gender: 'male', region: 'South', description: 'Nam · Nam · Tin tức · 48 kHz', isCloned: false },
  { id: 'Mỹ Duyên', name: 'Mỹ Duyên', gender: 'female', region: 'South', description: 'Nữ · Nam · Đọc truyện · 48 kHz', isCloned: false },
  { id: 'Quỳnh Anh', name: 'Quỳnh Anh', gender: 'female', region: 'North', description: 'Nữ · Bắc · Đọc truyện · 48 kHz', isCloned: false },
  { id: 'Đức Trí', name: 'Đức Trí', gender: 'male', region: 'South', description: 'Nam · Nam · Đọc truyện · 48 kHz', isCloned: false },
  { id: 'Kim Thanh', name: 'Kim Thanh', gender: 'female', region: 'South', description: 'Nữ · Nam · Đọc truyện · 48 kHz', isCloned: false },
  { id: 'Adam', name: 'Adam', gender: 'male', region: 'South', description: 'Nam · Nam · Tự nhiên · 48 kHz', isCloned: false },
  { id: 'Quốc Tuấn', name: 'Quốc Tuấn', gender: 'male', region: 'North', description: 'Nam · Bắc · Tự nhiên · 48 kHz', isCloned: false }
];

/**
 * High-performance memoized Sound & Voice (TTS) Settings Modal
 */
const SoundVoiceSettingsModal = React.memo(function SoundVoiceSettingsModal({
  isOpen = false,
  onClose,
  products = []
}) {
  const [activeTab, setActiveTab] = useState('general');

  // Sound Themes State
  const [soundThemeCartAdd, setSoundThemeCartAdd] = useState(() => localStorage.getItem('pos_sound_theme_cart_add') || 'barcode_beep');
  const [soundThemeSuccess, setSoundThemeSuccess] = useState(() => localStorage.getItem('pos_sound_theme_success') || 'chime');
  const [soundThemeAction, setSoundThemeAction] = useState(() => localStorage.getItem('pos_sound_theme_action') || 'pop_bubble');
  const [soundThemeTyping, setSoundThemeTyping] = useState(() => localStorage.getItem('pos_sound_theme_typing') || 'mechanical');
  const [soundThemeError, setSoundThemeError] = useState(() => localStorage.getItem('pos_sound_theme_error') || 'buzz_low');
  const [typingSoundEnabled, setTypingSoundEnabled] = useState(() => localStorage.getItem('pos_typing_sound_enabled') !== 'false');

  // TTS Engine State
  const [ttsMode, setTtsMode] = useState(() => localStorage.getItem('pos_tts_mode') || 'female');
  const [speechRate, setSpeechRate] = useState(() => parseFloat(localStorage.getItem('pos_speech_rate')) || 1.4);
  const [speechPitch, setSpeechPitch] = useState(() => parseInt(localStorage.getItem('pos_speech_pitch')) || 0);
  const [speechGap, setSpeechGap] = useState(() => parseInt(localStorage.getItem('pos_speech_gap')) || 150);

  // CIT Voice Studio State
  const [citBaseUrl, setCitBaseUrl] = useState(() => localStorage.getItem('pos_cit_base_url') || 'http://127.0.0.1:8001');
  const [citApiKey, setCitApiKey] = useState(() => localStorage.getItem('pos_cit_api_key') || '');
  const [citVoiceId, setCitVoiceId] = useState(() => localStorage.getItem('pos_cit_voice_id') || 'Hải Đăng');
  const [citSpeechRate, setCitSpeechRate] = useState(() => parseFloat(localStorage.getItem('pos_cit_speech_rate')) || 1.0);
  const [citTemperature, setCitTemperature] = useState(() => parseFloat(localStorage.getItem('pos_cit_temperature')) || 0.8);
  const [citPrecacheLimit, setCitPrecacheLimit] = useState(() => parseInt(localStorage.getItem('pos_cit_precache_limit') || '100', 10) || 100);
  const [citRegionFilter, setCitRegionFilter] = useState('all');
  const [citShowNetConfig, setCitShowNetConfig] = useState(false);
  const [citHealth, setCitHealth] = useState({ status: 'idle', engine: '', device: '', sample_rate: 48000, message: '' });
  const [citLoading, setCitLoading] = useState(false);
  const [citVoices, setCitVoices] = useState(() => {
    try {
      const saved = localStorage.getItem('pos_cit_cached_voices');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_CIT_PRESET_VOICES;
  });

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

      if (healthRes.data && healthRes.data.status === 'ok') {
        setCitHealth({
          status: 'ok',
          engine: healthRes.data.engine || 'VieNeu-TTS-v3-Turbo',
          device: healthRes.data.device || 'cpu',
          sample_rate: healthRes.data.sample_rate || 48000,
          message: healthRes.data.message || 'Sẵn sàng'
        });
      } else {
        setCitHealth({
          status: 'offline',
          engine: '',
          device: '',
          sample_rate: 48000,
          message: healthRes.data?.message || 'Mô hình chưa sẵn sàng'
        });
      }

      if (voicesRes && Array.isArray(voicesRes.data) && voicesRes.data.length > 0) {
        setCitVoices(voicesRes.data);
        localStorage.setItem('pos_cit_cached_voices', JSON.stringify(voicesRes.data));
      }
    } catch (err) {
      setCitHealth({
        status: 'offline',
        engine: '',
        device: '',
        sample_rate: 48000,
        message: 'Chưa mở CIT Voice Studio (Vẫn phát được giọng đã tải Cache Offline)'
      });
    } finally {
      setCitLoading(false);
    }
  }, [citBaseUrl, citApiKey]);

  useEffect(() => {
    if (isOpen && ttsMode === 'cit') {
      checkCitConnection();
    }
  }, [isOpen, ttsMode, checkCitConnection]);

  // Content options
  const [readProduct, setReadProduct] = useState(() => localStorage.getItem('pos_tts_read_product') !== 'false');
  const [readQty, setReadQty] = useState(() => localStorage.getItem('pos_tts_read_qty') !== 'false');
  const [readTotal, setReadTotal] = useState(() => localStorage.getItem('pos_tts_read_total') !== 'false');
  const [readThanks, setReadThanks] = useState(() => localStorage.getItem('pos_tts_read_thanks') !== 'false');

  // Templates
  const [speechOrder, setSpeechOrder] = useState(() => localStorage.getItem('pos_tts_cart_speech_order') || 'name_first');
  const [currencyTemplate, setCurrencyTemplate] = useState(() => localStorage.getItem('pos_tts_currency_template') || 'dạ {amount} đồng');
  const [currencyPartnerTemplate, setCurrencyPartnerTemplate] = useState(() => localStorage.getItem('pos_tts_currency_partner_template') || 'dạ {amount} đồng');
  const [thankyouTemplate, setThankyouTemplate] = useState(() => localStorage.getItem('pos_tts_thankyou_template') || 'Cảm ơn quý khách');
  const [thankyouPartnerTemplate, setThankyouPartnerTemplate] = useState(() => localStorage.getItem('pos_tts_thankyou_partner_template') || 'Cảm ơn {partner}');

  // Packing Speech State
  const [packingItemGap, setPackingItemGap] = useState(() => parseInt(localStorage.getItem('pos_packing_item_gap')) || 2000);
  const [packingSpeechFormat, setPackingSpeechFormat] = useState(() => localStorage.getItem('pos_packing_speech_format') || 'qty_unit_name');
  const [packingReadUnit, setPackingReadUnit] = useState(() => localStorage.getItem('pos_packing_read_unit') !== 'false');
  const [packingRepeatItem, setPackingRepeatItem] = useState(() => localStorage.getItem('pos_packing_repeat_item') === '2');
  const [packingSpacebarControl, setPackingSpacebarControl] = useState(() => localStorage.getItem('pos_packing_spacebar_control') !== 'false');
  const [isTestingPacking, setIsTestingPacking] = useState(false);

  const handleTestPacking = async () => {
    if (isTestingPacking) {
      stopAllTTS();
      setIsTestingPacking(false);
      return;
    }
    setIsTestingPacking(true);
    try {
      await speakAudioSequence(["Soạn hàng"]);
      await new Promise(r => setTimeout(r, 400));

      const sampleItems = [
        { name: "Anvil 100", qty: 2, unit: "chai" },
        { name: "Nativo 300", qty: 5, unit: "gói" }
      ];

      for (let i = 0; i < sampleItems.length; i++) {
        const item = sampleItems[i];
        const count = packingRepeatItem ? 2 : 1;
        for (let c = 0; c < count; c++) {
          const tokens = [];
          if (packingSpeechFormat === 'name_qty_unit') {
            tokens.push(item.name);
            tokens.push(item.qty);
            if (packingReadUnit && item.unit) tokens.push(item.unit);
          } else if (packingSpeechFormat === 'repeat_qty') {
            tokens.push(item.name);
            tokens.push(item.qty);
            if (packingReadUnit && item.unit) tokens.push(item.unit);
            tokens.push(item.qty);
            if (packingReadUnit && item.unit) tokens.push(item.unit);
          } else {
            // qty_unit_name
            tokens.push(item.qty);
            if (packingReadUnit && item.unit) tokens.push(item.unit);
            tokens.push(item.name);
          }
          await speakAudioSequence(tokens);
          if (c < count - 1) {
            await new Promise(r => setTimeout(r, 600));
          }
        }
        if (i < sampleItems.length - 1) {
          await new Promise(r => setTimeout(r, Math.max(300, packingItemGap)));
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsTestingPacking(false);
    }
  };

  // Precache progress state
  const [precacheProgress, setPrecacheProgress] = useState({ active: false, completed: 0, total: 0, currentText: '' });

  useEffect(() => {
    const handleProgress = (e) => {
      if (e.detail) setPrecacheProgress(e.detail);
    };
    window.addEventListener('tts-precache-progress', handleProgress);
    return () => window.removeEventListener('tts-precache-progress', handleProgress);
  }, []);

  const broadcastSetting = (key, value) => {
    try {
      const bc = new BroadcastChannel('pos_data_sync');
      bc.postMessage({ type: 'UI_SETTING_UPDATED', key, value });
      bc.close();
    } catch (e) {}
  };

  const handleVoiceMode = (mode) => {
    stopAllTTS();
    setTtsMode(mode);
    localStorage.setItem('pos_tts_mode', mode);
    broadcastSetting('pos_tts_mode', mode);

    if (mode === 'female') {
      localStorage.setItem('pos_selected_voice', 'edge-vi-female');
      broadcastSetting('pos_selected_voice', 'edge-vi-female');
      setTimeout(() => precacheCommonTTS(products), 100);
    } else if (mode === 'male') {
      localStorage.setItem('pos_selected_voice', 'edge-vi-male');
      broadcastSetting('pos_selected_voice', 'edge-vi-male');
      setTimeout(() => precacheCommonTTS(products), 100);
    } else if (mode === 'cit') {
      const voiceParam = `cit:${citVoiceId || 'Hải Đăng'}`;
      localStorage.setItem('pos_selected_voice', voiceParam);
      broadcastSetting('pos_selected_voice', voiceParam);
      // Nếu tốc độ đang để 1.4x của Edge thì gợi ý chuẩn 1.0x - 1.2x cho CIT Voice tự nhiên
      checkCitConnection();
    }
  };

  const handleSelectCitVoice = (voiceId, testSpeak = false) => {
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
    if (testSpeak) {
      setTimeout(() => {
        speakNumber("Cảm ơn quý khách");
      }, 60);
    }
  };

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[300000] flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4">
            {/* Backdrop */}
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0"
              onClick={onClose}
            />

            {/* Modal Content */}
            <m.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: "spring", damping: 28, stiffness: 350 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#fcfbf9] dark:bg-[#071510] backdrop-blur-2xl w-full max-w-2xl sm:max-w-[700px] rounded-[2.5rem] border border-[#8b6f47]/30 dark:border-emerald-500/20 shadow-[0_25px_70px_rgba(0,0,0,0.35)] dark:shadow-[0_25px_70px_rgba(0,0,0,0.6)] overflow-hidden relative p-6 space-y-4 text-foreground max-h-[90vh] flex flex-col box-border z-10"
            >
              {/* Header */}
              <div className="flex justify-between items-center pb-1">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#8b6f47]/10 dark:bg-emerald-500/15 border border-[#8b6f47]/25 dark:border-emerald-500/30 text-[#8b6f47] dark:text-emerald-400 flex items-center justify-center shadow-inner shrink-0">
                    <Volume2 size={22} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="font-black text-lg text-slate-800 dark:text-white uppercase tracking-tight leading-none mb-1 flex items-center gap-2">
                      <span>Cài đặt âm thanh & Giọng đọc</span>
                    </h3>
                    <p className="text-[11px] font-bold text-[#8b6f47]/80 dark:text-emerald-400/70">
                      Tùy biến hiệu ứng Web Audio & Giọng đọc AI thời gian thực
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 flex items-center justify-center hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 rounded-xl transition-all hover:rotate-90 cursor-pointer"
                >
                  <X size={18} strokeWidth={2.5} />
                </button>
              </div>

              {/* Nav Tabs - 1 dòng duy nhất, không xuống dòng */}
              <div className="grid grid-cols-4 p-1 bg-[#f4efe6] dark:bg-[#040e0a] rounded-2xl gap-1 border border-[#8b6f47]/20 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setActiveTab("general")}
                  className={cn(
                    "py-2 px-1 rounded-xl font-black text-[11px] uppercase tracking-normal transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap overflow-hidden select-none",
                    activeTab === "general"
                      ? "bg-white dark:bg-[#0f2e21] text-[#8b6f47] dark:text-emerald-300 shadow-sm border border-[#8b6f47]/25 dark:border-emerald-500/40"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                >
                  <Settings size={14} strokeWidth={2.5} className="shrink-0" />
                  <span className="truncate">Giọng đọc TTS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("packing")}
                  className={cn(
                    "py-2 px-1 rounded-xl font-black text-[11px] uppercase tracking-normal transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap overflow-hidden select-none",
                    activeTab === "packing"
                      ? "bg-white dark:bg-[#0f2e21] text-[#8b6f47] dark:text-emerald-300 shadow-sm border border-[#8b6f47]/25 dark:border-emerald-500/40"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                >
                  <PackageCheck size={14} strokeWidth={2.5} className="shrink-0" />
                  <span className="truncate">Soạn hàng</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("sounds")}
                  className={cn(
                    "py-2 px-1 rounded-xl font-black text-[11px] uppercase tracking-normal transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap overflow-hidden select-none",
                    activeTab === "sounds"
                      ? "bg-white dark:bg-[#0f2e21] text-[#8b6f47] dark:text-emerald-300 shadow-sm border border-[#8b6f47]/25 dark:border-emerald-500/40"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                >
                  <Music size={14} strokeWidth={2.5} className="shrink-0" />
                  <span className="truncate">Hiệu ứng âm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("templates")}
                  className={cn(
                    "py-2 px-1 rounded-xl font-black text-[11px] uppercase tracking-normal transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap overflow-hidden select-none",
                    activeTab === "templates"
                      ? "bg-white dark:bg-[#0f2e21] text-[#8b6f47] dark:text-emerald-300 shadow-sm border border-[#8b6f47]/25 dark:border-emerald-500/40"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                >
                  <MessageSquareQuote size={14} strokeWidth={2.5} className="shrink-0" />
                  <span className="truncate">Mẫu câu</span>
                </button>
              </div>

            {/* TAB 1: GIỌNG ĐỌC TTS */}
            {activeTab === "general" && (
              <div className="space-y-4 overflow-y-auto max-h-[52vh] pr-1.5 custom-scrollbar">
                {/* Voice Mode Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center justify-between">
                    <span>Giọng đọc chính (TTS Engine)</span>
                    <span className="text-[10px] text-[#8b6f47] dark:text-emerald-400 font-bold">
                      {ttsMode === "cit" ? `CIT Voice Studio (${citVoiceId})` : "Edge Neural AI & CIT Voice Studio"}
                    </span>
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => handleVoiceMode("off")}
                      className={cn(
                        "py-2.5 px-2 rounded-2xl font-black text-[11px] uppercase tracking-tight flex flex-col items-center gap-1.5 transition-all border cursor-pointer text-center",
                        ttsMode === "off"
                          ? "bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/20 scale-[1.02]"
                          : "bg-white dark:bg-[#06140e] text-slate-700 dark:text-slate-300 border-[#8b6f47]/20 dark:border-white/5 hover:bg-[#f4efe6] dark:hover:bg-white/5"
                      )}
                    >
                      <VolumeX size={18} strokeWidth={2.5} />
                      <span>Tắt giọng</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVoiceMode("female")}
                      className={cn(
                        "py-2.5 px-2 rounded-2xl font-black text-[11px] uppercase tracking-tight flex flex-col items-center gap-1.5 transition-all border cursor-pointer text-center",
                        ttsMode === "female"
                          ? "bg-[#8b6f47] dark:bg-emerald-600 text-white border-[#8b6f47] dark:border-emerald-500 shadow-md shadow-[#8b6f47]/20 dark:shadow-emerald-600/20 scale-[1.02]"
                          : "bg-white dark:bg-[#06140e] text-slate-700 dark:text-slate-300 border-[#8b6f47]/20 dark:border-white/5 hover:bg-[#f4efe6] dark:hover:bg-white/5"
                      )}
                    >
                      <Volume2 size={18} strokeWidth={2.5} />
                      <span>Edge Nữ (Hoài My)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVoiceMode("male")}
                      className={cn(
                        "py-2.5 px-2 rounded-2xl font-black text-[11px] uppercase tracking-tight flex flex-col items-center gap-1.5 transition-all border cursor-pointer text-center",
                        ttsMode === "male"
                          ? "bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-600/20 scale-[1.02]"
                          : "bg-white dark:bg-[#06140e] text-slate-700 dark:text-slate-300 border-[#8b6f47]/20 dark:border-white/5 hover:bg-[#f4efe6] dark:hover:bg-white/5"
                      )}
                    >
                      <Volume2 size={18} strokeWidth={2.5} />
                      <span>Edge Nam (Nam Minh)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVoiceMode("cit")}
                      className={cn(
                        "py-2.5 px-2 rounded-2xl font-black text-[11px] uppercase tracking-tight flex flex-col items-center gap-1.5 transition-all border cursor-pointer text-center relative overflow-hidden",
                        ttsMode === "cit"
                          ? "bg-gradient-to-br from-amber-600 to-orange-600 dark:from-emerald-600 dark:to-teal-600 text-white border-amber-400 dark:border-emerald-400 shadow-md shadow-amber-500/25 scale-[1.02]"
                          : "bg-white dark:bg-[#06140e] text-slate-700 dark:text-slate-300 border-[#8b6f47]/20 dark:border-white/5 hover:bg-[#f4efe6] dark:hover:bg-white/5"
                      )}
                    >
                      <Mic size={18} strokeWidth={2.5} />
                      <span>CIT Voice & Clone</span>
                    </button>
                  </div>
                </div>

                {/* CIT Voice Studio Panel */}
                {ttsMode === "cit" && (
                  <div className="space-y-3 bg-[#fbf8f2] dark:bg-[#0a1f16]/80 p-4 rounded-2xl border-2 border-amber-600/30 dark:border-emerald-500/35 shadow-inner">
                    {/* Header & Connection Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "w-2.5 h-2.5 rounded-full shrink-0",
                            citHealth.status === "ok"
                              ? "bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse"
                              : "bg-amber-500"
                          )}
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-black uppercase tracking-tight text-slate-800 dark:text-white flex items-center gap-1.5">
                            <span>CIT Voice Studio (VieNeu-TTS 48kHz)</span>
                            {citHealth.status === "ok" && (
                              <span className="px-1.5 py-0.5 text-[9px] rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono">
                                {citHealth.engine || "Online"} · {String(citHealth.device || "cpu").toUpperCase()}
                              </span>
                            )}
                          </span>
                          <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                            {citHealth.status === "ok"
                              ? `Đã kết nối cổng ${citBaseUrl} — Sẵn sàng tạo giọng & tải Pre-cache`
                              : "CIT Voice Studio đang tắt — Vẫn phát mượt 0ms các giọng đã tải Pre-cache Offline"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCitShowNetConfig((prev) => !prev)}
                          className={cn(
                            "px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase border transition-all flex items-center gap-1 cursor-pointer",
                            citShowNetConfig
                              ? "bg-[#8b6f47] dark:bg-emerald-600 text-white border-[#8b6f47] dark:border-emerald-500"
                              : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-300 border-[#8b6f47]/20 dark:border-white/10 hover:bg-[#f4efe6]"
                          )}
                          title="Cấu hình địa chỉ IP / LAN API Key"
                        >
                          <Globe size={12} />
                          <span>Cổng / LAN</span>
                        </button>
                        <button
                          type="button"
                          disabled={citLoading}
                          onClick={() => checkCitConnection()}
                          className="px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase bg-white dark:bg-[#06140e] text-[#8b6f47] dark:text-emerald-300 border border-[#8b6f47]/25 dark:border-emerald-500/30 hover:bg-[#f4efe6] dark:hover:bg-emerald-950/50 transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw size={12} className={cn(citLoading && "animate-spin")} />
                          <span>Làm mới giọng</span>
                        </button>
                      </div>
                    </div>

                    {/* Optional LAN URL & API Key Configuration */}
                    {citShowNetConfig && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-[#06140e]/80 border border-[#8b6f47]/20 dark:border-white/10">
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                            <Globe size={11} /> Địa chỉ CIT Voice Studio
                          </label>
                          <input
                            type="text"
                            value={citBaseUrl}
                            onChange={(e) => {
                              setCitBaseUrl(e.target.value);
                              localStorage.setItem("pos_cit_base_url", e.target.value.trim());
                            }}
                            onBlur={() => checkCitConnection()}
                            placeholder="http://127.0.0.1:8001"
                            className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-[#fbf8f2] dark:bg-[#0a1f16] border border-[#8b6f47]/20 dark:border-white/10 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                            <KeyRound size={11} /> Khoá API (Chỉ cần khi gọi qua LAN)
                          </label>
                          <input
                            type="password"
                            value={citApiKey}
                            onChange={(e) => {
                              setCitApiKey(e.target.value);
                              localStorage.setItem("pos_cit_api_key", e.target.value.trim());
                            }}
                            onBlur={() => checkCitConnection()}
                            placeholder="Cùng máy: để trống (VD: cit_xxxx)"
                            className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-[#fbf8f2] dark:bg-[#0a1f16] border border-[#8b6f47]/20 dark:border-white/10 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Filter Tabs by Region / Cloned */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                      <div className="flex flex-wrap gap-1">
                        {[
                          { id: "all", label: `Tất cả (${citVoices.length})` },
                          { id: "cloned", label: `⭐ Giọng Clone (${citVoices.filter(v => v.isCloned).length})` },
                          { id: "North", label: "Miền Bắc" },
                          { id: "Central", label: "Miền Trung" },
                          { id: "South", label: "Miền Nam" },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setCitRegionFilter(tab.id)}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer",
                              citRegionFilter === tab.id
                                ? "bg-[#8b6f47] dark:bg-emerald-600 text-white shadow-xs"
                                : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-400 border border-[#8b6f47]/15 dark:border-white/10 hover:text-slate-900"
                            )}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => speakNumber("Cảm ơn quý khách")}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase bg-amber-500/15 dark:bg-emerald-500/15 text-[#8b6f47] dark:text-emerald-300 border border-[#8b6f47]/30 dark:border-emerald-500/30 hover:bg-amber-500/25 flex items-center gap-1 cursor-pointer"
                      >
                        <Play size={11} />
                        <span>Nghe thử: {citVoiceId}</span>
                      </button>
                    </div>

                    {/* Voice Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1 custom-scrollbar">
                      {citVoices
                        .filter((v) => {
                          if (citRegionFilter === "cloned") return Boolean(v.isCloned);
                          if (citRegionFilter === "North") return v.region === "North";
                          if (citRegionFilter === "Central") return v.region === "Central";
                          if (citRegionFilter === "South") return v.region === "South";
                          return true;
                        })
                        .map((voice) => {
                          const vId = voice.id || voice.name;
                          const isSelected = citVoiceId === vId;
                          const regionLabel =
                            voice.region === "North"
                              ? "Bắc"
                              : voice.region === "Central"
                              ? "Trung"
                              : voice.region === "South"
                              ? "Nam"
                              : voice.language
                              ? voice.language.toUpperCase()
                              : "";
                          const genderLabel =
                            voice.gender === "female" ? "Nữ" : voice.gender === "male" ? "Nam" : "";

                          return (
                            <div
                              key={vId}
                              onClick={() => handleSelectCitVoice(vId, true)}
                              className={cn(
                                "p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-1.5 select-none",
                                isSelected
                                  ? "bg-[#8b6f47] dark:bg-emerald-600 text-white border-[#8b6f47] dark:border-emerald-400 shadow-sm"
                                  : "bg-white dark:bg-[#06140e] text-slate-700 dark:text-slate-200 border-[#8b6f47]/15 dark:border-white/5 hover:border-[#8b6f47]/40 dark:hover:border-emerald-500/40"
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1">
                                  <span className="font-black text-xs truncate">{voice.name || vId}</span>
                                  {voice.isCloned && (
                                    <span
                                      className={cn(
                                        "px-1 py-0.2 rounded text-[8.5px] font-black uppercase shrink-0",
                                        isSelected
                                          ? "bg-white/25 text-white"
                                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                      )}
                                    >
                                      Clone
                                    </span>
                                  )}
                                </div>
                                <div
                                  className={cn(
                                    "text-[9.5px] font-bold truncate",
                                    isSelected ? "text-white/85" : "text-slate-400 dark:text-slate-500"
                                  )}
                                >
                                  {[genderLabel, regionLabel].filter(Boolean).join(" · ") || voice.description || "Studio AI"}
                                </div>
                              </div>
                              <Volume2
                                size={14}
                                className={cn(
                                  "shrink-0",
                                  isSelected ? "text-white" : "text-slate-400 dark:text-slate-500"
                                )}
                              />
                            </div>
                          );
                        })}
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-semibold pt-0.5">
                      <span>💡 Tạo giọng nhân bản mới trong tab "Nhân bản giọng" của CIT Voice Studio rồi bấm "Làm mới giọng".</span>
                      <span className="italic shrink-0 ml-2">Giọng đọc tạo bằng AI</span>
                    </div>
                  </div>
                )}

                {/* Speed Slider (Separate for CIT Voice Studio vs Edge-TTS) */}
                <div className="space-y-2 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 p-4 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex justify-between items-center text-xs font-black">
                    <span className="uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      {ttsMode === "cit" ? "Tốc độ đọc CIT Voice (Speed)" : "Tốc độ đọc giọng (Edge TTS)"}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#8b6f47]/15 dark:bg-emerald-500/15 text-[#8b6f47] dark:text-emerald-300 font-mono font-black text-xs">
                      {ttsMode === "cit"
                        ? `${citSpeechRate}x ${citSpeechRate === 1.0 ? "(Chuẩn gốc LyangVoice)" : ""}`
                        : `${speechRate}x ${speechRate === 1.4 ? "(Chuẩn tối ưu)" : ""}`}
                    </span>
                  </div>
                  {ttsMode === "cit" ? (
                    <>
                      <input
                        type="range"
                        min="0.75"
                        max="1.5"
                        step="0.05"
                        value={citSpeechRate}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setCitSpeechRate(val);
                          localStorage.setItem("pos_cit_speech_rate", val.toString());
                        }}
                        className="w-full accent-[#8b6f47] dark:accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                      />
                      <div className="flex justify-between gap-1 pt-1">
                        {[0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.5].map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => {
                              setCitSpeechRate(sp);
                              localStorage.setItem("pos_cit_speech_rate", sp.toString());
                              setTimeout(() => speakNumber("Cảm ơn quý khách"), 60);
                            }}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer",
                              citSpeechRate === sp
                                ? "bg-[#8b6f47] dark:bg-emerald-600 text-white shadow-xs"
                                : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-[#8b6f47]/20 dark:border-white/5"
                            )}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <input
                        type="range"
                        min="1.0"
                        max="2.0"
                        step="0.1"
                        value={speechRate}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setSpeechRate(val);
                          localStorage.setItem("pos_speech_rate", val.toString());
                        }}
                        className="w-full accent-[#8b6f47] dark:accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                      />
                      <div className="flex justify-between gap-1 pt-1">
                        {[1.0, 1.2, 1.4, 1.6, 1.8, 2.0].map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => {
                              setSpeechRate(sp);
                              localStorage.setItem("pos_speech_rate", sp.toString());
                              setTimeout(() => precacheCommonTTS(products), 100);
                            }}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer",
                              speechRate === sp
                                ? "bg-[#8b6f47] dark:bg-emerald-600 text-white shadow-xs"
                                : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-[#8b6f47]/20 dark:border-white/5"
                            )}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Temperature Slider (For CIT Voice Studio / LyangVoice) */}
                {ttsMode === "cit" && (
                  <div className="space-y-2 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 p-4 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                    <div className="flex justify-between items-center text-xs font-black">
                      <span className="uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Độ biến thiên / Biểu cảm giọng AI (Temperature)
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-[#8b6f47]/15 dark:bg-emerald-500/15 text-[#8b6f47] dark:text-emerald-300 font-mono font-black text-xs">
                        {citTemperature.toFixed(2).replace(/0$/, '')}{" "}
                        {citTemperature <= 0.4
                          ? "(Ổn định / Đọc số & tên món chuẩn)"
                          : citTemperature <= 0.75
                          ? "(Cân bằng tự nhiên)"
                          : citTemperature <= 0.85
                          ? "(Mặc định LyangVoice)"
                          : "(Giàu cảm xúc / Ngẫu hứng)"}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.5"
                      step="0.05"
                      value={citTemperature}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setCitTemperature(val);
                        localStorage.setItem("pos_cit_temperature", val.toString());
                      }}
                      className="w-full accent-[#8b6f47] dark:accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                    />
                    <div className="grid grid-cols-6 gap-1 pt-1">
                      {[
                        { val: 0.3, label: "0.3 (Ổn định)" },
                        { val: 0.5, label: "0.5 (Chuẩn POS)" },
                        { val: 0.7, label: "0.7 (Tự nhiên)" },
                        { val: 0.8, label: "0.8 (Mặc định)" },
                        { val: 1.0, label: "1.0 (Biểu cảm)" },
                        { val: 1.2, label: "1.2 (Sáng tạo)" },
                      ].map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() => {
                            setCitTemperature(item.val);
                            localStorage.setItem("pos_cit_temperature", item.val.toString());
                            setTimeout(() => speakNumber("Cảm ơn quý khách"), 60);
                          }}
                          className={cn(
                            "px-1.5 py-1 rounded-lg text-[9.5px] font-black transition-all cursor-pointer text-center truncate",
                            Math.abs(citTemperature - item.val) < 0.02
                              ? "bg-[#8b6f47] dark:bg-emerald-600 text-white shadow-xs"
                              : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-[#8b6f47]/20 dark:border-white/5"
                          )}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pitch Slider (Only applicable to Edge-TTS) */}
                {ttsMode !== "cit" && (
                  <div className="space-y-2 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 p-4 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                    <div className="flex justify-between items-center text-xs font-black">
                      <span className="uppercase tracking-wider text-slate-700 dark:text-slate-300">Tông giọng (Cao - Thấp / Trầm - Bổng)</span>
                      <span className="px-2 py-0.5 rounded-lg bg-[#8b6f47]/15 dark:bg-emerald-500/15 text-[#8b6f47] dark:text-emerald-300 font-mono font-black text-xs">
                        {speechPitch === 0 ? "0Hz (Chuẩn tự nhiên)" : speechPitch > 0 ? `+${speechPitch}Hz (Bổng/Trẻ trung)` : `${speechPitch}Hz (Trầm ấm)`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-30"
                      max="30"
                      step="5"
                      value={speechPitch}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setSpeechPitch(val);
                        localStorage.setItem("pos_speech_pitch", val.toString());
                      }}
                      className="w-full accent-[#8b6f47] dark:accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                    />
                    <div className="grid grid-cols-5 gap-1 pt-1">
                      {[
                        { val: -20, label: "Trầm ấm (-20)" },
                        { val: -10, label: "Hơi trầm (-10)" },
                        { val: 0, label: "Chuẩn (0)" },
                        { val: 10, label: "Hơi bổng (+10)" },
                        { val: 20, label: "Trong trẻo (+20)" },
                      ].map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() => {
                            setSpeechPitch(item.val);
                            localStorage.setItem("pos_speech_pitch", item.val.toString());
                            setTimeout(() => precacheCommonTTS(products), 100);
                          }}
                          className={cn(
                            "px-1.5 py-1 rounded-lg text-[9.5px] font-black transition-all cursor-pointer text-center truncate",
                            speechPitch === item.val
                              ? "bg-[#8b6f47] dark:bg-emerald-600 text-white shadow-xs"
                              : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-[#8b6f47]/20 dark:border-white/5"
                          )}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Speech Gap Slider */}
                <div className="space-y-2 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 p-4 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex justify-between items-center text-xs font-black">
                    <span className="uppercase tracking-wider text-slate-700 dark:text-slate-300">Khoảng nghỉ giữa Tên món & Số lượng</span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#8b6f47]/15 dark:bg-emerald-500/15 text-[#8b6f47] dark:text-emerald-300 font-mono font-black text-xs">
                      {speechGap}ms {speechGap === 150 ? "(Tự nhiên)" : speechGap === 0 ? "(Liền mạch 0ms)" : ""}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="500"
                    step="25"
                    value={speechGap}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setSpeechGap(val);
                      localStorage.setItem("pos_speech_gap", val.toString());
                    }}
                    className="w-full accent-[#8b6f47] dark:accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                  />
                  <div className="grid grid-cols-6 gap-1 pt-1">
                    {[
                      { val: 0, label: "0ms" },
                      { val: 50, label: "50ms" },
                      { val: 100, label: "100ms" },
                      { val: 150, label: "150ms" },
                      { val: 200, label: "200ms" },
                      { val: 300, label: "300ms" },
                    ].map((item) => (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => {
                          setSpeechGap(item.val);
                          localStorage.setItem("pos_speech_gap", item.val.toString());
                        }}
                        className={cn(
                          "px-1.5 py-1 rounded-lg text-[9.5px] font-black transition-all cursor-pointer text-center truncate",
                          speechGap === item.val
                            ? "bg-[#8b6f47] dark:bg-emerald-600 text-white shadow-xs"
                            : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-[#8b6f47]/20 dark:border-white/5"
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Content options */}
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">Tùy chọn đọc nội dung</label>
                  <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !readProduct;
                        setReadProduct(next);
                        localStorage.setItem("pos_tts_read_product", next.toString());
                      }}
                      className={cn(
                        "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left cursor-pointer",
                        readProduct
                          ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                          : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                      )}
                    >
                      <input type="checkbox" checked={readProduct} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                      <div className="flex flex-col">
                        <span>Đọc tên sản phẩm</span>
                        <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 leading-tight">(Chỉ đọc khi có bí danh / alias)</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !readQty;
                        setReadQty(next);
                        localStorage.setItem("pos_tts_read_qty", next.toString());
                      }}
                      className={cn(
                        "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left cursor-pointer",
                        readQty
                          ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                          : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                      )}
                    >
                      <input type="checkbox" checked={readQty} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                      <span>Đọc số lượng món</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !readTotal;
                        setReadTotal(next);
                        localStorage.setItem("pos_tts_read_total", next.toString());
                      }}
                      className={cn(
                        "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left cursor-pointer",
                        readTotal
                          ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                          : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                      )}
                    >
                      <input type="checkbox" checked={readTotal} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                      <span>Đọc tổng tiền hóa đơn</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !readThanks;
                        setReadThanks(next);
                        localStorage.setItem("pos_tts_read_thanks", next.toString());
                      }}
                      className={cn(
                        "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left cursor-pointer",
                        readThanks
                          ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                          : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                      )}
                    >
                      <input type="checkbox" checked={readThanks} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                      <span>Đọc lời cảm ơn sau lưu</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !typingSoundEnabled;
                        setTypingSoundEnabled(next);
                        localStorage.setItem("pos_typing_sound_enabled", next ? "true" : "false");
                        broadcastSetting("pos_typing_sound_enabled", next ? "true" : "false");
                      }}
                      className={cn(
                        "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left col-span-2 cursor-pointer",
                        typingSoundEnabled
                          ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                          : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                      )}
                    >
                      <input type="checkbox" checked={typingSoundEnabled} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                      <span>Bật tiếng lách cách bàn phím khi gõ tìm kiếm (F2)</span>
                    </button>
                  </div>
                </div>

                {/* Precache Audio Management */}
                <div className="space-y-2.5 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                      <Sparkles size={15} strokeWidth={2.5} /> Tải trước âm thanh giọng đọc (Offline Cache)
                    </label>
                    {ttsMode === "cit" && (
                      <div className="flex items-center gap-1">
                        {[
                          { val: 100, label: "Gói Nhanh (Số 1-100)" },
                          { val: 300, label: "Gói Vừa (1-300)" },
                          { val: 1000, label: "Đầy đủ (1-1000)" },
                        ].map((pkg) => (
                          <button
                            key={pkg.val}
                            type="button"
                            onClick={() => {
                              setCitPrecacheLimit(pkg.val);
                              localStorage.setItem("pos_cit_precache_limit", pkg.val.toString());
                            }}
                            className={cn(
                              "px-2 py-0.5 rounded-lg text-[9.5px] font-black transition-all cursor-pointer",
                              citPrecacheLimit === pkg.val
                                ? "bg-[#8b6f47] dark:bg-emerald-600 text-white"
                                : "bg-white dark:bg-[#06140e] text-slate-500 dark:text-slate-400 border border-[#8b6f47]/20 dark:border-white/10"
                            )}
                          >
                            {pkg.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {precacheProgress.active && (
                    <div className="space-y-1">
                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#8b6f47] dark:bg-emerald-500 transition-all duration-200"
                          style={{
                            width: `${precacheProgress.total > 0 ? Math.min(100, Math.round((precacheProgress.completed / precacheProgress.total) * 100)) : 0}%`
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        <span className="truncate">Đang tạo: "{precacheProgress.currentText || "..."}"</span>
                        <span className="font-mono">{precacheProgress.completed}/{precacheProgress.total}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={precacheProgress.active}
                      onClick={() =>
                        precacheCommonTTS(products, {
                          force: true,
                          limitNumbers: ttsMode === "cit" ? citPrecacheLimit : 1000
                        })
                      }
                      className="flex-1 py-2 px-3 bg-[#8b6f47] hover:bg-[#6e5433] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {precacheProgress.active ? (
                        <>
                          <LoaderCircle size={14} className="animate-spin" />
                          <span>Đang tải ({precacheProgress.completed}/{precacheProgress.total})...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw size={14} />
                          <span>
                            {ttsMode === "cit"
                              ? `Tải Cache Giọng "${citVoiceId}" (${products.length} món + Số 1-${citPrecacheLimit})`
                              : `Tải trước danh sách đọc (${products.length} món)`}
                          </span>
                        </>
                      )}
                    </button>

                    {precacheProgress.active && (
                      <button
                        type="button"
                        onClick={() => cancelPrecacheCommonTTS()}
                        className="py-2 px-3 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black uppercase transition-all cursor-pointer"
                      >
                        Hủy
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => clearTTSAudioCache()}
                      className="py-2 px-3 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-rose-600 rounded-xl text-xs font-black transition-all cursor-pointer"
                      title="Xóa bộ nhớ đệm âm thanh"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {ttsMode === "cit" && (
                    <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 leading-snug">
                      ⚡ <strong className="text-[#8b6f47] dark:text-emerald-400">Chế độ Offline 0MB RAM:</strong> Sau khi tải Cache xong (gồm tên món, số đếm và bộ từ ghép tiền trăm/nghìn/triệu/tỷ), bạn có thể <strong>tắt hoàn toàn CIT Voice Studio</strong>. LyangPOS sẽ tự động phát và ghép số tiền hóa đơn từ ổ cứng với độ trễ 0ms!
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB: ĐỌC SOẠN HÀNG */}
            {activeTab === "packing" && (
              <div className="space-y-4 overflow-y-auto max-h-[52vh] pr-1.5 custom-scrollbar">
                {/* 1. Khoảng nghỉ giữa các món */}
                <div className="space-y-2 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 p-4 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex justify-between items-center text-xs font-black">
                    <span className="uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <Clock size={16} className="text-[#8b6f47] dark:text-emerald-400" />
                      Khoảng nghỉ giữa các món khi soạn
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#8b6f47]/15 dark:bg-emerald-500/15 text-[#8b6f47] dark:text-emerald-300 font-mono font-black text-xs">
                      {packingItemGap / 1000}s ({packingItemGap}ms) {packingItemGap === 2000 ? "- Chuẩn lấy hàng" : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Thời gian nghỉ sau mỗi món để nhân viên kịp bước đến kệ, lấy hàng bỏ vào sọt rồi mới nghe đọc món tiếp theo.
                  </p>
                  <input
                    type="range"
                    min="500"
                    max="5000"
                    step="250"
                    value={packingItemGap}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setPackingItemGap(val);
                      localStorage.setItem("pos_packing_item_gap", val.toString());
                    }}
                    className="w-full accent-[#8b6f47] dark:accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                  />
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {[
                      { val: 1000, label: "1.0s (Nhanh)" },
                      { val: 1500, label: "1.5s" },
                      { val: 2000, label: "2.0s (Chuẩn)" },
                      { val: 3000, label: "3.0s (Thong thả)" },
                      { val: 5000, label: "5.0s (Kho rộng)" },
                    ].map((item) => (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => {
                          setPackingItemGap(item.val);
                          localStorage.setItem("pos_packing_item_gap", item.val.toString());
                        }}
                        className={cn(
                          "px-1.5 py-1.5 rounded-lg text-[10px] font-black transition-all cursor-pointer text-center",
                          packingItemGap === item.val
                            ? "bg-[#8b6f47] dark:bg-emerald-600 text-white shadow-xs"
                            : "bg-white dark:bg-[#06140e] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-[#8b6f47]/20 dark:border-white/5"
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Thứ tự / Định dạng đọc khi soạn hàng */}
                <div className="space-y-2 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 p-4 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Thứ tự câu đọc khi soạn hàng
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      {
                        id: 'qty_unit_name',
                        label: 'Số lượng -> Tên món',
                        desc: 'Vd: "2 chai, Anvil 100"',
                        sub: 'Khuyên dùng cho kho: biết số lượng để chuẩn bị tay/sọt trước.'
                      },
                      {
                        id: 'name_qty_unit',
                        label: 'Tên món -> Số lượng',
                        desc: 'Vd: "Anvil 100, 2 chai"',
                        sub: 'Đọc tên sản phẩm trước rồi đến số lượng và đơn vị.'
                      },
                      {
                        id: 'repeat_qty',
                        label: 'Lặp lại số lượng',
                        desc: 'Vd: "Anvil, 2 chai... 2 chai"',
                        sub: 'Nhắc lại số lượng để tránh nhầm lẫn khi đếm.'
                      }
                    ].map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => {
                          setPackingSpeechFormat(fmt.id);
                          localStorage.setItem("pos_packing_speech_format", fmt.id);
                        }}
                        className={cn(
                          "p-3 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer",
                          packingSpeechFormat === fmt.id
                            ? "bg-[#8b6f47]/15 dark:bg-emerald-500/20 border-[#8b6f47] dark:border-emerald-500 text-[#694e2b] dark:text-emerald-200 font-black shadow-xs ring-1 ring-[#8b6f47]/30 dark:ring-emerald-500/40"
                            : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 text-slate-700 dark:text-slate-300 hover:border-[#8b6f47]/40 dark:hover:border-emerald-500/30"
                        )}
                      >
                        <div>
                          <div className="text-xs font-black mb-1">{fmt.label}</div>
                          <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400 mb-1">{fmt.desc}</div>
                          <div className="text-[9.5px] text-slate-500 dark:text-slate-400 font-medium leading-tight">{fmt.sub}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Tùy chọn chi tiết */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !packingReadUnit;
                      setPackingReadUnit(next);
                      localStorage.setItem("pos_packing_read_unit", next ? "true" : "false");
                    }}
                    className={cn(
                      "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left cursor-pointer",
                      packingReadUnit
                        ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                        : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                    )}
                  >
                    <input type="checkbox" checked={packingReadUnit} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                    <div className="flex flex-col">
                      <span>Đọc kèm đơn vị tính</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 leading-tight">Đọc "2 chai", "5 gói", "1 bao" thay vì chỉ đọc số "2", "5"</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !packingRepeatItem;
                      setPackingRepeatItem(next);
                      localStorage.setItem("pos_packing_repeat_item", next ? "2" : "1");
                    }}
                    className={cn(
                      "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left cursor-pointer",
                      packingRepeatItem
                        ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                        : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                    )}
                  >
                    <input type="checkbox" checked={packingRepeatItem} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                    <div className="flex flex-col">
                      <span>Đọc lặp lại mỗi món 2 lần</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 leading-tight">Đọc 2 lượt cho mỗi món trước khi sang món tiếp theo</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !packingSpacebarControl;
                      setPackingSpacebarControl(next);
                      localStorage.setItem("pos_packing_spacebar_control", next ? "true" : "false");
                    }}
                    className={cn(
                      "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left col-span-1 sm:col-span-2 cursor-pointer",
                      packingSpacebarControl
                        ? "bg-[#8b6f47]/10 dark:bg-emerald-500/10 border-[#8b6f47]/40 dark:border-emerald-500/40 text-[#694e2b] dark:text-emerald-300 font-black shadow-xs"
                        : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 opacity-60 text-slate-500"
                    )}
                  >
                    <input type="checkbox" checked={packingSpacebarControl} readOnly className="w-4 h-4 accent-[#8b6f47] dark:accent-emerald-600 rounded" />
                    <div className="flex flex-col">
                      <span>Phím Space (Cách) để Tạm dừng / Đọc tiếp khi đang soạn</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 leading-tight">Khi chưa tìm thấy hàng trên kệ, gõ phím Space để dừng đọc; tìm thấy gõ Space để đọc tiếp</span>
                    </div>
                  </button>
                </div>

                {/* Nút nghe thử câu soạn hàng mẫu */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleTestPacking}
                    className="w-full py-3 px-4 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-300 border border-amber-500/30 rounded-2xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Volume2 size={16} className={isTestingPacking ? "animate-bounce" : ""} />
                    <span>{isTestingPacking ? "Đang phát thử soạn hàng (Bấm để dừng)..." : "Phát thử mẫu đọc soạn hàng vừa cấu hình"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB: HIỆU ỨNG ÂM THANH */}
            {activeTab === "sounds" && (
              <div className="space-y-3.5 overflow-y-auto max-h-[52vh] pr-1.5 custom-scrollbar">
                {/* 1. Thêm món */}
                <div className="space-y-2.5 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                      <ShoppingCart size={15} strokeWidth={2.5} /> 1. Âm thanh khi thêm món vào giỏ
                    </label>
                    <button
                      type="button"
                      onClick={() => playAddToCartSound(soundThemeCartAdd)}
                      className="text-[11px] font-black text-[#8b6f47] dark:text-emerald-400 hover:underline flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8b6f47]/10 dark:bg-emerald-500/10 border border-[#8b6f47]/15 dark:border-emerald-500/20 cursor-pointer"
                    >
                      <Volume2 size={12} /><span>Nghe thử</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs font-bold">
                    {[
                      { id: 'dew_drop', label: 'Sương mai êm' },
                      { id: 'zen_bamboo', label: 'Ống tre Zen' },
                      { id: 'kalimba_pop', label: 'Đàn Kalimba' },
                      { id: 'soft_bubble', label: 'Bong bóng êm' },
                      { id: 'barcode_beep', label: 'Tít máy quét' },
                      { id: 'bubble_drop', label: 'Giọt nước' },
                      { id: 'laser_blip', label: 'Tia Laser' },
                      { id: 'bell_ding', label: 'Chuông Ting' },
                      { id: 'wood_click', label: 'Gõ thanh mộc' },
                      { id: 'coin_drop', label: 'Thả đồng xu' },
                      { id: 'cyber_pop', label: 'Cyber Pop' },
                      { id: 'off', label: 'Tắt âm', isOff: true }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSoundThemeCartAdd(t.id);
                          localStorage.setItem('pos_sound_theme_cart_add', t.id);
                          playAddToCartSound(t.id);
                          broadcastSetting('pos_sound_theme_cart_add', t.id);
                        }}
                        className={cn(
                          "p-2.5 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer",
                          soundThemeCartAdd === t.id
                            ? t.isOff
                              ? "bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300 font-black shadow-xs ring-1 ring-rose-500/30"
                              : "bg-[#8b6f47]/15 dark:bg-emerald-500/20 border-[#8b6f47] dark:border-emerald-500 text-[#694e2b] dark:text-emerald-200 font-black shadow-xs ring-1 ring-[#8b6f47]/30 dark:ring-emerald-500/40"
                            : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 text-slate-700 dark:text-slate-300 hover:border-[#8b6f47]/40 dark:hover:border-emerald-500/30"
                        )}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          {t.isOff ? <VolumeX size={13} className="text-rose-500 shrink-0" /> : <Volume2 size={13} className="text-[#8b6f47] dark:text-emerald-400 shrink-0" />}
                          <span className="truncate">{t.label}</span>
                        </div>
                        {soundThemeCartAdd === t.id && (
                          t.isOff ? <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0 ml-1" /> : <CircleCheck size={14} className="text-[#8b6f47] dark:text-emerald-400 shrink-0 ml-1" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Lưu đơn thành công */}
                <div className="space-y-2.5 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                      <ReceiptText size={15} strokeWidth={2.5} /> 2. Âm thanh hoàn tất / Lưu đơn
                    </label>
                    <button
                      type="button"
                      onClick={() => playSuccessSound(soundThemeSuccess)}
                      className="text-[11px] font-black text-[#8b6f47] dark:text-emerald-400 hover:underline flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8b6f47]/10 dark:bg-emerald-500/10 border border-[#8b6f47]/15 dark:border-emerald-500/20 cursor-pointer"
                    >
                      <Volume2 size={12} /><span>Nghe thử</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs font-bold">
                    {[
                      { id: 'tibetan_bowl', label: 'Thiền 432Hz' },
                      { id: 'lofi_chord', label: 'Lofi Jazz' },
                      { id: 'crystal_harp', label: 'Rải Hạc cầm' },
                      { id: 'gentle_chime', label: 'Chuông gió' },
                      { id: 'chime', label: 'Chuông Triad ngân' },
                      { id: 'cash_register', label: 'Két tiền Cha-ching' },
                      { id: 'digital_pos', label: 'POS Điện tử' },
                      { id: 'mario', label: 'Ăn xu Arcade' },
                      { id: 'subtle_wood', label: 'Gỗ Mộc Marimba' },
                      { id: 'fanfare', label: 'Khải hoàn Fanfare' },
                      { id: 'zen_bell', label: 'Chuông Bát Thiền' },
                      { id: 'coin_clink', label: 'Tiếng Xu Keng' },
                      { id: 'off', label: 'Tắt âm', isOff: true }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSoundThemeSuccess(t.id);
                          localStorage.setItem('pos_sound_theme_success', t.id);
                          playSuccessSound(t.id);
                          broadcastSetting('pos_sound_theme_success', t.id);
                        }}
                        className={cn(
                          "p-2.5 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer",
                          soundThemeSuccess === t.id
                            ? t.isOff
                              ? "bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300 font-black shadow-xs ring-1 ring-rose-500/30"
                              : "bg-[#8b6f47]/15 dark:bg-emerald-500/20 border-[#8b6f47] dark:border-emerald-500 text-[#694e2b] dark:text-emerald-200 font-black shadow-xs ring-1 ring-[#8b6f47]/30 dark:ring-emerald-500/40"
                            : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 text-slate-700 dark:text-slate-300 hover:border-[#8b6f47]/40 dark:hover:border-emerald-500/30"
                        )}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          {t.isOff ? <VolumeX size={13} className="text-rose-500 shrink-0" /> : <Volume2 size={13} className="text-[#8b6f47] dark:text-emerald-400 shrink-0" />}
                          <span className="truncate">{t.label}</span>
                        </div>
                        {soundThemeSuccess === t.id && (
                          t.isOff ? <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0 ml-1" /> : <CircleCheck size={14} className="text-[#8b6f47] dark:text-emerald-400 shrink-0 ml-1" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Thao tác click */}
                <div className="space-y-2.5 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                      <Sparkles size={15} strokeWidth={2.5} /> 3. Âm thao tác (Chọn, Đổi tab, Xóa)
                    </label>
                    <button
                      type="button"
                      onClick={() => playActionSound(soundThemeAction)}
                      className="text-[11px] font-black text-[#8b6f47] dark:text-emerald-400 hover:underline flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8b6f47]/10 dark:bg-emerald-500/10 border border-[#8b6f47]/15 dark:border-emerald-500/20 cursor-pointer"
                    >
                      <Volume2 size={12} /><span>Nghe thử</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs font-bold">
                    {[
                      { id: 'soft_pebble', label: 'Đá cuội Zen' },
                      { id: 'water_ripple', label: 'Gợn nước' },
                      { id: 'paper_turn', label: 'Lật sổ giấy' },
                      { id: 'pop_bubble', label: 'Bóng nước Pop' },
                      { id: 'click_switch', label: 'Nút bấm sắc' },
                      { id: 'tap_wooden', label: 'Gõ lách cách' },
                      { id: 'beep_soft', label: 'Tít êm dịu' },
                      { id: 'whoosh_subtle', label: 'Lướt gió Whoosh' },
                      { id: 'camera_snap', label: 'Máy ảnh Snap' },
                      { id: 'off', label: 'Tắt âm', isOff: true }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSoundThemeAction(t.id);
                          localStorage.setItem('pos_sound_theme_action', t.id);
                          playActionSound(t.id);
                          broadcastSetting('pos_sound_theme_action', t.id);
                        }}
                        className={cn(
                          "p-2.5 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer",
                          soundThemeAction === t.id
                            ? t.isOff
                              ? "bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300 font-black shadow-xs ring-1 ring-rose-500/30"
                              : "bg-[#8b6f47]/15 dark:bg-emerald-500/20 border-[#8b6f47] dark:border-emerald-500 text-[#694e2b] dark:text-emerald-200 font-black shadow-xs ring-1 ring-[#8b6f47]/30 dark:ring-emerald-500/40"
                            : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 text-slate-700 dark:text-slate-300 hover:border-[#8b6f47]/40 dark:hover:border-emerald-500/30"
                        )}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          {t.isOff ? <VolumeX size={13} className="text-rose-500 shrink-0" /> : <Volume2 size={13} className="text-[#8b6f47] dark:text-emerald-400 shrink-0" />}
                          <span className="truncate">{t.label}</span>
                        </div>
                        {soundThemeAction === t.id && (
                          t.isOff ? <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0 ml-1" /> : <CircleCheck size={14} className="text-[#8b6f47] dark:text-emerald-400 shrink-0 ml-1" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Gõ phím tìm kiếm */}
                <div className="space-y-2.5 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                      <Search size={15} strokeWidth={2.5} /> 4. Âm thanh gõ ô tìm kiếm (F2)
                    </label>
                    <button
                      type="button"
                      onClick={() => playTypingSoundUtil(soundThemeTyping)}
                      className="text-[11px] font-black text-[#8b6f47] dark:text-emerald-400 hover:underline flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8b6f47]/10 dark:bg-emerald-500/10 border border-[#8b6f47]/15 dark:border-emerald-500/20 cursor-pointer"
                    >
                      <Volume2 size={12} /><span>Nghe thử</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs font-bold">
                    {[
                      { id: 'mechanical', label: 'Phím cơ Blue' },
                      { id: 'thock_deep', label: 'Phím Thocky' },
                      { id: 'typewriter', label: 'Máy đánh chữ' },
                      { id: 'soft_click', label: 'Màng phím nhẹ' },
                      { id: 'bubble_typing', label: 'Bong bóng nước' },
                      { id: 'retro_beep', label: 'Terminal cổ' },
                      { id: 'off', label: 'Tắt âm', isOff: true }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSoundThemeTyping(t.id);
                          localStorage.setItem('pos_sound_theme_typing', t.id);
                          playTypingSoundUtil(t.id);
                          broadcastSetting('pos_sound_theme_typing', t.id);
                        }}
                        className={cn(
                          "p-2.5 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer",
                          soundThemeTyping === t.id
                            ? t.isOff
                              ? "bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300 font-black shadow-xs ring-1 ring-rose-500/30"
                              : "bg-[#8b6f47]/15 dark:bg-emerald-500/20 border-[#8b6f47] dark:border-emerald-500 text-[#694e2b] dark:text-emerald-200 font-black shadow-xs ring-1 ring-[#8b6f47]/30 dark:ring-emerald-500/40"
                            : "bg-white dark:bg-[#06140e] border-[#8b6f47]/15 dark:border-white/5 text-slate-700 dark:text-slate-300 hover:border-[#8b6f47]/40 dark:hover:border-emerald-500/30"
                        )}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          {t.isOff ? <VolumeX size={13} className="text-rose-500 shrink-0" /> : <Volume2 size={13} className="text-[#8b6f47] dark:text-emerald-400 shrink-0" />}
                          <span className="truncate">{t.label}</span>
                        </div>
                        {soundThemeTyping === t.id && (
                          t.isOff ? <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0 ml-1" /> : <CircleCheck size={14} className="text-[#8b6f47] dark:text-emerald-400 shrink-0 ml-1" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Cảnh báo & Lỗi */}
                <div className="space-y-2.5 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-rose-500/20 dark:border-rose-500/25">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-2">
                      <TriangleAlert size={15} strokeWidth={2.5} /> 5. Âm cảnh báo & Báo lỗi
                    </label>
                    <button
                      type="button"
                      onClick={() => playErrorSound(soundThemeError)}
                      className="text-[11px] font-black text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/20 cursor-pointer"
                    >
                      <Volume2 size={12} /><span>Nghe thử</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs font-bold">
                    {[
                      { id: 'buzz_low', label: 'Rè trầm báo động' },
                      { id: 'glass_bonk', label: 'Gõ kính đanh' },
                      { id: 'chord_warn', label: 'Hợp âm cảnh báo' },
                      { id: 'off', label: 'Tắt âm', isOff: true }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSoundThemeError(t.id);
                          localStorage.setItem('pos_sound_theme_error', t.id);
                          playErrorSound(t.id);
                          broadcastSetting('pos_sound_theme_error', t.id);
                        }}
                        className={cn(
                          "p-2.5 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer",
                          soundThemeError === t.id
                            ? "bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300 font-black shadow-xs ring-1 ring-rose-500/30"
                            : "bg-white dark:bg-[#06140e] border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-300 hover:border-rose-500/40"
                        )}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          {t.isOff ? <VolumeX size={13} className="text-rose-500 shrink-0" /> : <TriangleAlert size={13} className="text-rose-500 shrink-0" />}
                          <span className="truncate">{t.label}</span>
                        </div>
                        {soundThemeError === t.id && <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0 ml-1" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: MẪU CÂU THÔNG BÁO */}
            {activeTab === "templates" && (
              <div className="space-y-3.5 overflow-y-auto max-h-[52vh] pr-1.5 custom-scrollbar">
                {/* Thứ tự đọc khi quét */}
                <div className="space-y-2.5 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                      <ShoppingCart size={15} strokeWidth={2.5} className="shrink-0" /> Thứ tự đọc khi quét / thêm món
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSpeechOrder("name_first");
                        localStorage.setItem("pos_tts_cart_speech_order", "name_first");
                      }}
                      className={cn(
                        "py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer",
                        speechOrder === "name_first"
                          ? "bg-[#8b6f47] dark:bg-emerald-600 text-white border-[#8b6f47] dark:border-emerald-500 shadow-sm"
                          : "bg-white dark:bg-[#06140e] text-slate-700 dark:text-slate-300 border-[#8b6f47]/20 dark:border-white/5"
                      )}
                    >
                      Tên món ➜ Số lượng
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSpeechOrder("qty_first");
                        localStorage.setItem("pos_tts_cart_speech_order", "qty_first");
                      }}
                      className={cn(
                        "py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer",
                        speechOrder === "qty_first"
                          ? "bg-[#8b6f47] dark:bg-emerald-600 text-white border-[#8b6f47] dark:border-emerald-500 shadow-sm"
                          : "bg-white dark:bg-[#06140e] text-slate-700 dark:text-slate-300 border-[#8b6f47]/20 dark:border-white/5"
                      )}
                    >
                      Số lượng ➜ Tên món
                    </button>
                  </div>
                </div>

                {/* Đọc tổng tiền */}
                <div className="space-y-3 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                    <Banknote size={15} strokeWidth={2.5} className="shrink-0" /> Đọc tổng tiền thanh toán
                  </label>
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        <span>Mẫu câu (Khách lẻ):</span>
                        <span className="text-[10px] text-[#8b6f47] dark:text-emerald-400 font-mono">Dùng: {'{amount}'}</span>
                      </div>
                      <input
                        type="text"
                        value={currencyTemplate}
                        onChange={(e) => {
                          setCurrencyTemplate(e.target.value);
                          localStorage.setItem("pos_tts_currency_template", e.target.value);
                        }}
                        placeholder="dạ {amount} đồng"
                        className="w-full p-2.5 bg-white dark:bg-[#06140e] border border-[#8b6f47]/20 dark:border-white/10 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-[#8b6f47] dark:focus:border-emerald-500 focus:ring-1 focus:ring-[#8b6f47]/40"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        <span>Mẫu câu (Có tên đối tác / khách hàng):</span>
                        <span className="text-[10px] text-[#8b6f47] dark:text-emerald-400 font-mono">Dùng: {'{partner}'}, {'{amount}'}</span>
                      </div>
                      <input
                        type="text"
                        value={currencyPartnerTemplate}
                        onChange={(e) => {
                          setCurrencyPartnerTemplate(e.target.value);
                          localStorage.setItem("pos_tts_currency_partner_template", e.target.value);
                        }}
                        placeholder="dạ {amount} đồng"
                        className="w-full p-2.5 bg-white dark:bg-[#06140e] border border-[#8b6f47]/20 dark:border-white/10 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-[#8b6f47] dark:focus:border-emerald-500 focus:ring-1 focus:ring-[#8b6f47]/40"
                      />
                    </div>
                  </div>
                </div>

                {/* Lời cảm ơn */}
                <div className="space-y-3 p-3.5 bg-[#fbf8f2] dark:bg-[#0a1f16]/60 rounded-2xl border border-[#8b6f47]/20 dark:border-emerald-500/20">
                  <label className="text-xs font-black uppercase tracking-wider text-[#8b6f47] dark:text-emerald-400 flex items-center gap-2">
                    <Sparkles size={15} strokeWidth={2.5} className="shrink-0" /> Lời cảm ơn sau bán hàng
                  </label>
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        <span>Lời cảm ơn (Khách lẻ):</span>
                      </div>
                      <input
                        type="text"
                        value={thankyouTemplate}
                        onChange={(e) => {
                          setThankyouTemplate(e.target.value);
                          localStorage.setItem("pos_tts_thankyou_template", e.target.value);
                        }}
                        placeholder="Cảm ơn quý khách"
                        className="w-full p-2.5 bg-white dark:bg-[#06140e] border border-[#8b6f47]/20 dark:border-white/10 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-[#8b6f47] dark:focus:border-emerald-500 focus:ring-1 focus:ring-[#8b6f47]/40"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        <span>Lời cảm ơn (Có tên khách):</span>
                        <span className="text-[10px] text-[#8b6f47] dark:text-emerald-400 font-mono">Dùng: {'{partner}'}</span>
                      </div>
                      <input
                        type="text"
                        value={thankyouPartnerTemplate}
                        onChange={(e) => {
                          setThankyouPartnerTemplate(e.target.value);
                          localStorage.setItem("pos_tts_thankyou_partner_template", e.target.value);
                        }}
                        placeholder="Cảm ơn quý khách"
                        className="w-full p-2.5 bg-white dark:bg-[#06140e] border border-[#8b6f47]/20 dark:border-white/10 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-[#8b6f47] dark:focus:border-emerald-500 focus:ring-1 focus:ring-[#8b6f47]/40"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex items-center gap-3 pt-3 border-t border-[#8b6f47]/20 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  if (activeTab === "packing") {
                    handleTestPacking();
                    return;
                  }
                  const sampleAmount = "năm mươi nghìn đồng";
                  const samplePartner = "anh Nam";
                  const sampleTotal = (currencyTemplate || "dạ {amount} đồng")
                    .replace("{amount}", sampleAmount)
                    .replace(/{partner}/gi, samplePartner);
                  const sampleThanks = (thankyouTemplate || "Cảm ơn quý khách").replace(/{partner}/gi, samplePartner);
                  const sampleText = activeTab === "templates" 
                    ? `${sampleTotal}. ${sampleThanks}` 
                    : "Đã thêm 2 chai nước khoáng, tổng tiền năm mươi nghìn đồng. Xin cảm ơn quý khách!";
                  speakNumber(sampleText);
                }}
                className="flex-1 py-3 px-4 bg-[#f4efe6] hover:bg-[#eae3d5] dark:bg-[#0a1f16] dark:hover:bg-[#0e291e] border border-[#8b6f47]/20 dark:border-emerald-500/20 rounded-2xl font-black text-xs uppercase tracking-wider text-[#8b6f47] dark:text-emerald-300 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                <Volume2 size={16} className={isTestingPacking && activeTab === "packing" ? "animate-bounce" : ""} />
                <span>
                  {activeTab === "packing"
                    ? (isTestingPacking ? "Dừng thử soạn hàng" : "Phát thử câu đọc soạn hàng")
                    : "Phát thử giọng mẫu"}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-3 px-8 bg-gradient-to-r from-[#8b6f47] to-[#6e5433] dark:from-emerald-600 dark:to-teal-600 hover:opacity-95 text-white rounded-2xl font-black text-xs uppercase tracking-wider transition-all shadow-md shadow-[#8b6f47]/20 dark:shadow-emerald-600/25 active:scale-98 cursor-pointer"
              >
                Xong & Lưu
              </button>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  </Portal>
  );
});

export default SoundVoiceSettingsModal;
