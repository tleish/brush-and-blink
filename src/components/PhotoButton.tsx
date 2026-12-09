import { useRef, type ReactNode } from "react";

type Props = { children: ReactNode; ariaLabel: string; camera?: boolean; disabled?: boolean; className?: string; onFile: (file: File) => void };

export function PhotoButton({ children, ariaLabel, camera, disabled, className = "icon", onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={className} aria-label={ariaLabel} disabled={disabled} onClick={() => input.current!.click()}>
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
