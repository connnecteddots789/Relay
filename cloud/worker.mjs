import { DurableObject } from 'cloudflare:workers';

// No queues or stored commands. A room exists only while its peers are online.
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/health') return Response.json({ service: 'relay', protocol: 1 });
    const role = path === '/v1/host' ? 'host' : path === '/v1/phone' ? 'phone' : null;
    const origin = request.headers.get('Origin');
    const room = request.headers.get('Sec-WebSocket-Protocol') || '';
    if (!role || request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
        !/^relay1\.[0-9a-f]{48}$/.test(room) ||
        (role === 'phone' ? origin !== 'https://relay-remote.pages.dev' : origin !== null)) {
      return new Response('Invalid connection', { status: 403 });
    }
    return env.ROOMS.getByName(room).fetch(request);
  }
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  fetch(request) {
    const role = new URL(request.url).pathname === '/v1/host' ? 'host' : 'phone';
    if (role === 'phone' && !this.peer('host')) return new Response('Offline', {status: 409});
    // A mobile browser may resume after the network loses a half-open socket.
    for (const old of this.ctx.getWebSockets(role)) old.close(4001, 'Reconnected');
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [role]);
    server.serializeAttachment({ role, since: Date.now(), count: 0 });
    return new Response(null, {
      status: 101, webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': request.headers.get('Sec-WebSocket-Protocol') }
    });
  }
  peer(role) {
    return this.ctx.getWebSockets(role).find(ws => ws.readyState === 1);
  }
  webSocketMessage(ws, message) {
    const meta = ws.deserializeAttachment();
    const phone = meta.role === 'phone';
    if (ws.readyState !== 1 || typeof message !== 'string' ||
        message.length > (phone ? 4096 : 24576)) return ws.close(1008, 'Invalid message');
    const now = Date.now();
    if (now - meta.since >= 10000) { meta.since = now; meta.count = 0; }
    if (++meta.count > 40) return ws.close(1008, 'Slow down');
    ws.serializeAttachment(meta);
    let frame;
    try { frame = JSON.parse(message); } catch {}
    if (!frame || !/^[a-f0-9]{24}$/.test(frame.rid) ||
        (phone && !['join','phone'].includes(frame.route)) ||
        !frame.data || typeof frame.data !== 'object') return ws.close(1008, 'Invalid frame');
    const other = this.peer(phone ? 'host' : 'phone');
    if (other) other.send(message);
    else if (phone) ws.close(4002, 'Laptop offline');
  }
  webSocketClose(ws, code) {
    if (ws.deserializeAttachment().role === 'host' && !this.peer('host')) {
      this.peer('phone')?.close(code === 4003 ? 4003 : 4002, 'Laptop offline');
    }
  }
  webSocketError(ws) { ws.close(1011, 'Connection lost'); }
}
