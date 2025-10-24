import { CONFIG } from './config';
import type { Bible, Book, Chapter, Verse } from './types';
import * as cheerio from 'cheerio';

export const getBooks = async (translationId: string): Promise<Book[]> => {
  const response = await fetch(`${CONFIG.BASE_URL}/${translationId}`);
  const html = await response.text();
  const $ = cheerio.load(html);

  return $('#book-options option')
    .map((_i, el) => {
      const id = $(el).val();
      const text = $(el).text();

      return {
        id: typeof id === 'string' ? id : 'Unknown',
        name: text,
        chapters: [],
      };
    })
    .get();
};

export const getChapters = async (
  translationId: string,
  bookId: string
): Promise<Chapter[]> => {
  const response = await fetch(`${CONFIG.BASE_URL}/${translationId}/${bookId}`);
  const html = await response.text();
  const $ = cheerio.load(html);

  return $('#chapter-options option')
    .map((_i, el) => {
      const text = $(el).text();

      return {
        number: parseInt(text),
        verses: [],
      };
    })
    .get();
};

export const getVerse = async (
  translationId: string,
  bookId: string,
  chapter: number
): Promise<Verse[]> => {
  const response = await fetch(
    `${CONFIG.BASE_URL}/${translationId}/${bookId}/${chapter}`
  );
  const html = await response.text();
  const $ = cheerio.load(html);

  return $('[data-verse]')
    .map((_i, el) => {
      const verseNum = $(el).attr('data-verse') ?? '';
      const verseText = $(el).find('p').text().trim();

      return {
        number: parseInt(verseNum),
        text: verseText,
      };
    })
    .get();
};

export const writeBibleToJson = async (data: Bible) => {
  await Bun.write(
    `${CONFIG.OUTPUT_DIR}/${data.translation.id}.json`,
    JSON.stringify(data, null, 2)
  );
};
