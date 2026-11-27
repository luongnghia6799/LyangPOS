import React, { useMemo, useRef, useState, useEffect, memo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, Line, Grid } from '@react-three/drei';
import * as THREE from 'three';
import { FIXTURE_TYPES } from '../../lib/storeLayout';
import { removeAccents } from '../../lib/utils';
import { Eye, EyeOff, Box, ArrowDownToLine, Compass, MapPin, Layers, Hand, Rotate3d } from 'lucide-react';

/**
 * Automatically detect realistic 3D product shape from unit of measure (Đơn vị tính)
 * Returns: 'bottle' | 'can' | 'packet' | 'sack' | 'box'
 */
function detectProduct3DShape(unit = '', name = '') {
    const u = removeAccents(String(unit || '').toLowerCase()).trim();
    const n = removeAccents(String(name || '').toLowerCase());
    const text = u || n;

    if (/\b(chai|lo|binh|ong|tuyp|ml|lit|l)\b/.test(u) || /chai|lo|binh/.test(u)) return 'bottle';
    if (/\b(can|xo|phuy|thung son)\b/.test(u) || /can|xo/.test(u)) return 'can';
    if (/\b(goi|bich|tui|vi|tep|gam|gr|g)\b/.test(u) || /goi|bich|tui/.test(u)) return 'packet';
    if (/\b(bao|tai|kg|ky)\b/.test(u) || /bao|50kg|25kg/.test(text)) return 'sack';
    if (/\b(hu|lon)\b/.test(u)) return 'jar';
    return 'box';
}

const ITEM_COLORS = ['#2d5016', '#10b981', '#d97706', '#2563eb', '#9333ea', '#e11d48', '#0891b2', '#65a30d', '#c2410c'];

// Shared lightweight unit geometries (reused across all meshes for ultra-low memory & 60fps)
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYL = new THREE.CylinderGeometry(0.45, 0.48, 1, 10);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 14, 14);
const UNIT_DODECA = new THREE.DodecahedronGeometry(1, 0);
const FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function hashColor(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
        h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return ITEM_COLORS[Math.abs(h) % ITEM_COLORS.length];
}

// Cache procedural floor tile textures so they are generated only once per tile style
const floorTextureCache = new Map();

function getFloorTileTexture(tileId = 'ceramic_cream') {
    if (floorTextureCache.has(tileId)) return floorTextureCache.get(tileId);
    if (typeof document === 'undefined') return null;

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (tileId === 'ceramic_white') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, size, size);
        // Subtle marble veining
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 60);
        ctx.bezierCurveTo(80, 90, 160, 30, 256, 80);
        ctx.moveTo(40, 220);
        ctx.bezierCurveTo(120, 170, 190, 230, 256, 180);
        ctx.stroke();
        // Grout lines (2x2 tiles per cell)
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
        ctx.beginPath();
        ctx.moveTo(size / 2, 0);
        ctx.lineTo(size / 2, size);
        ctx.moveTo(0, size / 2);
        ctx.lineTo(size, size / 2);
        ctx.stroke();
    } else if (tileId === 'wood_oak') {
        ctx.fillStyle = '#d4ad7d';
        ctx.fillRect(0, 0, size, size);
        const plankH = size / 4;
        const shades = ['#d8b282', '#cca370', '#dfb98a', '#c99e6b'];
        for (let i = 0; i < 4; i++) {
            ctx.fillStyle = shades[i];
            ctx.fillRect(0, i * plankH, size, plankH);
            ctx.strokeStyle = 'rgba(120, 75, 35, 0.28)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, i * plankH);
            ctx.lineTo(size, i * plankH);
            ctx.stroke();
            // Wood grain lines
            ctx.strokeStyle = 'rgba(120, 75, 35, 0.1)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, i * plankH + plankH * 0.4);
            ctx.lineTo(size, i * plankH + plankH * 0.45);
            ctx.stroke();
        }
    } else if (tileId === 'terrazzo') {
        ctx.fillStyle = '#eeeae2';
        ctx.fillRect(0, 0, size, size);
        const speckles = ['#8b6f47', '#2d5016', '#94a3b8', '#d97706', '#cbd5e1', '#64748b'];
        for (let i = 0; i < 90; i++) {
            const sx = (i * 53) % size;
            const sy = (i * 97) % size;
            const r = 2 + (i % 5);
            ctx.fillStyle = speckles[i % speckles.length];
            ctx.globalAlpha = 0.45;
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(139, 111, 71, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, size - 2, size - 2);
    } else if (tileId === 'checker') {
        const half = size / 2;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(0, 0, half, half);
        ctx.fillRect(half, half, half, half);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, size - 2, size - 2);
    } else if (tileId === 'concrete') {
        ctx.fillStyle = '#cfd6de';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 120; i++) {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(51,65,85,0.08)';
            ctx.fillRect((i * 37) % size, (i * 71) % size, 12, 12);
        }
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.3)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, size - 2, size - 2);
    } else {
        // Default: ceramic_cream
        ctx.fillStyle = '#f5efe2';
        ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = '#dfd5c3';
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
        ctx.beginPath();
        ctx.moveTo(size / 2, 0);
        ctx.lineTo(size / 2, size);
        ctx.moveTo(0, size / 2);
        ctx.lineTo(size, size / 2);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    floorTextureCache.set(tileId, tex);
    return tex;
}

function CameraRig({ preset, presetTick = 0, gridCols, gridRows, enabled = true, focusedFixture = null, isPanMode = false }) {
    const { camera } = useThree();
    const controlsRef = useRef(null);
    const maxDim = Math.max(gridCols, gridRows);
    const pressedKeysRef = useRef(new Set());
    const forwardVec = useMemo(() => new THREE.Vector3(), []);
    const rightVec = useMemo(() => new THREE.Vector3(), []);
    const moveVec = useMemo(() => new THREE.Vector3(), []);

    const animRef = useRef({
        active: false,
        targetPos: new THREE.Vector3(),
        targetLook: new THREE.Vector3(),
    });
    const savedOverviewRef = useRef(null);

    // WASD / Arrow keyboard smooth panning across the floor plane
    useEffect(() => {
        const onKeyDown = (e) => {
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
            const k = e.key.toLowerCase();
            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
                pressedKeysRef.current.add(k);
                animRef.current.active = false;
            }
        };
        const onKeyUp = (e) => {
            pressedKeysRef.current.delete(e.key.toLowerCase());
        };
        const onBlur = () => pressedKeysRef.current.clear();
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
        };
    }, []);

    // Handle camera preset button clicks when not focused
    useEffect(() => {
        if (!preset || focusedFixture) return;
        let px = maxDim * 0.72;
        let py = maxDim * 0.78;
        let pz = maxDim * 0.85;
        if (preset === 'top') {
            px = 0;
            py = maxDim * 1.15;
            pz = 0.01;
        } else if (preset === 'front') {
            px = 0;
            py = maxDim * 0.35;
            pz = maxDim * 0.95;
        }
        animRef.current.targetPos.set(px, py, pz);
        animRef.current.targetLook.set(0, 0, 0);
        animRef.current.active = true;
    }, [preset, presetTick, maxDim, focusedFixture]);

    // Cinematic zoom-in to focused fixture (framed on the left half) & zoom-out back to overview
    useEffect(() => {
        if (focusedFixture) {
            if (!savedOverviewRef.current && controlsRef.current) {
                savedOverviewRef.current = {
                    pos: camera.position.clone(),
                    target: controlsRef.current.target.clone(),
                };
            }
            const fx = focusedFixture.x + focusedFixture.w / 2 - gridCols / 2;
            const fz = focusedFixture.y + focusedFixture.h / 2 - gridRows / 2;
            const levels = Math.max(1, focusedFixture.levels || 1);
            const fy = focusedFixture.type === 'shelf' || focusedFixture.type === 'cabinet'
                ? Math.min(2.1, 0.45 + levels * 0.28)
                : 0.65;
            const span = Math.max(focusedFixture.w, focusedFixture.h, levels * 0.62);
            const dist = Math.max(3.6, span * 1.35 + 2.2);

            // Offset look target slightly to the right (+X) so the shelf sits majestically on the LEFT side
            const rightOffset = dist * 0.27;
            animRef.current.targetLook.set(fx + rightOffset, fy, fz);
            animRef.current.targetPos.set(fx + rightOffset + dist * 0.14, fy + dist * 0.34, fz + dist);
            animRef.current.active = true;
        } else if (savedOverviewRef.current) {
            animRef.current.targetPos.copy(savedOverviewRef.current.pos);
            animRef.current.targetLook.copy(savedOverviewRef.current.target);
            animRef.current.active = true;
            savedOverviewRef.current = null;
        }
    }, [focusedFixture, gridCols, gridRows, camera]);

    useFrame((_, delta) => {
        if (!controlsRef.current) return;
        const clampedDelta = Math.min(delta, 0.05);

        // Smooth WASD / Arrow floor-plane gliding
        const keys = pressedKeysRef.current;
        if (enabled && !focusedFixture && keys.size > 0) {
            const forwardInput = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
            const rightInput = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
            if (forwardInput !== 0 || rightInput !== 0) {
                camera.getWorldDirection(forwardVec);
                forwardVec.y = 0;
                if (forwardVec.lengthSq() > 0.0001) forwardVec.normalize();
                rightVec.crossVectors(forwardVec, camera.up).normalize();

                const dist = camera.position.distanceTo(controlsRef.current.target);
                const speed = Math.max(5, dist * 0.7) * clampedDelta;
                moveVec.set(0, 0, 0)
                    .addScaledVector(forwardVec, forwardInput * speed)
                    .addScaledVector(rightVec, rightInput * speed);

                camera.position.add(moveVec);
                controlsRef.current.target.add(moveVec);
                controlsRef.current.update();
            }
        }

        const a = animRef.current;
        if (!a.active) return;
        const alpha = 1 - Math.exp(-7.5 * clampedDelta);
        camera.position.lerp(a.targetPos, alpha);
        controlsRef.current.target.lerp(a.targetLook, alpha);
        controlsRef.current.update();

        if (
            camera.position.distanceTo(a.targetPos) < 0.03 &&
            controlsRef.current.target.distanceTo(a.targetLook) < 0.03
        ) {
            camera.position.copy(a.targetPos);
            controlsRef.current.target.copy(a.targetLook);
            controlsRef.current.update();
            a.active = false;
        }
    });

    const mouseButtons = useMemo(
        () =>
            isPanMode
                ? {
                      LEFT: THREE.MOUSE.PAN,
                      MIDDLE: THREE.MOUSE.DOLLY,
                      RIGHT: THREE.MOUSE.ROTATE,
                  }
                : {
                      LEFT: THREE.MOUSE.ROTATE,
                      MIDDLE: THREE.MOUSE.PAN,
                      RIGHT: THREE.MOUSE.PAN,
                  },
        [isPanMode]
    );

    const touches = useMemo(
        () =>
            isPanMode
                ? {
                      ONE: THREE.TOUCH.PAN,
                      TWO: THREE.TOUCH.DOLLY_ROTATE,
                  }
                : {
                      ONE: THREE.TOUCH.ROTATE,
                      TWO: THREE.TOUCH.DOLLY_PAN,
                  },
        [isPanMode]
    );

    return (
        <OrbitControls
            ref={controlsRef}
            makeDefault
            enabled={enabled}
            enableDamping
            dampingFactor={0.09}
            enablePan
            screenSpacePanning={false}
            panSpeed={1.25}
            zoomSpeed={1.1}
            mouseButtons={mouseButtons}
            touches={touches}
            maxPolarAngle={Math.PI / 2 - 0.04}
            minDistance={1.4}
            maxDistance={maxDim * 2.8}
            onStart={() => {
                // Stop auto-lerp immediately if user grabs camera manually
                animRef.current.active = false;
            }}
        />
    );
}

function DragController3D({ dragRef, gridCols, gridRows, onMoveFixture, onResizeFixture, onDragEnd }) {
    const { camera, gl } = useThree();
    const raycaster = useMemo(() => new THREE.Raycaster(), []);
    const hitPoint = useMemo(() => new THREE.Vector3(), []);
    const ndcVec = useMemo(() => new THREE.Vector2(), []);

    useEffect(() => {
        const dom = gl.domElement;

        const getFloorHit = (clientX, clientY) => {
            const rect = dom.getBoundingClientRect();
            ndcVec.set(
                ((clientX - rect.left) / rect.width) * 2 - 1,
                -((clientY - rect.top) / rect.height) * 2 + 1
            );
            raycaster.setFromCamera(ndcVec, camera);
            return raycaster.ray.intersectPlane(FLOOR_PLANE, hitPoint) ? hitPoint : null;
        };

        const onPointerMove = (ev) => {
            const d = dragRef.current;
            if (!d) return;
            const hit = getFloorHit(ev.clientX, ev.clientY);
            if (!hit) return;

            const dx = Math.round(hit.x - d.startHitX);
            const dz = Math.round(hit.z - d.startHitZ);

            if (d.kind === 'move') {
                const nx = Math.max(0, Math.min(gridCols - d.origW, d.origX + dx));
                const ny = Math.max(0, Math.min(gridRows - d.origH, d.origY + dz));
                if (nx !== d.lastX || ny !== d.lastY) {
                    d.lastX = nx;
                    d.lastY = ny;
                    onMoveFixture?.(d.id, nx, ny, !d.snapshotTaken);
                    d.snapshotTaken = true;
                }
            } else if (d.kind === 'resize') {
                const nw = Math.max(1, Math.min(gridCols - d.origX, d.origW + dx));
                const nh = Math.max(1, Math.min(gridRows - d.origY, d.origH + dz));
                if (nw !== d.lastW || nh !== d.lastH) {
                    d.lastW = nw;
                    d.lastH = nh;
                    onResizeFixture?.(d.id, nw, nh, !d.snapshotTaken);
                    d.snapshotTaken = true;
                }
            }
        };

        const onPointerUp = () => {
            if (!dragRef.current) return;
            dragRef.current = null;
            document.body.style.cursor = 'auto';
            onDragEnd?.();
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        return () => {
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        };
    }, [camera, gl, raycaster, hitPoint, ndcVec, dragRef, gridCols, gridRows, onMoveFixture, onResizeFixture, onDragEnd]);

    return null;
}

function AnimatedRouteWalker({ points }) {
    const orbRef = useRef(null);
    const progressRef = useRef(0);

    const { segLengths, totalLen } = useMemo(() => {
        if (!points || points.length < 2) return { segLengths: [], totalLen: 0 };
        const lens = [];
        let sum = 0;
        for (let i = 0; i < points.length - 1; i++) {
            const dx = points[i + 1][0] - points[i][0];
            const dz = points[i + 1][2] - points[i][2];
            const d = Math.hypot(dx, dz);
            lens.push(d);
            sum += d;
        }
        return { segLengths: lens, totalLen: sum };
    }, [points]);

    useFrame((_, delta) => {
        if (!orbRef.current || totalLen <= 0 || points.length < 2) return;
        const speed = Math.max(3.5, totalLen / 7);
        progressRef.current = (progressRef.current + delta * speed) % totalLen;

        let remain = progressRef.current;
        for (let i = 0; i < segLengths.length; i++) {
            const seg = segLengths[i];
            if (remain <= seg || i === segLengths.length - 1) {
                const t = seg > 0 ? Math.min(1, remain / seg) : 0;
                const x = points[i][0] + (points[i + 1][0] - points[i][0]) * t;
                const z = points[i][2] + (points[i + 1][2] - points[i][2]) * t;
                orbRef.current.position.set(x, 0.35 + Math.sin(progressRef.current * 4) * 0.08, z);
                break;
            }
            remain -= seg;
        }
    });

    if (!points || points.length < 2) return null;

    return (
        <mesh ref={orbRef} geometry={UNIT_SPHERE} scale={[0.24, 0.24, 0.24]}>
            <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.5} roughness={0.2} />
        </mesh>
    );
}

const ProductItem3D = memo(function ProductItem3D({
    product,
    position,
    size,
    fixtureName,
    level,
    totalLevels,
    showLabels = true,
    onHoverProduct,
}) {
    const [hovered, setHovered] = useState(false);
    const color = useMemo(() => hashColor(String(product.id || product.name || '')), [product.id, product.name]);
    const shape = useMemo(() => detectProduct3DShape(product.unit, product.name), [product.unit, product.name]);
    const emissive = hovered ? '#fbbf24' : '#000000';
    const emissiveInt = hovered ? 0.65 : 0;

    return (
        <group
            position={position}
            scale={hovered ? [1.18, 1.18, 1.18] : [1, 1, 1]}
            onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(true);
                onHoverProduct?.({ product, fixtureName, level, totalLevels });
                document.body.style.cursor = 'pointer';
            }}
            onPointerOut={(e) => {
                e.stopPropagation();
                setHovered(false);
                onHoverProduct?.(null);
            }}
        >
            {/* 1. BOTTLE (Chai / Lọ / Bình) */}
            {shape === 'bottle' && (
                <group>
                    <mesh geometry={UNIT_CYL} scale={[size[0] * 0.72, size[1] * 0.92, size[2] * 0.72]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.32} />
                    </mesh>
                    {/* White label band */}
                    <mesh geometry={UNIT_CYL} position={[0, -size[1] * 0.04, 0]} scale={[size[0] * 0.75, size[1] * 0.42, size[2] * 0.75]}>
                        <meshStandardMaterial color="#faf8f3" roughness={0.5} />
                    </mesh>
                    {/* Bottle cap */}
                    <mesh geometry={UNIT_CYL} position={[0, size[1] * 0.54, 0]} scale={[size[0] * 0.38, size[1] * 0.18, size[2] * 0.38]}>
                        <meshStandardMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                </group>
            )}

            {/* 2. CAN / XÔ (Can nhựa / Xô) */}
            {shape === 'can' && (
                <group>
                    <mesh geometry={UNIT_BOX} scale={[size[0] * 0.92, size[1] * 0.92, size[2] * 0.72]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.35} />
                    </mesh>
                    {/* Top cap */}
                    <mesh geometry={UNIT_CYL} position={[-size[0] * 0.2, size[1] * 0.52, 0]} scale={[size[0] * 0.26, size[1] * 0.14, size[2] * 0.26]}>
                        <meshStandardMaterial color="#f8fafc" roughness={0.3} />
                    </mesh>
                    {/* Top handle bar */}
                    <mesh geometry={UNIT_BOX} position={[size[0] * 0.16, size[1] * 0.52, 0]} scale={[size[0] * 0.34, size[1] * 0.1, size[2] * 0.18]}>
                        <meshStandardMaterial color={color} roughness={0.4} />
                    </mesh>
                </group>
            )}

            {/* 3. PACKET (Gói / Bịch / Túi) */}
            {shape === 'packet' && (
                <group>
                    <mesh geometry={UNIT_BOX} scale={[size[0] * 0.88, size[1] * 0.95, Math.min(0.11, size[2] * 0.34)]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.28} metalness={0.18} />
                    </mesh>
                    {/* Foil top crimp seal */}
                    <mesh geometry={UNIT_BOX} position={[0, size[1] * 0.5, 0]} scale={[size[0] * 0.9, 0.04, Math.min(0.06, size[2] * 0.18)]}>
                        <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.35} />
                    </mesh>
                </group>
            )}

            {/* 4. SACK (Bao phân bón bự 25kg-50kg: dáng bao phồng mềm + mép may 2 đầu + nhãn trên mặt) */}
            {shape === 'sack' && (
                <group>
                    {/* Bottom plump pillowy sack */}
                    <mesh geometry={UNIT_SPHERE} position={[0, -size[1] * 0.1, 0]} scale={[size[0] * 0.56, size[1] * 0.42, size[2] * 0.68]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.78} />
                    </mesh>
                    {/* Stitched seam flaps at front & back ends */}
                    <mesh geometry={UNIT_BOX} position={[0, -size[1] * 0.1, size[2] * 0.66]} scale={[size[0] * 0.84, size[1] * 0.14, 0.06]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.85} />
                    </mesh>
                    <mesh geometry={UNIT_BOX} position={[0, -size[1] * 0.1, -size[2] * 0.66]} scale={[size[0] * 0.84, size[1] * 0.14, 0.06]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.85} />
                    </mesh>
                    {/* Printed fertilizer brand label on top */}
                    <mesh geometry={UNIT_BOX} position={[0, size[1] * 0.28, 0]} scale={[size[0] * 0.56, 0.03, size[2] * 0.62]}>
                        <meshStandardMaterial color="#faf8f3" roughness={0.65} />
                    </mesh>
                    {/* Second stacked sack slightly offset for realistic warehouse look */}
                    <mesh geometry={UNIT_SPHERE} position={[0, size[1] * 0.48, 0]} rotation={[0, 0.08, 0]} scale={[size[0] * 0.54, size[1] * 0.4, size[2] * 0.65]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.78} />
                    </mesh>
                    <mesh geometry={UNIT_BOX} position={[0, size[1] * 0.84, 0]} rotation={[0, 0.08, 0]} scale={[size[0] * 0.54, 0.03, size[2] * 0.58]}>
                        <meshStandardMaterial color="#faf8f3" roughness={0.65} />
                    </mesh>
                </group>
            )}

            {/* 5. JAR (Hũ / Lon) */}
            {shape === 'jar' && (
                <group>
                    <mesh geometry={UNIT_CYL} position={[0, -size[1] * 0.12, 0]} scale={[size[0] * 0.88, size[1] * 0.68, size[2] * 0.88]}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.35} />
                    </mesh>
                    <mesh geometry={UNIT_CYL} position={[0, size[1] * 0.28, 0]} scale={[size[0] * 0.92, size[1] * 0.14, size[2] * 0.92]}>
                        <meshStandardMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                </group>
            )}

            {/* 6. BOX (Hộp / Thùng / Cái - Default) */}
            {shape === 'box' && (
                <group>
                    <mesh geometry={UNIT_BOX} scale={size}>
                        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveInt} roughness={0.5} />
                    </mesh>
                    {/* Carton tape strip on top */}
                    <mesh geometry={UNIT_BOX} position={[0, size[1] * 0.505, 0]} scale={[size[0] * 0.98, 0.015, size[2] * 0.22]}>
                        <meshStandardMaterial color="#d4a574" roughness={0.6} />
                    </mesh>
                </group>
            )}

            {hovered && showLabels && (
                <Html position={[0, size[1] * 0.85 + 0.22, 0]} center distanceFactor={16} zIndexRange={[100, 50]}>
                    <div className="pointer-events-none select-none px-3 py-1.5 rounded-2xl bg-card/95 text-foreground border border-border shadow-xl whitespace-nowrap backdrop-blur-xl">
                        <div className="text-[11px] font-black text-foreground leading-tight">{product.name}</div>
                        <div className="text-[9.5px] font-bold text-primary mt-0.5 flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1">
                                <MapPin size={10} strokeWidth={2.5} className="shrink-0" />
                                {fixtureName}
                            </span>
                            {totalLevels > 1 && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-primary/10">
                                    <Layers size={9} strokeWidth={2.5} /> Tầng {level}
                                </span>
                            )}
                            {product.unit && <span className="text-muted-foreground">· {product.unit}</span>}
                        </div>
                    </div>
                </Html>
            )}
        </group>
    );
});

function layoutItemsOnDeck(items, w, d, maxBoxSize = 0.36) {
    const count = items.length;
    if (count === 0) return [];
    const usableW = Math.max(0.3, w - 0.24);
    const usableD = Math.max(0.3, d - 0.24);
    const aspect = usableW / usableD;
    const cols = Math.max(1, Math.ceil(Math.sqrt(count * aspect)));
    const rows = Math.max(1, Math.ceil(count / cols));
    const cellW = usableW / cols;
    const cellD = usableD / rows;
    const boxW = Math.min(maxBoxSize, cellW * 0.78);
    const boxD = Math.min(maxBoxSize, cellD * 0.78);

    return items.map((product, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = -usableW / 2 + (col + 0.5) * cellW;
        const z = -usableD / 2 + (row + 0.5) * cellD;
        return { product, x, z, boxW, boxD };
    });
}

function PulseHighlight({ groupRef }) {
    useFrame((state) => {
        if (!groupRef.current) return;
        const s = 1 + Math.sin(state.clock.elapsedTime * 6) * 0.035;
        groupRef.current.scale.set(s, s, s);
    });
    return null;
}

const FixtureMesh3D = memo(function FixtureMesh3D({
    fixture,
    gridCols,
    gridRows,
    isSelected,
    isHighlighted,
    assignedProducts = [],
    stopStep,
    showLabels,
    canDrag,
    onSelect,
    onStartDrag,
    onHoverProduct,
    onContextMenuFixture,
}) {
    const groupRef = useRef(null);
    const [hovered, setHovered] = useState(false);

    useEffect(() => {
        if (!isHighlighted && groupRef.current) {
            groupRef.current.scale.set(1, 1, 1);
        }
    }, [isHighlighted]);

    const w = Math.max(0.6, fixture.w * 0.94);
    const d = Math.max(0.6, fixture.h * 0.94);
    const worldX = fixture.x + fixture.w / 2 - gridCols / 2;
    const worldZ = fixture.y + fixture.h / 2 - gridRows / 2;
    const color = fixture.color || FIXTURE_TYPES[fixture.type]?.defaultColor || '#2d5016';
    const levels = Math.max(1, Math.min(6, fixture.levels || 1));
    const assignedCount = assignedProducts.length;

    const productsByLevel = useMemo(() => {
        const map = {};
        for (let lv = 1; lv <= levels; lv++) map[lv] = [];
        assignedProducts.forEach((p) => {
            const lv = Math.max(1, Math.min(levels, p._level || 1));
            map[lv].push(p);
        });
        return map;
    }, [assignedProducts, levels]);

    const emissiveColor = isHighlighted ? '#fbbf24' : isSelected ? color : hovered ? color : '#000000';
    const emissiveIntensity = isHighlighted ? 0.55 : isSelected ? 0.25 : hovered ? 0.12 : 0;

    const shelfSpacing = 0.56;
    const shelfBaseY = 0.2;
    const cabinetSpacing = 0.52;
    const cabinetBaseY = 0.36;
    const cabinetTotalH = cabinetBaseY + levels * cabinetSpacing + 0.18;

    const labelY = useMemo(() => {
        switch (fixture.type) {
            case 'shelf':
                return shelfBaseY + levels * shelfSpacing + 0.35;
            case 'cabinet':
                return cabinetTotalH + 0.3;
            case 'basket':
                return 1.25;
            case 'pallet':
                return 1.45;
            case 'counter':
                return 1.75;
            case 'wall':
                return 2.75;
            case 'door':
                return 2.35;
            case 'plant':
                return 1.95;
            default:
                return 0.55;
        }
    }, [fixture.type, levels, cabinetTotalH]);

    return (
        <group
            ref={groupRef}
            position={[worldX, 0, worldZ]}
            onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button === 2) return;
                onSelect?.(fixture.id);
                if (canDrag) {
                    const hit = new THREE.Vector3();
                    if (e.ray.intersectPlane(FLOOR_PLANE, hit)) {
                        onStartDrag?.(fixture, 'move', hit);
                    }
                }
            }}
            onContextMenu={(e) => {
                e.stopPropagation();
                e.nativeEvent?.preventDefault?.();
                onContextMenuFixture?.(fixture.id);
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(true);
                document.body.style.cursor = canDrag ? 'grab' : 'pointer';
            }}
            onPointerOut={() => {
                setHovered(false);
                document.body.style.cursor = 'auto';
            }}
        >
            {isHighlighted && <PulseHighlight groupRef={groupRef} />}

            {/* Selection / Highlight Floor Ring */}
            {(isSelected || isHighlighted || stopStep) && (
                <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[fixture.w + 0.15, fixture.h + 0.15]} />
                    <meshBasicMaterial
                        color={isHighlighted ? '#f59e0b' : stopStep ? '#10b981' : '#d4a574'}
                        transparent
                        opacity={0.38}
                    />
                </mesh>
            )}

            {/* 3D Corner Resize Handle when selected in Design mode */}
            {canDrag && isSelected && (
                <mesh
                    geometry={UNIT_SPHERE}
                    scale={[0.2, 0.2, 0.2]}
                    position={[fixture.w / 2, 0.22, fixture.h / 2]}
                    onPointerDown={(e) => {
                        e.stopPropagation();
                        const hit = new THREE.Vector3();
                        if (e.ray.intersectPlane(FLOOR_PLANE, hit)) {
                            onStartDrag?.(fixture, 'resize', hit);
                        }
                    }}
                    onPointerOver={(e) => {
                        e.stopPropagation();
                        document.body.style.cursor = 'nwse-resize';
                    }}
                    onPointerOut={() => {
                        document.body.style.cursor = 'auto';
                    }}
                >
                    <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.9} />
                </mesh>
            )}

            {/* 1. SHELF */}
            {fixture.type === 'shelf' && (() => {
                const postH = shelfBaseY + (levels - 1) * shelfSpacing + 0.48;
                const posts = [
                    [-w / 2 + 0.05, postH / 2, -d / 2 + 0.05],
                    [w / 2 - 0.05, postH / 2, -d / 2 + 0.05],
                    [-w / 2 + 0.05, postH / 2, d / 2 - 0.05],
                    [w / 2 - 0.05, postH / 2, d / 2 - 0.05],
                ];
                return (
                    <group>
                        {posts.map((pos, i) => (
                            <mesh key={i} geometry={UNIT_BOX} position={pos} scale={[0.07, postH, 0.07]} castShadow>
                                <meshStandardMaterial color="#57534e" metalness={0.45} roughness={0.4} />
                            </mesh>
                        ))}
                        {Array.from({ length: levels }, (_, idx) => {
                            const lv = idx + 1;
                            const y = shelfBaseY + idx * shelfSpacing;
                            const placed = layoutItemsOnDeck(productsByLevel[lv] || [], w, d);
                            return (
                                <group key={lv}>
                                    <mesh geometry={UNIT_BOX} position={[0, y, 0]} scale={[w, 0.07, d]} castShadow receiveShadow>
                                        <meshStandardMaterial
                                            color={color}
                                            emissive={emissiveColor}
                                            emissiveIntensity={emissiveIntensity}
                                            roughness={0.45}
                                        />
                                    </mesh>
                                    {placed.map(({ product, x, z, boxW, boxD }) => (
                                        <ProductItem3D
                                            key={product.id}
                                            product={product}
                                            position={[x, y + 0.035 + 0.16, z]}
                                            size={[boxW, 0.32, boxD]}
                                            fixtureName={fixture.name}
                                            level={lv}
                                            totalLevels={levels}
                                            showLabels={showLabels}
                                            onHoverProduct={onHoverProduct}
                                        />
                                    ))}
                                </group>
                            );
                        })}
                    </group>
                );
            })()}

            {/* 2. CABINET */}
            {fixture.type === 'cabinet' && (() => {
                const glassH = levels * cabinetSpacing + 0.06;
                const glassCenterY = cabinetBaseY + glassH / 2 - 0.03;
                return (
                    <group>
                        <mesh geometry={UNIT_BOX} position={[0, cabinetBaseY / 2, 0]} scale={[w, cabinetBaseY, d]} castShadow receiveShadow>
                            <meshStandardMaterial
                                color={color}
                                emissive={emissiveColor}
                                emissiveIntensity={emissiveIntensity}
                                roughness={0.35}
                            />
                        </mesh>
                        <mesh geometry={UNIT_BOX} position={[0, glassCenterY, 0]} scale={[w * 0.96, glassH, d * 0.96]} raycast={() => null}>
                            <meshStandardMaterial
                                color="#e0f2fe"
                                transparent
                                opacity={0.22}
                                roughness={0.12}
                                depthWrite={false}
                            />
                        </mesh>
                        {[
                            [-w / 2 + 0.04, glassCenterY, -d / 2 + 0.04],
                            [w / 2 - 0.04, glassCenterY, -d / 2 + 0.04],
                            [-w / 2 + 0.04, glassCenterY, d / 2 - 0.04],
                            [w / 2 - 0.04, glassCenterY, d / 2 - 0.04],
                        ].map((pos, i) => (
                            <mesh key={i} geometry={UNIT_BOX} position={pos} scale={[0.06, glassH, 0.06]} castShadow>
                                <meshStandardMaterial color={color} roughness={0.35} />
                            </mesh>
                        ))}
                        <mesh geometry={UNIT_BOX} position={[0, cabinetTotalH - 0.05, 0]} scale={[w, 0.1, d]} castShadow>
                            <meshStandardMaterial color={color} roughness={0.3} />
                        </mesh>
                        {Array.from({ length: levels }, (_, idx) => {
                            const lv = idx + 1;
                            const y = cabinetBaseY + idx * cabinetSpacing;
                            const placed = layoutItemsOnDeck(productsByLevel[lv] || [], w * 0.88, d * 0.86);
                            return (
                                <group key={lv}>
                                    {idx > 0 && (
                                        <mesh geometry={UNIT_BOX} position={[0, y, 0]} scale={[w * 0.92, 0.04, d * 0.9]}>
                                            <meshStandardMaterial color="#cbd5e1" transparent opacity={0.72} />
                                        </mesh>
                                    )}
                                    {placed.map(({ product, x, z, boxW, boxD }) => (
                                        <ProductItem3D
                                            key={product.id}
                                            product={product}
                                            position={[x, y + 0.02 + 0.15, z]}
                                            size={[Math.min(0.28, boxW), 0.3, Math.min(0.28, boxD)]}
                                            fixtureName={fixture.name}
                                            level={lv}
                                            totalLevels={levels}
                                            showLabels={showLabels}
                                            onHoverProduct={onHoverProduct}
                                        />
                                    ))}
                                </group>
                            );
                        })}
                    </group>
                );
            })()}

            {/* 3. BASKET */}
            {fixture.type === 'basket' && (() => {
                const placed = layoutItemsOnDeck(assignedProducts, w * 0.82, d * 0.82);
                return (
                    <group>
                        <mesh geometry={UNIT_BOX} position={[0, 0.06, 0]} scale={[w * 0.92, 0.12, d * 0.92]} castShadow receiveShadow>
                            <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.5} />
                        </mesh>
                        <mesh geometry={UNIT_BOX} position={[0, 0.34, -d / 2 + 0.045]} scale={[w, 0.56, 0.09]} castShadow>
                            <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.45} />
                        </mesh>
                        <mesh geometry={UNIT_BOX} position={[0, 0.34, d / 2 - 0.045]} scale={[w, 0.56, 0.09]} castShadow>
                            <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.45} />
                        </mesh>
                        <mesh geometry={UNIT_BOX} position={[-w / 2 + 0.045, 0.34, 0]} scale={[0.09, 0.56, d]} castShadow>
                            <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.45} />
                        </mesh>
                        <mesh geometry={UNIT_BOX} position={[w / 2 - 0.045, 0.34, 0]} scale={[0.09, 0.56, d]} castShadow>
                            <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.45} />
                        </mesh>
                        {placed.map(({ product, x, z, boxW, boxD }) => (
                            <ProductItem3D
                                key={product.id}
                                product={product}
                                position={[x, 0.32, z]}
                                size={[boxW, 0.36, boxD]}
                                fixtureName={fixture.name}
                                level={1}
                                totalLevels={1}
                                showLabels={showLabels}
                                onHoverProduct={onHoverProduct}
                            />
                        ))}
                    </group>
                );
            })()}

            {/* 4. PALLET */}
            {fixture.type === 'pallet' && (() => {
                const placed = layoutItemsOnDeck(assignedProducts, w * 0.9, d * 0.9, 0.95);
                return (
                    <group>
                        <mesh geometry={UNIT_BOX} position={[0, 0.09, 0]} scale={[w, 0.18, d]} castShadow receiveShadow>
                            <meshStandardMaterial color="#8b6f47" roughness={0.8} />
                        </mesh>
                        {placed.length > 0 ? (
                            placed.map(({ product, x, z, boxW, boxD }) => (
                                <ProductItem3D
                                    key={product.id}
                                    product={product}
                                    position={[x, 0.42, z]}
                                    size={[Math.max(0.55, boxW), 0.56, Math.max(0.55, boxD)]}
                                    fixtureName={fixture.name}
                                    level={1}
                                    totalLevels={1}
                                    showLabels={showLabels}
                                    onHoverProduct={onHoverProduct}
                                />
                            ))
                        ) : (
                            <mesh geometry={UNIT_BOX} position={[0, 0.32, 0]} scale={[w * 0.82, 0.28, d * 0.78]} castShadow>
                                <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.7} transparent opacity={0.45} />
                            </mesh>
                        )}
                    </group>
                );
            })()}

            {/* 5. COUNTER */}
            {fixture.type === 'counter' && (
                <group>
                    <mesh geometry={UNIT_BOX} position={[0, 0.49, 0]} scale={[w, 0.98, d]} castShadow receiveShadow>
                        <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.35} />
                    </mesh>
                    <mesh geometry={UNIT_BOX} position={[0, 1.0, 0]} scale={[w + 0.08, 0.08, d + 0.08]} castShadow>
                        <meshStandardMaterial color="#faf8f3" roughness={0.25} />
                    </mesh>
                    <mesh geometry={UNIT_BOX} position={[0, 1.25, 0]} rotation={[-0.2, 0, 0]} scale={[0.75, 0.45, 0.06]} castShadow>
                        <meshStandardMaterial color="#141d13" roughness={0.2} />
                    </mesh>
                    <mesh position={[0, 1.25, 0.035]} rotation={[-0.2, 0, 0]}>
                        <planeGeometry args={[0.66, 0.37]} />
                        <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.8} />
                    </mesh>
                </group>
            )}

            {/* 6. DOOR */}
            {fixture.type === 'door' && (
                <group>
                    <mesh geometry={UNIT_BOX} position={[0, 0.03, 0]} scale={[w, 0.06, d]} receiveShadow>
                        <meshStandardMaterial color={color} roughness={0.5} />
                    </mesh>
                    <mesh geometry={UNIT_BOX} position={[-w / 2 + 0.08, 1.0, 0]} scale={[0.14, 2.0, 0.16]} castShadow>
                        <meshStandardMaterial color={color} roughness={0.3} />
                    </mesh>
                    <mesh geometry={UNIT_BOX} position={[w / 2 - 0.08, 1.0, 0]} scale={[0.14, 2.0, 0.16]} castShadow>
                        <meshStandardMaterial color={color} roughness={0.3} />
                    </mesh>
                    <mesh geometry={UNIT_BOX} position={[0, 1.98, 0]} scale={[w, 0.14, 0.16]} castShadow>
                        <meshStandardMaterial color={color} roughness={0.3} />
                    </mesh>
                </group>
            )}

            {/* 7. WALL */}
            {fixture.type === 'wall' && (
                <mesh geometry={UNIT_BOX} position={[0, 1.2, 0]} scale={[w, 2.4, d]} castShadow receiveShadow>
                    <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.75} />
                </mesh>
            )}

            {/* 8. ZONE */}
            {fixture.type === 'zone' && (
                <mesh geometry={UNIT_BOX} position={[0, 0.025, 0]} scale={[w, 0.05, d]} receiveShadow>
                    <meshStandardMaterial color={color} transparent opacity={0.38} roughness={0.6} />
                </mesh>
            )}

            {/* 9. PLANT (Cây xanh phối cảnh 3D) */}
            {fixture.type === 'plant' && (() => {
                const rad = Math.min(w, d) * 0.42;
                return (
                    <group>
                        {/* Terracotta pot */}
                        <mesh geometry={UNIT_CYL} position={[0, 0.24, 0]} scale={[rad * 1.15, 0.48, rad * 1.15]} castShadow receiveShadow>
                            <meshStandardMaterial color="#b45309" roughness={0.7} />
                        </mesh>
                        {/* Pot rim */}
                        <mesh geometry={UNIT_CYL} position={[0, 0.48, 0]} scale={[rad * 1.28, 0.08, rad * 1.28]} castShadow>
                            <meshStandardMaterial color="#c2410c" roughness={0.6} />
                        </mesh>
                        {/* Dark soil */}
                        <mesh geometry={UNIT_CYL} position={[0, 0.49, 0]} scale={[rad * 1.05, 0.04, rad * 1.05]}>
                            <meshStandardMaterial color="#3f2e21" roughness={0.95} />
                        </mesh>
                        {/* Wooden trunk */}
                        <mesh geometry={UNIT_CYL} position={[0, 0.78, 0]} scale={[rad * 0.22, 0.56, rad * 0.22]} castShadow>
                            <meshStandardMaterial color="#78350f" roughness={0.85} />
                        </mesh>
                        {/* Lush layered foliage canopy */}
                        <mesh geometry={UNIT_DODECA} position={[0, 1.22, 0]} scale={[rad * 1.05, rad * 0.95, rad * 1.05]} castShadow>
                            <meshStandardMaterial color={color} emissive={emissiveColor} emissiveIntensity={emissiveIntensity} roughness={0.65} />
                        </mesh>
                        <mesh geometry={UNIT_DODECA} position={[rad * 0.42, 1.05, rad * 0.28]} scale={[rad * 0.68, rad * 0.65, rad * 0.68]} castShadow>
                            <meshStandardMaterial color="#15803d" roughness={0.7} />
                        </mesh>
                        <mesh geometry={UNIT_DODECA} position={[-rad * 0.38, 1.08, -rad * 0.22]} scale={[rad * 0.64, rad * 0.62, rad * 0.64]} castShadow>
                            <meshStandardMaterial color="#22c55e" roughness={0.65} />
                        </mesh>
                        <mesh geometry={UNIT_DODECA} position={[0, 1.56, 0]} scale={[rad * 0.58, rad * 0.52, rad * 0.58]} castShadow>
                            <meshStandardMaterial color="#4ade80" roughness={0.6} />
                        </mesh>
                    </group>
                );
            })()}

            {/* Floating HTML Label (hidden in focused zoom mode or when hide-labels is active) */}
            {(showLabels || isHighlighted || stopStep) && fixture.type !== 'plant' && (
                <Html position={[0, labelY, 0]} center distanceFactor={22} zIndexRange={[20, 0]}>
                    <div className="pointer-events-none select-none flex flex-col items-center gap-1">
                        <div
                            className="flex items-center gap-1 px-2.5 py-0.5 rounded-full shadow-md border whitespace-nowrap"
                            style={{
                                backgroundColor: stopStep
                                    ? '#2d5016'
                                    : isHighlighted
                                        ? '#d97706'
                                        : isSelected
                                            ? '#141d13'
                                            : 'rgba(20, 29, 19, 0.86)',
                                borderColor: stopStep ? '#6ee7b7' : isHighlighted ? '#fde68a' : 'rgba(212, 165, 116, 0.45)',
                                color: '#faf8f3',
                                fontSize: '10px',
                                fontWeight: 900,
                            }}
                        >
                            {stopStep && (
                                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white text-[#2d5016] text-[10px] font-black">
                                    {stopStep}
                                </span>
                            )}
                            <span>{fixture.name}</span>
                            {FIXTURE_TYPES[fixture.type]?.canHoldProducts && (
                                <span className="px-1 rounded bg-[#d4a574]/25 text-[#d4a574] text-[9px]">
                                    {assignedCount} SP{levels > 1 ? ` · ${levels}T` : ''}
                                </span>
                            )}
                        </div>

                        {hovered && showLabels && assignedCount > 0 && (
                            <div className="px-3 py-2 rounded-xl bg-card/95 border border-border text-foreground shadow-xl min-w-[170px] max-w-[240px] backdrop-blur-xl">
                                <div className="space-y-1">
                                    {assignedProducts.slice(0, 6).map((p) => (
                                        <div key={p.id} className="text-[10px] font-bold text-foreground flex items-center justify-between gap-2 truncate">
                                            <span className="truncate">• {p.name}</span>
                                            {levels > 1 && (
                                                <span className="px-1.5 py-0.2 rounded bg-primary/15 text-primary text-[9px] font-black shrink-0">
                                                    T{p._level || 1}
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                    {assignedProducts.length > 6 && (
                                        <div className="text-[9.5px] text-primary font-black pt-0.5">
                                            +{assignedProducts.length - 6} sản phẩm khác...
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </Html>
            )}
        </group>
    );
});

/**
 * Custom-Shaped Textured Floor Strip Mesh (tiled UV matches exact cell count)
 */
const FloorStripMesh = memo(function FloorStripMesh({ strip, baseTexture }) {
    const tex = useMemo(() => {
        if (!baseTexture) return null;
        const cloned = baseTexture.clone();
        cloned.needsUpdate = true;
        cloned.repeat.set(strip.w, 1);
        return cloned;
    }, [baseTexture, strip.w]);

    useEffect(() => {
        return () => {
            if (tex) tex.dispose();
        };
    }, [tex]);

    return (
        <mesh geometry={UNIT_BOX} position={[strip.x, -0.1, strip.z]} scale={[strip.w, 0.2, 1]} receiveShadow>
            <meshStandardMaterial map={tex} color="#ffffff" roughness={0.72} />
        </mesh>
    );
});

export default function Store3DScene({
    layout,
    selectedFixtureId,
    focusedFixtureId = null,
    highlightedFixtureIds,
    productsByFixture,
    stopByFixtureId,
    simRoute,
    mode,
    onSelectFixture,
    onMoveFixture,
    onResizeFixture,
    onContextMenuFixture,
}) {
    const [cameraPreset, setCameraPreset] = useState(() => {
        try {
            return localStorage.getItem('store_simulator_3d_camera') || 'iso';
        } catch {
            return 'iso';
        }
    });
    const [showLabels, setShowLabels] = useState(() => {
        try {
            return localStorage.getItem('store_simulator_3d_labels') !== 'false';
        } catch {
            return true;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem('store_simulator_3d_camera', cameraPreset);
        } catch {}
    }, [cameraPreset]);

    useEffect(() => {
        try {
            localStorage.setItem('store_simulator_3d_labels', String(showLabels));
        } catch {}
    }, [showLabels]);

    const [isDragging, setIsDragging] = useState(false);
    const [hoveredProductInfo, setHoveredProductInfo] = useState(null);
    const [navMode, setNavMode] = useState('orbit'); // 'orbit' | 'pan'
    const [spaceHeld, setSpaceHeld] = useState(false);
    const [presetTick, setPresetTick] = useState(0);
    const dragRef = useRef(null);

    const effectivePanMode = navMode === 'pan' || spaceHeld;

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.code !== 'Space') return;
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
            e.preventDefault();
            setSpaceHeld(true);
        };
        const onKeyUp = (e) => {
            if (e.code === 'Space') setSpaceHeld(false);
        };
        const onBlur = () => setSpaceHeld(false);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
        };
    }, []);

    const gridCols = layout.gridCols || 24;
    const gridRows = layout.gridRows || 16;
    const floorTile = layout.floorTile || 'ceramic_cream';
    const focusedFixture = useMemo(
        () => (focusedFixtureId ? layout.fixtures.find((f) => f.id === focusedFixtureId) || null : null),
        [focusedFixtureId, layout.fixtures]
    );

    const baseFloorTexture = useMemo(() => getFloorTileTexture(floorTile), [floorTile]);

    const handleStartDrag = useMemo(
        () => (fixture, kind, hit) => {
            dragRef.current = {
                id: fixture.id,
                kind,
                startHitX: hit.x,
                startHitZ: hit.z,
                origX: fixture.x,
                origY: fixture.y,
                origW: fixture.w,
                origH: fixture.h,
                lastX: fixture.x,
                lastY: fixture.y,
                lastW: fixture.w,
                lastH: fixture.h,
                snapshotTaken: false,
            };
            document.body.style.cursor = kind === 'resize' ? 'nwse-resize' : 'grabbing';
            setIsDragging(true);
        },
        []
    );

    const routeLinePoints = useMemo(() => {
        if (mode !== 'simulate' || !simRoute?.routePoints || simRoute.routePoints.length < 2) return [];
        return simRoute.routePoints.map((pt) => [
            pt.x + 0.5 - gridCols / 2,
            0.14,
            pt.y + 0.5 - gridRows / 2,
        ]);
    }, [mode, simRoute, gridCols, gridRows]);

    const startWorld = useMemo(() => {
        if (!simRoute?.startCell) return null;
        return [
            simRoute.startCell.x + 0.5 - gridCols / 2,
            0.2,
            simRoute.startCell.y + 0.5 - gridRows / 2,
        ];
    }, [simRoute, gridCols, gridRows]);

    const floorStrips = useMemo(() => {
        const voidSet = new Set(layout.voidCells || []);
        const strips = [];
        for (let y = 0; y < gridRows; y++) {
            let runStart = -1;
            for (let x = 0; x <= gridCols; x++) {
                const active = x < gridCols && !voidSet.has(`${x},${y}`);
                if (active && runStart === -1) {
                    runStart = x;
                } else if (!active && runStart !== -1) {
                    const len = x - runStart;
                    strips.push({
                        key: `${y}-${runStart}`,
                        w: len,
                        x: runStart + len / 2 - gridCols / 2,
                        z: y + 0.5 - gridRows / 2,
                    });
                    runStart = -1;
                }
            }
        }
        return strips;
    }, [layout.voidCells, gridCols, gridRows]);

    return (
        <div
            className={`relative w-full h-full bg-transparent ${effectivePanMode ? 'cursor-grab active:cursor-grabbing' : ''}`}
            onContextMenu={(e) => e.preventDefault()}
        >
            {/* 3D Camera Presets & Pan/Orbit Toggle Overlay (hidden while right stocking drawer is open) */}
            {!focusedFixture && (
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1 bg-card/85 backdrop-blur-xl p-1 rounded-2xl border border-border shadow-sm">
                {/* Orbit vs Pan Mode Switcher */}
                <button
                    type="button"
                    title="Chế độ Xoay 3D (Chuột trái: Xoay · Chuột phải / Giữ Space: Kéo map)"
                    onClick={() => setNavMode('orbit')}
                    className={`px-2 h-8 rounded-xl flex items-center gap-1 text-[11px] font-extrabold cursor-pointer transition-all ${
                        !effectivePanMode
                            ? 'bg-primary text-white shadow-xs'
                            : 'text-muted-foreground hover:text-foreground hover:bg-primary/10'
                    }`}
                >
                    <Rotate3d size={14} strokeWidth={2.5} />
                    <span className="hidden md:inline">Xoay</span>
                </button>
                <button
                    type="button"
                    title="Chế độ Kéo di chuyển Map (Chuột trái: Kéo map · Chuột phải: Xoay)"
                    onClick={() => setNavMode('pan')}
                    className={`px-2 h-8 rounded-xl flex items-center gap-1 text-[11px] font-extrabold cursor-pointer transition-all ${
                        effectivePanMode
                            ? 'bg-primary text-white shadow-xs'
                            : 'text-muted-foreground hover:text-foreground hover:bg-primary/10'
                    }`}
                >
                    <Hand size={14} strokeWidth={2.5} />
                    <span className="hidden md:inline">Kéo map</span>
                </button>
                <div className="w-px h-4 bg-border mx-0.5" />
                {[
                    { id: 'iso', label: 'Góc nghiêng 3D (Về giữa)', icon: Box },
                    { id: 'top', label: 'Nhìn từ trên xuống (Về giữa)', icon: ArrowDownToLine },
                    { id: 'front', label: 'Góc nhìn thấp (Về giữa)', icon: Compass },
                ].map((p) => {
                    const Icon = p.icon;
                    return (
                        <button
                            key={p.id}
                            type="button"
                            title={p.label}
                            onClick={() => {
                                setCameraPreset(p.id);
                                setPresetTick((t) => t + 1);
                            }}
                            className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all ${
                                cameraPreset === p.id
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-primary/10'
                            }`}
                        >
                            <Icon size={15} strokeWidth={2.5} />
                        </button>
                    );
                })}
                <div className="w-px h-4 bg-border mx-0.5" />
                <button
                    type="button"
                    onClick={() => setShowLabels((v) => !v)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all ${
                        showLabels
                            ? 'bg-primary/15 text-primary'
                            : 'text-muted-foreground hover:bg-primary/10'
                    }`}
                    title={showLabels ? 'Ẩn nhãn tên kệ' : 'Hiện nhãn tên kệ'}
                >
                    {showLabels ? <Eye size={15} strokeWidth={2.5} /> : <EyeOff size={15} strokeWidth={2.5} />}
                </button>
            </div>
            )}

            {/* Subtle 3D Navigation Hint Pill */}
            {!focusedFixture && (
                <div className="absolute bottom-3 left-3 z-20 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/80 backdrop-blur-md border border-border/70 text-[10.5px] font-semibold text-muted-foreground shadow-xs pointer-events-none select-none">
                    <span>{effectivePanMode ? 'Chuột trái: Kéo map' : 'Chuột trái: Xoay'}</span>
                    <span className="opacity-40">·</span>
                    <span>{effectivePanMode ? 'Chuột phải: Xoay' : 'Chuột phải / Giữ Space: Kéo map'}</span>
                    <span className="opacity-40">·</span>
                    <span>WASD: Lướt</span>
                    <span className="opacity-40">·</span>
                    <span>Cuộn: Zoom</span>
                </div>
            )}

            {/* Live hovered product status pill */}
            {hoveredProductInfo && !focusedFixture && (
                <div className="absolute top-14 right-3 z-20 px-3.5 py-2 rounded-2xl bg-card/92 text-foreground border border-border shadow-lg backdrop-blur-xl pointer-events-none">
                    <p className="text-xs font-black text-foreground leading-snug">{hoveredProductInfo.product.name}</p>
                    <div className="text-[10px] font-bold text-primary mt-1 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                            <MapPin size={11} strokeWidth={2.5} className="shrink-0" />
                            {hoveredProductInfo.fixtureName}
                        </span>
                        {hoveredProductInfo.totalLevels > 1 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-primary/10 text-primary leading-none">
                                <Layers size={10} strokeWidth={2.5} />
                                Tầng {hoveredProductInfo.level}/{hoveredProductInfo.totalLevels}
                            </span>
                        )}
                        {hoveredProductInfo.product.unit && (
                            <span className="text-muted-foreground font-bold">
                                · {hoveredProductInfo.product.unit}
                            </span>
                        )}
                    </div>
                </div>
            )}

            <Canvas
                shadows="percentage"
                dpr={[1, 1.5]}
                gl={{ antialias: true, powerPreference: 'high-performance' }}
                camera={{ position: [Math.max(gridCols, gridRows) * 0.72, Math.max(gridCols, gridRows) * 0.78, Math.max(gridCols, gridRows) * 0.85], fov: 42 }}
                onPointerMissed={() => onSelectFixture?.(null)}
            >
                <ambientLight intensity={0.82} />
                <hemisphereLight args={['#fffdf7', '#d6cfc2', 0.55]} />
                <directionalLight
                    position={[14, 24, 16]}
                    intensity={1.1}
                    castShadow
                    shadow-mapSize-width={1024}
                    shadow-mapSize-height={1024}
                    shadow-camera-left={-gridCols}
                    shadow-camera-right={gridCols}
                    shadow-camera-top={gridRows}
                    shadow-camera-bottom={-gridRows}
                />

                <CameraRig
                    preset={cameraPreset}
                    presetTick={presetTick}
                    gridCols={gridCols}
                    gridRows={gridRows}
                    enabled={!isDragging}
                    focusedFixture={focusedFixture}
                    isPanMode={effectivePanMode}
                />

                <DragController3D
                    dragRef={dragRef}
                    gridCols={gridCols}
                    gridRows={gridRows}
                    onMoveFixture={onMoveFixture}
                    onResizeFixture={onResizeFixture}
                    onDragEnd={() => setIsDragging(false)}
                />

                {/* Textured Custom-Shaped Store Floor Slabs */}
                {floorStrips.map((strip) => (
                    <FloorStripMesh key={strip.key} strip={strip} baseTexture={baseFloorTexture} />
                ))}

                {/* Subtle Floor Grid Lines */}
                <Grid
                    position={[0, 0.005, 0]}
                    args={[gridCols, gridRows]}
                    cellSize={1}
                    cellThickness={0.35}
                    cellColor="#c7b89e"
                    sectionSize={4}
                    sectionThickness={0.7}
                    sectionColor="#8b6f47"
                    fadeDistance={65}
                />

                {/* Render All Fixtures */}
                {layout.fixtures.map((f) => (
                    <FixtureMesh3D
                        key={f.id}
                        fixture={f}
                        gridCols={gridCols}
                        gridRows={gridRows}
                        isSelected={selectedFixtureId === f.id}
                        isHighlighted={highlightedFixtureIds?.has(f.id)}
                        assignedProducts={productsByFixture[f.id] || []}
                        stopStep={stopByFixtureId?.get(f.id)?.step}
                        showLabels={showLabels && !focusedFixture}
                        canDrag={mode === 'design' && !focusedFixture}
                        onSelect={onSelectFixture}
                        onStartDrag={handleStartDrag}
                        onHoverProduct={setHoveredProductInfo}
                        onContextMenuFixture={onContextMenuFixture}
                    />
                ))}

                {/* 3D Picking Route Line + Animated Walker */}
                {routeLinePoints.length >= 2 && (
                    <group>
                        <Line
                            points={routeLinePoints}
                            color="#2d5016"
                            lineWidth={4}
                            dashed
                            dashSize={0.5}
                            gapSize={0.3}
                        />
                        <AnimatedRouteWalker points={routeLinePoints} />
                    </group>
                )}

                {mode === 'simulate' && startWorld && (
                    <mesh geometry={UNIT_SPHERE} position={startWorld} scale={[0.25, 0.25, 0.25]}>
                        <meshStandardMaterial color="#8b5cf6" emissive="#8b5cf6" emissiveIntensity={0.8} />
                    </mesh>
                )}
            </Canvas>
        </div>
    );
}
