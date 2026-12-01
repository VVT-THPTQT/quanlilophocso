import React, { useState, useMemo } from 'react';
import { Student } from '../../types';
import { Search, Check, Users, X, CheckSquare, Square } from 'lucide-react';

interface StudentMultiSelectorProps {
  students: Student[];
  selectedStudentIds: string[];
  onChange: (ids: string[]) => void;
  accentColor?: 'rose' | 'emerald' | 'blue' | 'amber';
  maxHeight?: string;
  helperText?: string;
}

export const StudentMultiSelector: React.FC<StudentMultiSelectorProps> = ({
  students,
  selectedStudentIds,
  onChange,
  accentColor = 'rose',
  maxHeight = 'max-h-60',
  helperText,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('all');

  // Groups present in the student list
  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.group) set.add(s.group);
    });
    return Array.from(set).sort();
  }, [students]);

  // Filter students based on group and search term
  const filteredStudents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchGroup = selectedGroupFilter === 'all' || s.group === selectedGroupFilter;
      if (!matchGroup) return false;
      if (!term) return true;
      const codeMatch = s.studentCode?.toLowerCase().includes(term);
      const nameMatch = s.fullName?.toLowerCase().includes(term);
      const groupMatch = s.group?.toLowerCase().includes(term);
      return codeMatch || nameMatch || groupMatch;
    });
  }, [students, searchTerm, selectedGroupFilter]);

  const toggleStudent = (id: string) => {
    if (selectedStudentIds.includes(id)) {
      onChange(selectedStudentIds.filter((sid) => sid !== id));
    } else {
      onChange([...selectedStudentIds, id]);
    }
  };

  const handleSelectAllVisible = () => {
    const visibleIds = filteredStudents.map((s) => s.id);
    const combined = Array.from(new Set([...selectedStudentIds, ...visibleIds]));
    onChange(combined);
  };

  const handleDeselectAllVisible = () => {
    const visibleIds = new Set(filteredStudents.map((s) => s.id));
    onChange(selectedStudentIds.filter((id) => !visibleIds.has(id)));
  };

  const handleClearAll = () => {
    onChange([]);
  };

  // Color config based on accentColor
  const theme = {
    rose: {
      border: 'border-rose-300 focus:border-rose-500',
      badge: 'bg-rose-100 text-rose-800 border-rose-300',
      badgeActive: 'bg-rose-600 text-white',
      itemActive: 'bg-rose-50 border-rose-300 text-rose-950 font-bold',
      checkboxActive: 'bg-rose-600 text-white border-rose-600',
      pill: 'bg-rose-100 text-rose-900 border-rose-300',
      pillRemove: 'text-rose-600 hover:text-rose-900',
      lightBg: 'bg-rose-50/70',
    },
    emerald: {
      border: 'border-emerald-300 focus:border-emerald-500',
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      badgeActive: 'bg-emerald-600 text-white',
      itemActive: 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold',
      checkboxActive: 'bg-emerald-600 text-white border-emerald-600',
      pill: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      pillRemove: 'text-emerald-600 hover:text-emerald-900',
      lightBg: 'bg-emerald-50/70',
    },
    blue: {
      border: 'border-blue-300 focus:border-blue-500',
      badge: 'bg-blue-100 text-blue-800 border-blue-300',
      badgeActive: 'bg-blue-600 text-white',
      itemActive: 'bg-blue-50 border-blue-300 text-blue-950 font-bold',
      checkboxActive: 'bg-blue-600 text-white border-blue-600',
      pill: 'bg-blue-100 text-blue-900 border-blue-300',
      pillRemove: 'text-blue-600 hover:text-blue-900',
      lightBg: 'bg-blue-50/70',
    },
    amber: {
      border: 'border-amber-300 focus:border-amber-500',
      badge: 'bg-amber-100 text-amber-800 border-amber-300',
      badgeActive: 'bg-amber-600 text-white',
      itemActive: 'bg-amber-50 border-amber-300 text-amber-950 font-bold',
      checkboxActive: 'bg-amber-600 text-white border-amber-600',
      pill: 'bg-amber-100 text-amber-900 border-amber-300',
      pillRemove: 'text-amber-600 hover:text-amber-900',
      lightBg: 'bg-amber-50/70',
    },
  }[accentColor];

  const selectedStudentsMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  return (
    <div className={`p-3 sm:p-3.5 rounded-2xl border ${theme.lightBg} border-slate-200 space-y-2.5`}>
      {/* Top Header: Count & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-slate-700" />
          <span className="font-extrabold text-slate-900 text-xs">
            Chọn nhiều học sinh cùng lỗi ({selectedStudentIds.length}/{students.length})
          </span>
          {selectedStudentIds.length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${theme.badge}`}>
              Đã chọn: {selectedStudentIds.length} em
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSelectAllVisible}
            className="px-2 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
            title="Chọn tất cả học sinh đang hiển thị trong danh sách"
          >
            Chọn tất cả
          </button>
          {selectedStudentIds.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2 py-1 rounded-lg bg-white border border-slate-300 hover:bg-rose-50 hover:text-rose-700 text-[11px] font-bold text-slate-600 transition-colors cursor-pointer"
              title="Bỏ chọn toàn bộ"
            >
              Bỏ chọn ({selectedStudentIds.length})
            </button>
          )}
        </div>
      </div>

      {/* Selected Student Pill Badges (Chips) */}
      {selectedStudentIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 rounded-xl bg-white border border-slate-200">
          {selectedStudentIds.map((id) => {
            const st = selectedStudentsMap.get(id);
            if (!st) return null;
            return (
              <span
                key={id}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold shadow-2xs ${theme.pill}`}
              >
                <span>
                  {st.fullName} ({st.group || 'Lớp'})
                </span>
                <button
                  type="button"
                  onClick={() => toggleStudent(id)}
                  className={`p-0.5 rounded-md hover:bg-black/10 transition-colors cursor-pointer ${theme.pillRemove}`}
                  title="Bỏ chọn học sinh này"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Search Input & Group Tabs */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên học sinh, mã số hoặc tổ..."
            className={`w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border text-slate-900 text-xs outline-none shadow-2xs ${theme.border}`}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Group Tabs if more than 1 group */}
        {availableGroups.length > 1 && (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setSelectedGroupFilter('all')}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                selectedGroupFilter === 'all'
                  ? theme.badgeActive
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              Tất cả ({students.length})
            </button>
            {availableGroups.map((grp) => {
              const grpCount = students.filter((s) => s.group === grp).length;
              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setSelectedGroupFilter(grp)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                    selectedGroupFilter === grp
                      ? theme.badgeActive
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {grp} ({grpCount})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Students List with Checkboxes */}
      <div
        className={`overflow-y-auto ${maxHeight} space-y-1 rounded-xl bg-white p-1.5 border border-slate-200 shadow-2xs divide-y divide-slate-100`}
      >
        {filteredStudents.length === 0 ? (
          <div className="p-4 text-center text-slate-400 text-xs">
            Không tìm thấy học sinh nào phù hợp từ khóa
          </div>
        ) : (
          filteredStudents.map((st) => {
            const isSelected = selectedStudentIds.includes(st.id);
            return (
              <div
                key={st.id}
                onClick={() => toggleStudent(st.id)}
                className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors text-xs ${
                  isSelected ? theme.itemActive : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                      isSelected ? theme.checkboxActive : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold truncate text-slate-900">{st.fullName}</span>
                      <span className="text-[10px] text-slate-500 font-mono">({st.studentCode})</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {st.group || 'Lớp'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {st.totalScore || 100}đ
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {helperText && (
        <p className="text-[10px] text-slate-500 italic leading-snug">
          {helperText}
        </p>
      )}
    </div>
  );
};
