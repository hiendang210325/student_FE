import { Student } from '@/features/students/types/student.types';

// Cấu hình chủ đề màu sắc của ô vuông lớp học
export interface ClassColorTheme {
  bg: string;
  border: string;
  text: string;
  name?: string;
}

// Thực thể lớp học lưu trữ trong cơ sở dữ liệu
export interface ClassRoom {
  id: string;
  name: string;
  grade: number; // 1 đến 12
  academicYear: string;
  homeroomTeacher: string;
  roomNumber: string;
  schedule?: string;
  maxCapacity?: number;
  description?: string;
  totalStudents: number;
  colorTheme?: ClassColorTheme;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClassDetailData extends ClassRoom {
  students: Student[];
}

export interface ClassPayload {
  name: string;
  grade: number;
  academicYear?: string;
  homeroomTeacher?: string;
  roomNumber?: string;
  schedule?: string;
  maxCapacity?: number;
  description?: string;
  colorTheme?: ClassColorTheme;
}

export interface ApprovedLeaveAttendanceInfo {
  studentId: string;
  reason: string;
  teacherNote?: string;
}

export interface AttendanceRecord {
  classId: string;
  date: string; // YYYY-MM-DD
  presentStudentIds: string[];
  approvedLeaves?: ApprovedLeaveAttendanceInfo[];
}

export type StudentSessionAttendanceStatus =
  | 'PRESENT'
  | 'EXCUSED'
  | 'ABSENT'
  | 'UNMARKED'
  | 'UPCOMING'
  | 'CANCELLED';

export interface StudentAttendanceSessionItem {
  id: string;
  classId: string;
  className: string;
  roomNumber: string;
  teacherName: string;
  date: string; // YYYY-MM-DD
  weekdayCode: 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'CN';
  weekdayLabel: string;
  timeRange: string;
  status: StudentSessionAttendanceStatus;
  countedInRate: boolean;
  leaveStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  leaveReason?: string;
  teacherNote?: string;
}

export interface StudentAttendanceStats {
  attendanceRate: number | null;
  recordedCount: number;
  presentCount: number;
  excusedCount: number;
  excusedRecordedCount: number;
  absentCount: number;
  unmarkedCount: number;
  upcomingCount: number;
  cancelledCount: number;
}

export interface StudentAttendanceMonthSummary {
  month: string; // YYYY-MM
  presentCount: number;
  excusedCount: number;
  absentCount: number;
  recordedCount: number;
  totalSessions: number;
}

export interface MyAttendanceResponseData {
  student: {
    id: string;
    studentCode: string;
    fullName: string;
    classes: string[];
  } | null;
  month: string; // 'all' hoặc YYYY-MM
  selectedClass: string;
  classes: Array<{
    id: string;
    name: string;
    roomNumber: string;
    homeroomTeacher: string;
    schedule: string;
  }>;
  stats: StudentAttendanceStats;
  monthSummaries?: StudentAttendanceMonthSummary[];
  sessions: StudentAttendanceSessionItem[];
}

export interface SingleStudentAttendanceToggleResult {
  classId: string;
  className: string;
  studentId: string;
  studentName: string;
  date: string;
  present: boolean;
  presentCount: number;
}
