import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  HelpCircle,
  Moon,
  Palette,
  Save,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import DemoGuideModal from './components/DemoGuideModal';
import { createNeutralCrestSvg, db, ensureSeeded } from './db/database';
import PosterStudioPage from './pages/PosterStudioPage';
import type { NavRoute, PageProps, School } from './types';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

interface SchoolBrandingModalProps {
  school: School;
  onClose: () => void;
  onSaved: (updated: School) => void;
}

function SchoolBrandingModal({ school, onClose, onSaved }: SchoolBrandingModalProps) {
  const [name, setName] = useState(school.name);
  const [shortName, setShortName] = useState(school.shortName);
  const [tagline, setTagline] = useState(school.tagline);
  const [address, setAddress] = useState(school.address);
  const [phone, setPhone] = useState(school.phone);
  const [email, setEmail] = useState(school.email);
  const [website, setWebsite] = useState(school.website || '');
  const [primaryColor, setPrimaryColor] = useState(school.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(school.secondaryColor);
  const [accentColor, setAccentColor] = useState(school.accentColor);
  const [logoUrl, setLogoUrl] = useState(school.logoUrl || '');
  const [saving, setSaving] = useState(false);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    setLogoUrl(dataUrl);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated: School = {
        ...school,
        name: name.trim() || school.name,
        shortName: shortName.trim() || school.shortName,
        tagline: tagline.trim(),
        address: address.trim(),
        phone: phone.trim(),
        email: email.trim(),
        website: website.trim() || undefined,
        primaryColor,
        secondaryColor,
        accentColor,
        crestSvg: createNeutralCrestSvg(
          shortName.trim() || school.shortName,
          primaryColor,
          accentColor
        ),
        logoUrl: logoUrl || undefined,
        updatedAt: new Date().toISOString(),
      };
      await db.schools.put(updated);
      window.dispatchEvent(new Event('nava-schools-updated'));
      onSaved(updated);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 dark:bg-black/70 dark:backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <img
              src={logoUrl || school.crestSvg}
              alt={shortName}
              className="h-12 w-auto max-w-[160px] rounded-lg border border-slate-200 bg-white object-contain p-1 dark:border-zinc-700"
            />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100">School Branding</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Customize logo, colors, and school details used on posters.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                School Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Short Code
              </label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">Website</label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Colors */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Primary Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-800">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-slate-600 dark:text-zinc-300">{primaryColor}</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Secondary Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-800">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-slate-600 dark:text-zinc-300">{secondaryColor}</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Accent Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-800">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-slate-600 dark:text-zinc-300">{accentColor}</span>
              </div>
            </div>
          </div>

          {/* Logo Upload */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">School Logo / Crest</span>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                >
                  Remove
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <img
                src={logoUrl || school.crestSvg}
                alt="School logo preview"
                className="h-14 w-auto max-w-[200px] rounded-lg border border-slate-200 bg-white object-contain p-1 dark:border-zinc-700"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700">
                <Upload className="h-3.5 w-3.5" />
                Upload Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Branding'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [currentSchoolId, setCurrentSchoolId] = useState<string | null>(null);
  const [brandingOpen, setBrandingOpen] = useState(false);
  const [demoGuideOpen, setDemoGuideOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('nava-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('nava-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    let cancelled = false;

const SCHOOL_ORDER = ['school-nbns', 'school-nbis', 'school-nbms', 'school-nbrs'];

function sortSchools(list: School[]): School[] {
  return [...list].sort((a, b) => {
    const idxA = SCHOOL_ORDER.indexOf(a.id);
    const idxB = SCHOOL_ORDER.indexOf(b.id);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.name.localeCompare(b.name);
  });
}

    async function init() {
      try {
        await ensureSeeded();
        const loadedSchools = sortSchools(await db.schools.toArray());
        if (!cancelled) {
          setSchools(loadedSchools);
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to initialize database.');
          setReady(true);
        }
      }
    }

    void init();

    const handleSchoolsUpdated = async () => {
      try {
        const refreshed = sortSchools(await db.schools.toArray());
        if (!cancelled) {
          setSchools(refreshed);
        }
      } catch {
        // Ignore refresh error if DB is mid-transaction
      }
    };

    window.addEventListener('nava-schools-updated', handleSchoolsUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener('nava-schools-updated', handleSchoolsUpdated);
    };
  }, []);

  const currentSchool = useMemo(() => {
    if (!currentSchoolId) return null;
    return schools.find((s) => s.id === currentSchoolId) ?? null;
  }, [schools, currentSchoolId]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-700 dark:border-zinc-800 dark:border-t-blue-500" />
          <p className="text-base font-medium text-slate-700 dark:text-zinc-300">
            Preparing Nava Bharath Achievers Studio...
          </p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-zinc-950">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-900/60 dark:bg-zinc-900">
          <h1 className="text-lg font-bold text-red-700 dark:text-red-400">Database Initialization Error</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-zinc-300">{loadError}</p>
        </div>
      </div>
    );
  }

  // --- Click-to-Enter School Selector (4 Schools, NO Password) ---
  if (!currentSchoolId || !currentSchool) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 px-4 py-12 sm:px-8 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900">
        <div className="mx-auto max-w-4xl">
          <header className="mb-10 text-center">
            <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-1.5 text-sm font-semibold text-blue-800 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-blue-400">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Nava Bharath Group of Schools
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-zinc-100">
              Nava Bharath Achievers Studio
            </h1>
            <p className="mt-2 text-base text-slate-600 dark:text-zinc-400">
              Select a school below to open Poster Studio immediately.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setDemoGuideOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <HelpCircle className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                How to Use (Demo Guide)
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-slate-700" />
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>
          </header>

          <div className="grid gap-5 sm:grid-cols-2">
            {schools.map((school) => (
              <button
                key={school.id}
                type="button"
                onClick={() => setCurrentSchoolId(school.id)}
                className="group relative flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
              >
                <div
                  className="absolute inset-x-0 top-0 h-1.5 rounded-t-2xl"
                  style={{ backgroundColor: school.primaryColor }}
                />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-16 flex-1 items-center rounded-xl border border-slate-100 bg-white px-3 py-1.5 dark:border-zinc-800">
                    <img
                      src={school.logoUrl || school.crestSvg}
                      alt={`${school.name} logo`}
                      className="max-h-12 w-auto max-w-full object-contain"
                    />
                  </div>
                  <ChevronRight className="h-6 w-6 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-700 dark:text-zinc-500 dark:group-hover:text-zinc-200" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block rounded-md px-2.5 py-0.5 text-xs font-bold tracking-wide text-white"
                      style={{ backgroundColor: school.primaryColor }}
                    >
                      {school.shortName}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-500 dark:text-zinc-400">
                      {school.tagline}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900 group-hover:text-blue-700 dark:text-zinc-100 dark:group-hover:text-blue-400">
                    {school.name}
                  </h2>
                </div>
              </button>
            ))}
          </div>
        </div>

        {demoGuideOpen && (
          <DemoGuideModal isOnSchoolSelector onClose={() => setDemoGuideOpen(false)} />
        )}
      </div>
    );
  }

  const handleNavigate: PageProps['onNavigate'] = (_route: NavRoute) => {
    // Streamlined to Poster Studio only
  };

  // --- Poster Studio Only Layout with Compact Top Header ---
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <img
              src={currentSchool.logoUrl || currentSchool.crestSvg}
              alt={currentSchool.shortName}
              className="h-8 w-auto max-w-[110px] shrink-0 rounded-lg border border-slate-200 bg-white object-contain px-1.5 py-0.5 sm:h-10 sm:max-w-[160px] sm:px-2 sm:py-1 dark:border-zinc-700"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-xs font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-zinc-100">
                  Nava Bharath Studio
                </span>
                <span
                  className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white sm:px-2 sm:text-[11px]"
                  style={{ backgroundColor: currentSchool.primaryColor }}
                >
                  {currentSchool.shortName}
                </span>
              </div>
              <p className="hidden truncate text-xs font-medium text-slate-500 sm:block dark:text-zinc-400">
                {currentSchool.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-100 sm:rounded-xl sm:p-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDemoGuideOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:gap-2 sm:rounded-xl sm:px-3.5 sm:py-2 sm:text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              title="Demo & Guide"
            >
              <HelpCircle className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              <span className="hidden sm:inline">Demo &amp; Guide</span>
              <span className="sm:hidden">Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setBrandingOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:gap-2 sm:rounded-xl sm:px-3.5 sm:py-2 sm:text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              title="School Branding"
            >
              <Palette className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              <span className="hidden sm:inline">School Branding</span>
              <span className="sm:hidden">Brand</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentSchoolId(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:gap-2 sm:rounded-xl sm:px-3.5 sm:py-2 sm:text-sm dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              title="Switch School"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span className="hidden sm:inline">Switch School</span>
              <span className="sm:hidden">Switch</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-2.5 sm:p-6">
        <PosterStudioPage
          currentSchoolId={currentSchoolId}
          currentSchool={currentSchool}
          schools={schools}
          onNavigate={handleNavigate}
        />
      </main>

      {brandingOpen && (
        <SchoolBrandingModal
          school={currentSchool}
          onClose={() => setBrandingOpen(false)}
          onSaved={(updated) => {
            setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
            setBrandingOpen(false);
          }}
        />
      )}

      {demoGuideOpen && <DemoGuideModal onClose={() => setDemoGuideOpen(false)} />}
    </div>
  );
}
