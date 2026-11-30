// Profile screens ask once more after a temporary failure, and never repeat a save.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (name) => fs.readFileSync(path.join(__dirname, "..", "assets", "profile", name), "utf8");

function common(answers) {
  const calls = [];
  const window = { setTimeout: (fn) => fn(), clearTimeout() {} };
  const fetch = (url, init) => {
    calls.push(init.method || "GET");
    const next = answers.shift();
    return next === "offline" ? Promise.reject(new Error("offline"))
      : Promise.resolve({ status: next, headers: {}, json: () => Promise.resolve({ n: calls.length }) });
  };
  vm.runInNewContext(read("common.js"), { window, document: {}, navigator: {}, fetch, Promise, Set });
  return { PF: window.PF, calls };
}

for (const failure of [502, 503, 504, "offline"]) {
  test(`a read is asked once more after ${failure}`, async () => {
    const { PF, calls } = common([failure, 200]);
    const res = await PF.api("GET", "/api/my-public-profile");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(calls.length, 2);
  });
}

test("a read is asked at most twice", async () => {
  const { PF, calls } = common([502, 502, 200]);
  assert.strictEqual((await PF.api("GET", "/x")).status, 502);
  assert.strictEqual(calls.length, 2);
});

test("a lasting answer is not repeated", async () => {
  for (const status of [200, 401, 404, 429, 500]) {
    const { PF, calls } = common([status, 200]);
    assert.strictEqual((await PF.api("GET", "/x")).status, status);
    assert.strictEqual(calls.length, 1);
  }
});

test("a save is never repeated", async () => {
  for (const failure of [502, "offline"]) {
    const { PF, calls } = common([failure, 200]);
    await PF.api("POST", "/x", { a: 1 });
    assert.strictEqual(calls.length, 1);
  }
});

test("My Profile and the Edit screen carry the same retry rule", () => {
  const rule = (name) => {
    const found = read(name).match(/var TEMPORARY[\s\S]*?return fetch\(url, init\)\.then\([^\r\n]*/);
    assert.ok(found, name);
    return found[0].replace(/\r/g, "");
  };
  assert.strictEqual(rule("my-profile.js"), rule("common.js"));
  assert.strictEqual(rule("editor.js"), rule("common.js"));
  assert.match(read("editor.js"), /method === "GET" \? fetchTwice : fetch/);
});
