// The only server code of the game: a tally at /e. It counts opens, rounds and shares, and notes errors.
// Nothing about the person is kept: no address, no word they typed, only the country, the build and the kind of browser.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const KINDS = new Set(['ready', 'from', 'friend', 'start', 'bill', 'type', 'share', 'crash', 'error', 'promise', 'load', 'nogl', 'spin', 'clip', 'film']);
const browser = a => { const app = /MicroMessenger/i.test(a) ? 'WeChat' : /QQ\//i.test(a) ? 'QQ' : /xhsdiscover|XiaoHongShu/i.test(a) ? 'RED' : /aweme|Bytedance|NewsArticle/i.test(a) ? 'Douyin' : /TikTok|musical_ly/i.test(a) ? 'TikTok' : /Instagram/i.test(a) ? 'Instagram' : /FBA[NV]/.test(a) ? 'Facebook' : /EdgA?\//.test(a) ? 'Edge' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /CriOS|Chrome\//.test(a) ? 'Chrome' : /Safari\//.test(a) ? 'Safari' : 'other', os = /iPhone|iPad|iPod/.test(a) ? 'iOS' : /Android/.test(a) ? 'Android' : /Macintosh/.test(a) ? 'Mac' : /Windows/.test(a) ? 'Windows' : /Linux/.test(a) ? 'Linux' : 'other', v = (/(?:CriOS|Chrome|Version|Firefox|FxiOS)\/(\d+)/.exec(a) || [])[1] || ''; return `${app} ${v} ${os}`.replace(/ +/g, ' '); };
export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname !== '/e') return env.ASSETS.fetch(request);
    // how common each eating type is, counted from real rounds; fresh every ten minutes
    if (request.method === 'GET') { const key = new Request(new URL('/e?types', request.url)), had = await caches.default.match(key); if (had) return had; const q = await env.DB.prepare("SELECT what, SUM(n) AS n FROM tally WHERE kind = 'type' GROUP BY what").all(), r = new Response(JSON.stringify(Object.fromEntries((q.results || []).filter(x => /^[A-Z]{4}$/.test(x.what)).map(x => [x.what, x.n]))), { headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'public, max-age=600' } }); ctx.waitUntil(caches.default.put(key, r.clone())); return r; }
    if (request.method !== 'POST') return new Response(null, { status: 204, headers: CORS });
    const text = await request.text(); if (text.length > 2400) return new Response(null, { status: 413, headers: CORS });
    let d; try { d = JSON.parse(text); } catch (e) { return new Response(null, { status: 400, headers: CORS }); }
    if (!d || !KINDS.has(d.kind)) return new Response(null, { status: 400, headers: CORS });
    const s = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n), from = (() => { try { return new URL(request.headers.get('origin') || '').host; } catch (e) { return ''; } })(), agent = request.headers.get('user-agent') || '', problem = !['ready', 'from', 'friend', 'start', 'bill', 'type', 'share', 'crash'].includes(d.kind);
    await env.DB.prepare('INSERT INTO tally (day, kind, what, place, build, country, browser, host, n, last, screen) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, ?9, ?10) ON CONFLICT (day, kind, what, place, build, country, browser, host) DO UPDATE SET n = n + 1, last = ?9, screen = ?10')
      .bind(new Date().toISOString().slice(0, 10), d.kind, s(d.what, 240), problem ? s(d.where, 160) : '', s(d.build, 24), s(request.cf && request.cf.country, 2), browser(agent), s(from, 60), new Date().toISOString(), problem ? s(d.screen, 24) : '').run();
    return new Response(null, { status: 204, headers: CORS });
  }
};
