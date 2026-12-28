import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Cpu,
  Download,
  Flag,
  FlaskConical,
  Globe,
  GraduationCap,
  HeartHandshake,
  ImagePlus,
  Medal,
  Music,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Star,
  Tag,
  Target,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  createNeutralCrestSvg,
  createSignaturePlaceholderSvg,
  db,
  resetDemoData,
} from '../db/database';
import type {
  Achievement,
  BackgroundItem,
  Category,
  PageProps,
  PosterPreset,
  School,
  Student,
} from '../types';

type SettingsTab = 'branding' | 'categories' | 'data';

const CATEGORY_ICONS: { name: string; label: string; Icon: LucideIcon }[] = [
  { name: 'Trophy', label: 'Trophy', Icon: Trophy },
  { name: 'GraduationCap', label: 'Academics', Icon: GraduationCap },
  { name: 'Palette', label: 'Arts', Icon: Palette },
  { name: 'Cpu', label: 'Tech', Icon: Cpu },
  { name: 'BookOpen', label: 'Literary', Icon: BookOpen },
  { name: 'HeartHandshake', label: 'Service', Icon: HeartHandshake },
  { name: 'Award', label: 'Award', Icon: Award },
  { name: 'Medal', label: 'Medal', Icon: Medal },
  { name: 'Star', label: 'Star', Icon: Star },
  { name: 'Music', label: 'Music', Icon: Music },
  { name: 'FlaskConical', label: 'Science', Icon: FlaskConical },
  { name: 'Globe', label: 'Global', Icon: Globe },
  { name: 'Users', label: 'Team', Icon: Users },
  { name: 'Flag', label: 'Flag', Icon: Flag },
  { name: 'Target', label: 'Target', Icon: Target },
  { name: 'Sparkles', label: 'Special', Icon: Sparkles },
];

const NEUTRAL_SCHOOL_DEFAULTS: Record<
  string,
  Pick<
    School,
    | 'name'
    | 'shortName'
    | 'tagline'
    | 'address'
    | 'phone'
    | 'email'
    | 'website'
    | 'primaryColor'
    | 'secondaryColor'
    | 'accentColor'
    | 'principalName'
    | 'principalTitle'
    | 'footerText'
  >
> = {
  'school-nbns': {
    name: 'Nava Bharath National School',
    shortName: 'NBNS',
    tagline: 'Excellence Through Discipline & Knowledge',
    address: '124 Academic Avenue, Knowledge Park',
    phone: '+91 422 245 1001',
    email: 'info@nbns.edu.in',
    website: 'https://nbns.edu.in',
    primaryColor: '#1e3a8a',
    secondaryColor: '#1e293b',
    accentColor: '#d97706',
    principalName: 'Dr. R. Subramanian',
    principalTitle: 'Principal',
    footerText: 'Nava Bharath National School • Proudly Celebrating Student Excellence',
  },
  'school-nbis': {
    name: 'Nava Bharath International School',
    shortName: 'NBIS',
    tagline: 'Global Vision, Grounded Values',
    address: '45 Horizon Road, Green Valley Campus',
    phone: '+91 422 245 2002',
    email: 'admissions@nbis.edu.in',
    website: 'https://nbis.edu.in',
    primaryColor: '#0f766e',
    secondaryColor: '#134e4a',
    accentColor: '#f59e0b',
    principalName: 'Ms. Meenakshi Iyer',
    principalTitle: 'Principal',
    footerText: 'Nava Bharath International School • Inspiring Global Learners',
  },
  'school-nbms': {
    name: 'Nava Bharath Modern School',
    shortName: 'NBMS',
    tagline: 'Innovate, Lead, Inspire',
    address: '88 Tech Corridor, City Center',
    phone: '+91 422 245 3003',
    email: 'office@nbms.edu.in',
    website: 'https://nbms.edu.in',
    primaryColor: '#4338ca',
    secondaryColor: '#312e81',
    accentColor: '#e11d48',
    principalName: 'Mr. Karthik Narayanan',
    principalTitle: 'Principal',
    footerText: 'Nava Bharath Modern School • Shaping Tomorrow’s Leaders',
  },
  'school-nbrs': {
    name: 'Nava Bharath Royal School',
    shortName: 'NBRS',
    tagline: 'Character, Courage & Wisdom',
    address: '12 Heritage Enclave, Royal Gardens',
    phone: '+91 422 245 4004',
    email: 'contact@nbrs.edu.in',
    website: 'https://nbrs.edu.in',
    primaryColor: '#7f1d1d',
    secondaryColor: '#450a0a',
    accentColor: '#ca8a04',
    principalName: 'Mrs. Lakshmi Venkataraman',
    principalTitle: 'Principal',
    footerText: 'Nava Bharath Royal School • Tradition Meets Excellence',
  },
};

interface BackupPayload {
  app?: string;
  version?: number;
  exportedAt?: string;
  tables: {
    schools: School[];
    students: Student[];
    achievements: Achievement[];
    categories: Category[];
    backgrounds: BackgroundItem[];
    presets: PosterPreset[];
  };
}

function getIconComponent(iconName: string): LucideIcon {
  return CATEGORY_ICONS.find((i) => i.name === iconName)?.Icon ?? Tag;
}

async function readImageFileAsDataUrl(file: File, maxDimension = 600): Promise<string> {
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read SVG file.'));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Preserve transparency with PNG for logos and signatures
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function validateBackupPayload(raw: unknown): BackupPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const tables = obj.tables as Record<string, unknown> | undefined;
  if (!tables || typeof tables !== 'object') return null;

  const requiredTables = [
    'schools',
    'students',
    'achievements',
    'categories',
    'backgrounds',
    'presets',
  ] as const;

  for (const key of requiredTables) {
    if (!Array.isArray(tables[key])) {
      return null;
    }
  }

  const schools = tables.schools as School[];
  if (schools.length > 0 && (!schools[0].id || !schools[0].name)) {
    return null;
  }

  return obj as unknown as BackupPayload;
}

export default function SettingsPage({ currentSchool, currentSchoolId, schools }: PageProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('branding');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // --- School Branding State ---
  const [dbSchools, setDbSchools] = useState<School[]>(schools);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(() => {
    if (currentSchool) return currentSchool.id;
    return schools[0]?.id ?? '';
  });
  const [schoolForm, setSchoolForm] = useState<School | null>(null);
  const [savingSchool, setSavingSchool] = useState(false);

  // --- Categories State ---
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#2563eb');
  const [catIcon, setCatIcon] = useState('Award');
  const [catDescription, setCatDescription] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  // --- Data Management State ---
  const [dbStats, setDbStats] = useState({
    schools: 0,
    students: 0,
    achievements: 0,
    categories: 0,
    backgrounds: 0,
    presets: 0,
  });
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    payload: BackupPayload;
  } | null>(null);
  const [showResetFactoryModal, setShowResetFactoryModal] = useState(false);
  const [busyDataAction, setBusyDataAction] = useState(false);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadAllSettingsData = useCallback(async () => {
    const [loadedSchools, loadedCategories, stuCount, achCount, bgCount, presetCount] =
      await Promise.all([
        db.schools.toArray(),
        db.categories.orderBy('sortOrder').toArray(),
        db.students.count(),
        db.achievements.count(),
        db.backgrounds.count(),
        db.presets.count(),
      ]);

    setDbSchools(loadedSchools);
    setCategories(loadedCategories);
    setDbStats({
      schools: loadedSchools.length,
      students: stuCount,
      achievements: achCount,
      categories: loadedCategories.length,
      backgrounds: bgCount,
      presets: presetCount,
    });
  }, []);

  useEffect(() => {
    void loadAllSettingsData();
  }, [loadAllSettingsData]);

  useEffect(() => {
    if (currentSchoolId !== 'all' && currentSchool) {
      setSelectedSchoolId(currentSchool.id);
    }
  }, [currentSchoolId, currentSchool]);

  const selectedSchoolRecord = useMemo(
    () => dbSchools.find((s) => s.id === selectedSchoolId) ?? dbSchools[0] ?? null,
    [dbSchools, selectedSchoolId]
  );

  useEffect(() => {
    if (selectedSchoolRecord) {
      setSchoolForm({ ...selectedSchoolRecord });
    }
  }, [selectedSchoolRecord]);

  const handleSchoolFieldChange = <K extends keyof School>(field: K, value: School[K]) => {
    setSchoolForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleUploadSchoolLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 512);
      handleSchoolFieldChange('logoUrl', dataUrl);
      showToast('success', 'Custom logo loaded. Click "Save School Branding" to apply.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load logo.');
    }
  };

  const handleUploadSignature = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 480);
      handleSchoolFieldChange('signatureUrl', dataUrl);
      showToast('success', 'Principal signature loaded. Click "Save School Branding" to apply.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load signature.');
    }
  };

  const handleSaveSchool = async () => {
    if (!schoolForm) return;
    if (!schoolForm.name.trim() || !schoolForm.shortName.trim()) {
      showToast('error', 'School Name and Short Name are required.');
      return;
    }

    setSavingSchool(true);
    try {
      const updated: School = {
        ...schoolForm,
        name: schoolForm.name.trim(),
        shortName: schoolForm.shortName.trim().toUpperCase(),
        updatedAt: new Date().toISOString(),
      };
      await db.schools.put(updated);
      window.dispatchEvent(new Event('nava-schools-updated'));
      await loadAllSettingsData();
      showToast('success', `Saved branding for ${updated.name}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save school branding.');
    } finally {
      setSavingSchool(false);
    }
  };

  const handleResetSchoolToNeutral = async () => {
    if (!schoolForm) return;
    const defaults = NEUTRAL_SCHOOL_DEFAULTS[schoolForm.id];
    const shortName = defaults?.shortName ?? schoolForm.shortName;
    const primary = defaults?.primaryColor ?? '#1e3a8a';
    const accent = defaults?.accentColor ?? '#d97706';

    const resetSchool: School = {
      ...schoolForm,
      ...(defaults ?? {}),
      logoUrl: undefined,
      crestSvg: createNeutralCrestSvg(shortName, primary, accent),
      signatureUrl: createSignaturePlaceholderSvg(`Principal, ${shortName}`, primary),
      updatedAt: new Date().toISOString(),
    };

    setSavingSchool(true);
    try {
      await db.schools.put(resetSchool);
      setSchoolForm(resetSchool);
      window.dispatchEvent(new Event('nava-schools-updated'));
      await loadAllSettingsData();
      showToast('success', `${resetSchool.name} reset to neutral default branding.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to reset school.');
    } finally {
      setSavingSchool(false);
    }
  };

  // --- Categories Handlers ---
  const resetCategoryForm = () => {
    setEditingCategoryId(null);
    setCatName('');
    setCatColor('#2563eb');
    setCatIcon('Award');
    setCatDescription('');
  };

  const handleStartEditCategory = (cat: Category) => {
    setEditingCategoryId(cat.id);
    setCatName(cat.name);
    setCatColor(cat.color);
    setCatIcon(cat.icon);
    setCatDescription(cat.description);
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) {
      showToast('error', 'Category name is required.');
      return;
    }

    setSavingCategory(true);
    try {
      if (editingCategoryId) {
        const existing = categories.find((c) => c.id === editingCategoryId);
        if (existing) {
          await db.categories.put({
            ...existing,
            name: catName.trim(),
            color: catColor,
            icon: catIcon,
            description: catDescription.trim(),
          });
          showToast('success', `Updated category "${catName.trim()}".`);
        }
      } else {
        const maxOrder = categories.reduce((max, c) => Math.max(max, c.sortOrder), 0);
        const newCat: Category = {
          id: `cat-custom-${Date.now()}`,
          name: catName.trim(),
          color: catColor,
          icon: catIcon,
          description: catDescription.trim() || 'Custom achievement category',
          isDefault: false,
          sortOrder: maxOrder + 1,
        };
        await db.categories.put(newCat);
        showToast('success', `Added category "${newCat.name}".`);
      }
      resetCategoryForm();
      await loadAllSettingsData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (cat.isDefault) {
      showToast('error', 'Default categories cannot be deleted, though you can edit them.');
      return;
    }
    try {
      await db.categories.delete(cat.id);
      if (editingCategoryId === cat.id) {
        resetCategoryForm();
      }
      await loadAllSettingsData();
      showToast('success', `Deleted category "${cat.name}".`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  // --- Backup / Restore / Reset Handlers ---
  const handleDownloadFullBackup = async () => {
    setBusyDataAction(true);
    try {
      const [allSchools, allStudents, allAchievements, allCategories, allBackgrounds, allPresets] =
        await Promise.all([
          db.schools.toArray(),
          db.students.toArray(),
          db.achievements.toArray(),
          db.categories.toArray(),
          db.backgrounds.toArray(),
          db.presets.toArray(),
        ]);

      const payload: BackupPayload = {
        app: 'NavaBharathStudio',
        version: 1,
        exportedAt: new Date().toISOString(),
        tables: {
          schools: allSchools,
          students: allStudents,
          achievements: allAchievements,
          categories: allCategories,
          backgrounds: allBackgrounds,
          presets: allPresets,
        },
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `nava-studio-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      showToast('success', 'Full backup JSON downloaded.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Backup export failed.');
    } finally {
      setBusyDataAction(false);
    }
  };

  const handleSelectBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const valid = validateBackupPayload(parsed);
      if (!valid) {
        showToast(
          'error',
          'Invalid backup file. Expected Nava Studio JSON with schools, students, achievements, categories, backgrounds, and presets.'
        );
        return;
      }
      setPendingRestore({ fileName: file.name, payload: valid });
    } catch {
      showToast('error', 'Could not parse JSON backup file.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setBusyDataAction(true);
    try {
      const { tables } = pendingRestore.payload;
      await db.transaction(
        'rw',
        [
          db.schools,
          db.students,
          db.achievements,
          db.categories,
          db.backgrounds,
          db.presets,
          db.appMeta,
        ],
        async () => {
          await Promise.all([
            db.schools.clear(),
            db.students.clear(),
            db.achievements.clear(),
            db.categories.clear(),
            db.backgrounds.clear(),
            db.presets.clear(),
          ]);

          if (tables.schools.length > 0) await db.schools.bulkPut(tables.schools);
          if (tables.students.length > 0) await db.students.bulkPut(tables.students);
          if (tables.achievements.length > 0) await db.achievements.bulkPut(tables.achievements);
          if (tables.categories.length > 0) await db.categories.bulkPut(tables.categories);
          if (tables.backgrounds.length > 0) await db.backgrounds.bulkPut(tables.backgrounds);
          if (tables.presets.length > 0) await db.presets.bulkPut(tables.presets);

          await db.appMeta.put({
            key: 'seeded_v1',
            value: true,
            updatedAt: new Date().toISOString(),
          });
        }
      );

      setPendingRestore(null);
      window.dispatchEvent(new Event('nava-schools-updated'));
      await loadAllSettingsData();
      showToast('success', 'Backup restored successfully across all tables.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to restore backup.');
    } finally {
      setBusyDataAction(false);
    }
  };

  const handleConfirmFactoryReset = async () => {
    setBusyDataAction(true);
    try {
      await resetDemoData();
      setShowResetFactoryModal(false);
      window.dispatchEvent(new Event('nava-schools-updated'));
      await loadAllSettingsData();
      showToast('success', 'Database reset to factory settings and sample data re-seeded.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Factory reset failed.');
    } finally {
      setBusyDataAction(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Settings className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
            <p className="text-sm text-slate-500">
              Manage school branding, achievement categories, and full offline backups.
            </p>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'branding', label: 'School Branding', icon: Building2 },
              { id: 'categories', label: 'Categories', icon: Tag },
              { id: 'data', label: 'Backup & Reset', icon: Download },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Toast Banner */}
      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded-lg p-1 hover:bg-black/5"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* TAB 1: SCHOOL BRANDING EDITOR */}
      {activeTab === 'branding' && schoolForm && (
        <div className="space-y-6">
          {/* School Selector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Select School to Edit
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {dbSchools.map((s) => {
                const isSelected = s.id === schoolForm.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSchoolId(s.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <img
                      src={s.logoUrl || s.crestSvg}
                      alt={s.shortName}
                      className="h-11 w-11 shrink-0 rounded-lg border border-slate-100 bg-white object-contain p-1"
                    />
                    <div className="min-w-0">
                      <span
                        className="inline-block rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
                        style={{ backgroundColor: s.primaryColor }}
                      >
                        {s.shortName}
                      </span>
                      <p className="mt-1 truncate text-sm font-bold text-slate-900">{s.name}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Branding Form */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left 2 cols: Identity & Contact */}
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-900">
                  School Profile &amp; Contact Details
                </h2>
                <button
                  type="button"
                  onClick={handleResetSchoolToNeutral}
                  disabled={savingSchool}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset School to Neutral Default
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    School Full Name *
                  </label>
                  <input
                    type="text"
                    value={schoolForm.name}
                    onChange={(e) => handleSchoolFieldChange('name', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Short Name *
                  </label>
                  <input
                    type="text"
                    value={schoolForm.shortName}
                    onChange={(e) => handleSchoolFieldChange('shortName', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm uppercase focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Tagline</label>
                <input
                  type="text"
                  value={schoolForm.tagline}
                  onChange={(e) => handleSchoolFieldChange('tagline', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Address</label>
                <input
                  type="text"
                  value={schoolForm.address}
                  onChange={(e) => handleSchoolFieldChange('address', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Phone</label>
                  <input
                    type="text"
                    value={schoolForm.phone}
                    onChange={(e) => handleSchoolFieldChange('phone', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    value={schoolForm.email}
                    onChange={(e) => handleSchoolFieldChange('email', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Website
                  </label>
                  <input
                    type="text"
                    value={schoolForm.website ?? ''}
                    onChange={(e) => handleSchoolFieldChange('website', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Principal Name
                  </label>
                  <input
                    type="text"
                    value={schoolForm.principalName}
                    onChange={(e) => handleSchoolFieldChange('principalName', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Principal Title
                  </label>
                  <input
                    type="text"
                    value={schoolForm.principalTitle}
                    onChange={(e) => handleSchoolFieldChange('principalTitle', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Poster Footer Text
                </label>
                <input
                  type="text"
                  value={schoolForm.footerText}
                  onChange={(e) => handleSchoolFieldChange('footerText', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Brand Colors */}
              <div className="grid gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 sm:grid-cols-3">
                {(
                  [
                    { field: 'primaryColor', label: 'Primary Color' },
                    { field: 'secondaryColor', label: 'Secondary Color' },
                    { field: 'accentColor', label: 'Accent Color' },
                  ] as const
                ).map(({ field, label }) => (
                  <div key={field}>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      {label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={schoolForm[field]}
                        onChange={(e) => handleSchoolFieldChange(field, e.target.value)}
                        className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                      />
                      <input
                        type="text"
                        value={schoolForm[field]}
                        onChange={(e) => handleSchoolFieldChange(field, e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs uppercase focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveSchool}
                  disabled={savingSchool}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingSchool ? 'Saving...' : 'Save School Branding'}
                </button>
              </div>
            </div>

            {/* Right Col: Logo & Signature Uploads */}
            <div className="space-y-6">
              {/* Custom Logo Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-base font-bold text-slate-900">School Logo / Crest</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Upload PNG, JPG, or SVG. Used on posters, headers, and school cards.
                </p>

                <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
                  <img
                    src={schoolForm.logoUrl || schoolForm.crestSvg}
                    alt={`${schoolForm.shortName} logo preview`}
                    className="h-28 w-28 rounded-xl bg-white object-contain p-2 shadow-xs"
                  />
                  <span className="mt-2 text-xs font-medium text-slate-500">
                    {schoolForm.logoUrl ? 'Custom Uploaded Logo' : 'Neutral Default Crest'}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800">
                    <ImagePlus className="h-4 w-4" />
                    Upload Logo
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
                      onChange={handleUploadSchoolLogo}
                      className="hidden"
                    />
                  </label>
                  {schoolForm.logoUrl && (
                    <button
                      type="button"
                      onClick={() => handleSchoolFieldChange('logoUrl', undefined)}
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Use Crest
                    </button>
                  )}
                </div>
              </div>

              {/* Principal Signature Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-base font-bold text-slate-900">Principal Signature</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Upload PNG or JPG signature image (transparent PNG recommended).
                </p>

                <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
                  <img
                    src={schoolForm.signatureUrl}
                    alt="Principal signature preview"
                    className="h-20 w-full max-w-[220px] rounded-lg bg-white object-contain p-2 shadow-xs"
                  />
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800">
                    <Upload className="h-4 w-4" />
                    Upload Signature
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                      onChange={handleUploadSignature}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      handleSchoolFieldChange(
                        'signatureUrl',
                        createSignaturePlaceholderSvg(
                          `${schoolForm.principalTitle}, ${schoolForm.shortName}`,
                          schoolForm.primaryColor
                        )
                      )
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES MANAGER */}
      {activeTab === 'categories' && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Add / Edit Category Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              {editingCategoryId ? 'Edit Category' : 'Add Custom Category'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Categories organize achievements across all schools.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Category Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g., Robotics & AI"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={catColor}
                    onChange={(e) => setCatColor(e.target.value)}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                  />
                  <input
                    type="text"
                    value={catColor}
                    onChange={(e) => setCatColor(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs uppercase focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Icon</label>
                <div className="grid grid-cols-4 gap-2">
                  {CATEGORY_ICONS.map(({ name, label, Icon }) => {
                    const selected = catIcon === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setCatIcon(name)}
                        title={label}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-medium transition-all ${
                          selected
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional short description..."
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveCategory}
                  disabled={savingCategory}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {editingCategoryId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {editingCategoryId ? 'Update Category' : 'Add Category'}
                </button>
                {editingCategoryId && (
                  <button
                    type="button"
                    onClick={resetCategoryForm}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Categories List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                All Categories ({categories.length})
              </h2>
            </div>

            <div className="divide-y divide-slate-100">
              {categories.map((cat) => {
                const Icon = getIconComponent(cat.icon);
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: cat.color }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-bold text-slate-900">{cat.name}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              cat.isDefault
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {cat.isDefault ? 'Default' : 'Custom'}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-500">{cat.description}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEditCategory(cat)}
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                        title="Edit category"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {!cat.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                          title="Delete custom category"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DATA MANAGEMENT (BACKUP / RESTORE / FACTORY RESET) */}
      {activeTab === 'data' && (
        <div className="space-y-6">
          {/* Database Summary */}
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Schools', value: dbStats.schools },
              { label: 'Students', value: dbStats.students },
              { label: 'Achievements', value: dbStats.achievements },
              { label: 'Categories', value: dbStats.categories },
              { label: 'Backgrounds', value: dbStats.backgrounds },
              { label: 'Presets', value: dbStats.presets },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm"
              >
                <p className="text-2xl font-extrabold text-slate-900">{stat.value}</p>
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* One-Click Full Backup */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Download className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">One-Click Full Backup</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Export all schools, students, achievements, categories, backgrounds, and poster
                  presets into a single `.json` backup file.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadFullBackup}
                disabled={busyDataAction}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Download Backup (.json)
              </button>
            </div>

            {/* Restore Backup */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Upload className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">Restore Backup</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Upload a previously exported `.json` backup file. We validate the file structure
                  and ask for confirmation before replacing current data.
                </p>
              </div>
              <label className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800">
                <Upload className="h-4 w-4" />
                Select Backup File
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleSelectBackupFile}
                  className="hidden"
                />
              </label>
            </div>

            {/* Reset to Factory Settings */}
            <div className="flex flex-col justify-between rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">Reset to Factory Settings</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Clears all local IndexedDB data and re-seeds the 4 default schools, categories,
                  backgrounds, presets, and sample records.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowResetFactoryModal(true)}
                disabled={busyDataAction}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <AlertTriangle className="h-4 w-4" />
                Reset to Factory Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Backup Confirmation Modal */}
      {pendingRestore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Confirm Backup Restore</h3>
            <p className="mt-2 text-sm text-slate-600">
              Restoring <span className="font-semibold">{pendingRestore.fileName}</span> will
              replace all current local data with:
            </p>
            <ul className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3.5 text-xs font-medium text-slate-700">
              <li>Schools: {pendingRestore.payload.tables.schools.length}</li>
              <li>Students: {pendingRestore.payload.tables.students.length}</li>
              <li>Achievements: {pendingRestore.payload.tables.achievements.length}</li>
              <li>Categories: {pendingRestore.payload.tables.categories.length}</li>
              <li>Backgrounds: {pendingRestore.payload.tables.backgrounds.length}</li>
              <li>Presets: {pendingRestore.payload.tables.presets.length}</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                disabled={busyDataAction}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                disabled={busyDataAction}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busyDataAction ? 'Restoring...' : 'Confirm Restore'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Factory Reset Confirmation Modal */}
      {showResetFactoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h3 className="text-lg font-bold text-slate-900">Reset to Factory Settings?</h3>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              This will permanently delete all custom students, achievements, uploaded logos,
              custom categories, and presets, and re-seed the default factory data. Consider
              downloading a backup first.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetFactoryModal(false)}
                disabled={busyDataAction}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmFactoryReset}
                disabled={busyDataAction}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyDataAction ? 'Resetting...' : 'Yes, Reset Everything'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
