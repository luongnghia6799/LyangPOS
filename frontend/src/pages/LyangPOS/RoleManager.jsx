import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { AnimatePresence, m } from 'framer-motion';
import CustomSelect from '../../components/forms/CustomSelect';
import {
    Users, ShieldCheck, UserPlus, Trash2, Save,
    X, Shield, Fingerprint, Lock, RefreshCw,
    Camera, Upload, Sparkles, Check, Search, Pencil
} from 'lucide-react';
import { cn } from '../../lib/utils';
import Toast from '../../components/widgets/Toast';
import ConfirmModal from '../../components/modals/ConfirmModal';

export const USER_AVATAR_PRESETS = [
    { id: 'lyang', name: 'Lí An', url: '/mascots/avatar-lyang.webp' },
    { id: 'fox', name: 'Cáo Foxy', url: '/mascots/avatar-fox.webp' },
    { id: 'fox-ink', name: 'Cáo Mực', url: '/mascots/avatar-fox-ink.webp' },
    { id: 'fox-paper', name: 'Cáo Giấy', url: '/mascots/avatar-fox-paper.webp' },
    { id: 'fox-pixel', name: 'Cáo Pixel', url: '/mascots/avatar-fox-pixel.webp' },
    { id: 'fox-riso', name: 'Cáo Riso', url: '/mascots/avatar-fox-riso.webp' },
    { id: 'fox-sketch', name: 'Cáo Phác', url: '/mascots/avatar-fox-sketch.webp' },
    { id: 'wizard', name: 'Phù Thủy', url: '/mascots/avatar-wizard.webp' },
    { id: 'panda', name: 'Gấu Trúc', url: '/mascots/avatar-panda.webp' },
    { id: 'knight', name: 'Hiệp Sĩ', url: '/mascots/avatar-knight.webp' },
    { id: 'kamran', name: 'Lập Trình', url: '/mascots/avatar-kamran.webp' },
];

const DEFAULT_AVATAR_URL = USER_AVATAR_PRESETS[0].url;

const sanitizeAvatarUrl = (url) => {
    if (!url || typeof url !== 'string' || url === 'undefined' || url === 'null') return '';
    const trimmed = url.trim();
    if (
        trimmed.includes('user_mascot') ||
        trimmed.includes('farmer_boy') ||
        trimmed.includes('plant_doctor') ||
        trimmed.includes('doraemon')
    ) {
        return DEFAULT_AVATAR_URL;
    }
    return trimmed;
};

export const getUserAvatar = (user, index = 0) => {
    if (!user) return DEFAULT_AVATAR_URL;
    if (user.avatar) {
        const clean = sanitizeAvatarUrl(user.avatar);
        if (clean) return clean;
    }
    const custom = localStorage.getItem(`user_avatar_${user.username}`) || localStorage.getItem(`user_avatar_${user.id}`);
    if (custom) {
        const clean = sanitizeAvatarUrl(custom);
        if (clean) return clean;
    }

    const key = user.username || String(user.id || index);
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
        hash = (hash << 5) - hash + key.charCodeAt(i);
        hash |= 0;
    }
    const idx = Math.abs(hash) % USER_AVATAR_PRESETS.length;
    return USER_AVATAR_PRESETS[idx].url;
};

const ROLES = [
    {
        value: 'admin',
        shortLabel: 'Admin',
        label: 'Quản trị viên (Admin)',
        icon: ShieldCheck,
        badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
        tintClass: 'from-rose-500/[0.08] via-transparent to-transparent',
        iconBoxClass: 'bg-rose-500/12 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400',
        accentBarClass: 'from-rose-500/80 to-orange-400/70',
        desc: 'Toàn quyền quản trị, cấu hình, báo cáo và phân quyền hệ thống'
    },
    {
        value: 'accountant',
        shortLabel: 'Kế toán',
        label: 'Kế toán (Accountant)',
        icon: Shield,
        badgeClass: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
        tintClass: 'from-amber-500/[0.08] via-transparent to-transparent',
        iconBoxClass: 'bg-amber-500/12 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400',
        accentBarClass: 'from-amber-500/80 to-yellow-400/70',
        desc: 'Truy cập POS bán hàng, Nhập hàng và Lịch sử giao dịch'
    },
    {
        value: 'user',
        shortLabel: 'Nhân viên',
        label: 'Nhân viên (User)',
        icon: Fingerprint,
        badgeClass: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
        tintClass: 'from-indigo-500/[0.08] via-transparent to-transparent',
        iconBoxClass: 'bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400',
        accentBarClass: 'from-indigo-500/80 to-sky-400/70',
        desc: 'Quyền thao tác bán hàng và nghiệp vụ cơ bản hàng ngày'
    },
];

const normalizeRole = (roleValue) => (roleValue || 'user').toString().trim().toLowerCase();

const getRoleMeta = (roleValue) => {
    const normalized = normalizeRole(roleValue);
    return ROLES.find(r => r.value === normalized) || ROLES[2];
};

const MODAL_BACKDROP = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
};

const MODAL_CARD = {
    initial: { opacity: 0, scale: 0.96, y: 12 },
    animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } },
    exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.13, ease: [0.4, 0, 1, 1] } }
};

export default function RoleManager() {
    const [users, setUsers] = useState([]);
    const [originalUsers, setOriginalUsers] = useState({});
    const [loading, setLoading] = useState(true);
    const [savingId, setSavingId] = useState(null);
    const [toast, setToast] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingAvatarUser, setEditingAvatarUser] = useState(null);
    const [selectedAvatarUrl, setSelectedAvatarUrl] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const fileInputRef = useRef(null);

    const [newUser, setNewUser] = useState({
        username: '',
        password: '',
        display_name: '',
        role: 'user',
        avatar: DEFAULT_AVATAR_URL
    });

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/users');
            const list = (Array.isArray(res.data) ? res.data : []).map(u => ({
                ...u,
                role: normalizeRole(u.role)
            }));
            setUsers(list);
            const snap = {};
            list.forEach(u => {
                snap[u.id] = { display_name: u.display_name || '', role: normalizeRole(u.role) };
            });
            setOriginalUsers(snap);
        } catch (err) {
            setToast({ message: 'Lỗi khi tải danh sách nhân viên', type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateUser = async (user) => {
        setSavingId(user.id);
        try {
            await axios.patch(`/api/users/${user.id}`, {
                role: user.role,
                display_name: user.display_name
            });
            setToast({ message: `Đã cập nhật quyền cho ${user.display_name || user.username}`, type: 'success' });
            fetchUsers();
        } catch (err) {
            setToast({ message: 'Lỗi khi cập nhật thông tin', type: 'error' });
        } finally {
            setSavingId(null);
        }
    };

    const handleDeleteUser = (userId, username) => {
        setConfirm({
            title: 'Xóa nhân viên',
            message: `Bạn có chắc chắn muốn xóa tài khoản "${username}"? Hành động này không thể hoàn tác.`,
            type: 'danger',
            onConfirm: async () => {
                try {
                    await axios.delete(`/api/users/${userId}`);
                    setToast({ message: 'Đã xóa nhân viên thành công', type: 'success' });
                    fetchUsers();
                } catch (err) {
                    setToast({ message: 'Lỗi khi xóa nhân viên', type: 'error' });
                } finally {
                    setConfirm(null);
                }
            }
        });
    };

    const handleAddUser = async (e) => {
        e.preventDefault();
        try {
            await axios.post('/api/register', newUser);
            setToast({ message: 'Thêm nhân viên mới thành công!', type: 'success' });
            setShowAddModal(false);
            setNewUser({ username: '', password: '', display_name: '', role: 'user', avatar: DEFAULT_AVATAR_URL });
            fetchUsers();
        } catch (err) {
            setToast({ message: err.response?.data?.error || 'Lỗi khi thêm nhân viên', type: 'error' });
        }
    };

    const roleCounts = useMemo(() => {
        const counts = { total: users.length, admin: 0, accountant: 0, user: 0 };
        users.forEach(u => {
            const r = normalizeRole(u.role);
            if (counts[r] !== undefined) counts[r] += 1;
            else counts.user += 1;
        });
        return counts;
    }, [users]);

    const filteredUsers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return users.filter(u => {
            if (roleFilter !== 'all' && normalizeRole(u.role) !== roleFilter) return false;
            if (!q) return true;
            return (
                (u.display_name || '').toLowerCase().includes(q) ||
                (u.username || '').toLowerCase().includes(q) ||
                String(u.id).includes(q)
            );
        });
    }, [users, searchQuery, roleFilter]);

    const isUserDirty = (u) => {
        const orig = originalUsers[u.id];
        if (!orig) return false;
        return orig.display_name !== (u.display_name || '') || orig.role !== normalizeRole(u.role);
    };

    return (
        <div className="pt-2 px-4 pb-16 w-full transition-colors relative font-sans">
            <div className="flex flex-col gap-3.5 max-w-[1440px] mx-auto">
                {/* Compact Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-0.5">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-primary dark:text-emerald-400 uppercase tracking-tight flex items-center gap-2.5 leading-snug pt-0.5">
                            <ShieldCheck className="text-primary dark:text-emerald-400 shrink-0" size={28} />
                            Phân quyền nhân sự
                        </h1>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className="px-1.5 py-0.5 bg-primary/10 text-primary dark:text-emerald-300 text-[9px] font-black uppercase rounded-md tracking-tighter">
                                LyangPOS
                            </span>
                            <span className="w-1 h-1 rounded-full bg-primary/60" />
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                Quản lý tài khoản, ảnh đại diện & quyền truy cập hệ thống
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={fetchUsers}
                            className="p-2.5 rounded-xl pos-card hover:bg-primary/10 text-primary dark:text-emerald-300 transition-colors cursor-pointer"
                            title="Làm mới danh sách"
                        >
                            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowAddModal(true)}
                            className="flex items-center gap-2 bg-gradient-to-r from-primary via-[#3a681d] to-primary dark:from-emerald-600 dark:to-emerald-500 text-white px-4 py-2.5 rounded-xl font-black shadow-sm hover:brightness-110 active:scale-[0.98] transition-all uppercase text-xs tracking-wider cursor-pointer"
                        >
                            <UserPlus size={15} />
                            <span>Thêm nhân viên</span>
                        </button>
                    </div>
                </div>

                {/* Unified 4-Column Role KPI Strip */}
                <div className="pos-card rounded-2xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-primary/10 dark:divide-slate-700/60">
                    <div className="px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-br from-primary/[0.07] via-transparent to-transparent">
                        <div className="min-w-0">
                            <div className="text-[10px] font-black uppercase tracking-widest text-primary/80 dark:text-emerald-400">
                                Tổng nhân sự
                            </div>
                            <div className="text-xl font-black tracking-tight tabular-nums text-primary dark:text-emerald-300 mt-0.5">
                                {roleCounts.total}
                            </div>
                            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                Tài khoản đang hoạt động
                            </div>
                        </div>
                        <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 flex items-center justify-center shrink-0">
                            <Users size={17} strokeWidth={2.4} />
                        </div>
                    </div>

                    {ROLES.map((r) => {
                        const Icon = r.icon;
                        return (
                            <div
                                key={r.value}
                                onClick={() => setRoleFilter(prev => prev === r.value ? 'all' : r.value)}
                                className={cn(
                                    'px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-br cursor-pointer transition-colors hover:bg-primary/[0.04]',
                                    r.tintClass,
                                    roleFilter === r.value && 'ring-1 ring-inset ring-primary/30 bg-primary/[0.05]'
                                )}
                                title={`Bấm để lọc nhóm ${r.shortLabel}`}
                            >
                                <div className="min-w-0">
                                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300">
                                        {r.shortLabel}
                                    </div>
                                    <div className="text-xl font-black tracking-tight tabular-nums text-slate-800 dark:text-white mt-0.5">
                                        {roleCounts[r.value]}
                                    </div>
                                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                        {r.desc}
                                    </div>
                                </div>
                                <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', r.iconBoxClass)}>
                                    <Icon size={17} strokeWidth={2.4} />
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Compact Search & Filter Bar */}
                <div className="pos-card rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="relative w-full sm:w-72">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-primary/60 dark:text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm nhân viên theo tên, @username..."
                            className="w-full pl-8 pr-7 py-1.5 bg-white/75 dark:bg-slate-900/50 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                            { value: 'all', label: `Tất cả (${roleCounts.total})` },
                            { value: 'admin', label: `Admin (${roleCounts.admin})` },
                            { value: 'accountant', label: `Kế toán (${roleCounts.accountant})` },
                            { value: 'user', label: `Nhân viên (${roleCounts.user})` },
                        ].map(pill => (
                            <button
                                key={pill.value}
                                type="button"
                                onClick={() => setRoleFilter(pill.value)}
                                className={cn(
                                    'px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer',
                                    roleFilter === pill.value
                                        ? 'bg-gradient-to-r from-primary to-[#3a681d] dark:from-emerald-600 dark:to-emerald-500 text-white shadow-xs'
                                        : 'bg-primary/[0.05] dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-primary/10 hover:text-primary'
                                )}
                            >
                                {pill.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Staff Cards Grid */}
                {loading ? (
                    <div className="pos-card rounded-2xl py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
                        <RefreshCw size={28} className="animate-spin text-primary/60" />
                        <p className="font-bold text-xs uppercase tracking-widest">Đang tải danh sách nhân sự...</p>
                    </div>
                ) : filteredUsers.length === 0 ? (
                    <div className="pos-card rounded-2xl py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
                        <div className="w-12 h-12 rounded-2xl bg-primary/[0.07] text-primary/50 flex items-center justify-center">
                            <Users size={24} />
                        </div>
                        <p className="font-bold text-xs uppercase tracking-widest">Không tìm thấy nhân viên phù hợp</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                        {filteredUsers.map((user) => {
                            const roleMeta = getRoleMeta(user.role);
                            const RoleIcon = roleMeta.icon;
                            const dirty = isUserDirty(user);

                            return (
                                <div
                                    key={user.id}
                                    className="pos-card rounded-2xl overflow-visible relative flex flex-col transition-all hover:border-primary/30"
                                >
                                    {/* Subtle Role Accent Top Bar (clipped cleanly to card radius while keeping card overflow-visible for dropdown) */}
                                    <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
                                        <div className={cn('h-1 w-full bg-gradient-to-r', roleMeta.accentBarClass)} />
                                    </div>

                                    <div className="p-4 pt-5 flex flex-col gap-3.5 relative z-10">
                                        {/* Top Row: Avatar + Identity + Delete */}
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                                {/* Avatar */}
                                                <div
                                                    onClick={() => {
                                                        setEditingAvatarUser(user);
                                                        setSelectedAvatarUrl(getUserAvatar(user));
                                                    }}
                                                    className="relative group/avatar cursor-pointer shrink-0"
                                                    title="Bấm để đổi Avatar"
                                                >
                                                    <div className="w-14 h-14 rounded-2xl p-0.5 bg-gradient-to-tr from-primary via-emerald-400 to-[#d4a574] shadow-sm transition-transform">
                                                        <div className="w-full h-full rounded-[14px] bg-white/80 dark:bg-slate-900 overflow-hidden flex items-center justify-center relative">
                                                            <img
                                                                src={getUserAvatar(user)}
                                                                alt={user.display_name || user.username}
                                                                className="w-full h-full object-cover select-none"
                                                                onError={(e) => { e.currentTarget.src = DEFAULT_AVATAR_URL; }}
                                                            />
                                                            <div className="absolute inset-0 bg-black/55 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[9px] font-black gap-0.5">
                                                                <Camera size={14} />
                                                                <span>Đổi</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Name + Meta */}
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                                        <span className="px-1.5 py-0.5 rounded-md bg-primary/[0.07] dark:bg-slate-800 text-[10px] font-black text-slate-500 dark:text-slate-400 tabular-nums">
                                                            #{user.id}
                                                        </span>
                                                        <span className={cn(
                                                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border',
                                                            roleMeta.badgeClass
                                                        )}>
                                                            <RoleIcon size={10} />
                                                            {roleMeta.shortLabel}
                                                        </span>
                                                        {dirty && (
                                                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                                                Chưa lưu
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="relative flex items-center group/name">
                                                        <input
                                                            type="text"
                                                            value={user.display_name || ''}
                                                            onChange={(e) => {
                                                                const val = e.target.value;
                                                                setUsers(prev => prev.map(u => u.id === user.id ? { ...u, display_name: val } : u));
                                                            }}
                                                            className="w-full text-base font-black text-slate-800 dark:text-white bg-transparent border-b border-transparent hover:border-primary/25 focus:border-primary outline-none transition-colors pr-5 truncate"
                                                            placeholder="Nhập tên hiển thị..."
                                                        />
                                                        <Pencil size={11} className="text-slate-400 opacity-0 group-hover/name:opacity-70 absolute right-0.5 pointer-events-none transition-opacity" />
                                                    </div>

                                                    <div className="text-[11px] font-bold text-slate-400 lowercase mt-0.5 truncate">
                                                        @{user.username}
                                                    </div>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleDeleteUser(user.id, user.username)}
                                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer shrink-0"
                                                title="Xóa tài khoản"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>

                                        {/* Role Permission Hint */}
                                        <div className="px-3 py-2 rounded-xl bg-primary/[0.035] dark:bg-slate-900/40 border border-primary/10 dark:border-slate-700/50 text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                                            <RoleIcon size={13} className="text-primary/75 dark:text-emerald-400 shrink-0" />
                                            <span className="truncate">{roleMeta.desc}</span>
                                        </div>

                                        {/* Controls Row: Role Select + Save */}
                                        <div className="flex items-end gap-2.5 pt-0.5">
                                            <div className="flex-1 min-w-0 space-y-1">
                                                <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block ml-1">
                                                    Cấp bậc (Role)
                                                </label>
                                                <CustomSelect
                                                    className="w-full rounded-xl text-xs font-bold"
                                                    value={user.role || 'user'}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: val } : u));
                                                    }}
                                                    options={ROLES.map(r => ({ value: r.value, label: r.label }))}
                                                />
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleUpdateUser(user)}
                                                disabled={savingId === user.id}
                                                className={cn(
                                                    'px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 disabled:opacity-50',
                                                    dirty
                                                        ? 'bg-gradient-to-r from-primary via-[#3a681d] to-primary dark:from-emerald-600 dark:to-emerald-500 text-white shadow-sm hover:brightness-110 active:scale-95'
                                                        : 'bg-primary/10 dark:bg-emerald-500/15 text-primary dark:text-emerald-300 border border-primary/20 hover:bg-primary hover:text-white active:scale-95'
                                                )}
                                            >
                                                {savingId === user.id ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                                                <span>Lưu</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Add User Modal */}
                {createPortal(
                    <AnimatePresence>
                        {showAddModal && (
                            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 font-sans">
                                <m.div
                                    {...MODAL_BACKDROP}
                                    onClick={() => setShowAddModal(false)}
                                    className="fixed inset-0 bg-slate-950/50 transform-gpu"
                                />
                                <m.div
                                    {...MODAL_CARD}
                                    className="pos-card w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-primary/15 dark:border-slate-700 relative z-10 overflow-hidden transform-gpu"
                                >
                                    <div className="flex items-start justify-between mb-5">
                                        <div>
                                            <h2 className="text-xl font-black text-primary dark:text-emerald-400 uppercase tracking-tight">
                                                Cấp tài khoản mới
                                            </h2>
                                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                                Tạo tài khoản đăng nhập và phân quyền cho nhân viên
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowAddModal(false)}
                                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                                        >
                                            <X size={18} className="text-slate-400" />
                                        </button>
                                    </div>

                                    <form onSubmit={handleAddUser} className="space-y-4">
                                        {/* Avatar Selection */}
                                        <div className="flex items-center gap-3.5 p-3 bg-primary/[0.04] dark:bg-white/5 rounded-2xl border border-primary/10 dark:border-slate-700">
                                            <div
                                                onClick={() => {
                                                    setEditingAvatarUser(newUser);
                                                    setSelectedAvatarUrl(newUser.avatar || DEFAULT_AVATAR_URL);
                                                }}
                                                className="w-13 h-13 rounded-2xl p-0.5 bg-gradient-to-tr from-primary via-emerald-400 to-[#d4a574] shadow-sm cursor-pointer group/add-avatar shrink-0 relative"
                                                title="Bấm chọn Avatar"
                                            >
                                                <div className="w-full h-full rounded-[14px] bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center relative">
                                                    <img
                                                        src={newUser.avatar || DEFAULT_AVATAR_URL}
                                                        alt="New User Avatar"
                                                        className="w-full h-full object-cover select-none"
                                                        onError={(e) => { e.currentTarget.src = DEFAULT_AVATAR_URL; }}
                                                    />
                                                    <div className="absolute inset-0 bg-black/55 opacity-0 group-hover/add-avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[8px] font-black gap-0.5">
                                                        <Camera size={13} />
                                                        <span>Đổi</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <span className="text-xs font-black text-slate-800 dark:text-slate-200 block">Avatar nhân viên</span>
                                                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Bấm vào ảnh để chọn linh vật hoặc tải ảnh riêng</span>
                                            </div>
                                        </div>

                                        <div className="space-y-3">
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">ID Đăng nhập (Username)</label>
                                                <div className="relative">
                                                    <input
                                                        required
                                                        type="text"
                                                        value={newUser.username}
                                                        onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                                                        className="w-full py-2.5 pr-3 pl-9 bg-white/80 dark:bg-slate-950/60 border border-primary/15 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 focus:border-primary outline-none transition-colors"
                                                        placeholder="VD: nv_ketoan01"
                                                    />
                                                    <UserPlus size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">Mật khẩu khởi tạo</label>
                                                <div className="relative">
                                                    <input
                                                        required
                                                        type="password"
                                                        value={newUser.password}
                                                        onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                                                        className="w-full py-2.5 pr-3 pl-9 bg-white/80 dark:bg-slate-950/60 border border-primary/15 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 focus:border-primary outline-none transition-colors"
                                                        placeholder="••••••••"
                                                    />
                                                    <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">Tên hiển thị</label>
                                                <input
                                                    type="text"
                                                    value={newUser.display_name}
                                                    onChange={(e) => setNewUser({ ...newUser, display_name: e.target.value })}
                                                    className="w-full py-2.5 px-3 bg-white/80 dark:bg-slate-950/60 border border-primary/15 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 focus:border-primary outline-none transition-colors"
                                                    placeholder="VD: Nguyễn Văn A"
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">Chọn Quyền hạn</label>
                                                <div className="grid grid-cols-3 gap-2">
                                                    {ROLES.map(r => {
                                                        const Icon = r.icon;
                                                        const active = newUser.role === r.value;
                                                        return (
                                                            <button
                                                                key={r.value}
                                                                type="button"
                                                                onClick={() => setNewUser({ ...newUser, role: r.value })}
                                                                className={cn(
                                                                    'p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer',
                                                                    active
                                                                        ? 'bg-primary/10 dark:bg-emerald-500/15 border-primary text-primary dark:text-emerald-300 shadow-xs'
                                                                        : 'bg-transparent border-primary/15 dark:border-slate-700 text-slate-500 hover:border-primary/40'
                                                                )}
                                                            >
                                                                <Icon size={16} />
                                                                <span className="text-[10px] font-black uppercase text-center leading-tight">{r.shortLabel}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            className="w-full py-3 bg-gradient-to-r from-primary via-[#3a681d] to-primary dark:from-emerald-600 dark:to-emerald-500 text-white rounded-xl font-black uppercase tracking-wider text-xs shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                                        >
                                            Xác nhận cấp tài khoản
                                        </button>
                                    </form>
                                </m.div>
                            </div>
                        )}
                    </AnimatePresence>,
                    document.body
                )}

                {/* Avatar Customization Modal */}
                {createPortal(
                    <AnimatePresence>
                        {editingAvatarUser && (
                            <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 sm:p-6 font-sans">
                                <m.div
                                    {...MODAL_BACKDROP}
                                    onClick={() => setEditingAvatarUser(null)}
                                    className="fixed inset-0 bg-slate-950/50 transform-gpu"
                                />
                                <m.div
                                    {...MODAL_CARD}
                                    className="pos-card w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-primary/15 dark:border-slate-700 relative z-10 overflow-hidden space-y-5 transform-gpu"
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-primary to-emerald-500 flex items-center justify-center text-white shadow-sm">
                                                <Sparkles size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-black text-primary dark:text-emerald-400 uppercase tracking-tight">
                                                    Tùy chỉnh Avatar
                                                </h3>
                                                <p className="text-[11px] font-bold text-slate-400">
                                                    Tài khoản: @{editingAvatarUser.username || 'nhân_viên_mới'}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setEditingAvatarUser(null)}
                                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors text-slate-400 cursor-pointer"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>

                                    {/* Live Preview */}
                                    <div className="flex flex-col items-center justify-center py-1">
                                        <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-primary via-emerald-400 to-[#d4a574] shadow-lg">
                                            <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center">
                                                <img
                                                    src={selectedAvatarUrl || getUserAvatar(editingAvatarUser)}
                                                    alt="Selected Avatar"
                                                    className="w-full h-full object-cover select-none"
                                                    onError={(e) => { e.currentTarget.src = DEFAULT_AVATAR_URL; }}
                                                />
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-black text-slate-400 mt-2 uppercase tracking-wider">
                                            Xem trước hiển thị
                                        </span>
                                    </div>

                                    {/* Preset Avatars Grid */}
                                    <div className="space-y-2.5">
                                        <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                            <span>Linh vật có sẵn</span>
                                            <span className="text-[10px] text-primary dark:text-emerald-400 lowercase font-semibold">bấm để chọn</span>
                                        </div>

                                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-52 overflow-y-auto p-1 custom-scrollbar">
                                            {USER_AVATAR_PRESETS.map((preset) => {
                                                const isChosen = Boolean(
                                                    selectedAvatarUrl && (
                                                        selectedAvatarUrl === preset.url ||
                                                        selectedAvatarUrl.endsWith(preset.url) ||
                                                        (preset.id && selectedAvatarUrl.includes(`avatar-${preset.id}.webp`))
                                                    )
                                                );
                                                return (
                                                    <button
                                                        key={preset.id}
                                                        type="button"
                                                        onClick={() => setSelectedAvatarUrl(preset.url)}
                                                        className={cn(
                                                            'p-1.5 rounded-2xl border transition-all flex flex-col items-center gap-1 group cursor-pointer relative',
                                                            isChosen
                                                                ? 'bg-primary/10 border-primary ring-2 ring-primary/30'
                                                                : 'bg-primary/[0.03] dark:bg-white/5 border-primary/10 dark:border-slate-700 hover:border-primary/40'
                                                        )}
                                                    >
                                                        <div className="w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center p-0.5 bg-white dark:bg-slate-800">
                                                            <img src={preset.url} alt={preset.name} className="w-full h-full object-contain select-none" />
                                                        </div>
                                                        <span className={cn(
                                                            'text-[9px] font-black w-full text-center truncate',
                                                            isChosen ? 'text-primary dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'
                                                        )}>
                                                            {preset.name}
                                                        </span>
                                                        {isChosen && (
                                                            <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900 pointer-events-none">
                                                                <Check size={9} strokeWidth={3.5} />
                                                            </div>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Upload Custom Avatar */}
                                    <div className="pt-2 border-t border-primary/10 dark:border-slate-700">
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                if (file.size > 3 * 1024 * 1024) {
                                                    setToast({ message: 'Ảnh vượt quá 3MB, vui lòng chọn ảnh nhỏ hơn!', type: 'error' });
                                                    return;
                                                }
                                                const reader = new FileReader();
                                                reader.onloadend = () => setSelectedAvatarUrl(reader.result);
                                                reader.readAsDataURL(file);
                                            }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="w-full py-2.5 px-4 rounded-xl border border-dashed border-primary/35 hover:border-primary bg-primary/[0.04] hover:bg-primary/[0.08] text-primary dark:text-emerald-300 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                        >
                                            <Upload size={15} />
                                            <span>Tải ảnh từ máy tính (JPG, PNG, WebP)</span>
                                        </button>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-2.5 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setEditingAvatarUser(null)}
                                            className="flex-1 py-2.5 rounded-xl border border-primary/15 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-black text-xs uppercase tracking-wider hover:bg-primary/5 transition-colors cursor-pointer"
                                        >
                                            Hủy
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!selectedAvatarUrl) return;
                                                if (editingAvatarUser.id) {
                                                    localStorage.setItem(`user_avatar_${editingAvatarUser.username}`, selectedAvatarUrl);
                                                    localStorage.setItem(`user_avatar_${editingAvatarUser.id}`, selectedAvatarUrl);
                                                    let curUser = {};
                                                    try {
                                                        curUser = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
                                                    } catch (e) {}
                                                    if (curUser.id === editingAvatarUser.id || curUser.username === editingAvatarUser.username) {
                                                        localStorage.setItem('user_avatar', selectedAvatarUrl);
                                                    }
                                                    setToast({ message: `Đã lưu avatar cho ${editingAvatarUser.display_name || editingAvatarUser.username}`, type: 'success' });
                                                    setUsers(prev => [...prev]);
                                                } else {
                                                    setNewUser(prev => ({ ...prev, avatar: selectedAvatarUrl }));
                                                    setToast({ message: 'Đã chọn avatar cho nhân viên mới', type: 'success' });
                                                }
                                                window.dispatchEvent(new Event('user_avatar_updated'));
                                                window.dispatchEvent(new Event('storage'));
                                                setEditingAvatarUser(null);
                                            }}
                                            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-primary via-[#3a681d] to-primary dark:from-emerald-600 dark:to-emerald-500 text-white font-black text-xs uppercase tracking-wider shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                                        >
                                            Áp dụng Avatar
                                        </button>
                                    </div>
                                </m.div>
                            </div>
                        )}
                    </AnimatePresence>,
                    document.body
                )}

                {/* Modals & Toasts */}
                <AnimatePresence>
                    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
                </AnimatePresence>
                {confirm && (
                    <ConfirmModal
                        isOpen={!!confirm}
                        title={confirm.title}
                        message={confirm.message}
                        onConfirm={confirm.onConfirm}
                        onCancel={() => setConfirm(null)}
                        type={confirm.type}
                    />
                )}
            </div>
        </div>
    );
}
