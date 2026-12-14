import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
if (!existsSync(archive)) {
  execFileSync(
    "curl",
    [
      "-fL",
      "--retry",
      "3",
      "--remove-on-error",
      "-o",
      archive,
      `https://github.com/obsidianmd/obsidian-releases/releases/download/v${version}/obsidian-${version}${suffix}.tar.gz`,
    ],
    { stdio: "inherit" },
  );
}
if (createHash("sha256").update(readFileSync(archive)).digest("hex") !== checksum)
  throw new Error("Unexpected SHA-256. Clear " + archive + " before retrying.");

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
