import { test } from "@playwright/test";

test.beforeEach(({ page }) => {
  page.on("crash", () => console.log("CRASH", test.info().title));
});
