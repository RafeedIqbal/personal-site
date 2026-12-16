import { dateInMonth, offsetDay } from "./data.ts";

// The sample data and the date picker both use calendar days. Parsing local
// midnight would shift the day on devices west of UTC.
export const periods = {
  today: "Today",
  week: "This week",
  month: "This month",
  quarter: "This quarter",
  year: "This year",
  nextweek: "Next week",
  nextmonth: "Next month",
  nextquarter: "Next quarter",
  nextyear: "Next year",
  lastweek: "Last week",
  lastmonth: "Last month",
  lastquarter: "Last quarter",
  lastyear: "Last year",
  q1: "Q1",
  q2: "Q2",
  q3: "Q3",
  q4: "Q4",
} as const;

export type Period = keyof typeof periods;
export function periodFor(input: string): Period | undefined {
  const clean = input.trim().toLowerCase();
  return (Object.keys(periods) as Period[]).find((key) => periods[key].toLowerCase() === clean);
}
function relativeOffset(range: Period) {
  return range.startsWith("next") ? 1 : range.startsWith("last") ? -1 : 0;
}

// If there is no matching activity, the calendar still needs a selected
// day within the requested period. Keep today for the current period.
export function calendarAnchor(range: Period, today: string) {
  if (inPeriod(today, range, today)) return today;
  const offset = relativeOffset(range);
  if (range.endsWith("week")) return offsetDay(today, offset * 7);
  const month = Number(today.slice(5, 7)) - 1;
  if (range.endsWith("year")) return dateInMonth(today, offset * 12 - month);
  if (range.endsWith("quarter")) return dateInMonth(today, offset * 3 - (month % 3));
  if (range.startsWith("q")) return dateInMonth(today, (Number(range[1]) - 1) * 3 - month);
  return dateInMonth(today, offset);
}

export function inPeriod(day: string, range: Period, today: string) {
  if (!day) return false;
  if (range === "today") return day === today;
  const yr = Number(day.slice(0, 4)),
    year = Number(today.slice(0, 4));
  const mo = Number(day.slice(5, 7)) - 1,
    month = Number(today.slice(5, 7)) - 1;
  const offset = relativeOffset(range);
  if (range.startsWith("q") && range.length === 2)
    return yr === year && Math.floor(mo / 3) + 1 === Number(range[1]);
  if (range.endsWith("week")) {
    const now = new Date(today + "T00:00:00Z");
    const monday = now.getTime() + 86400000 * (7 * offset - ((now.getUTCDay() + 6) % 7));
    const delta = Date.parse(day + "T00:00:00Z") - monday;
    return delta >= 0 && delta < 604800000;
  }
  if (range.endsWith("year")) return yr - year === offset;
  if (range.endsWith("quarter"))
    return (yr - year) * 4 + Math.floor(mo / 3) - Math.floor(month / 3) === offset;
  return (yr - year) * 12 + mo - month === offset;
}

// Resolve relative dates on the CRM calendar. An omitted year means the next
// occurrence, never an implicit, implementation-dependent Date.parse year.
export function requestedCloseDay(text: string, today: string): string | undefined {
  const input = text
    .toLowerCase()
    .trim()
    .replace(/(\d)(?:st|nd|rd|th)\b/, "$1");
  const [year, month, day] = today.split("-").map(Number);
  const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  if (input === "today") return today;
  if (input === "tomorrow" || input === "next week")
    return iso(year, month, day + (input === "tomorrow" ? 1 : 7));
  if (input === "next month") {
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return iso(year, month + 1, Math.min(last, day));
  }
  const numeric = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (numeric)
    return Number(numeric[1]) >= 1900 && iso(+numeric[1], +numeric[2], +numeric[3]) === input
      ? input
      : undefined;
  const parts = /^([a-z]+) (\d{1,2})(?:,? (\d{4}))?$/.exec(input);
  if (!parts) return;
  const m =
    [
      "january",
      "february",
      "march",
      "april",
      "may",
      "june",
      "july",
      "august",
      "september",
      "october",
      "november",
      "december",
    ].findIndex((v) => parts[1].length >= 3 && v.startsWith(parts[1])) + 1;
  const d = Number(parts[2]),
    y = parts[3] ? Number(parts[3]) : year + Number(m < month || (m === month && d < day));
  if (!m || y < 1900 || y > 9999 || !d || new Date(Date.UTC(y, m - 1, d)).getUTCMonth() !== m - 1) return;
  return iso(y, m, d);
}
