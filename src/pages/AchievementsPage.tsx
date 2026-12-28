import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Award,
  Building2,
  Calendar,
  Copy,
  Edit3,
  FileBadge,
  Filter,
  ImagePlus,
  MapPin,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import type {
  Achievement,
  AchievementEventType,
  AchievementLevel,
  Category,
  PageProps,
  School,
  Student,
} from '../types';
import { formatDisplayDate, parseISODate, toISODateString } from '../utils/dateUtils';

const ACHIEVEMENT_LEVELS: AchievementLevel[] = [
  'School',
  'Zonal',
  'District',
  'State',
  'National',
  'International',
];

const MONTHS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

interface AchievementFormState {
  id?: string;
  schoolId: string;
  title: string;
  eventType: AchievementEventType;
  categoryId: string;
  level: AchievementLevel;
  position: string;
  eventName: string;
  eventDate: string;
  academicYear: string;
  venue: string;
  coach: string;
  description: string;
  certificateNo: string;
  studentIds: string[];
  studentNames: string[];
  photos: string[];
}

function computeAcademicYear(dateStr: string): string {
  const parsed = parseISODate(dateStr);
  if (!parsed) {
    const now = new Date();
    const y = now.getFullYear();
    return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
  }
  const startYear = parsed.month >= 4 ? parsed.year : parsed.year - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

function extractCoachFromDescription(description: string): { coach: string; cleanDescription: string } {
  const match = /(?:^|\n)Coach\/Teacher:\s*(.+)$/i.exec(description);
  if (!match) {
    return { coach: '', cleanDescription: description };
  }
  const coach = match[1].trim();
  const cleanDescription = description.replace(/(?:^|\n)Coach\/Teacher:\s*.+$/i, '').trim();
  return { coach, cleanDescription };
}

function mergeCoachIntoDescription(description: string, coach: string): string {
  const trimmedDesc = description.trim();
  const trimmedCoach = coach.trim();
  if (!trimmedCoach) return trimmedDesc;
  return trimmedDesc ? `${trimmedDesc}\nCoach/Teacher: ${trimmedCoach}` : `Coach/Teacher: ${trimmedCoach}`;
}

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

export default function AchievementsPage({
  currentSchool,
  currentSchoolId,
  schools,
  onNavigate,
}: PageProps) {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'duplicate'>('create');
  const [form, setForm] = useState<AchievementFormState | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [manualStudentName, setManualStudentName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Achievement | null>(null);

  const loadData = useCallback(async () => {
    const [achList, stuList, catList] = await Promise.all([
      db.achievements.toArray(),
      db.students.toArray(),
      db.categories.orderBy('sortOrder').toArray(),
    ]);
    achList.sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    setAchievements(achList);
    setStudents(stuList);
    setCategories(catList);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [achList, stuList, catList] = await Promise.all([
        db.achievements.toArray(),
        db.students.toArray(),
        db.categories.orderBy('sortOrder').toArray(),
      ]);
      if (cancelled) return;
      achList.sort((a, b) => b.eventDate.localeCompare(a.eventDate));
      setAchievements(achList);
      setStudents(stuList);
      setCategories(catList);
      setLoading(false);
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const schoolMap = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of schools) {
      map.set(s.id, s);
    }
    return map;
  }, [schools]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  const filteredAchievements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return achievements.filter((item) => {
      if (currentSchoolId !== 'all') {
        if (item.schoolId !== currentSchoolId) return false;
      } else if (schoolFilter !== 'all' && item.schoolId !== schoolFilter) {
        return false;
      }

      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      if (eventTypeFilter !== 'all' && item.eventType !== eventTypeFilter) return false;

      if (monthFilter !== 'all') {
        const parsed = parseISODate(item.eventDate);
        if (!parsed || String(parsed.month).padStart(2, '0') !== monthFilter) {
          return false;
        }
      }

      if (q) {
        const haystack = [
          item.title,
          item.eventName,
          item.venue ?? '',
          item.position,
          item.categoryName,
          item.certificateNo ?? '',
          ...item.studentNames,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    achievements,
    currentSchoolId,
    schoolFilter,
    categoryFilter,
    levelFilter,
    eventTypeFilter,
    monthFilter,
    searchQuery,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    (currentSchoolId === 'all' && schoolFilter !== 'all') ||
    categoryFilter !== 'all' ||
    levelFilter !== 'all' ||
    eventTypeFilter !== 'all' ||
    monthFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setSchoolFilter('all');
    setCategoryFilter('all');
    setLevelFilter('all');
    setEventTypeFilter('all');
    setMonthFilter('all');
  };

  const openCreateModal = () => {
    const todayStr = toISODateString(new Date());
    const defaultSchoolId =
      currentSchoolId !== 'all' ? currentSchoolId : schools[0]?.id ?? 'school-nbns';
    const defaultCategoryId = categories[0]?.id ?? 'cat-sports';

    setModalMode('create');
    setForm({
      schoolId: defaultSchoolId,
      title: '',
      eventType: 'individual',
      categoryId: defaultCategoryId,
      level: 'District',
      position: '',
      eventName: '',
      eventDate: todayStr,
      academicYear: computeAcademicYear(todayStr),
      venue: '',
      coach: '',
      description: '',
      certificateNo: '',
      studentIds: [],
      studentNames: [],
      photos: [],
    });
    setStudentSearch('');
    setManualStudentName('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditOrDuplicateModal = (item: Achievement, mode: 'edit' | 'duplicate') => {
    const { coach, cleanDescription } = extractCoachFromDescription(item.description);
    const todayStr = toISODateString(new Date());

    setModalMode(mode);
    setForm({
      id: mode === 'edit' ? item.id : undefined,
      schoolId: item.schoolId,
      title: mode === 'duplicate' ? `${item.title} (Copy)` : item.title,
      eventType: item.eventType,
      categoryId: item.categoryId,
      level: item.level,
      position: item.position,
      eventName: item.eventName,
      eventDate: mode === 'duplicate' ? todayStr : item.eventDate,
      academicYear: mode === 'duplicate' ? computeAcademicYear(todayStr) : item.academicYear,
      venue: item.venue ?? '',
      coach,
      description: cleanDescription,
      certificateNo: mode === 'duplicate' ? '' : item.certificateNo ?? '',
      studentIds: [...item.studentIds],
      studentNames: [...item.studentNames],
      photos: [...item.photos],
    });
    setStudentSearch('');
    setManualStudentName('');
    setFormError(null);
    setModalOpen(true);
  };

  const modalStudents = useMemo(() => {
    if (!form) return [];
    const q = studentSearch.trim().toLowerCase();
    return students
      .filter((s) => s.schoolId === form.schoolId)
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [students, form, studentSearch]);

  const toggleStudentSelection = (student: Student) => {
    if (!form) return;
    const isSelected = form.studentIds.includes(student.id);

    if (form.eventType === 'individual') {
      if (isSelected) {
        setForm({
          ...form,
          studentIds: [],
          studentNames: [],
        });
      } else {
        setForm({
          ...form,
          studentIds: [student.id],
          studentNames: [student.name],
        });
      }
      return;
    }

    // Team event: allow multiple
    if (isSelected) {
      setForm({
        ...form,
        studentIds: form.studentIds.filter((id) => id !== student.id),
        studentNames: form.studentNames.filter((name) => name !== student.name),
      });
    } else {
      const nextNames = form.studentNames.includes(student.name)
        ? form.studentNames
        : [...form.studentNames, student.name];
      setForm({
        ...form,
        studentIds: [...form.studentIds, student.id],
        studentNames: nextNames,
      });
    }
  };

  const handleAddManualStudent = () => {
    if (!form) return;
    const trimmed = manualStudentName.trim();
    if (!trimmed) return;

    if (form.eventType === 'individual') {
      setForm({
        ...form,
        studentIds: [],
        studentNames: [trimmed],
      });
    } else if (!form.studentNames.includes(trimmed)) {
      setForm({
        ...form,
        studentNames: [...form.studentNames, trimmed],
      });
    }
    setManualStudentName('');
  };

  const handleRemoveStudentChip = (nameToRemove: string) => {
    if (!form) return;
    const matchingStudent = students.find(
      (s) => s.schoolId === form.schoolId && s.name === nameToRemove
    );
    setForm({
      ...form,
      studentNames: form.studentNames.filter((n) => n !== nameToRemove),
      studentIds: matchingStudent
        ? form.studentIds.filter((id) => id !== matchingStudent.id)
        : form.studentIds,
    });
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!form || !e.target.files?.length) return;
    const files = Array.from(e.target.files);
    try {
      const dataUrls = await Promise.all(files.map(readFileAsDataUrl));
      setForm((prev) => (prev ? { ...prev, photos: [...prev.photos, ...dataUrls] } : prev));
    } catch {
      setFormError('Could not read one or more selected images.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePullStudentPhotos = () => {
    if (!form) return;
    const selected = students.filter((s) => form.studentIds.includes(s.id) && s.photoUrl);
    if (selected.length === 0) {
      setFormError('No existing photos found for the currently selected students.');
      return;
    }
    const existingSet = new Set(form.photos);
    const newPhotos = selected
      .map((s) => s.photoUrl!)
      .filter((url) => !existingSet.has(url));

    if (newPhotos.length === 0) {
      setFormError('All selected student photos are already added.');
      return;
    }
    setFormError(null);
    setForm({
      ...form,
      photos: [...form.photos, ...newPhotos],
    });
  };

  const handleRemovePhoto = (index: number) => {
    if (!form) return;
    setForm({
      ...form,
      photos: form.photos.filter((_, idx) => idx !== index),
    });
  };

  const handleSaveAchievement = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;

    if (!form.title.trim()) {
      setFormError('Achievement title is required.');
      return;
    }
    if (!form.eventName.trim()) {
      setFormError('Event name is required.');
      return;
    }
    if (!form.eventDate) {
      setFormError('Event date is required.');
      return;
    }
    if (form.studentNames.length === 0) {
      setFormError('Please select or enter at least one student.');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const now = new Date().toISOString();
      const cat = categoryMap.get(form.categoryId);
      const existing = form.id ? achievements.find((a) => a.id === form.id) : undefined;

      const record: Achievement = {
        id: form.id ?? `ach-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        schoolId: form.schoolId,
        title: form.title.trim(),
        eventType: form.eventType,
        categoryId: form.categoryId,
        categoryName: cat?.name ?? 'Others',
        level: form.level,
        position: form.position.trim() || 'Participant',
        eventName: form.eventName.trim(),
        eventDate: form.eventDate,
        academicYear: form.academicYear.trim() || computeAcademicYear(form.eventDate),
        venue: form.venue.trim() || undefined,
        description: mergeCoachIntoDescription(form.description, form.coach),
        studentIds: form.studentIds,
        studentNames: form.studentNames,
        photos: form.photos,
        certificateNo: form.certificateNo.trim() || undefined,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await db.achievements.put(record);
      await loadData();
      setModalOpen(false);
      setForm(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save achievement.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await db.achievements.delete(deleteTarget.id);
    setDeleteTarget(null);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Achievements</h1>
            <p className="text-sm text-slate-500">
              {currentSchool ? currentSchool.name : 'All Nava Bharath Schools'} •{' '}
              {filteredAchievements.length} record{filteredAchievements.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Add Achievement
        </button>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, event, title, venue..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>

          {currentSchoolId === 'all' && (
            <select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:bg-white focus:outline-none"
              aria-label="Filter by School"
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
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:bg-white focus:outline-none"
            aria-label="Filter by Category"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:bg-white focus:outline-none"
            aria-label="Filter by Level"
          >
            <option value="all">All Levels</option>
            {ACHIEVEMENT_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-700 focus:border-slate-400 focus:bg-white focus:outline-none"
              aria-label="Filter by Event Type"
            >
              <option value="all">All Types</option>
              <option value="individual">Individual</option>
              <option value="team">Team</option>
            </select>

            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-700 focus:border-slate-400 focus:bg-white focus:outline-none"
              aria-label="Filter by Month"
            >
              <option value="all">All Months</option>
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5" />
              Showing {filteredAchievements.length} matching achievement
              {filteredAchievements.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-slate-700 hover:text-slate-900"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Achievements Grid */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading achievements...
        </div>
      ) : filteredAchievements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Trophy className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">No achievements found</h3>
          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilters
              ? 'Try adjusting your search or filter criteria.'
              : 'Click "Add Achievement" to record your first student or team honor.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredAchievements.map((item) => {
            const school = schoolMap.get(item.schoolId);
            const category = categoryMap.get(item.categoryId);
            const coverPhoto = item.photos[0];
            const { coach, cleanDescription } = extractCoachFromDescription(item.description);

            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
              >
                {/* Top Photo Strip */}
                {coverPhoto && (
                  <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                    <img
                      src={coverPhoto}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                    {item.photos.length > 1 && (
                      <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                        +{item.photos.length - 1} more photo{item.photos.length - 1 > 1 ? 's' : ''}
                      </span>
                    )}
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
                        style={{ backgroundColor: category?.color ?? '#475569' }}
                      >
                        {item.categoryName}
                      </span>
                      <span className="rounded-lg bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur-sm">
                        {item.level}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  {!coverPhoto && (
                    <div className="mb-3 flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-semibold text-white"
                        style={{ backgroundColor: category?.color ?? '#475569' }}
                      >
                        {item.categoryName}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {item.level}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {school && (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <Building2 className="h-3.5 w-3.5" />
                            {school.shortName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {item.eventType === 'team' ? (
                            <Users className="h-3 w-3" />
                          ) : (
                            <Award className="h-3 w-3" />
                          )}
                          {item.eventType === 'team' ? 'Team' : 'Individual'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <Sparkles className="h-3 w-3" />
                          {item.position}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-bold text-slate-900">{item.title}</h2>
                      <p className="text-sm font-medium text-slate-600">{item.eventName}</p>
                    </div>
                  </div>

                  {/* Students */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.studentNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                      >
                        {name}
                      </span>
                    ))}
                  </div>

                  {cleanDescription && (
                    <p className="mt-3 line-clamp-2 text-sm text-slate-600">{cleanDescription}</p>
                  )}

                  {/* Metadata */}
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDisplayDate(item.eventDate)}
                    </span>
                    {item.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {item.venue}
                      </span>
                    )}
                    {item.certificateNo && (
                      <span className="inline-flex items-center gap-1">
                        <FileBadge className="h-3.5 w-3.5" />
                        {item.certificateNo}
                      </span>
                    )}
                    {coach && <span>Coach: {coach}</span>}
                  </div>

                  {/* Actions */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => onNavigate('poster-studio', { achievementId: item.id })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                    >
                      <Palette className="h-3.5 w-3.5" />
                      Create Poster
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditOrDuplicateModal(item, 'edit')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        title="Edit achievement"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditOrDuplicateModal(item, 'duplicate')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        title="Duplicate achievement"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        title="Delete achievement"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit / Duplicate Modal */}
      {modalOpen && form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">
                {modalMode === 'edit'
                  ? 'Edit Achievement'
                  : modalMode === 'duplicate'
                    ? 'Duplicate Achievement'
                    : 'Add Achievement'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAchievement} className="flex-1 space-y-5 overflow-y-auto p-6">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {currentSchoolId === 'all' && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      School
                    </label>
                    <select
                      value={form.schoolId}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          schoolId: e.target.value,
                          studentIds: [],
                          studentNames: [],
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                    >
                      {schools.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.shortName})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Achievement Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Gold Medal — State Junior Athletics 400m"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Event Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['individual', 'team'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setForm({
                            ...form,
                            eventType: type,
                            studentIds:
                              type === 'individual' ? form.studentIds.slice(0, 1) : form.studentIds,
                            studentNames:
                              type === 'individual'
                                ? form.studentNames.slice(0, 1)
                                : form.studentNames,
                          });
                        }}
                        className={`rounded-xl border px-3 py-2 text-sm font-semibold capitalize transition ${
                          form.eventType === type
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Category
                  </label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Level
                  </label>
                  <select
                    value={form.level}
                    onChange={(e) =>
                      setForm({ ...form, level: e.target.value as AchievementLevel })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  >
                    {ACHIEVEMENT_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Position / Medal
                  </label>
                  <input
                    type="text"
                    value={form.position}
                    onChange={(e) => setForm({ ...form, position: e.target.value })}
                    placeholder="e.g., 1st Place (Gold)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Event Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.eventName}
                    onChange={(e) => setForm({ ...form, eventName: e.target.value })}
                    placeholder="e.g., State Junior Athletics Meet"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.eventDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        eventDate: e.target.value,
                        academicYear: computeAcademicYear(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Venue
                  </label>
                  <input
                    type="text"
                    value={form.venue}
                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                    placeholder="e.g., Nehru Stadium, Chennai"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Coach / Teacher
                  </label>
                  <input
                    type="text"
                    value={form.coach}
                    onChange={(e) => setForm({ ...form, coach: e.target.value })}
                    placeholder="e.g., Mr. Ramesh Kumar"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Certificate No.
                  </label>
                  <input
                    type="text"
                    value={form.certificateNo}
                    onChange={(e) => setForm({ ...form, certificateNo: e.target.value })}
                    placeholder="e.g., TN-ATH-2026-409"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    value={form.academicYear}
                    onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                    placeholder="2026-27"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Students Picker */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    {form.eventType === 'team' ? 'Team Students *' : 'Student *'}
                  </label>
                  <span className="text-xs text-slate-500">
                    {form.studentNames.length} selected
                  </span>
                </div>

                {/* Selected chips */}
                {form.studentNames.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {form.studentNames.map((name) => (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        {name}
                        <button
                          type="button"
                          onClick={() => handleRemoveStudentChip(name)}
                          className="rounded hover:bg-slate-700"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Search from db.students */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Filter school students..."
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={manualStudentName}
                      onChange={(e) => setManualStudentName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddManualStudent();
                        }
                      }}
                      placeholder="Or type name manually..."
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddManualStudent}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {modalStudents.map((stu) => {
                    const checked = form.studentIds.includes(stu.id);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => toggleStudentSelection(stu)}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                          checked
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {stu.photoUrl ? (
                          <img
                            src={stu.photoUrl}
                            alt={stu.name}
                            className="h-6 w-6 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-600">
                            {stu.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">{stu.name}</div>
                          <div className="truncate text-[11px] text-slate-500">
                            {stu.className} {stu.section} • {stu.admissionNo}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {modalStudents.length === 0 && (
                    <div className="col-span-2 py-2 text-center text-xs text-slate-500">
                      No matching students in this school. You can type names manually above.
                    </div>
                  )}
                </div>
              </div>

              {/* Photos */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Event / Student Photos
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handlePullStudentPhotos}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Pull Student Photos
                    </button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload Photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {form.photos.length > 0 ? (
                  <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                    {form.photos.map((photo, idx) => (
                      <div
                        key={`${idx}-${photo.slice(0, 32)}`}
                        className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white"
                      >
                        <img
                          src={photo}
                          alt={`Attachment ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-1 text-white opacity-90 hover:bg-rose-600"
                          title="Remove photo"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    Upload 1 group photo or multiple individual photos, or pull existing student
                    photos.
                  </p>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Description / Highlights
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Notable details, score, record, or remarks..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : modalMode === 'edit'
                      ? 'Save Changes'
                      : 'Save Achievement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Delete Achievement?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-slate-900">{deleteTarget.title}</span>? This
              action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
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
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
