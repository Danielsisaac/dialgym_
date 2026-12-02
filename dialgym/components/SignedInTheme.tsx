"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Theme = "day" | "night";
const ThemeContext = createContext<{ theme: Theme; toggle: () => void; setThemePreference: (theme: Theme) => void }>({ theme: "day", toggle: () => undefined, setThemePreference: () => undefined });

export function SignedInTheme({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("day");
  useEffect(() => {
    const saved = localStorage.getItem("dialgym-theme");
    if (saved === "night" || saved === "day") setTheme(saved);
  }, []);
  function toggle() {
    setThemePreference(theme === "day" ? "night" : "day");
  }
  function setThemePreference(next: Theme) { localStorage.setItem("dialgym-theme", next); setTheme(next); }
  return <ThemeContext.Provider value={{ theme, toggle, setThemePreference }}><div className="signed-in-app" data-theme={theme}>{children}</div></ThemeContext.Provider>;
}

export function ThemeToggle() {
  const { theme, toggle } = useContext(ThemeContext);
  return <button type="button" className="theme-toggle" onClick={toggle} aria-label={`Switch to ${theme === "day" ? "night" : "day"} theme`} title={`Switch to ${theme === "day" ? "night" : "day"} theme`}><span aria-hidden="true">{theme === "day" ? "☾" : "☀"}</span><span>{theme === "day" ? "Night" : "Day"}</span></button>;
}

export function ThemePreference() {
  const { theme, setThemePreference } = useContext(ThemeContext);
  return <label className="settings-select-label">Theme preference<select value={theme} onChange={event => setThemePreference(event.target.value as Theme)}><option value="day">Light</option><option value="night">Dark</option></select></label>;
}
