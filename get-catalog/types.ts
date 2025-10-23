export type Translation = {
  id: string;
  name: string;
  language: string;
  language_name: string;
};

export type Catalog = {
  schema_version: string;
  translations: Translation[];
};

