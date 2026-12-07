import { useEffect, useState } from "react";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";

export default function useLearningRecommendations(interviewId, enabled) {
  const { language } = useLanguage();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading", items: [] });
  const token = localStorage.getItem("access_token");

  useEffect(() => {
    if (!enabled || !token) return undefined;
    const controller = new AbortController();
    let timer;
    const url = `${API_BASE_URL}/interview/${interviewId}/learning-recommendations?language=${language}`;

    const load = async (method = "GET") => {
      try {
        setState({ status: "loading", items: [] });
        const response = await fetch(url, {
          method,
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (response.status === 401) {
          setState({ status: "login", items: [] });
          return;
        }
        if (response.status === 404 && method === "GET") {
          await load("POST");
          return;
        }
        if (!response.ok) {
          setState({ status: "failed", items: [] });
          return;
        }
        const data = await response.json();
        if (data.status === "ready" && Array.isArray(data.recommendations)) {
          setState({ status: "ready", items: data.recommendations });
        } else if (data.status === "generating") {
          setState({ status: "generating", items: [] });
          timer = setTimeout(() => load("GET"), 5000);
        } else {
          setState({ status: "failed", items: [] });
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Could not load learning recommendations:", error);
          setState({ status: "failed", items: [] });
        }
      }
    };

    load(attempt ? "POST" : "GET");
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [interviewId, language, enabled, attempt, token]);

  if (!token) return { status: "login", items: [], retry: () => {} };
  return { ...state, retry: () => setAttempt((value) => value + 1) };
}
