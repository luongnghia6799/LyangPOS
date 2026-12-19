/**
 * Curated Full-App Color Palettes for LyangPOS.
 * Each palette defines harmonious Light & Dark tokens across background, surfaces,
 * primary/hover, secondary/earth, accent, borders, gradients, and charts.
 */

export const APP_PALETTES = [
    {
        id: 'default',
        name: 'Nông Nghiệp',
        desc: 'Kem thảo mộc & Xanh rừng',
        preview: ['#faf8f3', '#2d5016', '#c26b2d'],
        light: {
            bg: '#faf8f3',
            surface2: '#f4efe6',
            primary: '#2d5016',
            primaryHover: '#1e3a0f',
            primaryRgb: '45, 80, 22',
            secondary: '#8b6f47',
            accent: '#c26b2d',
            gold: '#d4a574',
            leaf: '#4a7c59',
            earth: '#6b4423',
            textMain: '#2d5016',
            textMuted: '#8b6f47',
            border: 'rgba(139, 111, 71, 0.22)',
            borderSubtle: 'rgba(139, 111, 71, 0.12)',
            borderStrong: 'rgba(45, 80, 22, 0.35)',
            topNavGradient: 'linear-gradient(170deg, #1a3c0f 0%, #2d5016 45%, #3a6320 100%)',
            buttonGradient: 'linear-gradient(135deg, #2d5016 0%, #4a7c59 100%)',
            mainGradient: 'linear-gradient(135deg, #faf8f3 0%, #f4efe6 50%, #ede5d8 100%)',
        },
        dark: {
            primary: '#4ade80',
            primaryHover: '#22c55e',
            primaryRgb: '74, 222, 128',
            secondary: '#b89f7d',
            accent: '#e6985e',
            gold: '#e2b783',
            leaf: '#34d399',
            textMain: '#86efac',
            textMuted: '#d4a574',
            border: 'rgba(212, 165, 116, 0.20)',
            borderStrong: 'rgba(74, 222, 128, 0.35)',
            topNavGradient: 'linear-gradient(180deg, #050a05 0%, #0d1a0d 100%)',
            buttonGradient: 'linear-gradient(135deg, #16a34a 0%, #22c55e 100%)',
        },
    },
    {
        id: 'matcha',
        name: 'Matcha Sữa',
        desc: 'Cốm dịu & Trà xanh Nhật',
        preview: ['#f2f7ee', '#3b6e38', '#c49147'],
        light: {
            bg: '#f2f7ee',
            surface2: '#e5efe0',
            primary: '#3b6e38',
            primaryHover: '#2a5228',
            primaryRgb: '59, 110, 56',
            secondary: '#627d5e',
            accent: '#c49147',
            gold: '#d4ab6a',
            leaf: '#5a9455',
            earth: '#566b51',
            textMain: '#234221',
            textMuted: '#627d5e',
            border: 'rgba(59, 110, 56, 0.20)',
            borderSubtle: 'rgba(59, 110, 56, 0.11)',
            borderStrong: 'rgba(59, 110, 56, 0.34)',
            topNavGradient: 'linear-gradient(170deg, #244722 0%, #3b6e38 50%, #4e874a 100%)',
            buttonGradient: 'linear-gradient(135deg, #3b6e38 0%, #5a9455 100%)',
            mainGradient: 'linear-gradient(135deg, #f2f7ee 0%, #e7f1e2 55%, #dcead6 100%)',
        },
        dark: {
            primary: '#74d672',
            primaryHover: '#52c250',
            primaryRgb: '116, 214, 114',
            secondary: '#9ab896',
            accent: '#e0b36c',
            gold: '#e6c185',
            leaf: '#68c97a',
            textMain: '#a7eba5',
            textMuted: '#9ab896',
            border: 'rgba(116, 214, 114, 0.20)',
            borderStrong: 'rgba(116, 214, 114, 0.36)',
            topNavGradient: 'linear-gradient(180deg, #070d07 0%, #101e10 100%)',
            buttonGradient: 'linear-gradient(135deg, #3b6e38 0%, #5a9455 100%)',
        },
    },
    {
        id: 'ocean',
        name: 'Đại Dương',
        desc: 'Sương xanh & Navy sâu',
        preview: ['#f2f7fc', '#124e82', '#d97742'],
        light: {
            bg: '#f2f7fc',
            surface2: '#e4eef8',
            primary: '#124e82',
            primaryHover: '#0c3961',
            primaryRgb: '18, 78, 130',
            secondary: '#52708c',
            accent: '#d97742',
            gold: '#d89b5a',
            leaf: '#1f7a8c',
            earth: '#345473',
            textMain: '#0f3659',
            textMuted: '#52708c',
            border: 'rgba(18, 78, 130, 0.18)',
            borderSubtle: 'rgba(18, 78, 130, 0.10)',
            borderStrong: 'rgba(18, 78, 130, 0.34)',
            topNavGradient: 'linear-gradient(170deg, #0b3457 0%, #124e82 50%, #1c67a6 100%)',
            buttonGradient: 'linear-gradient(135deg, #124e82 0%, #1f7a8c 100%)',
            mainGradient: 'linear-gradient(135deg, #f2f7fc 0%, #e7f0f9 55%, #dce8f5 100%)',
        },
        dark: {
            primary: '#38bdf8',
            primaryHover: '#0ea5e9',
            primaryRgb: '56, 189, 248',
            secondary: '#8fb1cc',
            accent: '#fb923c',
            gold: '#f0b36a',
            leaf: '#2dd4bf',
            textMain: '#bae6fd',
            textMuted: '#8fb1cc',
            border: 'rgba(56, 189, 248, 0.20)',
            borderStrong: 'rgba(56, 189, 248, 0.38)',
            topNavGradient: 'linear-gradient(180deg, #050b12 0%, #0b1826 100%)',
            buttonGradient: 'linear-gradient(135deg, #0284c7 0%, #0ea5e9 100%)',
        },
    },
    {
        id: 'espresso',
        name: 'Cà Phê Sữa',
        desc: 'Kem latte & Nâu rang',
        preview: ['#f8f3ec', '#5c3a21', '#c98842'],
        light: {
            bg: '#f8f3ec',
            surface2: '#efe5d8',
            primary: '#5c3a21',
            primaryHover: '#422815',
            primaryRgb: '92, 58, 33',
            secondary: '#8c6d53',
            accent: '#c98842',
            gold: '#d6a15c',
            leaf: '#7c5d3b',
            earth: '#4a2e1a',
            textMain: '#3d2514',
            textMuted: '#8c6d53',
            border: 'rgba(92, 58, 33, 0.20)',
            borderSubtle: 'rgba(92, 58, 33, 0.11)',
            borderStrong: 'rgba(92, 58, 33, 0.35)',
            topNavGradient: 'linear-gradient(170deg, #3b2413 0%, #5c3a21 50%, #754c2e 100%)',
            buttonGradient: 'linear-gradient(135deg, #5c3a21 0%, #8c5c38 100%)',
            mainGradient: 'linear-gradient(135deg, #f8f3ec 0%, #f0e7db 55%, #e7dac9 100%)',
        },
        dark: {
            primary: '#e0a96d',
            primaryHover: '#cf9352',
            primaryRgb: '224, 169, 109',
            secondary: '#bca48c',
            accent: '#f0b878',
            gold: '#e8c089',
            leaf: '#c79a6b',
            textMain: '#f5dfc4',
            textMuted: '#bca48c',
            border: 'rgba(224, 169, 109, 0.22)',
            borderStrong: 'rgba(224, 169, 109, 0.38)',
            topNavGradient: 'linear-gradient(180deg, #0d0906 0%, #1c130c 100%)',
            buttonGradient: 'linear-gradient(135deg, #9c6633 0%, #c98842 100%)',
        },
    },
    {
        id: 'terracotta',
        name: 'Đất Nung',
        desc: 'Cát ấm & Cam gốm',
        preview: ['#fbf4ee', '#a64628', '#d49a45'],
        light: {
            bg: '#fbf4ee',
            surface2: '#f3e6db',
            primary: '#a64628',
            primaryHover: '#82341c',
            primaryRgb: '166, 70, 40',
            secondary: '#8f6252',
            accent: '#d49a45',
            gold: '#dbab5e',
            leaf: '#5c7a56',
            earth: '#733522',
            textMain: '#5c2615',
            textMuted: '#8f6252',
            border: 'rgba(166, 70, 40, 0.18)',
            borderSubtle: 'rgba(166, 70, 40, 0.10)',
            borderStrong: 'rgba(166, 70, 40, 0.34)',
            topNavGradient: 'linear-gradient(170deg, #752d17 0%, #a64628 50%, #bf5a39 100%)',
            buttonGradient: 'linear-gradient(135deg, #a64628 0%, #c96843 100%)',
            mainGradient: 'linear-gradient(135deg, #fbf4ee 0%, #f5e9df 55%, #eddccf 100%)',
        },
        dark: {
            primary: '#f28b66',
            primaryHover: '#e57249',
            primaryRgb: '242, 139, 102',
            secondary: '#c9a294',
            accent: '#eab965',
            gold: '#f0c77c',
            leaf: '#86b87d',
            textMain: '#fcd5c7',
            textMuted: '#c9a294',
            border: 'rgba(242, 139, 102, 0.22)',
            borderStrong: 'rgba(242, 139, 102, 0.38)',
            topNavGradient: 'linear-gradient(180deg, #120806 0%, #24110c 100%)',
            buttonGradient: 'linear-gradient(135deg, #b84d2d 0%, #d96b45 100%)',
        },
    },
    {
        id: 'jade',
        name: 'Ngọc Bảo',
        desc: 'Sứ bạc hà & Xanh ngọc',
        preview: ['#f0f8f6', '#0f6b5b', '#d48c46'],
        light: {
            bg: '#f0f8f6',
            surface2: '#e0f0ec',
            primary: '#0f6b5b',
            primaryHover: '#094f43',
            primaryRgb: '15, 107, 91',
            secondary: '#4d7c73',
            accent: '#d48c46',
            gold: '#dba25e',
            leaf: '#1e8c78',
            earth: '#2a5951',
            textMain: '#0b473d',
            textMuted: '#4d7c73',
            border: 'rgba(15, 107, 91, 0.18)',
            borderSubtle: 'rgba(15, 107, 91, 0.10)',
            borderStrong: 'rgba(15, 107, 91, 0.34)',
            topNavGradient: 'linear-gradient(170deg, #08473c 0%, #0f6b5b 50%, #198572 100%)',
            buttonGradient: 'linear-gradient(135deg, #0f6b5b 0%, #1e8c78 100%)',
            mainGradient: 'linear-gradient(135deg, #f0f8f6 0%, #e4f2ee 55%, #d8ebe6 100%)',
        },
        dark: {
            primary: '#2dd4bf',
            primaryHover: '#14b8a6',
            primaryRgb: '45, 212, 191',
            secondary: '#8bbab0',
            accent: '#f0b36a',
            gold: '#f2c480',
            leaf: '#5eead4',
            textMain: '#99f6e4',
            textMuted: '#8bbab0',
            border: 'rgba(45, 212, 191, 0.20)',
            borderStrong: 'rgba(45, 212, 191, 0.38)',
            topNavGradient: 'linear-gradient(180deg, #050f0d 0%, #0b211d 100%)',
            buttonGradient: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)',
        },
    },
    {
        id: 'lavender',
        name: 'Oải Hương',
        desc: 'Tím sương & Tím trầm',
        preview: ['#f6f3fb', '#5b3e96', '#c86b85'],
        light: {
            bg: '#f6f3fb',
            surface2: '#ebe5f6',
            primary: '#5b3e96',
            primaryHover: '#442b75',
            primaryRgb: '91, 62, 150',
            secondary: '#7a6899',
            accent: '#c86b85',
            gold: '#d49a6a',
            leaf: '#7858b5',
            earth: '#4b3675',
            textMain: '#382461',
            textMuted: '#7a6899',
            border: 'rgba(91, 62, 150, 0.18)',
            borderSubtle: 'rgba(91, 62, 150, 0.10)',
            borderStrong: 'rgba(91, 62, 150, 0.34)',
            topNavGradient: 'linear-gradient(170deg, #3b2466 0%, #5b3e96 50%, #7353b3 100%)',
            buttonGradient: 'linear-gradient(135deg, #5b3e96 0%, #7c5cc2 100%)',
            mainGradient: 'linear-gradient(135deg, #f6f3fb 0%, #eee8f8 55%, #e5ddf4 100%)',
        },
        dark: {
            primary: '#a78bfa',
            primaryHover: '#8b5cf6',
            primaryRgb: '167, 139, 250',
            secondary: '#b4a4d1',
            accent: '#f08ca8',
            gold: '#e6b88a',
            leaf: '#c4b5fd',
            textMain: '#ddd6fe',
            textMuted: '#b4a4d1',
            border: 'rgba(167, 139, 250, 0.22)',
            borderStrong: 'rgba(167, 139, 250, 0.38)',
            topNavGradient: 'linear-gradient(180deg, #0b0814 0%, #171129 100%)',
            buttonGradient: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)',
        },
    },
    {
        id: 'sakura',
        name: 'Hồng Đào',
        desc: 'Phấn kem & Hoa hồng trầm',
        preview: ['#fdf4f6', '#a63a5b', '#c98952'],
        light: {
            bg: '#fdf4f6',
            surface2: '#f7e6ea',
            primary: '#a63a5b',
            primaryHover: '#852945',
            primaryRgb: '166, 58, 91',
            secondary: '#946372',
            accent: '#c98952',
            gold: '#d9a46c',
            leaf: '#bf5676',
            earth: '#753046',
            textMain: '#632136',
            textMuted: '#946372',
            border: 'rgba(166, 58, 91, 0.18)',
            borderSubtle: 'rgba(166, 58, 91, 0.10)',
            borderStrong: 'rgba(166, 58, 91, 0.34)',
            topNavGradient: 'linear-gradient(170deg, #75233d 0%, #a63a5b 50%, #bf4e70 100%)',
            buttonGradient: 'linear-gradient(135deg, #a63a5b 0%, #c9597b 100%)',
            mainGradient: 'linear-gradient(135deg, #fdf4f6 0%, #f8e9ed 55%, #f2dde3 100%)',
        },
        dark: {
            primary: '#fb7185',
            primaryHover: '#f43f5e',
            primaryRgb: '251, 113, 133',
            secondary: '#cf9ead',
            accent: '#f0b37e',
            gold: '#f0c28e',
            leaf: '#fda4af',
            textMain: '#fecdd3',
            textMuted: '#cf9ead',
            border: 'rgba(251, 113, 133, 0.22)',
            borderStrong: 'rgba(251, 113, 133, 0.38)',
            topNavGradient: 'linear-gradient(180deg, #14070b 0%, #260f17 100%)',
            buttonGradient: 'linear-gradient(135deg, #be123c 0%, #e11d48 100%)',
        },
    },
    {
        id: 'crimson',
        name: 'Đỏ Son',
        desc: 'Giấy dó ấm & Đỏ cổ điển',
        preview: ['#f8f1ec', '#9e2121', '#c9923b'],
        light: {
            bg: '#f8f1ec',
            surface2: '#efe3da',
            primary: '#9e2121',
            primaryHover: '#7d1616',
            primaryRgb: '158, 33, 33',
            secondary: '#825656',
            accent: '#c9923b',
            gold: '#d6a54f',
            leaf: '#b83b3b',
            earth: '#6e1c1c',
            textMain: '#591616',
            textMuted: '#825656',
            border: 'rgba(158, 33, 33, 0.18)',
            borderSubtle: 'rgba(158, 33, 33, 0.10)',
            borderStrong: 'rgba(158, 33, 33, 0.34)',
            topNavGradient: 'linear-gradient(170deg, #6e1212 0%, #9e2121 50%, #ba3232 100%)',
            buttonGradient: 'linear-gradient(135deg, #9e2121 0%, #c43b3b 100%)',
            mainGradient: 'linear-gradient(135deg, #f8f1ec 0%, #f1e6dd 55%, #e8d9cd 100%)',
        },
        dark: {
            primary: '#f87171',
            primaryHover: '#ef4444',
            primaryRgb: '248, 113, 113',
            secondary: '#c49898',
            accent: '#eab965',
            gold: '#f0c77c',
            leaf: '#fca5a5',
            textMain: '#fecaca',
            textMuted: '#c49898',
            border: 'rgba(248, 113, 113, 0.22)',
            borderStrong: 'rgba(248, 113, 113, 0.38)',
            topNavGradient: 'linear-gradient(180deg, #140606 0%, #260d0d 100%)',
            buttonGradient: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)',
        },
    },
    {
        id: 'minimal',
        name: 'Tối Giản',
        desc: 'Sương xám & Than chì',
        preview: ['#f4f5f7', '#1f2937', '#4f6f8f'],
        light: {
            bg: '#f4f5f7',
            surface2: '#e8eaef',
            primary: '#1f2937',
            primaryHover: '#111827',
            primaryRgb: '31, 41, 55',
            secondary: '#64748b',
            accent: '#4f6f8f',
            gold: '#8c7a6b',
            leaf: '#374151',
            earth: '#475569',
            textMain: '#111827',
            textMuted: '#64748b',
            border: 'rgba(31, 41, 55, 0.16)',
            borderSubtle: 'rgba(31, 41, 55, 0.09)',
            borderStrong: 'rgba(31, 41, 55, 0.30)',
            topNavGradient: 'linear-gradient(170deg, #0f172a 0%, #1f2937 50%, #334155 100%)',
            buttonGradient: 'linear-gradient(135deg, #1f2937 0%, #374151 100%)',
            mainGradient: 'linear-gradient(135deg, #f4f5f7 0%, #eceef2 55%, #e3e6ec 100%)',
        },
        dark: {
            primary: '#e2e8f0',
            primaryHover: '#cbd5e1',
            primaryRgb: '226, 232, 240',
            secondary: '#94a3b8',
            accent: '#7aa2c7',
            gold: '#cbd5e1',
            leaf: '#94a3b8',
            textMain: '#f1f5f9',
            textMuted: '#94a3b8',
            border: 'rgba(226, 232, 240, 0.18)',
            borderStrong: 'rgba(226, 232, 240, 0.32)',
            topNavGradient: 'linear-gradient(180deg, #090b0f 0%, #141923 100%)',
            buttonGradient: 'linear-gradient(135deg, #334155 0%, #475569 100%)',
        },
    },
];

export const getAppPaletteById = (id) => {
    if (!id || id === 'default') return APP_PALETTES[0];
    return APP_PALETTES.find((p) => p.id === id) || APP_PALETTES[0];
};

const PALETTE_CSS_PROPS = [
    '--primary-color',
    '--primary-hover',
    '--primary-rgb',
    '--color-primary',
    '--color-primary-hover',
    '--color-ring',
    '--secondary-color',
    '--accent-color',
    '--chart-gold-color',
    '--leaf-green',
    '--earth-brown',
    '--text-main',
    '--text-muted',
    '--border-color',
    '--border-subtle',
    '--border-strong',
    '--surface-2',
    '--top-nav-gradient',
    '--button-gradient',
    '--bg-color',
    '--color-app-bg',
    '--color-background',
    '--main-gradient',
    '--custom-page-bg',
];

/**
 * Apply a curated Full-App Palette to document.documentElement.
 * If paletteId is 'default' or falsy, removes palette inline overrides so base CSS applies.
 */
export const applyAppPaletteToDom = (paletteId, isDark) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    if (!paletteId || paletteId === 'default') {
        PALETTE_CSS_PROPS.forEach((prop) => root.style.removeProperty(prop));
        root.removeAttribute('data-app-palette');
        return;
    }

    const palette = getAppPaletteById(paletteId);
    root.setAttribute('data-app-palette', palette.id);

    const t = isDark ? palette.dark : palette.light;

    root.style.setProperty('--primary-color', t.primary);
    root.style.setProperty('--primary-hover', t.primaryHover);
    root.style.setProperty('--primary-rgb', t.primaryRgb);
    root.style.setProperty('--color-primary', t.primary);
    root.style.setProperty('--color-primary-hover', t.primaryHover);
    root.style.setProperty('--color-ring', t.primary);
    root.style.setProperty('--secondary-color', t.secondary);
    root.style.setProperty('--accent-color', t.accent);
    root.style.setProperty('--chart-gold-color', t.gold || t.accent);
    root.style.setProperty('--leaf-green', t.leaf || t.primary);
    root.style.setProperty('--text-main', t.textMain);
    root.style.setProperty('--text-muted', t.textMuted);
    root.style.setProperty('--border-color', t.border);
    root.style.setProperty('--border-strong', t.borderStrong);
    root.style.setProperty('--top-nav-gradient', t.topNavGradient);
    root.style.setProperty('--button-gradient', t.buttonGradient);

    if (!isDark) {
        const l = palette.light;
        root.style.setProperty('--earth-brown', l.earth);
        root.style.setProperty('--border-subtle', l.borderSubtle);
        root.style.setProperty('--surface-2', l.surface2);
        root.style.setProperty('--bg-color', l.bg);
        root.style.setProperty('--color-app-bg', l.bg);
        root.style.setProperty('--color-background', l.bg);
        root.style.setProperty('--main-gradient', l.mainGradient);
        root.style.setProperty('--custom-page-bg', l.bg);
    } else {
        root.style.removeProperty('--earth-brown');
        root.style.removeProperty('--border-subtle');
        root.style.removeProperty('--surface-2');
        root.style.setProperty('--bg-color', '#000000');
        root.style.setProperty('--color-app-bg', '#000000');
        root.style.setProperty('--color-background', '#000000');
        root.style.setProperty('--main-gradient', 'linear-gradient(180deg, #000000 0%, #080605 100%)');
        root.style.removeProperty('--custom-page-bg');
    }
};
