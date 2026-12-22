import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import {
    Search,
    ShoppingCart,
    Truck,
    History as HistoryIcon,
    Sprout,
    Users,
    FileText,
    ArrowRight,
    Settings as SettingsIcon,
    Calendar,
    TrendingUp,
    CornerDownLeft,
    X,
    Compass,
    Loader2,
    Camera,
    Check,
    Copy,
    Clock,
    Calculator,
    BookOpen,
    Phone,
    MapPin,
    Package,
    Sparkles,
    Trash2,
} from 'lucide-react';
import Portal from '../widgets/Portal';
import { cn, removeAccents, formatCurrency, formatNumber } from '../../lib/utils';
import { DEFAULT_NAV_SECTIONS } from '../../lib/navConfig';
import { copyOrderImageToClipboard } from '../../lib/copyOrderImage';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const RECENT_STORAGE_KEY = 'lyang_global_search_recent';
const MAX_RECENTS = 6;

// Module-level warm cache so subsequent Ctrl+G searches are instant (0ms)
const memoryCache = {
    products: null,
    partners: null,
    orders: null,
    orderDetails: new Map(),
    fetchedAt: 0,
};
const CACHE_TTL_MS = 60_000;

const FILTER_TABS = [
    { id: 'all', label: 'Tất cả' },
    { id: 'pages', label: 'Trang' },
    { id: 'products', label: 'Sản phẩm' },
    { id: 'partners', label: 'Đối tác' },
    { id: 'orders', label: 'Hóa đơn' },
];

const QUICK_LINKS = [
    { label: 'Bán hàng', path: '/pos', desc: 'Ctrl+P • Thu ngân', icon: ShoppingCart },
    { label: 'Nhập hàng', path: '/purchase', desc: 'Quản lý mua hàng', icon: Truck },
    { label: 'Lịch sử', path: '/history', desc: 'Ctrl+H • Hóa đơn', icon: HistoryIcon },
    { label: 'Danh mục', path: '/products', desc: 'Sản phẩm & Giá', icon: Sprout },
    { label: 'Đối tác', path: '/partners', desc: 'Khách hàng & NCC', icon: Users },
    { label: 'Sổ Giao Dịch', path: '/summary', desc: 'Tổng kết dòng tiền', icon: Calendar },
    { label: 'Báo cáo', path: '/reports', desc: 'Doanh số & Thống kê', icon: TrendingUp },
    { label: 'Cài đặt', path: '/settings', desc: 'Giao diện & Hệ thống', icon: SettingsIcon },
];

function buildAllPages() {
    const pages = [];
    const seen = new Set();
    for (const sec of DEFAULT_NAV_SECTIONS) {
        for (const item of sec.items || []) {
            if (!seen.has(item.path)) {
                seen.add(item.path);
                pages.push({
                    id: item.id,
                    path: item.path,
                    label: item.label,
                    desc: item.desc || sec.label,
                    section: sec.label,
                    icon: item.icon || Compass,
                    _norm: removeAccents(`${item.label} ${item.desc || ''} ${sec.label} ${item.path}`).toLowerCase(),
                });
            }
        }
    }
    if (!seen.has('/settings')) {
        pages.push({
            id: 'settings',
            path: '/settings',
            label: 'Cài đặt hệ thống',
            desc: 'Giao diện, bảng màu, máy in, phím tắt & sao lưu',
            section: 'Hệ thống',
            icon: SettingsIcon,
            _norm: removeAccents('Cài đặt hệ thống Giao diện bảng màu máy in phím tắt sao lưu /settings').toLowerCase(),
        });
    }
    return pages;
}

const ALL_PAGES = buildAllPages();

function matchesTokens(haystackNorm, tokens) {
    for (let i = 0; i < tokens.length; i++) {
        if (!haystackNorm.includes(tokens[i])) return false;
    }
    return true;
}

function scoreMatch(nameNorm, fullNorm, queryNorm) {
    if (nameNorm === queryNorm) return 100;
    if (nameNorm.startsWith(queryNorm)) return 80;
    if (nameNorm.includes(queryNorm)) return 60;
    if (fullNorm.includes(queryNorm)) return 40;
    return 20;
}

function extractList(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.data)) return data.data;
    return [];
}

/**
 * Accent-insensitive Vietnamese text highlighter.
 */
function HighlightText({ text, tokens }) {
    const str = String(text ?? '');
    if (!str || !tokens || tokens.length === 0) return str;

    const normChars = [];
    for (let i = 0; i < str.length; i++) {
        normChars.push(removeAccents(str[i]).toLowerCase());
    }
    const normStr = normChars.join('');

    const ranges = [];
    for (const tok of tokens) {
        if (!tok) continue;
        let idx = normStr.indexOf(tok);
        while (idx !== -1) {
            ranges.push([idx, idx + tok.length]);
            idx = normStr.indexOf(tok, idx + tok.length);
        }
    }
    if (ranges.length === 0) return str;

    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [ranges[0]];
    for (let i = 1; i < ranges.length; i++) {
        const last = merged[merged.length - 1];
        if (ranges[i][0] <= last[1]) {
            last[1] = Math.max(last[1], ranges[i][1]);
        } else {
            merged.push(ranges[i]);
        }
    }

    const parts = [];
    let cursor = 0;
    merged.forEach(([start, end], i) => {
        if (start > cursor) parts.push(str.slice(cursor, start));
        parts.push(
            <mark
                key={i}
                className="bg-primary/20 text-primary dark:bg-primary/30 dark:text-primary rounded-[4px] px-0.5 font-black"
            >
                {str.slice(start, end)}
            </mark>
        );
        cursor = end;
    });
    if (cursor < str.length) parts.push(str.slice(cursor));
    return parts;
}

/**
 * Safe recursive-descent arithmetic evaluator (no eval/Function).
 * Supports +, -, *, x, ×, /, :, ÷, (), %, and shorthand k (1000) / tr,m (1,000,000).
 */
function evaluateQuickMath(rawInput) {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed || trimmed.length > 80) return null;

    // Must contain at least one operator or k/tr shorthand with digits
    const hasOp = /[+\-*/×÷:x()]/i.test(trimmed);
    const hasShorthand = /\d\s*(k|tr|m)\b/i.test(trimmed);
    if (!hasOp && !hasShorthand) return null;

    // Replace Vietnamese shorthand & operators
    let expr = trimmed
        .replace(/,/g, '.')
        .replace(/[×xX]/g, '*')
        .replace(/[÷:]/g, '/')
        .replace(/(\d+(?:\.\d+)?)\s*(tr|m)\b/gi, '($1*1000000)')
        .replace(/(\d+(?:\.\d+)?)\s*k\b/gi, '($1*1000)')
        .replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)')
        .replace(/\s+/g, '');

    if (!/^[\d.+\-*/()]+$/.test(expr)) return null;
    if (!/\d/.test(expr)) return null;

    let pos = 0;
    const peek = () => expr[pos];
    const consume = () => expr[pos++];

    function parseExpr() {
        let val = parseTerm();
        while (peek() === '+' || peek() === '-') {
            const op = consume();
            const rhs = parseTerm();
            val = op === '+' ? val + rhs : val - rhs;
        }
        return val;
    }

    function parseTerm() {
        let val = parseFactor();
        while (peek() === '*' || peek() === '/') {
            const op = consume();
            const rhs = parseFactor();
            if (op === '/' && rhs === 0) return NaN;
            val = op === '*' ? val * rhs : val / rhs;
        }
        return val;
    }

    function parseFactor() {
        if (peek() === '+') {
            consume();
            return parseFactor();
        }
        if (peek() === '-') {
            consume();
            return -parseFactor();
        }
        if (peek() === '(') {
            consume();
            const val = parseExpr();
            if (peek() !== ')') return NaN;
            consume();
            return val;
        }
        const start = pos;
        while (pos < expr.length && (expr[pos] === '.' || (expr[pos] >= '0' && expr[pos] <= '9'))) {
            pos++;
        }
        if (start === pos) return NaN;
        return parseFloat(expr.slice(start, pos));
    }

    try {
        const result = parseExpr();
        if (pos !== expr.length || !Number.isFinite(result)) return null;
        return {
            expression: trimmed,
            value: Math.round(result * 10000) / 10000,
        };
    } catch {
        return null;
    }
}

function loadRecents() {
    try {
        const raw = localStorage.getItem(RECENT_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENTS) : [];
    } catch {
        return [];
    }
}

function saveRecents(list) {
    try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_RECENTS)));
    } catch {}
}

export default function GlobalSearchPopover({ isOpen, onClose, navigate, onOpenOrder }) {
    const queryClient = useQueryClient();
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const abortRef = useRef(null);

    const [query, setQuery] = useState('');
    const [activeTab, setActiveTab] = useState('all');
    const [activeIndex, setActiveIndex] = useState(0);
    const [remoteOrders, setRemoteOrders] = useState([]);
    const [remoteProducts, setRemoteProducts] = useState(null);
    const [remotePartners, setRemotePartners] = useState(null);
    const [searchingRemote, setSearchingRemote] = useState(false);

    // Recent opened items
    const [recents, setRecents] = useState(() => loadRecents());

    // Feedback states for inline actions
    const [copiedCalc, setCopiedCalc] = useState(false);
    const [copyingOrderId, setCopyingOrderId] = useState(null);
    const [copiedOrderId, setCopiedOrderId] = useState(null);

    // Lazy-loaded order detail cache for the Split Preview pane
    const [previewOrderDetails, setPreviewOrderDetails] = useState({});

    // Local snapshot of cached products/partners/orders for instant 0ms search
    const [cachedProducts, setCachedProducts] = useState([]);
    const [cachedPartners, setCachedPartners] = useState([]);
    const [cachedOrders, setCachedOrders] = useState([]);

    // Measure exact delta from the sidebar Search icon so the popover blooms smoothly out of it & collapses back into it
    const [morphDelta, setMorphDelta] = useState({ x: 0, y: -24, hasAnchor: false });

    const computeMorphDelta = useCallback(() => {
        if (typeof window === 'undefined') return { x: 0, y: -24, hasAnchor: false };
        const triggerEl = document.querySelector('.sidebar-search-btn');
        if (!triggerEl) return { x: 0, y: -24, hasAnchor: false };
        const rect = triggerEl.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return { x: 0, y: -24, hasAnchor: false };
        const targetCenterX = window.innerWidth / 2;
        const targetTopY = window.innerHeight * 0.10;
        const targetCenterY = targetTopY + 190;
        const originX = rect.left + Math.min(rect.width / 2, 28);
        const originY = rect.top + rect.height / 2;
        return {
            x: Math.round(originX - targetCenterX),
            y: Math.round(originY - targetCenterY),
            hasAnchor: true,
        };
    }, []);

    const isGlass = useGlassTheme();
    const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const popoverGlassStyle = isGlass
        ? {
            ...rawGlassStyle,
            backgroundColor: rawGlassStyle.backdropFilter
                ? rawGlassStyle.backgroundColor
                : (isDarkDoc ? 'rgba(14, 20, 17, 0.92)' : 'rgba(255, 255, 255, 0.92)'),
            backdropFilter: rawGlassStyle.backdropFilter || 'blur(22px)',
            WebkitBackdropFilter: rawGlassStyle.WebkitBackdropFilter || 'blur(22px)',
        }
        : {};

    // Parse smart prefix (# -> orders, @ -> partners, / -> pages)
    const parsedQuery = useMemo(() => {
        const trimmed = query.trim();
        if (trimmed.startsWith('#')) {
            return { prefix: '#', forcedTab: 'orders', text: trimmed.slice(1).trim(), raw: trimmed };
        }
        if (trimmed.startsWith('@')) {
            return { prefix: '@', forcedTab: 'partners', text: trimmed.slice(1).trim(), raw: trimmed };
        }
        if (trimmed.startsWith('/')) {
            return { prefix: '/', forcedTab: 'pages', text: trimmed.slice(1).trim(), raw: trimmed };
        }
        return { prefix: null, forcedTab: null, text: trimmed, raw: trimmed };
    }, [query]);

    const effectiveTab = parsedQuery.forcedTab || activeTab;
    const searchTokens = useMemo(() => {
        if (!parsedQuery.text) return [];
        return removeAccents(parsedQuery.text).toLowerCase().split(/\s+/).filter(Boolean);
    }, [parsedQuery.text]);

    // Quick math result
    const calcResult = useMemo(() => {
        if (parsedQuery.prefix) return null;
        return evaluateQuickMath(parsedQuery.raw);
    }, [parsedQuery.prefix, parsedQuery.raw]);

    // Hydrate from React Query cache + silently warm memory cache on open
    useEffect(() => {
        if (!isOpen) {
            setQuery('');
            setActiveTab('all');
            setActiveIndex(0);
            setRemoteOrders([]);
            setRemoteProducts(null);
            setRemotePartners(null);
            setSearchingRemote(false);
            setCopiedCalc(false);
            setCopiedOrderId(null);
            if (abortRef.current) {
                abortRef.current.abort();
                abortRef.current = null;
            }
            return;
        }

        setMorphDelta(computeMorphDelta());
        setRecents(loadRecents());

        const focusTimer = setTimeout(() => {
            inputRef.current?.focus();
            inputRef.current?.select?.();
        }, 60);

        const rqProducts = extractList(queryClient.getQueryData(['products']));
        const rqPartners = extractList(queryClient.getQueryData(['partners']));
        const rqOrders = extractList(queryClient.getQueryData(['orders']));

        const initProducts = rqProducts.length > 0 ? rqProducts : (memoryCache.products || []);
        const initPartners = rqPartners.length > 0 ? rqPartners : (memoryCache.partners || []);
        const initOrders = rqOrders.length > 0 ? rqOrders : (memoryCache.orders || []);

        setCachedProducts(initProducts);
        setCachedPartners(initPartners);
        setCachedOrders(initOrders);

        const now = Date.now();
        const isStale = now - memoryCache.fetchedAt > CACHE_TTL_MS;
        if (initProducts.length === 0 || initPartners.length === 0 || isStale) {
            Promise.allSettled([
                initProducts.length === 0 || isStale ? axios.get('/api/products', { params: { limit: 1500 } }) : Promise.resolve(null),
                initPartners.length === 0 || isStale ? axios.get('/api/partners', { params: { limit: 1500 } }) : Promise.resolve(null),
                axios.get('/api/orders', { params: { limit: 40 } }),
            ]).then(([pRes, ptRes, oRes]) => {
                if (pRes.status === 'fulfilled' && pRes.value?.data) {
                    const list = extractList(pRes.value.data);
                    if (list.length > 0) {
                        memoryCache.products = list;
                        setCachedProducts(list);
                    }
                }
                if (ptRes.status === 'fulfilled' && ptRes.value?.data) {
                    const list = extractList(ptRes.value.data);
                    if (list.length > 0) {
                        memoryCache.partners = list;
                        setCachedPartners(list);
                    }
                }
                if (oRes.status === 'fulfilled' && oRes.value?.data) {
                    const list = extractList(oRes.value.data);
                    if (list.length > 0) {
                        memoryCache.orders = list;
                        setCachedOrders(list);
                    }
                }
                memoryCache.fetchedAt = Date.now();
            });
        }

        return () => clearTimeout(focusTimer);
    }, [isOpen, queryClient, computeMorphDelta]);

    // Pre-index cached entities for 0ms filtering
    const indexedProducts = useMemo(() => {
        return cachedProducts.map((p) => {
            const nameNorm = removeAccents(p.name || '').toLowerCase();
            const fullNorm = removeAccents(
                `${p.name || ''} ${p.sku || ''} ${p.barcode || ''} ${p.active_ingredient || ''} ${p.category || ''} ${p.brand || ''}`
            ).toLowerCase();
            return { item: p, nameNorm, fullNorm };
        });
    }, [cachedProducts]);

    const indexedPartners = useMemo(() => {
        return cachedPartners.map((pt) => {
            const nameNorm = removeAccents(pt.name || '').toLowerCase();
            const fullNorm = removeAccents(
                `${pt.name || ''} ${pt.phone || ''} ${pt.address || ''}`
            ).toLowerCase();
            return { item: pt, nameNorm, fullNorm };
        });
    }, [cachedPartners]);

    const indexedOrders = useMemo(() => {
        return cachedOrders.map((o) => {
            const rawCode = String(o.display_id || o.order_id || o.id || '').replace(/^#/, '');
            const dateText = o.date ? new Date(o.date).toLocaleDateString('vi-VN') : '';
            const fullNorm = removeAccents(
                `#${rawCode} ${rawCode} ${o.id || ''} ${o.partner_name || ''} ${dateText} ${o.note || ''} ${o.type === 'Purchase' ? 'nhap hang' : 'ban hang hoa don'}`
            ).toLowerCase();
            return { item: o, idStr: rawCode.toLowerCase(), fullNorm };
        });
    }, [cachedOrders]);

    // Instant 0ms local search
    const localMatches = useMemo(() => {
        if (!parsedQuery.raw) {
            return { pages: [], products: [], partners: [], orders: [] };
        }
        const queryNorm = removeAccents(parsedQuery.text).toLowerCase();
        const tokens = searchTokens;

        // If user only typed prefix (#, @, /), show top items of that category!
        if (parsedQuery.prefix && tokens.length === 0) {
            return {
                pages: parsedQuery.prefix === '/' ? ALL_PAGES.slice(0, 10) : [],
                products: [],
                partners: parsedQuery.prefix === '@' ? cachedPartners.slice(0, 10) : [],
                orders: parsedQuery.prefix === '#' ? cachedOrders.slice(0, 10) : [],
            };
        }

        const pages = (!parsedQuery.forcedTab || parsedQuery.forcedTab === 'pages')
            ? ALL_PAGES.filter((pg) => matchesTokens(pg._norm, tokens)).slice(0, 6)
            : [];

        const products = (!parsedQuery.forcedTab || parsedQuery.forcedTab === 'products')
            ? indexedProducts
                .filter((entry) => matchesTokens(entry.fullNorm, tokens))
                .map((entry) => ({
                    item: entry.item,
                    score: scoreMatch(entry.nameNorm, entry.fullNorm, queryNorm),
                }))
                .sort((a, b) => b.score - a.score)
                .slice(0, 7)
                .map((x) => x.item)
            : [];

        const partners = (!parsedQuery.forcedTab || parsedQuery.forcedTab === 'partners')
            ? indexedPartners
                .filter((entry) => matchesTokens(entry.fullNorm, tokens))
                .map((entry) => ({
                    item: entry.item,
                    score: scoreMatch(entry.nameNorm, entry.fullNorm, queryNorm),
                }))
                .sort((a, b) => b.score - a.score)
                .slice(0, 6)
                .map((x) => x.item)
            : [];

        const orders = (!parsedQuery.forcedTab || parsedQuery.forcedTab === 'orders')
            ? indexedOrders
                .filter((entry) => matchesTokens(entry.fullNorm, tokens))
                .slice(0, 6)
                .map((x) => x.item)
            : [];

        return { pages, products, partners, orders };
    }, [parsedQuery, searchTokens, cachedPartners, cachedOrders, indexedProducts, indexedPartners, indexedOrders]);

    // Fast background remote query (80ms debounce + AbortController)
    useEffect(() => {
        const searchText = parsedQuery.text;
        if (!isOpen || !searchText || parsedQuery.forcedTab === 'pages') {
            setRemoteOrders([]);
            setRemoteProducts(null);
            setRemotePartners(null);
            setSearchingRemote(false);
            return;
        }

        if (abortRef.current) abortRef.current.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        const timer = setTimeout(async () => {
            setSearchingRemote(true);
            try {
                const reqs = [];
                const wantOrders = !parsedQuery.forcedTab || parsedQuery.forcedTab === 'orders';
                const wantProds = (!parsedQuery.forcedTab || parsedQuery.forcedTab === 'products') && cachedProducts.length === 0;
                const wantParts = (!parsedQuery.forcedTab || parsedQuery.forcedTab === 'partners') && cachedPartners.length === 0;

                if (wantOrders) {
                    reqs.push({ key: 'orders', promise: axios.get('/api/orders', { params: { search: searchText, limit: 8 }, signal: controller.signal }) });
                }
                if (wantProds) {
                    reqs.push({ key: 'products', promise: axios.get('/api/products', { params: { search: searchText, limit: 6 }, signal: controller.signal }) });
                }
                if (wantParts) {
                    reqs.push({ key: 'partners', promise: axios.get('/api/partners', { params: { search: searchText, limit: 6 }, signal: controller.signal }) });
                }

                if (reqs.length === 0) {
                    setSearchingRemote(false);
                    return;
                }

                const settled = await Promise.allSettled(reqs.map((r) => r.promise));
                if (controller.signal.aborted) return;

                settled.forEach((res, idx) => {
                    if (res.status !== 'fulfilled') return;
                    const key = reqs[idx].key;
                    const list = extractList(res.value?.data);
                    if (key === 'orders') setRemoteOrders(list);
                    if (key === 'products') setRemoteProducts(list);
                    if (key === 'partners') setRemotePartners(list);
                });
            } catch {
                // ignore aborted
            } finally {
                if (!controller.signal.aborted) {
                    setSearchingRemote(false);
                }
            }
        }, 80);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [parsedQuery.text, parsedQuery.forcedTab, isOpen, cachedProducts.length, cachedPartners.length]);

    const mergedResults = useMemo(() => {
        const products = localMatches.products.length > 0 ? localMatches.products : (remoteProducts || []);
        const partners = localMatches.partners.length > 0 ? localMatches.partners : (remotePartners || []);

        const orderMap = new Map();
        for (const o of localMatches.orders) orderMap.set(o.id, o);
        for (const o of remoteOrders) {
            if (!orderMap.has(o.id)) orderMap.set(o.id, o);
        }
        const orders = Array.from(orderMap.values()).slice(0, 7);

        return {
            pages: localMatches.pages,
            products,
            partners,
            orders,
        };
    }, [localMatches, remoteProducts, remotePartners, remoteOrders]);

    // Build flat navigable list
    const flatItems = useMemo(() => {
        if (!parsedQuery.raw) return [];
        const items = [];
        if (calcResult) {
            items.push({ kind: 'calc', key: 'calc-result', data: calcResult });
        }
        if (effectiveTab === 'all' || effectiveTab === 'pages') {
            mergedResults.pages.forEach((p) => items.push({ kind: 'page', key: `page-${p.path}`, data: p }));
        }
        if (effectiveTab === 'all' || effectiveTab === 'products') {
            mergedResults.products.forEach((p) => items.push({ kind: 'product', key: `prod-${p.id}`, data: p }));
        }
        if (effectiveTab === 'all' || effectiveTab === 'partners') {
            mergedResults.partners.forEach((pt) => items.push({ kind: 'partner', key: `part-${pt.id}`, data: pt }));
        }
        if (effectiveTab === 'all' || effectiveTab === 'orders') {
            mergedResults.orders.forEach((o) => items.push({ kind: 'order', key: `ord-${o.id}`, data: o }));
        }
        return items;
    }, [parsedQuery.raw, calcResult, effectiveTab, mergedResults]);

    useEffect(() => {
        setActiveIndex(0);
    }, [query, effectiveTab]);

    const activeEntry = flatItems[activeIndex] || flatItems[0] || null;

    // Lazy-fetch full order details when hovering/selecting an order in Split Preview
    useEffect(() => {
        if (!isOpen || !activeEntry || activeEntry.kind !== 'order') return;
        const ord = activeEntry.data;
        if (!ord?.id) return;
        if (Array.isArray(ord.details) && ord.details.length > 0) return;
        if (memoryCache.orderDetails.has(ord.id)) {
            setPreviewOrderDetails((prev) => (prev[ord.id] ? prev : { ...prev, [ord.id]: memoryCache.orderDetails.get(ord.id) }));
            return;
        }

        let cancelled = false;
        axios.get(`/api/orders/${ord.id}`)
            .then((res) => {
                if (cancelled || !res.data) return;
                memoryCache.orderDetails.set(ord.id, res.data);
                setPreviewOrderDetails((prev) => ({ ...prev, [ord.id]: res.data }));
            })
            .catch(() => {});

        return () => { cancelled = true; };
    }, [isOpen, activeEntry]);

    const recordRecent = useCallback((entry) => {
        if (!entry || entry.kind === 'calc') return;
        let rec = null;
        if (entry.kind === 'page') {
            rec = { kind: 'page', id: entry.data.path, label: entry.data.label, sub: entry.data.section, data: { path: entry.data.path, label: entry.data.label, section: entry.data.section } };
        } else if (entry.kind === 'product') {
            rec = { kind: 'product', id: entry.data.id, label: entry.data.name, sub: `${formatNumber(entry.data.sale_price || 0)}đ`, data: { id: entry.data.id, name: entry.data.name, sale_price: entry.data.sale_price } };
        } else if (entry.kind === 'partner') {
            rec = { kind: 'partner', id: entry.data.id, label: entry.data.name, sub: entry.data.phone || (entry.data.is_customer ? 'Khách hàng' : 'NCC'), data: { id: entry.data.id, name: entry.data.name, phone: entry.data.phone } };
        } else if (entry.kind === 'order') {
            const code = String(entry.data.display_id || entry.data.order_id || entry.data.id).replace(/^#/, '');
            rec = { kind: 'order', id: entry.data.id, label: `#${code}`, sub: entry.data.partner_name || 'Khách lẻ', data: { id: entry.data.id, display_id: code, partner_name: entry.data.partner_name, total_amount: entry.data.total_amount } };
        }
        if (!rec) return;
        setRecents((prev) => {
            const next = [rec, ...prev.filter((r) => !(r.kind === rec.kind && r.id === rec.id))].slice(0, MAX_RECENTS);
            saveRecents(next);
            return next;
        });
    }, []);

    const handleCopyCalc = useCallback(async (val) => {
        try {
            await navigator.clipboard.writeText(String(val));
            setCopiedCalc(true);
            setTimeout(() => setCopiedCalc(false), 1600);
        } catch {}
    }, []);

    const handleCopyOrderImage = useCallback(async (order, e) => {
        e?.stopPropagation?.();
        if (!order?.id || copyingOrderId === order.id) return;
        setCopyingOrderId(order.id);
        try {
            let fullOrder = previewOrderDetails[order.id] || memoryCache.orderDetails.get(order.id) || order;
            if (!Array.isArray(fullOrder.details) || fullOrder.details.length === 0) {
                const res = await axios.get(`/api/orders/${order.id}`);
                if (res.data) {
                    fullOrder = res.data;
                    memoryCache.orderDetails.set(order.id, fullOrder);
                    setPreviewOrderDetails((prev) => ({ ...prev, [order.id]: fullOrder }));
                }
            }
            await copyOrderImageToClipboard(fullOrder, { orderType: fullOrder.type || 'Sale' });
            setCopiedOrderId(order.id);
            setTimeout(() => setCopiedOrderId((cur) => (cur === order.id ? null : cur)), 2200);
        } catch (err) {
            console.error('Copy order image from search failed:', err);
        } finally {
            setCopyingOrderId(null);
        }
    }, [copyingOrderId, previewOrderDetails]);

    const handleOpenPartnerProfile = useCallback((part, e) => {
        e?.stopPropagation?.();
        if (!part?.id) return;
        recordRecent({ kind: 'partner', data: part });
        try {
            localStorage.setItem('selected_partner_id', String(part.id));
        } catch {}
        onClose?.();
        navigate('/partner-profile');
    }, [navigate, onClose, recordRecent]);

    const handleOpenPosWithPartner = useCallback((part, e) => {
        e?.stopPropagation?.();
        if (!part?.id) return;
        recordRecent({ kind: 'partner', data: part });
        onClose?.();
        navigate(`/pos?partner_id=${part.id}`);
    }, [navigate, onClose, recordRecent]);

    const handleSelectItem = useCallback((entry) => {
        if (!entry) return;
        if (entry.kind === 'calc') {
            handleCopyCalc(entry.data.value);
            return;
        }
        recordRecent(entry);
        onClose?.();
        if (entry.kind === 'page') {
            navigate(entry.data.path);
        } else if (entry.kind === 'product') {
            navigate('/products', { state: { search: entry.data.name } });
        } else if (entry.kind === 'partner') {
            navigate('/partners', { state: { search: entry.data.name } });
        } else if (entry.kind === 'order') {
            onOpenOrder?.(entry.data);
        }
    }, [navigate, onClose, onOpenOrder, recordRecent, handleCopyCalc]);

    const handleRemoveRecent = (rec, e) => {
        e.stopPropagation();
        setRecents((prev) => {
            const next = prev.filter((r) => !(r.kind === rec.kind && r.id === rec.id));
            saveRecents(next);
            return next;
        });
    };

    const handleClearRecents = () => {
        setRecents([]);
        saveRecents([]);
    };

    // Keyboard navigation
    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onClose?.();
            return;
        }
        if (e.key === 'Tab' && parsedQuery.raw && !parsedQuery.forcedTab) {
            e.preventDefault();
            const curIdx = FILTER_TABS.findIndex((t) => t.id === activeTab);
            const nextIdx = (curIdx + (e.shiftKey ? FILTER_TABS.length - 1 : 1)) % FILTER_TABS.length;
            setActiveTab(FILTER_TABS[nextIdx].id);
            return;
        }
        if (flatItems.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => {
                const next = (prev + 1) % flatItems.length;
                listRef.current?.querySelector(`[data-idx="${next}"]`)?.scrollIntoView({ block: 'nearest' });
                return next;
            });
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) => {
                const next = (prev - 1 + flatItems.length) % flatItems.length;
                listRef.current?.querySelector(`[data-idx="${next}"]`)?.scrollIntoView({ block: 'nearest' });
                return next;
            });
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const target = flatItems[activeIndex] || flatItems[0];
            if (target) handleSelectItem(target);
        }
    };

    const sectionsToRender = useMemo(() => {
        if (!parsedQuery.raw) return [];
        const sections = [];
        let cursor = calcResult ? 1 : 0;

        if ((effectiveTab === 'all' || effectiveTab === 'pages') && mergedResults.pages.length > 0) {
            sections.push({
                id: 'pages',
                title: 'Trang & Chức năng',
                items: mergedResults.pages.map((d) => ({ kind: 'page', data: d, flatIdx: cursor++ })),
            });
        }
        if ((effectiveTab === 'all' || effectiveTab === 'products') && mergedResults.products.length > 0) {
            sections.push({
                id: 'products',
                title: 'Sản phẩm',
                items: mergedResults.products.map((d) => ({ kind: 'product', data: d, flatIdx: cursor++ })),
            });
        }
        if ((effectiveTab === 'all' || effectiveTab === 'partners') && mergedResults.partners.length > 0) {
            sections.push({
                id: 'partners',
                title: 'Đối tác & Khách hàng',
                items: mergedResults.partners.map((d) => ({ kind: 'partner', data: d, flatIdx: cursor++ })),
            });
        }
        if ((effectiveTab === 'all' || effectiveTab === 'orders') && mergedResults.orders.length > 0) {
            sections.push({
                id: 'orders',
                title: 'Hóa đơn & Giao dịch',
                items: mergedResults.orders.map((d) => ({ kind: 'order', data: d, flatIdx: cursor++ })),
            });
        }
        return sections;
    }, [parsedQuery.raw, calcResult, effectiveTab, mergedResults]);

    const tabCounts = {
        all:
            mergedResults.pages.length +
            mergedResults.products.length +
            mergedResults.partners.length +
            mergedResults.orders.length,
        pages: mergedResults.pages.length,
        products: mergedResults.products.length,
        partners: mergedResults.partners.length,
        orders: mergedResults.orders.length,
    };

    const showSplitPreview = Boolean(parsedQuery.raw && activeEntry && activeEntry.kind !== 'calc');

    const initialDelta = isOpen ? computeMorphDelta() : morphDelta;
    const activeDelta = initialDelta.hasAnchor ? initialDelta : morphDelta;

    const renderPreviewPane = () => {
        if (!activeEntry || activeEntry.kind === 'calc') return null;

        if (activeEntry.kind === 'product') {
            const p = activeEntry.data;
            return (
                <div className="flex flex-col h-full justify-between gap-4">
                    <div className="space-y-3">
                        <div className="flex items-start gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                                <Sprout size={21} strokeWidth={2.3} />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[9.5px] font-black uppercase tracking-wider text-primary">Sản phẩm</span>
                                <h5 className="text-sm font-black text-slate-900 dark:text-white leading-snug break-words">
                                    {p.name}
                                </h5>
                            </div>
                        </div>

                        {/* Price & Stock grid */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08]">
                                <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 block">Giá bán lẻ</span>
                                <span className="text-sm font-black text-primary tabular-nums mt-0.5 block">
                                    {formatCurrency(p.sale_price || 0)}
                                </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08]">
                                <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 block">Tồn kho</span>
                                <span className={cn(
                                    'text-sm font-black tabular-nums mt-0.5 block',
                                    (p.stock || 0) <= 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'
                                )}>
                                    {formatNumber(p.stock ?? 0)} <span className="text-[11px] font-bold text-slate-400">{p.unit || 'cái'}</span>
                                </span>
                            </div>
                        </div>

                        {/* Extra metadata */}
                        <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 bg-white/60 dark:bg-white/[0.03] rounded-xl p-3 border border-black/[0.05] dark:border-white/[0.06]">
                            {p.bulk_price > 0 && (
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-400 font-semibold">Giá sỉ:</span>
                                    <span className="font-extrabold tabular-nums">{formatCurrency(p.bulk_price)}</span>
                                </div>
                            )}
                            {(p.sku || p.barcode) && (
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-400 font-semibold">Mã / Barcode:</span>
                                    <span className="font-mono font-bold truncate">{p.sku || p.barcode}</span>
                                </div>
                            )}
                            {p.secondary_unit && p.multiplier > 1 && (
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-400 font-semibold">Quy cách:</span>
                                    <span className="font-bold">1 {p.secondary_unit} = {p.multiplier} {p.unit}</span>
                                </div>
                            )}
                            {p.brand && (
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-400 font-semibold">Thương hiệu:</span>
                                    <span className="font-bold truncate">{p.brand}</span>
                                </div>
                            )}
                            {p.active_ingredient && (
                                <div className="pt-1 border-t border-black/[0.05] dark:border-white/[0.06]">
                                    <span className="text-slate-400 font-semibold block text-[10px]">Hoạt chất:</span>
                                    <span className="font-semibold italic text-slate-700 dark:text-slate-200">{p.active_ingredient}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                        <button
                            type="button"
                            onClick={() => handleSelectItem(activeEntry)}
                            className="w-full py-2 px-3 rounded-xl bg-primary text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                        >
                            <Package size={14} strokeWidth={2.4} />
                            <span>Mở trong Danh mục</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                recordRecent(activeEntry);
                                onClose?.();
                                navigate('/pos');
                            }}
                            className="w-full py-1.5 px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.07] hover:bg-primary/12 hover:text-primary text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <ShoppingCart size={13} strokeWidth={2.3} />
                            <span>Đi tới Bán hàng (POS)</span>
                        </button>
                    </div>
                </div>
            );
        }

        if (activeEntry.kind === 'partner') {
            const pt = activeEntry.data;
            const debtVal = pt.debt_balance ?? pt.debt ?? 0;
            return (
                <div className="flex flex-col h-full justify-between gap-4">
                    <div className="space-y-3">
                        <div className="flex items-start gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                                <Users size={21} strokeWidth={2.3} />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[9.5px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-400">
                                    {pt.is_customer ? 'Khách hàng' : 'Nhà cung cấp'}
                                </span>
                                <h5 className="text-sm font-black text-slate-900 dark:text-white leading-snug break-words">
                                    {pt.name}
                                </h5>
                            </div>
                        </div>

                        <div className="p-3 rounded-xl bg-white/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08]">
                            <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 block">Dư nợ hiện tại</span>
                            <span className={cn(
                                'text-lg font-black tabular-nums mt-0.5 block',
                                debtVal > 0 ? 'text-rose-600 dark:text-rose-400' : debtVal < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'
                            )}>
                                {formatCurrency(debtVal)}
                            </span>
                        </div>

                        <div className="space-y-2 text-[11.5px] text-slate-600 dark:text-slate-300 bg-white/60 dark:bg-white/[0.03] rounded-xl p-3 border border-black/[0.05] dark:border-white/[0.06]">
                            <div className="flex items-center gap-2">
                                <Phone size={13} className="text-slate-400 shrink-0" />
                                <span className="font-bold tabular-nums">{pt.phone || 'Chưa có SĐT'}</span>
                            </div>
                            <div className="flex items-start gap-2">
                                <MapPin size={13} className="text-slate-400 shrink-0 mt-0.5" />
                                <span className="font-medium leading-snug">{pt.address || 'Chưa có địa chỉ'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                        <button
                            type="button"
                            onClick={(e) => handleOpenPartnerProfile(pt, e)}
                            className="w-full py-2 px-3 rounded-xl bg-primary text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                        >
                            <BookOpen size={14} strokeWidth={2.4} />
                            <span>Mở Hồ sơ công nợ</span>
                        </button>
                        {pt.is_customer && (
                            <button
                                type="button"
                                onClick={(e) => handleOpenPosWithPartner(pt, e)}
                                className="w-full py-1.5 px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.07] hover:bg-primary/12 hover:text-primary text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <ShoppingCart size={13} strokeWidth={2.3} />
                                <span>Tạo đơn bán cho khách</span>
                            </button>
                        )}
                    </div>
                </div>
            );
        }

        if (activeEntry.kind === 'order') {
            const ord = previewOrderDetails[activeEntry.data.id] || activeEntry.data;
            const code = String(ord.display_id || ord.order_id || ord.id || '').replace(/^#/, '');
            const dObj = ord.date ? new Date(ord.date) : null;
            const dateStr = dObj && !Number.isNaN(dObj.getTime())
                ? `${dObj.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} • ${dObj.toLocaleDateString('vi-VN')}`
                : '';
            const details = Array.isArray(ord.details) ? ord.details : [];
            const isCopying = copyingOrderId === ord.id;
            const isCopied = copiedOrderId === ord.id;

            return (
                <div className="flex flex-col h-full justify-between gap-3">
                    <div className="space-y-3 min-h-0 flex-1 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <span className="text-[9.5px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                    {ord.type === 'Purchase' ? 'Đơn nhập hàng' : 'Hóa đơn bán hàng'}
                                </span>
                                <h5 className="text-sm font-black text-slate-900 dark:text-white leading-tight mt-0.5">
                                    #{code}
                                </h5>
                                {dateStr && (
                                    <span className="text-[10.5px] font-semibold text-slate-400 tabular-nums block mt-0.5">
                                        {dateStr}
                                    </span>
                                )}
                            </div>
                            <span className={cn(
                                'text-[9.5px] font-extrabold px-2 py-0.5 rounded-full uppercase shrink-0',
                                ord.payment_method === 'Debt'
                                    ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                                    : ord.payment_method === 'Transfer'
                                        ? 'bg-blue-500/12 text-blue-600 dark:text-blue-400'
                                        : 'bg-primary/12 text-primary'
                            )}>
                                {ord.payment_method === 'Debt' ? 'Ghi nợ' : ord.payment_method === 'Transfer' ? 'CK' : 'Tiền mặt'}
                            </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
                            <div className="min-w-0">
                                <span className="text-[9px] font-extrabold uppercase text-slate-400 block">Đối tác</span>
                                <span className="text-xs font-black text-slate-900 dark:text-white uppercase truncate block">
                                    {ord.partner_name || 'Khách lẻ'}
                                </span>
                            </div>
                            <div className="text-right shrink-0 ml-2">
                                <span className="text-[9px] font-extrabold uppercase text-slate-400 block">Tổng tiền</span>
                                <span className="text-sm font-black text-primary tabular-nums">
                                    {formatCurrency(ord.total_amount || 0)}
                                </span>
                            </div>
                        </div>

                        {/* Items preview */}
                        <div className="flex-1 min-h-[72px] max-h-[155px] overflow-y-auto custom-scrollbar rounded-xl bg-white/60 dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] p-2.5 space-y-1.5">
                            <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 block">
                                Sản phẩm ({details.length || '...'})
                            </span>
                            {details.length === 0 ? (
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 py-2">
                                    <Loader2 size={12} className="animate-spin" />
                                    <span>Đang tải chi tiết món...</span>
                                </div>
                            ) : (
                                details.slice(0, 6).map((it, idx) => (
                                    <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                                            {it.product_name || it.product?.name || 'Sản phẩm'}
                                        </span>
                                        <span className="font-extrabold text-primary tabular-nums shrink-0">
                                            ×{formatNumber(it.quantity || 1)}
                                        </span>
                                    </div>
                                ))
                            )}
                            {details.length > 6 && (
                                <div className="text-[10px] font-bold text-slate-400 text-center pt-0.5">
                                    +{details.length - 6} mặt hàng khác
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                        <button
                            type="button"
                            onClick={(e) => handleCopyOrderImage(ord, e)}
                            disabled={isCopying}
                            className={cn(
                                'w-full py-2 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer',
                                isCopied
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-primary text-white hover:opacity-95'
                            )}
                        >
                            {isCopying ? (
                                <Loader2 size={14} className="animate-spin" />
                            ) : isCopied ? (
                                <Check size={14} strokeWidth={2.8} />
                            ) : (
                                <Camera size={14} strokeWidth={2.3} />
                            )}
                            <span>{isCopied ? 'Đã copy ảnh gửi Zalo!' : 'Copy ảnh hóa đơn Zalo'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSelectItem(activeEntry)}
                            className="w-full py-1.5 px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.07] hover:bg-primary/12 hover:text-primary text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <FileText size={13} strokeWidth={2.3} />
                            <span>Mở chi tiết / Sửa đơn</span>
                        </button>
                    </div>
                </div>
            );
        }

        // page preview
        const pg = activeEntry.data;
        const Icon = pg.icon || Compass;
        return (
            <div className="flex flex-col h-full justify-between gap-4">
                <div className="space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center">
                        <Icon size={24} strokeWidth={2.2} />
                    </div>
                    <div>
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-primary">
                            {pg.section}
                        </span>
                        <h5 className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                            {pg.label}
                        </h5>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                            {pg.desc}
                        </p>
                    </div>
                    <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                        {pg.path}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => handleSelectItem(activeEntry)}
                    className="w-full py-2 px-3 rounded-xl bg-primary text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                    <span>Đi tới trang</span>
                    <ArrowRight size={14} strokeWidth={2.5} />
                </button>
            </div>
        );
    };

    return (
        <Portal zIndex={99999}>
            <AnimatePresence>
                {isOpen && (
                    <div
                        className="fixed inset-0 z-[99999] flex items-start justify-center pt-[10vh] px-4 select-none no-print"
                        style={{ contain: 'layout style' }}
                    >
                        {/* Smooth GPU-composited Backdrop */}
                        <m.div
                            key="global-search-backdrop"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            onClick={() => onClose?.()}
                            className="fixed inset-0 bg-slate-950/30 dark:bg-black/55 backdrop-blur-[2px] transform-gpu"
                            style={{ willChange: 'opacity' }}
                        />

                        {/* Origin-Morphing Search Card */}
                        <m.div
                            key="global-search-card"
                            initial={{
                                x: activeDelta.x,
                                y: activeDelta.y,
                                scale: activeDelta.hasAnchor ? 0.14 : 0.94,
                                opacity: 0,
                            }}
                            animate={{
                                x: 0,
                                y: 0,
                                scale: 1,
                                opacity: 1,
                            }}
                            exit={{
                                x: activeDelta.x,
                                y: activeDelta.y,
                                scale: activeDelta.hasAnchor ? 0.14 : 0.95,
                                opacity: 0,
                                transition: {
                                    duration: 0.22,
                                    ease: [0.4, 0, 0.2, 1],
                                    opacity: { duration: 0.16, ease: 'easeIn' },
                                },
                            }}
                            transition={{
                                type: 'spring',
                                stiffness: 360,
                                damping: 29,
                                mass: 0.78,
                                opacity: { duration: 0.15, ease: 'easeOut' },
                            }}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={handleKeyDown}
                            style={{
                                ...popoverGlassStyle,
                                willChange: 'transform, opacity',
                                transformOrigin: 'center center',
                            }}
                            className={cn(
                                'relative z-10 w-full rounded-[26px] border shadow-[0_24px_70px_-16px_rgba(0,0,0,0.38)] overflow-hidden flex flex-col cursor-default text-slate-900 dark:text-slate-100 transform-gpu transition-[max-width] duration-200',
                                showSplitPreview ? 'max-w-4xl' : 'max-w-2xl',
                                !isGlass && 'bg-[var(--card-bg,#fbf9f4)] dark:bg-[#141816] border-black/10 dark:border-white/12'
                            )}
                        >
                            {/* Search Input Bar */}
                            <div className="flex items-center gap-3 px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                                <div className="w-9 h-9 rounded-xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                                    {searchingRemote ? (
                                        <Loader2 size={18} className="animate-spin" />
                                    ) : (
                                        <Search size={18} strokeWidth={2.5} />
                                    )}
                                </div>

                                {/* Smart prefix pill indicator */}
                                {parsedQuery.prefix && (
                                    <span className={cn(
                                        'px-2 py-0.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider shrink-0',
                                        parsedQuery.prefix === '#'
                                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                            : parsedQuery.prefix === '@'
                                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                                                : 'bg-primary/15 text-primary'
                                    )}>
                                        {parsedQuery.prefix === '#' ? '# Hóa đơn' : parsedQuery.prefix === '@' ? '@ Đối tác' : '/ Trang'}
                                    </span>
                                )}

                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Tìm mọi thứ, tính nhẩm (15*45k), hoặc gõ # đơn, @ khách, / trang..."
                                    className="flex-1 min-w-0 bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-[15px] font-semibold border-none outline-none focus:ring-0"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setQuery('');
                                            inputRef.current?.focus();
                                        }}
                                        className="w-7 h-7 rounded-lg bg-black/[0.045] dark:bg-white/[0.08] hover:bg-black/[0.09] text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                        title="Xóa từ khóa"
                                    >
                                        <X size={14} strokeWidth={2.5} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08] text-[10px] font-extrabold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white uppercase tracking-wider shrink-0 transition-colors cursor-pointer"
                                >
                                    <span>ESC</span>
                                </button>
                            </div>

                            {/* Category Filter Tabs (shown when searching without prefix lock) */}
                            {parsedQuery.raw && !parsedQuery.forcedTab && (
                                <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-black/[0.05] dark:border-white/[0.06] overflow-x-auto no-scrollbar">
                                    {FILTER_TABS.map((tab) => {
                                        const isActive = effectiveTab === tab.id;
                                        const count = tabCounts[tab.id];
                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setActiveTab(tab.id)}
                                                className={cn(
                                                    'px-3 py-1 rounded-full text-[11px] font-extrabold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer',
                                                    isActive
                                                        ? 'bg-primary text-white shadow-xs'
                                                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-primary/10 hover:text-primary'
                                                )}
                                            >
                                                <span>{tab.label}</span>
                                                <span className={cn(
                                                    'text-[10px] px-1.5 py-0.2 rounded-full tabular-nums',
                                                    isActive ? 'bg-white/20 text-white' : 'bg-black/[0.06] dark:bg-white/[0.08] text-slate-500 dark:text-slate-400'
                                                )}>
                                                    {count}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Body (Single column when idle, Split-pane when searching with results) */}
                            <div className={cn(
                                'min-h-0 flex-1',
                                showSplitPreview ? 'grid grid-cols-1 md:grid-cols-[1fr_285px]' : 'block'
                            )}>
                                {/* Left / Main List */}
                                <div ref={listRef} className="p-4 sm:p-5 max-h-[58vh] overflow-y-auto custom-scrollbar space-y-5">
                                    {/* Empty Query -> Recents + Quick Links */}
                                    {!parsedQuery.raw && (
                                        <>
                                            {recents.length > 0 && (
                                                <div>
                                                    <div className="flex items-center justify-between mb-2 px-1">
                                                        <h4 className="text-[10px] font-black uppercase tracking-[0.18em] text-primary flex items-center gap-1.5">
                                                            <Clock size={11} strokeWidth={2.8} />
                                                            Mở gần đây
                                                        </h4>
                                                        <button
                                                            type="button"
                                                            onClick={handleClearRecents}
                                                            className="text-[10px] font-bold text-slate-400 hover:text-rose-500 flex items-center gap-1 transition-colors cursor-pointer"
                                                        >
                                                            <Trash2 size={10} />
                                                            Xóa hết
                                                        </button>
                                                    </div>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {recents.map((rec) => (
                                                            <button
                                                                key={`${rec.kind}-${rec.id}`}
                                                                type="button"
                                                                onClick={() => handleSelectItem({ kind: rec.kind, data: rec.data })}
                                                                className="group inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl bg-white/75 dark:bg-white/[0.05] hover:bg-primary/10 border border-black/[0.06] dark:border-white/[0.08] hover:border-primary/30 text-left transition-all cursor-pointer max-w-[240px]"
                                                            >
                                                                <span className={cn(
                                                                    'w-5 h-5 rounded-lg flex items-center justify-center shrink-0 text-[10px]',
                                                                    rec.kind === 'order' ? 'bg-amber-500/15 text-amber-600' :
                                                                    rec.kind === 'partner' ? 'bg-sky-500/15 text-sky-600' :
                                                                    'bg-primary/12 text-primary'
                                                                )}>
                                                                    {rec.kind === 'order' ? <FileText size={11} /> :
                                                                     rec.kind === 'partner' ? <Users size={11} /> :
                                                                     rec.kind === 'product' ? <Sprout size={11} /> :
                                                                     <Compass size={11} />}
                                                                </span>
                                                                <span className="text-[11.5px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                                                    {rec.label}
                                                                </span>
                                                                <span
                                                                    role="button"
                                                                    tabIndex={-1}
                                                                    onClick={(e) => handleRemoveRecent(rec, e)}
                                                                    className="w-4 h-4 rounded-md hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                                                                    title="Xóa khỏi gần đây"
                                                                >
                                                                    <X size={10} strokeWidth={2.8} />
                                                                </span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            <div>
                                                <div className="flex items-center justify-between mb-2.5 px-1">
                                                    <h4 className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">
                                                        Liên kết nhanh
                                                    </h4>
                                                    <span className="text-[10px] font-semibold text-slate-400 hidden sm:inline">
                                                        Mẹo: gõ <strong className="text-slate-600 dark:text-slate-300">#</strong> tìm đơn • <strong className="text-slate-600 dark:text-slate-300">@</strong> tìm khách • <strong className="text-slate-600 dark:text-slate-300">/</strong> tìm trang
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                                    {QUICK_LINKS.map((item) => {
                                                        const Icon = item.icon;
                                                        return (
                                                            <button
                                                                key={item.path}
                                                                type="button"
                                                                onClick={() => handleSelectItem({ kind: 'page', data: { path: item.path, label: item.label, section: 'Nhanh' } })}
                                                                className="flex flex-col p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] hover:bg-primary/10 dark:hover:bg-primary/18 border border-black/[0.06] dark:border-white/[0.08] hover:border-primary/30 text-left transition-all group cursor-pointer"
                                                            >
                                                                <div className="w-8 h-8 rounded-xl bg-primary/10 dark:bg-primary/20 text-primary flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
                                                                    <Icon size={16} strokeWidth={2.3} />
                                                                </div>
                                                                <span className="font-black uppercase tracking-wide text-[11.5px] text-slate-900 dark:text-white group-hover:text-primary transition-colors">
                                                                    {item.label}
                                                                </span>
                                                                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                                                    {item.desc}
                                                                </span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </>
                                    )}

                                    {/* Instant Calculator Banner */}
                                    {calcResult && (
                                        <button
                                            data-idx={0}
                                            type="button"
                                            onMouseEnter={() => setActiveIndex(0)}
                                            onClick={() => handleCopyCalc(calcResult.value)}
                                            className={cn(
                                                'w-full p-4 rounded-2xl border flex items-center justify-between gap-4 text-left transition-all cursor-pointer',
                                                activeIndex === 0
                                                    ? 'bg-gradient-to-r from-primary/15 via-primary/8 to-white/70 dark:from-primary/25 dark:via-primary/10 dark:to-white/[0.04] border-primary/35 shadow-sm'
                                                    : 'bg-white/70 dark:bg-white/[0.04] border-black/[0.07] dark:border-white/[0.08]'
                                            )}
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0 shadow-xs">
                                                    <Calculator size={19} strokeWidth={2.3} />
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary block">
                                                        Tính nhẩm nhanh • {calcResult.expression}
                                                    </span>
                                                    <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums leading-tight block mt-0.5">
                                                        = {formatNumber(calcResult.value)}
                                                    </span>
                                                </div>
                                            </div>
                                            <span className={cn(
                                                'px-3 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 shrink-0 transition-colors',
                                                copiedCalc
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-primary/12 text-primary'
                                            )}>
                                                {copiedCalc ? <Check size={13} strokeWidth={3} /> : <Copy size={13} strokeWidth={2.4} />}
                                                <span>{copiedCalc ? 'Đã copy' : 'Enter copy'}</span>
                                            </span>
                                        </button>
                                    )}

                                    {/* No results */}
                                    {parsedQuery.raw && !calcResult && !searchingRemote && sectionsToRender.length === 0 && (
                                        <div className="text-center py-10">
                                            <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold">
                                                Không tìm thấy kết quả phù hợp cho "{query}"
                                            </p>
                                            <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">
                                                Thử gõ không dấu, phép tính (15*45k), hoặc # mã đơn, @ khách hàng
                                            </p>
                                        </div>
                                    )}

                                    {/* Search Result Sections */}
                                    {parsedQuery.raw && sectionsToRender.map((sec) => (
                                        <div key={sec.id}>
                                            <h4 className="text-[10px] font-black uppercase tracking-[0.18em] text-primary mb-2 px-1">
                                                {sec.title} ({sec.items.length})
                                            </h4>
                                            <div className="space-y-1">
                                                {sec.items.map((entry) => {
                                                    const isFocused = entry.flatIdx === activeIndex;

                                                    if (entry.kind === 'page') {
                                                        const pg = entry.data;
                                                        const Icon = pg.icon || Compass;
                                                        return (
                                                            <button
                                                                key={`pg-${pg.path}`}
                                                                data-idx={entry.flatIdx}
                                                                type="button"
                                                                onMouseEnter={() => setActiveIndex(entry.flatIdx)}
                                                                onClick={() => handleSelectItem(entry)}
                                                                className={cn(
                                                                    'w-full flex items-center justify-between px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer group',
                                                                    isFocused
                                                                        ? 'bg-primary/12 dark:bg-primary/20 border-primary/30'
                                                                        : 'bg-white/60 dark:bg-white/[0.03] border-black/[0.05] dark:border-white/[0.06] hover:bg-primary/[0.07]'
                                                                )}
                                                            >
                                                                <div className="flex items-center gap-3 min-w-0">
                                                                    <div className={cn(
                                                                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                                                                        isFocused ? 'bg-primary text-white' : 'bg-primary/10 text-primary'
                                                                    )}>
                                                                        <Icon size={17} strokeWidth={2.3} />
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <p className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                                                                            <HighlightText text={pg.label} tokens={searchTokens} />
                                                                        </p>
                                                                        <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                                            <HighlightText text={pg.desc} tokens={searchTokens} />
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <ArrowRight size={14} className={cn('shrink-0 ml-2 transition-transform', isFocused ? 'text-primary translate-x-0.5' : 'text-slate-400')} />
                                                            </button>
                                                        );
                                                    }

                                                    if (entry.kind === 'product') {
                                                        const prod = entry.data;
                                                        return (
                                                            <button
                                                                key={`prod-${prod.id}`}
                                                                data-idx={entry.flatIdx}
                                                                type="button"
                                                                onMouseEnter={() => setActiveIndex(entry.flatIdx)}
                                                                onClick={() => handleSelectItem(entry)}
                                                                className={cn(
                                                                    'w-full flex items-center justify-between px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer group',
                                                                    isFocused
                                                                        ? 'bg-primary/12 dark:bg-primary/20 border-primary/30'
                                                                        : 'bg-white/60 dark:bg-white/[0.03] border-black/[0.05] dark:border-white/[0.06] hover:bg-primary/[0.07]'
                                                                )}
                                                            >
                                                                <div className="flex items-center gap-3 min-w-0">
                                                                    <div className={cn(
                                                                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                                                                        isFocused ? 'bg-primary text-white' : 'bg-primary/10 text-primary'
                                                                    )}>
                                                                        <Sprout size={17} strokeWidth={2.3} />
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <p className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                                                                            <HighlightText text={prod.name} tokens={searchTokens} />
                                                                        </p>
                                                                        <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                                            Tồn: <strong className="text-slate-700 dark:text-slate-200">{prod.stock ?? 0}</strong> {prod.unit || 'cái'}
                                                                            {prod.active_ingredient ? <> • <HighlightText text={prod.active_ingredient} tokens={searchTokens} /></> : ''}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2 shrink-0 ml-2">
                                                                    <span className="text-xs font-black text-primary tabular-nums">
                                                                        {(prod.sale_price || 0).toLocaleString('vi-VN')}đ
                                                                    </span>
                                                                    <ArrowRight size={14} className={cn('transition-transform', isFocused ? 'text-primary translate-x-0.5' : 'text-slate-400')} />
                                                                </div>
                                                            </button>
                                                        );
                                                    }

                                                    if (entry.kind === 'partner') {
                                                        const part = entry.data;
                                                        const debtVal = part.debt_balance ?? part.debt ?? 0;
                                                        return (
                                                            <button
                                                                key={`part-${part.id}`}
                                                                data-idx={entry.flatIdx}
                                                                type="button"
                                                                onMouseEnter={() => setActiveIndex(entry.flatIdx)}
                                                                onClick={() => handleSelectItem(entry)}
                                                                className={cn(
                                                                    'w-full flex items-center justify-between px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer group',
                                                                    isFocused
                                                                        ? 'bg-primary/12 dark:bg-primary/20 border-primary/30'
                                                                        : 'bg-white/60 dark:bg-white/[0.03] border-black/[0.05] dark:border-white/[0.06] hover:bg-primary/[0.07]'
                                                                )}
                                                            >
                                                                <div className="flex items-center gap-3 min-w-0">
                                                                    <div className={cn(
                                                                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                                                                        isFocused ? 'bg-sky-600 text-white' : 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                                                                    )}>
                                                                        <Users size={17} strokeWidth={2.3} />
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <p className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                                                                            <HighlightText text={part.name} tokens={searchTokens} />
                                                                        </p>
                                                                        <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                                            {part.phone ? <><HighlightText text={part.phone} tokens={searchTokens} /> • </> : ''}
                                                                            {part.is_customer ? 'Khách hàng' : 'NCC'}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                                                    <span className={cn(
                                                                        'text-xs font-black tabular-nums mr-1',
                                                                        debtVal > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-sky-600 dark:text-sky-400'
                                                                    )}>
                                                                        {Number(debtVal).toLocaleString('vi-VN')}đ
                                                                    </span>
                                                                    <span
                                                                        role="button"
                                                                        tabIndex={-1}
                                                                        onClick={(e) => handleOpenPartnerProfile(part, e)}
                                                                        className="w-7 h-7 rounded-lg bg-primary/10 hover:bg-primary text-primary hover:text-white flex items-center justify-center transition-colors"
                                                                        title="Mở Hồ sơ công nợ"
                                                                    >
                                                                        <BookOpen size={13} strokeWidth={2.4} />
                                                                    </span>
                                                                </div>
                                                            </button>
                                                        );
                                                    }

                                                    // order
                                                    const order = entry.data;
                                                    const displayCode = String(order.display_id || order.order_id || order.id || '').replace(/^#/, '');
                                                    const orderDateObj = order.date ? new Date(order.date) : null;
                                                    const orderTimeStr = orderDateObj && !Number.isNaN(orderDateObj.getTime())
                                                        ? `${orderDateObj.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} • ${orderDateObj.toLocaleDateString('vi-VN')}`
                                                        : '';
                                                    const pmLabel =
                                                        order.payment_method === 'Debt'
                                                            ? 'Ghi nợ'
                                                            : order.payment_method === 'Transfer'
                                                                ? 'CK'
                                                                : 'Tiền mặt';
                                                    const isCopying = copyingOrderId === order.id;
                                                    const isCopied = copiedOrderId === order.id;
                                                    return (
                                                        <button
                                                            key={`ord-${order.id}`}
                                                            data-idx={entry.flatIdx}
                                                            type="button"
                                                            onMouseEnter={() => setActiveIndex(entry.flatIdx)}
                                                            onClick={() => handleSelectItem(entry)}
                                                            className={cn(
                                                                'w-full flex items-center justify-between px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer group',
                                                                isFocused
                                                                    ? 'bg-primary/12 dark:bg-primary/20 border-primary/30'
                                                                    : 'bg-white/60 dark:bg-white/[0.03] border-black/[0.05] dark:border-white/[0.06] hover:bg-primary/[0.07]'
                                                            )}
                                                        >
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <div className={cn(
                                                                    'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                                                                    isFocused ? 'bg-amber-500 text-white' : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                                                                )}>
                                                                    <FileText size={17} strokeWidth={2.3} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                        <p className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                                                                            #<HighlightText text={displayCode} tokens={searchTokens} />
                                                                        </p>
                                                                        <span className={cn(
                                                                            'text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase shrink-0',
                                                                            order.payment_method === 'Debt'
                                                                                ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                                                                                : order.payment_method === 'Transfer'
                                                                                    ? 'bg-blue-500/12 text-blue-600 dark:text-blue-400'
                                                                                    : 'bg-primary/12 text-primary'
                                                                        )}>
                                                                            {pmLabel}
                                                                        </span>
                                                                    </div>
                                                                    <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                                        <HighlightText text={order.partner_name || 'Khách lẻ'} tokens={searchTokens} />
                                                                        {orderTimeStr ? ` • ${orderTimeStr}` : ''}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                                                <span className="text-xs font-black text-amber-600 dark:text-amber-400 tabular-nums mr-1">
                                                                    {(order.total_amount || 0).toLocaleString('vi-VN')}đ
                                                                </span>
                                                                <span
                                                                    role="button"
                                                                    tabIndex={-1}
                                                                    onClick={(e) => handleCopyOrderImage(order, e)}
                                                                    className={cn(
                                                                        'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
                                                                        isCopied
                                                                            ? 'bg-emerald-600 text-white'
                                                                            : 'bg-sky-500/12 hover:bg-sky-600 text-sky-600 hover:text-white dark:text-sky-400'
                                                                    )}
                                                                    title="Copy ảnh hóa đơn gửi Zalo"
                                                                >
                                                                    {isCopying ? <Loader2 size={12} className="animate-spin" /> : isCopied ? <Check size={13} strokeWidth={3} /> : <Camera size={13} strokeWidth={2.3} />}
                                                                </span>
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Right Split Preview Pane (Desktop) */}
                                {showSplitPreview && (
                                    <div className="hidden md:flex flex-col p-4 border-l border-black/[0.06] dark:border-white/[0.08] bg-black/[0.018] dark:bg-white/[0.02] max-h-[58vh] overflow-y-auto custom-scrollbar">
                                        {renderPreviewPane()}
                                    </div>
                                )}
                            </div>

                            {/* Compact Keyboard Hint Footer */}
                            <div className="px-5 py-2.5 border-t border-black/[0.05] dark:border-white/[0.07] bg-black/[0.02] dark:bg-white/[0.02] flex items-center justify-between text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                                <div className="flex items-center gap-3">
                                    <span className="flex items-center gap-1">
                                        <kbd className="px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.08] font-mono text-[9.5px] font-bold">↑↓</kbd>
                                        Chọn
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <kbd className="px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.08] font-mono text-[9.5px] font-bold inline-flex items-center">
                                            <CornerDownLeft size={9} />
                                        </kbd>
                                        Mở / Copy
                                    </span>
                                    {parsedQuery.raw && !parsedQuery.forcedTab && (
                                        <span className="hidden sm:flex items-center gap-1">
                                            <kbd className="px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.08] font-mono text-[9.5px] font-bold">Tab</kbd>
                                            Lọc nhóm
                                        </span>
                                    )}
                                </div>
                                <span className="flex items-center gap-1">
                                    <Sparkles size={10} className="text-primary" />
                                    # đơn • @ khách • / trang • 15*45k
                                </span>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
