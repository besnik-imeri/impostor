import {
  expect,
  test,
  type Page,
  type Request,
  type Response,
  type WebSocket
} from "@playwright/test";

function requestStage(request: Request) {
  if (request.isNavigationRequest()) return "document";
  if (/^\/api\/rooms\/[^/]+\/session$/u.test(new URL(request.url()).pathname)) return "session";
}

function errorCode(message?: string) {
  return message?.match(/\bnet::ERR_[A-Z0-9_]+\b/u)?.[0] ?? "other";
}

// Record only stage timings and status codes. Never attach requests, messages, URLs or headers.
export async function reloadRoom(page: Page) {
  const startedAt = new Date().toISOString();
  const start = performance.now();
  const events: { stage: string; ms: number; result: string | number }[] = [];
  function record(stage: string, result: string | number) {
    if (events.length < 32)
      events.push({ stage, ms: Math.round(performance.now() - start), result });
  }

  function requested(request: Request) {
    const stage = requestStage(request);
    if (stage) record(stage, "requested");
  }
  function responded(response: Response) {
    const stage = requestStage(response.request());
    if (stage) record(stage, response.status());
  }
  function failed(request: Request) {
    const stage = requestStage(request);
    if (stage) record(stage, errorCode(request.failure()?.errorText));
  }

  const sockets: WebSocket[] = [];
  const closed = () => record("socket", "closed");
  const socketError = () => record("socket", "error");
  function created(socket: WebSocket) {
    // Vite can also open a development socket.
    if (!/^\/api\/rooms\/[^/]+\/socket$/u.test(new URL(socket.url()).pathname)) return;
    record("socket", "created");
    sockets.push(socket);
    socket.on("close", closed);
    socket.on("socketerror", socketError);
  }

  page.on("request", requested);
  page.on("response", responded);
  page.on("requestfailed", failed);
  page.on("websocket", created);
  try {
    const response = await page.reload();
    // Firefox exposes a revalidated document as 304. The session must still return fresh state.
    expect([200, 304]).toContain(response?.status());
    const protocol = await page.evaluate(
      () =>
        (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming)
          ?.nextHopProtocol
    );
    record("protocol", ["http/1.1", "h2", "h3"].includes(protocol) ? protocol : "unknown");
    await expect(page.locator(".connection-badge")).toContainText("Live");
    record("socket", "live");
    expect(events).toContainEqual(expect.objectContaining({ stage: "session", result: 200 }));
  } catch (error) {
    record("failure", errorCode(error instanceof Error ? error.message : undefined));
    throw error;
  } finally {
    page.off("request", requested);
    page.off("response", responded);
    page.off("requestfailed", failed);
    page.off("websocket", created);
    for (const socket of sockets) {
      socket.off("close", closed);
      socket.off("socketerror", socketError);
    }
    await test.info().attach("room-reload", {
      contentType: "application/json",
      body: JSON.stringify({ startedAt, viewport: page.viewportSize(), events })
    });
  }
}
