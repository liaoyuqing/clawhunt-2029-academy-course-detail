const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const ISO_PREFIX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

export function formatSessionWindow(startsAt: string, endsAt: string): string {
  const start = parseIso(startsAt);
  const end = parseIso(endsAt);
  if (!start || !end) {
    return "时间待定";
  }
  const weekday = WEEKDAYS[new Date(Date.UTC(start.year, start.month - 1, start.day)).getUTCDay()];
  return start.date + " " + weekday + " " + start.time + "-" + end.time;
}

interface ParsedIso {
  year: number;
  month: number;
  day: number;
  date: string;
  time: string;
}

function parseIso(value: string): ParsedIso | null {
  const matched = ISO_PREFIX.exec(value);
  if (!matched) {
    return null;
  }
  const year = Number(matched[1]);
  const month = Number(matched[2]);
  const day = Number(matched[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return {
    year,
    month,
    day,
    date: matched[1] + "-" + matched[2] + "-" + matched[3],
    time: matched[4] + ":" + matched[5],
  };
}

export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) {
    return total + " 分钟";
  }
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest === 0 ? hours + " 小时" : hours + " 小时 " + rest + " 分钟";
}

export function formatRemaining(remaining: number): string {
  return remaining > 0 ? "剩余 " + remaining + " 个名额" : "本期已满";
}

export function formatWaitlist(count: number): string {
  return count > 0 ? "候补 " + count + " 人" : "暂无候补";
}

export function formatAverage(average: number): string {
  const bounded = Math.min(5, Math.max(0, average));
  return bounded.toFixed(1);
}

export function formatReviewScore(score: number): string {
  return Math.min(5, Math.max(0, Math.round(score))).toFixed(1) + " 分";
}

export function formatStars(average: number): string {
  const rounded = Math.min(5, Math.max(0, Math.round(average)));
  return "★".repeat(rounded) + "☆".repeat(5 - rounded);
}

export function formatCount(count: number): string {
  return count + " 条评价";
}
