import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  ClipboardPaste,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  RefreshCw,
  ArrowRightLeft,
  ArrowRight,
  FileText,
} from 'lucide-react';
import { ClassInfo, Student, SubjectItem, SubjectScore } from '../../types';
import { GRADEBOOK_SUBJECTS, GradebookService } from '../../services/gradebookService';
import { compressImageForAI, findBestStudentMatch } from '../../utils/smartScoreParser';
import {
  applyMatchedRowsToSubjectScores,
  applyMultiSubjectSummaryImport,
  ExcelImportMode,
  ParsedExcelStudentMatch,
  parseEvaluatedRemarkCell,
  parseScoreCell,
  SubjectColKey,
} from '../../utils/excelGradebookImporter';

interface ImageGradebookImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTabMode: 'subject' | 'summary';
  classInfo: ClassInfo;
  selectedClassId: string;
  selectedSemester: 1 | 2 | 'year';
  currentSubject: SubjectItem;
  students: Student[];
  currentScores: SubjectScore[];
  onSubjectScoresImported: (updatedScores: SubjectScore[], summaryMessage: string) => void;
  onMultiSubjectSummaryImported: (summaryMessage: string) => void;
}

const SEMESTER_SCORE_COLS: { key: SubjectColKey; label: string }[] = [
  { key: 'tx1', label: 'TX1' },
  { key: 'tx2', label: 'TX2' },
  { key: 'tx3', label: 'TX3' },
  { key: 'tx4', label: 'TX4' },
  { key: 'tx5', label: 'TX5' },
  { key: 'gk', label: 'ĐĐGgk' },
  { key: 'ck', label: 'ĐĐGck' },
  { key: 'avgScore', label: 'ĐTB' },
];

interface EditableScoreCellProps {
  value: number | string | null | undefined;
  isScored: boolean;
  highlightClass?: string;
  onCommit: (nextVal: number | string | null) => void;
}

const EditableScoreCell: React.FC<EditableScoreCellProps> = ({
  value,
  isScored,
  highlightClass = '',
  onCommit,
}) => {
  const displayStr = value === undefined || value === null ? '' : String(value);
  const [draft, setDraft] = useState(displayStr);

  useEffect(() => {
    setDraft(displayStr);
  }, [displayStr]);

  if (!isScored) {
    const qVal = GradebookService.parseQualitativeGrade(value) ?? '';
    return (
      <select
        value={qVal}
        onChange={(e) => {
          const next = e.target.value === 'Đ' || e.target.value === 'CĐ' ? e.target.value : null;
          onCommit(next);
        }}
        title="Chọn Đạt (Đ) hoặc Chưa đạt (CĐ)"
        className={`w-14 px-1 py-1 text-center rounded-md border border-transparent hover:border-slate-300 focus:border-indigo-500 focus:bg-white bg-transparent font-extrabold outline-none transition-colors cursor-pointer ${
          qVal === 'Đ'
            ? 'text-emerald-700 bg-emerald-50/70'
            : qVal === 'CĐ'
            ? 'text-rose-700 bg-rose-50/70'
            : 'text-slate-400'
        }`}
      >
        <option value="">-</option>
        <option value="Đ">Đạt</option>
        <option value="CĐ">CĐ</option>
      </select>
    );
  }

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === '-' || trimmed === '--') {
      setDraft('');
      onCommit(null);
      return;
    }
    const parsed = parseScoreCell(trimmed);
    if (parsed !== null) {
      setDraft(String(parsed));
      onCommit(parsed);
    } else {
      // Revert to last valid value if invalid input
      setDraft(displayStr);
    }
  };

  return (
    <input
      type="text"
      value={draft}
      placeholder="-"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commitDraft}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
      title="Nhấn để sửa trực tiếp giá trị điểm"
      className={`w-11 sm:w-12 px-1 py-1 text-center rounded-md border border-transparent hover:border-slate-300 focus:border-indigo-500 focus:bg-white bg-transparent font-bold outline-none transition-colors ${highlightClass}`}
    />
  );
};

export const ImageGradebookImportModal: React.FC<ImageGradebookImportModalProps> = ({
  isOpen,
  onClose,
  activeTabMode,
  classInfo,
  selectedClassId,
  selectedSemester,
  currentSubject,
  students,
  currentScores,
  onSubjectScoresImported,
  onMultiSubjectSummaryImported,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultMode: ExcelImportMode =
    activeTabMode === 'summary'
      ? 'multi_subject_summary'
      : selectedSemester === 'year'
      ? 'subject_year'
      : 'subject_semester';

  const [importMode, setImportMode] = useState<ExcelImportMode>(defaultMode);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [isDragging, setIsDragging] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [detectedSubjectLabel, setDetectedSubjectLabel] = useState<string>('');
  const [detectedColumns, setDetectedColumns] = useState<string[]>([]);
  const [txSubColumnCount, setTxSubColumnCount] = useState<number>(0);
  const [parsedRows, setParsedRows] = useState<ParsedExcelStudentMatch[]>([]);
  const [overwriteEmptyCells, setOverwriteEmptyCells] = useState(false);
  const [shiftFromCol, setShiftFromCol] = useState<SubjectColKey>('tx5');
  const [shiftToCol, setShiftToCol] = useState<SubjectColKey>('gk');
  const [shiftNotice, setShiftNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setImportMode(defaultMode);
      setScanError(null);
    }
  }, [isOpen, defaultMode]);

  const mapAiRowsToMatches = useCallback(
    (aiRows: any[]): ParsedExcelStudentMatch[] => {
      return aiRows.map((row: any, idx: number) => {
        const rawCode = String(row?.rawStudentCode || '').trim();
        const rawName = String(row?.rawStudentName || '').trim();
        const rawDob = String(row?.rawDob || '').trim();
        const preferredId = String(row?.matchedStudentId || '').trim();

        let matchedStudent: Student | null = null;
        let matchMethod: ParsedExcelStudentMatch['matchMethod'] = 'unmatched';

        if (preferredId) {
          const exact = students.find((s) => s.id === preferredId);
          if (exact) {
            matchedStudent = exact;
            matchMethod = rawCode ? 'code' : 'name';
          }
        }

        if (!matchedStudent && rawCode) {
          const byCode = students.find(
            (s) => s.studentCode.trim().toLowerCase() === rawCode.toLowerCase()
          );
          if (byCode) {
            matchedStudent = byCode;
            matchMethod = 'code';
          }
        }

        if (!matchedStudent && rawName) {
          const fuzzy = findBestStudentMatch(rawName, students);
          if (fuzzy.student) {
            matchedStudent = fuzzy.student;
            matchMethod = 'name';
          }
        }

        const parsedValues: Partial<Record<SubjectColKey, number | string | null>> = {};
        const parsedMultiSubjects: Record<string, number | string | null> = {};
        let hasAnyValue = false;

        const scoreKeys: SubjectColKey[] = [
          'tx1',
          'tx2',
          'tx3',
          'tx4',
          'tx5',
          'gk',
          'ck',
          'avgScore',
          'avgHK1',
          'avgHK2',
          'avgYear',
        ];
        scoreKeys.forEach((k) => {
          const rawVal = row?.[k];
          if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') return;
          if (!currentSubject.isScored) {
            const qVal = GradebookService.parseQualitativeGrade(rawVal);
            if (qVal !== null) {
              parsedValues[k] = qVal;
              hasAnyValue = true;
            }
            return;
          }
          const num = parseScoreCell(rawVal);
          if (num !== null) {
            parsedValues[k] = num;
            hasAnyValue = true;
          }
        });

        const cmt = String(row?.comment || '').trim();
        if (cmt) {
          parsedValues.comment = cmt;
          hasAnyValue = true;
        }

        if (Array.isArray(row?.multiSubjects)) {
          row.multiSubjects.forEach((ms: any) => {
            const subId = String(ms?.subjectId || '').trim().toLowerCase();
            const scoreText = String(ms?.scoreText || '').trim();
            if (!subId || !scoreText) return;
            const subjDef = GRADEBOOK_SUBJECTS.find((s) => s.id === subId);
            if (!subjDef) return;
            if (subjDef.isScored) {
              const num = parseScoreCell(scoreText);
              if (num !== null) {
                parsedMultiSubjects[subId] = num;
                hasAnyValue = true;
              }
            } else {
              const rem = parseEvaluatedRemarkCell(scoreText);
              if (rem) {
                parsedMultiSubjects[subId] = rem;
                hasAnyValue = true;
              }
            }
          });
        }

        return {
          rowNumber: idx + 1,
          rawStudentCode: rawCode,
          rawFullName: rawName,
          rawDob,
          matchedStudent,
          matchMethod,
          parsedValues,
          parsedMultiSubjects,
          hasAnyValue,
          warnings: matchedStudent ? [] : ['Chưa khớp tự động, vui lòng chọn học sinh tương ứng.'],
        };
      });
    },
    [students, currentSubject.isScored]
  );

  const scanImageWithAI = useCallback(
    async (base64: string, mimeType: string) => {
      setIsScanning(true);
      setScanError(null);
      setScanSummary(null);

      try {
        const res = await fetch('/api/ai/parse-vnedu-gradebook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType,
            expectedMode: defaultMode,
            subjectName: currentSubject.name,
            subjectId: currentSubject.id,
            semester: selectedSemester,
            className: classInfo.name,
            students: students.map((s) => ({
              id: s.id,
              studentCode: s.studentCode,
              fullName: s.fullName,
              dob: s.dob,
            })),
          }),
        });

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error(
            data?.message || 'Không thể quét ảnh phiếu điểm VNEDU. Vui lòng thử lại với ảnh rõ nét hơn.'
          );
        }

        const aiRows = Array.isArray(data.rows) ? data.rows : [];
        const mapped = mapAiRowsToMatches(aiRows);

        const nextMode: ExcelImportMode =
          data.detectedMode === 'multi_subject_summary' ||
          data.detectedMode === 'subject_year' ||
          data.detectedMode === 'subject_semester'
            ? data.detectedMode
            : defaultMode;

        setImportMode(nextMode);
        setDetectedSubjectLabel(String(data.detectedSubjectName || ''));
        setDetectedColumns(
          Array.isArray(data.detectedColumns) ? data.detectedColumns.map(String) : []
        );
        setTxSubColumnCount(
          typeof data.txSubColumnCount === 'number' ? data.txSubColumnCount : 0
        );
        setShiftNotice(null);
        setScanSummary(
          data.summary || `Đã nhận diện ${mapped.length} học sinh từ ảnh phiếu điểm VNEDU.`
        );
        setParsedRows(mapped);
      } catch (err: any) {
        setScanError(err?.message || 'Đã có lỗi xảy ra khi quét ảnh VNEDU.');
      } finally {
        setIsScanning(false);
      }
    },
    [defaultMode, currentSubject.name, currentSubject.id, selectedSemester, classInfo.name, students, mapAiRowsToMatches]
  );

  const processUploadedFile = useCallback(
    async (file: File | Blob) => {
      setScanError(null);
      try {
        const fileName = file instanceof File ? file.name : '';
        const isPdf =
          file.type === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');

        if (isPdf) {
          if (file.size > 10 * 1024 * 1024) {
            setScanError('File PDF quá lớn (vượt quá 10MB). Vui lòng chọn file PDF phiếu điểm nhỏ hơn 10MB.');
            return;
          }
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result || '');
              const idx = result.indexOf(',');
              resolve(idx >= 0 ? result.slice(idx + 1) : result);
            };
            reader.onerror = () => reject(new Error('Không thể đọc tệp PDF.'));
            reader.readAsDataURL(file);
          });
          setUploadedFileName(fileName || 'Phieu_diem_VNEDU.pdf');
          setImagePreviewUrl('pdf://uploaded');
          setImageBase64(base64);
          setImageMimeType('application/pdf');
          await scanImageWithAI(base64, 'application/pdf');
          return;
        }

        const compressed = await compressImageForAI(file, 2800, 0.9);
        setUploadedFileName(fileName || 'Anh_phieu_diem_VNEDU.jpg');
        setImagePreviewUrl(compressed.previewUrl);
        setImageBase64(compressed.base64);
        setImageMimeType(compressed.mimeType);
        await scanImageWithAI(compressed.base64, compressed.mimeType);
      } catch (err: any) {
        setScanError(err?.message || 'Không thể xử lý tệp PDF/ảnh đã chọn.');
      }
    },
    [scanImageWithAI]
  );

  // Global Ctrl+V / Cmd+V image paste support while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const handleGlobalPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            await processUploadedFile(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [isOpen, processUploadedFile]);

  const handlePasteFromClipboardButton = async () => {
    setScanError(null);
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      setScanError('Trình duyệt chưa hỗ trợ nút đọc ảnh Clipboard. Thầy hãy nhấn Ctrl + V trực tiếp ngay tại đây để dán ảnh!');
      return;
    }
    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imageType = item.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          await processUploadedFile(blob);
          return;
        }
      }
      setScanError('Clipboard hiện chưa có ảnh. Hãy chụp ảnh phiếu điểm VNEDU (hoặc bấm Copy ảnh) rồi dán lại.');
    } catch {
      setScanError('Vui lòng nhấn tổ hợp phím Ctrl + V ngay tại cửa sổ này để dán ảnh vừa chụp!');
    }
  };

  const handleManualSelectStudent = (rowNumber: number, studentId: string) => {
    const found = students.find((s) => s.id === studentId) || null;
    setParsedRows((prev) =>
      prev.map((r) =>
        r.rowNumber === rowNumber
          ? {
              ...r,
              matchedStudent: found,
              matchMethod: found ? 'name' : 'unmatched',
              warnings: found ? [] : ['Chưa chọn học sinh.'],
            }
          : r
      )
    );
  };

  const recomputeHasAnyValue = (
    parsedValues: Partial<Record<SubjectColKey, number | string | null>>,
    parsedMultiSubjects: Record<string, number | string | null>
  ): boolean => {
    const hasSingle = Object.values(parsedValues).some(
      (v) => v !== undefined && v !== null && String(v).trim() !== ''
    );
    if (hasSingle) return true;
    return Object.values(parsedMultiSubjects).some(
      (v) => v !== undefined && v !== null && String(v).trim() !== ''
    );
  };

  const handleEditSingleCell = (
    rowNumber: number,
    colKey: SubjectColKey,
    nextVal: number | string | null
  ) => {
    setParsedRows((prev) =>
      prev.map((r) => {
        if (r.rowNumber !== rowNumber) return r;
        const nextParsedValues = { ...r.parsedValues };
        if (nextVal === null || nextVal === undefined || String(nextVal).trim() === '') {
          delete nextParsedValues[colKey];
        } else {
          nextParsedValues[colKey] = nextVal;
        }
        return {
          ...r,
          parsedValues: nextParsedValues,
          hasAnyValue: recomputeHasAnyValue(nextParsedValues, r.parsedMultiSubjects),
        };
      })
    );
  };

  const handleEditMultiSubjectCell = (
    rowNumber: number,
    subjectId: string,
    nextVal: number | string | null
  ) => {
    setParsedRows((prev) =>
      prev.map((r) => {
        if (r.rowNumber !== rowNumber) return r;
        const nextMulti = { ...r.parsedMultiSubjects };
        if (nextVal === null || nextVal === undefined || String(nextVal).trim() === '') {
          delete nextMulti[subjectId];
        } else {
          nextMulti[subjectId] = nextVal;
        }
        return {
          ...r,
          parsedMultiSubjects: nextMulti,
          hasAnyValue: recomputeHasAnyValue(r.parsedValues, nextMulti),
        };
      })
    );
  };

  const handleSwapOrMoveColumns = (fromCol: SubjectColKey, toCol: SubjectColKey) => {
    if (fromCol === toCol) return;
    let affectedCount = 0;
    setParsedRows((prev) =>
      prev.map((r) => {
        const nextParsed = { ...r.parsedValues };
        const fromVal = nextParsed[fromCol];
        const toVal = nextParsed[toCol];
        const hasFrom = fromVal !== undefined && fromVal !== null && String(fromVal).trim() !== '';
        const hasTo = toVal !== undefined && toVal !== null && String(toVal).trim() !== '';
        if (!hasFrom && !hasTo) return r;

        affectedCount++;
        if (hasFrom) nextParsed[toCol] = fromVal;
        else delete nextParsed[toCol];

        if (hasTo) nextParsed[fromCol] = toVal;
        else delete nextParsed[fromCol];

        return {
          ...r,
          parsedValues: nextParsed,
          hasAnyValue: recomputeHasAnyValue(nextParsed, r.parsedMultiSubjects),
        };
      })
    );
    const fromLabel = SEMESTER_SCORE_COLS.find((c) => c.key === fromCol)?.label || fromCol;
    const toLabel = SEMESTER_SCORE_COLS.find((c) => c.key === toCol)?.label || toCol;
    setShiftNotice(
      affectedCount > 0
        ? `Đã hoán đổi/chuyển cột ${fromLabel} ⇄ ${toLabel} cho ${affectedCount} học sinh.`
        : `Hai cột ${fromLabel} và ${toLabel} hiện đều đang trống.`
    );
  };

  const handleReset = () => {
    setImagePreviewUrl(null);
    setUploadedFileName(null);
    setImageBase64(null);
    setParsedRows([]);
    setScanSummary(null);
    setScanError(null);
    setDetectedSubjectLabel('');
    setDetectedColumns([]);
    setTxSubColumnCount(0);
    setShiftNotice(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const matchedWithDataRows = useMemo(
    () =>
      parsedRows.filter(
        (m) => m.matchedStudent !== null && (m.hasAnyValue || overwriteEmptyCells)
      ),
    [parsedRows, overwriteEmptyCells]
  );

  const detectedMultiSubjects = useMemo(() => {
    const ids = new Set<string>();
    parsedRows.forEach((r) => {
      Object.keys(r.parsedMultiSubjects).forEach((id) => ids.add(id));
    });
    return GRADEBOOK_SUBJECTS.filter((s) => ids.has(s.id));
  }, [parsedRows]);

  const handleConfirmImport = () => {
    if (matchedWithDataRows.length === 0) return;

    if (importMode === 'multi_subject_summary') {
      const { updatedSubjectsCount, updatedCellsCount } = applyMultiSubjectSummaryImport(
        selectedClassId,
        selectedSemester,
        students,
        classInfo,
        matchedWithDataRows
      );
      const semLabel = selectedSemester === 'year' ? 'Cả năm' : `Học kỳ ${selectedSemester}`;
      onMultiSubjectSummaryImported(
        `Đã tự động cập nhật ${updatedCellsCount} điểm thuộc ${updatedSubjectsCount} môn (${semLabel}) từ ảnh phiếu điểm VNEDU!`
      );
      onClose();
      return;
    }

    const { updatedScores, updatedStudentsCount, updatedCellsCount } =
      applyMatchedRowsToSubjectScores(
        currentScores,
        matchedWithDataRows,
        importMode,
        currentSubject.isScored,
        overwriteEmptyCells
      );

    GradebookService.saveSubjectScores(
      selectedClassId,
      selectedSemester,
      currentSubject.id,
      updatedScores,
      true
    );

    onSubjectScoresImported(
      updatedScores,
      `Đã cập nhật ${updatedCellsCount} con điểm/nhận xét cho ${updatedStudentsCount} học sinh môn ${currentSubject.name} từ ảnh VNEDU!`
    );
    onClose();
  };

  if (!isOpen) return null;

  const semLabel = selectedSemester === 'year' ? 'Cả Năm' : `Học kỳ ${selectedSemester}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-700 to-blue-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <ImageIcon className="w-5 h-5 text-blue-100" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-wide">
                Nhập Phiếu Điểm / Sổ Điểm VNEDU (PDF & Ảnh)
              </h3>
              <p className="text-[11px] text-blue-100 font-medium">
                Lớp {classInfo.name} • {semLabel} • Tải file PDF xuất từ VNEDU hoặc nhấn Ctrl+V dán ảnh chụp màn hình
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/15 text-blue-100 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {!imagePreviewUrl ? (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (
                    dropped &&
                    (dropped.type.startsWith('image/') ||
                      dropped.type === 'application/pdf' ||
                      dropped.name.toLowerCase().endsWith('.pdf'))
                  ) {
                    processUploadedFile(dropped);
                  } else {
                    setScanError('Vui lòng thả file PDF phiếu điểm VNEDU hoặc tệp hình ảnh (PNG, JPG, WEBP...).');
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/90 scale-[0.99]'
                    : 'border-slate-300 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) processUploadedFile(f);
                  }}
                />
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto mb-3">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-black text-slate-800">
                  Bấm để chọn File PDF phiếu điểm VNEDU, kéo thả vào đây, hoặc nhấn{' '}
                  <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs">Ctrl + V</kbd> dán ảnh
                </p>
                <p className="text-xs text-slate-500 mt-1.5">
                  Hỗ trợ File PDF bảng điểm chi tiết xuất từ VNEDU (môn điểm số lẫn môn nhận xét Đ/CĐ như GDĐP, GDTC, HĐTN), ảnh chụp sổ điểm và phiếu điểm cá nhân
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold shadow-sm cursor-pointer active:scale-95 transition-all"
                >
                  <Upload className="w-4 h-4" />
                  <span>Chọn File PDF / Ảnh Từ Máy</span>
                </button>
                <button
                  type="button"
                  onClick={handlePasteFromClipboardButton}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold cursor-pointer transition-all"
                >
                  <ClipboardPaste className="w-4 h-4 text-slate-600" />
                  <span>Dán Ảnh Từ Clipboard</span>
                </button>
              </div>

              {scanError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{scanError}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Top Preview & Mode Bar */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  {imageMimeType === 'application/pdf' ? (
                    <div className="w-20 h-14 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 flex flex-col items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                      <span className="text-[9px] font-black uppercase mt-0.5">PDF VNEDU</span>
                    </div>
                  ) : (
                    <img
                      src={imagePreviewUrl}
                      alt="Ảnh phiếu điểm VNEDU"
                      className="w-20 h-14 object-cover rounded-xl border border-slate-300 shadow-2xs shrink-0 bg-white"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="font-black text-slate-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">
                        {isScanning
                          ? 'Đang đọc phiếu điểm VNEDU...'
                          : detectedSubjectLabel
                          ? `Nhận diện: ${detectedSubjectLabel}`
                          : uploadedFileName || 'Phiếu điểm VNEDU'}
                      </span>
                    </div>
                    {scanSummary && (
                      <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{scanSummary}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value as ExcelImportMode)}
                    disabled={isScanning}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-indigo-400 font-bold text-indigo-900 outline-none"
                  >
                    <option value="subject_semester">
                      Lưu vào môn {currentSubject.name}{' '}
                      {currentSubject.isScored ? '(TX, GK, CK, ĐTB)' : '(TX, GK, CK - Đạt/Chưa đạt)'}
                    </option>
                    <option value="subject_year">
                      Lưu vào môn {currentSubject.name} Cả năm{' '}
                      {currentSubject.isScored ? '(HK1, HK2, CN)' : '(KQ HK1, HK2, CN)'}
                    </option>
                    <option value="multi_subject_summary">
                      Lưu vào Bảng ĐTB nhiều môn ({semLabel})
                    </option>
                  </select>

                  {imageBase64 && (
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={() => scanImageWithAI(imageBase64, imageMimeType)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 font-bold cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                      <span>Quét lại</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isScanning}
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Chọn tệp khác</span>
                  </button>
                </div>
              </div>

              {isScanning && (
                <div className="py-10 text-center space-y-2.5 bg-indigo-50/50 rounded-2xl border border-indigo-200">
                  <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
                  <p className="font-bold text-indigo-950 text-sm">
                    Đang đọc bảng điểm VNEDU và đối chiếu học sinh lớp {classInfo.name}...
                  </p>
                  <p className="text-[11px] text-indigo-700">
                    Vui lòng đợi trong giây lát
                  </p>
                </div>
              )}

              {scanError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{scanError}</span>
                </div>
              )}

              {!isScanning && parsedRows.length > 0 && (
                <>
                  {(detectedColumns.length > 0 || txSubColumnCount > 0) && (
                    <div className="px-3 py-2 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-900 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold">Cấu trúc bảng ảnh:</span>{' '}
                        {txSubColumnCount > 0 && (
                          <span className="font-semibold text-indigo-700">
                            ĐĐGtx có {txSubColumnCount} cột •{' '}
                          </span>
                        )}
                        <span className="text-slate-700">
                          {detectedColumns.length > 0
                            ? detectedColumns.join(' | ')
                            : 'Đã căn chỉnh cột tự động'}
                        </span>
                      </div>
                      <span className="text-[10px] text-indigo-600 font-semibold">
                        * Có thể bấm trực tiếp vào ô điểm để sửa
                      </span>
                    </div>
                  )}

                  {importMode !== 'multi_subject_summary' && (
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      {importMode === 'subject_semester' ? (
                        <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl">
                          <button
                            type="button"
                            onClick={() => handleSwapOrMoveColumns('tx5', 'gk')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] cursor-pointer active:scale-95 transition-all"
                            title="Chuyển hoặc đổi nhanh dữ liệu giữa cột TX5 và ĐĐGgk nếu ảnh bị lệch cột"
                          >
                            <span>Chuyển TX5</span>
                            <ArrowRight className="w-3 h-3" />
                            <span>ĐĐGgk</span>
                          </button>

                          <div className="h-4 w-px bg-slate-300 mx-0.5 hidden sm:block" />

                          <span className="text-[11px] font-semibold text-slate-600">Đổi cột:</span>
                          <select
                            value={shiftFromCol}
                            onChange={(e) => setShiftFromCol(e.target.value as SubjectColKey)}
                            className="px-1.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-800 outline-none"
                          >
                            {SEMESTER_SCORE_COLS.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.key === 'avgScore' && !currentSubject.isScored ? 'KQ' : c.label}
                              </option>
                            ))}
                          </select>
                          <ArrowRightLeft className="w-3.5 h-3.5 text-slate-500" />
                          <select
                            value={shiftToCol}
                            onChange={(e) => setShiftToCol(e.target.value as SubjectColKey)}
                            className="px-1.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-800 outline-none"
                          >
                            {SEMESTER_SCORE_COLS.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.key === 'avgScore' && !currentSubject.isScored ? 'KQ' : c.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleSwapOrMoveColumns(shiftFromCol, shiftToCol)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold cursor-pointer"
                          >
                            Áp dụng
                          </button>
                        </div>
                      ) : (
                        <div />
                      )}

                      <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700 font-medium bg-amber-50/70 px-3 py-1.5 rounded-xl border border-amber-200">
                        <input
                          type="checkbox"
                          checked={overwriteEmptyCells}
                          onChange={(e) => setOverwriteEmptyCells(e.target.checked)}
                          className="w-3.5 h-3.5 accent-amber-600 rounded"
                        />
                        <span>Xóa điểm cũ nếu ô tương ứng trong ảnh để trống</span>
                      </label>
                    </div>
                  )}

                  {shiftNotice && (
                    <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]">
                      {shiftNotice}
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-2xl border border-slate-200 max-h-[340px]">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="sticky top-0 z-10 bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                        <tr>
                          <th className="py-2 px-2 border-r border-slate-200 text-center w-10">#</th>
                          <th className="py-2 px-2.5 border-r border-slate-200">Đọc từ ảnh VNEDU</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 min-w-[200px]">
                            Khớp với HS lớp {classInfo.name}
                          </th>
                          {importMode === 'multi_subject_summary' ? (
                            detectedMultiSubjects.slice(0, 8).map((s) => (
                              <th key={s.id} className="py-2 px-2 border-r border-slate-200 text-center">
                                {s.code}
                              </th>
                            ))
                          ) : importMode === 'subject_year' ? (
                            <>
                              <th className="py-2 px-2 border-r border-slate-200 text-center">HK1</th>
                              <th className="py-2 px-2 border-r border-slate-200 text-center">HK2</th>
                              <th className="py-2 px-2 border-r border-slate-200 text-center">Cả năm</th>
                              <th className="py-2 px-2">Nhận xét</th>
                            </>
                          ) : (
                            <>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center">TX1</th>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center">TX2</th>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center">TX3</th>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center">TX4</th>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center">TX5</th>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center bg-indigo-100/80 text-indigo-900">
                                ĐĐGgk
                              </th>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center bg-blue-100/70 text-blue-900">
                                ĐĐGck
                              </th>
                              <th className="py-2 px-1.5 border-r border-slate-200 text-center">
                                {currentSubject.isScored ? 'ĐTB' : 'KQ'}
                              </th>
                              <th className="py-2 px-2">Nhận xét</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {parsedRows.map((m) => (
                          <tr
                            key={m.rowNumber}
                            className={m.matchedStudent ? 'bg-white hover:bg-indigo-50/30' : 'bg-amber-50/70'}
                          >
                            <td className="py-1.5 px-2 text-center border-r border-slate-200 font-mono text-slate-500">
                              {m.rowNumber}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200">
                              <div className="font-semibold text-slate-800">
                                {m.rawFullName || '(Không thấy tên)'}
                              </div>
                              {m.rawStudentCode && (
                                <div className="text-[10px] font-mono text-slate-500">{m.rawStudentCode}</div>
                              )}
                            </td>
                            <td className="py-1.5 px-2 border-r border-slate-200">
                              <select
                                value={m.matchedStudent?.id || ''}
                                onChange={(e) => handleManualSelectStudent(m.rowNumber, e.target.value)}
                                className={`w-full px-2 py-1 rounded-lg border text-[11px] font-bold outline-none ${
                                  m.matchedStudent
                                    ? 'bg-emerald-50/60 border-emerald-300 text-emerald-900'
                                    : 'bg-amber-100 border-amber-400 text-amber-900'
                                }`}
                              >
                                <option value="">-- Chọn học sinh khớp --</option>
                                {students.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.fullName} ({st.studentCode})
                                  </option>
                                ))}
                              </select>
                            </td>

                            {importMode === 'multi_subject_summary' ? (
                              detectedMultiSubjects.slice(0, 8).map((s) => (
                                <td
                                  key={s.id}
                                  className="py-1 px-1 border-r border-slate-200 text-center font-bold text-slate-800"
                                >
                                  <EditableScoreCell
                                    value={m.parsedMultiSubjects[s.id]}
                                    isScored={s.isScored}
                                    highlightClass="text-slate-800"
                                    onCommit={(val) =>
                                      handleEditMultiSubjectCell(m.rowNumber, s.id, val)
                                    }
                                  />
                                </td>
                              ))
                            ) : importMode === 'subject_year' ? (
                              <>
                                <td className="py-1 px-1 border-r border-slate-200 text-center">
                                  <EditableScoreCell
                                    value={m.parsedValues.avgHK1}
                                    isScored={currentSubject.isScored}
                                    highlightClass="text-slate-800"
                                    onCommit={(val) =>
                                      handleEditSingleCell(m.rowNumber, 'avgHK1', val)
                                    }
                                  />
                                </td>
                                <td className="py-1 px-1 border-r border-slate-200 text-center">
                                  <EditableScoreCell
                                    value={m.parsedValues.avgHK2}
                                    isScored={currentSubject.isScored}
                                    highlightClass="text-slate-800"
                                    onCommit={(val) =>
                                      handleEditSingleCell(m.rowNumber, 'avgHK2', val)
                                    }
                                  />
                                </td>
                                <td className="py-1 px-1 border-r border-slate-200 text-center">
                                  <EditableScoreCell
                                    value={m.parsedValues.avgYear}
                                    isScored={currentSubject.isScored}
                                    highlightClass="font-black text-emerald-700"
                                    onCommit={(val) =>
                                      handleEditSingleCell(m.rowNumber, 'avgYear', val)
                                    }
                                  />
                                </td>
                                <td className="py-1 px-1.5 text-slate-700 min-w-[130px]">
                                  <input
                                    type="text"
                                    value={String(m.parsedValues.comment ?? '')}
                                    placeholder="..."
                                    onChange={(e) =>
                                      handleEditSingleCell(
                                        m.rowNumber,
                                        'comment',
                                        e.target.value || null
                                      )
                                    }
                                    className="w-full px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-indigo-500 focus:bg-white bg-transparent outline-none"
                                  />
                                </td>
                              </>
                            ) : (
                              <>
                                {(
                                  ['tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'gk', 'ck', 'avgScore'] as SubjectColKey[]
                                ).map((col) => (
                                  <td
                                    key={col}
                                    className={`py-1 px-1 border-r border-slate-200 text-center ${
                                      col === 'gk'
                                        ? 'bg-indigo-50/50'
                                        : col === 'ck'
                                        ? 'bg-blue-50/40'
                                        : ''
                                    }`}
                                  >
                                    <EditableScoreCell
                                      value={m.parsedValues[col]}
                                      isScored={currentSubject.isScored}
                                      highlightClass={
                                        col === 'gk'
                                          ? 'text-indigo-900 font-extrabold'
                                          : col === 'ck'
                                          ? 'text-blue-900 font-extrabold'
                                          : 'text-slate-800'
                                      }
                                      onCommit={(val) =>
                                        handleEditSingleCell(m.rowNumber, col, val)
                                      }
                                    />
                                  </td>
                                ))}
                                <td className="py-1 px-1.5 text-slate-700 min-w-[130px]">
                                  <input
                                    type="text"
                                    value={String(m.parsedValues.comment ?? '')}
                                    placeholder="..."
                                    onChange={(e) =>
                                      handleEditSingleCell(
                                        m.rowNumber,
                                        'comment',
                                        e.target.value || null
                                      )
                                    }
                                    className="w-full px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-indigo-500 focus:bg-white bg-transparent outline-none"
                                  />
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {importMode === 'multi_subject_summary' && detectedMultiSubjects.length > 8 && (
                    <p className="text-[11px] text-slate-500">
                      * Xem trước 8 môn đầu tiên; khi lưu sẽ cập nhật đủ{' '}
                      <strong>{detectedMultiSubjects.length}</strong> môn nhận diện được ({detectedMultiSubjects.map((s) => s.name).join(', ')}).
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            {imagePreviewUrl
              ? `Sẵn sàng cập nhật ${matchedWithDataRows.length} học sinh hợp lệ`
              : 'Mẹo: Chụp màn hình VNEDU (Win+Shift+S) rồi bấm Ctrl+V ngay vào đây'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Đóng
            </button>

            {imagePreviewUrl && (
              <button
                type="button"
                disabled={isScanning || matchedWithDataRows.length === 0}
                onClick={handleConfirmImport}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold text-xs shadow-md shadow-indigo-600/20 flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Cập Nhật Vào Bảng Điểm ({matchedWithDataRows.length} HS)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
