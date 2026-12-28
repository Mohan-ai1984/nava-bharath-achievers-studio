import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  HelpCircle,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import DemoGuideModal from './components/DemoGuideModal';
import {
  createNeutralCrestSvg,
  createSignaturePlaceholderSvg,
  db,
  ensureSeeded,
} from './db/database';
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
  const [principalName, setPrincipalName] = useState(school.principalName);
  const [principalTitle, setPrincipalTitle] = useState(school.principalTitle);
  const [primaryColor, setPrimaryColor] = useState(school.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(school.secondaryColor);
  const [accentColor, setAccentColor] = useState(school.accentColor);
  const [logoUrl, setLogoUrl] = useState(school.logoUrl || '');
  const [signatureUrl, setSignatureUrl] = useState(school.signatureUrl);
  const [saving, setSaving] = useState(false);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    setLogoUrl(dataUrl);
  };

  const handleSignatureUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    setSignatureUrl(dataUrl);
  };

  const handleResetNeutral = () => {
    setLogoUrl('');
    setSignatureUrl(
      createSignaturePlaceholderSvg(
        `${principalTitle || 'Principal'}, ${shortName || school.shortName}`,
        primaryColor
      )
    );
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
        principalName: principalName.trim(),
        principalTitle: principalTitle.trim() || 'Principal',
        primaryColor,
        secondaryColor,
        accentColor,
        crestSvg: createNeutralCrestSvg(
          shortName.trim() || school.shortName,
          primaryColor,
          accentColor
        ),
        logoUrl: logoUrl || undefined,
        signatureUrl:
          signatureUrl ||
          createSignaturePlaceholderSvg(
            `${principalTitle.trim() || 'Principal'}, ${shortName.trim() || school.shortName}`,
            primaryColor
          ),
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src={logoUrl || school.crestSvg}
              alt={shortName}
              className="h-12 w-auto max-w-[160px] rounded-lg border border-slate-200 bg-white object-contain p-1"
            />
            <div>
              <h2 className="text-lg font-bold text-slate-900">School Branding</h2>
              <p className="text-xs text-slate-500">
                Customize logo, signature, colors, and details used on posters.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                School Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Short Code
              </label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Principal Name
              </label>
              <input
                type="text"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Principal Title
              </label>
              <input
                type="text"
                value={principalTitle}
                onChange={(e) => setPrincipalTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Colors */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Primary Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-2.5 py-1.5">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="text-xs font-mono text-slate-600">{primaryColor}</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Secondary Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-2.5 py-1.5">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="text-xs font-mono text-slate-600">{secondaryColor}</span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Accent Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-2.5 py-1.5">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="text-xs font-mono text-slate-600">{accentColor}</span>
              </div>
            </div>
          </div>

          {/* Logo & Signature Uploads */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">School Logo / Crest</span>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <img
                  src={logoUrl || school.crestSvg}
                  alt="School logo preview"
                  className="h-14 w-14 rounded-lg border border-slate-200 bg-white object-contain p-1"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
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

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Principal Signature</span>
                <button
                  type="button"
                  onClick={handleResetNeutral}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
              <div className="flex items-center gap-3">
                <img
                  src={signatureUrl}
                  alt="Signature preview"
                  className="h-14 w-28 rounded-lg border border-slate-200 bg-white object-contain p-1"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5" />
                  Upload Signature
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSignatureUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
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

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        await ensureSeeded();
        const loadedSchools = await db.schools.toArray();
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
        const refreshed = await db.schools.toArray();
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-700" />
          <p className="text-base font-medium text-slate-700">
            Preparing Nava Bharath Achievers Studio...
          </p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-red-700">Database Initialization Error</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
        </div>
      </div>
    );
  }

  // --- Click-to-Enter School Selector (4 Schools, NO Password) ---
  if (!currentSchoolId || !currentSchool) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 px-4 py-12 sm:px-8">
        <div className="mx-auto max-w-4xl">
          <header className="mb-10 text-center">
            <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-1.5 text-sm font-semibold text-blue-800 shadow-xs">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Nava Bharath Group of Schools
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Nava Bharath Achievers Studio
            </h1>
            <p className="mt-2 text-base text-slate-600">
              Select a school below to open Poster Studio immediately.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setDemoGuideOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100"
              >
                <HelpCircle className="h-4 w-4 text-blue-700" />
                How to Use (Demo Guide)
              </button>
            </div>
          </header>

          <div className="grid gap-5 sm:grid-cols-2">
            {schools.map((school) => (
              <button
                key={school.id}
                type="button"
                onClick={() => setCurrentSchoolId(school.id)}
                className="group relative flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <div
                  className="absolute inset-x-0 top-0 h-1.5 rounded-t-2xl"
                  style={{ backgroundColor: school.primaryColor }}
                />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-16 flex-1 items-center rounded-xl border border-slate-100 bg-white px-3 py-1.5">
                    <img
                      src={school.logoUrl || school.crestSvg}
                      alt={`${school.name} logo`}
                      className="max-h-12 w-auto max-w-full object-contain"
                    />
                  </div>
                  <ChevronRight className="h-6 w-6 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-700" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block rounded-md px-2.5 py-0.5 text-xs font-bold tracking-wide text-white"
                      style={{ backgroundColor: school.primaryColor }}
                    >
                      {school.shortName}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-500">
                      {school.tagline}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900 group-hover:text-blue-700">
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
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={currentSchool.logoUrl || currentSchool.crestSvg}
              alt={currentSchool.shortName}
              className="h-10 w-auto max-w-[160px] shrink-0 rounded-lg border border-slate-200 bg-white object-contain px-2 py-1"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                  Nava Bharath Achievers Studio
                </span>
                <span
                  className="hidden rounded-md px-2 py-0.5 text-[11px] font-bold text-white sm:inline-block"
                  style={{ backgroundColor: currentSchool.primaryColor }}
                >
                  {currentSchool.shortName}
                </span>
              </div>
              <p className="truncate text-xs font-medium text-slate-500">{currentSchool.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDemoGuideOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              <HelpCircle className="h-4 w-4 text-blue-700" />
              Demo &amp; Guide
            </button>

            <button
              type="button"
              onClick={() => setBrandingOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              <Palette className="h-4 w-4 text-blue-700" />
              School Branding
            </button>

            <button
              type="button"
              onClick={() => setCurrentSchoolId(null)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Switch School
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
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
