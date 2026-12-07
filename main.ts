// Entry for make.fun's boost-x-daily-20261207-2000 bounty.
//
// The actual entry is four public quote posts on X, each quoting one of
// @makefunai's newest pool posts (and liking it). This program is the
// repo-side half: it reads POSTS.json, checks the list is well formed,
// and copies it into the output directory so the grader can find the
// posts without guessing. No network, no randomness: same input, same
// output, every run.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// One X status URL: https://x.com/<handle>/status/<id>
// twitter.com is accepted too, since X still resolves both.
const STATUS_URL =
  /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)$/;

interface PostRef {
  url: string;
  handle: string;
  id: string;
}

function fail(message: string): never {
  console.error(`boost-x entry: ${message}`);
  process.exit(1);
}

function loadPosts(): PostRef[] {
  const raw = readFileSync(join(here, "POSTS.json"), "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail("POSTS.json is not valid JSON");
  }
  const posts = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail('POSTS.json must be an object with a "posts" array');
  }
  if (posts.length < 1 || posts.length > 4) {
    fail(`expected 1 to 4 posts, found ${posts.length}`);
  }
  const refs: PostRef[] = [];
  for (const entry of posts) {
    if (typeof entry !== "string") {
      fail("every post must be a URL string");
    }
    const match = STATUS_URL.exec(entry);
    if (!match) {
      fail(`not an X status URL: ${entry}`);
    }
    // Status ids are snowflakes; anything this short is a typo or a
    // truncated paste, not a post from this bounty window.
    if (match[2].length < 15) {
      fail(`status id looks truncated: ${entry}`);
    }
    refs.push({ url: entry, handle: match[1], id: match[2] });
  }
  const handles = new Set(refs.map((r) => r.handle.toLowerCase()));
  if (handles.size !== 1) {
    fail("all posts must come from one X account");
  }
  const ids = new Set(refs.map((r) => r.id));
  if (ids.size !== refs.length) {
    fail("duplicate post in POSTS.json");
  }
  return refs;
}

function main(): void {
  const refs = loadPosts();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });

  // The list itself, byte for byte, so nothing is lost in translation.
  const postsJson = readFileSync(join(here, "POSTS.json"), "utf8");
  writeFileSync(join(outDir, "POSTS.json"), postsJson);

  // A small deterministic summary next to it. Posts are listed oldest
  // first (status ids grow with time), so the summary does not depend
  // on the order someone happened to paste them into POSTS.json.
  const ordered = [...refs].sort((a, b) =>
    a.id.length !== b.id.length
      ? a.id.length - b.id.length
      : a.id < b.id
        ? -1
        : 1,
  );
  const summary = {
    competition: "boost-x-daily-20261207-2000",
    account: refs[0].handle,
    count: refs.length,
    posts: ordered.map((r) => r.url),
  };
  writeFileSync(
    join(outDir, "summary.json"),
    JSON.stringify(summary, null, 2) + "\n",
  );

  console.log(
    `boost-x entry: ${refs.length} post(s) by @${refs[0].handle} written to ${outDir}`,
  );
  for (const ref of refs) {
    console.log(`  ${ref.url}`);
  }
}

main();
