import { dollars, totals, type Receipt } from "@/lib/fluid/usage";

const number = (amount: number) => amount.toLocaleString("en-US");
export default function Usage({
  entries,
  expanded = false,
}: {
  entries?: (Receipt | null)[];
  expanded?: boolean;
}) {
  if (!entries?.length) return null;
  const sum = totals(entries);
  const cost = sum.missing && !sum.nanoUSD ? "Unavailable" : dollars(sum.nanoUSD);
  return (
    <details className="fluid-usage" open={expanded}>
      <summary>
        AI usage{" "}
        <span>
          {cost}
          {sum.missing && sum.nanoUSD > 0 ? " reported" : ""}
        </span>
      </summary>
      <dl>
        <div>
          <dt>Input tokens</dt>
          <dd>{sum.missing && !sum.input ? "—" : number(sum.input)}</dd>
        </div>
        <div>
          <dt>Output tokens</dt>
          <dd>{(sum.missing || sum.missingOutput) && !sum.output ? "—" : number(sum.output)}</dd>
        </div>
        <div>
          <dt>Model calls</dt>
          <dd>{sum.missing && !sum.calls ? "—" : sum.calls}</dd>
        </div>
      </dl>
      <small>
        Estimated USD includes reported retries and failed calls saved with the next edit. Stopped or
        disconnected calls may appear only in the server report.{" "}
        {sum.direct > 0 && `${sum.direct} direct ${sum.direct === 1 ? "edit" : "edits"} used no AI. `}
        {sum.missing && "Some prompts have no usage data. Totals only include reported counts. "}
        {sum.missingOutput && "Some free output counts were not reported."}
      </small>
      {entries.map((receipt, i) => (
        <div key={i} className="fluid-usage-row">
          <b>#{i + 1}</b>
          <div>
            {!receipt ? (
              "No usage data"
            ) : receipt.calls.length === 0 ? (
              <span>
                {receipt.route === "direct" ? "Direct edit" : "Local example"} <b>$0</b>
              </span>
            ) : (
              receipt.calls.map((call, j) => (
                <div key={j}>
                  <span>
                    {call.model}
                    {call.ok ? "" : " · failed"}{" "}
                    <b>{call.nanoUSD === null ? "Unavailable" : dollars(call.nanoUSD)}</b>
                  </span>
                  <small>
                    {call.tokens
                      ? `${number(call.tokens.input)} in · ${call.tokens.output === null ? "unreported" : number(call.tokens.output)} out${call.tokens.cached ? " · " + number(call.tokens.cached) + " cached" : ""}${(call.tokens.write ?? 0) + (call.tokens.longWrite ?? 0) ? " · " + number((call.tokens.write ?? 0) + (call.tokens.longWrite ?? 0)) + " written" : ""}`
                      : "Tokens unavailable"}{" "}
                    · {(call.ms / 1000).toFixed(2)} s
                  </small>
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </details>
  );
}
