// Exercise the Edge handler with the installed Supabase client and a fake transport.
// Every request is intercepted. No hosted users or credentials are involved.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";
import { runInNewContext } from "node:vm";

let handle;
let owner = true;
let denyInsert = false;
const events = [];
const env = {
  SUPABASE_URL: "https://local.invalid",
  SUPABASE_ANON_KEY: "local-public",
  SUPABASE_SERVICE_ROLE_KEY: "local-secret",
};
const transport = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  assert.equal(url.hostname, "local.invalid");
  const admin = req.headers.get("apikey") === "local-secret";
  const auth = req.headers.get("authorization");
  if (!admin) assert.equal(auth, "Bearer test-session");
  if (url.pathname === "/auth/v1/user")
    return Response.json({ id: "owner-id" });
  if (url.pathname === "/rest/v1/admin_users") {
    assert.equal(admin, false);
    if (req.method === "GET") {
      assert.equal(url.searchParams.get("role"), "eq.owner");
      assert.equal(url.searchParams.get("is_active"), "eq.true");
      assert.equal(url.searchParams.get("auth_user_id"), "eq.owner-id");
      return Response.json(owner ? [{ id: "owner" }] : []);
    }
    const data = await req.json();
    assert.equal(data.auth_user_id, "f84ef185-74b9-4b93-b01c-2157f732384e");
    assert.equal(data.email, "desk@example.test");
    assert.equal(data.role, "staff");
    assert.equal(data.password, undefined);
    events.push("insert");
    return denyInsert
      ? Response.json({ message: "denied" }, { status: 403 })
      : new Response(null, { status: 201 });
  }
  assert.equal(admin, true);
  if (url.pathname === "/auth/v1/admin/users" && req.method === "POST") {
    events.push("create");
    return Response.json({ id: "f84ef185-74b9-4b93-b01c-2157f732384e" });
  }
  if (
    url.pathname ===
      "/auth/v1/admin/users/f84ef185-74b9-4b93-b01c-2157f732384e" &&
    ["GET", "DELETE"].includes(req.method)
  ) {
    if (req.method === "DELETE") events.push("rollback");
    return Response.json({ id: "f84ef185-74b9-4b93-b01c-2157f732384e" });
  }
  throw Error("Unexpected request " + req.url);
};
const source = readFileSync("supabase/functions/manage-staff/index.ts", "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2023,
  },
}).outputText;
runInNewContext(code, {
  Deno: {
    env: { get: (k) => env[k] },
    serve: (fn) => {
      handle = fn;
    },
  },
  exports: {},
  Response,
  Request,
  require(name) {
    assert.equal(name, "npm:@supabase/supabase-js@2");
    return {
      createClient: (url, key, opts) =>
        createClient(url, key, {
          ...opts,
          global: { ...opts.global, fetch: transport },
        }),
    };
  },
});
const data = {
  email: "Desk@example.test",
  role: "staff",
  display_name: "Front Desk",
  password: "local-test-only",
};
async function send(body, authenticated = true) {
  return (
    await handle(
      new Request("https://local.invalid/manage-staff", {
        method: "POST",
        headers: authenticated ? { Authorization: "Bearer test-session" } : {},
        body: JSON.stringify(body),
      }),
    )
  ).status;
}
assert.equal(await send(data, false), 401);
owner = false;
assert.equal(await send(data), 403);
owner = true;
assert.equal(await send({ ...data, password: "short" }), 400);
assert.equal(await send({ ...data, role: "unknown" }), 400);
assert.deepEqual(events, []);
assert.equal(await send(data), 200);
assert.deepEqual(events, ["create", "insert"]);
denyInsert = true;
assert.equal(await send(data), 409);
assert.deepEqual(events, ["create", "insert", "create", "insert", "rollback"]);
console.log(
  "Staff function passed with local Auth and REST fixtures: authorization, validation, provisioning and rollback",
);
