import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

const profile = "native-slides";
const context = "colima-" + profile;

// An explicitly selected engine belongs to the caller. Never stop it.
if (process.platform !== "darwin" || process.env.DOCKER_HOST || process.env.DOCKER_CONTEXT) {
  await import("./run-ui.mjs");
} else {
  const lock = join(process.env.COLIMA_HOME || join(homedir(), ".colima"), profile + ".lock");
  mkdirSync(join(lock, ".."), { recursive: true });
  mkdirSync(lock);
  let owned = false;
  let child;
  let interrupted;
  const interrupt = (signal) => {
    interrupted = signal;
    child?.kill(signal);
  };
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, interrupt);
  try {
    const profiles = execFileSync("colima", ["list", "--json"], { encoding: "utf8" });
    const current = profiles
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .find((p) => p.name === profile);
    if (current && current.status !== "Stopped")
      throw Error(
        "Check colima status native-slides before retrying. Leaving existing VM untouched.",
      );
    owned = true;
    execFileSync(
      "colima",
      [
        "start",
        profile,
        "--cpu",
        "2",
        "--memory",
        "3",
        "--mount",
        "none",
        "--activate=false",
        "--ssh-config=false",
      ],
      { stdio: "inherit" },
    );
    if (!interrupted) {
      child = spawn(process.execPath, ["scripts/run-ui.mjs"], {
        stdio: "inherit",
        env: { ...process.env, DOCKER_CONTEXT: context },
      });
      const [code] = await once(child, "exit");
      process.exitCode = code ?? 1;
    } else process.exitCode = 1;
  } finally {
    try {
      if (owned) execFileSync("colima", ["stop", profile], { stdio: "inherit" });
    } finally {
      rmdirSync(lock);
    }
  }
}
