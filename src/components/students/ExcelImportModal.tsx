import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Student } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  X,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Download,
  KeyRound,
  Users,
  Sparkles,
  ShieldCheck,
  Check,
  RefreshCw,
  Layers,
} from 'lucide-react';

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport?: (
    newStudents: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>[],
    passwordOption?: {
      type: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
      customPassword?: string;
    },
    mode?: 'replace' | 'append'
  ) => void;
}

interface ParsedRow {
  studentCode: string;
  fullName: string;
  dob: string;
  gender: 'Nam' | 'Nữ';
  group: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4';
  phoneNumber: string;
  fatherName: string;
  fatherPhone: string;
  motherName: string;
  motherPhone: string;
  isValid: boolean;
  error?: string;
}

function parseExcelDate(val: any): string {
  if (!val) return '2008-01-01';
  if (val instanceof Date) {
    if (!isNaN(val.getTime())) {
      const y = val.getFullYear();
      const m = String(val.getMonth() + 1).padStart(2, '0');
      const d = String(val.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  if (typeof val === 'number') {
    const dateObj = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(dateObj.getTime())) {
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const d = String(dateObj.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const str = String(val).trim();
  const match = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (match) {
    return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  }
  const matchIso = str.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/);
  if (matchIso) {
    return `${matchIso[1]}-${matchIso[2].padStart(2, '0')}-${matchIso[3].padStart(2, '0')}`;
  }
  return str;
}

function findCellValue(
  row: Record<string, any>,
  candidateKeywords: string[],
  excludeKeywords: string[] = []
): string {
  const normCandidates = candidateKeywords.map((c) =>
    c.toLowerCase().replace(/[\s\_\-\:\.]+/g, '')
  );
  const normExcludes = excludeKeywords.map((e) =>
    e.toLowerCase().replace(/[\s\_\-\:\.]+/g, '')
  );

  // Pass 1: Exact match first!
  for (const [key, val] of Object.entries(row)) {
    const normKey = key.toLowerCase().replace(/[\s\_\-\:\.]+/g, '');
    if (normExcludes.some((ex) => normKey.includes(ex))) continue;

    for (const c of normCandidates) {
      if (normKey === c) {
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
    }
  }

  // Pass 2: Substring includes match
  for (const [key, val] of Object.entries(row)) {
    const normKey = key.toLowerCase().replace(/[\s\_\-\:\.]+/g, '');
    if (normExcludes.some((ex) => normKey.includes(ex))) continue;

    for (const c of normCandidates) {
      if (normKey.includes(c)) {
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
    }
  }

  return '';
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
}) => {
  const { classInfo, allClasses, allStudents, bulkAddStudents } = useApp();

  const [selectedClassId, setSelectedClassId] = useState<string>(classInfo.id || 'cls-11a2');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [parseError, setParseError] = useState<string | null>(null);

  // Password Policy for Import
  const [passwordStrategy, setPasswordStrategy] = useState<
    'studentCode' | 'dob' | 'random' | 'custom'
  >('studentCode');
  const [customPasswordInput, setCustomPasswordInput] = useState('11a2@2026');

  // Always sync selectedClassId with active class when opened
  useEffect(() => {
    if (isOpen) {
      setSelectedClassId(classInfo.id || 'cls-11a2');
      setParsedRows([]);
      setFileName('');
      setParseError(null);
    }
  }, [isOpen, classInfo.id]);

  if (!isOpen) return null;

  const currentTargetClass = allClasses.find((c) => c.id === selectedClassId) || classInfo;
  const currentClassStudents = allStudents.filter(
    (s) =>
      s.classId === currentTargetClass.id ||
      (!s.classId && currentTargetClass.id === 'cls-11a2')
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsProcessing(true);
    setParseError(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const data = new Uint8Array(buffer);
        const wb = XLSX.read(data, { type: 'array', cellDates: true });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];

        // Convert sheet to 2D array to detect actual header row
        // (Handles official school exports from VnEdu, SMAS, QLNT with 2-5 banner rows)
        const sheetData: any[][] = XLSX.utils.sheet_to_json(ws, {
          header: 1,
          defval: '',
          blankrows: false,
        });

        if (!sheetData || sheetData.length === 0) {
          setParseError('File Excel không có dữ liệu!');
          setIsProcessing(false);
          return;
        }

        // Smart Header Row Detection:
        // Score each row in the first 25 rows to identify the real column headers
        let bestHeaderIndex = 0;
        let bestScore = -1;

        for (let i = 0; i < Math.min(sheetData.length, 25); i++) {
          const rowArr = sheetData[i];
          if (!Array.isArray(rowArr) || rowArr.length < 2) continue;
          const rowStr = rowArr
            .map((c) => String(c || '').toLowerCase().trim())
            .join(' ');

          let score = 0;
          if (rowStr.includes('họ và tên') || rowStr.includes('họ tên') || (rowStr.includes('họ') && rowStr.includes('tên'))) score += 4;
          if (rowStr.includes('ngày sinh') || rowStr.includes('năm sinh') || rowStr.includes('ngaysinh') || rowStr.includes('dob')) score += 3;
          if (rowStr.includes('mã hs') || rowStr.includes('mã học sinh') || rowStr.includes('mahs') || rowStr.includes('định danh')) score += 3;
          if (rowStr.includes('giới tính') || rowStr.includes('gioitinh') || rowStr.includes('phái') || rowStr.includes('nam/nữ')) score += 2;
          if (rowStr.includes('stt') || rowStr.includes('số tt') || rowStr.includes('thứ tự')) score += 1;
          if (rowStr.includes('tổ') || rowStr.includes('nhóm')) score += 1;
          if (rowStr.includes('sđt') || rowStr.includes('điện thoại') || rowStr.includes('phone')) score += 1;

          if (score > bestScore) {
            bestScore = score;
            bestHeaderIndex = i;
          }
        }

        const headerRowIndex = bestScore >= 2 ? bestHeaderIndex : 0;
        const headerRow = (sheetData[headerRowIndex] || []).map((h: any) =>
          String(h || '').trim()
        );

        const rawData: Record<string, any>[] = [];
        for (let r = headerRowIndex + 1; r < sheetData.length; r++) {
          const rowArr = sheetData[r];
          if (!Array.isArray(rowArr) || rowArr.length === 0) continue;
          if (
            rowArr.every(
              (c) => c === undefined || c === null || String(c).trim() === ''
            )
          ) {
            continue;
          }

          const rowObj: Record<string, any> = {};
          headerRow.forEach((colName: string, cIdx: number) => {
            const key = colName || `COL_${cIdx}`;
            rowObj[key] = rowArr[cIdx];
          });
          rawData.push(rowObj);
        }

        const fallbackData =
          rawData.length > 0 ? rawData : (XLSX.utils.sheet_to_json(ws) as any[]);

        const cleanClassName = currentTargetClass.name.replace(/\s+/g, '').toUpperCase();

        const rows: ParsedRow[] = fallbackData.map((row, idx) => {
          // 1. Detect Student Code
          let studentCode = findCellValue(
            row,
            ['mã hs', 'mã học sinh', 'mahs', 'mã định danh', 'số định danh', 'mã', 'code', 'id'],
            ['cha', 'bố', 'mẹ', 'lớp', 'trường']
          );
          if (!studentCode) {
            // Check for STT (Số thứ tự) column
            const sttVal = findCellValue(row, ['stt', 'số tt', 'thứ tự']);
            const sttNum = parseInt(sttVal, 10);
            if (!isNaN(sttNum) && sttNum > 0) {
              studentCode = `HS${cleanClassName}${String(sttNum).padStart(2, '0')}`;
            } else {
              studentCode = `HS${cleanClassName}${String(idx + 1).padStart(2, '0')}`;
            }
          }

          // 2. Detect Full Name (Handles both single full name column and split columns)
          let fullName = findCellValue(
            row,
            ['họ và tên', 'họ tên', 'hoten', 'tên học sinh', 'họ tên học sinh', 'fullname'],
            ['cha', 'bố', 'mẹ', 'phụ huynh', 'phuhuynh', 'gv', 'thầy', 'cô']
          );

          if (!fullName) {
            const hoDem = findCellValue(
              row,
              ['họ và tên đệm', 'họ và chữ lót', 'họ tên đệm', 'họ và đệm', 'họ đệm', 'họ lót', 'họ'],
              ['cha', 'bố', 'mẹ', 'phụ huynh', 'phuhuynh']
            );
            const ten = findCellValue(
              row,
              ['tên', 'ten'],
              ['cha', 'bố', 'mẹ', 'phụ huynh', 'phuhuynh', 'đệm', 'lót', 'học sinh', 'trường', 'lớp']
            );
            if (hoDem || ten) {
              fullName = `${hoDem} ${ten}`.trim();
            }
          }

          // Fallback: search row values for any string resembling a Vietnamese personal name (2-5 words, no digits)
          if (!fullName) {
            for (const val of Object.values(row)) {
              const strVal = String(val || '').trim();
              if (
                strVal.length >= 4 &&
                strVal.length <= 40 &&
                !/\d/.test(strVal) &&
                strVal.split(/\s+/).length >= 2 &&
                strVal.split(/\s+/).length <= 6 &&
                !/^(nam|nữ|tổ \d|đang học|nghỉ học|chuyển trường)$/i.test(strVal)
              ) {
                fullName = strVal;
                break;
              }
            }
          }

          // 3. Date of birth
          const dobRaw = findCellValue(
            row,
            ['ngày sinh', 'ngaysinh', 'ngày tháng năm sinh', 'năm sinh', 'dob', 'birth'],
            ['cha', 'mẹ', 'bố']
          );
          const dob = parseExcelDate(dobRaw || '2008-01-01');

          // 4. Gender
          const genderRaw = findCellValue(
            row,
            ['giới tính', 'gioitinh', 'phái', 'gender', 'sex'],
            ['cha', 'mẹ', 'bố']
          ).toLowerCase();
          const gender: 'Nam' | 'Nữ' =
            genderRaw.includes('nữ') ||
            genderRaw.includes('nu') ||
            genderRaw.includes('f')
              ? 'Nữ'
              : 'Nam';

          // 5. Group (Tổ)
          const groupRaw = findCellValue(row, ['tổ', 'to', 'nhóm', 'group'], ['chuyên môn']);
          let group: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4' = 'Tổ 1';
          if (groupRaw.includes('2')) group = 'Tổ 2';
          else if (groupRaw.includes('3')) group = 'Tổ 3';
          else if (groupRaw.includes('4')) group = 'Tổ 4';
          else if (groupRaw.includes('1')) group = 'Tổ 1';
          else {
            group = `Tổ ${(idx % 4) + 1}` as any;
          }

          // 6. Phone Numbers & Parents
          const phoneNumber = findCellValue(
            row,
            ['sđt hs', 'số điện thoại hs', 'điện thoại học sinh', 'sđt', 'số điện thoại', 'phone'],
            ['cha', 'bố', 'mẹ', 'phụ huynh', 'phuhuynh']
          );
          const fatherName = findCellValue(row, [
            'họ tên cha',
            'tên cha',
            'cha',
            'bố',
            'họ tên bố',
            'phụ huynh',
          ]);
          const fatherPhone = findCellValue(row, [
            'sđt cha',
            'số điện thoại cha',
            'sđt bố',
            'điện thoại cha',
          ]);
          const motherName = findCellValue(row, ['họ tên mẹ', 'tên mẹ', 'mẹ']);
          const motherPhone = findCellValue(row, [
            'sđt mẹ',
            'số điện thoại mẹ',
            'điện thoại mẹ',
          ]);

          let isValid = true;
          let error = '';

          if (!fullName || fullName.length < 2) {
            isValid = false;
            error = 'Thiếu Họ và Tên';
          }

          return {
            studentCode,
            fullName,
            dob,
            gender,
            group,
            phoneNumber,
            fatherName,
            fatherPhone,
            motherName,
            motherPhone,
            isValid,
            error,
          };
        });

        setParsedRows(rows);
      } catch (err: any) {
        console.error('Error parsing Excel:', err);
        setParseError(`Lỗi đọc file Excel: ${err?.message || 'Vui lòng kiểm tra lại định dạng file!'}`);
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDownloadSample = () => {
    const sampleData = [
      {
        STT: 1,
        'Mã HS': `HS${currentTargetClass.name.toUpperCase()}01`,
        'Họ và tên': 'Nguyễn Hoàng Khang',
        'Ngày sinh': '2008-06-15',
        'Giới tính': 'Nam',
        Tổ: 'Tổ 1',
        'SĐT HS': '0901234567',
        'Họ tên cha': 'Nguyễn Hoàng Long',
        'SĐT cha': '0913111222',
        'Họ tên mẹ': 'Lê Thị Thu',
        'SĐT mẹ': '0913333444',
      },
      {
        STT: 2,
        'Mã HS': `HS${currentTargetClass.name.toUpperCase()}02`,
        'Họ và tên': 'Phạm Thuỳ Dung',
        'Ngày sinh': '2008-09-20',
        'Giới tính': 'Nữ',
        Tổ: 'Tổ 2',
        'SĐT HS': '0901987654',
        'Họ tên cha': 'Phạm Minh',
        'SĐT cha': '0913555666',
        'Họ tên mẹ': 'Trần Thị Hằng',
        'SĐT mẹ': '0913777888',
      },
      {
        STT: 3,
        'Mã HS': `HS${currentTargetClass.name.toUpperCase()}03`,
        'Họ và tên': 'Trần Gia Bảo',
        'Ngày sinh': '2008-03-12',
        'Giới tính': 'Nam',
        Tổ: 'Tổ 3',
        'SĐT HS': '0908112233',
        'Họ tên cha': 'Trần Văn Hùng',
        'SĐT cha': '0918112233',
        'Họ tên mẹ': 'Võ Thị Mai',
        'SĐT mẹ': '0918445566',
      },
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mau_Nhap_Hoc_Sinh');
    XLSX.writeFile(wb, `Mau_Danh_Sach_Hoc_Sinh_${currentTargetClass.name}.xlsx`);
  };

  const validRows = parsedRows.filter((r) => r.isValid);
  const validCount = validRows.length;
  const invalidCount = parsedRows.length - validCount;
  const currentCount = currentClassStudents.length;

  // New projected count
  const newTotalCount =
    importMode === 'replace' ? validCount : currentCount + validCount;

  const handleConfirmImport = () => {
    if (validRows.length === 0) {
      setParseError('Không có học sinh hợp lệ để import! Vui lòng kiểm tra lại file Excel.');
      return;
    }

    const payload: Omit<
      Student,
      'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'
    >[] = validRows.map((r) => ({
      studentCode: r.studentCode,
      fullName: r.fullName,
      dob: r.dob,
      gender: r.gender,
      classId: currentTargetClass.id,
      group: r.group,
      phoneNumber: r.phoneNumber,
      email: `${r.studentCode.toLowerCase()}@quocthai.edu.vn`,
      address: 'Quốc Thái, An Phú, An Giang',
      fatherName: r.fatherName,
      fatherPhone: r.fatherPhone,
      motherName: r.motherName,
      motherPhone: r.motherPhone,
      note: 'Nhập từ file Excel',
      status: 'Đang học',
      avatar:
        r.gender === 'Nam'
          ? 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80'
          : 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    }));

    const passOpt = {
      type: passwordStrategy,
      customPassword: customPasswordInput,
    };

    if (onImport) {
      onImport(payload, passOpt, importMode);
    } else {
      bulkAddStudents(payload, passOpt, importMode);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl animate-fade-in text-xs text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                Import Danh Sách Lớp Từ Excel
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Tự động lưu trữ bền vững, cập nhật sĩ số và cấp tài khoản học sinh
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {parseError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 font-bold text-xs flex items-center justify-between shadow-xs animate-fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{parseError}</span>
              </div>
              <button
                type="button"
                onClick={() => setParseError(null)}
                className="p-1 text-rose-600 hover:text-rose-900 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
          {/* Target Class Selection & Live Sĩ Số Indicator */}
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-600" /> LỚP TIẾP NHẬN DANH SÁCH:
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white border border-blue-300 text-slate-900 font-bold text-xs outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
              >
                {allClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Lớp {cls.name} ({cls.grade}) - GVCN: {cls.homeroomTeacher}
                  </option>
                ))}
              </select>
            </div>

            {/* Import Mode Selector: Replace vs Append */}
            <div className="p-3 rounded-xl bg-white border border-blue-200 space-y-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" /> Chế độ Import danh sách:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label
                  className={`p-2.5 rounded-xl border flex items-start gap-2 cursor-pointer transition-all ${
                    importMode === 'replace'
                      ? 'bg-blue-50/80 border-blue-400 font-bold text-blue-950 shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="mt-0.5 text-blue-600"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold block text-blue-900">
                      Thay thế toàn bộ lớp này
                    </span>
                    <span className="text-[10px] text-slate-500 block font-normal leading-relaxed">
                      Làm mới danh sách theo file Excel. Tự động xóa danh sách mẫu cũ của lớp này.
                    </span>
                  </div>
                </label>

                <label
                  className={`p-2.5 rounded-xl border flex items-start gap-2 cursor-pointer transition-all ${
                    importMode === 'append'
                      ? 'bg-blue-50/80 border-blue-400 font-bold text-blue-950 shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'append'}
                    onChange={() => setImportMode('append')}
                    className="mt-0.5 text-blue-600"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold block text-blue-900">
                      Thêm mới / Ghép nối
                    </span>
                    <span className="text-[10px] text-slate-500 block font-normal leading-relaxed">
                      Giữ học sinh hiện có, chỉ thêm học sinh mới hoặc cập nhật thông tin nếu trùng mã.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* Sĩ số status banner */}
            <div className="flex items-center justify-between pt-1 border-t border-blue-200/60 text-xs">
              <span className="text-slate-600 font-medium">
                Sĩ số lớp hiện tại:{' '}
                <strong className="text-slate-900 font-bold">{currentCount} HS</strong>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-emerald-700 font-bold bg-white px-2.5 py-1 rounded-lg border border-emerald-300 shadow-2xs">
                  {validCount > 0
                    ? `Sĩ số sau khi import: ${newTotalCount} HS (${importMode === 'replace' ? 'Thay mới' : `+${validCount}`})`
                    : `Sĩ số dự kiến: ${currentCount} HS`}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Lưu bền vững
                </span>
              </div>
            </div>
          </div>

          {/* Password policy selector */}
          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200/80 space-y-2.5">
            <label className="text-xs font-bold text-purple-900 uppercase tracking-wider flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-purple-600" /> TÙY CHỌN CẤP MẬT KHẨU ĐĂNG NHẬP:
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <label
                className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                  passwordStrategy === 'studentCode'
                    ? 'bg-purple-100/80 border-purple-400 font-bold text-purple-900'
                    : 'bg-white border-purple-200 text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="pwdStrategy"
                  checked={passwordStrategy === 'studentCode'}
                  onChange={() => setPasswordStrategy('studentCode')}
                  className="text-purple-600"
                />
                <span>Theo Mã HS (vd: hs11a201)</span>
              </label>

              <label
                className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                  passwordStrategy === 'dob'
                    ? 'bg-purple-100/80 border-purple-400 font-bold text-purple-900'
                    : 'bg-white border-purple-200 text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="pwdStrategy"
                  checked={passwordStrategy === 'dob'}
                  onChange={() => setPasswordStrategy('dob')}
                  className="text-purple-600"
                />
                <span>Theo Ngày Sinh (ddmmyyyy)</span>
              </label>

              <label
                className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                  passwordStrategy === 'custom'
                    ? 'bg-purple-100/80 border-purple-400 font-bold text-purple-900'
                    : 'bg-white border-purple-200 text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="pwdStrategy"
                  checked={passwordStrategy === 'custom'}
                  onChange={() => setPasswordStrategy('custom')}
                  className="text-purple-600"
                />
                <span>Mật khẩu tùy ý</span>
              </label>
            </div>

            {passwordStrategy === 'custom' && (
              <div className="pt-2 flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                  Nhập mật khẩu mong muốn:
                </span>
                <input
                  type="text"
                  value={customPasswordInput}
                  onChange={(e) => setCustomPasswordInput(e.target.value)}
                  placeholder="Ví dụ: thptquocthai hoặc 11A2@2026"
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-purple-300 text-slate-900 font-bold text-xs outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            )}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-slate-700 font-medium">Tải file mẫu định dạng chuẩn THPT:</span>
            <button
              onClick={handleDownloadSample}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải file Excel mẫu ({currentTargetClass.name})</span>
            </button>
          </div>

          {/* Upload Dropzone */}
          <label className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-3xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer bg-slate-50 hover:bg-blue-50/50 transition-all">
            <input
              type="file"
              accept=".xlsx, .xls"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Upload className="w-8 h-8 text-blue-600 animate-bounce" />
            <div className="text-center">
              <span className="font-bold text-slate-900 text-sm block">
                {fileName || 'Kéo & thả file Excel hoặc nhấp để chọn file'}
              </span>
              <span className="text-slate-500 text-[11px]">
                Hỗ trợ định dạng .xlsx, .xls (Tương thích tốt VnEdu, SMAS, file trường)
              </span>
            </div>
          </label>

          {/* Parsed Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-emerald-700 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Hợp lệ: {validCount}
                  </span>
                  {invalidCount > 0 && (
                    <span className="text-rose-700 font-bold flex items-center gap-1">
                      <AlertCircle className="w-4 h-4 text-rose-600" /> Lỗi: {invalidCount}
                    </span>
                  )}
                </div>
                <span className="text-slate-500 font-medium">
                  Tổng cộng {parsedRows.length} dòng
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600 uppercase font-bold">
                    <tr>
                      <th className="p-2">Mã HS</th>
                      <th className="p-2">Họ và Tên</th>
                      <th className="p-2">Giới tính</th>
                      <th className="p-2">Ngày sinh</th>
                      <th className="p-2">Tổ</th>
                      <th className="p-2">SĐT HS</th>
                      <th className="p-2">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {parsedRows.map((r, i) => (
                      <tr key={i} className={r.isValid ? 'hover:bg-slate-50' : 'bg-rose-50'}>
                        <td className="p-2 font-mono font-bold text-blue-700">{r.studentCode}</td>
                        <td className="p-2 font-bold text-slate-900">{r.fullName}</td>
                        <td className="p-2 text-slate-700">{r.gender}</td>
                        <td className="p-2 text-slate-700">{r.dob}</td>
                        <td className="p-2 text-purple-700 font-semibold">{r.group}</td>
                        <td className="p-2 text-slate-700">{r.phoneNumber || '-'}</td>
                        <td className="p-2">
                          {r.isValid ? (
                            <span className="text-emerald-700 font-bold">✓ Sẵn sàng</span>
                          ) : (
                            <span className="text-rose-700 font-bold">{r.error}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer transition-colors"
          >
            Hủy
          </button>
          <button
            onClick={handleConfirmImport}
            disabled={validCount === 0 || isProcessing}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-md shadow-emerald-600/20 transition-all active:scale-95 cursor-pointer flex items-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>
              Xác nhận Import ({validCount} học sinh • Sĩ số mới: {newTotalCount})
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
