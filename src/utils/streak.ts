import { CompletedReportSummary } from '../types';
import {
  getDayOfWeekFromDateKey,
  getGuatemalaDateKey,
  getWeekdayLetterEs,
  shiftDateKey,
} from './guatemalaTime';

export interface StreakDayInfo {
  dateKey: string;
  dayNumber: number;
  weekdayLetter: string;
  isWeekend: boolean;
  isToday: boolean;
  completed: boolean;
  missedWorkday: boolean;
  reportCount: number;
}

export interface StreakStats {
  currentStreak: number;
  todayCompleted: boolean;
  last7Days: StreakDayInfo[];
  totalReportsCount: number;
}

/**
 * Computes Compliance Streak ("Racha de Cumplimiento"):
 * - +1 day for each workday (or active day) with >= 1 finalized & sent report.
 * - If a business day (Mon–Fri, dayOfWeek 1..5) passes without a report, streak resets to 0.
 * - Weekends (Sat/Sun) do not break the streak; if a report is sent on a weekend, it adds +1.
 */
export function calculateStreakStats(
  reports: CompletedReportSummary[],
  referenceEpochMs: number = Date.now(),
): StreakStats {
  const countsByDate: Record<string, number> = {};
  for (const r of reports) {
    if (r.guatemalaDateKey) {
      countsByDate[r.guatemalaDateKey] = (countsByDate[r.guatemalaDateKey] || 0) + 1;
    }
  }

  const todayKey = getGuatemalaDateKey(referenceEpochMs);
  const todayCompleted = (countsByDate[todayKey] || 0) > 0;

  let currentStreak = todayCompleted ? 1 : 0;

  // Walk backwards up to 365 days from yesterday
  for (let offset = 1; offset <= 365; offset++) {
    const key = shiftDateKey(todayKey, -offset);
    const dow = getDayOfWeekFromDateKey(key);
    const isWeekend = dow === 0 || dow === 6;
    const hasReport = (countsByDate[key] || 0) > 0;

    if (hasReport) {
      currentStreak += 1;
    } else if (!isWeekend) {
      // Missed a business day (Mon-Fri): streak breaks here
      break;
    }
  }

  const last7Days: StreakDayInfo[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const key = shiftDateKey(todayKey, -offset);
    const dow = getDayOfWeekFromDateKey(key);
    const isWeekend = dow === 0 || dow === 6;
    const isToday = offset === 0;
    const reportCount = countsByDate[key] || 0;
    const completed = reportCount > 0;
    const dayNumber = Number(key.split('-')[2] || 0);

    last7Days.push({
      dateKey: key,
      dayNumber,
      weekdayLetter: getWeekdayLetterEs(dow),
      isWeekend,
      isToday,
      completed,
      missedWorkday: !isWeekend && !isToday && !completed,
      reportCount,
    });
  }

  return {
    currentStreak,
    todayCompleted,
    last7Days,
    totalReportsCount: reports.length,
  };
}
