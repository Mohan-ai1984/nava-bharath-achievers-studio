import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Archive,
  ArrowDown,
  ArrowUp,
  Cake,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Undo2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { db } from '../db/database';
import type {
  Achievement,
  BackgroundCategory,
  BackgroundItem,
  PageProps,
  PosterElement,
  PosterPreset,
  PosterType,
  School,
  Student,
} from '../types';
import { formatMonthDay, isBirthdayToday, toISODateString } from '../utils/dateUtils';
import {
  ACHIEVEMENT_LAYOUTS,
  BACKGROUND_CATEGORIES,
  BIRTHDAY_LAYOUTS,
  BUILT_IN_BACKGROUNDS,
  POSTER_EXPORT_SIZES,
  cloneLayout,
  reflowLayoutToSize,
  type PosterExportSize,
  type StudioPosterLayout,
} from '../utils/posterLayouts';
import { BatchUploadModal } from '../components/BatchUploadModal';
import { removePhotoBackground } from '../utils/backgroundRemoval';
import {
  collectPosterPhotos,
  computeFittedFontSize,
  renderAchievementPosterToDataUrl,
  renderBirthdayPosterToDataUrl,
  renderPosterToDataUrl,
  resolveTextTokens,
} from '../utils/posterRenderer';

type StudioMode = 'achievement' | 'birthday';
type LeftTab = 'details' | 'layouts' | 'background' | 'presets';

interface DragState {
  elementId: string;
  action: 'move' | 'resize-nw' | 'resize-ne' | 'resize-sw' | 'resize-se';
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
}

const FONT_FAMILIES = [
  { label: 'Modern Sans', value: 'system-ui, sans-serif' },
  { label: 'Classic Serif', value: 'Georgia, serif' },
  { label: 'Display Impact', value: 'Impact, Charcoal, sans-serif' },
  { label: 'Trebuchet', value: '"Trebuchet MS", sans-serif' },
  { label: 'Monospace', value: '"Courier New", monospace' },
  { label: 'Running: Dancing Script', value: '"Dancing Script", "Brush Script MT", cursive' },
  { label: 'Running: Great Vibes', value: '"Great Vibes", "Segoe Script", cursive' },
  { label: 'Running: Pacifico', value: '"Pacifico", "Brush Script MT", cursive' },
  { label: 'Running: Caveat', value: '"Caveat", "Segoe Script", cursive' },
  { label: 'Running: Brush Script', value: '"Brush Script MT", "Segoe Script", Georgia, serif' },
];

const QUICK_TOKENS_ACHIEVEMENT = [
  { label: 'Student(s)', token: '{{studentNames}}' },
  { label: 'Title', token: '{{achievementTitle}}' },
  { label: 'Event', token: '{{eventName}}' },
  { label: 'Level/Pos', token: '{{eventMeta}}' },
  { label: 'School', token: '{{schoolName}}' },
  { label: 'Date', token: '{{eventDate}}' },
];

const QUICK_TOKENS_BIRTHDAY = [
  { label: 'Student', token: '{{studentName}}' },
  { label: 'Class', token: '{{studentClass}}' },
  { label: 'Birthday', token: '{{studentDob}}' },
  { label: 'Age', token: '{{upcomingAge}}' },
  { label: 'School', token: '{{schoolName}}' },
  { label: 'Tagline', token: '{{schoolTagline}}' },
];

function defaultMetaKey(schoolId: string, mode: StudioMode): string {
  return `default_preset_${schoolId}_${mode}`;
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'poster';
}

export default function PosterStudioPage({
  currentSchoolId,
  currentSchool,
  schools,
  selectedAchievementId,
  selectedStudentId,
  posterDraftPresetId,
}: PageProps) {
  // Core data from IndexedDB
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [presets, setPresets] = useState<PosterPreset[]>([]);
  const [customBackgrounds, setCustomBackgrounds] = useState<BackgroundItem[]>([]);
  const [defaultPresetIds, setDefaultPresetIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Studio state
  const [mode, setMode] = useState<StudioMode>(
    selectedStudentId && !selectedAchievementId ? 'birthday' : 'achievement'
  );
  const [activeAchievementId, setActiveAchievementId] = useState<string>(
    selectedAchievementId ?? ''
  );
  const [activeStudentId, setActiveStudentId] = useState<string>(
    selectedStudentId ?? ''
  );
  const [activeLayoutId, setActiveLayoutId] = useState<string>(ACHIEVEMENT_LAYOUTS[0].id);
  const [layout, _setLayout] = useState<StudioPosterLayout>(() =>
    cloneLayout(ACHIEVEMENT_LAYOUTS[0].layout)
  );
  const [undoStack, setUndoStack] = useState<StudioPosterLayout[]>([]);
  const [redoStack, setRedoStack] = useState<StudioPosterLayout[]>([]);
  const dragStartLayoutRef = useRef<StudioPosterLayout | null>(null);

  const setLayout = useCallback(
    (updater: StudioPosterLayout | ((prev: StudioPosterLayout) => StudioPosterLayout)) => {
      _setLayout((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (next !== prev) {
          setUndoStack((stack) => [...stack.slice(-29), prev]);
          setRedoStack([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      _setLayout((current) => {
        setRedoStack((r) => [...r.slice(-29), current]);
        return previous;
      });
      return stack.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const next = stack[stack.length - 1];
      _setLayout((current) => {
        setUndoStack((u) => [...u.slice(-29), current]);
        return next;
      });
      return stack.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>('details');
  const [bgCategoryFilter, setBgCategoryFilter] = useState<BackgroundCategory | 'All'>('All');

  // Standalone editable Achievement & Birthday state (works without DB records)
  const [manualAch, setManualAch] = useState<{
    studentNamesText: string;
    classSection: string;
    title: string;
    eventName: string;
    categoryName: string;
    level: Achievement['level'];
    position: string;
    eventDate: string;
    eventType: Achievement['eventType'];
    photos: string[];
    showName: boolean;
    showClass: boolean;
    showTitle: boolean;
    showEventName: boolean;
  }>(() => ({
    studentNamesText: '',
    classSection: '',
    title: '',
    eventName: '',
    categoryName: 'Sports',
    level: 'School',
    position: '',
    eventDate: toISODateString(new Date()),
    eventType: 'individual',
    photos: [],
    showName: true,
    showClass: true,
    showTitle: true,
    showEventName: true,
  }));

  const [manualBday, setManualBday] = useState<{
    name: string;
    classSection: string;
    dob: string;
    posterDate: string;
    ageText: string;
    photoUrl: string;
  }>(() => ({
    name: 'Diya Rajesh',
    classSection: 'Grade 9 - B',
    dob: toISODateString(new Date()),
    posterDate: toISODateString(new Date()),
    ageText: '',
    photoUrl: '',
  }));

  // Gradient UI helper state
  const [gradColor1, setGradColor1] = useState('#1e3a8a');
  const [gradColor2, setGradColor2] = useState('#4338ca');
  const [gradAngle, setGradAngle] = useState(135);

  // Preset UI state
  const [newPresetName, setNewPresetName] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editingPresetName, setEditingPresetName] = useState('');

  // Export & Bulk ZIP state
  const [exportSize, setExportSize] = useState<PosterExportSize>('1080x1080');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [bgRemoveProgress, setBgRemoveProgress] = useState<number | null>(null);
  const [originalPhotosByKey, setOriginalPhotosByKey] = useState<Record<string, string>>({});
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);

  // Canvas preview scaling
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.5);
  const dragStateRef = useRef<DragState | null>(null);
  const [photoFramingElementId, setPhotoFramingElementId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x: number | null; y: number | null }>({
    x: null,
    y: null,
  });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const photoFrameGestureRef = useRef<{
    elementId: string;
    mode: 'pan' | 'pinch';
    startX: number;
    startY: number;
    startDist: number;
    startMidX: number;
    startMidY: number;
    origOffsetX: number;
    origOffsetY: number;
    origZoom: number;
    boxW: number;
    boxH: number;
    moved: boolean;
  } | null>(null);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Sync selected DB sample into standalone editable fields
  const syncSampleAchievement = useCallback(
    (ach: Achievement | undefined, allStu: Student[]) => {
      if (!ach) return;
      const linkedStu = allStu.filter((s) => ach.studentIds.includes(s.id));
      const stuPhotos = linkedStu.map((s) => s.photoUrl).filter((u): u is string => Boolean(u));
      const mergedPhotos = ach.photos.length > 0 ? ach.photos : stuPhotos;
      const firstStu = linkedStu[0];
      setManualAch({
        studentNamesText: ach.studentNames.join(', '),
        classSection: firstStu
          ? `${firstStu.className}${firstStu.section ? ` - ${firstStu.section}` : ''}`
          : '',
        title: ach.title,
        eventName: ach.eventName,
        categoryName: ach.categoryName,
        level: ach.level,
        position: ach.position,
        eventDate: ach.eventDate || toISODateString(new Date()),
        eventType: ach.eventType,
        photos: mergedPhotos,
        showName: true,
        showClass: true,
        showTitle: true,
        showEventName: true,
      });
    },
    []
  );

  const syncSampleStudent = useCallback((stu: Student | undefined) => {
    if (!stu) return;
    setManualBday((prev) => ({
      name: stu.name,
      classSection: `${stu.className}${stu.section ? ` - ${stu.section}` : ''}`,
      dob: stu.dob,
      posterDate: prev.posterDate || toISODateString(new Date()),
      ageText: '',
      photoUrl: stu.photoUrl ?? '',
    }));
  }, []);

  // Load DB records
  const loadStudioData = useCallback(async () => {
    const [allAch, allStu, allPresets, allBgs, allMeta] = await Promise.all([
      db.achievements.toArray(),
      db.students.toArray(),
      db.presets.toArray(),
      db.backgrounds.toArray(),
      db.appMeta.toArray(),
    ]);

    const scopedAch =
      currentSchoolId === 'all'
        ? allAch
        : allAch.filter((a) => a.schoolId === currentSchoolId);
    const scopedStu =
      currentSchoolId === 'all'
        ? allStu
        : allStu.filter((s) => s.schoolId === currentSchoolId);

    setAchievements(scopedAch);
    setStudents(scopedStu);
    setPresets(allPresets);
    setCustomBackgrounds(allBgs.filter((b) => !b.isBuiltIn));

    const defaultsMap: Record<string, string> = {};
    allMeta.forEach((m) => {
      if (m.key.startsWith('default_preset_') && typeof m.value === 'string') {
        defaultsMap[m.key] = m.value;
      }
    });
    setDefaultPresetIds(defaultsMap);

    const initialAchId =
      selectedAchievementId && scopedAch.some((a) => a.id === selectedAchievementId)
        ? selectedAchievementId
        : scopedAch[0]?.id ?? '';
    const initialStuId =
      selectedStudentId && scopedStu.some((s) => s.id === selectedStudentId)
        ? selectedStudentId
        : scopedStu[0]?.id ?? '';

    setActiveAchievementId(initialAchId);
    setActiveStudentId(initialStuId);

    const initialAch = selectedAchievementId
      ? scopedAch.find((a) => a.id === initialAchId)
      : undefined;
    if (initialAch) syncSampleAchievement(initialAch, scopedStu);

    const initialStu = scopedStu.find((s) => s.id === initialStuId);
    if (initialStu) syncSampleStudent(initialStu);

    setLoading(false);
  }, [
    currentSchoolId,
    selectedAchievementId,
    selectedStudentId,
    syncSampleAchievement,
    syncSampleStudent,
  ]);

  useEffect(() => {
    void loadStudioData();
  }, [loadStudioData]);

  // Sync mode when navigation passes selectedStudentId / selectedAchievementId
  useEffect(() => {
    if (selectedStudentId && !selectedAchievementId) {
      setMode('birthday');
      setActiveStudentId(selectedStudentId);
    } else if (selectedAchievementId) {
      setMode('achievement');
      setActiveAchievementId(selectedAchievementId);
    }
  }, [selectedAchievementId, selectedStudentId]);

  // Active records (synthesized from standalone editable fields)
  const sampleAchievement = useMemo(
    () => achievements.find((a) => a.id === activeAchievementId) ?? achievements[0] ?? null,
    [achievements, activeAchievementId]
  );

  const sampleStudent = useMemo(
    () => students.find((s) => s.id === activeStudentId) ?? students[0] ?? null,
    [students, activeStudentId]
  );

  const activeAchievement: Achievement = useMemo(() => {
    const names = manualAch.studentNamesText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      id: sampleAchievement?.id ?? 'manual-ach',
      schoolId: sampleAchievement?.schoolId ?? (currentSchoolId === 'all' ? schools[0]?.id ?? 'default' : currentSchoolId),
      title: manualAch.showTitle ? manualAch.title : '',
      eventType: names.length > 1 || manualAch.photos.length > 1 ? 'team' : manualAch.eventType,
      categoryId: sampleAchievement?.categoryId ?? 'cat-general',
      categoryName: manualAch.categoryName,
      level: manualAch.level,
      position: manualAch.position,
      eventName: manualAch.showEventName ? manualAch.eventName : '',
      eventDate: manualAch.eventDate,
      academicYear: sampleAchievement?.academicYear ?? '2026-27',
      description: sampleAchievement?.description ?? '',
      studentIds: sampleAchievement?.studentIds ?? [],
      studentNames: manualAch.showName ? names : [],
      photos: manualAch.photos,
      createdAt: '',
      updatedAt: '',
    };
  }, [manualAch, sampleAchievement, currentSchoolId, schools]);

  const activeStudent: Student = useMemo(() => {
    const [cls, sec] = manualBday.classSection.split(/\s*-\s*/);
    return {
      id: sampleStudent?.id ?? 'manual-stu',
      schoolId: sampleStudent?.schoolId ?? (currentSchoolId === 'all' ? schools[0]?.id ?? 'default' : currentSchoolId),
      admissionNo: sampleStudent?.admissionNo ?? 'MANUAL',
      name: manualBday.name || 'Student Name',
      className: (cls ?? manualBday.classSection ?? '').trim(),
      section: (sec ?? '').trim(),
      dob: manualBday.dob,
      gender: sampleStudent?.gender ?? 'Other',
      parentName: sampleStudent?.parentName ?? '',
      phone: sampleStudent?.phone ?? '',
      photoUrl: manualBday.photoUrl || undefined,
      house: sampleStudent?.house,
      createdAt: '',
      updatedAt: '',
    };
  }, [manualBday, sampleStudent, currentSchoolId, schools]);

  const activeAchievementStudents: Student[] = useMemo(() => {
    const classVal = manualAch.showClass ? manualAch.classSection : '';
    const [cls, sec] = classVal.split(/\s*-\s*/);
    const names = activeAchievement.studentNames;
    if (names.length === 0 && classVal.trim()) {
      return [
        {
          id: 'manual-ach-stu-0',
          schoolId: activeAchievement.schoolId,
          admissionNo: '1',
          name: '',
          className: (cls ?? classVal).trim(),
          section: (sec ?? '').trim(),
          dob: '',
          gender: 'Other',
          parentName: '',
          phone: '',
          photoUrl: manualAch.photos[0] ?? undefined,
          createdAt: '',
          updatedAt: '',
        },
      ];
    }
    return names.map((name, idx) => ({
      id: `manual-ach-stu-${idx}`,
      schoolId: activeAchievement.schoolId,
      admissionNo: `${idx + 1}`,
      name,
      className: (cls ?? classVal).trim(),
      section: (sec ?? '').trim(),
      dob: '',
      gender: 'Other',
      parentName: '',
      phone: '',
      photoUrl: manualAch.photos[idx] ?? manualAch.photos[0] ?? undefined,
      createdAt: '',
      updatedAt: '',
    }));
  }, [activeAchievement, manualAch]);

  const effectiveSchool: School = useMemo(() => {
    if (currentSchool) return currentSchool;
    const recordSchoolId =
      mode === 'achievement' ? activeAchievement?.schoolId : activeStudent?.schoolId;
    return (
      schools.find((s) => s.id === recordSchoolId) ??
      schools[0] ?? {
        id: 'default',
        name: 'Nava Bharath School',
        shortName: 'NB',
        tagline: 'Excellence Through Knowledge',
        address: '',
        phone: '',
        email: '',
        primaryColor: '#1e3a8a',
        secondaryColor: '#1e293b',
        accentColor: '#d97706',
        crestSvg: '',
        signatureUrl: '',
        principalName: 'Principal',
        principalTitle: 'Principal',
        footerText: '',
        isActive: true,
        createdAt: '',
        updatedAt: '',
      }
    );
  }, [currentSchool, schools, mode, activeAchievement, activeStudent]);

  // Auto-load default preset (or posterDraftPresetId) when school/mode changes
  useEffect(() => {
    if (loading) return;
    if (posterDraftPresetId) {
      const draft = presets.find((p) => p.id === posterDraftPresetId);
      if (draft) {
        setLayout(cloneLayout(draft.layout as StudioPosterLayout));
        setActiveLayoutId(draft.id);
        setSelectedElementId(null);
        return;
      }
    }

    const metaKey = defaultMetaKey(effectiveSchool.id, mode);
    const defaultId = defaultPresetIds[metaKey];
    if (defaultId) {
      const preset = presets.find((p) => p.id === defaultId);
      if (preset) {
        setLayout(cloneLayout(preset.layout as StudioPosterLayout));
        setActiveLayoutId(preset.id);
        setSelectedElementId(null);
        return;
      }
    }

    const fallback =
      mode === 'birthday' ? BIRTHDAY_LAYOUTS[0] : ACHIEVEMENT_LAYOUTS[0];
    setLayout(cloneLayout(fallback.layout));
    setActiveLayoutId(fallback.id);
    setSelectedElementId(null);
  }, [loading, mode, effectiveSchool.id, posterDraftPresetId, defaultPresetIds, presets]);

  // Responsive canvas scaling via ResizeObserver
  useEffect(() => {
    const el = canvasWrapperRef.current;
    if (!el) return;

    const stageW = layout.width || 1080;
    const stageH = layout.height || 1080;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(240, rect.width - 32);
      const availH = Math.max(240, rect.height - 32);
      const scale = Math.min(availW / stageW, availH / stageH, 0.72);
      setPreviewScale(Math.max(0.15, scale));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [layout.width, layout.height]);

  // Clear photo framing mode if selection moves away from that element
  useEffect(() => {
    if (photoFramingElementId && selectedElementId !== photoFramingElementId) {
      setPhotoFramingElementId(null);
    }
  }, [selectedElementId, photoFramingElementId]);

  // Drag, Resize, Snap Guides & Touch Photo Framing pointer handlers
  useEffect(() => {
    const clamp = (val: number, min: number, max: number) => Math.min(max, Math.max(min, val));

    const handlePointerMove = (e: PointerEvent) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      const frameG = photoFrameGestureRef.current;
      if (frameG) {
        const pointers = Array.from(activePointersRef.current.values());
        const sensitivity = 100 / Math.max(80, Math.min(frameG.boxW, frameG.boxH) * 0.6);

        if (frameG.mode === 'pinch' && pointers.length >= 2) {
          const [p1, p2] = pointers;
          const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2;
          const scaleRatio = dist / Math.max(10, frameG.startDist);
          const nextZoom = clamp(Number((frameG.origZoom * scaleRatio).toFixed(2)), 1, 3);
          const midDx = (midX - frameG.startMidX) / previewScale;
          const midDy = (midY - frameG.startMidY) / previewScale;
          const nextOffsetX = clamp(
            Math.round(frameG.origOffsetX - midDx * sensitivity),
            0,
            100
          );
          const nextOffsetY = clamp(
            Math.round(frameG.origOffsetY - midDy * sensitivity),
            0,
            100
          );
          frameG.moved = true;

          _setLayout((prev) => ({
            ...prev,
            elements: prev.elements.map((el) =>
              el.id === frameG.elementId
                ? {
                    ...el,
                    photoZoom: nextZoom,
                    photoOffsetX: nextOffsetX,
                    photoOffsetY: nextOffsetY,
                  }
                : el
            ),
          }));
          return;
        }

        if (frameG.mode === 'pan' && pointers.length >= 1) {
          const dx = (e.clientX - frameG.startX) / previewScale;
          const dy = (e.clientY - frameG.startY) / previewScale;
          if (Math.abs(e.clientX - frameG.startX) > 3 || Math.abs(e.clientY - frameG.startY) > 3) {
            frameG.moved = true;
          }
          const nextOffsetX = clamp(
            Math.round(frameG.origOffsetX - dx * sensitivity),
            0,
            100
          );
          const nextOffsetY = clamp(
            Math.round(frameG.origOffsetY - dy * sensitivity),
            0,
            100
          );

          _setLayout((prev) => ({
            ...prev,
            elements: prev.elements.map((el) =>
              el.id === frameG.elementId
                ? {
                    ...el,
                    photoOffsetX: nextOffsetX,
                    photoOffsetY: nextOffsetY,
                  }
                : el
            ),
          }));
          return;
        }
      }

      const drag = dragStateRef.current;
      if (!drag) return;

      const dx = (e.clientX - drag.startClientX) / previewScale;
      const dy = (e.clientY - drag.startClientY) / previewScale;

      if (drag.action === 'move') {
        const SNAP_THRESHOLD = 10;
        let nextGuideX: number | null = null;
        let nextGuideY: number | null = null;

        _setLayout((prev) => {
          const targetEl = prev.elements.find((el) => el.id === drag.elementId);
          if (!targetEl || targetEl.locked) return prev;

          const stageW = prev.width || 1080;
          const stageH = prev.height || 1080;
          const rawX = Math.round(drag.origX + dx);
          const rawY = Math.round(drag.origY + dy);
          const w = targetEl.width;
          const h = targetEl.height;

          const siblings = prev.elements.filter(
            (sib) =>
              sib.id !== drag.elementId &&
              sib.visible &&
              sib.type !== 'signature' &&
              sib.dataKey !== 'principalName' &&
              sib.dataKey !== 'schoolAddress' &&
              sib.dataKey !== 'schoolFooter'
          );

          const xTargets: number[] = [stageW / 2];
          const yTargets: number[] = [stageH / 2];
          for (const sib of siblings) {
            xTargets.push(sib.x, sib.x + sib.width / 2, sib.x + sib.width);
            yTargets.push(sib.y, sib.y + sib.height / 2, sib.y + sib.height);
          }

          let snappedX = rawX;
          let bestDx = SNAP_THRESHOLD + 1;
          for (const anchorOffset of [0, w / 2, w]) {
            const anchorVal = rawX + anchorOffset;
            for (const target of xTargets) {
              // Canvas center only snaps to element center
              if (target === stageW / 2 && anchorOffset !== w / 2) continue;
              const diff = Math.abs(anchorVal - target);
              if (diff <= SNAP_THRESHOLD && diff < bestDx) {
                bestDx = diff;
                snappedX = Math.round(target - anchorOffset);
                nextGuideX = target;
              }
            }
          }

          let snappedY = rawY;
          let bestDy = SNAP_THRESHOLD + 1;
          for (const anchorOffset of [0, h / 2, h]) {
            const anchorVal = rawY + anchorOffset;
            for (const target of yTargets) {
              if (target === stageH / 2 && anchorOffset !== h / 2) continue;
              const diff = Math.abs(anchorVal - target);
              if (diff <= SNAP_THRESHOLD && diff < bestDy) {
                bestDy = diff;
                snappedY = Math.round(target - anchorOffset);
                nextGuideY = target;
              }
            }
          }

          return {
            ...prev,
            elements: prev.elements.map((el) =>
              el.id === drag.elementId && !el.locked
                ? { ...el, x: snappedX, y: snappedY }
                : el
            ),
          };
        });

        setSnapGuides({ x: nextGuideX, y: nextGuideY });
        return;
      }

      _setLayout((prev) => ({
        ...prev,
        elements: prev.elements.map((el) => {
          if (el.id !== drag.elementId || el.locked) return el;

          let nextX = drag.origX;
          let nextY = drag.origY;
          let nextW = drag.origW;
          let nextH = drag.origH;
          const minSize = 32;

          if (drag.action.includes('e')) {
            nextW = Math.max(minSize, Math.round(drag.origW + dx));
          }
          if (drag.action.includes('s')) {
            nextH = Math.max(minSize, Math.round(drag.origH + dy));
          }
          if (drag.action.includes('w')) {
            const proposedW = Math.max(minSize, Math.round(drag.origW - dx));
            nextX = Math.round(drag.origX + (drag.origW - proposedW));
            nextW = proposedW;
          }
          if (drag.action.includes('n')) {
            const proposedH = Math.max(minSize, Math.round(drag.origH - dy));
            nextY = Math.round(drag.origY + (drag.origH - proposedH));
            nextH = proposedH;
          }

          return {
            ...el,
            x: nextX,
            y: nextY,
            width: nextW,
            height: nextH,
          };
        }),
      }));
    };

    const handlePointerUp = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);

      const frameG = photoFrameGestureRef.current;
      if (frameG) {
        if (activePointersRef.current.size === 1) {
          // Transition smoothly from 2-finger pinch back to 1-finger pan
          const [rem] = Array.from(activePointersRef.current.values());
          _setLayout((prev) => {
            const currentEl = prev.elements.find((el) => el.id === frameG.elementId);
            if (currentEl) {
              photoFrameGestureRef.current = {
                ...frameG,
                mode: 'pan',
                startX: rem.x,
                startY: rem.y,
                origOffsetX: currentEl.photoOffsetX ?? 50,
                origOffsetY: currentEl.photoOffsetY ?? 50,
                origZoom: currentEl.photoZoom ?? 1,
              };
            }
            return prev;
          });
          return;
        }

        if (activePointersRef.current.size === 0) {
          if (frameG.moved && dragStartLayoutRef.current) {
            const startSnap = dragStartLayoutRef.current;
            setUndoStack((stack) => [...stack.slice(-29), startSnap]);
            setRedoStack([]);
          }
          dragStartLayoutRef.current = null;
          photoFrameGestureRef.current = null;
        }
        return;
      }

      if (dragStateRef.current && dragStartLayoutRef.current) {
        const startSnap = dragStartLayoutRef.current;
        setUndoStack((stack) => [...stack.slice(-29), startSnap]);
        setRedoStack([]);
      }
      dragStartLayoutRef.current = null;
      dragStateRef.current = null;
      setSnapGuides({ x: null, y: null });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [previewScale]);

  const startElementDrag = (
    e: ReactPointerEvent,
    el: PosterElement,
    action: DragState['action']
  ) => {
    e.stopPropagation();
    setSelectedElementId(el.id);

    const isPhotoOrImage = el.type === 'photo' || el.type === 'image';

    // Double-tap detection for touch devices on photo/image elements (move action only)
    if (action === 'move' && isPhotoOrImage && e.pointerType !== 'mouse') {
      const now = Date.now();
      const last = lastTapRef.current;
      if (last && last.id === el.id && now - last.time < 320) {
        lastTapRef.current = null;
        setPhotoFramingElementId((prev) => (prev === el.id ? null : el.id));
        return;
      }
      lastTapRef.current = { id: el.id, time: now };
    }

    // If photo framing mode is active on this element, start pan/pinch gesture instead of box move
    if (action === 'move' && isPhotoOrImage && photoFramingElementId === el.id) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size === 1) {
        dragStartLayoutRef.current = cloneLayout(layout);
        photoFrameGestureRef.current = {
          elementId: el.id,
          mode: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          startDist: 0,
          startMidX: e.clientX,
          startMidY: e.clientY,
          origOffsetX: el.photoOffsetX ?? 50,
          origOffsetY: el.photoOffsetY ?? 50,
          origZoom: el.photoZoom ?? 1,
          boxW: el.width,
          boxH: el.height,
          moved: false,
        };
      } else if (activePointersRef.current.size >= 2) {
        const [p1, p2] = Array.from(activePointersRef.current.values());
        const startDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const startMidX = (p1.x + p2.x) / 2;
        const startMidY = (p1.y + p2.y) / 2;
        if (!dragStartLayoutRef.current) {
          dragStartLayoutRef.current = cloneLayout(layout);
        }
        photoFrameGestureRef.current = {
          elementId: el.id,
          mode: 'pinch',
          startX: e.clientX,
          startY: e.clientY,
          startDist,
          startMidX,
          startMidY,
          origOffsetX: el.photoOffsetX ?? 50,
          origOffsetY: el.photoOffsetY ?? 50,
          origZoom: el.photoZoom ?? 1,
          boxW: el.width,
          boxH: el.height,
          moved: false,
        };
      }
      return;
    }

    if (el.locked) return;
    dragStartLayoutRef.current = cloneLayout(layout);
    dragStateRef.current = {
      elementId: el.id,
      action,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
    };
  };

  const selectedElement = useMemo(
    () => layout.elements.find((el) => el.id === selectedElementId) ?? null,
    [layout.elements, selectedElementId]
  );

  const photoElements = useMemo(
    () =>
      layout.elements.filter(
        (el) => (el.type === 'photo' || el.type === 'image') && el.visible
      ),
    [layout.elements]
  );

  const activePhotoElement = useMemo(() => {
    if (
      selectedElement &&
      (selectedElement.type === 'photo' || selectedElement.type === 'image')
    ) {
      return selectedElement;
    }
    return (
      photoElements.find((el) => el.type === 'photo') ??
      photoElements[0] ??
      layout.elements.find((el) => el.type === 'photo') ??
      null
    );
  }, [layout.elements, photoElements, selectedElement]);

  const updateElement = (id: string, patch: Partial<PosterElement>) => {
    setLayout((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    }));
  };

  const addElement = (type: 'text' | 'badge') => {
    const id = `el-${type}-${Date.now()}`;
    const maxZ = layout.elements.reduce((m, el) => Math.max(m, el.zIndex ?? 1), 1);
    const stageW = layout.width || 1080;
    const stageH = layout.height || 1080;
    const newEl: PosterElement =
      type === 'badge'
        ? {
            id,
            type: 'badge',
            label: 'Custom Badge',
            x: Math.round((stageW - 400) / 2),
            y: Math.round((stageH - 52) / 2),
            width: 400,
            height: 52,
            rotation: 0,
            opacity: 1,
            zIndex: maxZ + 1,
            locked: false,
            visible: true,
            text: 'SPECIAL RECOGNITION',
            fontSize: 22,
            fontFamily: 'system-ui, sans-serif',
            fontWeight: 'extrabold',
            textAlign: 'center',
            verticalAlign: 'middle',
            color: '#0f172a',
            backgroundColor: '#fbbf24',
            borderRadius: 26,
          }
        : {
            id,
            type: 'text',
            label: 'Custom Text',
            x: Math.round((stageW - 700) / 2),
            y: Math.round((stageH - 70) / 2),
            width: 700,
            height: 70,
            rotation: 0,
            opacity: 1,
            zIndex: maxZ + 1,
            locked: false,
            visible: true,
            text: 'Double-click or edit in inspector',
            fontSize: 32,
            fontFamily: 'system-ui, sans-serif',
            fontWeight: 'bold',
            textAlign: 'center',
            verticalAlign: 'middle',
            color: '#ffffff',
          };

    setLayout((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
    setSelectedElementId(id);
  };

  const deleteElement = (id: string) => {
    setLayout((prev) => ({
      ...prev,
      elements: prev.elements.filter((el) => el.id !== id),
    }));
    if (selectedElementId === id) setSelectedElementId(null);
  };

  const moveElementLayer = (id: string, delta: 1 | -1) => {
    setLayout((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.id === id ? { ...el, zIndex: Math.max(1, (el.zIndex ?? 1) + delta) } : el
      ),
    }));
  };

  // Background helpers
  const allBackgrounds = useMemo(() => {
    const combined = [...BUILT_IN_BACKGROUNDS, ...customBackgrounds];
    if (bgCategoryFilter === 'All') return combined;
    return combined.filter((b) => b.category === bgCategoryFilter);
  }, [customBackgrounds, bgCategoryFilter]);

  const handleUploadBackground = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const newBg: BackgroundItem = {
        id: `bg-custom-${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        category: bgCategoryFilter === 'All' ? 'General' : bgCategoryFilter,
        tags: ['custom'],
        dataUrl,
        aspectRatio: 'any',
        isBuiltIn: false,
        createdAt: new Date().toISOString(),
      };
      await db.backgrounds.put(newBg);
      setCustomBackgrounds((prev) => [newBg, ...prev]);
      setLayout((prev) => ({
        ...prev,
        backgroundImageUrl: dataUrl,
        backgroundImageOpacity: 1,
      }));
      showToast('Custom background uploaded & applied');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const applyGradient = (c1: string, c2: string, angle: number) => {
    setGradColor1(c1);
    setGradColor2(c2);
    setGradAngle(angle);
    setLayout((prev) => ({
      ...prev,
      backgroundGradient: `linear-gradient(${angle}deg, ${c1}, ${c2})`,
      backgroundImageUrl: undefined,
    }));
  };

  // Preset actions
  const handleSavePreset = async () => {
    const name = newPresetName.trim();
    if (!name) {
      showToast('Enter a preset name first');
      return;
    }
    const now = new Date().toISOString();
    const posterType: PosterType = mode === 'birthday' ? 'birthday' : 'achievement';
    const preset: PosterPreset = {
      id: `preset-${Date.now()}`,
      name,
      description: `${mode === 'birthday' ? 'Birthday' : 'Achievement'} poster preset`,
      posterType,
      schoolId: currentSchoolId === 'all' ? undefined : currentSchoolId,
      layout: cloneLayout(layout),
      isBuiltIn: false,
      createdAt: now,
      updatedAt: now,
    };
    await db.presets.put(preset);
    setPresets((prev) => [preset, ...prev]);
    setNewPresetName('');
    setActiveLayoutId(preset.id);
    showToast(`Saved preset "${name}"`);
  };

  const handleManualAchievementPhotos = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          })
      )
    ).then((urls) => {
      const valid = urls.filter(Boolean);
      if (valid.length > 0) {
        setManualAch((prev) => ({ ...prev, photos: [...prev.photos, ...valid] }));
        showToast(`Added ${valid.length} photo(s)`);
      }
    });
    e.target.value = '';
  };

  const handleManualBirthdayPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (url) {
        setManualBday((prev) => ({ ...prev, photoUrl: url }));
        showToast('Student photo uploaded');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSetDefaultPreset = async (presetId: string) => {
    const key = defaultMetaKey(effectiveSchool.id, mode);
    await db.appMeta.put({
      key,
      value: presetId,
      updatedAt: new Date().toISOString(),
    });
    setDefaultPresetIds((prev) => ({ ...prev, [key]: presetId }));
    showToast(`Set as default ${mode} preset for ${effectiveSchool.shortName}`);
  };

  const handleRenamePreset = async (presetId: string) => {
    const trimmed = editingPresetName.trim();
    if (!trimmed) return;
    const target = presets.find((p) => p.id === presetId);
    if (!target) return;
    const updated: PosterPreset = {
      ...target,
      name: trimmed,
      updatedAt: new Date().toISOString(),
    };
    await db.presets.put(updated);
    setPresets((prev) => prev.map((p) => (p.id === presetId ? updated : p)));
    setEditingPresetId(null);
    showToast('Preset renamed');
  };

  const handleDuplicatePreset = async (preset: PosterPreset) => {
    const now = new Date().toISOString();
    const copy: PosterPreset = {
      ...preset,
      id: `preset-${Date.now()}`,
      name: `${preset.name} (Copy)`,
      isBuiltIn: false,
      layout: cloneLayout(preset.layout as StudioPosterLayout),
      createdAt: now,
      updatedAt: now,
    };
    await db.presets.put(copy);
    setPresets((prev) => [copy, ...prev]);
    showToast(`Duplicated "${preset.name}"`);
  };

  const handleDeletePreset = async (preset: PosterPreset) => {
    if (preset.isBuiltIn) {
      showToast('Built-in presets cannot be deleted');
      return;
    }
    await db.presets.delete(preset.id);
    setPresets((prev) => prev.filter((p) => p.id !== preset.id));
    showToast(`Deleted "${preset.name}"`);
  };

  const handleExportPresetsJson = () => {
    const customOnly = presets.filter((p) => !p.isBuiltIn);
    const payload = JSON.stringify(customOnly.length > 0 ? customOnly : presets, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, `nava-poster-presets-${mode}.json`);
    URL.revokeObjectURL(url);
    showToast('Presets exported as JSON');
  };

  const handleImportPresetsJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list: PosterPreset[] = Array.isArray(parsed) ? parsed : [parsed];
        const now = new Date().toISOString();
        const valid = list
          .filter((item) => item && item.name && item.layout && Array.isArray(item.layout.elements))
          .map((item, idx) => ({
            ...item,
            id: `preset-imp-${Date.now()}-${idx}`,
            isBuiltIn: false,
            createdAt: now,
            updatedAt: now,
          }));
        if (valid.length === 0) {
          showToast('No valid presets found in JSON');
          return;
        }
        await db.presets.bulkPut(valid);
        setPresets((prev) => [...valid, ...prev]);
        showToast(`Imported ${valid.length} preset(s)`);
      } catch {
        showToast('Invalid JSON preset file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Export handlers
  const getExportBaseName = () => {
    const subject =
      mode === 'birthday'
        ? activeStudent?.name ?? 'Birthday'
        : activeAchievement?.title ?? 'Achievement';
    return sanitizeFileName(`${effectiveSchool.shortName}_${mode}_${subject}_${exportSize}`);
  };

  const handleExportImage = async (format: 'png' | 'jpeg') => {
    setIsExporting(true);
    try {
      const dataUrl = await renderPosterToDataUrl({
        layout,
        school: effectiveSchool,
        student: activeStudent,
        achievement: mode === 'achievement' ? activeAchievement : null,
        students: mode === 'achievement' ? activeAchievementStudents : activeStudent ? [activeStudent] : [],
        posterDate: mode === 'birthday' ? manualBday.posterDate : undefined,
        size: exportSize,
        format,
        quality: 0.95,
      });
      downloadDataUrl(dataUrl, `${getExportBaseName()}.${format === 'jpeg' ? 'jpg' : 'png'}`);
      showToast(`Exported ${format.toUpperCase()} (${exportSize})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const sizeCfg = POSTER_EXPORT_SIZES[exportSize];
      const dataUrl = await renderPosterToDataUrl({
        layout,
        school: effectiveSchool,
        student: activeStudent,
        achievement: mode === 'achievement' ? activeAchievement : null,
        students: mode === 'achievement' ? activeAchievementStudents : activeStudent ? [activeStudent] : [],
        posterDate: mode === 'birthday' ? manualBday.posterDate : undefined,
        size: exportSize,
        format: 'png',
        quality: 1,
      });

      const pdf = new jsPDF({
        orientation: sizeCfg.pdfOrientation,
        unit: 'px',
        format: [sizeCfg.width, sizeCfg.height],
        hotfixes: ['px_scaling'],
      });
      pdf.addImage(dataUrl, 'PNG', 0, 0, sizeCfg.width, sizeCfg.height, undefined, 'FAST');
      pdf.save(`${getExportBaseName()}.pdf`);
      showToast(`Exported PDF (${exportSize})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF export failed');
    } finally {
      setIsExporting(false);
    }
  };

  // Bulk ZIP modal helpers
  const openBulkModal = () => {
    if (mode === 'birthday') {
      const todayIds = students.filter((s) => isBirthdayToday(s.dob)).map((s) => s.id);
      setBulkSelectedIds(todayIds.length > 0 ? todayIds : students.slice(0, 6).map((s) => s.id));
    } else {
      setBulkSelectedIds(achievements.map((a) => a.id));
    }
    setBulkProgress(null);
    setBulkModalOpen(true);
  };

  const handleRunBulkZip = async () => {
    if (bulkSelectedIds.length === 0) return;
    setBulkProgress({ done: 0, total: bulkSelectedIds.length });

    try {
      const zip = new JSZip();
      const customPreset: PosterPreset = {
        id: 'active-studio-layout',
        name: 'Studio Layout',
        description: '',
        posterType: mode === 'birthday' ? 'birthday' : 'achievement',
        layout,
        isBuiltIn: false,
        createdAt: '',
        updatedAt: '',
      };

      for (let i = 0; i < bulkSelectedIds.length; i++) {
        const id = bulkSelectedIds[i];
        if (mode === 'birthday') {
          const stu = students.find((s) => s.id === id);
          if (stu) {
            const stuSchool = schools.find((sc) => sc.id === stu.schoolId) ?? effectiveSchool;
            const dataUrl = await renderBirthdayPosterToDataUrl({
              student: stu,
              school: stuSchool,
              preset: customPreset,
              size: exportSize,
              format: 'png',
            });
            const base64 = dataUrl.split(',')[1];
            zip.file(`${sanitizeFileName(stu.name)}_${stu.admissionNo}.png`, base64, {
              base64: true,
            });
          }
        } else {
          const ach = achievements.find((a) => a.id === id);
          if (ach) {
            const achSchool = schools.find((sc) => sc.id === ach.schoolId) ?? effectiveSchool;
            const achStudents = students.filter((s) => ach.studentIds.includes(s.id));
            const dataUrl = await renderAchievementPosterToDataUrl({
              achievement: ach,
              school: achSchool,
              students: achStudents,
              preset: customPreset,
              size: exportSize,
              format: 'png',
            });
            const base64 = dataUrl.split(',')[1];
            zip.file(`${sanitizeFileName(ach.title)}.png`, base64, { base64: true });
          }
        }
        setBulkProgress({ done: i + 1, total: bulkSelectedIds.length });
      }

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      downloadDataUrl(url, `${effectiveSchool.shortName}_${mode}_posters_${exportSize}.zip`);
      URL.revokeObjectURL(url);
      setBulkModalOpen(false);
      showToast(`Exported ${bulkSelectedIds.length} posters to ZIP`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk ZIP export failed');
    } finally {
      setBulkProgress(null);
    }
  };

  const renderContext = useMemo(
    () => ({
      school: effectiveSchool,
      student: mode === 'birthday' ? activeStudent : null,
      achievement: mode === 'achievement' ? activeAchievement : null,
      students: mode === 'achievement' ? activeAchievementStudents : activeStudent ? [activeStudent] : [],
      posterDate: mode === 'birthday' ? manualBday.posterDate : undefined,
    }),
    [effectiveSchool, activeStudent, activeAchievement, activeAchievementStudents, mode, manualBday.posterDate]
  );

  const getPhotoTarget = useCallback(
    (el: PosterElement): { key: string; url: string | null } => {
      if (el.type === 'image') {
        return { key: `el:${el.id}`, url: el.imageUrl ?? null };
      }
      if (mode === 'birthday') {
        const url = manualBday.photoUrl || collectPosterPhotos(el, renderContext)[0] || null;
        return { key: 'birthday:photo', url };
      }
      const url = manualAch.photos[0] ?? collectPosterPhotos(el, renderContext)[0] ?? null;
      return { key: 'achievement:0', url };
    },
    [mode, manualBday.photoUrl, manualAch.photos, renderContext]
  );

  const handleRemovePhotoBg = async (el: PosterElement) => {
    const { key, url } = getPhotoTarget(el);
    if (!url) {
      showToast('Upload a photo first to remove its background');
      return;
    }
    if (bgRemoveProgress !== null) return;
    setBgRemoveProgress(0);
    try {
      setOriginalPhotosByKey((prev) => (prev[key] ? prev : { ...prev, [key]: url }));
      const transparentUrl = await removePhotoBackground(url, (p) => {
        setBgRemoveProgress(Math.round(Math.min(1, Math.max(0, p)) * 100));
      });
      if (el.type === 'image') {
        updateElement(el.id, { imageUrl: transparentUrl });
      } else if (mode === 'birthday') {
        setManualBday((prev) => ({ ...prev, photoUrl: transparentUrl }));
      } else {
        setManualAch((prev) => ({
          ...prev,
          photos:
            prev.photos.length > 0
              ? [transparentUrl, ...prev.photos.slice(1)]
              : [transparentUrl],
        }));
      }
      showToast('Photo background removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Background removal failed');
    } finally {
      setBgRemoveProgress(null);
    }
  };

  const handleRestoreOriginalPhoto = (el: PosterElement) => {
    const { key } = getPhotoTarget(el);
    const orig = originalPhotosByKey[key];
    if (!orig) return;
    if (el.type === 'image') {
      updateElement(el.id, { imageUrl: orig });
    } else if (mode === 'birthday') {
      setManualBday((prev) => ({ ...prev, photoUrl: orig }));
    } else {
      setManualAch((prev) => ({
        ...prev,
        photos: prev.photos.length > 0 ? [orig, ...prev.photos.slice(1)] : [orig],
      }));
    }
    setOriginalPhotosByKey((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    showToast('Restored original photo');
  };

  const getPhotoControlProps = (el: PosterElement) => {
    const target = getPhotoTarget(el);
    return {
      isFraming: photoFramingElementId === el.id,
      onToggleFraming: () => {
        setSelectedElementId(el.id);
        setPhotoFramingElementId((prev) => (prev === el.id ? null : el.id));
      },
      hasPhoto: Boolean(target.url),
      hasOriginal: Boolean(originalPhotosByKey[target.key]),
      bgRemoveProgress,
      onRemoveBg: () => void handleRemovePhotoBg(el),
      onRestoreOriginal: () => handleRestoreOriginalPhoto(el),
    };
  };

  const builtInLayouts = mode === 'birthday' ? BIRTHDAY_LAYOUTS : ACHIEVEMENT_LAYOUTS;
  const visiblePresets = presets.filter((p) =>
    mode === 'birthday'
      ? p.posterType === 'birthday'
      : p.posterType === 'achievement' || p.posterType === 'team'
  );
  const activeDefaultPresetId = defaultPresetIds[defaultMetaKey(effectiveSchool.id, mode)];

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100vh-5rem)]">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Mode Toggle */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => setMode('achievement')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'achievement'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-zinc-950 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              Achievement
            </button>
            <button
              type="button"
              onClick={() => setMode('birthday')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'birthday'
                  ? 'bg-white text-pink-700 shadow-sm dark:bg-zinc-950 dark:text-pink-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Cake className="h-3.5 w-3.5" />
              Birthday
            </button>
          </div>

          {/* Record Picker (Quick Load Sample) */}
          {mode === 'achievement' ? (
            <select
              value={activeAchievementId}
              onChange={(e) => {
                const nextId = e.target.value;
                setActiveAchievementId(nextId);
                syncSampleAchievement(
                  achievements.find((a) => a.id === nextId),
                  students
                );
              }}
              className="max-w-[260px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              aria-label="Load Sample Achievement"
            >
              {achievements.length === 0 ? (
                <option value="">Custom Achievement</option>
              ) : (
                achievements.map((a) => (
                  <option key={a.id} value={a.id}>
                    Sample: {a.title}
                  </option>
                ))
              )}
            </select>
          ) : (
            <select
              value={activeStudentId}
              onChange={(e) => {
                const nextId = e.target.value;
                setActiveStudentId(nextId);
                syncSampleStudent(students.find((s) => s.id === nextId));
              }}
              className="max-w-[260px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              aria-label="Load Sample Student"
            >
              {students.length === 0 ? (
                <option value="">Custom Student</option>
              ) : (
                students.map((s) => (
                  <option key={s.id} value={s.id}>
                    Sample: {s.name} ({s.className}-{s.section})
                  </option>
                ))
              )}
            </select>
          )}

          {/* Add Elements */}
          <div className="flex flex-wrap items-center gap-1.5 sm:border-l sm:border-slate-200 sm:pl-3 dark:sm:border-zinc-800">
            <button
              type="button"
              onClick={() => addElement('text')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Text
            </button>
            <button
              type="button"
              onClick={() => addElement('badge')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Badge
            </button>
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const tpl =
                  builtInLayouts.find((l) => l.id === activeLayoutId) ?? builtInLayouts[0];
                const cloned = cloneLayout(tpl.layout);
                setLayout(
                  exportSize === '1080x1080' ? cloned : reflowLayoutToSize(cloned, exportSize)
                );
                setSelectedElementId(null);
                showToast('Layout reset to default');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              title="Reset layout"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Export Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={exportSize}
            onChange={(e) => {
              const nextSize = e.target.value as PosterExportSize;
              setExportSize(nextSize);
              setLayout((prev) => reflowLayoutToSize(prev, nextSize));
              showToast(`Resized canvas to ${POSTER_EXPORT_SIZES[nextSize].label}`);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            aria-label="Export Size"
          >
            {Object.values(POSTER_EXPORT_SIZES).map((sz) => (
              <option key={sz.id} value={sz.id}>
                {sz.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportImage('png')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            <FileImage className="h-3.5 w-3.5" />
            PNG
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportImage('jpeg')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <Download className="h-3.5 w-3.5" />
            JPG
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <FileText className="h-3.5 w-3.5" />
            PDF
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={openBulkModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <Archive className="h-3.5 w-3.5" />
            Bulk ZIP
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => setBatchModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/40 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Import Excel / Batch
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-medium text-indigo-800 dark:border-indigo-500/40 dark:bg-indigo-950/60 dark:text-indigo-200">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Column Studio */}
      <div className="grid flex-1 grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-[300px_1fr_300px]">
        {/* Left Sidebar: Details, Layouts, Background, Presets */}
        <div className="order-2 flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:order-1 lg:min-h-0 lg:overflow-hidden">
          <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-zinc-950/70">
            <button
              type="button"
              onClick={() => setLeftTab('details')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold ${
                leftTab === 'details'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-zinc-800 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Details
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('layouts')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold ${
                leftTab === 'layouts'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-zinc-800 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <LayoutTemplate className="h-3 w-3" />
              Layouts
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('background')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold ${
                leftTab === 'background'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-zinc-800 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <ImageIcon className="h-3 w-3" />
              Backdrop
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('presets')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold ${
                leftTab === 'presets'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-zinc-800 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <FolderOpen className="h-3 w-3" />
              Presets
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3">
            {leftTab === 'details' && mode === 'achievement' && (
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Achievement Details &amp; Photos
                </p>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    <span>Name</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                      <input
                        type="checkbox"
                        checked={manualAch.showName}
                        onChange={(e) =>
                          setManualAch((prev) => ({ ...prev, showName: e.target.checked }))
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 dark:border-zinc-700"
                      />
                      Use in design
                    </span>
                  </label>
                  <textarea
                    rows={2}
                    value={manualAch.studentNamesText}
                    onChange={(e) =>
                      setManualAch((prev) => ({ ...prev, studentNamesText: e.target.value }))
                    }
                    placeholder="Enter student name(s)"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    <span>Class</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                      <input
                        type="checkbox"
                        checked={manualAch.showClass}
                        onChange={(e) =>
                          setManualAch((prev) => ({ ...prev, showClass: e.target.checked }))
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 dark:border-zinc-700"
                      />
                      Use in design
                    </span>
                  </label>
                  <input
                    type="text"
                    value={manualAch.classSection}
                    onChange={(e) =>
                      setManualAch((prev) => ({ ...prev, classSection: e.target.value }))
                    }
                    placeholder="Enter class & section"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    <span>Achievement</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                      <input
                        type="checkbox"
                        checked={manualAch.showTitle}
                        onChange={(e) =>
                          setManualAch((prev) => ({ ...prev, showTitle: e.target.checked }))
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 dark:border-zinc-700"
                      />
                      Use in design
                    </span>
                  </label>
                  <input
                    type="text"
                    value={manualAch.title}
                    onChange={(e) =>
                      setManualAch((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="e.g. Gold Medal / 1st Place"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    <span>Event Name</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                      <input
                        type="checkbox"
                        checked={manualAch.showEventName}
                        onChange={(e) =>
                          setManualAch((prev) => ({ ...prev, showEventName: e.target.checked }))
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 dark:border-zinc-700"
                      />
                      Use in design
                    </span>
                  </label>
                  <input
                    type="text"
                    value={manualAch.eventName}
                    onChange={(e) =>
                      setManualAch((prev) => ({ ...prev, eventName: e.target.value }))
                    }
                    placeholder="Enter event name"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                {/* Manual Photo Upload (Single or Multiple) */}
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                      Photos ({manualAch.photos.length})
                    </span>
                    <div className="flex items-center gap-1.5">
                      {manualAch.photos.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setManualAch((prev) => ({ ...prev, photos: [] }))}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Clear all
                        </button>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700">
                        <Upload className="h-3 w-3" />
                        Upload Photo(s)
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleManualAchievementPhotos}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                  {manualAch.photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {manualAch.photos.map((url, idx) => (
                        <div
                          key={`${idx}-${url.slice(0, 24)}`}
                          className="group relative overflow-hidden rounded-lg border border-slate-200"
                        >
                          <img
                            src={url}
                            alt={`Upload ${idx + 1}`}
                            className="h-16 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setManualAch((prev) => ({
                                ...prev,
                                photos: prev.photos.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
                            title="Remove photo"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {(() => {
                    const photoEl = layout.elements.find((e) => e.type === 'photo');
                    return photoEl ? (
                      <div className="hidden lg:block">
                        <PhotoAdjustControls
                          element={photoEl}
                          onChange={(patch) => updateElement(photoEl.id, patch)}
                          {...getPhotoControlProps(photoEl)}
                        />
                      </div>
                    ) : null;
                  })()}
                </div>
              </div>
            )}

            {leftTab === 'details' && mode === 'birthday' && (
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Birthday Student Details &amp; Photo
                </p>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    Student Name
                  </label>
                  <input
                    type="text"
                    value={manualBday.name}
                    onChange={(e) =>
                      setManualBday((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    Class &amp; Section
                  </label>
                  <input
                    type="text"
                    value={manualBday.classSection}
                    onChange={(e) =>
                      setManualBday((prev) => ({ ...prev, classSection: e.target.value }))
                    }
                    placeholder="e.g. Grade 9 - B"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                      Poster Date (DD.MM.YYYY)
                    </label>
                    <input
                      type="date"
                      value={manualBday.posterDate}
                      onChange={(e) =>
                        setManualBday((prev) => ({ ...prev, posterDate: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={manualBday.dob}
                      onChange={(e) =>
                        setManualBday((prev) => ({ ...prev, dob: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                    Age (optional)
                  </label>
                  <input
                    type="text"
                    value={manualBday.ageText}
                    onChange={(e) =>
                      setManualBday((prev) => ({ ...prev, ageText: e.target.value }))
                    }
                    placeholder="e.g. 14"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                {/* Manual Birthday Photo Upload */}
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                      Student Photo
                    </span>
                    <div className="flex items-center gap-1.5">
                      {manualBday.photoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setManualBday((prev) => ({ ...prev, photoUrl: '' }))
                          }
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-pink-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-pink-700">
                        <Upload className="h-3 w-3" />
                        Upload Photo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleManualBirthdayPhoto}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                  {manualBday.photoUrl && (
                    <img
                      src={manualBday.photoUrl}
                      alt={manualBday.name}
                      className="h-28 w-28 rounded-xl border border-slate-200 object-cover"
                    />
                  )}

                  {(() => {
                    const photoEl = layout.elements.find((e) => e.type === 'photo');
                    return photoEl ? (
                      <div className="hidden lg:block">
                        <PhotoAdjustControls
                          element={photoEl}
                          onChange={(patch) => updateElement(photoEl.id, patch)}
                          {...getPhotoControlProps(photoEl)}
                        />
                      </div>
                    ) : null;
                  })()}
                </div>
              </div>
            )}

            {leftTab === 'layouts' && (
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  {mode === 'achievement' ? 'Achievement Templates (1080×1080)' : 'Birthday Templates (1080×1080)'}
                </p>
                {builtInLayouts.map((tpl) => {
                  const isActive = activeLayoutId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        const cloned = cloneLayout(tpl.layout);
                        setLayout(
                          exportSize === '1080x1080' ? cloned : reflowLayoutToSize(cloned, exportSize)
                        );
                        setActiveLayoutId(tpl.id);
                        setSelectedElementId(null);
                      }}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isActive
                          ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:bg-indigo-950/50'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">{tpl.name}</span>
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white shadow-sm dark:border-zinc-700"
                          style={{ backgroundColor: tpl.accentPreview }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                        {tpl.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {leftTab === 'background' && (
              <div className="space-y-4">
                {/* Upload & Category Filter */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Gallery
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60">
                    <Upload className="h-3 w-3" />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadBackground}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-1">
                  {(['All', ...BACKGROUND_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBgCategoryFilter(cat)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                        bgCategoryFilter === cat
                          ? 'bg-slate-900 text-white dark:bg-indigo-600'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {allBackgrounds.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() =>
                        setLayout((prev) => ({
                          ...prev,
                          backgroundImageUrl: bg.dataUrl,
                          backgroundGradient: undefined,
                        }))
                      }
                      className={`group relative overflow-hidden rounded-xl border text-left ${
                        layout.backgroundImageUrl === bg.dataUrl
                          ? 'border-indigo-500 ring-2 ring-indigo-500'
                          : 'border-slate-200 dark:border-zinc-800'
                      }`}
                    >
                      <img
                        src={bg.dataUrl}
                        alt={bg.name}
                        className="h-20 w-full object-cover transition group-hover:scale-105"
                      />
                      <div className="truncate bg-white/95 px-2 py-1 text-[10px] font-semibold text-slate-700 dark:bg-zinc-900/95 dark:text-zinc-200">
                        {bg.name}
                      </div>
                    </button>
                  ))}
                </div>

                {layout.backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setLayout((prev) => ({ ...prev, backgroundImageUrl: undefined }))
                    }
                    className="w-full rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  >
                    Remove Background Image
                  </button>
                )}

                {/* Solid & Gradient Color */}
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Solid Color</span>
                    <input
                      type="color"
                      value={layout.backgroundColor || '#1e3a8a'}
                      onChange={(e) =>
                        setLayout((prev) => ({
                          ...prev,
                          backgroundColor: e.target.value,
                          backgroundGradient: undefined,
                        }))
                      }
                      className="h-7 w-12 cursor-pointer rounded border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Gradient Fill</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={gradColor1}
                        onChange={(e) => applyGradient(e.target.value, gradColor2, gradAngle)}
                        className="h-7 w-10 cursor-pointer rounded border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800"
                        title="Gradient Start"
                      />
                      <input
                        type="color"
                        value={gradColor2}
                        onChange={(e) => applyGradient(gradColor1, e.target.value, gradAngle)}
                        className="h-7 w-10 cursor-pointer rounded border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800"
                        title="Gradient End"
                      />
                      <input
                        type="number"
                        min={0}
                        max={360}
                        value={gradAngle}
                        onChange={(e) =>
                          applyGradient(gradColor1, gradColor2, Number(e.target.value) || 0)
                        }
                        className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                        title="Angle"
                      />
                      <span className="text-[11px] text-slate-400 dark:text-zinc-500">deg</span>
                    </div>
                  </div>
                </div>

                {/* Sliders: Opacity, Blur, Overlay */}
                <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-zinc-800">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                      <span>Image Opacity</span>
                      <span>{Math.round((layout.backgroundImageOpacity ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={layout.backgroundImageOpacity ?? 1}
                      onChange={(e) =>
                        setLayout((prev) => ({
                          ...prev,
                          backgroundImageOpacity: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-indigo-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                      <span>Background Blur</span>
                      <span>{layout.backgroundBlur ?? 0}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      step={1}
                      value={layout.backgroundBlur ?? 0}
                      onChange={(e) =>
                        setLayout((prev) => ({
                          ...prev,
                          backgroundBlur: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-indigo-600"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                      <span>Color Overlay</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={layout.backgroundOverlayColor || '#000000'}
                          onChange={(e) =>
                            setLayout((prev) => ({
                              ...prev,
                              backgroundOverlayColor: e.target.value,
                            }))
                          }
                          className="h-6 w-8 cursor-pointer rounded border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800"
                        />
                        <span>{Math.round((layout.backgroundOverlayOpacity ?? 0) * 100)}%</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.9}
                      step={0.05}
                      value={layout.backgroundOverlayOpacity ?? 0}
                      onChange={(e) =>
                        setLayout((prev) => ({
                          ...prev,
                          backgroundOverlayOpacity: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'presets' && (
              <div className="space-y-3">
                {/* Save New Preset */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Save Current Design
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder="e.g. NBNS Sports Gold"
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSavePreset()}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </div>
                </div>

                {/* Export / Import JSON */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportPresetsJson}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <Download className="h-3 w-3" />
                    Export JSON
                  </button>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700">
                    <Upload className="h-3 w-3" />
                    Import JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportPresetsJson}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Preset List */}
                <div className="space-y-2">
                  {visiblePresets.map((preset) => {
                    const isDefault = activeDefaultPresetId === preset.id;
                    const isActive = activeLayoutId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`rounded-xl border p-2.5 transition ${
                          isActive
                            ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/50'
                            : 'border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-950/60'
                        }`}
                      >
                        {editingPresetId === preset.id ? (
                          <div className="flex gap-1">
                            <input
                              type="text"
                              value={editingPresetName}
                              onChange={(e) => setEditingPresetName(e.target.value)}
                              className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => void handleRenamePreset(preset.id)}
                              className="rounded bg-indigo-600 px-2 text-xs text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setLayout(cloneLayout(preset.layout as StudioPosterLayout));
                                setActiveLayoutId(preset.id);
                                setSelectedElementId(null);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-bold text-slate-900">
                                  {preset.name}
                                </span>
                                {isDefault && (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                    Default
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[10px] text-slate-500">
                                {preset.isBuiltIn ? 'Built-in' : 'Custom'} • {preset.posterType}
                              </p>
                            </button>
                          </div>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2">
                          <button
                            type="button"
                            onClick={() => void handleSetDefaultPreset(preset.id)}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              isDefault
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700'
                            }`}
                            title="Set as Default for this school & mode"
                          >
                            <Star className="h-3 w-3" />
                            Default
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPresetId(preset.id);
                              setEditingPresetName(preset.name);
                            }}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicatePreset(preset)}
                            className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
                          >
                            <Copy className="h-2.5 w-2.5" />
                            Copy
                          </button>
                          {!preset.isBuiltIn && (
                            <button
                              type="button"
                              onClick={() => void handleDeletePreset(preset)}
                              className="ml-auto rounded p-1 text-rose-500 hover:bg-rose-50"
                              title="Delete preset"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: Live Interactive 1080x1080 Canvas (+ Mobile Photo Controls below preview) */}
        <div className="order-1 flex flex-col gap-3 lg:order-2 lg:min-h-0">
          <div
            ref={canvasWrapperRef}
            onClick={() => setSelectedElementId(null)}
            className="relative flex min-h-[300px] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100/90 p-2.5 shadow-inner dark:border-zinc-800 dark:bg-zinc-950/90 sm:min-h-[380px] sm:p-4"
          >
          <div className="absolute left-3 top-3 z-10 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-sm backdrop-blur dark:bg-zinc-900/90 dark:text-zinc-300 dark:ring-1 dark:ring-zinc-700">
            {layout.width || 1080} × {layout.height || 1080} Canvas • {Math.round(previewScale * 100)}% • {effectiveSchool.shortName}
          </div>

          {photoFramingElementId && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPhotoFramingElementId(null);
              }}
              className="absolute right-3 top-3 z-10 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md hover:bg-indigo-700"
            >
              Framing Photo (Drag / Pinch) • Done
            </button>
          )}

          <div
            style={{
              width: (layout.width || 1080) * previewScale,
              height: (layout.height || 1080) * previewScale,
            }}
            className="relative shrink-0 overflow-hidden rounded-lg shadow-2xl ring-1 ring-slate-900/10"
          >
            {/* Logical Canvas Stage */}
            <div
              style={{
                width: layout.width || 1080,
                height: layout.height || 1080,
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
                backgroundColor: layout.backgroundColor || '#1e3a8a',
                backgroundImage: layout.backgroundGradient || undefined,
              }}
              className="relative select-none overflow-hidden"
            >
              {/* Background Image Layer */}
              {layout.backgroundImageUrl && (
                <img
                  src={layout.backgroundImageUrl}
                  alt=""
                  draggable={false}
                  style={{
                    opacity: layout.backgroundImageOpacity ?? 1,
                    filter: layout.backgroundBlur
                      ? `blur(${layout.backgroundBlur}px)`
                      : undefined,
                    transform: layout.backgroundBlur ? 'scale(1.06)' : undefined,
                  }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
              )}

              {/* Background Color Overlay */}
              {layout.backgroundOverlayColor && (layout.backgroundOverlayOpacity ?? 0) > 0 && (
                <div
                  style={{
                    backgroundColor: layout.backgroundOverlayColor,
                    opacity: layout.backgroundOverlayOpacity ?? 0,
                  }}
                  className="pointer-events-none absolute inset-0"
                />
              )}

              {/* Interactive Elements */}
              {[...layout.elements]
                .filter(
                  (el) =>
                    el.type !== 'signature' &&
                    el.dataKey !== 'principalName' &&
                    el.dataKey !== 'schoolAddress' &&
                    el.dataKey !== 'schoolFooter' &&
                    !el.text?.includes('{{schoolAddress}}') &&
                    !el.text?.includes('{{schoolFooter}}')
                )
                .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
                .map((el) => {
                  if (!el.visible) return null;
                  const isSelected = selectedElementId === el.id;

                  return (
                    <div
                      key={el.id}
                      onPointerDown={(e) => startElementDrag(e, el, 'move')}
                      onDoubleClick={(e) => {
                        if (el.type === 'photo' || el.type === 'image') {
                          e.stopPropagation();
                          setSelectedElementId(el.id);
                          setPhotoFramingElementId((prev) => (prev === el.id ? null : el.id));
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedElementId(el.id);
                      }}
                      style={{
                        left: el.x,
                        top: el.y,
                        width: el.width,
                        height: el.height,
                        zIndex: el.zIndex ?? 1,
                        opacity: el.opacity ?? 1,
                        transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                        cursor:
                          photoFramingElementId === el.id
                            ? 'grab'
                            : el.locked
                              ? 'default'
                              : 'move',
                      }}
                      className={`group absolute touch-none ${
                        photoFramingElementId === el.id
                          ? 'ring-4 ring-indigo-500 ring-offset-2 ring-offset-transparent'
                          : isSelected
                            ? 'ring-4 ring-sky-400 ring-offset-2 ring-offset-transparent'
                            : 'hover:ring-2 hover:ring-sky-300/70'
                      }`}
                    >
                      <LiveElementContent el={el} renderContext={renderContext} />

                      {/* Resize Handles (hidden while framing photo inside box) */}
                      {isSelected && !el.locked && photoFramingElementId !== el.id && (
                        <>
                          {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                            <div
                              key={corner}
                              onPointerDown={(e) =>
                                startElementDrag(e, el, `resize-${corner}`)
                              }
                              style={{
                                top: corner.includes('n') ? -10 : undefined,
                                bottom: corner.includes('s') ? -10 : undefined,
                                left: corner.includes('w') ? -10 : undefined,
                                right: corner.includes('e') ? -10 : undefined,
                                cursor:
                                  corner === 'nw' || corner === 'se'
                                    ? 'nwse-resize'
                                    : 'nesw-resize',
                              }}
                              className="absolute h-5 w-5 rounded-full border-2 border-white bg-sky-500 shadow-md"
                            />
                          ))}
                        </>
                      )}
                    </div>
                  );
                })}

              {/* Transient Snap Alignment Guides */}
              {snapGuides.x !== null && (
                <div
                  style={{ left: snapGuides.x }}
                  className="pointer-events-none absolute inset-y-0 z-50 w-0 border-l-2 border-dashed border-[#3b82f6]"
                />
              )}
              {snapGuides.y !== null && (
                <div
                  style={{ top: snapGuides.y }}
                  className="pointer-events-none absolute inset-x-0 z-50 h-0 border-t-2 border-dashed border-[#3b82f6]"
                />
              )}
            </div>
          </div>
          </div>

          {/* Mobile Photo Position & Zoom Controls directly below preview */}
          {activePhotoElement && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:hidden">
              {photoElements.length > 1 && (
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {photoElements.map((el) => {
                    const isActive = el.id === activePhotoElement.id;
                    return (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => setSelectedElementId(el.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {el.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <PhotoAdjustControls
                element={activePhotoElement}
                onChange={(patch) => updateElement(activePhotoElement.id, patch)}
                {...getPhotoControlProps(activePhotoElement)}
              />
            </div>
          )}
        </div>

        {/* Right Inspector: Element Properties & Layers */}
        <div className="order-3 flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:min-h-0 lg:overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-zinc-100">
              {selectedElement ? (
                <>
                  <Palette className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  {selectedElement.label}
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  Layers ({layout.elements.length})
                </>
              )}
            </span>
            {selectedElement && (
              <button
                type="button"
                onClick={() => setSelectedElementId(null)}
                className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                All Layers
              </button>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
            {!selectedElement ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Click any element on the canvas or select a layer below to move, resize, or restyle.
                </p>
                {[...layout.elements]
                  .filter(
                    (el) =>
                      el.type !== 'signature' &&
                      el.dataKey !== 'principalName' &&
                      el.dataKey !== 'schoolAddress' &&
                      el.dataKey !== 'schoolFooter' &&
                      !el.text?.includes('{{schoolAddress}}') &&
                      !el.text?.includes('{{schoolFooter}}')
                  )
                  .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))
                  .map((el) => (
                    <div
                      key={el.id}
                      onClick={() => setSelectedElementId(el.id)}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2 hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-950/30"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-800 dark:text-zinc-100">
                          {el.label}
                        </div>
                        <div className="text-[10px] uppercase text-slate-400 dark:text-zinc-500">{el.type}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateElement(el.id, { visible: !el.visible });
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                          title={el.visible ? 'Hide' : 'Show'}
                        >
                          {el.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-300 dark:text-zinc-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateElement(el.id, { locked: !el.locked });
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                          title={el.locked ? 'Unlock' : 'Lock'}
                        >
                          {el.locked ? (
                            <Lock className="h-3.5 w-3.5 text-amber-500" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <>
                {/* Layer Quick Actions */}
                <div className="flex items-center justify-between gap-1 rounded-xl bg-slate-50 p-1.5">
                  <button
                    type="button"
                    onClick={() => moveElementLayer(selectedElement.id, 1)}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-sm"
                    title="Bring Forward"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveElementLayer(selectedElement.id, -1)}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-sm"
                    title="Send Backward"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, { locked: !selectedElement.locked })
                    }
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-sm"
                    title={selectedElement.locked ? 'Unlock' : 'Lock'}
                  >
                    {selectedElement.locked ? (
                      <Lock className="h-3.5 w-3.5 text-amber-600" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, { visible: !selectedElement.visible })
                    }
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-sm"
                    title="Toggle Visibility"
                  >
                    {selectedElement.visible ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteElement(selectedElement.id)}
                    className="ml-auto rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    title="Delete Element"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Text & Typography Controls */}
                {(selectedElement.type === 'text' || selectedElement.type === 'badge') && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                        Text Content (auto-fits long names)
                      </label>
                      <textarea
                        rows={2}
                        value={selectedElement.text ?? ''}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { text: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {(mode === 'birthday'
                          ? QUICK_TOKENS_BIRTHDAY
                          : QUICK_TOKENS_ACHIEVEMENT
                        ).map((t) => (
                          <button
                            key={t.token}
                            type="button"
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                text: `${selectedElement.text ?? ''}${selectedElement.text ? ' ' : ''}${t.token}`,
                              })
                            }
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                          >
                            +{t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">Font</label>
                        <select
                          value={selectedElement.fontFamily ?? 'system-ui, sans-serif'}
                          onChange={(e) =>
                            updateElement(selectedElement.id, { fontFamily: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                        >
                          {FONT_FAMILIES.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                          Max Size (px)
                        </label>
                        <input
                          type="number"
                          min={12}
                          max={140}
                          value={selectedElement.fontSize ?? 28}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              fontSize: Number(e.target.value) || 28,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">Weight</label>
                        <select
                          value={selectedElement.fontWeight ?? 'bold'}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              fontWeight: e.target.value as PosterElement['fontWeight'],
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                        >
                          <option value="normal">Normal</option>
                          <option value="medium">Medium</option>
                          <option value="semibold">Semi Bold</option>
                          <option value="bold">Bold</option>
                          <option value="extrabold">Extra Bold</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                          Text Color
                        </label>
                        <div className="mt-1 flex items-center gap-2">
                          <input
                            type="color"
                            value={selectedElement.color ?? '#ffffff'}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { color: e.target.value })
                            }
                            className="h-8 w-full cursor-pointer rounded border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                          Horizontal
                        </span>
                        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-zinc-700 dark:bg-zinc-800">
                          {(
                            [
                              { id: 'left', icon: AlignLeft },
                              { id: 'center', icon: AlignCenter },
                              { id: 'right', icon: AlignRight },
                            ] as const
                          ).map((item) => {
                            const Icon = item.icon;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() =>
                                  updateElement(selectedElement.id, { textAlign: item.id })
                                }
                                className={`rounded-md p-1.5 ${
                                  (selectedElement.textAlign ?? 'center') === item.id
                                    ? 'bg-indigo-600 text-white'
                                    : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-700'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                          Vertical
                        </span>
                        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-[10px] font-semibold dark:border-zinc-700 dark:bg-zinc-800">
                          {(['top', 'middle', 'bottom'] as const).map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                updateElement(selectedElement.id, { verticalAlign: v })
                              }
                              className={`rounded-md px-2 py-1 capitalize ${
                                (selectedElement.verticalAlign ?? 'middle') === v
                                  ? 'bg-indigo-600 text-white'
                                  : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-700'
                              }`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const isCenterMiddle =
                            (selectedElement.textAlign ?? 'center') === 'center' &&
                            (selectedElement.verticalAlign ?? 'middle') === 'middle';
                          updateElement(
                            selectedElement.id,
                            isCenterMiddle
                              ? { textAlign: 'left', verticalAlign: 'top' }
                              : { textAlign: 'center', verticalAlign: 'middle' }
                          );
                        }}
                        className={`w-full rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          (selectedElement.textAlign ?? 'center') === 'center' &&
                          (selectedElement.verticalAlign ?? 'middle') === 'middle'
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500/50 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {(selectedElement.textAlign ?? 'center') === 'center' &&
                        (selectedElement.verticalAlign ?? 'middle') === 'middle'
                          ? 'Center & Middle: ON (Click to switch Top-Left)'
                          : 'Center & Middle: OFF (Click to Center & Middle)'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Photo Zoom & Position (when photo/image element selected) */}
                {(selectedElement.type === 'photo' || selectedElement.type === 'image') && (
                  <PhotoAdjustControls
                    element={selectedElement}
                    onChange={(patch) => updateElement(selectedElement.id, patch)}
                    {...getPhotoControlProps(selectedElement)}
                  />
                )}

                {/* Box, Border & Opacity */}
                <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-zinc-800">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">Fill Color</label>
                      <div className="mt-1 flex items-center gap-1">
                        <input
                          type="color"
                          value={
                            selectedElement.backgroundColor?.startsWith('#')
                              ? selectedElement.backgroundColor
                              : '#ffffff'
                          }
                          onChange={(e) =>
                            updateElement(selectedElement.id, { backgroundColor: e.target.value })
                          }
                          className="h-7 w-10 cursor-pointer rounded border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, { backgroundColor: 'transparent' })
                          }
                          className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                            !selectedElement.backgroundColor ||
                            selectedElement.backgroundColor === 'transparent'
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500/50 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                          }`}
                        >
                          Transparent
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                        Border Color
                      </label>
                      <input
                        type="color"
                        value={selectedElement.borderColor ?? '#fbbf24'}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { borderColor: e.target.value })
                        }
                        className="mt-1 h-7 w-full cursor-pointer rounded border border-slate-200 dark:border-zinc-700 dark:bg-zinc-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                        Radius ({selectedElement.borderRadius ?? 0}px)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={220}
                        value={selectedElement.borderRadius ?? 0}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            borderRadius: Number(e.target.value),
                          })
                        }
                        className="w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                        Border ({selectedElement.borderWidth ?? 0}px)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={16}
                        value={selectedElement.borderWidth ?? 0}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            borderWidth: Number(e.target.value),
                          })
                        }
                        className="w-full accent-indigo-600"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                      <span>Opacity</span>
                      <span>{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={selectedElement.opacity ?? 1}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { opacity: Number(e.target.value) })
                      }
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>

                {/* Coordinates */}
                <div className="grid grid-cols-4 gap-1.5 border-t border-slate-100 pt-3 dark:border-zinc-800">
                  {(
                    [
                      { key: 'x', label: 'X' },
                      { key: 'y', label: 'Y' },
                      { key: 'width', label: 'W' },
                      { key: 'height', label: 'H' },
                    ] as const
                  ).map((coord) => (
                    <div key={coord.key}>
                      <label className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500">
                        {coord.label}
                      </label>
                      <input
                        type="number"
                        value={Math.round(selectedElement[coord.key])}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            [coord.key]: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bulk ZIP Export Modal */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-black/75">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:border dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                  Bulk Export {mode === 'birthday' ? 'Birthday' : 'Achievement'} Posters (ZIP)
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Uses your current Studio layout at {POSTER_EXPORT_SIZES[exportSize].label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/70">
              <span className="font-semibold text-slate-700 dark:text-zinc-300">
                {bulkSelectedIds.length} selected
              </span>
              <div className="flex gap-2">
                {mode === 'birthday' && (
                  <button
                    type="button"
                    onClick={() =>
                      setBulkSelectedIds(
                        students.filter((s) => isBirthdayToday(s.dob)).map((s) => s.id)
                      )
                    }
                    className="font-semibold text-pink-700 hover:underline dark:text-pink-400"
                  >
                    Today&apos;s Birthdays
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setBulkSelectedIds(
                      mode === 'birthday'
                        ? students.map((s) => s.id)
                        : achievements.map((a) => a.id)
                    )
                  }
                  className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setBulkSelectedIds([])}
                  className="font-semibold text-slate-500 hover:underline dark:text-zinc-400"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
              {mode === 'birthday'
                ? students.map((s) => {
                    const checked = bulkSelectedIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:bg-zinc-800/70"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setBulkSelectedIds((prev) =>
                              checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                            )
                          }
                          className="h-4 w-4 rounded accent-indigo-600"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            {s.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                            {s.className}-{s.section} • DOB {formatMonthDay(s.dob)}
                          </div>
                        </div>
                      </label>
                    );
                  })
                : achievements.map((a) => {
                    const checked = bulkSelectedIds.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:bg-zinc-800/70"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setBulkSelectedIds((prev) =>
                              checked ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                            )
                          }
                          className="h-4 w-4 rounded accent-indigo-600"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            {a.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                            {a.studentNames.join(', ')} • {a.level}
                          </div>
                        </div>
                      </label>
                    );
                  })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5 dark:border-zinc-800">
              <div className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                {bulkProgress
                  ? `Rendering ${bulkProgress.done} / ${bulkProgress.total}...`
                  : 'Ready to generate ZIP'}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bulkSelectedIds.length === 0 || Boolean(bulkProgress)}
                  onClick={() => void handleRunBulkZip()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Download ZIP ({bulkSelectedIds.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {batchModalOpen && (
        <BatchUploadModal
          layout={layout}
          exportSize={exportSize}
          mode={mode}
          school={effectiveSchool}
          onClose={() => setBatchModalOpen(false)}
        />
      )}
    </div>
  );
}

/**
 * Renders an individual PosterElement inside the 1080x1080 interactive DOM stage,
 * using the exact same auto-fit font sizing and multi-photo grid logic as Canvas 2D.
 */
function LiveElementContent({
  el,
  renderContext,
}: {
  el: PosterElement;
  renderContext: {
    school: School;
    student: Student | null;
    achievement: Achievement | null;
    students: Student[];
    posterDate?: string;
  };
}) {
  const hideFrame = (el.type === 'photo' || el.type === 'image') && Boolean(el.hidePhotoFrame);
  const baseStyle = {
    width: '100%',
    height: '100%',
    borderRadius: el.borderRadius ?? 0,
    backgroundColor: hideFrame ? undefined : el.backgroundColor,
    borderColor: hideFrame ? undefined : el.borderColor,
    borderWidth: hideFrame ? 0 : (el.borderWidth ?? 0),
    borderStyle: !hideFrame && el.borderWidth ? 'solid' : undefined,
    boxShadow: !hideFrame && el.shadow ? '0 10px 28px rgba(15, 23, 42, 0.28)' : undefined,
    overflow: 'hidden',
  } as const;

  if (el.type === 'shape') {
    return <div style={baseStyle} />;
  }

  if (el.type === 'crest') {
    const src = renderContext.school.logoUrl || renderContext.school.crestSvg || el.imageUrl;
    return (
      <div style={baseStyle} className="flex items-center justify-center">
        {src && (
          <img
            src={src}
            alt="School Crest"
            draggable={false}
            className="h-full w-full object-contain"
          />
        )}
      </div>
    );
  }

  if (el.type === 'signature') {
    return null;
  }

  if (el.type === 'photo' || el.type === 'image') {
    const urls = collectPosterPhotos(el, renderContext);
    if (urls.length === 0) {
      const name =
        renderContext.student?.name ||
        renderContext.achievement?.studentNames?.[0] ||
        renderContext.school.shortName;
      const initials =
        name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? '')
          .join('') || 'NB';
      return (
        <div
          style={{
            ...baseStyle,
            backgroundColor: renderContext.school.primaryColor || '#1e3a8a',
          }}
          className="flex items-center justify-center text-7xl font-bold text-white"
        >
          {initials}
        </div>
      );
    }

    if (urls.length === 1) {
      return (
        <div style={baseStyle} className="relative">
          <FittedPhotoImg
            src={urls[0]}
            alt={el.label}
            boxWidth={el.width}
            boxHeight={el.height}
            objectFit={el.objectFit ?? 'cover'}
            zoom={el.photoZoom ?? 1}
            offsetX={el.photoOffsetX ?? 50}
            offsetY={el.photoOffsetY ?? 50}
          />
        </div>
      );
    }

    const cols = urls.length;
    const gap = 8;
    const cellW = (el.width - gap * (cols - 1)) / cols;
    return (
      <div
        style={{
          ...baseStyle,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: `${gap}px`,
        }}
      >
        {urls.map((u, idx) => (
          <div
            key={`${u}-${idx}`}
            style={{ borderRadius: Math.min(12, el.borderRadius ?? 8) }}
            className="relative h-full w-full overflow-hidden"
          >
            <FittedPhotoImg
              src={u}
              alt={`Member ${idx + 1}`}
              boxWidth={cellW}
              boxHeight={el.height}
              objectFit="cover"
              zoom={el.photoZoom ?? 1}
              offsetX={el.photoOffsetX ?? 50}
              offsetY={el.photoOffsetY ?? 50}
            />
          </div>
        ))}
      </div>
    );
  }

  // Text or Badge with autoFitText
  const resolved = resolveTextTokens(el.text, renderContext);
  if (!resolved.trim()) {
    return null;
  }
  const padX = el.type === 'badge' ? 18 : 6;
  const padY = el.type === 'badge' ? 6 : 4;
  const fittedSize = computeFittedFontSize(
    resolved,
    Math.max(20, el.width - padX * 2),
    Math.max(16, el.height - padY * 2),
    {
      initialFontSize: el.fontSize ?? 28,
      minFontSize: 11,
      fontFamily: el.fontFamily ?? 'system-ui, sans-serif',
      fontWeight: el.fontWeight ?? 'bold',
      fontStyle: el.fontStyle ?? 'normal',
      lineHeight: el.lineHeight ?? 1.2,
    }
  );

  const weightNum =
    el.fontWeight === 'extrabold'
      ? 800
      : el.fontWeight === 'bold'
        ? 700
        : el.fontWeight === 'semibold'
          ? 600
          : el.fontWeight === 'medium'
            ? 500
            : 400;

  const vAlign = el.verticalAlign ?? 'middle';
  const justifyContent =
    vAlign === 'top' ? 'flex-start' : vAlign === 'bottom' ? 'flex-end' : 'center';

  return (
    <div
      style={{
        ...baseStyle,
        padding: `${padY}px ${padX}px`,
        color: el.color ?? '#ffffff',
        fontFamily: el.fontFamily ?? 'system-ui, sans-serif',
        fontSize: fittedSize,
        fontWeight: weightNum,
        fontStyle: el.fontStyle ?? 'normal',
        lineHeight: el.lineHeight ?? 1.2,
        textAlign: el.textAlign ?? 'center',
        display: 'flex',
        flexDirection: 'column',
        justifyContent,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}
    >
      {resolved}
    </div>
  );
}

function PhotoAdjustControls({
  element,
  onChange,
  isFraming = false,
  onToggleFraming,
  hasPhoto = false,
  hasOriginal = false,
  bgRemoveProgress = null,
  onRemoveBg,
  onRestoreOriginal,
}: {
  element: PosterElement;
  onChange: (patch: Partial<PosterElement>) => void;
  isFraming?: boolean;
  onToggleFraming?: () => void;
  hasPhoto?: boolean;
  hasOriginal?: boolean;
  bgRemoveProgress?: number | null;
  onRemoveBg?: () => void;
  onRestoreOriginal?: () => void;
}) {
  const zoom = element.photoZoom ?? 1;
  const offsetX = element.photoOffsetX ?? 50;
  const offsetY = element.photoOffsetY ?? 50;

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-700 dark:text-zinc-200">
          Photo Zoom &amp; Position
        </span>
        <button
          type="button"
          onClick={() =>
            onChange({ photoZoom: 1, photoOffsetX: 50, photoOffsetY: 50 })
          }
          className="text-[10px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Reset
        </button>
      </div>

      {onToggleFraming && (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onToggleFraming}
            className={`flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
              isFraming
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/40 dark:bg-zinc-800 dark:text-indigo-300 dark:hover:bg-zinc-700'
            }`}
          >
            {isFraming ? 'Done Framing (Active)' : 'Adjust Photo Inside Frame'}
          </button>
          <button
            type="button"
            onClick={() => onChange({ hidePhotoFrame: !element.hidePhotoFrame })}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
              element.hidePhotoFrame
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
            }`}
            title="Hide photo frame background, border, and shadow"
          >
            {element.hidePhotoFrame ? 'Frame Hidden' : 'Hide Frame / Box'}
          </button>
        </div>
      )}

      {onRemoveBg && (
        <div className="space-y-1.5">
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={!hasPhoto || bgRemoveProgress !== null}
              onClick={onRemoveBg}
              className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              {bgRemoveProgress !== null
                ? `Removing BG... ${bgRemoveProgress}%`
                : 'Remove BG'}
            </button>
            {hasOriginal && onRestoreOriginal && (
              <button
                type="button"
                disabled={bgRemoveProgress !== null}
                onClick={onRestoreOriginal}
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
              >
                Restore Original
              </button>
            )}
          </div>
          {bgRemoveProgress !== null && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
              <div
                style={{ width: `${bgRemoveProgress}%` }}
                className="h-full bg-indigo-600 transition-all duration-150"
              />
            </div>
          )}
        </div>
      )}

      <div>
        <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-zinc-300">
          <span>Zoom</span>
          <span>{Math.round(zoom * 100)}%</span>
        </div>
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={zoom}
          onChange={(e) => onChange({ photoZoom: Number(e.target.value) })}
          className="h-6 w-full cursor-pointer accent-indigo-600"
        />
      </div>

      <div>
        <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-zinc-300">
          <span>Left ↔ Right</span>
          <span>{Math.round(offsetX)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={offsetX}
          onChange={(e) => onChange({ photoOffsetX: Number(e.target.value) })}
          className="h-6 w-full cursor-pointer accent-indigo-600"
        />
      </div>

      <div>
        <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-zinc-300">
          <span>Up ↕ Down</span>
          <span>{Math.round(offsetY)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={offsetY}
          onChange={(e) => onChange({ photoOffsetY: Number(e.target.value) })}
          className="h-6 w-full cursor-pointer accent-indigo-600"
        />
      </div>
    </div>
  );
}

function FittedPhotoImg({
  src,
  alt,
  boxWidth,
  boxHeight,
  objectFit,
  zoom,
  offsetX,
  offsetY,
}: {
  src: string;
  alt: string;
  boxWidth: number;
  boxHeight: number;
  objectFit: 'cover' | 'contain' | 'fill';
  zoom: number;
  offsetX: number;
  offsetY: number;
}) {
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);

  if (objectFit !== 'cover' || !natural || natural.w <= 0 || natural.h <= 0) {
    return (
      <img
        src={src}
        alt={alt}
        draggable={false}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            setNatural({ w: img.naturalWidth, h: img.naturalHeight });
          }
        }}
        style={{ objectFit }}
        className="h-full w-full"
      />
    );
  }

  const safeZoom = Math.max(1, zoom);
  const scale = Math.max(boxWidth / natural.w, boxHeight / natural.h) * safeZoom;
  const drawW = natural.w * scale;
  const drawH = natural.h * scale;
  const left = (boxWidth - drawW) * (Math.min(100, Math.max(0, offsetX)) / 100);
  const top = (boxHeight - drawH) * (Math.min(100, Math.max(0, offsetY)) / 100);

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      onLoad={(e) => {
        const img = e.currentTarget;
        if (
          img.naturalWidth > 0 &&
          img.naturalHeight > 0 &&
          (img.naturalWidth !== natural.w || img.naturalHeight !== natural.h)
        ) {
          setNatural({ w: img.naturalWidth, h: img.naturalHeight });
        }
      }}
      style={{
        position: 'absolute',
        left,
        top,
        width: drawW,
        height: drawH,
        maxWidth: 'none',
        maxHeight: 'none',
      }}
    />
  );
}
