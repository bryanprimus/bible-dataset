import * as clack from '@clack/prompts';
import { getTranslations, writeCatalogToJson } from './utils';
import { CONFIG } from './config';

async function main() {
  const spin = clack.spinner();
  clack.note(`📖 Bible Catalog Scraper from ${CONFIG.BASE_URL}`, 'Get Catalog');

  spin.start('Fetching initial translations...');
  const allTranslations = await getTranslations();
  spin.stop('Done fetching initial translations ✔️');

  let translationIds: string[] = [];

  const pref = await clack.select({
    message: 'Choose to continue',
    options: [
      { value: 'all', label: 'Get all translations' },
      {
        value: 'partial',
        label: 'Get Partial Translations',
        hint: 'You will choose translations in the next step',
      },
    ],
  });

  if (clack.isCancel(pref)) {
    clack.cancel('Operation cancelled');
    process.exit(0);
  }

  if (pref === 'all') {
    translationIds = allTranslations.map((translation) => translation.id);
  }

  if (pref === 'partial') {
    const selectTranslationIds = (await clack.multiselect({
      message: 'Select translations',
      options: allTranslations.map((translation) => ({
        value: translation.id,
        label: `${translation.name} (${translation.id})`,
      })),
    })) as string[];

    if (clack.isCancel(selectTranslationIds)) {
      clack.cancel('Operation cancelled');
      process.exit(0);
    }

    translationIds = selectTranslationIds;
  }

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
