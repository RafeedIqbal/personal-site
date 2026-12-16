import { priceChange, type Reprice } from "./pricing.ts";
import { recordFieldCommand, type FieldCommand } from "./recordFields.ts";
import { perspectiveFor } from "./roles.ts";
import type { Sales } from "./schema.ts";
import { simulationRequest, type ScenarioRequest } from "./simulation.ts";
import { owners } from "./data.ts";
import { facet, ownerFor, queryFor, type SalesQuery } from "./query.ts";

// Known record commands go straight to the running application. The editor
// never needs the list of companies or their values to recognize a command.
export type SalesAction =
  | FieldCommand
  | ScenarioRequest
  | Reprice
  | { type: "undo" | "redo"; stamp?: string }
  | { type: "new" | "filters" | "selected" | "deselect" | "clear" | "help" | "export" | "resume" }
  | { type: "team" | "stages" | "dashboard" | "roles" | "selectAll" }
  | { type: "unsupported"; message: string }
  | { type: "outcome"; company: string }
  | {
      type: "assignGroup";
      owner: string;
      group: "selected" | "visible" | "matching";
      filters: SalesQuery["filters"];
      scope: Sales["scope"];
    }
  | { type: "addMember" | "removeMember"; name: string }
  | { type: "pins" | "tour" | "endTour" }
  | { type: "flagged"; rule?: string; only: boolean }
  | { type: "month"; month: string; year?: string }
  | { type: "pin" | "recall" | "unpin"; name: string }
  | { type: "open"; company: string; remove?: boolean }
  | { type: "followup"; company: string; offset: number; text?: string }
  | { type: "note"; company: string; text: string }
  | SalesQuery
  | { type: "find"; value: string }
  | {
      type: "amount";
      filters?: Partial<SalesQuery["filters"]>;
      value: string;
      exclusive: boolean;
      maximum?: boolean;
      end?: string;
      scope?: "open" | "won" | "lost";
    }
  | { type: "complete" | "duplicate"; company: string }
  | { type: "add"; company: string; amount?: string; stage?: string; owner?: string; review?: boolean }
  | {
      type: "update";
      company: string;
      field: "stage" | "owner" | "amount" | "probability" | "date" | "company";
      reopen?: boolean;
      value: string;
    }
  | { type: "quantity"; company: string; value: string }
  | { type: "invalid" };
// "Show all" resets ephemeral drill-downs too. Ordinary view switches preserve them.
export const allDeals = (text: string) =>
  /^(?:(?:please|can you|could you|i want to) )*(?:show(?: me)?|filter(?: to)?|view|display|see) (?:the )?all (?:deals|opportunities)[.?!]*$/i.test(
    text.trim(),
  );

// A whole-team or personal perspective starts with its own scope. The
// previous record filter remains a private undo point in this tab.
export const resetSalesScope = (text: string) => allDeals(text) || !!perspectiveFor(text);
function daysFromNow(when: string) {
  const parts = when.toLowerCase().split(" ");
  if (parts[0] === "today") return 0;
  if (parts[0] === "tomorrow") return 1;
  if (parts[0] === "next") return 7;
  const words = ["a", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const n = parts[1] === "a" ? 1 : words.includes(parts[1]) ? words.indexOf(parts[1]) : Number(parts[1]);
  return n * (parts[2].startsWith("week") ? 7 : 1);
}

export function salesAction(
  prompt: string,
  config: Sales = {},
  namedRecord = false,
  team?: string[],
): SalesAction | undefined {
  const text = prompt
    .trim()
    .replace(/[.?!]+$/, "")
    .replace(/(\d+) percent$/i, "$1%")
    .replace(/^(?:(?:please|can you|could you|would you) )+/i, "")
    .trim()
    .replace(/\s+/g, " ");
  const attribute = recordFieldCommand(text, config);
  if (attribute) return attribute;
  const contact =
    /^(?:(?:what|who)(?:['’]s| is)|(?:show|find|give)(?: me)?) (?:the )?(?:(?:contact|email|e-mail|contact person|email address|contact details) (?:at|for|of) (.+?)|(.+?)['’]s (?:contact|email|e-mail|email address|contact details))$/i.exec(
      text,
    );
  if (contact) return { type: "open", company: contact[1] ?? contact[2] };
  const who =
    /^(?:tell me |show me )?(?:who|which (?:sales )?(?:rep|representative|owner|person)) (?:owns|handles|manages|is responsible for|is assigned to) (?:the )?(.+?)(?: deal| account)?$/i.exec(
      text,
    );
  if (who) return { type: "open", company: who[1] };
  const simulate = simulationRequest(text);
  if (simulate) return simulate;
  if (
    /^what (?:happens )?if .*(?:deal|pipeline|offer|loss|revenue|win|close|discount|probability|sales|commission|won|lost)/i.test(
      text,
    )
  )
    return {
      type: "unsupported",
      message: "Try “What if we win 70% of our pipeline?” or name an open deal to test.",
    };
  if (
    /^(?:(?:calculate|estimate|show|compute|give|tell)(?: me)?|what(?:['’]s| is)) (?:the |my |our )?(?:annual recurring revenue|arr|monthly recurring revenue|mrr)$/i.test(
      text,
    ) &&
    !config.fields?.some((f) => text.toLowerCase().endsWith(f.label.toLowerCase()))
  )
    return {
      type: "unsupported",
      message:
        "These deals have no contract lengths. To assume one year per deal, try “Calculate MRR as deal value / 12”.",
    };
  const flagged =
    /^(?:(.+?) (?:and (?:then )?|then ))?(?:(?:show|list|see|filter|display|find)(?: me)?(?: only| just| to)? |only |just )?(?:the )?(?:flagged|highlighted)(?: deals| opportunities| ones| rows)?(?: only)?$/i.exec(
      text,
    );
  if (flagged) return { type: "flagged", only: true, rule: flagged[1]?.toLowerCase() };
  if (
    /^(?:show (?:unflagged too|all flags and unflagged)|include (?:all )?unflagged(?: deals)?)$/i.test(text)
  )
    return { type: "flagged", only: false };
  const jump =
    /^(?:go to|show(?: me)?|open|jump to) (?:the )?(?:calendar (?:for |in )?)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?: (\d{4}))?(?: calendar)?$/i.exec(
      text,
    );
  if (jump) return { type: "month", month: jump[1], year: jump[2] };
  // Missing integrations and broad data changes should never become a
  // creative site edit or send names and account data to a planner.
  if (
    /^(?:(?:delete|drop|clear|remove|erase|archive|destroy|wipe) (?:the |all |every |my |these |selected |matching )*(?:(?:open|won|lost|closed|archived) )?(?:data|deals|customers|accounts|leads|records)|delete everything)(?: for now| forever| now)?$/i.test(
      text,
    )
  )
    return {
      type: "unsupported",
      message:
        "Remove individual deals from their detail panel. Bulk deletion is unavailable in the sample CRM.",
    };
  if (
    /^(?:raise|lower|increase|decrease|bump|cut|reduce|discount|change|update|set|apply|give|offer) .*\b(?:prices|deal values|(?:all|every|these|selected|open|closed|won|lost|visible) (?:deals?|opportunities))\b/i.test(
      text,
    ) &&
    /\b(?:discount|prices|by \$?\d+|deal values)\b/i.test(text)
  )
    return {
      type: "unsupported",
      message:
        "Price changes need one deal at a time. Try “What if we offer a 10% discount?” to see the effect across the pipeline.",
    };
  if (namedRecord || /\b(?:price|discount|deal value)\b|\$/i.test(text)) {
    const adjustment = priceChange(text);
    if (adjustment) return adjustment;
  }
  // "Call it Pipeline HQ" names the workspace. An actual contact
  // request still stops locally, even when only a first name is given.
  if (/^call (?:it|(?:my |this |the )?(?:crm|app|sales app|workspace)) .+/i.test(text)) return;
  if (
    /^(?:(?:send|write|compose|draft|schedule) (?:a |an |the )?(?:follow[- ]up )?(?:message|e-?mail|letter|invitation|invite)|e-?mail|message|call|invite|text(?! (?:should|is|color|size|font|contrast|align|looks|on|in|needs)\b)|contact) /i.test(
      text,
    )
  )
    return {
      type: "unsupported",
      message:
        "Relay can record a follow-up in this tab. Try “Remind me to call Northstar tomorrow”. No message was sent.",
    };
  if (
    /^(?:connect|link|sync|integrate|import|upload|pull|load) (?:my |to |the |our |with )?.*(?:salesforce|hubspot|csv|database|spreadsheet|file|excel|records|customers|leads|clients|deals|crm|gmail|outlook|slack|airtable|calendar)(?:\b|$)/i.test(
      text,
    )
  )
    return {
      type: "unsupported",
      message:
        "This demo uses sample records and has no connected accounts. Try adding a deal with New deal.",
    };
  if (
    /^(?:download|export|save) (?:the |my |all )?(?:(?:deals|table|data) )?(?:as |to |in )?(?:an? )?(?:excel|xlsx|xls)(?: file| spreadsheet)?$/i.test(
      text,
    )
  )
    return {
      type: "unsupported",
      message: "Excel can open a CSV. Use Export CSV for the current matching deals.",
    };
  if (/^(?:print|print this|print this page|print the report)$/i.test(text))
    return {
      type: "unsupported",
      message: "Export the filtered rows to CSV to print them from a spreadsheet.",
    };
  if (
    /^(?:edit|manage|change|customi[sz]e|configure|show) (?:the |my |our )?(?:sales |pipeline |deal )?stages$/i.test(
      text,
    ) ||
    /^(?:delete|remove) (?:the )?.+ stage$/i.test(text)
  )
    return { type: "stages" };
  if (
    /^(?:edit|manage|change|customi[sz]e|configure|rearrange) (?:the |my |our )?(?:sales )?dashboard$/i.test(
      text,
    )
  )
    return { type: "dashboard" };
  if (/^(?:change|switch|choose|show|list) (?:the |my )?(?:sales )?roles?$/i.test(text))
    return { type: "roles" };
  if (/^(?:select|check) all(?: (?:matching |visible |filtered )?(?:deals|rows))?$/i.test(text))
    return { type: "selectAll" };
  if (
    /^(?:manage|edit|see|open|show(?: me)?) (?:the |my |our )?(?:sales )?(?:team|team members|owners|sales reps)$/i.test(
      text,
    )
  )
    return { type: "team" };
  const member =
    /^(add|create|remove|delete) (?:a |an |one )?(?:new )?(?:team member|sales rep|rep|salesperson|deal owner|sales representative|sales team member)(?: (?:called |named )?(.+))?$/i.exec(
      text,
    );
  const join =
    /^add (.+?) (?:to (?:the |our |my )?(?:sales )?team|as (?:a |an )?(?:team member|sales rep|rep|owner))$/i.exec(
      text,
    );
  if (member || join) {
    const name = member?.[2] ?? join?.[1];
    return name
      ? {
          type: /^(remove|delete)$/i.test(member?.[1] ?? "") ? "removeMember" : "addMember",
          name: name.replace(/^["“]|["”]$/g, ""),
        }
      : { type: "team" };
  }
  // View labels and their associated filters are private session data.
  if (
    /^(?:(?:manage|show|open|list|see) )?(?:my |the )?(?:saved|pinned) views?$/i.test(text) ||
    /^(?:save|pin|bookmark) (?:this |my |the |current )*(?:layout|view|filter|report|dashboard)$/i.test(text)
  )
    return { type: "pins" };
  const pin =
    /^(?:save|pin|bookmark) (?:(?:this |the |my |current )*(?:layout|view|filter|report|dashboard) |this )?(?:as |called |named )(.+)$/i.exec(
      text,
    );
  const recall =
    /^(?:open|load|recall|use|restore|switch to|show) (?:the |my )?(?:pinned|saved) (?:layout|view|filter|report|dashboard) (?:called |named )?(.+)$/i.exec(
      text,
    );
  const remove = /^(?:unpin|remove (?:the |my )?(?:pinned|saved) view) (?:view )?(.+)$/i.exec(text);
  if (pin || recall || remove)
    return {
      type: pin ? "pin" : recall ? "recall" : "unpin",
      name: (pin ?? recall ?? remove)![1].replace(/^["“]|["”]$/g, ""),
    };
  // Stage templates edit the layout. They must never be mistaken for a
  // request to move a deal or overwrite one deal's individual probability.
  const step = (name: string) => config.workflow?.find((v) => v.label.toLowerCase() === name.toLowerCase());
  if (
    /^(?:move|place|put) .+\bstage\b.* (?:before|after) /i.test(text) ||
    (/^(?:rename|relabel|change) (?:the )?(?:(?:deal |pipeline )?stage (?!of |for )|.+? stage to )/i.test(
      text,
    ) &&
      !namedRecord)
  )
    return;
  const probability =
    /^(?:set|change|update) (?:the )?(?:(?:default )?(?:win |stage )?(?:probability|chance|odds) (?:for|of) (.+?)|(.+?)(?: stage)?(?: default)? (?:win )?(?:chance|probability|odds)) (?:to|at) \d+%$/i.exec(
      text,
    );
  if (probability && !namedRecord) {
    const label = probability[1] ?? probability[2];
    if (step(label) || /^(?:discovery|qualified|proposal)$/i.test(label)) return;
  }
  if (config.workflow) {
    const move =
      /^(?:move|mark|set|change) (?:the |my )?(?:deal (?:for )?)?(.+?) (?:deal )?(?:into|to|as) (?:the )?(.+?)(?: stage)?$/i.exec(
        text,
      );
    if (
      move &&
      step(move[2]) &&
      !/\b(?:stage|value|amount|probability|owner)$|^(?:stage|value|amount|probability|owner) (?:for|of)/i.test(
        move[1],
      )
    )
      return { type: "update", field: "stage", company: move[1], value: move[2] };
  }
  if (
    /^(?:(?:show|open) (?:the )?)?filters?(?: (?:by|on) (?:owner|deal owner|region|source|stage|date|value|contact|amount|sales rep|lead source))?$/i.test(
      text,
    )
  )
    return { type: "filters" };
  if (
    /^(?:show|filter|list|find)(?: me)? (?:only |the |my )?(?:selected|checked)(?: (?:deals|rows|opportunities))?(?: only)?$/i.test(
      text,
    )
  )
    return { type: "selected" };
  if (/^(?:clear (?:my |the )?selection|deselect all(?: deals)?)$/i.test(text)) return { type: "deselect" };
  if (/^(?:show everything again|show everything|show all results)$/i.test(text)) return { type: "clear" };
  if (
    /^(?:help|what can (?:i|you) do(?: here)?|(?:show|give) (?:me )?(?:some |more )?(?:ideas|examples|commands))$/i.test(
      text,
    )
  )
    return { type: "help" };
  if (
    /^(?:(?:take|show|start|open|give)(?: me)? (?:a |the )?(?:guided |live )?)?(?:walkthrough|tour|guided demo)$|^walk me through (?:it|the demo|this|the crm)$/i.test(
      text,
    )
  )
    return { type: "tour" };
  if (/^(?:exit|stop|end|hide|close) (?:the )?(?:tour|walkthrough)$/i.test(text)) return { type: "endTour" };
  if (/^export$/i.test(text)) return { type: "export" };
  if (
    /^(?:export|download|save)(?: (?:the |my |all |filtered |these )?(?:deals|rows|table|results|data))?(?: to| as| in)? (?:a )?csv(?: file)?$/i.test(
      text,
    )
  )
    return { type: "export" };
  if (/^(?:resume|open|continue|restore|show) (?:my |the )?(?:deal )?draft$/i.test(text))
    return { type: "resume" };
  const replay =
    /^(undo|revert|redo|restore) (?:the |my )?(?:last )?(?:deal|sales|record) (?:change|edit|update)$/i.exec(
      text,
    );
  if (replay) return { type: /^(redo|restore)$/i.test(replay[1]) ? "redo" : "undo" };
  if (/^(?:reset|clear|remove)(?: all)? (?:the |my )?(?:sales |deal )?(?:filters?|search)$/i.test(text))
    return { type: "clear" };
  if (/^(?:(?:new|add|open|create) (?:a |a new )?deal|new opportunity)$/i.test(text)) return { type: "new" };
  const duplicate = /^(?:duplicate|copy|clone) (?:the )?(?:deal for (.+)|(.+?) (?:deal|opportunity))$/i.exec(
    text,
  );
  if (duplicate) return { type: "duplicate", company: duplicate[1] ?? duplicate[2] };
  const complete =
    /^(?:finish|complete|mark|check off) (?:the |my )?(?:follow[ -]?up (?:on|with|for) (.+?)|(.+?)(?:['’]s)? follow[ -]?up)(?: (?:as )?(?:done|complete|completed))?$/i.exec(
      text,
    );
  if (complete) return { type: "complete", company: complete[1] ?? complete[2] };
  const reminder =
    /^(?:remind me to|i need to) (call|email|contact|meet|follow[- ]up with) (.+?) (today|tomorrow|next week|in (?:\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) (?:days?|weeks?))$/i.exec(
      text,
    );
  if (reminder)
    return {
      type: "followup",
      company: reminder[2],
      offset: daysFromNow(reminder[3]),
      text: reminder[1][0].toUpperCase() + reminder[1].slice(1) + " " + reminder[2],
    };
  const open =
    /^(open|edit|view|show|delete|remove) (?:the |my )?(?:(.+?) (?:deal|opportunity)|(?:deal|opportunity) (?:called|named|for) (.+))$/i.exec(
      text,
    );
  if (
    open &&
    !/^(?:the|new|add|edit|a|an|this|one|each|every|next|last|first|largest|biggest|top|sales|all|open|won|lost|closed)$/i.test(
      open[2] ?? open[3],
    )
  ) {
    return { type: "open", company: open[2] ?? open[3], remove: /delete|remove/i.test(open[1]) };
  }
  const note =
    /^(?:(?:add|write|save|append|log) (?:a )?)?note (?:to|for|on) (.+?)(?:\s*:\s*| saying | that says )(.+)$/i.exec(
      text,
    );
  if (note) return { type: "note", company: note[1], text: note[2] };
  const logged = /^log (?:a |an )?(call|email|meeting|demo) (?:with|to|for) (.+?)(?:\s*:\s*(.+))?$/i.exec(
    text,
  );
  if (logged)
    return {
      type: "note",
      company: logged[2],
      text:
        logged[1][0].toUpperCase() + logged[1].slice(1) + " logged" + (logged[3] ? " · " + logged[3] : ""),
    };
  const appointment =
    /^(?:schedule|plan|set up|add|book) (?:a |an )?(call|meeting|demo|email) (?:with|to|for) (.+?) (today|tomorrow|next week|in \d+ (?:days?|weeks?))$/i.exec(
      text,
    );
  if (appointment)
    return {
      type: "followup",
      company: appointment[2],
      text: appointment[1][0].toUpperCase() + appointment[1].slice(1) + " with " + appointment[2],
      offset: daysFromNow(appointment[3]),
    };
  const follow =
    /^(?:(?:schedule|add|create|set) (?:a )?)?(?:follow[ -]?up|reminder|task) (?:for|with|on) (.+?) (?:due )?(today|tomorrow|next week|in \d+ (?:days?|weeks?))(?:\s*:\s*(.+))?$/i.exec(
      text,
    );
  if (follow)
    return {
      type: "followup",
      company: follow[1],
      offset: daysFromNow(follow[2]),
      text: follow[3],
    };
  if (
    /^(?:send|email|message|invite|text|schedule|reschedule|book|move|cancel) .*\b(?:meetings?|calls?|demos?|messages?|e-?mails?|invites?|appointments?|follow[- ]ups?)\b/i.test(
      text,
    ) &&
    /(?: at | from | for | with | to | tomorrow| today)/i.test(text)
  )
    return {
      type: "unsupported",
      message:
        "This demo can track a follow-up date. It cannot arrange meetings or send messages. Try “Remind me to call Northstar tomorrow”.",
    };
  // Resolve ranked requests through the same filters as the table. An
  // owner change still requires review, even when only one row qualifies.
  const ranked =
    /^(?:re)?assign (?:the )?((?:my )?(?:biggest|largest|top|highest[- ]value) (?:\d+ )?(?:(?:open|won|lost) )?(?:deals?|opportunities)) to (.+)$/i.exec(
      text,
    );
  if (ranked) {
    const owner = ownerFor(ranked[2], team);
    const q = queryFor(ranked[1], config, team);
    if (!owner) return { type: "unsupported", message: "Choose the full name of a rep on your team." };
    if (q?.filters.top)
      return { type: "assignGroup", owner, group: "matching", filters: q.filters, scope: q.scope };
  }
  // Resolve one explicit facet and the destination locally, then ask to
  // review the actual rows before moving a group.
  const group =
    /^(?:(?:re)?assign|give) (?:the )?(.+?\b(?:deals|opportunities)\b.*?|(?:deals|opportunities) .+?) to (.+)$/i.exec(
      text,
    );
  if (group) {
    const owner = ownerFor(group[2], team);
    if (!owner) return { type: "unsupported", message: "Choose the full name of a rep on your team." };
    const target = group[1].toLowerCase().replace(/^all (?:of )?(?:the )?/, "");
    const find =
      /^(?:(selected|visible|filtered|matching|these|current) )?(?:(open|won|lost) )?(?:(.+?) )?(?:deals|opportunities)(?: (?:from|in|for|by|owned by|assigned to) (.+))?$/.exec(
        target,
      );
    if (find && !(find[3] && find[4])) {
      const match = (find[3] ?? find[4] ?? "").replace(/['’]s$/, "");
      const filters = match ? facet(match, config, team ?? owners) : {};
      if (filters)
        return {
          type: "assignGroup",
          owner,
          group: find[1] === "selected" ? "selected" : find[1] ? "visible" : "matching",
          filters: { query: "", ...filters },
          scope: (find[2] ?? "all") as Sales["scope"],
        };
    }
    return {
      type: "unsupported",
      message:
        "Name a region, source, stage or current owner, or select deals first. Try “Assign the selected deals to me”.",
    };
  }
  const filter = queryFor(text, config, team);
  if (filter) return filter;
  const search =
    /^(?:find|search|filter|look up)(?: (?:the )?(?:deals|accounts|pipeline|sales))? (?:for |by )?(.+)$/i.exec(
      text,
    );
  const byOwner =
    /^(?:(?:show(?: me)?|list|find) )?(?:only )?(my|.+?['’]s) ((?:open |won |lost )?(?:deals|opportunities) (?:worth |valued )?(?:over|under|more than|less than|at most|at least|above|below|between|from|[<>]=?).+)$/i.exec(
      text,
    );
  if (byOwner) {
    const owner = ownerFor(byOwner[1].replace(/['’]s$/i, ""), team);
    if (!owner) return { type: "unsupported", message: "Choose a sales rep by their full name." };
    const base = salesAction(byOwner[2], config, false, team);
    if (base?.type === "amount") return { ...base, filters: { ...base.filters, owner } };
  }
  const amounts =
    /^(?:(?:show(?: me)?|filter|find|only|list) )?(?:only |all )?(?:(open|won|lost) )?(?:deals|opportunities) (?:worth |valued )?(.+)$/i.exec(
      text,
    );
  if (amounts) {
    const scope = amounts[1]?.toLowerCase() as "open" | "won" | "lost" | undefined;
    const qualifier = / (?:in|from|for|owned by|assigned to) (.+)$/i.exec(amounts[2]);
    const filters = qualifier ? facet(qualifier[1].toLowerCase(), config, team ?? owners) : undefined;
    const value = qualifier && filters ? amounts[2].slice(0, qualifier.index) : amounts[2];
    const range = /^(?:between|from) (.+?) (?:and|to) (.+)$/i.exec(value);
    if (range)
      return {
        type: "amount",
        ...(filters ? { filters } : {}),
        value: range[1],
        end: range[2],
        exclusive: false,
        ...(scope ? { scope } : {}),
      };
    const threshold =
      /^(over|above|more than|greater than|at least|under|below|less than|at most|[<>]=?)\s*(.+)$/i.exec(
        value,
      );
    if (threshold) {
      const exclusive = !/at least|at most|=/i.test(threshold[1]);
      return {
        type: "amount",
        ...(filters ? { filters } : {}),
        value: threshold[2],
        exclusive,
        ...(scope ? { scope } : {}),
        ...(/under|below|less than|at most|</i.test(threshold[1]) ? { maximum: true } : {}),
      };
    }
  }
  if (search && !/^(?:to |open |my |won |lost |all |only )/i.test(search[1]))
    return { type: "find", value: search[1] };
  // Leads and accounts need a first opportunity in this demo. Present the
  // draft for review even when an amount was included in the request.
  const lead =
    /^(?:add|create|new)(?: an?| one)?(?: new)? (?:lead|account|customer|prospect|client)(?:\s*:\s*| (?:for |called |named )?)(.+)$/i.exec(
      text,
    );
  const account = /^(?:add|create|save) (.+?) as (?:a |an )?(?:new )?(?:account|lead|customer|client)$/i.exec(
    text,
  );
  if (
    account ||
    (lead &&
      !/^(?:source|field|score|column|directory|form|list|table|dashboard|name|section)\b/i.test(lead[1]))
  ) {
    const company = account?.[1] ?? lead![1];
    const result = addition("new deal for " + company, team);
    return result?.type === "add" ? { ...result, review: true } : { type: "add", company, review: true };
  }
  const short =
    /^(?:new|add|create)(?: a)? (?:deal|opportunity)\s*:\s*([^,]+),\s*(\$?[\d,]+(?:\.\d+)?(?:\s*(?:k|m|million|thousand))?)(?:,\s*([^,]+?)(?: stage)?)?$/i.exec(
      text,
    );
  if (short) return { type: "add", company: short[1], amount: short[2], stage: short[3] };
  const customStage =
    /^(?:create|new|add)(?: a)?(?: new)? (?:deal|opportunity) .+? (?:in|at) (?:the )?(.+?)(?: stage)?$/i.exec(
      text,
    );
  if (customStage && step(customStage[1])) {
    const first = addition(
      text.slice(0, text.lastIndexOf(customStage[1])).replace(/ (?:in|at) (?:the )?$/i, ""),
    );
    if (first?.type === "add") return { ...first, stage: customStage[1], review: true };
  }
  const add = addition(text, team);
  if (add) return add;
  const closed =
    /^(?:we (?:just )?(won|lost|closed) (.+?)|(.+?) (?:is|was|has been) (?:closed )?(won|lost))$/i.exec(text);
  if (closed && /^closed$/i.test(closed[1]))
    return { type: "outcome", company: closed[2].replace(/^(?:the |deal (?:with |for )?)+| deal$/gi, "") };
  if (closed)
    return {
      type: "update",
      field: "stage",
      company: (closed[2] ?? closed[3]).replace(/^(?:the |deal (?:with |for )?)+| deal$/gi, ""),
      value: /lost/i.test(closed[1] ?? closed[4]) ? "Lost" : "Won",
    };
  const outcome = /^(?:mark|close|count|record|log) (?:the |my )?(.+?)(?: deal)? as (?:a )?(win|loss)$/i.exec(
    text,
  );
  if (outcome)
    return {
      type: "update",
      company: outcome[1],
      field: "stage",
      value: /^win$/i.test(outcome[2]) ? "Won" : "Lost",
    };
  const stage =
    /^(?:move|mark|set|change|close) (?:the |my )?(?:deal (?:for )?)?(.+?) (?:deal )?(?:to |as |to the )?(discovery|qualified|proposal|(?:closed )?(?:won|lost))(?: stage)?$/i.exec(
      text,
    );
  if (stage)
    return { type: "update", field: "stage", company: stage[1], value: stage[2].replace(/^closed /i, "") };
  const owner = /^(?:(?:re)?assign|give) (?!me\b)(?:the )?(?:deal (?:for )?)?(.+?) (?:deal )?to (.+)$/i.exec(
    text,
  );
  if (owner) return { type: "update", field: "owner", company: owner[1], value: owner[2] };
  const change =
    /^(?:update|set|change) (?:the )?(?:deal )?(amount|value|(?:win )?(?:probability|chance|odds|likelihood)|stage|owner) (?:for|of|on) (.+?) to (.+)$/i.exec(
      text,
    );
  const possess =
    /^(?:update|set|change) (.+?)(?:['’]s?)? (?:deal )?(amount|value|(?:win )?(?:probability|chance|odds|likelihood)|stage|owner) to (.+)$/i.exec(
      text,
    );
  if (change || possess) {
    const name = (change?.[1] ?? possess?.[2] ?? "").toLowerCase();
    const field =
      name === "owner" || name === "stage"
        ? name
        : name === "amount" || name === "value"
          ? "amount"
          : "probability";
    return { type: "update", company: change?.[2] ?? possess![1], field, value: change?.[3] ?? possess![3] };
  }
  if (
    /^(?:(?:new|add|create)(?: a)? (?:deal|opportunity)\s*:|(?:add|write|log|set|schedule|save|append) (?:an? )?(?:note|task|follow[ -]?up|reminder) (?:to|on|for) |(?:move|assign|reassign|mark|update|edit|delete) .+ (?:deal|account|lead|opportunity)(?: |$))/i.test(
      text,
    )
  )
    return { type: "invalid" };
  if (
    /^(?:move|mark|assign|reassign|edit|set|update|close|delete|remove|add a note to|write a note for) (?:the |a )?(?:deal|customer|account|lead|client|contact) (?:for |named |called )/i.test(
      text,
    )
  )
    return { type: "invalid" };
}

// The compact "new deal: Name, $amount, stage" and an explicit "worth"
// sentence are unambiguous. Free-form shorthand goes to a reviewable draft.
function addition(text: string, team = owners): SalesAction | undefined {
  const request =
    /^(?:create|new|add)(?: a)?(?: new)? (?:deal|opportunity) (?:for |called |named )?(.+)$/i.exec(text);
  if (
    !request ||
    /^(?:value|amount|tracker|board|stage|field|size|table|column|pipeline|cost|probability|forecast|report|dashboard|chart|list|view|histogram|distribution|count|owner|source|notes?|status|type)\b/i.test(
      request[1],
    )
  )
    return;
  let company = " " + request[1];
  const tail = /(?:discovery|qualified|proposal|won|lost) ([\p{L}.'’-]+(?: [\p{L}.'’-]+)?)$/iu.exec(company);
  if (
    tail &&
    team.some((o) => [o.split(" ")[0].toLowerCase(), o.toLowerCase()].includes(tail[1].toLowerCase()))
  )
    company = company.slice(0, -tail[1].length) + "assigned to " + tail[1];
  const owner =
    /(?:,\s*|\s+)(?:owned by|assigned to|owner\s*[:=]?|for rep)\s+([\p{L}\p{M}\d.’'-]+(?: [\p{L}\p{M}\d.’'-]+)*?)(?=\s+(?:for|worth|valued at|at|in|stage|closing|discovery|qualified|proposal|won|lost)\b|\s+\$|,|$)/iu.exec(
      company,
    );
  if (owner) company = company.replace(owner[0], " ");
  const stage =
    /(?:,\s*|\s+)(?:(?:in|at|stage|stage:)\s+(?:the )?)?(discovery|qualified|proposal|won|lost)(?: stage)?(?=\s|,|$)/i.exec(
      company,
    );
  if (stage) company = company.replace(stage[0], " ");
  const amount =
    /(?:,\s*|\s+)(?:(for|at|worth|valued at|value of|value:)\s+)?(\$?\s*[\d,]+(?:\.\d+)?(?:\s*(?:k|m|million|thousand))?)(?=\s|,|$)/i.exec(
      company,
    );
  const valid = amount && (amount[1] || /[$,a-z]/i.test(amount[2]) || Number(amount[2]) >= 1000);
  const price = valid ? amount[2].trim().replace(/,$/, "") : undefined;
  if (valid) company = company.replace(amount[0], " ");
  company = company
    .replace(/(^[\s,]+|[\s,]+$)/g, "")
    .replace(/\s+/g, " ")
    .replace(/^(?:for|called|named) /i, "");
  if (!company || /[\$:]|\b(?:owned by|assigned to|worth|valued at|follow[- ]?up)\b/i.test(company))
    return { type: "invalid" };
  const review =
    !!owner || !!stage || !price || !amount?.[1] || /\b(?:with|and|in|closing|due)\b/i.test(company);
  return {
    type: "add",
    company,
    amount: price,
    ...(owner ? { owner: owner[1] } : {}),
    ...(stage ? { stage: stage[1] } : {}),
    ...(review ? { review: true } : {}),
  };
}

// These phrases make sense only in the presence of an actual record. A
// general request like "delete the sidebar" must keep its regular meaning.
export function namedAction(text: string): SalesAction | undefined {
  const s = text
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/^(?:please|can you|could you) /i, "");
  const statusOf =
    /^(?:(?:what(?:['’]s| is)|show(?: me)?) (?:the )?(?:status|stage|value|amount|owner|details) (?:of|for) |show me (?:the )?)(.+?)(?: deal)?$/i.exec(
      s,
    );
  if (statusOf) return { type: "open", company: statusOf[1] };
  const outcome = /^(?:close (?:the )?(?:deal (?:for )?)?(.+?)(?: deal)?|(.+?) (?:is |has )?closed)$/i.exec(
    s,
  );
  if (outcome) return { type: "outcome", company: outcome[1] ?? outcome[2] };
  const close = /^(won|lost|win|lose|reopen) (?:the )?(?:deal (?:for )?)?(.+?)(?: deal)?$/i.exec(s);
  if (close)
    return {
      type: "update",
      field: "stage",
      company: close[2],
      ...(/reopen/i.test(close[1]) ? { reopen: true } : {}),
      value: /^(?:lost|lose)$/i.test(close[1]) ? "Lost" : /reopen/i.test(close[1]) ? "Discovery" : "Won",
    };
  const status = /^(.+?) (?:to |closed |moved to |is now )?(won|lost|discovery|qualified|proposal)$/i.exec(s);
  if (status) return { type: "update", field: "stage", company: status[1], value: status[2] };
  const date =
    /^(?:set|shift|push|move|change|update) (?:the )?(?:close date (?:of|for) )?(.+?)(?:['’]s)?(?: (?:close|closing) date)? (?:to|until) (.+)$/i.exec(
      s,
    );
  if (date && /\b(?:close|closing) date\b|(?:today|tomorrow|next (?:week|month)|\d{4}-\d{2}-\d{2})$/i.test(s))
    return { type: "update", field: "date", company: date[1], value: date[2] };
  const worth = /^(.+?) is (?:now )?(?:worth|valued at) (\$?[\d,.]+(?:k|m)?)$/i.exec(s);
  if (worth) return { type: "update", field: "amount", company: worth[1], value: worth[2] };
  const numeric = s.replace(/(\d+) percent$/i, "$1%");
  const p =
    /^(?:bump|move|set|change|increase|decrease|update|raise|lower) (.+?)(?:['’]s)?(?: (chance|likelihood|odds|(?:win )?probability|value|amount))? to (\d+%|\$?[\d,.]+(?:k|m)?)$/i.exec(
      numeric,
    ) ??
    /^(.+?)(?:['’]s)?(?: (chance|likelihood|odds|(?:win )?probability|value|amount))? (\d+%|\$?[\d,.]+(?:k|m)?)$/i.exec(
      numeric,
    );
  if (p) {
    const [, company, label, value] = p;
    if (!label && /^\d{1,3}$/.test(value)) return { type: "quantity", company, value };
    const probability = label ? /probability|chance|odds|likelihood/i.test(label) : value.endsWith("%");
    return { type: "update", field: probability ? "probability" : "amount", company, value };
  }
  const owner = /^(.+?) (?:belongs to|is (?:assigned to|owned by)) (.+?)(?: now)?$/i.exec(s);
  if (owner) return { type: "update", field: "owner", company: owner[1], value: owner[2] };
  const rename = /^rename (?:the )?(.+?) to (.+)$/i.exec(s);
  if (rename) return { type: "update", field: "company", company: rename[1], value: rename[2] };
  const open = /^(open|show|edit|delete|remove|view) (?:the )?(.+)$/i.exec(s);
  if (open) return { type: "open", company: open[2], remove: /delete|remove/i.test(open[1]) };
}
