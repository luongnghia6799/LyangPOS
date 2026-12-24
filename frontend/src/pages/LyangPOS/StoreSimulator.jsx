import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
    Map as MapIcon,
    Pencil,
    Package,
    Navigation,
    Plus,
    Trash2,
    Copy,
    RotateCw,
    Save,
    Sparkles,
    Search,
    Check,
    X,
    Layers,
    Store,
    DoorOpen,
    Square,
    Tag,
    Box,
    Archive,
    ShoppingBasket,
    TreePine,
    Cuboid,
    Grid2X2,
    Paintbrush,
    Eraser,
    PanelLeftClose,
    PanelLeftOpen,
    ZoomIn,
    ZoomOut,
    Undo2,
    Shuffle,
    CheckCircle2,
    AlertCircle,
    MapPin,
    ArrowRight,
} from 'lucide-react';
import Store3DScene from '../../components/store/Store3DScene';
import { useFlatTheme } from '../../utils/cardGlassStyle';
import { cn, removeAccents, playPopSound, playSuccessSound, playTickSound } from '../../lib/utils';
import { useProductData } from '../../queries/useProductData';
import {
    FIXTURE_TYPES,
    FLOOR_TILE_STYLES,
    DEFAULT_STORE_LAYOUT,
    FLOOR_SHAPE_PRESETS,
    generateFloorPresetVoidCells,
    createSampleStoreLayout,
    getCachedStoreLayout,
    setCachedStoreLayout,
    fetchStoreLayoutFromServer,
    saveStoreLayoutToServer,
    optimizePickingOrder,
} from '../../lib/storeLayout';
import Toast from '../../components/widgets/Toast';

const COLOR_SWATCHES = [
    '#10b981', // emerald
    '#2d5016', // agri dark green
    '#3b82f6', // blue
    '#6366f1', // indigo
    '#8b5cf6', // violet
    '#f59e0b', // amber
    '#ea580c', // orange
    '#ef4444', // rose
    '#ec4899', // pink
    '#06b6d4', // cyan
    '#64748b', // slate
    '#8b6f47', // warm wood
];

const FIXTURE_ICONS = {
    shelf: Layers,
    cabinet: Archive,
    basket: ShoppingBasket,
    pallet: Box,
    counter: Store,
    door: DoorOpen,
    wall: Square,
    zone: Tag,
    plant: TreePine,
};

export default function StoreSimulator() {
    const isFlatTheme = useFlatTheme();
    const { data: productsData } = useProductData();
    const products = useMemo(() => {
        if (Array.isArray(productsData)) return productsData;
        if (Array.isArray(productsData?.items)) return productsData.items;
        if (Array.isArray(productsData?.products)) return productsData.products;
        return [];
    }, [productsData]);

    const savedUiState = useMemo(() => {
        try {
            return JSON.parse(localStorage.getItem('store_simulator_ui_state') || '{}');
        } catch {
            return {};
        }
    }, []);

    const [layout, setLayout] = useState(() => getCachedStoreLayout() || DEFAULT_STORE_LAYOUT);
    const [historyStack, setHistoryStack] = useState([]);
    const [isDirty, setIsDirty] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(() => !getCachedStoreLayout());
    const [toast, setToast] = useState(null);

    // Modes: 'design' | 'assign' | 'simulate'
    const [mode, setMode] = useState(() => savedUiState.mode || 'design');
    // View dimension: '2d' | '3d'
    const [viewMode, setViewMode] = useState(() => savedUiState.viewMode || '2d');
    // Custom floor shape painter state
    const [isEditingFloor, setIsEditingFloor] = useState(false);
    const [floorBrushMode, setFloorBrushMode] = useState('erase'); // 'erase' | 'add'
    const floorPaintRef = useRef({ active: false, snapshotTaken: false, brush: 'erase' });
    const [selectedFixtureId, setSelectedFixtureId] = useState(() => savedUiState.selectedFixtureId || null);
    const [cellSize, setCellSize] = useState(() => savedUiState.cellSize || 38);

    // Global product locator search
    const [mapSearch, setMapSearch] = useState('');

    // Assign mode state
    const [assignSearch, setAssignSearch] = useState('');
    const [assignFilter, setAssignFilter] = useState(() => savedUiState.assignFilter || 'all'); // 'all' | 'unassigned' | 'this_fixture'
    const [assignLevel, setAssignLevel] = useState(() => savedUiState.assignLevel || 1);

    // Simulate picking mode state
    const [simSearch, setSimSearch] = useState('');
    const [simProductIds, setSimProductIds] = useState(() => Array.isArray(savedUiState.simProductIds) ? savedUiState.simProductIds : []);

    // Right-click Shelf Stocking Studio Modal state
    const [shelfModalFixtureId, setShelfModalFixtureId] = useState(null);
    const [shelfModalLevel, setShelfModalLevel] = useState(1);
    const [shelfModalSearch, setShelfModalSearch] = useState('');
    const [shelfModalFilter, setShelfModalFilter] = useState('all'); // 'all' | 'unassigned' | 'this_fixture'

    // Drag / resize interaction state
    const interactionRef = useRef(null);
    const canvasRef = useRef(null);
    const mapScrollRef = useRef(null);
    const [isPanning2D, setIsPanning2D] = useState(false);
    const [isPanelOpen, setIsPanelOpen] = useState(() => savedUiState.isPanelOpen !== false);

    // Persist UI state across tab switches & reloads
    useEffect(() => {
        try {
            localStorage.setItem(
                'store_simulator_ui_state',
                JSON.stringify({
                    mode,
                    viewMode,
                    selectedFixtureId,
                    cellSize,
                    assignFilter,
                    assignLevel,
                    simProductIds,
                    isPanelOpen,
                })
            );
        } catch {}
    }, [mode, viewMode, selectedFixtureId, cellSize, assignFilter, assignLevel, simProductIds, isPanelOpen]);

    // Debounced auto-cache layout changes locally (zero drag lag!)
    const hasLoadedRef = useRef(false);
    useEffect(() => {
        if (!hasLoadedRef.current) return;
        const t = setTimeout(() => {
            setCachedStoreLayout(layout);
        }, 300);
        return () => clearTimeout(t);
    }, [layout]);

    // Stable callbacks for 3D scene so memoized meshes never needlessly re-render
    const handleOpenShelfStudio = useCallback((fixtureId) => {
        const f = layout.fixtures.find((x) => x.id === fixtureId);
        if (!f || !FIXTURE_TYPES[f.type]?.canHoldProducts) return;
        setSelectedFixtureId(fixtureId);
        setShelfModalFixtureId(fixtureId);
        setShelfModalLevel(1);
        setShelfModalSearch('');
        setShelfModalFilter('all');
        setViewMode('3d');
        setIsPanelOpen(false);
        playPopSound();
    }, [layout.fixtures]);

    const shelfModalFixture = useMemo(
        () => layout.fixtures.find((f) => f.id === shelfModalFixtureId) || null,
        [layout.fixtures, shelfModalFixtureId]
    );

    const filteredShelfModalProducts = useMemo(() => {
        const q = removeAccents((shelfModalSearch || '').trim().toLowerCase());
        const assignments = layout.productAssignments || {};
        return products
            .filter((p) => {
                const a = assignments[String(p.id)];
                if (shelfModalFilter === 'unassigned' && a?.fixtureId) return false;
                if (shelfModalFilter === 'this_fixture' && a?.fixtureId !== shelfModalFixtureId) return false;
                if (!q) return true;
                return (
                    removeAccents((p.name || '').toLowerCase()).includes(q) ||
                    (p.code && removeAccents(p.code.toLowerCase()).includes(q))
                );
            })
            .slice(0, 80);
    }, [products, shelfModalSearch, shelfModalFilter, layout.productAssignments, shelfModalFixtureId]);

    const handleSelect3DFixture = useCallback((id) => {
        setSelectedFixtureId(id);
        if (id) playTickSound();
    }, []);

    const handleMove3DFixture = useCallback((id, nx, ny, saveUndo) => {
        setLayout((prev) => {
            if (saveUndo) setHistoryStack((h) => [...h.slice(-19), prev]);
            return {
                ...prev,
                fixtures: prev.fixtures.map((f) => (f.id === id ? { ...f, x: nx, y: ny } : f)),
            };
        });
        setIsDirty(true);
    }, []);

    const handleResize3DFixture = useCallback((id, nw, nh, saveUndo) => {
        setLayout((prev) => {
            if (saveUndo) setHistoryStack((h) => [...h.slice(-19), prev]);
            return {
                ...prev,
                fixtures: prev.fixtures.map((f) => (f.id === id ? { ...f, w: nw, h: nh } : f)),
            };
        });
        setIsDirty(true);
    }, []);

    const handlePan2DStart = (e) => {
        if (isEditingFloor && mode === 'design') return;
        if (e.button !== 0 && e.button !== 1) return;
        const container = mapScrollRef.current;
        if (!container) return;
        const startX = e.clientX;
        const startY = e.clientY;
        const startScrollLeft = container.scrollLeft;
        const startScrollTop = container.scrollTop;
        setIsPanning2D(true);

        const onMove = (ev) => {
            container.scrollLeft = startScrollLeft - (ev.clientX - startX);
            container.scrollTop = startScrollTop - (ev.clientY - startY);
        };
        const onUp = () => {
            setIsPanning2D(false);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    useEffect(() => {
        let mounted = true;
        const cached = getCachedStoreLayout();
        if (cached) {
            hasLoadedRef.current = true;
            setIsLoading(false);
        }
        fetchStoreLayoutFromServer().then((loaded) => {
            if (!mounted) return;
            if (!cached && loaded) {
                setLayout(loaded);
            }
            hasLoadedRef.current = true;
            setIsLoading(false);
        });
        return () => {
            mounted = false;
        };
    }, []);

    const pushHistoryAndUpdate = useCallback((updater) => {
        setLayout((prev) => {
            setHistoryStack((h) => [...h.slice(-19), prev]);
            const next = typeof updater === 'function' ? updater(prev) : updater;
            setIsDirty(true);
            return next;
        });
    }, []);

    const handleUndo = useCallback(() => {
        setHistoryStack((prev) => {
            if (prev.length === 0) return prev;
            const last = prev[prev.length - 1];
            setLayout(last);
            setIsDirty(true);
            playTickSound();
            return prev.slice(0, -1);
        });
    }, []);

    const handleSave = useCallback(async () => {
        setIsSaving(true);
        try {
            await saveStoreLayoutToServer(layout);
            setIsDirty(false);
            playSuccessSound();
            setToast({ message: 'Đã lưu sơ đồ cửa hàng vào hệ thống!', type: 'success' });
        } catch (err) {
            console.error(err);
            setToast({ message: 'Lỗi khi lưu sơ đồ cửa hàng.', type: 'error' });
        } finally {
            setIsSaving(false);
        }
    }, [layout]);

    // Ctrl+S, Ctrl+Z & Escape shortcuts
    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && shelfModalFixtureId) {
                e.preventDefault();
                setShelfModalFixtureId(null);
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                handleSave();
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) {
                e.preventDefault();
                handleUndo();
            } else if (e.key === 'Delete' && mode === 'design' && selectedFixtureId && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) {
                e.preventDefault();
                handleDeleteFixture(selectedFixtureId);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [handleSave, handleUndo, mode, selectedFixtureId, shelfModalFixtureId]);

    const selectedFixture = useMemo(
        () => layout.fixtures.find((f) => f.id === selectedFixtureId) || null,
        [layout.fixtures, selectedFixtureId]
    );

    // Map fixtureId -> array of assigned products
    const productsByFixture = useMemo(() => {
        const map = {};
        const prodMap = new Map(products.map((p) => [String(p.id), p]));
        Object.entries(layout.productAssignments || {}).forEach(([pid, assign]) => {
            const p = prodMap.get(String(pid));
            if (!p || !assign?.fixtureId) return;
            if (!map[assign.fixtureId]) map[assign.fixtureId] = [];
            map[assign.fixtureId].push({ ...p, _level: assign.level || 1 });
        });
        Object.values(map).forEach((arr) => arr.sort((a, b) => (a._level || 1) - (b._level || 1)));
        return map;
    }, [products, layout.productAssignments]);

    // Highlighted fixture IDs from global map search
    const highlightedFixtureIds = useMemo(() => {
        const q = removeAccents((mapSearch || '').trim().toLowerCase());
        if (!q) return new Set();
        const set = new Set();
        const assignments = layout.productAssignments || {};
        products.forEach((p) => {
            const nameMatch = removeAccents((p.name || '').toLowerCase()).includes(q);
            const codeMatch = p.code && removeAccents(p.code.toLowerCase()).includes(q);
            if (nameMatch || codeMatch) {
                const a = assignments[String(p.id)];
                if (a?.fixtureId) set.add(a.fixtureId);
            }
        });
        layout.fixtures.forEach((f) => {
            if (removeAccents((f.name || '').toLowerCase()).includes(q)) {
                set.add(f.id);
            }
        });
        return set;
    }, [mapSearch, products, layout.productAssignments, layout.fixtures]);

    const assignedProductCount = useMemo(() => {
        const validIds = new Set(layout.fixtures.map((f) => f.id));
        return Object.values(layout.productAssignments || {}).filter((a) => a && validIds.has(a.fixtureId)).length;
    }, [layout.productAssignments, layout.fixtures]);

    // Add a new fixture
    const handleAddFixture = (typeKey) => {
        const meta = FIXTURE_TYPES[typeKey];
        if (!meta) return;
        const countOfType = layout.fixtures.filter((f) => f.type === typeKey).length + 1;
        const newFixture = {
            id: `${typeKey}-${Date.now()}`,
            type: typeKey,
            name: `${meta.shortLabel} ${countOfType}`,
            x: Math.max(0, Math.floor((layout.gridCols - meta.defaultW) / 2)),
            y: Math.max(0, Math.floor((layout.gridRows - meta.defaultH) / 2)),
            w: meta.defaultW,
            h: meta.defaultH,
            color: meta.defaultColor,
            levels: meta.defaultLevels,
        };
        pushHistoryAndUpdate((prev) => ({
            ...prev,
            fixtures: [...prev.fixtures, newFixture],
        }));
        setSelectedFixtureId(newFixture.id);
        playPopSound();
    };

    const handleUpdateFixture = (id, patch) => {
        pushHistoryAndUpdate((prev) => ({
            ...prev,
            fixtures: prev.fixtures.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        }));
    };

    const handleRotateFixture = (id) => {
        const f = layout.fixtures.find((x) => x.id === id);
        if (!f) return;
        const newW = Math.min(layout.gridCols - f.x, f.h);
        const newH = Math.min(layout.gridRows - f.y, f.w);
        handleUpdateFixture(id, { w: Math.max(1, newW), h: Math.max(1, newH) });
        playTickSound();
    };

    const handleDuplicateFixture = (id) => {
        const f = layout.fixtures.find((x) => x.id === id);
        if (!f) return;
        const copy = {
            ...f,
            id: `${f.type}-${Date.now()}`,
            name: `${f.name} (bản sao)`,
            x: Math.min(layout.gridCols - f.w, f.x + 1),
            y: Math.min(layout.gridRows - f.h, f.y + 1),
        };
        pushHistoryAndUpdate((prev) => ({
            ...prev,
            fixtures: [...prev.fixtures, copy],
        }));
        setSelectedFixtureId(copy.id);
        playPopSound();
    };

    const handleDeleteFixture = (id) => {
        pushHistoryAndUpdate((prev) => {
            const nextAssignments = { ...(prev.productAssignments || {}) };
            Object.keys(nextAssignments).forEach((pid) => {
                if (nextAssignments[pid]?.fixtureId === id) {
                    delete nextAssignments[pid];
                }
            });
            return {
                ...prev,
                fixtures: prev.fixtures.filter((f) => f.id !== id),
                productAssignments: nextAssignments,
            };
        });
        if (selectedFixtureId === id) setSelectedFixtureId(null);
        playTickSound();
    };

    const handleLoadTemplate = () => {
        const tpl = createSampleStoreLayout();
        pushHistoryAndUpdate((prev) => ({
            ...tpl,
            productAssignments: prev.productAssignments || {},
        }));
        setSelectedFixtureId(null);
        playSuccessSound();
        setToast({ message: 'Đã nạp mẫu sơ đồ cửa hàng! Bạn có thể kéo thả chỉnh sửa tự do.', type: 'success' });
    };

    // Pointer drag & resize handlers
    const startFixtureInteraction = (e, fixture, kind) => {
        if (mode !== 'design') return;
        e.stopPropagation();
        e.preventDefault();
        setSelectedFixtureId(fixture.id);

        const startX = e.clientX;
        const startY = e.clientY;
        const orig = { x: fixture.x, y: fixture.y, w: fixture.w, h: fixture.h };
        let snapshotSaved = false;

        interactionRef.current = { id: fixture.id, kind, startX, startY, orig };

        const onMove = (ev) => {
            if (!interactionRef.current) return;
            const dx = Math.round((ev.clientX - startX) / cellSize);
            const dy = Math.round((ev.clientY - startY) / cellSize);

            if (dx === 0 && dy === 0) return;

            if (!snapshotSaved) {
                snapshotSaved = true;
                setHistoryStack((h) => [...h.slice(-19), layout]);
            }

            setLayout((prev) => {
                const fixtures = prev.fixtures.map((f) => {
                    if (f.id !== fixture.id) return f;
                    if (kind === 'move') {
                        const nx = Math.max(0, Math.min(prev.gridCols - f.w, orig.x + dx));
                        const ny = Math.max(0, Math.min(prev.gridRows - f.h, orig.y + dy));
                        return { ...f, x: nx, y: ny };
                    } else {
                        const nw = Math.max(1, Math.min(prev.gridCols - f.x, orig.w + dx));
                        const nh = Math.max(1, Math.min(prev.gridRows - f.y, orig.h + dy));
                        return { ...f, w: nw, h: nh };
                    }
                });
                return { ...prev, fixtures };
            });
            setIsDirty(true);
        };

        const onUp = () => {
            interactionRef.current = null;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    // Assign / unassign product to selected fixture
    const handleToggleAssignProduct = (productId, targetFixtureId, level = 1) => {
        const pid = String(productId);
        pushHistoryAndUpdate((prev) => {
            const nextAssignments = { ...(prev.productAssignments || {}) };
            const current = nextAssignments[pid];
            if (current && current.fixtureId === targetFixtureId) {
                delete nextAssignments[pid];
            } else {
                nextAssignments[pid] = { fixtureId: targetFixtureId, level };
            }
            return { ...prev, productAssignments: nextAssignments };
        });
        playTickSound();
    };

    const handleChangeAssignedLevel = (productId, level) => {
        const pid = String(productId);
        pushHistoryAndUpdate((prev) => {
            const nextAssignments = { ...(prev.productAssignments || {}) };
            if (nextAssignments[pid]) {
                nextAssignments[pid] = { ...nextAssignments[pid], level };
            }
            return { ...prev, productAssignments: nextAssignments };
        });
    };

    // Filtered products for Assign mode
    const filteredAssignProducts = useMemo(() => {
        const q = removeAccents((assignSearch || '').trim().toLowerCase());
        const assignments = layout.productAssignments || {};
        return products
            .filter((p) => {
                const a = assignments[String(p.id)];
                if (assignFilter === 'unassigned' && a?.fixtureId) return false;
                if (assignFilter === 'this_fixture' && a?.fixtureId !== selectedFixtureId) return false;
                if (!q) return true;
                return (
                    removeAccents((p.name || '').toLowerCase()).includes(q) ||
                    (p.code && removeAccents(p.code.toLowerCase()).includes(q))
                );
            })
            .slice(0, 80);
    }, [products, assignSearch, assignFilter, layout.productAssignments, selectedFixtureId]);

    // Simulation route calculation
    const simCartItems = useMemo(() => {
        const prodMap = new Map(products.map((p) => [String(p.id), p]));
        return simProductIds
            .map((pid) => {
                const p = prodMap.get(String(pid));
                if (!p) return null;
                return { product_id: p.id, product_name: p.name, unit: p.unit, quantity: 1 };
            })
            .filter(Boolean);
    }, [simProductIds, products]);

    const simRoute = useMemo(() => {
        if (mode !== 'simulate' || simCartItems.length === 0) return null;
        return optimizePickingOrder(simCartItems, layout);
    }, [mode, simCartItems, layout]);

    const stopByFixtureId = useMemo(() => {
        const map = new Map();
        if (simRoute?.stops) {
            simRoute.stops.forEach((s) => map.set(s.fixture.id, s));
        }
        return map;
    }, [simRoute]);

    const filteredSimProducts = useMemo(() => {
        const q = removeAccents((simSearch || '').trim().toLowerCase());
        return products
            .filter((p) => {
                if (!q) return Boolean(layout.productAssignments?.[String(p.id)]?.fixtureId);
                return (
                    removeAccents((p.name || '').toLowerCase()).includes(q) ||
                    (p.code && removeAccents(p.code.toLowerCase()).includes(q))
                );
            })
            .slice(0, 50);
    }, [products, simSearch, layout.productAssignments]);

    const handlePickRandomAssigned = () => {
        const validIds = new Set(layout.fixtures.map((f) => f.id));
        const assignedIds = Object.entries(layout.productAssignments || {})
            .filter(([, a]) => a && validIds.has(a.fixtureId))
            .map(([pid]) => pid);
        if (assignedIds.length === 0) {
            setToast({ message: 'Chưa có sản phẩm nào được xếp lên kệ! Hãy chuyển sang tab "Xếp hàng lên kệ" trước.', type: 'error' });
            return;
        }
        const shuffled = [...assignedIds].sort(() => Math.random() - 0.5).slice(0, Math.min(6, assignedIds.length));
        setSimProductIds(shuffled);
        playPopSound();
    };

    const svgRoutePath = useMemo(() => {
        if (!simRoute?.routePoints || simRoute.routePoints.length < 2) return '';
        return simRoute.routePoints
            .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x * cellSize + cellSize / 2} ${pt.y * cellSize + cellSize / 2}`)
            .join(' ');
    }, [simRoute, cellSize]);

    const fixtureNameById = useMemo(
        () => new Map(layout.fixtures.map((f) => [f.id, f.name])),
        [layout.fixtures]
    );

    const voidCellSet = useMemo(() => new Set(layout.voidCells || []), [layout.voidCells]);

    const handleApplyFloorPreset = (presetId) => {
        const voids = generateFloorPresetVoidCells(presetId, layout.gridCols, layout.gridRows);
        pushHistoryAndUpdate((prev) => ({
            ...prev,
            voidCells: voids,
        }));
        playPopSound();
    };

    const paintFloorCellAt = useCallback((gx, gy, brush) => {
        if (gx < 0 || gy < 0 || gx >= layout.gridCols || gy >= layout.gridRows) return;
        const key = `${gx},${gy}`;
        setLayout((prev) => {
            const set = new Set(prev.voidCells || []);
            const has = set.has(key);
            if (brush === 'erase' && has) return prev;
            if (brush === 'add' && !has) return prev;
            if (!floorPaintRef.current.snapshotTaken) {
                floorPaintRef.current.snapshotTaken = true;
                setHistoryStack((h) => [...h.slice(-19), prev]);
            }
            if (brush === 'erase') set.add(key);
            else set.delete(key);
            setIsDirty(true);
            return { ...prev, voidCells: Array.from(set) };
        });
    }, [layout.gridCols, layout.gridRows]);

    const handleFloorPointerDown = (e) => {
        if (!isEditingFloor || viewMode !== '2d' || mode !== 'design' || !canvasRef.current) return;
        e.stopPropagation();
        const rect = canvasRef.current.getBoundingClientRect();
        const gx = Math.floor((e.clientX - rect.left) / cellSize);
        const gy = Math.floor((e.clientY - rect.top) / cellSize);
        floorPaintRef.current = { active: true, snapshotTaken: false, brush: floorBrushMode };
        paintFloorCellAt(gx, gy, floorBrushMode);

        const onMove = (ev) => {
            if (!floorPaintRef.current.active || !canvasRef.current) return;
            const r = canvasRef.current.getBoundingClientRect();
            const cx = Math.floor((ev.clientX - r.left) / cellSize);
            const cy = Math.floor((ev.clientY - r.top) / cellSize);
            paintFloorCellAt(cx, cy, floorPaintRef.current.brush);
        };
        const onUp = () => {
            floorPaintRef.current.active = false;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    return (
        <div className="pt-1.5 px-3 pb-1.5 w-full transition-colors duration-300 h-screen overflow-hidden flex flex-col font-sans relative select-none">
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

            {/* Native LyangPOS Page Header (matches InventoryAudit / ProductManager) */}
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 mb-3 relative z-10 shrink-0">
                <div className="min-w-0">
                    <h1 className="text-2xl md:text-3xl font-black text-primary uppercase tracking-tight flex items-center gap-3 pt-1 pb-0.5 leading-relaxed">
                        <MapIcon className="text-primary shrink-0" size={28} />
                        <span className="truncate">Mô phỏng cửa hàng</span>
                    </h1>
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black uppercase rounded-lg tracking-tighter">
                            LyangPOS by Lyang
                        </span>
                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        <p className="text-[11px] font-bold text-muted-foreground">
                            {layout.fixtures.length} khu vực/kệ · {assignedProductCount}/{products.length} sản phẩm đã gắn vị trí
                        </p>
                    </div>
                </div>

                {/* Right Toolbar: Compact Icon-Only Controls */}
                <div className="flex flex-wrap items-center gap-2">
                    {/* 3 Mode Switcher (Icon-Only) */}
                    <div className="flex p-1 bg-transparent border border-border rounded-2xl gap-1">
                        {[
                            { id: 'design', label: 'Vẽ sơ đồ', icon: Pencil },
                            { id: 'assign', label: 'Xếp hàng lên kệ', icon: Package },
                            { id: 'simulate', label: 'Mô phỏng lộ trình soạn hàng', icon: Navigation },
                        ].map((tab) => {
                            const Icon = tab.icon;
                            const active = mode === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    title={tab.label}
                                    onClick={() => {
                                        setMode(tab.id);
                                        playTickSound();
                                    }}
                                    className={cn(
                                        'w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer',
                                        active
                                            ? 'bg-primary text-white shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground hover:bg-primary/5'
                                    )}
                                >
                                    <Icon size={15} strokeWidth={2.5} />
                                </button>
                            );
                        })}
                    </div>

                    {/* 2D / 3D Switcher (Icon-Only) */}
                    <div className="flex p-1 bg-transparent border border-border rounded-2xl gap-1">
                        <button
                            type="button"
                            title="Chế độ 2D"
                            onClick={() => {
                                setViewMode('2d');
                                playTickSound();
                            }}
                            className={cn(
                                'w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer',
                                viewMode === '2d'
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-primary/5'
                            )}
                        >
                            <Grid2X2 size={15} strokeWidth={2.5} />
                        </button>
                        <button
                            type="button"
                            title="Chế độ 3D"
                            onClick={() => {
                                setViewMode('3d');
                                playPopSound();
                            }}
                            className={cn(
                                'w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer',
                                viewMode === '3d'
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-primary/5'
                            )}
                        >
                            <Cuboid size={15} strokeWidth={2.5} />
                        </button>
                    </div>

                    {/* Locate product on map */}
                    <div className="relative w-40 md:w-48">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                        <input
                            type="text"
                            value={mapSearch}
                            onChange={(e) => setMapSearch(e.target.value)}
                            placeholder="Tìm SP trên bản đồ..."
                            className="w-full h-9 pl-8 pr-7 text-xs font-bold bg-transparent border border-border rounded-xl outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 text-foreground placeholder:text-muted-foreground/60"
                        />
                        {mapSearch && (
                            <button
                                type="button"
                                onClick={() => setMapSearch('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-rose-500 cursor-pointer"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={handleUndo}
                        disabled={historyStack.length === 0}
                        title="Hoàn tác (Ctrl+Z)"
                        className="h-9 w-9 flex items-center justify-center rounded-xl bg-transparent border border-border text-muted-foreground hover:text-primary hover:border-primary/40 disabled:opacity-35 cursor-pointer transition-colors"
                    >
                        <Undo2 size={15} />
                    </button>

                    <button
                        type="button"
                        onClick={handleLoadTemplate}
                        className="h-9 w-9 flex items-center justify-center rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 cursor-pointer transition-all"
                        title="Nạp sơ đồ mẫu sẵn"
                    >
                        <Sparkles size={15} />
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSaving}
                        title={isSaving ? 'Đang lưu...' : isDirty ? 'Lưu sơ đồ (có thay đổi chưa lưu)' : 'Đã lưu sơ đồ'}
                        className={cn(
                            'relative h-9 w-9 rounded-xl flex items-center justify-center cursor-pointer transition-all active:scale-95',
                            isDirty
                                ? 'bg-primary text-white shadow-sm hover:opacity-95'
                                : 'bg-transparent border border-border text-primary hover:bg-primary/10'
                        )}
                    >
                        <Save size={15} />
                        {isDirty && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-background" />
                        )}
                    </button>
                </div>
            </div>

            {/* Unified Full-Canvas Container with Floating Left Panel */}
            <div className="flex-1 min-h-0 bg-transparent rounded-2xl border border-border overflow-hidden flex relative shadow-none">
                {/* Floating Toggle Button when panel is collapsed (hidden during 3D shelf focus) */}
                <AnimatePresence>
                    {!isPanelOpen && !shelfModalFixture && (
                        <m.button
                            key="floating-panel-open-btn"
                            type="button"
                            initial={{ opacity: 0, scale: 0.8, x: -12 }}
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.8, x: -12 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                            onClick={() => {
                                setIsPanelOpen(true);
                                playTickSound();
                            }}
                            title="Mở bảng công cụ"
                            className="absolute top-3 left-3 z-30 h-9 w-9 rounded-xl bg-background/90 backdrop-blur-xl border border-border shadow-lg flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-colors cursor-pointer"
                        >
                            <PanelLeftOpen size={16} strokeWidth={2.5} />
                        </m.button>
                    )}
                </AnimatePresence>

                {/* Floating Collapsible Left Tool Panel (Animated) */}
                <AnimatePresence>
                    {isPanelOpen && (
                        <m.div
                            key="floating-left-panel"
                            initial={{ opacity: 0, x: -24, scale: 0.96 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: -24, scale: 0.96 }}
                            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                            onPointerDown={(e) => e.stopPropagation()}
                            className="absolute top-3 left-3 z-30 w-60 max-h-[calc(100%-24px)] rounded-2xl bg-background/88 backdrop-blur-2xl border border-border shadow-[0_12px_36px_-8px_rgba(0,0,0,0.18)] dark:shadow-[0_16px_44px_-8px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden origin-top-left"
                        >
                    {/* Floating Panel Mini Header */}
                    <div className="shrink-0 px-3 py-2 border-b border-border/70 flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-primary">
                            {mode === 'design' ? 'Thiết kế sơ đồ' : mode === 'assign' ? 'Xếp hàng lên kệ' : 'Lộ trình soạn hàng'}
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                setIsPanelOpen(false);
                                playTickSound();
                            }}
                            title="Thu gọn bảng công cụ"
                            className="w-6 h-6 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <PanelLeftClose size={14} />
                        </button>
                    </div>
                    {mode === 'design' && (
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-2.5">
                            {/* Compact Icon-Only Fixture Grid */}
                            <div>
                                <p className="text-[9.5px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">
                                    Thêm vật thể
                                </p>
                                <div className="grid grid-cols-5 gap-1.5">
                                    {Object.values(FIXTURE_TYPES).map((meta) => {
                                        const Icon = FIXTURE_ICONS[meta.type] || Square;
                                        return (
                                            <button
                                                key={meta.type}
                                                type="button"
                                                title={`Thêm ${meta.label}`}
                                                onClick={() => handleAddFixture(meta.type)}
                                                className="h-9 rounded-xl border border-border bg-transparent hover:border-primary/60 hover:bg-primary/5 flex items-center justify-center transition-all cursor-pointer active:scale-95 group"
                                            >
                                                <span
                                                    className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0 shadow-2xs group-hover:scale-110 transition-transform"
                                                    style={{ backgroundColor: meta.defaultColor }}
                                                >
                                                    <Icon size={13} strokeWidth={2.5} />
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Selected Fixture Inspector (only appears when a fixture is selected) */}
                            {selectedFixture && (
                                <div className="p-2.5 rounded-xl bg-transparent border border-primary/30 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[9.5px] font-black uppercase tracking-wider text-primary truncate">
                                            {FIXTURE_TYPES[selectedFixture.type]?.label}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedFixtureId(null)}
                                            className="text-muted-foreground hover:text-foreground cursor-pointer"
                                        >
                                            <X size={13} />
                                        </button>
                                    </div>

                                    <input
                                        type="text"
                                        value={selectedFixture.name}
                                        onChange={(e) => handleUpdateFixture(selectedFixture.id, { name: e.target.value })}
                                        placeholder="Tên kệ / tủ..."
                                        className="w-full h-8 px-2.5 rounded-lg bg-transparent border border-border text-xs font-black text-foreground outline-none focus:border-primary"
                                    />

                                    {FIXTURE_TYPES[selectedFixture.type]?.canHoldProducts && (
                                        <div>
                                            <label className="text-[9.5px] font-bold text-muted-foreground uppercase">Số tầng</label>
                                            <div className="mt-1 flex items-center gap-1">
                                                {[1, 2, 3, 4, 5, 6].map((lv) => (
                                                    <button
                                                        key={lv}
                                                        type="button"
                                                        onClick={() => handleUpdateFixture(selectedFixture.id, { levels: lv })}
                                                        className={cn(
                                                            'flex-1 h-7 rounded-lg text-[11px] font-black border cursor-pointer transition-all',
                                                            (selectedFixture.levels || 1) === lv
                                                                ? 'bg-primary text-white border-primary'
                                                                : 'bg-transparent border-border text-muted-foreground hover:text-foreground'
                                                        )}
                                                    >
                                                        {lv}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-6 gap-1.5">
                                        {COLOR_SWATCHES.map((c) => (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() => handleUpdateFixture(selectedFixture.id, { color: c })}
                                                className={cn(
                                                    'w-6 h-6 rounded-full cursor-pointer transition-all duration-150 flex items-center justify-center',
                                                    selectedFixture.color === c
                                                        ? 'scale-110 shadow-md ring-2 ring-white dark:ring-slate-900'
                                                        : 'opacity-85 hover:opacity-100 hover:scale-105'
                                                )}
                                                style={{ backgroundColor: c }}
                                            >
                                                {selectedFixture.color === c && <Check size={11} className="text-white" strokeWidth={3.5} />}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-3 gap-1 pt-0.5">
                                        <button
                                            type="button"
                                            title="Xoay 90°"
                                            onClick={() => handleRotateFixture(selectedFixture.id)}
                                            className="h-7 rounded-lg bg-transparent border border-border text-foreground hover:border-primary hover:text-primary flex items-center justify-center cursor-pointer"
                                        >
                                            <RotateCw size={13} />
                                        </button>
                                        <button
                                            type="button"
                                            title="Nhân bản"
                                            onClick={() => handleDuplicateFixture(selectedFixture.id)}
                                            className="h-7 rounded-lg bg-transparent border border-border text-foreground hover:border-primary hover:text-primary flex items-center justify-center cursor-pointer"
                                        >
                                            <Copy size={13} />
                                        </button>
                                        <button
                                            type="button"
                                            title="Xóa"
                                            onClick={() => handleDeleteFixture(selectedFixture.id)}
                                            className="h-7 rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-600 hover:text-white border border-rose-500/20 flex items-center justify-center cursor-pointer transition-colors"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Compact Floor Shape, Grid Size & Tile Swatches */}
                            <div className="p-2.5 rounded-xl bg-transparent border border-border space-y-2">
                                <div className="flex items-center justify-between">
                                    <p className="text-[9.5px] font-black uppercase tracking-widest text-muted-foreground">
                                        Mặt bằng
                                    </p>
                                    <button
                                        type="button"
                                        title={isEditingFloor ? 'Xong cắt/vẽ ô sàn' : 'Cắt / Vẽ hình dáng tự do'}
                                        onClick={() => {
                                            const next = !isEditingFloor;
                                            setIsEditingFloor(next);
                                            if (next) {
                                                setViewMode('2d');
                                                setSelectedFixtureId(null);
                                            }
                                            playTickSound();
                                        }}
                                        className={cn(
                                            'px-2 py-0.5 rounded-lg text-[9.5px] font-black flex items-center gap-1 border cursor-pointer transition-all',
                                            isEditingFloor
                                                ? 'bg-amber-500 text-white border-amber-500'
                                                : 'bg-transparent text-muted-foreground border-border hover:border-primary hover:text-primary'
                                        )}
                                    >
                                        <Paintbrush size={10} />
                                        <span>{isEditingFloor ? 'Xong' : 'Tự vẽ'}</span>
                                    </button>
                                </div>

                                {/* 5 Preset Shapes in 1 neat row (no truncation) */}
                                <div className="grid grid-cols-5 gap-1">
                                    {[
                                        { id: 'rect', short: '▭', label: 'Chữ nhật' },
                                        { id: 'l_left', short: 'L', label: 'Chữ L' },
                                        { id: 'l_right', short: '⅃', label: 'Chữ L ngược' },
                                        { id: 'u_shape', short: 'U', label: 'Chữ U' },
                                        { id: 't_shape', short: 'T', label: 'Chữ T' },
                                    ].map((preset) => (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            title={preset.label}
                                            onClick={() => handleApplyFloorPreset(preset.id)}
                                            className="h-7 rounded-lg bg-transparent border border-border hover:border-primary hover:text-primary text-[11px] font-black text-foreground cursor-pointer transition-all active:scale-95 flex items-center justify-center"
                                        >
                                            {preset.short}
                                        </button>
                                    ))}
                                </div>

                                {isEditingFloor && (
                                    <div className="grid grid-cols-2 gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setFloorBrushMode('erase')}
                                            className={cn(
                                                'py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 border cursor-pointer',
                                                floorBrushMode === 'erase'
                                                    ? 'bg-rose-600 text-white border-rose-600'
                                                    : 'bg-transparent text-muted-foreground border-border'
                                            )}
                                        >
                                            <Eraser size={11} /> Cắt sàn
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFloorBrushMode('add')}
                                            className={cn(
                                                'py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 border cursor-pointer',
                                                floorBrushMode === 'add'
                                                    ? 'bg-primary text-white border-primary'
                                                    : 'bg-transparent text-muted-foreground border-border'
                                            )}
                                        >
                                            <Plus size={11} /> Vẽ sàn
                                        </button>
                                    </div>
                                )}

                                {/* Compact inline grid size */}
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="number"
                                        min={12}
                                        max={40}
                                        title="Số cột (chiều rộng)"
                                        value={layout.gridCols}
                                        onChange={(e) =>
                                            pushHistoryAndUpdate((prev) => ({
                                                ...prev,
                                                gridCols: Math.max(12, Math.min(40, Number(e.target.value) || 24)),
                                            }))
                                        }
                                        className="w-full h-7 px-2 rounded-lg bg-transparent border border-border text-xs font-black text-center text-foreground outline-none focus:border-primary"
                                    />
                                    <span className="text-[10px] font-black text-muted-foreground">×</span>
                                    <input
                                        type="number"
                                        min={10}
                                        max={30}
                                        title="Số hàng (chiều dài)"
                                        value={layout.gridRows}
                                        onChange={(e) =>
                                            pushHistoryAndUpdate((prev) => ({
                                                ...prev,
                                                gridRows: Math.max(10, Math.min(30, Number(e.target.value) || 16)),
                                            }))
                                        }
                                        className="w-full h-7 px-2 rounded-lg bg-transparent border border-border text-xs font-black text-center text-foreground outline-none focus:border-primary"
                                    />
                                </div>

                                {/* 6 Floor Tile Swatches (No text, pure visual swatches + tooltip) */}
                                <div className="pt-1 border-t border-border/60">
                                    <p className="text-[9.5px] font-bold text-muted-foreground uppercase mb-1.5">
                                        Gạch nền
                                    </p>
                                    <div className="grid grid-cols-6 gap-1.5">
                                        {FLOOR_TILE_STYLES.map((tile) => {
                                            const active = (layout.floorTile || 'ceramic_cream') === tile.id;
                                            return (
                                                <button
                                                    key={tile.id}
                                                    type="button"
                                                    title={tile.label}
                                                    onClick={() => {
                                                        pushHistoryAndUpdate((prev) => ({ ...prev, floorTile: tile.id }));
                                                        playTickSound();
                                                    }}
                                                    className={cn(
                                                        'w-7 h-7 rounded-full cursor-pointer transition-all duration-150 flex items-center justify-center',
                                                        active
                                                            ? 'border-2 border-primary scale-110 shadow-md shadow-primary/25'
                                                            : 'border border-black/15 dark:border-white/20 opacity-80 hover:opacity-100 hover:scale-105'
                                                    )}
                                                    style={{ backgroundColor: tile.preview }}
                                                >
                                                    {active && (
                                                        <span className="w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center shadow-xs">
                                                            <Check size={10} strokeWidth={3.5} />
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {mode === 'assign' && (
                        <div className="flex-1 flex flex-col min-h-0 p-3.5 gap-3">
                            {selectedFixture && FIXTURE_TYPES[selectedFixture.type]?.canHoldProducts ? (
                                <>
                                    <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 shrink-0">
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                                Đang xếp hàng vào
                                            </p>
                                            <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                                                {selectedFixture.name}
                                            </p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-black shrink-0">
                                            {(productsByFixture[selectedFixture.id] || []).length} SP
                                        </span>
                                    </div>

                                    {(selectedFixture.levels || 1) > 1 && (
                                        <div className="shrink-0">
                                            <p className="text-[9.5px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                                                Chọn tầng khi gắn mới
                                            </p>
                                            <div className="flex gap-1">
                                                {Array.from({ length: selectedFixture.levels || 1 }, (_, i) => i + 1).map((lv) => (
                                                    <button
                                                        key={lv}
                                                        type="button"
                                                        title={`Tầng ${lv}`}
                                                        onClick={() => setAssignLevel(lv)}
                                                        className={cn(
                                                            'flex-1 h-7 rounded-lg text-xs font-black border cursor-pointer transition-all flex items-center justify-center',
                                                            assignLevel === lv
                                                                ? 'bg-primary text-white border-primary'
                                                                : 'bg-transparent border-border text-muted-foreground hover:text-foreground'
                                                        )}
                                                    >
                                                        {lv}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-2 shrink-0">
                                        <div className="relative">
                                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="text"
                                                value={assignSearch}
                                                onChange={(e) => setAssignSearch(e.target.value)}
                                                placeholder="Tìm tên / mã sản phẩm..."
                                                className="w-full h-9 pl-8 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs font-bold outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
                                            />
                                        </div>
                                        <div className="flex gap-1">
                                            {[
                                                { id: 'all', label: 'Tất cả' },
                                                { id: 'unassigned', label: 'Chưa xếp' },
                                                { id: 'this_fixture', label: 'Trên kệ này' },
                                            ].map((f) => (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() => setAssignFilter(f.id)}
                                                    className={cn(
                                                        'flex-1 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-all',
                                                        assignFilter === f.id
                                                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                                    )}
                                                >
                                                    {f.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                                        {filteredAssignProducts.map((p) => {
                                            const assign = layout.productAssignments?.[String(p.id)];
                                            const isHere = assign?.fixtureId === selectedFixture.id;
                                            const otherName = assign?.fixtureId && !isHere ? fixtureNameById.get(assign.fixtureId) : null;
                                            return (
                                                <div
                                                    key={p.id}
                                                    onClick={() =>
                                                        handleToggleAssignProduct(
                                                            p.id,
                                                            selectedFixture.id,
                                                            Math.min(assignLevel, selectedFixture.levels || 1)
                                                        )
                                                    }
                                                    className={cn(
                                                        'p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2',
                                                        isHere
                                                            ? 'bg-emerald-500/15 border-emerald-500/40'
                                                            : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/70 dark:border-white/5 hover:border-emerald-500/40'
                                                    )}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                                                            {p.name}
                                                        </p>
                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                            <span className="text-[10px] font-bold text-slate-400">{p.unit}</span>
                                                            {isHere && (selectedFixture.levels || 1) > 1 && (
                                                                <select
                                                                    value={assign.level || 1}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    onChange={(e) => handleChangeAssignedLevel(p.id, Number(e.target.value))}
                                                                    className="text-[10px] font-black bg-emerald-600 text-white rounded px-1.5 py-0.5 outline-none"
                                                                >
                                                                    {Array.from({ length: selectedFixture.levels || 1 }, (_, i) => i + 1).map((lv) => (
                                                                        <option key={lv} value={lv}>
                                                                            Tầng {lv}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            )}
                                                            {otherName && (
                                                                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 truncate">
                                                                    Đang ở: {otherName}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div
                                                        className={cn(
                                                            'w-6 h-6 rounded-lg flex items-center justify-center shrink-0',
                                                            isHere
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                                                        )}
                                                    >
                                                        {isHere ? <Check size={13} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {filteredAssignProducts.length === 0 && (
                                            <p className="text-center text-xs text-slate-400 py-8 font-bold">
                                                Không tìm thấy sản phẩm phù hợp
                                            </p>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div className="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-2">
                                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                                        <Package size={24} />
                                    </div>
                                    <p className="text-sm font-black text-slate-800 dark:text-white">
                                        Chọn 1 Kệ / Tủ / Kho trên sơ đồ
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Bấm trực tiếp vào kệ hàng hoặc tủ thuốc bên phải để bắt đầu gắn sản phẩm vào vị trí đó.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {mode === 'simulate' && (
                        <div className="flex-1 flex flex-col min-h-0 p-3.5 gap-3">
                            <div className="flex items-center justify-between gap-2 shrink-0">
                                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                                    Thử lộ trình soạn hàng
                                </p>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={handlePickRandomAssigned}
                                        className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                                    >
                                        <Shuffle size={11} /> Thử ngẫu nhiên
                                    </button>
                                    {simProductIds.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setSimProductIds([])}
                                            className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 text-[10px] font-black cursor-pointer"
                                        >
                                            Xóa
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Route Summary */}
                            {simRoute && simRoute.stops.length > 0 && (
                                <div className="p-3 rounded-2xl bg-gradient-to-br from-[#2d5016]/10 to-emerald-500/10 border border-emerald-500/25 space-y-2 shrink-0 max-h-56 overflow-y-auto custom-scrollbar">
                                    <div className="flex items-center justify-between text-[11px] font-black text-emerald-800 dark:text-emerald-300">
                                        <span>🧭 Lộ trình qua {simRoute.stops.length} điểm</span>
                                        <span>~{simRoute.totalSteps} bước chân</span>
                                    </div>
                                    <div className="space-y-1.5">
                                        {simRoute.stops.map((stop) => (
                                            <div
                                                key={stop.fixture.id}
                                                className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-500/20"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                                                        {stop.step}
                                                    </span>
                                                    <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                                        {stop.fixture.name}
                                                    </span>
                                                </div>
                                                <div className="mt-1 pl-7 space-y-0.5">
                                                    {stop.items.map((it, idx) => (
                                                        <p key={idx} className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                                                            • {it.product_name}{' '}
                                                            {(stop.fixture.levels || 1) > 1 && (
                                                                <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                                                    (Tầng {it._storeLocation?.level || 1})
                                                                </span>
                                                            )}
                                                        </p>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="relative shrink-0">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={simSearch}
                                    onChange={(e) => setSimSearch(e.target.value)}
                                    placeholder="Chọn SP để mô phỏng đường đi..."
                                    className="w-full h-9 pl-8 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs font-bold outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
                                />
                            </div>

                            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                                {filteredSimProducts.map((p) => {
                                    const pid = String(p.id);
                                    const selected = simProductIds.includes(pid);
                                    const assign = layout.productAssignments?.[pid];
                                    const locName = assign?.fixtureId ? fixtureNameById.get(assign.fixtureId) : null;
                                    return (
                                        <div
                                            key={p.id}
                                            onClick={() => {
                                                setSimProductIds((prev) =>
                                                    prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
                                                );
                                                playTickSound();
                                            }}
                                            className={cn(
                                                'p-2 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-all',
                                                selected
                                                    ? 'bg-emerald-500/15 border-emerald-500/40'
                                                    : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/70 dark:border-white/5 hover:border-emerald-500/40'
                                            )}
                                        >
                                            <div className="min-w-0">
                                                <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                                                    {p.name}
                                                </p>
                                                <p className="text-[10px] font-bold text-slate-400 truncate">
                                                    {locName ? `📍 ${locName}` : 'Chưa gắn vị trí'}
                                                </p>
                                            </div>
                                            <div
                                                className={cn(
                                                    'w-5 h-5 rounded-md flex items-center justify-center shrink-0',
                                                    selected ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                                                )}
                                            >
                                                {selected ? <Check size={12} strokeWidth={3} /> : <Plus size={12} strokeWidth={3} />}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                        </m.div>
                    )}
                </AnimatePresence>

                {/* Right: Full-Width Interactive Floor Plan Canvas */}
                <div className="flex-1 min-w-0 bg-transparent flex flex-col overflow-hidden relative">
                    {/* Canvas Mini Toolbar (Floating top-right in 2D) */}
                    {viewMode === '2d' && (
                        <div className="absolute top-3 right-3 z-20 flex items-center gap-1 bg-background/88 backdrop-blur-xl p-1 rounded-xl border border-border shadow-md">
                            <button
                                type="button"
                                onClick={() => setCellSize((s) => Math.max(24, s - 4))}
                                className="w-7 h-7 rounded-lg bg-transparent hover:bg-primary/10 flex items-center justify-center text-muted-foreground hover:text-primary cursor-pointer"
                                title="Thu nhỏ"
                            >
                                <ZoomOut size={14} />
                            </button>
                            <span className="text-[11px] font-black text-primary w-10 text-center tabular-nums">
                                {Math.round((cellSize / 38) * 100)}%
                            </span>
                            <button
                                type="button"
                                onClick={() => setCellSize((s) => Math.min(56, s + 4))}
                                className="w-7 h-7 rounded-lg bg-transparent hover:bg-primary/10 flex items-center justify-center text-muted-foreground hover:text-primary cursor-pointer"
                                title="Phóng to"
                            >
                                <ZoomIn size={14} />
                            </button>
                        </div>
                    )}

                    {/* 3D Interactive View OR 2D Scrollable Blueprint Area */}
                    {viewMode === '3d' && !isFlatTheme ? (
                        <div className="flex-1 min-h-0 relative">
                            <Store3DScene
                                layout={layout}
                                selectedFixtureId={selectedFixtureId}
                                focusedFixtureId={shelfModalFixtureId}
                                highlightedFixtureIds={highlightedFixtureIds}
                                productsByFixture={productsByFixture}
                                stopByFixtureId={stopByFixtureId}
                                simRoute={simRoute}
                                mode={mode}
                                onSelectFixture={handleSelect3DFixture}
                                onMoveFixture={handleMove3DFixture}
                                onResizeFixture={handleResize3DFixture}
                                onContextMenuFixture={handleOpenShelfStudio}
                            />
                        </div>
                    ) : (
                    <div
                        ref={mapScrollRef}
                        onPointerDown={handlePan2DStart}
                        onClick={() => mode === 'design' && setSelectedFixtureId(null)}
                        className={cn(
                            "flex-1 min-w-0 min-h-0 overflow-x-auto overflow-y-auto bg-transparent",
                            isPanning2D ? "cursor-grabbing" : (!isEditingFloor ? "cursor-grab" : "")
                        )}
                    >
                        {isLoading ? (
                            <div className="w-full h-full flex items-center justify-center text-sm font-black text-slate-400">
                                Đang tải sơ đồ cửa hàng...
                            </div>
                        ) : (
                            <div className="min-w-full min-h-full w-max h-max flex items-center justify-center p-6">
                            <div
                                ref={canvasRef}
                                onPointerDown={isEditingFloor && mode === 'design' ? handleFloorPointerDown : undefined}
                                className={cn(
                                    "relative rounded-2xl border-2 border-primary/30 shadow-sm bg-transparent shrink-0 overflow-hidden",
                                    isEditingFloor && mode === 'design' && "cursor-crosshair ring-2 ring-amber-400"
                                )}
                                style={{
                                    width: layout.gridCols * cellSize,
                                    height: layout.gridRows * cellSize,
                                    backgroundColor: (FLOOR_TILE_STYLES.find((t) => t.id === (layout.floorTile || 'ceramic_cream'))?.preview || '#f5efe2') + '55',
                                    backgroundImage:
                                        'linear-gradient(to right, rgba(139,111,71,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(139,111,71,0.14) 1px, transparent 1px)',
                                    backgroundSize: `${cellSize}px ${cellSize}px`,
                                }}
                            >
                                {/* Void (cut-out) floor cells */}
                                {(layout.voidCells || []).map((key) => {
                                    const [vx, vy] = String(key).split(',').map(Number);
                                    if (Number.isNaN(vx) || Number.isNaN(vy) || vx < 0 || vy < 0 || vx >= layout.gridCols || vy >= layout.gridRows) {
                                        return null;
                                    }
                                    return (
                                        <div
                                            key={key}
                                            className="absolute bg-background/85 pointer-events-none"
                                            style={{
                                                left: vx * cellSize,
                                                top: vy * cellSize,
                                                width: cellSize,
                                                height: cellSize,
                                                backgroundImage:
                                                    'repeating-linear-gradient(45deg, rgba(139,111,71,0.14) 0px, rgba(139,111,71,0.14) 3px, transparent 3px, transparent 8px)',
                                            }}
                                        />
                                    );
                                })}
                                {/* Empty hint */}
                                {layout.fixtures.length === 0 && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
                                        <MapIcon size={44} className="text-slate-300 dark:text-slate-700 mb-2" />
                                        <p className="text-sm font-black text-slate-500 dark:text-slate-400">
                                            Mặt bằng cửa hàng đang trống
                                        </p>
                                        <p className="text-xs text-slate-400 mt-1">
                                            Bấm các nút bên trái để thêm Kệ / Tủ / Quầy thu ngân, hoặc bấm nút "Mẫu sẵn" ở góc trên phải!
                                        </p>
                                    </div>
                                )}

                                {/* Fixtures */}
                                {layout.fixtures.map((f) => {
                                    const Icon = FIXTURE_ICONS[f.type] || Square;
                                    const meta = FIXTURE_TYPES[f.type];
                                    const isSelected = selectedFixtureId === f.id;
                                    const isHighlighted = highlightedFixtureIds.has(f.id);
                                    const assignedList = productsByFixture[f.id] || [];
                                    const stop = stopByFixtureId.get(f.id);
                                    const isZone = f.type === 'zone';

                                    return (
                                        <div
                                            key={f.id}
                                            onPointerDown={(e) => {
                                                if (e.button === 2) return;
                                                if (mode === 'design') {
                                                    startFixtureInteraction(e, f, 'move');
                                                } else {
                                                    e.stopPropagation();
                                                    setSelectedFixtureId(f.id);
                                                    playTickSound();
                                                }
                                            }}
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                handleOpenShelfStudio(f.id);
                                            }}
                                            onClick={(e) => e.stopPropagation()}
                                            style={{
                                                left: f.x * cellSize,
                                                top: f.y * cellSize,
                                                width: f.w * cellSize,
                                                height: f.h * cellSize,
                                                backgroundColor: isZone ? `${f.color}18` : `${f.color}24`,
                                                borderColor: isSelected || isHighlighted || stop ? f.color : `${f.color}88`,
                                            }}
                                            className={cn(
                                                'absolute rounded-xl border-2 transition-shadow flex flex-col items-center justify-center p-1 text-center select-none',
                                                isEditingFloor && mode === 'design' ? 'pointer-events-none opacity-60' : (mode === 'design' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'),
                                                isSelected && 'ring-2 ring-offset-2 ring-emerald-500 shadow-lg z-20',
                                                isHighlighted && 'ring-4 ring-amber-400 animate-pulse z-30 shadow-xl',
                                                stop && 'ring-2 ring-emerald-500 shadow-lg z-20'
                                            )}
                                            title={`${f.name}${assignedList.length > 0 ? ` (${assignedList.length} SP: ${assignedList.slice(0, 5).map((p) => p.name).join(', ')})` : ''}`}
                                        >
                                            <div className="flex items-center gap-1 max-w-full px-1">
                                                <Icon size={Math.max(12, Math.min(18, cellSize * 0.42))} style={{ color: f.color }} className="shrink-0" />
                                                <span className="text-[11px] font-black text-slate-900 dark:text-white truncate leading-tight">
                                                    {f.name}
                                                </span>
                                            </div>

                                            {meta?.canHoldProducts && f.h * cellSize >= 50 && (
                                                <div className="mt-0.5 flex items-center gap-1">
                                                    <span
                                                        className="px-1.5 py-0.5 rounded-full text-[9px] font-black text-white shadow-2xs"
                                                        style={{ backgroundColor: f.color }}
                                                    >
                                                        {assignedList.length} SP
                                                    </span>
                                                    {(f.levels || 1) > 1 && (
                                                        <span className="text-[9px] font-bold text-slate-600 dark:text-slate-300">
                                                            {f.levels} tầng
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {/* Stop number badge in Simulate Mode */}
                                            {stop && (
                                                <div className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-black flex items-center justify-center shadow-md border-2 border-white dark:border-slate-900 z-30">
                                                    {stop.step}
                                                </div>
                                            )}

                                            {/* Resize handle in Design Mode */}
                                            {mode === 'design' && isSelected && (
                                                <div
                                                    onPointerDown={(e) => startFixtureInteraction(e, f, 'resize')}
                                                    className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-emerald-600 border-2 border-white dark:border-slate-900 cursor-nwse-resize shadow-md z-30"
                                                    title="Kéo để đổi kích thước"
                                                />
                                            )}
                                        </div>
                                    );
                                })}

                                {/* Animated SVG Picking Route Overlay */}
                                {mode === 'simulate' && simRoute && svgRoutePath && (
                                    <svg
                                        className="absolute inset-0 pointer-events-none z-25"
                                        width={layout.gridCols * cellSize}
                                        height={layout.gridRows * cellSize}
                                    >
                                        <defs>
                                            <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                                                <feGaussianBlur stdDeviation="2.5" result="blur" />
                                                <feMerge>
                                                    <feMergeNode in="blur" />
                                                    <feMergeNode in="SourceGraphic" />
                                                </feMerge>
                                            </filter>
                                        </defs>
                                        <path
                                            d={svgRoutePath}
                                            fill="none"
                                            stroke="#10b981"
                                            strokeWidth="4"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeDasharray="8 6"
                                            filter="url(#routeGlow)"
                                        />
                                        {/* Start point dot */}
                                        <circle
                                            cx={simRoute.startCell.x * cellSize + cellSize / 2}
                                            cy={simRoute.startCell.y * cellSize + cellSize / 2}
                                            r="7"
                                            fill="#8b5cf6"
                                            stroke="#ffffff"
                                            strokeWidth="2.5"
                                        />
                                        {/* Stop dots */}
                                        {simRoute.stops.map((s) => (
                                            <circle
                                                key={s.fixture.id}
                                                cx={s.accessCell.x * cellSize + cellSize / 2}
                                                cy={s.accessCell.y * cellSize + cellSize / 2}
                                                r="5"
                                                fill="#10b981"
                                                stroke="#ffffff"
                                                strokeWidth="2"
                                            />
                                        ))}
                                    </svg>
                                )}
                            </div>
                            </div>
                        )}
                    </div>
                    )}
                </div>

                {/* Right-Click Cinematic 3D Focus Stocking Drawer (3D shelf zooms to left, drawer slides in on right!) */}
                <AnimatePresence>
                    {shelfModalFixture && (
                        <>
                            <m.button
                                key="focus-back-btn"
                                type="button"
                                initial={{ opacity: 0, x: -20, scale: 0.92 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: -20, scale: 0.92 }}
                                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                                onClick={() => {
                                    setShelfModalFixtureId(null);
                                    playTickSound();
                                }}
                                className="absolute top-3 left-3 z-40 px-3.5 py-2 rounded-2xl bg-card/90 backdrop-blur-2xl border border-border shadow-xl flex items-center gap-2 text-xs font-black text-primary hover:bg-primary hover:text-white transition-colors cursor-pointer"
                            >
                                <X size={14} strokeWidth={3} />
                                <span>Thoát phóng to (Esc)</span>
                            </m.button>

                            <m.div
                                key="shelf-focus-right-drawer"
                                initial={{ opacity: 0, x: 380, scale: 0.97 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: 380, scale: 0.97 }}
                                transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                                onPointerDown={(e) => e.stopPropagation()}
                                className="absolute top-3 right-3 bottom-3 z-40 w-[340px] sm:w-[380px] max-w-[92%] bg-card/92 backdrop-blur-2xl text-foreground border border-border rounded-3xl shadow-[0_20px_60px_-12px_rgba(0,0,0,0.3)] flex flex-col overflow-hidden"
                            >
                                <div className="shrink-0 px-4 py-3 border-b border-border flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span
                                            className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                                            style={{ backgroundColor: shelfModalFixture.color || '#2d5016' }}
                                        >
                                            {React.createElement(FIXTURE_ICONS[shelfModalFixture.type] || Layers, { size: 16, strokeWidth: 2.5 })}
                                        </span>
                                        <div className="min-w-0">
                                            <h2 className="text-sm font-black text-primary uppercase tracking-tight truncate">
                                                {shelfModalFixture.name}
                                            </h2>
                                            <p className="text-[10px] font-bold text-muted-foreground">
                                                {(productsByFixture[shelfModalFixture.id] || []).length} sản phẩm · {shelfModalFixture.levels || 1} tầng
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShelfModalFixtureId(null);
                                            playTickSound();
                                        }}
                                        className="w-7 h-7 rounded-xl border border-border hover:bg-rose-500 hover:text-white hover:border-rose-500 text-muted-foreground flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                        <X size={14} strokeWidth={2.5} />
                                    </button>
                                </div>

                                {(shelfModalFixture.levels || 1) > 1 && (
                                    <div className="shrink-0 px-4 pt-3 pb-1">
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-[9.5px] font-black uppercase tracking-widest text-muted-foreground">
                                                Chọn tầng để xếp hàng
                                            </span>
                                            <span className="text-[10px] font-black text-primary">
                                                Tầng {shelfModalLevel} ({(productsByFixture[shelfModalFixture.id] || []).filter((p) => (p._level || 1) === shelfModalLevel).length} SP)
                                            </span>
                                        </div>
                                        <div className="flex gap-1">
                                            {Array.from({ length: shelfModalFixture.levels || 1 }, (_, i) => i + 1).map((lv) => (
                                                <button
                                                    key={lv}
                                                    type="button"
                                                    onClick={() => {
                                                        setShelfModalLevel(lv);
                                                        playTickSound();
                                                    }}
                                                    className={cn(
                                                        'flex-1 h-7 rounded-lg text-xs font-black border cursor-pointer transition-all',
                                                        shelfModalLevel === lv
                                                            ? 'bg-primary text-white border-primary shadow-xs'
                                                            : 'bg-transparent border-border text-muted-foreground hover:text-foreground'
                                                    )}
                                                >
                                                    {lv}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {(() => {
                                    const onThisLv = (productsByFixture[shelfModalFixture.id] || []).filter(
                                        (p) => (p._level || 1) === shelfModalLevel
                                    );
                                    if (onThisLv.length === 0) return null;
                                    return (
                                        <div className="shrink-0 px-4 pt-2 max-h-24 overflow-y-auto custom-scrollbar">
                                            <div className="flex flex-wrap gap-1">
                                                <AnimatePresence initial={false}>
                                                    {onThisLv.map((p) => (
                                                        <m.div
                                                            key={p.id}
                                                            layout
                                                            initial={{ opacity: 0, scale: 0.8 }}
                                                            animate={{ opacity: 1, scale: 1 }}
                                                            exit={{ opacity: 0, scale: 0.75 }}
                                                            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-primary/10 border border-primary/25 text-[10.5px] font-bold text-primary max-w-full"
                                                        >
                                                            <span className="truncate max-w-[140px]">{p.name}</span>
                                                            <button
                                                                type="button"
                                                                title="Gỡ khỏi tầng này"
                                                                onClick={() => handleToggleAssignProduct(p.id, shelfModalFixture.id, shelfModalLevel)}
                                                                className="w-3.5 h-3.5 rounded hover:bg-rose-500 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                                            >
                                                                <X size={9} strokeWidth={3} />
                                                            </button>
                                                        </m.div>
                                                    ))}
                                                </AnimatePresence>
                                            </div>
                                        </div>
                                    );
                                })()}

                                <div className="shrink-0 px-4 pt-3 pb-2 space-y-2">
                                    <div className="relative">
                                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                        <input
                                            type="text"
                                            autoFocus
                                            value={shelfModalSearch}
                                            onChange={(e) => setShelfModalSearch(e.target.value)}
                                            placeholder="Tìm thuốc / sản phẩm để xếp lên kệ..."
                                            className="w-full h-9 pl-8 pr-8 rounded-xl bg-transparent border border-border text-xs font-bold text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                                        />
                                        {shelfModalSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setShelfModalSearch('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-rose-500 cursor-pointer"
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex gap-1">
                                        {[
                                            { id: 'all', label: 'Tất cả' },
                                            { id: 'unassigned', label: 'Chưa xếp' },
                                            { id: 'this_fixture', label: 'Trên kệ này' },
                                        ].map((f) => (
                                            <button
                                                key={f.id}
                                                type="button"
                                                onClick={() => setShelfModalFilter(f.id)}
                                                className={cn(
                                                    'flex-1 py-1 rounded-xl text-[10px] font-black cursor-pointer transition-all border',
                                                    shelfModalFilter === f.id
                                                        ? 'bg-primary text-white border-primary'
                                                        : 'bg-transparent border-border text-muted-foreground hover:text-foreground'
                                                )}
                                            >
                                                {f.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 pb-4 space-y-1.5">
                                    {filteredShelfModalProducts.map((p) => {
                                        const assign = layout.productAssignments?.[String(p.id)];
                                        const isHere = assign?.fixtureId === shelfModalFixture.id;
                                        const isOnCurrentLv = isHere && (assign?.level || 1) === shelfModalLevel;
                                        const otherName = assign?.fixtureId && !isHere ? fixtureNameById.get(assign.fixtureId) : null;
                                        return (
                                            <div
                                                key={p.id}
                                                onClick={() => {
                                                    if (isHere && !isOnCurrentLv) {
                                                        handleChangeAssignedLevel(p.id, shelfModalLevel);
                                                        playTickSound();
                                                    } else {
                                                        handleToggleAssignProduct(p.id, shelfModalFixture.id, shelfModalLevel);
                                                    }
                                                }}
                                                className={cn(
                                                    'p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 active:scale-[0.98]',
                                                    isOnCurrentLv
                                                        ? 'bg-primary/12 border-primary/40'
                                                        : isHere
                                                            ? 'bg-primary/5 border-primary/20'
                                                            : 'bg-transparent border-border hover:border-primary/40 hover:bg-primary/5'
                                                )}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-black text-foreground truncate">{p.name}</p>
                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                        {p.unit && <span className="text-[10px] font-bold text-muted-foreground">{p.unit}</span>}
                                                        {isHere && (shelfModalFixture.levels || 1) > 1 && (
                                                            <span className="text-[9.5px] font-black text-primary">
                                                                • Tầng {assign.level || 1}
                                                            </span>
                                                        )}
                                                        {otherName && (
                                                            <span className="text-[9.5px] font-bold text-amber-600 dark:text-amber-400 truncate">
                                                                • Đang ở: {otherName}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <span
                                                    className={cn(
                                                        'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                                                        isOnCurrentLv
                                                            ? 'bg-primary text-white'
                                                            : 'bg-primary/10 text-primary hover:bg-primary hover:text-white'
                                                    )}
                                                >
                                                    {isOnCurrentLv ? <Check size={14} strokeWidth={3} /> : <Plus size={14} strokeWidth={3} />}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    {filteredShelfModalProducts.length === 0 && (
                                        <p className="text-center text-xs font-bold text-muted-foreground py-10">
                                            Không tìm thấy sản phẩm phù hợp
                                        </p>
                                    )}
                                </div>
                            </m.div>
                        </>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}