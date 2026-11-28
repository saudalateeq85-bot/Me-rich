// Full-screen QR scanner using the back camera (works on iPads and phones; no GPS needed).
// Scanner.open(onCode) — onCode(text) returns a Promise of { ok, title, detail }; the
// scanner shows that result, then closes on success or keeps scanning after a miss.
(function (root) {
  let stream = null, timer = null, busy = false, onCodeFn = null, lastText = '', lastAt = 0;
  const $ = (s) => document.querySelector(s);

  function setStatus(title, detail, kind) {
    const box = $('#scan-result');
    box.className = 'scan-result ' + (kind || '');
    box.querySelector('b').textContent = title || '';
    box.querySelector('span').textContent = detail || '';
    box.classList.toggle('hidden', !title);
  }

  async function open(onCode) {
    onCodeFn = onCode;
    const el = $('#scanner');
    el.classList.remove('hidden');
    setStatus('', '');
    $('#scan-hint').textContent = 'Point the camera at a flag’s QR code';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) {
      $('#scan-hint').textContent = 'The camera isn’t available. Allow camera access for this site, or close this and type the code under the QR instead.';
      return;
    }
    const video = $('#scan-video');
    video.srcObject = stream;
    await video.play().catch(() => {});
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    timer = setInterval(() => {
      if (busy || !video.videoWidth) return;
      const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const hit = root.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
      if (hit && hit.data) handle(hit.data);
    }, 180);
  }

  async function handle(text) {
    const now = Date.now();
    if (text === lastText && now - lastAt < 3000) return; // same code still in view
    lastText = text; lastAt = now;
    busy = true;
    if (navigator.vibrate) navigator.vibrate(80);
    setStatus('Checking…', '', '');
    let res;
    try { res = await onCodeFn(text); } catch (e) { res = { ok: false, title: 'Oops', detail: e.message }; }
    setStatus(res.title, res.detail, res.ok ? 'good' : 'bad');
    setTimeout(() => {
      if (res.ok) close();
      else { setStatus('', ''); busy = false; }
    }, res.ok ? 1800 : 2200);
  }

  function close() {
    clearInterval(timer); timer = null;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null; busy = false;
    $('#scan-video').srcObject = null;
    $('#scanner').classList.add('hidden');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btn = $('#scan-close');
    if (btn) btn.onclick = close;
  });

  root.Scanner = { open, close };
})(this);
