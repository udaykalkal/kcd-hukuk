import test from "node:test";
import assert from "node:assert/strict";
import { uyumluAkis, uyumluCagir } from "./aktarici.mjs";
import { modelCagir } from "./modelAdaptor.mjs";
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

test("an over-long question refused only in words is told apart from a missing model, without a retry", async () => {
  for (const [call, durum, mesaj] of [
    [uyumluCagir, 400, "prompt is too long: 210000 tokens > 200000 maximum"],
    [uyumluAkis, 400, "This model's maximum context length is 131072 tokens. Please reduce the length of the messages."],
    [uyumluAkis, 422, "Input token count exceeds the maximum number of tokens allowed"],
  ]) {
    let calls = 0;
    await assert.rejects(call({ ...args, getir: async () => (calls++, Response.json({ error: { message: mesaj } }, { status: durum })) }), (e) => e.kod === "istem_buyuk", mesaj);
    assert.equal(calls, 1);
  }
});
test("an ordinary refusal that only mentions tokens is not called too long", async () => {
  await assert.rejects(uyumluCagir({ ...args, getir: async () => Response.json({ error: { message: "Unsupported parameter: 'max_tokens' is not supported with this model." } }, { status: 400 }) }), (e) => e.kod === "model_yok");
});

const AKIS = 'data: {"choices":[{"delta":{"content":"Tamam"},"finish_reason":"stop"}],"usage":{"prompt_tokens":9,"completion_tokens":2}}\n\ndata: [DONE]\n\n';
test("a streamed answer asks for its usage; a service that refuses that field still answers, with the chosen effort kept", async () => {
  const govdeler = [];
  const ister = await uyumluAkis({ ...args, efor: "low", getir: async (_u, i) => (govdeler.push(JSON.parse(i.body)), new Response(AKIS)) });
  assert.deepEqual(govdeler[0].stream_options, { include_usage: true });
  assert.deepEqual(ister.kullanim, { girdi: 9, cikti: 2 });
  govdeler.length = 0;
  const reddeder = await uyumluAkis({ ...args, efor: "low", getir: async (_u, i) => { const g = JSON.parse(i.body); govdeler.push(g); return g.stream_options ? Response.json({ error: { message: "unknown field stream_options" } }, { status: 400 }) : new Response(AKIS); } });
  assert.equal(reddeder.text, "Tamam");
  assert.deepEqual([govdeler.length, govdeler[1].reasoning_effort, "stream_options" in govdeler[1]], [2, "low", false]);
  govdeler.length = 0;
  // a service that refuses the effort field is still asked without it
  const eforsuz = await uyumluAkis({ ...args, getir: async (_u, i) => { const g = JSON.parse(i.body); govdeler.push(g); return g.reasoning_effort ? Response.json({}, { status: 400 }) : new Response(AKIS); } });
  assert.equal(eforsuz.text, "Tamam");
  assert.equal("reasoning_effort" in govdeler.at(-1), false);
});

test("an over-long question to Claude is told apart from an unreachable service", async () => {
  class Hata extends Error { constructor(m, status) { super(m); this.status = status; } }
  const sdk = (hata) => class {
    static AuthenticationError = class {};
    static PermissionDeniedError = class {};
    static RateLimitError = class {};
    static APIError = Hata;
    constructor() { this.beta = { messages: { stream: () => ({ on() {}, finalMessage: async () => { throw hata; } }) } }; }
  };
  const sor = (hata, ek = {}) => modelCagir({ sdk: sdk(hata), anahtar: "k", model: "claude-sonnet-5-5", istem: "x", ...ek });
  await assert.rejects(sor(new Hata('400 {"type":"error","error":{"type":"invalid_request_error","message":"prompt is too long: 214000 tokens > 200000 maximum"}}', 400)), (e) => e.kod === "istem_buyuk");
  await assert.rejects(sor(new Hata("413 request_too_large", 413)), (e) => e.kod === "istem_buyuk");
  // too long is not "the address knows no search tool"
  await assert.rejects(sor(new Hata("400 prompt is too long", 400), { web: true, taban: "https://api.ornek.com" }), (e) => e.kod === "istem_buyuk");
  await assert.rejects(sor(new Hata("500 overloaded", 500)), (e) => e.kod === "ulasilamadi");
});
