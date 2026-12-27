// The only server code of the game: a tally at /e. It counts opens, rounds and shares, and notes errors.
// Nothing about the person is kept: no address, no word they typed, only the country, the build and the kind of browser.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const COUNTS = new Set(['ready', 'left', 'from', 'friend', 'start', 'bill', 'type', 'share', 'crash']), TROUBLE = new Set(['error', 'promise', 'load', 'nogl', 'spin', 'clip', 'film']);
const TYPE = /^(QUIT|RENT|BOBA|AWOL|LOSS|SOFA|LATE|MILD|STAR|RAGE|NOPE|CARB|SNAX|ZERO|TINY|BURP)$/;
const browser = a => { const app = /MicroMessenger/i.test(a) ? 'WeChat' : /QQ\//i.test(a) ? 'QQ' : /xhsdiscover|XiaoHongShu/i.test(a) ? 'RED' : /aweme|Bytedance|NewsArticle/i.test(a) ? 'Douyin' : /TikTok|musical_ly/i.test(a) ? 'TikTok' : /Instagram/i.test(a) ? 'Instagram' : /FBA[NV]/.test(a) ? 'Facebook' : /Twitter/i.test(a) ? 'X' : /\bReddit\b/i.test(a) ? 'Reddit' : /Barcelona/.test(a) ? 'Threads' : /LinkedInApp/i.test(a) ? 'LinkedIn' : /Telegram/i.test(a) ? 'Telegram' : /Snapchat/i.test(a) ? 'Snapchat' : /\bLine\//.test(a) ? 'LINE' : /Weibo/i.test(a) ? 'Weibo' : /EdgA?\//.test(a) ? 'Edge' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /CriOS|Chrome\//.test(a) ? 'Chrome' : /Safari\//.test(a) ? 'Safari' : 'other', os = /iPhone|iPad|iPod/.test(a) ? 'iOS' : /Android/.test(a) ? 'Android' : /Macintosh/.test(a) ? 'Mac' : /Windows/.test(a) ? 'Windows' : /Linux/.test(a) ? 'Linux' : 'other', v = (/(?:CriOS|Chrome|Version|Firefox|FxiOS)\/(\d+)/.exec(a) || [])[1] || ''; return `${app} ${v} ${os}`.replace(/ +/g, ' '); };
export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname !== '/e') return env.ASSETS.fetch(request);
    // how common each eating type is, counted from real rounds; fresh every ten minutes. sixteen numbers in a table of their own, so that a busy day costs nothing to read
    if (request.method === 'GET') { const key = new Request(new URL('/e?types', request.url)), had = await caches.default.match(key); if (had) return had; let t = {}; try { t = Object.fromEntries(((await env.DB.prepare('SELECT what, n FROM types').all()).results || []).map(x => [x.what, x.n])); } catch (e) { /* the table rests: the game shows no numbers then */ } const r = new Response(JSON.stringify(t), { headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'public, max-age=600' } }); ctx.waitUntil(caches.default.put(key, r.clone())); return r; }
    if (request.method !== 'POST') return new Response(null, { status: 204, headers: CORS });
    const text = await request.text(); if (text.length > 4000) return new Response(null, { status: 413, headers: CORS });
    let d; try { d = JSON.parse(text); } catch (e) { return new Response(null, { status: 400, headers: CORS }); }
    // one note, or the notes of one part of a visit together
    const list = (Array.isArray(d) ? d.slice(0, 12) : [d]).filter(e => e && (COUNTS.has(e.kind) || TROUBLE.has(e.kind))); if (!list.length) return new Response(null, { status: 400, headers: CORS });
    const s = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n), from = (() => { try { return new URL(request.headers.get('origin') || '').host; } catch (e) { return ''; } })(), agent = browser(request.headers.get('user-agent') || ''), at = new Date().toISOString(), land = s(request.cf && request.cf.country, 2);
    const one = env.DB.prepare('INSERT INTO tally (day, kind, what, place, build, country, browser, host, n, last, screen) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, ?9, ?10) ON CONFLICT (day, kind, what, place, build, country, browser, host) DO UPDATE SET n = n + 1, last = ?9, screen = ?10'), kind = env.DB.prepare('INSERT INTO types (what, n) VALUES (?1, 1) ON CONFLICT (what) DO UPDATE SET n = n + 1');
    try { await env.DB.batch(list.flatMap(e => { const bad = TROUBLE.has(e.kind), row = one.bind(at.slice(0, 10), e.kind, s(e.what, 240), bad ? s(e.where, 160) : '', s(e.build, 24), land, agent, s(from, 60), at, bad ? s(e.screen, 24) : ''); return e.kind === 'type' && TYPE.test(e.what) ? [row, kind.bind(e.what)] : [row]; })); } catch (e) { /* the daily allowance is used up: the game goes on, only the counting stops */ }
    return new Response(null, { status: 204, headers: CORS });
  }
};
