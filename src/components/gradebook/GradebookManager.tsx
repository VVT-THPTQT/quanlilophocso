import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  GRADEBOOK_SUBJECTS,
  GradebookService,
} from '../../services/gradebookService';
import { SubjectItem, SubjectScore, Student, StudentSubjectSummary } from '../../types';
import {
  Save,
  Download,
  Upload,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Mail,
  Send,
  X,
  Sparkles,
  Phone,
  Search,
  ChevronRight,
  HelpCircle,
  Calculator,
  RefreshCw,
  Printer,
  Minus,
  Square,
  XCircle,
  ClipboardCopy,
  ClipboardCheck,
  Layers,
  BookOpen,
  Camera,
} from 'lucide-react';
import { ExcelGradebookImportModal } from './ExcelGradebookImportModal';
import { ImageGradebookImportModal } from './ImageGradebookImportModal';

export const GradebookManager: React.FC = () => {
  const {
    students,
    classInfo,
    allClasses,
    selectClassForManagement,
    school,
    classSubjectTeachers,
  } = useApp();

  // Mode: 'subject' = Sổ điểm môn học, 'summary' = Điểm TB các môn (Toán, Văn, Anh...)
  const [activeTabMode, setActiveTabMode] = useState<'subject' | 'summary'>('subject');

  // Filters & State matching the exact screenshot header
  const [selectedSchoolCampus, setSelectedSchoolCampus] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState<number>(11);
  const [selectedClassId, setSelectedClassId] = useState<string>(classInfo?.id || 'cls-11a2');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('toan');
  const [selectedSemester, setSelectedSemester] = useState<1 | 2 | 'year'>(1);

  // Dedicated Excel Paste & File/Image Import Modal State
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [isExcelImportOpen, setIsExcelImportOpen] = useState(false);
  const [isImageImportOpen, setIsImageImportOpen] = useState(false);
  const [pasteTargetCol, setPasteTargetCol] = useState<'tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck' | 'comment' | 'all'>('tx1');
  const [pasteStartStudentIndex, setPasteStartStudentIndex] = useState(0);
  const [pasteRawText, setPasteRawText] = useState('');

  // Checkboxes matching the exact screenshot
  const [filterMyRemarks, setFilterMyRemarks] = useState(true);
  const [filterSubjectRemarks, setFilterSubjectRemarks] = useState(false);
  const [filterGradeRemarks, setFilterGradeRemarks] = useState(false);
  const [removeCommaAtEnd, setRemoveCommaAtEnd] = useState(false);
  const [showSentScores, setShowSentScores] = useState(false);
  const [previewAvgMode, setPreviewAvgMode] = useState(false); // Toggle to preview calculated average even before CK

  // Search & filter within the student roster
  const [studentSearch, setStudentSearch] = useState('');
  const [bulkQualCol, setBulkQualCol] = useState<'tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck'>('tx1');

  // Active Subject Object: Dynamically resolved from classSubjectTeachers or default fallback
  const currentSubject = useMemo(() => {
    const base = GRADEBOOK_SUBJECTS.find((s) => s.id === selectedSubjectId) || GRADEBOOK_SUBJECTS[0];
    const assigned = (classSubjectTeachers || []).find(
      (item) =>
        item.classId === selectedClassId &&
        (item.subjectName.toLowerCase().includes(base.name.toLowerCase()) ||
          base.name.toLowerCase().includes(item.subjectName.toLowerCase()) ||
          item.subjectCode?.toLowerCase() === base.id.toLowerCase())
    );
    if (assigned) {
      return {
        ...base,
        teacherName: assigned.teacherName,
        teacherPhone: assigned.phoneNumber,
        canEditScores: assigned.canEditScores,
      };
    }
    return base;
  }, [selectedSubjectId, selectedClassId, classSubjectTeachers]);

  // Scores list for the selected class, semester, subject
  const [scores, setScores] = useState<SubjectScore[]>([]);
  const [isLockedAll, setIsLockedAll] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Contact / Notification Modal State
  const [contactStudent, setContactStudent] = useState<{ student: Student; score: SubjectScore } | null>(null);
  const [contactMessage, setContactMessage] = useState('');
  const [contactSuccess, setContactSuccess] = useState(false);

  // Quick Remark Modal State
  const [isQuickRemarkModalOpen, setIsQuickRemarkModalOpen] = useState(false);
  const [quickRemarkType, setQuickRemarkType] = useState<'classification' | 'range'>('classification');

  // Input matrix refs for quick keyboard navigation (ArrowUp, ArrowDown, Enter)
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Sync / Load scores when class, semester, or subject changes
  useEffect(() => {
    const loadedScores = GradebookService.getSubjectScores(
      selectedClassId,
      selectedSemester,
      selectedSubjectId,
      students,
      classInfo
    );
    setScores(loadedScores);
  }, [selectedClassId, selectedSemester, selectedSubjectId, students, classInfo]);

  const showNotification = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setStatusMessage({ text, type });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Cell Value Change Handler (supports 0-10 numeric scores OR 'Đ'/'CĐ' qualitative grades)
  const handleScoreChange = (
    studentId: string,
    field: 'tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck' | 'comment' | 'avgHK1' | 'avgHK2' | 'avgYear',
    rawVal: string
  ) => {
    setScores((prevScores) => {
      const updated = prevScores.map((row) => {
        if (row.studentId !== studentId) return row;

        if (field === 'comment') {
          return { ...row, comment: rawVal };
        }

        // Non-scored qualitative subject handling (GDTC, GDĐP, HĐTN: Đ / CĐ)
        if (!currentSubject.isScored) {
          const parsedQual = rawVal.trim() === '' ? null : GradebookService.parseQualitativeGrade(rawVal);
          if (rawVal.trim() !== '' && !parsedQual) {
            return row;
          }
          const newRow: SubjectScore = { ...row, [field]: parsedQual };
          if (selectedSemester === 'year') {
            const h1 = field === 'avgHK1' ? parsedQual : newRow.avgHK1 ?? null;
            const h2 = field === 'avgHK2' ? parsedQual : newRow.avgHK2 ?? null;
            newRow.avgYear = GradebookService.calculateYearRemark(h1, h2);
            newRow.avgScore = newRow.avgYear;
          } else {
            newRow.avgScore = GradebookService.calculateRemarkResultHK(newRow);
          }
          return newRow;
        }

        // Numerical score handling
        if (rawVal.trim() === '') {
          const newRow: SubjectScore = { ...row, [field]: null };
          if (selectedSemester === 'year') {
            const h1 = field === 'avgHK1' ? null : newRow.avgHK1 ?? null;
            const h2 = field === 'avgHK2' ? null : newRow.avgHK2 ?? null;
            newRow.avgYear = GradebookService.calculateYearTBM(h1, h2);
            newRow.avgScore = newRow.avgYear;
          } else {
            newRow.avgScore = GradebookService.calculateTBMHK(newRow, currentSubject.isScored);
          }
          return newRow;
        }

        const parsed = parseFloat(rawVal.replace(',', '.'));
        if (isNaN(parsed) || parsed < 0 || parsed > 10) {
          return row; // Ignore invalid values
        }

        // Round to 1 decimal place
        const formatted = Math.round(parsed * 10) / 10;
        const newRow: SubjectScore = { ...row, [field]: formatted };

        if (selectedSemester === 'year') {
          const h1 = field === 'avgHK1' ? formatted : newRow.avgHK1 ?? null;
          const h2 = field === 'avgHK2' ? formatted : newRow.avgHK2 ?? null;
          newRow.avgYear = GradebookService.calculateYearTBM(h1, h2);
          newRow.avgScore = newRow.avgYear;
        } else {
          newRow.avgScore = GradebookService.calculateTBMHK(newRow, currentSubject.isScored);
        }

        return newRow;
      });

      // Auto-save debounced or immediate
      GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, updated);
      return updated;
    });
  };

  // Bulk fill Đạt / Chưa đạt / Clear for an entire column on qualitative subjects
  const handleBulkFillQualitative = (
    col: 'tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck',
    val: 'Đ' | 'CĐ' | null
  ) => {
    if (isLockedAll || currentSubject.isScored) return;
    setScores((prevScores) => {
      const updated = prevScores.map((row) => {
        if (row.isLocked) return row;
        const nextRow: SubjectScore = { ...row, [col]: val };
        nextRow.avgScore = GradebookService.calculateRemarkResultHK(nextRow);
        return nextRow;
      });
      GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, updated);
      return updated;
    });
    const colLabel = col === 'gk' ? 'ĐĐGgk' : col === 'ck' ? 'ĐĐGck' : col.toUpperCase();
    const valLabel = val === 'Đ' ? 'Đạt (Đ)' : val === 'CĐ' ? 'Chưa đạt (CĐ)' : 'trống';
    showNotification(`Đã cập nhật toàn bộ cột ${colLabel} thành "${valLabel}" cho cả lớp!`, 'success');
  };

  // Keyboard Navigation: Enter or Down moves down; Up moves up; Tab moves across
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colKey: string
  ) => {
    const totalRows = filteredScores.length;
    let nextRow = rowIndex;

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextRow = Math.min(totalRows - 1, rowIndex + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextRow = Math.max(0, rowIndex - 1);
    } else {
      return;
    }

    const nextStudent = filteredScores[nextRow];
    if (nextStudent) {
      const nextKey = `${nextStudent.studentId}_${colKey}`;
      const el = inputRefs.current[nextKey];
      if (el) {
        el.focus();
        el.select();
      }
    }
  };

  // Inline Excel Copy-Paste: Pastes column or matrix from Excel/Sheets directly on any focused cell
  const handlePasteCell = (
    e: React.ClipboardEvent<HTMLInputElement>,
    startRowIndex: number,
    startColKey: 'tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck' | 'comment' | 'avgHK1' | 'avgHK2' | 'avgYear'
  ) => {
    const text = e.clipboardData.getData('text');
    if (!text) return;

    // Check if multi-line or multi-tab content from spreadsheet
    if (text.includes('\n') || text.includes('\t') || text.includes('\r')) {
      e.preventDefault();
      const { matrix } = GradebookService.parseClipboardScores(text);
      if (matrix.length === 0) return;

      const scoreCols: ('tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck')[] = [
        'tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'gk', 'ck'
      ];
      const startColIndex = scoreCols.indexOf(startColKey as any);

      setScores((prevScores) => {
        const updated = [...prevScores];
        let count = 0;

        for (let r = 0; r < matrix.length; r++) {
          const targetRowIdx = startRowIndex + r;
          if (targetRowIdx >= updated.length) break;

          const rowData = matrix[r];
          const record = { ...updated[targetRowIdx] };

          if (startColKey === 'comment') {
            const commentStr = rowData.join(' ').trim();
            if (commentStr) {
              record.comment = commentStr;
              count++;
            }
          } else if (startColKey === 'avgHK1' || startColKey === 'avgHK2' || startColKey === 'avgYear') {
            const rawVal = rowData[0]?.trim() || '';
            if (!currentSubject.isScored) {
              const q = GradebookService.parseQualitativeGrade(rawVal);
              if (q) {
                record[startColKey] = q;
                count++;
              }
              if (startColKey === 'avgHK1' || startColKey === 'avgHK2') {
                record.avgYear = GradebookService.calculateYearRemark(record.avgHK1, record.avgHK2);
                record.avgScore = record.avgYear;
              }
            } else {
              const num = parseFloat(rawVal.replace(',', '.'));
              if (!isNaN(num) && num >= 0 && num <= 10) {
                record[startColKey] = Math.round(num * 10) / 10;
                count++;
              }
              if (startColKey === 'avgHK1' || startColKey === 'avgHK2') {
                record.avgYear = GradebookService.calculateYearTBM(record.avgHK1 ?? null, record.avgHK2 ?? null);
                record.avgScore = record.avgYear;
              }
            }
          } else {
            for (let c = 0; c < rowData.length; c++) {
              const colIdx = startColIndex >= 0 ? startColIndex + c : 0;
              if (colIdx >= scoreCols.length) break;
              const targetCol = scoreCols[colIdx];

              const raw = rowData[c]?.trim() || '';
              if (raw === '') {
                record[targetCol] = null;
              } else if (!currentSubject.isScored) {
                const q = GradebookService.parseQualitativeGrade(raw);
                if (q) {
                  record[targetCol] = q;
                  count++;
                }
              } else {
                const num = parseFloat(raw.replace(',', '.'));
                if (!isNaN(num) && num >= 0 && num <= 10) {
                  record[targetCol] = Math.round(num * 10) / 10;
                  count++;
                }
              }
            }
            record.avgScore = currentSubject.isScored
              ? GradebookService.calculateTBMHK(record, true)
              : GradebookService.calculateRemarkResultHK(record);
          }

          updated[targetRowIdx] = record;
        }

        GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, updated);
        showNotification(`📋 Đã dán thành công ${count} mục đánh giá từ Excel vào bảng điểm!`, 'success');
        return updated;
      });
    }
  };

  // Dedicated Paste Modal handler for pasting whole columns
  const handleApplyPasteModal = () => {
    if (!pasteRawText.trim()) {
      showNotification('Vui lòng dán dữ liệu từ Excel vào ô nhập liệu!', 'error');
      return;
    }
    const { matrix } = GradebookService.parseClipboardScores(pasteRawText);
    if (matrix.length === 0) {
      showNotification('Không tìm thấy dữ liệu hợp lệ!', 'error');
      return;
    }

    const scoreCols: ('tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck')[] = [
      'tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'gk', 'ck'
    ];

    setScores((prevScores) => {
      const updated = [...prevScores];
      let count = 0;

      for (let r = 0; r < matrix.length; r++) {
        const targetRowIdx = pasteStartStudentIndex + r;
        if (targetRowIdx >= updated.length) break;

        const rowData = matrix[r];
        const record = { ...updated[targetRowIdx] };

        if (pasteTargetCol === 'comment') {
          const commentVal = rowData.join(' ').trim();
          if (commentVal) {
            record.comment = commentVal;
            count++;
          }
        } else if (pasteTargetCol === 'all') {
          for (let c = 0; c < rowData.length; c++) {
            if (c >= scoreCols.length) break;
            const targetCol = scoreCols[c];
            const raw = rowData[c]?.trim() || '';
            if (raw === '') {
              record[targetCol] = null;
            } else if (!currentSubject.isScored) {
              const q = GradebookService.parseQualitativeGrade(raw);
              if (q) {
                record[targetCol] = q;
                count++;
              }
            } else {
              const num = parseFloat(raw.replace(',', '.'));
              if (!isNaN(num) && num >= 0 && num <= 10) {
                record[targetCol] = Math.round(num * 10) / 10;
                count++;
              }
            }
          }
          record.avgScore = currentSubject.isScored
            ? GradebookService.calculateTBMHK(record, true)
            : GradebookService.calculateRemarkResultHK(record);
        } else {
          const raw = rowData[0]?.trim() || '';
          if (raw === '') {
            record[pasteTargetCol] = null;
          } else if (!currentSubject.isScored) {
            const q = GradebookService.parseQualitativeGrade(raw);
            if (q) {
              record[pasteTargetCol] = q;
              count++;
            }
          } else {
            const num = parseFloat(raw.replace(',', '.'));
            if (!isNaN(num) && num >= 0 && num <= 10) {
              record[pasteTargetCol] = Math.round(num * 10) / 10;
              count++;
            }
          }
          record.avgScore = currentSubject.isScored
            ? GradebookService.calculateTBMHK(record, true)
            : GradebookService.calculateRemarkResultHK(record);
        }

        updated[targetRowIdx] = record;
      }

      GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, updated);
      showNotification(`📋 Đã nạp thành công ${count} mục vào cột ${pasteTargetCol.toUpperCase()}!`, 'success');
      setIsPasteModalOpen(false);
      setPasteRawText('');
      return updated;
    });
  };

  // Comprehensive Multi-Subject Summary across all 15 subjects (Điểm TB các môn)
  const comprehensiveSummaries = useMemo(() => {
    return GradebookService.getComprehensiveClassSummary(
      selectedClassId,
      selectedSemester,
      students,
      classInfo
    );
  }, [selectedClassId, selectedSemester, students, classInfo, scores]);

  // Filtered summaries based on studentSearch
  const filteredSummaries = useMemo(() => {
    if (!studentSearch.trim()) return comprehensiveSummaries;
    const term = studentSearch.trim().toLowerCase();
    return comprehensiveSummaries.filter(
      (s) =>
        s.fullName.toLowerCase().includes(term) ||
        s.studentCode.toLowerCase().includes(term) ||
        s.group.toLowerCase().includes(term)
    );
  }, [comprehensiveSummaries, studentSearch]);

  // Export comprehensive summary table to Excel
  const handleExportSummaryExcel = () => {
    try {
      GradebookService.exportComprehensiveSummaryExcel(classInfo, selectedSemester, comprehensiveSummaries);
      showNotification(`Đã xuất file Excel Bảng Tổng Hợp Điểm TB Các Môn thành công!`, 'success');
    } catch (err) {
      console.error(err);
      showNotification('Lỗi khi xuất file Excel tổng hợp', 'error');
    }
  };

  // Manual Save
  const handleSaveAll = () => {
    GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, scores);
    showNotification(`Đã lưu sổ điểm môn ${currentSubject.name} - Lớp ${classInfo.name} thành công!`, 'success');
  };

  // Export to Excel
  const handleExportExcel = () => {
    try {
      GradebookService.exportGradebookExcel(currentSubject, classInfo, selectedSemester, scores);
      showNotification(`Đã xuất file Excel sổ điểm môn ${currentSubject.name} thành công!`, 'success');
    } catch (err) {
      console.error(err);
      showNotification('Lỗi khi xuất file Excel sổ điểm', 'error');
    }
  };

  // Toggle Lock
  const handleToggleLockAll = () => {
    const nextLocked = !isLockedAll;
    setIsLockedAll(nextLocked);
    setScores((prev) => {
      const updated = prev.map((s) => ({ ...s, isLocked: nextLocked }));
      GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, updated);
      return updated;
    });
    showNotification(
      nextLocked ? 'Đã khóa sổ điểm môn học. Chỉ giáo viên có thẩm quyền mới mở khóa được.' : 'Đã mở khóa sổ điểm.',
      'info'
    );
  };

  // Apply Quick Remarks
  const handleApplyRemarks = (type: 'classification' | 'range') => {
    const updated = GradebookService.applyQuickRemarks(scores, type, true, currentSubject.isScored);
    setScores(updated);
    GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, updated);
    setIsQuickRemarkModalOpen(false);
    showNotification(
      currentSubject.isScored
        ? `Đã tự động cập nhật nhận xét theo ${type === 'classification' ? 'xếp loại' : 'khoảng điểm'} cho cả lớp!`
        : 'Đã tự động cập nhật nhận xét môn đánh giá Đạt / Chưa đạt cho cả lớp!'
    );
  };

  // Send Parent Message
  const handleSendContactMessage = () => {
    if (!contactStudent) return;
    setContactSuccess(true);
    setScores((prev) => {
      const updated = prev.map((s) =>
        s.studentId === contactStudent.score.studentId
          ? { ...s, isNotifiedParent: true, notifiedAt: new Date().toISOString() }
          : s
      );
      GradebookService.saveSubjectScores(selectedClassId, selectedSemester, selectedSubjectId, updated);
      return updated;
    });

    setTimeout(() => {
      setContactSuccess(false);
      setContactStudent(null);
      showNotification(`Đã gửi thông báo điểm môn ${currentSubject.name} tới Phụ huynh em ${contactStudent.student.fullName}!`);
    }, 1200);
  };

  // Filtered scores list by search query
  const filteredScores = useMemo(() => {
    if (!studentSearch.trim()) return scores;
    const q = studentSearch.toLowerCase().trim();
    return scores.filter(
      (s) => s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q)
    );
  }, [scores, studentSearch]);

  // Overall Statistics
  const stats = useMemo(() => {
    const withScores = scores.filter(
      (s) =>
        s.tx1 !== null ||
        s.tx2 !== null ||
        s.tx3 !== null ||
        s.tx4 !== null ||
        s.tx5 !== null ||
        s.gk !== null ||
        s.ck !== null ||
        s.avgScore !== null
    );
    const avgScoresList = scores
      .map((s) =>
        typeof s.avgScore === 'number' ? s.avgScore : GradebookService.calculatePreviewTBM(s)
      )
      .filter((s): s is number => typeof s === 'number');

    const overallAvg =
      avgScoresList.length > 0
        ? Math.round((avgScoresList.reduce((a, b) => a + b, 0) / avgScoresList.length) * 10) / 10
        : null;

    const goodCount = avgScoresList.filter((s) => s >= 8.0).length;
    const fairCount = avgScoresList.filter((s) => s >= 6.5 && s < 8.0).length;
    const passCount = avgScoresList.filter((s) => s >= 5.0 && s < 6.5).length;
    const failCount = avgScoresList.filter((s) => s < 5.0).length;

    const qualResults = scores.map(
      (s) =>
        GradebookService.parseQualitativeGrade(s.avgScore) ??
        GradebookService.parseQualitativeGrade(s.avgYear) ??
        GradebookService.calculatePreviewRemarkResultHK(s)
    );
    const qualPassCount = qualResults.filter((r) => r === 'Đ').length;
    const qualFailCount = qualResults.filter((r) => r === 'CĐ').length;
    const qualPendingCount = qualResults.filter((r) => r === null).length;

    return {
      total: scores.length,
      entered: withScores.length,
      overallAvg,
      goodCount,
      fairCount,
      passCount,
      failCount,
      qualPassCount,
      qualFailCount,
      qualPendingCount,
    };
  }, [scores]);

  return (
    <div className="space-y-4 pb-16 text-slate-900 font-sans">
      {/* ========================================================================= */}
      {/* WINDOW FRAME HEADER: [2026-2027] Sổ điểm                                   */}
      {/* ========================================================================= */}
      <div className="bg-slate-800 text-white rounded-t-2xl px-4 py-2 flex items-center justify-between shadow-xs border-b border-slate-700">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-sm bg-emerald-600 flex items-center justify-center text-white shadow-2xs">
            <FileSpreadsheet className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-xs sm:text-sm tracking-wide text-slate-100">
            [{classInfo.academicYear}] Sổ điểm
          </span>
          <span className="text-[11px] text-slate-400 hidden md:inline">
            • Trường THPT Quốc Thái • Hệ thống Quản lý Điểm Số Học Sinh
          </span>
        </div>

        {/* Windows-like controls on top right */}
        <div className="flex items-center gap-2 text-slate-400">
          <button className="hover:text-white p-1 hover:bg-slate-700 rounded transition-colors" title="Thu nhỏ">
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button className="hover:text-white p-1 hover:bg-slate-700 rounded transition-colors" title="Phóng to">
            <Square className="w-3.5 h-3.5" />
          </button>
          <button className="hover:text-rose-400 p-1 hover:bg-rose-900/40 rounded transition-colors" title="Đóng">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Container Container */}
      <div className="bg-white border-x border-b border-slate-300 rounded-b-2xl shadow-sm p-3 sm:p-4 space-y-3.5">
        {/* ========================================================================= */}
        {/* TOP FILTER BAR (ROW 1): Phân hiệu, Khối, Lớp, Môn, Học kỳ                */}
        {/* ========================================================================= */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-wrap items-center gap-2.5 sm:gap-4 text-xs font-medium">
          {/* Phân hiệu / Điểm trường */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-600 font-semibold whitespace-nowrap">Phân hiệu/Điểm trường:</span>
            <select
              value={selectedSchoolCampus}
              onChange={(e) => setSelectedSchoolCampus(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs cursor-pointer"
            >
              <option value="all">Tất cả</option>
              <option value="chinh">Điểm chính (THPT Quốc Thái)</option>
            </select>
          </div>

          {/* Khối */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-600 font-semibold whitespace-nowrap">Khối:</span>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs cursor-pointer"
            >
              <option value={10}>Khối 10</option>
              <option value={11}>Khối 11</option>
              <option value={12}>Khối 12</option>
            </select>
          </div>

          {/* Lớp */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-600 font-semibold whitespace-nowrap">Lớp:</span>
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                selectClassForManagement(e.target.value);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-blue-700 outline-none focus:border-blue-500 shadow-2xs cursor-pointer"
            >
              <option value="cls-11a2">11A2 (GVCN: Võ Văn Triết)</option>
              {allClasses &&
                allClasses
                  .filter((c) => c.id !== 'cls-11a2')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (GVCN: {c.homeroomTeacher || 'Chưa gán'})
                    </option>
                  ))}
            </select>
          </div>

          {/* Môn học */}
          {/* Môn học (chỉ hiển thị khi đang xem Sổ điểm bộ môn) */}
          {activeTabMode === 'subject' && (
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 font-semibold whitespace-nowrap">Môn:</span>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-white border border-blue-400 font-black text-blue-900 outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
              >
                {GRADEBOOK_SUBJECTS.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                    {!sub.isScored ? ' (Nhận xét Đ/CĐ)' : sub.id === 'toan' ? ' (GV: Thầy Triết)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Học kỳ (Học kỳ 1, Học kỳ 2, Cả Năm) */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-600 font-semibold whitespace-nowrap">Học kỳ:</span>
            <select
              value={selectedSemester}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedSemester(val === 'year' ? 'year' : (Number(val) as 1 | 2));
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs cursor-pointer"
            >
              <option value={1}>Học kỳ 1</option>
              <option value={2}>Học kỳ 2</option>
              <option value="year">Cả Năm</option>
            </select>
          </div>

          {/* KẾ PHẦN HỌC KỲ: Thẻ Điểm TB các môn (chuyển đổi giữa Sổ điểm môn & Điểm TB các môn) */}
          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-200/90 border border-slate-300 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTabMode('subject')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTabMode === 'subject'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Sổ điểm môn học</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTabMode('summary')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTabMode === 'summary'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 text-amber-300" />
              <span>Điểm TB các môn</span>
            </button>
          </div>

          {/* Right Action buttons */}
          <div className="flex items-center gap-2 ml-auto">
            {activeTabMode === 'subject' && (
              <>
                <button
                  onClick={handleSaveAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition-all"
                  title="Lưu con điểm (Ctrl + S)"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Lưu điểm</span>
                </button>

                {selectedSemester !== 'year' && (
                  <button
                    onClick={() => setIsPasteModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition-all"
                    title="Dán nhanh một cột điểm từ Excel / Google Sheets"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>📋 Dán từ Excel</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setIsExcelImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition-all"
              title="Tải file điểm Excel (.xlsx, .xls, .csv) lên để tự động cập nhật bảng điểm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Nhập Excel</span>
            </button>

            <button
              type="button"
              onClick={() => setIsImageImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition-all"
              title="Tải file PDF phiếu điểm VNEDU hoặc dán ảnh chụp sổ điểm để tự động cập nhật"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Ảnh / PDF VNEDU</span>
            </button>

            <button
              onClick={activeTabMode === 'subject' ? handleExportExcel : handleExportSummaryExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition-all"
              title="Xuất bảng điểm ra file Excel"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{activeTabMode === 'subject' ? 'Xuất Excel' : 'Xuất Excel Tổng Hợp'}</span>
            </button>

            {activeTabMode === 'subject' && (
              <button
                onClick={handleToggleLockAll}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-bold text-xs border transition-all cursor-pointer ${
                  isLockedAll
                    ? 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
                title={isLockedAll ? 'Mở khóa sửa điểm' : 'Khóa con điểm để chống sửa'}
              >
                {isLockedAll ? <Lock className="w-3.5 h-3.5 text-rose-600" /> : <Unlock className="w-3.5 h-3.5 text-slate-500" />}
                <span>{isLockedAll ? 'Đã khóa' : 'Khóa điểm'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* ROW 2: Danh mục nhận xét, Tùy chọn, Nhập nhận xét nhanh                   */}
        {/* ========================================================================= */}
        <div className="p-2.5 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-slate-700">Danh mục nhận xét:</span>

            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none">
              <input
                type="checkbox"
                checked={filterMyRemarks}
                onChange={(e) => setFilterMyRemarks(e.target.checked)}
                className="w-3.5 h-3.5 accent-blue-600 rounded"
              />
              <span>của tôi</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none">
              <input
                type="checkbox"
                checked={filterSubjectRemarks}
                onChange={(e) => setFilterSubjectRemarks(e.target.checked)}
                className="w-3.5 h-3.5 accent-blue-600 rounded"
              />
              <span>của môn học</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none">
              <input
                type="checkbox"
                checked={filterGradeRemarks}
                onChange={(e) => setFilterGradeRemarks(e.target.checked)}
                className="w-3.5 h-3.5 accent-blue-600 rounded"
              />
              <span>theo khối của lớp</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none">
              <input
                type="checkbox"
                checked={removeCommaAtEnd}
                onChange={(e) => setRemoveCommaAtEnd(e.target.checked)}
                className="w-3.5 h-3.5 accent-blue-600 rounded"
              />
              <span>Xóa dấu , ở cuối nội dung nhận xét</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleApplyRemarks('classification')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px] cursor-pointer transition-colors shadow-2xs"
            >
              <span>📝 Nhập nhận xét theo xếp loại</span>
            </button>

            <button
              onClick={() => handleApplyRemarks('range')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-300 font-bold text-[11px] cursor-pointer transition-colors shadow-2xs"
            >
              <span>📑 Nhập nhận xét theo khoảng điểm</span>
            </button>

            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none text-[11px] ml-1">
              <input
                type="checkbox"
                checked={showSentScores}
                onChange={(e) => setShowSentScores(e.target.checked)}
                className="w-3.5 h-3.5 accent-blue-600 rounded"
              />
              <span>Hiển thị con điểm đã gửi tin nhắn</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none text-[11px] ml-1 bg-purple-50 px-2 py-1 rounded-md border border-purple-200">
              <input
                type="checkbox"
                checked={previewAvgMode}
                onChange={(e) => setPreviewAvgMode(e.target.checked)}
                className="w-3.5 h-3.5 accent-purple-600 rounded"
              />
              <span className="text-purple-900 font-semibold">Xem trước ĐTB tạm tính</span>
            </label>
          </div>
        </div>

        {/* Feedback Alert Notice */}
        {statusMessage && (
          <div
            className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-300'
                : statusMessage.type === 'error'
                ? 'bg-rose-50 text-rose-900 border border-rose-300'
                : 'bg-blue-50 text-blue-900 border border-blue-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* BANNER IN SHEET: SỔ ĐIỂM CHI TIẾT & GHI CHÚ ĐỎ                             */}
        {/* ========================================================================= */}
        {/* ========================================================================= */}
        {/* VIEW 1: ĐIỂM TB CÁC MÔN (BẢNG TỔNG HỢP 15 MÔN THÔNG TƯ 22)               */}
        {/* ========================================================================= */}
        {activeTabMode === 'summary' ? (
          <div className="space-y-3 pt-1">
            {/* Summary Banner */}
            <div className="p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <h3 className="font-black text-indigo-950 text-sm tracking-wide uppercase flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-indigo-700" />
                  <span>BẢNG TỔNG HỢP ĐIỂM TRUNG BÌNH CÁC MÔN HỌC (THÔNG TƯ 22/2021/TT-BGDĐT)</span>
                </h3>
                <div className="flex flex-wrap items-center gap-3 mt-1 text-slate-700">
                  <span>Lớp: <strong className="text-slate-900 font-bold">{classInfo.name}</strong></span>
                  <span>•</span>
                  <span>GVCN: <strong className="text-slate-900 font-bold">{classInfo.homeroomTeacher || 'Võ Văn Triết'}</strong></span>
                  <span>•</span>
                  <span>Năm học: <strong className="text-slate-900 font-bold">{classInfo.academicYear}</strong></span>
                  <span>•</span>
                  <span>
                    Kỳ đánh giá: <strong className="text-indigo-700 font-extrabold uppercase">{selectedSemester === 'year' ? 'Cả Năm Học' : `Học kỳ ${selectedSemester}`}</strong>
                  </span>
                </div>
              </div>

              {/* Quick Semester Toggle Inside Summary */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-indigo-200 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSelectedSemester(1)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedSemester === 1
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Học kỳ 1
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSemester(2)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedSemester === 2
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Học kỳ 2
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSemester('year')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedSemester === 'year'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Cả Năm
                </button>
              </div>
            </div>

            {/* Quick Search Student */}
            <div className="flex items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Tìm nhanh học sinh theo tên, mã HS hoặc tổ..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="text-xs text-slate-500 font-medium hidden sm:flex items-center gap-2">
                <span>Hiển thị: <strong className="text-slate-800 font-bold">{filteredSummaries.length}</strong> / {students.length} học sinh</span>
                <span>•</span>
                <span className="text-indigo-700">Đánh giá theo chuẩn Thông tư 22 &amp; Quyết định 88</span>
              </div>
            </div>

            {/* Comprehensive Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold text-[11px] border-b border-slate-300">
                    <th className="py-2.5 px-2 text-center border-r border-slate-300 w-11 bg-slate-200/90 sticky left-0 z-10">
                      STT
                    </th>
                    <th className="py-2.5 px-2.5 border-r border-slate-300 w-28 bg-slate-200/90 whitespace-nowrap">
                      Mã HS
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-300 min-w-[180px] bg-slate-200/90 whitespace-nowrap">
                      Họ và tên
                    </th>
                    <th className="py-2.5 px-2 text-center border-r border-slate-300 w-14 bg-slate-200/90">
                      Tổ
                    </th>

                    {/* Scored subjects */}
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-100/70 text-blue-950 font-black" title="Toán học">Toán</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-100/70 text-blue-950 font-black" title="Ngữ văn">Văn</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-100/70 text-blue-950 font-black" title="Tiếng Anh">Anh</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Vật lí">Lí</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Hóa học">Hóa</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Sinh học">Sinh</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Lịch sử">Sử</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Địa lí">Địa</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Giáo dục kinh tế và pháp luật">KTPL</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Tin học">Tin</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Công nghệ">CN</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-blue-50/80 text-blue-900 font-bold" title="Giáo dục quốc phòng và an ninh">GDQP</th>

                    {/* Evaluated subjects (Đạt / Chưa đạt theo TT22) */}
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-12 bg-amber-50 text-amber-950 font-bold" title="Giáo dục thể chất (Đạt / Chưa đạt)">GDTC</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-14 bg-amber-50 text-amber-950 font-bold" title="Hoạt động trải nghiệm, hướng nghiệp (Đạt / Chưa đạt)">HĐTN</th>
                    <th className="py-2 px-2 text-center border-r border-slate-300 w-14 bg-amber-50 text-amber-950 font-bold" title="Giáo dục địa phương (Đạt / Chưa đạt)">GDĐP</th>

                    {/* Overall metrics */}
                    <th className="py-2.5 px-2 text-center border-r border-slate-300 w-16 bg-emerald-100 text-emerald-950 font-black" title="Điểm trung bình các môn">
                      ĐTB
                    </th>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-300 w-24 bg-indigo-100 text-indigo-950 font-black" title="Kết quả Học tập theo Thông tư 22">
                      KQ Học tập
                    </th>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-300 w-24 bg-teal-100 text-teal-950 font-black" title="Kết quả Rèn luyện theo Quyết định 88">
                      KQ Rèn luyện
                    </th>
                    <th className="py-2.5 px-3 text-center w-36 bg-purple-100 text-purple-950 font-black" title="Danh hiệu thi đua học sinh">
                      Danh hiệu
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {filteredSummaries.map((row, idx) => {
                    return (
                      <tr key={row.studentId} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-1.5 px-2 text-center border-r border-slate-200 font-bold text-slate-500 bg-slate-50/40 sticky left-0 z-10">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-slate-200 font-mono text-slate-700 font-semibold whitespace-nowrap">
                          {row.studentCode}
                        </td>
                        <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap">
                          {row.fullName}
                        </td>
                        <td className="py-1.5 px-2 text-center border-r border-slate-200 text-slate-600 font-medium whitespace-nowrap">
                          {row.group}
                        </td>

                        {/* 13 Scored subjects */}
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-bold text-blue-900 bg-blue-50/20">{row.subjectAverages['toan'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-bold text-blue-900 bg-blue-50/20">{row.subjectAverages['van'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-bold text-blue-900 bg-blue-50/20">{row.subjectAverages['anh'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['li'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['hoa'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['sinh'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['su'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['dia'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['ktpl'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['tin'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['cn'] ?? '-'}</td>
                        <td className="py-1.5 px-1.5 text-center border-r border-slate-200 font-semibold text-slate-800">{row.subjectAverages['gdqp'] ?? '-'}</td>

                        {/* 3 Evaluated subjects (GDTC, HĐTN, GDĐP) */}
                        {(['gdtc', 'hdtn', 'gddp'] as const).map((subId) => {
                          const rem = row.subjectRemarks[subId];
                          return (
                            <td
                              key={subId}
                              className="py-1.5 px-1.5 text-center border-r border-slate-200 font-bold bg-amber-50/30 whitespace-nowrap"
                            >
                              {rem === 'Đạt' ? (
                                <span className="text-emerald-700">Đạt</span>
                              ) : rem === 'Chưa đạt' ? (
                                <span className="text-rose-700">CĐ</span>
                              ) : (
                                <span className="text-slate-300 font-normal">-</span>
                              )}
                            </td>
                          );
                        })}

                        {/* ĐTB */}
                        <td className="py-1.5 px-2 text-center border-r border-slate-200 font-black text-emerald-900 bg-emerald-50/60">
                          {row.overallAvg !== null ? row.overallAvg : '-'}
                        </td>

                        {/* KQ Học tập */}
                        <td className="py-1.5 px-2 text-center border-r border-slate-200">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] inline-block ${
                              row.academicRank === 'Tốt'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.academicRank === 'Khá'
                                ? 'bg-blue-100 text-blue-800'
                                : row.academicRank === 'Đạt'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.academicRank}
                          </span>
                        </td>

                        {/* KQ Rèn luyện (QĐ 88) */}
                        <td className="py-1.5 px-2 text-center border-r border-slate-200">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] inline-block ${
                              row.conductRank === 'Tốt'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.conductRank === 'Khá'
                                ? 'bg-blue-100 text-blue-800'
                                : row.conductRank === 'Đạt'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.conductRank}
                          </span>
                        </td>

                        {/* Danh hiệu */}
                        <td className="py-1.5 px-2.5 text-center">
                          {row.title && row.title !== 'Chưa xếp loại' && row.title !== 'Đạt chuẩn' ? (
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-black text-[10px] inline-block ${
                                row.title === 'Học sinh Xuất sắc'
                                  ? 'bg-purple-100 text-purple-900 border border-purple-300'
                                  : row.title === 'Học sinh Giỏi'
                                  ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                  : 'bg-teal-100 text-teal-900 border border-teal-300'
                              }`}
                            >
                              ⭐ {row.title}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-normal">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Summary Bar */}
            <div className="p-3 rounded-xl bg-slate-100/90 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-800">Thống kê cả lớp:</span>
                <span>Sĩ số: <strong className="text-slate-900">{students.length}</strong> học sinh</span>
                <span>•</span>
                <span>
                  Học lực: <strong className="text-emerald-700">Tốt: {comprehensiveSummaries.filter(s => s.academicRank === 'Tốt').length}</strong>,{' '}
                  <strong className="text-blue-700">Khá: {comprehensiveSummaries.filter(s => s.academicRank === 'Khá').length}</strong>,{' '}
                  <strong className="text-amber-700">Đạt: {comprehensiveSummaries.filter(s => s.academicRank === 'Đạt').length}</strong>,{' '}
                  <strong className="text-rose-700">Chưa đạt: {comprehensiveSummaries.filter(s => s.academicRank === 'Chưa đạt').length}</strong>
                </span>
              </div>

              <div className="flex items-center gap-3 font-semibold text-[11px]">
                <span className="text-purple-700 font-black">
                  ⭐ Xuất sắc: {comprehensiveSummaries.filter(s => s.title === 'Học sinh Xuất sắc').length}
                </span>
                <span className="text-blue-700 font-black">
                  🏆 Giỏi: {comprehensiveSummaries.filter(s => s.title === 'Học sinh Giỏi').length}
                </span>
                <span className="text-teal-700 font-black">
                  🎖️ Tiên tiến: {comprehensiveSummaries.filter(s => s.title === 'Học sinh Tiên tiến').length}
                </span>
              </div>
            </div>
          </div>
        ) : selectedSemester === 'year' ? (
          /* ========================================================================= */
          /* VIEW 2: SỔ ĐIỂM CẢ NĂM CHO TỪNG MÔN (ĐTB HK1, ĐTB HK2, ĐTB CẢ NĂM)          */
          /* ========================================================================= */
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-black text-slate-900 text-sm tracking-wide uppercase">
                    SỔ ĐIỂM CẢ NĂM (ĐTBmcn)
                  </span>
                  <span className="text-slate-700 font-medium">
                    Lớp: <strong className="text-slate-900 font-bold">{classInfo.name}</strong>
                  </span>
                  <span className="text-slate-700 font-medium">
                    Môn học: <strong className="text-blue-700 font-bold">{currentSubject.name} - CẢ NĂM</strong>
                  </span>
                  <span className="text-slate-700 font-medium">
                    Giáo viên dạy: <strong className="text-slate-900 font-bold">{currentSubject.teacherName}</strong>
                  </span>
                </div>

                <div className="text-emerald-800 font-bold text-xs bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                  {currentSubject.isScored ? (
                    <>Công thức TT22: <span>ĐTBmcn = (ĐTBmhk1 + 2 × ĐTBmhk2) / 3</span></>
                  ) : (
                    <>Quy định TT22: <span>Đánh giá bằng nhận xét (Đạt / Chưa đạt) — Cả năm theo KQ HK2</span></>
                  )}
                </div>
              </div>

              <div className="text-blue-700 text-xs font-semibold leading-relaxed flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {currentSubject.isScored
                    ? 'Bạn có thể chỉnh sửa trực tiếp ĐTB HK1, HK2 hoặc copy & paste (Ctrl+V) nguyên cột từ Excel để tính tự động Điểm Cả Năm!'
                    : 'Môn đánh giá bằng nhận xét: Chọn Đạt (Đ) hoặc Chưa đạt (CĐ) cho HK1, HK2 — hệ thống tự động tổng hợp kết quả Cả năm!'}
                </span>
              </div>
            </div>

            {/* Quick Search Student in Table */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Tìm nhanh học sinh hoặc mã HS..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              <div className="text-xs text-slate-500 font-medium hidden sm:flex items-center gap-2">
                <span>Sĩ số: <strong className="text-slate-800 font-bold">{filteredScores.length}</strong> học sinh</span>
                <span>•</span>
                <span className="text-blue-700">
                  {currentSubject.isScored
                    ? 'Hỗ trợ dán cột điểm (Ctrl+V) từ Excel vào cột ĐTB HK1 hoặc HK2'
                    : 'Đánh giá Đạt (Đ) / Chưa đạt (CĐ) — không tính điểm số'}
                </span>
              </div>
            </div>

            {/* Whole Year Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold text-[11px] border-b border-slate-300">
                    <th className="py-2.5 px-2 text-center border-r border-slate-300 w-11 bg-slate-200/80">
                      STT
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-300 w-28 bg-slate-200/80">
                      Mã HS
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-300 min-w-[190px] bg-slate-200/80">
                      Họ và tên
                    </th>
                    <th className="py-2.5 px-2.5 text-center border-r border-slate-300 w-24 bg-slate-200/80">
                      Ngày sinh
                    </th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-300 w-28 bg-blue-100/70 text-blue-900 font-black">
                      {currentSubject.isScored ? 'ĐTB HK1' : 'KQ HK1 (Đ/CĐ)'}
                    </th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-300 w-28 bg-blue-100/70 text-blue-900 font-black">
                      {currentSubject.isScored ? 'ĐTB HK2' : 'KQ HK2 (Đ/CĐ)'}
                    </th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-300 w-32 bg-emerald-100 text-emerald-950 font-black">
                      {currentSubject.isScored ? 'ĐTB Cả Năm (ĐTBmcn)' : 'KQ Cả Năm'}
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-300 min-w-[240px] bg-slate-200/80">
                      Nhận xét cả năm
                    </th>
                    <th className="py-2.5 px-2 text-center w-14 bg-slate-200/80" title="Gửi kết quả cho Phụ Huynh">
                      Liên lạc
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {filteredScores.map((row, idx) => {
                    const st = students.find((s) => s.id === row.studentId || s.studentCode === row.studentCode);
                    const isLocked = isLockedAll || row.isLocked;
                    const yearQual = !currentSubject.isScored
                      ? GradebookService.parseQualitativeGrade(row.avgYear ?? row.avgScore)
                      : null;

                    return (
                      <tr key={row.studentId} className="hover:bg-blue-50/40 transition-colors group">
                        <td className="py-1.5 px-2 text-center border-r border-slate-200 font-bold text-slate-500 bg-slate-50/40">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-3 border-r border-slate-200 font-mono text-slate-700 font-semibold whitespace-nowrap">
                          {row.studentCode}
                        </td>
                        <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap">
                          {row.fullName}
                        </td>
                        <td className="py-1.5 px-2.5 text-center border-r border-slate-200 font-medium text-slate-600 whitespace-nowrap">
                          {GradebookService.formatDateVN(row.dob)}
                        </td>

                        {/* HK1 Input/Select */}
                        <td className="p-0 border-r border-slate-200 relative bg-blue-50/20">
                          {!currentSubject.isScored ? (
                            <select
                              disabled={isLocked}
                              value={GradebookService.parseQualitativeGrade(row.avgHK1) ?? ''}
                              onChange={(e) => handleScoreChange(row.studentId, 'avgHK1', e.target.value)}
                              className={`w-full h-8 px-2 text-center font-extrabold bg-transparent outline-none cursor-pointer disabled:bg-slate-100 ${
                                row.avgHK1 === 'Đ'
                                  ? 'text-emerald-700'
                                  : row.avgHK1 === 'CĐ'
                                  ? 'text-rose-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              <option value="">-</option>
                              <option value="Đ">Đạt</option>
                              <option value="CĐ">Chưa đạt</option>
                            </select>
                          ) : (
                            <input
                              type="text"
                              disabled={isLocked}
                              value={row.avgHK1 !== null && row.avgHK1 !== undefined ? row.avgHK1 : ''}
                              onChange={(e) => handleScoreChange(row.studentId, 'avgHK1', e.target.value)}
                              onPaste={(e) => handlePasteCell(e, idx, 'avgHK1')}
                              placeholder="Nhập hoặc dán..."
                              className="w-full h-8 px-2 text-center font-bold text-blue-900 bg-transparent outline-none focus:bg-amber-50 focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100"
                            />
                          )}
                        </td>

                        {/* HK2 Input/Select */}
                        <td className="p-0 border-r border-slate-200 relative bg-blue-50/20">
                          {!currentSubject.isScored ? (
                            <select
                              disabled={isLocked}
                              value={GradebookService.parseQualitativeGrade(row.avgHK2) ?? ''}
                              onChange={(e) => handleScoreChange(row.studentId, 'avgHK2', e.target.value)}
                              className={`w-full h-8 px-2 text-center font-extrabold bg-transparent outline-none cursor-pointer disabled:bg-slate-100 ${
                                row.avgHK2 === 'Đ'
                                  ? 'text-emerald-700'
                                  : row.avgHK2 === 'CĐ'
                                  ? 'text-rose-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              <option value="">-</option>
                              <option value="Đ">Đạt</option>
                              <option value="CĐ">Chưa đạt</option>
                            </select>
                          ) : (
                            <input
                              type="text"
                              disabled={isLocked}
                              value={row.avgHK2 !== null && row.avgHK2 !== undefined ? row.avgHK2 : ''}
                              onChange={(e) => handleScoreChange(row.studentId, 'avgHK2', e.target.value)}
                              onPaste={(e) => handlePasteCell(e, idx, 'avgHK2')}
                              placeholder="Nhập hoặc dán..."
                              className="w-full h-8 px-2 text-center font-bold text-blue-900 bg-transparent outline-none focus:bg-amber-50 focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100"
                            />
                          )}
                        </td>

                        {/* ĐTB / KQ Cả Năm */}
                        <td className="py-1.5 px-3 text-center border-r border-slate-200 font-black text-emerald-900 bg-emerald-50/60">
                          {!currentSubject.isScored ? (
                            yearQual === 'Đ' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                                Đạt
                              </span>
                            ) : yearQual === 'CĐ' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold">
                                Chưa đạt
                              </span>
                            ) : (
                              <span className="text-slate-300 font-normal">-</span>
                            )
                          ) : row.avgYear !== null && row.avgYear !== undefined ? (
                            <span className="text-sm font-black text-emerald-800">{row.avgYear}</span>
                          ) : (
                            <span className="text-slate-300 font-normal">-</span>
                          )}
                        </td>

                        {/* Nhận xét cả năm with onPaste */}
                        <td className="p-0 border-r border-slate-200 relative">
                          <input
                            type="text"
                            disabled={isLocked}
                            value={row.comment || ''}
                            onChange={(e) => handleScoreChange(row.studentId, 'comment', e.target.value)}
                            onPaste={(e) => handlePasteCell(e, idx, 'comment')}
                            placeholder="Nhập hoặc dán nhận xét cả năm..."
                            className="w-full h-8 px-2.5 text-xs text-slate-800 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100"
                          />
                        </td>

                        {/* Liên lạc */}
                        <td className="py-1.5 px-2 text-center">
                          <button
                            onClick={() => {
                              if (!st) return;
                              setContactStudent({ student: st, score: row });
                              setContactMessage(
                                currentSubject.isScored
                                  ? `Kính gửi Phụ huynh em ${row.fullName}, GVCN ${classInfo.homeroomTeacher || 'Võ Văn Triết'} xin gửi kết quả môn ${currentSubject.name} CẢ NĂM: ĐTB HK1: ${row.avgHK1 ?? 'Chưa có'} • ĐTB HK2: ${row.avgHK2 ?? 'Chưa có'} • ĐTB CẢ NĂM: ${row.avgYear ?? 'Đang cập nhật'}. Nhận xét: "${row.comment || 'Hoàn thành chương trình môn học'}".`
                                  : `Kính gửi Phụ huynh em ${row.fullName}, GVCN ${classInfo.homeroomTeacher || 'Võ Văn Triết'} xin gửi kết quả đánh giá môn ${currentSubject.name} CẢ NĂM: HK1: ${GradebookService.formatQualitativeLabel(row.avgHK1) || 'Chưa có'} • HK2: ${GradebookService.formatQualitativeLabel(row.avgHK2) || 'Chưa có'} • CẢ NĂM: ${GradebookService.formatQualitativeLabel(row.avgYear) || 'Đang cập nhật'}. Nhận xét: "${row.comment || 'Hoàn thành yêu cầu môn học'}".`
                              );
                            }}
                            className={`p-1 rounded-md transition-all cursor-pointer ${
                              row.isNotifiedParent
                                ? 'text-emerald-700 bg-emerald-100 hover:bg-emerald-200'
                                : 'text-slate-500 hover:text-blue-700 hover:bg-blue-50'
                            }`}
                            title="Gửi kết quả cả năm cho Phụ Huynh"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Status Bar for Year */}
            <div className="p-3 rounded-xl bg-slate-100/90 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-700">Tổng kết môn Cả Năm:</span>
                <span>Sĩ số: <strong className="text-slate-900">{stats.total}</strong> học sinh</span>
                <span>•</span>
                <span>
                  {currentSubject.isScored ? 'Đã có điểm cả năm:' : 'Đã đánh giá cả năm:'}{' '}
                  <strong className="text-blue-700">{filteredScores.filter((s) => s.avgYear !== null && s.avgYear !== undefined).length}</strong> / {stats.total}
                </span>
              </div>

              {currentSubject.isScored ? (
                <div className="flex items-center gap-3 font-semibold text-[11px]">
                  <span className="text-emerald-700">Giỏi (≥8.0): {filteredScores.filter((s) => typeof s.avgYear === 'number' && s.avgYear >= 8.0).length}</span>
                  <span className="text-blue-700">Khá (6.5-7.9): {filteredScores.filter((s) => typeof s.avgYear === 'number' && s.avgYear >= 6.5 && s.avgYear < 8.0).length}</span>
                  <span className="text-amber-700">Đạt (5.0-6.4): {filteredScores.filter((s) => typeof s.avgYear === 'number' && s.avgYear >= 5.0 && s.avgYear < 6.5).length}</span>
                  <span className="text-rose-700">Chưa đạt (&lt;5.0): {filteredScores.filter((s) => typeof s.avgYear === 'number' && s.avgYear < 5.0).length}</span>
                </div>
              ) : (
                <div className="flex items-center gap-3 font-semibold text-[11px]">
                  <span className="text-emerald-700">Đạt (Đ): {filteredScores.filter((s) => GradebookService.parseQualitativeGrade(s.avgYear) === 'Đ').length}</span>
                  <span className="text-rose-700">Chưa đạt (CĐ): {filteredScores.filter((s) => GradebookService.parseQualitativeGrade(s.avgYear) === 'CĐ').length}</span>
                  <span className="text-slate-500">Chưa ĐG: {filteredScores.filter((s) => !GradebookService.parseQualitativeGrade(s.avgYear)).length}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* VIEW 3: SỔ ĐIỂM CHI TIẾT TỪNG KỲ (HỌC KỲ 1 HOẶC HỌC KỲ 2)                 */
          /* ========================================================================= */
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-black text-slate-900 text-sm tracking-wide uppercase">
                    SỔ ĐIỂM CHI TIẾT
                  </span>
                  <span className="text-slate-700 font-medium">
                    Lớp: <strong className="text-slate-900 font-bold">{classInfo.name}</strong>
                  </span>
                  <span className="text-slate-700 font-medium">
                    Môn học:{' '}
                    <strong className="text-blue-700 font-bold">
                      {currentSubject.name} - Học kỳ {selectedSemester}
                    </strong>
                  </span>
                  <span className="text-slate-700 font-medium">
                    Giáo viên dạy:{' '}
                    <strong className="text-slate-900 font-bold">
                      {currentSubject.teacherName} + {currentSubject.authorizedTeachersCount} GV được ủy quyền
                    </strong>
                  </span>
                </div>

                <div className="text-emerald-800 font-bold text-xs bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                  Quyền hạn: <span>Bạn là giáo viên bộ môn & GVCN</span>
                </div>
              </div>

              {/* Note matching TT22 */}
              {currentSubject.isScored ? (
                <div className="text-rose-600 text-xs font-semibold leading-relaxed">
                  (Ghi chú: Sau khi có điểm thi học kỳ hệ thống mới tính Điểm TBMhk của môn học. Giáo viên giảng dạy chỉ có thể sửa các con điểm chưa bị khóa)
                </div>
              ) : (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold leading-relaxed flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Môn đánh giá bằng nhận xét (Thông tư 22): Các cột <strong>ĐĐGtx</strong>, <strong>ĐĐGgk</strong>, <strong>ĐĐGck</strong> chọn <strong>Đạt (Đ)</strong> hoặc <strong>Chưa đạt (CĐ)</strong> — không tính điểm số. Sau khi có ĐĐGck, hệ thống tự tổng hợp kết quả <strong>Đạt / Chưa đạt</strong>.
                  </span>
                </div>
              )}
            </div>

            {/* Quick Search & Bulk Fill Bar for Qualitative Subjects */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Tìm nhanh học sinh hoặc mã HS..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              {!currentSubject.isScored ? (
                <div className="flex flex-wrap items-center gap-1.5 bg-emerald-50/80 border border-emerald-200 px-2.5 py-1.5 rounded-xl text-xs">
                  <span className="font-bold text-emerald-900">Đánh giá nhanh cả lớp:</span>
                  <select
                    value={bulkQualCol}
                    onChange={(e) => setBulkQualCol(e.target.value as any)}
                    disabled={isLockedAll}
                    className="px-2 py-1 rounded-lg bg-white border border-emerald-300 font-bold text-slate-800 outline-none"
                  >
                    <option value="tx1">TX1</option>
                    <option value="tx2">TX2</option>
                    <option value="tx3">TX3</option>
                    <option value="tx4">TX4</option>
                    <option value="tx5">TX5</option>
                    <option value="gk">ĐĐGgk</option>
                    <option value="ck">ĐĐGck</option>
                  </select>
                  <button
                    type="button"
                    disabled={isLockedAll}
                    onClick={() => handleBulkFillQualitative(bulkQualCol, 'Đ')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold cursor-pointer active:scale-95 transition-all"
                  >
                    Đạt cả lớp (Đ)
                  </button>
                  <button
                    type="button"
                    disabled={isLockedAll}
                    onClick={() => handleBulkFillQualitative(bulkQualCol, null)}
                    className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                  >
                    Xóa cột
                  </button>
                </div>
              ) : (
                <div className="text-xs text-slate-500 font-medium hidden sm:flex items-center gap-2">
                  <span>Sĩ số: <strong className="text-slate-800 font-bold">{filteredScores.length}</strong> học sinh</span>
                  <span>•</span>
                  <span className="text-blue-700 font-bold">💡 Bạn có thể bấm vào bất kỳ ô nào rồi nhấn Ctrl+V để dán cả cột điểm từ Excel!</span>
                </div>
              )}
            </div>

            {/* The Main Gradebook Data Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold text-[11px] border-b border-slate-300">
                    <th rowSpan={2} className="py-2 px-2 text-center border-r border-slate-300 w-11 bg-slate-200/80">
                      STT
                    </th>
                    <th rowSpan={2} className="py-2 px-3 border-r border-slate-300 w-28 bg-slate-200/80">
                      Mã HS
                    </th>
                    <th rowSpan={2} className="py-2 px-3 border-r border-slate-300 min-w-[190px] bg-slate-200/80">
                      Họ và tên
                    </th>
                    <th rowSpan={2} className="py-2 px-2.5 text-center border-r border-slate-300 w-24 bg-slate-200/80">
                      Ngày sinh
                    </th>

                    {/* ĐĐGtx spanning 5 sub-columns */}
                    <th colSpan={5} className="py-1.5 px-2 text-center border-r border-slate-300 bg-blue-100/70 text-blue-900 font-black">
                      {currentSubject.isScored
                        ? 'ĐĐGtx (Đánh giá thường xuyên)'
                        : 'ĐĐGtx (Đánh giá thường xuyên — Đ / CĐ)'}
                    </th>

                    {/* ĐĐGgk */}
                    <th
                      rowSpan={2}
                      className="py-2 px-2 text-center border-r border-slate-300 w-20 bg-indigo-50 text-indigo-900 font-black"
                      title={currentSubject.isScored ? 'Đánh giá giữa kỳ (Hệ số 2)' : 'Đánh giá giữa kỳ (Đạt / Chưa đạt)'}
                    >
                      ĐĐGgk
                    </th>

                    {/* ĐĐGck */}
                    <th
                      rowSpan={2}
                      className="py-2 px-2 text-center border-r border-slate-300 w-20 bg-purple-50 text-purple-900 font-black"
                      title={currentSubject.isScored ? 'Đánh giá cuối kỳ (Hệ số 3)' : 'Đánh giá cuối kỳ (Đạt / Chưa đạt)'}
                    >
                      ĐĐGck
                    </th>

                    {/* ĐTBmhk / KQ Đánh giá */}
                    <th
                      rowSpan={2}
                      className="py-2 px-2 text-center border-r border-slate-300 w-24 bg-emerald-100/70 text-emerald-950 font-black"
                      title={currentSubject.isScored ? 'Điểm trung bình môn học kỳ' : 'Kết quả đánh giá học kỳ (Đ: Đạt / CĐ: Chưa đạt)'}
                    >
                      {currentSubject.isScored ? 'ĐTBmhk' : 'ĐTBmhk (Đ/CĐ)'}
                    </th>

                    {/* Nhận xét */}
                    <th rowSpan={2} className="py-2 px-3 border-r border-slate-300 min-w-[220px] bg-slate-200/80">
                      Nhận xét
                    </th>

                    {/* Liên lạc */}
                    <th rowSpan={2} className="py-2 px-2 text-center w-14 bg-slate-200/80" title="Gửi kết quả cho Phụ Huynh">
                      Liên lạc
                    </th>
                  </tr>

                  {/* Sub-header row for TX1 to TX5 */}
                  <tr className="bg-slate-100 text-slate-700 font-bold text-[11px] border-b border-slate-300">
                    <th className="py-1.5 px-1.5 text-center border-r border-slate-300 w-16 bg-blue-50/70">TX1</th>
                    <th className="py-1.5 px-1.5 text-center border-r border-slate-300 w-16 bg-blue-50/70">TX2</th>
                    <th className="py-1.5 px-1.5 text-center border-r border-slate-300 w-16 bg-blue-50/70">TX3</th>
                    <th className="py-1.5 px-1.5 text-center border-r border-slate-300 w-16 bg-blue-50/70">TX4</th>
                    <th className="py-1.5 px-1.5 text-center border-r border-slate-300 w-16 bg-blue-50/70">TX5</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {filteredScores.map((row, idx) => {
                    const st = students.find((s) => s.id === row.studentId || s.studentCode === row.studentCode);
                    const isLocked = isLockedAll || row.isLocked;
                    const previewAvg = currentSubject.isScored ? GradebookService.calculatePreviewTBM(row) : null;
                    const qualFinal = !currentSubject.isScored
                      ? GradebookService.parseQualitativeGrade(row.avgScore)
                      : null;
                    const qualPreview = !currentSubject.isScored
                      ? GradebookService.calculatePreviewRemarkResultHK(row)
                      : null;

                    const evalCols: Array<{
                      key: 'tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck';
                      tdBg: string;
                      inputText: string;
                      dotColor: string;
                    }> = [
                      { key: 'tx1', tdBg: '', inputText: 'font-bold text-slate-800', dotColor: 'border-emerald-500' },
                      { key: 'tx2', tdBg: 'bg-blue-50/20', inputText: 'font-bold text-slate-800', dotColor: 'border-emerald-500' },
                      { key: 'tx3', tdBg: '', inputText: 'font-bold text-slate-800', dotColor: 'border-emerald-500' },
                      { key: 'tx4', tdBg: '', inputText: 'font-bold text-slate-800', dotColor: 'border-emerald-500' },
                      { key: 'tx5', tdBg: '', inputText: 'font-bold text-slate-800', dotColor: 'border-emerald-500' },
                      { key: 'gk', tdBg: 'bg-indigo-50/20', inputText: 'font-black text-indigo-900', dotColor: 'border-indigo-500' },
                      { key: 'ck', tdBg: 'bg-purple-50/20', inputText: 'font-black text-purple-900', dotColor: 'border-purple-500' },
                    ];

                    return (
                      <tr
                        key={row.studentId}
                        className="hover:bg-blue-50/40 transition-colors group"
                      >
                        {/* STT */}
                        <td className="py-1.5 px-2 text-center border-r border-slate-200 font-bold text-slate-500 bg-slate-50/40">
                          {idx + 1}
                        </td>

                        {/* Mã HS */}
                        <td className="py-1.5 px-3 border-r border-slate-200 font-mono text-slate-700 font-semibold whitespace-nowrap">
                          {row.studentCode}
                        </td>

                        {/* Họ và tên */}
                        <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap">
                          {row.fullName}
                        </td>

                        {/* Ngày sinh */}
                        <td className="py-1.5 px-2.5 text-center border-r border-slate-200 font-medium text-slate-600 whitespace-nowrap">
                          {GradebookService.formatDateVN(row.dob)}
                        </td>

                        {/* TX1..TX5, ĐĐGgk, ĐĐGck */}
                        {evalCols.map(({ key, tdBg, inputText, dotColor }) => {
                          const cellVal = row[key];
                          if (!currentSubject.isScored) {
                            const qVal = GradebookService.parseQualitativeGrade(cellVal);
                            return (
                              <td key={key} className={`p-0 border-r border-slate-200 relative ${tdBg}`}>
                                <select
                                  disabled={isLocked}
                                  value={qVal ?? ''}
                                  onChange={(e) => handleScoreChange(row.studentId, key, e.target.value)}
                                  className={`w-full h-8 px-1 text-center text-xs font-extrabold bg-transparent outline-none cursor-pointer focus:bg-amber-50 disabled:bg-slate-100 disabled:text-slate-400 ${
                                    qVal === 'Đ'
                                      ? 'text-emerald-700'
                                      : qVal === 'CĐ'
                                      ? 'text-rose-700'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  <option value="">-</option>
                                  <option value="Đ">Đạt</option>
                                  <option value="CĐ">CĐ</option>
                                </select>
                                {qVal && (
                                  <span
                                    className={`absolute top-0.5 right-0.5 w-1.5 h-1.5 border-t-2 border-r-2 pointer-events-none ${
                                      qVal === 'CĐ' ? 'border-rose-500' : dotColor
                                    }`}
                                  />
                                )}
                              </td>
                            );
                          }

                          return (
                            <td key={key} className={`p-0 border-r border-slate-200 relative ${tdBg}`}>
                              <input
                                ref={(el) => {
                                  inputRefs.current[`${row.studentId}_${key}`] = el;
                                }}
                                type="text"
                                disabled={isLocked}
                                value={cellVal !== null && cellVal !== undefined ? cellVal : ''}
                                onChange={(e) => handleScoreChange(row.studentId, key, e.target.value)}
                                onKeyDown={(e) => handleKeyDown(e, idx, key)}
                                onPaste={(e) => handlePasteCell(e, idx, key)}
                                placeholder=""
                                className={`w-full h-8 px-1 text-center ${inputText} bg-transparent outline-none focus:bg-amber-50 focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-400`}
                              />
                              {cellVal !== null && cellVal !== undefined && (
                                <span className={`absolute top-0.5 right-0.5 w-1.5 h-1.5 border-t-2 border-r-2 ${dotColor} pointer-events-none`} />
                              )}
                            </td>
                          );
                        })}

                        {/* ĐTBmhk / KQ Đánh giá */}
                        <td className="py-1.5 px-2 text-center border-r border-slate-200 font-black text-emerald-900 bg-emerald-50/40 whitespace-nowrap">
                          {!currentSubject.isScored ? (
                            qualFinal === 'Đ' ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                                Đạt
                              </span>
                            ) : qualFinal === 'CĐ' ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold">
                                Chưa đạt
                              </span>
                            ) : previewAvgMode && qualPreview ? (
                              <span
                                className={`text-[11px] font-bold ${
                                  qualPreview === 'Đ' ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                                title="Kết quả tạm tính (Chưa có ĐĐGck)"
                              >
                                {qualPreview === 'Đ' ? 'Đạt*' : 'Chưa đạt*'}
                              </span>
                            ) : (
                              <span className="text-slate-300 font-normal">-</span>
                            )
                          ) : row.avgScore !== null && row.avgScore !== undefined ? (
                            <span className="text-sm font-black text-emerald-800">{row.avgScore}</span>
                          ) : previewAvgMode && previewAvg !== null ? (
                            <span className="text-xs text-purple-700 font-bold" title="Điểm trung bình tạm tính (Chưa có điểm CK)">
                              {previewAvg}*
                            </span>
                          ) : (
                            <span className="text-slate-300 font-normal">-</span>
                          )}
                        </td>

                        {/* Nhận xét with onPaste */}
                        <td className="p-0 border-r border-slate-200 relative">
                          <input
                            type="text"
                            disabled={isLocked}
                            value={row.comment || ''}
                            onChange={(e) => handleScoreChange(row.studentId, 'comment', e.target.value)}
                            onPaste={(e) => handlePasteCell(e, idx, 'comment')}
                            placeholder="Nhập hoặc dán nhận xét..."
                            className="w-full h-8 px-2.5 text-xs text-slate-800 bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100"
                          />
                        </td>

                        {/* Liên lạc */}
                        <td className="py-1.5 px-2 text-center">
                          <button
                            onClick={() => {
                              if (!st) return;
                              setContactStudent({ student: st, score: row });
                              setContactMessage(
                                currentSubject.isScored
                                  ? `Kính gửi Phụ huynh em ${row.fullName}, GVCN ${classInfo.homeroomTeacher || 'Võ Văn Triết'} xin gửi thông báo kết quả học tập môn ${currentSubject.name} (Học kỳ ${selectedSemester}): Điểm TX: ${row.tx2 ?? row.tx1 ?? 'Đang cập nhật'}. Nhận xét: "${row.comment || 'Chăm chỉ, hoàn thành bài tập đầy đủ'}".`
                                  : `Kính gửi Phụ huynh em ${row.fullName}, GVCN ${classInfo.homeroomTeacher || 'Võ Văn Triết'} xin gửi kết quả đánh giá môn ${currentSubject.name} (Học kỳ ${selectedSemester}): ĐĐGgk: ${GradebookService.formatQualitativeLabel(row.gk) || 'Chưa có'} • ĐĐGck: ${GradebookService.formatQualitativeLabel(row.ck) || 'Chưa có'} • Kết quả: ${GradebookService.formatQualitativeLabel(row.avgScore) || GradebookService.formatQualitativeLabel(qualPreview) || 'Đang cập nhật'}. Nhận xét: "${row.comment || 'Hoàn thành yêu cầu môn học'}".`
                              );
                            }}
                            className={`p-1 rounded-md transition-all cursor-pointer ${
                              row.isNotifiedParent
                                ? 'text-emerald-700 bg-emerald-100 hover:bg-emerald-200'
                                : 'text-slate-500 hover:text-blue-700 hover:bg-blue-50'
                            }`}
                            title={row.isNotifiedParent ? 'Đã gửi thông báo cho PH' : 'Gửi tin nhắn kết quả cho Phụ Huynh'}
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Status Bar for Semester */}
            <div className="p-3 rounded-xl bg-slate-100/90 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-700">Thống kê môn học:</span>
                <span>
                  Sĩ số: <strong className="text-slate-900">{stats.total}</strong> học sinh
                </span>
                <span>•</span>
                <span>
                  {currentSubject.isScored ? 'Đã có điểm:' : 'Đã đánh giá:'}{' '}
                  <strong className="text-blue-700">{stats.entered}</strong> / {stats.total}
                </span>
                {currentSubject.isScored && stats.overallAvg !== null && (
                  <>
                    <span>•</span>
                    <span>
                      Điểm TB Môn Cả Lớp: <strong className="text-emerald-800 text-sm">{stats.overallAvg}</strong>
                    </span>
                  </>
                )}
              </div>

              {currentSubject.isScored ? (
                <div className="flex items-center gap-3 font-semibold text-[11px]">
                  <span className="text-emerald-700">Giỏi (≥8.0): {stats.goodCount}</span>
                  <span className="text-blue-700">Khá (6.5-7.9): {stats.fairCount}</span>
                  <span className="text-amber-700">Đạt (5.0-6.4): {stats.passCount}</span>
                  <span className="text-rose-700">Chưa đạt (&lt;5.0): {stats.failCount}</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 font-semibold text-[11px]">
                  <span className="text-emerald-700">
                    Đạt (Đ): <strong>{stats.qualPassCount}</strong> (
                    {stats.total > 0 ? Math.round((stats.qualPassCount / stats.total) * 1000) / 10 : 0}%)
                  </span>
                  <span className="text-rose-700">
                    Chưa đạt (CĐ): <strong>{stats.qualFailCount}</strong> (
                    {stats.total > 0 ? Math.round((stats.qualFailCount / stats.total) * 1000) / 10 : 0}%)
                  </span>
                  <span className="text-slate-500">Chưa ĐG: {stats.qualPendingCount}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL: GỬI THÔNG BÁO ĐIỂM SỐ CHO PHỤ HUYNH                              */}
      {/* ========================================================================= */}
      {contactStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-blue-600" />
                <span>Gửi Điểm Môn {currentSubject.name} Cho Phụ Huynh</span>
              </h3>
              <button
                onClick={() => setContactStudent(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm">{contactStudent.student.fullName}</span>
                <span className="font-mono text-slate-600 font-semibold">{contactStudent.student.studentCode}</span>
              </div>
              <p className="text-slate-600">
                Lớp: <strong>{classInfo.name}</strong> • Điểm TX: <strong>{contactStudent.score.tx2 ?? contactStudent.score.tx1 ?? 'Chưa có'}</strong> • Điểm GK: <strong>{contactStudent.score.gk ?? 'Chưa thi'}</strong> • Điểm CK: <strong>{contactStudent.score.ck ?? 'Chưa thi'}</strong>
              </p>
              <div className="pt-1 flex flex-wrap gap-2 text-[11px] text-slate-700">
                <span>Cha: {contactStudent.student.fatherName || 'Bố'} ({contactStudent.student.fatherPhone || 'Chưa có SĐT'})</span>
                <span>• Mẹ: {contactStudent.student.motherName || 'Mẹ'} ({contactStudent.student.motherPhone || 'Chưa có SĐT'})</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase">
                Nội dung tin nhắn gửi Phụ Huynh (Sổ Liên Lạc Điện Tử):
              </label>
              <textarea
                rows={4}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-medium focus:bg-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {contactSuccess ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Đã gửi thành công tin nhắn điểm số tới Phụ huynh!</span>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContactStudent(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleSendContactMessage}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-md shadow-blue-600/20 flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Xác Nhận Gửi Phụ Huynh</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* ========================================================================= */}
      {/* MODAL: DÁN NHANH CỘT ĐIỂM TỪ EXCEL / GOOGLE SHEETS                        */}
      {/* ========================================================================= */}
      {isPasteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <ClipboardCopy className="w-5 h-5 text-purple-600" />
                <span>📋 Dán Cột Điểm Nhanh Từ Excel / Google Sheets</span>
              </h3>
              <button
                onClick={() => {
                  setIsPasteModalOpen(false);
                  setPasteRawText('');
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Bạn có thể sao chép một cột điểm (hoặc nhiều cột) từ Excel / Google Sheets và dán vào bên dưới.
              Hệ thống sẽ tự động điền lần lượt xuống danh sách học sinh Lớp <strong>{classInfo.name}</strong>.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Cột đích cần dán điểm:
                </label>
                <select
                  value={pasteTargetCol}
                  onChange={(e) => setPasteTargetCol(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-800 outline-none focus:bg-white focus:border-purple-500"
                >
                  <option value="tx1">Cột TX1 (Đánh giá thường xuyên 1)</option>
                  <option value="tx2">Cột TX2 (Đánh giá thường xuyên 2)</option>
                  <option value="tx3">Cột TX3 (Đánh giá thường xuyên 3)</option>
                  <option value="tx4">Cột TX4 (Đánh giá thường xuyên 4)</option>
                  <option value="tx5">Cột TX5 (Đánh giá thường xuyên 5)</option>
                  <option value="gk">
                    {currentSubject.isScored ? 'Cột ĐĐGgk (Điểm giữa kỳ - Hệ số 2)' : 'Cột ĐĐGgk (Giữa kỳ — Đ / CĐ)'}
                  </option>
                  <option value="ck">
                    {currentSubject.isScored ? 'Cột ĐĐGck (Điểm cuối kỳ - Hệ số 3)' : 'Cột ĐĐGck (Cuối kỳ — Đ / CĐ)'}
                  </option>
                  <option value="all">
                    {currentSubject.isScored
                      ? 'Tất cả cột điểm (TX1 → TX5, GK, CK theo hàng)'
                      : 'Tất cả cột đánh giá (TX1 → TX5, GK, CK theo hàng)'}
                  </option>
                  <option value="comment">Cột Nhận xét</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Bắt đầu dán từ học sinh:
                </label>
                <select
                  value={pasteStartStudentIndex}
                  onChange={(e) => setPasteStartStudentIndex(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-800 outline-none focus:bg-white focus:border-purple-500"
                >
                  {scores.map((sc, sIdx) => (
                    <option key={sc.studentId} value={sIdx}>
                      {sIdx + 1}. {sc.fullName} ({sc.studentCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-slate-700 uppercase">
                  Dán dữ liệu từ clipboard (Ctrl + V):
                </label>
                {pasteRawText.trim() && (
                  <span className="text-purple-700 font-bold text-[11px] bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                    Đã nhận diện: {GradebookService.parseClipboardScores(pasteRawText).matrix.length} dòng
                  </span>
                )}
              </div>
              <textarea
                rows={6}
                value={pasteRawText}
                onChange={(e) => setPasteRawText(e.target.value)}
                placeholder={
                  currentSubject.isScored
                    ? 'Sao chép cột điểm từ Excel / Google Sheets rồi bấm Ctrl+V vào đây... (Ví dụ: 7.5 hoặc 8,0 trên mỗi dòng)'
                    : 'Sao chép cột đánh giá từ Excel / Google Sheets rồi bấm Ctrl+V vào đây... (Ví dụ: Đ, Đạt, CĐ hoặc Chưa đạt trên mỗi dòng)'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono font-medium focus:bg-white focus:outline-none focus:border-purple-500"
              />
              <p className="text-[11px] text-slate-500">
                {currentSubject.isScored ? (
                  <>
                    * Hỗ trợ tự động chuyển đổi cả dấu phẩy (<code>,</code>) và dấu chấm (<code>.</code>) thập phân.
                  </>
                ) : (
                  <>
                    * Tự động nhận diện <code>Đ</code>, <code>Đạt</code>, <code>CĐ</code>, <code>Chưa đạt</code> cho môn đánh giá bằng nhận xét.
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setIsPasteModalOpen(false);
                  setPasteRawText('');
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleApplyPasteModal}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs shadow-md shadow-purple-600/20 flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>Áp Dụng Vào Bảng Điểm</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: TẢI LÊN FILE ĐIỂM EXCEL (.XLSX, .XLS, .CSV)                         */}
      {/* ========================================================================= */}
      <ExcelGradebookImportModal
        isOpen={isExcelImportOpen}
        onClose={() => setIsExcelImportOpen(false)}
        activeTabMode={activeTabMode}
        classInfo={classInfo}
        selectedClassId={selectedClassId}
        selectedSemester={selectedSemester}
        currentSubject={currentSubject}
        students={students}
        currentScores={scores}
        onSubjectScoresImported={(updatedScores, summaryMessage) => {
          setScores(updatedScores);
          showNotification(summaryMessage, 'success');
        }}
        onMultiSubjectSummaryImported={(summaryMessage) => {
          const reloaded = GradebookService.getSubjectScores(
            selectedClassId,
            selectedSemester,
            selectedSubjectId,
            students,
            classInfo
          );
          setScores(reloaded);
          showNotification(summaryMessage, 'success');
        }}
      />

      {/* ========================================================================= */}
      {/* MODAL: DÁN ẢNH PHIẾU ĐIỂM / SỔ ĐIỂM VNEDU (AI VISION)                      */}
      {/* ========================================================================= */}
      <ImageGradebookImportModal
        isOpen={isImageImportOpen}
        onClose={() => setIsImageImportOpen(false)}
        activeTabMode={activeTabMode}
        classInfo={classInfo}
        selectedClassId={selectedClassId}
        selectedSemester={selectedSemester}
        currentSubject={currentSubject}
        students={students}
        currentScores={scores}
        onSubjectScoresImported={(updatedScores, summaryMessage) => {
          setScores(updatedScores);
          showNotification(summaryMessage, 'success');
        }}
        onMultiSubjectSummaryImported={(summaryMessage) => {
          const reloaded = GradebookService.getSubjectScores(
            selectedClassId,
            selectedSemester,
            selectedSubjectId,
            students,
            classInfo
          );
          setScores(reloaded);
          showNotification(summaryMessage, 'success');
        }}
      />
    </div>
  );
};
