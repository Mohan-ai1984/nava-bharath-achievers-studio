import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import JSZip from 'jszip';
import {
  Building2,
  Cake,
  Calendar,
  Download,
  Loader2,
  Palette,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { db } from '../db/database';
import type { PageProps, PosterPreset, School, Student } from '../types';
import {
  formatDisplayDate,
  formatMonthDay,
  getBirthdayForYear,
  getDaysUntilBirthday,
  getUpcomingAge,
  isBirthdayInNextDays,
  isBirthdayToday,
  parseISODate,
  toISODateString,
} from '../utils/dateUtils';
import { renderBirthdayPosterToDataUrl } from '../utils/posterRenderer';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '');
}

export default function BirthdaysPage({
  currentSchool,
  currentSchoolId,
  schools,
  onNavigate,
}: PageProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [presets, setPresets] = useState<PosterPreset[]>([]);
  const [loading, setLoading] = useState(true);

  const [todayStr] = useState<string>(() => toISODateString(new Date()));
  const [referenceDateStr, setReferenceDateStr] = useState<string>(todayStr);

  // ZIP export state
  const [exportingZip, setExportingZip] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Photo upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTargetStudentId, setUploadTargetStudentId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [stuList, presetList] = await Promise.all([
          db.students.toArray(),
          db.presets.where('posterType').equals('birthday').toArray(),
        ]);
        if (!cancelled) {
          setStudents(stuList);
          setPresets(presetList);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const referenceDate = useMemo(() => {
    const parsed = parseISODate(referenceDateStr) ?? parseISODate(todayStr);
    if (!parsed) return new Date(2026, 0, 1);
    return new Date(parsed.year, parsed.month - 1, parsed.day);
  }, [referenceDateStr, todayStr]);

  const schoolMap = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of schools) {
      map.set(s.id, s);
    }
    return map;
  }, [schools]);

  const scopedStudents = useMemo(() => {
    if (currentSchoolId === 'all') return students;
    return students.filter((s) => s.schoolId === currentSchoolId);
  }, [students, currentSchoolId]);

  const todaysBirthdays = useMemo(() => {
    return scopedStudents
      .filter((s) => isBirthdayToday(s.dob, referenceDate))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [scopedStudents, referenceDate]);

  const upcomingBirthdays = useMemo(() => {
    return scopedStudents
      .filter((s) => isBirthdayInNextDays(s.dob, 7, referenceDate, false))
      .map((student) => ({
        student,
        daysUntil: getDaysUntilBirthday(student.dob, referenceDate) ?? 99,
      }))
      .sort((a, b) => a.daysUntil - b.daysUntil || a.student.name.localeCompare(b.student.name));
  }, [scopedStudents, referenceDate]);

  const triggerPhotoUpload = (studentId: string) => {
    setUploadTargetStudentId(studentId);
    fileInputRef.current?.click();
  };

  const handlePhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetStudentId;
    e.target.value = '';
    setUploadTargetStudentId(null);

    if (!file || !targetId) return;

    const dataUrl = await readFileAsDataUrl(file);
    await db.students.update(targetId, {
      photoUrl: dataUrl,
      updatedAt: new Date().toISOString(),
    });
    setStudents((prev) =>
      prev.map((s) => (s.id === targetId ? { ...s, photoUrl: dataUrl } : s))
    );
  };

  const handleDownloadAllZip = async () => {
    if (todaysBirthdays.length === 0) return;

    setExportingZip(true);
    setExportError(null);
    setExportProgress(`Preparing 0/${todaysBirthdays.length}...`);

    try {
      const zip = new JSZip();

      for (let i = 0; i < todaysBirthdays.length; i += 1) {
        const student = todaysBirthdays[i];
        const school = schoolMap.get(student.schoolId) ?? schools[0];
        if (!school) continue;

        const preset =
          presets.find((p) => p.schoolId === student.schoolId) ??
          presets.find((p) => !p.schoolId) ??
          presets[0];

        if (!preset) {
          throw new Error('No birthday poster preset found in the database.');
        }

        setExportProgress(`Rendering ${i + 1}/${todaysBirthdays.length}: ${student.name}`);

        const dataUrl = await renderBirthdayPosterToDataUrl({
          student,
          school,
          preset,
          size: '1080x1080',
          format: 'png',
        });

        const base64 = dataUrl.split(',')[1];
        if (!base64) continue;

        const fileName = `${sanitizeFilename(school.shortName)}_${sanitizeFilename(student.name)}_${referenceDateStr}.png`;
        zip.file(fileName, base64, { base64: true });
      }

      setExportProgress('Creating ZIP archive...');
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `birthday-posters-${referenceDateStr}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to generate birthday posters ZIP.'
      );
    } finally {
      setExportingZip(false);
      setExportProgress(null);
    }
  };

  const isDateOverridden = referenceDateStr !== todayStr;

  const renderStudentCard = (student: Student, daysUntil?: number) => {
    const school = schoolMap.get(student.schoolId);
    const turningAge = getUpcomingAge(student.dob, referenceDate);
    const celebrationDate = getBirthdayForYear(student.dob, referenceDate.getFullYear());
    const celebrationIso = celebrationDate ? toISODateString(celebrationDate) : student.dob;
    const isTodayCard = daysUntil === undefined || daysUntil === 0;

    return (
      <div
        key={student.id}
        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
      >
        <div className="flex items-start gap-4">
          {/* Student Photo */}
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.name}
                className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-xs font-bold text-slate-500">
                {student.name.slice(0, 2).toUpperCase()}
              </div>
            )}

            {!student.photoUrl && (
              <button
                type="button"
                onClick={() => triggerPhotoUpload(student.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-3 w-3" />
                Upload Photo
              </button>
            )}
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {isTodayCard ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                  <Sparkles className="h-3 w-3" />
                  Today
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  {daysUntil === 1 ? 'Tomorrow' : `In ${daysUntil} days`} •{' '}
                  {formatMonthDay(celebrationIso)}
                </span>
              )}
              {turningAge !== null && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Turns {turningAge}
                </span>
              )}
            </div>

            <h3 className="mt-1.5 truncate text-base font-bold text-slate-900">{student.name}</h3>
            <p className="text-sm font-medium text-slate-600">
              {student.className} - {student.section}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              {school && (
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Building2 className="h-3.5 w-3.5" />
                  {school.shortName}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                DOB: {formatDisplayDate(student.dob)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => onNavigate('poster-studio', { studentId: student.id })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-pink-700"
          >
            <Palette className="h-3.5 w-3.5" />
            Make Poster
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Hidden input for inline photo upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoFileChange}
        className="hidden"
      />

      {/* Header & Date Override */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-pink-50 text-pink-600">
            <Cake className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Birthdays</h1>
            <p className="text-sm text-slate-500">
              {currentSchool ? currentSchool.name : 'All Nava Bharath Schools'} •{' '}
              {formatDisplayDate(referenceDateStr)}
              {isDateOverridden ? ' (Preview Date)' : ' (Today)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Calendar className="h-4 w-4 text-slate-500" />
            <label htmlFor="birthday-date-override" className="text-xs font-semibold text-slate-600">
              Date Override:
            </label>
            <input
              id="birthday-date-override"
              type="date"
              value={referenceDateStr}
              onChange={(e) => {
                if (e.target.value) setReferenceDateStr(e.target.value);
              }}
              className="bg-transparent text-sm font-semibold text-slate-900 focus:outline-none"
            />
            {isDateOverridden && (
              <button
                type="button"
                onClick={() => setReferenceDateStr(todayStr)}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-100"
                title="Reset to today's date"
              >
                <RotateCcw className="h-3 w-3" />
                Today
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={exportingZip || todaysBirthdays.length === 0}
            onClick={handleDownloadAllZip}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exportingZip ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exportingZip
              ? exportProgress ?? 'Generating ZIP...'
              : `Download All Today's Posters (ZIP)`}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {exportError}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading student birthdays...
        </div>
      ) : (
        <>
          {/* Today's Birthdays */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Today&apos;s Birthdays ({todaysBirthdays.length})
              </h2>
              <span className="text-xs text-slate-500">
                Feb 29 birthdays are celebrated on Feb 28 in non-leap years
              </span>
            </div>

            {todaysBirthdays.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No student birthdays on {formatDisplayDate(referenceDateStr)}.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {todaysBirthdays.map((stu) => renderStudentCard(stu, 0))}
              </div>
            )}
          </section>

          {/* Next 7 Days */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              Next 7 Days ({upcomingBirthdays.length})
            </h2>

            {upcomingBirthdays.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No upcoming birthdays in the next 7 days.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {upcomingBirthdays.map(({ student, daysUntil }) =>
                  renderStudentCard(student, daysUntil)
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
