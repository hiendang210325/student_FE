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
  Ban,
  Loader2,
  AlertCircle,
  ExternalLink,
  Layers,
  Check,
  X,
  MessageSquareText,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { studentApi } from '@/features/students/api/studentApi';
import { classApi } from '@/features/classes/api/classApi';
import {
  MyAttendanceResponseData,
  StudentAttendanceSessionItem,
  StudentSessionAttendanceStatus,
} from '@/features/classes/types/class.types';
import { ROUTES } from '@/routes/paths';
import { cn } from '@/lib/utils';

type HistoryStatusFilter = 'ALL' | 'PRESENT' | 'EXCUSED' | 'ABSENT';

const getCurrentYearMonth = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const shiftYearMonth = (ym: string, delta: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const formatDateDMY = (ymd: string): string => {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatMonthTitle = (ym: string): string => {
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  return `Tháng ${Number(m)}/${y}`;
};

const STATUS_STYLE: Record<
  StudentSessionAttendanceStatus,
  {
    label: string;
    bg: string;
    text: string;
    border: string;
    leftAccent: string;
  }
> = {
  PRESENT: {
    label: 'Có mặt',
    bg: '#E6F4EA',
    text: '#137333',
    border: '#B7DFC2',
    leftAccent: '#22C55E',
  },
  EXCUSED: {
    label: 'Nghỉ có phép',
    bg: '#DCEBFA',
    text: '#1F4E79',
    border: '#A9CEF4',
    leftAccent: '#2F6FA8',
  },
  ABSENT: {
    label: 'Vắng không phép',
    bg: '#FFE0EB',
    text: '#A61E4D',
    border: '#F8A5C2',
    leftAccent: '#D6336C',
  },
  UNMARKED: {
    label: 'Chưa điểm danh',
    bg: '#FEF3C7',
    text: '#B45309',
    border: '#FCD34D',
    leftAccent: '#F59E0B',
  },
  UPCOMING: {
    label: 'Sắp tới',
    bg: '#F4F0F7',
    text: '#5B4B66',
    border: '#DFD5E8',
    leftAccent: '#C7B8D6',
  },
  CANCELLED: {
    label: 'Lớp báo nghỉ',
    bg: '#F1EFF2',
    text: '#6B5560',
    border: '#DDD5DA',
    leftAccent: '#CBD5E1',
  },
};

export interface StudentAttendanceHistoryPanelProps {
  studentIdOrCode: string;
  studentName?: string;
  initialMonth?: string; // 'all' hoặc 'YYYY-MM'
  initialClassName?: string; // 'all' hoặc tên lớp
  defaultStatusFilter?: HistoryStatusFilter;
  canEditAttendance?: boolean;
  compact?: boolean;
  onCloseParentModal?: () => void;
  onAttendanceChanged?: () => void;
}

export const StudentAttendanceHistoryPanel: React.FC<
  StudentAttendanceHistoryPanelProps
> = ({
  studentIdOrCode,
  studentName,
  initialMonth = 'all',
  initialClassName = 'all',
  defaultStatusFilter = 'ALL',
  canEditAttendance = true,
  compact = false,
  onCloseParentModal,
  onAttendanceChanged,
}) => {
  const navigate = useNavigate();
  const currentMonth = getCurrentYearMonth();

  const [monthMode, setMonthMode] = useState<'all' | 'month'>(
    initialMonth === 'all' ? 'all' : 'month'
  );
  const [pickedMonth, setPickedMonth] = useState<string>(
    initialMonth !== 'all' ? initialMonth : currentMonth
  );
  const [selectedClass, setSelectedClass] = useState<string>(initialClassName);
  const [statusFilter, setStatusFilter] =
    useState<HistoryStatusFilter>(defaultStatusFilter);

  const [data, setData] = useState<MyAttendanceResponseData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingSessionId, setTogglingSessionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const effectiveMonthQuery = monthMode === 'all' ? 'all' : pickedMonth;

  const fetchHistory = useCallback(
    async (silent = false) => {
      if (!studentIdOrCode) return;
      if (!silent) setIsLoading(true);
      setError(null);
      try {
        const res = await studentApi.getStudentAttendance(studentIdOrCode, {
          month: effectiveMonthQuery,
          className: selectedClass,
        });
        if (res.data) {
          setData(res.data);
        }
      } catch (err: any) {
        setError(err?.message || 'Không thể tải lịch sử đi học của học sinh.');
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [studentIdOrCode, effectiveMonthQuery, selectedClass]
  );

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleToggleStudentPresent = async (
    session: StudentAttendanceSessionItem
  ) => {
    if (!data?.student) return;
    const isValidObjectId = /^[a-f\d]{24}$/i.test(session.classId);
    if (!isValidObjectId) return;

    const nextPresent = session.status !== 'PRESENT';
    setTogglingSessionId(session.id);
    try {
      await classApi.toggleSingleStudentAttendance(session.classId, {
        studentId: data.student.id,
        date: session.date,
        present: nextPresent,
      });
      setNotice(
        nextPresent
          ? `Đã đánh dấu Có mặt ngày ${formatDateDMY(session.date)} (${session.className}).`
          : `Đã bỏ điểm danh Có mặt ngày ${formatDateDMY(session.date)} (${session.className}).`
      );
      window.setTimeout(() => setNotice(null), 2800);
      await fetchHistory(true);
      onAttendanceChanged?.();
    } catch (err: any) {
      setNotice(err?.message || 'Không thể cập nhật trạng thái điểm danh.');
      window.setTimeout(() => setNotice(null), 3000);
    } finally {
      setTogglingSessionId(null);
    }
  };

  const filteredSessions = useMemo(() => {
    const list = data?.sessions || [];
    return list.filter((s) => {
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'PRESENT') return s.status === 'PRESENT';
      if (statusFilter === 'EXCUSED') return s.status === 'EXCUSED';
      if (statusFilter === 'ABSENT') return s.status === 'ABSENT';
      return true;
    });
  }, [data?.sessions, statusFilter]);

  // Gom nhóm các buổi theo từng tháng YYYY-MM
  const groupedByMonth = useMemo(() => {
    const map = new Map<string, StudentAttendanceSessionItem[]>();
    for (const s of filteredSessions) {
      const ym = s.date.slice(0, 7);
      const arr = map.get(ym) || [];
      arr.push(s);
      map.set(ym, arr);
    }
    return Array.from(map.entries()).map(([ym, items]) => {
      const summary = (data?.monthSummaries || []).find((m) => m.month === ym);
      return {
        month: ym,
        items,
        presentCount:
          summary?.presentCount ??
          items.filter((i) => i.status === 'PRESENT').length,
        excusedCount:
          summary?.excusedCount ??
          items.filter((i) => i.status === 'EXCUSED').length,
        absentCount:
          summary?.absentCount ??
          items.filter((i) => i.status === 'ABSENT').length,
      };
    });
  }, [filteredSessions, data?.monthSummaries]);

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

  return (
    <div className="space-y-4 font-nunito text-brand-text select-none">
      {notice && (
        <div className="px-3.5 py-2 rounded-xl bg-[#1F4E79] text-white text-xs font-bold flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 flex-shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Thanh công cụ: Chọn Toàn khóa / Theo tháng + Lọc Lớp học */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3D9E3]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMonthMode('all')}
            className={cn(
              'h-9 px-3.5 rounded-xl text-[12px] font-bold inline-flex items-center gap-1.5 border transition-all cursor-pointer',
              monthMode === 'all'
                ? 'bg-[#A61E4D] text-white border-[#A61E4D] shadow-2xs'
                : 'bg-white text-brand-text border-brand-border hover:bg-[#FFE0EB]/40'
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Tất cả các ngày (Toàn khóa)</span>
          </button>

          <button
            type="button"
            onClick={() => setMonthMode('month')}
            className={cn(
              'h-9 px-3.5 rounded-xl text-[12px] font-bold inline-flex items-center gap-1.5 border transition-all cursor-pointer',
              monthMode === 'month'
                ? 'bg-[#2F6FA8] text-white border-[#2F6FA8] shadow-2xs'
                : 'bg-white text-brand-text border-brand-border hover:bg-[#DCEBFA]/50'
            )}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Xem theo tháng</span>
          </button>

          {monthMode === 'month' && (
            <div className="inline-flex items-center bg-[#FFF6F9] border border-brand-border rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setPickedMonth((m) => shiftYearMonth(m, -1))}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-brand-text hover:bg-white cursor-pointer"
                title="Tháng trước"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <input
                type="month"
                value={pickedMonth}
                onChange={(e) => {
                  if (e.target.value) setPickedMonth(e.target.value);
                }}
                className="bg-transparent px-2 py-0.5 text-[12px] font-bold text-brand-text focus:outline-none cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setPickedMonth((m) => shiftYearMonth(m, 1))}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-brand-text hover:bg-white cursor-pointer"
                title="Tháng sau"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Bộ lọc lớp */}
        {data?.classes && data.classes.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedClass('all')}
              className={cn(
                'h-8 px-3 rounded-full text-[12px] font-bold border transition-all cursor-pointer',
                selectedClass === 'all'
                  ? 'bg-brand-text text-white border-brand-text'
                  : 'bg-[#FFF6F9] text-brand-subtext border-brand-border hover:text-brand-text'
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
                  'h-8 px-3 rounded-full text-[12px] font-bold border transition-all cursor-pointer',
                  selectedClass === cls.name
                    ? 'bg-[#DCEBFA] text-[#1F4E79] border-[#8EC5FC]'
                    : 'bg-white text-brand-subtext border-brand-border hover:text-brand-text'
                )}
              >
                {cls.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4 Ô tóm tắt số buổi đi học */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-[#FFF6F9] border border-[#F3D9E3]">
          <span className="text-[11px] font-bold text-brand-subtext block">
            Tỷ lệ chuyên cần
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="font-serif-title text-xl font-bold text-[#A61E4D]">
              {rateText}
            </span>
            <span className="text-[11px] text-brand-subtext">
              ({stats.presentCount}/{stats.recordedCount})
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#E6F4EA]/60 border border-[#B7DFC2]">
          <span className="text-[11px] font-bold text-[#137333] block">
            Tổng ngày Có mặt
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="font-serif-title text-xl font-bold text-[#137333]">
              {stats.presentCount}
            </span>
            <span className="text-[11px] font-bold text-[#137333]">buổi đi học</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#DCEBFA]/60 border border-[#A9CEF4]">
          <span className="text-[11px] font-bold text-[#1F4E79] block">
            Nghỉ có phép
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="font-serif-title text-xl font-bold text-[#1F4E79]">
              {stats.excusedCount}
            </span>
            <span className="text-[11px] font-bold text-[#1F4E79]">buổi</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FFE0EB]/60 border border-[#F8A5C2]">
          <span className="text-[11px] font-bold text-[#A61E4D] block">
            Vắng không phép
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="font-serif-title text-xl font-bold text-[#A61E4D]">
              {stats.absentCount}
            </span>
            <span className="text-[11px] font-bold text-[#A61E4D]">buổi</span>
          </div>
        </div>
      </div>

      {/* Tab lọc nhanh trạng thái (Chỉ ngày Có mặt / Tất cả / Nghỉ phép / Vắng) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {[
          {
            key: 'ALL' as HistoryStatusFilter,
            label: `Tất cả buổi (${data?.sessions.length || 0})`,
          },
          {
            key: 'PRESENT' as HistoryStatusFilter,
            label: `Chỉ ngày đi học · Có mặt (${stats.presentCount})`,
          },
          {
            key: 'EXCUSED' as HistoryStatusFilter,
            label: `Nghỉ có phép (${stats.excusedCount})`,
          },
          {
            key: 'ABSENT' as HistoryStatusFilter,
            label: `Vắng không phép (${stats.absentCount})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={cn(
              'h-8 px-3 rounded-lg text-[12px] font-bold transition-all flex-shrink-0 cursor-pointer',
              statusFilter === tab.key
                ? 'bg-[#2F6FA8] text-white shadow-2xs'
                : 'bg-[#FFF6F9] text-brand-subtext border border-brand-border hover:text-brand-text'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Danh sách các ngày đi học gom nhóm theo từng tháng */}
      {isLoading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-brand-subtext">
          <Loader2 className="w-7 h-7 animate-spin text-[#2F6FA8]" />
          <span className="text-xs font-semibold">
            Đang tải danh sách ngày đi học của {studentName || 'học sinh'}...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl bg-rose-50 border border-rose-200 text-center space-y-2">
          <AlertCircle className="w-6 h-6 text-rose-600 mx-auto" />
          <p className="text-xs font-bold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={() => fetchHistory()}
            className="h-8 px-3 rounded-lg bg-[#2F6FA8] text-white text-xs font-bold cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : groupedByMonth.length === 0 ? (
        <div className="py-10 px-4 rounded-xl bg-[#FFF6F9] border border-[#F3D9E3] text-center space-y-1.5">
          <UserCheck className="w-8 h-8 mx-auto text-brand-subtext/50" />
          <p className="text-sm font-bold text-brand-text">
            {statusFilter === 'PRESENT'
              ? 'Chưa có ngày đi học (Có mặt) nào trong phạm vi đang chọn'
              : 'Chưa có dữ liệu buổi học nào khớp bộ lọc'}
          </p>
          <p className="text-xs text-brand-subtext">
            Hãy chuyển sang tab “Tất cả buổi” hoặc chọn “Tất cả các ngày (Toàn khóa)” để xem rộng hơn.
          </p>
        </div>
      ) : (
        <div
          className={cn(
            'space-y-4 overflow-y-auto pr-1',
            compact ? 'max-h-[420px]' : 'max-h-[560px]'
          )}
        >
          {groupedByMonth.map((group) => (
            <div
              key={group.month}
              className="rounded-xl border border-[#F3D9E3] bg-white overflow-hidden"
            >
              {/* Tiêu đề nhóm tháng */}
              <div className="px-4 py-2.5 bg-[#FFF6F9] border-b border-[#F3D9E3] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-[#A61E4D]" />
                  <span className="font-serif-title text-[15px] font-bold text-brand-text">
                    {formatMonthTitle(group.month)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333]">
                    {group.presentCount} buổi có mặt
                  </span>
                  {group.excusedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#DCEBFA] text-[#1F4E79]">
                      {group.excusedCount} nghỉ phép
                    </span>
                  )}
                  {group.absentCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFE0EB] text-[#A61E4D]">
                      {group.absentCount} vắng
                    </span>
                  )}
                </div>
              </div>

              {/* Từng ngày học trong tháng */}
              <div className="divide-y divide-[#F3D9E3]/80">
                {group.items.map((session) => {
                  const st = STATUS_STYLE[session.status];
                  const isToggling = togglingSessionId === session.id;
                  const hasValidClassObjectId = /^[a-f\d]{24}$/i.test(session.classId);

                  return (
                    <div
                      key={session.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#FFFAFC] transition-colors"
                      style={{
                        borderLeftWidth: '4px',
                        borderLeftColor: st.leftAccent,
                      }}
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] sm:text-[14px] font-extrabold text-brand-text">
                            {session.weekdayLabel}, {formatDateDMY(session.date)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#DCEBFA] text-[#1F4E79]">
                            {session.className}
                          </span>
                          <span className="text-[12px] text-brand-subtext font-medium inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#2F6FA8]" />
                            {session.timeRange}
                          </span>
                          {session.roomNumber && (
                            <span className="text-[12px] text-brand-subtext inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#A61E4D]" />
                              {session.roomNumber}
                            </span>
                          )}
                        </div>

                        {session.leaveStatus && (
                          <div className="text-[11px] text-brand-subtext flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="font-bold text-[#8C5874]">
                              Đơn nghỉ (
                              {session.leaveStatus === 'APPROVED'
                                ? 'Đã duyệt'
                                : session.leaveStatus === 'PENDING'
                                ? 'Chờ duyệt'
                                : 'Từ chối'}
                              ):
                            </span>
                            <span className="italic">“{session.leaveReason}”</span>
                            {session.teacherNote && (
                              <span className="inline-flex items-center gap-1 text-[#1F4E79] font-semibold">
                                <MessageSquareText className="w-3 h-3" />
                                GV: {session.teacherNote}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Huy hiệu trạng thái + Thao tác sửa điểm danh trực tiếp của Giáo viên */}
                      <div className="flex items-center gap-2 self-start sm:self-center flex-wrap flex-shrink-0">
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border"
                          style={{
                            backgroundColor: st.bg,
                            color: st.text,
                            borderColor: st.border,
                          }}
                        >
                          {session.status === 'PRESENT' && (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {session.status === 'EXCUSED' && (
                            <CalendarOff className="w-3.5 h-3.5" />
                          )}
                          {session.status === 'ABSENT' && (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {(session.status === 'UNMARKED' ||
                            session.status === 'UPCOMING') && (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {session.status === 'CANCELLED' && (
                            <Ban className="w-3.5 h-3.5" />
                          )}
                          <span>{st.label}</span>
                        </span>

                        {canEditAttendance &&
                          !session.status.includes('CANCELLED') &&
                          hasValidClassObjectId && (
                            <>
                              <button
                                type="button"
                                disabled={isToggling}
                                onClick={() => handleToggleStudentPresent(session)}
                                className={cn(
                                  'h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border transition-colors cursor-pointer disabled:opacity-50',
                                  session.status === 'PRESENT'
                                    ? 'bg-white border-[#F8A5C2] text-[#A61E4D] hover:bg-[#FFE0EB]'
                                    : 'bg-[#2F6FA8] border-[#2F6FA8] text-white hover:bg-[#1F4E79]'
                                )}
                                title={
                                  session.status === 'PRESENT'
                                    ? 'Bỏ đánh dấu Có mặt ngày này'
                                    : 'Đánh dấu Có mặt cho học sinh ngày này'
                                }
                              >
                                {isToggling ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : session.status === 'PRESENT' ? (
                                  <X className="w-3 h-3" />
                                ) : (
                                  <Check className="w-3 h-3" />
                                )}
                                <span>
                                  {session.status === 'PRESENT'
                                    ? 'Bỏ điểm danh'
                                    : 'Đánh dấu Có mặt'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onCloseParentModal?.();
                                  navigate(
                                    `${ROUTES.CLASSES}/${session.classId}?date=${session.date}`
                                  );
                                }}
                                className="h-7 px-2 rounded-lg border border-brand-border bg-white hover:bg-[#DCEBFA]/50 text-[#1F4E79] text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                title="Mở bảng điểm danh cả lớp ngày này"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span className="hidden md:inline">Cả lớp</span>
                              </button>
                            </>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export interface StudentAttendanceHistoryModalProps {
  open: boolean;
  onClose: () => void;
  studentIdOrCode: string | null;
  studentName?: string;
  studentCode?: string;
  initialMonth?: string;
  initialClassName?: string;
  defaultStatusFilter?: HistoryStatusFilter;
  onAttendanceChanged?: () => void;
}

export const StudentAttendanceHistoryModal: React.FC<
  StudentAttendanceHistoryModalProps
> = ({
  open,
  onClose,
  studentIdOrCode,
  studentName,
  studentCode,
  initialMonth = 'all',
  initialClassName = 'all',
  defaultStatusFilter = 'ALL',
  onAttendanceChanged,
}) => {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[820px] max-h-[92vh] p-5 sm:p-6 bg-white border border-[#F3D9E3] rounded-[16px] overflow-y-auto">
        <DialogHeader className="text-left pb-2 border-b border-[#F3D9E3]">
          <DialogTitle className="font-serif-title text-xl font-bold text-brand-text flex items-center gap-2 flex-wrap">
            <UserCheck className="w-5 h-5 text-[#A61E4D]" />
            <span>Lịch sử các ngày đi học · {studentName || 'Học sinh'}</span>
            {studentCode && (
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#E9F3FF] text-[#1F4E79]">
                {studentCode}
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs text-brand-subtext">
            Tra cứu toàn bộ các ngày đi học (Có mặt), nghỉ có phép, vắng mặt và chỉnh sửa nhanh điểm
            danh từng buổi ngay tại đây.
          </DialogDescription>
        </DialogHeader>

        {open && studentIdOrCode && (
          <StudentAttendanceHistoryPanel
            studentIdOrCode={studentIdOrCode}
            studentName={studentName}
            initialMonth={initialMonth}
            initialClassName={initialClassName}
            defaultStatusFilter={defaultStatusFilter}
            canEditAttendance={true}
            compact={true}
            onCloseParentModal={onClose}
            onAttendanceChanged={onAttendanceChanged}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
