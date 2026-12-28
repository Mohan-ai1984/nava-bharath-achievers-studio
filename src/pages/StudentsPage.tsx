import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { db } from '../db/database';
import type { Gender, PageProps, School, Student } from '../types';
import { formatDisplayDate } from '../utils/dateUtils';

interface StudentFormState {
  id?: string;
  schoolId: string;
  name: string;
  admissionNo: string;
  className: string;
  section: string;
  dob: string;
  gender: Gender;
  parentName: string;
  phone: string;
  house: string;
  notes: string;
  photoUrl?: string;
}

interface ParsedImportRow {
  rowIndex: number;
  schoolRaw: string;
  schoolId: string | null;
  schoolLabel: string;
  name: string;
  admissionNo: string;
  className: string;
  section: string;
  dobRaw: string;
  dobISO: string | null;
  photoFileName: string;
  matchedPhotoFile: File | null;
  gender: Gender;
  parentName: string;
  phone: string;
  errors: string[];
  warnings: string[];
}

const TEMPLATE_COLUMNS = [
  'School',
  'Name',
  'Admission Number',
  'Class',
  'Section',
  'Date of Birth',
  'Photo File Name',
  'Gender',
  'Parent Name',
  'Phone',
];

async function resizeImageToDataUrl(file: File, maxSize = 400, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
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
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2035 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function toISOParts(year: number, month: number, day: number): string | null {
  if (!isValidCalendarDate(year, month, day)) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseExcelOrTextDate(raw: unknown): { iso: string | null; rawDisplay: string } {
  if (raw === null || raw === undefined || raw === '') {
    return { iso: null, rawDisplay: '' };
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const iso = toISOParts(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
    return { iso, rawDisplay: iso ?? String(raw) };
  }

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const iso = toISOParts(parsed.y, parsed.m, parsed.d);
      return { iso, rawDisplay: iso ?? String(raw) };
    }
    return { iso: null, rawDisplay: String(raw) };
  }

  const str = String(raw).trim();
  if (!str) return { iso: null, rawDisplay: '' };

  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(str);
  if (ymd) {
    const iso = toISOParts(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
    return { iso, rawDisplay: str };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(str);
  if (dmy) {
    const iso = toISOParts(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
    return { iso, rawDisplay: str };
  }

  // Numeric string Excel serial
  if (/^\d{4,6}(\.\d+)?$/.test(str)) {
    const num = Number(str);
    const parsed = XLSX.SSF.parse_date_code(num);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const iso = toISOParts(parsed.y, parsed.m, parsed.d);
      return { iso, rawDisplay: str };
    }
  }

  return { iso: null, rawDisplay: str };
}

function normalizeGender(raw: unknown): Gender {
  const val = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (val === 'f' || val === 'female' || val === 'girl') return 'Female';
  if (val === 'm' || val === 'male' || val === 'boy') return 'Male';
  if (val === 'other') return 'Other';
  return 'Male';
}

function getCell(row: Record<string, unknown>, keys: string[]): unknown {
  const entries = Object.entries(row);
  for (const target of keys) {
    const found = entries.find(([k]) => k.trim().toLowerCase() === target.toLowerCase());
    if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
      return found[1];
    }
  }
  return '';
}

function matchSchool(
  schoolRaw: string,
  schools: School[],
  fallbackSchool: School | null
): { school: School | null; usedFallback: boolean } {
  const clean = schoolRaw.trim().toLowerCase();
  if (!clean) {
    return fallbackSchool
      ? { school: fallbackSchool, usedFallback: true }
      : { school: null, usedFallback: false };
  }

  const exact = schools.find(
    (s) =>
      s.id.toLowerCase() === clean ||
      s.shortName.toLowerCase() === clean ||
      s.name.toLowerCase() === clean
  );
  if (exact) return { school: exact, usedFallback: false };

  const partial = schools.find(
    (s) => s.name.toLowerCase().includes(clean) || clean.includes(s.shortName.toLowerCase())
  );
  return { school: partial ?? null, usedFallback: false };
}

export default function StudentsPage({ currentSchool, currentSchoolId, schools }: PageProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');

  // Quick photo upload ref
  const quickPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [quickPhotoTargetId, setQuickPhotoTargetId] = useState<string | null>(null);

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [savingStudent, setSavingStudent] = useState(false);
  const [form, setForm] = useState<StudentFormState>({
    schoolId: currentSchool?.id ?? schools[0]?.id ?? '',
    name: '',
    admissionNo: '',
    className: '',
    section: '',
    dob: '',
    gender: 'Male',
    parentName: '',
    phone: '',
    house: '',
    notes: '',
  });

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  // Import Modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [photoFolderMap, setPhotoFolderMap] = useState<Map<string, File>>(new Map());
  const [photoFolderCount, setPhotoFolderCount] = useState(0);
  const [importRows, setImportRows] = useState<ParsedImportRow[]>([]);
  const [importing, setImporting] = useState(false);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const list =
        currentSchoolId === 'all'
          ? await db.students.toArray()
          : await db.students.where('schoolId').equals(currentSchoolId).toArray();
      list.sort((a, b) => a.name.localeCompare(b.name));
      setStudents(list);
    } finally {
      setLoading(false);
    }
  }, [currentSchoolId]);

  useEffect(() => {
    void loadStudents();
    setSchoolFilter('all');
    setClassFilter('all');
  }, [loadStudents]);

  const schoolMap = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of schools) map.set(s.id, s);
    return map;
  }, [schools]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    for (const stu of students) {
      if (currentSchoolId === 'all' && schoolFilter !== 'all' && stu.schoolId !== schoolFilter) {
        continue;
      }
      if (stu.className) set.add(stu.className);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [students, currentSchoolId, schoolFilter]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((stu) => {
      if (currentSchoolId === 'all' && schoolFilter !== 'all' && stu.schoolId !== schoolFilter) {
        return false;
      }
      if (classFilter !== 'all' && stu.className !== classFilter) {
        return false;
      }
      if (!q) return true;
      return (
        stu.name.toLowerCase().includes(q) ||
        stu.admissionNo.toLowerCase().includes(q) ||
        stu.className.toLowerCase().includes(q) ||
        stu.section.toLowerCase().includes(q)
      );
    });
  }, [students, currentSchoolId, schoolFilter, classFilter, searchQuery]);

  // --- Quick Inline Photo Upload ---
  const triggerQuickPhotoUpload = (studentId: string) => {
    setQuickPhotoTargetId(studentId);
    quickPhotoInputRef.current?.click();
  };

  const handleQuickPhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = quickPhotoTargetId;
    setQuickPhotoTargetId(null);
    if (!file || !targetId) return;

    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const existing = await db.students.get(targetId);
      if (!existing) return;
      await db.students.put({
        ...existing,
        photoUrl: dataUrl,
        updatedAt: new Date().toISOString(),
      });
      await loadStudents();
      showToast('success', `Updated photo for ${existing.name}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to upload photo.');
    }
  };

  // --- Add / Edit Modal ---
  const openAddModal = () => {
    setForm({
      schoolId: currentSchool?.id ?? schools[0]?.id ?? '',
      name: '',
      admissionNo: '',
      className: '',
      section: '',
      dob: '',
      gender: 'Male',
      parentName: '',
      phone: '',
      house: '',
      notes: '',
      photoUrl: undefined,
    });
    setModalOpen(true);
  };

  const openEditModal = (stu: Student) => {
    setForm({
      id: stu.id,
      schoolId: stu.schoolId,
      name: stu.name,
      admissionNo: stu.admissionNo,
      className: stu.className,
      section: stu.section,
      dob: stu.dob,
      gender: stu.gender,
      parentName: stu.parentName,
      phone: stu.phone,
      house: stu.house ?? '',
      notes: stu.notes ?? '',
      photoUrl: stu.photoUrl,
    });
    setModalOpen(true);
  };

  const handleModalPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to process photo.');
    }
  };

  const handleSaveStudent = async () => {
    if (!form.schoolId || !form.name.trim() || !form.admissionNo.trim() || !form.className.trim() || !form.dob) {
      showToast('error', 'Please fill School, Name, Admission Number, Class, and Date of Birth.');
      return;
    }

    setSavingStudent(true);
    try {
      const now = new Date().toISOString();
      const existing = form.id ? await db.students.get(form.id) : undefined;
      const record: Student = {
        id: form.id ?? `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        schoolId: form.schoolId,
        name: form.name.trim(),
        admissionNo: form.admissionNo.trim(),
        className: form.className.trim(),
        section: form.section.trim() || 'A',
        dob: form.dob,
        gender: form.gender,
        parentName: form.parentName.trim(),
        phone: form.phone.trim(),
        house: form.house.trim() || undefined,
        notes: form.notes.trim() || undefined,
        photoUrl: form.photoUrl,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await db.students.put(record);
      setModalOpen(false);
      await loadStudents();
      showToast('success', `${form.id ? 'Updated' : 'Added'} ${record.name}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save student.');
    } finally {
      setSavingStudent(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await db.students.delete(deleteTarget.id);
      showToast('success', `Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await loadStudents();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete student.');
    }
  };

  // --- Download Excel Template ---
  const handleDownloadTemplate = () => {
    const sampleShort = currentSchool?.shortName ?? schools[0]?.shortName ?? 'NBNS';
    const sampleShort2 = currentSchool?.shortName ?? schools[1]?.shortName ?? sampleShort;

    const rows = [
      TEMPLATE_COLUMNS,
      [
        sampleShort,
        'Ananya Sharma',
        `${sampleShort}-2026-101`,
        'Grade 8',
        'A',
        '2013-05-14',
        'ananya.jpg',
        'Female',
        'Rajesh Sharma',
        '9876543210',
      ],
      [
        sampleShort2,
        'Rohan Karthik',
        `${sampleShort2}-2026-102`,
        'Grade 10',
        'B',
        '19/08/2011',
        'rohan.png',
        'Male',
        'Karthik Subramanian',
        '9842212345',
      ],
    ];

    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = [
      { wch: 12 },
      { wch: 22 },
      { wch: 18 },
      { wch: 12 },
      { wch: 10 },
      { wch: 15 },
      { wch: 18 },
      { wch: 10 },
      { wch: 22 },
      { wch: 15 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Students');
    XLSX.writeFile(wb, 'nava-students-import-template.xlsx');
    showToast('success', 'Downloaded Excel template (nava-students-import-template.xlsx).');
  };

  // --- Excel + Photo Folder Import ---
  const matchPhotoInMap = useCallback(
    (photoName: string, map: Map<string, File>): File | null => {
      const clean = photoName.trim().toLowerCase();
      if (!clean) return null;
      if (map.has(clean)) return map.get(clean) ?? null;

      // Fallback: match without extension if staff omitted .jpg/.png
      const baseClean = clean.replace(/\.[^.]+$/, '');
      for (const [key, file] of map.entries()) {
        const keyBase = key.replace(/\.[^.]+$/, '');
        if (keyBase === baseClean) return file;
      }
      return null;
    },
    []
  );

  const reevaluateImportPhotos = useCallback(
    (rows: ParsedImportRow[], map: Map<string, File>): ParsedImportRow[] => {
      return rows.map((row) => {
        const matched = row.photoFileName ? matchPhotoInMap(row.photoFileName, map) : null;
        const warnings = row.warnings.filter((w) => !w.startsWith('Photo "'));
        if (row.photoFileName && !matched) {
          warnings.push(
            `Photo "${row.photoFileName}" not found in uploaded folder (you can upload manually later).`
          );
        }
        return {
          ...row,
          matchedPhotoFile: matched,
          warnings,
        };
      });
    },
    [matchPhotoInMap]
  );

  const handleUploadPhotoFolder = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const nextMap = new Map(photoFolderMap);
    let added = 0;
    for (const file of Array.from(files)) {
      if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(file.name)) {
        nextMap.set(file.name.toLowerCase(), file);
        added += 1;
      }
    }
    e.target.value = '';
    setPhotoFolderMap(nextMap);
    setPhotoFolderCount(nextMap.size);
    setImportRows((prev) => reevaluateImportPhotos(prev, nextMap));
    showToast('success', `Loaded ${added} photo(s) for matching (${nextMap.size} total).`);
  };

  const handleSelectExcelFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        showToast('error', 'The uploaded file has no sheets.');
        return;
      }
      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        raw: true,
        defval: '',
      });

      if (rawRows.length === 0) {
        showToast('error', 'No data rows found in the spreadsheet.');
        return;
      }

      const parsed: ParsedImportRow[] = rawRows.map((row, idx) => {
        const schoolRaw = String(getCell(row, ['School', 'School Code', 'Campus'])).trim();
        const name = String(getCell(row, ['Name', 'Student Name', 'Full Name'])).trim();
        const admissionNo = String(
          getCell(row, ['Admission Number', 'Admission No', 'AdmissionNo', 'Adm No'])
        ).trim();
        const className = String(getCell(row, ['Class', 'Grade', 'ClassName'])).trim();
        const section = String(getCell(row, ['Section', 'Sec'])).trim() || 'A';
        const dobCell = getCell(row, ['Date of Birth', 'DOB', 'Birth Date', 'Birthdate']);
        const photoFileName = String(
          getCell(row, ['Photo File Name', 'Photo Filename', 'Photo', 'PhotoFile'])
        ).trim();
        const genderRaw = getCell(row, ['Gender', 'Sex']);
        const parentName = String(
          getCell(row, ['Parent Name', 'Father Name', 'Mother Name', 'Guardian'])
        ).trim();
        const phone = String(getCell(row, ['Phone', 'Mobile', 'Contact'])).trim();

        const errors: string[] = [];
        const warnings: string[] = [];

        const { school: matchedSchool } = matchSchool(schoolRaw, schools, currentSchool);
        if (!matchedSchool) {
          errors.push(
            schoolRaw ? `Unknown school "${schoolRaw}"` : 'School is required in All Schools mode'
          );
        }

        if (!name) errors.push('Missing Name');
        if (!admissionNo) errors.push('Missing Admission Number');
        if (!className) errors.push('Missing Class');

        const { iso: dobISO, rawDisplay: dobRaw } = parseExcelOrTextDate(dobCell);
        if (!dobRaw) {
          errors.push('Missing Date of Birth');
        } else if (!dobISO) {
          errors.push(`Invalid Date of Birth "${dobRaw}"`);
        }

        const matchedPhotoFile = photoFileName
          ? matchPhotoInMap(photoFileName, photoFolderMap)
          : null;
        if (photoFileName && !matchedPhotoFile) {
          warnings.push(
            `Photo "${photoFileName}" not found in uploaded folder (you can upload manually later).`
          );
        }

        return {
          rowIndex: idx + 2, // 1-indexed header + row
          schoolRaw,
          schoolId: matchedSchool?.id ?? null,
          schoolLabel: matchedSchool?.shortName ?? (schoolRaw || '—'),
          name,
          admissionNo,
          className,
          section,
          dobRaw,
          dobISO,
          photoFileName,
          matchedPhotoFile,
          gender: normalizeGender(genderRaw),
          parentName,
          phone,
          errors,
          warnings,
        };
      });

      setImportFileName(file.name);
      setImportRows(parsed);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to parse spreadsheet.');
    }
  };

  const importSummary = useMemo(() => {
    let valid = 0;
    let withWarnings = 0;
    let withErrors = 0;
    for (const r of importRows) {
      if (r.errors.length > 0) {
        withErrors += 1;
      } else {
        valid += 1;
        if (r.warnings.length > 0) withWarnings += 1;
      }
    }
    return { valid, withWarnings, withErrors, total: importRows.length };
  }, [importRows]);

  const handleConfirmImport = async () => {
    const validRows = importRows.filter((r) => r.errors.length === 0 && r.schoolId && r.dobISO);
    if (validRows.length === 0) {
      showToast('error', 'No valid rows to import.');
      return;
    }

    setImporting(true);
    try {
      const now = new Date().toISOString();
      const existingAll = await db.students.toArray();
      const byAdmKey = new Map<string, Student>();
      for (const s of existingAll) {
        byAdmKey.set(`${s.schoolId}::${s.admissionNo.toLowerCase()}`, s);
      }

      const toSave: Student[] = [];
      for (const row of validRows) {
        const key = `${row.schoolId}::${row.admissionNo.toLowerCase()}`;
        const existing = byAdmKey.get(key);
        let photoUrl = existing?.photoUrl;
        if (row.matchedPhotoFile) {
          photoUrl = await resizeImageToDataUrl(row.matchedPhotoFile);
        }

        toSave.push({
          id: existing?.id ?? `stu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          schoolId: row.schoolId!,
          admissionNo: row.admissionNo,
          name: row.name,
          className: row.className,
          section: row.section,
          dob: row.dobISO!,
          gender: row.gender,
          parentName: row.parentName,
          phone: row.phone,
          photoUrl,
          house: existing?.house,
          notes: existing?.notes,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        });
      }

      await db.students.bulkPut(toSave);
      setImportModalOpen(false);
      setImportRows([]);
      setImportFileName(null);
      await loadStudents();
      showToast(
        'success',
        `Imported ${toSave.length} student(s)${
          importSummary.withErrors > 0 ? ` (${importSummary.withErrors} invalid rows skipped)` : ''
        }.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to import students.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Hidden quick photo input */}
      <input
        ref={quickPhotoInputRef}
        type="file"
        accept="image/*"
        onChange={handleQuickPhotoChange}
        className="hidden"
      />

      {/* Header & Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Students Directory</h1>
            <p className="text-sm text-slate-500">
              {currentSchool ? currentSchool.name : 'All Schools'} • {filteredStudents.length} of{' '}
              {students.length} students
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-slate-500" />
            Download Excel Template
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Import from Excel
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800"
          >
            <UserPlus className="h-4 w-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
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
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, admission number, class, or section..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        {currentSchoolId === 'all' && (
          <select
            value={schoolFilter}
            onChange={(e) => setSchoolFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            <option value="all">All Schools</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortName} — {s.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
        >
          <option value="all">All Classes</option>
          {availableClasses.map((cls) => (
            <option key={cls} value={cls}>
              {cls}
            </option>
          ))}
        </select>
      </div>

      {/* Directory Grid */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading students...
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">No students match your filter</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search, adding a student manually, or importing from Excel.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredStudents.map((stu) => {
            const stuSchool = schoolMap.get(stu.schoolId);
            return (
              <div
                key={stu.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex items-start gap-4">
                  {/* Photo + Quick Upload overlay */}
                  <div className="relative shrink-0">
                    {stu.photoUrl ? (
                      <img
                        src={stu.photoUrl}
                        alt={stu.name}
                        className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-lg font-bold text-slate-400">
                        {stu.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => triggerQuickPhotoUpload(stu.id)}
                      title="Upload Photo"
                      className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-white bg-slate-900 text-white shadow-sm hover:bg-blue-700"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {stuSchool && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: stuSchool.primaryColor }}
                        >
                          {stuSchool.shortName}
                        </span>
                      )}
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                        {stu.admissionNo}
                      </span>
                    </div>

                    <h3 className="mt-1.5 truncate text-base font-bold text-slate-900">
                      {stu.name}
                    </h3>
                    <p className="text-xs font-medium text-slate-600">
                      {stu.className} — Section {stu.section} • {stu.gender}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-slate-400">
                      Date of Birth
                    </span>
                    <span className="font-semibold text-slate-800">
                      {formatDisplayDate(stu.dob)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-slate-400">
                      Parent / Phone
                    </span>
                    <span className="block truncate font-semibold text-slate-800">
                      {stu.parentName || '—'}
                    </span>
                    {stu.phone && <span className="text-[11px] text-slate-500">{stu.phone}</span>}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => triggerQuickPhotoUpload(stu.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Upload Photo
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(stu)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(stu)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT STUDENT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {form.id ? 'Edit Student' : 'Add New Student'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {/* Photo Upload Row */}
              <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                {form.photoUrl ? (
                  <img
                    src={form.photoUrl}
                    alt="Student preview"
                    className="h-20 w-20 rounded-xl border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400">
                    <Camera className="h-7 w-7" />
                  </div>
                )}
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-800">Student Photo</p>
                  <p className="text-xs text-slate-500">
                    Automatically resized &amp; compressed for fast offline posters.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                      <Upload className="h-3.5 w-3.5" />
                      Choose Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleModalPhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {form.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, photoUrl: undefined }))}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">School *</label>
                  <select
                    value={form.schoolId}
                    onChange={(e) => setForm((p) => ({ ...p, schoolId: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shortName} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Admission Number *
                  </label>
                  <input
                    type="text"
                    value={form.admissionNo}
                    onChange={(e) => setForm((p) => ({ ...p, admissionNo: e.target.value }))}
                    placeholder="e.g., NBNS-2026-101"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Student full name"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value as Gender }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Class *</label>
                  <input
                    type="text"
                    value={form.className}
                    onChange={(e) => setForm((p) => ({ ...p, className: e.target.value }))}
                    placeholder="e.g., Grade 10"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Section</label>
                  <input
                    type="text"
                    value={form.section}
                    onChange={(e) => setForm((p) => ({ ...p, section: e.target.value }))}
                    placeholder="e.g., A"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setForm((p) => ({ ...p, dob: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Parent / Guardian Name
                  </label>
                  <input
                    type="text"
                    value={form.parentName}
                    onChange={(e) => setForm((p) => ({ ...p, parentName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveStudent}
                disabled={savingStudent}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {savingStudent ? 'Saving...' : form.id ? 'Save Changes' : 'Add Student'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Delete Student?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to remove <span className="font-bold">{deleteTarget.name}</span>{' '}
              ({deleteTarget.admissionNo}) from the directory?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
              >
                Delete Student
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT FROM EXCEL MODAL */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Import Students from Excel / CSV
                </h2>
                <p className="text-xs text-slate-500">
                  Supports .xlsx, .xls, and .csv. Dates accepted: YYYY-MM-DD, DD/MM/YYYY, or Excel
                  date serials.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Step 1 & 2 Controls */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Step 1 • Spreadsheet File
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {importFileName ? (
                      <span>
                        Loaded: <strong className="text-slate-900">{importFileName}</strong>
                      </span>
                    ) : (
                      'Upload .xlsx, .xls, or .csv matching the template.'
                    )}
                  </p>
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800">
                    <FileSpreadsheet className="h-4 w-4" />
                    Choose Excel / CSV File
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleSelectExcelFile}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Step 2 • Upload Photo Folder (Optional)
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {photoFolderCount > 0
                      ? `${photoFolderCount} photo(s) ready for filename matching.`
                      : 'Optional: select a folder or multiple photos. Missing photos are non-blocking warnings.'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => folderInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <FolderOpen className="h-4 w-4" />
                      Select Photo Folder
                    </button>
                    <input
                      ref={folderInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      {...({ webkitdirectory: '' } as Record<string, string>)}
                      onChange={handleUploadPhotoFolder}
                      className="hidden"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                      <ImagePlus className="h-4 w-4" />
                      Select Photo Files
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUploadPhotoFolder}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Validation Summary */}
              {importRows.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs font-semibold">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                      Total Rows: {importSummary.total}
                    </span>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                      Ready to Import: {importSummary.valid}
                    </span>
                    {importSummary.withWarnings > 0 && (
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-700">
                        Non-blocking Warnings: {importSummary.withWarnings}
                      </span>
                    )}
                    {importSummary.withErrors > 0 && (
                      <span className="rounded-lg bg-red-50 px-2.5 py-1 text-red-700">
                        Errors (Skipped): {importSummary.withErrors}
                      </span>
                    )}
                  </div>

                  {/* Preview Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-3 py-2.5">Row</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">School</th>
                          <th className="px-3 py-2.5">Name</th>
                          <th className="px-3 py-2.5">Adm. No</th>
                          <th className="px-3 py-2.5">Class</th>
                          <th className="px-3 py-2.5">DOB</th>
                          <th className="px-3 py-2.5">Photo</th>
                          <th className="px-3 py-2.5">Validation Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {importRows.map((row) => {
                          const hasError = row.errors.length > 0;
                          const hasWarning = !hasError && row.warnings.length > 0;
                          return (
                            <tr
                              key={row.rowIndex}
                              className={
                                hasError
                                  ? 'bg-red-50/50'
                                  : hasWarning
                                    ? 'bg-amber-50/40'
                                    : ''
                              }
                            >
                              <td className="px-3 py-2.5 font-mono text-slate-500">
                                {row.rowIndex}
                              </td>
                              <td className="px-3 py-2.5">
                                {hasError ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                                    Error
                                  </span>
                                ) : hasWarning ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                    Warning
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                    Valid
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-slate-700">
                                {row.schoolLabel}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-slate-900">
                                {row.name || '—'}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-600">
                                {row.admissionNo || '—'}
                              </td>
                              <td className="px-3 py-2.5 text-slate-700">
                                {row.className ? `${row.className} ${row.section}` : '—'}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-700">
                                {row.dobISO ?? (row.dobRaw || '—')}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">
                                {row.matchedPhotoFile ? (
                                  <span className="font-semibold text-emerald-700">
                                    Matched ({row.matchedPhotoFile.name})
                                  </span>
                                ) : (
                                  row.photoFileName || '—'
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                {row.errors.length > 0 && (
                                  <p className="font-semibold text-red-700">
                                    {row.errors.join(' • ')}
                                  </p>
                                )}
                                {row.warnings.length > 0 && (
                                  <p className="text-amber-700">{row.warnings.join(' • ')}</p>
                                )}
                                {row.errors.length === 0 && row.warnings.length === 0 && (
                                  <span className="text-emerald-700">OK</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4">
              <p className="text-xs text-slate-500">
                Existing students with the same School + Admission Number will be updated.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={importing || importSummary.valid === 0}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {importing
                    ? 'Importing...'
                    : `Confirm Import (${importSummary.valid} Students)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
