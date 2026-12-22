import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useLocation } from 'react-router-dom';
import axios from 'axios';
import CustomSelect from '../../components/forms/CustomSelect';
import {
    Plus, Edit2, Edit3, Trash2, Search, FileDown, Upload, Package, X,
    ChevronUp, ChevronDown, ArrowUpDown, Wheat,
    FileText, Save, AlertTriangle, Clock, Boxes, Database, XCircle, Sparkles, Ban, Check,
    SprayCan, Sprout, Leaf, Droplets, FlaskConical, Bug, Hammer, Fuel, Truck, Archive, Layers, Tags, ShoppingCart,
    CircleDollarSign, SlidersHorizontal
} from 'lucide-react';
import { formatNumber, isNearExpiry, isExpired, normalizeUOM, cn, removeAccents } from '../../lib/utils';
import { m, AnimatePresence } from 'framer-motion';
import ProductEditModal from '../../components/modals/ProductEditModal';
import Toast from '../../components/widgets/Toast';
import ConfirmModal from '../../components/modals/ConfirmModal';
import LoadingOverlay from '../../components/layout/LoadingOverlay';
import QuickEditModal from '../../components/modals/QuickEditModal';
import CategoryIcon from '../../components/widgets/CategoryIcon';
import ActiveIngredientInput from '../../components/forms/ActiveIngredientInput';
import ActiveIngredientTooltip from '../../components/widgets/ActiveIngredientTooltipContent';
import UnitSelect from '../../components/forms/UnitSelect';
import BrandSelect from '../../components/forms/BrandSelect';
import MasterDataHub from '../../components/MasterDataHub/MasterDataHub';
import { downloadProductTemplate, exportProductList, importProductsFromExcel } from '../../utils/excelImportExport';
import { useQueryClient } from '@tanstack/react-query';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const AVAILABLE_QUICK_FIELDS = [
    { id: 'active_ingredient', label: 'Hoạt chất', shortLabel: 'Hoạt chất', icon: FlaskConical, colWidth: 'min-w-[280px] w-[320px]' },
    { id: 'brand', label: 'Hãng sản xuất', shortLabel: 'Hãng SX', icon: Tags, colWidth: 'min-w-[170px] w-[190px]' },
    { id: 'unit', label: 'ĐVT cơ bản', shortLabel: 'ĐVT', icon: Layers, colWidth: 'min-w-[120px] w-[130px]' },
    { id: 'category_id', label: 'Phân loại', shortLabel: 'Phân loại', icon: Sprout, colWidth: 'min-w-[180px] w-[200px]' },
    { id: 'sale_price', label: 'Giá bán lẻ', shortLabel: 'Giá bán', icon: CircleDollarSign, colWidth: 'min-w-[150px] w-[160px]' },
    { id: 'cost_price', label: 'Giá vốn', shortLabel: 'Giá vốn', icon: CircleDollarSign, colWidth: 'min-w-[150px] w-[160px]' },
    { id: 'secondary_unit', label: 'ĐVT phụ & Quy đổi', shortLabel: 'ĐVT phụ & Tỷ lệ', icon: Boxes, colWidth: 'min-w-[220px] w-[240px]' },
    { id: 'expiry_date', label: 'Hạn sử dụng', shortLabel: 'Hạn dùng', icon: Clock, colWidth: 'min-w-[150px] w-[160px]' },
    { id: 'min_stock', label: 'Cảnh báo tồn', shortLabel: 'Tồn tối thiểu', icon: AlertTriangle, colWidth: 'min-w-[120px] w-[130px]' },
    { id: 'code', label: 'Mã SKU / Vạch', shortLabel: 'Mã SKU', icon: Database, colWidth: 'min-w-[140px] w-[150px]' },
];

const ThemeCheckbox = ({ checked, indeterminate, onChange, title, className }) => (
    <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        title={title}
        onClick={(e) => {
            e.stopPropagation();
            onChange?.(e);
        }}
        className={cn(
            "w-4.5 h-4.5 rounded-[6px] border-2 flex items-center justify-center transition-all duration-200 cursor-pointer select-none outline-none shrink-0",
            checked
                ? "bg-primary border-primary text-white shadow-sm shadow-primary/30 scale-105"
                : indeterminate
                    ? "bg-primary/15 border-primary text-primary"
                    : "bg-white dark:bg-slate-800 border-[var(--border-color)] hover:border-primary hover:scale-105 shadow-2xs",
            className
        )}
    >
        {checked && <Check size={12} strokeWidth={3.5} className="text-white" />}
        {!checked && indeterminate && <span className="w-2 h-0.5 bg-primary rounded-full" />}
    </button>
);
const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.05,
            delayChildren: 0.1,
            ease: [0.22, 1, 0.36, 1]
        }
    }
};

const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.4
        }
    }
};

const StatsCard = ({ icon: Icon, title, value, colorClass, delay }) => (
    <m.div
        variants={itemVariants}
        initial="hidden"
        animate="visible"
        transition={{ delay }}
        whileHover={{ y: -4, scale: 1.01 }}
        className="flex-1 min-w-[240px] relative overflow-hidden p-6 rounded-2xl border border-border pos-card bg-transparent shadow-none group transition-all duration-300"
    >
        <div className={`absolute top-0 right-0 w-24 h-24 ${colorClass.bg} opacity-5 rounded-bl-full -mr-8 -mt-8`} />
        <div className="flex items-center justify-between">
            <div className="p-3.5 rounded-xl bg-primary/10 text-primary">
                <Icon size={22} />
            </div>
            <div className="text-right">
                <p className="text-[9px] font-black text-muted uppercase tracking-[0.15em]">{title}</p>
                <h3 className="text-2xl font-black text-foreground tracking-tight mt-1">
                    {formatNumber(value)} <span className="text-[10px] font-black text-muted uppercase">đơn vị</span>
                </h3>
            </div>
        </div>
    </m.div>
);


const COMMON_UNITS = ['Thùng', 'Két', 'Bao', 'Can', 'Ký', 'Lốc', 'Hộp', 'Gói', 'Xô', 'Chai', 'Bịch'];

const SecondaryStockCell = ({ product, onUpdate, onToast }) => {
    const queryClient = useQueryClient();
    const [isEditing, setIsEditing] = useState(false);
    const [isSettingUp, setIsSettingUp] = useState(false);
    const [loading, setLoading] = useState(false);
    const containerRef = useRef(null);
    const [coords, setCoords] = useState({ top: 0, left: 0 });

    const [editVal, setEditVal] = useState(0);
    const [newUnit, setNewUnit] = useState(product.secondary_unit || 'Thùng');
    const [newMultiplier, setNewMultiplier] = useState(product.multiplier || 1);

    const secondaryQty = product.multiplier > 0 ? (product.stock / product.multiplier) : 0;

    const updateCoords = () => {
        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            setCoords({
                top: rect.top + window.scrollY,
                left: rect.left + window.scrollX,
                width: rect.width,
                height: rect.height,
                bottom: rect.bottom + window.scrollY
            });
        }
    };

    const handleOpenEdit = (e) => {
        e.stopPropagation();
        updateCoords();
        setEditVal(Math.round(secondaryQty * 100) / 100);
        setIsEditing(true);
    };

    const handleOpenSetup = (e) => {
        e.stopPropagation();
        updateCoords();
        setIsSettingUp(true);
    };

    const handleQuickStockUpdate = async () => {
        if (loading) return;
        setLoading(true);
        try {
            const newStock = Math.round(editVal * product.multiplier);
            await axios.put(`/api/products/${product.id}`, { ...product, stock: newStock });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            onUpdate();
            setIsEditing(false);
            onToast({ message: "Đã cập nhật tồn kho!", type: "success" });
        } catch (err) {
            onToast({ message: "Lỗi cập nhật", type: "error" });
        } finally { setLoading(false); }
    };

    const handleSetupConversion = async () => {
        if (loading) return;
        if (!newUnit || newMultiplier <= 0) {
            onToast({ message: "Vui lòng nhập đủ thông tin", type: "warning" });
            return;
        }
        setLoading(true);
        try {
            await axios.put(`/api/products/${product.id}`, { ...product, secondary_unit: newUnit, multiplier: newMultiplier });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            onUpdate();
            setIsSettingUp(false);
            onToast({ message: "Đã thiết lập quy đổi!", type: "success" });
        } catch (err) {
            onToast({ message: "Lỗi thiết lập", type: "error" });
        } finally { setLoading(false); }
    };

    const renderPopups = () => {
        if (isSettingUp) {
            return createPortal(
                <div className="absolute z-[9999]" style={{ top: coords.top, left: coords.left }}>
                    <m.div
                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="absolute right-0 top-0 mt-2 p-4 bg-white dark:bg-slate-900 rounded-[28px] border-2 border-[#d4a574] shadow-2xl flex flex-col gap-3 min-w-[280px]"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center px-1">
                            <span className="text-[10px] font-black uppercase text-[#8b6f47]">Thiết lập quy đổi</span>
                            <button onClick={() => setIsSettingUp(false)}><X size={16} /></button>
                        </div>
                        <CustomSelect
                            className="w-full border border-border rounded-xl"
                            value={newUnit}
                            onChange={e => setNewUnit(e.target.value)}
                            options={[
                                ...COMMON_UNITS.map(u => ({ value: u, label: u })),
                                { value: "Khác", label: "Khác..." }
                            ]}
                        />
                        {newUnit === 'Khác' && (
                            <input autoFocus className="w-full px-3 py-2 border-2 rounded-xl text-xs" placeholder="Nhập đơn vị..." onChange={e => setNewUnit(e.target.value)} />
                        )}
                        <div className="relative">
                            <input type="number" className="w-full pl-3 pr-10 py-2 border-2 rounded-xl text-xs font-bold" value={newMultiplier} onChange={e => setNewMultiplier(parseFloat(e.target.value) || 1)} />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-[#4a7c59]">{normalizeUOM(product.unit)}</span>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={handleSetupConversion} className="flex-1 bg-[#4a7c59] text-white text-[10px] font-black py-2 rounded-lg">XÁC NHẬN</button>
                            <button onClick={() => setIsSettingUp(false)} className="px-3 bg-transparent text-gray-400 text-[10px] font-black rounded-lg">HỦY</button>
                        </div>
                    </m.div>
                </div>,
                document.body
            );
        }

        if (isEditing) {
            const isNearBottom = coords.top > window.innerHeight * 0.7;
            return createPortal(
                <div className="absolute z-[9999]" style={{ top: coords.top, left: coords.left }}>
                    <m.div
                        initial={{ opacity: 0, scale: 0.9, x: 10 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        className={cn(
                            "absolute flex items-center gap-2 right-0",
                            isNearBottom ? "bottom-0" : "top-0"
                        )}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="relative">
                            <input
                                autoFocus
                                type="number"
                                step="0.01"
                                className="w-24 px-4 py-2 bg-transparent border-3 border-[#4a7c59] rounded-2xl text-center font-black text-base shadow-xl outline-none"
                                value={editVal}
                                onChange={e => setEditVal(parseFloat(e.target.value) || 0)}
                                onKeyDown={e => e.key === 'Enter' && handleQuickStockUpdate()}
                            />
                            <div className="absolute -top-3 left-3 px-2 py-0.5 bg-[#4a7c59] text-white text-[8px] font-black rounded-lg shadow-sm">
                                {normalizeUOM(product.secondary_unit)}
                            </div>
                        </div>
                        <div className="flex flex-col gap-1">
                            <button onClick={handleQuickStockUpdate} className="p-1.5 bg-emerald-600 text-white rounded-lg shadow-md"><Save size={16} /></button>
                            <button onClick={() => setIsEditing(false)} className="p-1.5 bg-transparent text-gray-400 rounded-lg"><X size={16} /></button>
                        </div>
                    </m.div>
                </div>,
                document.body
            );
        }
        return null;
    };

    return (
        <div ref={containerRef} className="flex justify-end min-h-[40px] items-center">
            {product.secondary_unit ? (
                <div
                    onClick={handleOpenEdit}
                    className="group flex flex-col items-end px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-500/20 rounded-xl cursor-pointer hover:border-emerald-500 hover:shadow-md transition-all"
                >
                    <div className="flex items-baseline gap-1">
                        <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">{formatNumber(secondaryQty)}</span>
                        <span className="text-[9px] font-black text-gray-400 uppercase">{normalizeUOM(product.secondary_unit)}</span>
                    </div>
                </div>
            ) : (
                <button
                    onClick={handleOpenSetup}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#d4a574]/10 hover:bg-primary/20 text-[#8b6f47] border border-dashed border-[#d4a574]/50 rounded-xl transition-all"
                >
                    <Plus size={12} strokeWidth={3} className="text-[#d4a574]" />
                    <span className="text-[10px] font-black uppercase tracking-tight">Quy đổi</span>
                </button>
            )}
            {renderPopups()}
        </div>
    );
};


export default function ProductManager() {
    const queryClient = useQueryClient();
    const [searchParams] = useSearchParams();
    const location = useLocation();

    const getAbsoluteUrl = (path) => {
        const savedIp = localStorage.getItem('server_ip');
        const baseUrl = axios.defaults.baseURL;
        return `${baseUrl}${path}`;
    };
    const [products, setProducts] = useState([]);
    const [summary, setSummary] = useState({
        total_products: 0,
        out_of_stock: 0,
        low_stock: 0,
        near_expiry: 0
    });
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);

    // Search states
    const [searchTerm, setSearchTerm] = useState(() => location.state?.search || '');
    const [searchQuery, setSearchQuery] = useState(() => location.state?.search || '');

    useEffect(() => {
        if (location.state?.search) {
            setSearchTerm(location.state.search);
            setSearchQuery(location.state.search);
        }
    }, [location.state]);

    const [selectedIds, setSelectedIds] = useState([]);

    // UI State Persistence
    const getInitialState = (key, defaultValue) => {
        const saved = localStorage.getItem(`pm_state_${key}`);
        if (saved) return saved;
        return defaultValue;
    };

    const [page, setPage] = useState(() => parseInt(getInitialState('page', '1')));
    const [limit, setLimit] = useState(() => parseInt(getInitialState('limit', '20')));
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [loading, setLoading] = useState(false);
    const [filterType, setFilterType] = useState(() => {
        const urlFilter = searchParams.get('filter');
        if (urlFilter) return urlFilter;
        return getInitialState('filter', 'all');
    });
    const [sortBy, setSortBy] = useState(() => getInitialState('sort_by', 'name'));
    const [sortOrder, setSortOrder] = useState(() => getInitialState('sort_order', 'asc'));

    const [brands, setBrands] = useState([]);
    const [categories, setCategories] = useState([]);
    const [selectedBrand, setSelectedBrand] = useState(() => getInitialState('brand', ''));
    const [selectedCategory, setSelectedCategory] = useState(() => getInitialState('category', ''));
    const [toast, setToast] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const [isQuickEditOpen, setIsQuickEditOpen] = useState(false);
    const [allProductsForEdit, setAllProductsForEdit] = useState([]);

    // View mode: 'table' (standard catalog) | 'ingredient' (chế độ nhập / sửa nhanh)
    const [viewMode, setViewMode] = useState(() => getInitialState('view_mode', 'table'));
    const [selectedQuickFields, setSelectedQuickFields] = useState(() => {
        try {
            const saved = localStorage.getItem('pm_state_selected_quick_fields');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (e) { }
        return ['active_ingredient', 'brand', 'unit', 'category_id'];
    });
    const [quickFilter, setQuickFilter] = useState('all'); // 'all' | 'empty_ingredient' | 'empty_brand' | 'empty_category' | 'empty_price'
    const [savingStates, setSavingStates] = useState({}); // { [id]: 'saving' | 'saved' | 'error' }
    const [activeRowId, setActiveRowId] = useState(null);
    const debounceTimers = useRef({});
    const pendingUpdatesRef = useRef({});

    const toggleQuickField = (fieldId) => {
        setSelectedQuickFields(prev => {
            let next;
            if (prev.includes(fieldId)) {
                if (prev.length === 1) return prev; // Giữ lại ít nhất 1 cột
                next = prev.filter(id => id !== fieldId);
            } else {
                next = [...prev, fieldId];
            }
            localStorage.setItem('pm_state_selected_quick_fields', JSON.stringify(next));
            return next;
        });
    };

    const setQuickPreset = (fields) => {
        setSelectedQuickFields(fields);
        localStorage.setItem('pm_state_selected_quick_fields', JSON.stringify(fields));
    };

    // Save UI state whenever it changes
    useEffect(() => {
        localStorage.setItem('pm_state_page', page.toString());
        localStorage.setItem('pm_state_limit', limit.toString());
        localStorage.setItem('pm_state_filter', filterType);
        localStorage.setItem('pm_state_brand', selectedBrand);
        localStorage.setItem('pm_state_category', selectedCategory);
        localStorage.setItem('pm_state_sort_by', sortBy);
        localStorage.setItem('pm_state_sort_order', sortOrder);
        localStorage.setItem('pm_state_view_mode', viewMode);
    }, [page, limit, filterType, selectedBrand, sortBy, sortOrder, viewMode]);

    // Clean up debounce timers
    useEffect(() => {
        return () => {
            Object.values(debounceTimers.current).forEach(t => clearTimeout(t));
        };
    }, []);

    const fetchAllProductsForIngredients = async () => {
        if (allProductsForEdit.length > 0) return;
        try {
            const res = await axios.get('/api/products', { params: { include_inactive: true } });
            const list = Array.isArray(res.data) ? res.data : res.data.items || [];
            setAllProductsForEdit(list);
        } catch (err) {
            console.error("Error fetching all products for ingredients", err);
        }
    };

    // Auto-fetch all products if user starts in quick edit or master data mode
    useEffect(() => {
        if (viewMode === 'ingredient' || viewMode === 'master_data') {
            fetchAllProductsForIngredients();
        }
    }, [viewMode]);

    const handleFieldChange = (product, fieldName, value) => {
        // Cập nhật giao diện lập tức mượt mà không bị giật lag
        setProducts(prev => prev.map(p => {
            if (p.id === product.id) {
                return { ...p, [fieldName]: value };
            }
            return p;
        }));
        setAllProductsForEdit(prev => prev.map(p => {
            if (p.id === product.id) {
                return { ...p, [fieldName]: value };
            }
            return p;
        }));
        setSavingStates(prev => ({ ...prev, [product.id]: 'saving' }));

        // Tích lũy thay đổi để tránh ghi đè dữ liệu nếu người dùng sửa nhiều ô liên tiếp
        if (!pendingUpdatesRef.current[product.id]) {
            pendingUpdatesRef.current[product.id] = { ...product };
        }
        pendingUpdatesRef.current[product.id][fieldName] = value;

        if (debounceTimers.current[product.id]) {
            clearTimeout(debounceTimers.current[product.id]);
        }

        debounceTimers.current[product.id] = setTimeout(async () => {
            const latest = pendingUpdatesRef.current[product.id] || { ...product, [fieldName]: value };
            delete pendingUpdatesRef.current[product.id];
            try {
                const payload = {
                    ...latest,
                    cost_price: Number(latest.cost_price) || 0,
                    sale_price: Number(latest.sale_price) || 0,
                    stock: Number(latest.stock) || 0,
                    multiplier: Number(latest.multiplier) || 1,
                    min_stock: Number(latest.min_stock) || 0,
                    category_id: latest.category_id ? Number(latest.category_id) : null,
                };
                await axios.put(`/api/products/${product.id}`, payload);
                setSavingStates(prev => ({ ...prev, [product.id]: 'saved' }));
                queryClient.invalidateQueries({ queryKey: ['products'] });
                setTimeout(() => {
                    setSavingStates(prev => {
                        const copy = { ...prev };
                        delete copy[product.id];
                        return copy;
                    });
                }, 2000);
            } catch (err) {
                console.error("Lỗi cập nhật sản phẩm:", err);
                setSavingStates(prev => ({ ...prev, [product.id]: 'error' }));
                setToast({ message: `Lỗi lưu thông tin cho ${product.name}`, type: 'error' });
            }
        }, 350);
    };

    const sourceForCounts = React.useMemo(() => {
        return allProductsForEdit.length > 0 ? allProductsForEdit : products;
    }, [allProductsForEdit, products]);

    const displayedProducts = React.useMemo(() => {
        if (viewMode !== 'ingredient') return products;
        if (filterType === 'active') {
            return products.filter(p => p.is_active !== false);
        }
        if (filterType === 'inactive') {
            return products.filter(p => p.is_active === false);
        }
        if (filterType === 'empty_ingredient') {
            return products.filter(p => !p.active_ingredient || !p.active_ingredient.trim());
        }
        if (filterType === 'empty_brand') {
            return products.filter(p => !p.brand || !p.brand.trim());
        }
        if (filterType === 'empty_category') {
            return products.filter(p => !p.category_id);
        }
        if (filterType === 'empty_price') {
            return products.filter(p => !p.sale_price || Number(p.sale_price) <= 0);
        }
        return products;
    }, [products, viewMode, filterType]);

    const fileInputRef = React.useRef(null);

    useEffect(() => {
        fetchProducts();
        fetchSummary();
    }, [page, limit, searchQuery, filterType, sortBy, sortOrder, selectedBrand, selectedCategory]);

    useEffect(() => {
        setSelectedIds([]);
    }, [searchQuery, filterType, selectedBrand, selectedCategory]);

    const fetchSummary = async () => {
        try {
            const resp = await axios.get('/api/products/summary');
            setSummary(resp.data);
        } catch (err) { console.error(err); }
    };

    useEffect(() => {
        const filter = searchParams.get('filter');
        if (filter) {
            setFilterType(filter);
            if (filter === 'expired' || filter === 'near_expiry') setSortBy('expiry_date');
            else if (filter === 'out_of_stock' || filter === 'warning') setSortBy('stock');
            else if (filter === 'loss') setSortBy('sale_price');
            setSortOrder('asc');
        }
    }, [searchParams]);

    useEffect(() => {
        fetchBrands();
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        try {
            const res = await axios.get('/api/categories');
            setCategories(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchBrands = async () => {
        try {
            const res = await axios.get('/api/products/brands');
            setBrands(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/products', {
                params: {
                    page,
                    limit,
                    search: searchQuery,
                    filterType: filterType,
                    sort_by: sortBy,
                    sort_order: sortOrder,
                    brand: selectedBrand,
                    category_id: selectedCategory,
                    include_inactive: true
                }
            });
            if (res.data.items) {
                setProducts(res.data.items);
                setTotalPages(res.data.pages);
                setTotalItems(res.data.total);
            } else {
                setProducts(res.data);
                setTotalPages(1);
                setTotalItems(res.data.length);
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const handleSort = (field) => {
        if (sortBy === field) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(field);
            setSortOrder('desc');
        }
        setPage(1);
    };

    const SortIcon = ({ field }) => {
        if (sortBy !== field) return <ArrowUpDown size={14} className="ml-1 opacity-20" />;
        return sortOrder === 'asc' ? <ChevronUp size={14} className="ml-1 text-[#4a7c59]" /> : <ChevronDown size={14} className="ml-1 text-[#4a7c59]" />;
    };

    const handleSearchTrigger = () => {
        setSearchQuery(searchTerm);
        setPage(1);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            handleSearchTrigger();
        }
    };

    const handleDelete = (id) => {
        setConfirm({
            title: "Xác nhận xóa",
            message: "Bạn có chắc chắn muốn xóa sản phẩm này? Thao tác này không thể hoàn tác.",
            onConfirm: async () => {
                try {
                    await axios.delete(`/api/products/${id}`);
                    queryClient.invalidateQueries({ queryKey: ['products'] });
                    fetchProducts();
                    setToast({ message: "Đã xóa sản phẩm thành công!", type: "success" });
                } catch (err) { setToast({ message: err.response?.data?.error || "Lỗi khi xóa", type: "error" }); }
                setConfirm(null);
            },
            type: "danger"
        });
    };

    const handleBulkDelete = () => {
        setConfirm({
            title: "Xóa hàng loạt",
            message: `Bạn có chắc chắn muốn xóa ${selectedIds.length} sản phẩm đã chọn?`,
            onConfirm: async () => {
                try {
                    const res = await axios.post('/api/products/bulk-delete', { ids: selectedIds });
                    setToast({ message: res.data.message, type: "success" });
                    queryClient.invalidateQueries({ queryKey: ['products'] });
                    setSelectedIds([]);
                    fetchProducts();
                } catch (err) {
                    setToast({ message: err.response?.data?.error || "Lỗi khi xóa hàng loạt", type: "error" });
                }
                setConfirm(null);
            },
            type: "danger"
        });
    };

    const toggleSelect = (id) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    };

    const isCurrentPageAllSelected = products.length > 0 && products.every(p => selectedIds.includes(p.id));

    const toggleSelectAll = () => {
        if (isCurrentPageAllSelected) {
            const currentPageIds = new Set(products.map(p => p.id));
            setSelectedIds(prev => prev.filter(id => !currentPageIds.has(id)));
        } else {
            const currentPageIds = products.map(p => p.id);
            setSelectedIds(prev => Array.from(new Set([...prev, ...currentPageIds])));
        }
    };

    const handleBulkUpdate = async (bulkData) => {
        try {
            const res = await axios.post('/api/products/bulk-update', bulkData);
            setToast({ message: res.data.message, type: "success" });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            fetchProducts();
            fetchSummary();
            setIsQuickEditOpen(false);
            setSelectedIds([]);
        } catch (err) {
            setToast({ message: err.response?.data?.error || "Lỗi cập nhật hàng loạt", type: "error" });
        }
    };

    const openQuickEdit = async () => {
        // Fetch ALL products for the dropdown in modal
        try {
            setLoading(true);
            const res = await axios.get('/api/products');
            setAllProductsForEdit(Array.isArray(res.data) ? res.data : res.data.items || []);
            setIsQuickEditOpen(true);
        } catch (err) {
            setToast({ message: "Không thể tải danh sách sản phẩm", type: "error" });
        } finally {
            setLoading(false);
        }
    };

    const openEdit = (prod) => {
        setEditingProduct(prod);
        setIsModalOpen(true);
    }

    const openAdd = () => {
        setEditingProduct(null);
        setIsModalOpen(true);
    }

    const handleImport = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setLoading(true);
        try {
            const res = await importProductsFromExcel(file);
            setToast({ message: res.message, type: "success" });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            fetchProducts();
            fetchSummary();
        } catch (err) {
            console.error("Lỗi khi nhập file Excel:", err);
            setToast({ message: err.message || "Lỗi khi nhập file", type: "error" });
        } finally {
            setLoading(false);
            e.target.value = '';
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            await downloadProductTemplate();
            setToast({ message: "Đã tải file mẫu nhập kho thành công!", type: "success" });
        } catch (err) {
            console.error("Template Download Error:", err);
            setToast({ message: "Không thể tải file mẫu", type: "error" });
        }
    };

    const handleExportList = async () => {
        setLoading(true);
        try {
            await exportProductList(categories);
            setToast({ message: "Đã xuất danh sách sản phẩm thành công!", type: "success" });
        } catch (err) {
            console.error("Export List Error:", err);
            setToast({ message: "Không thể xuất danh sách sản phẩm", type: "error" });
        } finally {
            setLoading(false);
        }
    };

    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });

    return (
        <m.div
            initial="hidden"
            animate="visible"
            variants={containerVariants}
            className="pt-2 px-3 md:px-6 pb-20 w-full max-w-[1800px] mx-auto transition-colors"
        >
            <div className="flex-1 flex flex-col gap-4 overflow-hidden">
                {/* Clean Command Header */}
                <m.div variants={itemVariants} className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 pt-1">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                            <Package size={24} strokeWidth={2.3} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap">
                                <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight">
                                    Danh Mục Sản Phẩm
                                </h1>
                                <span className="px-2.5 py-0.5 bg-primary/12 text-primary text-[10px] font-extrabold uppercase rounded-full tracking-wider tabular-nums">
                                    {(summary.total_products || 0).toLocaleString('vi-VN')} mặt hàng
                                </span>
                            </div>
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                Quản lý danh mục hàng hóa, giá bán, tồn kho, hoạt chất & hạn sử dụng
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-end">
                        <AnimatePresence>
                            {selectedIds.length > 0 && (
                                <div className="flex gap-1.5 items-center">
                                    <m.button
                                        key="clear-select"
                                        type="button"
                                        initial={{ opacity: 0, scale: 0.92 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.92 }}
                                        onClick={() => setSelectedIds([])}
                                        style={isGlassTheme ? cardGlassStyle : undefined}
                                        className={cn(
                                            "px-3 py-2 rounded-2xl border flex items-center gap-1.5 transition-all font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer text-slate-600 dark:text-slate-300",
                                            !isGlassTheme && "bg-white/80 dark:bg-white/[0.06] border-black/[0.08] dark:border-white/[0.1]"
                                        )}
                                        title="Bỏ chọn tất cả các trang"
                                    >
                                        <X size={13} /> Bỏ chọn ({selectedIds.length})
                                    </m.button>
                                    <m.button
                                        key="bulk-delete"
                                        type="button"
                                        initial={{ opacity: 0, scale: 0.92 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.92 }}
                                        onClick={handleBulkDelete}
                                        className="bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 rounded-2xl flex items-center gap-1.5 transition-all shadow-sm font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer active:scale-95"
                                    >
                                        <Trash2 size={14} strokeWidth={2.4} /> Xóa ({selectedIds.length})
                                    </m.button>
                                    <m.button
                                        key="bulk-edit"
                                        type="button"
                                        initial={{ opacity: 0, scale: 0.92 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.92 }}
                                        onClick={openQuickEdit}
                                        className="bg-primary hover:opacity-95 text-white px-3.5 py-2 rounded-2xl flex items-center gap-1.5 transition-all shadow-sm font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer active:scale-95"
                                    >
                                        <Sparkles size={14} strokeWidth={2.4} /> Sửa nhanh ({selectedIds.length})
                                    </m.button>
                                </div>
                            )}
                        </AnimatePresence>

                        {/* 3 CHẾ ĐỘ: SẢN PHẨM | SỬA NHANH | DANH MỤC */}
                        <div
                            style={isGlassTheme ? cardGlassStyle : undefined}
                            className={cn(
                                "inline-flex items-center p-1 rounded-2xl border",
                                !isGlassTheme && "bg-black/[0.04] dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer",
                                    viewMode === 'table'
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-600 dark:text-slate-400 hover:text-primary"
                                )}
                            >
                                <Package size={13} />
                                <span>Sản Phẩm</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setViewMode('ingredient');
                                    fetchAllProductsForIngredients();
                                }}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer",
                                    viewMode === 'ingredient'
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-600 dark:text-slate-400 hover:text-primary"
                                )}
                            >
                                <SlidersHorizontal size={13} />
                                <span>Sửa Nhanh</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setViewMode('master_data');
                                    fetchAllProductsForIngredients();
                                }}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer",
                                    viewMode === 'master_data'
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-600 dark:text-slate-400 hover:text-primary"
                                )}
                            >
                                <Layers size={13} />
                                <span>Danh Mục</span>
                            </button>
                        </div>

                        {/* Excel Group */}
                        <div
                            style={isGlassTheme ? cardGlassStyle : undefined}
                            className={cn(
                                "inline-flex items-center p-1 rounded-2xl border",
                                !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                            )}
                        >
                            <button
                                type="button"
                                onClick={handleDownloadTemplate}
                                className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 rounded-xl flex items-center gap-1.5 transition-colors font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer"
                            >
                                <FileDown size={14} /> Mẫu
                            </button>
                            <button
                                type="button"
                                onClick={handleExportList}
                                className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 rounded-xl flex items-center gap-1.5 transition-colors font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer"
                            >
                                <FileText size={14} /> Xuất DS
                            </button>
                        </div>

                        <label
                            style={isGlassTheme ? cardGlassStyle : undefined}
                            className={cn(
                                "px-3.5 py-2 rounded-2xl border flex items-center gap-1.5 transition-all font-extrabold uppercase text-[11px] tracking-wider cursor-pointer text-slate-700 dark:text-slate-200 hover:text-primary active:scale-95",
                                !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                            )}
                        >
                            <Upload size={14} strokeWidth={2.4} className="text-primary" /> Nhập Kho
                            <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls" onChange={handleImport} />
                        </label>

                        <button
                            type="button"
                            onClick={openAdd}
                            className="bg-primary hover:opacity-95 text-white px-4 py-2 rounded-2xl flex items-center gap-1.5 transition-all shadow-sm font-extrabold uppercase text-[11px] tracking-wider cursor-pointer active:scale-95"
                        >
                            <Plus size={15} strokeWidth={2.8} /> Thêm Mới
                        </button>
                    </div>
                </m.div>

                {/* Unified 4-Column Executive KPI Strip (Clickable Quick Filters) */}
                <m.div
                    variants={itemVariants}
                    style={isGlassTheme ? cardGlassStyle : undefined}
                    className={cn(
                        "grid grid-cols-2 lg:grid-cols-4 rounded-[24px] border overflow-hidden lg:divide-x divide-black/[0.06] dark:divide-white/[0.08] shadow-[0_8px_30px_-14px_rgba(0,0,0,0.08)]",
                        !isGlassTheme && "bg-white/85 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                    )}
                >
                    {[
                        { id: 'all', label: 'Tất cả hàng hóa', value: summary.total_products, icon: Package, iconCls: 'bg-primary/12 text-primary', valCls: 'text-slate-900 dark:text-white', activeBg: 'bg-primary/[0.06]' },
                        { id: 'out_of_stock', label: 'Đã hết hàng', value: summary.out_of_stock, icon: AlertTriangle, iconCls: 'bg-rose-500/12 text-rose-600 dark:text-rose-400', valCls: 'text-rose-600 dark:text-rose-400', activeBg: 'bg-rose-500/[0.08]' },
                        { id: 'warning', label: 'Sắp hết hàng', value: summary.low_stock, icon: Boxes, iconCls: 'bg-amber-500/12 text-amber-600 dark:text-amber-400', valCls: 'text-amber-600 dark:text-amber-400', activeBg: 'bg-amber-500/[0.08]' },
                        { id: 'near_expiry', label: 'Sắp hết hạn', value: summary.near_expiry, icon: Clock, iconCls: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400', valCls: 'text-indigo-600 dark:text-indigo-400', activeBg: 'bg-indigo-500/[0.08]' },
                    ].map((kpi, idx) => {
                        const Icon = kpi.icon;
                        const isActive = filterType === kpi.id && viewMode === 'table';
                        return (
                            <button
                                key={kpi.id}
                                type="button"
                                onClick={() => {
                                    setViewMode('table');
                                    setFilterType(kpi.id);
                                    setPage(1);
                                }}
                                className={cn(
                                    "p-4 md:px-5 flex items-center gap-3 text-left transition-colors cursor-pointer",
                                    idx >= 2 && "border-t lg:border-t-0 border-black/[0.06] dark:border-white/[0.08]",
                                    isActive ? kpi.activeBg : "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                                )}
                                title={`Lọc theo: ${kpi.label}`}
                            >
                                <div className={cn("w-10 h-10 rounded-2xl flex items-center justify-center shrink-0", kpi.iconCls)}>
                                    <Icon size={19} strokeWidth={2.3} />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <p className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                                            {kpi.label}
                                        </p>
                                        {isActive && kpi.id !== 'all' && (
                                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-primary text-white uppercase">
                                                Đang lọc
                                            </span>
                                        )}
                                    </div>
                                    <p className={cn("text-xl md:text-2xl font-black tabular-nums leading-tight mt-0.5", kpi.valCls)}>
                                        {(kpi.value || 0).toLocaleString('vi-VN')}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </m.div>

                <m.div
                    variants={itemVariants}
                    style={viewMode !== 'master_data' && isGlassTheme ? cardGlassStyle : undefined}
                    className={cn(
                        "relative overflow-hidden",
                        viewMode === 'master_data'
                            ? "bg-transparent border-none shadow-none"
                            : cn(
                                "rounded-[24px] border shadow-[0_12px_36px_-16px_rgba(0,0,0,0.1)]",
                                !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                            )
                    )}
                >
                    {/* Integrated Search & Filter Toolbar inside the Glass Table Card */}
                    {(viewMode === 'table' || viewMode === 'ingredient') && (
                        <div className="px-4 md:px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between">
                            <div className="flex items-center gap-2 flex-1 max-w-xl">
                                <div className="relative flex-1 group">
                                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                                    <input
                                        type="text"
                                        placeholder="Tìm theo tên, mã sản phẩm hoặc hoạt chất..."
                                        value={searchTerm}
                                        onChange={e => setSearchTerm(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleSearchTrigger()}
                                        className="w-full pl-10 pr-8 py-2 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] focus:border-primary/50 focus:bg-white dark:focus:bg-white/[0.08] rounded-xl text-sm font-semibold outline-none text-slate-900 dark:text-white transition-all placeholder:text-slate-400"
                                    />
                                    {(searchTerm || searchQuery) && (
                                        <button
                                            type="button"
                                            onClick={() => { setSearchTerm(''); setSearchQuery(''); setPage(1); }}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.1] text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                            title="Xóa tìm kiếm"
                                        >
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSearchTrigger}
                                    className="bg-primary hover:opacity-95 text-white px-4 py-2 rounded-xl font-extrabold uppercase text-[11px] tracking-wider transition-all shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
                                >
                                    <Search size={13} strokeWidth={2.6} /> Tìm
                                </button>
                            </div>

                            <div className="flex flex-wrap gap-2 items-center justify-between sm:justify-end">
                                <div className="min-w-[148px]">
                                    <CustomSelect
                                        className="w-full border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-1 py-0.5 text-xs"
                                        value={filterType}
                                        onChange={e => { setFilterType(e.target.value); setPage(1); }}
                                        options={[
                                            { value: 'all', label: 'Tất cả trạng thái' },
                                            { value: 'active', label: 'Đang bán' },
                                            { value: 'inactive', label: 'Ngừng theo dõi' },
                                            { value: 'safe', label: 'Sẵn sàng' },
                                            { value: 'warning', label: 'Cần nhập' },
                                            { value: 'out_of_stock', label: 'Hết hàng' },
                                            { value: 'expired', label: 'Hết hạn' },
                                            { value: 'near_expiry', label: 'Sắp hết hạn' },
                                            { value: 'empty_ingredient', label: 'Chưa có hoạt chất' },
                                            { value: 'empty_brand', label: 'Chưa có hãng' },
                                            { value: 'empty_category', label: 'Chưa phân loại' },
                                            { value: 'empty_price', label: 'Chưa có giá' },
                                            { value: 'loss', label: 'Bán lỗ' },
                                            { value: 'unused', label: 'Chưa bán' }
                                        ]}
                                    />
                                </div>
                                <div className="min-w-[140px]">
                                    <CustomSelect
                                        className="w-full border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-1 py-0.5 text-xs"
                                        value={selectedBrand}
                                        onChange={e => { setSelectedBrand(e.target.value); setPage(1); }}
                                        options={[
                                            { value: "", label: "Tất cả hãng" },
                                            ...brands.map(b => ({ value: b, label: b }))
                                        ]}
                                    />
                                </div>
                                <div className="min-w-[140px]">
                                    <CustomSelect
                                        className="w-full border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-1 py-0.5 text-xs"
                                        value={selectedCategory}
                                        onChange={e => { setSelectedCategory(e.target.value); setPage(1); }}
                                        options={[
                                            { value: "", label: "Tất cả loại" },
                                            ...categories.map(c => ({ value: String(c.id), label: c.name }))
                                        ]}
                                    />
                                </div>
                                <div className="min-w-[98px]">
                                    <CustomSelect
                                        className="w-full border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-1 py-0.5 text-xs"
                                        value={limit}
                                        onChange={e => { setLimit(parseInt(e.target.value)); setPage(1); }}
                                        options={[
                                            { value: 10, label: "10 dòng" },
                                            { value: 20, label: "20 dòng" },
                                            { value: 50, label: "50 dòng" },
                                            { value: 100, label: "100 dòng" },
                                            { value: 200, label: "200 dòng" },
                                            { value: 500, label: "500 dòng" },
                                            { value: 10000, label: "Tất cả" },
                                        ]}
                                    />
                                </div>
                            </div>
                        </div>
                    )}
                    <AnimatePresence mode="wait">
                        <m.div
                            key={`${viewMode}-${filterType}-${selectedBrand}-${searchQuery}`}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 10 }}
                            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                        >
                            {/* CHẾ ĐỘ 0: DANH MỤC DỮ LIỆU TẬP TRUNG (MASTER DATA) */}
                            {viewMode === 'master_data' ? (
                                <MasterDataHub
                                    products={allProductsForEdit.length > 0 ? allProductsForEdit : products}
                                    onUpdate={fetchProducts}
                                    onToast={setToast}
                                    onOpenEditProduct={openEdit}
                                />
                            ) : viewMode === 'ingredient' ? (
                                <div>
                                    {/* Thanh điều khiển & chọn trường & lọc phụ */}
                                    <div className="p-4 md:p-5 bg-gradient-to-br from-emerald-500/10 via-[#2d5016]/5 to-transparent dark:from-emerald-950/40 dark:via-[#2d5016]/10 border-b border-emerald-500/20 flex flex-col gap-4 rounded-t-3xl">
                                        {/* Dòng 1: Tiêu đề + Bộ mẫu nhanh */}
                                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2.5 bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 rounded-2xl shrink-0">
                                                    <SlidersHorizontal size={22} className="text-emerald-700 dark:text-emerald-400" />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <h3 className="font-black text-sm md:text-base text-emerald-900 dark:text-emerald-200 uppercase tracking-tight">
                                                            Chế độ nhập & chỉnh sửa nhanh sản phẩm
                                                        </h3>
                                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white uppercase tracking-wider shadow-xs">
                                                            Tự động lưu tức thì
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-emerald-800/80 dark:text-emerald-400/80 font-medium mt-0.5">
                                                        Tick chọn các mục bạn muốn sửa trực tiếp trên bảng. Dữ liệu sẽ tự động lưu ngay khi bạn nhập hoặc chọn.
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Nút preset chọn nhanh */}
                                            <div className="flex items-center gap-1.5 flex-wrap self-stretch md:self-auto shrink-0">
                                                <span className="text-[10px] font-black uppercase text-emerald-800/70 dark:text-emerald-400/70 mr-1">Mẫu chọn:</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setQuickPreset(AVAILABLE_QUICK_FIELDS.map(f => f.id))}
                                                    className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70 cursor-pointer transition-all"
                                                >
                                                    Tất cả ({AVAILABLE_QUICK_FIELDS.length})
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setQuickPreset(['active_ingredient', 'brand', 'unit', 'category_id'])}
                                                    className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70 cursor-pointer transition-all"
                                                >
                                                    Cơ bản (4)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setQuickPreset(['sale_price', 'cost_price', 'secondary_unit', 'min_stock'])}
                                                    className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70 cursor-pointer transition-all"
                                                >
                                                    Giá & Kho (4)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setQuickPreset(['active_ingredient'])}
                                                    className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70 cursor-pointer transition-all"
                                                >
                                                    Chỉ hoạt chất
                                                </button>
                                            </div>
                                        </div>

                                        {/* Dòng 2: Hàng checkbox các trường */}
                                        <div className="flex flex-col gap-2 pt-2 border-t border-emerald-500/15">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10.5px] font-black uppercase tracking-wider text-emerald-900/80 dark:text-emerald-300/80">
                                                    Chọn các mục cần sửa trên bảng ({selectedQuickFields.length}/{AVAILABLE_QUICK_FIELDS.length}):
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {AVAILABLE_QUICK_FIELDS.map(f => {
                                                    const Icon = f.icon;
                                                    const isChecked = selectedQuickFields.includes(f.id);
                                                    return (
                                                        <button
                                                            key={f.id}
                                                            type="button"
                                                            onClick={() => toggleQuickField(f.id)}
                                                            className={cn(
                                                                "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer select-none border",
                                                                isChecked
                                                                    ? "bg-emerald-700 text-white border-emerald-700 shadow-sm shadow-emerald-800/20 scale-[1.02]"
                                                                    : "bg-stone-200/50 dark:bg-white/5 text-stone-700 dark:text-stone-300 border-stone-300/60 dark:border-white/10 hover:border-emerald-500 hover:bg-stone-300/50 dark:hover:bg-white/10"
                                                            )}
                                                        >
                                                            <span className={cn(
                                                                "w-4 h-4 rounded-[5px] flex items-center justify-center border transition-all shrink-0",
                                                                isChecked
                                                                    ? "bg-emerald-600 text-white border-emerald-600"
                                                                    : "border-stone-400 dark:border-stone-500 bg-transparent"
                                                            )}>
                                                                {isChecked && <Check size={12} strokeWidth={3.5} />}
                                                            </span>
                                                            <Icon size={14} className={isChecked ? "text-white" : "text-stone-500 dark:text-stone-400"} />
                                                            <span>{f.label}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Dòng 3: Bộ lọc nhanh */}
                                        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-emerald-500/15">
                                            <span className="text-[10px] font-black uppercase text-emerald-800/70 dark:text-emerald-400/70 mr-1">Lọc nhanh dữ liệu:</span>
                                            <button
                                                type="button"
                                                onClick={() => { setFilterType('all'); setPage(1); }}
                                                className={cn(
                                                    "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                    filterType === 'all'
                                                        ? "bg-emerald-700 text-white shadow-xs"
                                                        : "bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70"
                                                )}
                                            >
                                                Tất cả ({totalItems || sourceForCounts.length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { setFilterType(prev => prev === 'active' ? 'all' : 'active'); setPage(1); }}
                                                className={cn(
                                                    "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                    filterType === 'active'
                                                        ? "bg-emerald-700 text-white shadow-xs"
                                                        : "bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70"
                                                )}
                                            >
                                                Đang bán ({sourceForCounts.filter(p => p.is_active !== false).length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { setFilterType(prev => prev === 'inactive' ? 'all' : 'inactive'); setPage(1); }}
                                                className={cn(
                                                    "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                    filterType === 'inactive'
                                                        ? "bg-rose-700 text-white shadow-xs"
                                                        : "bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70"
                                                )}
                                            >
                                                Ngừng theo dõi ({sourceForCounts.filter(p => p.is_active === false).length})
                                            </button>
                                            {selectedQuickFields.includes('active_ingredient') && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setFilterType(prev => prev === 'empty_ingredient' ? 'all' : 'empty_ingredient'); setPage(1); }}
                                                    className={cn(
                                                        "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                        filterType === 'empty_ingredient'
                                                            ? "bg-amber-600 text-white shadow-xs"
                                                            : "bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70"
                                                    )}
                                                >
                                                    Chưa có hoạt chất ({sourceForCounts.filter(p => !p.active_ingredient || !p.active_ingredient.trim()).length})
                                                </button>
                                            )}
                                            {selectedQuickFields.includes('brand') && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setFilterType(prev => prev === 'empty_brand' ? 'all' : 'empty_brand'); setPage(1); }}
                                                    className={cn(
                                                        "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                        filterType === 'empty_brand'
                                                            ? "bg-amber-600 text-white shadow-xs"
                                                            : "bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70"
                                                    )}
                                                >
                                                    Chưa có hãng ({sourceForCounts.filter(p => !p.brand || !p.brand.trim()).length})
                                                </button>
                                            )}
                                            {selectedQuickFields.includes('category_id') && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setFilterType(prev => prev === 'empty_category' ? 'all' : 'empty_category'); setPage(1); }}
                                                    className={cn(
                                                        "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                        filterType === 'empty_category'
                                                            ? "bg-amber-600 text-white shadow-xs"
                                                            : "bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70"
                                                    )}
                                                >
                                                    Chưa phân loại ({sourceForCounts.filter(p => !p.category_id).length})
                                                </button>
                                            )}
                                            {selectedQuickFields.includes('sale_price') && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setFilterType(prev => prev === 'empty_price' ? 'all' : 'empty_price'); setPage(1); }}
                                                    className={cn(
                                                        "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                        filterType === 'empty_price'
                                                            ? "bg-amber-600 text-white shadow-xs"
                                                            : "bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-300/70 dark:border-white/10 hover:bg-stone-300/70"
                                                    )}
                                                >
                                                    Chưa có giá ({sourceForCounts.filter(p => !p.sale_price || Number(p.sale_price) <= 0).length})
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Bảng chỉnh sửa nhanh */}
                                    <div className="overflow-x-auto overflow-y-visible">
                                        <table className="w-full text-left border-collapse">
                                            <thead className="bg-[#ede8dc] dark:bg-[#142219] border-b border-stone-300/70 dark:border-white/10 text-[10.5px] font-black tracking-wider text-stone-700 dark:text-stone-300 uppercase sticky top-0 z-20 backdrop-blur-xs">
                                                <tr>
                                                    <th className="px-3 py-2 w-[240px] min-w-[220px] md:w-[260px] md:min-w-[240px] font-black uppercase text-stone-700 dark:text-stone-200 tracking-wider text-left border-r border-stone-300/60 dark:border-white/10">
                                                        SẢN PHẨM ({displayedProducts.length}{totalItems > displayedProducts.length ? ` / ${totalItems}` : ''})
                                                    </th>
                                                    {selectedQuickFields.map(fieldId => {
                                                        const fieldDef = AVAILABLE_QUICK_FIELDS.find(f => f.id === fieldId);
                                                        const Icon = fieldDef?.icon;
                                                        return (
                                                            <th key={fieldId} className={cn("px-3 py-2 font-black uppercase text-stone-700 dark:text-stone-200 tracking-wider text-left", fieldDef?.colWidth || "min-w-[150px]")}>
                                                                <div className="flex items-center gap-1.5">
                                                                    {Icon && <Icon size={14} className="text-emerald-700 dark:text-emerald-400 shrink-0" />}
                                                                    <span>{fieldDef?.label || fieldId}</span>
                                                                </div>
                                                            </th>
                                                        );
                                                    })}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-stone-300/40 dark:divide-white/5">
                                                <AnimatePresence mode="popLayout">
                                                    {displayedProducts.map((p, idx) => {
                                                        const status = savingStates[p.id];
                                                        const isActiveRow = activeRowId === p.id;
                                                        return (
                                                            <m.tr
                                                                key={p.id}
                                                                initial={{ opacity: 0, y: 4 }}
                                                                animate={{ opacity: 1, y: 0 }}
                                                                transition={{ delay: idx * 0.012 }}
                                                                onFocus={() => setActiveRowId(p.id)}
                                                                onClick={() => setActiveRowId(p.id)}
                                                                className={cn(
                                                                    "group transition-all duration-150 border-b border-stone-300/40 dark:border-white/5",
                                                                    isActiveRow ? "bg-emerald-500/10 dark:bg-emerald-950/30" : "hover:bg-stone-500/5 dark:hover:bg-white/[0.02]",
                                                                    !p.is_active && "opacity-50 grayscale-[0.3]"
                                                                )}
                                                            >
                                                                {/* CỘT THÔNG TIN SẢN PHẨM: NỀN TRONG SUỐT THEO DÒNG BẢNG */}
                                                                <td className="px-3 py-2 align-middle w-[240px] min-w-[220px] md:w-[260px] md:min-w-[240px] bg-transparent border-r border-stone-300/50 dark:border-white/10 transition-colors">
                                                                    <div className="flex items-center justify-between gap-1.5">
                                                                        <span className="font-bold text-xs text-stone-900 dark:text-stone-100 uppercase break-words leading-tight line-clamp-2 select-text" title={p.name}>
                                                                            {p.name}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                openEdit(p);
                                                                            }}
                                                                            className="p-1 rounded-md text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-black/5 dark:hover:bg-white/10 shrink-0 transition-colors"
                                                                            title="Xem chi tiết / Sửa toàn bộ sản phẩm"
                                                                        >
                                                                            <Edit3 size={12} />
                                                                        </button>
                                                                    </div>
                                                                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                                                        <span className="text-[9.5px] font-bold text-stone-600 dark:text-stone-400 bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded tabular-nums">
                                                                            {p.code || `ID:${p.id}`}
                                                                        </span>
                                                                        <span className="text-[9.5px] font-black text-emerald-800 dark:text-emerald-300 bg-emerald-600/10 dark:bg-emerald-500/20 px-1.5 py-0.5 rounded">
                                                                            Tồn: {p.stock ?? 0} {normalizeUOM(p.unit)}
                                                                        </span>
                                                                        {status === 'saving' && (
                                                                            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded-full animate-pulse ml-auto">
                                                                                <Clock size={9} className="animate-spin" /> Lưu...
                                                                            </span>
                                                                        )}
                                                                        {status === 'saved' && (
                                                                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded-full ml-auto">
                                                                                <Check size={9} strokeWidth={3} /> Đã lưu
                                                                            </span>
                                                                        )}
                                                                        {status === 'error' && (
                                                                            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-rose-700 dark:text-rose-300 bg-rose-500/15 px-1.5 py-0.5 rounded-full ml-auto">
                                                                                <X size={9} /> Lỗi
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>

                                                                {/* CÁC CỘT ĐƯỢC CHỌN SỬA ĐỘNG */}
                                                                {selectedQuickFields.map(fieldId => {
                                                                    const fieldDef = AVAILABLE_QUICK_FIELDS.find(f => f.id === fieldId);
                                                                    return (
                                                                        <td key={fieldId} className={cn("px-3 py-2 align-middle", fieldDef?.colWidth || "min-w-[150px]")}>
                                                                            {fieldId === 'active_ingredient' && (
                                                                                <div className="w-full">
                                                                                    <ActiveIngredientInput
                                                                                        value={p.active_ingredient || ''}
                                                                                        onChange={(val) => handleFieldChange(p, 'active_ingredient', val)}
                                                                                        existingProducts={allProductsForEdit.length > 0 ? allProductsForEdit : products}
                                                                                        direction="auto"
                                                                                        placeholder="Chọn hoặc nhập hoạt chất..."
                                                                                        compact={true}
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'brand' && (
                                                                                <div className="w-full">
                                                                                    <BrandSelect
                                                                                        value={p.brand || ''}
                                                                                        onChange={(val) => handleFieldChange(p, 'brand', val)}
                                                                                        existingProducts={allProductsForEdit.length > 0 ? allProductsForEdit : products}
                                                                                        brandsList={brands}
                                                                                        placeholder="Hãng..."
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'unit' && (
                                                                                <div className="w-full">
                                                                                    <UnitSelect
                                                                                        value={p.unit || ''}
                                                                                        onChange={(val) => handleFieldChange(p, 'unit', val)}
                                                                                        existingProducts={products}
                                                                                        placeholder="ĐVT..."
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'category_id' && (
                                                                                <div className="w-full">
                                                                                    <CustomSelect
                                                                                        value={p.category_id || ''}
                                                                                        onChange={(val) => {
                                                                                            const rawVal = typeof val === 'object' && val?.target ? val.target.value : val;
                                                                                            handleFieldChange(p, 'category_id', rawVal ? Number(rawVal) : null);
                                                                                        }}
                                                                                        placeholder="-- Chưa phân loại --"
                                                                                        options={[
                                                                                            { value: '', label: '-- Chưa phân loại --' },
                                                                                            ...categories.map(c => ({ value: c.id, label: c.name }))
                                                                                        ]}
                                                                                        className="w-full"
                                                                                        buttonClassName="w-full px-2 py-1.5 text-xs font-bold rounded-xl border border-stone-400/40 dark:border-white/10 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/5 hover:border-emerald-500/60 text-stone-800 dark:text-stone-100 shadow-2xs"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'sale_price' && (
                                                                                <div className="w-full">
                                                                                    <input
                                                                                        type="number"
                                                                                        min="0"
                                                                                        step="500"
                                                                                        value={p.sale_price ?? 0}
                                                                                        onChange={(e) => handleFieldChange(p, 'sale_price', parseFloat(e.target.value) || 0)}
                                                                                        className="w-full px-2.5 py-1.5 text-xs font-black text-right text-[#2d5016] dark:text-emerald-400 tabular-nums rounded-xl border border-stone-400/40 dark:border-white/10 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/5 hover:border-emerald-500/60 focus:bg-transparent focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all shadow-2xs"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'cost_price' && (
                                                                                <div className="w-full">
                                                                                    <input
                                                                                        type="number"
                                                                                        min="0"
                                                                                        step="500"
                                                                                        value={p.cost_price ?? 0}
                                                                                        onChange={(e) => handleFieldChange(p, 'cost_price', parseFloat(e.target.value) || 0)}
                                                                                        className="w-full px-2.5 py-1.5 text-xs font-black text-right text-stone-700 dark:text-stone-300 tabular-nums rounded-xl border border-stone-400/40 dark:border-white/10 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/5 hover:border-emerald-500/60 focus:bg-transparent focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all shadow-2xs"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'secondary_unit' && (
                                                                                <div className="w-full flex items-center gap-1">
                                                                                    <div className="flex-1 min-w-0">
                                                                                        <UnitSelect
                                                                                            value={p.secondary_unit || ''}
                                                                                            onChange={(val) => handleFieldChange(p, 'secondary_unit', val)}
                                                                                            existingProducts={products}
                                                                                            placeholder="ĐVT phụ"
                                                                                        />
                                                                                    </div>
                                                                                    <span className="text-xs font-black text-stone-400">=</span>
                                                                                    <input
                                                                                        type="number"
                                                                                        min="1"
                                                                                        step="1"
                                                                                        value={p.multiplier ?? 1}
                                                                                        onChange={(e) => handleFieldChange(p, 'multiplier', parseFloat(e.target.value) || 1)}
                                                                                        className="w-14 px-1.5 py-1.5 text-xs font-black text-center tabular-nums rounded-xl border border-stone-400/40 dark:border-white/10 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/5 focus:border-emerald-600 focus:bg-transparent outline-none shadow-2xs"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'expiry_date' && (
                                                                                <div className="w-full">
                                                                                    <input
                                                                                        type="date"
                                                                                        value={p.expiry_date || ''}
                                                                                        onChange={(e) => handleFieldChange(p, 'expiry_date', e.target.value)}
                                                                                        className="w-full px-2 py-1.5 text-xs font-bold rounded-xl border border-stone-400/40 dark:border-white/10 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/5 text-stone-800 dark:text-stone-200 focus:border-emerald-600 focus:bg-transparent focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all shadow-2xs"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'min_stock' && (
                                                                                <div className="w-full">
                                                                                    <input
                                                                                        type="number"
                                                                                        min="0"
                                                                                        value={p.min_stock ?? 0}
                                                                                        onChange={(e) => handleFieldChange(p, 'min_stock', parseFloat(e.target.value) || 0)}
                                                                                        className="w-full px-2 py-1.5 text-xs font-black text-center text-amber-700 dark:text-amber-400 tabular-nums rounded-xl border border-stone-400/40 dark:border-white/10 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/5 focus:border-emerald-600 focus:bg-transparent focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all shadow-2xs"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {fieldId === 'code' && (
                                                                                <div className="w-full">
                                                                                    <input
                                                                                        type="text"
                                                                                        value={p.code || ''}
                                                                                        onChange={(e) => handleFieldChange(p, 'code', e.target.value)}
                                                                                        placeholder="Mã SKU / Vạch..."
                                                                                        className="w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-xl border border-stone-400/40 dark:border-white/10 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/5 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-transparent focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all shadow-2xs"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                        </td>
                                                                    );
                                                                })}
                                                            </m.tr>
                                                        );
                                                    })}
                                                    {displayedProducts.length === 0 && (
                                                        <tr>
                                                            <td colSpan={selectedQuickFields.length + 1} className="py-14 text-center text-stone-500 font-bold uppercase tracking-widest text-xs">
                                                                Không tìm thấy sản phẩm nào phù hợp bộ lọc.
                                                            </td>
                                                        </tr>
                                                    )}
                                                </AnimatePresence>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                /* CHẾ ĐỘ 2: BẢNG DANH MỤC TIÊU CHUẨN */
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse table-auto">
                                        <thead className="bg-black/[0.025] dark:bg-white/[0.03] border-b border-black/[0.06] dark:border-white/[0.08] text-[10.5px] font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase sticky top-0 z-20">
                                            <tr>
                                                <th className="px-3.5 py-3 w-12 text-center">
                                                    <div className="flex items-center justify-center">
                                                        <ThemeCheckbox
                                                            checked={products.length > 0 && products.every(p => selectedIds.includes(p.id))}
                                                            indeterminate={products.some(p => selectedIds.includes(p.id)) && !products.every(p => selectedIds.includes(p.id))}
                                                            onChange={toggleSelectAll}
                                                            title={products.length > 0 && products.every(p => selectedIds.includes(p.id)) ? "Bỏ chọn trang này" : "Chọn tất cả trang này"}
                                                        />
                                                    </div>
                                                </th>
                                                <th onClick={() => handleSort('code')} className="px-3 py-3 w-28 cursor-pointer hover:text-primary transition-colors text-center">Mã hàng</th>
                                                <th onClick={() => handleSort('name')} className="px-3 py-3 min-w-[180px] cursor-pointer hover:text-primary transition-colors text-left">Sản phẩm</th>
                                                <th className="px-3 py-3 hidden lg:table-cell">Hãng</th>
                                                <th className="px-3 py-3 hidden xl:table-cell">Hoạt chất</th>
                                                <th className="px-3 py-3 w-16 text-center">ĐVT</th>
                                                <th onClick={() => handleSort('cost_price')} className="px-3 py-3 w-28 hidden md:table-cell text-right cursor-pointer hover:text-primary transition-colors">Giá vốn</th>
                                                <th onClick={() => handleSort('sale_price')} className="px-3 py-3 w-28 text-right cursor-pointer hover:text-primary transition-colors">Giá bán</th>
                                                <th onClick={() => handleSort('stock')} className="px-3 py-3 w-24 text-right cursor-pointer hover:text-primary transition-colors">Tồn</th>
                                                <th className="px-3 py-3 w-32 hidden md:table-cell text-right">Tồn phụ</th>
                                                <th onClick={() => handleSort('expiry_date')} className="px-3 py-3 w-28 hidden sm:table-cell text-right cursor-pointer hover:text-primary transition-colors">Hạn dùng</th>
                                                <th className="px-3.5 py-3 w-20 text-right">Sửa</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                            <AnimatePresence mode="popLayout">
                                                {products.map((p) => {
                                                    const threshold = Number(p.min_stock) > 0 ? Number(p.min_stock) : (Number(p.multiplier) || 1);
                                                    const isLowStock = p.stock > 0 && p.stock <= threshold;
                                                    const expired = isExpired(p.expiry_date);
                                                    const nearExp = isNearExpiry(p.expiry_date);
                                                    const isSelected = selectedIds.includes(p.id);
                                                    return (
                                                        <tr
                                                            key={p.id}
                                                            onDoubleClick={() => openEdit(p)}
                                                            className={cn(
                                                                "group transition-colors cursor-pointer",
                                                                isSelected ? "bg-primary/[0.07] dark:bg-primary/[0.14]" : "hover:bg-primary/[0.035] dark:hover:bg-white/[0.03]",
                                                                !p.is_active && "opacity-50 grayscale-[0.3]"
                                                            )}
                                                        >
                                                            <td className="px-3.5 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                                                                <div className="flex items-center justify-center">
                                                                    <ThemeCheckbox
                                                                        checked={isSelected}
                                                                        onChange={() => toggleSelect(p.id)}
                                                                    />
                                                                </div>
                                                            </td>
                                                            <td className="px-3 py-3 text-center whitespace-nowrap">
                                                                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg bg-black/[0.045] dark:bg-white/[0.07] text-slate-600 dark:text-slate-300 group-hover:text-primary transition-colors">
                                                                    {p.code || `#${p.id}`}
                                                                </span>
                                                            </td>
                                                            <td className="px-3 py-3">
                                                                <div className="flex flex-col max-w-[240px] sm:max-w-xs">
                                                                    <div className="flex items-center gap-2">
                                                                        {p.category_icon && (
                                                                            <div className="w-6 h-6 bg-primary/10 rounded-lg text-primary flex items-center justify-center shrink-0">
                                                                                <CategoryIcon name={p.category_icon} size={13} />
                                                                            </div>
                                                                        )}
                                                                        <span className="font-extrabold text-[13px] text-slate-900 dark:text-white uppercase break-words leading-snug group-hover:text-primary transition-colors" title={p.name}>
                                                                            {p.name}
                                                                        </span>
                                                                    </div>
                                                                    {isLowStock && p.is_active && (
                                                                        <div className="flex items-center gap-1.5 mt-1" title={`Tồn kho (${p.stock}) ≤ Mức cảnh báo (${threshold})`}>
                                                                            <span className="inline-flex items-center gap-1 text-[9.5px] text-amber-700 dark:text-amber-300 bg-amber-500/12 px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wide">
                                                                                <AlertTriangle size={10} className="shrink-0" />
                                                                                <span>Cần nhập (≤{threshold})</span>
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                    {!p.is_active && (
                                                                        <div className="flex items-center gap-1.5 mt-1">
                                                                            <span className="inline-flex items-center gap-1 text-[9.5px] text-slate-500 bg-black/[0.05] dark:bg-white/[0.08] px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wide">
                                                                                <Ban size={10} className="shrink-0" />
                                                                                <span>Ngừng theo dõi</span>
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="px-3 py-3 hidden lg:table-cell">
                                                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-black/[0.035] dark:bg-white/[0.06] px-2 py-0.5 rounded-lg break-words leading-tight inline-block max-w-[110px] truncate">
                                                                    {p.brand || '—'}
                                                                </span>
                                                            </td>
                                                            <td className="px-3 py-3 hidden xl:table-cell">
                                                                {p.active_ingredient ? (
                                                                    <ActiveIngredientTooltip activeIngredient={p.active_ingredient}>
                                                                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 italic block max-w-[130px] truncate cursor-pointer hover:text-primary transition-colors">
                                                                            {p.active_ingredient}
                                                                        </span>
                                                                    </ActiveIngredientTooltip>
                                                                ) : (
                                                                    <span className="text-[11px] text-slate-300 dark:text-slate-600">—</span>
                                                                )}
                                                            </td>
                                                            <td className="px-3 py-3 text-center">
                                                                <span className="text-[10.5px] font-extrabold text-slate-600 dark:text-slate-300 bg-black/[0.04] dark:bg-white/[0.07] px-2 py-0.5 rounded-lg uppercase">
                                                                    {normalizeUOM(p.unit)}
                                                                </span>
                                                            </td>
                                                            <td className="px-3 py-3 text-right font-bold text-[13px] tabular-nums text-slate-500 dark:text-slate-400 hidden md:table-cell whitespace-nowrap">
                                                                {formatNumber(p.cost_price)}
                                                            </td>
                                                            <td className="px-3 py-3 text-right font-black text-[13.5px] tabular-nums text-primary whitespace-nowrap">
                                                                {formatNumber(p.sale_price)}
                                                            </td>
                                                            <td className="px-3 py-3 text-right whitespace-nowrap">
                                                                <span
                                                                    className={cn(
                                                                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl font-black tabular-nums text-[12.5px]",
                                                                        p.stock <= 0
                                                                            ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                                                            : isLowStock
                                                                                ? "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                                                                                : "bg-primary/10 text-primary"
                                                                    )}
                                                                    title={isLowStock ? `Tồn kho: ${p.stock} (Mức cảnh báo: ${threshold})` : `Tồn kho: ${p.stock}`}
                                                                >
                                                                    {p.stock}
                                                                </span>
                                                            </td>
                                                            <td className="px-3 py-3 text-right hidden md:table-cell">
                                                                <SecondaryStockCell product={p} onUpdate={fetchProducts} onToast={setToast} />
                                                            </td>
                                                            <td className="px-3 py-3 text-right hidden sm:table-cell whitespace-nowrap">
                                                                <span className={cn(
                                                                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums",
                                                                    expired
                                                                        ? "bg-rose-600 text-white shadow-xs"
                                                                        : nearExp
                                                                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                                                            : "text-slate-400"
                                                                )}>
                                                                    {expired && <AlertTriangle size={11} />}
                                                                    {p.expiry_date || '—'}
                                                                </span>
                                                            </td>
                                                            <td className="px-3.5 py-3 text-right whitespace-nowrap">
                                                                <div className="inline-flex items-center gap-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                                                                        className="w-7 h-7 rounded-lg bg-black/[0.035] dark:bg-white/[0.06] hover:bg-primary hover:text-white text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                                                                        title="Sửa sản phẩm"
                                                                    >
                                                                        <Edit3 size={13} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                                                                        className="w-7 h-7 rounded-lg bg-black/[0.035] dark:bg-white/[0.06] hover:bg-rose-600 hover:text-white text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                                                        title="Xóa sản phẩm"
                                                                    >
                                                                        <Trash2 size={13} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </AnimatePresence>
                                        </tbody>
                                    </table>
                                </div>
                            )}
                            {viewMode === 'table' && products.length === 0 && (
                                <div className="p-20 text-center text-slate-400 font-extrabold uppercase tracking-wider text-xs">Không tìm thấy sản phẩm nào phù hợp.</div>
                            )}

                            {(viewMode === 'table' || viewMode === 'ingredient') && (
                                <div className="px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col md:flex-row justify-between items-center gap-3">
                                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                        {totalItems === 0 ? (
                                            <span>Không có sản phẩm nào</span>
                                        ) : (
                                            <span>
                                                Hiển thị <strong className="text-slate-800 dark:text-white">{(page - 1) * limit + 1}–{Math.min(page * limit, totalItems)}</strong> / {totalItems.toLocaleString('vi-VN')} sản phẩm
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={page === 1}
                                            onClick={() => setPage(p => Math.max(1, p - 1))}
                                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-35 transition-colors text-slate-700 dark:text-slate-300 cursor-pointer"
                                        >
                                            Trước
                                        </button>
                                        {[...Array(totalPages)].map((_, i) => {
                                            const pNum = i + 1;
                                            if (pNum === 1 || pNum === totalPages || (pNum >= page - 2 && pNum <= page + 2)) {
                                                return (
                                                    <button
                                                        key={pNum}
                                                        type="button"
                                                        onClick={() => setPage(pNum)}
                                                        className={cn(
                                                            "w-8 h-8 rounded-xl text-xs font-extrabold transition-all cursor-pointer tabular-nums",
                                                            page === pNum
                                                                ? "bg-primary text-white shadow-xs"
                                                                : "hover:bg-primary/10 text-slate-600 dark:text-slate-400"
                                                        )}
                                                    >
                                                        {pNum}
                                                    </button>
                                                );
                                            }
                                            if (pNum === page - 3 || pNum === page + 3) return <span key={pNum} className="px-1 text-slate-400">…</span>;
                                            return null;
                                        })}
                                        <button
                                            type="button"
                                            disabled={page === totalPages || totalPages === 0}
                                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-35 transition-colors text-slate-700 dark:text-slate-300 cursor-pointer"
                                        >
                                            Sau
                                        </button>
                                    </div>
                                </div>
                            )}
                        </m.div>
                    </AnimatePresence>
                </m.div>
            </div>

            <ProductEditModal
                isOpen={isModalOpen}
                product={editingProduct}
                onClose={() => setIsModalOpen(false)}
                onSave={fetchProducts}
                existingProducts={allProductsForEdit.length > 0 ? allProductsForEdit : products}
            />

            <AnimatePresence>
                <QuickEditModal
                    isOpen={isQuickEditOpen}
                    onClose={() => setIsQuickEditOpen(false)}
                    allProducts={allProductsForEdit}
                    categories={categories}
                    selectedProductIds={selectedIds}
                    onSave={handleBulkUpdate}
                />

                {toast && (
                    <Toast
                        message={toast.message}
                        type={toast.type}
                        onClose={() => setToast(null)}
                    />
                )}
            </AnimatePresence>

            {
                confirm && (
                    <ConfirmModal
                        isOpen={!!confirm}
                        title={confirm.title}
                        message={confirm.message}
                        onConfirm={confirm.onConfirm}
                        onCancel={() => setConfirm(null)}
                        type={confirm.type}
                    />
                )
            }

            <LoadingOverlay isVisible={loading && products.length === 0} message="Đang kiểm kho..." />

            {/* Datalist gợi ý Đơn vị tính */}
            <datalist id="quick-units-list">
                {["Chai", "Gói", "Hộp", "Vỉ", "Viên", "Cái", "Bao", "Lọ", "Kg", "Thùng", "Ống", "Can", "Túi", "Liều", "Bình", "Cây", "Cuộn", "Xô", "Phi"].map(u => (
                    <option key={u} value={u} />
                ))}
            </datalist>
        </m.div>
    );
}

