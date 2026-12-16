// Resolve everyday descriptions to the same controls a visitor can operate
// by hand. Keep the original casing in author-provided labels and values.
export function salesPhrase(input: string) {
  const wording = input
    .trim()
    .replace(/[?!.]+$/, "")
    .replace(/^(?:(?:can you|can u|could you|please|i want to|i need to|let me) )+/i, "");
  const normal = wording
    .replace(/ (?:please|pls)$/i, "")
    .replace(
      /^(?:add|include|show|create|track) (?:a |the )?(?:contact )?(?:phone|mobile|telephone)(?: number)?(?: field| column)?$/i,
      "add a text field called Phone",
    )
    .replace(/^(?:(?:show|go to|open)(?: me)? (?:the )?)?pip[e]?line$/i, "show pipeline")
    .replace(/^(?:show(?: me)? (?:the )?)?calender$/i, "show calendar")
    .replace(/^(?:show(?: me)? (?:the )?)?forcast$/i, "show forecast")
    .replace(/^group (?:deals )?by ownr$/i, "group deals by owner")
    .replace(/^(?:show(?: me)? (?:the )?)?leads$/i, "show deals")
    .replace(/^what(?:['’]s| is) next$/i, "show follow-ups")
    .replace(/^show(?: me)? what (.+?) sees$/i, "show the $1 view")
    .replace(
      /^(?:pay (?:the |my |our )?(?:sales )?(?:team|reps|owners) |what would )([\d.]+%) commission(?: look like)?$/i,
      "calculate $1 commission",
    )
    .replace(
      /^track (?:the )?competitor(?: (?:on|for) (?:each|every) deal)?$/i,
      "add a text field called Competitor",
    )
    .replace(/^(put|place|move) (.+) on top$/i, "$1 $2 first")
    .replace(/^(?:show(?: me)?|plot|add|create) (?:a |the )?trend (?:of|for) (.+)$/i, "$1 trend")
    .replace(
      /^(?:sort (?:deals )?by )?(?:soonest close|earliest close|oldest first)$/i,
      "sort by close date ascending",
    )
    .replace(/^(?:sort (?:deals )?by )?(?:newest first|latest close)$/i, "sort by close date descending")
    .replace(/^show (\d+) per page$/i, "show $1 rows per page")
    .replace(/^stop highlighting$/i, "remove highlights")
    .replace(/^(flag|highlight|mark) (?:the )?(?:at[- ]risk deals|overdue deals)$/i, "$1 overdue follow-ups")
    .replace(/^(?:i (?:want|need) to see|(?:let me )?see|where(?:['’]s| is)) (?:the |my |our )?/i, "show ")
    .replace(
      /^(?:show(?: me)? )?(?:the |our )?(?:numbers|key metrics|stats|sales numbers)$/i,
      "show overview",
    )
    .replace(/^(only|just) (my |my open |open )(deals|opportunities)$/i, "show only $2$3")
    .replace(
      /^(?:hide|exclude|omit|filter out) (?:the |all )?(?:closed|completed) (deals|opportunities)$/i,
      "show open deals",
    )
    .replace(/^(?:(?:take me |go )?home|back to home|go back to the dashboard)$/i, "show overview")
    .replace(/^where are (?:my |the |all )?deals$/i, "show the deals table")
    .replace(/^who are (?:my |our )?(?:clients|customers|accounts)$/i, "show accounts")
    .replace(/^(open|lost|won|overdue|my open|my|all) (deals|opportunities)$/i, "show $1 $2")
    .replace(/^how many (?:deals|opportunities) (?:are |are currently )?(open|lost|won)$/i, "show $1 deals")
    .replace(
      /^(?:who is|who['’]s) (?:the |our )?(?:top|best) (?:sales )?(?:rep|owner|salesperson)$/i,
      "chart revenue by owner",
    )
    .replace(/^(\d+(?:\.\d+)?%) commission$/i, "calculate $1 commission")
    .replace(/^(?:set )?commission(?: rate)?(?: to| at)? (\d+(?:\.\d+)?%)$/i, "calculate $1 commission")
    .replace(/^(?:show(?: me)?|give me) (?:a |the )?((?:donut|pie|bar|line) chart)$/i, "use a $1")
    .replace(/^(?:add|show|create|use) (?:a |the )?(?:navbar|nav bar|top bar)$/i, "put navigation on top")
    .replace(
      /^((?:add|track|include) (?:an? )?)(industry|segment|industry sector|category|territory code|lead score)$/i,
      "$1$2 field",
    )
    .replace(/^(?:only show|show just) /i, "show only ")
    .replace(/^(?:back|go back|take me|return|switch back) to /i, "go to ")
    .replace(
      /^(?:go to|open|show(?: me)?|switch to|give me) (?:a |the )?(?:list|directory) of (?:all |my )?/i,
      "show ",
    )
    .replace(
      /^(?:can i see|show(?: me)?|view|open) (?:the )?(?:deals|pipeline) (?:as|on|in) (?:a |the )?(?:kanban(?: board)?|board)$/i,
      "show pipeline",
    )
    .replace(
      /^(show|go to|open|switch to) (?:the )?deals? (spreadsheet|table|list|grid|board|forecast)$/i,
      "$1 $2",
    )
    .replace(
      /^(?:add|show|draw|give me|make|create) (?:a )?(pie|donut|bar) (?:chart|graph) (?:showing|of) where (?:the |our )?(?:deals|leads|opportunities) (?:come|are coming) from$/i,
      "show a $1 chart of deals by source",
    )
    .replace(
      /^((?:add|show|set|calculate|compute|apply|change|give me) (?:an? |the )?(?:(?:sales )?commission(?: rate)? (?:of |to |at )?)?\d+(?:\.\d+)?) per ?cent(.*)$/i,
      "$1%$2",
    )
    .replace(
      /^compute ((?:(?:sales )?commissions?\b|(?:an? )?\d+(?:\.\d+)?% commission\b).*)$/i,
      "calculate $1",
    )
    .replace(
      /^(?:show(?: me)?|switch to|use|open|make|create) (?:a |the )?(?:(?:sales |deal |opportunity )?(?:board|pipeline(?: board)?|kanban(?: board)?)|deals) (?:grouped |broken down |split )?by /i,
      "group by ",
    )
    .replace(
      /^((?:show|hide|collapse|expand|remove) (?:the )?)(?:side )?(?:navigation|nav menu)$/i,
      "$1sidebar",
    )
    .replace(
      /^((?:turn|switch|change|make) (?:the |this )?)(?:sales|revenue|deal|pipeline|commission|forecast|monthly) (?:graph|chart)/i,
      "$1chart",
    )
    .replace(/^(?:add|create|include) (?:a )?(?:field|column) (?:called|for|named) (.+)$/i, "Add a $1 field")
    .replace(
      /^((?:sort|order|rank) .+?),? (soonest|newest|oldest|biggest|smallest|largest) first$/i,
      (_, start, order) =>
        start.replace(/,$/, "") + (/soonest|oldest|smallest/i.test(order) ? " ascending" : " descending"),
    )
    .replace(
      /^(?:show|put|list|place|sort)(?: me)? (?:the )?(biggest|largest|smallest|most valuable|highest value) (?:deals|opportunities)(?: first)?$/i,
      (_, dir) => "sort by amount " + (/smallest/i.test(dir) ? "ascending" : "descending"),
    )
    .replace(
      /^(?:our|my|the) ((?:revenue |sales )?(?:quota|target|goal)) (?:is|should be|will be) /i,
      "set $1 to ",
    )
    .replace(
      /^(?:what would )?(?:the |our )?(?:sales )?commission(?: rate)? (?:should be|is|be at|would be at|of) (\d+(?:\.\d+)?\s*%)(?: of (?:the )?(?:deal value|sale|sales))?$/i,
      "calculate $1 commission",
    )
    .replace(
      /^(?:what|which|show(?: me)?(?: which)?) (?:the )?deals (?:are )?at risk$/i,
      "flag overdue follow-ups",
    );
  const chart =
    /^(.+?) (?:in|as|using|with) (?:a |an |the )?(line|bar|donut|doughnut|pie) (?:chart|graph)$/i.exec(
      normal,
    );
  if (chart)
    return (
      "show a " +
      chart[2] +
      " chart of " +
      chart[1].replace(/^(?:show(?: me)?|chart|graph|plot|visuali[sz]e|display) (?:the )?/i, "")
    );
  if (/^(?:line|bar|donut|doughnut|pie) (?:chart|graph) (?:of|for) /i.test(normal)) return "show a " + normal;
  const reverse =
    /^(?:rank|compare|chart|sort) (?:the )?(reps?|owners?|regions?|sources?|stages?|salespeople|sales reps?|territories|team members?) by (.+)$/i.exec(
      normal,
    );
  if (reverse)
    return (
      "chart " +
      reverse[2] +
      " by " +
      reverse[1].replace(/salespeople/i, "owner").replace(/territories/i, "region")
    );
  return normal;
}

// Only split a conjunction at a second imperative. Dropdown options,
// e.g. "Risk with Low, Medium and High", are a single definition.
export function salesSteps(input: string) {
  const compound =
    /^(?:calculate|track|add|set) ([\d.]+%) commission (?:and |then )+(?:graph|plot|chart) (?:it|that|this) (by|per) (.+)$/i.exec(
      input,
    );
  if (compound)
    return (
      "Calculate " + compound[1] + " commission then Chart commission " + compound[2] + " " + compound[3]
    );
  const dual = /^(?:add|create|insert) (?:two )?stages (?:for |called |named )?([^,]+?) and (.+)$/i.exec(
    input,
  );
  if (dual) return "Add a stage called " + dual[1] + " then Add a stage called " + dual[2];
  if (/["“”]|\b(?:rename|name|title|call)\b/i.test(input)) return input;
  input = input
    .replace(
      /^((?:show|open|group|switch|use|give me) .+?) in (dark|light) mode$/i,
      "$1 then Switch to $2 mode",
    )
    .replace(
      /^((?:show|list|filter)(?: me)? (?:(?:open|won|lost|my|all) )+deals),? sorted by /i,
      "$1 then Sort by ",
    );
  const parts = input
    .split(
      /\s*(?:[,;]?\s*\b(?:and )?then\b|;|\r?\n|,? +and +(?=(?:show|add|chart|graph|calculate|set|sort|hide|switch|turn|move|flag|track|plot|use|group|pin|filter|make|change|put)\b))\s*/i,
    )
    .filter(Boolean);
  if (parts.length < 2) return input;
  // A scope qualifies the chosen layout, even if the person puts it last.
  if (
    parts.length === 2 &&
    /^(?:group|split|chart|plot|turn|switch) /i.test(parts[0]) &&
    /^(?:show|filter)(?: me| to)? (?:only )?(?:(?:my|all|open|won|lost) )+(?:deals|opportunities)$/i.test(
      parts[1],
    )
  )
    parts.reverse();
  return parts.join(" then ");
}
