/**
 * Sakuga VFX Engine — Shared single-canvas 2D anime/manga VFX overlay.
 * Zero dependencies, 0% idle GPU (RAF stops automatically when no effects are active).
 * Inspired by Sakuga VFX principles: impact frames, ink-outlined smoke puffs,
 * speed-smear splashes, crystal check bursts, katana slashes, and Vietnamese manga SFX.
 */

import { getStoredGlobalIconPack, setStoredGlobalIconPack, isAnimeIconPack } from './iconPacks';

const STORAGE_KEY = 'lyang_manga_theme';
const BG_PATTERN_KEY = 'lyang_manga_bg_pattern';
const PREV_ICON_PACK_KEY = 'lyang_manga_prev_icon_pack';
const CHOSEN_ANIME_PACK_KEY = 'lyang_manga_chosen_icon_pack';

export const MANGA_BG_PATTERNS = [
  { id: 'halftone', name: 'Chấm Halftone', desc: 'Chấm bi truyện tranh cổ điển' },
  { id: 'grid', name: 'Ô Ly Manga', desc: 'Giấy bản thảo ô vuông Nhật' },
  { id: 'diagonal', name: 'Sọc Chéo Speed', desc: 'Nét gạch chéo 45° năng động' },
  { id: 'sakura', name: 'Chấm Bi Pop', desc: 'Họa tiết chấm bi 2 tầng anime' },
  { id: 'paper', name: 'Giấy Trơn Clean', desc: 'Nền giấy Sumi tối giản sạch mắt' },
  { id: 'starburst', name: 'Tia Nắng Shonen', desc: 'Tia sáng chéo kiểu bìa Shonen' },
  { id: 'crosshatch', name: 'Đan Lưới Mực', desc: 'Nét bút mực đan chéo thủ công' },
  { id: 'pixel', name: 'Lưới Pixel Retro', desc: 'Ô vuông nhỏ kiểu game/anime 8-bit' },
  { id: 'wave', name: 'Sóng Seigaiha', desc: 'Họa tiết sóng Nhật Bản cổ điển' },
];

const VALID_BG_IDS = new Set(MANGA_BG_PATTERNS.map((p) => p.id));

export function getMangaTheme() {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getMangaBgPattern() {
  if (typeof window === 'undefined') return 'halftone';
  try {
    const saved = localStorage.getItem(BG_PATTERN_KEY) || 'halftone';
    return VALID_BG_IDS.has(saved) ? saved : 'halftone';
  } catch {
    return 'halftone';
  }
}

export function applyMangaBgPattern(id) {
  if (typeof document === 'undefined') return;
  const validId = VALID_BG_IDS.has(id) ? id : 'halftone';
  document.documentElement.dataset.mangaBg = validId;
}

export function setMangaBgPattern(id) {
  const validId = VALID_BG_IDS.has(id) ? id : 'halftone';
  try {
    localStorage.setItem(BG_PATTERN_KEY, validId);
  } catch {
    // ignore storage errors
  }
  applyMangaBgPattern(validId);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('manga_bg_changed', { detail: { pattern: validId } }));
  }
}

export function applyMangaThemeClass(enabled) {
  if (typeof document === 'undefined') return;
  if (enabled) {
    document.documentElement.classList.add('theme-manga');
    applyMangaBgPattern(getMangaBgPattern());
  } else {
    document.documentElement.classList.remove('theme-manga');
  }
}

export function setMangaTheme(enabled) {
  const val = Boolean(enabled);
  try {
    localStorage.setItem(STORAGE_KEY, val ? 'true' : 'false');
    if (val) {
      const currentPack = getStoredGlobalIconPack();
      if (!isAnimeIconPack(currentPack)) {
        localStorage.setItem(PREV_ICON_PACK_KEY, currentPack || 'lucide');
        const chosenAnimePack = localStorage.getItem(CHOSEN_ANIME_PACK_KEY) || 'manga-stickies';
        setStoredGlobalIconPack(isAnimeIconPack(chosenAnimePack) ? chosenAnimePack : 'manga-stickies');
      }
    } else {
      const currentPack = getStoredGlobalIconPack();
      if (isAnimeIconPack(currentPack)) {
        localStorage.setItem(CHOSEN_ANIME_PACK_KEY, currentPack);
        const prevPack = localStorage.getItem(PREV_ICON_PACK_KEY) || 'lucide';
        setStoredGlobalIconPack(isAnimeIconPack(prevPack) ? 'lucide' : prevPack);
      }
    }
  } catch {
    // ignore storage errors
  }
  applyMangaThemeClass(val);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('manga_theme_changed', { detail: { enabled: val } }));
  }
}

// Auto-apply saved Manga theme & chosen Anime icon pack on module import
if (typeof window !== 'undefined') {
  const savedManga = getMangaTheme();
  applyMangaThemeClass(savedManga);
  if (savedManga && !isAnimeIconPack(getStoredGlobalIconPack())) {
    try {
      const cur = getStoredGlobalIconPack();
      if (!isAnimeIconPack(cur)) localStorage.setItem(PREV_ICON_PACK_KEY, cur || 'lucide');
      const chosenAnimePack = localStorage.getItem(CHOSEN_ANIME_PACK_KEY) || 'manga-stickies';
      setStoredGlobalIconPack(isAnimeIconPack(chosenAnimePack) ? chosenAnimePack : 'manga-stickies');
    } catch {
      // ignore
    }
  }
}

export function isSakugaActive() {
  if (typeof document === 'undefined') return false;
  if (!document.documentElement.classList.contains('theme-manga')) return false;
  if (document.documentElement.classList.contains('gpu-disabled-mode')) return false;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return true;
}

function getInkColors() {
  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  return {
    isDark,
    ink: isDark ? '#09090b' : '#111111',
    outline: isDark ? '#f8fafc' : '#111111',
    paper: isDark ? '#18181b' : '#fffdf7',
    smokeFill: isDark ? '#e2e8f0' : '#ffffff',
    smokeStroke: isDark ? '#0f172a' : '#111111',
    flash: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(17, 17, 17, 0.12)',
    yellow: '#facc15',
    emerald: '#10b981',
    crimson: '#f43f5e',
    cyan: '#06b6d4',
    amber: '#f59e0b',
  };
}

class SakugaVFXEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rafId = null;
    this.lastTime = 0;
    this.dpr = 1;
    this.width = 0;
    this.height = 0;
    this._tick = this._tick.bind(this);
  }

  attachCanvas(canvas) {
    this.canvas = canvas;
    if (!canvas) {
      this._stop();
      this.ctx = null;
      return;
    }
    this.ctx = canvas.getContext('2d');
    this.resize();
    if (this.particles.length === 0) {
      this.canvas.style.display = 'none';
    }
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    if (this.ctx) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
  }

  _ensureRunning() {
    if (this.canvas && this.canvas.style.display !== 'block') {
      this.canvas.style.display = 'block';
    }
    if (this.rafId !== null || !this.ctx) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  _stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
    if (this.canvas) {
      this.canvas.style.display = 'none';
    }
  }

  _add(item) {
    if (!this.ctx) return;
    this.particles.push(item);
    // Cap particle count to guarantee 60fps even on rapid barcode scans
    if (this.particles.length > 160) {
      this.particles.splice(0, this.particles.length - 160);
    }
    this._ensureRunning();
  }

  _tick(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (!this.ctx || this.particles.length === 0) {
      this._stop();
      return;
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.draw(ctx, t, dt, p);
    }

    if (this.particles.length === 0) {
      this._stop();
    } else {
      this.rafId = requestAnimationFrame(this._tick);
    }
  }

  /**
   * Vietnamese Manga SFX floating lettering (e.g. CHỐT!, TÁCH!, XOẸT!, BỘP!)
   */
  mangaSfx(x, y, text, opts = {}) {
    if (!isSakugaActive() || !text) return;
    const colors = getInkColors();
    const fill = opts.fill || colors.yellow;
    const fontSize = opts.fontSize || 22;
    const tilt = opts.tilt !== undefined ? opts.tilt : (-0.14 + Math.random() * 0.14);
    const driftY = opts.driftY !== undefined ? opts.driftY : -42;

    this._add({
      age: 0,
      life: opts.life || 0.56,
      x,
      y,
      draw(ctx, t) {
        // Elastic pop-in then crisp hold then fade
        let scale = 1;
        if (t < 0.18) {
          const p = t / 0.18;
          scale = 0.4 + p * 0.85;
        } else if (t < 0.34) {
          const p = (t - 0.18) / 0.16;
          scale = 1.25 - p * 0.25;
        } else {
          scale = 1 + (t - 0.34) * 0.08;
        }
        const alpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
        const curY = y + driftY * (1 - Math.pow(1 - t, 2));

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(x, curY);
        ctx.rotate(tilt);
        ctx.scale(scale, scale);
        ctx.font = `900 italic ${fontSize}px "Be Vietnam Pro", "Inter", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Hard comic offset drop shadow
        ctx.fillStyle = '#09090b';
        ctx.fillText(text, 3, 3);

        // Thick manga ink stroke
        ctx.lineWidth = Math.max(4.5, fontSize * 0.24);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090b';
        ctx.strokeText(text, 0, 0);

        // Inner comic fill
        ctx.fillStyle = fill;
        ctx.fillText(text, 0, 0);
        ctx.restore();
      },
    });
  }

  /**
   * Big Sakuga Impact Burst (Save order / Checkout / Major action)
   */
  impactBurst(x, y, sfxText = 'CHỐT!', opts = {}) {
    if (!isSakugaActive()) return;
    const colors = getInkColors();
    const accent = opts.accent || colors.emerald;
    const sfxFill = opts.sfxFill || colors.yellow;

    // 1. Brief 1-2 frame impact flash
    if (opts.impactFrame !== false) {
      this._add({
        age: 0,
        life: 0.09,
        draw(ctx, t) {
          ctx.save();
          ctx.globalAlpha = (1 - t) * 0.9;
          const grad = ctx.createRadialGradient(x, y, 10, x, y, 220);
          grad.addColorStop(0, 'rgba(255,255,255,0.55)');
          grad.addColorStop(0.5, accent + '33');
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, 220, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
      });
    }

    // 2. Double ink shockwave ring
    this._add({
      age: 0,
      life: 0.36,
      draw(ctx, t) {
        const ease = 1 - Math.pow(1 - t, 3);
        const r = 14 + ease * 96;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = (1 - t) * 8 + 1;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = accent;
        ctx.lineWidth = (1 - t) * 4 + 0.5;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      },
    });

    // 3. Manga speed-sparks
    const sparkCount = 12;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.28;
      const speed = 150 + Math.random() * 140;
      const len = 14 + Math.random() * 14;
      const sparkColor = i % 2 === 0 ? sfxFill : accent;
      this._add({
        age: 0,
        life: 0.28 + Math.random() * 0.14,
        draw(ctx, t) {
          const ease = 1 - Math.pow(1 - t, 2.5);
          const dist = 10 + ease * speed * 0.45;
          const sx = x + Math.cos(angle) * dist;
          const sy = y + Math.sin(angle) * dist;
          const curLen = len * (1 - t * 0.65);

          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.fillStyle = sparkColor;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(curLen, 0);
          ctx.lineTo(0, -3.5 * (1 - t * 0.5));
          ctx.lineTo(-curLen * 0.5, 0);
          ctx.lineTo(0, 3.5 * (1 - t * 0.5));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    // 4. Ink-outlined anime smoke puffs
    const puffCount = 6;
    for (let i = 0; i < puffCount; i++) {
      const angle = (Math.PI * 2 * i) / puffCount + Math.random() * 0.4;
      const distMax = 34 + Math.random() * 34;
      const baseR = 9 + Math.random() * 8;
      this._add({
        age: 0,
        life: 0.42 + Math.random() * 0.12,
        draw(ctx, t) {
          const ease = 1 - Math.pow(1 - t, 2.2);
          const px = x + Math.cos(angle) * distMax * ease;
          const py = y + Math.sin(angle) * distMax * ease - t * 14;
          const r = baseR * (0.6 + ease * 0.9) * (1 - t * 0.45);
          if (r <= 0.5) return;

          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - Math.pow(t, 1.8));
          ctx.fillStyle = colors.smokeFill;
          ctx.strokeStyle = colors.smokeStroke;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    if (sfxText) {
      this.mangaSfx(x, y - 22, sfxText, { fill: sfxFill, fontSize: opts.fontSize || 26, life: 0.65 });
    }
  }

  /**
   * Compact anime smoke puff + action lines (Add item / Qty bump)
   */
  smokePuff(x, y, sfxText = '', opts = {}) {
    if (!isSakugaActive()) return;
    const colors = getInkColors();
    const accent = opts.accent || colors.emerald;

    for (let i = 0; i < 5; i++) {
      const angle = -Math.PI * 0.85 + (i / 4) * Math.PI * 1.7 + (Math.random() - 0.5) * 0.3;
      const distMax = 18 + Math.random() * 20;
      const baseR = 5.5 + Math.random() * 4.5;
      this._add({
        age: 0,
        life: 0.34 + Math.random() * 0.08,
        draw(ctx, t) {
          const ease = 1 - Math.pow(1 - t, 2.4);
          const px = x + Math.cos(angle) * distMax * ease;
          const py = y + Math.sin(angle) * distMax * ease - t * 8;
          const r = baseR * (0.7 + ease * 0.65) * (1 - t * 0.55);
          if (r <= 0.4) return;
          ctx.save();
          ctx.globalAlpha = 1 - Math.pow(t, 1.7);
          ctx.fillStyle = colors.smokeFill;
          ctx.strokeStyle = colors.smokeStroke;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    // 4 crisp impact rays
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI * 2 * i) / 4 + 0.4;
      this._add({
        age: 0,
        life: 0.22,
        draw(ctx, t) {
          const d1 = 8 + t * 24;
          const d2 = 16 + t * 34;
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.5 * (1 - t) + 0.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(angle) * d1, y + Math.sin(angle) * d1);
          ctx.lineTo(x + Math.cos(angle) * d2, y + Math.sin(angle) * d2);
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    if (sfxText) {
      this.mangaSfx(x + 28, y - 10, sfxText, {
        fill: opts.sfxFill || colors.yellow,
        fontSize: opts.fontSize || 16,
        life: 0.45,
        driftY: -26,
      });
    }
  }

  /**
   * Anime katana / manga slash wipe (Delete row / Clear order / F4)
   */
  slashWipe(x, y, width = 260, sfxText = 'XOẸT!', opts = {}) {
    if (!isSakugaActive()) return;
    const colors = getInkColors();
    const accent = opts.accent || colors.crimson;
    const halfW = Math.max(80, width * 0.5);

    this._add({
      age: 0,
      life: 0.28,
      draw(ctx, t) {
        const progress = Math.min(1, t / 0.55);
        const fade = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
        const startX = x - halfW + (t > 0.35 ? (t - 0.35) * halfW * 1.4 : 0);
        const endX = x - halfW + progress * halfW * 2;
        const midX = (startX + endX) * 0.5;
        const curveY = y - 10 * Math.sin(progress * Math.PI);

        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        // Outer ink slash
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 9 * fade + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, y + 6);
        ctx.quadraticCurveTo(midX, curveY, endX, y - 6);
        ctx.stroke();

        // Inner bright blade core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4 * fade + 0.5;
        ctx.beginPath();
        ctx.moveTo(startX, y + 6);
        ctx.quadraticCurveTo(midX, curveY, endX, y - 6);
        ctx.stroke();

        // Accent edge
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2 * fade;
        ctx.beginPath();
        ctx.moveTo(startX, y + 9);
        ctx.quadraticCurveTo(midX, curveY + 3, endX, y - 3);
        ctx.stroke();
        ctx.restore();
      },
    });

    // Flying sparks along the slash
    for (let i = 0; i < 6; i++) {
      const sx = x + (Math.random() - 0.5) * width * 0.7;
      const sy = y + (Math.random() - 0.5) * 14;
      const vx = (Math.random() - 0.2) * 90;
      const vy = (Math.random() - 0.5) * 80;
      this._add({
        age: 0,
        life: 0.3,
        draw(ctx, t) {
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = i % 2 === 0 ? accent : colors.yellow;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          const r = 4 * (1 - t * 0.6);
          ctx.translate(sx + vx * t, sy + vy * t);
          ctx.rotate(t * 6);
          ctx.fillRect(-r, -r, r * 2, r * 2);
          ctx.strokeRect(-r, -r, r * 2, r * 2);
          ctx.restore();
        },
      });
    }

    if (sfxText) {
      this.mangaSfx(x, y - 16, sfxText, {
        fill: accent,
        fontSize: opts.fontSize || 20,
        life: 0.48,
        driftY: -28,
      });
    }
  }

  /**
   * Crystal crescent burst (Checkbox / Pack toggle)
   */
  crystalCheck(x, y, sfxText = 'XONG!') {
    if (!isSakugaActive()) return;
    const colors = getInkColors();

    // Swinging crescent arc
    this._add({
      age: 0,
      life: 0.28,
      draw(ctx, t) {
        const startA = -Math.PI * 0.7 + t * Math.PI * 1.4;
        const endA = startA + Math.PI * 0.85 * (1 - t * 0.4);
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 6 * (1 - t) + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(x, y, 16 + t * 14, startA, endA);
        ctx.stroke();

        ctx.strokeStyle = colors.emerald;
        ctx.lineWidth = 3 * (1 - t) + 0.5;
        ctx.beginPath();
        ctx.arc(x, y, 16 + t * 14, startA, endA);
        ctx.stroke();
        ctx.restore();
      },
    });

    // 6 diamond crystal chips
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6 + 0.25;
      const dist = 24 + Math.random() * 14;
      this._add({
        age: 0,
        life: 0.32,
        draw(ctx, t) {
          const ease = 1 - Math.pow(1 - t, 2.5);
          const cx = x + Math.cos(angle) * dist * ease;
          const cy = y + Math.sin(angle) * dist * ease;
          const sz = 4.5 * (1 - t * 0.5);
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.fillStyle = i % 2 === 0 ? colors.emerald : colors.yellow;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sz, 0);
          ctx.lineTo(0, -sz * 0.65);
          ctx.lineTo(-sz, 0);
          ctx.lineTo(0, sz * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    if (sfxText) {
      this.mangaSfx(x + 26, y - 12, sfxText, {
        fill: colors.emerald,
        fontSize: 15,
        life: 0.42,
        driftY: -22,
      });
    }
  }

  /**
   * Fluid smear + splash droplets (Toggle switches: Cash/Debt, Manga toggle)
   */
  smearSplash(x, y, dir = 1, sfxText = '') {
    if (!isSakugaActive()) return;
    const colors = getInkColors();

    for (let i = 0; i < 7; i++) {
      const spread = (Math.random() - 0.5) * 1.4;
      const angle = (dir >= 0 ? 0 : Math.PI) + spread;
      const speed = 35 + Math.random() * 45;
      const r0 = 3.5 + Math.random() * 3;
      this._add({
        age: 0,
        life: 0.32 + Math.random() * 0.08,
        draw(ctx, t) {
          const ease = 1 - Math.pow(1 - t, 2);
          const px = x + Math.cos(angle) * speed * ease;
          const py = y + Math.sin(angle) * speed * ease + t * t * 18;
          const r = r0 * (1 - t * 0.6);
          if (r <= 0.4) return;
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = i % 2 === 0 ? colors.cyan : colors.yellow;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    if (sfxText) {
      this.mangaSfx(x, y - 22, sfxText, {
        fill: colors.cyan,
        fontSize: 15,
        life: 0.42,
        driftY: -20,
      });
    }
  }

  /**
   * Sakuga Slider: smoke puffs trailing opposite drag velocity
   */
  sliderTrailPuff(x, y, vx = 0) {
    if (!isSakugaActive()) return;
    const colors = getInkColors();
    const dir = vx >= 0 ? -1 : 1;
    const count = Math.abs(vx) > 2 ? 3 : 2;

    for (let i = 0; i < count; i++) {
      const px = x + dir * (4 + i * 5) + (Math.random() - 0.5) * 4;
      const py = y + (Math.random() - 0.5) * 6;
      const driftX = dir * (18 + Math.random() * 24);
      const driftY = -10 - Math.random() * 16;
      const r0 = 3.5 + Math.random() * 3.5;

      this._add({
        age: 0,
        life: 0.24 + Math.random() * 0.08,
        draw(ctx, t) {
          const ease = 1 - Math.pow(1 - t, 2);
          const curX = px + driftX * ease;
          const curY = py + driftY * ease;
          const r = r0 * (t < 0.35 ? 0.65 + (t / 0.35) * 0.45 : 1.1 - ((t - 0.35) / 0.65) * 0.9);
          if (r <= 0.4) return;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - t * 0.95);
          ctx.fillStyle = i === 0 ? colors.yellow : colors.smokeFill;
          ctx.strokeStyle = colors.smokeStroke;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(curX, curY, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }
  }

  /**
   * Sakuga Slider: sharp cel-shaded speed crescent + sparks on thumb release
   */
  sliderReleaseCrescent(x, y, dir = 1) {
    if (!isSakugaActive()) return;
    const colors = getInkColors();
    const d = dir >= 0 ? 1 : -1;

    this._add({
      age: 0,
      life: 0.26,
      draw(ctx, t) {
        const ease = 1 - Math.pow(1 - t, 3);
        const cx = x + d * (6 + ease * 26);
        const radius = 11 + ease * 7;
        const alpha = t < 0.3 ? 1 : 1 - (t - 0.3) / 0.7;
        if (alpha <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, y);
        if (d < 0) ctx.scale(-1, 1);

        ctx.fillStyle = colors.yellow;
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, radius, -Math.PI * 0.42, Math.PI * 0.42, false);
        ctx.arc(-radius * 0.45, 0, radius * 0.9, Math.PI * 0.36, -Math.PI * 0.36, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    });

    for (let i = 0; i < 3; i++) {
      const ang = (i - 1) * 0.55;
      const spd = 28 + Math.random() * 24;
      this._add({
        age: 0,
        life: 0.24,
        draw(ctx, t) {
          const ease = 1 - Math.pow(1 - t, 2);
          const px = x + d * Math.cos(ang) * spd * ease;
          const py = y + Math.sin(ang) * spd * ease;
          const r = 2.8 * (1 - t);
          if (r <= 0.3) return;
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = i === 1 ? colors.emerald : colors.yellow;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }
  }

  /**
   * Manga speed lines across viewport edges (Order switching prev/next)
   */
  speedLines(direction = 'prev', sfxText = 'VÙ!') {
    if (!isSakugaActive()) return;
    const colors = getInkColors();
    const w = this.width || window.innerWidth;
    const h = this.height || window.innerHeight;
    const dir = direction === 'next' ? -1 : 1;

    for (let i = 0; i < 10; i++) {
      const ly = h * 0.16 + (i / 9) * h * 0.68 + (Math.random() - 0.5) * 24;
      const len = 90 + Math.random() * 140;
      const startX = dir > 0 ? -len : w + len;
      const travel = w * 0.55 + Math.random() * w * 0.35;
      this._add({
        age: 0,
        life: 0.22 + Math.random() * 0.08,
        draw(ctx, t) {
          const curX = startX + dir * travel * t;
          ctx.save();
          ctx.globalAlpha = (1 - t) * 0.65;
          ctx.strokeStyle = colors.outline;
          ctx.lineWidth = 2.5 * (1 - t) + 0.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(curX, ly);
          ctx.lineTo(curX - dir * len, ly);
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    if (sfxText) {
      this.mangaSfx(w * 0.5, h * 0.24, sfxText, {
        fill: colors.yellow,
        fontSize: 22,
        life: 0.42,
        driftY: -18,
      });
    }
  }
}

export const sakugaVfx = new SakugaVFXEngine();

