import type {
  Achievement,
  PosterElement,
  PosterPreset,
  School,
  Student,
} from '../types';
import {
  formatDisplayDate,
  formatMonthDay,
  getUpcomingAge,
  parseISODate,
  toISODateString,
} from './dateUtils';
import {
  ACHIEVEMENT_LAYOUTS,
  BIRTHDAY_LAYOUTS,
  POSTER_EXPORT_SIZES,
  type PosterExportSize,
  type StudioPosterLayout,
} from './posterLayouts';

export interface PosterRenderContext {
  school: School;
  student?: Student | null;
  achievement?: Achievement | null;
  students?: Student[];
  posterDate?: string;
}

export interface AutoFitOptions {
  initialFontSize: number;
  minFontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  lineHeight?: number;
}

export interface AutoFitResult {
  fontSize: number;
  lines: string[];
  lineHeightPx: number;
}

const FONT_WEIGHT_MAP: Record<string, string> = {
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
};

function getCanvasFont(
  fontSize: number,
  fontFamily = 'system-ui, sans-serif',
  fontWeight = 'normal',
  fontStyle = 'normal'
): string {
  const weight = FONT_WEIGHT_MAP[fontWeight] ?? fontWeight;
  return `${fontStyle} ${weight} ${fontSize}px ${fontFamily}`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = '';
        }
        // Handle single word wider than maxWidth
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth || chunk.length === 0) {
              chunk += ch;
            } else {
              lines.push(chunk);
              chunk = ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [''];
}

/**
 * Automatically shrinks font size until wrapped text fits cleanly inside (maxWidth, maxHeight).
 */
export function autoFitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  options: AutoFitOptions
): AutoFitResult {
  const safeW = Math.max(20, maxWidth);
  const safeH = Math.max(16, maxHeight);
  const minSize = options.minFontSize ?? 11;
  const lineHeightRatio = options.lineHeight ?? 1.22;
  const family = options.fontFamily || 'system-ui, sans-serif';
  const weight = options.fontWeight || 'normal';
  const style = options.fontStyle || 'normal';

  let size = Math.max(minSize, Math.round(options.initialFontSize));

  while (size >= minSize) {
    ctx.font = getCanvasFont(size, family, weight, style);
    const lines = wrapTextLines(ctx, text, safeW);
    const lineHeightPx = size * lineHeightRatio;
    const totalHeight = lines.length * lineHeightPx;
    const widestLine = lines.reduce(
      (max, line) => Math.max(max, ctx.measureText(line).width),
      0
    );

    if (totalHeight <= safeH && widestLine <= safeW + 1) {
      return { fontSize: size, lines, lineHeightPx };
    }

    size -= size > 36 ? 2 : 1;
  }

  ctx.font = getCanvasFont(minSize, family, weight, style);
  const fallbackLines = wrapTextLines(ctx, text, safeW);
  return {
    fontSize: minSize,
    lines: fallbackLines,
    lineHeightPx: minSize * lineHeightRatio,
  };
}

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;

/**
 * Browser helper for live UI preview so DOM text uses the exact same auto-fit font size as Canvas 2D.
 */
export function computeFittedFontSize(
  text: string,
  maxWidth: number,
  maxHeight: number,
  options: AutoFitOptions
): number {
  if (typeof document === 'undefined') return options.initialFontSize;
  if (!sharedMeasureCtx) {
    const c = document.createElement('canvas');
    sharedMeasureCtx = c.getContext('2d');
  }
  if (!sharedMeasureCtx) return options.initialFontSize;
  return autoFitText(sharedMeasureCtx, text, maxWidth, maxHeight, options).fontSize;
}

/**
 * Resolves {{token}} placeholders in poster text elements using school, student, and achievement data.
 */
export function resolveTextTokens(
  rawText: string | undefined,
  ctxData: PosterRenderContext
): string {
  if (!rawText) return '';
  const { school, student, achievement, students, posterDate } = ctxData;

  const studentNamesList =
    achievement?.studentNames && achievement.studentNames.length > 0
      ? achievement.studentNames
      : students && students.length > 0
        ? students.map((s) => s.name)
        : student
          ? [student.name]
          : ['Student Name'];

  const primaryStudent = student ?? students?.[0] ?? null;
  const studentClassText = primaryStudent
    ? `${primaryStudent.className}${primaryStudent.section ? ` - ${primaryStudent.section}` : ''}`
    : '';
  const effectiveDateStr = posterDate || primaryStudent?.dob || toISODateString(new Date());
  const parsedDate = parseISODate(effectiveDateStr) ?? parseISODate(toISODateString(new Date()));
  const birthdayDateDots = parsedDate
    ? `${String(parsedDate.day).padStart(2, '0')}.${String(parsedDate.month).padStart(2, '0')}.${parsedDate.year}`
    : '';

  const upcomingAge = primaryStudent?.dob ? getUpcomingAge(primaryStudent.dob) : null;

  const replacements: Record<string, string> = {
    schoolName: school.name || '',
    schoolShortName: school.shortName || '',
    schoolTagline: school.tagline || '',
    schoolAddress: school.address || '',
    schoolFooter: school.footerText || '',
    principalName: school.principalName || '',
    principalTitle: school.principalTitle || 'Principal',
    studentName: primaryStudent?.name || studentNamesList[0] || '',
    studentNames: studentNamesList.join(' • '),
    studentClass: studentClassText,
    studentHouse: primaryStudent?.house || '',
    studentDob: primaryStudent?.dob ? formatMonthDay(primaryStudent.dob) : '',
    birthdayDateDots,
    upcomingAge: upcomingAge !== null ? `${upcomingAge}` : '',
    achievementTitle: achievement?.title || 'Outstanding Achievement',
    eventName: achievement?.eventName || '',
    eventDate: achievement?.eventDate ? formatDisplayDate(achievement.eventDate) : '',
    eventLevel: achievement?.level || '',
    eventPosition: achievement?.position || '',
    categoryName: achievement?.categoryName || '',
    eventMeta: achievement
      ? [achievement.position, achievement.level ? `${achievement.level} Level` : '', achievement.categoryName]
          .filter(Boolean)
          .join(' • ')
      : '',
    achievementDescription: achievement?.description || '',
    venue: achievement?.venue || '',
    certificateNo: achievement?.certificateNo || '',
  };

  return rawText.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    return replacements[key] ?? '';
  });
}

const imageCache = new Map<string, HTMLImageElement>();

function loadImage(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawImageFitted(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain' | 'fill' = 'cover',
  adjust?: { zoom?: number; offsetX?: number; offsetY?: number }
) {
  const iw = img.naturalWidth || img.width || w;
  const ih = img.naturalHeight || img.height || h;
  if (iw <= 0 || ih <= 0) return;

  if (fit === 'fill') {
    ctx.drawImage(img, x, y, w, h);
    return;
  }

  const zoom = fit === 'cover' ? Math.max(1, adjust?.zoom ?? 1) : 1;
  const scale =
    (fit === 'contain' ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih)) * zoom;
  const drawW = iw * scale;
  const drawH = ih * scale;
  const ox = fit === 'cover' ? Math.min(100, Math.max(0, adjust?.offsetX ?? 50)) / 100 : 0.5;
  const oy = fit === 'cover' ? Math.min(100, Math.max(0, adjust?.offsetY ?? 50)) / 100 : 0.5;
  const dx = x + (w - drawW) * ox;
  const dy = y + (h - drawH) * oy;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function paintGradient(
  ctx: CanvasRenderingContext2D,
  gradientStr: string,
  w: number,
  h: number
): boolean {
  // Parse linear-gradient(135deg, #color1, #color2)
  const hexMatches = gradientStr.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g);
  if (!hexMatches || hexMatches.length < 2) return false;

  const angleMatch = gradientStr.match(/(-?\d+)deg/);
  const angleDeg = angleMatch ? Number(angleMatch[1]) : 135;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const len = Math.max(w, h) * 0.72;
  const x0 = cx - Math.cos(rad) * len;
  const y0 = cy - Math.sin(rad) * len;
  const x1 = cx + Math.cos(rad) * len;
  const y1 = cy + Math.sin(rad) * len;

  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  const count = hexMatches.length;
  hexMatches.forEach((color, idx) => {
    grad.addColorStop(idx / (count - 1), color);
  });
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  return true;
}

export function collectPosterPhotos(
  element: PosterElement,
  ctxData: PosterRenderContext
): string[] {
  const { student, achievement, students } = ctxData;
  const dataKey = element.dataKey;

  if (element.type === 'image') {
    return element.imageUrl ? [element.imageUrl] : [];
  }

  if (
    dataKey === 'teamPhotos' ||
    (achievement && (achievement.eventType === 'team' || achievement.photos.length > 1))
  ) {
    const studentPhotos = (students ?? [])
      .map((s) => s.photoUrl)
      .filter((u): u is string => Boolean(u));
    const eventPhotos = (achievement?.photos ?? []).filter(Boolean);
    if (dataKey === 'teamPhotos' && studentPhotos.length > 1) {
      return studentPhotos.slice(0, 6);
    }
    if (eventPhotos.length > 0) return eventPhotos.slice(0, 6);
    if (studentPhotos.length > 0) return studentPhotos.slice(0, 6);
  }

  if (dataKey === 'eventPhoto' && achievement?.photos?.length) {
    return [achievement.photos[0]];
  }

  if (student?.photoUrl) return [student.photoUrl];
  if (students?.[0]?.photoUrl) return [students[0].photoUrl];
  if (achievement?.photos?.[0]) return [achievement.photos[0]];
  if (element.imageUrl) return [element.imageUrl];
  return [];
}

function drawInitialsPlaceholder(
  ctx: CanvasRenderingContext2D,
  name: string,
  school: School,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.fillStyle = school.primaryColor || '#1e3a8a';
  ctx.fillRect(x, y, w, h);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'NB';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(Math.min(w, h) * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials, x + w / 2, y + h / 2);
}

async function renderSingleElement(
  ctx: CanvasRenderingContext2D,
  el: PosterElement,
  ctxData: PosterRenderContext
) {
  if (!el.visible) return;

  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;

  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (el.shadow) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
  }

  const radius = el.borderRadius ?? 0;

  // Background fill for shape / badge / text-with-bg / signature-with-bg
  if (el.backgroundColor) {
    drawRoundedRectPath(ctx, el.x, el.y, el.width, el.height, radius);
    ctx.fillStyle = el.backgroundColor;
    ctx.fill();
  }

  // Clear shadow for inner content
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  if (el.type === 'crest') {
    const src = ctxData.school.logoUrl || ctxData.school.crestSvg || el.imageUrl;
    const img = await loadImage(src);
    if (img) {
      ctx.save();
      drawRoundedRectPath(ctx, el.x, el.y, el.width, el.height, radius);
      ctx.clip();
      drawImageFitted(ctx, img, el.x, el.y, el.width, el.height, el.objectFit ?? 'contain');
      ctx.restore();
    }
  } else if (el.type === 'signature') {
    const src = ctxData.school.signatureUrl || el.imageUrl;
    const img = await loadImage(src);
    if (img) {
      ctx.save();
      drawRoundedRectPath(ctx, el.x, el.y, el.width, el.height, radius);
      ctx.clip();
      drawImageFitted(
        ctx,
        img,
        el.x + 8,
        el.y + 4,
        Math.max(10, el.width - 16),
        Math.max(10, el.height - 8),
        el.objectFit ?? 'contain'
      );
      ctx.restore();
    }
  } else if (el.type === 'photo' || el.type === 'image') {
    const photoUrls = collectPosterPhotos(el, ctxData);
    ctx.save();
    drawRoundedRectPath(ctx, el.x, el.y, el.width, el.height, radius);
    ctx.clip();

    if (photoUrls.length === 0) {
      const fallbackName =
        ctxData.student?.name || ctxData.achievement?.studentNames?.[0] || ctxData.school.shortName;
      drawInitialsPlaceholder(ctx, fallbackName, ctxData.school, el.x, el.y, el.width, el.height);
    } else if (photoUrls.length === 1) {
      const img = await loadImage(photoUrls[0]);
      if (img) {
        drawImageFitted(ctx, img, el.x, el.y, el.width, el.height, el.objectFit ?? 'cover', {
          zoom: el.photoZoom,
          offsetX: el.photoOffsetX,
          offsetY: el.photoOffsetY,
        });
      } else {
        drawInitialsPlaceholder(ctx, ctxData.school.shortName, ctxData.school, el.x, el.y, el.width, el.height);
      }
    } else {
      // Single horizontal row for multi-photo achievements
      const count = photoUrls.length;
      const cols = count;
      const gap = 8;
      const cellW = (el.width - gap * (cols - 1)) / cols;
      const cellH = el.height;

      const loaded = await Promise.all(photoUrls.map((u) => loadImage(u)));
      loaded.forEach((img, idx) => {
        const cellX = el.x + idx * (cellW + gap);
        const cellY = el.y;
        ctx.save();
        drawRoundedRectPath(ctx, cellX, cellY, cellW, cellH, Math.min(12, radius));
        ctx.clip();
        if (img) {
          drawImageFitted(ctx, img, cellX, cellY, cellW, cellH, 'cover', {
            zoom: el.photoZoom,
            offsetX: el.photoOffsetX,
            offsetY: el.photoOffsetY,
          });
        } else {
          drawInitialsPlaceholder(ctx, `${idx + 1}`, ctxData.school, cellX, cellY, cellW, cellH);
        }
        ctx.restore();
      });
    }
    ctx.restore();
  } else if (el.type === 'text' || el.type === 'badge') {
    const resolved = resolveTextTokens(el.text, ctxData);
    const padX = el.type === 'badge' ? 18 : 6;
    const padY = el.type === 'badge' ? 6 : 4;
    const innerW = Math.max(20, el.width - padX * 2);
    const innerH = Math.max(16, el.height - padY * 2);

    const fitted = autoFitText(ctx, resolved, innerW, innerH, {
      initialFontSize: el.fontSize ?? 28,
      minFontSize: 11,
      fontFamily: el.fontFamily ?? 'system-ui, sans-serif',
      fontWeight: el.fontWeight ?? 'bold',
      fontStyle: el.fontStyle ?? 'normal',
      lineHeight: el.lineHeight ?? 1.2,
    });

    ctx.font = getCanvasFont(
      fitted.fontSize,
      el.fontFamily ?? 'system-ui, sans-serif',
      el.fontWeight ?? 'bold',
      el.fontStyle ?? 'normal'
    );
    ctx.fillStyle = el.color ?? '#ffffff';
    ctx.textBaseline = 'middle';

    const align = el.textAlign ?? 'center';
    ctx.textAlign = align;
    const textX =
      align === 'left'
        ? el.x + padX
        : align === 'right'
          ? el.x + el.width - padX
          : el.x + el.width / 2;

    const totalTextH = fitted.lines.length * fitted.lineHeightPx;
    const startY =
      el.type === 'badge'
        ? el.y + el.height / 2 - totalTextH / 2 + fitted.lineHeightPx / 2
        : el.y + padY + fitted.lineHeightPx / 2;

    fitted.lines.forEach((line, idx) => {
      ctx.fillText(line, textX, startY + idx * fitted.lineHeightPx);
    });
  }

  // Border stroke
  if (el.borderWidth && el.borderWidth > 0 && el.borderColor) {
    drawRoundedRectPath(ctx, el.x, el.y, el.width, el.height, radius);
    ctx.lineWidth = el.borderWidth;
    ctx.strokeStyle = el.borderColor;
    ctx.stroke();
  }

  ctx.restore();
}

export interface RenderPosterParams {
  layout: StudioPosterLayout;
  school: School;
  student?: Student | null;
  achievement?: Achievement | null;
  students?: Student[];
  posterDate?: string;
  size?: PosterExportSize;
  format?: 'png' | 'jpeg';
  quality?: number;
}

/**
 * Renders a poster layout with school/student/achievement bindings to a PNG or JPEG data URL.
 */
export async function renderPosterToDataUrl(
  params: RenderPosterParams
): Promise<string> {
  const {
    layout,
    school,
    student,
    achievement,
    students,
    posterDate,
    size = '1080x1080',
    format = 'png',
    quality = 0.94,
  } = params;

  const sizeCfg = POSTER_EXPORT_SIZES[size] ?? POSTER_EXPORT_SIZES['1080x1080'];
  const targetW = sizeCfg.width;
  const targetH = sizeCfg.height;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  // 1. Solid color or gradient base
  ctx.fillStyle = layout.backgroundColor || '#1e3a8a';
  ctx.fillRect(0, 0, targetW, targetH);

  if (layout.backgroundGradient) {
    paintGradient(ctx, layout.backgroundGradient, targetW, targetH);
  }

  // 2. Background image with opacity & blur
  if (layout.backgroundImageUrl) {
    const bgImg = await loadImage(layout.backgroundImageUrl);
    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = layout.backgroundImageOpacity ?? 1;
      const blurPx = layout.backgroundBlur ?? 0;
      if (blurPx > 0 && 'filter' in ctx) {
        ctx.filter = `blur(${blurPx}px)`;
      }
      const pad = blurPx > 0 ? blurPx * 2 : 0;
      drawImageFitted(
        ctx,
        bgImg,
        -pad,
        -pad,
        targetW + pad * 2,
        targetH + pad * 2,
        'cover'
      );
      ctx.restore();
    }
  }

  // 3. Background color overlay
  if (
    layout.backgroundOverlayColor &&
    layout.backgroundOverlayOpacity &&
    layout.backgroundOverlayOpacity > 0
  ) {
    ctx.save();
    ctx.globalAlpha = layout.backgroundOverlayOpacity;
    ctx.fillStyle = layout.backgroundOverlayColor;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.restore();
  }

  // 4. Scale & center elements from layout coordinate space to target export size
  const baseW = layout.width || 1080;
  const baseH = layout.height || 1080;
  const scale = Math.min(targetW / baseW, targetH / baseH);
  const offsetX = (targetW - baseW * scale) / 2;
  const offsetY = (targetH - baseH * scale) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  const sortedElements = [...layout.elements].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );
  const renderContext: PosterRenderContext = {
    school,
    student,
    achievement,
    students,
    posterDate,
  };

  for (const el of sortedElements) {
    await renderSingleElement(ctx, el, renderContext);
  }

  ctx.restore();

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  return canvas.toDataURL(mime, quality);
}

/**
 * Headless birthday poster renderer used by Poster Studio and 1-click bulk ZIP in BirthdaysPage.
 */
export async function renderBirthdayPosterToDataUrl(params: {
  student: Student;
  school: School;
  preset?: PosterPreset | null;
  size?: '1080x1080' | '1080x1350' | '1080x1920' | 'A4' | 'A3';
  format?: 'png' | 'jpeg';
  quality?: number;
}): Promise<string> {
  const layout: StudioPosterLayout =
    (params.preset?.layout as StudioPosterLayout | undefined) ??
    BIRTHDAY_LAYOUTS[0].layout;

  return renderPosterToDataUrl({
    layout,
    school: params.school,
    student: params.student,
    size: params.size ?? '1080x1080',
    format: params.format ?? 'png',
    quality: params.quality ?? 0.94,
  });
}

/**
 * Headless achievement poster renderer for bulk achievement ZIP exports.
 */
export async function renderAchievementPosterToDataUrl(params: {
  achievement: Achievement;
  school: School;
  students?: Student[];
  preset?: PosterPreset | null;
  size?: '1080x1080' | '1080x1350' | '1080x1920' | 'A4' | 'A3';
  format?: 'png' | 'jpeg';
  quality?: number;
}): Promise<string> {
  const defaultLayout =
    params.achievement.eventType === 'team'
      ? ACHIEVEMENT_LAYOUTS[1].layout
      : ACHIEVEMENT_LAYOUTS[0].layout;

  const layout: StudioPosterLayout =
    (params.preset?.layout as StudioPosterLayout | undefined) ?? defaultLayout;

  return renderPosterToDataUrl({
    layout,
    school: params.school,
    achievement: params.achievement,
    students: params.students,
    student: params.students?.[0] ?? null,
    size: params.size ?? '1080x1080',
    format: params.format ?? 'png',
    quality: params.quality ?? 0.94,
  });
}
