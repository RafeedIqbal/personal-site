/* Lifetime totals include reservations and legacy attempts without a sample.
   Only reported usage contributes to the estimated cost. */
SELECT a.provider, s.model, a.task, a.cycle AS grant_start,
  count(*) AS calls, coalesce(sum(a.ok),0) AS successful_calls,
  count(*) - count(a.ok) AS open_holds,
  count(*) - count(s.nano_usd) AS unknown_cost,
  count(*) - count(s.output_tokens) AS unknown_output,
  sum(s.input_tokens) AS input_tokens, sum(s.output_tokens) AS output_tokens,
  sum(s.read_tokens) AS cached_input, sum(s.write_tokens+s.long_write_tokens) AS cache_writes,
  round(sum(s.nano_usd)/1000000000.0,9) AS known_estimated_usd,
  round(avg(a.ms)) AS mean_ms
FROM attempts a LEFT JOIN usage_samples s ON s.attempt = a.id
GROUP BY a.provider, s.model, a.task, a.cycle ORDER BY a.cycle DESC, a.provider, a.task;
