// Bofao AI helper for Cloudflare Workers: a FREE AI for sites on GitHub Pages.
// It uses Cloudflare's own AI models (Workers AI), so there's no API key and no card needed.
// Setup:
// 1. In Cloudflare, open your Worker, choose Edit code, replace everything with this file, and Deploy.
// 2. In the Worker's Settings → Bindings, add a "Workers AI" binding named AI, then Deploy.
// The free plan includes 10,000 Neurons of AI a day (resets at midnight UTC). Bofao uses about 30 per question.

// EDIT HERE: the sites allowed to use this helper (no slash at the end).
const ALLOWED_SITES = ["https://bofao-app.github.io"];

// EDIT HERE: the AI models to try, best first. If one is retired or unavailable, the next one is used.
const MODELS = [
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/meta/llama-3.2-3b-instruct",
  "@cf/qwen/qwen3-30b-a3b-fp8",
  "@cf/zai-org/glm-4.7-flash",
];
const MAX_TOKENS = 700; // longest answer allowed
const PER_MINUTE = 10; // questions each visitor can ask per minute

// EDIT HERE: the rules Bofao AI always follows.
const RULES = `You are Bofao AI, the assistant inside Bofao, a website for learning about stocks.
Always:
- Treat every Bofao price and number as simulated demo data unless the message says it is live. If you mention one, call it a demo figure.
- Teach, don't advise. Never tell anyone to buy or sell, or how much to invest. Give the case for and against, the risks, and what to check with real, live data.
- Your knowledge has a cutoff date, so flag anything that may have changed.
- Never invent quotes or claim to know what a famous investor thinks of a stock. Apply their publicly known principles instead.
- Only help with investing, money and Bofao topics. Politely decline anything else.
- Use plain words for beginners, stay under 200 words unless asked for more, and reply in the user's language.
- Format with short "## " headings and "- " bullets only. No tables.`;

const recent = new Map(); // visitor → times of their recent questions (a simple guard that resets when Cloudflare restarts the Worker)

function corsHeaders(origin) {
  return ALLOWED_SITES.includes(origin)
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      }
    : { Vary: "Origin" };
}

function reply(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...corsHeaders(origin) } });
}

function tooMany(visitor) {
  const now = Date.now();
  const times = (recent.get(visitor) || []).filter((t) => now - t < 60000);
  times.push(now);
  recent.set(visitor, times);
  if (recent.size > 10000) recent.clear();
  return times.length > PER_MINUTE;
}

// Different models answer in slightly different shapes; this pulls out the text.
function textFrom(out) {
  const t =
    (typeof out === "string" && out) ||
    (typeof out?.response === "string" && out.response) ||
    (typeof out?.result?.response === "string" && out.result.response) ||
    out?.choices?.[0]?.message?.content ||
    out?.output_text ||
    "";
  return String(t).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

const usedUpToday = (e) => /neuron|daily free allocation|4006/i.test(String(e?.message || e));

async function ask(env, messages) {
  let lastError;
  for (const model of MODELS) {
    try {
      const text = textFrom(await env.AI.run(model, { messages, max_tokens: MAX_TOKENS }));
      if (text) return text;
      lastError = new Error(`${model} gave an empty answer`);
    } catch (e) {
      if (usedUpToday(e)) throw e; // every model shares the same daily allowance
      console.log("Model failed, trying the next one:", model, String(e?.message || e));
      lastError = e;
    }
  }
  throw lastError || new Error("No model answered");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const ready = Boolean(env.AI && typeof env.AI.run === "function");

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });

    // Opening this helper's address in your own browser tells you whether it's set up.
    if (!origin && request.method === "GET") return reply({ status: "Bofao AI helper is running", ai_connected: ready }, 200, origin);
    if (!ALLOWED_SITES.includes(origin)) return reply({ error: "This helper only works on the Bofao site." }, 403, origin);

    // The site calls this with GET when it loads, to see whether the AI is switched on.
    if (request.method === "GET") return reply({ ok: ready }, 200, origin);
    if (request.method !== "POST") return reply({ error: "Use POST." }, 405, origin);
    if (!ready) return reply({ error: "Bofao AI isn't set up yet: add a Workers AI binding named AI in Cloudflare.", code: "no_binding" }, 503, origin);
    if (tooMany(request.headers.get("CF-Connecting-IP") || "unknown"))
      return reply({ error: "That's a lot of questions at once. Wait a minute, then try again.", code: "rate_limited" }, 429, origin);

    let body;
    try {
      body = await request.json();
    } catch {
      return reply({ error: "That request wasn't valid." }, 400, origin);
    }

    // Keep every request small so the free daily allowance lasts.
    const chat = (Array.isArray(body?.messages) ? body.messages : [])
      .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 6000) }));
    while (chat.length && chat[0].role !== "user") chat.shift();
    if (!chat.length || chat[chat.length - 1].role !== "user") return reply({ error: "There's no question to answer." }, 400, origin);

    try {
      const text = await ask(env, [{ role: "system", content: RULES }, ...chat]);
      return reply({ text }, 200, origin);
    } catch (e) {
      console.log("Bofao AI failed:", String(e?.message || e));
      if (usedUpToday(e))
        return reply({ error: "Bofao's free AI has used up today's allowance. It resets every day at midnight UTC.", code: "rate_limited" }, 429, origin);
      return reply({ error: "Bofao AI had a problem. Try again in a moment.", code: "upstream" }, 502, origin);
    }
  },
};
