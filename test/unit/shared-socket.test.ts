import { beforeEach, describe, expect, it, vi } from "vitest";

type Fn = (...args: unknown[]) => void;
class FakeSocket {
  connected = false;
  handlers = new Map<string, Set<Fn>>();
  disconnect = vi.fn(() => void (this.connected = false));
  emit = vi.fn();
  on(e: string, f: Fn) {
    if (!this.handlers.has(e)) this.handlers.set(e, new Set());
    this.handlers.get(e)!.add(f);
  }
  off(e: string, f: Fn) {
    this.handlers.get(e)?.delete(f);
  }
  fire(e: string, ...args: unknown[]) {
    if (e === "connect") this.connected = true;
    [...(this.handlers.get(e) ?? [])].forEach((f) => f(...args));
  }
}
const sockets: FakeSocket[] = [];
const io = vi.fn((_url: string, _options: { auth: (send: Fn) => void }) => {
  const socket = new FakeSocket();
  sockets.push(socket);
  return socket;
});
vi.mock("socket.io-client", () => ({ io }));
vi.mock("@/lib/client-token", () => ({ getClientToken: async () => "session-token" }));

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_TMS_API_URL = "http://localhost:5000";
});
import { createTmsSocket } from "@/lib/socket";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createTmsSocket", () => {
  beforeEach(() => {
    sockets.length = 0;
    io.mockClear();
  });

  it("shares one connection and closes it with its last user", async () => {
    const first = createTmsSocket();
    const second = createTmsSocket();
    const onScan = vi.fn();
    const onScanToo = vi.fn();
    first.on("scan", onScan);
    second.on("scan", onScanToo);
    await settle();
    expect(io).toHaveBeenCalledTimes(1);
    sockets[0].fire("scan", 1);

    first.disconnect();
    first.disconnect();
    sockets[0].fire("scan", 2);
    expect(onScan).toHaveBeenCalledTimes(1);
    expect(onScanToo).toHaveBeenCalledTimes(2);
    expect(sockets[0].disconnect).not.toHaveBeenCalled();

    second.disconnect();
    expect(sockets[0].disconnect).toHaveBeenCalledTimes(1);
    createTmsSocket().disconnect();
  });

  it("tells a late joiner it is connected, once", async () => {
    const first = createTmsSocket();
    await settle();
    sockets[0].fire("connect");
    const late = createTmsSocket();
    const onConnect = vi.fn();
    late.on("connect", onConnect);
    await settle();
    expect(onConnect).toHaveBeenCalledTimes(1);
    expect(late.connected).toBe(true);
    first.disconnect();
    late.disconnect();
  });

  it("does not connect when everyone left before the library arrived", async () => {
    createTmsSocket().disconnect();
    await settle();
    expect(io).not.toHaveBeenCalled();
  });

  it("signs in with the session token, or the one given", async () => {
    const own = createTmsSocket();
    await settle();
    const send = vi.fn();
    io.mock.calls[0][1].auth(send);
    await settle();
    expect(send).toHaveBeenCalledWith({ token: "session-token" });
    own.disconnect();
    const coach = createTmsSocket("coach-token");
    await settle();
    io.mock.calls[1][1].auth(send);
    await settle();
    expect(send).toHaveBeenLastCalledWith({ token: "coach-token" });
    coach.disconnect();
  });
});
