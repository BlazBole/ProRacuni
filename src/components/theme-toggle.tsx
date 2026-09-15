"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      className="icon-button"
      type="button"
      aria-label="Zamenjaj barvno temo"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon className="theme-moon" size={18} />
      <Sun className="theme-sun" size={18} />
    </button>
  );
}
