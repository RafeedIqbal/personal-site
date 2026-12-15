import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

// A native modal supplies focus containment, background inertness and Escape dismissal.
export default function Dialog({
  name,
  className = "",
  onClose,
  children,
  onArrow,
}: {
  name: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
  onArrow?: (step: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector<HTMLElement>("[data-initial-focus]")?.focus({ preventScroll: true });
    return () => element.close();
  }, []);
  return (
    <dialog
      className={"fluid-dialog " + className}
      ref={dialog}
      aria-label={name}
      onCancel={(event) => {
        // React bubbles cancel from a nested image viewer to its report.
        // Only the top dialog should consume this Escape.
        event.stopPropagation();
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
      onKeyDown={(event) => {
        if (
          onArrow &&
          !event.metaKey &&
          !event.altKey &&
          !event.ctrlKey &&
          ["ArrowRight", "ArrowLeft"].includes(event.key)
        ) {
          const el = event.target as HTMLElement;
          if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX))
            return;
          event.preventDefault();
          onArrow(event.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div className="fd-dialog-inner">
        <button type="button" className="fd-close" aria-label="Close" onClick={onClose}>
          <X size={19} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
