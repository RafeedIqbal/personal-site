// Keep the words inside quotes opaque. In particular, “Red, white and blue”
// is a literal title, not a sequence of palette or layout instructions.
const quotes =
  /"[^"\n]+"|“[^”\n]+”|‘(?:[^’\n]|’(?=\p{L}))+’|(?<![\p{L}\p{N}])'(?:[^'\n]|'(?=\p{L}))+'(?![\p{L}\p{N}])/gu;

export function quotedCommand(input: string) {
  if (/[⟦⟧]/u.test(input)) return;
  const literals: string[] = [];
  const command = input.replace(
    quotes,
    (value) => "⟦" + (literals.push(value.slice(1, -1).trim()) - 1) + "⟧",
  );
  if (literals.some((s) => !s)) return;
  return { command, literals };
}

const hero = /\b(?:hero|headline|h1|(?:big|main|top|primary) (?:heading|title))\b/i;

// Resolve a single, explicitly quoted main heading. If two values are
// given, the caller must also verify the current title verbatim.
export function literalHeadline(input: string) {
  if (!/["“‘']/.test(input) || !hero.test(input)) return;
  const parsed = quotedCommand(input);
  if (!parsed || !parsed.literals.length || parsed.literals.length > 2) return;
  const { command, literals } = parsed;
  if (
    !hero.test(command) ||
    command.includes("#") ||
    (!/\b(?:heading|title|headline|h1|says?|reads?)\b/i.test(command) &&
      !/\b(?:replace|change|swap)\b.+\b(?:on|in|for) (?:the )?hero\b/i.test(command))
  )
    return;
  const [first, second] = literals;
  const text = command
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(
      /^(?:(?:hey|hi|hello|looks good|great|ok(?:ay)?|one (?:small |quick )?(?:tweak|change|edit))[,!:. ]+)+/,
      "",
    )
    .replace(
      /^(?:we(?:'re| are)|i(?:'m| am)) [\p{L} '-]{1,55}, so (?=please (?:rename|update|change|set) )/u,
      (intro) =>
        /\b(?:and|to|add|remove|change|make|use|need|want|keep|put|set)\b/.test(intro) ? intro : "",
    )
    .replace(/^(?:(?:please|just|can|could|will|would|you|we) )+/, "")
    .replace(/^(?:i'd like|i (?:want|would like)) (?:you )?to /, "")
    .replace(/[,?!. ]+(?:thank you|thanks|please|instead)[.!? ]*$/, "")
    .replace(/[.?!]+$/, "")
    .replace(/,? (?:typed |written )?(?:exactly |just )?(?:as (?:shown|written)|like that|verbatim)$/, "")
    .replace(
      /(?:\b(?:the |my |our )?(?:main |new |big |primary |top )?(?:hero(?: section)?(?: (?:headline|title|heading|h1))?|headline|h1|title|heading))\b/g,
      "#",
    )
    .replace(/# (?:in|of|on|for) #|# (?:at|on) the top(?: of the page)?/g, "#")
    .replace(/\s*(?:—|–| - |[.:,])\s*/g, " ")
    .replace(/ +/g, " ")
    .trim();
  // A leading or trailing clause we did not consume could be a second
  // change. In that case send the whole prompt to the planner.
  if (second) {
    if (
      /^(?:replace|change|swap) ⟦0⟧ (?:with|to|for) ⟦1⟧ (?:on|in|for) #$/.test(text) ||
      /^(?:change|update|replace|rename|switch|set) # (?:from )?⟦0⟧ (?:to|with) ⟦1⟧$/.test(text) ||
      /^# (?:currently |now )?(?:says|reads|is) ⟦0⟧ (?:i'd like |i want |please )?(?:change |make |set |update )?it (?:to )?(?:(?:say|read|be) )?⟦1⟧$/.test(
        text,
      ) ||
      /^(?:the )?⟦0⟧ # (?:make|change|set|rename|update) (?:it |that )?(?:to )?⟦1⟧$/.test(text)
    )
      return { value: second, previous: first };
    if (!/ (?:instead of|rather than) ⟦1⟧$/.test(text)) return;
  }
  const clause = text.replace(/ (?:instead of|rather than) ⟦1⟧$/, "");
  if (
    /^(?:(?:change|update|set|replace|rewrite|switch|rename|make) )?# (?:(?:so (?:it|that it) |should |to )?(?:says?|reads?|be|to|with) )?⟦0⟧$/.test(
      clause,
    )
  )
    return { value: first, previous: second };
}
