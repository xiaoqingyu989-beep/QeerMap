import { GoogleGenAI } from "@google/genai";
import { Language } from "../i18n";

const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY) as string;
const ai = new GoogleGenAI({ apiKey });

export async function translateText(text: string, targetLang: Language): Promise<string> {
  const langNames: Record<Language, string> = {
    en: 'English',
    zh: 'Chinese',
    es: 'Spanish',
    fr: 'French',
    jp: 'Japanese'
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Translate the following text into ${langNames[targetLang]}. Only return the translated text, nothing else.\n\nText: ${text}`,
    });

    return response.text || text;
  } catch (error) {
    console.error("Translation error:", error);
    return text;
  }
}
