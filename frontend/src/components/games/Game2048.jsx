import React, { useState, useEffect, useCallback, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { RotateCcw, Undo, Trophy, Sparkles, Grid2x2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Crown } from 'lucide-react';
import { getSharedAudioContext } from '../../lib/gameAudio';

const GRID_SIZE = 4;

const TILE_TIERS = {
    2:      { cls: 'bg-[#f4f7ef] dark:bg-slate-800 text-[#2d5016] dark:text-emerald-200 border-[#2d5016]/15', name: 'Mầm Xanh' },
    4:      { cls: 'bg-[#e6f0da] dark:bg-emerald-950/90 text-[#2d5016] dark:text-emerald-200 border-[#2d5016]/20', name: 'Chồi Non' },
    8:      { cls: 'bg-[#cfe4b7] dark:bg-emerald-900/90 text-[#1e3a0f] dark:text-emerald-100 border-[#2d5016]/25', name: 'Lá Non' },
    16:     { cls: 'bg-[#a3cc7e] dark:bg-emerald-800 text-[#1a330c] dark:text-white border-emerald-600/30', name: 'Cành Tươi' },
    32:     { cls: 'bg-[#6ca847] dark:bg-emerald-700 text-white border-emerald-500/35 shadow-sm', name: 'Tán Xanh' },
    64:     { cls: 'bg-[#3a681d] dark:bg-emerald-600 text-white border-emerald-400/35 shadow-sm', name: 'Cổ Thụ' },
    128:    { cls: 'bg-gradient-to-br from-[#d4a574] to-[#b57f47] text-white border-amber-300/40 shadow-md', name: 'Hổ Phách' },
    256:    { cls: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white border-amber-300/50 shadow-md', name: 'Mùa Vàng' },
    512:    { cls: 'bg-gradient-to-br from-orange-500 to-rose-500 text-white border-orange-300/50 shadow-md', name: 'Rực Lửa' },
    1024:   { cls: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white border-rose-300/50 shadow-lg', name: 'Hồng Ngọc' },
    2048:   { cls: 'bg-gradient-to-br from-amber-400 via-yellow-500 to-emerald-600 text-white border-yellow-200/70 shadow-lg ring-2 ring-amber-300/60', name: 'Chúa Tể 2048' },
    4096:   { cls: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 text-white border-teal-200/70 shadow-lg ring-2 ring-teal-300/60', name: 'Ngọc Bích 4K' },
    8192:   { cls: 'bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-700 text-white border-sky-200/70 shadow-lg ring-2 ring-sky-300/60', name: 'Hoàng Kim 8K' },
    16384:  { cls: 'bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-600 text-white border-fuchsia-200/70 shadow-xl ring-2 ring-purple-300/60', name: 'Huyền Thoại 16K' },
    32768:  { cls: 'bg-gradient-to-br from-fuchsia-500 via-rose-600 to-amber-500 text-white border-rose-200/70 shadow-xl ring-2 ring-fuchsia-300/60', name: 'Thiên Hà 32K' },
    65536:  { cls: 'bg-gradient-to-br from-slate-900 via-emerald-600 to-amber-400 text-white border-amber-200/80 shadow-xl ring-2 ring-amber-300/70', name: 'Tối Thượng 65K' },
};

const getTileTier = (val) => TILE_TIERS[val] || {
    cls: 'bg-gradient-to-br from-indigo-950 via-fuchsia-600 to-amber-300 text-white border-white/80 shadow-xl ring-2 ring-white/60',
    name: 'Vô Cực'
};

const getTileFontSize = (val) => {
    if (val >= 100000) return 'text-sm sm:text-base';
    if (val >= 10000) return 'text-base sm:text-lg';
    if (val >= 1024) return 'text-lg sm:text-2xl';
    if (val >= 128) return 'text-2xl sm:text-3xl';
    return 'text-3xl sm:text-4xl';
};

const play2048Sound = (type, enabled, val = 4) => {
    if (!enabled) return;
    try {
        const ctx = getSharedAudioContext();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        const now = ctx.currentTime;

        if (type === 'merge') {
            const pitchBoost = Math.min(340, Math.log2(Math.max(2, val)) * 28);
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(320 + pitchBoost, now);
            osc.frequency.exponentialRampToValueAtTime(520 + pitchBoost, now + 0.09);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.005, now + 0.11);
            osc.start(now);
            osc.stop(now + 0.11);
        } else if (type === 'move') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(210, now);
            osc.frequency.exponentialRampToValueAtTime(165, now + 0.05);
            gain.gain.setValueAtTime(0.055, now);
            gain.gain.exponentialRampToValueAtTime(0.005, now + 0.06);
            osc.start(now);
            osc.stop(now + 0.06);
        } else if (type === 'milestone') {
            osc.type = 'triangle';
            gain.gain.setValueAtTime(0.14, now);
            [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                osc.frequency.setValueAtTime(f, now + idx * 0.09);
            });
            gain.gain.exponentialRampToValueAtTime(0.005, now + 0.6);
            osc.start(now);
            osc.stop(now + 0.6);
        }
    } catch {}
};

let nextTileUid = 1;

const spawnTileIntoList = (tiles) => {
    const occupied = new Set(tiles.map(t => `${t.r}-${t.c}`));
    const empty = [];
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (!occupied.has(`${r}-${c}`)) empty.push({ r, c });
        }
    }
    if (empty.length === 0) return tiles;
    const spot = empty[Math.floor(Math.random() * empty.length)];
    return [
        ...tiles,
        { id: nextTileUid++, val: Math.random() < 0.9 ? 2 : 4, r: spot.r, c: spot.c, isNew: true, isMerged: false }
    ];
};

const createInitialTiles = () => spawnTileIntoList(spawnTileIntoList([]));

const moveTilesList = (tiles, direction) => {
    // Build 4x4 lookup of current tiles
    const board = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
    tiles.forEach(t => {
        board[t.r][t.c] = { ...t, isNew: false, isMerged: false };
    });

    const isHorizontal = direction === 'left' || direction === 'right';
    const isReverse = direction === 'right' || direction === 'down';

    const nextTiles = [];
    let gained = 0;
    let maxMergedVal = 0;
    let changed = false;

    for (let line = 0; line < GRID_SIZE; line++) {
        const lineItems = [];
        for (let pos = 0; pos < GRID_SIZE; pos++) {
            const idx = isReverse ? GRID_SIZE - 1 - pos : pos;
            const r = isHorizontal ? line : idx;
            const c = isHorizontal ? idx : line;
            if (board[r][c]) lineItems.push(board[r][c]);
        }

        let targetPos = 0;
        for (let i = 0; i < lineItems.length; i++) {
            const destIdx = isReverse ? GRID_SIZE - 1 - targetPos : targetPos;
            const destR = isHorizontal ? line : destIdx;
            const destC = isHorizontal ? destIdx : line;

            if (i + 1 < lineItems.length && lineItems[i].val === lineItems[i + 1].val) {
                const mergedVal = lineItems[i].val * 2;
                gained += mergedVal;
                if (mergedVal > maxMergedVal) maxMergedVal = mergedVal;
                changed = true;
                // Keep the first tile's id so it slides smoothly to destination and pops!
                nextTiles.push({
                    id: lineItems[i].id,
                    val: mergedVal,
                    r: destR,
                    c: destC,
                    isNew: false,
                    isMerged: true
                });
                i++;
            } else {
                const t = lineItems[i];
                if (t.r !== destR || t.c !== destC) changed = true;
                nextTiles.push({
                    ...t,
                    r: destR,
                    c: destC,
                    isNew: false,
                    isMerged: false
                });
            }
            targetPos++;
        }
    }

    return { tiles: nextTiles, gained, maxMergedVal, changed };
};

const canMoveTiles = (tiles) => {
    if (tiles.length < GRID_SIZE * GRID_SIZE) return true;
    const grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
    tiles.forEach(t => { grid[t.r][t.c] = t.val; });
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (c + 1 < GRID_SIZE && grid[r][c] === grid[r][c + 1]) return true;
            if (r + 1 < GRID_SIZE && grid[r][c] === grid[r + 1][c]) return true;
        }
    }
    return false;
};

const SAVE_2048_KEY = 'pos_2048_save_state';

const loadSaved2048 = () => {
    try {
        const raw = localStorage.getItem(SAVE_2048_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tiles) && parsed.tiles.length > 0) {
            const maxId = parsed.tiles.reduce((m, t) => Math.max(m, Number(t.id) || 0), 0);
            if (maxId >= nextTileUid) nextTileUid = maxId + 1;
            return parsed;
        }
    } catch {}
    return null;
};

export default function Game2048({ soundEnabled = true }) {
    const initialSavedRef = useRef(loadSaved2048());
    const [tiles, setTiles] = useState(() => initialSavedRef.current?.tiles || createInitialTiles());
    const [score, setScore] = useState(() => Number(initialSavedRef.current?.score || 0));
    const [scoreDelta, setScoreDelta] = useState(null);
    const [bestScore, setBestScore] = useState(() => parseInt(localStorage.getItem('pos_2048_best') || '0', 10));
    const [bestTileEver, setBestTileEver] = useState(() => parseInt(localStorage.getItem('pos_2048_best_tile') || '2', 10));
    const [prevState, setPrevState] = useState(() => initialSavedRef.current?.prevState || null);
    const [milestoneBanner, setMilestoneBanner] = useState(null);
    const [gameOver, setGameOver] = useState(() => Boolean(initialSavedRef.current?.gameOver));
    const touchStartRef = useRef(null);
    const celebratedRef = useRef(new Set(initialSavedRef.current?.celebrated || []));

    // Auto-save 2048 state whenever tiles/score/gameOver changes
    useEffect(() => {
        try {
            localStorage.setItem(SAVE_2048_KEY, JSON.stringify({
                tiles: tiles.map(t => ({ ...t, isNew: false, isMerged: false })),
                score,
                prevState,
                gameOver,
                celebrated: Array.from(celebratedRef.current)
            }));
        } catch {}
    }, [tiles, score, prevState, gameOver]);

    const currentMaxTile = tiles.reduce((max, t) => Math.max(max, t.val), 2);
    const nextGoalTile = Math.max(2048, currentMaxTile * 2);
    const currentTier = getTileTier(currentMaxTile);

    const handleMove = useCallback((dir) => {
        if (gameOver) return;
        const { tiles: movedTiles, gained, maxMergedVal, changed } = moveTilesList(tiles, dir);
        if (!changed) return;

        setPrevState({ tiles: tiles.map(t => ({ ...t })), score });
        const withNew = spawnTileIntoList(movedTiles);
        const newScore = score + gained;

        setTiles(withNew);
        setScore(newScore);

        if (gained > 0) {
            setScoreDelta({ id: Date.now(), val: gained });
        }

        if (newScore > bestScore) {
            setBestScore(newScore);
            localStorage.setItem('pos_2048_best', String(newScore));
        }

        const newMax = withNew.reduce((mVal, t) => Math.max(mVal, t.val), 2);
        if (newMax > bestTileEver) {
            setBestTileEver(newMax);
            localStorage.setItem('pos_2048_best_tile', String(newMax));
        }

        // Celebrate major milestones: 2048, 4096, 8192, 16384, 32768, 65536
        if (maxMergedVal >= 2048 && !celebratedRef.current.has(maxMergedVal)) {
            celebratedRef.current.add(maxMergedVal);
            setMilestoneBanner({ val: maxMergedVal, tier: getTileTier(maxMergedVal) });
            play2048Sound('milestone', soundEnabled, maxMergedVal);
        } else {
            play2048Sound(maxMergedVal > 0 ? 'merge' : 'move', soundEnabled, maxMergedVal);
        }

        if (!canMoveTiles(withNew)) {
            setGameOver(true);
        }
    }, [tiles, score, bestScore, bestTileEver, gameOver, soundEnabled]);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            if (['ArrowUp', 'w', 'W'].includes(e.key)) { e.preventDefault(); handleMove('up'); }
            else if (['ArrowDown', 's', 'S'].includes(e.key)) { e.preventDefault(); handleMove('down'); }
            else if (['ArrowLeft', 'a', 'A'].includes(e.key)) { e.preventDefault(); handleMove('left'); }
            else if (['ArrowRight', 'd', 'D'].includes(e.key)) { e.preventDefault(); handleMove('right'); }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [handleMove]);

    const handleRestart = () => {
        localStorage.removeItem(SAVE_2048_KEY);
        setTiles(createInitialTiles());
        setScore(0);
        setScoreDelta(null);
        setPrevState(null);
        setMilestoneBanner(null);
        setGameOver(false);
        celebratedRef.current = new Set();
    };

    const handleUndo = () => {
        if (!prevState) return;
        setTiles(prevState.tiles);
        setScore(prevState.score);
        setGameOver(false);
        setPrevState(null);
    };

    return (
        <div className="w-full h-full min-h-0 flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-4 p-1 sm:p-2 overflow-hidden select-none">
            <style>{`
                @keyframes tileSpawnPop {
                    0% { opacity: 0; transform: scale(0.35); }
                    70% { opacity: 1; transform: scale(1.06); }
                    100% { opacity: 1; transform: scale(1); }
                }
                @keyframes tileMergePop {
                    0% { transform: scale(1); }
                    45% { transform: scale(1.14); }
                    100% { transform: scale(1); }
                }
                .tile-spawn-anim { animation: tileSpawnPop 170ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
                .tile-merge-anim { animation: tileMergePop 190ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            `}</style>

            {/* Left Column (PC): Scoreboard & Controls */}
            <div className="w-full lg:w-72 xl:w-80 shrink-0 flex flex-col gap-3 justify-between h-full min-h-0">
                <div className="pos-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 flex items-center justify-center shrink-0">
                                <Grid2x2 size={18} />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-base font-black text-primary dark:text-emerald-300 uppercase tracking-tight truncate">
                                    2048 Endless
                                </h2>
                                <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                    Tự động lưu sau mỗi nước đi
                                </p>
                            </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-primary/10 text-primary dark:text-emerald-300 border border-primary/15 shrink-0">
                            {currentTier.name}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-xl bg-primary/[0.06] dark:bg-slate-900/60 border border-primary/15 relative overflow-hidden">
                            <div className="text-[10px] font-black uppercase tracking-widest text-primary/75 dark:text-emerald-400">
                                Điểm số
                            </div>
                            <div className="text-2xl font-black text-primary dark:text-emerald-300 tabular-nums mt-0.5 flex items-baseline gap-1.5">
                                <span>{score.toLocaleString()}</span>
                                <AnimatePresence>
                                    {scoreDelta && (
                                        <m.span
                                            key={scoreDelta.id}
                                            initial={{ opacity: 1, y: 0 }}
                                            animate={{ opacity: 0, y: -14 }}
                                            transition={{ duration: 0.65 }}
                                            className="text-xs font-black text-emerald-600 dark:text-emerald-400"
                                        >
                                            +{scoreDelta.val}
                                        </m.span>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-500/[0.08] dark:bg-amber-500/10 border border-amber-500/20">
                            <div className="text-[10px] font-black uppercase tracking-widest text-amber-800/80 dark:text-amber-400 flex items-center gap-1">
                                <Trophy size={11} /> Kỷ lục
                            </div>
                            <div className="text-2xl font-black text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                                {bestScore.toLocaleString()}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={handleUndo}
                            disabled={!prevState}
                            className="py-2.5 px-3 rounded-xl bg-white/75 dark:bg-slate-800/70 border border-primary/15 dark:border-slate-700 text-primary dark:text-emerald-300 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 hover:bg-primary/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Undo size={14} /> Hoàn tác
                        </button>
                        <button
                            type="button"
                            onClick={handleRestart}
                            className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-primary to-[#3a681d] dark:from-emerald-600 dark:to-emerald-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
                        >
                            <RotateCcw size={14} /> Chơi mới
                        </button>
                    </div>
                </div>

                {/* D-Pad + Keyboard Guide */}
                <div className="pos-card rounded-2xl p-4 flex-1 flex flex-col items-center justify-center gap-3">
                    <div className="text-[10px] font-black uppercase tracking-widest text-primary/80 dark:text-emerald-400">
                        Điều khiển PC / Nút bấm
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 w-36">
                        <div />
                        <button type="button" onClick={() => handleMove('up')} className="h-10 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer active:scale-95">
                            <ArrowUp size={16} />
                        </button>
                        <div />
                        <button type="button" onClick={() => handleMove('left')} className="h-10 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer active:scale-95">
                            <ArrowLeft size={16} />
                        </button>
                        <button type="button" onClick={() => handleMove('down')} className="h-10 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer active:scale-95">
                            <ArrowDown size={16} />
                        </button>
                        <button type="button" onClick={() => handleMove('right')} className="h-10 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer active:scale-95">
                            <ArrowRight size={16} />
                        </button>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <kbd className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary dark:text-emerald-300 font-mono text-[10px] font-black">↑ ↓ ← →</kbd>
                        <span>hoặc</span>
                        <kbd className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary dark:text-emerald-300 font-mono text-[10px] font-black">W A S D</kbd>
                    </div>
                </div>
            </div>

            {/* Center Stage: Full-Height Pixel-Perfect 4x4 Botanical Board */}
            <div className="flex-1 flex items-center justify-center h-full min-h-0">
                <div
                    className="pos-card rounded-3xl p-3.5 sm:p-4 aspect-square h-full max-h-[80vh] w-auto max-w-full relative select-none"
                    onTouchStart={(e) => {
                        const t = e.touches[0];
                        touchStartRef.current = { x: t.clientX, y: t.clientY };
                    }}
                    onTouchEnd={(e) => {
                        if (!touchStartRef.current) return;
                        const t = e.changedTouches[0];
                        const dx = t.clientX - touchStartRef.current.x;
                        const dy = t.clientY - touchStartRef.current.y;
                        touchStartRef.current = null;
                        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
                        if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'right' : 'left');
                        else handleMove(dy > 0 ? 'down' : 'up');
                    }}
                >
                    {/* Shared coordinate frame: p-1.5 on outer + p-1.5 on every 25%x25% slot & tile => 0px offset! */}
                    <div className="relative w-full h-full bg-primary/[0.06] dark:bg-slate-900/75 p-1.5 rounded-2xl border border-primary/15 dark:border-slate-700/70">
                        {/* Static Background Cell Slots (exact 25%x25% with p-1.5) */}
                        <div className="grid grid-cols-4 grid-rows-4 w-full h-full">
                            {Array.from({ length: 16 }).map((_, i) => (
                                <div key={i} className="p-1.5">
                                    <div className="w-full h-full rounded-2xl bg-primary/[0.06] dark:bg-slate-800/55 border border-primary/[0.07] dark:border-slate-700/40" />
                                </div>
                            ))}
                        </div>

                        {/* Smoothly Gliding Foreground Tiles Layer (exact same inset-1.5 & 25%x25% with p-1.5) */}
                        <div className="absolute inset-1.5 pointer-events-none">
                            {tiles.map((t) => {
                                const tier = getTileTier(t.val);
                                return (
                                    <div
                                        key={t.id}
                                        style={{
                                            width: '25%',
                                            height: '25%',
                                            transform: `translate3d(${t.c * 100}%, ${t.r * 100}%, 0)`,
                                            transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
                                            willChange: 'transform'
                                        }}
                                        className="absolute top-0 left-0 p-1.5"
                                    >
                                        <div
                                            key={`${t.id}-${t.val}`}
                                            className={`w-full h-full rounded-2xl border flex items-center justify-center font-black tabular-nums ${tier.cls} ${getTileFontSize(t.val)} ${
                                                t.isNew ? 'tile-spawn-anim' : t.isMerged ? 'tile-merge-anim' : ''
                                            }`}
                                        >
                                            {t.val}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Milestone Celebration Banner (2048, 4096, 8192...) */}
                    <AnimatePresence>
                        {milestoneBanner && !gameOver && (
                            <m.div
                                initial={{ opacity: 0, scale: 0.94 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.96 }}
                                className="absolute inset-0 rounded-3xl bg-white/85 dark:bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-4 z-20"
                            >
                                <div className={`w-20 h-20 rounded-3xl border flex items-center justify-center font-black text-2xl ${milestoneBanner.tier.cls}`}>
                                    {milestoneBanner.val}
                                </div>
                                <div>
                                    <div className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
                                        Đạt mốc huyền thoại mới!
                                    </div>
                                    <h3 className="text-2xl font-black text-primary dark:text-emerald-300 uppercase tracking-tight mt-0.5">
                                        {milestoneBanner.tier.name}
                                    </h3>
                                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                        Tiếp tục chinh phục mốc <strong className="text-primary dark:text-emerald-300">{milestoneBanner.val * 2}</strong>!
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setMilestoneBanner(null)}
                                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-[#3a681d] text-white font-black text-xs uppercase tracking-wider shadow-sm cursor-pointer"
                                >
                                    Chơi tiếp lên {milestoneBanner.val * 2}
                                </button>
                            </m.div>
                        )}
                    </AnimatePresence>

                    {/* Game Over Overlay */}
                    <AnimatePresence>
                        {gameOver && (
                            <m.div
                                initial={{ opacity: 0, scale: 0.96 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 rounded-3xl bg-white/88 dark:bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-4 z-20"
                            >
                                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-lg">
                                    <Sparkles size={28} />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-rose-600 dark:text-rose-400 uppercase tracking-tight">
                                        Hết nước đi!
                                    </h3>
                                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-1">
                                        Điểm: <span className="text-primary dark:text-emerald-300 font-black">{score.toLocaleString()}</span> • Ô lớn nhất: <span className="text-amber-600 dark:text-amber-400 font-black">{currentMaxTile}</span>
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    {prevState && (
                                        <button
                                            type="button"
                                            onClick={handleUndo}
                                            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs uppercase tracking-wider cursor-pointer"
                                        >
                                            Hoàn tác
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleRestart}
                                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-[#3a681d] text-white font-black text-xs uppercase tracking-wider cursor-pointer"
                                    >
                                        Chơi ván mới
                                    </button>
                                </div>
                            </m.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Right Column (PC): High-Tier Ladder & Milestones */}
            <div className="w-full lg:w-72 xl:w-80 shrink-0 flex flex-col gap-3 h-full min-h-0">
                <div className="pos-card rounded-2xl p-4 flex-1 flex flex-col gap-3 overflow-y-auto custom-scrollbar">
                    <div className="flex items-center justify-between pb-2 border-b border-primary/10 dark:border-slate-700/60">
                        <span className="text-[10px] font-black uppercase tracking-widest text-primary/80 dark:text-emerald-400 flex items-center gap-1.5">
                            <Crown size={13} className="text-amber-500" /> Bảng cấp bậc siêu cấp
                        </span>
                        <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 tabular-nums">
                            Max: {bestTileEver}
                        </span>
                    </div>

                    <div className="space-y-2 flex-1">
                        {[2048, 4096, 8192, 16384, 32768, 65536].map(mVal => {
                            const tier = getTileTier(mVal);
                            const unlocked = bestTileEver >= mVal;
                            const isNext = !unlocked && mVal === nextGoalTile;
                            return (
                                <div
                                    key={mVal}
                                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                                        unlocked
                                            ? 'bg-primary/[0.06] border-primary/25 dark:bg-emerald-500/10'
                                            : isNext
                                                ? 'bg-amber-500/[0.06] border-amber-500/25'
                                                : 'bg-white/40 dark:bg-slate-900/40 border-primary/10 dark:border-slate-800 opacity-65'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className={`w-12 h-8 rounded-lg border flex items-center justify-center text-[11px] font-black tabular-nums shrink-0 ${tier.cls}`}>
                                            {mVal >= 1024 ? `${mVal / 1024}K` : mVal}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                                                {tier.name}
                                            </div>
                                            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                                {unlocked ? 'Đã chinh phục' : isNext ? 'Mục tiêu kế tiếp' : `Mốc ${mVal.toLocaleString()}`}
                                            </div>
                                        </div>
                                    </div>
                                    {unlocked && (
                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                                            Đạt
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
