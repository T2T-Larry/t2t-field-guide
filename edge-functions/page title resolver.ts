// Dec 15 2026 (Larry: a linked article pasted into CONTENTS puts its title in SUBJECT): finds the title of any ordinary web page.
// Deployed to Supabase as the edge function "page-title-resolver" (JWT required). This file is the readable copy of what is deployed.
// Reads only the top of the page (og:title, else the <title>), and only from public https addresses: no localhost, no private network numbers.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
function json(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
}
// A public web address only: https, a real host name, never an address that points inside a network.
function isPublic(u: URL): boolean {
  if (u.protocol !== "https:") return false;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":") || h.startsWith("[")) return false;   // number addresses are never taken
  return true;
}
function decode(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(parseInt(d, 10))).replace(/\s+/g, " ").trim();
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    const page = new URL(String(body && body.url));
    if (!isPublic(page)) return json({ error: "not a public web page" }, 400);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(page.toString(), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; T2TFieldGuide/1.0)", "Accept": "text/html" },
      redirect: "follow",
      signal: ctl.signal,
    });
    clearTimeout(timer);
    if (!isPublic(new URL(r.url))) return json({ error: "page moved somewhere else" }, 400);
    // Only the first 200 KB: a title lives at the top.
    const reader = r.body ? r.body.getReader() : null;
    let html = "", got = 0;
    const dec = new TextDecoder();
    while (reader && got < 200000) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      got += value.length; html += dec.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    try { await reader?.cancel(); } catch (_e) { /* done reading */ }
    const og =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
    const tt = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const raw = (og && og[1]) || (tt && tt[1]) || "";
    const title = decode(raw).slice(0, 200);
    if (!title) return json({ error: "no title found on that page" }, 404);
    return json({ title });
  } catch (_e) {
    return json({ error: "could not read that page" }, 500);
  }
});
