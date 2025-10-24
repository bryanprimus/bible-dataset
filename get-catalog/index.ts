import { version } from '../package.json';
import * as cheerio from 'cheerio';
import * as clack from '@clack/prompts';
import { CONFIG } from './config.ts';
import {
  getLanguageDisplayNameFromLanguageCode,
  getLanguageCodeAndTranslationName,
} from './utils.ts';
import type { Catalog, Translation } from './types.ts';

const main = async () => {
  const startTime = Date.now();

  clack.note('📖 Bible Catalog Scraper');

  const spinner = clack.spinner();
  spinner.start('Fetching main page...');

  const mainPageResponse = await fetch(CONFIG.BASE_URL);
  const mainPageHtml = await mainPageResponse.text();
  const mainPage$ = cheerio.load(mainPageHtml);

  const translations: Translation[] = [];

  mainPage$('#version-options option').each((_index, element) => {
    const translationId = mainPage$(element).val();
    const optionText = mainPage$(element).text();

    if (typeof translationId !== 'string' || typeof optionText !== 'string') {
      return;
    }

    const parsed = getLanguageCodeAndTranslationName(optionText);
    if (!parsed) return;

    const { languageCode, translationName } = parsed;
    const languageDisplayName =
      getLanguageDisplayNameFromLanguageCode(languageCode);

    translations.push({
      id: translationId,
      language: languageCode,
      language_name: languageDisplayName,
      name: translationName,
    });
  });

  spinner.stop(`Found ${translations.length} translations`);

  spinner.start(`Writing catalog to ${CONFIG.OUTPUT_PATH}...`);

  const catalog: Catalog = {
    schema_version: version,
    translations,
  };

  await Bun.write(CONFIG.OUTPUT_PATH, JSON.stringify(catalog, null, 2));

  const endTime = Date.now();
  const durationSeconds = ((endTime - startTime) / 1000).toFixed(2);

  spinner.stop('Catalog written successfully');

  const summaryLines = [
    `Output file: ${CONFIG.OUTPUT_PATH}`,
    `Translations: ${catalog.translations.length}`,
    `HTTP requests: 1`,
    `Time elapsed: ${durationSeconds}s`,
  ];

  clack.outro(`✅ Catalog generation complete!\n\n${summaryLines.join('\n')}`);
  return catalog;
};

main()
  .then(() => {
    clack.outro('Done 👌');
    process.exit(0);
  })
  .catch((error) => {
    clack.log.error(`Error generating catalog: ${error.message}`);
    clack.outro('❌ Process failed');
    process.exit(1);
  });
