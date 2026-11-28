// Map adapter: Apple Maps (MapKit JS) or Google Maps when configured, Leaflet/OpenStreetMap otherwise.
// Points are always [lat, lng]. Bounds are [[south, west], [north, east]].
(function (root) {
  const Maps = { provider: null };

  Maps.distance = function (a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };

  Maps.boundsOf = function (pts) {
    let s = 90, w = 180, n = -90, e = -180;
    for (const [la, ln] of pts) { s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, ln); e = Math.max(e, ln); }
    return [[s, w], [n, e]];
  };

  Maps.centerOf = function (pts) {
    const [[s, w], [n, e]] = Maps.boundsOf(pts);
    return [(s + n) / 2, (w + e) / 2];
  };

  function loadScript(src, attrs) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.async = true;
      Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, v));
      el.onerror = reject;
      document.head.appendChild(el);
    });
  }
  const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));

  // Apple Maps if the server has MapKit set up, then Google Maps, then OpenStreetMap.
  Maps.ready = (async () => {
    let cfg = {};
    try { cfg = await (await fetch('/api/config')).json(); } catch { /* offline */ }

    if (cfg.appleMaps) {
      try {
        await Promise.race([timeout(15000), new Promise((resolve, reject) => {
          window.__mkReady = resolve;
          loadScript('https://cdn.apple-mapkit.com/mk/5.x.x/mapkit.core.js', {
            crossorigin: 'anonymous', 'data-callback': '__mkReady', 'data-libraries': 'map,annotations,overlays,services',
          }).catch(reject);
        })]);
        await new Promise((resolve, reject) => {
          mapkit.addEventListener('configuration-change', (e) => (e.status === 'Initialized' ? resolve() : null));
          mapkit.addEventListener('error', (e) => reject(new Error('MapKit: ' + e.status)));
          mapkit.init({
            authorizationCallback: (done) => fetch('/api/mapkit-token').then((r) => r.text()).then(done),
          });
          setTimeout(resolve, 4000); // older MapKit builds don't send 'Initialized'
        });
        Maps.provider = 'apple';
        return;
      } catch (e) {
        console.warn('Apple Maps failed to load, trying the next map', e);
      }
    }

    if (cfg.googleMapsKey) {
      try {
        await Promise.race([timeout(15000), new Promise((resolve, reject) => {
          window.__gmReady = resolve;
          window.gm_authFailure = () => { console.error('Google Maps key rejected'); };
          loadScript(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(cfg.googleMapsKey)}&v=weekly&loading=async&callback=__gmReady`).catch(reject);
        })]);
        Maps.provider = 'google';
        return;
      } catch (e) {
        console.warn('Google Maps failed to load, using OpenStreetMap instead', e);
      }
    }
    Maps.provider = 'leaflet';
  })();

  Maps.create = function (el) {
    if (Maps.provider === 'apple') return createApple(el);
    return Maps.provider === 'google' ? createGoogle(el) : createLeaflet(el);
  };

  // ------------------------------------------------------------------ Apple (MapKit JS)
  function createApple(el) {
    const mk = mapkit;
    const coord = ([lat, lng]) => new mk.Coordinate(lat, lng);
    const map = new mk.Map(el, {
      showsCompass: mk.FeatureVisibility.Hidden, showsZoomControl: false, showsMapTypeControl: false,
      showsUserLocationControl: false, showsPointsOfInterest: true, isRotationEnabled: false,
      center: coord([20, 0]),
    });
    let clickFn = null;
    map.addEventListener('single-tap', (e) => {
      if (!clickFn) return;
      const c = map.convertPointOnPageToCoordinate(e.pointOnPage);
      clickFn(c.latitude, c.longitude);
    });

    // MapKit has no zoom level, so convert between zoom levels and region spans.
    const size = () => [el.clientWidth || 360, el.clientHeight || 640];
    const spanFor = (lat, z) => {
      const [w, h] = size();
      const lngDelta = (360 / Math.pow(2, z)) * (w / 256);
      return new mk.CoordinateSpan((lngDelta * h / w) * Math.cos((lat * Math.PI) / 180), lngDelta);
    };
    const style = (s) => new mk.Style({
      strokeColor: s.color || '#000', strokeOpacity: s.stroke === false ? 0 : (s.opacity ?? 1),
      lineWidth: s.stroke === false ? 0 : (s.weight ?? 1), fillColor: s.fillColor || '#000', fillOpacity: s.fillOpacity ?? 0.2,
      lineDash: s.dashArray ? s.dashArray.split(' ').map(Number) : [],
    });
    const addOverlay = (o) => { o.enabled = false; map.addOverlay(o); return o; };
    const rectPts = ([[s, w], [n, e]]) => [coord([s, w]), coord([n, w]), coord([n, e]), coord([s, e])];

    let draftShape = null, draftDots = [];

    return {
      setView: (p, z) => map.setRegionAnimated(new mk.CoordinateRegion(coord(p), spanFor(p[0], z)), false),
      fitPoints: (pts) => {
        const [[s, w], [n, e]] = Maps.boundsOf(pts);
        const c = coord([(s + n) / 2, (w + e) / 2]);
        map.setRegionAnimated(new mk.CoordinateRegion(c, new mk.CoordinateSpan((n - s) * 1.3, (e - w) * 1.3)), false);
      },
      panTo: (p) => map.setCenterAnimated(coord(p), true),
      getZoom: () => {
        const [w] = size();
        return Math.round(Math.log2((360 * w) / (256 * map.region.span.longitudeDelta)));
      },
      getCenter: () => [map.center.latitude, map.center.longitude],
      contains: (p, inset) => {
        const r = map.region, k = 0.5 - (inset || 0);
        return Math.abs(p[0] - r.center.latitude) < r.span.latitudeDelta * k &&
               Math.abs(p[1] - r.center.longitude) < r.span.longitudeDelta * k;
      },
      onClick: (fn) => { clickFn = fn; },
      resize: () => {},
      toggleSatellite: () => {
        const sat = map.mapType === mk.Map.MapTypes.Standard;
        map.mapType = sat ? mk.Map.MapTypes.Hybrid : mk.Map.MapTypes.Standard;
        return sat;
      },
      search: (q) => new Promise((resolve) => {
        new mk.Search({ region: map.region }).search(q, (err, data) => {
          const place = !err && data && data.places && data.places[0];
          if (!place) return resolve(false);
          if (place.region) map.setRegionAnimated(place.region);
          else map.setCenterAnimated(place.coordinate);
          resolve(true);
        });
      }),
      addRect: (b, s) => {
        const o = addOverlay(new mk.PolygonOverlay(rectPts(b), { style: style(s) }));
        return { setStyle: (st) => { o.style = style({ ...s, ...st }); }, remove: () => map.removeOverlay(o) };
      },
      addPolygon: (rings, s) => {
        const pts = rings.map((ring, i) => {
          let r = ring.map(coord);
          if (i > 0 && signedArea(ring) * signedArea(rings[0]) > 0) r = r.reverse();
          return r;
        });
        const o = addOverlay(new mk.PolygonOverlay(pts.length === 1 ? pts[0] : pts, { style: style(s) }));
        return { remove: () => map.removeOverlay(o) };
      },
      addMarker: (pos, html) => {
        let node = null;
        const a = new mk.Annotation(coord(pos), () => {
          node = document.createElement('div');
          node.style.cssText = 'width:44px;height:44px';
          node.innerHTML = html;
          return node;
        }, { anchorOffset: new DOMPoint(0, 22), calloutEnabled: false, enabled: false });
        map.addAnnotation(a);
        return {
          setPos: (p) => { a.coordinate = coord(p); },
          setHtml: (h) => { html = h; if (node) node.innerHTML = h; },
          remove: () => map.removeAnnotation(a),
        };
      },
      // Host's area being drawn: a polygon plus draggable corner dots.
      setDraft: (pts, onChange) => {
        if (draftShape) map.removeOverlay(draftShape);
        draftShape = null;
        for (const a of draftDots) map.removeAnnotation(a);
        draftDots = [];
        if (!pts.length) return;
        const cur = pts.slice();
        const st = style({ color: '#ffcc33', weight: 3, dashArray: '8 6', fillColor: '#ffcc33', fillOpacity: 0.15 });
        const drawShape = () => {
          if (draftShape) map.removeOverlay(draftShape);
          draftShape = cur.length >= 3 ? new mk.PolygonOverlay(cur.map(coord), { style: st })
                     : cur.length === 2 ? new mk.PolylineOverlay(cur.map(coord), { style: st }) : null;
          if (draftShape) addOverlay(draftShape);
        };
        drawShape();
        cur.forEach((pt, i) => {
          const a = new mk.Annotation(coord(pt), () => {
            const d = document.createElement('div');
            d.className = 'vertex';
            d.textContent = String(i + 1);
            return d;
          }, { draggable: true, calloutEnabled: false, anchorOffset: new DOMPoint(0, 13) });
          const sync = () => { const c = a.coordinate; cur[i] = [c.latitude, c.longitude]; drawShape(); };
          a.addEventListener('dragging', sync);
          a.addEventListener('drag-end', () => { sync(); onChange(cur.slice()); });
          map.addAnnotation(a);
          draftDots.push(a);
        });
      },
    };
  }

  // ------------------------------------------------------------------ Google
  function createGoogle(el) {
    const g = google.maps;
    const ll = ([lat, lng]) => ({ lat, lng });
    const map = new g.Map(el, {
      center: { lat: 20, lng: 0 }, zoom: 2, mapTypeId: 'roadmap', disableDefaultUI: true,
      gestureHandling: 'greedy', clickableIcons: false, keyboardShortcuts: false,
    });
    let clickFn = null;
    map.addListener('click', (e) => clickFn && clickFn(e.latLng.lat(), e.latLng.lng()));

    // HTML marker drawn on top of the map.
    class HtmlMarker extends g.OverlayView {
      constructor(pos, html, z) { super(); this.pos = pos; this.html = html; this.z = z || 0; this.setMap(map); }
      onAdd() {
        this.div = document.createElement('div');
        this.div.style.cssText = `position:absolute;transform:translate(-50%,-50%);z-index:${this.z};pointer-events:none`;
        this.div.innerHTML = this.html;
        this.getPanes().floatPane.appendChild(this.div);
      }
      draw() {
        if (!this.div) return;
        const p = this.getProjection().fromLatLngToDivPixel(new g.LatLng(this.pos[0], this.pos[1]));
        if (p) { this.div.style.left = p.x + 'px'; this.div.style.top = p.y + 'px'; }
      }
      onRemove() { if (this.div) this.div.remove(); this.div = null; }
    }

    const styleOf = (s) => ({
      strokeColor: s.color, strokeOpacity: s.stroke === false ? 0 : (s.opacity ?? 1), strokeWeight: s.stroke === false ? 0 : (s.weight ?? 1),
      fillColor: s.fillColor, fillOpacity: s.fillOpacity ?? 0.2, clickable: false,
    });

    let draft = null;

    return {
      setView: (p, z) => { map.setCenter(ll(p)); map.setZoom(z); },
      fitPoints: (pts) => {
        const [[s, w], [n, e]] = Maps.boundsOf(pts);
        map.fitBounds({ south: s, west: w, north: n, east: e }, 40);
      },
      panTo: (p) => map.panTo(ll(p)),
      getZoom: () => map.getZoom(),
      getCenter: () => [map.getCenter().lat(), map.getCenter().lng()],
      contains: (p, inset) => {
        const b = map.getBounds();
        if (!b) return true;
        const ne = b.getNorthEast(), sw = b.getSouthWest();
        const dy = (ne.lat() - sw.lat()) * (inset || 0), dx = (ne.lng() - sw.lng()) * (inset || 0);
        return p[0] > sw.lat() + dy && p[0] < ne.lat() - dy && p[1] > sw.lng() + dx && p[1] < ne.lng() - dx;
      },
      onClick: (fn) => { clickFn = fn; },
      resize: () => g.event.trigger(map, 'resize'),
      toggleSatellite: () => {
        const sat = map.getMapTypeId() === 'roadmap';
        map.setMapTypeId(sat ? 'hybrid' : 'roadmap');
        return sat;
      },
      search: (q) => new Promise((resolve) => {
        new g.Geocoder().geocode({ address: q }, (res, status) => {
          if (status === 'OK' && res[0]) {
            const vp = res[0].geometry.viewport;
            if (vp) map.fitBounds(vp); else map.setCenter(res[0].geometry.location);
            resolve(true);
          } else resolve(false);
        });
      }),
      addRect: ([[s, w], [n, e]], style) => {
        const r = new g.Rectangle({ map, bounds: { south: s, west: w, north: n, east: e }, ...styleOf(style) });
        return { setStyle: (st) => r.setOptions(styleOf({ ...style, ...st })), remove: () => r.setMap(null) };
      },
      // rings: array of rings; extra rings are holes.
      addPolygon: (rings, style) => {
        const paths = rings.map((ring, i) => {
          let pts = ring.map(ll);
          // Google needs holes to wind the opposite way to the outer ring.
          if (i > 0 && signedArea(ring) * signedArea(rings[0]) > 0) pts = pts.reverse();
          return pts;
        });
        const p = new g.Polygon({ map, paths, ...styleOf(style) });
        return { remove: () => p.setMap(null) };
      },
      addMarker: (pos, html, z) => {
        const m = new HtmlMarker(pos, html, z);
        return {
          setPos: (p) => { m.pos = p; m.draw(); },
          setHtml: (h) => { m.html = h; if (m.div) m.div.innerHTML = h; },
          remove: () => m.setMap(null),
        };
      },
      // Host's area being drawn: editable polygon with draggable corners.
      setDraft: (pts, onChange) => {
        if (draft) { draft.setMap(null); draft = null; }
        if (!pts.length) return;
        const opts = { map, path: pts.map(ll), editable: true, strokeColor: '#ffcc33', strokeWeight: 3,
                       fillColor: '#ffcc33', fillOpacity: 0.15 };
        if (pts.length >= 3) draft = new g.Polygon(opts);
        // A single point isn't visible as a line, so draw it as a thick dot.
        else if (pts.length === 1) draft = new g.Polyline({ ...opts, editable: false, path: [ll(pts[0]), ll(pts[0])], strokeWeight: 12 });
        else draft = new g.Polyline(opts);
        const path = draft.getPath();
        const sync = () => onChange(path.getArray().map((p) => [p.lat(), p.lng()]));
        ['set_at', 'insert_at', 'remove_at'].forEach((ev) => path.addListener(ev, sync));
        // Clicking inside the draft still adds a corner.
        draft.addListener('click', (e) => {
          if (e.vertex == null && e.edge == null && clickFn) clickFn(e.latLng.lat(), e.latLng.lng());
        });
      },
    };
  }

  function signedArea(ring) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][1] * ring[i][0] - ring[i][1] * ring[j][0];
    return a;
  }

  // ------------------------------------------------------------------ Leaflet
  function createLeaflet(el) {
    const map = L.map(el, { zoomControl: false, preferCanvas: true }).setView([20, 0], 2);
    const renderer = L.canvas({ padding: 0.5 });
    // 🎮 Dark "game" map by default; the layer button cycles game → street → satellite.
    const game = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 20, subdomains: 'abcd', attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    }).addTo(map);
    const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
    });
    const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, attribution: 'Imagery &copy; Esri',
    });
    const layers = [game, street, sat];
    let layerIdx = 0, clickFn = null, draftLayer = L.layerGroup().addTo(map);
    map.on('click', (e) => clickFn && clickFn(e.latlng.lat, e.latlng.lng));
    const opts = (s) => ({ renderer, interactive: false, ...s });

    return {
      setView: (p, z) => map.setView(p, z),
      fitPoints: (pts) => map.fitBounds(L.latLngBounds(pts).pad(0.1)),
      panTo: (p) => map.panTo(p),
      getZoom: () => map.getZoom(),
      getCenter: () => { const c = map.getCenter(); return [c.lat, c.lng]; },
      contains: (p, inset) => map.getBounds().pad(-(inset || 0)).contains(p),
      onClick: (fn) => { clickFn = fn; },
      resize: () => map.invalidateSize(),
      toggleSatellite: () => {
        map.removeLayer(layers[layerIdx]);
        layerIdx = (layerIdx + 1) % layers.length;
        layers[layerIdx].addTo(map);
        return layerIdx === 2; // true = satellite showing
      },
      layerName: () => ['game', 'street', 'satellite'][layerIdx],
      search: async (q) => {
        try {
          const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q));
          const [hit] = await res.json();
          if (!hit) return false;
          map.setView([+hit.lat, +hit.lon], 17);
          return true;
        } catch { return false; }
      },
      addRect: (b, style) => {
        const r = L.rectangle(b, opts(style)).addTo(map);
        return { setStyle: (s) => r.setStyle(s), remove: () => map.removeLayer(r) };
      },
      addPolygon: (rings, style) => {
        const p = L.polygon(rings, opts(style)).addTo(map);
        return { remove: () => map.removeLayer(p) };
      },
      addMarker: (pos, html, z) => {
        const icon = (h) => L.divIcon({ className: '', html: h, iconSize: [44, 44], iconAnchor: [22, 22] });
        const m = L.marker(pos, { icon: icon(html), interactive: false, zIndexOffset: z || 0 }).addTo(map);
        return { setPos: (p) => m.setLatLng(p), setHtml: (h) => m.setIcon(icon(h)), remove: () => map.removeLayer(m) };
      },
      setDraft: (pts, onChange) => {
        draftLayer.clearLayers();
        if (!pts.length) return;
        let poly = null;
        if (pts.length >= 2) {
          poly = L.polygon(pts, { color: '#ffcc33', weight: 3, dashArray: '8 6', fillColor: '#ffcc33', fillOpacity: 0.15, interactive: false });
          draftLayer.addLayer(poly);
        }
        const cur = pts.slice();
        cur.forEach((pt, i) => {
          const m = L.marker(pt, { draggable: true, icon: L.divIcon({ className: '', html: `<div class="vertex">${i + 1}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }) });
          m.on('drag', (e) => { cur[i] = [e.latlng.lat, e.latlng.lng]; if (poly) poly.setLatLngs(cur); });
          m.on('dragend', () => onChange(cur.slice()));
          draftLayer.addLayer(m);
        });
      },
    };
  }

  root.Maps = Maps;
})(this);
