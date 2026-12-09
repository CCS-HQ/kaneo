import { mkdir, readFile, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const RETRYABLE_CODES = new Set(["EPERM", "EBUSY", "EACCES"]);

async function filesEqual(source, target) {
  try {
    const [sourceBytes, targetBytes] = await Promise.all([
      readFile(source),
      readFile(target),
    ]);
    return sourceBytes.equals(targetBytes);
  } catch {
    return false;
  }
}

export async function replaceFileAtomically(
  source,
  target,
  { renameFile = rename, maxRetries = 15, retryDelayMs = 20 } = {},
) {
  await mkdir(dirname(target), { recursive: true });

  if (await filesEqual(source, target)) {
    return;
  }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await renameFile(source, target);
      return;
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? error.code
          : undefined;
      if (
        typeof code !== "string" ||
        !RETRYABLE_CODES.has(code) ||
        attempt === maxRetries
      ) {
        throw error;
      }

      await delay(attempt * retryDelayMs);
      if (await filesEqual(source, target)) {
        return;
      }
    }
  }
}
