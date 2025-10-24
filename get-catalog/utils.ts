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
        name: getTranslationName(text) ?? 'Unknown',
        language: getTranslationLanguage(text) ?? 'Unknown',
        language_name: getTranslationLanguageName(text) ?? 'Unknown',
      };
    })
    .get();
};

export const getTranslationIds = async (
  spin: ReturnType<typeof clack.spinner>
) => {
  spin.start('Fetching initial translations...');
  const allTranslations = await getTranslations();
  spin.stop('Done fetching initial translations ✔️');

  let translationIds: string[] = [];

  const pref = await clack.select({
    message: 'Choose to continue',
    options: [
      { value: 'all', label: 'Get all translations' },
      {
        value: 'partial',
        label: 'Get Partial Translations',
        hint: 'You will choose translations in the next step',
      },
    ],
  });

  if (pref === 'all') {
    translationIds = allTranslations.map((translation) => translation.id);
  }

  if (pref === 'partial') {
    translationIds = (await clack.multiselect({
      message: 'Select translations',
      options: allTranslations.map((translation) => ({
        value: translation.id,
        label: translation.name,
      })),
    })) as string[];
  }
  return {
    allTranslations,
    translationIds,
  };
};

export const writeCatalogToJson = async (data: Catalog) => {
  await Bun.write(CONFIG.OUTPUT_PATH, JSON.stringify(data, null, 2));
};
