import * as clack from '@clack/prompts';
import { CONFIG } from './config';
import type { Catalog } from '../get-catalog/types';
import { getBooks, getChapters, getVerse, writeBibleToJson } from './utils';
import prettyMilliseconds from 'pretty-ms';

async function main() {
  const spin = clack.spinner();
  clack.note(`📖 Bible Catalog Scraper from ${CONFIG.BASE_URL}`, 'Get Bible');

  spin.start(`Fetching bibles`);

  const catalog: Catalog = JSON.parse(
    await Bun.file(CONFIG.CATALOG_PATH).text()
  );
  const translations = catalog.translations;

  await Promise.all(
    translations.map(async (translation) => {
      const booksRaw = await getBooks(translation.id);
      const books = await Promise.all(
        booksRaw.map(async (book) => {
          const chaptersRaw = await getChapters(translation.id, book.id);

          const chapters = await Promise.all(
            chaptersRaw.map(async (chapter) => {
              spin.message(
                `Fetching ${translation.id} - ${book.id}:${chapter.number}`
              );
              const verses = await getVerse(
                translation.id,
                book.id,
                chapter.number
              );

              return {
                number: chapter.number,
                verses,
              };
            })
          );

          return { id: book.id, name: book.name, chapters };
        })
      );

      await writeBibleToJson({ translation, books });
    })
  );

  spin.stop(`✅ Bibles fetched`);
}

const totalStart = performance.now();
main()
  .then(() => {
    const totalEnd = performance.now();
    clack.outro(`Done in: ${prettyMilliseconds(totalEnd - totalStart)} 👌`);
    process.exit(0);
  })
  .catch((err) => {
    clack.log.error(String(err));
    process.exit(1);
  });
