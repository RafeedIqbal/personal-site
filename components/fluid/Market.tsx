// A tiny two-ink illustration for the sample project. It uses the same
// palette as the running workspace, including custom colors and dark mode.
export function Market() {
  const ink = "var(--ink)",
    accent = "var(--strong)",
    paper = "var(--paper)";
  return (
    <svg viewBox="0 0 252 78" className="fw-market" aria-hidden="true" focusable="false">
      <path d="M2 74h247" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      <path d="M37 15v59m182-65v65M37 20q83 37 182-6" fill="none" stroke={ink} strokeWidth="1.8" />
      <path
        d="M12 71V57a6 6 0 0 1 12 0V39a5 5 0 0 1 10 0v32m186 0V60a6 6 0 0 1 12 0V49a5 5 0 0 1 10 0v22"
        fill={accent}
        opacity=".3"
      />
      {[43, 60, 78, 96, 114, 132, 150, 168, 186, 204].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={24 + 13 * Math.sin(i * 0.335) - i * 0.59}
          r={3}
          fill={i % 2 ? accent : ink}
        />
      ))}
      <path fill={accent} d="M138 4a14 14 0 1 0 19 18 16 16 0 0 1-19-18Z" />
      <path
        fill={ink}
        d="m76 5 1.7 5.8L84 13l-6.3 1.8L76 21l-1.8-6.2L68 13l6.2-2.2Zm98 1 1 4 5 1-5 1-1 5-1-5-4-1 4-1Zm-64 9 1 3 4 1-4 1-1 4-1-4-3-1 3-1Z"
      />
      {[26, 152].map((x, i) => (
        <g key={x} transform={"translate(" + x + " " + (i ? 0 : 3) + ")"}>
          <path fill={paper} stroke={ink} strokeWidth="2" d="M8 49h52v21H8z" />
          <path fill={i ? ink : accent} d="M7 62h54v9H7z" />
          <path d="M16 61q4-12 8 0m10 0v-5h6v5m3 0v-7h6v7" fill="none" stroke={accent} strokeWidth="2" />
          {Array.from({ length: 7 }, (_, j) => (
            <path
              key={j}
              fill={j % 2 ? paper : i ? ink : accent}
              stroke={i ? ink : accent}
              strokeWidth="1.4"
              transform={"translate(" + j * 10 + " 0)"}
              d={"M0 48l" + (6 - 2 * j) + "-14h8L10 48a5 5 0 0 1-10 0"}
            />
          ))}
        </g>
      ))}
      <g fill={ink}>
        <circle cx="108" cy="46" r="5" />
        <circle cx="138" cy="51" r="4" />
        <path d="M101 74V61q0-9 7-9 5 0 12 8h7v4h-10l-4-3v13zm31 0 2-15q2-5 7-2l5 17Z" />
      </g>
      <path d="M118 74v-8h13v8" fill={accent} />
      <path d="M122 66v-7h6v7" fill={accent} />
    </svg>
  );
}
