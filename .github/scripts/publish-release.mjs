// Publishes a draft release once every platform's files are in it. Installed copies
// of Audia are offered a release as soon as it's published, so an incomplete one stays
// a draft.
//
//   node .github/scripts/publish-release.mjs <release id> [--check]
//
// --check only looks; it never publishes. Needs the gh CLI and GITHUB_REPOSITORY.

import { execFileSync } from "node:child_process";

const [id, flag] = process.argv.slice(2);
const repo = process.env.GITHUB_REPOSITORY;
if (!/^\d+$/.test(id ?? "") || !repo || (flag && flag !== "--check")) {
  console.error("Usage: GITHUB_REPOSITORY=owner/name node publish-release.mjs <release id> [--check]");
  process.exit(2);
}

const gh = (...args) => execFileSync("gh", ["api", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

const release = JSON.parse(gh(`repos/${repo}/releases/${id}`));
const version = release.tag_name.replace(/^v/, "");
const uploaded = new Map(release.assets.filter((a) => a.state === "uploaded" && a.size > 0).map((a) => [a.name, a]));

const signed = [
  `Audia_${version}_x64-setup.exe`,
  `Audia_${version}_x64_en-US.msi`,
  `Audia_${version}_amd64.AppImage`,
  `Audia_${version}_amd64.deb`,
  `Audia-${version}-1.x86_64.rpm`,
  "Audia_aarch64.app.tar.gz",
  "Audia_x64.app.tar.gz",
];
const expected = [
  ...signed.flatMap((name) => [name, `${name}.sig`]),
  `Audia_${version}_aarch64.dmg`,
  `Audia_${version}_x64.dmg`,
  "latest.json",
];
const problems = expected.filter((name) => !uploaded.has(name)).map((name) => `${name} is missing`);

// The file the app's updater reads
const manifest = uploaded.get("latest.json");
if (manifest) {
  const latest = JSON.parse(gh("-H", "Accept: application/octet-stream", `repos/${repo}/releases/assets/${manifest.id}`));
  if (latest.version !== version) problems.push(`latest.json is for ${latest.version}, not ${version}`);
  for (const platform of ["windows-x86_64", "linux-x86_64", "darwin-aarch64", "darwin-x86_64"]) {
    const entry = latest.platforms?.[platform];
    if (!entry?.url || !entry.signature) problems.push(`latest.json has no signed update for ${platform}`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`::error::${problem}`);
  console.error(`${release.tag_name} was not published.`);
  process.exit(1);
}
console.log(`${release.tag_name} is complete: ${expected.length} files.`);

if (flag !== "--check") {
  gh("-X", "PATCH", `repos/${repo}/releases/${id}`, "-F", "draft=false", "-f", "make_latest=true");
  console.log(`Published ${release.html_url.replace(/untagged-.*/, release.tag_name)}`);
}
