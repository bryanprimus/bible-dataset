import * as clack from '@clack/prompts';
import { getTranslationIds, writeCatalogToJson } from './utils';
import { CONFIG } from './config';

async function main() {
  const spin = clack.spinner();
  clack.note(`📖 Bible Catalog Scraper from ${CONFIG.BASE_URL}`, 'Get Catalog');

  const { allTranslations, translationIds } = await getTranslationIds(spin);

  spin.start('Writing translations...');
  await writeCatalogToJson({
    translations: allTranslations.filter((translation) =>
      translationIds.includes(translation.id)
    ),
  });
  spin.stop('Finish writing translation ✔️');
}

main().then(() => {
  clack.outro('Done 👌');
  process.exit(0);
});
