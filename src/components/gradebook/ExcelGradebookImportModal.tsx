import React, { useState, useMemo, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ClassInfo, Student, SubjectItem, SubjectScore } from '../../types';
import { GRADEBOOK_SUBJECTS, GradebookService } from '../../services/gradebookService';
import {
  analyzeWorksheet,
  applyMatchedRowsToSubjectScores,
  applyMultiSubjectSummaryImport,
  DetectedSheetInfo,
  downloadGradebookTemplateExcel,
  ExcelImportMode,
  matchExcelRowsToStudents,
  SubjectColKey,
} from '../../utils/excelGradebookImporter';

interface ExcelGradebookImportModalProps {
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

export const ExcelGradebookImportModal: React.FC<ExcelGradebookImportModalProps> = ({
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
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const defaultMode: ExcelImportMode =
    activeTabMode === 'summary'
      ? 'multi_subject_summary'
      : selectedSemester === 'year'
      ? 'subject_year'
      : 'subject_semester';

  const [importMode, setImportMode] = useState<ExcelImportMode>(defaultMode);
  const [sheetInfo, setSheetInfo] = useState<DetectedSheetInfo | null>(null);
  const [overwriteEmptyCells, setOverwriteEmptyCells] = useState(false);
  const [showMappingEditor, setShowMappingEditor] = useState(false);

  // Reset modal defaults when opened
  useEffect(() => {
    if (isOpen) {
      setImportMode(defaultMode);
      setParseError(null);
      setShowMappingEditor(false);
    }
  }, [isOpen, defaultMode]);

  const handleLoadWorkbookFile = async (file: File) => {
    setParseError(null);
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls') && !lowerName.endsWith('.csv')) {
      setParseError('Vui lòng chọn file bảng tính Excel (.xlsx, .xls) hoặc .csv.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
      if (!wb.SheetNames || wb.SheetNames.length === 0) {
        setParseError('File Excel không có trang tính (sheet) nào.');
        return;
      }

      const firstSheet = wb.SheetNames[0];
      const detected = analyzeWorksheet(wb, firstSheet, defaultMode, selectedSemester);

      setWorkbook(wb);
      setSheetNames(wb.SheetNames);
      setSelectedSheet(firstSheet);
      setFileName(file.name);
      setSheetInfo(detected);
      setImportMode(detected.detectedMode);
    } catch (err) {
      console.error('Excel read error:', err);
      setParseError('Không thể đọc file Excel này. Vui lòng kiểm tra lại định dạng file (.xlsx, .xls, .csv).');
    }
  };

  const handleSheetChange = (nextSheetName: string) => {
    if (!workbook) return;
    setSelectedSheet(nextSheetName);
    const detected = analyzeWorksheet(workbook, nextSheetName, defaultMode, selectedSemester);
    setSheetInfo(detected);
    setImportMode(detected.detectedMode);
  };

  const handleResetFile = () => {
    setWorkbook(null);
    setSheetNames([]);
    setSelectedSheet('');
    setFileName('');
    setSheetInfo(null);
    setParseError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const updateIdentityCol = (
    field: 'studentCodeCol' | 'fullNameCol' | 'dobCol',
    colIdx: number | null
  ) => {
    setSheetInfo((prev) => (prev ? { ...prev, [field]: colIdx } : null));
  };

  const updateSubjectCol = (key: SubjectColKey, colIdx: number | null) => {
    setSheetInfo((prev) =>
      prev
        ? {
            ...prev,
            subjectFieldCols: {
              ...prev.subjectFieldCols,
              [key]: colIdx,
            },
          }
        : null
    );
  };

  const updateMultiSubjectCol = (subjectId: string, colIdx: number | null) => {
    setSheetInfo((prev) =>
      prev
        ? {
            ...prev,
            multiSubjectCols: {
              ...prev.multiSubjectCols,
              [subjectId]: colIdx,
            },
          }
        : null
    );
  };

  const parsedMatches = useMemo(() => {
    if (!sheetInfo) return [];
    return matchExcelRowsToStudents(sheetInfo, students, importMode, currentSubject.isScored);
  }, [sheetInfo, students, importMode, currentSubject.isScored]);

  const matchedRows = useMemo(
    () => parsedMatches.filter((m) => m.matchedStudent !== null),
    [parsedMatches]
  );

  const matchedWithDataRows = useMemo(
    () => matchedRows.filter((m) => m.hasAnyValue || overwriteEmptyCells),
    [matchedRows, overwriteEmptyCells]
  );

  const unmatchedRows = useMemo(
    () => parsedMatches.filter((m) => m.matchedStudent === null),
    [parsedMatches]
  );

  const detectedMultiSubjects = useMemo(() => {
    if (!sheetInfo) return [];
    return GRADEBOOK_SUBJECTS.filter((s) => sheetInfo.multiSubjectCols[s.id] != null);
  }, [sheetInfo]);

  const handleConfirmImport = () => {
    if (!sheetInfo || matchedWithDataRows.length === 0) return;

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
        `Đã tự động cập nhật ${updatedCellsCount} điểm TB thuộc ${updatedSubjectsCount} môn học (${semLabel}) từ file "${fileName}" và đồng bộ dữ liệu!`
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
      `Đã cập nhật ${updatedCellsCount} ô điểm/nhận xét cho ${updatedStudentsCount} học sinh môn ${currentSubject.name} từ file "${fileName}"!`
    );
    onClose();
  };

  if (!isOpen) return null;

  const semLabel = selectedSemester === 'year' ? 'Cả Năm' : `Học kỳ ${selectedSemester}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-emerald-100" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-wide">
                Nhập Điểm Tự Động Từ File Excel (.xlsx, .xls, .csv)
              </h3>
              <p className="text-[11px] text-emerald-100 font-medium">
                Lớp {classInfo.name} • {semLabel} • Hỗ trợ file SMAS, vnEdu hoặc file tự lập
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/15 text-emerald-100 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {/* Template download + upload dropzone when no file loaded */}
          {!workbook ? (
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
                  if (dropped) handleLoadWorkbookFile(dropped);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-50/90 scale-[0.99]'
                    : 'border-slate-300 bg-slate-50/70 hover:border-emerald-400 hover:bg-emerald-50/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLoadWorkbookFile(f);
                  }}
                />
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-black text-slate-800">
                  Kéo thả file điểm Excel vào đây hoặc bấm để chọn tệp
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Hỗ trợ <code>.xlsx</code>, <code>.xls</code>, <code>.csv</code> • Tự nhận diện Mã HS, Họ tên (hoặc Họ đệm + Tên), điểm TX1–TX5, GK, CK, ĐTB và bảng nhiều môn
                </p>
              </div>

              {parseError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Quick Template Download Strip */}
              <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-blue-950">Chưa có sẵn file Excel đúng cấu trúc?</p>
                  <p className="text-[11px] text-blue-800">
                    Tải file Excel mẫu đã điền sẵn danh sách {students.length} học sinh lớp {classInfo.name}, nhập điểm rồi tải ngược lên hệ thống.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadGradebookTemplateExcel(
                        selectedSemester === 'year' ? 'subject_year' : 'subject_semester',
                        classInfo,
                        students,
                        currentSubject,
                        selectedSemester
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-blue-100 text-blue-800 border border-blue-300 font-bold cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Mẫu môn {currentSubject.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadGradebookTemplateExcel(
                        'multi_subject_summary',
                        classInfo,
                        students,
                        currentSubject,
                        selectedSemester
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Mẫu ĐTB 15 môn</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* File Info & Controls Bar */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 truncate max-w-[260px] sm:max-w-sm">
                      {fileName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Đọc được {parsedMatches.length} dòng • Khớp{' '}
                      <strong className="text-emerald-700">{matchedRows.length}</strong> HS
                      {unmatchedRows.length > 0 && (
                        <>
                          {' '}
                          • Chưa khớp{' '}
                          <strong className="text-amber-700">{unmatchedRows.length}</strong> dòng
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sheetNames.length > 1 && (
                    <select
                      value={selectedSheet}
                      onChange={(e) => handleSheetChange(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-800 outline-none"
                    >
                      {sheetNames.map((name) => (
                        <option key={name} value={name}>
                          Sheet: {name}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value as ExcelImportMode)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-400 font-bold text-emerald-900 outline-none"
                  >
                    <option value="subject_semester">
                      Cập nhật môn {currentSubject.name} (TX, GK, CK, ĐTB)
                    </option>
                    <option value="subject_year">
                      Cập nhật môn {currentSubject.name} Cả năm (HK1, HK2, CN)
                    </option>
                    <option value="multi_subject_summary">
                      Cập nhật Bảng ĐTB nhiều môn ({semLabel})
                    </option>
                  </select>

                  <button
                    type="button"
                    onClick={handleResetFile}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Chọn file khác</span>
                  </button>
                </div>
              </div>

              {/* Column Mapping Inspector Toggle + Overwrite Option */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  onClick={() => setShowMappingEditor((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" />
                  <span>Kiểm tra / Chỉnh cột ánh xạ trong Excel</span>
                  {showMappingEditor ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {importMode !== 'multi_subject_summary' && (
                  <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700 font-medium bg-amber-50/70 px-3 py-1.5 rounded-xl border border-amber-200">
                    <input
                      type="checkbox"
                      checked={overwriteEmptyCells}
                      onChange={(e) => setOverwriteEmptyCells(e.target.checked)}
                      className="w-3.5 h-3.5 accent-amber-600 rounded"
                    />
                    <span>Xóa điểm cũ nếu ô tương ứng trong Excel để trống</span>
                  </label>
                )}
              </div>

              {/* Expandable Column Mapping Editor */}
              {showMappingEditor && sheetInfo && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="font-bold text-slate-800">
                    Ghép cột dữ liệu trong Excel (hệ thống đã tự nhận diện từ dòng tiêu đề #{sheetInfo.headerRowIndex + 1}):
                  </p>

                  {/* Student Identifier Columns */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Cột Mã HS:
                      </label>
                      <select
                        value={sheetInfo.studentCodeCol ?? ''}
                        onChange={(e) =>
                          updateIdentityCol(
                            'studentCodeCol',
                            e.target.value === '' ? null : Number(e.target.value)
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-semibold"
                      >
                        <option value="">-- Không dùng --</option>
                        {sheetInfo.columns.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Cột Họ và tên:
                      </label>
                      <select
                        value={sheetInfo.fullNameCol ?? ''}
                        onChange={(e) =>
                          updateIdentityCol(
                            'fullNameCol',
                            e.target.value === '' ? null : Number(e.target.value)
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-semibold"
                      >
                        <option value="">-- Không dùng (hoặc tách Họ + Tên) --</option>
                        {sheetInfo.columns.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Cột Ngày sinh (phân biệt trùng tên):
                      </label>
                      <select
                        value={sheetInfo.dobCol ?? ''}
                        onChange={(e) =>
                          updateIdentityCol(
                            'dobCol',
                            e.target.value === '' ? null : Number(e.target.value)
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-semibold"
                      >
                        <option value="">-- Không dùng --</option>
                        {sheetInfo.columns.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Score Columns Mapping */}
                  {importMode === 'multi_subject_summary' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {GRADEBOOK_SUBJECTS.map((subj) => (
                        <div key={subj.id}>
                          <label className="block text-[11px] font-bold text-slate-600 mb-0.5 truncate">
                            {subj.name}:
                          </label>
                          <select
                            value={sheetInfo.multiSubjectCols[subj.id] ?? ''}
                            onChange={(e) =>
                              updateMultiSubjectCol(
                                subj.id,
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                            className="w-full px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold"
                          >
                            <option value="">-- Bỏ qua --</option>
                            {sheetInfo.columns.map((c) => (
                              <option key={c.index} value={c.index}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  ) : importMode === 'subject_year' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          ['avgHK1', currentSubject.isScored ? 'ĐTB HK1' : 'KQ HK1 (Đ/CĐ)'],
                          ['avgHK2', currentSubject.isScored ? 'ĐTB HK2' : 'KQ HK2 (Đ/CĐ)'],
                          ['avgYear', currentSubject.isScored ? 'ĐTB Cả năm' : 'KQ Cả năm'],
                          ['comment', 'Nhận xét'],
                        ] as [SubjectColKey, string][]
                      ).map(([k, lbl]) => (
                        <div key={k}>
                          <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                            {lbl}:
                          </label>
                          <select
                            value={sheetInfo.subjectFieldCols[k] ?? ''}
                            onChange={(e) =>
                              updateSubjectCol(
                                k,
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                            className="w-full px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold"
                          >
                            <option value="">-- Bỏ qua --</option>
                            {sheetInfo.columns.map((c) => (
                              <option key={c.index} value={c.index}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {(
                        [
                          ['tx1', 'TX1'],
                          ['tx2', 'TX2'],
                          ['tx3', 'TX3'],
                          ['tx4', 'TX4'],
                          ['tx5', 'TX5'],
                          ['gk', 'ĐĐGgk'],
                          ['ck', 'ĐĐGck'],
                          ['avgScore', currentSubject.isScored ? 'ĐTBmhk' : 'KQ Đánh giá'],
                          ['comment', 'Nhận xét'],
                        ] as [SubjectColKey, string][]
                      ).map(([k, lbl]) => (
                        <div key={k}>
                          <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                            {lbl}:
                          </label>
                          <select
                            value={sheetInfo.subjectFieldCols[k] ?? ''}
                            onChange={(e) =>
                              updateSubjectCol(
                                k,
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                            className="w-full px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold"
                          >
                            <option value="">-- Bỏ qua --</option>
                            {sheetInfo.columns.map((c) => (
                              <option key={c.index} value={c.index}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Preview Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200 max-h-[340px]">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <tr>
                      <th className="py-2 px-2.5 border-r border-slate-200 text-center w-12">Dòng</th>
                      <th className="py-2 px-2.5 border-r border-slate-200">Học sinh trong file</th>
                      <th className="py-2 px-2.5 border-r border-slate-200">Khớp với lớp {classInfo.name}</th>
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
                          <th className="py-2 px-1.5 border-r border-slate-200 text-center">GK</th>
                          <th className="py-2 px-1.5 border-r border-slate-200 text-center">CK</th>
                          <th className="py-2 px-1.5 border-r border-slate-200 text-center">
                            {currentSubject.isScored ? 'ĐTB' : 'KQ'}
                          </th>
                          <th className="py-2 px-2">Nhận xét</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {parsedMatches.length === 0 ? (
                      <tr>
                        <td colSpan={14} className="py-8 text-center text-slate-500">
                          Không tìm thấy dòng dữ liệu học sinh nào trong sheet "{selectedSheet}".
                        </td>
                      </tr>
                    ) : (
                      parsedMatches.map((m) => {
                        const isMatched = Boolean(m.matchedStudent);
                        return (
                          <tr
                            key={`${m.rowNumber}_${m.rawStudentCode}_${m.rawFullName}`}
                            className={isMatched ? 'bg-white hover:bg-emerald-50/40' : 'bg-amber-50/60'}
                          >
                            <td className="py-1.5 px-2 text-center border-r border-slate-200 font-mono text-slate-500">
                              {m.rowNumber}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200">
                              <div className="font-semibold text-slate-800">
                                {m.rawFullName || '(Không có tên)'}
                              </div>
                              {m.rawStudentCode && (
                                <div className="text-[10px] font-mono text-slate-500">
                                  {m.rawStudentCode}
                                </div>
                              )}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200">
                              {m.matchedStudent ? (
                                <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  <span>{m.matchedStudent.fullName}</span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1 text-amber-800 font-bold">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>Không khớp HS trong lớp</span>
                                </div>
                              )}
                            </td>

                            {importMode === 'multi_subject_summary' ? (
                              detectedMultiSubjects.slice(0, 8).map((s) => (
                                <td
                                  key={s.id}
                                  className="py-1.5 px-2 border-r border-slate-200 text-center font-bold text-slate-800"
                                >
                                  {m.parsedMultiSubjects[s.id] ?? '-'}
                                </td>
                              ))
                            ) : importMode === 'subject_year' ? (
                              <>
                                {(['avgHK1', 'avgHK2', 'avgYear'] as const).map((col) => {
                                  const v = m.parsedValues[col];
                                  const isQ = v === 'Đ' || v === 'CĐ';
                                  return (
                                    <td
                                      key={col}
                                      className={`py-1.5 px-2 border-r border-slate-200 text-center font-bold ${
                                        v === 'Đ'
                                          ? 'text-emerald-700'
                                          : v === 'CĐ'
                                          ? 'text-rose-700'
                                          : col === 'avgYear'
                                          ? 'font-black text-emerald-700'
                                          : 'text-slate-800'
                                      }`}
                                    >
                                      {isQ ? (v === 'Đ' ? 'Đạt' : 'CĐ') : v ?? '-'}
                                    </td>
                                  );
                                })}
                                <td className="py-1.5 px-2 text-slate-600 truncate max-w-[160px]">
                                  {m.parsedValues.comment ?? ''}
                                </td>
                              </>
                            ) : (
                              <>
                                {(['tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'gk', 'ck', 'avgScore'] as SubjectColKey[]).map(
                                  (col) => {
                                    const v = m.parsedValues[col];
                                    const isQ = v === 'Đ' || v === 'CĐ';
                                    return (
                                      <td
                                        key={col}
                                        className={`py-1.5 px-1.5 border-r border-slate-200 text-center font-bold ${
                                          v === 'Đ'
                                            ? 'text-emerald-700'
                                            : v === 'CĐ'
                                            ? 'text-rose-700'
                                            : 'text-slate-800'
                                        }`}
                                      >
                                        {isQ ? (v === 'Đ' ? 'Đạt' : 'CĐ') : v ?? '-'}
                                      </td>
                                    );
                                  }
                                )}
                                <td className="py-1.5 px-2 text-slate-600 truncate max-w-[150px]">
                                  {m.parsedValues.comment ?? ''}
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {importMode === 'multi_subject_summary' && detectedMultiSubjects.length > 8 && (
                <p className="text-[11px] text-slate-500">
                  * Xem trước 8 cột môn đầu tiên; khi lưu sẽ cập nhật đủ cả{' '}
                  <strong>{detectedMultiSubjects.length}</strong> môn nhận diện được ({detectedMultiSubjects.map((s) => s.name).join(', ')}).
                </p>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            {workbook
              ? `Sẵn sàng cập nhật ${matchedWithDataRows.length} học sinh hợp lệ`
              : 'Chọn tệp Excel để xem trước dữ liệu trước khi lưu'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Đóng
            </button>

            {workbook && (
              <button
                type="button"
                disabled={matchedWithDataRows.length === 0}
                onClick={handleConfirmImport}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold text-xs shadow-md shadow-emerald-600/20 flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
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
