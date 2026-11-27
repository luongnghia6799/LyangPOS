import React from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { Package, ShoppingCart, ListChecks, LogOut, X, ClipboardList, TrendingUp, BookOpen, Users, Tags, ChevronRight, User, ShieldCheck, Sparkles } from './SolarIcons';
import logo from '../../assets/logo.png';
import { useNavigate, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import useMobileNative from '../../hooks/useMobileNative';

export default function MobileMenu({ isOpen, onClose }) {
    const navigate = useNavigate();
    const location = useLocation();
    const { triggerHaptic } = useMobileNative();

    const userStr = sessionStorage.getItem('user');
    const user = userStr ? JSON.parse(userStr) : null;
    const userName = user?.name || user?.username || 'Quản Trị Viên';
    const userRole = user?.role ? (user.role === 'admin' ? 'Quản Trị' : 'Nhân Viên') : 'Quản Trị';

    const menuSections = [
        {
            title: 'TÁC VỤ BÁN HÀNG',
            items: [
                { label: 'Tổng Quan', icon: TrendingUp, path: '/mobile-dashboard', desc: 'Báo cáo & Phím tắt nhanh' },
                { label: 'Bán Hàng POS', icon: ShoppingCart, path: '/mobile-pos', desc: 'Tạo đơn hàng & Thanh toán', badge: 'Chính' },
                { label: 'AI Tư Vấn', icon: Sparkles, path: '/mobile-ai-consultant', desc: 'Cố vấn nông nghiệp & tra cứu nhanh' },
            ]
        },
        {
            title: 'QUẢN LÝ NÔNG NGHIỆP',
            items: [
                { label: 'Danh Mục Sản Phẩm', icon: Tags, path: '/mobile-products', desc: 'Giá cả & Quy đổi thùng/lẻ' },
                { label: 'Soạn & Giao Đơn', icon: ListChecks, path: '/mobile-orders', desc: 'Theo dõi tiến độ soạn hàng' },
                { label: 'Nhập Hàng Kho', icon: Package, path: '/mobile-purchase', desc: 'Nhập kho từ nhà cung cấp' },
                { label: 'Đối Tác & Khách Hàng', icon: Users, path: '/mobile-partners', desc: 'Danh bạ & Sổ công nợ' },
                { label: 'Kiểm Kho Thực Tế', icon: ClipboardList, path: '/mobile-inventory', desc: 'Cân bằng tồn kho nhanh' },
            ]
        },
        {
            title: 'BÁO CÁO & LỊCH SỬ',
            items: [
                { label: 'Lịch Sử Giao Dịch', icon: BookOpen, path: '/mobile-history', desc: 'Tra cứu hóa đơn đã bán' },
            ]
        }
    ];

    const handleNavigate = (path) => {
        triggerHaptic('light');
        navigate(path);
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <m.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => {
                            triggerHaptic('light');
                            onClose();
                        }}
                        className="fixed inset-0 bg-slate-950/70 z-[60] backdrop-blur-sm"
                    />

                    {/* Minimal Bottom Sheet Drawer (Welcome-style soft botanical gradient) */}
                    <m.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        style={{
                            backgroundImage:
                                'radial-gradient(circle at 0% 0%, rgba(45, 80, 22, 0.13) 0%, transparent 45%), radial-gradient(circle at 100% 100%, rgba(212, 165, 116, 0.18) 0%, transparent 50%)',
                        }}
                        className="fixed bottom-0 left-0 right-0 max-h-[86dvh] bg-[#f6f7f5]/95 dark:bg-black/95 backdrop-blur-2xl z-[70] rounded-t-[28px] overflow-hidden border-t border-[#2d5016]/15 dark:border-emerald-500/20 shadow-2xl safe-area-pb android-webview text-slate-900 dark:text-white flex flex-col"
                    >
                        {/* Drag Handle Bar */}
                        <div 
                            className="w-full flex justify-center pt-2.5 pb-1.5 cursor-grab active:cursor-grabbing shrink-0"
                            onClick={onClose}
                        >
                            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
                        </div>

                        {/* Compact Profile Row (seamless with drawer bg) */}
                        <div className="px-4 pb-3 pt-1 shrink-0">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3 overflow-hidden">
                                    <div className="w-10 h-10 rounded-xl bg-primary dark:bg-emerald-600 text-white flex items-center justify-center font-black text-sm shrink-0">
                                        {userName.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="font-extrabold text-sm text-slate-900 dark:text-slate-100 truncate">{userName}</span>
                                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold text-[9px] uppercase shrink-0">
                                                {userRole}
                                            </span>
                                        </div>
                                        <span className="text-[11px] font-medium text-slate-400">LyangPOS Mobile</span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => {
                                        triggerHaptic('light');
                                        onClose();
                                    }}
                                    className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {/* Categorized Menu List */}
                        <div className="flex-1 overflow-y-auto px-3.5 pb-3 space-y-3 custom-scrollbar">
                            {menuSections.map((section, sIdx) => (
                                <div key={sIdx} className="space-y-1">
                                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1.5 py-0.5">
                                        {section.title}
                                    </div>
                                    <div
                                        style={{
                                            backgroundImage:
                                                'radial-gradient(circle at 100% 0%, rgba(212, 165, 116, 0.12) 0%, transparent 55%), radial-gradient(circle at 0% 100%, rgba(45, 80, 22, 0.08) 0%, transparent 55%)',
                                        }}
                                        className="bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-[#2d5016]/12 dark:border-emerald-500/15 overflow-hidden divide-y divide-slate-100/80 dark:divide-slate-800/80 shadow-[0_4px_16px_-10px_rgba(45,80,22,0.12)]"
                                    >
                                        {section.items.map((item, iIdx) => {
                                            const isActive = location.pathname === item.path;
                                            const Icon = item.icon;

                                            return (
                                                <button
                                                    key={iIdx}
                                                    onClick={() => handleNavigate(item.path)}
                                                    className={cn(
                                                        "flex items-center gap-3 w-full px-3.5 py-2.5 transition-colors active:bg-slate-100 dark:active:bg-slate-800 text-left",
                                                        isActive
                                                            ? "bg-primary/8 dark:bg-emerald-500/12 text-primary dark:text-emerald-400 font-bold"
                                                            : "text-slate-800 dark:text-slate-200"
                                                    )}
                                                >
                                                    <div className={cn(
                                                        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                                                        isActive
                                                            ? "bg-primary dark:bg-emerald-600 text-white"
                                                            : "bg-[#f6f7f5] dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                                    )}>
                                                        <Icon size={16} />
                                                    </div>

                                                    <div className="flex flex-col flex-1 min-w-0">
                                                        <span className="font-bold text-xs leading-snug truncate">{item.label}</span>
                                                        <span className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                                                            {item.desc}
                                                        </span>
                                                    </div>

                                                    <ChevronRight size={15} className={cn("shrink-0", isActive ? "text-primary dark:text-emerald-400" : "text-slate-300 dark:text-slate-600")} />
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Footer */}
                        <div className="p-3.5 shrink-0">
                            <button
                                onClick={() => {
                                    triggerHaptic('heavy');
                                    sessionStorage.removeItem('user');
                                    navigate('/welcome');
                                }}
                                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-rose-600 dark:text-rose-400 font-extrabold text-xs uppercase tracking-wider bg-rose-50 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 active:scale-98 transition-transform"
                            >
                                <LogOut size={15} />
                                <span>Đăng Xuất</span>
                            </button>
                        </div>
                    </m.div>
                </>
            )}
        </AnimatePresence>
    );
}

