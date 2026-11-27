/* eslint-disable no-unused-vars */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Printer, Lock, Globe, Store, Moon, ChevronRight, Monitor, Menu, Github, Check, Upload, X } from '../../components/mobile/SolarIcons';
import MobileMenu from '../../components/mobile/MobileMenu';
import { cn } from '../../lib/utils';
import axios from 'axios';

export default function MobileSettings() {
    const navigate = useNavigate();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    
    // Global Settings
    const [settings, setSettings] = useState({});
    const [templates, setTemplates] = useState([]);
    
    // Modals
    const [activeModal, setActiveModal] = useState(null); // 'store', 'printer'
    const [isDarkMode, setIsDarkMode] = useState(false);
    
    // Form states
    const [storeForm, setStoreForm] = useState({ shop_name: '', shop_address: '', shop_phone: '', invoice_logo_url: '' });
    
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState(null);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 2000);
    };

    useEffect(() => {
        const fetchAll = async () => {
            try {
                const [setRes, tplRes] = await Promise.all([
                    axios.get('/api/settings'),
                    axios.get('/api/print-templates')
                ]);
                if (setRes.data) {
                    setSettings(setRes.data);
                    setStoreForm({
                        shop_name: setRes.data.shop_name || '',
                        shop_address: setRes.data.shop_address || '',
                        shop_phone: setRes.data.shop_phone || '',
                        invoice_logo_url: setRes.data.invoice_logo_url || ''
                    });
                }
                if (tplRes.data) {
                    setTemplates(tplRes.data);
                }
            } catch (err) {
                console.error("Failed to fetch settings", err);
            }
        };
        fetchAll();
        
        setIsDarkMode(document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark');
    }, []);

    const handleToggleDarkMode = () => {
        const html = document.documentElement;
        if (html.classList.contains('dark')) {
            html.classList.remove('dark');
            localStorage.setItem('theme', 'light');
            setIsDarkMode(false);
        } else {
            html.classList.add('dark');
            localStorage.setItem('theme', 'dark');
            setIsDarkMode(true);
        }
    };

    const handleLogoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setSaving(true);
        const formData = new FormData();
        formData.append('logo', file);
        try {
            const res = await axios.post('/api/upload-logo', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (res.data && res.data.url) {
                setStoreForm(prev => ({ ...prev, invoice_logo_url: res.data.url }));
                showToast("Đã tải logo lên thành công!");
            }
        } catch (err) {
            console.error("Upload error", err);
            showToast("Lỗi tải logo", "error");
        } finally {
            setSaving(false);
        }
    };

    const saveStoreSettings = async () => {
        setSaving(true);
        try {
            await axios.post('/api/settings', { ...settings, ...storeForm });
            setSettings(prev => ({ ...prev, ...storeForm }));
            showToast("Đã lưu thông tin cửa hàng");
            setActiveModal(null);
        } catch (err) {
            console.error(err);
            showToast("Lỗi lưu thông tin", "error");
        } finally {
            setSaving(false);
        }
    };

    const setTemplateActive = async (templateId) => {
        setSaving(true);
        try {
            await axios.put(`/api/print-templates/${templateId}`, { is_default: true, is_active: true });
            const tplRes = await axios.get('/api/print-templates');
            setTemplates(tplRes.data);
            showToast("Đã cập nhật template mặc định");
        } catch (err) {
            console.error(err);
            showToast("Lỗi cập nhật template", "error");
        } finally {
            setSaving(false);
        }
    };

    const activeTemplate = templates.find(t => t.is_default) || templates[0];

    const SettingItem = ({ icon: Icon, label, value, onClick, colorClass = "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300", rightElement }) => (
        <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className="w-full flex items-center justify-between px-3.5 py-3 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800/80 last:border-0 transition-all"
        >
            <div className="flex items-center gap-3 min-w-0">
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0", colorClass)}>
                    {Icon && <Icon size={17} />}
                </div>
                <div className="flex flex-col items-start text-left min-w-0">
                    <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">{label}</span>
                    {value && <span className="text-[11px] font-medium text-slate-400 mt-0.5 truncate">{value}</span>}
                </div>
            </div>
            {rightElement ? rightElement : <ChevronRight size={16} className="text-slate-300 dark:text-slate-600 shrink-0" />}
        </motion.button>
    );

    return (
        <div className="px-3.5 pt-1 pb-10 space-y-4 font-sans no-print">
            <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

            {/* Compact Store Profile Card */}
            <div className="flex items-center gap-3.5 p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 dark:bg-emerald-500/15 flex items-center justify-center overflow-hidden shrink-0">
                    {storeForm.invoice_logo_url ? (
                        <img src={storeForm.invoice_logo_url} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                        <span className="text-primary dark:text-emerald-400 font-black text-lg">
                            {storeForm.shop_name?.substring(0, 2).toUpperCase() || 'LY'}
                        </span>
                    )}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="font-black text-base text-slate-900 dark:text-white truncate">{storeForm.shop_name || 'Lyang Store'}</div>
                    <div className="text-xs font-medium text-slate-400 truncate mt-0.5">{storeForm.shop_phone || 'Cấu hình cửa hàng'}</div>
                </div>
            </div>

            {/* Groups */}
            <div className="space-y-4">
                <div>
                    <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5 pl-1">Vận hành</div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800">
                        <SettingItem 
                            icon={Store} 
                            label="Thông tin cửa hàng" 
                            value="Sửa tên, địa chỉ, logo" 
                            colorClass="bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400" 
                            onClick={() => setActiveModal('store')}
                        />
                        <SettingItem 
                            icon={Printer} 
                            label="Mẫu in hóa đơn" 
                            value={`Đang dùng: ${activeTemplate?.name || 'Mặc định'}`} 
                            colorClass="bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400" 
                            onClick={() => setActiveModal('printer')}
                        />
                    </div>
                </div>

                <div>
                    <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5 pl-1">Giao diện & Bảo mật</div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800">
                        <SettingItem 
                            icon={Moon} 
                            label="Giao diện tối (Dark Mode)" 
                            value={isDarkMode ? "Đang bật" : "Đang tắt"} 
                            colorClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400" 
                            onClick={handleToggleDarkMode}
                            rightElement={
                                <div className={cn("w-11 h-6 rounded-full p-0.5 transition-colors duration-200", isDarkMode ? "bg-primary dark:bg-emerald-600" : "bg-slate-200 dark:bg-slate-700")}>
                                    <div className={cn("w-5 h-5 bg-white rounded-full shadow-xs transition-transform duration-200", isDarkMode ? "translate-x-5" : "translate-x-0")} />
                                </div>
                            }
                        />
                        <SettingItem icon={Lock} label="Mật khẩu" value="Đổi mã PIN trên bản PC" colorClass="bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400" onClick={() => showToast("Chức năng này cần thao tác trên Máy tính", "info")} />
                    </div>
                </div>
            </div>

            {/* Switch to Desktop */}
            <button
                onClick={() => navigate('/')}
                className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 py-3.5 rounded-2xl flex items-center justify-center gap-2 font-extrabold uppercase tracking-wider text-xs active:scale-[0.98] transition-all"
            >
                <Monitor size={16} />
                Chuyển sang bản Máy tính
            </button>

            <div className="flex flex-col items-center gap-1 opacity-40 py-2">
                <span className="text-[10px] font-bold">LyangPOS Mobile</span>
            </div>

            {/* Modals */}
            <AnimatePresence>
                {activeModal === 'store' && (
                    <motion.div
                        initial={{ opacity: 0, y: '100%' }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: '100%' }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                        className="fixed inset-0 z-[60] bg-[#f6f7f5] dark:bg-black flex flex-col"
                    >
                        <div className="flex items-center justify-between p-4 pt-8">
                            <button onClick={() => setActiveModal(null)} className="p-2 -ml-2 text-slate-500"><X size={22} /></button>
                            <span className="font-extrabold text-sm">Thông tin cửa hàng</span>
                            <button onClick={saveStoreSettings} disabled={saving} className="p-2 -mr-2 text-primary dark:text-emerald-400 font-extrabold text-xs uppercase">{saving ? '...' : 'Lưu'}</button>
                        </div>
                        <div className="p-4 space-y-4 overflow-y-auto">
                            <div className="flex flex-col items-center gap-3 mb-6">
                                <div className="w-24 h-24 rounded-full bg-transparent border-2 border-dashed border-gray-300 dark:border-slate-700 flex flex-col items-center justify-center relative overflow-hidden">
                                    {storeForm.invoice_logo_url ? (
                                        <img src={storeForm.invoice_logo_url} alt="Logo" className="w-full h-full object-cover" />
                                    ) : (
                                        <Upload size={24} className="text-gray-400 mb-1" />
                                    )}
                                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                                </div>
                                <span className="text-[10px] font-bold text-gray-500">Chạm để tải logo lên</span>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pl-1">Tên cửa hàng</label>
                                <input
                                    type="text"
                                    value={storeForm.shop_name}
                                    onChange={e => setStoreForm(prev => ({ ...prev, shop_name: e.target.value }))}
                                    className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 font-bold outline-none focus:border-primary transition-colors text-base"
                                    placeholder="Lyang Store"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pl-1">Địa chỉ</label>
                                <input
                                    type="text"
                                    value={storeForm.shop_address}
                                    onChange={e => setStoreForm(prev => ({ ...prev, shop_address: e.target.value }))}
                                    className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 font-bold outline-none focus:border-primary transition-colors text-base"
                                    placeholder="123 Đường ABC..."
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pl-1">Số điện thoại</label>
                                <input
                                    type="tel"
                                    value={storeForm.shop_phone}
                                    onChange={e => setStoreForm(prev => ({ ...prev, shop_phone: e.target.value }))}
                                    className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 font-bold outline-none focus:border-primary transition-colors text-base"
                                    placeholder="09..."
                                />
                            </div>
                        </div>
                    </motion.div>
                )}

                {activeModal === 'printer' && (
                    <motion.div
                        initial={{ opacity: 0, y: '100%' }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: '100%' }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                        className="fixed inset-0 z-[60] bg-[#f6f7f5] dark:bg-black flex flex-col"
                    >
                        <div className="flex items-center justify-between p-4 pt-8">
                            <button onClick={() => setActiveModal(null)} className="p-2 -ml-2 text-slate-500"><X size={22} /></button>
                            <span className="font-extrabold text-sm">Mẫu in hóa đơn</span>
                            <div className="w-10"></div>
                        </div>
                        <div className="p-4 space-y-3">
                            <div className="space-y-2">
                                {templates.map(tpl => (
                                    <button
                                        key={tpl.id}
                                        onClick={() => setTemplateActive(tpl.id)}
                                        disabled={saving}
                                        className={cn(
                                            "w-full flex items-center justify-between p-3.5 rounded-2xl border transition-all text-left active:scale-[0.98]",
                                            tpl.is_default
                                                ? "bg-primary/8 dark:bg-emerald-500/12 border-primary dark:border-emerald-500 text-primary dark:text-emerald-400"
                                                : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                                        )}
                                    >
                                        <div className="flex flex-col">
                                            <span className="font-bold text-sm">{tpl.name}</span>
                                            <span className="text-[10px] font-bold opacity-60 uppercase tracking-wider mt-0.5">{tpl.module}</span>
                                        </div>
                                        {tpl.is_default && <Check size={18} className="text-primary dark:text-emerald-400" />}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Toasts */}
            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className={cn(
                            "fixed bottom-20 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-full shadow-lg z-[100] font-bold text-xs flex items-center gap-2 whitespace-nowrap border",
                            toast.type === 'error' ? "bg-rose-50 text-rose-600 border-rose-200" : "bg-white dark:bg-slate-900 text-primary dark:text-emerald-400 border-slate-200 dark:border-slate-700"
                        )}
                    >
                        {toast.type === 'success' && <Check size={14} />}
                        <span>{toast.message}</span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
