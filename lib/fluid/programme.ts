// Event metadata is free text. Only format complete date expressions.
// Leave unsupported or ambiguous local formats intact.
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const week = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayName =
  /^(Sun(?:day)?|Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?),?\s+/i;
export function eventDate(label: string) {
  const split =
    /^(.+?)(?:\s+[·|—–@]\s+|,?\s+(?:at )?)(\d{1,2}(?::\d\d(?:\s?[ap]\.?m\.?)?|\s?[ap]\.?m\.?)(?:\s.*)?)$/i.exec(
      label.trim(),
    );
  const value = split ? split[1] : label;
  const time = split?.[2];
  const stated = dayName.exec(value)?.[1];
  const date = value.replace(dayName, "").trim();
  const iso = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date);
  const written = /^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/i.exec(date);
  if (!(iso || written)) return { value, time };
  const year = iso ? Number(iso[1]) : written?.[3] ? Number(written[3]) : undefined;
  const month = iso
    ? Number(iso[2]) - 1
    : months.findIndex((m) =>
        [m, m.slice(0, 3)].includes(written![1][0].toUpperCase() + written![1].slice(1).toLowerCase()),
      );
  const day = Number(iso ? iso[3] : written![2]);
  if (month < 0 || month > 11 || day === 0) return { value, time };
  const parsed = new Date(Date.UTC(year ?? 2000, month, day));
  if (parsed.getUTCMonth() !== month || parsed.getUTCFullYear() !== (year ?? 2000)) return { value, time };
  const short = months[month].slice(0, 3);
  const weekday = stated ?? (year ? week[parsed.getUTCDay()] : undefined);
  return {
    value,
    time,
    day,
    month: short,
    weekday,
    year,
    utc: year ? parsed.getTime() : undefined,
    iso: !!iso,
  };
}
export function eventLabel(label: string) {
  const { time, iso, weekday, day, month, year } = eventDate(label);
  if (!iso) return label;
  return [[weekday, month + " " + day, year].filter(Boolean).join(", "), time].filter(Boolean).join(" · ");
}
