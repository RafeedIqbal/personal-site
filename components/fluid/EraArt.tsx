import { useState } from "react";
import { Image as PictureIcon, Maximize2 } from "lucide-react";
import type { ImageId } from "@/lib/fluid/images";
import { images } from "@/lib/fluid/images";
import { Picture } from "./Collections";
import Dialog from "./Dialog";

export default function EraArt({ image, jewel }: { image: ImageId; jewel: boolean }) {
  const [open, show] = useState(false);
  const label = "View artwork";
  return (
    <>
      <button
        type="button"
        className={jewel ? "fd-jewel" : "fd-viewer"}
        data-record={image === "disc"}
        onClick={() => show(true)}
        aria-label={label + " · " + images[image].alt}
        aria-haspopup="dialog"
      >
        {!jewel && (
          <span className="fd-screen-bar" aria-hidden>
            <PictureIcon size={15} /> {label} <i />
            <Maximize2 size={14} />
          </span>
        )}
        <Picture priority image={image} />
        {jewel && (
          <>
            <i className="fd-halo" />
            <i className="fd-chrome-star" />
            <i className="fd-chrome-star" />
            <i className="fd-chrome-star" />
          </>
        )}
      </button>
      {open && (
        <Dialog name={label} className="fd-era-preview" onClose={() => show(false)}>
          <Picture image={image} />
          <p>{images[image].alt}</p>
        </Dialog>
      )}
    </>
  );
}
