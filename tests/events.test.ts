import { expect, it, vi } from "vitest";
import type { Account } from "../src/account.js";
import { createAccounts } from "../src/accounts.js";
import { createApp } from "../src/app.js";
import { createHistory } from "../src/history.js";

const createEvents = () => {
  const history = createHistory({ write: () => {} });
  const listeners = { count: 0 };
  const app = createApp({
    accounts: createAccounts(
      { read: () => new Map<string, Account>(), write: () => {} },
      { pendingLifetime: Temporal.Duration.from({ hours: 1 }) },
    ),
    history: {
      ...history,
      listen: (listener) => {
        listeners.count += 1;
        const stop = history.listen(listener);
        return () => {
          listeners.count -= 1;
          stop();
        };
      },
    },
    invite: async () => {
      throw new Error("No invitation is asked for here");
    },
  });
  const open = async (headers: Record<string, string> = {}) => {
    const response = await app.request("/events", { headers });
    if (response.body === null) {
      throw new Error("The events have no body");
    }
    return { response, reader: response.body.pipeThrough(new TextDecoderStream()).getReader() };
  };
  return { history, listeners, open };
};

it("sends each line of the history as it is written, and stops listening once nobody reads", async () => {
  const { history, listeners, open } = createEvents();
  const { response, reader } = await open();
  expect(response.headers.get("Content-Type")).toBe("text/event-stream");

  history.append({ event: "revoked", username: "alice" });
  const [{ at, line }] = history.after(Temporal.Instant.fromEpochMilliseconds(0));
  expect((await reader.read()).value).toBe(`data: ${line}\nid: ${at.toString()}\n\n`);

  await reader.cancel();
  await vi.waitFor(() => expect(listeners.count).toBe(0));
});

it("sends what was written since the event that was got last first", async () => {
  const { history, open } = createEvents();
  history.append({ event: "revoked", username: "alice" });
  const [first] = history.after(Temporal.Instant.fromEpochMilliseconds(0));
  await new Promise((resolve) => setTimeout(resolve, 2));
  history.append({ event: "revoked", username: "bob" });

  const { reader } = await open({ "Last-Event-ID": first.at.toString() });
  expect((await reader.read()).value).toContain('"username":"bob"');
  await reader.cancel();
});

it("refuses an ID that is no moment", async () => {
  const { open } = createEvents();
  const { response, reader } = await open({ "Last-Event-ID": "nonsense" });

  expect(response.status).toBe(400);
  await reader.cancel();
});
