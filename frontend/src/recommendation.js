// Keys are the backend values in lowercase with underscores (for example "Not Recommended").
const RECOMMENDATION_KEYS = {
  hire: "recommendation.hire",
  consider: "recommendation.consider",
  not_recommended: "recommendation.notRecommended",
  keep_practicing: "recommendation.keepPracticing",
  highly_recommended: "recommendation.highlyRecommended",
  recommended: "recommendation.recommended",
  needs_improvement: "recommendation.needsImprovement",
  not_available: "recommendation.notAvailable",
};

// Returns the translated recommendation, or the translation of emptyKey when none is saved.
export function getRecommendationLabel(recommendation, t, emptyKey) {
  if (!recommendation) return t(emptyKey);
  const normalized = String(recommendation).toLowerCase().replace(/\s+/g, "_");
  const key = RECOMMENDATION_KEYS[normalized];
  return key ? t(key) : String(recommendation);
}
