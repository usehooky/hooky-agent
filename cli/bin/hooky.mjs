#!/usr/bin/env node
import { spawn } from "node:child_process";
import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { main } from "../src/cli.mjs";

/** The sign-in, in one file only this user can read. */
const file = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "hooky", "credentials.json");
const store = {
  read: async () => {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {
      return null;
    }
  },
  write: async (value) => {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    await writeFile(file, JSON.stringify(value, null, 2), { mode: 0o600 });
    await chmod(file, 0o600);
  },
  clear: () => rm(file, { force: true }),
};

/** The address in the person's own browser. The address is also printed, for a machine without one. */
const open = (url) =>
  new Promise((resolve, reject) => {
    const [command, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] : ["xdg-open", [url]];
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.once("error", reject);
    child.once("spawn", () => (child.unref(), resolve()));
  });

process.exitCode = await main(process.argv.slice(2), {
  env: process.env,
  fetch,
  store,
  open,
  out: (text) => console.log(text),
  err: (text) => console.error(text),
});
