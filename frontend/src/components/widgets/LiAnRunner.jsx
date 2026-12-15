import React, { useState, useEffect, useRef, memo } from 'react';
import { sakugaVfx } from '../../lib/sakugaVfx';

const BUBBLE_SELECTOR = [
    '#partner-card-bubble',
    '#debt-card-bubble',
    '#note-bubble',
    '#ship-bubble',
    '#cash-bubble',
    '#debt-payment-bubble',
    '[data-bubble="payment"]',
    '#total-amount-bubble',
].join(', ');

const isInputFocused = () => {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    if (tag === 'INPUT') {
        const type = (el.type || '').toLowerCase();
        return type !== 'range' && type !== 'checkbox' && type !== 'radio' && type !== 'button';
    }
    return tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

/**
 * LiAnRunner - Controllable 2D platformer sprite-sheet character for POS
 * Stands still by default; when no input (F2, etc.) is focused:
 * ArrowLeft / ArrowRight to move, ArrowUp / Space to jump/action.
 */
const LiAnRunner = memo(() => {
    const [showHitboxes, setShowHitboxes] = useState(false);
    const [charEnabled, setCharEnabled] = useState(() => localStorage.getItem('lian_char_enabled') !== 'false');
    const [skillFx, setSkillFx] = useState(null);
    const skillTimerRef = useRef(null);
    const [charScale, setCharScale] = useState(() => {
        const v = parseFloat(localStorage.getItem('lian_char_scale') || '1');
        return Number.isFinite(v) ? Math.min(2.0, Math.max(0.6, v)) : 1;
    });
    const [debugBoxes, setDebugBoxes] = useState({ groundY: 12, minX: 76, maxX: 800, bubbles: [] });
    const [offsets, setOffsets] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('lian_hitbox_offsets') || '{}');
        } catch {
            return {};
        }
    });
    const offsetsRef = useRef(offsets);
    offsetsRef.current = offsets;

    const [customBoxes, setCustomBoxes] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('lian_custom_hitboxes') || '[]');
        } catch {
            return [];
        }
    });
    const customBoxesRef = useRef(customBoxes);
    customBoxesRef.current = customBoxes;

    const getDefaultPos = () => {
        try {
            const saved = JSON.parse(localStorage.getItem('lian_default_pos') || 'null');
            if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
                return saved;
            }
        } catch {}
        return { x: 160, y: 12 };
    };
    const initPos = getDefaultPos();

    const [renderState, setRenderState] = useState({
        x: initPos.x,
        y: initPos.y,
        action: 0,
        frame: 0,
        dir: 1,
    });

    const keysRef = useRef({ left: false, right: false, shift: false });
    const charRef = useRef(null);
    const getCharVfxPos = (part = 'feet') => {
        const el = charRef.current;
        if (el) {
            const r = el.getBoundingClientRect();
            return {
                x: r.left + r.width / 2,
                y: part === 'feet' ? r.bottom - 4 : r.top + r.height * 0.45,
            };
        }
        const s = stateRef.current;
        return {
            x: s.x + 32,
            y: (window.innerHeight || 800) - s.y - (part === 'feet' ? 6 : 36),
        };
    };
    const stateRef = useRef({
        x: initPos.x,
        y: initPos.y,
        vx: 0,
        vy: 0,
        dir: 1,
        action: 0, // 0=idle, 1=walk, 2=run, 3=jump
        frame: 0,
        grounded: true,
        frameTimer: 0,
        dustTimer: 0,
    });

    useEffect(() => {
        const onKeyDown = (e) => {
            if (isInputFocused()) {
                keysRef.current.left = false;
                keysRef.current.right = false;
                return;
            }
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                e.stopPropagation();
                keysRef.current.left = true;
                keysRef.current.shift = e.shiftKey;
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                e.stopPropagation();
                keysRef.current.right = true;
                keysRef.current.shift = e.shiftKey;
            } else if (e.shiftKey && (e.key === 'h' || e.key === 'H')) {
                e.preventDefault();
                setShowHitboxes((v) => !v);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopPropagation();
                const s = stateRef.current;
                if (s.grounded) {
                    s.vy = 0.54;
                    s.grounded = false;
                    s.action = 3;
                    s.frame = 0;
                    const p = getCharVfxPos('feet');
                    sakugaVfx.smokePuff(p.x, p.y, 'ピョン!', { accent: '#38bdf8', scale: 0.5, count: 4 });
                }
            } else if (e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                const s = stateRef.current;
                s.action = 3;
                s.frame = 0;
                s.frameTimer = 0;
                const p = getCharVfxPos('center');
                sakugaVfx.smokePuff(p.x + s.dir * 26, p.y - 20, 'ジョロロ〜♪', { accent: '#4ade80', scale: 0.35, count: 2 });
                if (skillTimerRef.current) clearTimeout(skillTimerRef.current);
                setSkillFx({ key: Date.now() });
                skillTimerRef.current = setTimeout(() => setSkillFx(null), 780);
            }
        };

        const onKeyUp = (e) => {
            keysRef.current.shift = e.shiftKey;
            if (e.key === 'ArrowLeft') keysRef.current.left = false;
            else if (e.key === 'ArrowRight') keysRef.current.right = false;
        };

        const clearKeys = () => {
            keysRef.current.left = false;
            keysRef.current.right = false;
        };

        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('keyup', onKeyUp, true);
        window.addEventListener('blur', clearKeys);
        document.addEventListener('visibilitychange', clearKeys);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('keyup', onKeyUp, true);
            window.removeEventListener('blur', clearKeys);
            document.removeEventListener('visibilitychange', clearKeys);
        };
    }, []);

    useEffect(() => {
        let rafId;
        let lastTime = performance.now();

        const getPlatforms = () => {
            const vh = window.innerHeight || 800;
            const vw = window.innerWidth || 1200;

            let groundY = 12;
            let minX = 76;
            let maxX = Math.max(260, vw - 96);

            const tableEl = document.querySelector('.pos-manga-panel table, main table');
            if (tableEl) {
                const tr = tableEl.closest('.pos-manga-panel, [class*="rounded-"]')?.getBoundingClientRect() || tableEl.getBoundingClientRect();
                if (tr.width > 120) {
                    minX = Math.max(72, tr.left + 8);
                    maxX = Math.max(minX + 120, tr.right - 72);
                    groundY = Math.max(10, vh - tr.bottom);
                }
            }

            const curOffsets = offsetsRef.current || {};
            const gOff = curOffsets['__ground'] || { dx: 0, dy: 0, dw: 0 };
            groundY = Math.max(4, groundY + (gOff.dy || 0));
            minX = minX + (gOff.dx || 0);
            maxX = Math.max(minX + 60, maxX + (gOff.dx || 0) + (gOff.dw || 0));

            const bubbles = [];
            document.querySelectorAll(BUBBLE_SELECTOR).forEach((el, idx) => {
                const r = el.getBoundingClientRect();
                if (r.width > 16 && r.height > 16) {
                    const key = el.id || el.getAttribute('data-bubble') || `b-${idx}`;
                    const off = curOffsets[key] || { dx: 0, dy: 0, dw: 0, dh: 0 };
                    const w = Math.max(20, r.width + (off.dw || 0));
                    const h = Math.max(20, r.height + (off.dh || 0));
                    bubbles.push({
                        key,
                        left: r.left + (off.dx || 0),
                        right: r.left + (off.dx || 0) + w,
                        topY: vh - r.top + (off.dy || 0),
                        height: h,
                    });
                }
            });
            (customBoxesRef.current || []).forEach((cb) => {
                const off = curOffsets[cb.key] || { dx: 0, dy: 0, dw: 0, dh: 0 };
                const w = Math.max(20, cb.w + (off.dw || 0));
                const h = Math.max(20, cb.h + (off.dh || 0));
                bubbles.push({
                    key: cb.key,
                    left: cb.left + (off.dx || 0),
                    right: cb.left + (off.dx || 0) + w,
                    topY: cb.topY + (off.dy || 0),
                    height: h,
                });
            });

            return { groundY, minX, maxX, bubbles };
        };

        const tick = (now) => {
            const dt = Math.min(40, now - lastTime);
            lastTime = now;
            const s = stateRef.current;
            if (isInputFocused()) {
                keysRef.current.left = false;
                keysRef.current.right = false;
            }
            const { groundY, minX, maxX, bubbles } = getPlatforms();

            const moveDir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
            const isWalking = keysRef.current.shift;
            if (moveDir !== 0) {
                s.dir = moveDir;
                if (s.grounded && s.action === 0) {
                    s.frame = 0;
                    s.frameTimer = 0;
                }
                if (s.grounded) s.action = isWalking ? 1 : 2;
                s.vx = moveDir * (isWalking ? 0.07 : 0.14);
            } else {
                const decel = 0.0025 * dt;
                if (s.vx > 0) s.vx = Math.max(0, s.vx - decel);
                else if (s.vx < 0) s.vx = Math.min(0, s.vx + decel);
                if (s.grounded && Math.abs(s.vx) < 0.01) {
                    s.vx = 0;
                    s.action = 0; // Stand still when no arrow key is pressed
                }
            }

            if (Math.abs(s.vx) > 0.001) {
                let nextX = s.x + s.vx * dt;
                nextX = Math.min(maxX, Math.max(minX, nextX));

                // Solid side-wall collision: only block when moving INTO a bubble while below its top
                const charLeft = nextX + 10;
                const charRight = nextX + 54;
                let blocked = false;
                for (const b of bubbles) {
                    if (s.y < b.topY - 22 && charRight > b.left && charLeft < b.right) {
                        const movingIntoLeft = s.vx > 0 && s.x + 32 < (b.left + b.right) / 2;
                        const movingIntoRight = s.vx < 0 && s.x + 32 > (b.left + b.right) / 2;
                        if (movingIntoLeft) {
                            s.x = Math.min(s.x, b.left - 54);
                            s.vx = 0;
                            blocked = true;
                            break;
                        }
                        if (movingIntoRight) {
                            s.x = Math.max(s.x, b.right - 10);
                            s.vx = 0;
                            blocked = true;
                            break;
                        }
                    }
                }
                if (!blocked) {
                    s.x = nextX;
                    if (s.grounded) {
                        s.dustTimer += dt;
                        if (s.dustTimer >= 180) {
                            s.dustTimer = 0;
                            const p = getCharVfxPos('feet');
                            sakugaVfx.smokePuff(
                                p.x - s.dir * 12,
                                p.y,
                                '',
                                { accent: '#cbd5e1', scale: 0.35, count: 2 }
                            );
                        }
                    }
                }
            }

            // Vertical physics (gravity & landing on bubble top or table border)
            const charCenter = s.x + 32;
            let supportY = groundY;
            for (const b of bubbles) {
                if (charCenter >= b.left + 4 && charCenter <= b.right - 4) {
                    if (s.y >= b.topY - 10 && b.topY > supportY) {
                        supportY = b.topY;
                    }
                }
            }

            if (s.y > supportY || s.vy > 0) {
                s.y += s.vy * dt;
                s.vy -= 0.0014 * dt;
                s.grounded = false;
                s.action = 3;

                if (s.y <= supportY && s.vy <= 0) {
                    s.y = supportY;
                    s.vy = 0;
                    s.grounded = true;
                    s.action = moveDir !== 0 ? 2 : 0;
                }
            } else {
                s.y = supportY;
                s.vy = 0;
                s.grounded = true;
            }

            const frameInterval = s.action === 2 ? 95 : s.action === 1 ? 120 : s.action === 3 ? 65 : 110;
            s.frameTimer += dt;
            if (s.frameTimer >= frameInterval) {
                s.frameTimer = 0;
                s.frame = (s.frame + 1) % 12;
            }

            setRenderState({
                x: Math.round(s.x),
                y: Math.round(s.y),
                action: s.action,
                frame: s.frame,
                dir: s.dir,
            });
            setDebugBoxes({ groundY, minX, maxX, bubbles });

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, []);

    const handleClick = () => {
        if (document.activeElement && document.activeElement !== document.body) {
            document.activeElement.blur?.();
        }
        const s = stateRef.current;
        if (s.grounded) {
            s.vy = 0.54;
            s.grounded = false;
            s.action = 3;
            s.frame = 0;
        }
    };

    const bgX = `-${(renderState.frame % 4) * 64}px`;
    const bgY = `-${Math.floor(renderState.frame / 4) * 64}px`;
    const isMoving = renderState.action === 1 || renderState.action === 2;
    const stepBob = isMoving && renderState.frame % 2 === 1 ? 3 : 0;
    const strideTilt = isMoving ? (renderState.frame % 2 === 0 ? -4 : 4) : 0;

    const startDragHitbox = (key, e, mode = 'move') => {
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const startY = e.clientY;
        const base = offsetsRef.current[key] || { dx: 0, dy: 0, dw: 0, dh: 0 };

        const onMove = (ev) => {
            const diffX = ev.clientX - startX;
            const diffY = ev.clientY - startY;
            setOffsets((prev) => {
                const cur = prev[key] || { dx: 0, dy: 0, dw: 0, dh: 0 };
                const nextBox = mode === 'resize'
                    ? { ...cur, dw: Math.round((base.dw || 0) + diffX), dh: Math.round((base.dh || 0) + diffY) }
                    : { ...cur, dx: Math.round((base.dx || 0) + diffX), dy: Math.round((base.dy || 0) - diffY) };
                const next = { ...prev, [key]: nextBox };
                try {
                    localStorage.setItem('lian_hitbox_offsets', JSON.stringify(next));
                } catch {}
                return next;
            });
        };

        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    return (
        <>
            {showHitboxes && (
                <div className="fixed inset-0 z-[9999] pointer-events-none print:hidden no-print">
                    {/* Draggable Ground line */}
                    <div
                        onPointerDown={(e) => startDragHitbox('__ground', e)}
                        title="Kéo để chỉnh vị trí mặt đất (lằn xanh)"
                        style={{
                            left: `${debugBoxes.minX}px`,
                            width: `${Math.max(40, debugBoxes.maxX - debugBoxes.minX + 64)}px`,
                            bottom: `${debugBoxes.groundY - 4}px`,
                        }}
                        className="fixed pointer-events-auto cursor-move py-1"
                    >
                        <div className="w-full border-t-2 border-dashed border-cyan-500" />
                        <div
                            onPointerDown={(e) => startDragHitbox('__ground', e, 'resize')}
                            title="Kéo để kéo dài / thu ngắn đường mặt đất"
                            className="absolute -right-1.5 top-0 w-3.5 h-3.5 bg-cyan-500 border border-white rounded-xs cursor-ew-resize"
                        />
                    </div>
                    {/* Lí An hitbox */}
                    <div
                        style={{
                            left: `${renderState.x + 10}px`,
                            bottom: `${renderState.y}px`,
                            width: '44px',
                            height: '58px',
                        }}
                        className="fixed border-2 border-dashed border-amber-400 bg-amber-400/15"
                    />
                    {/* Draggable Bubble Hitboxes */}
                    {debugBoxes.bubbles.map((b) => (
                        <div
                            key={b.key}
                            onPointerDown={(e) => startDragHitbox(b.key, e)}
                            title={`Kéo để chỉnh hitbox: ${b.key}`}
                            style={{
                                left: `${b.left}px`,
                                width: `${b.right - b.left}px`,
                                bottom: `${b.topY - b.height}px`,
                                height: `${b.height}px`,
                            }}
                            className="fixed pointer-events-auto cursor-move border-2 border-dashed border-rose-500 bg-rose-500/15 flex items-start justify-between px-1 text-[9px] font-black text-rose-600"
                        >
                            <span>{b.key}</span>
                            <div
                                onPointerDown={(e) => startDragHitbox(b.key, e, 'resize')}
                                title="Kéo để chỉnh kích thước hitbox"
                                className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 bg-rose-600 border border-white rounded-xs cursor-nwse-resize"
                            />
                        </div>
                    ))}
                    <div className="fixed bottom-4 right-3 pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 max-w-[92vw] bg-zinc-950/90 backdrop-blur-md p-2 rounded-2xl border border-white/15 shadow-2xl">
                        <button
                            type="button"
                            onClick={() => {
                                const next = !charEnabled;
                                setCharEnabled(next);
                                try { localStorage.setItem('lian_char_enabled', String(next)); } catch {}
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase shadow cursor-pointer ${charEnabled ? 'bg-violet-600 text-white' : 'bg-zinc-700 text-zinc-200'}`}
                        >
                            {charEnabled ? 'Đang bật NV' : 'Đang tắt NV'}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const cur = { x: Math.round(stateRef.current.x), y: Math.round(stateRef.current.y) };
                                try { localStorage.setItem('lian_default_pos', JSON.stringify(cur)); } catch {}
                                sakugaVfx.smokePuff(cur.x + 32, (window.innerHeight || 800) - cur.y - 24, '', { accent: '#10b981', scale: 0.5, count: 3 });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[10px] font-black uppercase shadow cursor-pointer"
                        >
                            Đặt vị trí mặc định
                        </button>
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/90 text-white text-[10px] font-black uppercase shadow border border-white/15">
                            <span>Size: {charScale.toFixed(1)}x</span>
                            <input
                                type="range"
                                min="0.6"
                                max="2.0"
                                step="0.1"
                                value={charScale}
                                onChange={(e) => {
                                    const next = parseFloat(e.target.value);
                                    setCharScale(next);
                                    try { localStorage.setItem('lian_char_scale', String(next)); } catch {}
                                }}
                                className="w-16 accent-amber-400 cursor-pointer"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const key = `custom-${Date.now().toString(36)}`;
                                const next = [...customBoxes, { key, left: 320, topY: 160, w: 120, h: 50 }];
                                setCustomBoxes(next);
                                try { localStorage.setItem('lian_custom_hitboxes', JSON.stringify(next)); } catch {}
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase shadow cursor-pointer"
                        >
                            + Thêm Hitbox
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setOffsets({});
                                setCustomBoxes([]);
                                localStorage.removeItem('lian_hitbox_offsets');
                                localStorage.removeItem('lian_custom_hitboxes');
                                localStorage.removeItem('lian_default_pos');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black uppercase shadow cursor-pointer"
                        >
                            Reset (Shift+H để ẩn)
                        </button>
                    </div>
                </div>
            )}
            {charEnabled && (
            <div
                ref={charRef}
                onClick={handleClick}
                onContextMenu={(e) => {
                    e.preventDefault();
                    setShowHitboxes((v) => !v);
                }}
                title="Lí An — Mũi tên để đi, Space để nhảy, Chuột phải hoặc phím H để hiện/chỉnh Hitbox!"
                style={{
                    left: `${renderState.x}px`,
                    bottom: `${renderState.y + stepBob - 6}px`,
                    width: '64px',
                    height: '64px',
                    backgroundImage: skillFx
                        ? 'url(/sprites/mascot-skill-12.webp)'
                        : renderState.action === 3
                        ? 'url(/sprites/mascot-jump-12.webp)'
                        : renderState.action === 2 || renderState.action === 1
                        ? 'url(/sprites/mascot-run-12.webp)'
                        : 'url(/sprites/mascot-idle-12.webp)',
                    backgroundSize: '256px 192px',
                    backgroundPosition: `${bgX} ${bgY}`,
                    backgroundRepeat: 'no-repeat',
                    transformOrigin: 'bottom center',
                    transform: `scale(${charScale}) scaleX(${renderState.dir}) rotate(${strideTilt}deg)`,
                    imageRendering: 'auto',
                }}
                className="fixed z-[115] cursor-pointer select-none pointer-events-auto print:hidden no-print"
            />
            )}
        </>
    );
});

export default LiAnRunner;
