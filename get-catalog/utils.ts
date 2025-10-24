import { CONFIG } from './config';
import type { Catalog, Translation } from './types';
import * as cheerio from 'cheerio';
import * as clack from '@clack/prompts';

const getTranslationName = (optionText: string) => {
  const m = optionText.match(/\(([^()]*)\)\s*$/);
  if (!m) return null;
  const i = optionText.lastIndexOf(m[0]);
  return optionText
    .slice(0, i)
    .replace(/\s*\([^()]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const getTranslationLanguage = (optionText: string) => {
  const m = optionText.match(/\(([^()]*)\)\s*$/);
  return m ? m[1]?.trim().split(/\s*-\s*/)[0] || 'en' : null;
};

const getTranslationLanguageName = (optionText: string) => {
  const language = getTranslationLanguage(optionText);

  if (!language) {
    return null;
  }

  try {
    const displayNames = new Intl.DisplayNames(['en'], { type: 'language' });
    return displayNames.of(language) ?? null;
  } catch {
    return null;
  }
};

export const getTranslations = async (): Promise<Translation[]> => {
  const response = await fetch(CONFIG.BASE_URL);
  const html = await response.text();
  const $ = cheerio.load(html);

  return $('#version-options option')
    .map((_i, el) => {
      const id = $(el).val();
      const text = $(el).text();

      return {
        id: typeof id === 'string' ? id : 'Unknown',
        language: getTranslationLanguage(text) ?? 'Unknown',
        language_name: getTranslationLanguageName(text) ?? 'Unknown',
        name: getTranslationName(text) ?? 'Unknown',
      };
    })
    .get();
};

export const writeCatalogToJson = async (data: Catalog) => {
  await Bun.write(CONFIG.OUTPUT_PATH, JSON.stringify(data, null, 2));
};
