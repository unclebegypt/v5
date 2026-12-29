const { createClient } = require("@supabase/supabase-js");
const ts = require("typescript"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const actions = [];
let reject = false;
let offer;
const transport = async (url, opts) => {
  const path = new URL(url).pathname;
  if (path.includes("storage/v1/object/gallery/")) {
    actions.push("upload");
    return Response.json({ Key: "gallery/sample.png", Id: "sample" });
  }
  const body = opts.body && JSON.parse(opts.body);
  if (path.endsWith("/rest/v1/offers")) {
    if (opts.method === "GET") return Response.json([offer]);
    if (opts.method === "DELETE") {
      actions.push("delete");
      return Response.json({ photo_path: offer.photo_path });
    }
    actions.push(opts.method);
    assert.equal(body.photo_url, undefined);
    assert.equal(body.updated_at, undefined);
    if (opts.method === "PATCH")
      assert.equal(
        new URL(url).searchParams.get("updated_at"),
        "eq." + offer.updated_at,
      );
    if (reject) return Response.json([]);
    offer = { ...body, updated_at: new Date().toISOString() };
    return Response.json([{ id: offer.id }]);
  }
  if (path.endsWith("/rpc/save_gallery")) {
    actions.push("save");
    assert.equal(body.p_original[0].id, "old");
    assert.equal(body.p_items[0].file, undefined);
    assert.match(
      body.p_items[0].public_url,
      /storage\/v1\/object\/public\/gallery\//,
    );
    return reject
      ? Response.json(
          { message: "Gallery changed elsewhere", code: "P0001" },
          { status: 400 },
        )
      : new Response(null, { status: 204 });
  }
  if (path.endsWith("storage/v1/object/gallery") && opts.method === "DELETE") {
    if (body.prefixes[0].startsWith("offers/")) {
      actions.push(body.prefixes[0]);
      return Response.json([]);
    }
    actions.push(
      body.prefixes[0] === "old.png" ? "remove old" : "rollback new",
    );
    return Response.json([]);
  }
  throw Error("Unexpected request " + url);
};
const { outputText } = ts.transpileModule(
  fs.readFileSync("src/lib/adapters/supabaseAdapter.ts", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2023,
    },
  },
);
const mod = {};
vm.runInNewContext(outputText, {
  exports: mod,
  crypto,
  location: { pathname: "/ub-admin/" },
  require: (name) => {
    if (name === "../supabase")
      return { url: "https://stub.invalid", key: "local-only" };
    assert.equal(name, "@supabase/supabase-js");
    return {
      createClient: (url, key, opts) =>
        createClient(url, key, { ...opts, global: { fetch: transport } }),
    };
  },
});
(async () => {
  const save = () =>
    mod.supabaseAdapter.saveGallery(
      [{ id: "old", storage_path: "old.png" }],
      [{ id: "new", file: new File(["A"], "new.png", { type: "image/png" }) }],
    );
  await save();
  assert.deepEqual(actions, ["upload", "save", "remove old"]);
  actions.length = 0;
  reject = true;
  await assert.rejects(save(), /changed elsewhere/);
  assert.deepEqual(actions, ["upload", "save", "rollback new"]);
  const api = mod.supabaseAdapter;
  reject = false;
  actions.length = 0;
  const id = crypto.randomUUID();
  const file = new File(["image"], "example.png", { type: "image/png" });
  await api.saveOffer({ id }, file);
  assert.deepEqual(actions.splice(0), ["upload", "POST"]);
  const [initial] = await api.offers();
  assert.ok(initial.photo_url.endsWith("/gallery/" + initial.photo_path));
  assert.ok(initial.photo_path.startsWith("offers/" + id + "/"));
  await api.saveOffer(initial);
  assert.deepEqual(actions.splice(0), ["PATCH"]);
  const [current] = await api.offers();
  reject = true;
  await assert.rejects(api.saveOffer(current, file), /changed elsewhere/);
  assert.deepEqual(actions.splice(0, 2), ["upload", "PATCH"]);
  const rollback = actions.shift();
  assert.ok(rollback.startsWith("offers/" + id + "/"));
  assert.notEqual(rollback, initial.photo_path);
  reject = false;
  await api.saveOffer(current, file);
  assert.deepEqual(actions.splice(0), ["upload", "PATCH", initial.photo_path]);
  const replaced = offer.photo_path;
  await api.saveOffer(offer, null);
  assert.equal(offer.photo_path, null);
  assert.deepEqual(actions.splice(0), ["PATCH", replaced]);
  await api.saveOffer(offer, file);
  await api.removeOffer(id);
  assert.deepEqual(actions, ["upload", "PATCH", "delete", offer.photo_path]);
  console.log(
    "Supabase gallery and offer adapters passed local upload, save, cleanup and rollback tests",
  );
})();
