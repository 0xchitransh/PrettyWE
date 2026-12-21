"use client";

import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Slide-in panel built on the native <dialog>, which gives us focus trapping,
 * Escape to close, an inert background and focus return for free.
 */
export function Sheet({
  open,
  onClose,
  side = "right",
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right" | "top";
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.documentElement.dataset.sheetOpen = "true";
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Close when the surrounding route is hidden by Activity.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      dialog?.close();
      delete document.documentElement.dataset.sheetOpen;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className={clsx("sheet", `sheet-${side}`, className)}
      onClose={() => {
        delete document.documentElement.dataset.sheetOpen;
        onClose();
      }}
      onClick={(e) => {
        // Clicking the backdrop (the dialog element itself) closes the sheet.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id={titleId} className="font-serif text-2xl text-berry">
              {title}
            </h2>
            {description && (
              <p id={descId} className="text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-blush-soft"
            aria-label="Close"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="border-t border-line bg-pearl px-5 py-4">{footer}</div>}
      </div>
    </dialog>
  );
}
