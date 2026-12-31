import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { reloadRoom } from "./reload-diagnostics";

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page)).toEqual([]);
});

test("dark arcade presentation ignores an old light preference", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("impostor-theme:v1", "light");
    localStorage.setItem("impostor-theme", "light");
  });
  await page.goto("/play");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: /Switch to .* theme/u })).toHaveCount(0);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("landing previews are truthful and a mode selection reaches setup", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Impostor", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lobby preview" })).toBeVisible();
  await expect(page.getByText("12345 PTS")).toHaveCount(0);
  for (const button of await page
    .locator(".arcade-cabinet__deck .arcade-button, .arcade-ready__actions .arcade-button")
    .all()) {
    expect(
      await button.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))
    ).toBeGreaterThanOrEqual(10);
    expect(await button.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
      true
    );
  }
  expect(
    await page
      .locator(".arcade-hero-copy")
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))
  ).toBeGreaterThanOrEqual(13);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
  ).toBe(true);
  const suspicion = page.getByRole("button", { name: /Suspicion/u });
  await suspicion.click();
  await expect(suspicion).toHaveAttribute("aria-pressed", "true");
  await page
    .locator(".arcade-ready__actions")
    .getByRole("link", { name: /Host game/u })
    .click();
  await expect(page.getByRole("button", { name: /^Suspicion/u })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(page.getByRole("button", { name: /Reverse Psychology|Quick play/iu })).toHaveCount(
    0
  );
});

test("legacy invites and setup failures keep an actionable join flow", async ({ page }) => {
  await page.goto("/?room=ABC123");
  await expect(page).toHaveURL(/\/play\?room=ABC123/u);
  await expect(page.getByLabel("Room code", { exact: true })).toHaveValue("ABC123");
  await page.route("**/api/rooms/ABC123/join", (route) =>
    route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({
        code: "NOT_FOUND",
        message: "That room was not found. Check the code."
      })
    })
  );
  await page.getByLabel("Nickname").fill("Casey");
  await page.getByRole("button", { name: "Join room", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Check the code");
  await expect(page.getByRole("button", { name: "Join room", exact: true })).toBeEnabled();
});

test("responsive setup, help and privacy remain accessible", async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/play");
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
      )
      .toBe(true);
  }
  await page.locator(".game-header").getByRole("button", { name: "How to play" }).click();
  const help = page.getByRole("dialog", { name: "How to play" });
  await expect(help).toBeVisible();
  await expect(help).toContainText("A confirmed accusation ends the round immediately");
  await page.keyboard.press("Escape");
  await expect(help).toBeHidden();
  await expect(
    page.locator(".game-header").getByRole("button", { name: "How to play" })
  ).toBeFocused();
  const privacyButton = page.getByRole("button", { name: "Privacy", exact: true });
  await privacyButton.click();
  const privacy = page.getByRole("dialog", { name: "Privacy and room data" });
  await expect(privacy).toContainText("24 hours");
  await page.keyboard.press("Tab");
  await expect(privacy.getByRole("link", { name: "Report a problem on GitHub" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(privacyButton).toBeFocused();
});

test("the release footer reflows at 320px with doubled text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/play");
  const footer = page.locator(".app-footer");
  await expect(footer).toBeVisible();
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = "32px";
    await document.fonts.ready;
  });
  expect(await footer.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
});

test("nickname guidance explains disabled setup and navigation keeps touch-sized targets", async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/play");
  await expect(page.getByText("Enter a nickname of 2–24 characters to continue.")).toBeVisible();
  await expect(page.getByLabel("Nickname")).toHaveAccessibleDescription(
    "2–24 characters. Use a name your group recognizes."
  );
  await page.getByLabel("Nickname").fill(" ");
  await expect(page.getByLabel("Nickname")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Enter at least 2 non-space characters.")).toBeVisible();
  await page.getByLabel("Nickname").fill("Host");
  const create = page.getByRole("button", { name: "Create room", exact: true });
  await expect(create).toBeEnabled();
  const bounds = await create.boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(844);
  for (const selector of [".game-brand", ".home-link"]) {
    const box = await page.locator(selector).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
  }
  await create.hover();
  expect(
    await create.evaluate((element) => {
      const style = getComputedStyle(element);
      const luminance = (value: string) =>
        value
          .match(/[\d.]+/gu)!
          .slice(0, 3)
          .map(Number)
          .map((channel) => {
            const normalized = channel / 255;
            return normalized <= 0.04045
              ? normalized / 12.92
              : ((normalized + 0.055) / 1.055) ** 2.4;
          })
          .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index]!, 0);
      const foreground = luminance(style.color);
      const background = luminance(style.backgroundColor);
      return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
    })
  ).toBeGreaterThanOrEqual(4.5);
});

test("create failure restores the form without inventing a room", async ({ page }) => {
  await page.route("**/api/rooms", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "Room service unavailable. Try again." })
    })
  );
  await page.goto("/play");
  await page.getByLabel("Nickname").fill("Host");
  await page.getByRole("button", { name: "Create room" }).click();
  await expect(page.getByRole("alert")).toContainText("Room service unavailable");
  await expect(page.getByRole("button", { name: "Create room" })).toBeEnabled();
  await expect(page.locator(".room-code")).toHaveCount(0);
});

test("a complete accusation round protects roles and confirms the final action", async ({
  browser,
  page
}) => {
  const group = await createGroup(browser, page);
  try {
    await group.start();
    for (const player of group.players)
      await expect(player.page.getByRole("heading", { name: /Round 1/u })).toBeFocused();
    for (const player of group.players)
      await expect(player.page.getByText("You are the impostor", { exact: true })).toHaveCount(0);
    const impostor = await revealRoles(group.players);
    const accuser = group.players.find((player) => player.name !== impostor.name)!;
    await accuser.page.getByRole("button", { name: "Hide my role" }).click();
    await expect(accuser.page.getByText("Your secret word", { exact: true })).toHaveCount(0);
    const target = accuser.page
      .getByRole("group", { name: "Choose player to accuse" })
      .getByRole("button", { name: impostor.name, exact: true });
    await target.click();
    const dialog = accuser.page.getByRole("dialog", { name: `Accuse ${impostor.name}?` });
    await expect(dialog).toBeVisible();
    await accuser.page.keyboard.press("Escape");
    await expect(target).toBeFocused();
    await target.click();
    await dialog.getByRole("button", { name: "Confirm accusation" }).click();
    for (const player of group.players)
      await expect(
        player.page.getByRole("heading", { name: "The impostor was caught." })
      ).toBeVisible();
    for (const player of group.players)
      await expect(
        player.page.getByRole("heading", { name: "Round complete", exact: true })
      ).toBeFocused();
    await expect(page.getByRole("button", { name: "Next round" })).toBeEnabled();
    await page.getByRole("button", { name: "Set up another game" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Return to lobby" }).click();
    await expect(page.getByRole("heading", { name: "Gather the suspects." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ready up", exact: true })).toBeEnabled();
  } finally {
    await group.close();
  }
});

test("suspicion requires confirmation and remains locked after a refresh", async ({
  browser,
  page
}) => {
  const group = await createGroup(browser, page, "suspicion");
  try {
    await group.start();
    const impostor = await revealRoles(group.players);
    const player = group.players.find((item) => item.name !== impostor.name)!;
    await player.page.getByRole("button", { name: "Suspect", exact: true }).click();
    await player.page
      .getByRole("group", { name: "Choose player to suspect" })
      .getByRole("button", { name: impostor.name, exact: true })
      .click();
    const confirm = player.page.getByRole("dialog", { name: `Suspect ${impostor.name}?` });
    await expect(confirm).toContainText("cannot change it");
    await confirm.getByRole("button", { name: "Lock suspicion" }).click();
    await expect(
      player.page.getByText(`Suspicion locked: ${impostor.name}. Non-impostors can still accuse.`)
    ).toBeVisible();
    const publicGuess = [`${player.name} suspects ${impostor.name}`];
    for (const seat of group.players)
      await expect(seat.page.locator(".room-suspicions li")).toHaveText(publicGuess);
    await reloadRoom(player.page);
    for (const seat of group.players)
      await expect(seat.page.locator(".room-suspicions li")).toHaveText(publicGuess);
    await expect(player.page.getByRole("button", { name: "Show my role" })).toBeEnabled();
    await player.page.getByRole("button", { name: "Suspect", exact: true }).click();
    await expect(
      player.page
        .getByRole("group", { name: "Choose player to suspect" })
        .getByRole("button")
        .first()
    ).toBeDisabled();
    await player.page.getByRole("button", { name: "Accuse", exact: true }).click();
    await expect(
      player.page
        .getByRole("group", { name: "Choose player to accuse" })
        .getByRole("button")
        .first()
    ).toBeEnabled();
  } finally {
    await group.close();
  }
});

test("network recovery preserves the seat and disables actions while offline", async ({
  page,
  context
}) => {
  const code = await hostRoom(page);
  const seat = await page.evaluate(() => sessionStorage.getItem("impostor.room-session"));
  await context.setOffline(true);
  await expect(page.getByRole("button", { name: "Ready up", exact: true })).toBeDisabled({
    timeout: 15_000
  });
  await context.setOffline(false);
  await expect(page.locator(".connection-badge")).toContainText("Live", { timeout: 20_000 });
  await expect(page.locator(".room-code")).toHaveText(code);
  expect(await page.evaluate(() => sessionStorage.getItem("impostor.room-session"))).toBe(seat);
  await expect(page.getByRole("button", { name: "Ready up", exact: true })).toBeEnabled();
});

test("removal cancels the unfinished round and gives the removed player a useful exit", async ({
  browser,
  page
}) => {
  const group = await createGroup(browser, page);
  try {
    await group.start();
    await page.getByText("Players and scores", { exact: true }).click();
    await page.getByRole("button", { name: "Remove Casey", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Remove Casey?" })
      .getByRole("button", { name: "Remove player" })
      .click();
    await expect(
      group.players[2]!.page.getByText("You were removed from the room.", { exact: true })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Gather the suspects." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start game", exact: true })).toBeDisabled();
  } finally {
    await group.close();
  }
});

test("intentional host departure transfers authority and room ending reaches everyone", async ({
  browser,
  page
}) => {
  const group = await createGroup(browser, page);
  try {
    await page.getByRole("button", { name: "Leave room", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Leave this room?" })
      .getByRole("button", { name: "Leave room", exact: true })
      .click();
    await expect(page.getByText("You left the room.", { exact: true })).toBeVisible();
    const successor = group.players[1]!.page;
    await expect(successor.getByRole("button", { name: "End room", exact: true })).toBeEnabled();
    await successor.getByRole("button", { name: "End room", exact: true }).click();
    await successor
      .getByRole("dialog")
      .getByRole("button", { name: "End room", exact: true })
      .click();
    await expect(
      group.players[2]!.page.getByText("The host ended this room.", { exact: true })
    ).toBeVisible();
  } finally {
    await group.close();
  }
});

test("clipboard failure exposes a selectable real invite link and QR", async ({ page }) => {
  const code = await hostRoom(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("denied")) }
    });
  });
  await page.getByRole("button", { name: "Invite friends" }).click();
  await expect(page.getByRole("img", { name: `QR code for room ${code}` })).toBeVisible();
  await page.getByRole("button", { name: "Copy join link" }).click();
  await expect(
    page.getByText("Select and copy the link above, or share the room code.")
  ).toBeVisible();
  await expect(page.getByLabel("Join link")).toBeFocused();
  await expect(page.getByLabel("Join link")).toHaveValue(new RegExp(`/play\\?room=${code}$`, "u"));
});

test("a timer expiry finishes a one-round game and supports a rematch", async ({
  browser,
  page
}) => {
  test.setTimeout(70_000);
  const group = await createGroup(browser, page, "accusation", 1, 30);
  try {
    await group.start();
    await expect(page.getByRole("heading", { name: "Game complete" })).toBeVisible({
      timeout: 40_000
    });
    await expect(page.getByRole("heading", { name: "The impostor got away." })).toBeVisible();
    await page.getByRole("button", { name: "Set up another game" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Return to lobby" }).click();
    await expect(page.getByRole("heading", { name: "Gather the suspects." })).toBeVisible();
  } finally {
    await group.close();
  }
});

test("an unacknowledged action is reconciled after reconnect and never replayed", async ({
  page
}) => {
  await page.clock.install();
  const room = {
    code: "MOCK01",
    phase: "lobby",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    config: {
      mode: "accusation",
      categoryId: "everyday",
      maxPlayers: 6,
      roundCount: 3,
      roundDurationSeconds: 120
    },
    players: [
      {
        id: "player_mock",
        nickname: "Host",
        avatar: "pixel-panda",
        color: "#276ef1",
        isHost: true,
        ready: false,
        connected: true,
        score: 0
      }
    ]
  };
  const player = { playerId: "player_mock", isHost: true };
  const commands: string[] = [];
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "impostor.room-session",
      JSON.stringify({ code: "MOCK01", playerId: "player_mock" })
    )
  );
  await page.route("**/api/rooms/MOCK01/session", (route) =>
    route.fulfill({ json: { room, player } })
  );
  await page.routeWebSocket(/\/api\/rooms\/MOCK01\/socket/u, (socket) => {
    socket.send(JSON.stringify({ type: "room.snapshot", payload: room }));
    socket.send(JSON.stringify({ type: "private.snapshot", payload: player }));
    socket.onMessage((raw) => {
      const command = JSON.parse(String(raw)) as { type: string };
      if (command.type === "client.heartbeat")
        socket.send(JSON.stringify({ type: "heartbeat.ack", payload: { serverTime: Date.now() } }));
      else {
        commands.push(command.type);
        room.players[0]!.ready = true;
        socket.send(JSON.stringify({ type: "room.snapshot", payload: room }));
        // The server performed the action, but its acknowledgement never arrives.
      }
    });
  });
  await page.goto("/play");
  await page.getByRole("button", { name: "Ready up", exact: true }).click();
  await expect(page.getByRole("button", { name: "Not ready", exact: true })).toBeDisabled();
  await page.clock.fastForward(11_000);
  await expect(page.getByRole("button", { name: "Not ready", exact: true })).toBeEnabled();
  expect(commands).toEqual(["player.ready.set"]);
  await expect(page.locator(".room-code")).toHaveText("MOCK01");
});

test("an incompatible stored session ends recovery with a refresh action", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "impostor.room-session",
      JSON.stringify({ code: "OLD001", playerId: "player_mock" })
    )
  );
  await page.route("**/api/rooms/OLD001/session", (route) =>
    route.fulfill({
      status: 426,
      json: { code: "CLIENT_UPDATE_REQUIRED", message: "Refresh the game to continue." }
    })
  );
  await page.goto("/play");
  await expect(page.getByText("A game update is ready.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh game", exact: true })).toBeEnabled();
  expect(await page.evaluate(() => sessionStorage.getItem("impostor.room-session"))).toBeNull();
});

test("hidden roles have equivalent actions and private eligibility stays server enforced", async ({
  browser,
  page
}) => {
  const group = await createGroup(browser, page, "suspicion");
  try {
    await group.start();
    const descriptions: string[] = [];
    for (const player of group.players) {
      descriptions.push(await player.page.locator(".action-description").innerText());
      await expect(
        player.page
          .getByRole("group", { name: "Choose player to accuse" })
          .getByRole("button")
          .first()
      ).toBeEnabled();
    }
    expect(new Set(descriptions).size).toBe(1);
    const impostor = await revealRoles(group.players);
    for (const player of group.players) {
      const hide = player.page.getByRole("button", { name: "Hide my role", exact: true });
      if (await hide.isVisible()) await hide.click();
      await expect(player.page.locator(".secret-word")).toHaveCount(0);
      await expect(
        player.page
          .getByRole("group", { name: "Choose player to accuse" })
          .getByRole("button")
          .first()
      ).toBeEnabled();
    }
    const target = group.players.find((player) => player.name !== impostor.name)!;
    await impostor.page
      .getByRole("group", { name: "Choose player to accuse" })
      .getByRole("button", { name: target.name, exact: true })
      .click();
    await impostor.page.getByRole("button", { name: "Confirm accusation", exact: true }).click();
    await expect(impostor.page.getByRole("alert")).toContainText(
      "That accusation was not accepted"
    );
    await expect(impostor.page.locator(".secret-word")).toHaveCount(0);
    for (const player of group.players)
      await expect(player.page.getByRole("heading", { name: /Round 1/u })).toBeVisible();
    const civilian = group.players.find((player) => player.name !== impostor.name)!;
    for (const width of [320, 390, 720]) {
      await civilian.page.setViewportSize({ width, height: 900 });
      await civilian.page.evaluate(() => {
        document.documentElement.style.fontSize = "32px";
      });
      await expect
        .poll(() =>
          civilian.page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth + 1
          )
        )
        .toBe(true);
    }
    await civilian.page.evaluate(() => {
      document.documentElement.style.fontSize = "16px";
    });
    await civilian.page
      .getByRole("group", { name: "Choose player to accuse" })
      .getByRole("button", { name: impostor.name, exact: true })
      .click();
    await civilian.page.getByRole("button", { name: "Confirm accusation", exact: true }).click();
    await expect(
      civilian.page.getByRole("heading", { name: "Round complete", exact: true })
    ).toBeFocused();
    for (const width of [320, 390, 720]) {
      await civilian.page.setViewportSize({ width, height: 900 });
      await civilian.page.evaluate(() => {
        document.documentElement.style.fontSize = "32px";
      });
      await expect
        .poll(() =>
          civilian.page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth + 1
          )
        )
        .toBe(true);
    }
  } finally {
    await group.close();
  }
});

test("a same-browser invite resumes the existing cookie seat and replaces the prior controller", async ({
  page,
  context
}) => {
  const code = await hostRoom(page);
  // Reload so the old controller starts with a stored invite seat. A replacement
  // must remain terminal instead of silently probing its cookie and taking over.
  await reloadRoom(page);
  const replacement = await context.newPage();
  try {
    await replacement.goto(`https://impostor.localhost/play?room=${code}`);
    await expect(replacement.locator(".connection-badge")).toContainText("Live");
    await expect(replacement.locator(".room-code")).toHaveText(code);
    await expect(replacement.locator(".player-list > li")).toHaveCount(1);
    await expect(
      page.getByText("This room is open in another tab.", { exact: true })
    ).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(replacement.getByRole("button", { name: "Ready up", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Back to setup", exact: true })).toBeVisible();
  } finally {
    await replacement.close();
  }
});

test("foreground recovery immediately replaces a stale open socket but preserves a healthy one", async ({
  page
}) => {
  await page.clock.install();
  const room = {
    code: "STALE1",
    phase: "lobby",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    config: {
      mode: "accusation",
      categoryId: "everyday",
      maxPlayers: 6,
      roundCount: 3,
      roundDurationSeconds: 120
    },
    players: [
      {
        id: "player_stale",
        nickname: "Host",
        avatar: "pixel-panda",
        color: "#276ef1",
        isHost: true,
        ready: false,
        connected: true,
        score: 0
      }
    ]
  };
  const player = { playerId: "player_stale", isHost: true };
  let connections = 0;
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "impostor.room-session",
      JSON.stringify({ code: "STALE1", playerId: "player_stale" })
    )
  );
  await page.route("**/api/rooms/STALE1/session", (route) =>
    route.fulfill({ json: { room, player } })
  );
  await page.routeWebSocket(/\/api\/rooms\/STALE1\/socket/u, (socket) => {
    connections++;
    const connection = connections;
    socket.send(JSON.stringify({ type: "room.snapshot", payload: room }));
    socket.send(JSON.stringify({ type: "private.snapshot", payload: player }));
    let firstHeartbeat = true;
    socket.onMessage((raw) => {
      if (
        (JSON.parse(String(raw)) as { type: string }).type === "client.heartbeat" &&
        (firstHeartbeat || connection > 1)
      ) {
        socket.send(JSON.stringify({ type: "heartbeat.ack", payload: { serverTime: Date.now() } }));
        firstHeartbeat = false;
      }
    });
  });
  await page.goto("/play");
  await expect(page.locator(".connection-badge")).toContainText("Live");
  const initial = connections;
  await page.clock.fastForward(31_000);
  expect(connections).toBe(initial);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => connections).toBe(initial + 1);
  await expect(page.locator(".connection-badge")).toContainText("Live");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(connections).toBe(initial + 1);
});

test("a new invite asks before leaving an existing room", async ({ page }) => {
  const oldCode = await hostRoom(page);
  await page.goto("/play?room=NEW001");
  const decision = page.getByRole("dialog", { name: "You already have a room" });
  await expect(decision).toContainText(oldCode);
  await expect(decision).toContainText("NEW001");
  await decision.getByRole("button", { name: "Stay in current room" }).click();
  await expect(page.locator(".room-code")).toHaveText(oldCode);
  await expect(page).toHaveURL(new RegExp(`room=${oldCode}$`, "u"));
});

async function hostRoom(
  page: Page,
  mode = "accusation",
  rounds = 3,
  duration = 120
): Promise<string> {
  await page.goto("/play");
  await expect(page.getByLabel("Nickname")).toBeVisible();
  if (mode === "suspicion") await page.getByRole("button", { name: /^Suspicion/u }).click();
  if (!(await page.getByLabel("Rounds", { exact: true }).isVisible()))
    await page.getByText("Customize settings", { exact: true }).click();
  await page.getByLabel("Rounds", { exact: true }).fill(String(rounds));
  await page.getByLabel("Round seconds", { exact: true }).fill(String(duration));
  await page.getByLabel("Nickname").fill("Host");
  await page.getByRole("button", { name: "Create room" }).click();
  await expect(page.locator(".connection-badge")).toContainText("Live", { timeout: 15_000 });
  return page.locator(".room-code").innerText();
}

interface Player {
  name: string;
  page: Page;
}
async function createGroup(
  browser: Browser,
  page: Page,
  mode = "accusation",
  rounds = 3,
  duration = 120
) {
  const code = await hostRoom(page, mode, rounds, duration);
  const contexts: BrowserContext[] = [];
  const players: Player[] = [{ name: "Host", page }];
  for (const name of ["Blair", "Casey"]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      ignoreHTTPSErrors: true
    });
    contexts.push(context);
    const guest = await context.newPage();
    await guest.goto(`https://impostor.localhost/play?room=${code}`);
    await guest.getByLabel("Nickname").fill(name);
    await guest.getByRole("button", { name: "Join room", exact: true }).click();
    await expect(guest.locator(".connection-badge")).toContainText("Live", { timeout: 15_000 });
    players.push({ name, page: guest });
  }
  return {
    code,
    players,
    close: () => Promise.all(contexts.map((context) => context.close())),
    start: async () => {
      for (const player of players)
        await player.page.getByRole("button", { name: "Ready up", exact: true }).click();
      await expect(page.getByRole("button", { name: "Start game", exact: true })).toBeEnabled();
      await page.getByRole("button", { name: "Start game", exact: true }).click();
      for (const player of players)
        await expect(player.page.getByRole("heading", { name: /Round 1/u })).toBeVisible();
    }
  };
}

async function revealRoles(players: Player[]): Promise<Player> {
  let impostor: Player | undefined;
  for (const player of players) {
    await expect(player.page.getByRole("button", { name: "Show my role" })).toBeEnabled();
    await player.page.getByRole("button", { name: "Show my role" }).click();
    if (await player.page.getByText("You are the impostor", { exact: true }).isVisible())
      impostor = player;
  }
  if (!impostor) throw new Error("No impostor role was delivered to the three players.");
  return impostor;
}
