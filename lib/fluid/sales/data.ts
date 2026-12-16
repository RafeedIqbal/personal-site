import type { FieldKey } from "../taskSchema.ts";

export const stages = ["Discovery", "Qualified", "Proposal", "Won", "Lost"] as const;
export type Stage = (typeof stages)[number];
export const odds: Record<Stage, number> = { Discovery: 20, Qualified: 50, Proposal: 80, Won: 100, Lost: 0 };
export const owners = ["Maya Chen", "Noah Ellis", "Iris Park", "Alex Rivera"];
export const regions = ["North America", "Europe", "Asia Pacific", "Latin America"];
export const sources = ["Inbound", "Partner", "Referral", "Outbound"];
export const me = owners[0];

export type Deal = {
  id: string;
  company: string;
  title: string;
  contact: string;
  email: string;
  stage: Stage;
  step?: string;
  owner: string;
  region: string;
  source: string;
  close: string;
  // Monetary values are integer cents. A percentage is never multiplied
  // by a formatted dollar string or by a chart's rounded display value.
  amount: number;
  probability: number;
  cost: number;
  next: string;
  due: string;
  completed: boolean;
  notes: string;
  values: Partial<Record<FieldKey, string>>;
};
export type RecordBook = { deals: Deal[]; nextId: number; team?: string[] };
export const live = (d: Deal) => d.stage !== "Won" && d.stage !== "Lost";
export const overdue = (deal: Deal, today: string) =>
  !!deal.next && !deal.completed && !!deal.due && deal.due < today;
export function localDay(date = new Date()) {
  const pad = (v: number) => String(v).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}
export function changeStage(d: Deal, stage: Stage, today = localDay()): Deal {
  if (d.stage === stage) return d;
  const closed = stage === "Won" || stage === "Lost";
  // A forecasted date becomes an actual close date on the first transition
  // to closed. Correcting a past outcome keeps the original booking date.
  const close = closed && live(d) ? today : !closed && !live(d) && d.close < today ? today : d.close;
  return { ...d, stage, close, probability: odds[stage] };
}
export function offsetDay(day: string, offset: number) {
  return new Date(Date.parse(day + "T00:00:00Z") + offset * 86400000).toISOString().slice(0, 10);
}
export function dateInMonth(day: string, offset: number, n = 1) {
  const [year, month] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, n)).toISOString().slice(0, 10);
}
export function newDeal(id: string, today: string): Deal {
  return {
    id,
    company: "",
    title: "",
    contact: "",
    email: "",
    stage: "Discovery",
    owner: me,
    region: regions[0],
    source: sources[0],
    close: offsetDay(today, 30),
    amount: 0,
    probability: 20,
    cost: 0,
    next: "",
    due: "",
    completed: false,
    notes: "",
    values: {},
  };
}

// The fictional contacts and example.org email addresses are local to the
// interactive component. The design and inference payloads contain none of them.
export const customers = [
  ["Northstar", "Leah Wong"],
  ["Layers", "Amir Rahman"],
  ["Orbit Labs", "Dan Webb"],
  ["Forma", "Kate Allen"],
  ["Cobalt", "Evan Lin"],
  ["Lattice Hill", "Alma Reyes"],
  ["Monday Press", "Ana Morel"],
  ["Capsule", "Sam Ford"],
  ["Daybreak", "Eva Bello"],
  ["Fieldwork", "Ivy Martin"],
  ["Portico", "Jae Park"],
  ["Arclight", "Leo Nguyen"],
  ["Mono Studio", "Nia Aziz"],
  ["Hinterland", "Ian Kelly"],
  ["Kodo", "Alex Patel"],
  ["Outline", "Mila Trent"],
  ["Parallel", "Zoe Wells"],
  ["Hearth", "Omar Davis"],
  ["Kinship", "Eli Rossi"],
  ["Sonar", "Ida Khan"],
  ["Terra Vista", "Noor Ahmed"],
  ["Switchboard", "Robin Yee"],
  ["Continuum", "Jules Berg"],
  ["Fern & Co", "Ava Lima"],
] as const;
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => Array.from(x)[0])
    .join("")
    .toUpperCase();
export const companyIndex = (name: string) => {
  const i = customers.findIndex(([company]) => company === name);
  return i >= 0 ? i : Array.from(name).reduce((s, c) => s + c.charCodeAt(0), 17) % 24;
};
export const titleFor = (d: Deal) => d.company + " · " + d.title;

export function starterDeals(today: string): RecordBook {
  const deals: Deal[] = [];
  const add = (
    customer: number,
    title: string,
    thousands: number,
    stage: Stage,
    rep: number,
    close: string,
    next = "",
    due = 0,
  ) => {
    const [company, contact] = customers[customer];
    const amount = Math.round(thousands * 100000);
    const id = deals.length + 1;
    deals.push({
      ...newDeal("deal-" + id, today),
      company,
      contact,
      title,
      stage,
      amount,
      owner: owners[rep],
      email: contact.toLowerCase().replace(" ", ".") + "@example.org",
      probability: odds[stage],
      region: regions[[0, 1, 2, 0, 3, 0, 1, 1, 0, 2, 3, 2][customer % 12]],
      source: sources[(customer * 3 + Math.floor(customer / 3) + rep) % 4],
      close,
      next,
      due: next ? offsetDay(today, due) : "",
      cost: Math.round((amount * (27 + ((id * 7) % 31))) / 10000) * 100,
    });
  };
  add(0, "Enterprise expansion", 48, "Proposal", 0, offsetDay(today, 8), "Review the final quote", -1);
  add(1, "Team rollout", 32.5, "Qualified", 1, offsetDay(today, 18), "Send implementation plan", 0);
  add(2, "Annual renewal", 24, "Won", 2, offsetDay(today, -1), "Schedule the kickoff", 3);
  add(3, "Studio licenses", 18.5, "Discovery", 3, offsetDay(today, 33), "Meet the design lead", 0);
  add(4, "Regional expansion", 65, "Proposal", 2, offsetDay(today, 12), "Confirm legal sign-off", 2);
  add(5, "Support package", 15, "Qualified", 0, offsetDay(today, 29), "Share a reference", 1);
  add(6, "Publisher plan", 38, "Discovery", 1, offsetDay(today, 71), "Assess reader volume", 7);
  add(7, "Platform migration", 52, "Qualified", 3, offsetDay(today, 44), "Present migration options", 6);
  add(8, "Annual contract", 28, "Proposal", 1, offsetDay(today, 6), "Follow up on pricing", -2);
  add(9, "Partner program", 12.5, "Discovery", 0, offsetDay(today, 45), "Check referral terms", 3);
  add(10, "Company rollout", 37.5, "Qualified", 2, offsetDay(today, 51), "Book a demo", 4);
  add(11, "Data integration", 22, "Discovery", 3, offsetDay(today, 74), "Confirm the scope", 5);
  add(12, "Studio plan", 19, "Proposal", 0, offsetDay(today, 21), "Finalize the order", 5);
  add(13, "Onboarding", 41, "Qualified", 0, offsetDay(today, 69), "Call the project sponsor", 7);
  add(14, "Global licenses", 58, "Discovery", 2, offsetDay(today, 85), "Discuss billing", 8);
  add(15, "Consulting", 16, "Lost", 3, offsetDay(today, -8), "Check the next budget cycle", 62);
  // Closed deals populate the reporting period. Dates, totals and chart
  // marks always come from these same editable rows.
  const won = [42, 58, 36, 67, 52, 81, 66, 93, 73, 99, 89, 88];
  for (let n = 0; n < won.length; n++) {
    const date = (day: number) => (n === 11 ? today : dateInMonth(today, n - 11, day));
    const a = Math.min(won[n] - 6, 17 + ((11 * n) % 26));
    add((16 + n) % 24, n % 2 ? "Team subscription" : "Annual licenses", a, "Won", (n + 1) % 4, date(6));
    add((21 + n) % 24, n % 3 ? "Services agreement" : "Growth plan", won[n] - a, "Won", n % 4, date(21));
    if (n % 3 !== 0) add((9 + n) % 24, "Pilot program", 9 + (n % 5) * 4, "Lost", (n + 3) % 4, date(15));
  }
  return { deals, nextId: deals.length + 1 };
}
