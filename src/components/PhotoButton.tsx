import { useRef } from "react";

type Props = { label: string; ariaLabel: string; camera?: boolean; disabled?: boolean; onFile: (file: File) => void };

export function PhotoButton({ label, ariaLabel, camera, disabled, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button aria-label={ariaLabel} disabled={disabled} onClick={() => input.current!.click()}>
        {label}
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
