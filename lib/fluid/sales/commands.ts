import { numberFromWords } from "./pricing.ts";
import { FluidError, type Part, type Theme } from "../design.ts";
import { canGroup, fieldName, isFieldKey } from "../taskSchema.ts";
import { addField, columnRequest } from "../taskFields.ts";
import {
  chartFor,
  timeGroup,
  aggregateOnly,
  type SalesChart,
  salesColumns,
  salesLabelReserved,
  type Dimension,
  type Metric,
  type Sales,
  type SalesColumn,
  type SalesMode,
  type SortKey,
} from "./schema.ts";
import { dashboardChange, highlightChange } from "./dashboard.ts";
import { changePipeline } from "./pipeline.ts";
import { formulaRequest, setFormula } from "./formulas.ts";
import { adaptToRole, perspectiveFor } from "./roles.ts";
import { salesPhrase } from "./language.ts";
import { columnEnabled, visibleColumns } from "./options.ts";

export function startsCrm(s: string) {
  return /^(?:(?:build|open|create|make|launch|design|set up|add|try|give|show)(?: me)? |i (?:want|need) )?(?:an? |the |my )?(?:(?:light|dark|live|adaptive|interactive|demo|simple|working|modern|small|b2b|functional) )*(?:crm|sales (?:crm|pipeline|workspace|management|tracker|platform)|deal (?:tracker|pipeline)|customer relationship management)(?: (?:app|dashboard|system|tool|example|demo|platform|workspace))?(?: in (?:dark|light) mode)?$/.test(
    s,
  );
}
export function crmTheme(): Theme {
  return {
    style: "studio",
    align: "auto",
    width: 1720,
    spacing: 0,
    radius: 12,
    pattern: "plain",
    heading: "sans",
    body: "sans",
    background: "#ffffff",
    ink: "#1b2132",
    accent: "#4944db",
  };
}

const modes: Record<string, SalesMode> = {
  calendar: "calendar",
  "deals calendar": "calendar",
  "sales calendar": "calendar",
  "deal calendar": "calendar",
  "monthly calendar": "calendar",
  overview: "overview",
  home: "overview",
  summary: "overview",
  dashboard: "overview",
  "sales dashboard": "overview",
  pipeline: "pipeline",
  kanban: "pipeline",
  board: "pipeline",
  cards: "pipeline",
  "kanban board": "pipeline",
  "deal board": "pipeline",
  "pipeline board": "pipeline",
  "sales pipeline": "pipeline",
  "sales pipeline board": "pipeline",
  "sales board": "pipeline",
  "opportunity board": "pipeline",
  list: "table",
  grid: "table",
  table: "table",
  spreadsheet: "table",
  deals: "table",
  "all opportunities": "table",
  accounts: "accounts",
  companies: "accounts",
  customers: "accounts",
  contacts: "accounts",
  "account directory": "accounts",
  forecast: "forecast",
  "sales forecast": "forecast",
  "revenue forecast": "forecast",
  analytics: "forecast",
  report: "forecast",
  reports: "forecast",
  "follow-ups": "followups",
  "follow ups": "followups",
  followups: "followups",
  "follow-up tracker": "followups",
  "follow up tracker": "followups",
  tasks: "followups",
  reminders: "followups",
};
const dimensions: Record<string, Dimension> = {
  stage: "stage",
  status: "stage",
  phase: "stage",
  owner: "owner",
  rep: "owner",
  person: "owner",
  assignee: "owner",
  team: "owner",
  salesperson: "owner",
  "sales rep": "owner",
  "team member": "owner",
  region: "region",
  territory: "region",
  source: "source",
  channel: "source",
  "lead source": "source",
  month: "month",
  quarter: "quarter",
  "close quarter": "quarter",
  year: "year",
  "close year": "year",
  "close month": "month",
  "closing month": "month",
  "close date": "month",
  date: "month",
};
const metrics: Record<string, Metric> = {
  count: "count",
  "deal count": "count",
  deals: "count",
  "number of deals": "count",
  opportunities: "count",
  value: "amount",
  amount: "amount",
  "deal value": "amount",
  "pipeline value": "pipeline",
  "sales pipeline": "pipeline",
  pipeline: "pipeline",
  "open pipeline": "pipeline",
  "total value": "amount",
  weighted: "weighted",
  forecast: "weighted",
  "weighted value": "weighted",
  "weighted pipeline": "expected",
  "expected revenue": "weighted",
  average: "average",
  "average deal size": "average",
  "average deal value": "average",
  "average value": "average",
  "avg deal size": "average",
  "avg deal value": "average",
  "win rate": "winRate",
  "win percentage": "winRate",
  "close rate": "winRate",
  won: "won",
  revenue: "won",
  sales: "won",
  "revenue won": "won",
  "closed revenue": "won",
  "won revenue": "won",
  commission: "commission",
  commissions: "commission",
  margin: "margin",
  "profit margin": "margin",
  "gross margin": "margin",
  profit: "profit",
  profits: "profit",
};
const columns: Record<string, SalesColumn> = {
  ...Object.fromEntries(salesColumns.map((v) => [v, v])),
  price: "amount",
  value: "amount",
  "deal value": "amount",
  "deal size": "amount",
  "profit margin": "margin",
  "gross margin": "margin",
  "close date": "close",
  "closing date": "close",
  "lead source": "source",
  chance: "probability",
  "next step": "next",
  "next action": "next",
  "follow-up": "next",
  "follow up": "next",
  "weighted value": "weighted",
  "expected revenue": "weighted",
  "weighted pipeline": "weighted",
  "win probability": "probability",
  "deal owner": "owner",
  status: "stage",
  "deal stage": "stage",
  rep: "owner",
  territory: "region",
  "contact name": "contact",
  "email address": "email",
  "contact email": "email",
};
function lookup<T>(map: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}
function nextView(s: string) {
  const query = s
    .replace(/^(?:i want to |can you |please )/, "")
    .replace(
      /^(?:switch(?: it| this| the crm| the layout| the view)? to|go to|change(?: it| this| the view)? to|open|try|use|build|add|create|enable|show(?: me)?|give me|display|let me see|turn (?:it|this|the table|this table|the dashboard|the board|this board|the pipeline) into|make (?:it|this)) /,
      "",
    )
    .replace(/^(?:the |all |my |these )?deals (?:in |as |on )/, "")
    .replace(/^(?:in |as |on )?(?:an? |the |my |our )?/, "")
    .replace(/ (?:view|layout|mode|format|instead)$/, "");
  return lookup(modes, query);
}
function withColumn(config: Sales, key: SalesColumn, visible: boolean) {
  const original = visibleColumns(config);
  if (visible && !columnEnabled(config, key))
    throw new FluidError(
      "Enable the calculation first. Try “Calculate 8% commission” or “Track cost and profit”.",
    );
  if (!visible && config.order?.by === key) delete config.order;
  config.columns = visible ? [...new Set([...original, key])] : original.filter((k) => k !== key);
}
function parseMeasure(value: string, config: Sales): Metric | undefined {
  const name = fieldName(value).replace(/^(?:sum of |total |the )/, "");
  const custom = config.fields?.find((f) => fieldName(f.label) === name);
  if (custom && custom.type !== "number")
    throw new FluidError("Sum a number field, or group deals by a dropdown.");
  const metric = custom?.key ?? lookup(metrics, name);
  if (metric === "commission" && config.rate == null)
    throw new FluidError("Set a rate first. Try “Calculate 8% commission”.");
  if ((metric === "profit" || metric === "margin") && !config.costs) config.costs = true;
  return metric;
}
function configureSales(
  s: Sales,
  input: string,
  setMode: (mode: SalesMode) => void,
  currentView = "overview",
) {
  const raw = salesPhrase(input);
  const text = fieldName(raw);
  const perspective = perspectiveFor(text);
  const accounts =
    /^(?:sort|list|rank|order|show|arrange) (?:the |my |all )?(?:clients|accounts|companies|customers) (?:by )?(name|alphabetically|deal value|total value|amount|value|deal count|number of deals|deals)$/.exec(
      text,
    );
  if (accounts) {
    s.accountOrder = /^(?:name|alphabetically)$/.test(accounts[1])
      ? "name"
      : /count|deals/.test(accounts[1])
        ? "count"
        : "amount";
    setMode("accounts");
    return true;
  }
  if (/^(?:show|add|display) (?:a |the )?(?:total row|totals|subtotal)$/.test(text)) {
    setMode("table");
    return true;
  }
  if (/^(?:show|display) more (?:rows|deals|items)(?: per page)?$/.test(text)) {
    s.pageSize = Math.min(100, (s.pageSize ?? 10) * 2);
    setMode("table");
    return true;
  }
  const first =
    /^(?:put|move|place) (?:the )?(.+?)(?: column| field)? (?:first|last|at the (?:start|end))$/.exec(text);
  if (first) {
    const column = lookup(columns, first[1]);
    if (column) {
      withColumn(s, column, true);
      const remaining = visibleColumns(s).filter((item) => item !== column);
      s.columns = /last$|end$/.test(text) ? [...remaining, column] : [column, ...remaining];
      setMode("table");
      return true;
    }
  }
  if (perspective) {
    adaptToRole(s, perspective);
    setMode(perspective === "finance" ? "forecast" : "overview");
    return true;
  }
  const chartSize =
    /^(?:(?:make|set|show) (?:my |this |the |a )?(?:chart|graph|plot) (?:to )?(bigger|larger|wide|full width|taller|smaller|narrower|normal|normal size|compact)|(?:expand|enlarge|zoom|shrink|restore|collapse) (?:this |the |my )?(?:chart|graph|plot)(?: size)?)$/.exec(
      text,
    );
  if (chartSize) {
    s.largeChart = /(?:bigger|larger|wide|full width|taller|expand|enlarge|zoom)/.test(text);
    if (currentView === "overview") dashboardChange(s, "show charts");
    else setMode("forecast");
    return true;
  }
  if (
    /^(?:add|show|include) (?:an? |the )?(?:contact )?email(?: address)? (?:column|field)$/.test(text) &&
    !s.fields?.some((f) => fieldName(f.label) === "email")
  ) {
    withColumn(s, "email", true);
    setMode("table");
    return true;
  }
  if (changePipeline(s, raw)) {
    setMode("pipeline");
    return true;
  }
  const formula = formulaRequest(raw);
  if (formula) {
    if (salesLabelReserved(formula.label))
      throw new FluidError("Choose a calculation name that isn’t a built-in sales field.");
    setFormula(s, formula.label, formula.expression);
    setMode("table");
    return true;
  }
  if (highlightChange(s, text, numberFromWords)) return true;
  const calendar =
    /^(?:(?:pin|add|include|give me|open|view|show(?: me)?|switch to|use|create|build|make|put) )?(?:my |a |the |our )?(?:(?:sales |deal )?(close dates?|closing dates?|deals?|pipeline|sales|follow[ -]?ups?|tasks?|events?|activities|monthly|all)(?: (?:on|to|in|as) (?:a |the |my )?)? ?)?calendar(?: view)?(?: (?:for|of|with) (?:my |all |our )?(deals|close dates|follow[ -]?ups|tasks))?$/.exec(
      text,
    );
  if (calendar || /^(?:plan (?:my |the )?week|agenda)$/.test(text)) {
    const scope = calendar?.[2] ?? calendar?.[1] ?? "";
    if (scope) s.calendar = /follow|task/.test(scope) ? "due" : /clos/.test(scope) ? "close" : "all";
    setMode("calendar");
    return true;
  }
  if (/^(?:add|include|create|show|give me) (?:a |another |one more |a new )(?:chart|graph)$/.test(text)) {
    dashboardChange(s, s.panels && !s.panels.includes("charts") ? "pin charts" : "pin funnel");
    setMode("overview");
    return true;
  }
  if (
    /^(?:(?:build|make|create|display|show(?: me)?|add) )?(?:a |the |my )?(?:sales |open |pipeline |conversion )*funnel(?: chart)?$/.test(
      text,
    )
  ) {
    dashboardChange(s, "pin funnel");
    setMode("overview");
    return true;
  }
  if (dashboardChange(s, text)) {
    setMode("overview");
    return true;
  }
  const field = (name: string) =>
    s.fields?.find((f) => fieldName(f.label) === name.replace(/ (?:field|column)$/, ""));
  const dimension = (name: string) => {
    const item = /^(?:it|that|this|the new field|that field)$/.test(name) ? s.fields?.at(-1) : field(name);
    if (item && !canGroup(item))
      throw new FluidError("Group by a dropdown or checkbox, or sort by this field.");
    return (
      item?.key ??
      lookup(
        dimensions,
        name
          .replace(/^(?:deal |the )/, "")
          .replace(/s$/, "")
          .replace(/^statu$/, "status"),
      )
    );
  };
  if (
    /^(?:hide|exclude|omit|filter out) (?:the |all )?(?:closed )?lost (?:opportunities|deals)$/.test(text)
  ) {
    s.scope = "retained";
    return true;
  }
  const perPage =
    /^(?:(?:show|use|display|set|make the table show|change (?:the )?page size to) )?(\d+) (?:deals|records|items|rows)(?: (?:per|on each|a) page)?$/.exec(
      text,
    );
  if (perPage) {
    const size = Number(perPage[1]);
    if (size < 1 || size > 100) throw new FluidError("Choose between 1 and 100 deals per page.");
    s.pageSize = size;
    setMode("table");
    return true;
  }
  const group =
    /^(?:group|split|organize|organise|arrange|bucket|categorize)(?: (?:the |my |all |these )?(?:deals|sales|board|opportunities|kanban|pipeline|cards|columns|them|it))? (?:by|per) (.+)$/.exec(
      text,
    );
  if (group) {
    const key = dimension(group[1]);
    if (!key) return false;
    if (timeGroup(key)) {
      if (s.plot === "histogram") s.plot = "bars";
      s.dimension = key;
      setMode("forecast");
      return true;
    }
    s.group = key;
    setMode("pipeline");
    return true;
  }
  // Controls that refer to "this chart" operate on the visible report.
  // A standalone request for a new measure opens the dedicated analysis view.
  const onHome = / (?:to|on|in) (?:the |my |our )?(?:dashboard|overview)$/;
  const graphText = text.replace(onHome, "");
  const home =
    onHome.test(text) ||
    (currentView === "overview" &&
      /^(?:change|switch|turn|use|make|set) .*(?:chart|graph|bins?|buckets?|intervals?)$/.test(text));
  const previous = chartFor(s, home);
  function setChart(patch: SalesChart) {
    const next = { ...previous, ...patch };
    if (aggregateOnly(next.metric) && (next.plot === "donut" || next.plot === "histogram"))
      next.plot = "bars";
    if (home) {
      s.homeChart = next;
      dashboardChange(s, "show charts");
      setMode("overview");
    } else {
      Object.assign(s, next);
      setMode("forecast");
    }
    return true;
  }
  const dist =
    /^(?:(?:add|create|draw|build|include|plot|make|show(?: me)?|give me|use|switch to|turn (?:this|it|the chart) into)(?: a| an| the)? )?(?:(deal (?:value|amount|size)|sales|revenue|commission|profit) )?(?:histogram|distribution)(?: (?:of|for|by) (.+?))?(?: (?:using|with|in) (\d+) (?:bins?|buckets?|intervals?))?$/.exec(
      graphText,
    );
  const resize =
    previous.plot === "histogram" &&
    /^(?:use|show|make (?:it|this)|set (?:it |the histogram )?to|change (?:it |the histogram )?to) (\d+) (?:bins?|buckets?|intervals?)$/.exec(
      graphText,
    );
  if (dist || resize) {
    const name = (dist?.[2] ?? dist?.[1] ?? "")
      .replace(/^(?:our |the |my )/, "")
      .replace(/^(deal (?:size|value|amount))s?$/, "$1");
    const metric = resize
      ? (previous.metric ?? "amount")
      : !name || /^(?:deals|deal sizes?|deal amounts?|deal values?)$/.test(name)
        ? "amount"
        : parseMeasure(name, s);
    if (!metric || metric === "count" || aggregateOnly(metric)) return false;
    const n = resize ? Number(resize[1]) : Number(dist?.[3] ?? previous.bins ?? 6);
    if (n < 2 || n > 12) throw new FluidError("Choose between 2 and 12 bins for a deal histogram.");
    return setChart({ plot: "histogram", bins: n, metric });
  }
  const best =
    /^(?:who|which (?:sales )?(?:rep|person|owner|team member)) (?:has|holds|owns|won|closed|brings in) (?:the )?(?:most|largest|biggest|highest) (?:open )?(pipeline|sales|revenue|deals|deal value|opportunities)$/.exec(
      text,
    );
  if (best) {
    return setChart({
      dimension: "owner",
      metric:
        best[1] === "pipeline"
          ? "pipeline"
          : best[1] === "deals" || best[1] === "opportunities"
            ? "count"
            : "won",
      plot: "bars",
    });
  }
  const trend =
    /^(?:(?:show(?: me)?|chart|add|plot|graph|give me|calculate|what is|what's) )?(?:the |our |my )?(monthly |quarterly |yearly |annual )?((?:weighted |open )?pipeline|revenue|sales|deal count|win rate|average deal (?:value|size)|avg deal size|close rate)(?: (?:trend|over time|graph|chart))?$/.exec(
      graphText,
    );
  if (
    trend &&
    (/(?:trend|over time|monthly|quarterly|yearly|annual|graph|chart|average|rate|avg)/.test(graphText) ||
      /^(?:plot|graph|chart) /.test(graphText))
  ) {
    return setChart({
      metric: parseMeasure(trend[2], s),
      dimension:
        trend[1] === "quarterly "
          ? "quarter"
          : trend[1] === "annual " || trend[1] === "yearly "
            ? "year"
            : "month",
      plot: "line",
    });
  }
  const simple = /^(.+?) (?:by|per) (.+)$/.exec(graphText);
  const chartRequest =
    simple && dimension(simple[2]) && (lookup(metrics, simple[1]) || field(simple[1]))
      ? "chart " + graphText
      : graphText;
  const diagram =
    /^(?:chart|plot|graph|visuali[sz]e|compare|break down|show(?: me)?|display|add|create|draw|give me) (?:a |the |my |our )?(?:(bar|line|donut|doughnut|pie) )?(?:(?:graph|chart|breakdown|report) (?:of |for )?)?(?:(.+?) )?(?:by|per|for each|grouped by) (.+)$/.exec(
      chartRequest,
    );
  if (diagram) {
    const key = dimension(diagram[3]);
    if (!key) return false;
    const metric = diagram[2] ? parseMeasure(diagram[2], s) : (previous.metric ?? (home ? "won" : "amount"));
    if (!metric) return false;
    const type = diagram[1];
    const plot = !type
      ? timeGroup(key)
        ? "line"
        : "bars"
      : type === "bar"
        ? "bars"
        : type === "line"
          ? "line"
          : "donut";
    return setChart({ metric, dimension: key, plot });
  }
  const graph =
    /^(?:change|switch|make|turn|show|use|add|draw|give me)(?: (?:it|this|the graph|the chart|this chart|the bar chart))?(?: to| into| as)? (?:a |the )?(line|area|bars?|column|pie|doughnut|donut)(?: chart| graph| plot)?$/.exec(
      graphText,
    );
  if (graph) {
    const plot = /line|area/.test(graph[1]) ? "line" : /bar|column/.test(graph[1]) ? "bars" : "donut";
    if (plot === "donut" && aggregateOnly(previous.metric))
      throw new FluidError(
        "Choose a line or bars for averages, win rates and margins. These values don’t add up to a whole.",
      );
    return setChart({ plot });
  }
  const scope =
    /^(?:show(?: me)?|filter(?: to)?|view|display|see) (?:only )?(?:the |all |our )?(?:(my) )?(?:(open|active|won|closed won|lost|closed lost|overdue|all) )?(deals|opportunities|follow[ -]?ups)(?: only)?$/.exec(
      text,
    );
  if (scope) {
    const filter = scope[2]?.replace("closed ", "");
    if (scope[1] && filter && !["all", "open", "active"].includes(filter)) return false;
    s.scope = scope[1]
      ? filter === "open" || filter === "active"
        ? "mine-open"
        : "mine"
      : filter === "open" || filter === "active"
        ? "open"
        : filter === "won" || filter === "lost" || filter === "overdue"
          ? filter
          : "all";
    setMode(scope[3].startsWith("follow") ? "followups" : "table");
    return true;
  }
  const view = nextView(text);
  if (view) {
    setMode(view);
    return true;
  }
  const commission =
    /^(?:add|calculate|include|set|enable|show|track|apply|give me|change|use) (?:a |an |the |our )?(?:(?:sales |deal )?commissions?(?: field| column| rate)?(?: (?:at|of|to|on))? )?(\d+(?:\.\d{1,2})?)\s*%(?: (?:sales |deal )?commission(?: field| column| rate)?)?(?: (?:on|for|per) (?:each |every |all |the )?(?:deal|deals|sales|deal value))?$/.exec(
      text,
    );
  if (commission && /commission/.test(text)) {
    if (Number(commission[1]) > 100) throw new FluidError("Choose a commission rate between 0% and 100%.");
    s.rate = Math.round(Number(commission[1]) * 100);
    withColumn(s, "commission", true);
    setMode("table");
    return true;
  }
  if (
    /^(?:remove|hide|disable|delete|stop tracking) (?:the )?(?:sales )?commissions?(?: calculation)?$/.test(
      text,
    )
  ) {
    if (s.formulas?.some((f) => f.operand === "commission" || f.base === "commission"))
      throw new FluidError("Remove calculations using commission first.");
    withColumn(s, "commission", false);
    delete s.rate;
    if (s.metric === "commission") delete s.metric;
    if (s.homeChart?.metric === "commission") delete s.homeChart;
    if (s.highlight?.type === "metric" && s.highlight.key === "commission") delete s.highlight;
    return true;
  }
  if (
    /^(?:track|show|add|enable|calculate|include) (?:a |the )?(?:deal )?(?:costs?(?: and profits?)?|profits?|(?:gross |profit )?margins?(?: ?%| percentage)?)(?: (?:per deal|to each deal|tracking|column|field|calculation))?$/.test(
      text,
    )
  ) {
    s.costs = true;
    withColumn(s, "cost", true);
    withColumn(s, "profit", true);
    if (text.includes("margin")) withColumn(s, "margin", true);
    setMode("table");
    return true;
  }
  if (/^(?:remove|hide|disable) (?:the )?(?:profit |gross )?margins?(?: column)?$/.test(text)) {
    withColumn(s, "margin", false);
    return true;
  }
  if (/^(?:remove|hide|disable) (?:the )?(?:costs?(?: and profits?)?|profits?)$/.test(text)) {
    if (s.formulas?.some((f) => [f.operand, f.base].some((k) => k === "cost" || k === "profit")))
      throw new FluidError("Remove calculations based on cost or profit first.");
    withColumn(s, "cost", false);
    withColumn(s, "profit", false);
    withColumn(s, "margin", false);
    delete s.costs;
    if (s.metric === "profit" || s.metric === "margin") delete s.metric;
    if (s.homeChart?.metric === "profit" || s.homeChart?.metric === "margin") delete s.homeChart;
    if (s.highlight?.type === "metric" && ["cost", "profit", "margin"].includes(s.highlight.key))
      delete s.highlight;
    return true;
  }
  const goal =
    /^(?:add|set|change|make|update|track) (?:the |a |our |my )?(?:(?:sales|revenue|team) )?(?:target|goal|quota)(?: of| to| at| is| =)? ([$\d, .km]+|[\d,.]+ (?:thousand|million))$/.exec(
      text,
    );
  if (goal) {
    const amount = numberFromWords(goal[1]);
    if (!Number.isInteger(amount) || amount < 1 || amount > 1e9)
      throw new FluidError("Set a sales goal between $1 and $1 billion.");
    s.goal = amount;
    setMode("forecast");
    return true;
  }
  const order =
    /^(?:sort|order|rank)(?: (?:the |my |these |all )?(?:table|deals|opportunities|records|pipeline|sales))? (?:by )?(.+?)(?: (ascending|descending|asc|desc|a to z|z to a|earliest first|latest first|highest first|lowest first|largest first))?$/.exec(
      text,
    );
  if (order) {
    const by: SortKey | undefined =
      field(order[1])?.key ??
      (/^(company|name|account|deal)$/.test(order[1]) ? "company" : lookup(columns, order[1]));
    if (!by) return false;
    if (!isFieldKey(by) && by !== "company" && !visibleColumns(s).includes(by)) withColumn(s, by, true);
    s.order = {
      by,
      desc: order[2]
        ? /desc|highest|latest|largest|z to a/.test(order[2])
        : ["amount", "weighted", "profit", "commission", "probability", "margin"].includes(by),
    };
    setMode("table");
    return true;
  }
  if (/^(clear|remove|reset) (?:the )?(?:sort|order|sorting)$/.test(text)) {
    delete s.order;
    return true;
  }
  const several = /^(show|add|hide|remove|include) (?:the )?(.+?) (?:columns|fields)$/.exec(text);
  if (several) {
    const names = several[2].split(/,? and |, */);
    const keys = names.map((name) => lookup(columns, name));
    if (keys.every((key) => key !== undefined)) {
      for (const key of keys) withColumn(s, key, !/hide|remove/.test(several[1]));
      setMode("table");
      return true;
    }
  }
  const toggle =
    /^(show|hide|add|remove|enable|disable|bring back|turn on|turn off|collapse|expand|include) (?:an? |the |my )?(.+?)(?: column| field)?$/.exec(
      text,
    );
  if (toggle) {
    const show = !/hide|remove|disable|turn off|collapse/.test(toggle[1]);
    const name = toggle[2];
    const key = lookup(columns, name);
    if (key) {
      withColumn(s, key, show);
      setMode("table");
      return true;
    }
    if (/^(?:(?:sales|crm|navigation) )?side ?bar$/.test(name)) {
      s.sidebar = show;
      if (s.navigation === "top") s.navigation = "left";
      return true;
    }
    const item = field(name);
    if (item && !show) {
      const dependent = s.formulas?.find((rule) => rule.operand === item.key);
      if (dependent)
        throw new FluidError(
          "This field is used in " +
            s.fields?.find((f) => f.key === dependent.key)?.label +
            ". Remove that calculation first.",
        );
      if (s.formulas) s.formulas = s.formulas.filter((rule) => rule.key !== item.key);
      if (!s.formulas?.length) delete s.formulas;
      s.fields = s.fields?.filter((f) => f.key !== item.key);
      if (!s.fields?.length) delete s.fields;
      if (s.group === item.key) delete s.group;
      if (s.dimension === item.key) delete s.dimension;
      if (s.metric === item.key) delete s.metric;
      if (s.homeChart?.metric === item.key || s.homeChart?.dimension === item.key) delete s.homeChart;
      if (s.order?.by === item.key) delete s.order;
      if (s.highlight?.type === "metric" && s.highlight.key === item.key) delete s.highlight;
      return true;
    }
  }
  const quantity =
    /^(?:add|track|give|include|create) (?:a |the )?(?:deal )?(discount(?: percentage| percent| %)?|contract length|seats|units|quantity)(?: (?:field|column))?(?: (?:for|to|on) (?:each|every|all) deals?)?$/.exec(
      text,
    );
  if (quantity) {
    const name = quantity[1];
    addField(s, {
      type: "number",
      label: name.startsWith("discount") ? "Discount %" : name[0].toUpperCase() + name.slice(1),
    });
    setMode("table");
    return true;
  }
  const column = columnRequest(
    raw
      .replace(/^give (each|every) deal /i, "give $1 task ")
      .replace(/\s+(?:(?:to|for|on) (?:each |every |all |the |my )?deals?|per deal)$/i, ""),
  );
  if (column) {
    if (salesLabelReserved(column.label)) {
      if (/^notes?$/i.test(column.label)) {
        setMode("table");
        return true;
      }
      throw new FluidError("This field is built into the CRM. Open a deal to edit it.");
    }
    addField(s, column);
    setMode("table");
    return true;
  }
  return false;
}

export function configureCrm(part: Part, input: string) {
  const config = part.settings.sales ?? {};
  const changed = configureSales(
    config,
    input,
    (mode) => {
      part.settings.variant = mode;
    },
    part.settings.variant,
  );
  if (changed && Object.keys(config).length) part.settings.sales = config;
  return changed;
}
