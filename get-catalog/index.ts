import * as clack from '@clack/prompts';
import { getTranslations, writeCatalogToJson } from './utils';
import { CONFIG } from './config';
import prettyMilliseconds from 'pretty-ms';

async function main() {
  const spin = clack.spinner();
  clack.note(`📖 Bible Catalog Scraper`, `Source: ${CONFIG.BASE_URL}`);

  spin.start('Fetch translations');
  const totalStart = performance.now();
  const translations = await getTranslations();
  spin.stop('Fetched translations ✔️');

  spin.start('Save catalog');
  await writeCatalogToJson({ translations });
  const totalEnd = performance.now();
  spin.stop('Saved catalog ✔️');

  clack.outro(`All done in ${prettyMilliseconds(totalEnd - totalStart)} 👌`);
}

main();
