import assert from "node:assert/strict";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { replaceFileAtomically } from "./replace-file.mjs";

async function withTempDir(run) {
  const dir = await mkdtemp(join(tmpdir(), "replace-file-test-"));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe("replaceFileAtomically", () => {
  it("writes a new file when target does not exist", async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, "source.txt");
      const target = join(dir, "nested", "target.txt");
      await writeFile(source, "hello");

      await replaceFileAtomically(source, target);

      assert.equal(await readFile(target, "utf8"), "hello");
    });
  });

  it("overwrites target when content differs", async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, "source.txt");
      const target = join(dir, "target.txt");
      await writeFile(source, "updated");
      await writeFile(target, "old");

      await replaceFileAtomically(source, target);

      assert.equal(await readFile(target, "utf8"), "updated");
    });
  });

  it("skips rename when target already has identical bytes", async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, "source.txt");
      const target = join(dir, "target.txt");
      await writeFile(source, "same");
      await writeFile(target, "same");

      let called = false;
      await replaceFileAtomically(source, target, {
        renameFile: async () => {
          called = true;
        },
      });

      assert.equal(called, false);
    });
  });

  it("retries on transient EPERM and EBUSY errors and succeeds", async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, "source.txt");
      const target = join(dir, "target.txt");
      await writeFile(source, "retried");

      let attempts = 0;
      await replaceFileAtomically(source, target, {
        retryDelayMs: 1,
        renameFile: async (from, to) => {
          attempts++;
          if (attempts === 1) {
            const err = new Error("locked");
            err.code = "EPERM";
            throw err;
          }
          if (attempts === 2) {
            const err = new Error("busy");
            err.code = "EBUSY";
            throw err;
          }
          await rename(from, to);
        },
      });

      assert.equal(attempts, 3);
      assert.equal(await readFile(target, "utf8"), "retried");
    });
  });

  it("rethrows non-retryable errors immediately", async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, "source.txt");
      const target = join(dir, "target.txt");
      await writeFile(source, "content");

      let attempts = 0;
      await assert.rejects(
        () =>
          replaceFileAtomically(source, target, {
            retryDelayMs: 1,
            renameFile: async () => {
              attempts++;
              const err = new Error("missing");
              err.code = "ENOENT";
              throw err;
            },
          }),
        { code: "ENOENT" },
      );

      assert.equal(attempts, 1);
    });
  });
});
