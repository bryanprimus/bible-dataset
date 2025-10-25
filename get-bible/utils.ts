import { CONFIG } from './config';
import type { Bible } from './types';

export const writeBibleToJson = async (data: Bible) => {
  await Bun.write(
    `${CONFIG.OUTPUT_DIR}/${data.translation.id}.json`,
    JSON.stringify(data, null, 2)
  );
};
