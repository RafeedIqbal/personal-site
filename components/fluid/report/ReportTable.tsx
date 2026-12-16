import type { CSSProperties, ReactNode } from "react";

type Row<Labels extends readonly string[]> = {
  id: string;
  heading: ReactNode;
  current?: boolean;
  values: { [K in keyof Labels]: ReactNode };
};

// Keep the header association when container queries restack the table on a
// phone. Only the repeated visual labels are hidden from assistive technology.
export function ReportTable<const Labels extends readonly string[]>({
  title,
  subject,
  columns,
  rows,
  total,
}: {
  title: string;
  subject: string;
  columns: Labels;
  rows: Row<NoInfer<Labels>>[];
  total?: Row<NoInfer<Labels>>;
}) {
  const width = columns.length > 5 ? Math.ceil(columns.length / 2) : columns.length;
  const render = ({ id, heading, current, values }: Row<Labels>) => (
    <tr role="row" key={id} data-current={current}>
      <th scope="row" role="rowheader">
        {heading}
      </th>
      {columns.map((label, i) => (
        <td role="cell" key={label}>
          <span className="fr-column" aria-hidden="true">
            {label}
          </span>
          <span className="fr-value">{values[i]}</span>
        </td>
      ))}
    </tr>
  );
  return (
    <div className="fr-scroll" role="region" aria-label={title}>
      <table role="table" aria-label={title} style={{ "--fr-columns": width } as CSSProperties}>
        <thead role="rowgroup">
          <tr role="row">
            {[subject, ...columns].map((label) => (
              <th role="columnheader" key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">{rows.map(render)}</tbody>
        {total && <tfoot role="rowgroup">{render(total)}</tfoot>}
      </table>
    </div>
  );
}
