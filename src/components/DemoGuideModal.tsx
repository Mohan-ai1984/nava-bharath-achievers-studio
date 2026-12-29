import { useState } from 'react';
import {
  BookmarkCheck,
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  HelpCircle,
  LayoutTemplate,
  Sparkles,
  Trophy,
  X,
  ZoomIn,
} from 'lucide-react';

interface DemoStep {
  number: number;
  title: string;
  summary: string;
  bullets: string[];
  tip: string;
  icon: typeof Building2;
  accentBg: string;
  accentText: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    number: 1,
    title: 'Pick Your School',
    summary:
      'Click any of the 4 Nava Bharath schools on the welcome screen—no password is required.',
    bullets: [
      'Each school’s official banner logo, tagline, and brand colors load automatically.',
      'You can switch schools anytime using the "Switch School" button in the top bar.',
      'Need to update a school logo or colors? Click "School Branding" in the top bar.',
    ],
    tip: 'Your branding changes are saved automatically in your browser so you only set them once.',
    icon: Building2,
    accentBg: 'bg-blue-50',
    accentText: 'text-blue-700',
  },
  {
    number: 2,
    title: 'Choose Achievement or Birthday',
    summary:
      'Use the mode toggle at the top of Poster Studio to switch between Achievement and Birthday posters.',
    bullets: [
      'Achievement Mode is great for individual awards, Olympiads, sports medals, and team trophies.',
      'Birthday Mode opens with the Nava Bharath Official Birthday template by default.',
      'Everything updates live on the 1080×1080 Square canvas as you switch.',
    ],
    tip: 'Square (1080×1080) is ideal for WhatsApp, Instagram, and school notice boards.',
    icon: Trophy,
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-700',
  },
  {
    number: 3,
    title: 'Enter Details & Upload Photo(s)',
    summary:
      'Open the Details & Photos tab to type student info and upload photos directly—no separate setup needed.',
    bullets: [
      'Type Student Name(s), Class & Section, Event/Title, Position, and Date (auto-filled with today).',
      'Click Upload Photo to add a student portrait or event photo.',
      'For team achievements, upload multiple photos—they automatically line up in a single horizontal row.',
    ],
    tip: 'In Birthday mode, use the Poster Date field to format the birthday date as DD.MM.YYYY.',
    icon: Camera,
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
  },
  {
    number: 4,
    title: 'Zoom & Position the Photo',
    summary:
      'Frame the student’s face cleanly inside the photo box using the simple Zoom and Position sliders.',
    bullets: [
      'Use Zoom (100%–300%) to enlarge the photo if the student looks too far away.',
      'Use Left ↔ Right and Up ↕ Down sliders to center the face inside the frame.',
      'Click Reset anytime to return the photo to its centered default.',
    ],
    tip: 'The exact framing you see in the live preview is what gets exported to PNG, JPG, and PDF.',
    icon: ZoomIn,
    accentBg: 'bg-purple-50',
    accentText: 'text-purple-700',
  },
  {
    number: 5,
    title: 'Customize Layout & Background',
    summary:
      'Switch templates in Layouts, pick or upload a background in Background, and adjust items on the canvas.',
    bullets: [
      'Choose from built-in Achievement and Birthday layouts with one click.',
      'Pick a built-in background (Sports, Academics, Birthday, General) or upload your own image.',
      'Click any text, photo, or logo on the 1080×1080 canvas to drag, resize, or restyle it.',
    ],
    tip: 'Long student names automatically shrink to fit cleanly without getting cut off.',
    icon: LayoutTemplate,
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-700',
  },
  {
    number: 6,
    title: 'Save as School Default',
    summary:
      'In the Presets tab, save your favorite design and set it as the default for your school.',
    bullets: [
      'Give your layout a clear name (for example, "NBNS Annual Sports Gold").',
      'Click "Set as Default" so it loads automatically next time you open Poster Studio for that school.',
      'You can also duplicate, rename, or export/import presets as .json files.',
    ],
    tip: 'Set one default for Achievement mode and one for Birthday mode to save time every morning.',
    icon: BookmarkCheck,
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-700',
  },
  {
    number: 7,
    title: 'Download & Share',
    summary:
      'Click PNG, JPG, or PDF to download print-quality posters ready for WhatsApp, social media, or printing.',
    bullets: [
      'PNG gives crisp, lossless quality for WhatsApp and social media.',
      'JPG creates smaller files for quick sharing.',
      'PDF exports a print-ready document (Square 1080×1080, 4:5, 9:16, A4, or A3).',
    ],
    tip: 'You are all set! Click "Start Practicing" below to jump straight into Poster Studio.',
    icon: Download,
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
  },
];

interface DemoGuideModalProps {
  onClose: () => void;
  isOnSchoolSelector?: boolean;
}

export default function DemoGuideModal({ onClose, isOnSchoolSelector = false }: DemoGuideModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const step = DEMO_STEPS[stepIndex];
  const StepIcon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === DEMO_STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-guide-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="demo-guide-title" className="text-lg font-bold text-slate-900 dark:text-zinc-100">
                Staff Learning Guide — Quick Demo
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Step {step.number} of {DEMO_STEPS.length} • Plain-English walkthrough
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            aria-label="Close guide"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clickable Step Pills (1-7) */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-6 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          {DEMO_STEPS.map((item, idx) => {
            const active = idx === stepIndex;
            const completed = idx < stepIndex;
            return (
              <button
                key={item.number}
                type="button"
                onClick={() => setStepIndex(idx)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-blue-700 text-white shadow-xs'
                    : completed
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400 dark:hover:bg-emerald-900/60'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                <span>{item.number}.</span>
                <span className="hidden sm:inline">{item.title.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Step Body */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${step.accentBg} ${step.accentText}`}
            >
              <StepIcon className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Step {step.number} of {DEMO_STEPS.length}
              </div>
              <h3 className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-zinc-100">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">{step.summary}</p>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            {step.bullets.map((bullet, i) => (
              <div key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-zinc-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{bullet}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Tip:</strong> {step.tip}
            </span>
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              disabled={isFirst}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(DEMO_STEPS.length - 1, i + 1))}
              disabled={isLast}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-800"
          >
            <Sparkles className="h-4 w-4" />
            {isOnSchoolSelector ? 'Got It — Pick a School' : 'Start Practicing'}
          </button>
        </div>
      </div>
    </div>
  );
}
