// Live room updates. Uses Supabase Realtime (Vercel) or Socket.IO (Node server),
// depending on what /api/config says.
//   Realtime.init(config, token)
//   Realtime.subscribe(code, onMessage(event, payload), onReady)
//   Realtime.unsubscribe()
//   Realtime.send(event, payload)      // player-to-player (positions)
(function (root) {
  let kind = null, token = null, cfg = null;
  let socket = null, sb = null, channel = null;
  let current = null; // { code, onMessage, onReady }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function init(config, authToken) {
    token = authToken;
    if (kind) return;
    cfg = config.realtime || { kind: 'socket' };
    kind = cfg.kind;
    if (kind === 'supabase') {
      if (!root.supabase) await loadScript('/vendor/supabase/supabase.js');
      sb = root.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    } else {
      if (!root.io) await loadScript('/socket.io/socket.io.js');
      // token may be a function so a fresh session is used after re-login.
      socket = root.io({ auth: (cb) => cb({ token: typeof token === 'function' ? token() : token }) });
      socket.on('connect', () => { if (current) subscribeSocket(); });
      for (const ev of ['room', 'cells', 'trail', 'pos', 'hello', 'event', 'chat', 'react']) {
        socket.on(ev, (payload) => current && current.onMessage(ev, payload));
      }
    }
  }

  function subscribeSocket() {
    const c = current;
    socket.emit('sub', { code: c.code }, () => { if (current === c && c.onReady) c.onReady(); });
  }

  function subscribe(code, onMessage, onReady) {
    unsubscribe();
    current = { code, onMessage, onReady };
    if (kind === 'supabase') {
      const c = current;
      channel = sb.channel(`room-${code}`, { config: { broadcast: { self: false } } });
      channel.on('broadcast', { event: '*' }, (msg) => { if (current === c) c.onMessage(msg.event, msg.payload); });
      channel.subscribe((status) => {
        if (current !== c) return;
        c.joined = status === 'SUBSCRIBED';
        // Fires again after a dropped connection comes back, so we refetch then too.
        if (c.joined && c.onReady) c.onReady();
      });
    } else if (socket.connected) {
      subscribeSocket();
    }
  }

  function unsubscribe() {
    current = null;
    if (channel) { sb.removeChannel(channel); channel = null; }
    if (socket) socket.emit('unsub');
  }

  function send(event, payload) {
    if (!current) return;
    // Only send once connected (otherwise the library falls back to slower HTTP requests).
    if (kind === 'supabase') { if (channel && current.joined) channel.send({ type: 'broadcast', event, payload }); }
    else if (socket) socket.emit('relay', { event, payload });
  }

  function reset() {
    unsubscribe();
    if (socket) socket.disconnect();
    if (sb) sb.removeAllChannels();
    socket = sb = null; kind = null;
  }

  root.Realtime = { init, subscribe, unsubscribe, send, reset };
})(this);
