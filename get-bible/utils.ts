import type { CheerioAPI } from "cheerio";
import type { Verse } from "./types";

export function parseBooks($: CheerioAPI): Array<{ id: string; name: string }> {
  const books: Array<{ id: string; name: string }> = [];

  $("#book-options option").each((_index, element) => {
    const bookId = $(element).val();
    const bookName = $(element).text().trim();

    if (typeof bookId === "string" && bookName) {
      books.push({ id: bookId, name: bookName });
    }
  });

  return books;
}

export function parseChapterCount($: CheerioAPI): number {
  let maxChapter = 0;

  $("#chapter-options option").each((_index, element) => {
    const chapterNum = $(element).val();
    if (typeof chapterNum === "string") {
      const num = parseInt(chapterNum, 10);
      if (!isNaN(num) && num > maxChapter) {
        maxChapter = num;
      }
    }
  });

  return maxChapter;
}

export function parseVerses($: CheerioAPI): Verse[] {
  const verses: Verse[] = [];

  $("[data-verse]").each((_index, element) => {
    const verseNum = $(element).attr("data-verse");
    const verseText = $(element).find("p").text().trim();

    if (verseNum && verseText) {
      verses.push({
        number: parseInt(verseNum, 10),
        text: verseText,
      });
    }
  });

  return verses;
}

