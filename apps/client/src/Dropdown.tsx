import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { createPortal } from "react-dom";

export type DropdownOption = {
  value: string;
  label: string;
};

type Props = {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
};

export default function Dropdown({ value, options, onChange, ariaLabel, className = "", disabled = false }: Props) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, options.findIndex((option) => option.value === value)));
  const [position, setPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedOption = options.find((option) => option.value === value);

  function updateMenuPosition() {
    const trigger = triggerRef.current;
    if (!trigger || !options.length) return;
    const rect = trigger.getBoundingClientRect();
    const desiredWidth = Math.max(rect.width, 150);
    const width = Math.min(desiredWidth, Math.max(0, window.innerWidth - 16));
    const desiredHeight = Math.min(options.length * 36 + 10, 280);
    const below = window.innerHeight - rect.bottom - 8;
    const above = rect.top - 8;
    const openAbove = below < desiredHeight && above > below;
    const availableHeight = Math.min(desiredHeight, Math.max(0, openAbove ? above : below));
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setPosition({
      top: openAbove ? Math.max(8, rect.top - availableHeight - 6) : rect.bottom + 6,
      left,
      width,
      maxHeight: availableHeight,
    });
  }

  useEffect(() => {
    if (open) optionRefs.current[activeIndex]?.focus();
  }, [activeIndex, open]);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false);
    }
    updateMenuPosition();
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("scroll", updateMenuPosition, true);
    window.addEventListener("resize", updateMenuPosition);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("scroll", updateMenuPosition, true);
      window.removeEventListener("resize", updateMenuPosition);
    };
  }, [open, options.length]);

  function showOptions(index = options.findIndex((option) => option.value === value)) {
    if (!options.length) return;
    setActiveIndex(Math.max(0, index));
    updateMenuPosition();
    setOpen(true);
  }

  function moveActiveOption(event: KeyboardEvent<HTMLButtonElement>, direction: -1 | 1) {
    event.preventDefault();
    const nextIndex = (activeIndex + direction + options.length) % options.length;
    setActiveIndex(nextIndex);
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      showOptions();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) {
        const option = options[activeIndex];
        if (option) onChange(option.value);
        setOpen(false);
      } else {
        showOptions();
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  function onOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowDown") moveActiveOption(event, 1);
    else if (event.key === "ArrowUp") moveActiveOption(event, -1);
    else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onChange(options[index].value);
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <div ref={rootRef} className={`dropdown-select ${className} ${open ? "is-open" : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className="dropdown-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => open ? setOpen(false) : showOptions()}
        onKeyDown={onTriggerKeyDown}
      >
        <span>{selectedOption?.label ?? value}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && position && createPortal(
        <div
          ref={menuRef}
          className="dropdown-options"
          data-theme={rootRef.current?.closest<HTMLElement>("[data-theme]")?.dataset.theme || "dark"}
          role="listbox"
          aria-label={ariaLabel}
          style={{ top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight }}
        >
          {options.map((option, index) => (
            <button
              ref={(element) => { optionRefs.current[index] = element; }}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={`dropdown-option ${index === activeIndex ? "active" : ""}`}
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              onKeyDown={(event) => onOptionKeyDown(event, index)}
              onMouseEnter={() => setActiveIndex(index)}
            >
              {option.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
