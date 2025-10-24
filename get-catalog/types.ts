export type Translation = {
  id: string;
  language: string;
  language_name: string;
  name: string;
};

export type Catalog = {
  translations: Translation[];
};
