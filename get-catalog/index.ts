import { version } from "../package.json";
import * as cheerio from "cheerio";
import { consola } from "consola";
import { CONFIG } from "./config.ts";
import {
  getLanguageDisplayNameFromLanguageCode,
  getLanguageCodeAndTranslationName,
} from "./utils.ts";
import type { Catalog, Translation } from "./types.ts";

async function generateCatalog() {
  const startTime = Date.now();

  consola.box("📖 Bible Catalog Scraper");

  consola.start("Fetching main page...");
  const mainPageResponse = await fetch(CONFIG.BASE_URL);
  const mainPageHtml = await mainPageResponse.text();
  const mainPage$ = cheerio.load(mainPageHtml);

  const translations: Translation[] = [];

  mainPage$("#version-options option").each((_index, element) => {
    const translationId = mainPage$(element).val();
    const optionText = mainPage$(element).text();

    if (typeof translationId !== "string" || typeof optionText !== "string") {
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

  consola.success(`Found ${translations.length} translations`);

  consola.start(`Writing catalog to ${CONFIG.OUTPUT_PATH}...`);

  const catalog: Catalog = {
    schema_version: version,
    translations,
  };

  await Bun.write(CONFIG.OUTPUT_PATH, JSON.stringify(catalog, null, 2));

  const endTime = Date.now();
  const durationSeconds = ((endTime - startTime) / 1000).toFixed(2);

  consola.success("Catalog generation complete!");
  consola.info(`Output file: ${CONFIG.OUTPUT_PATH}`);
  consola.info(`Translations: ${catalog.translations.length}`);
  consola.info(`HTTP requests: 1`);
  consola.info(`Time elapsed: ${durationSeconds}s`);
}

generateCatalog().catch((error) => {
  consola.error("Error generating catalog:", error);
  process.exit(1);
});
