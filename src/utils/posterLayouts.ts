import type {
  AspectRatioKey,
  BackgroundCategory,
  BackgroundItem,
  PosterElement,
  PosterLayout,
} from '../types';

export type PosterExportSize = '1080x1080' | '1080x1350' | '1080x1920' | 'A4' | 'A3';

export interface ExportSizeConfig {
  id: PosterExportSize;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  aspectRatio: Exclude<AspectRatioKey, 'any'>;
  pdfFormat: 'a4' | 'a3' | [number, number];
  pdfOrientation: 'portrait' | 'landscape';
}

export const POSTER_EXPORT_SIZES: Record<PosterExportSize, ExportSizeConfig> = {
  '1080x1080': {
    id: '1080x1080',
    label: 'Square (1080 × 1080)',
    shortLabel: '1080×1080',
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    pdfFormat: [1080, 1080],
    pdfOrientation: 'portrait',
  },
  '1080x1350': {
    id: '1080x1350',
    label: 'Portrait 4:5 (1080 × 1350)',
    shortLabel: '1080×1350',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    pdfFormat: [1080, 1350],
    pdfOrientation: 'portrait',
  },
  '1080x1920': {
    id: '1080x1920',
    label: 'Story 9:16 (1080 × 1920)',
    shortLabel: '1080×1920',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    pdfFormat: [1080, 1920],
    pdfOrientation: 'portrait',
  },
  A4: {
    id: 'A4',
    label: 'A4 Print (1240 × 1754)',
    shortLabel: 'A4 Print',
    width: 1240,
    height: 1754,
    aspectRatio: 'A4-portrait',
    pdfFormat: 'a4',
    pdfOrientation: 'portrait',
  },
  A3: {
    id: 'A3',
    label: 'A3 Poster (1754 × 2480)',
    shortLabel: 'A3 Print',
    width: 1754,
    height: 2480,
    aspectRatio: 'A4-portrait',
    pdfFormat: 'a3',
    pdfOrientation: 'portrait',
  },
};

export interface StudioPosterLayout extends PosterLayout {
  backgroundGradient?: string;
  backgroundImageOpacity?: number;
  backgroundBlur?: number;
}

export interface BuiltInLayoutTemplate {
  id: string;
  name: string;
  description: string;
  mode: 'achievement' | 'birthday';
  supportsTeamGrid?: boolean;
  accentPreview: string;
  layout: StudioPosterLayout;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export function createGalleryBackgroundSvg(
  title: string,
  c1: string,
  c2: string,
  accent: string,
  pattern: 'rays' | 'dots' | 'confetti' | 'waves' | 'grid' | 'stars'
): string {
  let decor = '';
  if (pattern === 'rays') {
    decor = `
      <polygon points="0,0 340,0 160,1080 0,1080" fill="${accent}" opacity="0.11"/>
      <polygon points="740,0 1080,0 1080,1080 920,1080" fill="${accent}" opacity="0.11"/>
      <circle cx="540" cy="540" r="430" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.22"/>
      <circle cx="540" cy="540" r="360" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.12"/>
    `;
  } else if (pattern === 'dots') {
    decor = `
      <circle cx="140" cy="150" r="95" fill="${accent}" opacity="0.16"/>
      <circle cx="940" cy="930" r="135" fill="${accent}" opacity="0.16"/>
      <rect x="52" y="52" width="976" height="976" rx="36" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.22"/>
      <rect x="74" y="74" width="932" height="932" rx="28" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.35"/>
    `;
  } else if (pattern === 'confetti') {
    decor = `
      <circle cx="140" cy="160" r="18" fill="${accent}" opacity="0.6"/>
      <circle cx="920" cy="190" r="24" fill="#fde047" opacity="0.6"/>
      <circle cx="200" cy="880" r="22" fill="#f472b6" opacity="0.55"/>
      <circle cx="890" cy="840" r="20" fill="#38bdf8" opacity="0.6"/>
      <circle cx="540" cy="110" r="12" fill="#ffffff" opacity="0.45"/>
      <rect x="120" y="520" width="24" height="24" rx="5" transform="rotate(24 132 532)" fill="#fde047" opacity="0.4"/>
      <rect x="930" y="480" width="26" height="26" rx="6" transform="rotate(-18 943 493)" fill="#ffffff" opacity="0.35"/>
      <rect x="64" y="64" width="952" height="952" rx="40" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.24"/>
    `;
  } else if (pattern === 'waves') {
    decor = `
      <path d="M0 780 Q 270 690 540 780 T 1080 780 L 1080 1080 L 0 1080 Z" fill="${accent}" opacity="0.16"/>
      <path d="M0 880 Q 270 790 540 880 T 1080 880 L 1080 1080 L 0 1080 Z" fill="#ffffff" opacity="0.11"/>
      <circle cx="880" cy="180" r="140" fill="#ffffff" opacity="0.06"/>
    `;
  } else if (pattern === 'grid') {
    decor = `
      <g stroke="#ffffff" stroke-width="1" opacity="0.08">
        <line x1="0" y1="180" x2="1080" y2="180"/><line x1="0" y1="360" x2="1080" y2="360"/>
        <line x1="0" y1="540" x2="1080" y2="540"/><line x1="0" y1="720" x2="1080" y2="720"/>
        <line x1="0" y1="900" x2="1080" y2="900"/>
        <line x1="180" y1="0" x2="180" y2="1080"/><line x1="360" y1="0" x2="360" y2="1080"/>
        <line x1="540" y1="0" x2="540" y2="1080"/><line x1="720" y1="0" x2="720" y2="1080"/>
        <line x1="900" y1="0" x2="900" y2="1080"/>
      </g>
      <rect x="48" y="48" width="984" height="984" rx="28" fill="none" stroke="${accent}" stroke-width="3" opacity="0.35"/>
    `;
  } else {
    decor = `
      <circle cx="150" cy="200" r="6" fill="#ffffff" opacity="0.55"/>
      <circle cx="290" cy="120" r="4" fill="${accent}" opacity="0.7"/>
      <circle cx="820" cy="150" r="7" fill="#ffffff" opacity="0.5"/>
      <circle cx="930" cy="260" r="5" fill="${accent}" opacity="0.65"/>
      <circle cx="140" cy="820" r="5" fill="${accent}" opacity="0.65"/>
      <circle cx="910" cy="860" r="6" fill="#ffffff" opacity="0.5"/>
      <rect x="60" y="60" width="960" height="960" rx="34" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.3"/>
    `;
  }

  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#bgGrad)"/>
      ${decor}
      <title>${title}</title>
    </svg>
  `);
}

export const BUILT_IN_BACKGROUNDS: BackgroundItem[] = [
  // Sports
  {
    id: 'bg-sports-arena',
    name: 'Championship Arena',
    category: 'Sports',
    tags: ['sports', 'gold', 'victory'],
    dataUrl: createGalleryBackgroundSvg('Championship Arena', '#7c2d12', '#ea580c', '#fde047', 'rays'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-sports-emerald',
    name: 'Athletic Emerald',
    category: 'Sports',
    tags: ['sports', 'track', 'emerald'],
    dataUrl: createGalleryBackgroundSvg('Athletic Emerald', '#064e3b', '#059669', '#a7f3d0', 'waves'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-sports-crimson',
    name: 'Varsity Crimson',
    category: 'Sports',
    tags: ['sports', 'team', 'bold'],
    dataUrl: createGalleryBackgroundSvg('Varsity Crimson', '#450a0a', '#b91c1c', '#fbbf24', 'grid'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  // Academics
  {
    id: 'bg-academics-navy',
    name: 'Royal Scholar Navy',
    category: 'Academics',
    tags: ['academics', 'honors', 'navy'],
    dataUrl: createGalleryBackgroundSvg('Royal Scholar Navy', '#0f172a', '#1e3a8a', '#fbbf24', 'dots'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-academics-slate',
    name: 'Classic Slate Gold',
    category: 'Academics',
    tags: ['academics', 'formal', 'certificate'],
    dataUrl: createGalleryBackgroundSvg('Classic Slate Gold', '#1e293b', '#334155', '#f59e0b', 'rays'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-academics-ivory',
    name: 'Merit Parchment',
    category: 'Academics',
    tags: ['academics', 'light', 'diploma'],
    dataUrl: createGalleryBackgroundSvg('Merit Parchment', '#fffbeb', '#fef3c7', '#b45309', 'dots'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  // Birthday
  {
    id: 'bg-birthday-royal-blue',
    name: 'Nava Bharath Royal Birthday',
    category: 'Birthday',
    tags: ['birthday', 'blue', 'balloons', 'cake'],
    dataUrl: 'backgrounds/birthday-royal-blue.jpg',
    aspectRatio: '1:1',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-birthday-festive',
    name: 'Festive Celebration',
    category: 'Birthday',
    tags: ['birthday', 'confetti', 'violet'],
    dataUrl: createGalleryBackgroundSvg('Festive Celebration', '#6d28d9', '#db2777', '#fde047', 'confetti'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-birthday-sunny',
    name: 'Sunny Wishes',
    category: 'Birthday',
    tags: ['birthday', 'sky', 'bright'],
    dataUrl: createGalleryBackgroundSvg('Sunny Wishes', '#0284c7', '#4f46e5', '#fde68a', 'confetti'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-birthday-rose',
    name: 'Starlight Rose',
    category: 'Birthday',
    tags: ['birthday', 'stars', 'warm'],
    dataUrl: createGalleryBackgroundSvg('Starlight Rose', '#831843', '#e11d48', '#fde047', 'stars'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  // General
  {
    id: 'bg-general-indigo',
    name: 'Modern Indigo Wave',
    category: 'General',
    tags: ['general', 'modern', 'indigo'],
    dataUrl: createGalleryBackgroundSvg('Modern Indigo Wave', '#312e81', '#4338ca', '#818cf8', 'waves'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-general-teal',
    name: 'Clean Teal Frame',
    category: 'General',
    tags: ['general', 'teal', 'clean'],
    dataUrl: createGalleryBackgroundSvg('Clean Teal Frame', '#134e4a', '#0f766e', '#5eead4', 'dots'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bg-general-midnight',
    name: 'Midnight Grid',
    category: 'General',
    tags: ['general', 'dark', 'minimal'],
    dataUrl: createGalleryBackgroundSvg('Midnight Grid', '#090d16', '#1e293b', '#38bdf8', 'grid'),
    aspectRatio: 'any',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const FOLDER_TO_CATEGORY: Record<string, BackgroundCategory> = {
  sports: 'Sports',
  academics: 'Academics',
  birthday: 'Birthday',
  general: 'General',
};

const customAssetBackgrounds = import.meta.glob<string>(
  '../assets/backgrounds/*/*.{png,jpg,jpeg,webp,svg,PNG,JPG,JPEG,WEBP,SVG}',
  { eager: true, import: 'default' }
);

for (const [assetPath, dataUrl] of Object.entries(customAssetBackgrounds)) {
  const match = assetPath.match(/backgrounds\/([^/]+)\/([^/]+)$/);
  if (!match) continue;
  const folder = match[1].toLowerCase();
  const fileName = match[2];
  const category = FOLDER_TO_CATEGORY[folder] ?? 'General';
  const baseName = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  BUILT_IN_BACKGROUNDS.push({
    id: `bg-folder-${folder}-${fileName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: baseName,
    category,
    tags: [folder, 'custom'],
    dataUrl,
    aspectRatio: '1:1',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  });
}

export const BACKGROUND_CATEGORIES: BackgroundCategory[] = [
  'Sports',
  'Academics',
  'Birthday',
  'General',
];

export const ACHIEVEMENT_LAYOUTS: BuiltInLayoutTemplate[] = [
  {
    id: 'ach-classic-crest',
    name: 'Classic Crest Spotlight',
    description: 'Centered school crest, circular photo or team grid, and bold achievement title.',
    mode: 'achievement',
    supportsTeamGrid: true,
    accentPreview: '#1e3a8a',
    layout: {
      width: 1080,
      height: 1080,
      unit: 'px',
      aspectRatio: '1:1',
      backgroundColor: '#1e3a8a',
      backgroundImageUrl:
        BUILT_IN_BACKGROUNDS.find((b) => b.name.toLowerCase().includes('chessboard'))?.dataUrl ??
        BUILT_IN_BACKGROUNDS.find((b) => b.category === 'Sports')?.dataUrl ??
        BUILT_IN_BACKGROUNDS[3].dataUrl,
      backgroundOverlayColor: '#000000',
      backgroundOverlayOpacity: 0,
      backgroundImageOpacity: 1,
      backgroundBlur: 0,
      elements: [
        {
          id: 'el-crest',
          type: 'crest',
          label: 'School Logo',
          x: 240,
          y: 26,
          width: 600,
          height: 145,
          rotation: 0,
          opacity: 1,
          zIndex: 2,
          locked: false,
          visible: true,
          objectFit: 'contain',
          dataKey: 'schoolCrest',
        },
        {
          id: 'el-badge',
          type: 'text',
          label: 'Congratulations',
          x: 160,
          y: 168,
          width: 760,
          height: 92,
          rotation: 0,
          opacity: 1,
          zIndex: 4,
          locked: false,
          visible: true,
          text: 'Congratulations',
          fontSize: 78,
          fontFamily: '"Dancing Script", "Brush Script MT", cursive',
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
        },
        {
          id: 'el-photo',
          type: 'photo',
          label: 'Student / Team Photo',
          x: 245,
          y: 268,
          width: 360,
          height: 425,
          rotation: 0,
          opacity: 1,
          zIndex: 5,
          locked: false,
          visible: true,
          objectFit: 'cover',
          borderColor: '#f59e0b',
          borderWidth: 4,
          borderRadius: 24,
          shadow: true,
          dataKey: 'studentPhoto',
        },
        {
          id: 'el-student-name',
          type: 'text',
          label: 'Student / Team Names',
          x: 130,
          y: 718,
          width: 620,
          height: 68,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{studentNames}}',
          fontSize: 38,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#0f172a',
          backgroundColor: '#fde68a',
          borderRadius: 34,
          shadow: true,
          dataKey: 'studentNames',
        },
        {
          id: 'el-title',
          type: 'text',
          label: 'Achievement / Medal',
          x: 130,
          y: 798,
          width: 620,
          height: 74,
          rotation: 0,
          opacity: 1,
          zIndex: 7,
          locked: false,
          visible: true,
          text: '{{achievementTitle}}',
          fontSize: 40,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#ffffff',
          backgroundColor: 'rgba(15, 23, 42, 0.85)',
          borderColor: '#ffffff',
          borderWidth: 2,
          borderRadius: 38,
          shadow: true,
          dataKey: 'achievementTitle',
        },
        {
          id: 'el-student-class',
          type: 'text',
          label: 'Class',
          x: 130,
          y: 878,
          width: 620,
          height: 36,
          rotation: 0,
          opacity: 0.95,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{studentClass}}',
          fontSize: 22,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          dataKey: 'studentClass',
        },
        {
          id: 'el-event-name',
          type: 'text',
          label: 'Event Name',
          x: 0,
          y: 922,
          width: 1080,
          height: 68,
          rotation: 0,
          opacity: 1,
          zIndex: 7,
          locked: false,
          visible: true,
          text: '{{eventName}}',
          fontSize: 30,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#0f172a',
          backgroundColor: '#fde68a',
          borderRadius: 0,
          dataKey: 'eventName',
        },
      ],
    },
  },
  {
    id: 'ach-team-champions',
    name: 'Team & Group Champions',
    description: 'Wide multi-photo grid or group photo showcase with combined student names list.',
    mode: 'achievement',
    supportsTeamGrid: true,
    accentPreview: '#ea580c',
    layout: {
      width: 1080,
      height: 1080,
      unit: 'px',
      aspectRatio: '1:1',
      backgroundColor: '#7c2d12',
      backgroundImageUrl: BUILT_IN_BACKGROUNDS[0].dataUrl,
      backgroundOverlayColor: '#0f172a',
      backgroundOverlayOpacity: 0.15,
      backgroundImageOpacity: 1,
      backgroundBlur: 0,
      elements: [
        {
          id: 'el-crest',
          type: 'crest',
          label: 'School Crest',
          x: 64,
          y: 50,
          width: 180,
          height: 108,
          rotation: 0,
          opacity: 1,
          zIndex: 2,
          locked: false,
          visible: true,
          objectFit: 'contain',
          dataKey: 'schoolCrest',
        },
        {
          id: 'el-school-name',
          type: 'text',
          label: 'School Name',
          x: 264,
          y: 56,
          width: 746,
          height: 48,
          rotation: 0,
          opacity: 1,
          zIndex: 3,
          locked: false,
          visible: true,
          text: '{{schoolName}}',
          fontSize: 32,
          fontFamily: 'Georgia, serif',
          fontWeight: 'bold',
          textAlign: 'left',
          color: '#fde047',
          dataKey: 'schoolName',
        },
        {
          id: 'el-event-badge',
          type: 'badge',
          label: 'Position & Level',
          x: 264,
          y: 112,
          width: 480,
          height: 44,
          rotation: 0,
          opacity: 1,
          zIndex: 4,
          locked: false,
          visible: true,
          text: '{{eventPosition}} • {{eventLevel}} Level',
          fontSize: 20,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#0f172a',
          backgroundColor: '#fde047',
          borderRadius: 22,
          dataKey: 'eventMeta',
        },
        {
          id: 'el-title',
          type: 'text',
          label: 'Achievement Headline',
          x: 64,
          y: 194,
          width: 952,
          height: 86,
          rotation: 0,
          opacity: 1,
          zIndex: 5,
          locked: false,
          visible: true,
          text: '{{achievementTitle}}',
          fontSize: 40,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#ffffff',
          dataKey: 'achievementTitle',
        },
        {
          id: 'el-team-photo',
          type: 'photo',
          label: 'Team / Event Photo Grid',
          x: 84,
          y: 296,
          width: 912,
          height: 420,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          objectFit: 'cover',
          borderColor: '#fde047',
          borderWidth: 5,
          borderRadius: 24,
          shadow: true,
          dataKey: 'teamPhotos',
        },
        {
          id: 'el-team-names',
          type: 'text',
          label: 'Combined Student Names',
          x: 84,
          y: 736,
          width: 912,
          height: 92,
          rotation: 0,
          opacity: 1,
          zIndex: 7,
          locked: false,
          visible: true,
          text: '{{studentNames}}',
          fontSize: 32,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#fef3c7',
          dataKey: 'studentNames',
        },
        {
          id: 'el-event-name',
          type: 'text',
          label: 'Event & Date',
          x: 84,
          y: 836,
          width: 912,
          height: 54,
          rotation: 0,
          opacity: 0.92,
          zIndex: 7,
          locked: false,
          visible: true,
          text: '{{eventName}} • {{eventDate}}',
          fontSize: 22,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'medium',
          textAlign: 'center',
          color: '#e2e8f0',
          dataKey: 'eventName',
        },
      ],
    },
  },
  {
    id: 'ach-honor-roll',
    name: 'Academic Honor Frame',
    description: 'Formal certificate-inspired light frame for academic toppers and distinctions.',
    mode: 'achievement',
    supportsTeamGrid: true,
    accentPreview: '#b45309',
    layout: {
      width: 1080,
      height: 1080,
      unit: 'px',
      aspectRatio: '1:1',
      backgroundColor: '#fffbeb',
      backgroundImageUrl: BUILT_IN_BACKGROUNDS[5].dataUrl,
      backgroundOverlayColor: '#ffffff',
      backgroundOverlayOpacity: 0,
      backgroundImageOpacity: 1,
      backgroundBlur: 0,
      elements: [
        {
          id: 'el-crest',
          type: 'crest',
          label: 'School Crest',
          x: 340,
          y: 58,
          width: 400,
          height: 130,
          rotation: 0,
          opacity: 1,
          zIndex: 2,
          locked: false,
          visible: true,
          objectFit: 'contain',
          dataKey: 'schoolCrest',
        },
        {
          id: 'el-school-name',
          type: 'text',
          label: 'School Name',
          x: 90,
          y: 204,
          width: 900,
          height: 52,
          rotation: 0,
          opacity: 1,
          zIndex: 3,
          locked: false,
          visible: true,
          text: '{{schoolName}}',
          fontSize: 34,
          fontFamily: 'Georgia, serif',
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#1e293b',
          dataKey: 'schoolName',
        },
        {
          id: 'el-badge',
          type: 'badge',
          label: 'Honor Banner',
          x: 290,
          y: 266,
          width: 500,
          height: 46,
          rotation: 0,
          opacity: 1,
          zIndex: 4,
          locked: false,
          visible: true,
          text: 'ROLL OF HONOUR • {{categoryName}}',
          fontSize: 20,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#ffffff',
          backgroundColor: '#b45309',
          borderRadius: 8,
        },
        {
          id: 'el-photo',
          type: 'photo',
          label: 'Student Photo',
          x: 110,
          y: 356,
          width: 340,
          height: 380,
          rotation: 0,
          opacity: 1,
          zIndex: 5,
          locked: false,
          visible: true,
          objectFit: 'cover',
          borderColor: '#b45309',
          borderWidth: 5,
          borderRadius: 18,
          shadow: true,
          dataKey: 'studentPhoto',
        },
        {
          id: 'el-student-name',
          type: 'text',
          label: 'Student Name(s)',
          x: 486,
          y: 374,
          width: 500,
          height: 96,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{studentNames}}',
          fontSize: 42,
          fontFamily: 'Georgia, serif',
          fontWeight: 'bold',
          textAlign: 'left',
          color: '#0f172a',
          dataKey: 'studentNames',
        },
        {
          id: 'el-title',
          type: 'text',
          label: 'Achievement Title',
          x: 486,
          y: 482,
          width: 500,
          height: 110,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{achievementTitle}}',
          fontSize: 30,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'bold',
          textAlign: 'left',
          color: '#92400e',
          dataKey: 'achievementTitle',
        },
        {
          id: 'el-desc',
          type: 'text',
          label: 'Event Details',
          x: 486,
          y: 604,
          width: 500,
          height: 130,
          rotation: 0,
          opacity: 0.9,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{eventPosition}} • {{eventLevel}} Level\n{{eventName}}\n{{eventDate}}',
          fontSize: 22,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'medium',
          textAlign: 'left',
          color: '#475569',
          dataKey: 'achievementDescription',
        },
      ],
    },
  },
];

export const BIRTHDAY_LAYOUTS: BuiltInLayoutTemplate[] = [
  {
    id: 'layout-bday-official',
    name: 'Nava Bharath Official Birthday',
    description: 'Official sky-blue festive frame with wide school banner, portrait, script heading & date.',
    mode: 'birthday',
    accentPreview: '#1e3a8a',
    layout: {
      width: 1080,
      height: 1080,
      unit: 'px',
      aspectRatio: '1:1',
      backgroundColor: '#e0f2fe',
      backgroundImageUrl:
        BUILT_IN_BACKGROUNDS.find((b) => b.name.toLowerCase() === 'tem 02')?.dataUrl ??
        'backgrounds/birthday-royal-blue.jpg',
      backgroundOverlayColor: '#000000',
      backgroundOverlayOpacity: 0,
      backgroundImageOpacity: 1,
      backgroundBlur: 0,
      elements: [
        {
          id: 'el-crest',
          type: 'crest',
          label: 'School Banner Logo',
          x: 215,
          y: 40,
          width: 650,
          height: 170,
          rotation: 0,
          opacity: 1,
          zIndex: 2,
          locked: false,
          visible: true,
          objectFit: 'contain',
          dataKey: 'schoolCrest',
        },
        {
          id: 'el-photo',
          type: 'photo',
          label: 'Student Photo',
          x: 310,
          y: 245,
          width: 460,
          height: 495,
          rotation: 0,
          opacity: 1,
          zIndex: 3,
          locked: false,
          visible: true,
          objectFit: 'cover',
          borderColor: '#d97706',
          borderWidth: 4,
          borderRadius: 32,
          shadow: true,
          dataKey: 'studentPhoto',
        },
        {
          id: 'el-heading',
          type: 'text',
          label: 'Happy Birthday Heading',
          x: 200,
          y: 765,
          width: 680,
          height: 90,
          rotation: 0,
          opacity: 1,
          zIndex: 4,
          locked: false,
          visible: true,
          text: 'Happy Birthday',
          fontSize: 84,
          fontFamily: '"Brush Script MT", "Segoe Script", Georgia, serif',
          fontStyle: 'italic',
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#1e3a8a',
        },
        {
          id: 'el-birthday-date',
          type: 'text',
          label: 'Birthday Date',
          x: 290,
          y: 860,
          width: 500,
          height: 58,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{birthdayDateDots}}',
          fontSize: 44,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#1e3a8a',
          dataKey: 'birthdayDateDots',
        },
      ],
    },
  },
  {
    id: 'bday-celebration-burst',
    name: 'Festive Celebration Burst',
    description: 'Vibrant square birthday card with circular portrait, school crest, and confetti.',
    mode: 'birthday',
    accentPreview: '#6d28d9',
    layout: {
      width: 1080,
      height: 1080,
      unit: 'px',
      aspectRatio: '1:1',
      backgroundColor: '#6d28d9',
      backgroundImageUrl: BUILT_IN_BACKGROUNDS[6].dataUrl,
      backgroundOverlayColor: '#000000',
      backgroundOverlayOpacity: 0.05,
      backgroundImageOpacity: 1,
      backgroundBlur: 0,
      elements: [
        {
          id: 'el-crest',
          type: 'crest',
          label: 'School Crest',
          x: 340,
          y: 44,
          width: 400,
          height: 130,
          rotation: 0,
          opacity: 1,
          zIndex: 2,
          locked: false,
          visible: true,
          objectFit: 'contain',
          dataKey: 'schoolCrest',
        },
        {
          id: 'el-heading',
          type: 'text',
          label: 'Happy Birthday Heading',
          x: 90,
          y: 186,
          width: 900,
          height: 84,
          rotation: 0,
          opacity: 1,
          zIndex: 3,
          locked: false,
          visible: true,
          text: 'Happy Birthday!',
          fontSize: 64,
          fontFamily: 'Georgia, serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#fde047',
        },
        {
          id: 'el-photo',
          type: 'photo',
          label: 'Student Photo',
          x: 345,
          y: 290,
          width: 390,
          height: 390,
          rotation: 0,
          opacity: 1,
          zIndex: 4,
          locked: false,
          visible: true,
          objectFit: 'cover',
          borderColor: '#ffffff',
          borderWidth: 8,
          borderRadius: 195,
          shadow: true,
          dataKey: 'studentPhoto',
        },
        {
          id: 'el-student-name',
          type: 'text',
          label: 'Student Name',
          x: 80,
          y: 706,
          width: 920,
          height: 76,
          rotation: 0,
          opacity: 1,
          zIndex: 5,
          locked: false,
          visible: true,
          text: '{{studentName}}',
          fontSize: 52,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#ffffff',
          dataKey: 'studentName',
        },
        {
          id: 'el-class-badge',
          type: 'badge',
          label: 'Class & Birthday Info',
          x: 220,
          y: 794,
          width: 640,
          height: 48,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{studentClass}} • {{studentDob}}',
          fontSize: 24,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#4c1d95',
          backgroundColor: '#fde047',
          borderRadius: 24,
          dataKey: 'studentClass',
        },
        {
          id: 'el-wish',
          type: 'text',
          label: 'Birthday Wish',
          x: 110,
          y: 860,
          width: 860,
          height: 60,
          rotation: 0,
          opacity: 0.95,
          zIndex: 6,
          locked: false,
          visible: true,
          text: 'Wishing you a joyful year filled with curiosity, health, and success!',
          fontSize: 22,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'medium',
          textAlign: 'center',
          color: '#fce7f3',
        },
        {
          id: 'el-school-name',
          type: 'text',
          label: 'School Name',
          x: 80,
          y: 954,
          width: 600,
          height: 44,
          rotation: 0,
          opacity: 0.95,
          zIndex: 7,
          locked: false,
          visible: true,
          text: '{{schoolName}}',
          fontSize: 22,
          fontFamily: 'Georgia, serif',
          fontWeight: 'bold',
          textAlign: 'left',
          color: '#ffffff',
          dataKey: 'schoolName',
        },
      ],
    },
  },
  {
    id: 'bday-sunny-wishes',
    name: 'Sunny Sky Greeting',
    description: 'Bright blue-indigo birthday card with rounded portrait frame and school header.',
    mode: 'birthday',
    accentPreview: '#0284c7',
    layout: {
      width: 1080,
      height: 1080,
      unit: 'px',
      aspectRatio: '1:1',
      backgroundColor: '#0284c7',
      backgroundImageUrl: BUILT_IN_BACKGROUNDS[7].dataUrl,
      backgroundOverlayColor: '#000000',
      backgroundOverlayOpacity: 0.08,
      backgroundImageOpacity: 1,
      backgroundBlur: 0,
      elements: [
        {
          id: 'el-crest',
          type: 'crest',
          label: 'School Crest',
          x: 72,
          y: 54,
          width: 180,
          height: 108,
          rotation: 0,
          opacity: 1,
          zIndex: 2,
          locked: false,
          visible: true,
          objectFit: 'contain',
          dataKey: 'schoolCrest',
        },
        {
          id: 'el-school-name',
          type: 'text',
          label: 'School Name',
          x: 272,
          y: 72,
          width: 732,
          height: 46,
          rotation: 0,
          opacity: 1,
          zIndex: 3,
          locked: false,
          visible: true,
          text: '{{schoolName}}',
          fontSize: 30,
          fontFamily: 'Georgia, serif',
          fontWeight: 'bold',
          textAlign: 'left',
          color: '#ffffff',
          dataKey: 'schoolName',
        },
        {
          id: 'el-school-tagline',
          type: 'text',
          label: 'School Tagline',
          x: 272,
          y: 120,
          width: 732,
          height: 32,
          rotation: 0,
          opacity: 0.9,
          zIndex: 3,
          locked: false,
          visible: true,
          text: '{{schoolTagline}}',
          fontSize: 18,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'medium',
          textAlign: 'left',
          color: '#e0f2fe',
          dataKey: 'schoolTagline',
        },
        {
          id: 'el-badge',
          type: 'badge',
          label: 'Birthday Banner',
          x: 265,
          y: 196,
          width: 550,
          height: 54,
          rotation: 0,
          opacity: 1,
          zIndex: 4,
          locked: false,
          visible: true,
          text: 'WARM BIRTHDAY WISHES',
          fontSize: 26,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#1e1b4b',
          backgroundColor: '#fde68a',
          borderRadius: 27,
          shadow: true,
        },
        {
          id: 'el-photo',
          type: 'photo',
          label: 'Student Photo',
          x: 330,
          y: 280,
          width: 420,
          height: 420,
          rotation: 0,
          opacity: 1,
          zIndex: 5,
          locked: false,
          visible: true,
          objectFit: 'cover',
          borderColor: '#fde68a',
          borderWidth: 8,
          borderRadius: 36,
          shadow: true,
          dataKey: 'studentPhoto',
        },
        {
          id: 'el-student-name',
          type: 'text',
          label: 'Student Name',
          x: 90,
          y: 728,
          width: 900,
          height: 76,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{studentName}}',
          fontSize: 50,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#ffffff',
          dataKey: 'studentName',
        },
        {
          id: 'el-class',
          type: 'text',
          label: 'Class & Section',
          x: 120,
          y: 814,
          width: 840,
          height: 46,
          rotation: 0,
          opacity: 1,
          zIndex: 6,
          locked: false,
          visible: true,
          text: '{{studentClass}} • Celebrating {{studentDob}}',
          fontSize: 26,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'semibold',
          textAlign: 'center',
          color: '#fde68a',
          dataKey: 'studentClass',
        },
      ],
    },
  },
  {
    id: 'bday-starlight-card',
    name: 'Starlight Polaroid Card',
    description: 'Modern card-in-card layout with rose-gold starlight backdrop and crisp typography.',
    mode: 'birthday',
    accentPreview: '#e11d48',
    layout: {
      width: 1080,
      height: 1080,
      unit: 'px',
      aspectRatio: '1:1',
      backgroundColor: '#831843',
      backgroundImageUrl: BUILT_IN_BACKGROUNDS[8].dataUrl,
      backgroundOverlayColor: '#000000',
      backgroundOverlayOpacity: 0.1,
      backgroundImageOpacity: 1,
      backgroundBlur: 0,
      elements: [
        {
          id: 'el-card-bg',
          type: 'shape',
          label: 'Polaroid Card Frame',
          x: 130,
          y: 120,
          width: 820,
          height: 840,
          rotation: 0,
          opacity: 0.96,
          zIndex: 1,
          locked: false,
          visible: true,
          backgroundColor: '#ffffff',
          borderColor: '#fde047',
          borderWidth: 4,
          borderRadius: 36,
          shadow: true,
        },
        {
          id: 'el-crest',
          type: 'crest',
          label: 'School Crest',
          x: 168,
          y: 152,
          width: 140,
          height: 96,
          rotation: 0,
          opacity: 1,
          zIndex: 2,
          locked: false,
          visible: true,
          objectFit: 'contain',
          dataKey: 'schoolCrest',
        },
        {
          id: 'el-heading',
          type: 'text',
          label: 'Happy Birthday Title',
          x: 326,
          y: 164,
          width: 580,
          height: 76,
          rotation: 0,
          opacity: 1,
          zIndex: 3,
          locked: false,
          visible: true,
          text: 'Happy Birthday!',
          fontSize: 54,
          fontFamily: 'Georgia, serif',
          fontWeight: 'extrabold',
          textAlign: 'left',
          color: '#be123c',
        },
        {
          id: 'el-photo',
          type: 'photo',
          label: 'Student Photo',
          x: 310,
          y: 274,
          width: 460,
          height: 410,
          rotation: 0,
          opacity: 1,
          zIndex: 4,
          locked: false,
          visible: true,
          objectFit: 'cover',
          borderColor: '#fda4af',
          borderWidth: 4,
          borderRadius: 24,
          dataKey: 'studentPhoto',
        },
        {
          id: 'el-student-name',
          type: 'text',
          label: 'Student Name',
          x: 170,
          y: 706,
          width: 740,
          height: 72,
          rotation: 0,
          opacity: 1,
          zIndex: 5,
          locked: false,
          visible: true,
          text: '{{studentName}}',
          fontSize: 48,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'extrabold',
          textAlign: 'center',
          color: '#0f172a',
          dataKey: 'studentName',
        },
        {
          id: 'el-class',
          type: 'text',
          label: 'Class & School',
          x: 170,
          y: 786,
          width: 740,
          height: 44,
          rotation: 0,
          opacity: 1,
          zIndex: 5,
          locked: false,
          visible: true,
          text: '{{studentClass}} • {{schoolName}}',
          fontSize: 22,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'semibold',
          textAlign: 'center',
          color: '#64748b',
          dataKey: 'studentClass',
        },
      ],
    },
  },
];

export function cloneLayout(layout: StudioPosterLayout): StudioPosterLayout {
  return {
    ...layout,
    elements: layout.elements
      .filter(
        (el: PosterElement) =>
          el.type !== 'signature' &&
          el.dataKey !== 'principalName' &&
          el.dataKey !== 'schoolAddress' &&
          el.dataKey !== 'schoolFooter' &&
          !el.text?.includes('{{schoolAddress}}') &&
          !el.text?.includes('{{schoolFooter}}')
      )
      .map((el: PosterElement) =>
        el.type === 'text' || el.type === 'badge'
          ? {
              ...el,
              textAlign: el.textAlign ?? 'center',
              verticalAlign: el.verticalAlign ?? 'middle',
            }
          : { ...el }
      ),
  };
}

function isAspectLockedElement(el: PosterElement): boolean {
  if (
    el.type === 'photo' ||
    el.type === 'crest' ||
    el.type === 'image' ||
    el.type === 'signature'
  ) {
    return true;
  }
  const minDim = Math.min(el.width, el.height);
  return (
    typeof el.borderRadius === 'number' &&
    minDim > 0 &&
    el.borderRadius >= minDim / 2 - 1
  );
}

/**
 * Pure helper that reflows a StudioPosterLayout to a target export size.
 * Updates `width`, `height`, and `aspectRatio` from POSTER_EXPORT_SIZES[targetSize]
 * and repositions/scales elements by vertical anchor zone (top, center, bottom)
 * without distorting circular or portrait photo frames.
 */
export function reflowLayoutToSize(
  layout: StudioPosterLayout,
  targetSize: PosterExportSize
): StudioPosterLayout {
  const targetCfg =
    POSTER_EXPORT_SIZES[targetSize] ?? POSTER_EXPORT_SIZES['1080x1080'];
  const oldW = layout.width || 1080;
  const oldH = layout.height || 1080;
  const newW = targetCfg.width;
  const newH = targetCfg.height;

  if (oldW === newW && oldH === newH) {
    return {
      ...layout,
      width: newW,
      height: newH,
      aspectRatio: targetCfg.aspectRatio,
      elements: layout.elements.map((el) => ({ ...el })),
    };
  }

  const scaleX = newW / oldW;
  const scaleY = newH / oldH;
  const uniformScale = Math.min(scaleX, scaleY);
  const safePadY = Math.max(0, (newH - oldH * uniformScale) * 0.08);

  const reflowedElements: PosterElement[] = layout.elements.map((el) => {
    const oldCenterX = el.x + el.width / 2;
    const oldCenterY = el.y + el.height / 2;
    const normY = oldCenterY / oldH;
    const isFullFrameShape =
      el.type === 'shape' && el.width / oldW >= 0.7 && el.height / oldH >= 0.7;
    const aspectLocked = !isFullFrameShape && isAspectLockedElement(el);

    let newWidth: number;
    let newHeight: number;
    if (isFullFrameShape) {
      newWidth = Math.max(16, Math.round(el.width * scaleX));
      newHeight = Math.max(16, Math.round(el.height * scaleY));
    } else if (aspectLocked) {
      newWidth = Math.max(16, Math.round(el.width * uniformScale));
      newHeight = Math.max(16, Math.round(el.height * uniformScale));
    } else {
      newWidth = Math.max(16, Math.round(el.width * scaleX));
      newHeight = Math.max(12, Math.round(el.height * uniformScale));
    }

    const newCenterX = oldCenterX * scaleX;
    const newX = Math.round(newCenterX - newWidth / 2);

    let newY: number;
    if (isFullFrameShape) {
      const newCenterY = oldCenterY * scaleY;
      newY = Math.round(newCenterY - newHeight / 2);
    } else if (normY < 0.32) {
      // Top anchor zone: preserve header grouping near top edge
      newY = Math.round(el.y * uniformScale + safePadY);
    } else if (normY > 0.68) {
      // Bottom anchor zone: preserve footer grouping near bottom edge
      const distFromBottom = oldH - (el.y + el.height);
      newY = Math.round(newH - distFromBottom * uniformScale - safePadY - newHeight);
    } else {
      // Center anchor zone: preserve relative offset from vertical center
      const offsetFromCenterY = oldCenterY - oldH / 2;
      const newCenterY = newH / 2 + offsetFromCenterY * uniformScale;
      newY = Math.round(newCenterY - newHeight / 2);
    }

    const nextEl: PosterElement = {
      ...el,
      x: newX,
      y: newY,
      width: newWidth,
      height: newHeight,
    };

    if (typeof el.fontSize === 'number') {
      nextEl.fontSize = Math.max(10, Math.round(el.fontSize * uniformScale));
    }
    if (typeof el.borderWidth === 'number' && el.borderWidth > 0) {
      nextEl.borderWidth = Math.max(1, Math.round(el.borderWidth * uniformScale));
    }
    if (typeof el.borderRadius === 'number') {
      nextEl.borderRadius = Math.round(el.borderRadius * uniformScale);
    }

    return nextEl;
  });

  return {
    ...layout,
    width: newW,
    height: newH,
    aspectRatio: targetCfg.aspectRatio,
    elements: reflowedElements,
  };
}
