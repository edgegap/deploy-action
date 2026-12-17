// Deletes the short-lived registry credentials issued by login.mjs.
import * as core from "./core.mjs";
import { createClient, resolveOrigin } from "./edgegap.mjs";

const id = core.getState("credentials-id");
if (id) {
  try {
    const client = createClient({
      origin: resolveOrigin(core.getInput("api-url"), core.getInput("allow-custom-api-url") === "true"),
      token: core.getInput("api-token"),
    });
    await client.deleteCredentials(id);
    core.info("Deleted the short-lived registry credentials.");
  } catch (error) {
    core.warning(`Could not delete registry credentials ${id}: ${error.message}. They expire after 24 hours.`);
  }
}
