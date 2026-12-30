import { describe, expect, test } from "bun:test";
import {
  ensureIgnored,
  isEnvFile,
  stagesEnv,
  upsertEnv,
} from "../lib/dotenv.ts";
import { parseEnv } from "../lib/secrets.ts";

describe("secret-box .env helpers", () => {
  test("upsertEnv replaces the line, export form included, else appends", () => {
    expect(upsertEnv("", "A", "x")).toBe("A=x\n");
    expect(upsertEnv("A=1\nexport B=2\n", "B", "3")).toBe("A=1\nB=3\n");
    expect(upsertEnv("A=1", "C", "2")).toBe("A=1\nC=2\n");
  });

  test("a quoted value reads back the same in parseEnv and in `source .env`", () => {
    expect(upsertEnv("", "P", "a b #c")).toBe("P='a b #c'\n");
    for (const value of ["a b #c", "p$(id)`x`\\n", `it's "x" $HOME \\`]) {
      const text = upsertEnv("", "P", value);
      expect(parseEnv(text)).toEqual([{ name: "P", value }]);
      const sh = Bun.spawnSync([
        "bash",
        "-c",
        'eval "$0"; printf %s "$P"',
        text,
      ]);
      expect(sh.stdout.toString()).toBe(value);
    }
  });

  test("ensureIgnored appends .env once", () => {
    expect(ensureIgnored("node_modules")).toBe("node_modules\n.env\n");
    expect(ensureIgnored("")).toBe(".env\n");
    expect(ensureIgnored("dist\n.env*\n")).toBeNull();
  });

  test("isEnvFile and stagesEnv skip the example files", () => {
    expect(isEnvFile("/r/.env.local")).toBe(true);
    expect(isEnvFile("/r/.env.example")).toBe(false);
    expect(stagesEnv("git add .env")).toBe(true);
    expect(stagesEnv("git add .env.example src/")).toBe(false);
    expect(stagesEnv("cat .env && echo add")).toBe(false);
  });

  test.each([
    // The two real false positives of 2026-12-30.
    `git add -- tests/cutover-rehearsal && gh pr create --body "uses .env.production.example"`,
    `git -C /a/b worktree add -b fix/x ../x origin/main; grep -n '.env' README.md`,
    "git add .env.production.example .env.sample docs/.env.example.md",
    "git remote add up git@example.com:a/b.git && cat .env",
    "git add .envrc src/env.ts",
  ])("stagesEnv lets it through: %s", (command) => {
    expect(stagesEnv(command)).toBe(false);
  });

  test.each([
    "git add -f -- config/.env.local",
    "git add .env.example .env",
    "git add .env*",
    "git add .env.{local,example}",
    "git add prod.env",
    "git add \\\n  .env",
    `git -c user.name="Build Bot" add -f .env`,
    `bash -c "git add .env"`,
    "ls -a | grep .env | xargs git add",
    `f=.env; git add "$f"`,
    "git worktree add ../x && cp .env ../x && git -C ../x add .",
    "git worktree add -b fix '../R&D' && cp .env '../R&D/' && git -C '../R&D' add .",
    "git worktree add ../wt && cp .env ../wt/ && git -C ../wt stage -A",
    "git worktree add ../x\ngit add .env",
    "git -C worktree add .env",
    // Only a name that ends in the marker is an example.
    "git add -f .env.production.example.local",
    "git add -f .env.example.env",
    "git add prod.env.example.env",
    "git add -f .env.local.example.bak",
    "git add .env.distribution.local",
    // The same command writes the file, so the check at the commit misses it.
    "cp .env.example .env && git add -A && git commit -m x",
    "cp a apps/api/.env && git -C apps add api && git -C apps commit -m x",
    "cp a apps/api/.env && git add apps/* && git commit -m x",
    "cp a .env && git add -u && git commit -m x",
  ])("stagesEnv refuses: %s", (command) => {
    expect(stagesEnv(command)).toBe(true);
  });
});
