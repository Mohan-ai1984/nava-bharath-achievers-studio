import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Award,
  BarChart3,
  Building2,
  Cake,
  CalendarDays,
  Download,
  FileSpreadsheet,
  FileText,
  Medal,
  Palette,
  Plus,
  Sparkles,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { db } from '../db/database';
import type {
  Achievement,
  AchievementLevel,
  Category,
  PageProps,
  School,
  Student,
} from '../types';
import {
  formatDisplayDate,
  isBirthdayInNextDays,
  isBirthdayToday,
  parseISODate,
} from '../utils/dateUtils';

const ACHIEVEMENT_LEVELS: AchievementLevel[] = [
  'School',
  'Zonal',
  'District',
  'State',
  'National',
  'International',
];

const LEVEL_RANK: Record<AchievementLevel, number> = {
  School: 1,
  Zonal: 2,
  District: 3,
  State: 4,
  National: 5,
  International: 6,
};

const LEVEL_COLORS: Record<AchievementLevel, string> = {
  School: '#64748b',
  Zonal: '#0284c7',
  District: '#0d9488',
  State: '#7c3aed',
  National: '#d97706',
  International: '#dc2626',
};

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

interface TopAchieverRow {
  studentId: string;
  name: string;
  admissionNo: string;
  classLabel: string;
  schoolShortName: string;
  schoolName: string;
  count: number;
  highestLevel: AchievementLevel;
  highestLevelRank: number;
}

interface MonthStat {
  key: string; // YYYY-MM
  label: string; // e.g. Dec 2026
  shortLabel: string; // e.g. Dec '26
  count: number;
}

function formatMonthKey(key: string): { label: string; shortLabel: string } {
  const [yStr, mStr] = key.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const monthName = SHORT_MONTHS[m - 1] ?? mStr;
  return {
    label: `${monthName} ${y}`,
    shortLabel: `${monthName} '${String(y).slice(-2)}`,
  };
}

function safeFileName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function DashboardPage({
  currentSchoolId,
  currentSchool,
  schools,
  onNavigate,
}: PageProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      try {
        const [allStudents, allAchievements, allCategories] = await Promise.all([
          db.students.toArray(),
          db.achievements.toArray(),
          db.categories.orderBy('sortOrder').toArray(),
        ]);
        if (!cancelled) {
          setStudents(allStudents);
          setAchievements(allAchievements);
          setCategories(allCategories);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [currentSchoolId]);

  const schoolMap = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of schools) {
      map.set(s.id, s);
    }
    return map;
  }, [schools]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (const st of students) {
      map.set(st.id, st);
    }
    return map;
  }, [students]);

  const isAllSchools = currentSchoolId === 'all';
  const scopeLabel = currentSchool ? currentSchool.name : 'All Nava Bharath Schools';
  const scopeShortLabel = currentSchool ? currentSchool.shortName : 'All Schools';

  const scopedStudents = useMemo(() => {
    if (isAllSchools) return students;
    return students.filter((s) => s.schoolId === currentSchoolId);
  }, [students, isAllSchools, currentSchoolId]);

  const scopedAchievements = useMemo(() => {
    if (isAllSchools) return achievements;
    return achievements.filter((a) => a.schoolId === currentSchoolId);
  }, [achievements, isAllSchools, currentSchoolId]);

  // --- KPIs ---
  const todayBirthdays = useMemo(() => {
    const now = new Date();
    return scopedStudents.filter((s) => isBirthdayToday(s.dob, now));
  }, [scopedStudents]);

  const upcomingBirthdays = useMemo(() => {
    const now = new Date();
    return scopedStudents.filter((s) => isBirthdayInNextDays(s.dob, 7, now, false));
  }, [scopedStudents]);

  // --- Totals by School ---
  const schoolStats = useMemo(() => {
    const achCounts = new Map<string, number>();
    const stuCounts = new Map<string, number>();

    for (const a of achievements) {
      achCounts.set(a.schoolId, (achCounts.get(a.schoolId) ?? 0) + 1);
    }
    for (const s of students) {
      stuCounts.set(s.schoolId, (stuCounts.get(s.schoolId) ?? 0) + 1);
    }

    return schools
      .map((school) => ({
        school,
        achievementsCount: achCounts.get(school.id) ?? 0,
        studentsCount: stuCounts.get(school.id) ?? 0,
      }))
      .sort((a, b) => b.achievementsCount - a.achievementsCount);
  }, [schools, achievements, students]);

  const maxSchoolAchievements = useMemo(
    () => Math.max(1, ...schoolStats.map((s) => s.achievementsCount)),
    [schoolStats]
  );

  // --- Totals by Category ---
  const categoryStats = useMemo(() => {
    const countsById = new Map<string, number>();
    const countsByName = new Map<string, number>();

    for (const a of scopedAchievements) {
      countsById.set(a.categoryId, (countsById.get(a.categoryId) ?? 0) + 1);
      countsByName.set(a.categoryName, (countsByName.get(a.categoryName) ?? 0) + 1);
    }

    const seenNames = new Set<string>();
    const rows = categories.map((cat) => {
      seenNames.add(cat.name);
      const count = countsById.get(cat.id) ?? countsByName.get(cat.name) ?? 0;
      return {
        id: cat.id,
        name: cat.name,
        color: cat.color,
        count,
      };
    });

    // Include any achievement categories not present in db.categories
    for (const a of scopedAchievements) {
      if (!seenNames.has(a.categoryName)) {
        seenNames.add(a.categoryName);
        rows.push({
          id: a.categoryId || a.categoryName,
          name: a.categoryName || 'Uncategorized',
          color: '#64748b',
          count: countsByName.get(a.categoryName) ?? 0,
        });
      }
    }

    return rows.sort((a, b) => b.count - a.count);
  }, [categories, scopedAchievements]);

  const maxCategoryCount = useMemo(
    () => Math.max(1, ...categoryStats.map((c) => c.count)),
    [categoryStats]
  );

  // --- Totals by Level ---
  const levelStats = useMemo(() => {
    const counts = new Map<AchievementLevel, number>();
    for (const a of scopedAchievements) {
      counts.set(a.level, (counts.get(a.level) ?? 0) + 1);
    }

    return ACHIEVEMENT_LEVELS.map((level) => ({
      level,
      color: LEVEL_COLORS[level],
      count: counts.get(level) ?? 0,
    }));
  }, [scopedAchievements]);

  const maxLevelCount = useMemo(
    () => Math.max(1, ...levelStats.map((l) => l.count)),
    [levelStats]
  );

  // --- Totals by Month ---
  const allMonthStats = useMemo<MonthStat[]>(() => {
    const counts = new Map<string, number>();
    for (const a of scopedAchievements) {
      const parsed = parseISODate(a.eventDate);
      if (!parsed) continue;
      const key = `${parsed.year}-${String(parsed.month).padStart(2, '0')}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => {
        const formatted = formatMonthKey(key);
        return {
          key,
          label: formatted.label,
          shortLabel: formatted.shortLabel,
          count,
        };
      });
  }, [scopedAchievements]);

  const recentMonthStats = useMemo(
    () => allMonthStats.slice(-12),
    [allMonthStats]
  );

  const maxMonthCount = useMemo(
    () => Math.max(1, ...recentMonthStats.map((m) => m.count)),
    [recentMonthStats]
  );

  // --- Top Achievers ---
  const topAchievers = useMemo<TopAchieverRow[]>(() => {
    const acc = new Map<string, TopAchieverRow>();

    for (const a of scopedAchievements) {
      const achSchool = schoolMap.get(a.schoolId);
      const levelRank = LEVEL_RANK[a.level] ?? 1;

      a.studentIds.forEach((studentId, index) => {
        const stu = studentMap.get(studentId);
        const fallbackName = a.studentNames[index] ?? 'Student';
        const stuSchool = stu ? schoolMap.get(stu.schoolId) : achSchool;

        const existing = acc.get(studentId);
        if (!existing) {
          acc.set(studentId, {
            studentId,
            name: stu?.name ?? fallbackName,
            admissionNo: stu?.admissionNo ?? '—',
            classLabel: stu ? `${stu.className}${stu.section ? `-${stu.section}` : ''}` : '—',
            schoolShortName: stuSchool?.shortName ?? '—',
            schoolName: stuSchool?.name ?? '—',
            count: 1,
            highestLevel: a.level,
            highestLevelRank: levelRank,
          });
        } else {
          existing.count += 1;
          if (levelRank > existing.highestLevelRank) {
            existing.highestLevel = a.level;
            existing.highestLevelRank = levelRank;
          }
        }
      });
    }

    return Array.from(acc.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.highestLevelRank !== a.highestLevelRank) {
        return b.highestLevelRank - a.highestLevelRank;
      }
      return a.name.localeCompare(b.name);
    });
  }, [scopedAchievements, studentMap, schoolMap]);

  const topAchieversDisplay = useMemo(() => topAchievers.slice(0, 10), [topAchievers]);

  // --- Export Excel (.xlsx) ---
  function handleExportExcel() {
    const wb = XLSX.utils.book_new();
    const totalAch = scopedAchievements.length;
    const generatedAt = new Date().toLocaleString();

    // 1. Summary Sheet
    const summaryRows: Array<Record<string, string | number>> = [
      { Metric: 'Report Scope', Value: scopeLabel },
      { Metric: 'Generated At', Value: generatedAt },
      { Metric: 'Total Achievements', Value: totalAch },
      { Metric: 'Total Students', Value: scopedStudents.length },
      { Metric: "Today's Birthdays", Value: todayBirthdays.length },
      { Metric: 'Upcoming 7-Day Birthdays', Value: upcomingBirthdays.length },
    ];

    if (isAllSchools) {
      summaryRows.push({ Metric: '', Value: '' });
      summaryRows.push({ Metric: 'School Breakdown', Value: 'Achievements / Students' });
      for (const row of schoolStats) {
        summaryRows.push({
          Metric: `${row.school.name} (${row.school.shortName})`,
          Value: `${row.achievementsCount} achievements / ${row.studentsCount} students`,
        });
      }
    }
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

    // 2. By Category Sheet
    const categoryRows = categoryStats.map((c) => ({
      Category: c.name,
      Achievements: c.count,
      'Share (%)': totalAch > 0 ? Number(((c.count / totalAch) * 100).toFixed(1)) : 0,
    }));
    const wsCategory = XLSX.utils.json_to_sheet(categoryRows);
    XLSX.utils.book_append_sheet(wb, wsCategory, 'By Category');

    // 3. By Level Sheet
    const levelRows = levelStats.map((l) => ({
      Level: l.level,
      Achievements: l.count,
      'Share (%)': totalAch > 0 ? Number(((l.count / totalAch) * 100).toFixed(1)) : 0,
    }));
    const wsLevel = XLSX.utils.json_to_sheet(levelRows);
    XLSX.utils.book_append_sheet(wb, wsLevel, 'By Level');

    // 4. By Month Sheet
    const monthRows = allMonthStats.map((m) => ({
      'Month Key': m.key,
      Month: m.label,
      Achievements: m.count,
    }));
    const wsMonth = XLSX.utils.json_to_sheet(
      monthRows.length > 0 ? monthRows : [{ 'Month Key': '—', Month: 'No Data', Achievements: 0 }]
    );
    XLSX.utils.book_append_sheet(wb, wsMonth, 'By Month');

    // 5. Top Achievers Sheet
    const achieverRows = topAchievers.map((t, idx) => ({
      Rank: idx + 1,
      'Student Name': t.name,
      'Admission No': t.admissionNo,
      Class: t.classLabel,
      School: t.schoolShortName,
      'Achievements Count': t.count,
      'Highest Level': t.highestLevel,
    }));
    const wsAchievers = XLSX.utils.json_to_sheet(
      achieverRows.length > 0
        ? achieverRows
        : [{ Rank: '-', 'Student Name': 'No achievers recorded', 'Achievements Count': 0 }]
    );
    XLSX.utils.book_append_sheet(wb, wsAchievers, 'Top Achievers');

    // 6. Full Achievements List Sheet
    const fullAchRows = [...scopedAchievements]
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate))
      .map((a) => {
        const sch = schoolMap.get(a.schoolId);
        return {
          Title: a.title,
          'Event Name': a.eventName,
          'Event Date': a.eventDate,
          'Academic Year': a.academicYear,
          School: sch ? `${sch.name} (${sch.shortName})` : a.schoolId,
          Category: a.categoryName,
          Level: a.level,
          Position: a.position,
          'Event Type': a.eventType,
          Students: a.studentNames.join(', '),
          Venue: a.venue ?? '',
          'Certificate No': a.certificateNo ?? '',
        };
      });
    const wsFull = XLSX.utils.json_to_sheet(
      fullAchRows.length > 0
        ? fullAchRows
        : [{ Title: 'No achievements recorded for this scope' }]
    );
    XLSX.utils.book_append_sheet(wb, wsFull, 'Full Achievements List');

    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `nava-report-${safeFileName(scopeShortLabel)}-${dateStamp}.xlsx`;
    XLSX.writeFile(wb, fileName);
    setExportStatus(`Exported Excel report: ${fileName}`);
  }

  // --- Export PDF (.pdf) ---
  function handleExportPdf() {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;
    let y = 16;

    const ensureSpace = (neededHeight: number) => {
      if (y + neededHeight > pageHeight - 16) {
        doc.addPage();
        y = 16;
      }
    };

    const drawSectionTitle = (title: string) => {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(title, margin, y);
      y += 2;
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.line(margin, y, pageWidth - margin, y);
      y += 5;
    };

    const drawTable = (
      headers: string[],
      colWidths: number[],
      rows: Array<Array<string | number>>
    ) => {
      const rowHeight = 7;
      ensureSpace(rowHeight * 2);

      // Header row
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);

      let x = margin + 2;
      headers.forEach((h, i) => {
        doc.text(String(h), x, y + 4.8);
        x += colWidths[i];
      });
      y += rowHeight;

      // Body rows
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);

      if (rows.length === 0) {
        ensureSpace(rowHeight);
        doc.text('No records available.', margin + 2, y + 4.8);
        y += rowHeight + 3;
        return;
      }

      rows.forEach((row, idx) => {
        ensureSpace(rowHeight);
        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y, contentWidth, rowHeight, 'F');
        }
        let cellX = margin + 2;
        row.forEach((val, colIdx) => {
          const maxChars = Math.max(6, Math.floor(colWidths[colIdx] / 1.9));
          const textStr = String(val ?? '');
          const clipped =
            textStr.length > maxChars ? `${textStr.slice(0, maxChars - 1)}…` : textStr;
          doc.text(clipped, cellX, y + 4.8);
          cellX += colWidths[colIdx];
        });
        y += rowHeight;
      });
      y += 5;
    };

    // Header Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text('Achievements & Student Analytics Report', margin, 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(203, 213, 225);
    doc.text(`Scope: ${scopeLabel}`, margin, 20);
    doc.text(`Generated: ${new Date().toLocaleString()}`, margin, 25.5);

    y = 38;

    // KPI Summary Boxes
    const kpis = [
      { label: 'Total Achievements', value: String(scopedAchievements.length) },
      { label: 'Total Students', value: String(scopedStudents.length) },
      { label: "Today's Birthdays", value: String(todayBirthdays.length) },
      { label: 'Next 7-Day Birthdays', value: String(upcomingBirthdays.length) },
    ];
    const boxGap = 4;
    const boxWidth = (contentWidth - boxGap * 3) / 4;
    kpis.forEach((kpi, idx) => {
      const bx = margin + idx * (boxWidth + boxGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(bx, y, boxWidth, 18, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.label, bx + 3, y + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(kpi.value, bx + 3, y + 14);
    });
    y += 26;

    // Totals by School (when in All Schools view)
    if (isAllSchools) {
      drawSectionTitle('Totals by School');
      drawTable(
        ['School', 'Code', 'Achievements', 'Students'],
        [95, 25, 32, 30],
        schoolStats.map((s) => [
          s.school.name,
          s.school.shortName,
          s.achievementsCount,
          s.studentsCount,
        ])
      );
    }

    // Totals by Category
    drawSectionTitle('Totals by Category');
    const totalAch = scopedAchievements.length;
    drawTable(
      ['Category', 'Achievements', 'Share'],
      [112, 35, 35],
      categoryStats.map((c) => [
        c.name,
        c.count,
        totalAch > 0 ? `${((c.count / totalAch) * 100).toFixed(1)}%` : '0.0%',
      ])
    );

    // Totals by Level
    drawSectionTitle('Totals by Level');
    drawTable(
      ['Level', 'Achievements', 'Share'],
      [112, 35, 35],
      levelStats.map((l) => [
        l.level,
        l.count,
        totalAch > 0 ? `${((l.count / totalAch) * 100).toFixed(1)}%` : '0.0%',
      ])
    );

    // Totals by Month
    drawSectionTitle('Totals by Month');
    drawTable(
      ['Month', 'Achievements'],
      [130, 52],
      allMonthStats.map((m) => [m.label, m.count])
    );

    // Top Achievers
    drawSectionTitle('Top Achievers');
    drawTable(
      ['Rank', 'Student', 'Class', 'School', 'Count', 'Highest Level'],
      [14, 58, 28, 24, 20, 38],
      topAchievers.slice(0, 15).map((t, i) => [
        `#${i + 1}`,
        t.name,
        t.classLabel,
        t.schoolShortName,
        t.count,
        t.highestLevel,
      ])
    );

    // Achievements List
    drawSectionTitle('Achievements Summary');
    const sortedAchievements = [...scopedAchievements].sort((a, b) =>
      b.eventDate.localeCompare(a.eventDate)
    );
    drawTable(
      ['Date', 'Title', 'Category', 'Level', 'Students'],
      [26, 62, 32, 24, 38],
      sortedAchievements.map((a) => [
        formatDisplayDate(a.eventDate),
        a.title,
        a.categoryName,
        a.level,
        a.studentNames.join(', '),
      ])
    );

    // Page numbers
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i += 1) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Nava Bharath Studio • ${scopeShortLabel} • Page ${i} of ${pageCount}`,
        margin,
        pageHeight - 8
      );
    }

    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `nava-report-${safeFileName(scopeShortLabel)}-${dateStamp}.pdf`;
    doc.save(fileName);
    setExportStatus(`Exported PDF report: ${fileName}`);
  }

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {scopeShortLabel}
            </span>
            <span className="text-xs font-medium text-slate-500">
              Overview &amp; Analytics
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {currentSchool ? `${currentSchool.name} Dashboard` : 'All Schools Dashboard'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track achievements, student milestones, birthday alerts, and export formatted reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel Report (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            <FileText className="h-4 w-4" />
            Export PDF Report (.pdf)
          </button>
        </div>
      </div>

      {exportStatus && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 shrink-0" />
            <span>{exportStatus}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportStatus(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Achievements</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Trophy className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : scopedAchievements.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Across {isAllSchools ? `${schools.length} schools` : scopeShortLabel}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Students</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : scopedStudents.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">Active student directory records</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Today&apos;s Birthdays</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-50 text-pink-600">
              <Cake className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : todayBirthdays.length}
          </div>
          <p className="mt-1 truncate text-xs text-slate-500">
            {todayBirthdays.length > 0
              ? todayBirthdays.map((s) => s.name).join(', ')
              : 'No birthdays today'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Upcoming 7-Day Birthdays</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <CalendarDays className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : upcomingBirthdays.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">Next 7 days (excl. today)</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Quick Actions
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('achievements')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-100"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
              <Plus className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">Add Achievement</div>
              <div className="text-xs text-slate-500">Record individual or team award</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('birthdays')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-100"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-pink-600 text-white">
              <Cake className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">View Birthdays</div>
              <div className="text-xs text-slate-500">Today &amp; upcoming 7 days</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('poster-studio')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-100"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">Open Poster Studio</div>
              <div className="text-xs text-slate-500">Design &amp; export posters</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-100"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">Import Students</div>
              <div className="text-xs text-slate-500">Directory &amp; Excel upload</div>
            </div>
          </button>
        </div>
      </div>

      {/* Reports & Analytics */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-bold text-slate-900">Reports &amp; Analytics</h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Filtered by: {scopeLabel}
          </span>
        </div>

        {/* Totals by School (All Schools view or Group Comparison) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">
                {isAllSchools ? 'Totals by School' : 'School Comparison'}
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              {isAllSchools
                ? `${achievements.length} total achievements`
                : `Highlighting ${scopeShortLabel}`}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {schoolStats.map(({ school, achievementsCount, studentsCount }) => {
              const isSelected = !isAllSchools && school.id === currentSchoolId;
              const pct = Math.round((achievementsCount / maxSchoolAchievements) * 100);
              return (
                <div
                  key={school.id}
                  className={`rounded-xl border p-4 transition ${
                    isSelected
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: school.primaryColor }}
                        />
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {school.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {school.shortName} • {studentsCount} students
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-bold text-slate-900">
                        {achievementsCount}
                      </span>
                      <span className="block text-[11px] text-slate-500">awards</span>
                    </div>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: school.primaryColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category & Level Breakdowns */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Totals by Category */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-slate-600" />
                <h3 className="text-base font-semibold text-slate-900">Totals by Category</h3>
              </div>
              <span className="text-xs text-slate-500">
                {scopedAchievements.length} total
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {categoryStats.map((cat) => {
                const widthPct = Math.round((cat.count / maxCategoryCount) * 100);
                const sharePct =
                  scopedAchievements.length > 0
                    ? Math.round((cat.count / scopedAchievements.length) * 100)
                    : 0;
                return (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">{cat.name}</span>
                      <span className="font-semibold text-slate-900">
                        {cat.count}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          ({sharePct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${cat.count > 0 ? Math.max(4, widthPct) : 0}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals by Level */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-slate-600" />
                <h3 className="text-base font-semibold text-slate-900">Totals by Level</h3>
              </div>
              <span className="text-xs text-slate-500">School to International</span>
            </div>

            <div className="mt-4 space-y-3">
              {levelStats.map((lvl) => {
                const widthPct = Math.round((lvl.count / maxLevelCount) * 100);
                const sharePct =
                  scopedAchievements.length > 0
                    ? Math.round((lvl.count / scopedAchievements.length) * 100)
                    : 0;
                return (
                  <div key={lvl.level} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">{lvl.level}</span>
                      <span className="font-semibold text-slate-900">
                        {lvl.count}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          ({sharePct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${lvl.count > 0 ? Math.max(4, widthPct) : 0}%`,
                          backgroundColor: lvl.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Totals by Month & Top Achievers */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Totals by Month */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-slate-600" />
                <h3 className="text-base font-semibold text-slate-900">Totals by Month</h3>
              </div>
              <span className="text-xs text-slate-500">Recent active months</span>
            </div>

            {recentMonthStats.length === 0 ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center">
                <p className="text-sm font-medium text-slate-600">
                  No achievements recorded yet
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('achievements')}
                  className="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Add First Achievement
                </button>
              </div>
            ) : (
              <div className="mt-6 flex h-52 items-end gap-2 border-b border-slate-200 pb-2">
                {recentMonthStats.map((m) => {
                  const heightPct = Math.round((m.count / maxMonthCount) * 100);
                  return (
                    <div
                      key={m.key}
                      className="flex flex-1 flex-col items-center justify-end gap-1.5"
                      title={`${m.label}: ${m.count} achievement(s)`}
                    >
                      <span className="text-xs font-semibold text-slate-700">
                        {m.count}
                      </span>
                      <div className="flex h-36 w-full max-w-[36px] items-end rounded-t-lg bg-slate-100">
                        <div
                          className="w-full rounded-t-lg bg-indigo-600 transition-all duration-300"
                          style={{ height: `${Math.max(10, heightPct)}%` }}
                        />
                      </div>
                      <span className="truncate text-[11px] font-medium text-slate-500">
                        {m.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Top Achievers */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Medal className="h-4 w-4 text-amber-600" />
                <h3 className="text-base font-semibold text-slate-900">Top Achievers</h3>
              </div>
              <span className="text-xs text-slate-500">
                Top {Math.min(10, topAchieversDisplay.length)} students
              </span>
            </div>

            {topAchieversDisplay.length === 0 ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center">
                <p className="text-sm font-medium text-slate-600">
                  No student achievements found
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {topAchieversDisplay.map((achiever, index) => (
                  <div
                    key={achiever.studentId}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          index === 0
                            ? 'bg-amber-100 text-amber-800'
                            : index === 1
                              ? 'bg-slate-200 text-slate-800'
                              : index === 2
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {achiever.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {achiever.classLabel} • {achiever.schoolShortName}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                        style={{
                          backgroundColor:
                            LEVEL_COLORS[achiever.highestLevel] ?? '#64748b',
                        }}
                      >
                        {achiever.highestLevel}
                      </span>
                      <span className="min-w-[2.25rem] text-right text-sm font-bold text-slate-900">
                        {achiever.count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
