import { Camera, ClipboardPaste, Image } from "lucide-react";
import { useEffect, useState } from "react";
import { canReadClipboard, clipboardHasImage, readClipboardImage } from "../photo/clipboardImage";
import { PhotoButton } from "./PhotoButton";

type Props = { onFile: (file: File) => void; onClose: () => void };

export function AddMenu({ onFile, onClose }: Props) {
  const [pasteBlocked, setPasteBlocked] = useState(() => !canReadClipboard());
  const [note, setNote] = useState("");

  useEffect(() => {
    if (pasteBlocked) return;
    let current = true;
    clipboardHasImage().then((hasImage) => current && hasImage === false && setPasteBlocked(true));
    return () => {
      current = false;
    };
  }, []);

  const paste = async () => {
    try {
      const file = await readClipboardImage();
      if (file) return onFile(file);
      setNote("No image on the clipboard");
    } catch {
      setNote("The app cannot read the clipboard.");
    }
    setPasteBlocked(true);
  };

  return (
    <div className="menu-backdrop" onClick={onClose}>
      <div className="add-menu" role="dialog" aria-label="Add photo" onClick={(event) => event.stopPropagation()}>
        <PhotoButton ariaLabel="Photo library" className="menu-item" onFile={onFile}>
          <Image /> Photo library
        </PhotoButton>
        <PhotoButton ariaLabel="Camera" className="menu-item" camera onFile={onFile}>
          <Camera /> Camera
        </PhotoButton>
        <button className="menu-item" disabled={pasteBlocked} onClick={paste}>
          <ClipboardPaste /> Paste
        </button>
        {note && <p className="menu-note">{note}</p>}
        <button className="menu-item cancel" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
