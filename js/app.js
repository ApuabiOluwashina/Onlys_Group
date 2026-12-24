/*
 * Onlys Group site engine.
 * Loads content from the Google Sheet (via Apps Script), falls back to
 * js/defaults.js, and renders every page. No build step needed.
 */
(function () {
  'use strict';

  var CFG = window.ONLYS_CONFIG || {};
  var DEF = window.ONLYS_DEFAULTS || { content: {} };
  var ICONS = window.ONLYS_ICONS || {};
  var CACHE_KEY = 'onlys_cms_cache_v1';
  var PH_CAR = 'assets/img/car-placeholder.svg';
  var PH_PHOTO = 'https://placehold.co/640x400/0f1a2e/7d9bff?text=Image';
  var API = (CFG.API_URL && CFG.API_URL.indexOf('http') === 0) ? CFG.API_URL : '';
  var S = null;           // merged site data
  var lastJSON = '';

  // UI state that survives re-renders
  var state = { car: 0, budget: 0, compare: '__top', cls: 0, filter: '__all', tab: 0, region: '' };

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fill(s) {
    var brand = (S && S.content['brand.name']) || 'Onlys Group';
    return String(s == null ? '' : s).replace(/\{brand\}/g, brand).replace(/\{year\}/g, new Date().getFullYear());
  }
  function t(key) { return fill(S.content[key] != null ? S.content[key] : ''); }
  function rich(s) { return esc(s).replace(/\\n|\n/g, '<br>'); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : n; }
  function money(v) { return t('currency.symbol') + num(v).toLocaleString('en-NG'); }
  function yes(v) { return /^(true|yes|y|1)$/i.test(String(v == null ? '' : v).trim()); }
  function icon(n) { return ICONS[String(n || '').trim()] || ICONS.star || ''; }
  function pick(v, fb) { v = String(v == null ? '' : v).trim(); return v || fb; }
  function list(name) { return (S[name] || []).filter(function (r) { return !('show' in r) || String(r.show).trim() === '' || yes(r.show); }); }
  function uniq(a) { return a.filter(function (v, i) { return v && a.indexOf(v) === i; }); }

  /* ---------- data: defaults + cache + live ---------- */
  function merge(live) {
    var out = JSON.parse(JSON.stringify(DEF));
    if (!live) return out;
    if (live.content) {
      Object.keys(live.content).forEach(function (k) {
        var v = live.content[k];
        if (v != null && String(v).trim() !== '') out.content[k] = String(v);
      });
    }
    Object.keys(live).forEach(function (k) {
      if (k === 'content' || k === 'updated') return;
      if (Array.isArray(live[k]) && live[k].length) out[k] = live[k];
    });
    return out;
  }
  function readCache() {
    try { var c = JSON.parse(localStorage.getItem(CACHE_KEY)); return c && c.data ? c : null; } catch (e) { return null; }
  }
  function writeCache(data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), data: data })); } catch (e) { /* storage off */ }
  }
  function fetchLive(cached) {
    if (!API) return;
    // Always check the sheet in the background. The saved copy only makes the
    // page appear instantly; the latest sheet content replaces it a moment later.
    // config.js starts this request in the <head>, before fonts, maps and the
    // rest of the page load, so the sheet data is usually ready by now.
    var req = window.ONLYS_PREFETCH || fetch(API + (API.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now()).then(function (r) { return r.json(); });
    req.then(function (data) {
      if (!data || data.error) throw new Error(data && data.error);
      writeCache(data);
      var json = JSON.stringify(data);
      if (json !== lastJSON) { lastJSON = json; S = merge(data); renderAll(); }
    }).catch(function (err) {
      console.warn('[Onlys CMS] Using cached/default content:', err);
    }).then(reveal);
  }
  function reveal() { document.documentElement.classList.remove('cms-wait'); }

  /* ---------- simple bindings: data-k, data-img, data-bg, data-href, data-ph ---------- */
  function bind() {
    $$('[data-k]').forEach(function (el) { el.innerHTML = rich(t(el.getAttribute('data-k'))); });
    $$('[data-img]').forEach(function (el) {
      var v = t(el.getAttribute('data-img'));
      if (v) { el.src = v; el.style.display = ''; } else { el.style.display = 'none'; }
      if (!el.alt) el.alt = '';
    });
    $$('[data-bg]').forEach(function (el) {
      var v = t(el.getAttribute('data-bg'));
      el.style.backgroundImage = v ? 'url("' + v.replace(/"/g, '%22') + '")' : '';
    });
    $$('[data-href]').forEach(function (el) { var v = t(el.getAttribute('data-href')); if (v) el.setAttribute('href', v); });
    $$('[data-tel]').forEach(function (el) { el.setAttribute('href', 'tel:' + t(el.getAttribute('data-tel')).replace(/\s/g, '')); });
    $$('[data-mail]').forEach(function (el) { el.setAttribute('href', 'mailto:' + t(el.getAttribute('data-mail')).trim()); });
    $$('[data-ph]').forEach(function (el) { var v = t(el.getAttribute('data-ph')); el.placeholder = v; el.setAttribute('aria-label', v); });
    $$('[data-video-key]').forEach(function (el) {
      var v = t(el.getAttribute('data-video-key'));
      el.setAttribute('data-video', v);
      el.hidden = !v;
    });
    $$('[data-icon]').forEach(function (el) { el.innerHTML = icon(el.getAttribute('data-icon')); });
    var tk = document.body.getAttribute('data-title');
    if (tk && t(tk)) document.title = t(tk);
    var md = $('meta[name="description"]');
    if (md && t('page.description')) md.setAttribute('content', t('page.description'));
  }

  /* ---------- logo size (Content: brand.logo_height, _mobile, _footer, in pixels) ---------- */
  function applyLogoSize() {
    var root = document.documentElement.style;
    var px = function (k, fb) { var n = num(t(k)); return (n >= 12 && n <= 300 ? n : fb); };
    var h = px('brand.logo_height', 44), hm = px('brand.logo_height_mobile', Math.min(h, 36)), hf = px('brand.logo_height_footer', h);
    root.setProperty('--logo-h', h + 'px');
    root.setProperty('--logo-h-mobile', hm + 'px');
    root.setProperty('--logo-h-footer', hf + 'px');
    // grow the header bar if the logo is taller than it
    var mobile = window.innerWidth <= 900;
    var need = (mobile ? hm : h) + 24, base = mobile ? 64 : 72;
    if (t('brand.logo') && need > base) root.setProperty('--header-h', need + 'px'); else root.removeProperty('--header-h');
  }

  /* ---------- single combined image (car + background in one picture) ----------
     Content key "<section>.full_image" (e.g. hero.full_image). When filled, the
     section shows that one picture at its own proportions and hides the
     separate background + car layers. "<section>.full_image_position" picks
     which part stays in view on narrow screens (default: right bottom). */
  function applyFullImages() {
    $$('[data-full]').forEach(function (sec) {
      var k = sec.getAttribute('data-full');
      var src = t(k + '.full_image');
      var img = sec.querySelector(':scope > img.full-img');
      if (!src) { sec.classList.remove('is-full'); if (img) img.remove(); return; }
      if (!img) { img = document.createElement('img'); img.className = 'full-img'; img.alt = ''; sec.appendChild(img); }
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.style.objectPosition = t(k + '.full_image_position') || 'right bottom';
      sec.classList.add('is-full');
    });
  }

  /* ---------- shared header & footer ---------- */
  function renderHeader() {
    var h = $('#site-header'); if (!h) return;
    var here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var links = list('nav').map(function (n) {
      var url = pick(n.url, '#');
      var active = url.split('#')[0].toLowerCase() === here ? ' is-active' : '';
      return '<a class="nav-link' + active + '" href="' + esc(url) + '">' + esc(fill(n.label)) + '</a>';
    }).join('');
    var logo = t('brand.logo')
      ? '<img class="logo-img" src="' + esc(t('brand.logo')) + '" alt="' + esc(t('brand.name')) + '">'
      : '<span class="logo-mark">' + icon('logo') + '</span><span class="logo-text">' + esc(t('brand.name')) + '</span>';
    h.innerHTML =
      '<div class="container header-inner">' +
        '<a class="logo" href="index.html">' + logo + '</a>' +
        '<nav class="main-nav" id="mainNav">' + links +
          '<a class="btn btn-primary btn-sm nav-cta" href="' + esc(t('header.cta_link')) + '">' + esc(t('header.cta_label')) + '</a>' +
        '</nav>' +
        '<button class="nav-toggle" type="button" aria-label="Open menu" aria-expanded="false">' + icon('menu') + '</button>' +
      '</div>';
  }

  function renderFooter() {
    var f = $('#site-footer'); if (!f) return;
    var cols = {};
    (S.footer || []).forEach(function (r) {
      if (!r.column) return;
      (cols[r.column] = cols[r.column] || []).push(r);
    });
    var colHtml = Object.keys(cols).map(function (c) {
      return '<div class="footer-col"><h5>' + esc(fill(c)) + '</h5>' + cols[c].map(function (r) {
        return '<a href="' + esc(pick(r.url, '#')) + '">' + esc(fill(r.label)) + '</a>';
      }).join('') + '</div>';
    }).join('');
    var socials = ['instagram', 'facebook', 'x', 'linkedin', 'whatsapp'].filter(function (s) { return t('social.' + s); })
      .map(function (s) { return '<a href="' + esc(t('social.' + s)) + '" aria-label="' + s + '" target="_blank" rel="noopener">' + icon(s) + '</a>'; }).join('');
    var logo = t('brand.logo')
      ? '<img class="logo-img" src="' + esc(t('brand.logo')) + '" alt="' + esc(t('brand.name')) + '">'
      : '<span class="logo-mark">' + icon('logo') + '</span><span class="logo-text">' + esc(t('brand.name')) + '</span>';
    f.innerHTML =
      '<div class="container footer-grid">' +
        '<div class="footer-brand"><a class="logo" href="index.html">' + logo + '</a>' +
          '<p>' + rich(t('footer.about')) + '</p><div class="socials">' + socials + '</div></div>' +
        colHtml +
        '<div class="footer-col footer-contact"><h5>' + esc(t('footer.hotline_label')) + '</h5>' +
          '<a class="hotline" href="tel:' + esc(t('footer.hotline').replace(/\s/g, '')) + '">' + esc(t('footer.hotline')) + '</a>' +
          '<a href="mailto:' + esc(t('footer.email')) + '">' + esc(t('footer.email')) + '</a>' +
          '<span>' + rich(t('footer.address')) + '</span></div>' +
      '</div>' +
      '<div class="container footer-bottom"><span>' + esc(t('footer.copyright')) + '</span></div>';
  }

  /* ---------- fleet helpers ---------- */
  function cars() { return list('fleet'); }
  function featuredCars() { var f = cars().filter(function (c) { return yes(c.featured); }); return f.length ? f : cars(); }
  function categories() { return uniq(cars().map(function (c) { return String(c.category || '').trim(); })); }
  function carImg(c) { return esc(pick(c.image, PH_CAR)); }
  function carId(c, i) { return esc(pick(c.id, 'car-' + i)); }

  /* ---------- home: carousel ---------- */
  function renderCarousel() {
    var stage = $('#fleetCarousel'); if (!stage) return;
    var list_ = featuredCars();
    if (state.car >= list_.length) state.car = 0;
    stage.innerHTML = list_.map(function (c, i) {
      return '<div class="car-slide" data-slide="' + i + '">' +
        '<div class="car-slide-head"><h3>' + esc(c.name) + '</h3><p>' + esc(c.tagline || c.category) + '</p></div>' +
        '<img src="' + carImg(c) + '" alt="' + esc(c.name) + '" loading="lazy">' +
        '<a class="text-link car-slide-link" href="fleet.html#' + carId(c, i) + '">' + esc(t('fleet.cta')) + ' ' + icon('arrow') + '</a>' +
        '</div>';
    }).join('');
    var dots = $('#fleetDots');
    if (dots) dots.innerHTML = list_.map(function (_, i) { return '<button type="button" aria-label="Slide ' + (i + 1) + '" data-dot="' + i + '"></button>'; }).join('');
    updateCarousel();
  }
  function updateCarousel() {
    var slides = $$('#fleetCarousel .car-slide'); var n = slides.length; if (!n) return;
    slides.forEach(function (s, i) {
      var d = i - state.car;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      s.className = 'car-slide ' + (d === 0 ? 'is-center' : d === -1 ? 'is-left' : d === 1 ? 'is-right' : 'is-hidden');
    });
    $$('#fleetDots button').forEach(function (b, i) { b.classList.toggle('is-active', i === state.car); });
  }

  /* ---------- home: feature strip, showcase ---------- */
  function renderFeatures() {
    var el = $('#featureStrip'); if (!el) return;
    el.innerHTML = list('features').map(function (f) {
      return '<div class="feature"><span class="feature-ico">' + icon(f.icon) + '</span><div><h4>' + esc(fill(f.title)) + '</h4><p>' + esc(fill(f.text)) + '</p></div></div>';
    }).join('');
  }
  function renderShowcase() {
    var tabs = $('#showcaseTabs'); if (!tabs) return;
    var items = list('showcase');
    if (state.tab >= items.length) state.tab = 0;
    tabs.innerHTML = items.map(function (it, i) {
      return '<button type="button" class="tab' + (i === state.tab ? ' is-active' : '') + '" data-tab="' + i + '">' + esc(fill(it.tab)) + '</button>';
    }).join('');
    var cur = items[state.tab]; if (!cur) return;
    var img = $('#showcaseImg'); if (img) { img.src = pick(cur.image, PH_CAR); img.alt = fill(cur.tab); }
    var cap = $('#showcaseCaption'); if (cap) cap.innerHTML = rich(fill(cur.caption));
  }

  /* ---------- finder & compare ---------- */
  function renderFinder() {
    var btns = $('#budgetButtons'); if (!btns) return;
    var ranges = S.budget_ranges || [];
    if (state.budget >= ranges.length) state.budget = 0;
    btns.innerHTML = ranges.map(function (r, i) {
      return '<button type="button" class="budget-btn' + (i === state.budget ? ' is-active' : '') + '" data-budget="' + i + '">' + esc(fill(r.label)) + '</button>';
    }).join('');
    var r = ranges[state.budget] || {};
    var min = num(r.min), max = String(r.max || '').trim() === '' ? Infinity : num(r.max);
    var found = cars().filter(function (c) { var p = num(c.price); return p >= min && p <= max; }).slice(0, 3);
    var box = $('#finderCars');
    box.innerHTML = found.length ? found.map(function (c, i) {
      return '<a class="finder-car" href="fleet.html#' + carId(c, i) + '"><img src="' + carImg(c) + '" alt="' + esc(c.name) + '" loading="lazy">' +
        '<strong>' + esc(c.name) + '</strong><span>' + esc(t('finder.from')) + ' ' + money(c.price) + esc(t('fleetpage.per_day')) + '</span></a>';
    }).join('') : '<p class="muted small">' + esc(t('finder.empty')) + '</p>';
  }

  function renderCompare() {
    var sel = $('#compareSelect'); if (!sel) return;
    var cats = categories().filter(function (c) { return cars().filter(function (x) { return x.category === c; }).length >= 2; });
    var opts = [['__top', t('compare.top_label')]].concat(cats.map(function (c) { return [c, c]; }));
    if (!opts.some(function (o) { return o[0] === state.compare; })) state.compare = '__top';
    sel.innerHTML = opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === state.compare ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
    var set = state.compare === '__top' ? featuredCars() : cars().filter(function (c) { return c.category === state.compare; });
    set = set.slice(0, 3);
    var rows = [
      ['compare.row_price', function (c) { return money(c.price); }],
      ['compare.row_seats', function (c) { return esc(c.seats); }],
      ['compare.row_trans', function (c) { return esc(c.transmission); }],
      ['compare.row_fuel', function (c) { return esc(c.fuel); }],
      ['compare.row_bags', function (c) { return esc(c.luggage); }]
    ];
    $('#compareTable').innerHTML =
      '<table class="compare-table"><thead><tr><th></th>' + set.map(function (c) {
        return '<th><img src="' + carImg(c) + '" alt="" loading="lazy"><span>' + esc(c.name) + '</span></th>';
      }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
        return '<tr><td>' + esc(t(r[0])) + '</td>' + set.map(function (c) { return '<td>' + r[1](c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
  }

  /* ---------- stats, smart list, class chips, offers ---------- */
  function renderStats() {
    $$('[data-stats]').forEach(function (el) {
      var page = el.getAttribute('data-stats');
      el.innerHTML = (S.stats || []).filter(function (s) { return String(s.page || 'home').trim().toLowerCase() === page; }).map(function (s) {
        return '<div class="stat"><strong>' + esc(s.value) + '<small>' + esc(s.unit) + '</small></strong><span>' + esc(fill(s.label)) + '</span></div>';
      }).join('');
    });
  }
  function renderSmartList() {
    var el = $('#smartList'); if (!el) return;
    el.innerHTML = t('cards.c2_list').split('|').filter(Boolean).map(function (x) {
      return '<li>' + icon('check') + '<span>' + esc(x.trim()) + '</span></li>';
    }).join('');
  }
  function renderClasses() {
    var el = $('#classChips'); if (!el) return;
    var cats = categories();
    if (state.cls >= cats.length) state.cls = 0;
    el.innerHTML = cats.map(function (c, i) {
      return '<button type="button" class="class-chip' + (i === state.cls ? ' is-active' : '') + '" data-cls="' + i + '"><i></i>' + esc(c) + '</button>';
    }).join('');
    var car = cars().filter(function (c) { return c.category === cats[state.cls]; })[0];
    if (!car) return;
    var img = $('#classCarImg'); img.src = pick(car.image, PH_CAR); img.alt = car.name;
    $('#classCarInfo').innerHTML = '<strong>' + esc(car.name) + '</strong><span>' + esc(t('finder.from')) + ' ' + money(car.price) + esc(t('fleetpage.per_day')) + '</span>';
  }
  function renderOffers() {
    var el = $('#offersList'); if (!el) return;
    el.innerHTML = list('offers').map(function (o) {
      return '<div class="offer"><span class="offer-ico">' + icon(o.icon) + '</span><div><strong>' + esc(fill(o.title)) + '</strong><span>' + esc(fill(o.text)) + '</span></div></div>';
    }).join('');
  }

  /* ---------- forms: vehicle & branch selects ---------- */
  function renderSelects() {
    var preCar = new URLSearchParams(location.search).get('car');
    $$('select[data-options="vehicles"]').forEach(function (sel) {
      var keep = sel.value || '';
      var html = '<option value="">' + esc(t('form.vehicle')) + '</option>';
      categories().forEach(function (cat) {
        html += '<optgroup label="' + esc(cat) + '">' + cars().filter(function (c) { return c.category === cat; }).map(function (c, i) {
          var id = pick(c.id, c.name);
          var selected = (keep ? keep === c.name : preCar === id) ? ' selected' : '';
          return '<option value="' + esc(c.name) + '"' + selected + '>' + esc(c.name) + ' (' + money(c.price) + esc(t('fleetpage.per_day')) + ')</option>';
        }).join('') + '</optgroup>';
      });
      sel.innerHTML = html;
    });
    $$('select[data-options="branches"]').forEach(function (sel) {
      var keep = sel.value || '';
      var regions = uniq(list('branches').map(function (b) { return b.region; }));
      sel.innerHTML = '<option value="">' + esc(t('form.branch')) + '</option>' + regions.map(function (r) {
        return '<optgroup label="' + esc(r) + '">' + list('branches').filter(function (b) { return b.region === r; }).map(function (b) {
          var v = b.name + ' (' + b.region + ')';
          return '<option value="' + esc(v) + '"' + (keep === v ? ' selected' : '') + '>' + esc(b.name) + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
    });
  }

  /* ---------- map (Leaflet + OpenStreetMap) ---------- */
  var maps = {};
  function branchPoints(region) {
    return list('branches').filter(function (b) { return !region || b.region === region; })
      .map(function (b) { return { b: b, ll: [parseFloat(b.lat), parseFloat(b.lng)] }; })
      .filter(function (p) { return !isNaN(p.ll[0]) && !isNaN(p.ll[1]); });
  }
  function renderMaps() {
    $$('.branch-map').forEach(function (el) {
      if (!window.L) { el.innerHTML = '<p class="muted small map-fallback">Map could not load.</p>'; return; }
      var id = el.id;
      var m = maps[id];
      if (!m) {
        var map = L.map(el, { scrollWheelZoom: false, attributionControl: true });
        L.tileLayer(t('map.tiles') || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18, subdomains: 'abcd',
          attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
        }).addTo(map);
        m = maps[id] = { map: map, layer: L.layerGroup().addTo(map) };
      }
      m.layer.clearLayers();
      branchPoints().forEach(function (p) {
        var b = p.b;
        L.marker(p.ll, { icon: L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [18, 18], iconAnchor: [9, 9] }) })
          .bindPopup('<strong>' + esc(b.name) + '</strong><br>' + esc(b.address) + (b.phone ? '<br><a href="tel:' + esc(String(b.phone).replace(/\s/g, '')) + '">' + esc(b.phone) + '</a>' : ''))
          .addTo(m.layer);
      });
      focusRegion(state.region, true);
      setTimeout(function () { m.map.invalidateSize(); }, 250);
    });
  }
  function focusRegion(region, instant) {
    var pts = branchPoints(region).map(function (p) { return p.ll; });
    Object.keys(maps).forEach(function (k) {
      var map = maps[k].map;
      if (!pts.length) { map.setView([6.5, 5.5], 6); return; }
      var opts = { padding: [30, 30], maxZoom: region ? 11 : 8 };
      if (instant) map.fitBounds(pts, opts); else map.flyToBounds(pts, opts);
    });
    $$('.region-card').forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-region') === region); });
  }
  function renderRegions() {
    $$('.region-cards').forEach(function (el) {
      var all = '<button type="button" class="region-card' + (!state.region ? ' is-active' : '') + '" data-region="">' +
        '<strong>' + esc(t('branches.show_all')) + '</strong><span>' + list('branches').length + ' ' + esc(t('branches.count_label')) + '</span></button>';
      el.innerHTML = all + (S.regions || []).map(function (r) {
        var n = list('branches').filter(function (b) { return b.region === r.region; }).length;
        return '<button type="button" class="region-card' + (state.region === r.region ? ' is-active' : '') + '" data-region="' + esc(r.region) + '">' +
          '<strong>' + esc(fill(r.title || r.region)) + '</strong><span>' + n + ' ' + esc(t('branches.count_label')) + '</span>' +
          (r.subtitle ? '<em>' + esc(fill(r.subtitle)) + '</em>' : '') + '</button>';
      }).join('');
    });
  }
  function renderBranchList() {
    var el = $('#branchList'); if (!el) return;
    var regions = uniq(list('branches').map(function (b) { return b.region; }));
    el.innerHTML = regions.map(function (r) {
      return '<div class="branch-group"><h4>' + esc(r) + '</h4>' + list('branches').filter(function (b) { return b.region === r; }).map(function (b) {
        return '<button type="button" class="branch-item" data-lat="' + esc(b.lat) + '" data-lng="' + esc(b.lng) + '">' +
          '<span class="branch-ico">' + icon('pin') + '</span><span><strong>' + esc(b.name) + '</strong><small>' + esc(b.address) + '</small>' +
          (b.phone ? '<small>' + esc(b.phone) + '</small>' : '') + '</span></button>';
      }).join('') + '</div>';
    }).join('');
  }

  /* ---------- stories & news ---------- */
  function renderStories() {
    var el = $('#storiesList'); if (!el) return;
    el.innerHTML = list('stories').map(function (s) {
      var v = pick(s.video_url, '');
      return '<button type="button" class="story"' + (v ? ' data-video="' + esc(v) + '"' : '') + '>' +
        '<span class="story-media"><img src="' + esc(pick(s.image, PH_PHOTO)) + '" alt="" loading="lazy"><span class="play">' + icon('play') + '</span></span>' +
        '<strong>' + esc(fill(s.title)) + '</strong><small>' + esc(fill(s.subtitle)) + '</small></button>';
    }).join('');
  }
  function renderNews() {
    var el = $('#newsList'); if (!el) return;
    el.innerHTML = list('news').map(function (n) {
      return '<a class="news-item" href="' + esc(pick(n.url, '#')) + '"><img src="' + esc(pick(n.image, PH_PHOTO)) + '" alt="" loading="lazy">' +
        '<span><strong>' + esc(fill(n.title)) + '</strong><small>' + esc(n.date) + '</small></span></a>';
    }).join('');
  }

  /* ---------- fleet page ---------- */
  function renderFleetGrid() {
    var grid = $('#fleetGrid'); if (!grid) return;
    var cats = categories();
    if (state.filter !== '__all' && cats.indexOf(state.filter) < 0) state.filter = '__all';
    $('#fleetFilters').innerHTML = [['__all', t('fleetpage.all_label')]].concat(cats.map(function (c) { return [c, c]; })).map(function (o) {
      return '<button type="button" class="chip' + (o[0] === state.filter ? ' is-active' : '') + '" data-filter="' + esc(o[0]) + '">' + esc(o[1]) + '</button>';
    }).join('');
    grid.innerHTML = cars().map(function (c, i) {
      if (state.filter !== '__all' && c.category !== state.filter) return '';
      var bg = pick(c.image_bg, '');
      return '<article class="fleet-card" id="' + carId(c, i) + '">' +
        '<div class="fleet-card-media layered">' +
          '<div class="layer-bg"' + (bg ? ' style="background-image:url(&quot;' + esc(bg) + '&quot;)"' : '') + '></div>' +
          '<span class="tag">' + esc(c.category) + '</span>' +
          '<img class="layer-fg" src="' + carImg(c) + '" alt="' + esc(c.name) + '" loading="lazy"></div>' +
        '<div class="fleet-card-body"><h3>' + esc(c.name) + '</h3><p class="muted small">' + esc(c.tagline) + '</p>' +
          '<ul class="specs">' +
            '<li>' + icon('seat') + esc(c.seats) + '</li><li>' + icon('gear') + esc(c.transmission) + '</li>' +
            '<li>' + icon('fuel') + esc(c.fuel) + '</li><li>' + icon('bag') + esc(c.luggage) + '</li></ul>' +
          '<div class="fleet-card-foot"><div class="price"><small>' + esc(t('finder.from')) + '</small><strong>' + money(c.price) + '</strong><small>' + esc(t('fleetpage.per_day')) + '</small></div>' +
          '<a class="btn btn-primary btn-sm" href="contact.html?car=' + encodeURIComponent(pick(c.id, c.name)) + '#book">' + esc(t('fleetpage.book_label')) + '</a></div>' +
        '</div></article>';
    }).join('');
  }
  function renderServices() {
    var el = $('#servicesGrid'); if (!el) return;
    el.innerHTML = list('services').map(function (s) {
      var img = pick(s.image, '');
      return '<a class="service-card" href="' + esc(pick(s.link, '#')) + '">' +
        (img ? '<img class="service-img" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
        '<span class="service-ico">' + icon(s.icon) + '</span><h3>' + esc(fill(s.title)) + '</h3><p>' + esc(fill(s.text)) + '</p>' +
        '<span class="text-link">' + icon('arrow') + '</span></a>';
    }).join('');
  }

  /* ---------- about page ---------- */
  function renderAbout() {
    var v = $('#valuesGrid');
    if (v) v.innerHTML = list('values').map(function (x) {
      return '<div class="value-card"><span class="feature-ico">' + icon(x.icon) + '</span><h3>' + esc(fill(x.title)) + '</h3><p>' + esc(fill(x.text)) + '</p></div>';
    }).join('');
    var tl = $('#timeline');
    if (tl) tl.innerHTML = list('timeline').map(function (x) {
      return '<div class="tl-item"><span class="tl-year">' + esc(x.year) + '</span><h4>' + esc(fill(x.title)) + '</h4><p>' + esc(fill(x.text)) + '</p></div>';
    }).join('');
    var tm = $('#teamGrid');
    if (tm) tm.innerHTML = list('team').map(function (x) {
      return '<figure class="team-card"><img src="' + esc(pick(x.photo, PH_PHOTO)) + '" alt="' + esc(x.name) + '" loading="lazy"><figcaption><strong>' + esc(x.name) + '</strong><span>' + esc(fill(x.role)) + '</span></figcaption></figure>';
    }).join('');
  }


  /* ---------- auto-trim empty transparent space around car cut-outs ----------
     Many car PNGs have big empty margins, which makes the car look like it's
     floating. This crops each transparent image to the car itself. Works for
     images in your GitHub repo (and any host that allows it); others are left as-is. */
  var trimCache = {};
  var TRIM_SEL = 'img.logo-img, img.layer-fg, .car-slide img, .finder-car img, .compare-table img, #classCarImg, #showcaseImg';
  function trimImage(img) {
    var cur = img.getAttribute('src') || '';
    var src = /^data:/.test(cur) ? img.getAttribute('data-src-orig') : cur;
    if (!src || /^blob:|^data:/.test(src) || /\.(jpe?g)(\?|$)/i.test(src)) return;
    if (trimCache[src] === false) return;
    if (trimCache[src]) { if (img.src !== trimCache[src]) { img.setAttribute('data-src-orig', src); img.src = trimCache[src]; } return; }
    if (trimCache[src + '#busy']) { trimCache[src + '#busy'].push(img); return; }
    var waiting = trimCache[src + '#busy'] = [img];
    var probe = new Image();
    if (!/^(\/|\.|[a-z0-9_-]+\/)/i.test(src) && src.indexOf(location.origin) !== 0) probe.crossOrigin = 'anonymous';
    probe.onload = function () {
      var out = false;
      try {
        var w = probe.naturalWidth, h = probe.naturalHeight;
        if (w && h) {
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var ctx = c.getContext('2d'); ctx.drawImage(probe, 0, 0);
          var d = ctx.getImageData(0, 0, w, h).data;
          var top = h, bottom = -1, left = w, right = -1, x, y, step = Math.max(1, Math.floor(Math.min(w, h) / 400));
          for (y = 0; y < h; y += step) for (x = 0; x < w; x += step) {
            if (d[(y * w + x) * 4 + 3] > 24) {
              if (y < top) top = y; if (y > bottom) bottom = y;
              if (x < left) left = x; if (x > right) right = x;
            }
          }
          if (bottom >= 0) {
            top = Math.max(0, top - step); left = Math.max(0, left - step);
            bottom = Math.min(h - 1, bottom + step); right = Math.min(w - 1, right + step);
            var cw = right - left + 1, ch = bottom - top + 1;
            if (cw * ch < w * h * 0.94) {           // only bother if there's real empty space
              var o = document.createElement('canvas'); o.width = cw; o.height = ch;
              o.getContext('2d').drawImage(c, left, top, cw, ch, 0, 0, cw, ch);
              out = o.toDataURL('image/png');
            }
          }
        }
      } catch (e) { out = false; }               // other host without permission: leave it
      trimCache[src] = out; delete trimCache[src + '#busy'];
      if (out) waiting.forEach(function (im) {
        var a = im.getAttribute('src') || '';
        var cur = /^data:/.test(a) ? im.getAttribute('data-src-orig') : a;
        if (cur === src) { im.setAttribute('data-src-orig', src); im.src = out; }
      });
    };
    probe.onerror = function () { trimCache[src] = false; delete trimCache[src + '#busy']; };
    probe.src = src;
  }
  function trimAll() { $$(TRIM_SEL).forEach(function (img) { if (img.getAttribute('src')) trimImage(img); }); }

  /* ---------- render everything ---------- */
  function renderAll() {
    var steps = [applyLogoSize, renderHeader, renderFooter, bind, applyFullImages, renderCarousel, renderFeatures, renderShowcase, renderFinder, renderCompare,
      renderStats, renderSmartList, renderClasses, renderOffers, renderSelects, renderRegions, renderBranchList, renderMaps,
      renderStories, renderNews, renderFleetGrid, renderServices, renderAbout, trimAll];
    steps.forEach(function (fn) { try { fn(); } catch (e) { console.error('[Onlys] ' + fn.name, e); } });
    if (location.hash && !renderAll.scrolled) {
      renderAll.scrolled = true;
      var target = document.getElementById(location.hash.slice(1));
      if (target) setTimeout(function () { target.scrollIntoView(); }, 50);
    }
  }

  /* ---------- video modal ---------- */
  function embedUrl(u) {
    var m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
    if (m) return 'https://www.youtube.com/embed/' + m[1] + '?autoplay=1&rel=0';
    var v = u.match(/vimeo\.com\/(\d+)/);
    if (v) return 'https://player.vimeo.com/video/' + v[1] + '?autoplay=1';
    return '';
  }
  function openVideo(u) {
    var src = embedUrl(u);
    if (!src) { window.open(u, '_blank', 'noopener'); return; }
    var m = $('#videoModal');
    if (!m) {
      m = document.createElement('div'); m.id = 'videoModal'; m.className = 'modal';
      m.innerHTML = '<div class="modal-box"><button type="button" class="modal-close" aria-label="Close">' + icon('close') + '</button><div class="modal-frame"></div></div>';
      document.body.appendChild(m);
    }
    $('.modal-frame', m).innerHTML = '<iframe src="' + esc(src) + '" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>';
    m.classList.add('is-open');
  }
  function closeVideo() { var m = $('#videoModal'); if (m) { m.classList.remove('is-open'); $('.modal-frame', m).innerHTML = ''; } }

  /* ---------- events (delegated, attached once) ---------- */
  function attach() {
    document.addEventListener('click', function (e) {
      var el;
      if ((el = e.target.closest('.nav-toggle'))) {
        var open = document.body.classList.toggle('nav-open');
        el.setAttribute('aria-expanded', open); el.innerHTML = icon(open ? 'close' : 'menu'); return;
      }
      if (e.target.closest('.main-nav a')) { document.body.classList.remove('nav-open'); }
      if ((el = e.target.closest('[data-carousel]'))) {
        var n = $$('#fleetCarousel .car-slide').length; if (!n) return;
        state.car = (state.car + parseInt(el.getAttribute('data-carousel'), 10) + n) % n; updateCarousel(); return;
      }
      if ((el = e.target.closest('[data-dot]'))) { state.car = +el.getAttribute('data-dot'); updateCarousel(); return; }
      if ((el = e.target.closest('.car-slide.is-left, .car-slide.is-right'))) { e.preventDefault(); state.car = +el.getAttribute('data-slide'); updateCarousel(); return; }
      if ((el = e.target.closest('[data-tab]'))) { state.tab = +el.getAttribute('data-tab'); renderShowcase(); return; }
      if ((el = e.target.closest('[data-budget]'))) { state.budget = +el.getAttribute('data-budget'); renderFinder(); return; }
      if ((el = e.target.closest('[data-cls]'))) { state.cls = +el.getAttribute('data-cls'); renderClasses(); return; }
      if ((el = e.target.closest('[data-filter]'))) { state.filter = el.getAttribute('data-filter'); renderFleetGrid(); return; }
      if ((el = e.target.closest('.region-card'))) { state.region = el.getAttribute('data-region'); focusRegion(state.region); return; }
      if ((el = e.target.closest('.branch-item'))) {
        var ll = [parseFloat(el.getAttribute('data-lat')), parseFloat(el.getAttribute('data-lng'))];
        Object.keys(maps).forEach(function (k) { maps[k].map.flyTo(ll, 13); });
        var mapEl = $('.branch-map'); if (mapEl && window.innerWidth < 900) mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if ((el = e.target.closest('[data-video]'))) { var u = el.getAttribute('data-video'); if (u) { e.preventDefault(); openVideo(u); } return; }
      if (e.target.closest('.modal-close') || e.target.id === 'videoModal') { closeVideo(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeVideo(); });
    document.addEventListener('change', function (e) {
      if (e.target.id === 'compareSelect') { state.compare = e.target.value; renderCompare(); }
    });
    document.addEventListener('submit', onSubmit);

    var header = $('#site-header');
    var onScroll = function () { if (header) header.classList.toggle('is-scrolled', window.scrollY > 30); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    window.addEventListener('resize', function () { try { applyLogoSize(); } catch (e) {} });

    // hero side navigation highlight
    var side = $$('.side-nav a');
    if (side.length && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) side.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id); });
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      side.forEach(function (a) { var s = $(a.getAttribute('href')); if (s) io.observe(s); });
    }

    // reveal on scroll
    if ('IntersectionObserver' in window) {
      var rv = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); rv.unobserve(en.target); } });
      }, { threshold: 0.12 });
      $$('.reveal').forEach(function (el) { rv.observe(el); });
    } else { $$('.reveal').forEach(function (el) { el.classList.add('is-in'); }); }
  }

  function onSubmit(e) {
    var form = e.target.closest('form[data-form]'); if (!form) return;
    e.preventDefault();
    var status = $('.form-status', form), btn = $('button[type="submit"]', form);
    var setStatus = function (msg, cls) { status.textContent = msg; status.className = 'form-status ' + (cls || ''); };
    if (!API) { setStatus(t('form.demo'), 'is-warn'); return; }
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = v; });
    data.form = form.getAttribute('data-form');
    data.page = location.pathname.split('/').pop() || 'index.html';
    btn.disabled = true; setStatus(t('form.sending'));
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error(j && j.error);
        setStatus(t('form.success'), 'is-ok'); form.reset(); renderSelects();
      })
      .catch(function (err) { console.warn(err); setStatus(t('form.error'), 'is-err'); })
      .then(function () { btn.disabled = false; });
  }

  /* ---------- start ---------- */
  function init() {
    var cached = API ? readCache() : null;
    S = merge(cached ? cached.data : null);
    if (cached) lastJSON = JSON.stringify(cached.data);
    renderAll();
    attach();
    if (API && !cached) {
      // first visit: hold the page briefly so the placeholder brand doesn't flash
      setTimeout(reveal, CFG.WAIT_MS || 2500);
    } else { reveal(); }
    fetchLive(cached);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
