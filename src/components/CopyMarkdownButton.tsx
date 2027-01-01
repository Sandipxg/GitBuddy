import { AlertCircle, Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface CopyMarkdownButtonProps {
  getMarkdown: () => string;
  label?: string;
}

export default function CopyMarkdownButton({
  getMarkdown,
  label = "Copy as Markdown",
}: CopyMarkdownButtonProps) {
  const [state, setState] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  const timerRef = useRef<number | null>(null);
  const operationRef = useRef({ id: 0 });

  useEffect(() => {
    const operationTracker = operationRef.current;
    return () => {
      operationTracker.id++;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    const operation = ++operationRef.current.id;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setState("copying");
    let result: "copied" | "failed";

    try {
      await navigator.clipboard.writeText(getMarkdown());
      result = "copied";
    } catch {
      result = "failed";
    }

    if (operation !== operationRef.current.id) return;

    setState(result);
    timerRef.current = window.setTimeout(() => {
      setState("idle");
      timerRef.current = null;
    }, 2000);
  };

  return (
    <button
      type="button"
      className="pdf-export-btn"
      onClick={handleCopy}
      disabled={state === "copying"}
    >
      {state === "copied" ? (
        <Check size={16} aria-hidden="true" />
      ) : state === "failed" ? (
        <AlertCircle size={16} aria-hidden="true" />
      ) : (
        <Copy size={16} aria-hidden="true" />
      )}
      <span aria-live="polite">
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Copy failed"
            : state === "copying"
              ? "Copying..."
              : label}
      </span>
    </button>
  );
}
