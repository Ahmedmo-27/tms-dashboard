import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "../../middleware";

const send = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  middleware(new NextRequest(`https://x.test${path}`, { method, headers }));

describe("one-time browser cache reset", () => {
  it.each(["/", "/login", "/dashboard/orders"])("clears old copies on a first visit to %s", (path) => {
    const response = send(path, { "sec-fetch-dest": "document" });
    expect(response.headers.get("Clear-Site-Data")).toBe('"cache"');
    expect(response.cookies.get("cache-reset")?.value).toBe("1");
  });

  it("makes an already-open tab reload, without marking it done", () => {
    const response = send("/dashboard/orders", { "sec-fetch-dest": "empty" });
    expect(response.status).toBe(409);
    expect(response.headers.get("Clear-Site-Data")).toBe('"cache"');
    expect(response.cookies.get("cache-reset")).toBeUndefined();
  });

  it.each([["/api/session", "GET"], ["/login", "POST"]])("leaves %s %s alone", (path, method) => {
    const response = send(path, { "sec-fetch-dest": "empty" }, method);
    expect(response.status).toBe(200);
    expect(response.headers.get("Clear-Site-Data")).toBeNull();
    expect(response.cookies.get("cache-reset")).toBeUndefined();
  });

  it("does nothing once the browser has been reset", () => {
    const response = send("/login", { cookie: "cache-reset=1", "sec-fetch-dest": "empty" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Clear-Site-Data")).toBeNull();
  });
});
