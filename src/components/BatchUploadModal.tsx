import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import type { Achievement, School, Student } from '../types';
import { toISODateString } from '../utils/dateUtils';
import {
  POSTER_EXPORT_SIZES,
  type PosterExportSize,
  type StudioPosterLayout,
} from '../utils/posterLayouts';
import { renderPosterToDataUrl } from '../utils/posterRenderer';

export interface BatchUploadModalProps {
  layout: StudioPosterLayout;
  exportSize: PosterExportSize;
  mode: 'achievement' | 'birthday';
  school: School;
  onClose: () => void;
}

type MappedFieldKey =
  | 'name'
  | 'admissionNo'
  | 'className'
  | 'section'
  | 'achievement'
  | 'position'
  | 'event'
  | 'date'
  | 'dob'
  | 'photo';

interface FieldDefinition {
  key: MappedFieldKey;
  label: string;
  aliases: string[];
  modes: Array<'achievement' | 'birthday'>;
}

const FIELD_DEFINITIONS: FieldDefinition[] = [
  {
    key: 'name',
    label: 'Name',
    aliases: ['name', 'studentname', 'fullname', 'student', 'names'],
    modes: ['achievement', 'birthday'],
  },
  {
    key: 'admissionNo',
    label: 'Admission No',
    aliases: ['admissionno', 'admissionnumber', 'admno', 'admn', 'rollno', 'id', 'studentid'],
    modes: ['achievement', 'birthday'],
  },
  {
    key: 'className',
    label: 'Class',
    aliases: ['class', 'classname', 'grade', 'std', 'standard'],
    modes: ['achievement', 'birthday'],
  },
  {
    key: 'section',
    label: 'Section',
    aliases: ['section', 'sec', 'division', 'div'],
    modes: ['achievement', 'birthday'],
  },
  {
    key: 'achievement',
    label: 'Achievement',
    aliases: ['achievement', 'title', 'achievementtitle', 'award', 'description'],
    modes: ['achievement'],
  },
  {
    key: 'position',
    label: 'Position',
    aliases: ['position', 'rank', 'place', 'prize', 'medal'],
    modes: ['achievement'],
  },
  {
    key: 'event',
    label: 'Event',
    aliases: ['event', 'eventname', 'competition', 'tournament', 'category'],
    modes: ['achievement'],
  },
  {
    key: 'date',
    label: 'Date',
    aliases: ['date', 'eventdate', 'posterdate'],
    modes: ['achievement', 'birthday'],
  },
  {
    key: 'dob',
    label: 'DOB',
    aliases: ['dob', 'dateofbirth', 'birthdate', 'birthday'],
    modes: ['birthday'],
  },
  {
    key: 'photo',
    label: 'Photo',
    aliases: ['photo', 'photofilename', 'photofile', 'image', 'picture', 'avatar', 'photourl'],
    modes: ['achievement', 'birthday'],
  },
];

interface UploadedPhoto {
  fileName: string;
  stem: string;
  dataUrl: string;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

function autoMapColumns(headers: string[]): Record<MappedFieldKey, string> {
  const mapping: Record<MappedFieldKey, string> = {
    name: '',
    admissionNo: '',
    className: '',
    section: '',
    achievement: '',
    position: '',
    event: '',
    date: '',
    dob: '',
    photo: '',
  };

  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: normalizeHeader(h),
  }));

  for (const field of FIELD_DEFINITIONS) {
    const exact = normalizedHeaders.find((h) => field.aliases.includes(h.norm));
    if (exact) {
      mapping[field.key] = exact.raw;
      continue;
    }
    const partial = normalizedHeaders.find((h) =>
      field.aliases.some((alias) => h.norm.includes(alias))
    );
    if (partial) {
      mapping[field.key] = partial.raw;
    }
  }

  return mapping;
}

function normalizeCellDate(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Convert Excel serial date to YYYY-MM-DD
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const str = String(raw).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // Handle DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmy = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const d = dmy[1].padStart(2, '0');
    const m = dmy[2].padStart(2, '0');
    const y = dmy[3];
    return `${y}-${m}-${d}`;
  }

  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime())) {
    return toISODateString(dt);
  }
  return str;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(`Failed to read ${file.name}`));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'poster';
}

export function BatchUploadModal({
  layout,
  exportSize,
  mode,
  school,
  onClose,
}: BatchUploadModalProps) {
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<MappedFieldKey, string>>({
    name: '',
    admissionNo: '',
    className: '',
    section: '',
    achievement: '',
    position: '',
    event: '',
    date: '',
    dob: '',
    photo: '',
  });
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [isDraggingPhotos, setIsDraggingPhotos] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);

  const sheetInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cancelRef = useRef(false);

  const activeFields = useMemo(
    () => FIELD_DEFINITIONS.filter((f) => f.modes.includes(mode)),
    [mode]
  );

  const photoLookup = useMemo(() => {
    const byFileName = new Map<string, string>();
    const byStem = new Map<string, string>();
    for (const p of photos) {
      byFileName.set(p.fileName.toLowerCase(), p.dataUrl);
      byStem.set(p.stem.toLowerCase(), p.dataUrl);
    }
    return { byFileName, byStem };
  }, [photos]);

  const resolveRowPhoto = (row: Record<string, unknown>): string | undefined => {
    const photoVal = columnMap.photo ? String(row[columnMap.photo] ?? '').trim() : '';
    if (photoVal) {
      if (photoVal.startsWith('data:') || /^https?:\/\//i.test(photoVal)) {
        return photoVal;
      }
      const lower = photoVal.toLowerCase();
      const stem = stripExtension(lower);
      if (photoLookup.byFileName.has(lower)) return photoLookup.byFileName.get(lower);
      if (photoLookup.byStem.has(lower)) return photoLookup.byStem.get(lower);
      if (photoLookup.byStem.has(stem)) return photoLookup.byStem.get(stem);
    }

    const admVal = columnMap.admissionNo
      ? String(row[columnMap.admissionNo] ?? '').trim().toLowerCase()
      : '';
    if (admVal && photoLookup.byStem.has(admVal)) {
      return photoLookup.byStem.get(admVal);
    }

    const nameVal = columnMap.name
      ? String(row[columnMap.name] ?? '').trim().toLowerCase()
      : '';
    if (nameVal && photoLookup.byStem.has(nameVal)) {
      return photoLookup.byStem.get(nameVal);
    }

    return undefined;
  };

  const matchedPhotoCount = useMemo(() => {
    if (rows.length === 0) return 0;
    return rows.filter((r) => Boolean(resolveRowPhoto(r))).length;
  }, [rows, columnMap, photoLookup]);

  const handleDownloadSample = () => {
    const sampleRows =
      mode === 'achievement'
        ? [
            {
              'Admission No': 'NB101',
              Name: 'Aarav Sharma',
              Class: 'VIII',
              Section: 'A',
              Achievement: '1st Prize in Robotics',
              Position: '1st Place',
              Event: 'National STEM Olympiad',
              Date: toISODateString(new Date()),
              Photo: 'NB101.jpg',
            },
            {
              'Admission No': 'NB102',
              Name: 'Diya Nair',
              Class: 'IX',
              Section: 'B',
              Achievement: 'Gold Medal in 200m Sprint',
              Position: 'Gold Medal',
              Event: 'District Athletics Meet',
              Date: toISODateString(new Date()),
              Photo: 'diya_nair.png',
            },
          ]
        : [
            {
              'Admission No': 'NB101',
              Name: 'Aarav Sharma',
              Class: 'VIII',
              Section: 'A',
              DOB: '2012-05-14',
              Date: toISODateString(new Date()),
              Photo: 'NB101.jpg',
            },
            {
              'Admission No': 'NB102',
              Name: 'Diya Nair',
              Class: 'IX',
              Section: 'B',
              DOB: '2011-08-22',
              Date: toISODateString(new Date()),
              Photo: 'diya_nair.png',
            },
          ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      mode === 'achievement' ? 'Achievements' : 'Birthdays'
    );
    XLSX.writeFile(
      workbook,
      `${school.shortName || 'school'}_${mode}_batch_template.xlsx`
    );
  };

  const handleSheetUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setErrorMsg('The uploaded file contains no sheets.');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const parsed = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
      });

      const nonEmptyRows = parsed.filter((row) =>
        Object.values(row).some((val) => String(val ?? '').trim() !== '')
      );

      if (nonEmptyRows.length === 0) {
        setErrorMsg('No data rows found in the uploaded spreadsheet.');
        return;
      }

      const detectedHeaders = Object.keys(nonEmptyRows[0]);
      setFileName(file.name);
      setHeaders(detectedHeaders);
      setRows(nonEmptyRows);
      setColumnMap(autoMapColumns(detectedHeaders));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Could not parse spreadsheet: ${err.message}`
          : 'Could not parse spreadsheet.'
      );
    }
  };

  const addPhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const imageFiles = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    if (imageFiles.length === 0) return;

    const loaded = await Promise.all(
      imageFiles.map(async (file) => ({
        fileName: file.name,
        stem: stripExtension(file.name),
        dataUrl: await readFileAsDataUrl(file),
      }))
    );

    setPhotos((prev) => {
      const map = new Map<string, UploadedPhoto>();
      for (const item of prev) {
        map.set(item.fileName.toLowerCase(), item);
      }
      for (const item of loaded) {
        map.set(item.fileName.toLowerCase(), item);
      }
      return Array.from(map.values());
    });
  };

  const handlePhotoInput = async (e: ChangeEvent<HTMLInputElement>) => {
    await addPhotoFiles(e.target.files);
    e.target.value = '';
  };

  const handlePhotoDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPhotos(false);
    await addPhotoFiles(e.dataTransfer.files);
  };

  const buildRowRenderPayload = (row: Record<string, unknown>, idx: number) => {
    const getVal = (key: MappedFieldKey): string => {
      const col = columnMap[key];
      return col ? String(row[col] ?? '').trim() : '';
    };

    const nowIso = new Date().toISOString();
    const today = toISODateString(new Date());
    const name = getVal('name') || `Student ${idx + 1}`;
    const admissionNo = getVal('admissionNo') || `BATCH-${idx + 1}`;
    const className = getVal('className');
    const section = getVal('section');
    const rawDob = columnMap.dob ? normalizeCellDate(row[columnMap.dob]) : '';
    const rawDate = columnMap.date ? normalizeCellDate(row[columnMap.date]) : '';
    const photoUrl = resolveRowPhoto(row);

    const student: Student = {
      id: `batch-student-${idx}`,
      schoolId: school.id,
      admissionNo,
      name,
      className,
      section,
      dob: rawDob || today,
      gender: 'Other',
      parentName: '',
      phone: '',
      photoUrl,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const achievement: Achievement | null =
      mode === 'achievement'
        ? {
            id: `batch-ach-${idx}`,
            schoolId: school.id,
            title: getVal('achievement') || 'Outstanding Achievement',
            eventType: 'individual',
            categoryId: 'batch',
            categoryName: '',
            level: 'School',
            position: getVal('position'),
            eventName: getVal('event'),
            eventDate: rawDate || today,
            academicYear: '',
            description: '',
            studentIds: [student.id],
            studentNames: [name],
            photos: photoUrl ? [photoUrl] : [],
            createdAt: nowIso,
            updatedAt: nowIso,
          }
        : null;

    const posterDate = rawDate || rawDob || today;

    return { name, student, achievement, posterDate };
  };

  const handleExport = async (target: 'zip' | 'pdf') => {
    if (rows.length === 0 || isExporting) return;

    setErrorMsg('');
    setIsExporting(true);
    cancelRef.current = false;

    const sizeCfg = POSTER_EXPORT_SIZES[exportSize] ?? POSTER_EXPORT_SIZES['1080x1080'];
    const total = rows.length;

    try {
      const zip = target === 'zip' ? new JSZip() : null;
      const pdf =
        target === 'pdf'
          ? new jsPDF({
              orientation: sizeCfg.width > sizeCfg.height ? 'landscape' : 'portrait',
              unit: 'px',
              format: [sizeCfg.width, sizeCfg.height],
              hotfixes: ['px_scaling'],
            })
          : null;

      for (let i = 0; i < total; i++) {
        if (cancelRef.current) {
          setExportProgress(null);
          setIsExporting(false);
          return;
        }

        const { name, student, achievement, posterDate } = buildRowRenderPayload(
          rows[i],
          i
        );
        setExportProgress({
          current: i + 1,
          total,
          label: `Rendering ${i + 1} of ${total}: ${name}`,
        });

        const dataUrl = await renderPosterToDataUrl({
          layout,
          school,
          student,
          achievement,
          posterDate,
          size: exportSize,
          format: 'png',
          quality: 0.95,
        });

        if (zip) {
          const base64 = dataUrl.split(',')[1] ?? '';
          const indexPad = String(i + 1).padStart(2, '0');
          zip.file(`${indexPad}_${sanitizeFileName(name)}.png`, base64, {
            base64: true,
          });
        } else if (pdf) {
          if (i > 0) {
            pdf.addPage([sizeCfg.width, sizeCfg.height]);
          }
          pdf.addImage(dataUrl, 'PNG', 0, 0, sizeCfg.width, sizeCfg.height);
        }
      }

      if (cancelRef.current) {
        setExportProgress(null);
        setIsExporting(false);
        return;
      }

      const prefix = `${sanitizeFileName(school.shortName || 'school')}_${mode}_batch_${exportSize}`;
      if (zip) {
        setExportProgress({
          current: total,
          total,
          label: 'Packaging ZIP archive...',
        });
        const blob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${prefix}.zip`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } else if (pdf) {
        setExportProgress({
          current: total,
          total,
          label: 'Saving multi-page PDF...',
        });
        pdf.save(`${prefix}.pdf`);
      }

      setExportProgress({
        current: total,
        total,
        label: `Completed ${total} poster${total === 1 ? '' : 's'}!`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? `Batch export failed: ${err.message}` : 'Batch export failed.'
      );
      setExportProgress(null);
    } finally {
      setIsExporting(false);
    }
  };

  const progressPct = exportProgress
    ? Math.round((exportProgress.current / Math.max(1, exportProgress.total)) * 100)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="batch-upload-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 id="batch-upload-title" className="text-lg font-bold text-slate-900 dark:text-zinc-100">
                Batch Poster Generator ({mode === 'achievement' ? 'Achievement' : 'Birthday'})
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Using current layout &bull; {POSTER_EXPORT_SIZES[exportSize]?.label ?? exportSize} &bull;{' '}
                {school.shortName || school.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              cancelRef.current = true;
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            aria-label="Close batch modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Step 1: Upload Spreadsheet + Download Sample */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  1. Upload Spreadsheet (.xlsx, .xls, .csv)
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Each row becomes one poster rendered with the active template.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSample}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Sample {mode === 'achievement' ? 'Achievement' : 'Birthday'} Template
                </button>
                <button
                  type="button"
                  onClick={() => sheetInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {fileName ? 'Replace File' : 'Upload Excel / CSV'}
                </button>
                <input
                  ref={sheetInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleSheetUpload}
                  className="hidden"
                />
              </div>
            </div>

            {fileName && (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="font-semibold">{fileName}</span>
                <span>&bull;</span>
                <span>
                  {rows.length} row{rows.length === 1 ? '' : 's'} loaded
                </span>
                <span>&bull;</span>
                <span>{headers.length} columns detected</span>
              </div>
            )}

            {errorMsg && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Step 2: Column Mapping */}
          {headers.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                2. Map Spreadsheet Columns
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                Common columns are auto-mapped. Adjust any dropdown if your sheet uses different headers.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {activeFields.map((field) => (
                  <label key={field.key} className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      {field.label}
                    </span>
                    <select
                      value={columnMap[field.key]}
                      onChange={(e) =>
                        setColumnMap((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                    >
                      <option value="">(Not Mapped)</option>
                      {headers.map((header) => (
                        <option key={header} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Optional Multi-File Photo Drop/Upload */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  3. Match Student Photos (Optional)
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Drop or select multiple photos. Matched automatically by Photo filename or Admission No.
                </p>
              </div>
              {photos.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPhotos([])}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Photos ({photos.length})
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPhotos(true);
              }}
              onDragLeave={() => setIsDraggingPhotos(false)}
              onDrop={handlePhotoDrop}
              onClick={() => photoInputRef.current?.click()}
              className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
                isDraggingPhotos
                  ? 'border-blue-600 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/30'
                  : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-slate-100/70 dark:border-zinc-700 dark:bg-zinc-950/50 dark:hover:border-blue-500 dark:hover:bg-zinc-800/70'
              }`}
            >
              <ImageIcon className="h-6 w-6 text-slate-400 dark:text-zinc-500" />
              <p className="mt-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200">
                Click or drag &amp; drop student photos here
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                Example: <code className="rounded bg-slate-200/70 px-1 dark:bg-zinc-800 dark:text-zinc-200">NB101.jpg</code> matches Admission No{' '}
                <code className="rounded bg-slate-200/70 px-1 dark:bg-zinc-800 dark:text-zinc-200">NB101</code> or Photo column{' '}
                <code className="rounded bg-slate-200/70 px-1 dark:bg-zinc-800 dark:text-zinc-200">NB101.jpg</code>
              </p>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoInput}
                className="hidden"
              />
            </div>

            {photos.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-zinc-400">
                <span>
                  {photos.length} photo{photos.length === 1 ? '' : 's'} loaded
                </span>
                {rows.length > 0 && (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Matched {matchedPhotoCount} of {rows.length} rows
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Preview Table (first 5 rows) */}
          {rows.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Preview ({Math.min(5, rows.length)} of {rows.length} rows)
                </h3>
              </div>
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                      <th className="py-2 pr-3 font-semibold">#</th>
                      <th className="py-2 pr-3 font-semibold">Name</th>
                      <th className="py-2 pr-3 font-semibold">Class</th>
                      <th className="py-2 pr-3 font-semibold">
                        {mode === 'achievement' ? 'Achievement / Event' : 'DOB'}
                      </th>
                      <th className="py-2 font-semibold">Photo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {rows.slice(0, 5).map((row, idx) => {
                      const name = columnMap.name ? String(row[columnMap.name] ?? '') : '';
                      const cls = [
                        columnMap.className ? String(row[columnMap.className] ?? '') : '',
                        columnMap.section ? String(row[columnMap.section] ?? '') : '',
                      ]
                        .filter(Boolean)
                        .join(' - ');
                      const detail =
                        mode === 'achievement'
                          ? [
                              columnMap.achievement
                                ? String(row[columnMap.achievement] ?? '')
                                : '',
                              columnMap.event ? String(row[columnMap.event] ?? '') : '',
                            ]
                              .filter(Boolean)
                              .join(' • ')
                          : columnMap.dob
                            ? normalizeCellDate(row[columnMap.dob])
                            : '';
                      const matchedPhoto = resolveRowPhoto(row);
                      return (
                        <tr key={idx} className="text-slate-700 dark:text-zinc-300">
                          <td className="py-2 pr-3 text-slate-400 dark:text-zinc-500">{idx + 1}</td>
                          <td className="py-2 pr-3 font-medium">{name || '—'}</td>
                          <td className="py-2 pr-3">{cls || '—'}</td>
                          <td className="py-2 pr-3">{detail || '—'}</td>
                          <td className="py-2">
                            {matchedPhoto ? (
                              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                                <img
                                  src={matchedPhoto}
                                  alt=""
                                  className="h-6 w-6 rounded-full object-cover"
                                />
                                Matched
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-zinc-500">None</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Export Progress Bar */}
          {exportProgress && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-900 dark:text-blue-200">
                <span className="flex items-center gap-2">
                  {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin text-blue-700 dark:text-blue-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                  {exportProgress.label}
                </span>
                <span>{progressPct}%</span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-blue-200/80 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-blue-700 transition-all duration-200 dark:bg-blue-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-950/60">
          <button
            type="button"
            onClick={() => {
              cancelRef.current = true;
              onClose();
            }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            {isExporting ? 'Cancel' : 'Close'}
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={rows.length === 0 || isExporting}
              onClick={() => void handleExport('zip')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <Archive className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              Export ZIP (PNGs)
            </button>
            <button
              type="button"
              disabled={rows.length === 0 || isExporting}
              onClick={() => void handleExport('pdf')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileText className="h-4 w-4" />
              Export Multi-Page PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BatchUploadModal;
