import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Check the selected engine before downloading the desktop archive.
try {
  const server = execFileSync("docker", ["info", "--format", "{{.OSType}}/{{.Architecture}}"], {
    encoding: "utf8",
  }).trim();
  if (!server.startsWith("linux/")) throw Error("Expected a Linux engine, got " + server);
  console.log("Docker engine:", server);
} catch (cause) {
  throw Error(
    "Check docker info and the selected local context. On macOS, try colima start and DOCKER_CONTEXT=colima npm run test:ui.",
    { cause },
  );
}

const arch = process.arch;
const checksum = {
  arm64: "ba1d2e7070acffb39a795e81c48c3a2119c44be526337dd8ff58963f3ab2052a",
  x64: "1bc6547c889d7d02c3f2c5b55884cba14980bfac4ada32c0bdc6ec6db542aaf8",
}[arch];
if (!checksum) throw new Error("Expected arm64 or x64");
const version = "1.14.5";
const suffix = arch === "arm64" ? "-arm64" : "";
const archive = `.npm-cache/ui/obsidian-${arch === "arm64" ? "arm64" : "amd64"}.tar.gz`;
mkdirSync(".npm-cache/ui", { recursive: true });
function cache(file, url, hash) {
  if (!existsSync(file))
    execFileSync("curl", ["-fL", "--retry", "3", "--remove-on-error", "-o", file, url], {
      stdio: "inherit",
    });
  if (createHash("sha256").update(readFileSync(file)).digest("hex") !== hash)
    throw Error("Unexpected checksum: " + file);
}
cache(
  archive,
  `https://github.com/obsidianmd/obsidian-releases/releases/download/v${version}/obsidian-${version}${suffix}.tar.gz`,
  checksum,
);
cache(
  ".npm-cache/ui/kepano-theme.css",
  "https://raw.githubusercontent.com/kepano/obsidian-minimal/6d260b4e0ce60e9563b2d9a268310b88934d0384/theme.css",
  "9710f2d7cedadf668e61fafd42b3a9fc939026a2458b609d559fd99686feaef3",
);
cache(
  ".npm-cache/ui/PKM-er-theme.css",
  "https://raw.githubusercontent.com/PKM-er/Blue-Topaz_Obsidian-css/25e98ad6eba1bf5c956898a09ef6fc9a4df48c56/theme.css",
  "326f46cddc45b1f040939e4a5f05c6d85dcdb10bf54ea649c459c7606d5ccd8f",
);
// Noto Sans SC subset for the two Chinese characters in the layout fixture.
cache(
  ".npm-cache/ui/noto.ttf",
  "https://fonts.gstatic.com/l/font?kit=k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaG9_FnYxVbhBrUZbfdw&skey=cf0bb10b5602fdc3&v=v41",
  "8010aeb5577eaed84b0a4787494dd82b715ae1ce7125afeae37dd7b501978e7d",
);

const out = mkdtempSync(join(tmpdir(), "native-slides-shots-"));
console.log("Screenshots:", out);
const docker = (...args) =>
  execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const image = docker(
  "build",
  "--platform",
  arch === "arm64" ? "linux/arm64" : "linux/amd64",
  "-q",
  "-f",
  "scripts/ui.Dockerfile",
  ".",
);
const id = docker("create", "--init", "--network=none", "--shm-size=256m", image);
try {
  execFileSync("docker", ["start", "-a", id], { stdio: "inherit" });
} finally {
  try {
    docker("cp", id + ":/tmp/shots/.", out);
  } finally {
    docker("rm", "-f", id);
  }
}
