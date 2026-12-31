import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Account } from "./account.ts";
import { createAdmin } from "./server.ts";
import { Store } from "./store.ts";

const { ADMIN_PORT = "4181", ADMIN_HOST = "localhost", ADMIN_ORIGIN = `http://localhost:${ADMIN_PORT}`, ADMIN_DATA, ADMIN_WEBSITE = "http://localhost:4180", ADMIN_PROXY } = process.env;
const folder = resolve(ADMIN_DATA ?? fileURLToPath(new URL("../data", import.meta.url)));
const account = new Account(folder);

if (process.argv[2] === "reset") {
  account.reset();
  console.log("The password is removed. Your settings are kept. Open the admin panel to choose a new password.");
} else {
  const origin = new URL(ADMIN_ORIGIN).origin;
  const own = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);
  if (!own && !origin.startsWith("https:")) throw new Error("ADMIN_ORIGIN must start with https://, because the password would travel unprotected");
  const store = new Store(folder);
  createAdmin({ account, store, origin, website: new URL(ADMIN_WEBSITE).origin, proxy: ADMIN_PROXY === "1" }).listen(Number(ADMIN_PORT), ADMIN_HOST, () => {
    console.log(`The admin panel runs at ${origin}`);
    console.log(`It publishes to ${store.published}`);
    if (!account.exists) {
      account.setupCode();
      console.log(`Choose your password first. The setup code is in ${account.codeFile}`);
    }
  });
}
