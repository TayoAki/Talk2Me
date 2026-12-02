import React, { useEffect, useRef, useState } from "react";
import { Button } from "../../ui/Button";

export interface ActionItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/**
 * A button that opens a short menu of actions, each group apart: the note's
 * less frequent actions (Delete last), or the recorder's imports. Drawn like
 * the app's dropdown menus.
 */
export const ActionMenu: React.FC<{
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  groups: ActionItem[][];
  variant?: "secondary" | "ghost";
}> = ({ label, icon: Icon, groups, variant = "secondary" }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative flex"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        ref.current?.querySelector("button")?.focus();
      }}
    >
      <Button
        size="sm"
        variant={variant}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex items-center gap-1.5">
          <Icon className="w-3.5 h-3.5" />
          {label}
        </span>
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-1 min-w-[200px] rounded-lg border border-line bg-background p-1 shadow-lg"
        >
          {groups
            .filter((group) => group.length > 0)
            .map((group, i) => (
              <div
                key={i}
                className={i > 0 ? "mt-1 border-t border-line pt-1" : ""}
              >
                {group.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      item.onSelect();
                    }}
                    className={`flex w-full items-center rounded-md px-2 py-1.5 text-sm text-start transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      item.danger
                        ? "text-error hover:bg-error-wash"
                        : "hover:bg-wash"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
