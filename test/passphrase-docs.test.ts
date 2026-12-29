// The terminal prompt treats Ctrl-D as cancel, so no page may tell the owner to
// finish with it.
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";

test.each(["README.md", "docs/CHATGPT.md"])("%s does not tell the owner to finish the passphrase with Ctrl-D", async (page) => {
  expect(await readFile(new URL(`../${page}`, import.meta.url), "utf8")).not.toMatch(/finish[^.]*Ctrl-D/);
});
