import type { Translation } from "../get-catalog/types";

export type Verse = {
  number: number;
  text: string;
};

export type Chapter = {
  number: number;
  verses: Verse[];
};

export type Book = {
  id: string;
  name: string;
  chapters: Chapter[];
};

export type Bible = {
  translation: Translation;
  books: Book[];
};
