import { createApi } from "../server/api.mjs";
import { createServer } from "node:http";
import assert from "node:assert/strict";
export async function fixture(t, directory = ":memory:", factory = createApi) {
  const server = createServer((req, res) =>
    req.url.startsWith("/api/") ? api.handle(req, res) : api.reader(req, res),
  );
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const origin = "http://127.0.0.1:" + server.address().port;
  let api = factory({ origin, directory });
  function restart(path, build = createApi) {
    api.close();
    api = build({ origin, directory: path });
  }
  t.after(() => {
    server.close();
    api.close();
  });
  function client() {
    let cookie = "",
      binding = "";
    return async (
      path,
      method = "GET",
      data,
      expected = 200,
      overrides = {},
    ) => {
      const r = await fetch(origin + "/api/" + path, {
        method,
        headers: {
          "x-noesis": "1",
          "content-type": "application/json",
          "x-noesis-session": binding,
          cookie,
          origin,
          ...overrides,
        },
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      const value =
        r.headers.get("content-type") === "application/octet-stream"
          ? Buffer.from(await r.arrayBuffer())
          : await r.json();
      assert.equal(
        r.status,
        expected,
        method + " " + path + " " + (value?.message || r.status),
      );
      assert.equal(r.headers.get("cache-control"), "no-store");
      if (r.headers.has("set-cookie")) {
        const field = r.headers.get("set-cookie");
        assert.match(field, /HttpOnly; SameSite=Strict/);
        cookie = field.split(";")[0];
        binding = value.binding || "";
      }
      return value;
    };
  }

  return { client, origin, restart };
}
