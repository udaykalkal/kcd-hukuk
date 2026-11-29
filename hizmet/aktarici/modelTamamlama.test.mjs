import test from "node:test";
import assert from "node:assert/strict";
import { uyumluAkis, uyumluCagir } from "./aktarici.mjs";
const args = { taban: "https://test.invalid", anahtar: "sahte", model: "sahte", istem: "metin" };
test("partial text ending at length never completes", async () => {
  await assert.rejects(
    uyumluCagir({
      ...args,
      getir: async () => Response.json({ choices: [{ message: { content: "yarım" }, finish_reason: "length" }] }),
    }),
    (e) => e.kod === "model_yarim",
  );
});
test("unexpected upstream EOF never completes", async () => {
  await assert.rejects(
    uyumluAkis({ ...args, getir: async () => new Response('data: {"choices":[{"delta":{"content":"yarım"}}]}\n\n') }),
    (e) => e.kod === "model_yarim",
  );
});
test("a refusal cannot be returned as an editable proposal", async () => {
  await assert.rejects(
    uyumluCagir({
      ...args,
      getir: async () =>
        Response.json({ choices: [{ message: { content: "metin", refusal: "reddedildi" }, finish_reason: "stop" }] }),
    }),
    (e) => e.kod === "model_reddetti",
  );
});
test("a rejected context window reports the limit without spending a retry", async () => {
  for (const call of [uyumluCagir, uyumluAkis]) {
    let calls = 0;
    await assert.rejects(
      call({
        ...args,
        getir: async () => {
          calls++;
          return Response.json({ error: { code: "context_length_exceeded" } }, { status: 400 });
        },
      }),
      (e) => e.kod === "istem_buyuk",
    );
    assert.equal(calls, 1);
  }
});
