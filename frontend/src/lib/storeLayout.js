import axios from 'axios';

export const STORE_LAYOUT_STORAGE_KEY = 'lyang_store_layout_map';

export const FIXTURE_TYPES = {
    shelf: {
        type: 'shelf',
        label: 'Kệ hàng',
        shortLabel: 'Kệ',
        defaultW: 4,
        defaultH: 2,
        defaultColor: '#10b981',
        canHoldProducts: true,
        blocksWalk: true,
        defaultLevels: 4,
    },
    cabinet: {
        type: 'cabinet',
        label: 'Tủ kính / Tủ thuốc',
        shortLabel: 'Tủ',
        defaultW: 3,
        defaultH: 2,
        defaultColor: '#3b82f6',
        canHoldProducts: true,
        blocksWalk: true,
        defaultLevels: 3,
    },
    basket: {
        type: 'basket',
        label: 'Rổ hàng',
        shortLabel: 'Rổ',
        defaultW: 2,
        defaultH: 2,
        defaultColor: '#f97316',
        canHoldProducts: true,
        blocksWalk: true,
        defaultLevels: 1,
    },
    pallet: {
        type: 'pallet',
        label: 'Khu Pallet / Bao',
        shortLabel: 'Kho',
        defaultW: 4,
        defaultH: 3,
        defaultColor: '#f59e0b',
        canHoldProducts: true,
        blocksWalk: true,
        defaultLevels: 1,
    },
    counter: {
        type: 'counter',
        label: 'Quầy thu ngân',
        shortLabel: 'Quầy',
        defaultW: 4,
        defaultH: 2,
        defaultColor: '#8b5cf6',
        canHoldProducts: false,
        blocksWalk: true,
        defaultLevels: 1,
    },
    door: {
        type: 'door',
        label: 'Cửa ra vào',
        shortLabel: 'Cửa',
        defaultW: 3,
        defaultH: 1,
        defaultColor: '#06b6d4',
        canHoldProducts: false,
        blocksWalk: false,
        defaultLevels: 1,
    },
    wall: {
        type: 'wall',
        label: 'Tường / Vách ngăn',
        shortLabel: 'Tường',
        defaultW: 6,
        defaultH: 1,
        defaultColor: '#64748b',
        canHoldProducts: false,
        blocksWalk: true,
        defaultLevels: 1,
    },
    zone: {
        type: 'zone',
        label: 'Nhãn khu vực',
        shortLabel: 'Khu',
        defaultW: 4,
        defaultH: 2,
        defaultColor: '#ec4899',
        canHoldProducts: false,
        blocksWalk: false,
        defaultLevels: 1,
    },
    plant: {
        type: 'plant',
        label: 'Cây xanh',
        shortLabel: 'Cây',
        defaultW: 1,
        defaultH: 1,
        defaultColor: '#16a34a',
        canHoldProducts: false,
        blocksWalk: true,
        defaultLevels: 1,
    },
};

export const FLOOR_TILE_STYLES = [
    { id: 'ceramic_cream', label: 'Gạch kem', preview: '#f5efe2', grout: '#dfd5c3' },
    { id: 'ceramic_white', label: 'Gạch trắng', preview: '#f8fafc', grout: '#e2e8f0' },
    { id: 'wood_oak', label: 'Sàn gỗ sồi', preview: '#d6b285', grout: '#b88c5a' },
    { id: 'terrazzo', label: 'Đá mài', preview: '#ece9e2', grout: '#d4cec3' },
    { id: 'checker', label: 'Gạch caro', preview: '#e2e8f0', grout: '#94a3b8' },
    { id: 'concrete', label: 'Xi măng', preview: '#cbd5e1', grout: '#94a3b8' },
];

export const DEFAULT_STORE_LAYOUT = {
    version: 1,
    name: 'Sơ đồ cửa hàng chính',
    gridCols: 24,
    gridRows: 16,
    fixtures: [],
    // productAssignments: { [productId]: { fixtureId, level } }
    productAssignments: {},
    // voidCells: array of "x,y" strings representing cut-out cells outside the store floor
    voidCells: [],
    floorTile: 'ceramic_cream',
};

export const FLOOR_SHAPE_PRESETS = [
    { id: 'rect', label: 'Chữ nhật' },
    { id: 'l_left', label: 'Chữ L' },
    { id: 'l_right', label: 'Chữ L ngược' },
    { id: 'u_shape', label: 'Chữ U' },
    { id: 't_shape', label: 'Chữ T' },
];

export function generateFloorPresetVoidCells(presetId, gridCols = 24, gridRows = 16) {
    const voids = [];
    const halfW = Math.floor(gridCols / 2);
    const halfH = Math.floor(gridRows / 2);

    if (presetId === 'rect') {
        return [];
    }
    if (presetId === 'l_left') {
        // Cut top-right quadrant -> L shape
        for (let y = 0; y < halfH; y++) {
            for (let x = halfW; x < gridCols; x++) {
                voids.push(`${x},${y}`);
            }
        }
    } else if (presetId === 'l_right') {
        // Cut top-left quadrant -> mirrored L shape
        for (let y = 0; y < halfH; y++) {
            for (let x = 0; x < halfW; x++) {
                voids.push(`${x},${y}`);
            }
        }
    } else if (presetId === 'u_shape') {
        // Cut top-center courtyard -> U shape
        const leftWing = Math.max(4, Math.floor(gridCols * 0.28));
        const rightWingStart = gridCols - leftWing;
        const cutH = Math.max(4, Math.floor(gridRows * 0.52));
        for (let y = 0; y < cutH; y++) {
            for (let x = leftWing; x < rightWingStart; x++) {
                voids.push(`${x},${y}`);
            }
        }
    } else if (presetId === 't_shape') {
        // Cut bottom-left and bottom-right corners -> T shape
        const stemLeft = Math.max(4, Math.floor(gridCols * 0.28));
        const stemRight = gridCols - stemLeft;
        const topBarH = Math.max(4, Math.floor(gridRows * 0.45));
        for (let y = topBarH; y < gridRows; y++) {
            for (let x = 0; x < stemLeft; x++) {
                voids.push(`${x},${y}`);
            }
            for (let x = stemRight; x < gridCols; x++) {
                voids.push(`${x},${y}`);
            }
        }
    }
    return voids;
}

export function createSampleStoreLayout() {
    return {
        version: 1,
        name: 'Cửa hàng mẫu (2 dãy kệ + tủ + kho)',
        gridCols: 24,
        gridRows: 16,
        fixtures: [
            { id: 'door-1', type: 'door', name: 'Cửa chính', x: 10, y: 15, w: 4, h: 1, color: '#06b6d4', levels: 1 },
            { id: 'counter-1', type: 'counter', name: 'Quầy thu ngân', x: 1, y: 12, w: 5, h: 2, color: '#8b5cf6', levels: 1 },
            { id: 'cabinet-1', type: 'cabinet', name: 'Tủ thuốc 1', x: 1, y: 6, w: 2, h: 5, color: '#3b82f6', levels: 4 },
            { id: 'cabinet-2', type: 'cabinet', name: 'Tủ thuốc 2', x: 1, y: 1, w: 2, h: 4, color: '#3b82f6', levels: 4 },
            { id: 'shelf-a1', type: 'shelf', name: 'Kệ A1', x: 6, y: 2, w: 5, h: 2, color: '#10b981', levels: 4 },
            { id: 'shelf-a2', type: 'shelf', name: 'Kệ A2', x: 6, y: 6, w: 5, h: 2, color: '#10b981', levels: 4 },
            { id: 'shelf-b1', type: 'shelf', name: 'Kệ B1', x: 13, y: 2, w: 5, h: 2, color: '#10b981', levels: 4 },
            { id: 'shelf-b2', type: 'shelf', name: 'Kệ B2', x: 13, y: 6, w: 5, h: 2, color: '#10b981', levels: 4 },
            { id: 'basket-1', type: 'basket', name: 'Rổ 1', x: 7, y: 10, w: 2, h: 2, color: '#f97316', levels: 1 },
            { id: 'basket-2', type: 'basket', name: 'Rổ 2', x: 10, y: 10, w: 2, h: 2, color: '#f97316', levels: 1 },
            { id: 'pallet-1', type: 'pallet', name: 'Kho Phân / Bao 1', x: 19, y: 1, w: 4, h: 5, color: '#f59e0b', levels: 1 },
            { id: 'pallet-2', type: 'pallet', name: 'Kho Phân / Bao 2', x: 19, y: 8, w: 4, h: 5, color: '#f59e0b', levels: 1 },
            { id: 'plant-1', type: 'plant', name: 'Cây xanh 1', x: 8, y: 14, w: 1, h: 1, color: '#16a34a', levels: 1 },
            { id: 'plant-2', type: 'plant', name: 'Cây xanh 2', x: 15, y: 14, w: 1, h: 1, color: '#16a34a', levels: 1 },
        ],
        productAssignments: {},
        voidCells: [],
        floorTile: 'ceramic_cream',
    };
}

export function getCachedStoreLayout() {
    try {
        const raw = localStorage.getItem(STORE_LAYOUT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.fixtures)) {
            return {
                ...DEFAULT_STORE_LAYOUT,
                ...parsed,
                productAssignments: parsed.productAssignments || {},
            };
        }
    } catch (e) {
        console.error('Failed to parse cached store layout:', e);
    }
    return null;
}

export function setCachedStoreLayout(layout) {
    try {
        localStorage.setItem(STORE_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
        window.dispatchEvent(new CustomEvent('store_layout_updated', { detail: layout }));
    } catch (e) {
        console.error('Failed to cache store layout:', e);
    }
}

export async function fetchStoreLayoutFromServer() {
    try {
        const res = await axios.get('/api/settings');
        const data = res.data?.store_layout_map;
        if (data) {
            const parsed = typeof data === 'string' ? JSON.parse(data) : data;
            if (parsed && Array.isArray(parsed.fixtures)) {
                const normalized = {
                    ...DEFAULT_STORE_LAYOUT,
                    ...parsed,
                    productAssignments: parsed.productAssignments || {},
                };
                setCachedStoreLayout(normalized);
                return normalized;
            }
        }
    } catch (e) {
        console.error('Failed to load store layout from server:', e);
    }
    return getCachedStoreLayout() || DEFAULT_STORE_LAYOUT;
}

export async function saveStoreLayoutToServer(layout) {
    setCachedStoreLayout(layout);
    await axios.post('/api/settings', {
        store_layout_map: layout,
    });
    return layout;
}

/**
 * Find the nearest walkable cell adjacent to a fixture (so the walking path
 * stops right in front of the shelf/cabinet rather than inside a solid wall).
 */
function findAccessCell(fixture, gridCols, gridRows, blockedGrid) {
    const candidates = [];
    // Check perimeter cells around the fixture
    for (let x = fixture.x - 1; x <= fixture.x + fixture.w; x++) {
        for (let y = fixture.y - 1; y <= fixture.y + fixture.h; y++) {
            const isInside = x >= fixture.x && x < fixture.x + fixture.w && y >= fixture.y && y < fixture.y + fixture.h;
            if (isInside) continue;
            if (x < 0 || y < 0 || x >= gridCols || y >= gridRows) continue;
            if (!blockedGrid[y][x]) {
                // Prefer cells closest to fixture center
                const cx = fixture.x + fixture.w / 2;
                const cy = fixture.y + fixture.h / 2;
                const dist = Math.abs(x + 0.5 - cx) + Math.abs(y + 0.5 - cy);
                candidates.push({ x, y, dist });
            }
        }
    }
    if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        return { x: candidates[0].x, y: candidates[0].y };
    }
    // Fallback to fixture center
    return {
        x: Math.min(gridCols - 1, Math.max(0, Math.floor(fixture.x + fixture.w / 2))),
        y: Math.min(gridRows - 1, Math.max(0, Math.floor(fixture.y + fixture.h / 2))),
    };
}

/**
 * BFS shortest path on the store grid between two cells (avoiding walls/fixtures).
 */
function bfsGridPath(start, end, gridCols, gridRows, blockedGrid) {
    if (start.x === end.x && start.y === end.y) {
        return [{ x: start.x, y: start.y }];
    }

    const key = (x, y) => `${x},${y}`;
    const queue = [start];
    const parent = new Map();
    parent.set(key(start.x, start.y), null);

    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ];

    let found = false;
    while (queue.length > 0) {
        const curr = queue.shift();
        if (curr.x === end.x && curr.y === end.y) {
            found = true;
            break;
        }
        for (const [dx, dy] of dirs) {
            const nx = curr.x + dx;
            const ny = curr.y + dy;
            if (nx < 0 || ny < 0 || nx >= gridCols || ny >= gridRows) continue;
            const k = key(nx, ny);
            if (parent.has(k)) continue;
            if (blockedGrid[ny][nx] && !(nx === end.x && ny === end.y)) continue;
            parent.set(k, curr);
            queue.push({ x: nx, y: ny });
        }
    }

    if (!found) {
        // Straight fallback if enclosed
        return [start, end];
    }

    const path = [];
    let cur = end;
    while (cur) {
        path.push(cur);
        cur = parent.get(key(cur.x, cur.y));
    }
    path.reverse();
    return path;
}

/**
 * Optimize picking order for a list of cart items using the store layout.
 * - Groups products on the same shelf/cabinet together.
 * - Uses BFS grid distances (avoiding walls/shelves) + Nearest-Neighbor + 2-opt TSP
 *   starting from the checkout counter (or door).
 *
 * Returns:
 * {
 *   hasLocations: boolean,
 *   sortedItems: Array,      // cart items sorted by optimal picking order, with `_storeLocation`
 *   stops: Array,            // ordered fixture stops [{ step, fixture, accessCell, items }]
 *   routePoints: Array,      // [{ x, y }] grid cells forming the full walking route
 *   startFixture: Object|null,
 *   startCell: { x, y },
 *   totalSteps: number,
 *   mappedCount: number,
 *   unmappedCount: number,
 * }
 */
export function optimizePickingOrder(cartItems = [], layoutInput = null) {
    const layout = layoutInput || getCachedStoreLayout();
    if (!layout || !Array.isArray(layout.fixtures) || layout.fixtures.length === 0) {
        return {
            hasLocations: false,
            sortedItems: cartItems,
            stops: [],
            routePoints: [],
            startFixture: null,
            startCell: { x: 0, y: 0 },
            totalSteps: 0,
            mappedCount: 0,
            unmappedCount: cartItems.length,
        };
    }

    const gridCols = layout.gridCols || 24;
    const gridRows = layout.gridRows || 16;
    const fixturesById = new Map(layout.fixtures.map((f) => [f.id, f]));
    const assignments = layout.productAssignments || {};

    // Build blocked grid (walls/fixtures + void out-of-bounds floor cells)
    const blockedGrid = Array.from({ length: gridRows }, () => Array(gridCols).fill(false));
    if (Array.isArray(layout.voidCells)) {
        for (const key of layout.voidCells) {
            const [vx, vy] = String(key).split(',').map(Number);
            if (!Number.isNaN(vx) && !Number.isNaN(vy) && vy >= 0 && vy < gridRows && vx >= 0 && vx < gridCols) {
                blockedGrid[vy][vx] = true;
            }
        }
    }
    for (const f of layout.fixtures) {
        const meta = FIXTURE_TYPES[f.type];
        if (meta && meta.blocksWalk) {
            for (let y = f.y; y < Math.min(gridRows, f.y + f.h); y++) {
                for (let x = f.x; x < Math.min(gridCols, f.x + f.w); x++) {
                    if (y >= 0 && x >= 0) blockedGrid[y][x] = true;
                }
            }
        }
    }

    // Group cart items by fixture
    const fixtureGroups = new Map();
    const unmappedItems = [];

    cartItems.forEach((item) => {
        const pid = String(item.product_id ?? item.id ?? '');
        const assign = pid ? assignments[pid] : null;
        const fixture = assign ? fixturesById.get(assign.fixtureId) : null;
        if (fixture) {
            if (!fixtureGroups.has(fixture.id)) {
                fixtureGroups.set(fixture.id, {
                    fixture,
                    accessCell: findAccessCell(fixture, gridCols, gridRows, blockedGrid),
                    items: [],
                });
            }
            fixtureGroups.get(fixture.id).items.push({
                ...item,
                _storeLocation: {
                    fixtureId: fixture.id,
                    fixtureName: fixture.name,
                    fixtureType: fixture.type,
                    level: assign.level || 1,
                },
            });
        } else {
            unmappedItems.push(item);
        }
    });

    if (fixtureGroups.size === 0) {
        return {
            hasLocations: false,
            sortedItems: cartItems,
            stops: [],
            routePoints: [],
            startFixture: null,
            startCell: { x: 0, y: 0 },
            totalSteps: 0,
            mappedCount: 0,
            unmappedCount: cartItems.length,
        };
    }

    // Determine start point: counter -> door -> (0, gridRows - 1)
    const startFixture =
        layout.fixtures.find((f) => f.type === 'counter') ||
        layout.fixtures.find((f) => f.type === 'door') ||
        null;
    const startCell = startFixture
        ? findAccessCell(startFixture, gridCols, gridRows, blockedGrid)
        : { x: 0, y: gridRows - 1 };

    const groupList = Array.from(fixtureGroups.values());

    // Precompute pairwise BFS paths & distances between start + all stops
    const nodes = [{ accessCell: startCell }, ...groupList];
    const n = nodes.length;
    const distMatrix = Array.from({ length: n }, () => Array(n).fill(0));
    const pathCache = new Map();

    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const p = bfsGridPath(nodes[i].accessCell, nodes[j].accessCell, gridCols, gridRows, blockedGrid);
            const d = p.length - 1;
            distMatrix[i][j] = d;
            distMatrix[j][i] = d;
            pathCache.set(`${i}-${j}`, p);
            pathCache.set(`${j}-${i}`, [...p].reverse());
        }
    }

    // Nearest-neighbor starting from node 0 (counter)
    const visited = new Set([0]);
    const order = [0];
    while (order.length < n) {
        const last = order[order.length - 1];
        let bestNext = -1;
        let bestDist = Infinity;
        for (let j = 1; j < n; j++) {
            if (!visited.has(j) && distMatrix[last][j] < bestDist) {
                bestDist = distMatrix[last][j];
                bestNext = j;
            }
        }
        if (bestNext === -1) break;
        visited.add(bestNext);
        order.push(bestNext);
    }

    // 2-opt refinement for even shorter open path starting at 0
    if (order.length > 3) {
        let improved = true;
        let guard = 0;
        while (improved && guard < 40) {
            improved = false;
            guard++;
            for (let i = 1; i < order.length - 1; i++) {
                for (let j = i + 1; j < order.length; j++) {
                    const a = order[i - 1];
                    const b = order[i];
                    const c = order[j];
                    const d = j + 1 < order.length ? order[j + 1] : null;
                    const currentDist = distMatrix[a][b] + (d !== null ? distMatrix[c][d] : 0);
                    const newDist = distMatrix[a][c] + (d !== null ? distMatrix[b][d] : 0);
                    if (newDist < currentDist) {
                        const reversed = order.slice(i, j + 1).reverse();
                        order.splice(i, j - i + 1, ...reversed);
                        improved = true;
                    }
                }
            }
        }
    }

    // Build ordered stops, full routePoints, and sortedItems
    const stops = [];
    const sortedItems = [];
    const routePoints = [];
    let totalSteps = 0;

    for (let k = 1; k < order.length; k++) {
        const prevIdx = order[k - 1];
        const currIdx = order[k];
        const seg = pathCache.get(`${prevIdx}-${currIdx}`) || [];
        if (seg.length > 0) {
            if (routePoints.length === 0) {
                routePoints.push(...seg);
            } else {
                routePoints.push(...seg.slice(1));
            }
            totalSteps += Math.max(0, seg.length - 1);
        }

        const grp = groupList[currIdx - 1];
        // Sort items within the same shelf by level ascending
        const itemsByLevel = [...grp.items].sort(
            (a, b) => (a._storeLocation?.level || 1) - (b._storeLocation?.level || 1)
        );
        stops.push({
            step: k,
            fixture: grp.fixture,
            accessCell: grp.accessCell,
            items: itemsByLevel,
        });
        itemsByLevel.forEach((it) => {
            sortedItems.push({
                ...it,
                _storeLocation: {
                    ...it._storeLocation,
                    stepOrder: k,
                },
            });
        });
    }

    // Append unmapped items at the end
    unmappedItems.forEach((it) => sortedItems.push(it));

    return {
        hasLocations: true,
        sortedItems,
        stops,
        routePoints,
        startFixture,
        startCell,
        totalSteps,
        mappedCount: sortedItems.length - unmappedItems.length,
        unmappedCount: unmappedItems.length,
    };
}

