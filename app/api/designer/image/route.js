// Same-origin image reads allow the browser to export SanMar photos on canvas.
export async function GET(request) {
    let url;
    try {
        url = new URL(new URL(request.url).searchParams.get('url') || '');
    }
    catch {
        return Response.json({ error: 'Invalid garment image.' }, { status: 400 });
    }
    if (url.protocol !== 'https:' || url.hostname !== 'cdnm.sanmar.com' || url.port || url.username || url.password)
        return Response.json({ error: 'Only SanMar garment photos are supported.' }, { status: 400 });
    try {
        const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
        const type = response.headers.get('content-type')?.split(';')[0] || '';
        if (!response.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(type) || !response.body)
            throw Error('Photo unavailable');
        const reader = response.body.getReader();
        const chunks = [];
        let size = 0;
        while (true) {
            const { value, done } = await reader.read();
            if (done)
                break;
            size += value.length;
            if (size > 15 * 1024 * 1024) {
                await reader.cancel();
                throw Error('Photo too large');
            }
            chunks.push(value);
        }
        return new Response(Buffer.concat(chunks), { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
    }
    catch {
        return Response.json({ error: 'Could not load a garment photo for export. Try again or choose another view.' }, { status: 502 });
    }
}
