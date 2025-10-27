import { CONFIG } from './config';
import type { Bible } from './types';
import pRetry, { AbortError, type Options } from 'p-retry';

export const writeBibleToJson = async (data: Bible) => {
  await Bun.write(
    `${CONFIG.OUTPUT_DIR}/${data.translation.id}.json`,
    JSON.stringify(data, null, 2)
  );
};

type FetchWithRetryOptions = Pick<Options, 'onFailedAttempt'> & RequestInit;

export async function fetchWithRetry(
  url: string,
  options?: FetchWithRetryOptions
): Promise<Response> {
  return pRetry(
    async () => {
      const response = await fetch(url, options);

      if (!response.ok) {
        const error = new Error(
          `HTTP ${response.status}: ${response.statusText}`
        );

        // Don't retry client errors except 408 and 429
        if (response.status >= 400 && response.status < 500) {
          if (![408, 429].includes(response.status)) {
            throw new AbortError(error.message);
          }
        }

        throw error;
      }

      return response;
    },
    {
      retries: 3,
      factor: 2,
      minTimeout: 1000,
      maxTimeout: 30000,
    }
  );
}
