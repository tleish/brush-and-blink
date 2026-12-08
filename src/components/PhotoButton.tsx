import { useRef, type ReactNode } from "react";

type Props = { children: ReactNode; ariaLabel: string; camera?: boolean; disabled?: boolean; onFile: (file: File) => void };

export function PhotoButton({ children, ariaLabel, camera, disabled, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="icon" aria-label={ariaLabel} disabled={disabled} onClick={() => input.current!.click()}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture={camera ? "environment" : undefined}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}
