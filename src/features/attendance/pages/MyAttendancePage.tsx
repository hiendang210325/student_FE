import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCheck,
  CheckCircle2,
  CalendarOff,
  XCircle,
  Clock,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  MapPin,
  User,
  Ban,
  Loader2,
  AlertCircle,
  Send,
  RotateCcw,
  MessageSquareText,
  Sparkles,
  Layers,
} from 'lucide-react';
import { classApi } from '@/features/classes/api/classApi';
import {
  MyAttendanceResponseData,
  StudentAttendanceSessionItem,
  StudentSessionAttendanceStatus,
} from '@/features/classes/types/class.types';
import { ROUTES } from '@/routes/paths';
import { cn } from '@/lib/utils';

type StatusFilterTab =
  | 'ALL'
  | 'PRESENT'
  | 'EXCUSED'
  | 'ABSENT'
  | 'PENDING_SESSION'
  | 'CANCELLED';

const getCurrentYearMonth = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const getTodayYMD = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
};

const shiftYearMonth = (ym: string, deltaMonths: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const formatMonthVN = (ym: string): string => {
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  return `Tháng ${Number(m)}/${y}`;
};

const formatDateDMY = (ymd: string): string => {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const STATUS_META: Record<
  StudentSessionAttendanceStatus,
  {
    label: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    dotColor: string;
    accentBorder: string;
  }
> = {
  PRESENT: {
    label: 'Có mặt',
    badgeBg: '#E6F4EA',
    badgeText: '#137333',
    badgeBorder: '#B7DFC2',
    dotColor: '#16A34A',
    accentBorder: '#22C55E',
  },
  EXCUSED: {
    label: 'Nghỉ có phép',
    badgeBg: '#DCEBFA',
    badgeText: '#1F4E79',
    badgeBorder: '#A9CEF4',
    dotColor: '#2F6FA8',
    accentBorder: '#2F6FA8',
  },
  ABSENT: {
    label: 'Vắng không phép',
    badgeBg: '#FFE0EB',
    badgeText: '#A61E4D',
    badgeBorder: '#F8A5C2',
    dotColor: '#D6336C',
    accentBorder: '#D6336C',
  },
  UNMARKED: {
    label: 'Chưa điểm danh',
    badgeBg: '#FEF3C7',
    badgeText: '#B45309',
    badgeBorder: '#FCD34D',
    dotColor: '#D97706',
    accentBorder: '#F59E0B',
  },
  UPCOMING: {
    label: 'Sắp tới',
    badgeBg: '#F4F0F7',
    badgeText: '#5B4B66',
    badgeBorder: '#DFD5E8',
    dotColor: '#8B7B9B',
    accentBorder: '#C7B8D6',
  },
  CANCELLED: {
    label: 'Lớp báo nghỉ',
    badgeBg: '#F1EFF2',
    badgeText: '#6B5560',
    badgeBorder: '#DDD5DA',
    dotColor: '#9CA3AF',
    accentBorder: '#CBD5E1',
  },
};

export const MyAttendancePage: React.FC = () => {
  const navigate = useNavigate();
  const todayStr = getTodayYMD();
  const currentMonth = getCurrentYearMonth();

  const [viewMode, setViewMode] = useState<'month' | 'all'>('month');
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilterTab>('ALL');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [data, setData] = useState<MyAttendanceResponseData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAttendanceData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await classApi.getMyAttendance({
        month: viewMode === 'all' ? 'all' : selectedMonth,
        className: selectedClass,
      });
      if (res.data) {
        setData(res.data);
      }
    } catch (err: any) {
      setError(err?.message || 'Không thể tải dữ liệu điểm danh của em.');
    } finally {
      setIsLoading(false);
    }
  }, [viewMode, selectedMonth, selectedClass]);

  useEffect(() => {
    fetchAttendanceData();
  }, [fetchAttendanceData]);

  // Xóa bộ lọc ngày lẻ khi chuyển sang tháng khác hoặc chuyển sang chế độ Toàn khóa
  useEffect(() => {
    setSelectedDate(null);
  }, [selectedMonth, viewMode]);

  // Dựng lưới lịch tháng (Thứ 2 -> Chủ Nhật)
  const calendarCells = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    if (!year || !month) return [];

    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // Đưa Chủ Nhật (0) về vị trí cuối tuần (6), Thứ 2 (1) về đầu tuần (0)
    const leadingEmpty = (firstDay.getDay() + 6) % 7;

    const sessionsByDate = new Map<string, StudentAttendanceSessionItem[]>();
    for (const s of data?.sessions || []) {
      const arr = sessionsByDate.get(s.date) || [];
      arr.push(s);
      sessionsByDate.set(s.date, arr);
    }

    const cells: Array<{
      key: string;
      day: number | null;
      dateStr: string | null;
      sessions: StudentAttendanceSessionItem[];
    }> = [];

    for (let i = 0; i < leadingEmpty; i++) {
      cells.push({
        key: `empty-start-${i}`,
        day: null,
        dateStr: null,
        sessions: [],
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
      cells.push({
        key: dateStr,
        day,
        dateStr,
        sessions: sessionsByDate.get(dateStr) || [],
      });
    }

    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < trailing; i++) {
      cells.push({
        key: `empty-end-${i}`,
        day: null,
        dateStr: null,
        sessions: [],
      });
    }

    return cells;
  }, [selectedMonth, data?.sessions]);

  const filteredSessions = useMemo(() => {
    const all = data?.sessions || [];
    return all.filter((item) => {
      if (selectedDate && item.date !== selectedDate) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'PRESENT') return item.status === 'PRESENT';
      if (statusFilter === 'EXCUSED') return item.status === 'EXCUSED';
      if (statusFilter === 'ABSENT') return item.status === 'ABSENT';
      if (statusFilter === 'PENDING_SESSION') {
        return item.status === 'UNMARKED' || item.status === 'UPCOMING';
      }
      if (statusFilter === 'CANCELLED') return item.status === 'CANCELLED';
      return true;
    });
  }, [data?.sessions, selectedDate, statusFilter]);

  const stats = data?.stats || {
    attendanceRate: null,
    recordedCount: 0,
    presentCount: 0,
    excusedCount: 0,
    excusedRecordedCount: 0,
    absentCount: 0,
    unmarkedCount: 0,
    upcomingCount: 0,
    cancelledCount: 0,
  };

  const rateText =
    stats.attendanceRate !== null
      ? `${String(stats.attendanceRate).replace('.', ',')}%`
      : '—';

  const handleRequestLeaveForSession = (session: StudentAttendanceSessionItem) => {
    const params = new URLSearchParams({
      className: session.className,
      leaveDate: session.date,
    });
    navigate(`${ROUTES.LEAVE_REQUESTS}?${params.toString()}`);
  };

  return (
    <div className="w-full max-w-[1360px] mx-auto p-0 lg:p-8 flex flex-col gap-5 bg-brand-page text-brand-text select-none">
      {/* ==================== HÀNG 1: TIÊU ĐỀ & BỘ CHỌN THÁNG / LỚP ==================== */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-brand-border rounded-2xl p-4 sm:p-5 shadow-card">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center flex-shrink-0">
              <UserCheck className="w-5 h-5" strokeWidth={2} />
            </div>
            <h1 className="font-serif-title text-[22px] sm:text-[26px] font-bold text-brand-text leading-tight">
              Điểm danh của tôi
            </h1>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-[12px] font-bold bg-brand-blueChip text-brand-blueText">
              {viewMode === 'all' ? 'Tất cả thời gian' : formatMonthVN(selectedMonth)}
            </span>
          </div>

          <p className="text-[13px] text-brand-subtext font-medium">
            {data?.student ? (
              <>
                Học sinh:{' '}
                <strong className="text-brand-text font-bold">{data.student.fullName}</strong> · Mã
                HS: <strong className="text-brand-text font-bold">{data.student.studentCode}</strong>
                {data.student.classes.length > 0 && (
                  <>
                    {' '}
                    · Lớp đang học:{' '}
                    <span className="text-[#A61E4D] font-bold">
                      {data.student.classes.join(', ')}
                    </span>
                  </>
                )}
              </>
            ) : (
              'Theo dõi lịch sử chuyên cần, các buổi nghỉ có phép và lịch học sắp tới của em.'
            )}
          </p>
        </div>

        {/* Điều hướng Toàn khóa / Theo tháng */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (viewMode === 'all') {
                setViewMode('month');
              } else {
                setViewMode('all');
                setStatusFilter('PRESENT');
              }
            }}
            className={cn(
              'h-10 px-3.5 rounded-xl border text-[12px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer',
              viewMode === 'all'
                ? 'bg-[#A61E4D] text-white border-[#A61E4D] shadow-xs'
                : 'bg-white text-brand-text border-brand-border hover:bg-[#FFE0EB]/40'
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Tất cả ngày đi học</span>
          </button>

          {viewMode === 'month' ? (
            <>
              <div className="inline-flex items-center bg-[#FFF6F9] border border-brand-border rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, -1))}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-brand-text hover:bg-white transition-colors cursor-pointer"
                  title="Tháng trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  aria-label="Chọn tháng điểm danh"
                  className="bg-transparent px-2.5 py-1 text-[13px] font-bold text-brand-text focus:outline-none cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, 1))}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-brand-text hover:bg-white transition-colors cursor-pointer"
                  title="Tháng sau"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {selectedMonth !== currentMonth && (
                <button
                  type="button"
                  onClick={() => setSelectedMonth(currentMonth)}
                  className="h-10 px-3.5 rounded-xl border border-brand-border bg-white hover:bg-[#FFF6F9] text-[12px] font-bold text-[#1F4E79] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tháng này</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setViewMode('month');
                setStatusFilter('ALL');
              }}
              className="h-10 px-3.5 rounded-xl border border-brand-border bg-white hover:bg-[#DCEBFA]/50 text-[12px] font-bold text-[#1F4E79] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Xem theo tháng</span>
            </button>
          )}
        </div>
      </header>

      {/* Thanh chọn Lớp học (nếu học sinh theo học từ 1 lớp trở lên) */}
      {data?.classes && data.classes.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="text-[12px] font-bold text-brand-subtext uppercase tracking-wider mr-1 flex-shrink-0">
            Lớp học:
          </span>
          <button
            type="button"
            onClick={() => setSelectedClass('all')}
            className={cn(
              'h-9 px-3.5 rounded-full text-[13px] font-bold border transition-all flex-shrink-0 cursor-pointer',
              selectedClass === 'all'
                ? 'bg-[#A61E4D] text-white border-[#A61E4D] shadow-xs'
                : 'bg-white text-brand-text border-brand-border hover:bg-[#FFE0EB]/40'
            )}
          >
            Tất cả lớp ({data.classes.length})
          </button>
          {data.classes.map((cls) => (
            <button
              key={cls.id}
              type="button"
              onClick={() => setSelectedClass(cls.name)}
              className={cn(
                'h-9 px-3.5 rounded-full text-[13px] font-bold border transition-all flex-shrink-0 cursor-pointer',
                selectedClass === cls.name
                  ? 'bg-[#2F6FA8] text-white border-[#2F6FA8] shadow-xs'
                  : 'bg-white text-brand-text border-brand-border hover:bg-[#DCEBFA]/50'
              )}
            >
              {cls.name}
            </button>
          ))}
        </div>
      )}

      {/* ==================== HÀNG 2: 4 Ô THỐNG KÊ CHUYÊN CẦN ==================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Ô 1: Tỷ lệ chuyên cần thực tế */}
        <div className="bg-white border border-brand-border rounded-2xl p-4 shadow-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] sm:text-[13px] font-bold text-brand-subtext">
              Tỷ lệ chuyên cần
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4" strokeWidth={2} />
            </div>
          </div>
          <div>
            <div className="font-serif-title text-[26px] sm:text-[30px] font-bold text-brand-text leading-none">
              {rateText}
            </div>
            <p className="text-[11px] sm:text-[12px] text-brand-subtext font-medium mt-1.5">
              {stats.recordedCount > 0
                ? `${stats.presentCount}/${stats.recordedCount} buổi lớp đã điểm danh`
                : 'Chưa có buổi điểm danh trong tháng'}
            </p>
            <div className="w-full h-2 rounded-full bg-[#FFE4EE] overflow-hidden mt-2">
              <div
                className="h-full rounded-full bg-[#D6336C] transition-all duration-500"
                style={{
                  width: `${stats.attendanceRate !== null ? Math.min(100, stats.attendanceRate) : 0}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Ô 2: Có mặt */}
        <div className="bg-white border border-brand-border rounded-2xl p-4 shadow-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] sm:text-[13px] font-bold text-brand-subtext">Có mặt</span>
            <div className="w-8 h-8 rounded-xl bg-[#E6F4EA] text-[#137333] flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-serif-title text-[26px] sm:text-[30px] font-bold text-[#137333] leading-none">
                {stats.presentCount}
              </span>
              <span className="text-[13px] font-bold text-brand-subtext">buổi</span>
            </div>
            <p className="text-[11px] sm:text-[12px] text-brand-subtext font-medium mt-1.5">
              Đi học đầy đủ, đã ghi nhận
            </p>
          </div>
        </div>

        {/* Ô 3: Nghỉ có phép */}
        <div className="bg-white border border-brand-border rounded-2xl p-4 shadow-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] sm:text-[13px] font-bold text-brand-subtext">
              Nghỉ có phép
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#DCEBFA] text-[#1F4E79] flex items-center justify-center flex-shrink-0">
              <CalendarOff className="w-4 h-4" strokeWidth={2} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-serif-title text-[26px] sm:text-[30px] font-bold text-[#1F4E79] leading-none">
                {stats.excusedCount}
              </span>
              <span className="text-[13px] font-bold text-brand-subtext">buổi</span>
            </div>
            <p className="text-[11px] sm:text-[12px] text-brand-subtext font-medium mt-1.5">
              Có đơn xin nghỉ đã được duyệt
            </p>
          </div>
        </div>

        {/* Ô 4: Vắng không phép */}
        <div className="bg-white border border-brand-border rounded-2xl p-4 shadow-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] sm:text-[13px] font-bold text-brand-subtext">
              Vắng không phép
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center flex-shrink-0">
              <XCircle className="w-4 h-4" strokeWidth={2} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-serif-title text-[26px] sm:text-[30px] font-bold text-[#A61E4D] leading-none">
                {stats.absentCount}
              </span>
              <span className="text-[13px] font-bold text-brand-subtext">buổi</span>
            </div>
            <p className="text-[11px] sm:text-[12px] text-brand-subtext font-medium mt-1.5">
              Vắng mặt không có đơn duyệt
            </p>
          </div>
        </div>
      </div>

      {/* ==================== NỘI DUNG CHÍNH ==================== */}
      {isLoading ? (
        <div className="bg-white border border-brand-border rounded-2xl p-12 flex flex-col items-center justify-center gap-3 shadow-card">
          <Loader2 className="w-8 h-8 animate-spin text-[#2F6FA8]" />
          <span className="text-[14px] font-semibold text-brand-subtext">
            Đang tải lịch sử điểm danh của em...
          </span>
        </div>
      ) : error ? (
        <div className="bg-white border border-brand-border rounded-2xl p-10 text-center space-y-3 shadow-card">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="font-serif-title text-[20px] font-bold text-brand-text">
            Không thể tải dữ liệu điểm danh
          </h2>
          <p className="text-[13px] text-brand-subtext max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={fetchAttendanceData}
            className="h-10 px-4 rounded-xl bg-[#2F6FA8] text-white text-[13px] font-bold hover:bg-[#1F4E79] transition-colors cursor-pointer"
          >
            Thử tải lại
          </button>
        </div>
      ) : !data?.student ? (
        <div className="bg-white border border-brand-border rounded-2xl p-10 text-center space-y-3 shadow-card">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#DCEBFA] text-[#1F4E79] flex items-center justify-center">
            <UserCheck className="w-6 h-6" />
          </div>
          <h2 className="font-serif-title text-[20px] font-bold text-brand-text">
            Chưa liên kết hồ sơ học sinh
          </h2>
          <p className="text-[13px] text-brand-subtext max-w-md mx-auto">
            Tài khoản hiện tại chưa được gắn với hồ sơ học sinh nào. Nếu bạn đang đăng nhập bằng tài
            khoản Giáo viên (Admin), hãy dùng tài khoản Học sinh để xem dữ liệu điểm danh cá nhân.
          </p>
        </div>
      ) : data.classes.length === 0 ? (
        <div className="bg-white border border-brand-border rounded-2xl p-10 text-center space-y-3 shadow-card">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center">
            <CalendarIcon className="w-6 h-6" />
          </div>
          <h2 className="font-serif-title text-[20px] font-bold text-brand-text">
            Em chưa được xếp vào lớp học nào
          </h2>
          <p className="text-[13px] text-brand-subtext max-w-md mx-auto">
            Khi giáo viên thêm em vào lớp học, lịch học và trạng thái điểm danh từng buổi sẽ hiển thị
            đầy đủ tại đây.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* CỘT TRÁI (5 cột): LỊCH THÁNG HOẶC THỐNG KÊ THEO TỪNG THÁNG */}
          {viewMode === 'all' ? (
            <section className="lg:col-span-5 bg-white border border-brand-border rounded-2xl p-4 sm:p-5 shadow-card flex flex-col gap-3">
              <div className="flex items-center gap-2 pb-2.5 border-b border-brand-border">
                <Layers className="w-4 h-4 text-[#A61E4D]" strokeWidth={2} />
                <h2 className="font-serif-title text-[17px] font-bold text-brand-text">
                  Tổng hợp ngày đi học theo tháng
                </h2>
              </div>

              {!data.monthSummaries || data.monthSummaries.length === 0 ? (
                <p className="text-[13px] text-brand-subtext py-6 text-center">
                  Chưa có dữ liệu điểm danh theo tháng.
                </p>
              ) : (
                <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                  {data.monthSummaries.map((ms) => (
                    <button
                      key={ms.month}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(ms.month);
                        setViewMode('month');
                        setStatusFilter('ALL');
                      }}
                      className="w-full text-left p-3 rounded-xl border border-brand-border bg-[#FFF9FB] hover:bg-[#FFEBF3] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div>
                        <span className="font-serif-title text-[15px] font-bold text-brand-text">
                          {formatMonthVN(ms.month)}
                        </span>
                        <p className="text-[11px] text-brand-subtext mt-0.5">
                          Bấm để mở lịch chi tiết tháng này
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5 text-[11px] font-bold">
                        <span className="px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333]">
                          {ms.presentCount} có mặt
                        </span>
                        {ms.excusedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#DCEBFA] text-[#1F4E79]">
                            {ms.excusedCount} phép
                          </span>
                        )}
                        {ms.absentCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFE0EB] text-[#A61E4D]">
                            {ms.absentCount} vắng
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : (
          <section className="lg:col-span-5 bg-white border border-brand-border rounded-2xl p-4 sm:p-5 shadow-card flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-brand-border">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-[#A61E4D]" strokeWidth={2} />
                <h2 className="font-serif-title text-[17px] font-bold text-brand-text">
                  Lịch chuyên cần {formatMonthVN(selectedMonth)}
                </h2>
              </div>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="text-[12px] font-bold text-[#2F6FA8] hover:underline cursor-pointer"
                >
                  Xem cả tháng
                </button>
              )}
            </div>

            {/* Tiêu đề thứ T2 -> CN */}
            <div>
              <div className="grid grid-cols-7 text-center text-[12px] font-bold text-brand-subtext pb-2">
                <span>T2</span>
                <span>T3</span>
                <span>T4</span>
                <span>T5</span>
                <span>T6</span>
                <span>T7</span>
                <span>CN</span>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell) => {
                  if (!cell.day || !cell.dateStr) {
                    return <div key={cell.key} className="h-12 rounded-xl bg-transparent" />;
                  }

                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedDate;
                  const hasSessions = cell.sessions.length > 0;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() =>
                        setSelectedDate((prev) => (prev === cell.dateStr ? null : cell.dateStr))
                      }
                      className={cn(
                        'h-12 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all relative cursor-pointer',
                        isSelected
                          ? 'bg-[#FFE0EB]/70 border-[#D6336C] ring-2 ring-[#D6336C]/25'
                          : isToday
                          ? 'bg-[#FFF6F9] border-[#F8A5C2]'
                          : hasSessions
                          ? 'bg-[#FBF9FA] border-brand-border/70 hover:border-[#F8A5C2] hover:bg-[#FFF6F9]'
                          : 'bg-white border-transparent hover:bg-[#FBF9FA]'
                      )}
                      title={
                        hasSessions
                          ? `${formatDateDMY(cell.dateStr)}: ${cell.sessions
                              .map((s) => `${s.className} (${STATUS_META[s.status].label})`)
                              .join(', ')}`
                          : formatDateDMY(cell.dateStr)
                      }
                    >
                      <span
                        className={cn(
                          'text-[12px] leading-none',
                          isToday
                            ? 'font-extrabold text-[#D6336C]'
                            : hasSessions
                            ? 'font-bold text-brand-text'
                            : 'font-medium text-brand-subtext'
                        )}
                      >
                        {String(cell.day).padStart(2, '0')}
                      </span>

                      {/* Các chấm màu trạng thái buổi học trong ngày */}
                      <div className="flex items-center justify-center gap-1 min-h-[7px]">
                        {cell.sessions.slice(0, 3).map((s) => (
                          <span
                            key={s.id}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: STATUS_META[s.status].dotColor }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chú giải màu sắc */}
            <div className="pt-3 border-t border-brand-border grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-semibold text-brand-subtext">
              {(
                [
                  'PRESENT',
                  'EXCUSED',
                  'ABSENT',
                  'UNMARKED',
                  'UPCOMING',
                  'CANCELLED',
                ] as StudentSessionAttendanceStatus[]
              ).map((st) => (
                <div key={st} className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: STATUS_META[st].dotColor }}
                  />
                  <span className="truncate">{STATUS_META[st].label}</span>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-brand-subtext italic bg-[#FFF6F9] border border-brand-border/70 rounded-xl px-3 py-2">
              Mẹo: Nhấn vào một ngày bất kỳ trên lịch để lọc nhanh các buổi học của ngày đó. Các buổi{' '}
              <strong>Lớp báo nghỉ</strong> và <strong>Sắp tới</strong> không tính vào mẫu số tỷ lệ
              chuyên cần.
            </p>
          </section>
          )}

          {/* CỘT PHẢI (7 cột): DANH SÁCH CHI TIẾT TỪNG BUỔI HỌC */}
          <section className="lg:col-span-7 bg-white border border-brand-border rounded-2xl p-4 sm:p-5 shadow-card flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-brand-border">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-serif-title text-[17px] font-bold text-brand-text">
                  Chi tiết từng buổi học
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[12px] font-bold bg-[#FFE0EB] text-[#A61E4D]">
                  {filteredSessions.length} buổi
                </span>
                {selectedDate && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-bold bg-[#DCEBFA] text-[#1F4E79]">
                    <span>Ngày {formatDateDMY(selectedDate)}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(null)}
                      className="hover:underline ml-0.5 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                )}
              </div>

              {stats.upcomingCount > 0 && (
                <span className="text-[12px] font-semibold text-brand-subtext">
                  Còn {stats.upcomingCount} buổi sắp tới trong tháng
                </span>
              )}
            </div>

            {/* Bộ lọc theo trạng thái */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { key: 'ALL' as StatusFilterTab, label: `Tất cả (${data.sessions.length})` },
                { key: 'PRESENT' as StatusFilterTab, label: `Có mặt (${stats.presentCount})` },
                {
                  key: 'EXCUSED' as StatusFilterTab,
                  label: `Nghỉ có phép (${stats.excusedCount})`,
                },
                {
                  key: 'ABSENT' as StatusFilterTab,
                  label: `Vắng không phép (${stats.absentCount})`,
                },
                {
                  key: 'PENDING_SESSION' as StatusFilterTab,
                  label: `Chưa ĐD / Sắp tới (${stats.unmarkedCount + stats.upcomingCount})`,
                },
                ...(stats.cancelledCount > 0
                  ? [
                      {
                        key: 'CANCELLED' as StatusFilterTab,
                        label: `Lớp nghỉ (${stats.cancelledCount})`,
                      },
                    ]
                  : []),
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'h-8 px-3 rounded-lg text-[12px] font-bold transition-all flex-shrink-0 cursor-pointer',
                    statusFilter === tab.key
                      ? 'bg-brand-text text-white shadow-2xs'
                      : 'bg-[#FFF6F9] text-brand-subtext hover:text-brand-text border border-brand-border/70'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Danh sách buổi học */}
            {filteredSessions.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CalendarIcon className="w-9 h-9 mx-auto text-brand-subtext/50" />
                <p className="text-[14px] font-bold text-brand-text">
                  Không có buổi học nào khớp bộ lọc hiện tại
                </p>
                <p className="text-[12px] text-brand-subtext">
                  Hãy thử chọn trạng thái khác hoặc bấm xem toàn bộ các ngày trong tháng.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {filteredSessions.map((session) => {
                  const meta = STATUS_META[session.status];
                  const canRequestLeave =
                    session.date >= todayStr &&
                    session.status !== 'CANCELLED' &&
                    session.status !== 'PRESENT' &&
                    session.leaveStatus !== 'APPROVED';

                  return (
                    <div
                      key={session.id}
                      className="rounded-xl border border-brand-border bg-[#FFFCFD] hover:bg-[#FFF8FB] transition-colors p-3.5 sm:p-4 flex flex-col gap-2.5"
                      style={{ borderLeftWidth: '4px', borderLeftColor: meta.accentBorder }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        {/* Bên trái: Ngày, Lớp, Giờ học, Phòng */}
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-brand-text">
                              {session.weekdayLabel}, {formatDateDMY(session.date)}
                            </span>
                            {session.date === todayStr && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#D6336C] text-white">
                                Hôm nay
                              </span>
                            )}
                            <span className="px-2.5 py-0.5 rounded-md text-[12px] font-bold bg-[#DCEBFA] text-[#1F4E79]">
                              {session.className}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-brand-subtext font-medium">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#2F6FA8]" />
                              <span>{session.timeRange}</span>
                            </span>
                            {session.roomNumber && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#A61E4D]" />
                                <span>{session.roomNumber}</span>
                              </span>
                            )}
                            {session.teacherName && (
                              <span className="inline-flex items-center gap-1">
                                <User className="w-3.5 h-3.5 text-brand-subtext" />
                                <span>GV: {session.teacherName}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bên phải: Huy hiệu trạng thái + Nút xin nghỉ buổi này */}
                        <div className="flex items-center gap-2 self-start sm:self-center flex-wrap">
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-bold border"
                            style={{
                              backgroundColor: meta.badgeBg,
                              color: meta.badgeText,
                              borderColor: meta.badgeBorder,
                            }}
                          >
                            {session.status === 'PRESENT' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {session.status === 'EXCUSED' && <CalendarOff className="w-3.5 h-3.5" />}
                            {session.status === 'ABSENT' && <XCircle className="w-3.5 h-3.5" />}
                            {(session.status === 'UNMARKED' || session.status === 'UPCOMING') && (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            {session.status === 'CANCELLED' && <Ban className="w-3.5 h-3.5" />}
                            <span>{meta.label}</span>
                          </span>

                          {canRequestLeave &&
                            (session.leaveStatus === 'PENDING' ? (
                              <button
                                type="button"
                                onClick={() => navigate(ROUTES.LEAVE_REQUESTS)}
                                className="h-8 px-3 rounded-lg bg-[#FFE0EB] text-[#A61E4D] border border-[#F8A5C2] text-[12px] font-bold hover:bg-[#FFD0E1] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>Đơn đang chờ duyệt</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRequestLeaveForSession(session)}
                                className="h-8 px-3 rounded-lg bg-[#2F6FA8] text-white text-[12px] font-bold hover:bg-[#1F4E79] transition-colors inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>Xin nghỉ buổi này</span>
                              </button>
                            ))}
                        </div>
                      </div>

                      {/* Hiển thị thông tin đơn xin nghỉ / phản hồi giáo viên nếu có */}
                      {session.leaveStatus && (
                        <div className="mt-0.5 rounded-lg bg-[#FBF6EA]/90 border border-[#EDE2C8] px-3 py-2 text-[12px] text-brand-text space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#8C5874]">
                              Đơn xin nghỉ (
                              {session.leaveStatus === 'APPROVED'
                                ? 'Đã duyệt'
                                : session.leaveStatus === 'PENDING'
                                ? 'Đang chờ duyệt'
                                : 'Từ chối'}
                              ):
                            </span>
                            <span className="italic text-brand-subtext">
                              “{session.leaveReason || 'Không ghi lý do'}”
                            </span>
                          </div>
                          {session.teacherNote && (
                            <div className="flex items-start gap-1.5 text-[#1F4E79]">
                              <MessageSquareText className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                              <span>
                                <strong>Ghi chú giáo viên:</strong> {session.teacherNote}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
