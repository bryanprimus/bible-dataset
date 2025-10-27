import { CONFIG } from './config';
import type { Catalog } from '../get-catalog/types';
import * as clack from '@clack/prompts';
import prettyMilliseconds from 'pretty-ms';
import * as cheerio from 'cheerio';
import type { Bible, Book, Chapter } from './types';
import { fetchWithRetry, writeBibleToJson } from './utils';

async function main() {
  const spin = clack.spinner();
  clack.note(`📖 Bible Catalog Scraper from ${CONFIG.BASE_URL}`, 'Get Bible');

  spin.start('Fetch translations');
  const catalog: Catalog = JSON.parse(
    await Bun.file(CONFIG.CATALOG_PATH).text()
  );
  spin.stop('Fetched translations ✔️');

  const selectedTranslationIds = (await clack.multiselect({
    message: 'Select translations',
    options: catalog.translations.map((translation) => ({
      label: `${translation.name} - (${translation.id})`,
      value: translation.id,
    })),
  })) as string[];

  if (clack.isCancel(selectedTranslationIds)) {
    clack.log.error('Operation cancelled');
    process.exit(0);
  }

  const selectedTranslations = catalog.translations.filter((translation) =>
    selectedTranslationIds.includes(translation.id)
  );

  const totalStart = performance.now();

  for (const [
    selectedTranslationIndex,
    selectedTranslation,
  ] of selectedTranslations.entries()) {
    try {
      spin.start(
        `Fetching ${selectedTranslation.name} - (${selectedTranslation.id})`
      );

      const bookRes = await fetchWithRetry(
        `${CONFIG.BASE_URL}/${selectedTranslation.id}`
      );
      const bookHtml = await bookRes.text();
      const book$ = cheerio.load(bookHtml);
      const bookEls = book$('#book-options option').toArray();

      const bible: Bible = { translation: selectedTranslation, books: [] };

      for (const [bookIndex, bookEl] of bookEls.entries()) {
        const bookId = book$(bookEl).text();

        const chapterRes = await fetchWithRetry(
          `${CONFIG.BASE_URL}/${selectedTranslation.id}/${bookId}`
        );
        const chapterHtml = await chapterRes.text();
        const chapter$ = cheerio.load(chapterHtml);
        const chapterEls = chapter$('#chapter-options option').toArray();

        const book: Book = { id: bookId, name: bookId, chapters: [] };

        for (const [chapterIndex, chapterEl] of chapterEls.entries()) {
          const chapterNum = parseInt(chapter$(chapterEl).text());

          spin.message(
            `Book ${bookIndex + 1}/${bookEls.length} — ${bookId} (${chapterIndex + 1}/${chapterEls.length}) chapters`
          );

          const verseRes = await fetchWithRetry(
            `${CONFIG.BASE_URL}/${selectedTranslation.id}/${bookId}/${chapterNum}`
          );

          const verseHtml = await verseRes.text();
          const verse$ = cheerio.load(verseHtml);
          const verseEls = verse$('[data-verse]').toArray();

          const chapter: Chapter = { number: chapterNum, verses: [] };

          for (const verseEl of verseEls) {
            const verseNum = parseInt(verse$(verseEl).attr('data-verse') ?? '');
            const verseText = verse$(verseEl).find('p').text().trim();

            chapter.verses.push({ number: verseNum, text: verseText });
          }

          book.chapters.push(chapter);
        }

        bible.books.push(book);
      }

      await writeBibleToJson(bible);
      spin.stop(
        `✔️ ${selectedTranslation.language_name} - ${selectedTranslation.id} (${selectedTranslationIndex + 1}/${selectedTranslations.length})`
      );

      if (selectedTranslationIndex < selectedTranslations.length - 1) {
        const waitTimeInMs = 5000;
        spin.start(`Waiting ${prettyMilliseconds(waitTimeInMs)}...`);
        await Bun.sleep(waitTimeInMs);
        spin.stop(`Waited ${prettyMilliseconds(waitTimeInMs)}`);
      }
    } catch (error: any) {
      spin.stop(`Failed ❌`);
      clack.log.error(
        error instanceof Error ? error.message : 'An unknown error occurred'
      );

      if (selectedTranslationIndex < selectedTranslations.length - 1) {
        const waitTimeInMs = 60_000;
        spin.start(`Waiting ${prettyMilliseconds(waitTimeInMs)}...`);
        await Bun.sleep(waitTimeInMs);
        spin.stop(`Waited ${prettyMilliseconds(waitTimeInMs)}`);
      }
    }
  }

  clack.outro(`Done in ${prettyMilliseconds(performance.now() - totalStart)}`);
}

main().catch((error) => {
  clack.log.error(error.message);
  process.exit(1);
});
