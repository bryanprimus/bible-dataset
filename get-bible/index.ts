import * as cheerio from 'cheerio';
import * as clack from '@clack/prompts';
import { CONFIG } from './config.ts';
import {
  parseBooks,
  parseChapterCount,
  parseVerses,
  fetchInBatches,
} from './utils.ts';
import type { Bible, Book, Chapter } from './types.ts';
import type { Catalog } from '../get-catalog/types.ts';

async function generateBible() {
  const startTime = Date.now();

  clack.intro('📖 Bible Scraper');

  // Read catalog to get all translations
  const spinner = clack.spinner();
  spinner.start('Reading catalog...');

  const catalogFile = await Bun.file(CONFIG.CATALOG_PATH).text();
  const catalog: Catalog = JSON.parse(catalogFile);

  if (catalog.translations.length === 0) {
    spinner.stop('No translations found in catalog');
    clack.cancel('No translations available');
    process.exit(1);
  }

  spinner.stop(`Found ${catalog.translations.length} translations to process`);

  let totalHttpRequests = 0;
  let successfulTranslations = 0;
  let failedTranslations = 0;

  // Process each translation
  for (
    let translationIndex = 0;
    translationIndex < catalog.translations.length;
    translationIndex++
  ) {
    const translation = catalog.translations[translationIndex];
    if (!translation) continue;

    const translationStartTime = Date.now();
    let translationHttpRequests = 0;
    const translationSpinner = clack.spinner();

    try {
      translationSpinner.start(
        `[${translationIndex + 1}/${catalog.translations.length}] Processing: ${translation.name} (${translation.id})`
      );

      const translationUrl = `${CONFIG.BASE_URL}/${translation.id}`;

      // Fetch main translation page to get books
      const mainPageResponse = await fetch(translationUrl);
      const mainPageHtml = await mainPageResponse.text();
      const mainPage$ = cheerio.load(mainPageHtml);
      translationHttpRequests++;

      const booksList = parseBooks(mainPage$);
      translationSpinner.message(`Found ${booksList.length} books`);

      // Fetch all books in parallel (with batching)
      const books = await fetchInBatches(
        booksList,
        CONFIG.MAX_CONCURRENT_BOOKS,
        async (bookData, bookIndex) => {
          translationSpinner.message(
            `Processing book ${bookIndex + 1}/${booksList.length}: ${bookData.name}`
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
      const translationDuration = (
        (translationEndTime - translationStartTime) /
        1000
      ).toFixed(2);

      totalHttpRequests += translationHttpRequests;
      successfulTranslations++;

      const totalChapters = bible.books.reduce(
        (sum, book) => sum + book.chapters.length,
        0
      );
      const totalVerses = bible.books.reduce(
        (sum, book) =>
          sum +
          book.chapters.reduce((chSum, ch) => chSum + ch.verses.length, 0),
        0
      );

      translationSpinner.stop(
        `✓ ${translation.name}: ${bible.books.length} books, ${totalChapters} chapters, ${totalVerses} verses (${translationDuration}s)`
      );
    } catch (error) {
      failedTranslations++;
      translationSpinner.stop(`✗ ${translation.name} failed`);
      clack.log.error(
        `Error: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  const endTime = Date.now();
  const totalDuration = ((endTime - startTime) / 1000).toFixed(2);

  const summaryLines = [
    `Total translations: ${catalog.translations.length}`,
    `Successful: ${successfulTranslations}`,
    `Failed: ${failedTranslations}`,
    `Total HTTP requests: ${totalHttpRequests}`,
    `Total time elapsed: ${totalDuration}s`,
  ];

  clack.outro(
    successfulTranslations === catalog.translations.length
      ? `✅ All translations processed successfully!\n\n${summaryLines.join('\n')}`
      : `⚠️  Processing complete with ${failedTranslations} failure(s)\n\n${summaryLines.join('\n')}`
  );
}

generateBible().catch((error) => {
  clack.log.error(
    `Error: ${error instanceof Error ? error.message : String(error)}`
  );
  clack.outro('❌ Process failed');
  process.exit(1);
});
