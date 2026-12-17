import { test } from "node:test";
import assert from "node:assert/strict";
import { login } from "../src/login.mjs";

test("login issues short-lived credentials, logs docker in and saves the id for cleanup", async () => {
  const calls = {};
  const client = {
    ensureRegistry: async () => ({ registry_host: "registry.edgegap.com", project: "proj" }),
    issueCredentials: async (label) => ((calls.label = label), { id: "cred-1", username: "robot$x", secret: "secret" }),
  };
  const out = { output: "", state: "" };
  const { mkdtempSync, readFileSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(`${tmpdir()}/login-`);
  const env = { "INPUT_API-TOKEN": "t", GITHUB_OUTPUT: `${dir}/out`, GITHUB_STATE: `${dir}/state`, GITHUB_REPOSITORY: "o/r", GITHUB_RUN_ID: "7" };
  writeFileSync(env.GITHUB_OUTPUT, "");
  writeFileSync(env.GITHUB_STATE, "");
  await login(env, { client, dockerLogin: async (host, user, pass) => Object.assign(calls, { host, user, pass }) });
  assert.deepEqual([calls.host, calls.user, calls.pass, calls.label], ["registry.edgegap.com", "robot$x", "secret", "github-o/r-7"]);
  assert.match(readFileSync(env.GITHUB_STATE, "utf8"), /credentials-id<<[^\n]+\ncred-1\n/);
  assert.match(readFileSync(env.GITHUB_OUTPUT, "utf8"), /image-prefix<<[^\n]+\nregistry.edgegap.com\/proj\n/);
  void out;
});
