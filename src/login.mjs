// edgegap/deploy-action/login: short-lived registry credentials from the API token, then docker login.
// The post step (login-post.mjs) deletes the credentials when the job ends.
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import * as core from "./core.mjs";
import { createClient, resolveOrigin } from "./edgegap.mjs";

export function dockerLogin(host, username, password) {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", ["login", host, "--username", username, "--password-stdin"], { stdio: ["pipe", "inherit", "inherit"] });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`docker login exited with code ${code}`))));
    child.stdin.end(password);
  });
}

export async function login(env = process.env, deps = {}) {
  const token = core.getInput("api-token", env);
  if (!token) throw new Error("Input api-token is required.");
  const origin = resolveOrigin(core.getInput("api-url", env), core.getInput("allow-custom-api-url", env) === "true");
  const client = deps.client ?? createClient({ origin, token });
  const registry = await client.ensureRegistry();
  const label = core.getInput("label", env) || `github-${env.GITHUB_REPOSITORY ?? "action"}-${env.GITHUB_RUN_ID ?? "run"}`.slice(0, 60);
  const credentials = await client.issueCredentials(label);
  // Saved first so the post step deletes the credentials even if docker login fails.
  core.saveState("credentials-id", String(credentials.id), env);
  core.setSecret(credentials.secret);
  await (deps.dockerLogin ?? dockerLogin)(registry.registry_host, credentials.username, credentials.secret);
  core.setOutput("registry", registry.registry_host, env);
  core.setOutput("project", registry.project, env);
  core.setOutput("image-prefix", `${registry.registry_host}/${registry.project}`, env);
  core.info(`Logged in to ${registry.registry_host} (project ${registry.project}) with short-lived credentials.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await login();
  } catch (error) {
    core.error(error.message);
    process.exitCode = 1;
  }
}
