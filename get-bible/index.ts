import * as cheerio from "cheerio";
import { consola } from "consola";
import { CONFIG } from "./config.ts";
import {
  parseBooks,
  parseChapterCount,
  parseVerses,
  fetchInBatches,
} from "./utils.ts";
import type { Bible, Book, Chapter } from "./types.ts";
import type { Catalog } from "../get-catalog/types.ts";

async function generateBible() {
  const startTime = Date.now();

  consola.box("📖 Bible Scraper");

  // Read catalog to get all translations
  consola.start("Reading catalog...");
  const catalogFile = await Bun.file(CONFIG.CATALOG_PATH).text();
  const catalog: Catalog = JSON.parse(catalogFile);

  if (catalog.translations.length === 0) {
    consola.error("No translations found in catalog");
    process.exit(1);
  }

  consola.success(`Found ${catalog.translations.length} translations to process`);

  let totalHttpRequests = 0;
  let successfulTranslations = 0;
  let failedTranslations = 0;

  // Process each translation
  for (let translationIndex = 0; translationIndex < catalog.translations.length; translationIndex++) {
    const translation = catalog.translations[translationIndex];
    if (!translation) continue;

    const translationStartTime = Date.now();
    let translationHttpRequests = 0;

    try {
      consola.info("");
      consola.start(
        `[${translationIndex + 1}/${catalog.translations.length}] Processing translation: ${translation.name} (${translation.id})`
      );

      const translationUrl = `${CONFIG.BASE_URL}/${translation.id}`;

      // Fetch main translation page to get books
      const mainPageResponse = await fetch(translationUrl);
      const mainPageHtml = await mainPageResponse.text();
      const mainPage$ = cheerio.load(mainPageHtml);
      translationHttpRequests++;

      const booksList = parseBooks(mainPage$);
      consola.success(`Found ${booksList.length} books`);

      // Fetch all books in parallel (with batching)
      const books = await fetchInBatches(
        booksList,
        CONFIG.MAX_CONCURRENT_BOOKS,
        async (bookData, bookIndex) => {
          consola.start(
            `  [${bookIndex + 1}/${booksList.length}] Processing book: ${bookData.name}`
          );

          // Fetch first chapter to get total chapter count
          const firstChapterUrl = `${CONFIG.BASE_URL}/${translation.id}/${bookData.id}/1`;
          const firstChapterResponse = await fetch(firstChapterUrl);
          const firstChapterHtml = await firstChapterResponse.text();
          const firstChapter$ = cheerio.load(firstChapterHtml);
          translationHttpRequests++;

          const totalChapters = parseChapterCount(firstChapter$);

          // Pre-allocate chapters array to maintain order
          const chapters: Chapter[] = new Array(totalChapters);

          // Process first chapter (already fetched)
          const firstChapterVerses = parseVerses(firstChapter$);
          chapters[0] = {
            number: 1,
            verses: firstChapterVerses,
          };

          // Fetch remaining chapters in parallel (with batching)
          if (totalChapters > 1) {
            const chapterNumbers = Array.from(
              { length: totalChapters - 1 },
              (_, i) => i + 2
            );

            await fetchInBatches(
              chapterNumbers,
              CONFIG.MAX_CONCURRENT_CHAPTERS,
              async (chapterNum) => {
                const chapterUrl = `${CONFIG.BASE_URL}/${translation.id}/${bookData.id}/${chapterNum}`;
                const chapterResponse = await fetch(chapterUrl);
                const chapterHtml = await chapterResponse.text();
                const chapter$ = cheerio.load(chapterHtml);
                translationHttpRequests++;

                const verses = parseVerses(chapter$);
                // Store at correct index to maintain order
                chapters[chapterNum - 1] = {
                  number: chapterNum,
                  verses,
                };
              }
            );
          }

          consola.success(
            `  ✓ ${bookData.name}: ${chapters.length} chapters, ${chapters.reduce((sum, ch) => sum + ch.verses.length, 0)} verses`
          );

          return {
            id: bookData.id,
            name: bookData.name,
            chapters,
          };
        }
      );

      // Build final Bible object
      const bible: Bible = {
        translation,
        books,
      };

      // Write to file
      const outputPath = `${CONFIG.OUTPUT_DIR}${translation.id}.json`;
      await Bun.write(outputPath, JSON.stringify(bible, null, 2));

      const translationEndTime = Date.now();
      const translationDuration = ((translationEndTime - translationStartTime) / 1000).toFixed(2);

      totalHttpRequests += translationHttpRequests;
      successfulTranslations++;

      consola.success(
        `✓ Translation complete: ${translation.name} (${translation.id})`
      );
      consola.info(`  File: ${outputPath}`);
      consola.info(`  Books: ${bible.books.length}`);
      consola.info(
        `  Chapters: ${bible.books.reduce((sum, book) => sum + book.chapters.length, 0)}`
      );
      consola.info(
        `  Verses: ${bible.books.reduce((sum, book) => sum + book.chapters.reduce((chSum, ch) => chSum + ch.verses.length, 0), 0)}`
      );
      consola.info(`  HTTP requests: ${translationHttpRequests}`);
      consola.info(`  Time: ${translationDuration}s`);
    } catch (error) {
      failedTranslations++;
      consola.error(
        `✗ Failed to process translation: ${translation.name} (${translation.id})`
      );
      consola.error(`  Error: ${error}`);
    }
  }

  const endTime = Date.now();
  const totalDuration = ((endTime - startTime) / 1000).toFixed(2);

  consola.info("");
  consola.box("Summary");
  consola.success("All translations processed!");
  consola.info(`Total translations: ${catalog.translations.length}`);
  consola.info(`Successful: ${successfulTranslations}`);
  consola.info(`Failed: ${failedTranslations}`);
  consola.info(`Total HTTP requests: ${totalHttpRequests}`);
  consola.info(`Total time elapsed: ${totalDuration}s`);
}

generateBible().catch((error) => {
  consola.error("Error generating Bible:", error);
  process.exit(1);
});

