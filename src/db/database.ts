import Dexie, { type Table } from 'dexie';
import type {
  Achievement,
  AppMetaRecord,
  BackgroundItem,
  Category,
  PosterPreset,
  School,
  Student,
} from '../types';
import { toISODateString } from '../utils/dateUtils';

export class NavaDatabase extends Dexie {
  schools!: Table<School, string>;
  students!: Table<Student, string>;
  achievements!: Table<Achievement, string>;
  categories!: Table<Category, string>;
  backgrounds!: Table<BackgroundItem, string>;
  presets!: Table<PosterPreset, string>;
  appMeta!: Table<AppMetaRecord, string>;

  constructor() {
    super('NavaBharathStudioDB');
    this.version(1).stores({
      schools: 'id, shortName, name, isActive',
      students: 'id, schoolId, admissionNo, name, className, dob',
      achievements: 'id, schoolId, eventType, categoryId, level, eventDate, *studentIds',
      categories: 'id, name, sortOrder',
      backgrounds: 'id, category, isBuiltIn',
      presets: 'id, posterType, schoolId, isBuiltIn',
      appMeta: 'key',
    });
  }
}

export const db = new NavaDatabase();

// --- SVG Helpers for Offline-Ready Neutral Branding & Sample Assets ---

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export function createNeutralCrestSvg(
  initials: string,
  primary: string,
  accent: string
): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <defs>
        <linearGradient id="shieldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${primary}" />
          <stop offset="100%" stop-color="#0f172a" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="#ffffff" stroke="${accent}" stroke-width="3"/>
      <path d="M26 28 L94 28 L94 64 C94 86 60 102 60 102 C60 102 26 86 26 64 Z" fill="url(#shieldGrad)" stroke="${accent}" stroke-width="2.5"/>
      <path d="M40 42 L80 42" stroke="${accent}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
      <text x="60" y="70" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="bold" fill="#ffffff" letter-spacing="1">${initials}</text>
      <circle cx="60" cy="34" r="3.5" fill="${accent}"/>
    </svg>
  `);
}

export function createSignaturePlaceholderSvg(name: string, color = '#1e293b'): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80" width="240" height="80">
      <path d="M24 52 C42 22, 56 22, 64 48 C70 64, 86 26, 98 44 C108 58, 122 34, 138 44 C156 54, 178 30, 212 38" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="20" y1="64" x2="220" y2="64" stroke="#94a3b8" stroke-width="1"/>
      <text x="120" y="76" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" fill="#64748b">${name}</text>
    </svg>
  `);
}

function createAvatarSvg(initials: string, bg: string): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
      <rect width="160" height="160" rx="24" fill="${bg}"/>
      <circle cx="80" cy="60" r="28" fill="#ffffff" opacity="0.9"/>
      <path d="M36 142 C36 112 56 98 80 98 C104 98 124 112 124 142" fill="#ffffff" opacity="0.9"/>
      <text x="80" y="68" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="bold" fill="${bg}">${initials}</text>
    </svg>
  `);
}

function createEventPhotoSvg(title: string, c1: string, c2: string): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <rect width="600" height="400" fill="url(#g)"/>
      <circle cx="520" cy="80" r="110" fill="#ffffff" opacity="0.08"/>
      <circle cx="80" cy="340" r="90" fill="#ffffff" opacity="0.08"/>
      <rect x="40" y="290" width="520" height="70" rx="12" fill="#0f172a" opacity="0.45"/>
      <text x="300" y="332" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="bold" fill="#ffffff">${title}</text>
    </svg>
  `);
}

function createBackgroundSvg(
  title: string,
  c1: string,
  c2: string,
  accent: string,
  pattern: 'rays' | 'dots' | 'confetti' | 'waves'
): string {
  let decor = '';
  if (pattern === 'rays') {
    decor = `
      <polygon points="0,0 320,0 180,1080 0,1080" fill="${accent}" opacity="0.10"/>
      <polygon points="760,0 1080,0 1080,1080 900,1080" fill="${accent}" opacity="0.10"/>
      <circle cx="540" cy="540" r="420" fill="none" stroke="${accent}" stroke-width="2" opacity="0.18"/>
    `;
  } else if (pattern === 'dots') {
    decor = `
      <circle cx="140" cy="160" r="90" fill="${accent}" opacity="0.14"/>
      <circle cx="940" cy="920" r="130" fill="${accent}" opacity="0.14"/>
      <rect x="64" y="64" width="952" height="952" rx="32" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.22"/>
    `;
  } else if (pattern === 'confetti') {
    decor = `
      <circle cx="160" cy="180" r="18" fill="${accent}" opacity="0.55"/>
      <circle cx="900" cy="210" r="24" fill="#fde047" opacity="0.55"/>
      <circle cx="220" cy="860" r="22" fill="#f472b6" opacity="0.5"/>
      <circle cx="880" cy="820" r="18" fill="#38bdf8" opacity="0.55"/>
      <rect x="480" y="90" width="28" height="28" rx="6" transform="rotate(20 494 104)" fill="#ffffff" opacity="0.3"/>
      <rect x="80" y="80" width="920" height="920" rx="40" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.25"/>
    `;
  } else {
    decor = `
      <path d="M0 820 Q 270 720 540 820 T 1080 820 L 1080 1080 L 0 1080 Z" fill="${accent}" opacity="0.16"/>
      <path d="M0 900 Q 270 810 540 900 T 1080 900 L 1080 1080 L 0 1080 Z" fill="#ffffff" opacity="0.10"/>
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

// --- Seed Builders ---

function buildDefaultSchools(now: string): School[] {
  return [
    {
      id: 'school-nbns',
      name: 'Nava Bharath National School',
      shortName: 'NBNS',
      tagline: 'A CBSE Residential School',
      address: '124 Academic Avenue, Knowledge Park',
      phone: '+91 422 245 1001',
      email: 'info@nbns.edu.in',
      website: 'https://nbns.edu.in',
      primaryColor: '#2E3192',
      secondaryColor: '#F58220',
      accentColor: '#F58220',
      crestSvg: createNeutralCrestSvg('NBNS', '#2E3192', '#F58220'),
      logoUrl: 'logos/nbns.png',
      signatureUrl: createSignaturePlaceholderSvg('Principal, NBNS', '#2E3192'),
      principalName: 'Dr. R. Subramanian',
      principalTitle: 'Principal',
      footerText: 'Nava Bharath National School • Proudly Celebrating Student Excellence',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'school-nbis',
      name: 'Nava Bharath International School',
      shortName: 'NBIS',
      tagline: 'A CBSE Day School',
      address: '45 Horizon Road, Green Valley Campus',
      phone: '+91 422 245 2002',
      email: 'admissions@nbis.edu.in',
      website: 'https://nbis.edu.in',
      primaryColor: '#2E3192',
      secondaryColor: '#F58220',
      accentColor: '#F58220',
      crestSvg: createNeutralCrestSvg('NBIS', '#2E3192', '#F58220'),
      logoUrl: 'logos/nbis.png',
      signatureUrl: createSignaturePlaceholderSvg('Principal, NBIS', '#2E3192'),
      principalName: 'Ms. Meenakshi Iyer',
      principalTitle: 'Principal',
      footerText: 'Nava Bharath International School • Inspiring Global Learners',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'school-nbms',
      name: 'Nava Bharath Modern School',
      shortName: 'NBMS',
      tagline: 'A CBSE Day Cum Residential School',
      address: '88 Tech Corridor, City Center',
      phone: '+91 422 245 3003',
      email: 'office@nbms.edu.in',
      website: 'https://nbms.edu.in',
      primaryColor: '#2E3192',
      secondaryColor: '#F58220',
      accentColor: '#F58220',
      crestSvg: createNeutralCrestSvg('NBMS', '#2E3192', '#F58220'),
      logoUrl: 'logos/nbms.png',
      signatureUrl: createSignaturePlaceholderSvg('Principal, NBMS', '#2E3192'),
      principalName: 'Mr. Karthik Narayanan',
      principalTitle: 'Principal',
      footerText: 'Nava Bharath Modern School • Shaping Tomorrow’s Leaders',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'school-nbrs',
      name: 'Nava Bharath Royal School',
      shortName: 'NBRS',
      tagline: 'A CBSE Day School',
      address: '12 Heritage Enclave, Royal Gardens',
      phone: '+91 422 245 4004',
      email: 'contact@nbrs.edu.in',
      website: 'https://nbrs.edu.in',
      primaryColor: '#2E3192',
      secondaryColor: '#F58220',
      accentColor: '#F58220',
      crestSvg: createNeutralCrestSvg('NBRS', '#2E3192', '#F58220'),
      logoUrl: 'logos/nbrs.png',
      signatureUrl: createSignaturePlaceholderSvg('Principal, NBRS', '#2E3192'),
      principalName: 'Mrs. Lakshmi Venkataraman',
      principalTitle: 'Principal',
      footerText: 'Nava Bharath Royal School • Tradition Meets Excellence',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function buildDefaultCategories(): Category[] {
  return [
    {
      id: 'cat-sports',
      name: 'Sports',
      color: '#ea580c',
      icon: 'Trophy',
      description: 'Athletics, team games, swimming, martial arts, and tournaments',
      isDefault: true,
      sortOrder: 1,
    },
    {
      id: 'cat-academics',
      name: 'Academics',
      color: '#2563eb',
      icon: 'GraduationCap',
      description: 'Board toppers, Olympiads, quiz bowls, and academic honors',
      isDefault: true,
      sortOrder: 2,
    },
    {
      id: 'cat-arts',
      name: 'Arts',
      color: '#db2777',
      icon: 'Palette',
      description: 'Music, classical dance, painting, theatre, and fine arts',
      isDefault: true,
      sortOrder: 3,
    },
    {
      id: 'cat-science',
      name: 'Science and Technology',
      color: '#0d9488',
      icon: 'Cpu',
      description: 'Robotics, science fairs, coding hackathons, and STEM expos',
      isDefault: true,
      sortOrder: 4,
    },
    {
      id: 'cat-literary',
      name: 'Literary',
      color: '#7c3aed',
      icon: 'BookOpen',
      description: 'Debate, elocution, creative writing, and Model UN',
      isDefault: true,
      sortOrder: 5,
    },
    {
      id: 'cat-social',
      name: 'Social Service',
      color: '#16a34a',
      icon: 'HeartHandshake',
      description: 'NSS, eco-club drives, community outreach, and leadership',
      isDefault: true,
      sortOrder: 6,
    },
    {
      id: 'cat-others',
      name: 'Others',
      color: '#475569',
      icon: 'Award',
      description: 'Special recognitions and co-curricular honors',
      isDefault: true,
      sortOrder: 7,
    },
  ];
}

function buildDefaultBackgrounds(now: string): BackgroundItem[] {
  return [
    {
      id: 'bg-sports-1',
      name: 'Championship Arena',
      category: 'Sports',
      tags: ['sports', 'gold', 'victory'],
      dataUrl: createBackgroundSvg('Championship Arena', '#7c2d12', '#ea580c', '#fde047', 'rays'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'bg-sports-2',
      name: 'Athletic Emerald',
      category: 'Sports',
      tags: ['sports', 'athletics', 'track'],
      dataUrl: createBackgroundSvg('Athletic Emerald', '#064e3b', '#059669', '#a7f3d0', 'waves'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'bg-academics-1',
      name: 'Royal Scholar Navy',
      category: 'Academics',
      tags: ['academics', 'honors', 'navy'],
      dataUrl: createBackgroundSvg('Royal Scholar Navy', '#0f172a', '#1e3a8a', '#fbbf24', 'dots'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'bg-academics-2',
      name: 'Classic Slate Gold',
      category: 'Academics',
      tags: ['academics', 'certificate', 'formal'],
      dataUrl: createBackgroundSvg('Classic Slate Gold', '#1e293b', '#334155', '#f59e0b', 'rays'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'bg-birthday-1',
      name: 'Festive Celebration',
      category: 'Birthday',
      tags: ['birthday', 'confetti', 'party'],
      dataUrl: createBackgroundSvg('Festive Celebration', '#6d28d9', '#db2777', '#fde047', 'confetti'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'bg-birthday-2',
      name: 'Sunny Wishes',
      category: 'Birthday',
      tags: ['birthday', 'warm', 'bright'],
      dataUrl: createBackgroundSvg('Sunny Wishes', '#0284c7', '#4f46e5', '#fde68a', 'confetti'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'bg-general-1',
      name: 'Modern Indigo Wave',
      category: 'General',
      tags: ['general', 'modern', 'announcement'],
      dataUrl: createBackgroundSvg('Modern Indigo Wave', '#312e81', '#4338ca', '#818cf8', 'waves'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'bg-general-2',
      name: 'Clean Teal Frame',
      category: 'General',
      tags: ['general', 'clean', 'minimal'],
      dataUrl: createBackgroundSvg('Clean Teal Frame', '#134e4a', '#0f766e', '#5eead4', 'dots'),
      aspectRatio: 'any',
      isBuiltIn: true,
      createdAt: now,
    },
  ];
}

function buildDefaultPresets(now: string): PosterPreset[] {
  return [
    {
      id: 'preset-achievement-spotlight',
      name: 'Achievement Spotlight',
      description: 'Clean square poster highlighting an individual student achievement with school crest.',
      posterType: 'achievement',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
      layout: {
        width: 1080,
        height: 1080,
        unit: 'px',
        aspectRatio: '1:1',
        backgroundColor: '#1e3a8a',
        backgroundImageUrl: createBackgroundSvg('Royal Scholar Navy', '#0f172a', '#1e3a8a', '#fbbf24', 'dots'),
        backgroundOverlayColor: '#000000',
        backgroundOverlayOpacity: 0.1,
        elements: [
          {
            id: 'el-crest',
            type: 'crest',
            label: 'School Crest',
            x: 470,
            y: 52,
            width: 140,
            height: 140,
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
            y: 205,
            width: 900,
            height: 54,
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
            color: '#fde68a',
            dataKey: 'schoolName',
          },
          {
            id: 'el-badge',
            type: 'badge',
            label: 'Achievement Badge',
            x: 340,
            y: 270,
            width: 400,
            height: 52,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            locked: false,
            visible: true,
            text: 'CONGRATULATIONS',
            fontSize: 24,
            fontWeight: 'extrabold',
            textAlign: 'center',
            color: '#0f172a',
            backgroundColor: '#fbbf24',
            borderRadius: 26,
          },
          {
            id: 'el-photo',
            type: 'photo',
            label: 'Student Photo',
            x: 365,
            y: 350,
            width: 350,
            height: 350,
            rotation: 0,
            opacity: 1,
            zIndex: 5,
            locked: false,
            visible: true,
            objectFit: 'cover',
            borderColor: '#fbbf24',
            borderWidth: 6,
            borderRadius: 175,
            dataKey: 'studentPhoto',
          },
          {
            id: 'el-student-name',
            type: 'text',
            label: 'Student Name',
            x: 90,
            y: 725,
            width: 900,
            height: 64,
            rotation: 0,
            opacity: 1,
            zIndex: 6,
            locked: false,
            visible: true,
            text: '{{studentName}}',
            fontSize: 48,
            fontWeight: 'extrabold',
            textAlign: 'center',
            color: '#ffffff',
            dataKey: 'studentName',
          },
          {
            id: 'el-title',
            type: 'text',
            label: 'Achievement Title',
            x: 110,
            y: 800,
            width: 860,
            height: 90,
            rotation: 0,
            opacity: 1,
            zIndex: 7,
            locked: false,
            visible: true,
            text: '{{achievementTitle}}',
            fontSize: 32,
            fontWeight: 'semibold',
            textAlign: 'center',
            color: '#e2e8f0',
            dataKey: 'achievementTitle',
          },
          {
            id: 'el-signature',
            type: 'signature',
            label: 'Principal Signature',
            x: 740,
            y: 930,
            width: 240,
            height: 80,
            rotation: 0,
            opacity: 1,
            zIndex: 8,
            locked: false,
            visible: true,
            objectFit: 'contain',
            dataKey: 'schoolSignature',
          },
        ],
      },
    },
    {
      id: 'preset-team-victory',
      name: 'Team Victory Banner',
      description: 'Wide 16:9 banner designed for team sports, robotics, and group awards.',
      posterType: 'team',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
      layout: {
        width: 1280,
        height: 720,
        unit: 'px',
        aspectRatio: '16:9',
        backgroundColor: '#7c2d12',
        backgroundImageUrl: createBackgroundSvg('Championship Arena', '#7c2d12', '#ea580c', '#fde047', 'rays'),
        elements: [
          {
            id: 'el-team-crest',
            type: 'crest',
            label: 'School Crest',
            x: 56,
            y: 44,
            width: 110,
            height: 110,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            locked: false,
            visible: true,
            objectFit: 'contain',
            dataKey: 'schoolCrest',
          },
          {
            id: 'el-team-headline',
            type: 'text',
            label: 'Victory Headline',
            x: 190,
            y: 58,
            width: 980,
            height: 70,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            locked: false,
            visible: true,
            text: '{{achievementTitle}}',
            fontSize: 44,
            fontWeight: 'extrabold',
            textAlign: 'left',
            color: '#ffffff',
            dataKey: 'achievementTitle',
          },
          {
            id: 'el-team-photo',
            type: 'photo',
            label: 'Team Photo',
            x: 64,
            y: 190,
            width: 680,
            height: 430,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            locked: false,
            visible: true,
            objectFit: 'cover',
            borderColor: '#fde047',
            borderWidth: 5,
            borderRadius: 20,
            dataKey: 'eventPhoto',
          },
          {
            id: 'el-team-members',
            type: 'text',
            label: 'Team Members',
            x: 780,
            y: 220,
            width: 440,
            height: 360,
            rotation: 0,
            opacity: 1,
            zIndex: 5,
            locked: false,
            visible: true,
            text: '{{studentNames}}',
            fontSize: 28,
            fontWeight: 'semibold',
            textAlign: 'left',
            color: '#fef3c7',
            dataKey: 'studentNames',
          },
        ],
      },
    },
    {
      id: 'preset-birthday-card',
      name: 'Birthday Celebration Card',
      description: 'Bright 1:1 birthday greeting card with student photo and school crest.',
      posterType: 'birthday',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
      layout: {
        width: 1080,
        height: 1080,
        unit: 'px',
        aspectRatio: '1:1',
        backgroundColor: '#6d28d9',
        backgroundImageUrl: createBackgroundSvg('Festive Celebration', '#6d28d9', '#db2777', '#fde047', 'confetti'),
        elements: [
          {
            id: 'el-bday-crest',
            type: 'crest',
            label: 'School Crest',
            x: 475,
            y: 54,
            width: 130,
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
            id: 'el-bday-heading',
            type: 'text',
            label: 'Happy Birthday',
            x: 90,
            y: 200,
            width: 900,
            height: 80,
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
            id: 'el-bday-photo',
            type: 'photo',
            label: 'Student Photo',
            x: 340,
            y: 310,
            width: 400,
            height: 400,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            locked: false,
            visible: true,
            objectFit: 'cover',
            borderColor: '#ffffff',
            borderWidth: 8,
            borderRadius: 200,
            dataKey: 'studentPhoto',
          },
          {
            id: 'el-bday-name',
            type: 'text',
            label: 'Student Name',
            x: 90,
            y: 745,
            width: 900,
            height: 70,
            rotation: 0,
            opacity: 1,
            zIndex: 5,
            locked: false,
            visible: true,
            text: '{{studentName}}',
            fontSize: 52,
            fontWeight: 'bold',
            textAlign: 'center',
            color: '#ffffff',
            dataKey: 'studentName',
          },
          {
            id: 'el-bday-class',
            type: 'text',
            label: 'Class & School',
            x: 120,
            y: 830,
            width: 840,
            height: 60,
            rotation: 0,
            opacity: 1,
            zIndex: 6,
            locked: false,
            visible: true,
            text: '{{studentClass}} • {{schoolName}}',
            fontSize: 28,
            fontWeight: 'medium',
            textAlign: 'center',
            color: '#fbcfe8',
            dataKey: 'studentClass',
          },
        ],
      },
    },
  ];
}

function buildSampleStudents(now: string): Student[] {
  const today = new Date();
  const plusDays = (days: number, birthYear: number): string => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
    return `${birthYear}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  return [
    // NBNS
    {
      id: 'stu-1',
      schoolId: 'school-nbns',
      admissionNo: 'NBNS-2021-014',
      name: 'Aarav Krishnan',
      className: 'Grade 10',
      section: 'A',
      dob: plusDays(0, 2011), // Birthday TODAY
      gender: 'Male',
      parentName: 'Krishnan Nair',
      phone: '9842211001',
      photoUrl: createAvatarSvg('AK', '#1e3a8a'),
      house: 'Blue',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-2',
      schoolId: 'school-nbns',
      admissionNo: 'NBNS-2022-042',
      name: 'Diya Rajesh',
      className: 'Grade 9',
      section: 'B',
      dob: plusDays(2, 2012), // Birthday in 2 days
      gender: 'Female',
      parentName: 'Rajeshwari S',
      phone: '9842211002',
      photoUrl: createAvatarSvg('DR', '#b45309'),
      house: 'Gold',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-3',
      schoolId: 'school-nbns',
      admissionNo: 'NBNS-2020-089',
      name: 'Vikramaditya Menon',
      className: 'Grade 11',
      section: 'A',
      dob: '2008-02-29', // Leap year Feb 29 test case
      gender: 'Male',
      parentName: 'Suresh Menon',
      phone: '9842211003',
      photoUrl: createAvatarSvg('VM', '#0369a1'),
      house: 'Red',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-4',
      schoolId: 'school-nbns',
      admissionNo: 'NBNS-2023-105',
      name: 'Ananya Sundaram',
      className: 'Grade 8',
      section: 'C',
      dob: '2013-07-14',
      gender: 'Female',
      parentName: 'Sundaram P',
      phone: '9842211004',
      photoUrl: createAvatarSvg('AS', '#be185d'),
      house: 'Green',
      createdAt: now,
      updatedAt: now,
    },
    // NBIS
    {
      id: 'stu-5',
      schoolId: 'school-nbis',
      admissionNo: 'NBIS-2021-019',
      name: 'Rohan Malhotra',
      className: 'Grade 10',
      section: 'A',
      dob: plusDays(0, 2011), // Birthday TODAY
      gender: 'Male',
      parentName: 'Deepak Malhotra',
      phone: '9842222001',
      photoUrl: createAvatarSvg('RM', '#0f766e'),
      house: 'Emerald',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-6',
      schoolId: 'school-nbis',
      admissionNo: 'NBIS-2022-031',
      name: 'Meera Nandakumar',
      className: 'Grade 7',
      section: 'A',
      dob: plusDays(5, 2014), // Birthday in 5 days
      gender: 'Female',
      parentName: 'Nandakumar V',
      phone: '9842222002',
      photoUrl: createAvatarSvg('MN', '#7c3aed'),
      house: 'Sapphire',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-7',
      schoolId: 'school-nbis',
      admissionNo: 'NBIS-2020-077',
      name: 'Siddharth Rao',
      className: 'Grade 12',
      section: 'B',
      dob: '2009-10-12',
      gender: 'Male',
      parentName: 'Prakash Rao',
      phone: '9842222003',
      photoUrl: createAvatarSvg('SR', '#0284c7'),
      house: 'Topaz',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-8',
      schoolId: 'school-nbis',
      admissionNo: 'NBIS-2023-055',
      name: 'Tanvi Deshmukh',
      className: 'Grade 6',
      section: 'B',
      dob: '2015-03-22',
      gender: 'Female',
      parentName: 'Amol Deshmukh',
      phone: '9842222004',
      photoUrl: createAvatarSvg('TD', '#db2777'),
      house: 'Ruby',
      createdAt: now,
      updatedAt: now,
    },
    // NBMS
    {
      id: 'stu-9',
      schoolId: 'school-nbms',
      admissionNo: 'NBMS-2021-023',
      name: 'Kavin Bharathi',
      className: 'Grade 9',
      section: 'A',
      dob: plusDays(1, 2012), // Birthday tomorrow
      gender: 'Male',
      parentName: 'Bharathi M',
      phone: '9842233001',
      photoUrl: createAvatarSvg('KB', '#4338ca'),
      house: 'Orion',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-10',
      schoolId: 'school-nbms',
      admissionNo: 'NBMS-2022-064',
      name: 'Harini Balasubramanian',
      className: 'Grade 10',
      section: 'B',
      dob: '2011-08-19',
      gender: 'Female',
      parentName: 'Balasubramanian K',
      phone: '9842233002',
      photoUrl: createAvatarSvg('HB', '#e11d48'),
      house: 'Phoenix',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-11',
      schoolId: 'school-nbms',
      admissionNo: 'NBMS-2023-091',
      name: 'Pranav Venkatesh',
      className: 'Grade 8',
      section: 'A',
      dob: '2013-05-04',
      gender: 'Male',
      parentName: 'Venkatesh R',
      phone: '9842233003',
      photoUrl: createAvatarSvg('PV', '#0d9488'),
      house: 'Orion',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-12',
      schoolId: 'school-nbms',
      admissionNo: 'NBMS-2021-112',
      name: 'Shruti Gopalan',
      className: 'Grade 11',
      section: 'A',
      dob: '2010-11-27',
      gender: 'Female',
      parentName: 'Gopalan T',
      phone: '9842233004',
      photoUrl: createAvatarSvg('SG', '#9333ea'),
      house: 'Vega',
      createdAt: now,
      updatedAt: now,
    },
    // NBRS
    {
      id: 'stu-13',
      schoolId: 'school-nbrs',
      admissionNo: 'NBRS-2021-008',
      name: 'Aditya Rajagopal',
      className: 'Grade 10',
      section: 'A',
      dob: plusDays(6, 2011), // Birthday in 6 days
      gender: 'Male',
      parentName: 'Rajagopal N',
      phone: '9842244001',
      photoUrl: createAvatarSvg('AR', '#7f1d1d'),
      house: 'Crown',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-14',
      schoolId: 'school-nbrs',
      admissionNo: 'NBRS-2022-049',
      name: 'Nethra Srinivasan',
      className: 'Grade 9',
      section: 'C',
      dob: '2012-09-03',
      gender: 'Female',
      parentName: 'Srinivasan L',
      phone: '9842244002',
      photoUrl: createAvatarSvg('NS', '#ca8a04'),
      house: 'Sceptre',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-15',
      schoolId: 'school-nbrs',
      admissionNo: 'NBMS-2020-015',
      name: 'Devansh Kulkarni',
      className: 'Grade 12',
      section: 'A',
      dob: '2009-01-18',
      gender: 'Male',
      parentName: 'Milind Kulkarni',
      phone: '9842244003',
      photoUrl: createAvatarSvg('DK', '#1d4ed8'),
      house: 'Shield',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-16',
      schoolId: 'school-nbrs',
      admissionNo: 'NBRS-2023-072',
      name: 'Ishita Sharma',
      className: 'Grade 7',
      section: 'B',
      dob: '2014-06-11',
      gender: 'Female',
      parentName: 'Rakesh Sharma',
      phone: '9842244004',
      photoUrl: createAvatarSvg('IS', '#be123c'),
      house: 'Crown',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function buildSampleAchievements(now: string): Achievement[] {
  const today = new Date();
  const daysAgo = (d: number) =>
    toISODateString(new Date(today.getFullYear(), today.getMonth(), today.getDate() - d));

  return [
    {
      id: 'ach-1',
      schoolId: 'school-nbns',
      title: 'Gold Medal — State Junior Athletics 400m',
      eventType: 'individual',
      categoryId: 'cat-sports',
      categoryName: 'Sports',
      level: 'State',
      position: '1st Place (Gold)',
      eventName: 'Tamil Nadu State Junior Athletics Meet',
      eventDate: daysAgo(4),
      academicYear: '2026-27',
      venue: 'Nehru Stadium, Chennai',
      description: 'Clocked 50.4s in the Under-16 400m finals, setting a new meet record.',
      studentIds: ['stu-1'],
      studentNames: ['Aarav Krishnan'],
      photos: [createEventPhotoSvg('State Athletics 400m Gold', '#1e3a8a', '#d97706')],
      certificateNo: 'TN-ATH-2026-409',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ach-2',
      schoolId: 'school-nbns',
      title: 'National Science Olympiad — Zonal Topper',
      eventType: 'individual',
      categoryId: 'cat-academics',
      categoryName: 'Academics',
      level: 'National',
      position: 'Zonal Rank 1',
      eventName: 'SOF National Science Olympiad',
      eventDate: daysAgo(12),
      academicYear: '2026-27',
      venue: 'Coimbatore Zone',
      description: 'Secured 99.4 percentile and qualified for the International Finals.',
      studentIds: ['stu-2'],
      studentNames: ['Diya Rajesh'],
      photos: [createEventPhotoSvg('National Science Olympiad', '#1e40af', '#0284c7')],
      certificateNo: 'NSO-2026-1182',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ach-3',
      schoolId: 'school-nbis',
      title: 'Winners — Inter-School Robotics & AI Challenge',
      eventType: 'team',
      categoryId: 'cat-science',
      categoryName: 'Science and Technology',
      level: 'District',
      position: '1st Place (Champions)',
      eventName: 'Coimbatore STEM & Robotics Expo',
      eventDate: daysAgo(6),
      academicYear: '2026-27',
      venue: 'CODISSIA Trade Fair Complex',
      description:
        'Designed an autonomous waste-sorting rover using computer vision and ultrasonic sensors.',
      studentIds: ['stu-5', 'stu-6', 'stu-7'],
      studentNames: ['Rohan Malhotra', 'Meera Nandakumar', 'Siddharth Rao'],
      photos: [
        createEventPhotoSvg('Robotics Champions Team', '#0f766e', '#f59e0b'),
        createEventPhotoSvg('Autonomous Rover Demo', '#134e4a', '#0ea5e9'),
      ],
      certificateNo: 'STEM-2026-088',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ach-4',
      schoolId: 'school-nbms',
      title: 'Best Delegation — South India Model UN',
      eventType: 'team',
      categoryId: 'cat-literary',
      categoryName: 'Literary',
      level: 'State',
      position: 'Best Delegation Trophy',
      eventName: 'SIMUN Annual Conference',
      eventDate: daysAgo(9),
      academicYear: '2026-27',
      venue: 'Bengaluru International Centre',
      description:
        'Won top honors across UNHRC and UNEP committees with unanimous resolution passage.',
      studentIds: ['stu-9', 'stu-10', 'stu-12'],
      studentNames: ['Kavin Bharathi', 'Harini Balasubramanian', 'Shruti Gopalan'],
      photos: [createEventPhotoSvg('SIMUN Best Delegation', '#4338ca', '#e11d48')],
      certificateNo: 'SIMUN-2026-014',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ach-5',
      schoolId: 'school-nbrs',
      title: 'Classical Bharatanatyam Solo — State Kalotsav Winner',
      eventType: 'individual',
      categoryId: 'cat-arts',
      categoryName: 'Arts',
      level: 'State',
      position: '1st Place',
      eventName: 'State Youth Cultural Kalotsav',
      eventDate: daysAgo(15),
      academicYear: '2026-27',
      venue: 'Kalakshetra Auditorium',
      description: 'Awarded A+ grade and trophy for expressive abhinaya and rhythmic precision.',
      studentIds: ['stu-14'],
      studentNames: ['Nethra Srinivasan'],
      photos: [createEventPhotoSvg('State Kalotsav Winner', '#7f1d1d', '#ca8a04')],
      certificateNo: 'KAL-2026-302',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ach-6',
      schoolId: 'school-nbrs',
      title: 'Under-17 Inter-School Basketball Champions',
      eventType: 'team',
      categoryId: 'cat-sports',
      categoryName: 'Sports',
      level: 'Zonal',
      position: 'Winners',
      eventName: 'CBSE Cluster Basketball Tournament',
      eventDate: daysAgo(20),
      academicYear: '2026-27',
      venue: 'Nava Bharath Sports Complex',
      description: 'Defeated 14 zonal schools in a thrilling 62–54 final match.',
      studentIds: ['stu-13', 'stu-15', 'stu-16'],
      studentNames: ['Aditya Rajagopal', 'Devansh Kulkarni', 'Ishita Sharma'],
      photos: [createEventPhotoSvg('Basketball Zonal Champions', '#991b1b', '#f59e0b')],
      certificateNo: 'CBSE-BB-2026-05',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ach-7',
      schoolId: 'school-nbms',
      title: 'Green Campus Eco-Leadership Award',
      eventType: 'individual',
      categoryId: 'cat-social',
      categoryName: 'Social Service',
      level: 'District',
      position: 'Special Jury Award',
      eventName: 'District Youth Green Summit',
      eventDate: daysAgo(18),
      academicYear: '2026-27',
      venue: 'District Collectorate Hall',
      description: 'Led a 1,200-sapling plantation and rainwater harvesting awareness campaign.',
      studentIds: ['stu-11'],
      studentNames: ['Pranav Venkatesh'],
      photos: [createEventPhotoSvg('Green Campus Eco Award', '#15803d', '#0d9488')],
      certificateNo: 'ECO-2026-071',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

let seedPromise: Promise<void> | null = null;

/**
 * Ensures the IndexedDB database is seeded with initial schools, categories,
 * backgrounds, presets, and realistic sample students & achievements.
 */
export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const seededMeta = await db.appMeta.get('seeded_v1');
    const schoolCount = await db.schools.count();

    if (seededMeta && schoolCount > 0) {
      const now = new Date().toISOString();
      const defaults = buildDefaultSchools(now);
      const existingSchools = await db.schools.toArray();
      const updates: School[] = [];

      for (const existing of existingSchools) {
        if (!existing.logoUrl) {
          const match = defaults.find((d) => d.id === existing.id);
          if (match) {
            updates.push({
              ...existing,
              logoUrl: match.logoUrl,
              tagline: match.tagline,
              primaryColor: match.primaryColor,
              secondaryColor: match.secondaryColor,
              accentColor: match.accentColor,
              crestSvg: match.crestSvg,
              updatedAt: now,
            });
          }
        }
      }

      if (updates.length > 0) {
        await db.schools.bulkPut(updates);
      }
      return;
    }

    const now = new Date().toISOString();

    await db.transaction(
      'rw',
      [
        db.schools,
        db.categories,
        db.backgrounds,
        db.presets,
        db.students,
        db.achievements,
        db.appMeta,
      ],
      async () => {
        if ((await db.schools.count()) === 0) {
          await db.schools.bulkPut(buildDefaultSchools(now));
        }
        if ((await db.categories.count()) === 0) {
          await db.categories.bulkPut(buildDefaultCategories());
        }
        if ((await db.backgrounds.count()) === 0) {
          await db.backgrounds.bulkPut(buildDefaultBackgrounds(now));
        }
        if ((await db.presets.count()) === 0) {
          await db.presets.bulkPut(buildDefaultPresets(now));
        }
        if ((await db.students.count()) === 0) {
          await db.students.bulkPut(buildSampleStudents(now));
        }
        if ((await db.achievements.count()) === 0) {
          await db.achievements.bulkPut(buildSampleAchievements(now));
        }

        await db.appMeta.put({
          key: 'seeded_v1',
          value: true,
          updatedAt: now,
        });
      }
    );
  })();

  return seedPromise;
}

/**
 * Clears and re-seeds demo data (useful for Settings -> Reset Demo Data).
 */
export async function resetDemoData(): Promise<void> {
  seedPromise = null;
  await db.transaction(
    'rw',
    [
      db.schools,
      db.categories,
      db.backgrounds,
      db.presets,
      db.students,
      db.achievements,
      db.appMeta,
    ],
    async () => {
      await Promise.all([
        db.schools.clear(),
        db.categories.clear(),
        db.backgrounds.clear(),
        db.presets.clear(),
        db.students.clear(),
        db.achievements.clear(),
        db.appMeta.clear(),
      ]);
    }
  );
  await ensureSeeded();
}
