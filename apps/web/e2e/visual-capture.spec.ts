import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve, relative } from "node:path";

const repository = resolve(process.cwd(), "..", "..");
const visualRoot = resolve(repository, "output", "qualification", "visual");
const enabled = process.env.CAPTURE_VISUALS === "1";

test.describe("current-source visual evidence", () => {
  test.skip(!enabled, "Set CAPTURE_VISUALS=1 to capture current source.");

  test("captures the reference surfaces and complete playable states", async ({
    browser
  }, testInfo) => {
    test.skip(
      !["Desktop Chromium", "Mobile Chromium"].includes(testInfo.project.name),
      "The visual matrix uses the two Chromium viewport classes."
    );
    test.setTimeout(180_000);
    const mobile = testInfo.project.name === "Mobile Chromium";
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const identity = await sourceIdentity();
    const folder = resolve(
      visualRoot,
      `${new Date().toISOString().slice(0, 10)}-${identity.fingerprint.slice(0, 12)}`
    );
    await mkdir(folder, { recursive: true });
    const evidence: {
      state: string;
      viewport: { width: number; height: number };
      screenshot: string;
      fullPage: boolean;
    }[] = [];
    const capture = async (page: Page, state: string, fullPage = true) => {
      await page.evaluate(async () => document.fonts.ready);
      await page.evaluate(async () => {
        const visibleEagerImages = Array.from(document.images).filter((image) => {
          if (!image.closest(".arcade-landing") || image.loading === "lazy") return false;
          const bounds = image.getBoundingClientRect();
          return (
            bounds.width > 0 &&
            bounds.height > 0 &&
            bounds.bottom > 0 &&
            bounds.right > 0 &&
            bounds.top < innerHeight &&
            bounds.left < innerWidth
          );
        });
        await Promise.all(visibleEagerImages.map((image) => image.decode()));
      });
      if (fullPage)
        await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: "instant" }));
      const filename = `${mobile ? "mobile" : "desktop"}-${state}.png`;
      await page.screenshot({ path: resolve(folder, filename), animations: "disabled", fullPage });
      evidence.push({ state, viewport: page.viewportSize()!, screenshot: filename, fullPage });
    };

    const landingContext = await contextFor(browser, viewport, mobile);
    try {
      const landing = await landingContext.newPage();
      if (!mobile) await landing.setViewportSize({ width: 841, height: 1870 });
      await landing.goto("https://impostor.localhost/");
      await expect(landing.getByRole("heading", { name: "Impostor", exact: true })).toBeVisible();
      await capture(landing, mobile ? "landing-first-viewport" : "landing-reference-841", !mobile);
      if (mobile) await capture(landing, "landing-full");
      await landing.setViewportSize(viewport);
      await landing.goto("https://impostor.localhost/play");
      await expect(landing.getByLabel("Nickname")).toBeVisible();
      await capture(landing, "host-setup");
      await landing
        .getByRole("group", { name: "Choose setup flow" })
        .getByRole("button", { name: "Join game", exact: true })
        .click();
      await capture(landing, "join-setup");
    } finally {
      await landingContext.close();
    }

    for (const mode of ["accusation", "suspicion"] as const) {
      const contexts: BrowserContext[] = [];
      try {
        const players: { name: string; page: Page }[] = [];
        const hostContext = await contextFor(browser, viewport, mobile);
        contexts.push(hostContext);
        const host = await hostContext.newPage();
        await host.goto("https://impostor.localhost/play");
        await expect(host.getByLabel("Nickname")).toBeVisible();
        if (mode === "suspicion") await host.getByRole("button", { name: /^Suspicion/u }).click();
        if (!(await host.getByLabel("Rounds", { exact: true }).isVisible()))
          await host.getByText("Customize settings", { exact: true }).click();
        await host.getByLabel("Rounds", { exact: true }).fill("2");
        await host.getByLabel("Nickname").fill("Host");
        await host.getByRole("button", { name: "Create room", exact: true }).click();
        await expect(host.locator(".connection-badge")).toContainText("Live", { timeout: 15_000 });
        const code = await host.locator(".room-code").innerText();
        players.push({ name: "Host", page: host });
        for (const name of ["Blair", "Casey"]) {
          const context = await contextFor(browser, viewport, mobile);
          contexts.push(context);
          const page = await context.newPage();
          await page.goto(`https://impostor.localhost/play?room=${code}`);
          await page.getByLabel("Nickname").fill(name);
          await page.getByRole("button", { name: "Join room", exact: true }).click();
          await expect(page.locator(".connection-badge")).toContainText("Live", {
            timeout: 15_000
          });
          players.push({ name, page });
        }
        await expect(
          host.getByText("3 of 6 players joined · 0 ready", { exact: true })
        ).toBeVisible();
        await capture(host, `${mode}-lobby`);
        await host.getByRole("button", { name: "Invite friends", exact: true }).click();
        await expect(host.getByRole("img", { name: `QR code for room ${code}` })).toBeVisible();
        await capture(host, `${mode}-share-qr`, false);
        await host.keyboard.press("Escape");
        await hostContext.setOffline(true);
        await expect(host.getByRole("button", { name: "Ready up", exact: true })).toBeDisabled({
          timeout: 15_000
        });
        await capture(host, `${mode}-offline-recovery`);
        await hostContext.setOffline(false);
        await expect(host.locator(".connection-badge")).toContainText("Live", { timeout: 20_000 });
        for (const player of players)
          await player.page.getByRole("button", { name: "Ready up", exact: true }).click();
        await expect(host.getByRole("button", { name: "Start game", exact: true })).toBeEnabled();
        await host.getByRole("button", { name: "Start game", exact: true }).click();
        for (const player of players)
          await expect(
            player.page.getByRole("button", { name: "Show my role", exact: true })
          ).toBeEnabled();
        await capture(host, `${mode}-round-role-hidden`);

        let impostor: (typeof players)[number] | undefined;
        let civilian: (typeof players)[number] | undefined;
        for (const player of players) {
          await reveal(player.page);
          if (await player.page.getByText("You are the impostor", { exact: true }).isVisible())
            impostor = player;
          else civilian ??= player;
        }
        if (!impostor || !civilian)
          throw new Error("The live role matrix did not contain one impostor and a non-impostor.");
        await reveal(impostor.page);
        await capture(impostor.page, `${mode}-round-impostor`);
        await reveal(civilian.page);
        await capture(civilian.page, `${mode}-round-word`);
        await civilian.page.getByRole("button", { name: "Hide my role", exact: true }).click();

        if (mode === "suspicion") {
          await civilian.page.getByRole("button", { name: "Suspect", exact: true }).click();
          await capture(civilian.page, "suspicion-targets");
          await civilian.page
            .getByRole("group", { name: "Choose player to suspect" })
            .getByRole("button", { name: impostor.name, exact: true })
            .click();
          await expect(
            civilian.page.getByRole("dialog", { name: `Suspect ${impostor.name}?` })
          ).toBeVisible();
          await capture(civilian.page, "suspicion-confirmation", false);
          await civilian.page.getByRole("button", { name: "Lock suspicion", exact: true }).click();
          await expect(
            civilian.page.getByText(
              `Suspicion locked: ${impostor.name}. Non-impostors can still accuse.`,
              {
                exact: true
              }
            )
          ).toBeVisible();
          await capture(civilian.page, "suspicion-locked");
          await civilian.page.getByRole("button", { name: "Accuse", exact: true }).click();
        }
        await capture(civilian.page, `${mode}-accusation-targets`);
        await civilian.page
          .getByRole("group", { name: "Choose player to accuse" })
          .getByRole("button", { name: impostor.name, exact: true })
          .click();
        await expect(
          civilian.page.getByRole("dialog", { name: `Accuse ${impostor.name}?` })
        ).toBeVisible();
        await capture(civilian.page, `${mode}-accusation-confirmation`, false);
        await civilian.page
          .getByRole("button", { name: "Confirm accusation", exact: true })
          .click();
        await expect(host.getByRole("heading", { name: "The impostor was caught." })).toBeVisible();
        await capture(host, `${mode}-results`);
        await host.getByRole("button", { name: "Set up another game", exact: true }).click();
        await capture(host, `${mode}-reset-confirmation`, false);
        await host.keyboard.press("Escape");
        await host.getByText("Players and scores", { exact: true }).click();
        await host.getByRole("button", { name: "Remove Casey", exact: true }).click();
        await host
          .getByRole("dialog", { name: "Remove Casey?" })
          .getByRole("button", { name: "Remove player", exact: true })
          .click();
        const removedPage = players.find((player) => player.name === "Casey")!.page;
        await expect(
          removedPage.getByText("You were removed from the room.", { exact: true })
        ).toBeVisible();
        await capture(removedPage, `${mode}-terminal-removed`);
        await expect(host.getByRole("button", { name: "End room", exact: true })).toBeEnabled();
        await host.getByRole("button", { name: "End room", exact: true }).click();
        await host
          .getByRole("dialog", { name: "End room for everyone?" })
          .getByRole("button", { name: "End room", exact: true })
          .click();
        await expect(host.getByText("The host ended this room.", { exact: true })).toBeVisible();
        await capture(host, `${mode}-terminal-ended`);
      } finally {
        await Promise.all(contexts.map((context) => context.close()));
      }
    }
    await writeFile(
      resolve(folder, `${mobile ? "mobile" : "desktop"}-manifest.json`),
      JSON.stringify(
        {
          capturedAt: new Date().toISOString(),
          source: identity,
          project: testInfo.project.name,
          evidence,
          proof:
            "Real local Worker sessions; emulated viewport and browser interactions, not physical-device acceptance."
        },
        null,
        2
      )
    );
  });
});

function contextFor(
  browser: Browser,
  viewport: { width: number; height: number },
  mobile: boolean
) {
  return browser.newContext({
    viewport,
    ignoreHTTPSErrors: true,
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: "reduce"
  });
}

async function reveal(page: Page) {
  await page.bringToFront();
  const button = page.getByRole("button", { name: "Show my role", exact: true });
  if (await button.isVisible()) await button.click();
  await expect(page.locator(".secret-word")).toBeVisible();
}

async function sourceIdentity() {
  const hash = createHash("sha256");
  const files: string[] = [];
  const visit = async (directory: string) => {
    for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) =>
      a.name.localeCompare(b.name)
    )) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) await visit(path);
      else {
        const name = relative(repository, path).replaceAll("\\", "/");
        files.push(name);
        hash.update(name);
        hash.update(await readFile(path));
      }
    }
  };
  for (const directory of [
    "apps/web/src",
    "apps/web/public",
    "apps/worker/src",
    "packages/domain/src"
  ])
    await visit(resolve(repository, directory));
  for (const name of ["apps/web/index.html", "apps/web/package.json", "pnpm-lock.yaml"]) {
    files.push(name);
    hash.update(name);
    hash.update(await readFile(resolve(repository, name)));
  }
  let head = "unavailable";
  try {
    head = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: repository,
      encoding: "utf8",
      windowsHide: true
    }).trim();
  } catch {
    /* The content fingerprint remains usable without Git. */
  }
  return { head, fingerprint: hash.digest("hex"), files };
}
