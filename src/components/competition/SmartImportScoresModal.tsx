import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Violation, Achievement, AttendanceRecord, AttendanceSession } from '../../types';
import { StorageService } from '../../services/storage';
import {
  ParsedScoreDraft,
  ParsedScoreKind,
  compressImageForAI,
  extractAcademicGrade,
  extractTextFromWordFile,
  findBestStudentMatch,
  parsePastedScoreList,
} from '../../utils/smartScoreParser';
import {
  findDuplicateDraftViolations,
  formatDateShortVN,
} from '../../utils/duplicateViolationDetector';
import {
  X,
  Camera,
  Upload,
  ClipboardPaste,
  Sparkles,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Plus,
  Loader2,
  Image as ImageIcon,
  FileText,
  Save,
  UserCheck,
  RefreshCw,
} from 'lucide-react';

interface SmartImportScoresModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'image' | 'paste';
  initialKind?: 'auto' | ParsedScoreKind;
}

export const SmartImportScoresModal: React.FC<SmartImportScoresModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'image',
  initialKind = 'auto',
}) => {
  const {
    students,
    allStudents,
    classInfo,
    currentUser,
    activeRole,
    violations,
    competitionLogs,
    batchAddViolations,
    batchAddAchievements,
    saveAttendanceForDate,
    canCurrentUserEditScores,
  } = useApp();

  const [mode, setMode] = useState<'image' | 'paste'>(initialMode);
  const [defaultKind, setDefaultKind] = useState<'auto' | ParsedScoreKind>(initialKind);
  const [defaultDate, setDefaultDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [defaultSession, setDefaultSession] = useState<AttendanceSession>('morning');
  const [defaultPoints, setDefaultPoints] = useState<number>(2);
  const [defaultReason, setDefaultReason] = useState<string>('');

  // Image state
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [isDragging, setIsDragging] = useState(false);

  // Paste & Word file state
  const [rawText, setRawText] = useState<string>('');
  const [uploadedWordFileName, setUploadedWordFileName] = useState<string | null>(null);
  const [isReadingWord, setIsReadingWord] = useState(false);
  const [isDraggingWord, setIsDraggingWord] = useState(false);

  // Processing & Review state
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ParsedScoreDraft[]>([]);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const wordFileInputRef = useRef<HTMLInputElement>(null);

  const classStudents = useMemo(() => {
    const list = students && students.length > 0 ? students : allStudents || [];
    return [...list].sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
  }, [students, allStudents]);

  const isOfficerUser = activeRole === 'CANBOLOP';
  const officerRoleLabel = currentUser?.officerRole || 'Cán bộ lớp';

  // Reset transient state when opened
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setDefaultKind(initialKind);
      setErrorMessage(null);
      setInfoMessage(null);
      setShowDuplicateConfirm(false);
    }
  }, [isOpen, initialMode, initialKind]);

  // Reset duplicate confirm prompt whenever user edits drafts
  useEffect(() => {
    setShowDuplicateConfirm(false);
  }, [drafts]);

  // Detect duplicate violations on the same day (vs saved records AND within current batch)
  const duplicateDraftMap = useMemo(
    () =>
      findDuplicateDraftViolations({
        drafts,
        students: classStudents,
        existingViolations: violations || [],
        existingCompetitionLogs: competitionLogs || [],
      }),
    [drafts, classStudents, violations, competitionLogs]
  );

  // Support Ctrl+V pasting a screenshot directly while modal is open in image mode
  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            setMode('image');
            await handleImageSelected(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleImageSelected = async (file: File | Blob) => {
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const compressed = await compressImageForAI(file);
      setImagePreviewUrl(compressed.previewUrl);
      setImageBase64(compressed.base64);
      setImageMimeType(compressed.mimeType);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Không thể đọc hình ảnh đã chọn.');
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await handleImageSelected(file);
    }
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      await handleImageSelected(file);
    } else {
      setErrorMessage('Vui lòng thả tệp hình ảnh (JPG, PNG, WEBP...).');
    }
  };

  const handleWordFileSelected = async (file: File) => {
    setErrorMessage(null);
    setInfoMessage(null);

    const lowerName = (file.name || '').toLowerCase();
    if (!lowerName.endsWith('.docx') && !lowerName.endsWith('.doc') && !lowerName.endsWith('.txt')) {
      setErrorMessage('Vui lòng chọn tệp Word (.docx, .doc) hoặc tệp văn bản (.txt).');
      return;
    }

    setIsReadingWord(true);
    try {
      const extractedText = await extractTextFromWordFile(file);
      setRawText(extractedText);
      setUploadedWordFileName(file.name);

      // Automatically parse right away so the review table opens immediately
      const parsed = parsePastedScoreList(extractedText, classStudents, {
        defaultKind,
        defaultDate,
        defaultSession,
        defaultPoints,
        defaultReason,
      });

      if (parsed.length > 0) {
        setDrafts(parsed);
        const matchedCount = parsed.filter((d) => Boolean(d.matchedStudentId)).length;
        setInfoMessage(
          `Đã đọc file Word "${file.name}" và tự động tách ${parsed.length} dòng (khớp ${matchedCount}/${parsed.length} học sinh lớp ${classInfo?.name || '11A2'}). Vui lòng rà soát trước khi lưu.`
        );
      } else {
        setInfoMessage(
          `Đã tải nội dung từ file "${file.name}" vào khung văn bản. Bạn có thể bấm "Phân Tích Thông Minh (AI)" nếu file có định dạng tự do.`
        );
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Không thể đọc tệp Word đã chọn.');
    } finally {
      setIsReadingWord(false);
    }
  };

  const handleWordInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await handleWordFileSelected(file);
    }
    e.target.value = '';
  };

  const handleWordDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingWord(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleWordFileSelected(file);
    }
  };

  const mapServerItemsToDrafts = (serverItems: any[]): ParsedScoreDraft[] => {
    return serverItems.map((it, idx) => {
      const match = findBestStudentMatch(
        String(it.rawStudentName || ''),
        classStudents,
        String(it.matchedStudentId || '')
      );
      const rawKind = String(it.kind || '').toLowerCase().trim();
      const combinedText = `${it.titleOrType || ''} ${it.content || ''}`;
      let kind: ParsedScoreKind =
        rawKind === 'absent_excused'
          ? 'absent_excused'
          : rawKind === 'absent_unexcused'
          ? 'absent_unexcused'
          : rawKind === 'neutral'
          ? 'neutral'
          : rawKind === 'achievement'
          ? 'achievement'
          : 'violation';

      let pts =
        kind === 'absent_excused' || kind === 'neutral'
          ? 0
          : kind === 'absent_unexcused'
          ? 10
          : Math.max(1, Math.min(100, Math.round(Math.abs(Number(it.points) || defaultPoints || 2))));

      // Client-side Decision 88 safeguard for academic grades (8-10 => +2đ, 5-7 => 0đ neutral, <5 => -3đ)
      if (kind !== 'absent_excused' && kind !== 'absent_unexcused') {
        const academicGrade = extractAcademicGrade(combinedText);
        if (academicGrade !== null) {
          if (academicGrade >= 8) {
            kind = 'achievement';
            pts = 2;
          } else if (academicGrade >= 5) {
            kind = 'neutral';
            pts = 0;
          } else {
            kind = 'violation';
            pts = 3;
          }
        }
      }

      const fallbackReason =
        kind === 'absent_excused'
          ? 'Vắng học có phép'
          : kind === 'absent_unexcused'
          ? 'Vắng học không phép'
          : kind === 'neutral'
          ? 'Không thuộc diện cộng/trừ theo QĐ 88'
          : kind === 'achievement'
          ? 'Khen thưởng học tập / nề nếp'
          : 'Vi phạm nề nếp';

      const reason = String(it.content || it.titleOrType || defaultReason || '').trim() || fallbackReason;
      const itemSession: AttendanceSession =
        it.session === 'afternoon' ? 'afternoon' : defaultSession;

      return {
        id: `ai-draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        selected: kind !== 'neutral',
        kind,
        rawStudentName: String(it.rawStudentName || match.student?.fullName || '').trim(),
        matchedStudentId: match.student?.id || '',
        date:
          typeof it.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.date)
            ? it.date
            : defaultDate,
        session: itemSession,
        titleOrType: String(it.titleOrType || reason).trim().slice(0, 80),
        content: reason,
        points: pts,
        confidence: match.student ? (it.confidence === 'high' ? 'high' : match.confidence) : 'low',
      };
    });
  };

  const handleAIParse = async (targetMode: 'image' | 'text') => {
    setErrorMessage(null);
    setInfoMessage(null);

    if (targetMode === 'image' && !imageBase64) {
      setErrorMessage('Vui lòng chọn, chụp hoặc dán một hình ảnh trước khi quét.');
      return;
    }
    if (targetMode === 'text' && !rawText.trim()) {
      setErrorMessage('Vui lòng dán danh sách học sinh vào ô văn bản trước khi phân tích.');
      return;
    }

    setIsParsing(true);
    try {
      const res = await fetch('/api/ai/parse-scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: targetMode,
          imageBase64: targetMode === 'image' ? imageBase64 : undefined,
          mimeType: targetMode === 'image' ? imageMimeType : undefined,
          rawText: targetMode === 'text' ? rawText : undefined,
          defaultKind,
          defaultDate,
          defaultSession,
          defaultPoints,
          defaultReason,
          className: classInfo?.name || '11A2',
          students: classStudents.map((s) => ({
            id: s.id,
            studentCode: s.studentCode,
            fullName: s.fullName,
            group: s.group,
          })),
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        setErrorMessage(
          json?.message || 'Không thể phân tích nội dung. Vui lòng thử lại sau.'
        );
        return;
      }

      const items = Array.isArray(json.items) ? json.items : [];
      if (items.length === 0) {
        setErrorMessage(
          'Không tìm thấy dòng học sinh vắng, vi phạm hoặc khen thưởng nào trong nội dung này. Vui lòng kiểm tra ảnh/văn bản rõ nét hơn.'
        );
        return;
      }

      const mapped = mapServerItemsToDrafts(items);
      setDrafts(mapped);
      setInfoMessage(
        json.summary || `Đã nhận diện ${mapped.length} bản ghi. Vui lòng rà soát nhanh rồi bấm Lưu.`
      );
    } catch (err: any) {
      setErrorMessage(
        'Lỗi kết nối máy chủ phân tích AI: ' + (err?.message || 'Vui lòng kiểm tra kết nối mạng.')
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleInstantParseText = () => {
    setErrorMessage(null);
    setInfoMessage(null);
    if (!rawText.trim()) {
      setErrorMessage('Vui lòng dán danh sách học sinh vào ô bên trên trước khi phân tích.');
      return;
    }

    const parsed = parsePastedScoreList(rawText, classStudents, {
      defaultKind,
      defaultDate,
      defaultSession,
      defaultPoints,
      defaultReason,
    });

    if (parsed.length === 0) {
      setErrorMessage('Không tách được dòng dữ liệu hợp lệ. Hãy kiểm tra lại nội dung đã dán.');
      return;
    }

    setDrafts(parsed);
    const matchedCount = parsed.filter((d) => Boolean(d.matchedStudentId)).length;
    setInfoMessage(
      `Đã tách nhanh ${parsed.length} dòng (khớp tự động ${matchedCount}/${parsed.length} học sinh lớp ${classInfo?.name || '11A2'}). Vui lòng kiểm tra trước khi lưu.`
    );
  };

  const updateDraft = (id: string, patch: Partial<ParsedScoreDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const addBlankDraft = () => {
    const fallbackKind: ParsedScoreKind =
      defaultKind === 'auto' ? 'violation' : defaultKind;
    const defaultLabel =
      fallbackKind === 'absent_excused'
        ? 'Vắng học có phép'
        : fallbackKind === 'absent_unexcused'
        ? 'Vắng học không phép'
        : fallbackKind === 'achievement'
        ? 'Khen thưởng học tập / nề nếp'
        : 'Vi phạm nề nếp';
    const pts =
      fallbackKind === 'absent_excused'
        ? 0
        : fallbackKind === 'absent_unexcused'
        ? 10
        : Math.max(1, Number(defaultPoints) || 2);

    setDrafts((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        selected: true,
        kind: fallbackKind,
        rawStudentName: '',
        matchedStudentId: classStudents[0]?.id || '',
        date: defaultDate,
        session: defaultSession,
        titleOrType: defaultReason.trim() || defaultLabel,
        content: defaultReason.trim() || defaultLabel,
        points: pts,
        confidence: 'high',
      },
    ]);
  };

  const handleChangeDraftKind = (row: ParsedScoreDraft, nextKind: ParsedScoreKind) => {
    const nextPoints =
      nextKind === 'absent_excused' || nextKind === 'neutral'
        ? 0
        : nextKind === 'absent_unexcused'
        ? 10
        : row.points === 0 || (row.kind === 'absent_unexcused' && row.points === 10)
        ? Math.max(1, Number(defaultPoints) || 2)
        : row.points;

    const genericReasons = new Set([
      '',
      'Vi phạm nề nếp',
      'Khen thưởng học tập / nề nếp',
      'Vắng học có phép',
      'Vắng học không phép',
      'Vắng có phép',
      'Vắng không phép',
      'Không thuộc diện cộng/trừ theo QĐ 88',
    ]);
    const shouldReplaceReason = genericReasons.has(row.content.trim());
    const nextReason = shouldReplaceReason
      ? nextKind === 'absent_excused'
        ? 'Vắng học có phép'
        : nextKind === 'absent_unexcused'
        ? 'Vắng học không phép'
        : nextKind === 'neutral'
        ? 'Không thuộc diện cộng/trừ theo QĐ 88'
        : nextKind === 'achievement'
        ? 'Khen thưởng học tập / nề nếp'
        : 'Vi phạm nề nếp'
      : row.content;

    updateDraft(row.id, {
      kind: nextKind,
      selected: nextKind === 'neutral' ? false : true,
      points: nextPoints,
      session: row.session || defaultSession,
      content: nextReason,
      titleOrType: nextReason.slice(0, 80),
    });
  };

  const applyDefaultsToAllDrafts = () => {
    setDrafts((prev) =>
      prev.map((d) => {
        const nextKind: ParsedScoreKind = defaultKind === 'auto' ? d.kind : defaultKind;
        const nextPoints =
          nextKind === 'absent_excused' || nextKind === 'neutral'
            ? 0
            : nextKind === 'absent_unexcused'
            ? 10
            : Math.max(1, Number(defaultPoints) || d.points || 2);
        return {
          ...d,
          date: defaultDate || d.date,
          session: defaultSession,
          kind: nextKind,
          selected: nextKind === 'neutral' ? false : d.selected,
          points: nextPoints,
          content: defaultReason.trim() ? defaultReason.trim() : d.content,
          titleOrType: defaultReason.trim() ? defaultReason.trim().slice(0, 80) : d.titleOrType,
        };
      })
    );
    setInfoMessage('Đã áp dụng các thông số mặc định cho toàn bộ danh sách xem trước.');
  };

  const selectedDrafts = drafts.filter((d) => d.selected && d.kind !== 'neutral');
  const validSelectedDrafts = selectedDrafts.filter((d) => Boolean(d.matchedStudentId));
  const unmatchedSelectedCount = selectedDrafts.length - validSelectedDrafts.length;
  const violationsCount = validSelectedDrafts.filter((d) => d.kind === 'violation').length;
  const achievementsCount = validSelectedDrafts.filter((d) => d.kind === 'achievement').length;
  const excusedCount = validSelectedDrafts.filter((d) => d.kind === 'absent_excused').length;
  const unexcusedCount = validSelectedDrafts.filter((d) => d.kind === 'absent_unexcused').length;
  const neutralCount = drafts.filter((d) => d.kind === 'neutral').length;
  const selectedDuplicateDrafts = validSelectedDrafts.filter((d) => duplicateDraftMap.has(d.id));
  const nonDuplicateValidDrafts = validSelectedDrafts.filter((d) => !duplicateDraftMap.has(d.id));

  const handleUncheckDuplicateDrafts = () => {
    setDrafts((prev) =>
      prev.map((d) => (duplicateDraftMap.has(d.id) ? { ...d, selected: false } : d))
    );
    setShowDuplicateConfirm(false);
    setInfoMessage('Đã bỏ tích toàn bộ các dòng vi phạm trùng lặp trong cùng ngày.');
  };

  const handleSaveAll = async (options?: { skipDuplicateIds?: Set<string>; forceSave?: boolean }) => {
    setErrorMessage(null);

    if (!isOfficerUser && !canCurrentUserEditScores) {
      setErrorMessage(
        'Tài khoản hiện tại chưa được phân quyền chỉnh sửa điểm thi đua. Vui lòng liên hệ Ban Giám Hiệu.'
      );
      return;
    }

    if (selectedDrafts.length === 0) {
      setErrorMessage('Vui lòng tích chọn ít nhất 1 dòng dữ liệu để lưu.');
      return;
    }

    if (unmatchedSelectedCount > 0) {
      setErrorMessage(
        `Còn ${unmatchedSelectedCount} dòng đang chọn chưa khớp với học sinh trong lớp. Vui lòng chọn đúng tên học sinh ở cột "Học sinh khớp" hoặc bỏ tích các dòng đó.`
      );
      return;
    }

    if (
      !options?.forceSave &&
      !options?.skipDuplicateIds &&
      selectedDuplicateDrafts.length > 0
    ) {
      setShowDuplicateConfirm(true);
      return;
    }

    const draftsToSave = options?.skipDuplicateIds
      ? validSelectedDrafts.filter((d) => !options.skipDuplicateIds!.has(d.id))
      : validSelectedDrafts;

    if (draftsToSave.length === 0) {
      setShowDuplicateConfirm(false);
      setErrorMessage('Không còn dòng mới nào để lưu sau khi bỏ các dòng vi phạm bị trùng.');
      return;
    }

    setShowDuplicateConfirm(false);
    setIsSaving(true);
    try {
      const reporter = isOfficerUser
        ? `${officerRoleLabel}: ${currentUser?.fullName || 'Cán bộ lớp'}`
        : currentUser?.fullName || classInfo?.homeroomTeacher || 'GVCN';

      const violationPayloads: Omit<Violation, 'id' | 'createdAt'>[] = [];
      const achievementPayloads: Omit<Achievement, 'id' | 'createdAt'>[] = [];
      const attendanceGroups = new Map<string, AttendanceRecord[]>();
      const nowIso = new Date().toISOString();

      for (const item of draftsToSave) {
        const st =
          classStudents.find((s) => s.id === item.matchedStudentId) ||
          allStudents.find((s) => s.id === item.matchedStudentId);
        if (!st) continue;

        const effectiveClassId = st.classId || classInfo?.id || 'cls-11a2';
        const effectiveDate = item.date || defaultDate || new Date().toISOString().split('T')[0];
        const effectiveSession: AttendanceSession = item.session || defaultSession || 'morning';
        const detail = item.content.trim() || item.titleOrType.trim();

        if (item.kind === 'neutral') continue;

        if (item.kind === 'absent_excused' || item.kind === 'absent_unexcused') {
          // Tự động điểm danh vào cột Điểm danh:
          // - Vắng có phép ('excused'): 0 điểm (không trừ điểm)
          // - Vắng không phép ('unexcused'): tự động trừ 10 điểm & ghi nhận QĐ 88 qua saveAttendanceForDate (không trừ trùng)
          const attRecord: AttendanceRecord = {
            id: `att-${effectiveDate}-${effectiveSession}-${st.id}`,
            classId: effectiveClassId,
            studentId: st.id,
            date: effectiveDate,
            session: effectiveSession,
            status: item.kind === 'absent_excused' ? 'excused' : 'unexcused',
            reason:
              detail ||
              (item.kind === 'absent_excused' ? 'Vắng học có phép' : 'Vắng học không phép'),
            recordedBy: reporter,
            updatedAt: nowIso,
          };
          const groupKey = `${effectiveDate}__${effectiveSession}`;
          const existingList = attendanceGroups.get(groupKey) || [];
          // Deduplicate same student in the same date + session
          const filteredList = existingList.filter((r) => r.studentId !== st.id);
          filteredList.push(attRecord);
          attendanceGroups.set(groupKey, filteredList);
        } else if (item.kind === 'violation') {
          const pts = Math.max(1, Math.min(100, Math.round(Math.abs(Number(item.points) || 1))));
          violationPayloads.push({
            classId: effectiveClassId,
            studentId: st.id,
            studentName: st.fullName,
            group: st.group,
            date: effectiveDate,
            type: item.titleOrType.trim() || detail.slice(0, 60) || 'Vi phạm nề nếp',
            content: detail || 'Vi phạm nề nếp',
            pointsDeducted: pts,
            reportedBy: reporter,
            reporterRole: isOfficerUser ? officerRoleLabel : undefined,
            reporterStudentId: isOfficerUser ? currentUser?.studentId : undefined,
            note: isOfficerUser
              ? `Báo cáo do ${officerRoleLabel} (${currentUser?.fullName || 'Cán bộ lớp'}) nhập nhanh. ${detail}`
              : detail || 'Nhập nhanh từ ảnh / danh sách',
            status: isOfficerUser ? 'Chờ GVCN duyệt' : 'Đã xử lý',
            actionTaken: isOfficerUser
              ? `Cán bộ lớp (${officerRoleLabel}) đã ghi nhận, chờ ${classInfo?.homeroomTeacher || 'GVCN'} duyệt`
              : 'Nhắc nhở trước lớp & trừ điểm thi đua theo QĐ 88',
            notifyParent: false,
          });
        } else {
          const pts = Math.max(1, Math.min(100, Math.round(Math.abs(Number(item.points) || 1))));
          achievementPayloads.push({
            classId: effectiveClassId,
            category: 'Khác',
            studentId: st.id,
            studentName: st.fullName,
            group: st.group,
            date: effectiveDate,
            title: item.titleOrType.trim() || detail.slice(0, 60) || 'Khen thưởng học tập / nề nếp',
            description: detail || 'Khen thưởng học tập / nề nếp',
            pointsBonus: pts,
            level: 'Lớp',
            status: isOfficerUser ? 'Chờ GVCN duyệt' : 'Đã duyệt',
            reportedBy: reporter,
            reporterRole: isOfficerUser ? officerRoleLabel : undefined,
            reporterStudentId: isOfficerUser ? currentUser?.studentId : undefined,
          });
        }
      }

      // 1. Lưu điểm danh vắng có phép (0đ) & vắng không phép (-10đ tự động) theo từng ngày/buổi
      for (const recordsForGroup of attendanceGroups.values()) {
        if (recordsForGroup.length > 0) {
          saveAttendanceForDate(recordsForGroup);
        }
      }

      // 2. Lưu các lỗi vi phạm khác & khen thưởng
      if (violationPayloads.length > 0) {
        batchAddViolations(violationPayloads);
      }
      if (achievementPayloads.length > 0) {
        batchAddAchievements(achievementPayloads);
      }

      // Trigger debounced cloud sync once for the whole batch (quota-friendly)
      StorageService.scheduleCloudSync(1500);

      setDrafts([]);
      setRawText('');
      setUploadedWordFileName(null);
      setImagePreviewUrl(null);
      setImageBase64(null);
      onClose();
    } catch (err: any) {
      setErrorMessage('Lưu dữ liệu thất bại: ' + (err?.message || 'Lỗi không xác định'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="relative w-full max-w-5xl max-h-[94vh] bg-white border border-slate-200 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-linear-to-r from-[#0B5ED7] via-blue-700 to-indigo-700 text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-white truncate">
                Nhập Nhanh Bằng Quét Ảnh (AI) & Dán Danh Sách
              </h3>
              <p className="text-[11px] sm:text-xs text-blue-100 truncate">
                Lớp {classInfo?.name || '11A2'} ({classStudents.length} HS) • Tự động khớp tên, cộng/trừ điểm và đồng bộ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3.5 pb-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/80 gap-1">
            <button
              type="button"
              onClick={() => {
                setMode('image');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'image'
                  ? 'bg-white text-[#0B5ED7] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Quét Ảnh (AI)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('paste');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'paste'
                  ? 'bg-white text-[#0B5ED7] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardPaste className="w-4 h-4" />
              <span>Dán DS / File Word</span>
            </button>
          </div>

          <span className="text-[11px] text-slate-500 font-medium">
            {mode === 'image'
              ? 'Hỗ trợ chụp sổ viết tay, bảng in, ảnh chụp Zalo/Excel hoặc bấm Ctrl+V dán ảnh'
              : 'Tải trực tiếp file Word (.docx) hoặc dán từ Zalo, Excel — phân tích chuẩn QĐ 88 tức thì'}
          </span>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Default Settings Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3.5 rounded-2xl bg-[#F8FAFD] border border-slate-200">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase">
                Loại mặc định
              </label>
              <select
                value={defaultKind}
                onChange={(e) => setDefaultKind(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B5ED7]"
              >
                <option value="auto">Tự động (+/- & Vắng CP/KP)</option>
                <option value="violation">Vi phạm (Điểm trừ -)</option>
                <option value="achievement">Khen thưởng (Điểm cộng +)</option>
                <option value="absent_excused">Vắng có phép (0đ • Điểm danh)</option>
                <option value="absent_unexcused">Vắng không phép (-10đ • Điểm danh)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase">
                Ngày mặc định
              </label>
              <input
                type="date"
                value={defaultDate}
                onChange={(e) => setDefaultDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B5ED7]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase">
                Buổi điểm danh
              </label>
              <select
                value={defaultSession}
                onChange={(e) => setDefaultSession(e.target.value as AttendanceSession)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B5ED7]"
              >
                <option value="morning">Buổi Sáng</option>
                <option value="afternoon">Buổi Chiều</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase">
                Điểm mặc định (vi phạm/khen)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={defaultPoints}
                onChange={(e) => setDefaultPoints(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B5ED7]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase">
                Nội dung mặc định (tùy chọn)
              </label>
              <input
                type="text"
                value={defaultReason}
                onChange={(e) => setDefaultReason(e.target.value)}
                placeholder="VD: Vắng CP / Đi trễ..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0B5ED7]"
              />
            </div>
          </div>

          {/* Decision 88 quick rule strip */}
          <div className="px-3.5 py-2 rounded-xl bg-blue-50/70 border border-blue-200/80 text-[11px] text-blue-900 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-extrabold text-[#0B5ED7]">Quyết định 88/QĐ-THPTQT:</span>
            <span>Điểm 8–10 môn học: <strong className="text-emerald-700">+2đ</strong></span>
            <span>• Điểm 5–7: <strong className="text-slate-600">0đ (không cộng/trừ)</strong></span>
            <span>• Dưới 5đ / không thuộc bài: <strong className="text-rose-700">-3đ</strong></span>
            <span>• Vắng CP: <strong className="text-sky-700">0đ</strong></span>
            <span>• Vắng KP: <strong className="text-orange-700">-10đ</strong></span>
          </div>

          {/* Input Section: Image Scan OR Paste List */}
          {mode === 'image' ? (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-5 transition-colors ${
                  isDragging
                    ? 'border-[#0B5ED7] bg-blue-50/70'
                    : 'border-slate-300 bg-slate-50/60 hover:border-blue-400'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileInputChange}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                {imagePreviewUrl ? (
                  <div className="flex flex-col md:flex-row items-center gap-4">
                    <div className="relative w-full md:w-64 h-48 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
                      <img
                        src={imagePreviewUrl}
                        alt="Ảnh cần quét"
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 space-y-3 text-center md:text-left">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900">
                          Đã sẵn sàng quét ảnh bằng AI
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Hệ thống tự nhận diện <strong>vắng có phép (0đ)</strong>, <strong>vắng không phép (-10đ, tự điểm danh)</strong>, lỗi vi phạm và khen thưởng rồi đối chiếu với danh sách lớp {classInfo?.name || '11A2'}.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                        <button
                          type="button"
                          onClick={() => handleAIParse('image')}
                          disabled={isParsing}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                        >
                          {isParsing ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Đang đọc ảnh bằng AI...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4" />
                              <span>Quét & Đọc Ảnh Ngay</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isParsing}
                          className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Chọn ảnh khác</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setImagePreviewUrl(null);
                            setImageBase64(null);
                          }}
                          disabled={isParsing}
                          className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-700 font-semibold text-xs cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa ảnh</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center space-y-3 py-2">
                    <div className="w-12 h-12 rounded-2xl bg-blue-100 text-[#0B5ED7] flex items-center justify-center">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-sm text-slate-800">
                        Chụp ảnh sổ theo dõi hoặc tải ảnh chụp màn hình lên đây
                      </p>
                      <p className="text-xs text-slate-500 max-w-lg">
                        Hỗ trợ ảnh chụp sổ đầu bài, danh sách viết tay, ảnh chụp tin nhắn Zalo, bảng Excel... Bạn cũng có thể kéo thả ảnh vào khung này hoặc bấm <kbd className="px-1.5 py-0.5 rounded bg-slate-200 font-mono text-[10px]">Ctrl + V</kbd> để dán ảnh trực tiếp.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Chụp Ảnh Trực Tiếp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50 border border-blue-300 text-[#0B5ED7] font-bold text-xs transition-all cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Chọn Ảnh Từ Thư Viện</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Word File Upload Strip */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingWord(true);
                }}
                onDragLeave={() => setIsDraggingWord(false)}
                onDrop={handleWordDrop}
                className={`p-3.5 rounded-2xl border-2 border-dashed transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isDraggingWord
                    ? 'border-[#0B5ED7] bg-blue-50/80'
                    : 'border-blue-200 bg-blue-50/40 hover:border-blue-400'
                }`}
              >
                <input
                  ref={wordFileInputRef}
                  type="file"
                  accept=".docx,.doc,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,text/plain"
                  onChange={handleWordInputChange}
                  className="hidden"
                />

                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#0B5ED7] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {uploadedWordFileName
                        ? `Đã tải file: ${uploadedWordFileName}`
                        : 'Tải lên file Word (.docx) chứa danh sách điểm, vi phạm hoặc vắng'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Hỗ trợ cả văn bản từng dòng và bảng (Table) trong Word • Có thể kéo thả file vào đây
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => wordFileInputRef.current?.click()}
                    disabled={isReadingWord || isParsing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 border border-blue-300 text-[#0B5ED7] font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {isReadingWord ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang đọc file...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadedWordFileName ? 'Chọn file Word khác' : 'Tải File Word (.docx)'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700">
                    Hoặc dán trực tiếp danh sách học sinh (từ Zalo, Excel, Word):
                  </label>
                  {rawText.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawText('');
                        setUploadedWordFileName(null);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      Xóa nội dung
                    </button>
                  )}
                </div>
                <textarea
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={`Ví dụ (hỗ trợ điểm môn học QĐ 88, vắng CP/KP, vi phạm, khen thưởng):\nPhan Nguyễn Thị Chin Hee – 02/11/2026 (Thứ 2) – 8 điểm môn Toán học\nTrần Võ Vàng Anh – 03/11/2026 (Thứ 3) – Vắng có phép (buổi sáng)\n1. Phạm Gia Huy - Đi học muộn -2đ - 12/12/2026`}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-300 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0B5ED7] focus:ring-2 focus:ring-blue-100 leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleInstantParseText}
                  disabled={isParsing || !rawText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" />
                  <span>Phân Tích Nhanh (Tức Thì)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAIParse('text')}
                  disabled={isParsing || !rawText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 font-bold text-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  title="Dùng AI đọc các đoạn tin nhắn dài, viết tắt hoặc ghi không theo hàng cột"
                >
                  {isParsing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>AI đang phân tích...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Phân Tích Thông Minh (AI)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Feedback Alerts */}
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* Preview & Editable Table */}
          {drafts.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#0B5ED7]" />
                    <span>Bảng Rà Soát Trước Khi Lưu ({drafts.length} dòng)</span>
                  </h4>
                  <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 font-bold text-[11px]">
                    Vắng CP (0đ): {excusedCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-orange-50 border border-orange-300 text-orange-800 font-bold text-[11px]">
                    Vắng KP (-10đ): {unexcusedCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px]">
                    Vi phạm: {violationsCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[11px]">
                    Khen thưởng: {achievementsCount}
                  </span>
                  {neutralCount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-slate-600 font-bold text-[11px]">
                      Không cộng/trừ (0đ): {neutralCount}
                    </span>
                  )}
                  {unmatchedSelectedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 font-bold text-[11px]">
                      Cần chọn tên HS: {unmatchedSelectedCount}
                    </span>
                  )}
                  {selectedDuplicateDrafts.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-100 border border-rose-400 text-rose-900 font-extrabold text-[11px]">
                      ⚠️ Trùng lỗi cùng ngày: {selectedDuplicateDrafts.length}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedDuplicateDrafts.length > 0 && (
                    <button
                      type="button"
                      onClick={handleUncheckDuplicateDrafts}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-[11px] cursor-pointer"
                      title="Bỏ tích các dòng vi phạm đã được nhập trước đó trong cùng ngày"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>Bỏ tích {selectedDuplicateDrafts.length} dòng trùng</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={applyDefaultsToAllDrafts}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer"
                    title="Áp dụng ngày, loại, điểm mặc định ở trên cho tất cả các dòng"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Áp dụng mặc định</span>
                  </button>
                  <button
                    type="button"
                    onClick={addBlankDraft}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0B5ED7] font-bold text-[11px] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm dòng</span>
                  </button>
                </div>
              </div>

              {selectedDuplicateDrafts.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-amber-950">
                        Phát hiện {selectedDuplicateDrafts.length} dòng vi phạm trùng lỗi trong cùng ngày!
                      </p>
                      <p className="text-[11px] text-amber-900 mt-0.5">
                        Các dòng tô nền đỏ nhạt bên dưới đã có cùng học sinh và cùng lỗi trong ngày (đã lưu trên hệ thống hoặc lặp 2 lần trong danh sách đang nhập). Thầy/Cô có thể bấm <strong>Bỏ tích dòng trùng</strong> để tránh trừ điểm 2 lần.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100/90 text-slate-600 border-b border-slate-200 text-[11px] uppercase">
                      <th className="p-2.5 w-9 text-center">
                        <input
                          type="checkbox"
                          checked={
                            drafts.some((d) => d.kind !== 'neutral') &&
                            drafts.filter((d) => d.kind !== 'neutral').every((d) => d.selected)
                          }
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDrafts((prev) =>
                              prev.map((d) => ({
                                ...d,
                                selected: d.kind === 'neutral' ? false : checked,
                              }))
                            );
                          }}
                          className="rounded border-slate-300 cursor-pointer"
                        />
                      </th>
                      <th className="p-2.5 min-w-[175px]">Loại</th>
                      <th className="p-2.5 min-w-[200px]">Học sinh khớp (Lớp {classInfo?.name || '11A2'})</th>
                      <th className="p-2.5 min-w-[130px]">Ngày</th>
                      <th className="p-2.5 min-w-[200px]">Lý do vắng / vi phạm / thành tích</th>
                      <th className="p-2.5 w-24 text-center">Điểm</th>
                      <th className="p-2.5 w-10 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drafts.map((row) => {
                      const isNeutral = row.kind === 'neutral';
                      const isUnmatched = row.selected && !isNeutral && !row.matchedStudentId;
                      const dupInfo = duplicateDraftMap.get(row.id);
                      const isSelectedDuplicate = Boolean(dupInfo && row.selected && !isNeutral);
                      return (
                        <tr
                          key={row.id}
                          className={`${
                            isUnmatched
                              ? 'bg-amber-50/70'
                              : isSelectedDuplicate
                              ? 'bg-rose-50/80'
                              : isNeutral || !row.selected
                              ? 'opacity-65 bg-slate-50/70'
                              : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="p-2 text-center">
                            <input
                              type="checkbox"
                              checked={isNeutral ? false : row.selected}
                              disabled={isNeutral}
                              onChange={(e) => updateDraft(row.id, { selected: e.target.checked })}
                              title={
                                isNeutral
                                  ? 'Theo QĐ 88, dòng 0đ không tính cộng/trừ nên tự bỏ qua khi lưu. Đổi Loại nếu muốn tính điểm.'
                                  : 'Chọn lưu dòng này'
                              }
                              className="rounded border-slate-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                            />
                          </td>

                          <td className="p-2 space-y-1">
                            <select
                              value={row.kind}
                              onChange={(e) =>
                                handleChangeDraftKind(row, e.target.value as ParsedScoreKind)
                              }
                              className={`w-full px-2 py-1.5 rounded-lg font-bold text-[11px] border focus:outline-none cursor-pointer ${
                                row.kind === 'absent_excused'
                                  ? 'bg-sky-50 border-sky-300 text-sky-800'
                                  : row.kind === 'absent_unexcused'
                                  ? 'bg-orange-50 border-orange-300 text-orange-800'
                                  : row.kind === 'neutral'
                                  ? 'bg-slate-100 border-slate-300 text-slate-600'
                                  : row.kind === 'violation'
                                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              }`}
                            >
                              <option value="achievement">Khen thưởng (+)</option>
                              <option value="violation">Vi phạm (-)</option>
                              <option value="absent_excused">Vắng có phép (0đ)</option>
                              <option value="absent_unexcused">Vắng không phép (-10đ)</option>
                              <option value="neutral">Không cộng/trừ (0đ)</option>
                            </select>
                            {(row.kind === 'absent_excused' || row.kind === 'absent_unexcused') && (
                              <div className="flex items-center gap-1">
                                <select
                                  value={row.session || defaultSession}
                                  onChange={(e) =>
                                    updateDraft(row.id, {
                                      session: e.target.value as AttendanceSession,
                                    })
                                  }
                                  className="px-1.5 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-semibold text-slate-700 focus:outline-none"
                                  title="Buổi ghi nhận vào cột Điểm danh"
                                >
                                  <option value="morning">Buổi Sáng</option>
                                  <option value="afternoon">Buổi Chiều</option>
                                </select>
                                <span className="text-[10px] font-bold text-blue-700 whitespace-nowrap">
                                  • Tự điểm danh
                                </span>
                              </div>
                            )}
                          </td>

                          <td className="p-2 space-y-1">
                            <select
                              value={row.matchedStudentId}
                              onChange={(e) =>
                                updateDraft(row.id, {
                                  matchedStudentId: e.target.value,
                                  confidence: e.target.value ? 'high' : 'low',
                                })
                              }
                              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold focus:outline-none ${
                                isUnmatched
                                  ? 'border-amber-400 bg-white text-amber-900'
                                  : 'border-slate-300 bg-white text-slate-800 focus:border-[#0B5ED7]'
                              }`}
                            >
                              <option value="">-- Chọn học sinh --</option>
                              {classStudents.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.fullName} ({s.group})
                                </option>
                              ))}
                            </select>
                            {row.rawStudentName && (
                              <div className="text-[10px] text-slate-500 truncate px-0.5">
                                Đọc được: <span className="font-semibold text-slate-700">{row.rawStudentName}</span>
                              </div>
                            )}
                          </td>

                          <td className="p-2">
                            <input
                              type="date"
                              value={row.date}
                              onChange={(e) => updateDraft(row.id, { date: e.target.value })}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B5ED7]"
                            />
                          </td>

                          <td className="p-2 space-y-1">
                            <input
                              type="text"
                              value={row.content}
                              onChange={(e) =>
                                updateDraft(row.id, {
                                  content: e.target.value,
                                  titleOrType: e.target.value.slice(0, 80),
                                })
                              }
                              placeholder="Lý do vắng / nội dung vi phạm / thành tích..."
                              className={`w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0B5ED7] ${
                                isSelectedDuplicate ? 'border-rose-400' : 'border-slate-300'
                              }`}
                            />
                            {dupInfo && (
                              <div className="flex flex-wrap items-center justify-between gap-1 px-2 py-1 rounded-md bg-rose-100/90 border border-rose-300 text-[10px] text-rose-900 font-semibold leading-snug">
                                <span>
                                  ⚠️ Trùng lỗi ngày {formatDateShortVN(dupInfo.date)}:{' '}
                                  <strong>{dupInfo.existingContent}</strong> (-{dupInfo.existingPoints}đ)
                                </span>
                                {row.selected && (
                                  <button
                                    type="button"
                                    onClick={() => updateDraft(row.id, { selected: false })}
                                    className="px-1.5 py-0.5 rounded bg-white border border-rose-300 text-rose-800 hover:bg-rose-50 font-bold cursor-pointer shrink-0"
                                  >
                                    Bỏ dòng này
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="p-2">
                            {row.kind === 'absent_excused' ? (
                              <div className="flex flex-col items-center justify-center text-center">
                                <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 font-extrabold text-xs">
                                  0đ
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium mt-0.5 whitespace-nowrap">
                                  Không trừ
                                </span>
                              </div>
                            ) : row.kind === 'neutral' ? (
                              <div className="flex flex-col items-center justify-center text-center">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-slate-600 font-extrabold text-xs">
                                  0đ
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium mt-0.5 whitespace-nowrap">
                                  Bỏ qua
                                </span>
                              </div>
                            ) : row.kind === 'absent_unexcused' ? (
                              <div className="flex flex-col items-center justify-center text-center">
                                <span className="px-2 py-0.5 rounded-md bg-orange-50 border border-orange-300 text-rose-700 font-extrabold text-xs">
                                  -10đ
                                </span>
                                <span className="text-[10px] text-orange-700 font-semibold mt-0.5 whitespace-nowrap">
                                  Vắng KP
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-0.5">
                                <span
                                  className={`font-black text-xs ${
                                    row.kind === 'violation' ? 'text-rose-600' : 'text-emerald-600'
                                  }`}
                                >
                                  {row.kind === 'violation' ? '-' : '+'}
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={row.points}
                                  onChange={(e) =>
                                    updateDraft(row.id, {
                                      points: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                                    })
                                  }
                                  className="w-14 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center text-xs font-extrabold text-slate-900 focus:outline-none focus:border-[#0B5ED7]"
                                />
                              </div>
                            )}
                          </td>

                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeDraft(row.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Xóa dòng này"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Confirmation Banner when trying to save duplicate violations */}
        {showDuplicateConfirm && selectedDuplicateDrafts.length > 0 && (
          <div className="px-5 py-3.5 bg-rose-50 border-t-2 border-rose-400 shrink-0 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1 flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-rose-900">
                  Cảnh báo nhập nhầm: Có {selectedDuplicateDrafts.length} dòng vi phạm trùng lỗi trong cùng ngày!
                </p>
                <p className="text-[11px] text-rose-800">
                  Các học sinh sau đã được ghi nhận cùng lỗi trong ngày đó — nếu lưu tiếp sẽ bị trừ điểm 2 lần:
                </p>
                <ul className="space-y-0.5 max-h-24 overflow-y-auto text-[11px] text-rose-900 bg-white/80 rounded-xl p-2 border border-rose-200">
                  {selectedDuplicateDrafts.map((d) => {
                    const m = duplicateDraftMap.get(d.id);
                    if (!m) return null;
                    return (
                      <li key={d.id}>
                        • <strong>{m.studentName}</strong> ({formatDateShortVN(m.date)}): {m.existingContent} (-{m.existingPoints}đ)
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDuplicateConfirm(false)}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ (Kiểm tra lại)
              </button>
              {nonDuplicateValidDrafts.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    handleSaveAll({
                      skipDuplicateIds: new Set(selectedDuplicateDrafts.map((d) => d.id)),
                    })
                  }
                  disabled={isSaving}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs cursor-pointer shadow-xs"
                >
                  Bỏ {selectedDuplicateDrafts.length} dòng trùng, chỉ lưu {nonDuplicateValidDrafts.length} dòng mới
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveAll({ forceSave: true })}
                disabled={isSaving}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
              >
                Vẫn lưu tất cả (Không nhầm)
              </button>
            </div>
          </div>
        )}

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-600">
            {isOfficerUser ? (
              <span>
                Vắng CP (0đ) & Vắng KP (-10đ) sẽ tự ghi vào cột <strong>Điểm danh</strong>; các báo cáo khác gửi về mục <strong>Chờ GVCN duyệt</strong>.
              </span>
            ) : (
              <span>
                Vắng CP (0đ) & Vắng KP (-10đ) sẽ tự cập nhật thẳng vào cột <strong>Điểm danh</strong>, áp dụng điểm ngay và đồng bộ lên đám mây.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => handleSaveAll()}
              disabled={isSaving || validSelectedDrafts.length === 0 || unmatchedSelectedCount > 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>
                    Lưu {validSelectedDrafts.length} bản ghi & Đồng bộ
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
