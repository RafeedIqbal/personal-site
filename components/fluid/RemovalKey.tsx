import { useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { linkURL, type SharedLink } from "./history";

type Credential = Pick<SharedLink, "id" | "token">;
const pattern = /^fluid1\.([a-f0-9]{32})\.([a-f0-9]{64})$/;

export function RemovalKey({ link }: { link: Credential }) {
  const [show, setShow] = useState(false);
  const [label, setLabel] = useState("Copy delete key");
  const field = useRef<HTMLInputElement>(null);
  const secret = "fluid1." + link.id + "." + link.token;
  return (
    <details className="fluid-secret">
      <summary>
        <KeyRound aria-hidden size={14} /> Back up delete key
      </summary>
      <small>
        Keep this private. Anyone with the key can delete this snapshot from History on another device.
      </small>
      <div className="fluid-row">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(secret);
              setLabel("Key copied");
            } catch {
              setShow(true);
              setLabel("Copy manually");
              requestAnimationFrame(() => field.current?.select());
            }
          }}
          aria-live="polite"
        >
          {label}
        </button>
        <button type="button" onClick={() => setShow(!show)}>
          {show ? "Hide key" : "Reveal key"}
        </button>
      </div>
      {show && (
        <input
          aria-label="Private delete key"
          readOnly
          ref={field}
          value={secret}
          onClick={(e) => e.currentTarget.select()}
        />
      )}
    </details>
  );
}

export function RestoreKey({ confirm }: { confirm: (link: Credential) => void }) {
  const [text, setText] = useState("");
  const key = pattern.exec(text.trim());
  return (
    <details className="fluid-secret">
      <summary>
        <KeyRound aria-hidden size={14} /> Use a delete key
      </summary>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (key) confirm({ id: key[1], token: key[2] });
        }}
      >
        <label htmlFor="fluid-secret">Delete a snapshot created on another browser</label>
        <input
          id="fluid-secret"
          type="password"
          placeholder="Paste your private delete key"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={130}
        />
        {key ? (
          <p className="fluid-url">{linkURL(key[1])}</p>
        ) : (
          text && <small role="alert">Paste the complete key, starting with fluid1.</small>
        )}
        <button type="submit" className="fluid-action" disabled={!key}>
          Review deletion
        </button>
      </form>
    </details>
  );
}
