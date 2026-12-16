import { UserPlus, Trash2 } from "lucide-react";
import { owners } from "@/lib/fluid/sales/data";
import { useCrm } from "./controller";
import { Avatar } from "./Parts";

export function SalesTeam() {
  const { team, changeTeam, deals, draft, warn, close } = useCrm();
  return (
    <>
      <p>
        Use sample names. These people appear in owner filters, assignments and reports for this session. No
        invitations are sent.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            changeTeam(String(new FormData(e.currentTarget).get("name")));
            e.currentTarget.reset();
            e.currentTarget.querySelector("input")?.focus();
          } catch (error) {
            warn(error instanceof Error ? error.message : "Choose another name.");
          }
        }}
      >
        <label>
          New sales rep
          <input
            data-initial-focus
            name="name"
            placeholder="Sam Brown"
            required
            maxLength={40}
            autoComplete="off"
          />
        </label>
        <div className="rs-inline">
          <button type="submit" className="rs-primary">
            <UserPlus size={16} />
            Add to team
          </button>
          <button type="button" className="rs-btn" onClick={close}>
            Done
          </button>
        </div>
      </form>
      <div className="rs-team-list" aria-live="polite">
        {team.map((name) => {
          const count = deals.filter((d) => d.owner === name).length;
          return (
            <div className="rs-inline" key={name}>
              <Avatar name={name} full />
              <span className="rs-count">
                {count} {count === 1 ? "deal" : "deals"}
              </span>
              {!owners.includes(name) && (
                <button
                  type="button"
                  aria-label={"Remove " + name + " from team"}
                  title="Remove from team"
                  disabled={!!count || draft?.value.owner === name}
                  className="rs-icon"
                  onClick={() => changeTeam(name, true)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {team.length > owners.length && <p>Reassign deals and drafts before removing a person you added.</p>}
    </>
  );
}
