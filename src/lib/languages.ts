/** Languages the client answer page offers (Sarvam translate, text-to-speech and Saaras all cover them). */
export const LANGUAGES = [
  { code: "en-IN", name: "English", native: "English" },
  { code: "hi-IN", name: "Hindi", native: "हिन्दी" },
  { code: "gu-IN", name: "Gujarati", native: "ગુજરાતી" },
  { code: "mr-IN", name: "Marathi", native: "मराठी" },
  { code: "ta-IN", name: "Tamil", native: "தமிழ்" },
  { code: "bn-IN", name: "Bengali", native: "বাংলা" },
  { code: "te-IN", name: "Telugu", native: "తెలుగు" },
  { code: "kn-IN", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml-IN", name: "Malayalam", native: "മലയാളം" },
  { code: "pa-IN", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "od-IN", name: "Odia", native: "ଓଡ଼ିଆ" },
] as const;

export type LangCode = (typeof LANGUAGES)[number]["code"];

export const isLang = (x: unknown): x is LangCode => typeof x === "string" && LANGUAGES.some((l) => l.code === x);
export const langName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? code;
