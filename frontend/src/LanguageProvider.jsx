import { useEffect, useMemo, useState } from "react";
import { LanguageContext } from "./language-context.js";
import { translations, translate } from "./translations.js";

function getSavedLanguage() {
  try {
    return localStorage.getItem("language") === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

function applyDocumentLanguage(language) {
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  document.documentElement.dataset.language = language;
  document.title = language === "ar" ? "تدريب المقابلات" : "Interview Practice";
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(getSavedLanguage);

  useEffect(() => {
    applyDocumentLanguage(language);
    try {
      localStorage.setItem("language", language);
    } catch {
      // The selected language still applies for the current visit.
    }
  }, [language]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === "language") {
        setLanguageState(event.newValue === "ar" ? "ar" : "en");
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const value = useMemo(() => ({
    language,
    isRtl: language === "ar",
    setLanguage: (nextLanguage) => {
      const validLanguage = nextLanguage === "ar" ? "ar" : "en";
      applyDocumentLanguage(validLanguage);
      setLanguageState(validLanguage);
    },
    t: (key, values) => translate(translations, language, key, values),
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
