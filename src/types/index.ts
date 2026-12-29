export type NavRoute =
  | 'dashboard'
  | 'achievements'
  | 'birthdays'
  | 'poster-studio'
  | 'students'
  | 'settings';

export type SchoolScope = string | 'all';

export interface School {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  crestSvg: string;
  logoUrl?: string;
  signatureUrl: string;
  principalName: string;
  principalTitle: string;
  footerText: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type Gender = 'Male' | 'Female' | 'Other';

export interface Student {
  id: string;
  schoolId: string;
  admissionNo: string;
  name: string;
  className: string;
  section: string;
  dob: string; // ISO YYYY-MM-DD
  gender: Gender;
  parentName: string;
  phone: string;
  photoUrl?: string;
  house?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AchievementEventType = 'individual' | 'team';

export type AchievementLevel =
  | 'School'
  | 'Zonal'
  | 'District'
  | 'State'
  | 'National'
  | 'International';

export interface Achievement {
  id: string;
  schoolId: string;
  title: string;
  eventType: AchievementEventType;
  categoryId: string;
  categoryName: string;
  level: AchievementLevel;
  position: string;
  eventName: string;
  eventDate: string; // ISO YYYY-MM-DD
  academicYear: string;
  venue?: string;
  description: string;
  studentIds: string[];
  studentNames: string[];
  photos: string[];
  certificateNo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  description: string;
  isDefault: boolean;
  sortOrder: number;
}

export type BackgroundCategory = 'Sports' | 'Academics' | 'Birthday' | 'General';

export type AspectRatioKey =
  | '1:1'
  | '4:5'
  | '16:9'
  | '9:16'
  | 'A4-portrait'
  | 'A4-landscape'
  | 'any';

export interface BackgroundItem {
  id: string;
  name: string;
  category: BackgroundCategory;
  tags: string[];
  dataUrl: string;
  aspectRatio: AspectRatioKey;
  isBuiltIn: boolean;
  createdAt: string;
}

export type PosterElementType =
  | 'text'
  | 'image'
  | 'shape'
  | 'badge'
  | 'crest'
  | 'signature'
  | 'photo';

export interface PosterElement {
  id: string;
  type: PosterElementType;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold' | 'extrabold';
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  lineHeight?: number;
  letterSpacing?: number;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  imageUrl?: string;
  objectFit?: 'cover' | 'contain' | 'fill';
  hidePhotoFrame?: boolean;
  photoZoom?: number;
  photoOffsetX?: number;
  photoOffsetY?: number;
  shadow?: boolean;
  dataKey?: string;
}

export interface PosterLayout {
  width: number;
  height: number;
  unit: 'px';
  aspectRatio: Exclude<AspectRatioKey, 'any'>;
  backgroundColor: string;
  backgroundImageUrl?: string;
  backgroundOverlayColor?: string;
  backgroundOverlayOpacity?: number;
  elements: PosterElement[];
}

export type PosterType =
  | 'achievement'
  | 'birthday'
  | 'team'
  | 'certificate'
  | 'announcement';

export interface PosterPreset {
  id: string;
  name: string;
  description: string;
  posterType: PosterType;
  schoolId?: string;
  thumbnailUrl?: string;
  layout: PosterLayout;
  isBuiltIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppMetaRecord {
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface AppState {
  currentSchoolId: SchoolScope | null;
  activeRoute: NavRoute;
  sidebarCollapsed: boolean;
  selectedAchievementId: string | null;
  selectedStudentId: string | null;
  posterDraftPresetId: string | null;
}

export interface PageProps {
  currentSchoolId: SchoolScope;
  currentSchool: School | null;
  schools: School[];
  onNavigate: (
    route: NavRoute,
    options?: {
      achievementId?: string | null;
      studentId?: string | null;
      posterPresetId?: string | null;
    }
  ) => void;
  selectedAchievementId?: string | null;
  selectedStudentId?: string | null;
  posterDraftPresetId?: string | null;
}
