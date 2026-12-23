// Only for /film/*: static assets answer a request for part of a file with all of it, and Safari plays no video that way.
export default {
  async fetch(request, env) {
    const whole = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
    const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') ?? '') ?? [];
    const headers = new Headers(whole.headers);
    headers.set('Accept-Ranges', 'bytes');
    if (whole.status !== 200 || request.method !== 'GET' || (!from && !to)) return new Response(whole.body, { status: whole.status, headers });
    const bytes = await whole.arrayBuffer();
    const size = bytes.byteLength;
    const start = from ? Number(from) : Math.max(0, size - Number(to));
    const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { status: 206, headers });
  },
};
