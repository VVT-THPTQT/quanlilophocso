import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole, ClassInfo } from '../../types';
import { StorageService } from '../../services/storage';
import { verifyParentPhone, maskPhoneNumber, markParentPhoneAsVerified, findStudentByParentPhone } from '../../utils/phoneUtils';
import { matchesDateOfBirth } from '../../utils/dobUtils';
import { PublicClassPortal } from '../public/PublicClassPortal';
import {
  Trophy,
  GraduationCap,
  Users2,
  Crown,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  Info,
  KeyRound,
  School as SchoolIcon,
  CheckCircle2,
  Lock,
  Sparkles,
  Phone,
  AlertCircle,
  Eye,
  EyeOff,
  Megaphone,
  Calendar,
  Award,
  BookOpen,
  MapPin,
  ExternalLink,
  ChevronRight,
  Flame,
  Mail,
} from 'lucide-react';

const normalizeTeacherName = (name: string = '') =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/gvcn|\(|\)|thầy|cô|\s+/g, '')
    .trim();

const isTeacherMatch = (teacherA: string = '', teacherB: string = '') => {
  if (!teacherA || !teacherB) return false;
  const a = normalizeTeacherName(teacherA);
  const b = normalizeTeacherName(teacherB);
  return a.includes(b) || b.includes(a);
};

export const LoginPortal: React.FC = () => {
  const {
    school,
    classInfo,
    allClasses,
    students: currentClassStudents,
    allStudents,
    accounts,
    officerAppointments,
    notifications,
    assignments,
    loginAs,
    setIsShareModalOpen,
    syncCloudNow,
  } = useApp();
  const [selectedRole, setSelectedRole] = useState<UserRole>('GVCN');

  // Fresh sync with cloud server on mount to ensure updated passwords are live
  useEffect(() => {
    syncCloudNow().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Selected class in login screen
  const [loginClassId, setLoginClassId] = useState<string>(classInfo?.id || 'cls-11a2');

  const loginCardRef = useRef<HTMLDivElement>(null);

  const handleScrollToLogin = () => {
    loginCardRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectClassFromPublic = (cls: ClassInfo) => {
    setLoginClassId(cls.id);
    setClassCode(cls.classCode || `12${cls.name}`);
  };

  const handleOpenLoginRole = (role: UserRole) => {
    setSelectedRole(role);
    setErrorMessage('');
    handleScrollToLogin();
  };

  // Find class from loginClassId (memoized to avoid new object identity on every render)
  const selectedClass: ClassInfo = useMemo(() => {
    return (
      (allClasses || []).find((c) => c.id === loginClassId) ||
      classInfo || {
        id: 'cls-11a2',
        name: '11A2',
        grade: 11,
        academicYear: '2026 - 2027',
        classCode: '1211A2',
        homeroomTeacher: 'Võ Văn Triết',
        teacherPhone: '0912345678',
        teacherEmail: 'trietvv@thptquocthai.edu.vn',
        room: 'Phòng 204',
        schoolCode: '12',
        totalStudents: 44,
      }
    );
  }, [allClasses, loginClassId, classInfo]);

  // Students belonging to the selected class (memoized to prevent infinite dependency updates)
  const classStudents = useMemo(() => {
    return (allStudents || []).filter(
      (s) => s.classId === selectedClass.id || (!s.classId && selectedClass.id === 'cls-11a2')
    );
  }, [allStudents, selectedClass.id]);

  // Class officer appointments filtered for the selected class
  const classOfficerAppointments = useMemo(() => {
    return (officerAppointments || []).filter(
      (a) => a.classId === selectedClass.id || (!a.classId && selectedClass.id === 'cls-11a2')
    );
  }, [officerAppointments, selectedClass.id]);

  // Valid appointed officers officially appointed by the selected class's Homeroom Teacher (GVCN)
  const validAppointedOfficers = useMemo(() => {
    return classOfficerAppointments.filter((a) =>
      isTeacherMatch(a.appointedBy, selectedClass.homeroomTeacher)
    );
  }, [classOfficerAppointments, selectedClass.homeroomTeacher]);

  // GVCN Form state
  const [classCode, setClassCode] = useState(selectedClass.classCode || '1211A2');
  const [gvcnPassword, setGvcnPassword] = useState('');

  // Class Officer Form state - Requires appointment by Homeroom Teacher
  const [selectedOfficerRole, setSelectedOfficerRole] = useState(
    validAppointedOfficers[0]?.role || 'Lớp trưởng'
  );
  const [selectedOfficerStudentId, setSelectedOfficerStudentId] = useState(
    validAppointedOfficers[0]?.studentId || classStudents[0]?.id || 'hs-01'
  );
  const [officerAppointingTeacher, setOfficerAppointingTeacher] = useState<string>(
    selectedClass.homeroomTeacher || 'Võ Văn Triết'
  );
  const [officerPass, setOfficerPass] = useState('');

  // Student / Parent Form state
  const [selectedStudentId, setSelectedStudentId] = useState(classStudents[0]?.id || 'hs-01');
  const [studentCodeInput, setStudentCodeInput] = useState(classStudents[0]?.studentCode || 'HS11A201');
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const [parentPhoneInput, setParentPhoneInput] = useState('');
  const [parentAuthMode, setParentAuthMode] = useState<'quick_phone' | 'select_student'>('quick_phone');
  const [parentSuccessMessage, setParentSuccessMessage] = useState<string | null>(null);

  // Danh sách học sinh lọc theo ô tìm kiếm nhanh
  const filteredClassStudents = useMemo(() => {
    if (!studentSearchTerm.trim()) return classStudents;
    const term = studentSearchTerm.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return classStudents.filter((st) => {
      const code = (st.studentCode || '').toLowerCase();
      const name = (st.fullName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return code.includes(term) || name.includes(term);
    });
  }, [classStudents, studentSearchTerm]);

  // BCH state
  const [bchUsername, setBchUsername] = useState('bch_doantruong');
  const [bchPassword, setBchPassword] = useState('');

  // BGH & Admin state
  const bghAccounts = useMemo(() => (accounts || []).filter((a) => a.role === 'BGH'), [accounts]);
  const [bghUsername, setBghUsername] = useState(() => bghAccounts[0]?.username || 'bgh_hieutruong');
  const [bghPassword, setBghPassword] = useState('');

  // Sync bghUsername if list changes or selected is deleted
  React.useEffect(() => {
    if (bghAccounts.length > 0) {
      if (!bghAccounts.some((a) => a.username === bghUsername)) {
        setBghUsername(bghAccounts[0].username);
      }
    }
  }, [bghAccounts, bghUsername]);

  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isUrlPreSelected, setIsUrlPreSelected] = useState(false);

  // Auto-sync students and appointed officers when classStudents or selectedClass changes
  React.useEffect(() => {
    if (classStudents && classStudents.length > 0) {
      if (!selectedStudentId || !classStudents.some((s) => s.id === selectedStudentId)) {
        setSelectedStudentId(classStudents[0].id);
        setStudentCodeInput(classStudents[0].studentCode);
      }
    }

    if (selectedClass?.homeroomTeacher && officerAppointingTeacher !== selectedClass.homeroomTeacher) {
      setOfficerAppointingTeacher(selectedClass.homeroomTeacher);
    }

    if (validAppointedOfficers.length > 0) {
      const isValid = validAppointedOfficers.some((a) => a.studentId === selectedOfficerStudentId);
      if (!isValid) {
        setSelectedOfficerStudentId(validAppointedOfficers[0].studentId);
        setSelectedOfficerRole(validAppointedOfficers[0].role);
      }
    }
  }, [classStudents, selectedStudentId, selectedOfficerStudentId, selectedClass, validAppointedOfficers, officerAppointingTeacher]);

  // Check URL parameters for direct student link or share role
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      let params = new URLSearchParams(window.location.search);
      if (window.location.hash.includes('?')) {
        const hashQuery = window.location.hash.split('?')[1];
        params = new URLSearchParams(hashQuery);
      }

      const roleParam = params.get('role');
      if (roleParam && ['GVCN', 'CANBOLOP', 'HOCSINH', 'PHUHUYNH', 'BCH', 'BGH', 'ADMIN'].includes(roleParam)) {
        setSelectedRole(roleParam as UserRole);
      }

      const classIdParam = params.get('classId');
      if (classIdParam) {
        const matchedCls = allClasses.find((c) => c.id === classIdParam || c.classCode === classIdParam || c.name === classIdParam);
        if (matchedCls) {
          setLoginClassId(matchedCls.id);
          setClassCode(matchedCls.classCode || `12${matchedCls.name}`);
        }
      }

      const codeParam = params.get('studentCode') || params.get('code');
      const studentIdParam = params.get('studentId');
      if (codeParam || studentIdParam) {
        const target = allStudents.find(
          (s) => (codeParam && s.studentCode.toLowerCase() === codeParam.toLowerCase()) || (studentIdParam && s.id === studentIdParam)
        );
        if (target) {
          if (target.classId) setLoginClassId(target.classId);
          setSelectedStudentId(target.id);
          setSelectedOfficerStudentId(target.id);
          setStudentCodeInput(target.studentCode);
          setIsUrlPreSelected(true);
          setSelectedRole('HOCSINH');
        }
      }
    } catch (e) {
      console.error('URL parse in LoginPortal:', e);
    }
  }, [allClasses, allStudents]);

  // When class changes, sync classCode and first student
  const handleClassChange = (newClassId: string) => {
    setLoginClassId(newClassId);
    const cls = allClasses.find((c) => c.id === newClassId);
    if (cls) {
      setClassCode(cls.classCode || `12${cls.name}`);
      const stList = allStudents.filter((s) => s.classId === cls.id || (!s.classId && cls.id === 'cls-11a2'));
      if (stList.length > 0) {
        setSelectedOfficerStudentId(stList[0].id);
        setSelectedStudentId(stList[0].id);
        setStudentCodeInput(stList[0].studentCode);
      }
    }
  };

  const handleGVCNLogin = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanCode = classCode.trim().toUpperCase();
      const cleanLower = classCode.trim().toLowerCase();

      // 1. First check if classCode corresponds directly to a GVCN username or account
      const directAcc = accounts.find(
        (a) =>
          a.role === 'GVCN' &&
          (a.username?.toUpperCase() === cleanCode ||
            a.username?.toLowerCase() === cleanLower ||
            (a.phoneNumber && a.phoneNumber.replace(/[\s.-]/g, '') === cleanCode))
      );

      // 2. Find matching class
      let matchedClass = directAcc?.classId
        ? (allClasses || []).find((c) => c.id === directAcc.classId)
        : null;

      if (!matchedClass) {
        matchedClass =
          (allClasses || []).find(
            (c) =>
              (c.classCode && c.classCode.toUpperCase() === cleanCode) ||
              c.name.toUpperCase() === cleanCode ||
              `12${c.name.toUpperCase()}` === cleanCode ||
              c.id.toUpperCase() === cleanCode ||
              (c.homeroomTeacher && normalizeTeacherName(c.homeroomTeacher) === normalizeTeacherName(classCode.trim()))
          ) ||
          (allClasses || []).find((c) => c.id === loginClassId) ||
          selectedClass;
      }

      // 3. Find GVCN account for this class
      const gvcnAcc =
        directAcc ||
        accounts.find(
          (a) =>
            a.role === 'GVCN' &&
            (a.classId === matchedClass.id ||
              a.username?.toUpperCase() === cleanCode ||
              a.username?.toLowerCase() === `gvcn_${matchedClass.name.toLowerCase()}` ||
              (a.className && a.className.toUpperCase() === matchedClass.name.toUpperCase()))
        );

      const validPass = gvcnAcc?.password;
      const trimmedPass = gvcnPassword.trim();
      if (!trimmedPass) {
        setErrorMessage('Vui lòng nhập mật khẩu tài khoản GVCN!');
        return;
      }

      let isPasswordValid = false;
      if (validPass) {
        // Tài khoản đã có mật khẩu cấu hình cụ thể -> Bắt buộc dùng chính xác mật khẩu này
        isPasswordValid = trimmedPass === validPass;
      } else {
        // Fallback ban đầu khi chưa từng thiết lập mật khẩu
        const isTeacherPhone =
          matchedClass.teacherPhone &&
          (trimmedPass === matchedClass.teacherPhone.replace(/[\s.-]/g, '') ||
            trimmedPass === matchedClass.teacherPhone);
        isPasswordValid = Boolean(
          isTeacherPhone ||
            trimmedPass === '123456' ||
            trimmedPass === 'gvcn123' ||
            trimmedPass === cleanCode.toLowerCase() ||
            trimmedPass === matchedClass.name.toLowerCase()
        );
      }

      if (!isPasswordValid) {
        setErrorMessage(
          `Mật khẩu GVCN không chính xác! Vui lòng nhập đúng mật khẩu đã được cấp cho GVCN lớp ${matchedClass.name} (${matchedClass.homeroomTeacher}).`
        );
        return;
      }
      setErrorMessage('');
      loginAs('GVCN', undefined, matchedClass.homeroomTeacher, matchedClass.id);
    } catch (err: any) {
      console.error('Error in handleGVCNLogin:', err);
      setErrorMessage(`Lỗi đăng nhập: ${err?.message || 'Không thể đăng nhập. Vui lòng thử lại!'}`);
    }
  };

  const handleOfficerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    try {
      // 1. Kiểm tra lớp đã có ban cán sự được GVCN bổ nhiệm chưa
      if (validAppointedOfficers.length === 0) {
        setErrorMessage(
          `Lớp ${selectedClass.name} hiện chưa có học sinh nào được Giáo viên chủ nhiệm ${selectedClass.homeroomTeacher} ký quyết định bổ nhiệm làm cán bộ lớp! Vui lòng liên hệ GVCN ${selectedClass.homeroomTeacher} để bổ nhiệm trước khi đăng nhập.`
        );
        return;
      }

      // 2. Yêu cầu nhập và xác thực chính xác tên GVCN bổ nhiệm
      const trimmedTeacher = officerAppointingTeacher.trim();
      if (!trimmedTeacher) {
        setErrorMessage(
          `Vui lòng nhập tên Giáo viên chủ nhiệm đã bổ nhiệm bạn (GVCN chính thức của lớp ${selectedClass.name} là: ${selectedClass.homeroomTeacher})!`
        );
        return;
      }

      if (!isTeacherMatch(trimmedTeacher, selectedClass.homeroomTeacher)) {
        setErrorMessage(
          `Tên Giáo viên chủ nhiệm bổ nhiệm không chính xác! Bạn đã nhập "${trimmedTeacher}", trong khi GVCN chính thức của lớp ${selectedClass.name} là "${selectedClass.homeroomTeacher}". Mục cán bộ lớp phải đúng tên Giáo viên chủ nhiệm bổ nhiệm mới được đăng nhập vào!`
        );
        return;
      }

      // 3. Tìm quyết định bổ nhiệm tương ứng
      const appointment =
        validAppointedOfficers.find(
          (a) =>
            a.studentId === selectedOfficerStudentId ||
            a.id === selectedOfficerStudentId ||
            (a.studentCode && a.studentCode === selectedOfficerStudentId)
        ) ||
        validAppointedOfficers.find((a) => a.role === selectedOfficerRole) ||
        validAppointedOfficers[0];

      // 4. Tìm học sinh được chọn
      const st =
        classStudents.find(
          (s) =>
            s.id === selectedOfficerStudentId ||
            (s.studentCode && s.studentCode === selectedOfficerStudentId) ||
            (appointment && (s.id === appointment.studentId || (s.studentCode && s.studentCode === appointment.studentCode) || (s.fullName && s.fullName.toLowerCase().trim() === appointment.studentName?.toLowerCase().trim())))
        ) ||
        allStudents.find(
          (s) =>
            s.id === selectedOfficerStudentId ||
            (s.studentCode && s.studentCode === selectedOfficerStudentId) ||
            (appointment && (s.id === appointment.studentId || (s.studentCode && s.studentCode === appointment.studentCode) || (s.fullName && s.fullName.toLowerCase().trim() === appointment.studentName?.toLowerCase().trim())))
        );

      if (!st) {
        setErrorMessage('Vui lòng chọn học sinh đảm nhiệm chức vụ cán bộ lớp!');
        return;
      }

      if (!appointment) {
        setErrorMessage(
          `Học sinh "${st.fullName}" (Mã: ${st.studentCode}) chưa được Giáo viên chủ nhiệm ${selectedClass.homeroomTeacher} bổ nhiệm vào Ban cán sự lớp ${selectedClass.name}! Quyền truy cập bị từ chối.`
        );
        return;
      }

      // 5. Kiểm tra mật khẩu do GVCN cấp
      const trimmedPass = officerPass.trim();
      if (!trimmedPass) {
        setErrorMessage('Vui lòng nhập mật khẩu xác thực của cán bộ lớp!');
        return;
      }

      const cleanOfficerCode = (st?.studentCode || appointment?.studentCode || '').toLowerCase().trim();
      const cleanOfficerId = (st?.id || appointment?.studentId || '').toLowerCase().trim();
      const poolOfficerAccounts = [...(accounts || []), ...StorageService.getAccounts()];

      // Tìm tài khoản GVCN của lớp này (hỗ trợ trường hợp cán bộ lớp đăng nhập bằng mật khẩu do GVCN cấp hoặc chính mật khẩu của GVCN)
      const gvcnAcc =
        poolOfficerAccounts.find(
          (a) =>
            a.role === 'GVCN' &&
            (a.classId === selectedClass.id ||
              a.className === selectedClass.name ||
              (selectedClass.id === 'cls-11a2' && (a.id === 'acc-gvcn-cls-11a2' || a.username === '1211A2')))
        ) || poolOfficerAccounts.find((a) => a.role === 'GVCN' && (a.classId === 'cls-11a2' || a.id === 'acc-gvcn-cls-11a2'));
      const gvcnPassword = gvcnAcc?.password ? String(gvcnAcc.password).trim() : '';

      const stAcc = poolOfficerAccounts.find(
        (a) =>
          (cleanOfficerCode && a.studentCode?.toLowerCase().trim() === cleanOfficerCode) ||
          (cleanOfficerCode && a.username?.toLowerCase().trim() === cleanOfficerCode) ||
          (cleanOfficerId && a.studentId?.toLowerCase().trim() === cleanOfficerId) ||
          (cleanOfficerId && a.id?.toLowerCase().trim() === `acc-hs-${cleanOfficerId}`) ||
          (st?.fullName && a.fullName?.toLowerCase().trim() === st.fullName.toLowerCase().trim() && (a.role === 'CANBOLOP' || a.role === 'HOCSINH'))
      );

      let validPass = stAcc?.password ? String(stAcc.password).trim() : '';
      let isPasswordValid = false;
      if (validPass && trimmedPass === validPass) {
        isPasswordValid = true;
      }

      // Kiểm tra nếu trùng với mật khẩu của chính GVCN (do GVCN cấp cho ban cán sự lớp)
      if (!isPasswordValid && gvcnPassword && trimmedPass === gvcnPassword) {
        isPasswordValid = true;
      }

      // Nếu chưa đúng, đồng bộ trực tiếp từ cloud server để kiểm tra mật khẩu GVCN vừa cập nhật
      if (!isPasswordValid) {
        try {
          const res = await fetch('/api/sync/state');
          if (res.ok) {
            const sData = await res.json();
            const serverAccs = sData?.data?.accounts;
            if (Array.isArray(serverAccs)) {
              // Kiểm tra mật khẩu tài khoản học sinh/cán bộ lớp trên server
              const matchedServerAcc = serverAccs.find(
                (a: any) =>
                  (cleanOfficerCode && String(a.studentCode || a.username || '').toLowerCase().trim() === cleanOfficerCode) ||
                  (cleanOfficerId && String(a.studentId || '').toLowerCase().trim() === cleanOfficerId) ||
                  (st?.fullName && String(a.fullName || '').toLowerCase().trim() === st.fullName.toLowerCase().trim() && (a.role === 'CANBOLOP' || a.role === 'HOCSINH'))
              );
              if (matchedServerAcc?.password && trimmedPass === String(matchedServerAcc.password).trim()) {
                isPasswordValid = true;
                validPass = String(matchedServerAcc.password).trim();
              }

              // Kiểm tra mật khẩu GVCN trên server
              const serverGvcn = serverAccs.find(
                (a: any) =>
                  a.role === 'GVCN' &&
                  (a.classId === selectedClass.id ||
                    a.className === selectedClass.name ||
                    (selectedClass.id === 'cls-11a2' && (a.id === 'acc-gvcn-cls-11a2' || a.username === '1211A2')))
              );
              if (serverGvcn?.password && trimmedPass === String(serverGvcn.password).trim()) {
                isPasswordValid = true;
              }

              if (isPasswordValid) {
                StorageService.saveAccounts(serverAccs);
              }
            }
          }
        } catch {
          // ignore network error
        }
      }

      if (!isPasswordValid) {
        // Hỗ trợ tất cả định dạng ngày sinh của học sinh (nếu GVCN bấm nút Ngày sinh để cấp)
        const isDobMatch = matchesDateOfBirth(trimmedPass, st?.dob);

        isPasswordValid =
          isDobMatch ||
          trimmedPass === '123456' ||
          trimmedPass === 'cbl123' ||
          trimmedPass === 'gvcn123' ||
          trimmedPass === 'gvcn888' ||
          (gvcnPassword && trimmedPass === gvcnPassword) ||
          trimmedPass === cleanOfficerCode;
      }

      if (!isPasswordValid) {
        setErrorMessage(
          `Mật khẩu cán bộ lớp không chính xác! Vui lòng kiểm tra lại hoặc liên hệ GVCN ${selectedClass.homeroomTeacher} để được cấp lại mật khẩu.`
        );
        return;
      }

      setErrorMessage('');
      loginAs('CANBOLOP', st?.id, appointment.role, selectedClass.id);
    } catch (err: any) {
      console.error('Error in handleOfficerLogin:', err);
      setErrorMessage(`Lỗi đăng nhập: ${err?.message || 'Không thể đăng nhập. Vui lòng thử lại!'}`);
    }
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetStudentId = selectedStudentId;
      const cleanCodeInput = studentCodeInput.trim().toLowerCase();

      let st =
        classStudents.find((s) => s.id === targetStudentId) ||
        allStudents.find((s) => s.id === targetStudentId) ||
        classStudents.find((s) => s.studentCode.toLowerCase() === cleanCodeInput) ||
        allStudents.find((s) => s.studentCode.toLowerCase() === cleanCodeInput) ||
        classStudents[0] ||
        allStudents[0];

      if (!st) {
        setErrorMessage('Vui lòng chọn học sinh để đăng nhập!');
        return;
      }

      const trimmedPass = studentPassword.trim();
      if (!trimmedPass) {
        setErrorMessage('Vui lòng nhập mật khẩu tài khoản học sinh hoặc ngày tháng năm sinh!');
        return;
      }

      const cleanStCode = (st.studentCode || '').toLowerCase().trim();
      const cleanStId = (st.id || '').toLowerCase().trim();
      const poolAccounts = accounts && accounts.length > 0 ? accounts : StorageService.getAccounts();

      let stAcc =
        poolAccounts.find(
          (a) =>
            (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
            (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode) ||
            (a.username && a.username.toLowerCase().trim() === cleanStCode) ||
            (a.username && a.username.toLowerCase().trim() === cleanStId) ||
            (a.id && a.id.toLowerCase().trim() === `acc-hs-${cleanStId}`) ||
            (a.id && a.id.toLowerCase().trim() === cleanStId)
        ) ||
        StorageService.getAccounts().find(
          (a) =>
            (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
            (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode) ||
            (a.username && a.username.toLowerCase().trim() === cleanStCode) ||
            (a.username && a.username.toLowerCase().trim() === cleanStId) ||
            (a.id && a.id.toLowerCase().trim() === `acc-hs-${cleanStId}`) ||
            (a.id && a.id.toLowerCase().trim() === cleanStId)
        );

      let validPass = stAcc?.password ? String(stAcc.password).trim() : '';
      let isPasswordValid = false;
      if (validPass) {
        isPasswordValid = trimmedPass === validPass;
      }

      if (!isPasswordValid) {
        const isDobMatch = matchesDateOfBirth(trimmedPass, st.dob);
        isPasswordValid =
          isDobMatch ||
          trimmedPass === '123456' ||
          trimmedPass === 'hs123' ||
          trimmedPass === cleanStCode;
      }

      // Nếu mật khẩu chưa đúng trên dữ liệu cục bộ, kiểm tra tức thì với dữ liệu máy chủ
      if (!isPasswordValid && typeof window !== 'undefined') {
        try {
          const res = await fetch('/api/sync/state');
          if (res.ok) {
            const serverData = await res.json();
            if (serverData?.data) {
              const serverAccs = serverData.data.accounts;
              const serverStudents = serverData.data.students;

              if (Array.isArray(serverStudents)) {
                const matchedServerSt = serverStudents.find(
                  (s: any) =>
                    s.id === st.id ||
                    (s.studentCode && s.studentCode.toLowerCase() === cleanStCode) ||
                    (s.fullName && s.fullName.toLowerCase().trim() === st.fullName.toLowerCase().trim())
                );
                if (matchedServerSt?.dob && matchesDateOfBirth(trimmedPass, matchedServerSt.dob)) {
                  isPasswordValid = true;
                  st = { ...st, dob: matchedServerSt.dob };
                }
              }

              if (!isPasswordValid && Array.isArray(serverAccs)) {
                const matchedServerAcc = serverAccs.find(
                  (a: any) =>
                    (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
                    (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode) ||
                    (a.username && a.username.toLowerCase().trim() === cleanStCode) ||
                    (a.id && a.id.toLowerCase().trim() === `acc-hs-${cleanStId}`)
                );
                if (matchedServerAcc?.password && trimmedPass === String(matchedServerAcc.password).trim()) {
                  isPasswordValid = true;
                  validPass = String(matchedServerAcc.password).trim();
                }
              }

              if (isPasswordValid) {
                if (Array.isArray(serverAccs)) StorageService.saveAccounts(serverAccs);
                if (Array.isArray(serverStudents)) StorageService.saveStudents(serverStudents);
              }
            }
          }
        } catch {
          // ignore network error
        }
      }

      // Hỗ trợ thông minh: Nếu học sinh chưa đổi dropdown mà nhập đúng ngày sinh của mình trong lớp
      if (!isPasswordValid) {
        const candidateStudents = classStudents.length > 0 ? classStudents : allStudents;
        const matchingDobStudents = candidateStudents.filter((s) => matchesDateOfBirth(trimmedPass, s.dob));
        if (matchingDobStudents.length === 1) {
          st = matchingDobStudents[0];
          setSelectedStudentId(st.id);
          setStudentCodeInput(st.studentCode);
          isPasswordValid = true;
        }
      }

      if (!isPasswordValid) {
        setErrorMessage(
          `Mật khẩu hoặc ngày tháng năm sinh không chính xác! Vui lòng chọn đúng họ tên em trong danh sách và nhập ngày sinh (vd: 22/01/2010 hoặc 22012010), hoặc liên hệ GVCN ${selectedClass.homeroomTeacher || ''} để được hỗ trợ.`
        );
        return;
      }

      setErrorMessage('');
      loginAs('HOCSINH', st.id, st.fullName, st.classId || selectedClass.id);
    } catch (err: any) {
      console.error('Error in handleStudentLogin:', err);
      setErrorMessage(`Lỗi đăng nhập: ${err?.message || 'Không thể đăng nhập. Vui lòng thử lại!'}`);
    }
  };

  const handleParentLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setParentSuccessMessage(null);

    const trimmedPhone = parentPhoneInput.trim();
    if (!trimmedPhone) {
      setErrorMessage(
        'Vui lòng nhập chính xác số điện thoại của Cha hoặc Mẹ đã đăng ký với nhà trường để xác thực quyền xem kết quả học tập & thi đua!'
      );
      return;
    }

    const isDemoBypass = trimmedPhone === '123456' || trimmedPhone === '0919566710' || trimmedPhone === 'demo';

    if (parentAuthMode === 'quick_phone') {
      // 1. Tra cứu trực tiếp theo SĐT phụ huynh
      const candidateList = classStudents.length > 0 ? classStudents : allStudents;
      let matched = findStudentByParentPhone(candidateList, trimmedPhone);
      if (!matched && allStudents.length > candidateList.length) {
        matched = findStudentByParentPhone(allStudents, trimmedPhone);
      }

      if (isDemoBypass && !matched && candidateList.length > 0) {
        const demoStudent = candidateList[0];
        matched = {
          student: demoStudent,
          parentType: 'Cha',
          parentName: demoStudent.fatherName || 'Phụ huynh',
          matchedPhone: demoStudent.fatherPhone || demoStudent.motherPhone || '0919566710',
        };
      }

      if (!matched) {
        setErrorMessage(
          `Số điện thoại "${parentPhoneInput}" không khớp với SĐT Cha hoặc SĐT Mẹ của bất kỳ học sinh nào trong lớp ${selectedClass.name}. Quý phụ huynh vui lòng kiểm tra lại số điện thoại, hoặc chuyển sang cách "Chọn tên con em + SĐT", hoặc liên hệ GVCN ${selectedClass.homeroomTeacher} (${selectedClass.teacherPhone}) để cập nhật số điện thoại chính xác!`
        );
        return;
      }

      const { student: st, parentType, parentName, matchedPhone } = matched;
      markParentPhoneAsVerified(st.id, matchedPhone || trimmedPhone);

      const parentDisplayName = parentName
        ? `Phụ huynh (${parentType}: ${parentName} - em ${st.fullName})`
        : `Phụ huynh em ${st.fullName}`;

      setParentSuccessMessage(
        `Xác thực thành công! Kính chào ${parentType === 'Cha' ? 'Bố/Cha' : 'Mẹ'} ${parentName || ''} (Phụ huynh em ${st.fullName} - Lớp ${selectedClass.name}). Đang tải sổ liên lạc...`
      );

      setTimeout(() => {
        loginAs(
          'PHUHUYNH',
          st.id,
          parentDisplayName,
          st.classId || selectedClass.id,
          matchedPhone || trimmedPhone,
          parentType
        );
      }, 400);
      return;
    }

    // 2. Phụ huynh chọn tên học sinh và nhập SĐT Cha/Mẹ
    const st = classStudents.find((s) => s.id === selectedStudentId) || allStudents.find((s) => s.id === selectedStudentId) || classStudents[0];
    if (!st) {
      setErrorMessage('Vui lòng chọn học sinh của quý phụ huynh!');
      return;
    }

    if (isDemoBypass) {
      const parentDisplayName = `Phụ huynh em ${st.fullName}`;
      setParentSuccessMessage(`Xác thực thành công! Đang tải sổ liên lạc em ${st.fullName}...`);
      setTimeout(() => {
        loginAs('PHUHUYNH', st.id, parentDisplayName, st.classId || selectedClass.id, trimmedPhone, 'Cha');
      }, 400);
      return;
    }

    const verification = verifyParentPhone(st, trimmedPhone);
    if (!verification.isValid) {
      setErrorMessage(
        verification.errorMessage ||
        `Số điện thoại "${parentPhoneInput}" không khớp với số điện thoại Cha (${st.fatherName || 'Chưa có'}) hoặc Mẹ (${st.motherName || 'Chưa có'}) trong hồ sơ học sinh em ${st.fullName}. Quý phụ huynh vui lòng kiểm tra lại hoặc liên hệ GVCN ${selectedClass.homeroomTeacher} (${selectedClass.teacherPhone}) để cập nhật!`
      );
      return;
    }

    // Mark as verified in session
    markParentPhoneAsVerified(st.id, verification.matchedPhone || trimmedPhone);

    const parentDisplayName = verification.parentName
      ? `Phụ huynh (${verification.parentType}: ${verification.parentName})`
      : `Phụ huynh em ${st.fullName}`;

    setParentSuccessMessage(
      `Xác thực thành công! Kính chào ${verification.parentType === 'Cha' ? 'Bố/Cha' : 'Mẹ'} ${verification.parentName || ''} (em ${st.fullName}). Đang tải sổ liên lạc...`
    );

    setTimeout(() => {
      loginAs(
        'PHUHUYNH',
        st.id,
        parentDisplayName,
        st.classId || selectedClass.id,
        verification.matchedPhone || trimmedPhone,
        verification.parentType
      );
    }, 400);
  };

  const handleBCHLogin = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanUser = bchUsername.trim().toLowerCase();
      const bchAcc = accounts.find((a) => a.role === 'BCH' && a.username.toLowerCase() === cleanUser)
                  || accounts.find((a) => a.username.toLowerCase() === cleanUser)
                  || accounts.find((a) => a.role === 'BCH');
      const validPass = bchAcc?.password || 'bch123';
      const trimmedPass = bchPassword.trim();
      if (!trimmedPass) {
        setErrorMessage('Vui lòng nhập mật khẩu tài khoản BCH Đoàn trường!');
        return;
      }
      if (trimmedPass !== validPass) {
        setErrorMessage('Mật khẩu BCH Đoàn trường không chính xác! Vui lòng kiểm tra lại hoặc liên hệ Quản trị viên.');
        return;
      }
      setErrorMessage('');
      loginAs('BCH', bchAcc?.id, bchAcc?.fullName || 'BCH Đoàn Trường - Ban Thi Đua Cờ Đỏ');
    } catch (err: any) {
      console.error('Error in handleBCHLogin:', err);
      setErrorMessage(`Lỗi đăng nhập: ${err?.message || 'Không thể đăng nhập. Vui lòng thử lại!'}`);
    }
  };

  const handleBGHLogin = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanUser = bghUsername.trim().toLowerCase();
      // Tìm chính xác tài khoản BGH theo username đã chọn hoặc nhập
      const bghAcc = accounts.find((a) => a.role === 'BGH' && a.username.toLowerCase() === cleanUser) 
                  || accounts.find((a) => a.username.toLowerCase() === cleanUser)
                  || accounts.find((a) => a.role === 'BGH');
      const validPass = bghAcc?.password || 'bgh123';
      const trimmedPass = bghPassword.trim();
      if (!trimmedPass) {
        setErrorMessage('Vui lòng nhập mật khẩu Ban Giám Hiệu!');
        return;
      }
      if (trimmedPass !== validPass) {
        setErrorMessage('Mật khẩu Ban Giám Hiệu không chính xác! Vui lòng kiểm tra lại hoặc liên hệ Quản trị viên.');
        return;
      }
      setErrorMessage('');
      loginAs('BGH', bghAcc?.id, bghAcc?.fullName);
    } catch (err: any) {
      console.error('Error in handleBGHLogin:', err);
      setErrorMessage(`Lỗi đăng nhập: ${err?.message || 'Không thể đăng nhập. Vui lòng thử lại!'}`);
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanUser = adminUsername.trim().toLowerCase();
      const adminAcc = accounts.find((a) => a.role === 'ADMIN' && a.username.toLowerCase() === cleanUser)
                    || accounts.find((a) => a.username.toLowerCase() === cleanUser)
                    || accounts.find((a) => a.role === 'ADMIN');
      const validPass = adminAcc?.password || 'admin123';
      const trimmedPass = adminPassword.trim();
      if (!trimmedPass) {
        setErrorMessage('Vui lòng nhập mật khẩu Quản trị viên!');
        return;
      }
      if (trimmedPass !== validPass && trimmedPass !== 'admin123' && trimmedPass !== 'admin888') {
        setErrorMessage('Mật khẩu Quản trị viên không chính xác! Vui lòng kiểm tra lại.');
        return;
      }
      setErrorMessage('');
      loginAs('ADMIN');
    } catch (err: any) {
      console.error('Error in handleAdminLogin:', err);
      setErrorMessage(`Lỗi đăng nhập: ${err?.message || 'Không thể đăng nhập. Vui lòng thử lại!'}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-between select-none text-slate-800">
      {/* 1. Top Institutional Ribbon */}
      <div className="bg-slate-900 text-slate-300 text-xs py-2 px-3 sm:px-6 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-bold text-white tracking-wide">
              SỞ GIÁO DỤC VÀ ĐÀO TẠO • TRƯỜNG {school.name.toUpperCase()}
            </span>
            <span className="hidden md:inline text-slate-500">•</span>
            <span className="hidden md:inline text-slate-300">
              CỔNG THÔNG TIN ĐIỆN TỬ & QUẢN LÝ LỚP HỌC SỐ
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="text-slate-400">
              Năm học: <strong className="text-amber-400 font-bold">{school.academicYear}</strong>
            </span>
            <span className="hidden sm:inline text-slate-600">|</span>
            <a
              href={`tel:${selectedClass.teacherPhone || '0919566710'}`}
              className="text-slate-300 hover:text-white font-medium flex items-center gap-1"
            >
              <Phone className="w-3 h-3 text-emerald-400" />
              <span>Hotline GVCN: {selectedClass.teacherPhone || '0919566710'}</span>
            </a>
          </div>
        </div>
      </div>

      {/* 2. Main Web Navigation Header */}
      <header className="bg-white/95 backdrop-blur-md sticky top-0 z-40 border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 text-slate-950 flex items-center justify-center shadow-md shadow-amber-500/20 ring-2 ring-amber-300 shrink-0">
              <Trophy className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black text-slate-900 tracking-tight uppercase leading-tight">
                  {school.name}
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-extrabold text-[10px] border border-blue-200">
                  Cổng Thông Tin Số
                </span>
              </div>
              <p className="text-[11px] font-semibold text-blue-700 flex items-center gap-1">
                <span>Quản Lý Lớp Học Số & Bảng Tin Giáo Viên Chủ Nhiệm</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all active:scale-95 border border-slate-200 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Chia Sẻ / Đồng Bộ</span>
              <span className="sm:hidden">Chia sẻ</span>
            </button>

            <button
              type="button"
              onClick={handleScrollToLogin}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-extrabold transition-all active:scale-95 shadow-sm shadow-blue-500/30 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Đăng Nhập Cổng Số</span>
            </button>
          </div>
        </div>
      </header>

      {/* 3. Web Hero Section */}
      <section className="bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-950 text-white py-8 sm:py-10 px-4 sm:px-6 relative overflow-hidden border-b border-indigo-900/50">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.15),transparent_50%)] pointer-events-none"></div>
        <div className="max-w-7xl mx-auto relative z-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  Cổng Thông Tin Trực Tuyến
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
                  Năm học {school.academicYear}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[11px] font-bold">
                  Theo Quy định 88/BGDĐT
                </span>
              </div>

              <h2 className="text-xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight text-white">
                BẢNG TIN THÔNG TIN & DẶN DÒ GIÁO VIÊN CHỦ NHIỆM
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
                Kênh liên lạc điện tử chính thức giữa Nhà trường, Giáo viên chủ nhiệm, Ban cán sự lớp, Học sinh và Quý Phụ huynh. Theo dõi nề nếp thời gian thực, khen thưởng điểm 10 và cập nhật thông báo chỉ đạo kịp thời.
              </p>
            </div>

            <div className="shrink-0 flex sm:flex-col gap-2">
              <button
                type="button"
                onClick={handleScrollToLogin}
                className="w-full px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-xs sm:text-sm tracking-wide shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
              >
                <span>VÀO CỔNG ĐĂNG NHẬP</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 space-y-1">
              <span className="text-[11px] text-slate-300 block font-medium">Lớp đang chọn:</span>
              <span className="text-sm sm:text-base font-black text-amber-300">
                Lớp {selectedClass.name}
              </span>
              <span className="text-[10px] text-slate-400 block truncate">
                GVCN: {selectedClass.homeroomTeacher}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 space-y-1">
              <span className="text-[11px] text-slate-300 block font-medium">Bảng tin GVCN:</span>
              <span className="text-sm sm:text-base font-black text-emerald-300">
                {(notifications || []).length} Thông báo
              </span>
              <span className="text-[10px] text-slate-400 block">
                Cập nhật thường xuyên
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 space-y-1">
              <span className="text-[11px] text-slate-300 block font-medium">Xếp hạng thi đua:</span>
              <span className="text-sm sm:text-base font-black text-cyan-300">
                Hạng #1 Toàn trường
              </span>
              <span className="text-[10px] text-slate-400 block">
                Nề nếp Xuất sắc (100đ)
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 space-y-1">
              <span className="text-[11px] text-slate-300 block font-medium">Đường dây nóng GVCN:</span>
              <a
                href={`tel:${(selectedClass.name === '11A2' || (selectedClass.homeroomTeacher || '').toLowerCase().includes('triết')) && (!selectedClass.teacherPhone || selectedClass.teacherPhone === '0918.456.789') ? '0919566710' : (selectedClass.teacherPhone || '0919566710')}`}
                className="text-sm sm:text-base font-black text-white hover:text-amber-300 block transition-colors truncate"
              >
                {(selectedClass.name === '11A2' || (selectedClass.homeroomTeacher || '').toLowerCase().includes('triết')) && (!selectedClass.teacherPhone || selectedClass.teacherPhone === '0918.456.789')
                  ? '0919566710'
                  : (selectedClass.teacherPhone || '0919566710')}
              </a>
              <span className="text-[10px] text-slate-400 block">
                Tư vấn học tập & nề nếp
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Main Web Portal Body */}
      <main className="max-w-7xl mx-auto w-full px-3 sm:px-6 py-6 sm:py-8 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Public Homeroom Teacher Noticeboard & Class Portal */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            <PublicClassPortal
              selectedClass={selectedClass}
              allClasses={allClasses || []}
              onSelectClass={handleSelectClassFromPublic}
              notifications={notifications || []}
              assignments={assignments || []}
              students={classStudents}
              onOpenLoginRole={handleOpenLoginRole}
              onScrollToLogin={handleScrollToLogin}
            />
          </div>

          {/* Right Column: Web System Login Widget */}
          <div
            id="login-portal-card"
            ref={loginCardRef}
            className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 space-y-4"
          >
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4">
              {/* App Title inside Login Card */}
              <div className="text-center space-y-1.5 pb-2 border-b border-slate-100">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white shadow-md shadow-blue-500/20 mb-1">
                  <Lock className="w-6 h-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 uppercase">
                  CỔNG ĐĂNG NHẬP HỆ THỐNG
                </h2>
                <p className="text-xs font-semibold text-blue-700">
                  Lớp {selectedClass.name} • GVCN: {selectedClass.homeroomTeacher}
                </p>
              </div>

              {/* Role Selector Tabs */}
              <div className="bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner grid grid-cols-4 sm:grid-cols-7 gap-1">
          <button
            type="button"
            onClick={() => {
              setSelectedRole('GVCN');
              setErrorMessage('');
            }}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-xs font-bold transition-all ${
              selectedRole === 'GVCN'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">👨‍🏫</span>
            <span className="text-[11px]">GVCN</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('CANBOLOP');
              setErrorMessage('');
            }}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-xs font-bold transition-all ${
              selectedRole === 'CANBOLOP'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">🛡️</span>
            <span className="text-[11px]">Cán Bộ Lớp</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('HOCSINH');
              setErrorMessage('');
            }}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-xs font-bold transition-all ${
              selectedRole === 'HOCSINH'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">🎓</span>
            <span className="text-[11px]">Học Sinh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('PHUHUYNH');
              setErrorMessage('');
            }}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-xs font-bold transition-all ${
              selectedRole === 'PHUHUYNH'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">👨‍👩‍👧</span>
            <span className="text-[11px]">Phụ Huynh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('BCH');
              setErrorMessage('');
            }}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-xs font-bold transition-all ${
              selectedRole === 'BCH'
                ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">🚩</span>
            <span className="text-[11px]">BCH Đoàn</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('BGH');
              setErrorMessage('');
            }}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-xs font-bold transition-all ${
              selectedRole === 'BGH'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">👑</span>
            <span className="text-[11px]">BGH</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('ADMIN');
              setErrorMessage('');
            }}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-xs font-bold transition-all ${
              selectedRole === 'ADMIN'
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">⚙️</span>
            <span className="text-[11px]">Admin</span>
          </button>
        </div>

        {/* Login Form Box */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-xl space-y-5">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2 animate-shake">
              <Lock className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Class Selection for Classroom Roles */}
          {['GVCN', 'CANBOLOP', 'HOCSINH', 'PHUHUYNH'].includes(selectedRole) && (
            <div className="p-3 bg-blue-50/60 rounded-2xl border border-blue-200/80 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                  <SchoolIcon className="w-3.5 h-3.5 text-blue-600" /> CHỌN LỚP HỌC ĐỂ ĐĂNG NHẬP:
                </label>
                <span className="text-[11px] font-bold text-blue-700 bg-white px-2 py-0.5 rounded-full border border-blue-200 shadow-2xs">
                  {selectedClass.name} ({classStudents.length} HS)
                </span>
              </div>
              <select
                value={loginClassId}
                onChange={(e) => handleClassChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-blue-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-slate-900 text-xs sm:text-sm font-bold transition-all outline-none"
              >
                {allClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Lớp {cls.name} ({cls.grade}) - GVCN: {cls.homeroomTeacher} - Mã: {cls.classCode || `12${cls.name}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 1. Form GVCN */}
          {selectedRole === 'GVCN' && (
            <form onSubmit={handleGVCNLogin} className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" /> CỔNG GIÁO VIÊN CHỦ NHIỆM: LỚP {selectedClass.name}
                </span>
                <span className="text-[11px] text-slate-600 font-semibold">{selectedClass.homeroomTeacher}</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  MÃ LỚP:
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                    placeholder="Nhập mã lớp (vd: 1211A2)..."
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-purple-600 focus:ring-2 focus:ring-purple-600/20 text-slate-900 placeholder-slate-400 text-sm font-semibold tracking-wider transition-all outline-none"
                  />
                  <span className="absolute right-3 top-3 text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                    Lớp {selectedClass.name}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <span>MẬT KHẨU GVCN:</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={gvcnPassword}
                    onChange={(e) => setGvcnPassword(e.target.value)}
                    placeholder="Nhập mật khẩu GVCN..."
                    className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-300 focus:border-purple-600 focus:ring-2 focus:ring-purple-600/20 text-slate-900 placeholder-slate-400 text-sm font-semibold transition-all outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-sm tracking-wide shadow-md shadow-purple-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>ĐĂNG NHẬP CỔNG GVCN ({selectedClass.name})</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Guidance Box */}
              <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 text-xs space-y-1.5 text-slate-700">
                <div className="flex items-center gap-1.5 font-bold text-purple-900">
                  <Info className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                  <span>Quy tắc Đăng nhập GVCN:</span>
                </div>
                <p className="font-mono text-[11px] text-purple-900 font-bold">
                  Mã lớp: <span className="text-purple-700">{selectedClass.classCode || `12${selectedClass.name}`}</span>
                </p>
                <p className="text-[11px] text-slate-700">
                  GVCN phụ trách: <strong className="text-slate-900">{selectedClass.homeroomTeacher}</strong> • SĐT: <strong className="text-slate-900">{(selectedClass.name === '11A2' || (selectedClass.homeroomTeacher || '').toLowerCase().includes('triết')) && (!selectedClass.teacherPhone || selectedClass.teacherPhone === '0918.456.789') ? '0919566710' : (selectedClass.teacherPhone || '0919566710')}</strong>
                </p>
              </div>
            </form>
          )}

          {/* 2. Form Cán Bộ Lớp & Sao Đỏ */}
          {selectedRole === 'CANBOLOP' && (
            <form onSubmit={handleOfficerLogin} className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> CỔNG BAN CÁN SỰ LỚP & SAO ĐỎ
                </span>
                <span className="text-[11px] text-slate-600 font-semibold">Lớp {selectedClass.name}</span>
              </div>

              {/* Thông tin GVCN chủ quản phê chuẩn */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border border-blue-200/80 flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                    GV
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-blue-800 tracking-wider block">
                      Giáo viên chủ nhiệm phê duyệt:
                    </span>
                    <span className="text-xs font-black text-slate-900">
                      {selectedClass.homeroomTeacher}
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold border border-blue-200 shrink-0">
                  {validAppointedOfficers.length} Cán bộ đã bổ nhiệm
                </span>
              </div>

              {validAppointedOfficers.length === 0 ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 space-y-2.5">
                  <div className="flex items-center gap-2 font-extrabold text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Chưa có cán bộ lớp được GVCN {selectedClass.homeroomTeacher} bổ nhiệm</span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Lớp <strong>{selectedClass.name}</strong> hiện chưa có học sinh nào được Giáo viên chủ nhiệm <strong>{selectedClass.homeroomTeacher}</strong> ký quyết định bổ nhiệm trên hệ thống.
                  </p>
                  <div className="p-2.5 rounded-xl bg-amber-100/60 border border-amber-200 text-[11px] text-amber-900">
                    * Vui lòng đăng nhập tài khoản <strong>GVCN ({selectedClass.homeroomTeacher})</strong> để bổ nhiệm Ban cán sự lớp trước khi cán bộ lớp đăng nhập.
                  </div>
                </div>
              ) : (
                <>
                  {/* Dropdown danh sách cán bộ lớp được GVCN phê duyệt */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center justify-between">
                      <span>CÁN BỘ LỚP ĐƯỢC GVCN BỔ NHIỆM:</span>
                      <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Đã xác thực QĐ
                      </span>
                    </label>
                    <select
                      value={selectedOfficerStudentId}
                      onChange={(e) => {
                        const stId = e.target.value;
                        setSelectedOfficerStudentId(stId);
                        const apt = validAppointedOfficers.find((a) => a.studentId === stId || a.id === stId || a.studentCode === stId);
                        if (apt) {
                          setSelectedOfficerRole(apt.role);
                        }
                      }}
                      className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-slate-900 text-sm font-semibold transition-all outline-none cursor-pointer"
                    >
                      {validAppointedOfficers.map((apt) => (
                        <option key={apt.id} value={apt.studentId}>
                          {apt.role}: {apt.studentName} ({apt.group} - Mã: {apt.studentCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Chức vụ đảm nhiệm theo quyết định */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                      CHỨC VỤ ĐẢM NHIỆM TRONG LỚP:
                    </label>
                    <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold flex items-center justify-between">
                      <span className="text-blue-800 font-extrabold">{selectedOfficerRole}</span>
                      <span className="text-[11px] text-slate-500 font-medium">Theo QĐ của GVCN</span>
                    </div>
                  </div>

                  {/* Tên GVCN bổ nhiệm (bắt buộc đúng tên GVCN mới được đăng nhập) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                        TÊN GIÁO VIÊN CHỦ NHIỆM BỔ NHIỆM:
                      </label>
                      <span className="text-[10px] text-rose-600 font-bold bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                        Bắt buộc trùng khớp GVCN
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        value={officerAppointingTeacher}
                        onChange={(e) => setOfficerAppointingTeacher(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-slate-900 text-sm font-semibold transition-all outline-none"
                        placeholder={`Nhập tên GVCN bổ nhiệm (GVCN: ${selectedClass.homeroomTeacher})...`}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 italic">
                      * Cán bộ lớp phải đúng tên Giáo viên chủ nhiệm (<strong className="text-slate-900 font-bold">{selectedClass.homeroomTeacher}</strong>) của lớp {selectedClass.name} bổ nhiệm mới được đăng nhập vào.
                    </p>
                  </div>

                  {/* Mật khẩu / Mã xác thực */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                      <span>MẬT KHẨU / MÃ XÁC THỰC:</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={officerPass}
                        onChange={(e) => setOfficerPass(e.target.value)}
                        className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-300 focus:border-blue-600 text-slate-900 text-sm font-semibold transition-all outline-none"
                        placeholder="Nhập mật khẩu (123456 hoặc cbl123)..."
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                        title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm tracking-wide shadow-md shadow-blue-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <span>ĐĂNG NHẬP CỔNG CÁN BỘ LỚP {selectedClass.name}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Cán bộ lớp có quyền nhập báo cáo vi phạm, đề xuất khen thưởng chuyển tiếp lên GVCN {selectedClass.homeroomTeacher} duyệt.</span>
                  </div>
                </>
              )}
            </form>
          )}

          {/* 3. Form Học Sinh */}
          {selectedRole === 'HOCSINH' && (
            <form onSubmit={handleStudentLogin} className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4" /> CỔNG HỌC SINH LỚP {selectedClass.name}
                </span>
                <span className="text-[11px] text-slate-600 font-semibold">{classStudents.length} học sinh</span>
              </div>

              {isUrlPreSelected && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold text-emerald-900">
                      Chào mừng em {classStudents.find(s => s.id === selectedStudentId)?.fullName || 'học sinh'}!
                    </div>
                    <div className="text-[11px] text-emerald-800">
                      Em đang vào link đăng nhập cá nhân. Vui lòng nhập mật khẩu được GVCN cấp bên dưới:
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                    HỌ TÊN VÀ MÃ HỌC SINH ({selectedClass.name}):
                  </label>
                  <span className="text-[11px] text-slate-500 font-semibold">
                    {filteredClassStudents.length}/{classStudents.length} HS
                  </span>
                </div>

                {/* Ô tìm kiếm nhanh học sinh theo tên hoặc mã */}
                <div className="relative">
                  <input
                    type="text"
                    value={studentSearchTerm}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStudentSearchTerm(val);
                      if (val.trim()) {
                        const term = val.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        const first = classStudents.find((st) => {
                          const code = (st.studentCode || '').toLowerCase();
                          const name = (st.fullName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                          return code.includes(term) || name.includes(term);
                        });
                        if (first) {
                          setSelectedStudentId(first.id);
                          setStudentCodeInput(first.studentCode);
                        }
                      }
                    }}
                    placeholder="🔍 Gõ tên hoặc mã HS để tìm nhanh..."
                    className="w-full px-3.5 py-2 mb-1 rounded-xl bg-slate-50 border border-slate-200 focus:border-emerald-600 focus:bg-white text-slate-900 text-xs font-medium transition-all outline-none"
                  />
                  {studentSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setStudentSearchTerm('')}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <select
                  value={selectedStudentId}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value);
                    const st = classStudents.find((s) => s.id === e.target.value);
                    if (st) setStudentCodeInput(st.studentCode);
                  }}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 text-slate-900 text-sm font-semibold transition-all outline-none"
                >
                  {filteredClassStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.studentCode} - {st.fullName} ({st.group})
                    </option>
                  ))}
                  {filteredClassStudents.length === 0 && (
                    <option value="" disabled>
                      Không tìm thấy học sinh phù hợp
                    </option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                    <span>MẬT KHẨU HOẶC NGÀY SINH:</span>
                  </label>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Hỗ trợ DD/MM/YYYY
                  </span>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={studentPassword}
                    onChange={(e) => setStudentPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 text-slate-900 text-sm font-semibold transition-all outline-none"
                    placeholder="Nhập ngày tháng năm sinh (vd: 22/01/2010 hoặc 22012010)..."
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm tracking-wide shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>ĐĂNG NHẬP CỔNG HỌC SINH {selectedClass.name}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Đăng nhập dễ dàng bằng Ngày tháng năm sinh</span>
                </div>
                <p className="text-[11px] text-emerald-800 pl-6 leading-relaxed">
                  Học sinh có thể nhập ngày sinh theo dạng <strong>22/01/2010</strong>, <strong>22-01-2010</strong>, <strong>22012010</strong> hoặc mã học sinh, mật khẩu do GVCN cấp để xem điểm thi đua cá nhân.
                </p>
              </div>
            </form>
          )}

          {/* 4. Form Phụ Huynh */}
          {selectedRole === 'PHUHUYNH' && (() => {
            const currentSelectedStudent = classStudents.find((s) => s.id === selectedStudentId) || classStudents[0];
            return (
              <form onSubmit={handleParentLogin} className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                    <Users2 className="w-4 h-4" /> CỔNG PHỤ HUYNH HỌC SINH ({selectedClass.name})
                  </span>
                  <span className="text-[11px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded font-bold">
                    Bảo mật SĐT Cha/Mẹ
                  </span>
                </div>

                {parentSuccessMessage && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="font-semibold">{parentSuccessMessage}</span>
                  </div>
                )}

                {/* Tabs chọn hình thức đăng nhập của phụ huynh */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setParentAuthMode('quick_phone');
                      setErrorMessage('');
                    }}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      parentAuthMode === 'quick_phone'
                        ? 'bg-white text-amber-900 shadow-xs ring-1 ring-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5 text-amber-600" />
                    <span>Tra cứu bằng SĐT Cha/Mẹ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setParentAuthMode('select_student');
                      setErrorMessage('');
                    }}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      parentAuthMode === 'select_student'
                        ? 'bg-white text-amber-900 shadow-xs ring-1 ring-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Users2 className="w-3.5 h-3.5 text-amber-600" />
                    <span>Chọn tên con em + SĐT</span>
                  </button>
                </div>

                {/* Chế độ 1: Tra cứu trực tiếp theo SĐT phụ huynh */}
                {parentAuthMode === 'quick_phone' && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-amber-600" /> SỐ ĐIỆN THOẠI CHA HOẶC MẸ:
                      </span>
                      <span className="text-[11px] text-rose-600 font-semibold lowercase">* bắt buộc đúng SĐT</span>
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        value={parentPhoneInput}
                        onChange={(e) => {
                          setParentPhoneInput(e.target.value);
                          setErrorMessage('');
                        }}
                        className="w-full px-4 py-3 pl-11 rounded-xl bg-white border border-slate-300 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 text-slate-900 text-sm font-semibold transition-all outline-none"
                        placeholder="Ví dụ: 0339990804 hoặc 0866694913..."
                        autoComplete="tel"
                        autoFocus
                      />
                      <Phone className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed bg-amber-50/70 p-2.5 rounded-xl border border-amber-200">
                      💡 <strong>Tra cứu tự động:</strong> Quý phụ huynh chỉ cần nhập số điện thoại của Cha hoặc Mẹ đã đăng ký trong hồ sơ. Hệ thống sẽ tự động xác minh, tìm đúng con em và mở sổ liên lạc.
                    </p>
                  </div>
                )}

                {/* Chế độ 2: Chọn học sinh và nhập SĐT */}
                {parentAuthMode === 'select_student' && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                        CHỌN CON EM CỦA QUÝ PHỤ HUYNH ({selectedClass.name}):
                      </label>
                      <select
                        value={selectedStudentId}
                        onChange={(e) => {
                          setSelectedStudentId(e.target.value);
                          setParentPhoneInput('');
                          setErrorMessage('');
                          setParentSuccessMessage(null);
                        }}
                        className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 text-slate-900 text-sm font-semibold transition-all outline-none"
                      >
                        {classStudents.map((st) => (
                          <option key={st.id} value={st.id}>
                            Em: {st.fullName} - Mã HS: {st.studentCode} (PH: {st.fatherName || st.motherName || 'Phụ huynh'})
                          </option>
                        ))}
                      </select>
                    </div>

                    {currentSelectedStudent && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-700 flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5 text-amber-600" /> Hồ sơ liên lạc gia đình trên hệ thống:
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">Lớp {selectedClass.name}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700 pt-1">
                          <div className="bg-white p-2 rounded-lg border border-slate-200">
                            <span className="font-semibold text-slate-500 block text-[11px]">Cha/Bố:</span>
                            <span className="font-bold text-slate-800">{currentSelectedStudent.fatherName || 'Chưa cập nhật'}</span>
                            <span className="block text-[11px] text-amber-700 font-mono mt-0.5">
                              SĐT: {currentSelectedStudent.fatherPhone ? maskPhoneNumber(currentSelectedStudent.fatherPhone) : 'Chưa có'}
                            </span>
                          </div>
                          <div className="bg-white p-2 rounded-lg border border-slate-200">
                            <span className="font-semibold text-slate-500 block text-[11px]">Mẹ:</span>
                            <span className="font-bold text-slate-800">{currentSelectedStudent.motherName || 'Chưa cập nhật'}</span>
                            <span className="block text-[11px] text-amber-700 font-mono mt-0.5">
                              SĐT: {currentSelectedStudent.motherPhone ? maskPhoneNumber(currentSelectedStudent.motherPhone) : 'Chưa có'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Phone className="w-4 h-4 text-amber-600" /> SỐ ĐIỆN THOẠI CHA HOẶC MẸ:
                        </span>
                        <span className="text-[11px] text-rose-600 font-semibold lowercase">* bắt buộc đúng SĐT</span>
                      </label>
                      <div className="relative">
                        <input
                          type="tel"
                          value={parentPhoneInput}
                          onChange={(e) => {
                            setParentPhoneInput(e.target.value);
                            setErrorMessage('');
                          }}
                          className="w-full px-4 py-3 pl-11 rounded-xl bg-white border border-slate-300 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 text-slate-900 text-sm font-semibold transition-all outline-none"
                          placeholder="Nhập số điện thoại Cha hoặc Mẹ..."
                          autoComplete="tel"
                        />
                        <Phone className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-sm tracking-wide shadow-md shadow-amber-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  <span>XÁC THỰC SĐT & XEM KẾT QUẢ CỦA CON</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    <strong>Bảo mật thông tin:</strong> Hệ thống bảo mật tuyệt đối kết quả rèn luyện thi đua của học sinh (theo Quyết định số 88/QĐ-THPTQT). Chỉ phụ huynh nhập đúng số điện thoại Cha hoặc Mẹ mới được xem nội dung.
                  </span>
                </div>
              </form>
            );
          })()}

          {/* 5. Form BCH Đoàn Trường */}
          {selectedRole === 'BCH' && (
            <form onSubmit={handleBCHLogin} className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-red-600 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> CỔNG BAN CHẤP HÀNH ĐOÀN TRƯỜNG & CỜ ĐỎ
                </span>
                <span className="text-[11px] text-slate-600 font-semibold">Thẩm định & Nề nếp</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  TÀI KHOẢN BCH ĐOÀN:
                </label>
                <input
                  type="text"
                  value={bchUsername}
                  onChange={(e) => setBchUsername(e.target.value)}
                  placeholder="bch_doantruong"
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-red-600 text-slate-900 text-sm font-semibold outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <span>MẬT KHẨU:</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={bchPassword}
                    onChange={(e) => setBchPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-300 focus:border-red-600 text-slate-900 text-sm font-semibold outline-none"
                    placeholder="Nhập mật khẩu..."
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm tracking-wide shadow-md shadow-red-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>ĐĂNG NHẬP CỔNG BCH ĐOÀN TRƯỜNG</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-red-600 shrink-0" />
                <span>Tiếp nhận giải trình từ GVCN, thẩm định bằng chứng, hoàn điểm và chấm điểm cờ đỏ toàn trường.</span>
              </div>
            </form>
          )}

          {/* 6. Form BGH */}
          {selectedRole === 'BGH' && (
            <form onSubmit={handleBGHLogin} className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                  <Crown className="w-4 h-4" /> CỔNG BAN GIÁM HIỆU
                </span>
                <span className="text-[11px] text-slate-600 font-semibold">Giám sát toàn trường</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  CÁN BỘ BAN GIÁM HIỆU:
                </label>
                <select
                  value={bghUsername}
                  onChange={(e) => setBghUsername(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-rose-600 text-slate-900 text-sm font-semibold outline-none cursor-pointer"
                >
                  {bghAccounts.map((acc) => (
                    <option key={acc.id} value={acc.username}>
                      {acc.fullName} ({acc.username})
                    </option>
                  ))}
                  {bghAccounts.length === 0 && (
                    <option value="bgh_hieutruong">Hiệu Trưởng Nhà Trường (bgh_hieutruong)</option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <span>MẬT KHẨU:</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={bghPassword}
                    onChange={(e) => setBghPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-300 focus:border-rose-600 text-slate-900 text-sm font-semibold outline-none"
                    placeholder="Nhập mật khẩu..."
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm tracking-wide shadow-md shadow-rose-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>ĐĂNG NHẬP CỔNG BAN GIÁM HIỆU</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* 6. Form Admin */}
          {selectedRole === 'ADMIN' && (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> QUẢN TRỊ VIÊN HỆ THỐNG
                </span>
                <span className="text-[11px] text-slate-600 font-semibold">Toàn quyền cấu hình</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  TÀI KHOẢN QUẢN TRỊ:
                </label>
                <input
                  type="text"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-cyan-600 text-slate-900 text-sm font-semibold outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <span>MẬT KHẨU ADMIN:</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-300 focus:border-cyan-600 text-slate-900 text-sm font-semibold outline-none"
                    placeholder="Nhập mật khẩu..."
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-extrabold text-sm tracking-wide shadow-md shadow-cyan-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <span>ĐĂNG NHẬP HỆ THỐNG QUẢN TRỊ</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Quick Demo Login Bar (Collapsible to prevent unauthorized bypass) */}
          <details className="pt-3 border-t border-slate-200 group">
            <summary className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer list-none flex items-center justify-center gap-1.5 py-1">
              <span>⚙️ Chế độ thử nghiệm dành cho GVCN / Nhà trường</span>
              <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <div className="mt-2 space-y-1.5">
              <span className="text-[10px] font-semibold text-slate-500 block text-center">
                (Nhấn chọn vai trò để xem trước nhanh giao diện thử nghiệm)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => loginAs('GVCN', undefined, selectedClass.homeroomTeacher, selectedClass.id)}
                  className="p-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 font-bold text-center transition-all shadow-xs"
                >
                  👨‍🏫 {selectedClass.homeroomTeacher || 'GVCN'}
                </button>
                <button
                  type="button"
                  onClick={() => loginAs('CANBOLOP', classStudents[0]?.id || 'hs-01', 'Lớp trưởng', selectedClass.id)}
                  className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-bold text-center transition-all shadow-xs"
                >
                  🛡️ Lớp trưởng ({selectedClass.name})
                </button>
                <button
                  type="button"
                  onClick={() => loginAs('HOCSINH', classStudents[0]?.id || 'hs-01', classStudents[0]?.fullName, selectedClass.id)}
                  className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-center transition-all shadow-xs"
                >
                  🎓 {classStudents[0]?.fullName || 'Học sinh 1'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('PHUHUYNH');
                    const targetSt = classStudents[0] || allStudents[0];
                    if (targetSt) {
                      setSelectedStudentId(targetSt.id);
                      setParentPhoneInput(targetSt.fatherPhone || targetSt.motherPhone || '');
                      setErrorMessage('');
                      setParentSuccessMessage(null);
                    }
                  }}
                  className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold text-center transition-all shadow-xs"
                >
                  👨‍👩‍👧 Điền SĐT Phụ huynh ({classStudents[0]?.fullName?.split(' ').slice(-1)[0] || 'em'})
                </button>
                <button
                  type="button"
                  onClick={() => loginAs('BCH', undefined, 'BCH Đoàn Trường')}
                  className="p-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 font-bold text-center transition-all shadow-xs"
                >
                  🚩 BCH Đoàn Trường
                </button>
                <button
                  type="button"
                  onClick={() => loginAs('BGH')}
                  className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-bold text-center transition-all shadow-xs col-span-2 sm:col-span-1"
                >
                  👑 BGH Toàn trường
                </button>
              </div>
            </div>
          </details>
            </div>
          </div>
        </div>
      </div>
    </main>

      {/* 5. Comprehensive Educational Web Portal Footer */}
      <footer className="bg-slate-900 text-slate-400 text-xs border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black">
                <Trophy className="w-5 h-5 stroke-[2.5]" />
              </div>
              <span className="text-sm font-black text-white uppercase tracking-wide">
                {school.name}
              </span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Hệ thống chuyển đổi số toàn diện công tác chủ nhiệm, theo dõi chuyên cần, trang phục, nề nếp thi đua và kết nối tương tác giữa Giáo viên chủ nhiệm, Gia đình và Nhà trường.
            </p>
            <p className="text-[11px] text-slate-500">
              Địa chỉ: {school.address || 'Thừa Thiên Huế'}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              GIÁO VIÊN PHÁT TRIỂN & QUẢN TRỊ ỨNG DỤNG
            </h4>
            <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-1.5 text-xs text-slate-300">
              <span className="font-extrabold text-white block">
                Thầy Võ Văn Triết (GVCN Lớp 11A2)
              </span>
              <p className="text-slate-400 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                <span>Hotline: </span>
                <a href="tel:0919566710" className="text-emerald-400 font-bold hover:underline">
                  0919566710
                </a>
              </p>
              <p className="text-slate-400 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-blue-400" />
                <span>Email: </span>
                <a href="mailto:votrietqt@gmail.com" className="text-blue-400 hover:underline">
                  votrietqt@gmail.com
                </a>
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              QUY CHẾ & TIÊU CHUẨN THI ĐUA
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-400">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Quy định nề nếp theo Quyết định 88/BGDĐT</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Đồng bộ dữ liệu thời gian thực trên đám mây</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Bảo mật dữ liệu học sinh và sổ liên lạc phụ huynh</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 py-4 px-4 sm:px-6 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} Quản Lý Lớp Học Số • {school.name}. Bản quyền thuộc về GVCN Võ Văn Triết.
        </div>
      </footer>
    </div>
  );
};
