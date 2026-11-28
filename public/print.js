// Print page: one card per flag with a QR code that opens the game and captures the flag.
(async () => {
  const out = document.getElementById('out');
  document.getElementById('print').onclick = () => window.print();
  const code = new URLSearchParams(location.search).get('room') || '';
  let token = null;
  try { token = localStorage.getItem('lg_token'); } catch { /* blocked */ }
  if (!code || !token) { out.textContent = 'Open this page from your game room (as the host).'; return; }

  const res = await fetch('/api/room-flags?code=' + encodeURIComponent(code), { headers: { Authorization: 'Bearer ' + token } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { out.textContent = data.error || 'Could not load the flags.'; return; }

  out.className = 'grid';
  out.textContent = '';
  for (const f of data.flags) {
    const url = `${location.origin}/?flag=${data.code}-${f.secret}`;
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const card = document.createElement('div');
    card.className = 'card';
    const top = document.createElement('div'); top.className = 'top'; top.textContent = 'Land Grab flag';
    const num = document.createElement('div'); num.className = 'num'; num.textContent = '#' + f.id;
    const name = document.createElement('div'); name.className = 'name'; name.textContent = f.name;
    const box = document.createElement('div'); box.className = 'qr';
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); // generated SVG, no user text inside
    const c = document.createElement('div'); c.className = 'code'; c.textContent = 'Code: ' + f.secret;
    const help = document.createElement('div'); help.className = 'help'; help.textContent = 'Scan me in the Land Grab game';
    card.append(top, num, name, box, c, help);
    out.appendChild(card);
  }
})();
