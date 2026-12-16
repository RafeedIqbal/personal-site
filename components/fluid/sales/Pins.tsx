import { Bookmark, BookmarkPlus, Trash2 } from "lucide-react";
import { views } from "@/lib/fluid/sales/options";
import { useCrm } from "./controller";

export function PinBar() {
  const { pins, recall, dialog, warn } = useCrm();
  if (!pins.length) return null;
  return (
    <div className="rs-pins" role="group" aria-label="Pinned views">
      {pins.slice(0, 3).map((pin) => (
        <button
          className="rs-btn"
          type="button"
          key={pin.name}
          onClick={() => {
            try {
              recall(pin.name);
            } catch (e) {
              dialog("pins");
              warn(e instanceof Error ? e.message : "Unable to open this view.");
            }
          }}
        >
          <Bookmark size={14} aria-hidden />
          {pin.name}
        </button>
      ))}
      <button className="rs-link" type="button" onClick={() => dialog("pins")}>
        Manage views
      </button>
    </div>
  );
}

export function PinnedViews() {
  const { pins, pin, recall, unpin, close, warn, mode } = useCrm();
  const act = (action: () => void) => {
    try {
      action();
      close();
    } catch (e) {
      warn(e instanceof Error ? e.message : "This view isn’t available.");
    }
  };
  return (
    <>
      <p>
        Pin your current layout, chart, sort order and filters. Each view uses your latest deals and
        calculations. Pins stay in this tab until you reload and are excluded from shared links.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name"));
          act(() => pin(name));
        }}
      >
        <label>
          View name
          <input
            data-initial-focus
            name="name"
            required
            maxLength={48}
            autoComplete="off"
            placeholder={"My " + views[mode].toLowerCase()}
          />
        </label>
        <div className="rs-inline">
          <button className="rs-primary" type="submit">
            <BookmarkPlus size={16} /> Pin current view
          </button>
          <button type="button" className="rs-btn" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
      {pins.length > 0 && (
        <section className="rs-pin-list">
          <h3>In this session</h3>
          {pins.map((p) => (
            <div key={p.name} className="rs-inline">
              <button className="rs-link" type="button" onClick={() => act(() => recall(p.name))}>
                <Bookmark size={14} aria-hidden />
                {p.name}
              </button>
              <span className="rs-count">{views[p.mode]}</span>
              <button
                className="rs-icon"
                type="button"
                aria-label={"Unpin " + p.name}
                title="Unpin view"
                onClick={() => unpin(p.name)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
