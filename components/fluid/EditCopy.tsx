import { useState, type FormEvent } from "react";
import { FluidError, type Design, type Edit, type Item, type Part } from "@/lib/fluid/design";
import { editSection } from "@/lib/fluid/sections";
import { labelFor } from "@/lib/fluid/suggestions";
import Dialog from "./Dialog";

type Target = "title" | "text" | number;
type Props = { design: Design; part: Part; target: Target; close: () => void; apply: (edit: Edit) => void };

export default function EditCopy({ design, part, target, close, apply }: Props) {
  const [message, setMessage] = useState("");
  const body = !["navbar", "sidebar", "ticker", "divider"].includes(part.kind);
  const linked = !["navbar", "sidebar", "hero", "footer", "ticker", "links", "button"].includes(part.kind);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => data.get(key)?.toString().trim();
    const items = part.items.map((original, i) => {
      const row: Item = { ...original, title: value("title" + i) ?? original.title };
      for (const key of ["text", "meta", "tag"] as const) {
        const next = value(key + i);
        if (next === undefined) continue;
        if (next) row[key] = next;
        else delete row[key];
      }
      return row;
    });
    const patch = {
      title: value("title") ?? part.title,
      text: value("text") ?? part.text,
      label: value("label") ?? part.label,
      items,
    };
    try {
      const result = editSection(design, part.id, { patch });
      apply(result);
    } catch (e) {
      setMessage(e instanceof FluidError ? e.message : "Check the text in this section.");
    }
  }
  return (
    <Dialog className="fluid-modal fluid-copy-editor" name="Edit section text" onClose={close}>
      <h2>Edit {labelFor(part.kind)}</h2>
      <form onSubmit={save} autoComplete="off" onInput={() => setMessage("")}>
        <label>
          {part.kind === "quote" ? "Attribution" : part.kind === "button" ? "Button text" : "Title"}
          <input
            data-initial-focus={target === "title" || (!body && target === "text") ? true : undefined}
            name="title"
            defaultValue={part.title}
            maxLength={90}
            required
          />
        </label>
        {body && (
          <label>
            {part.kind === "quote" ? "Quotation" : "Text"}
            <textarea
              data-initial-focus={target === "text" ? true : undefined}
              name="text"
              rows={part.kind === "article" ? 9 : 4}
              maxLength={2400}
              defaultValue={part.text}
            />
          </label>
        )}
        {linked && (
          <label>
            Navigation label
            <input
              name="label"
              placeholder="Use the section title"
              defaultValue={part.label}
              maxLength={45}
            />
          </label>
        )}
        {part.items.map((item, index) => (
          <details key={index} open={index === target}>
            <summary>
              {index + 1} · {item.title}
            </summary>
            <label>
              Item title
              <input
                name={"title" + index}
                data-initial-focus={index === target ? true : undefined}
                defaultValue={item.title}
                maxLength={160}
                required
              />
            </label>
            {item.text !== undefined && (
              <label>
                Item text
                <textarea defaultValue={item.text} name={"text" + index} maxLength={900} rows={3} />
              </label>
            )}
            {item.meta !== undefined && (
              <label>
                Value
                <input defaultValue={item.meta} name={"meta" + index} maxLength={65} />
              </label>
            )}
            {item.tag !== undefined && (
              <label>
                Tag
                <input defaultValue={item.tag} name={"tag" + index} maxLength={45} />
              </label>
            )}
          </details>
        ))}
        <div className="fluid-copy-actions">
          {message && <p role="alert">{message}</p>}
          <div className="fluid-row">
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="fluid-action">
              Apply changes
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
