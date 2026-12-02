import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Check,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
  Calendar as CalendarIcon,
  BookOpen,
  Lock,
  Sparkles,
  GraduationCap,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { authApi } from '@/features/auth/api/authApi';
import { UserSession } from '@/features/auth/types/auth.types';
import { StudentProfileSnapshot } from '@/types/user.types';
import { cn } from '@/lib/utils';

interface StudentProfileFormValues {
  fullName: string;
  gender: 'Nam' | 'Nữ';
  dateOfBirth: string;
  email: string;
  phoneNumber: string;
  parentPhone: string;
  address: string;
  bio: string;
}

const formatDateTimeVN = (iso?: string | Date | null): string => {
  if (!iso) return 'Chưa ghi nhận';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa ghi nhận';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm}, ${dd}/${mo}/${yyyy}`;
};

const getInitials = (fullName?: string): string => {
  const parts = String(fullName || 'HS')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return String(fullName || 'HS')
    .slice(0, 2)
    .toUpperCase();
};

const formatSessionDeviceLabel = (session: UserSession): string => {
  const info: unknown = session.deviceInfo;
  if (typeof info === 'string' && info.trim()) {
    return info.trim();
  }
  if (info && typeof info === 'object') {
    const obj = info as { browser?: string; os?: string; device?: string };
    const parts = [obj.browser, obj.os, obj.device].filter(Boolean);
    if (parts.length > 0) return parts.join(' · ');
  }
  return 'Trình duyệt web';
};

const isMobileSession = (session: UserSession): boolean => {
  const label = formatSessionDeviceLabel(session).toLowerCase();
  return (
    label.includes('iphone') ||
    label.includes('android') ||
    label.includes('ipad') ||
    label.includes('mobile')
  );
};

// Chuẩn hóa ngày sinh DD/MM/YYYY (nếu dữ liệu cũ lưu dạng DD/MM/YYYY) sang YYYY-MM-DD cho ô <input type="date">
const normalizeDobForDateInput = (raw?: string): string => {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return '';
};

export const StudentProfilePage: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);

  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      setToast({ message, type });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    []
  );

  // ==================== STATE HỒ SƠ HỌC SINH ====================
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true);
  const [studentAcademic, setStudentAcademic] =
    useState<StudentProfileSnapshot | null>(user?.studentInfo || null);

  const buildMappedForm = useCallback(
    (
      u?: typeof user,
      stu?: StudentProfileSnapshot | null
    ): StudentProfileFormValues => ({
      fullName: u?.fullName || '',
      gender: stu?.gender === 'Nam' ? 'Nam' : 'Nữ',
      dateOfBirth: normalizeDobForDateInput(stu?.dateOfBirth),
      email: u?.email || '',
      phoneNumber: u?.phoneNumber || '',
      parentPhone: stu?.parentPhone || '',
      address: u?.address || stu?.address || '',
      bio: u?.bio || '',
    }),
    []
  );

  const [initialForm, setInitialForm] = useState<StudentProfileFormValues>(() =>
    buildMappedForm(user, user?.studentInfo)
  );
  const [form, setForm] = useState<StudentProfileFormValues>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof StudentProfileFormValues, string>>
  >({});
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  // Đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showCurrentPw, setShowCurrentPw] = useState<boolean>(false);
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [showConfirmPw, setShowConfirmPw] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string>('');
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);

  // Thiết bị đăng nhập
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState<boolean>(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  const loadFreshData = useCallback(async () => {
    setIsLoadingProfile(true);
    setIsLoadingSessions(true);
    try {
      const [meRes, sessRes] = await Promise.all([
        authApi.getCurrentUser(),
        authApi.getActiveSessions().catch(() => null),
      ]);

      if (meRes?.data) {
        const fresh = meRes.data;
        updateUser(fresh);
        const stuSnap = fresh.studentInfo || null;
        setStudentAcademic(stuSnap);
        const mapped = buildMappedForm(fresh, stuSnap);
        setInitialForm(mapped);
        setForm(mapped);
      }

      if (sessRes?.data) {
        setSessions(sessRes.data);
      }
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải thông tin cá nhân.', 'error');
    } finally {
      setIsLoadingProfile(false);
      setIsLoadingSessions(false);
    }
  }, [buildMappedForm, updateUser, showToast]);

  useEffect(() => {
    loadFreshData();
  }, [loadFreshData]);

  const isProfileDirty = useMemo(() => {
    return (
      form.fullName !== initialForm.fullName ||
      form.gender !== initialForm.gender ||
      form.dateOfBirth !== initialForm.dateOfBirth ||
      form.email !== initialForm.email ||
      form.phoneNumber !== initialForm.phoneNumber ||
      form.parentPhone !== initialForm.parentPhone ||
      form.address !== initialForm.address ||
      form.bio !== initialForm.bio
    );
  }, [form, initialForm]);

  // Tính % mức độ hoàn thiện hồ sơ của học sinh (không tính ảnh đại diện)
  const completionRate = useMemo(() => {
    const checks = [
      Boolean(form.fullName.trim()),
      Boolean(form.dateOfBirth.trim()),
      Boolean(form.email.trim()),
      Boolean(form.phoneNumber.trim() || form.parentPhone.trim()),
      Boolean(form.parentPhone.trim()),
      Boolean(form.address.trim()),
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
  }, [form]);

  const handleResetForm = () => {
    setForm(initialForm);
    setFieldErrors({});
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Partial<Record<keyof StudentProfileFormValues, string>> = {};

    if (form.fullName.trim().length < 2) {
      errs.fullName = 'Họ và tên phải có ít nhất 2 ký tự.';
    }
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errs.email = 'Địa chỉ Email chưa đúng định dạng.';
    }
    if (
      form.phoneNumber.trim() &&
      !/^[0-9+\s.-]{8,15}$/.test(form.phoneNumber.trim())
    ) {
      errs.phoneNumber = 'Số điện thoại cá nhân không hợp lệ (8–15 chữ số).';
    }
    if (
      form.parentPhone.trim() &&
      !/^[0-9+\s.-]{8,15}$/.test(form.parentPhone.trim())
    ) {
      errs.parentPhone = 'Số điện thoại phụ huynh không hợp lệ (8–15 chữ số).';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSavingProfile(true);
    try {
      const res = await authApi.updateProfile({
        fullName: form.fullName.trim(),
        gender: form.gender,
        dateOfBirth: form.dateOfBirth.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
        parentPhone: form.parentPhone.trim(),
        address: form.address.trim(),
        bio: form.bio.trim(),
      });

      if (res.data) {
        const updated = res.data;
        updateUser(updated);
        const stuSnap = updated.studentInfo || null;
        setStudentAcademic(stuSnap);
        const nextMapped = buildMappedForm(updated, stuSnap);
        setInitialForm(nextMapped);
        setForm(nextMapped);
        showToast('Đã lưu thông tin hồ sơ và đồng bộ với giáo viên thành công!');
      }
    } catch (err: any) {
      showToast(
        err?.message || 'Không thể lưu thông tin hồ sơ của em.',
        'error'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }

    setIsChangingPassword(true);
    try {
      await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Đã đổi mật khẩu tài khoản thành công!');
      const sessRes = await authApi.getActiveSessions().catch(() => null);
      if (sessRes?.data) setSessions(sessRes.data);
    } catch (err: any) {
      setPasswordError(err?.message || 'Không thể đổi mật khẩu.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingSessionId(sessionId);
    try {
      await authApi.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      showToast('Đã đăng xuất khỏi thiết bị được chọn.');
    } catch (err: any) {
      showToast(err?.message || 'Không thể thu hồi thiết bị này.', 'error');
    } finally {
      setRevokingSessionId(null);
    }
  };

  const displayStudentCode =
    studentAcademic?.studentCode || user?.studentCode || 'Chưa cấp mã';
  const enrolledClasses = studentAcademic?.classes || [];

  return (
    <div className="w-full max-w-[1320px] mx-auto p-0 lg:p-8 flex flex-col gap-5 bg-brand-page text-brand-text select-none">
      {/* Toast thông báo nổi */}
      {toast && (
        <div
          className={cn(
            'fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 text-white',
            toast.type === 'error' ? 'bg-[#A61E4D]' : 'bg-[#1F4E79]'
          )}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-pink-200 flex-shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-300 flex-shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* ==================== TIÊU ĐỀ TRANG ==================== */}
      <header className="bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-5 h-5" strokeWidth={2} />
            </div>
            <h1 className="font-serif-title text-[22px] sm:text-[26px] font-bold text-brand-text leading-tight">
              Thông tin cá nhân của em
            </h1>
            <span className="px-3 py-0.5 rounded-full text-[12px] font-bold bg-[#DCEBFA] text-[#1F4E79]">
              Học sinh
            </span>
          </div>
          <p className="text-[13px] text-brand-subtext font-medium">
            Cập nhật đầy đủ thông tin liên hệ và SĐT phụ huynh để chị Vân dễ dàng gửi tài liệu, nhắc lịch học và phiếu học phí.
          </p>
        </div>

        {/* Thanh hoàn thiện hồ sơ */}
        <div className="sm:w-[220px] bg-[#FFF6F9] border border-brand-border rounded-xl px-3.5 py-2.5 flex-shrink-0">
          <div className="flex items-center justify-between text-[12px] font-bold">
            <span className="text-brand-subtext inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#D6336C]" />
              Độ hoàn thiện hồ sơ
            </span>
            <span className="text-[#A61E4D]">{completionRate}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#FFE4EE] overflow-hidden mt-1.5">
            <div
              className="h-full bg-[#D6336C] rounded-full transition-all duration-500"
              style={{ width: `${completionRate}%` }}
            />
          </div>
        </div>
      </header>

      {isLoadingProfile ? (
        <div className="bg-white border border-brand-border rounded-2xl p-12 flex flex-col items-center justify-center gap-3 shadow-card">
          <Loader2 className="w-8 h-8 animate-spin text-[#2F6FA8]" />
          <span className="text-sm font-semibold text-brand-subtext">
            Đang tải hồ sơ cá nhân của em...
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ==================== CỘT TRÁI (4 CỘT): THẺ HỌC SINH & THÔNG TIN HỌC VỤ (CHỈ XEM) ==================== */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            {/* Thẻ Định danh Học sinh (Huy hiệu chữ cái đầu) */}
            <section className="bg-white border border-brand-border rounded-2xl p-6 shadow-card flex flex-col items-center text-center gap-3.5">
              <div className="w-24 h-24 rounded-2xl bg-[#DCEBFA] border-2 border-[#8EC5FC] flex items-center justify-center font-serif-title font-bold text-3xl text-[#1F4E79] shadow-sm select-none">
                {getInitials(form.fullName)}
              </div>

              <div className="space-y-1">
                <h2 className="font-serif-title text-[20px] font-bold text-brand-text">
                  {form.fullName || user?.fullName || 'Học sinh'}
                </h2>
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-md bg-[#E9F3FF] text-[#1F4E79] font-mono text-[12px] font-bold">
                  <span>Mã HS: {displayStudentCode}</span>
                </div>
                {form.bio.trim() && (
                  <p className="text-[12px] italic text-brand-subtext pt-1.5 max-w-[260px] mx-auto">
                    “{form.bio.trim()}”
                  </p>
                )}
              </div>
            </section>

            {/* Thẻ Thông tin học vụ (Khóa chỉ xem — Giáo viên quản lý) */}
            <section className="bg-white border border-brand-border rounded-2xl p-5 shadow-card space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-brand-border">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#2F6FA8]" />
                  <h3 className="font-serif-title text-[17px] font-bold text-brand-text">
                    Thông tin học vụ
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3EFF1] text-brand-subtext text-[11px] font-bold">
                  <Lock className="w-3 h-3" />
                  <span>Giáo viên quản lý</span>
                </span>
              </div>

              <div className="space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between py-1.5 border-b border-[#F3D9E3]/60">
                  <span className="text-brand-subtext font-medium">Mã học sinh:</span>
                  <span className="font-mono font-bold text-[#1F4E79]">
                    {displayStudentCode}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-[#F3D9E3]/60">
                  <span className="text-brand-subtext font-medium">Tên đăng nhập:</span>
                  <span className="font-mono font-bold text-brand-text">
                    {user?.username || displayStudentCode}
                  </span>
                </div>

                <div className="py-1.5 border-b border-[#F3D9E3]/60 space-y-1.5">
                  <span className="text-brand-subtext font-medium block">
                    Lớp đang theo học:
                  </span>
                  {enrolledClasses.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {enrolledClasses.map((cls) => (
                        <span
                          key={cls}
                          className="px-2.5 py-0.5 rounded-full bg-[#DCEBFA] text-[#1F4E79] text-[12px] font-bold"
                        >
                          {cls}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[12px] italic text-brand-subtext">
                      Đang chờ giáo viên xếp lớp
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-[#F3D9E3]/60">
                  <span className="text-brand-subtext font-medium">
                    Điểm trung bình bài tập:
                  </span>
                  <span className="font-serif-title text-[17px] font-bold text-[#A61E4D]">
                    {studentAcademic?.gpa !== null &&
                    studentAcademic?.gpa !== undefined
                      ? String(studentAcademic.gpa.toFixed(1)).replace('.', ',')
                      : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-[#F3D9E3]/60">
                  <span className="text-brand-subtext font-medium">Niên khóa:</span>
                  <span className="font-bold text-brand-text">
                    {studentAcademic?.academicYear || '2025-2026'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-brand-subtext font-medium">Trạng thái:</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] text-[12px] font-bold">
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                    <span>{studentAcademic?.status || 'Đang học'}</span>
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* ==================== CỘT PHẢI (8 CỘT): BIỂU MẪU CẬP NHẬT THÔNG TIN, MẬT KHẨU & THIẾT BỊ ==================== */}
          <div className="lg:col-span-8 flex flex-col gap-5">
            {/* KHỐI 1: THÔNG TIN CÁ NHÂN & LIÊN HỆ CỦA EM */}
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-brand-border rounded-2xl p-5 sm:p-6 shadow-card space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brand-border">
                <div className="flex items-center gap-2">
                  <UserIcon className="w-5 h-5 text-[#A61E4D]" />
                  <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                    Thông tin cá nhân &amp; Phụ huynh
                  </h2>
                </div>
                <span className="text-[12px] text-[#1F4E79] font-bold bg-[#E9F3FF] px-2.5 py-0.5 rounded-full">
                  Tự động đồng bộ với Giáo viên
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Họ và tên */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text flex items-center gap-1">
                    <span>Họ và tên của em</span>
                    <span className="text-[#D6336C]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, fullName: e.target.value }))
                    }
                    placeholder="Nhập đầy đủ họ và tên..."
                    className="w-full h-11 px-3.5 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px] font-bold text-brand-text"
                  />
                  {fieldErrors.fullName && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                {/* Giới tính */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text block">
                    Giới tính
                  </label>
                  <div className="h-11 p-1 rounded-xl border border-brand-border bg-[#FFF6F9] grid grid-cols-2 gap-1">
                    {(['Nữ', 'Nam'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, gender: g }))}
                        className={cn(
                          'rounded-lg text-[13px] font-bold transition-all cursor-pointer',
                          form.gender === g
                            ? 'bg-white text-[#A61E4D] shadow-xs border border-[#F8A5C2]'
                            : 'text-brand-subtext hover:text-brand-text'
                        )}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ngày sinh */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text flex items-center gap-1.5">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#2F6FA8]" />
                    <span>Ngày sinh</span>
                  </label>
                  <input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dateOfBirth: e.target.value,
                      }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px] font-semibold text-brand-text"
                  />
                </div>

                {/* Email cá nhân */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#A61E4D]" />
                    <span>Email nhận thông báo &amp; khôi phục mật khẩu</span>
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="VD: hocsinh@gmail.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px] font-semibold text-brand-text"
                  />
                  {fieldErrors.email && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                {/* SĐT cá nhân của em */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#2F6FA8]" />
                    <span>Số điện thoại cá nhân của em</span>
                  </label>
                  <input
                    type="tel"
                    value={form.phoneNumber}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        phoneNumber: e.target.value,
                      }))
                    }
                    placeholder="VD: 0912 345 678"
                    className="w-full h-11 px-3.5 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none font-mono text-[13px] font-semibold text-brand-text"
                  />
                  {fieldErrors.phoneNumber && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      {fieldErrors.phoneNumber}
                    </p>
                  )}
                </div>

                {/* SĐT Phụ huynh */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#A61E4D]" />
                    <span>Số điện thoại Phụ huynh (Bố / Mẹ)</span>
                  </label>
                  <input
                    type="tel"
                    value={form.parentPhone}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        parentPhone: e.target.value,
                      }))
                    }
                    placeholder="VD: 0988 777 666"
                    className="w-full h-11 px-3.5 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none font-mono text-[13px] font-semibold text-brand-text"
                  />
                  {fieldErrors.parentPhone && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      {fieldErrors.parentPhone}
                    </p>
                  )}
                </div>

                {/* Địa chỉ */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#A61E4D]" />
                    <span>Địa chỉ hiện tại / Trường đang theo học</span>
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, address: e.target.value }))
                    }
                    placeholder="VD: THCS Cầu Giấy — Quận Cầu Giấy, Hà Nội"
                    className="w-full h-11 px-3.5 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px] font-semibold text-brand-text"
                  />
                </div>

                {/* Mục tiêu học tập */}
                <div className="sm:col-span-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[12px] font-bold text-brand-text">
                      Mục tiêu môn Ngữ Văn / Lời tự giới thiệu ngắn
                    </label>
                    <span className="text-[11px] text-brand-subtext">
                      {form.bio.length}/400
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={form.bio}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, bio: e.target.value }))
                    }
                    placeholder="VD: Mục tiêu đạt 8.5+ môn Ngữ Văn kỳ thi vào 10 năm nay..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px] font-medium text-brand-text resize-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-brand-border flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={!isProfileDirty || isSavingProfile}
                  onClick={handleResetForm}
                  className="h-10 px-4 rounded-xl border border-brand-border bg-white hover:bg-[#FFF6F9] text-[13px] font-bold text-brand-subtext disabled:opacity-45 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Hoàn tác</span>
                </button>

                <button
                  type="submit"
                  disabled={!isProfileDirty || isSavingProfile}
                  className="h-10 px-5 rounded-xl bg-[#D6336C] hover:bg-[#BE285C] text-white text-[13px] font-bold disabled:opacity-50 inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  {isSavingProfile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Lưu thông tin hồ sơ</span>
                </button>
              </div>
            </form>

            {/* KHỐI 2: ĐỔI MẬT KHẨU TÀI KHOẢN */}
            <form
              onSubmit={handleChangePassword}
              className="bg-white border border-brand-border rounded-2xl p-5 sm:p-6 shadow-card space-y-4"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-brand-border">
                <KeyRound className="w-5 h-5 text-[#2F6FA8]" />
                <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                  Đổi mật khẩu đăng nhập
                </h2>
              </div>

              {passwordError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text block">
                    Mật khẩu hiện tại
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-10 pl-3.5 pr-9 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-subtext hover:text-brand-text cursor-pointer"
                    >
                      {showCurrentPw ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text block">
                    Mật khẩu mới
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Tối thiểu 6 ký tự"
                      className="w-full h-10 pl-3.5 pr-9 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-subtext hover:text-brand-text cursor-pointer"
                    >
                      {showNewPw ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-brand-text block">
                    Nhập lại mật khẩu mới
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập khớp mật khẩu mới"
                      className="w-full h-10 pl-3.5 pr-9 rounded-xl border border-brand-border bg-[#FFFCFD] focus:bg-white focus:border-[#2F6FA8] focus:outline-none text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-subtext hover:text-brand-text cursor-pointer"
                    >
                      {showConfirmPw ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="h-10 px-4 rounded-xl bg-[#2F6FA8] hover:bg-[#1F4E79] text-white text-[13px] font-bold inline-flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isChangingPassword ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>Cập nhật mật khẩu</span>
                </button>
              </div>
            </form>

            {/* KHỐI 3: QUẢN LÝ THIẾT BỊ ĐANG ĐĂNG NHẬP */}
            <section className="bg-white border border-brand-border rounded-2xl p-5 sm:p-6 shadow-card space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-brand-border">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#137333]" />
                  <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                    Thiết bị đang đăng nhập
                  </h2>
                </div>
                <span className="text-[12px] font-bold text-brand-subtext">
                  {sessions.length} phiên hoạt động
                </span>
              </div>

              {isLoadingSessions ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-brand-subtext">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2F6FA8]" />
                  <span>Đang tải danh sách thiết bị...</span>
                </div>
              ) : sessions.length === 0 ? (
                <p className="text-[13px] text-brand-subtext py-4 text-center">
                  Đang sử dụng phiên đăng nhập hiện tại trên trình duyệt này.
                </p>
              ) : (
                <div className="divide-y divide-[#F3D9E3]">
                  {sessions.map((sess) => {
                    const mobile = isMobileSession(sess);
                    const isCurrentDevice = Boolean(
                      sess.isCurrentSession || sess.isCurrent
                    );
                    return (
                      <div
                        key={sess.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#E9F3FF] text-[#1F4E79] flex items-center justify-center flex-shrink-0">
                            {mobile ? (
                              <Smartphone className="w-4 h-4" />
                            ) : (
                              <Laptop className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[13px] font-bold text-brand-text truncate">
                                {formatSessionDeviceLabel(sess)}
                              </span>
                              {isCurrentDevice && (
                                <span className="px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] text-[10px] font-extrabold">
                                  Thiết bị này
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-brand-subtext truncate">
                              Hoạt động gần nhất: {formatDateTimeVN(sess.lastUsedAt)}
                              {sess.ipAddress ? ` · IP: ${sess.ipAddress}` : ''}
                            </p>
                          </div>
                        </div>

                        {!isCurrentDevice && (
                          <button
                            type="button"
                            disabled={revokingSessionId === sess.id}
                            onClick={() => handleRevokeSession(sess.id)}
                            className="h-8 px-3 rounded-lg border border-brand-border hover:bg-[#FFE0EB] text-[#A61E4D] text-[12px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {revokingSessionId === sess.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <LogOut className="w-3.5 h-3.5" />
                            )}
                            <span>Đăng xuất</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
