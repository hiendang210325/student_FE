import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Users,
  Clock,
  FileText,
  DollarSign,
  Check,
  Bell,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Calendar as CalendarIcon,
  UserCheck,
  Send,
  Loader2,
  AlertCircle,
  RotateCcw,
  Sparkles,
  MapPin,
  Ban,
  BookOpen,
  CreditCard,
  Award,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { ROUTES } from '@/routes/paths';
import { dashboardApi } from '../api/dashboardApi';
import {
  AdminDashboardOverview,
  StudentDashboardOverview,
} from '../types/dashboard.types';
import { leaveRequestApi } from '@/features/leave-requests/api/leaveRequestApi';
import { notificationApi } from '@/features/notifications/api/notificationApi';
import { cn } from '@/lib/utils';

const getGreetingByHour = (): string => {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

const getCurrentYearMonth = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const shiftYearMonth = (ym: string, delta: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const formatFullTodayVN = (): string => {
  const now = new Date();
  const weekdays = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${weekdays[now.getDay()]}, ${dd}/${mm}/${yyyy}`;
};

const formatDateDMY = (ymd?: string): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatDateShortDM = (ymd?: string): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}`;
};

const formatMonthLabel = (ym: string): string => {
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  return `Tháng ${Number(m)}/${y}`;
};

const formatCurrencyVND = (amount: number): string => {
  return `${Math.round(amount || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')} đ`;
};

const formatRelativeTimeVN = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo} · ${hh}:${mm}`;
};

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);

  const isActualStudent = user?.role === 'user';
  const isStudentView =
    isActualStudent ||
    activeRole === 'student' ||
    location.search.includes('role=student');

  const currentMonth = getCurrentYearMonth();
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);

  const [adminData, setAdminData] = useState<AdminDashboardOverview | null>(null);
  const [studentData, setStudentData] = useState<StudentDashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewingLeaveId, setReviewingLeaveId] = useState<string | null>(null);

  const [actionNotice, setActionNotice] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  const showNotice = useCallback((text: string, isError = false) => {
    setActionNotice({ text, isError });
    window.setTimeout(() => {
      setActionNotice(null);
    }, 3200);
  }, []);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      setError(null);
      try {
        if (isStudentView) {
          const res = await dashboardApi.getStudentOverview();
          if (res.data) setStudentData(res.data);
        } else {
          const res = await dashboardApi.getAdminOverview({ month: selectedMonth });
          if (res.data) setAdminData(res.data);
        }
      } catch (err: any) {
        setError(err?.message || 'Không thể tải dữ liệu trang Tổng quan.');
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [isStudentView, selectedMonth]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    setSelectedCalDate(null);
  }, [selectedMonth]);

  // Duyệt hoặc từ chối đơn xin nghỉ trực tiếp ngay trên Tổng quan Admin
  const handleQuickReviewLeave = async (
    leaveId: string,
    studentName: string,
    status: 'APPROVED' | 'REJECTED'
  ) => {
    setReviewingLeaveId(leaveId);
    try {
      await leaveRequestApi.reviewLeaveRequest(leaveId, { status });
      showNotice(
        status === 'APPROVED'
          ? `Đã duyệt đơn xin nghỉ của học sinh ${studentName}.`
          : `Đã từ chối đơn xin nghỉ của học sinh ${studentName}.`
      );
      window.dispatchEvent(new Event('sidebar-badges-refresh'));
      await loadDashboard(true);
    } catch (err: any) {
      showNotice(err?.message || 'Không thể xử lý đơn xin nghỉ.', true);
    } finally {
      setReviewingLeaveId(null);
    }
  };

  // Học sinh bấm mở nhanh 1 thông báo trên Tổng quan
  const handleOpenStudentNotification = async (notif: {
    id: string;
    isRead: boolean;
    targetPath: string;
  }) => {
    if (!notif.isRead) {
      try {
        await notificationApi.setReadState(notif.id, true);
        window.dispatchEvent(new Event('sidebar-badges-refresh'));
      } catch {
        // Bỏ qua lỗi phụ khi đánh dấu đã đọc
      }
    }
    navigate(notif.targetPath || ROUTES.NOTIFICATIONS);
  };

  // Dựng lưới lịch tháng cho Admin
  const adminCalendarCells = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    if (!year || !month) return [];

    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const leadingEmpty = (firstDay.getDay() + 6) % 7;

    const cells: Array<{
      key: string;
      day: number | null;
      dateStr: string | null;
      sessionCount: number;
    }> = [];

    for (let i = 0; i < leadingEmpty; i++) {
      cells.push({ key: `empty-s-${i}`, day: null, dateStr: null, sessionCount: 0 });
    }

    const calMap = adminData?.calendarDays || {};
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
      const sessions = (calMap[dateStr] || []).filter((s) => !s.isCancelled);
      cells.push({
        key: dateStr,
        day,
        dateStr,
        sessionCount: sessions.length,
      });
    }

    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < trailing; i++) {
      cells.push({ key: `empty-e-${i}`, day: null, dateStr: null, sessionCount: 0 });
    }

    return cells;
  }, [selectedMonth, adminData?.calendarDays]);

  // ==================== TRẠNG THÁI TẢI / LỖI CHUNG ====================
  if (isLoading && !adminData && !studentData) {
    return (
      <div className="w-full min-h-[460px] flex flex-col items-center justify-center gap-3 bg-brand-page text-brand-subtext">
        <Loader2 className="w-8 h-8 animate-spin text-[#2F6FA8]" />
        <span className="text-[14px] font-semibold">Đang tải dữ liệu tổng quan...</span>
      </div>
    );
  }

  if (error && !adminData && !studentData) {
    return (
      <div className="w-full max-w-[1360px] mx-auto p-6 lg:p-8">
        <div className="bg-white border border-brand-border rounded-2xl p-10 text-center space-y-3 shadow-card">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="font-serif-title text-[20px] font-bold text-brand-text">
            Không thể tải trang Tổng quan
          </h2>
          <p className="text-[13px] text-brand-subtext max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={() => loadDashboard()}
            className="h-10 px-4 rounded-xl bg-[#2F6FA8] text-white text-[13px] font-bold hover:bg-[#1F4E79] transition-colors cursor-pointer"
          >
            Thử tải lại
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MÀN HÌNH 1: TỔNG QUAN CÁ NHÂN DÀNH CHO HỌC SINH
  // =========================================================================
  if (isStudentView) {
    const stu = studentData?.student;
    const sStats = studentData?.stats || {
      upcomingSessionsCount: 0,
      unsubmittedHomeworkCount: 0,
      overdueHomeworkCount: 0,
      attendanceRate: null,
      recordedSessionsCount: 0,
      presentSessionsCount: 0,
      gpa: null,
      unpaidTuitionAmount: 0,
      unpaidTuitionCount: 0,
      unreadNotificationCount: 0,
    };

    const todayClassesCount = (studentData?.upcomingSessions || []).filter(
      (s) => s.isToday && !s.isCancelled
    ).length;

    const studentNote =
      todayClassesCount > 0
        ? `“Hôm nay em có ${todayClassesCount} buổi học, nhớ chuẩn bị bài đầy đủ nhé!”`
        : sStats.unsubmittedHomeworkCount > 0
        ? `“Em đang có ${sStats.unsubmittedHomeworkCount} bài tập cần hoàn thành, cố gắng nộp đúng hạn nhé!”`
        : '“Chúc em một ngày ôn tập Ngữ Văn thật cảm hứng và hiệu quả!”';

    const studentDisplayName = stu?.fullName || user?.fullName || 'em';
    const attRateLabel =
      sStats.attendanceRate !== null
        ? `${String(sStats.attendanceRate).replace('.', ',')}%`
        : '—';

    return (
      <div className="w-full p-0 lg:p-8 flex flex-col gap-5 max-w-[1440px] mx-auto select-none bg-brand-page text-brand-text">
        {actionNotice && (
          <div className="fixed bottom-20 md:bottom-6 right-6 z-50 bg-brand-text text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{actionNotice.text}</span>
          </div>
        )}

        {/* HÀNG 1: TIÊU ĐỀ CHÀO HỌC SINH */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-serif-title text-[24px] sm:text-[28px] font-bold text-brand-text leading-tight">
                {getGreetingByHour()}, {studentDisplayName}
              </h1>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-[12px] sm:text-[13px] font-bold bg-brand-blueChip text-brand-blueText">
                {formatFullTodayVN()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-2">
              <span className="font-serif-title italic text-[14px] sm:text-[15px] font-semibold text-brand-pinkText squiggle-underline-note">
                {studentNote}
              </span>
              {stu && stu.classes.length > 0 && (
                <span className="text-[12px] font-bold text-[#1F4E79] bg-white border border-brand-border px-2.5 py-0.5 rounded-full">
                  Lớp: {stu.classes.join(', ')}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadDashboard()}
            className="self-start sm:self-center h-9 px-3.5 rounded-xl bg-white border border-brand-border text-[12px] font-bold text-brand-subtext hover:text-brand-text inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
        </header>

        {/* HÀNG 2: 4 Ô CHỈ SỐ HỌC TẬP CÁ NHÂN */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 md:gap-4 lg:gap-5">
          {/* Ô 1: Lịch học sắp tới */}
          <button
            type="button"
            onClick={() => navigate(ROUTES.SCHEDULE)}
            className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-[#8EC5FC] rounded-2xl p-4 shadow-card flex items-center justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-brand-blueChip text-brand-blueText flex items-center justify-center flex-shrink-0">
                <CalendarIcon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="font-serif-title text-[24px] md:text-[28px] font-bold text-brand-text leading-none">
                    {sStats.upcomingSessionsCount}
                  </span>
                  <span className="text-[13px] font-bold text-brand-subtext">Buổi sắp tới</span>
                </div>
                <p className="text-[12px] text-brand-subtext font-medium mt-1 truncate">
                  {todayClassesCount > 0
                    ? `${todayClassesCount} buổi diễn ra hôm nay`
                    : 'Trong 14 ngày tới'}
                </p>
              </div>
            </div>
          </button>

          {/* Ô 2: Bài tập cần nộp */}
          <button
            type="button"
            onClick={() => navigate(ROUTES.HOMEWORK)}
            className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-brand-pinkAccent rounded-2xl p-4 shadow-card flex items-center justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-brand-pinkChip text-brand-pinkText flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="font-serif-title text-[24px] md:text-[28px] font-bold text-brand-text leading-none">
                    {sStats.unsubmittedHomeworkCount}
                  </span>
                  <span className="text-[13px] font-bold text-brand-subtext">Bài chưa nộp</span>
                </div>
                <p className="text-[12px] text-brand-subtext font-medium mt-1 truncate">
                  {sStats.overdueHomeworkCount > 0
                    ? `${sStats.overdueHomeworkCount} bài đã quá hạn`
                    : ' Bấm để xem và nộp bài'}
                </p>
              </div>
            </div>
          </button>

          {/* Ô 3: Chuyên cần & Điểm TB */}
          <button
            type="button"
            onClick={() => navigate(ROUTES.MY_ATTENDANCE)}
            className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-[#8EC5FC] rounded-2xl p-4 shadow-card flex items-center justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#E6F4EA] text-[#137333] flex items-center justify-center flex-shrink-0">
                <UserCheck className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="font-serif-title text-[24px] md:text-[28px] font-bold text-brand-text leading-none">
                    {attRateLabel}
                  </span>
                  <span className="text-[13px] font-bold text-brand-subtext">Chuyên cần</span>
                </div>
                <p className="text-[12px] text-brand-subtext font-medium mt-1 truncate">
                  {sStats.gpa !== null
                    ? `Điểm TB bài tập: ${String(sStats.gpa).replace('.', ',')}`
                    : `${sStats.presentSessionsCount}/${sStats.recordedSessionsCount} buổi tháng này`}
                </p>
              </div>
            </div>
          </button>

          {/* Ô 4: Học phí của em */}
          <button
            type="button"
            onClick={() => navigate(ROUTES.TUITION)}
            className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-brand-pinkAccent rounded-2xl p-4 shadow-card flex items-center justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-brand-pinkChip text-brand-pinkText flex items-center justify-center flex-shrink-0">
                <CreditCard className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="font-serif-title text-[18px] md:text-[22px] font-bold text-brand-text leading-tight truncate">
                  {sStats.unpaidTuitionAmount > 0
                    ? formatCurrencyVND(sStats.unpaidTuitionAmount)
                    : 'Đã hoàn tất'}
                </div>
                <p className="text-[12px] text-brand-subtext font-medium mt-1 truncate">
                  {sStats.unpaidTuitionCount > 0
                    ? `${sStats.unpaidTuitionCount} phiếu học phí chưa đóng`
                    : 'Không còn khoản nợ học phí'}
                </p>
              </div>
            </div>
          </button>
        </div>

        {/* HÀNG 3: LỊCH HỌC SẮP TỚI (7 cột) & BÀI TẬP / ĐIỂM MỚI CHẤM (5 cột) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
          {/* Thẻ Lịch học hôm nay & sắp tới */}
          <section className="lg:col-span-7 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <div className="flex items-center gap-2">
                <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                  Lịch học hôm nay &amp; sắp tới
                </h2>
                <span className="text-[12px] font-bold px-2.5 py-0.5 rounded-full bg-brand-blueSoft text-brand-blueText">
                  {(studentData?.upcomingSessions || []).length} buổi
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate(ROUTES.SCHEDULE)}
                className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Thời khóa biểu</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!studentData?.upcomingSessions || studentData.upcomingSessions.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <CalendarIcon className="w-8 h-8 mx-auto text-brand-subtext/50" />
                <p className="text-[14px] font-bold text-brand-text">
                  Chưa có buổi học nào trong 2 tuần tới
                </p>
                <p className="text-[12px] text-brand-subtext">
                  Lịch học các lớp của em sẽ tự động hiển thị tại đây khi giáo viên cập nhật.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F3D9E3]">
                {studentData.upcomingSessions.map((ses) => (
                  <div
                    key={ses.id}
                    className={cn(
                      'py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5',
                      ses.isToday && 'pl-3 border-l-4 border-brand-pinkAccent bg-[#FFF9FB] rounded-r-xl pr-2'
                    )}
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[12px] font-bold bg-[#E9F3FF] text-[#1F4E79]">
                          {ses.timeRange}
                        </span>
                        <span className="text-[14px] font-bold text-brand-text">
                          {ses.className}
                        </span>
                        {ses.isToday && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#D6336C] text-white">
                            Hôm nay
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-brand-subtext font-medium">
                        <span>
                          {ses.weekdayLabel}, {formatDateDMY(ses.date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#A61E4D]" />
                          {ses.roomNumber}
                        </span>
                        <span>· GV: {ses.teacherName}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      {ses.isCancelled ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-bold bg-[#F1EFF2] text-[#6B5560]">
                          <Ban className="w-3.5 h-3.5" />
                          <span>Lớp báo nghỉ</span>
                        </span>
                      ) : ses.leaveStatus === 'APPROVED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-bold bg-[#DCEBFA] text-[#1F4E79]">
                          <Check className="w-3.5 h-3.5" />
                          <span>Nghỉ có phép</span>
                        </span>
                      ) : ses.leaveStatus === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => navigate(ROUTES.LEAVE_REQUESTS)}
                          className="px-2.5 py-1 rounded-full text-[12px] font-bold bg-[#FFE0EB] text-[#A61E4D] hover:bg-[#FFD0E1] transition-colors cursor-pointer"
                        >
                          Đơn chờ duyệt
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `${ROUTES.LEAVE_REQUESTS}?className=${encodeURIComponent(
                                ses.className
                              )}&leaveDate=${ses.date}`
                            )
                          }
                          className="h-8 px-3 rounded-lg border border-brand-border bg-white hover:bg-[#FFE0EB]/50 text-[12px] font-bold text-[#A61E4D] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Xin nghỉ</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Thẻ Bài tập cần làm & Điểm mới chấm */}
          <section className="lg:col-span-5 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2 border-b border-brand-border">
                <div className="flex items-center gap-2">
                  <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                    Bài tập &amp; Điểm số
                  </h2>
                  {sStats.unsubmittedHomeworkCount > 0 && (
                    <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-brand-pinkChip text-brand-pinkText">
                      {sStats.unsubmittedHomeworkCount} cần nộp
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.HOMEWORK)}
                  className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Xem tất cả</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Danh sách bài chưa nộp */}
              {studentData?.todoHomeworks && studentData.todoHomeworks.length > 0 ? (
                <div className="divide-y divide-[#F3D9E3]">
                  {studentData.todoHomeworks.slice(0, 3).map((hw) => (
                    <button
                      key={hw.id}
                      type="button"
                      onClick={() => navigate(ROUTES.HOMEWORK)}
                      className="w-full text-left py-2.5 flex items-center justify-between gap-2 hover:bg-[#FFF8FB] rounded-lg px-1.5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-brand-text truncate">
                          {hw.title}
                        </p>
                        <p className="text-[11px] text-brand-subtext mt-0.5">
                          <span className="font-bold text-[#1F4E79]">{hw.className}</span> · Hạn:{' '}
                          {hw.dueTime}, {formatDateDMY(hw.dueDate)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[11px] font-bold flex-shrink-0',
                          hw.isOverdue
                            ? 'bg-[#FFE0EB] text-[#A61E4D]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        )}
                      >
                        {hw.isOverdue ? 'Quá hạn' : 'Chưa nộp'}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-4 px-3 rounded-xl bg-[#E6F4EA]/60 border border-[#B7DFC2] flex items-center gap-2.5 text-[#137333]">
                  <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                  <span className="text-[13px] font-bold">
                    Tuyệt vời! Em đã nộp đầy đủ tất cả bài tập được giao.
                  </span>
                </div>
              )}

              {/* Điểm mới chấm gần đây */}
              {studentData?.recentGradedHomeworks &&
                studentData.recentGradedHomeworks.length > 0 && (
                  <div className="pt-2 border-t border-brand-border space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-bold text-brand-subtext uppercase tracking-wider">
                      <Award className="w-3.5 h-3.5 text-[#A61E4D]" />
                      <span>Bài mới chấm điểm</span>
                    </div>
                    {studentData.recentGradedHomeworks.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => navigate(ROUTES.HOMEWORK)}
                        className="w-full text-left p-2.5 rounded-xl bg-[#FFF6F9] hover:bg-[#FFEBF2] border border-brand-border/80 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-brand-text truncate">
                            {g.title}
                          </p>
                          <p className="text-[11px] text-brand-subtext truncate">
                            {g.className}
                            {g.comment ? ` · “${g.comment}”` : ''}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-[#F8A5C2] text-[#A61E4D] font-extrabold text-[13px] flex-shrink-0">
                          {String(g.score).replace('.', ',')}/10
                        </span>
                      </button>
                    ))}
                  </div>
                )}
            </div>
          </section>
        </div>

        {/* HÀNG 4: HỌC PHÍ CỦA EM (6 cột) & THÔNG BÁO MỚI (6 cột) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
          {/* Thẻ Học phí của em */}
          <section className="lg:col-span-6 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-brand-border">
                <div className="flex items-center gap-2">
                  <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                    Học phí của em
                  </h2>
                  {sStats.unpaidTuitionCount > 0 && (
                    <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-brand-pinkChip text-brand-pinkText">
                      {sStats.unpaidTuitionCount} chưa đóng
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.TUITION)}
                  className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Xem phiếu &amp; QR</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {!studentData?.tuitionSlips || studentData.tuitionSlips.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-brand-subtext">
                  Hiện chưa có phiếu học phí nào được phát hành cho tài khoản của em.
                </div>
              ) : (
                <div className="divide-y divide-[#F3D9E3] mt-1">
                  {studentData.tuitionSlips.map((slip) => (
                    <button
                      key={slip.id}
                      type="button"
                      onClick={() => navigate(ROUTES.TUITION)}
                      className="w-full text-left py-2.5 flex items-center justify-between gap-2 hover:bg-[#FFF8FB] rounded-lg px-1.5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-bold text-brand-text">
                            Tháng {slip.month}/{slip.year}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-brand-blueChip text-brand-blueText text-[11px] font-bold">
                            {slip.className}
                          </span>
                        </div>
                        {slip.teacherComment && (
                          <p className="text-[11px] text-brand-subtext truncate mt-0.5">
                            {slip.teacherComment}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-[13px] font-extrabold text-brand-text">
                          {formatCurrencyVND(slip.amount)}
                        </span>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[11px] font-bold',
                            slip.status === 'PAID'
                              ? 'bg-[#E6F4EA] text-[#137333]'
                              : 'bg-[#FFE0EB] text-[#A61E4D]'
                          )}
                        >
                          {slip.status === 'PAID' ? 'Đã đóng' : 'Chưa đóng'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Thẻ Thông báo mới nhất */}
          <section className="lg:col-span-6 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-brand-border">
                <div className="flex items-center gap-2">
                  <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                    Thông báo từ giáo viên
                  </h2>
                  {sStats.unreadNotificationCount > 0 && (
                    <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-[#D6336C] text-white">
                      {sStats.unreadNotificationCount} chưa đọc
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.NOTIFICATIONS)}
                  className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Tất cả</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {!studentData?.recentNotifications ||
              studentData.recentNotifications.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-brand-subtext">
                  Chưa có thông báo nào mới gửi tới em.
                </div>
              ) : (
                <div className="divide-y divide-[#F3D9E3] mt-1">
                  {studentData.recentNotifications.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => handleOpenStudentNotification(notif)}
                      className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-[#FFF8FB] rounded-lg px-1.5 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={cn(
                            'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5',
                            notif.isRead
                              ? 'bg-[#F3EFF1] text-brand-subtext'
                              : 'bg-brand-pinkChip text-brand-pinkText'
                          )}
                        >
                          <Bell className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {!notif.isRead && (
                              <span className="w-2 h-2 rounded-full bg-[#D6336C] flex-shrink-0" />
                            )}
                            <span
                              className={cn(
                                'text-[13px] truncate',
                                notif.isRead
                                  ? 'font-semibold text-brand-text'
                                  : 'font-extrabold text-brand-text'
                              )}
                            >
                              {notif.title}
                            </span>
                          </div>
                          <p className="text-[11px] text-brand-subtext truncate mt-0.5">
                            {notif.preview}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-brand-subtext font-medium flex-shrink-0">
                        {formatRelativeTimeVN(notif.createdAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MÀN HÌNH 2: TRUNG TÂM ĐIỀU HÀNH DÀNH CHO GIÁO VIÊN (ADMIN)
  // =========================================================================
  const aStats = adminData?.stats || {
    studyingCount: 0,
    totalStudentCount: 0,
    totalClassCount: 0,
    todaySessionsCount: 0,
    todayMarkedCount: 0,
    pendingLeaveCount: 0,
    pendingGradingCount: 0,
    tuitionCollectionRate: null,
    unpaidRecordsCount: 0,
  };

  const todayStr = adminData?.todayStr || '';
  const todaySessions = adminData?.todaySessions || [];
  const upcomingAdminSessions = adminData?.upcomingSessions || [];
  const pendingLeaves = adminData?.pendingLeaves || [];
  const tuition = adminData?.tuitionSummary;
  const selectedDaySessions = selectedCalDate
    ? adminData?.calendarDays?.[selectedCalDate] || []
    : [];

  const unmarkedTodayCount = Math.max(0, aStats.todaySessionsCount - aStats.todayMarkedCount);
  const teacherNote =
    aStats.todaySessionsCount > 0 && unmarkedTodayCount > 0
      ? `“Hôm nay có ${aStats.todaySessionsCount} buổi dạy, còn ${unmarkedTodayCount} buổi chưa điểm danh nhé!”`
      : aStats.todaySessionsCount > 0
      ? `“Tuyệt vời! Hôm nay đã điểm danh đủ ${aStats.todayMarkedCount}/${aStats.todaySessionsCount} buổi dạy.”`
      : aStats.pendingLeaveCount > 0
      ? `“Hôm nay không có ca dạy cố định — đang có ${aStats.pendingLeaveCount} đơn xin nghỉ chờ duyệt!”`
      : '“Hôm nay trống lịch dạy cố định — mọi công việc trong lớp đều đang gọn gàng!”';

  const tuitionRateDisplay =
    tuition && tuition.collectionRate !== null
      ? `${String(tuition.collectionRate).replace('.', ',')}%`
      : '—';

  const adminDisplayName = user?.fullName || 'chị Vân';

  return (
    <div className="w-full p-0 lg:p-8 flex flex-col gap-4 md:gap-5 lg:gap-6 overflow-x-hidden box-border max-w-[1440px] mx-auto select-none bg-brand-page text-brand-text">
      {/* Thông báo nổi */}
      {actionNotice && (
        <div
          className={cn(
            'fixed bottom-20 md:bottom-6 right-6 z-50 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2',
            actionNotice.isError ? 'bg-[#A61E4D]' : 'bg-brand-text'
          )}
        >
          {actionNotice.isError ? (
            <AlertCircle className="w-4 h-4 text-pink-200" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          )}
          <span>{actionNotice.text}</span>
        </div>
      )}

      {/* ==================== HÀNG 1: TIÊU ĐỀ ĐẦU TRANG ==================== */}
      <header className="min-h-[80px] flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative flex-shrink-0">
        <div className="flex flex-col justify-center">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif-title text-[24px] sm:text-[28px] font-bold text-brand-text leading-tight">
              {getGreetingByHour()}, {adminDisplayName}
            </h1>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-[13px] font-bold bg-brand-blueChip text-brand-blueText tracking-wide shadow-2xs">
              {formatFullTodayVN()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-2">
            <div className="inline-block transform -rotate-1 origin-left">
              <span className="font-serif-title italic text-[14px] sm:text-[15px] font-semibold text-brand-pinkText squiggle-underline-note">
                {teacherNote}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-2 pl-1 sm:pl-2">
              <Sparkles className="w-5 h-5 text-brand-pinkAccent" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadDashboard()}
          className="self-start sm:self-center h-9 px-3.5 rounded-xl bg-white border border-brand-border text-[12px] font-bold text-brand-subtext hover:text-brand-text inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Làm mới số liệu</span>
        </button>
      </header>

      {/* ==================== HÀNG 2: BỐN Ô THỐNG KÊ THỰC TẾ ==================== */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 md:gap-4 lg:gap-6 flex-shrink-0">
        {/* Thống kê 1: Học sinh & Lớp học */}
        <button
          type="button"
          onClick={() => navigate(ROUTES.STUDENTS)}
          className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-[#8EC5FC] rounded-2xl p-3.5 md:p-5 shadow-card flex items-center justify-between min-w-0 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 md:gap-3.5 min-w-0">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-brand-blueChip flex items-center justify-center text-brand-blueText flex-shrink-0">
              <Users className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="font-serif-title text-[24px] md:text-[30px] font-bold text-brand-text leading-none">
                  {aStats.studyingCount}
                </span>
                <span className="text-[13px] md:text-[14px] font-bold text-brand-subtext leading-none">
                  Học sinh
                </span>
              </div>
              <span className="text-[12px] font-medium text-brand-subtext mt-1 truncate">
                đang học trong {aStats.totalClassCount} lớp
              </span>
            </div>
          </div>
        </button>

        {/* Thống kê 2: Buổi học hôm nay */}
        <button
          type="button"
          onClick={() => navigate(ROUTES.SCHEDULE)}
          className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-brand-pinkAccent rounded-2xl p-3.5 md:p-5 shadow-card flex items-center justify-between min-w-0 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 md:gap-3.5 min-w-0">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-brand-pinkChip flex items-center justify-center text-brand-pinkText flex-shrink-0">
              <Clock className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="font-serif-title text-[24px] md:text-[30px] font-bold text-brand-text leading-none">
                  {aStats.todaySessionsCount}
                </span>
                <span className="text-[13px] md:text-[14px] font-bold text-brand-subtext leading-none">
                  Ca hôm nay
                </span>
              </div>
              <span className="text-[12px] font-medium text-brand-subtext mt-1 truncate">
                {aStats.todaySessionsCount > 0
                  ? `${aStats.todayMarkedCount}/${aStats.todaySessionsCount} ca đã điểm danh`
                  : `${upcomingAdminSessions.length} ca sắp tới tuần này`}
              </span>
            </div>
          </div>
        </button>

        {/* Thống kê 3: Đơn chờ duyệt & Bài chờ chấm */}
        <button
          type="button"
          onClick={() =>
            navigate(
              aStats.pendingLeaveCount > 0 || aStats.pendingGradingCount === 0
                ? ROUTES.LEAVE_REQUESTS
                : ROUTES.HOMEWORK
            )
          }
          className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-[#8EC5FC] rounded-2xl p-3.5 md:p-5 shadow-card flex items-center justify-between min-w-0 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 md:gap-3.5 min-w-0">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-brand-blueChip flex items-center justify-center text-brand-blueText flex-shrink-0">
              <FileText className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="font-serif-title text-[24px] md:text-[30px] font-bold text-brand-text leading-none">
                  {aStats.pendingLeaveCount}
                </span>
                <span className="text-[13px] md:text-[14px] font-bold text-brand-subtext leading-none">
                  Đơn chờ duyệt
                </span>
              </div>
              <span className="text-[12px] font-medium text-brand-subtext mt-1 truncate">
                {aStats.pendingGradingCount > 0
                  ? `kèm ${aStats.pendingGradingCount} bài tập chờ chấm`
                  : aStats.pendingLeaveCount > 0
                  ? 'cần xử lý sớm'
                  : 'đã duyệt hết các đơn'}
              </span>
            </div>
          </div>
        </button>

        {/* Thống kê 4: Tỷ lệ thu học phí tháng đang chọn */}
        <button
          type="button"
          onClick={() => navigate(ROUTES.TUITION)}
          className="lg:col-span-3 text-left bg-white border border-brand-border hover:border-brand-pinkAccent rounded-2xl p-3.5 md:p-5 shadow-card flex items-center justify-between min-w-0 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 md:gap-3.5 min-w-0">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-brand-pinkChip flex items-center justify-center text-brand-pinkText flex-shrink-0">
              <DollarSign className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="font-serif-title text-[22px] md:text-[28px] font-bold text-brand-text leading-none">
                  {tuitionRateDisplay}
                </span>
                <span className="text-[13px] md:text-[14px] font-bold text-brand-subtext leading-none">
                  Học phí
                </span>
              </div>
              <span className="text-[12px] font-medium text-brand-subtext mt-1 truncate">
                {aStats.unpaidRecordsCount > 0
                  ? `${aStats.unpaidRecordsCount} phiếu chưa đóng (${formatMonthLabel(
                      selectedMonth
                    )})`
                  : `Thu học phí ${formatMonthLabel(selectedMonth)}`}
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* ==================== HÀNG 3: LỊCH HỌC HÔM NAY (7 cột) & ĐƠN XIN NGHỈ CHỜ DUYỆT (5 cột) ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 flex-shrink-0">
        {/* THẺ 1 (7 cột): Lịch học hôm nay hoặc Ca dạy sắp tới */}
        <section className="lg:col-span-7 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between pb-2.5 border-b border-brand-border">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                  {todaySessions.length > 0 ? 'Lịch dạy hôm nay' : 'Ca dạy sắp tới trong tuần'}
                </h2>
                <span className="text-[12px] font-bold px-2.5 py-0.5 rounded-full bg-brand-blueSoft text-brand-blueText">
                  {todaySessions.length > 0
                    ? `${aStats.todaySessionsCount} ca`
                    : `${upcomingAdminSessions.length} ca kế tiếp`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate(ROUTES.SCHEDULE)}
                className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Mở lịch tuần</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {todaySessions.length > 0 ? (
              <div className="divide-y divide-[#F3D9E3] mt-1">
                {todaySessions.map((ses) => (
                  <button
                    key={ses.id}
                    type="button"
                    disabled={ses.isCancelled}
                    onClick={() =>
                      navigate(`${ROUTES.CLASSES}/${ses.classId}?date=${ses.date}`)
                    }
                    className={cn(
                      'w-full text-left flex flex-wrap items-center justify-between py-3 px-2 gap-2 rounded-xl transition-colors',
                      ses.isCancelled
                        ? 'opacity-65 cursor-default'
                        : !ses.isMarked
                        ? 'border-l-4 border-brand-pinkAccent bg-[#FFF9FB] hover:bg-[#FFEFF5] cursor-pointer'
                        : 'hover:bg-[#F7FAFE] cursor-pointer'
                    )}
                  >
                    <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[12px] font-bold bg-[#E9F3FF] text-[#1F4E79]">
                        {ses.startTime}–{ses.endTime}
                      </span>
                      <span className="text-[14px] font-bold text-brand-text">
                        {ses.className}
                      </span>
                      <span className="text-[12px] text-brand-subtext">
                        · {ses.roomNumber} · {ses.totalStudents} học sinh
                      </span>
                    </div>

                    {ses.isCancelled ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-bold bg-[#F1EFF2] text-[#6B5560]">
                        <Ban className="w-3.5 h-3.5" />
                        <span>Đã báo nghỉ</span>
                      </span>
                    ) : ses.isMarked ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold bg-[#E6F4EA] text-[#137333]">
                        <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                        <span>
                          Đã điểm danh {ses.presentCount}/{ses.totalStudents}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold bg-brand-pinkChip text-brand-pinkText">
                        <UserCheck className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>Bấm để điểm danh</span>
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : upcomingAdminSessions.length > 0 ? (
              <div className="mt-2 space-y-2">
                <p className="text-[12px] text-brand-subtext bg-[#FFF6F9] border border-brand-border/80 rounded-xl px-3 py-2">
                  Hôm nay ({formatDateDMY(todayStr)}) không có ca dạy. Dưới đây là các ca dạy gần nhất
                  trong 7 ngày tới:
                </p>
                <div className="divide-y divide-[#F3D9E3]">
                  {upcomingAdminSessions.map((ses) => (
                    <button
                      key={ses.id}
                      type="button"
                      onClick={() =>
                        navigate(`${ROUTES.CLASSES}/${ses.classId}?date=${ses.date}`)
                      }
                      className="w-full text-left flex flex-wrap items-center justify-between py-2.5 px-2 gap-2 hover:bg-[#FFF8FB] rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[12px] font-bold bg-[#FFE0EB] text-[#A61E4D]">
                          {ses.weekdayLabel}, {formatDateShortDM(ses.date)}
                        </span>
                        <span className="text-[12px] font-bold text-[#1F4E79]">
                          {ses.startTime}–{ses.endTime}
                        </span>
                        <span className="text-[14px] font-bold text-brand-text">
                          {ses.className}
                        </span>
                      </div>
                      <span className="text-[12px] text-brand-subtext font-semibold">
                        {ses.roomNumber} · {ses.totalStudents} HS
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <BookOpen className="w-8 h-8 mx-auto text-brand-subtext/50" />
                <p className="text-[14px] font-bold text-brand-text">
                  Chưa có ca dạy nào trong thời khóa biểu
                </p>
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.SCHEDULE)}
                  className="text-[13px] font-bold text-brand-blueAction hover:underline cursor-pointer"
                >
                  Thiết lập lịch học ngay →
                </button>
              </div>
            )}
          </div>
        </section>

        {/* THẺ 2 (5 cột): Đơn xin nghỉ chờ duyệt (Duyệt thật trực tiếp) */}
        <section className="lg:col-span-5 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between pb-2.5 border-b border-brand-border">
              <div className="flex items-center gap-2">
                <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                  Đơn xin nghỉ chờ duyệt
                </h2>
                <span className="text-[12px] font-bold px-2.5 py-0.5 rounded-full bg-brand-pinkChip text-brand-pinkText">
                  {aStats.pendingLeaveCount} đơn
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate(ROUTES.LEAVE_REQUESTS)}
                className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Xem tất cả</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingLeaves.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <div className="w-11 h-11 mx-auto rounded-2xl bg-[#E6F4EA] text-[#137333] flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <p className="text-[14px] font-bold text-brand-text">
                  Không có đơn xin nghỉ nào tồn đọng
                </p>
                <p className="text-[12px] text-brand-subtext">
                  Mọi đơn xin nghỉ của học sinh gửi lên sẽ xuất hiện ngay tại đây để duyệt nhanh.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F3D9E3] mt-1">
                {pendingLeaves.slice(0, 4).map((req) => {
                  const isBusy = reviewingLeaveId === req.id;
                  return (
                    <div
                      key={req.id}
                      className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 py-3"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14px] font-bold text-brand-text">
                            {req.studentName}
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-brand-blueChip text-brand-blueText">
                            {req.className}
                          </span>
                        </div>
                        <div className="text-[12px] text-brand-subtext line-clamp-2">
                          Xin nghỉ{' '}
                          <strong className="text-brand-text font-semibold">
                            {formatDateDMY(req.leaveDate)}
                          </strong>{' '}
                          · Lý do: <span className="italic">“{req.reason}”</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full md:w-auto flex-shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleQuickReviewLeave(req.id, req.studentName, 'APPROVED')
                          }
                          className="flex-1 md:flex-initial min-h-[38px] md:min-h-0 px-3 py-1.5 rounded-lg bg-brand-blueAction text-white text-[12px] font-bold hover:bg-[#255b8b] disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                        >
                          {isBusy ? '...' : 'Duyệt'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleQuickReviewLeave(req.id, req.studentName, 'REJECTED')
                          }
                          className="flex-1 md:flex-initial min-h-[38px] md:min-h-0 px-2.5 py-1.5 rounded-lg border border-brand-border text-[12px] font-semibold text-brand-subtext hover:text-[#A61E4D] hover:border-[#F8A5C2] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ==================== HÀNG 4: HỌC PHÍ THÁNG, LỊCH THÁNG TƯƠNG TÁC & THÔNG BÁO GẦN ĐÂY ==================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-6 flex-shrink-0">
        {/* THẺ 1 (4 cột): Học phí theo tháng */}
        <section className="lg:col-span-4 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                Học phí {formatMonthLabel(selectedMonth)}
              </h2>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftYearMonth(m, -1))}
                  className="w-7 h-7 rounded-lg border border-brand-border flex items-center justify-center text-brand-subtext hover:text-brand-text hover:bg-[#FFF6F9] cursor-pointer"
                  title="Tháng trước"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftYearMonth(m, 1))}
                  className="w-7 h-7 rounded-lg border border-brand-border flex items-center justify-center text-brand-subtext hover:text-brand-text hover:bg-[#FFF6F9] cursor-pointer"
                  title="Tháng sau"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2 flex-wrap">
              <span className="font-serif-title text-[28px] font-bold text-brand-pinkText leading-none">
                {tuitionRateDisplay}
              </span>
              <div className="text-[12px] text-right">
                <span className="font-semibold text-brand-text">
                  Đã thu: {formatCurrencyVND(tuition?.paidAmount || 0)}
                </span>
                <span className="text-brand-subtext">
                  {' '}
                  | Còn: {formatCurrencyVND(tuition?.unpaidAmount || 0)}
                </span>
              </div>
            </div>

            <div className="w-full h-3 bg-[#FFE4EE] rounded-full overflow-hidden mt-2 border border-[#F3D9E3]">
              <div
                className="h-full bg-brand-pinkAccent rounded-full transition-all duration-500"
                style={{
                  width: `${
                    tuition && tuition.collectionRate !== null
                      ? Math.min(100, tuition.collectionRate)
                      : 0
                  }%`,
                }}
              />
            </div>

            {tuition && tuition.unpaidList.length > 0 ? (
              <div className="divide-y divide-[#F3D9E3] text-[13px] mt-3">
                {tuition.unpaidList.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(`${ROUTES.TUITION}/${item.classId}`)}
                    className="w-full text-left flex items-center justify-between py-2 hover:bg-[#FFF8FB] px-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-brand-text truncate">
                        {item.studentName}
                      </span>
                      <span className="text-[11px] text-brand-subtext font-semibold flex-shrink-0">
                        · {item.className}
                      </span>
                    </div>
                    <span className="font-bold text-brand-pinkText text-[12px] flex-shrink-0">
                      {formatCurrencyVND(item.amount)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-[12px] text-brand-subtext">
                {tuition && tuition.totalAmount > 0
                  ? '100% phiếu học phí tháng này đã hoàn tất thanh toán!'
                  : `Chưa phát hành phiếu thu học phí cho ${formatMonthLabel(selectedMonth)}.`}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-brand-border flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate(ROUTES.TUITION)}
              className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>
                {tuition && tuition.unpaidCount > 4
                  ? `Xem tất cả ${tuition.unpaidCount} phiếu chưa đóng`
                  : 'Quản lý sổ thu học phí'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {selectedMonth !== currentMonth && (
              <button
                type="button"
                onClick={() => setSelectedMonth(currentMonth)}
                className="text-[11px] font-bold text-[#A61E4D] hover:underline cursor-pointer"
              >
                Về tháng này
              </button>
            )}
          </div>
        </section>

        {/* THẺ 2 (4 cột): Lịch tháng tương tác */}
        <section className="lg:col-span-4 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                Lịch {formatMonthLabel(selectedMonth)}
              </h2>
              <div className="flex items-center gap-1.5 text-brand-subtext text-[12px]">
                <span className="w-2 h-2 rounded-full bg-[#D6336C] inline-block" />
                <span>Ngày có ca dạy</span>
              </div>
            </div>

            <div className="mt-2.5">
              <div className="grid grid-cols-7 text-center text-[12px] font-bold text-brand-subtext pb-1.5">
                <span>T2</span>
                <span>T3</span>
                <span>T4</span>
                <span>T5</span>
                <span>T6</span>
                <span>T7</span>
                <span>CN</span>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {adminCalendarCells.map((cell) => {
                  if (!cell.day || !cell.dateStr) {
                    return <div key={cell.key} className="h-8" />;
                  }
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedCalDate;
                  const hasClasses = cell.sessionCount > 0;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() =>
                        setSelectedCalDate((prev) =>
                          prev === cell.dateStr ? null : cell.dateStr
                        )
                      }
                      className={cn(
                        'h-9 rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer',
                        isSelected
                          ? 'bg-[#FFE0EB] text-[#A61E4D] ring-1 ring-[#D6336C]'
                          : isToday
                          ? 'bg-brand-raspberry text-white font-bold shadow-2xs'
                          : hasClasses
                          ? 'hover:bg-[#FFF6F9] font-bold text-brand-text'
                          : 'hover:bg-slate-50 text-brand-subtext font-normal'
                      )}
                    >
                      <span className="text-[12px] leading-none">
                        {String(cell.day).padStart(2, '0')}
                      </span>
                      {hasClasses && !isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D6336C] mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Khung xem nhanh ca dạy khi bấm vào 1 ngày trên lịch */}
            {selectedCalDate && (
              <div className="mt-3 pt-2.5 border-t border-brand-border space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-bold text-brand-text">
                    Ca dạy ngày {formatDateDMY(selectedCalDate)}:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCalDate(null)}
                    className="text-[11px] font-semibold text-brand-subtext hover:text-brand-text cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
                {selectedDaySessions.length === 0 ? (
                  <p className="text-[12px] text-brand-subtext italic">
                    Không có ca dạy nào trong ngày này.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-[110px] overflow-y-auto">
                    {selectedDaySessions.map((cs) => (
                      <button
                        key={cs.id}
                        type="button"
                        disabled={cs.isCancelled}
                        onClick={() =>
                          navigate(
                            `${ROUTES.CLASSES}/${cs.classId}?date=${selectedCalDate}`
                          )
                        }
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#FFF6F9] hover:bg-[#FFE8F0] flex items-center justify-between text-[12px] transition-colors cursor-pointer"
                      >
                        <span className="font-bold text-brand-text truncate">
                          {cs.startTime} · {cs.className}
                        </span>
                        <span
                          className={cn(
                            'text-[11px] font-bold flex-shrink-0',
                            cs.isCancelled
                              ? 'text-brand-subtext line-through'
                              : cs.isMarked
                              ? 'text-[#137333]'
                              : 'text-[#A61E4D]'
                          )}
                        >
                          {cs.isCancelled
                            ? 'Nghỉ'
                            : cs.isMarked
                            ? `Đã ĐD ${cs.presentCount}/${cs.totalStudents}`
                            : 'Điểm danh →'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* THẺ 3 (4 cột): Thông báo gần đây */}
        <section className="md:col-span-2 lg:col-span-4 bg-white border border-brand-border rounded-2xl p-5 shadow-card flex flex-col justify-between min-w-0 gap-3">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <h2 className="font-serif-title text-[18px] font-bold text-brand-text">
                Thông báo gần đây
              </h2>
              <button
                type="button"
                onClick={() => navigate(ROUTES.NOTIFICATIONS)}
                className="text-[13px] font-bold text-brand-blueAction hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Quản lý</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!adminData?.recentNotifications ||
            adminData.recentNotifications.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Bell className="w-8 h-8 mx-auto text-brand-subtext/50" />
                <p className="text-[13px] text-brand-subtext">
                  Chưa có thông báo nào trong lịch sử hệ thống.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F3D9E3] mt-1">
                {adminData.recentNotifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => navigate(ROUTES.NOTIFICATIONS)}
                    className="w-full text-left flex items-center justify-between py-2.5 gap-2 hover:bg-[#FFF8FB] px-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={cn(
                          'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0',
                          n.category === 'TUITION'
                            ? 'bg-brand-pinkChip text-brand-pinkText'
                            : 'bg-brand-blueChip text-brand-blueText'
                        )}
                      >
                        {n.category === 'TUITION' ? (
                          <DollarSign className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <Bell className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13px] font-bold text-brand-text leading-tight truncate">
                          {n.title}
                        </span>
                        <span className="text-[11px] text-brand-subtext truncate">
                          {n.recipientsSummary || `${n.recipientCount} học sinh`} ·{' '}
                          {formatRelativeTimeVN(n.createdAt)}
                        </span>
                      </div>
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold flex-shrink-0',
                        n.source === 'AUTO'
                          ? 'bg-brand-blueChip text-brand-blueText'
                          : 'bg-[#FFE0EB] text-[#A61E4D]'
                      )}
                    >
                      Đã đọc {n.readCount}/{n.recipientCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
