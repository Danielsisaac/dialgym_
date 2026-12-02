"use client";

import { KeyboardEvent, useId, useMemo, useRef, useState } from "react";

type Props = {
  id: string;
  label: string;
  value: string;
  suggestions: string[];
  maxLength: number;
  placeholder: string;
  onChange: (value: string) => void;
};

export default function SuggestionCombobox({ id, label, value, suggestions, maxLength, placeholder, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const visibleSuggestions = useMemo(() => {
    const query = value.trim().toLocaleLowerCase();
    return suggestions.filter(option => !query || option.toLocaleLowerCase().includes(query));
  }, [suggestions, value]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(index => Math.min(index + 1, Math.max(visibleSuggestions.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(index => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open && visibleSuggestions.length) {
      event.preventDefault();
      onChange(visibleSuggestions[activeIndex] ?? visibleSuggestions[0]);
      setOpen(false);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return <div className="suggestion-field">
    <label htmlFor={id}>{label}</label>
    <div className="suggestion-control" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
      <input ref={inputRef} id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={open && visibleSuggestions.length ? `${listId}-option-${activeIndex}` : undefined} value={value} maxLength={maxLength} placeholder={placeholder} onChange={event => { onChange(event.target.value); setOpen(true); setActiveIndex(0); }} onKeyDown={onKeyDown} onFocus={() => setActiveIndex(0)} />
      <button type="button" className="suggestion-toggle" aria-label={`${open ? "Hide" : "Show"} ${label.toLocaleLowerCase()} suggestions`} aria-expanded={open} aria-controls={listId} onClick={() => { setOpen(isOpen => !isOpen); setActiveIndex(0); inputRef.current?.focus(); }}>
        <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <ul className="suggestion-menu" id={listId} role="listbox" aria-label={`${label} suggestions`} hidden={!open}>
        {visibleSuggestions.length ? visibleSuggestions.map((option, index) => <li id={`${listId}-option-${index}`} role="option" aria-selected={index === activeIndex} key={option} onMouseDown={event => event.preventDefault()} onClick={() => { onChange(option); setOpen(false); }} onMouseEnter={() => setActiveIndex(index)}>{option}</li>) : <li className="suggestion-empty" role="status">No matching suggestions. Your typed value will be used.</li>}
      </ul>
    </div>
  </div>;
}
