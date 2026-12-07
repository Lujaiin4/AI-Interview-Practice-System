import { useState } from "react";
import { ThemeContext } from "./theme-context.js";

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(
    () => document.documentElement.dataset.theme || "light"
  );

  const setTheme = (nextTheme) => {
    document.documentElement.dataset.theme = nextTheme;
    setThemeState(nextTheme);
    try {
      localStorage.setItem("theme", nextTheme);
    } catch (error) {
      console.warn("Could not save the selected theme.", error);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
