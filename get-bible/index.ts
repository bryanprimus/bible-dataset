import * as clack from '@clack/prompts';
import { CONFIG } from './config';
import type { Catalog } from '../get-catalog/types';
import { writeBibleToJson } from './utils';
import prettyMilliseconds from 'pretty-ms';
import pLimit from 'p-limit';
import * as cheerio from 'cheerio';

const translationLimit = pLimit(2);
const booksLimit = pLimit(5);
const chaptersLimit = pLimit(40);

async function main() {
  const spin = clack.spinner();
  clack.note(`📖 Bible Catalog Scraper from ${CONFIG.BASE_URL}`, 'Get Bible');

  spin.start(`Loading catalog...`);
  const catalog: Catalog = JSON.parse(
    await Bun.file(CONFIG.CATALOG_PATH).text()
  );
  const translations = catalog.translations;
  spin.stop(`Catalog loaded. Found ${translations.length} translations.`);

  spin.start(`Fetching bible`);
  await Promise.all(
    translations.map((translation) =>
      translationLimit(async () => {
        spin.message(`Fetching ${translation.id}...`);
        const res = await fetch(`${CONFIG.BASE_URL}/${translation.id}`);
        const html = await res.text();
        const $ = cheerio.load(html);

        const bookEls = $('#book-options option').toArray();

        const books = await Promise.all(
          bookEls.map((bookEl) =>
            booksLimit(async () => {
              const val = $(bookEl).val();
              const id = typeof val === 'string' ? val : 'Unknown';
              const text = $(bookEl).text();

              const _res = await fetch(
                `${CONFIG.BASE_URL}/${translation.id}/${id}`
              );
              const _html = await _res.text();
              const $$ = cheerio.load(_html);
              const chapterEls = $$('#chapter-options option').toArray();

              const chapters = await Promise.all(
                chapterEls.map((chapterEl) =>
                  chaptersLimit(async () => {
                    const chapterNum = Number($$(chapterEl).text());

                    const ___res = await fetch(
                      `${CONFIG.BASE_URL}/${translation.id}/${id}/${chapterNum}`
                    );
                    const ___html = await ___res.text();
                    const $$$ = cheerio.load(___html);

                    const verseEls = $$$('[data-verse]').toArray();

                    return {
                      number: chapterNum,
                      verses: verseEls.map((verseEl) => {
                        const verseNum = $$$(verseEl).attr('data-verse') ?? '';
                        const verseText = $$$(verseEl).find('p').text().trim();
                        return {
                          number: parseInt(verseNum),
                          text: verseText,
                        };
                      }),
                    };
                  })
                )
              );

              return {
                id,
                name: text,
                chapters,
              };
            })
          )
        );

        await writeBibleToJson({ translation, books });
      })
    )
  );
  spin.stop(`Fetching done ✅`);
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
