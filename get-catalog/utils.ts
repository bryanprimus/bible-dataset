export function getLanguageDisplayNameFromLanguageCode(
  languageCode: string
): string {
  const defaultLanguageDisplayName = "English";
  try {
    const displayNames = new Intl.DisplayNames(["en"], { type: "language" });
    return displayNames.of(languageCode) ?? defaultLanguageDisplayName;
  } catch {
    return defaultLanguageDisplayName;
  }
}

export function getLanguageCodeAndTranslationName(optionText: string) {
  const languageCodeMatch = optionText.match(/\(([^()]*)\)\s*$/);
  if (!languageCodeMatch) return null;

  const fullLanguageCode = languageCodeMatch[1]?.trim() ?? "en";
  const primaryLanguageCode = (fullLanguageCode.split("-")[0] || "en").trim();

  let translationName = optionText.slice(0, languageCodeMatch.index).trim();
  translationName = translationName
    .replace(/\s*\([^()]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    languageCode: primaryLanguageCode,
    translationName,
  };
}
