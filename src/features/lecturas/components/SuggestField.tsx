"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "../lecturas.module.scss";

export interface SuggestOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface Props {
  label: string;
  value: string;
  options: SuggestOption[];
  onChange: (value: string) => void;
  onQuery?: (text: string) => void;
  placeholder?: string;
  emptyLabel?: string;
}

export default function SuggestField({
  label,
  value,
  options,
  onChange,
  onQuery,
  placeholder,
  emptyLabel,
}: Props) {
  const selected = options.find((option) => option.value === value);
  const [text, setText] = useState(selected?.label ?? value);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) setText(selected?.label ?? (value ? value : ""));
  }, [open, selected?.label, value]);

  const matches = useMemo(() => {
    const query = text.trim().toLowerCase();
    if (!query || query === (selected?.label ?? "").toLowerCase()) return options;
    return options.filter(
      (option) => option.label.toLowerCase().includes(query) || option.value.toLowerCase().includes(query),
    );
  }, [options, selected?.label, text]);

  return (
    <label className={styles.field}>
      {label}
      <input
        className={value ? styles.inputFilled : undefined}
        value={text}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          setOpen(true);
          onQuery?.(next);
          if (!next.trim()) onChange("");
        }}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 150);
        }}
      />
      {open ? (
        <ul className={styles.suggestList}>
          {emptyLabel ? (
            <li>
              <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => { onChange(""); setText(""); setOpen(false); }}>
                {emptyLabel}
              </button>
            </li>
          ) : null}
          {matches.length === 0 ? <li className={styles.suggestEmpty}>Sin coincidencias</li> : null}
          {matches.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                disabled={option.disabled}
                className={option.disabled ? styles.suggestDisabled : undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  if (option.disabled) return;
                  onChange(option.value);
                  setText(option.label);
                  setOpen(false);
                }}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </label>
  );
}
