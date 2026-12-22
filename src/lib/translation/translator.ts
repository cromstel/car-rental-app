/**
 * Translation service using MyMemory free translation API.
 */

const MEMORY_API = 'https://api.mymemory.translated.net/get';

/**
 * Translate a single text string into target language.
 */
export async function translateText(text: string, targetLang: string): Promise<string> {
  if (!text || !text.trim() || targetLang === 'en') {
    return text;
  }
  try {
    const params = new URLSearchParams({
      q: text,
      langpair: `en|${targetLang}`,
    });
    const res = await fetch(`${MEMORY_API}?${params.toString()}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return text;
    }
    const data = (await res.json()) as {
      responseData?: { translatedText?: string };
      responseStatus?: number;
    };
    if (data && data.responseData && data.responseData.translatedText) {
      // MyMemory returns HTML entities sometimes or uppercase tags, return cleaned or translated text
      return data.responseData.translatedText;
    }
  } catch {
    // Fallback to original text on any network or parse failure
  }
  return text;
}

/**
 * Helper to create a delay promise.
 */
const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Batch translate a dictionary object of key-value pairs.
 */
export async function translateDictionary(
  dictionary: Record<string, string>,
  targetLang: string,
): Promise<Record<string, string>> {
  const translated: Record<string, string> = {};
  const entries = Object.entries(dictionary);

  for (let i = 0; i < entries.length; i++) {
    const [key, value] = entries[i];
    translated[key] = await translateText(value, targetLang);
    // Brief polite pause between requests to respect free public API limits
    await delay(150);
  }
  return translated;
}
