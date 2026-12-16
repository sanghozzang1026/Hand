/* 서울 250 — Leaflet 기반 인터랙티브 지도 */
(function () {
  "use strict";

  var GU = window.SEOUL_GU;
  var META = window.SEOUL_META;
  var PLACES = window.SEOUL_PLACES;
  var metaByGu = {};
  META.forEach(function (m) { metaByGu[m.gu] = m; });

  var CAT = {
    "명소": { e: "🏛️" }, "공원": { e: "🌳" }, "자연": { e: "⛰️" },
    "거리": { e: "🛍️" }, "문화": { e: "🎨" }, "시장": { e: "🧺" },
    "맛집": { e: "🍢" }, "한강": { e: "🌊" }, "체험": { e: "🎠" }
  };
  var REGION_COLOR = { "도심": "#e4572e", "서북": "#7048e8", "동북": "#1c7ed6", "서남": "#2f9e44", "동남": "#d6336c" };

  var isMobile = function () { return window.matchMedia("(max-width: 860px)").matches; };

  /* 모바일에서는 하단 시트가 지도를 가리므로 그만큼 여백을 두고 확대한다 */
  function fitOptions(extra) {
    var o = { duration: 0.8 };
    if (isMobile()) {
      var sheet = document.getElementById("sidebar");
      var h = sheet ? sheet.offsetHeight : 160;
      o.paddingTopLeft = [8, 8];
      o.paddingBottomRight = [8, h + 8];
      if (extra && extra.maxZoom) o.maxZoom = extra.maxZoom;
    } else if (extra && extra.maxZoom) {
      o.maxZoom = extra.maxZoom;
    }
    return o;
  }

  /* ── 지도 ─────────────────────────────────────────── */
  var map = L.map("map", {
    zoomControl: true, minZoom: 9, maxZoom: 19, zoomSnap: 0.5,
    attributionControl: true, zoomAnimation: true, tap: true
  }).setView([37.5665, 126.978], 11);
  map.zoomControl.setPosition("bottomright");

  var ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 기여자';
  var tileLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: ATTR, maxZoom: 19, crossOrigin: true
  }).addTo(map);

  /* ── 구 경계 ───────────────────────────────────────── */
  var guLayer = L.geoJSON(GU, {
    style: function (f) {
      return {
        color: f.properties.color, weight: 1.4, opacity: 0.55,
        fillColor: f.properties.color, fillOpacity: 0.05, lineJoin: "round"
      };
    },
    onEachFeature: function (f, layer) {
      var name = f.properties.name;
      layer.on("mouseover", function () {
        if (currentGu !== name) layer.setStyle({ weight: 2.6, opacity: 0.95, fillOpacity: 0.12 });
      });
      layer.on("mouseout", function () {
        if (currentGu !== name) guLayer.resetStyle(layer);
      });
      layer.on("click", function () { selectGu(name); });
      f.layer = layer;
    }
  }).addTo(map);

  /* 선택된 구 강조 */
  var selectedOutline = null;

  /* ── 구 이름 라벨 ──────────────────────────────────── */
  var labelLayer = L.layerGroup().addTo(map);
  META.forEach(function (m) {
    var icon = L.divIcon({ className: "gu-label", html: m.gu, iconSize: null, iconAnchor: [0, 0] });
    L.marker(m.center, { icon: icon, interactive: false, keyboard: false }).addTo(labelLayer);
  });
  function syncLabels() {
    var show = map.getZoom() <= 12.5;
    if (show && !map.hasLayer(labelLayer)) map.addLayer(labelLayer);
    if (!show && map.hasLayer(labelLayer)) map.removeLayer(labelLayer);
  }
  map.on("zoomend", syncLabels);

  /* ── 핀 ───────────────────────────────────────────── */
  function popupHtml(p) {
    var m = metaByGu[p.gu];
    var c = CAT[p.c] ? CAT[p.c].e : "📍";
    var q = encodeURIComponent(p.n + " " + p.gu);
    var naver = "https://map.naver.com/p/search/" + q;
    var kakao = "https://map.kakao.com/link/search/" + q;
    var google = "https://www.google.com/maps/search/?api=1&query=" + p.y + "," + p.x;
    return '' +
      '<div class="card" style="--c:' + m.color + '">' +
        '<div class="card-top">' +
          '<div class="card-kicker"><span class="no">' + p.no + '</span>' + p.gu + " · " + p.d + '</div>' +
          '<h3 class="card-title">' + esc(p.n) + '</h3>' +
          '<span class="card-cat">' + c + " " + p.c + '</span>' +
        '</div>' +
        '<div class="card-body">' +
          '<p class="card-desc">' + esc(p.t) + '</p>' +
          '<div class="card-links">' +
            '<a class="naver" href="' + naver + '" target="_blank" rel="noopener"><b>N</b>네이버</a>' +
            '<a class="kakao" href="' + kakao + '" target="_blank" rel="noopener"><b>K</b>카카오</a>' +
            '<a class="google" href="' + google + '" target="_blank" rel="noopener"><b>G</b>구글</a>' +
          '</div>' +
        '</div>' +
      '</div>';
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var allMarkers = [];
  var markerByKey = {};
  PLACES.forEach(function (p) {
    var col = metaByGu[p.gu].color;
    var icon = L.divIcon({
      className: "pin-wrap",
      html: '<div class="pin" style="--c:' + col + '"><span>' + p.no + "</span></div>",
      iconSize: [26, 26], iconAnchor: [13, 26], popupAnchor: [0, -24]
    });
    var mk = L.marker([p.y, p.x], { icon: icon, title: p.n + " · " + p.gu, gu: p.gu, key: p.id, riseOnHover: true });
    mk.bindPopup(popupHtml(p), { maxWidth: 280, minWidth: 250, autoPan: true, autoPanPadding: [26, 26], closeButton: true, className: "place-popup" });
    mk.on("click", function () {
      markSelected(p.id);
      if (isMobile() && !document.getElementById("sidebar").classList.contains("collapsed")) toggleSheet(true);
    });
    allMarkers.push(mk);
    markerByKey[p.id] = mk;
  });

  /* 권역 범례 */
  var legendEl = document.getElementById("regionLegend");
  Object.keys(REGION_COLOR).forEach(function (r) {
    var sp = document.createElement("span");
    sp.innerHTML = '<i style="background:' + REGION_COLOR[r] + '"></i>' + r;
    legendEl.appendChild(sp);
  });

  var useCluster = typeof L.markerClusterGroup === "function";
  var group = useCluster
    ? L.markerClusterGroup({
        maxClusterRadius: 42,
        disableClusteringAtZoom: 13,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: false,
        removeOutsideVisibleBounds: true,
        chunkedLoading: true,
        iconCreateFunction: function (cluster) {
          var kids = cluster.getAllChildMarkers();
          var gus = {};
          kids.forEach(function (k) { gus[k.options.gu] = 1; });
          var mixed = Object.keys(gus).length > 1;
          var col = mixed ? "#2563eb" : metaByGu[kids[0].options.gu].color;
          var n = cluster.getChildCount();
          var size = n < 5 ? 32 : n < 15 ? 40 : n < 40 ? 48 : 56;
          return L.divIcon({
            html: '<div class="cluster' + (mixed ? " multi" : "") + '" style="--c:' + col + ';font-size:' + Math.round(size / 3.1) + 'px">' + n + (n >= 10 ? "<small>곳</small>" : "") + "</div>",
            className: "cluster-wrap", iconSize: [size, size]
          });
        }
      })
    : L.layerGroup();
  group.addTo(map);
  if (useCluster) group.addLayers(allMarkers);

  function markSelected(id) {
    allMarkers.forEach(function (m) {
      var el = m.getElement();
      if (!el) return;
      el.classList.toggle("sel", m.options.key === id);
    });
  }

  /* ── 상태 ─────────────────────────────────────────── */
  var currentGu = null;
  var query = "";

  function norm(s) { return String(s).toLowerCase().replace(/\s+/g, ""); }

  function filteredPlaces() {
    var q = norm(query);
    return PLACES.filter(function (p) {
      if (currentGu && p.gu !== currentGu) return false;
      if (!q) return true;
      return norm(p.n).indexOf(q) >= 0 || norm(p.d).indexOf(q) >= 0 || norm(p.gu).indexOf(q) >= 0 || norm(p.c).indexOf(q) >= 0;
    });
  }

  function applyMarkers(list) {
    var ids = {};
    list.forEach(function (p) { ids[p.id] = 1; });
    var show = allMarkers.filter(function (m) { return ids[m.options.key]; });
    if (useCluster) {
      group.clearLayers();
      group.addLayers(show);
    } else {
      group.clearLayers();
      show.forEach(function (m) { group.addLayer(m); });
    }
  }

  /* ── 사이드바 렌더 ─────────────────────────────────── */
  var chipsEl = document.getElementById("chips");
  var listEl = document.getElementById("placeList");
  var titleEl = document.getElementById("listTitle");
  var countEl = document.getElementById("listCount");
  var emptyEl = document.getElementById("emptyState");
  var introEl = document.getElementById("guIntro");
  var subtitleEl = document.getElementById("subtitle");

  var allChip = document.createElement("button");
  allChip.type = "button";
  allChip.className = "chip all on";
  allChip.style.setProperty("--c", "#111827");
  allChip.innerHTML = '<span class="dot"></span>서울 전체';
  allChip.addEventListener("click", function () { selectGu(null); });
  chipsEl.appendChild(allChip);

  META.forEach(function (m) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.gu = m.gu;
    b.style.setProperty("--c", m.color);
    b.innerHTML = '<span class="dot"></span>' + m.gu;
    b.title = m.gu + " · " + m.intro;
    b.addEventListener("click", function () { selectGu(m.gu); });
    chipsEl.appendChild(b);
  });

  function renderChips() {
    Array.prototype.forEach.call(chipsEl.children, function (el) {
      var on = currentGu ? el.dataset.gu === currentGu : el.classList.contains("all");
      el.classList.toggle("on", on);
    });
  }

  function renderList() {
    var list = filteredPlaces();
    titleEl.textContent = currentGu || (query ? "검색 결과" : "서울 전체");
    countEl.textContent = list.length + "곳";
    listEl.innerHTML = "";
    list.forEach(function (p) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "place-item";
      btn.dataset.key = p.id;
      btn.style.setProperty("--c", metaByGu[p.gu].color);
      btn.innerHTML =
        '<span class="no-badge">' + p.no + '</span>' +
        '<span class="pi-main"><span class="pi-name">' + esc(p.n) + '</span>' +
        '<span class="pi-meta">' + p.gu + " " + p.d + " · " + p.c + "</span></span>" +
        '<span class="pi-go">›</span>';
      btn.addEventListener("click", function () { focusPlace(p.id); });
      li.appendChild(btn);
      listEl.appendChild(li);
    });
    emptyEl.hidden = list.length !== 0;
    applyMarkers(list);
    return list;
  }

  function closePopup() { map.closePopup(); }

  function focusPlace(id) {
    var p = null;
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i].id === id) { p = PLACES[i]; break; }
    if (!p) return;
    var mk = markerByKey[id];
    if (isMobile()) toggleSheet(true);
    var targetZoom = Math.max(map.getZoom(), 16);
    map.flyTo([p.y, p.x], targetZoom, { duration: 0.7 });
    markSelected(id);
    if (mk) {
      /* 클러스터 해제 줌(13) 이상으로 확대하므로, 이동이 끝난 뒤 바로 팝업을 연다 */
      var opened = false;
      var open = function () {
        if (opened) return;
        opened = true;
        mk.openPopup();
      };
      map.once("moveend", function () { setTimeout(open, 60); });
      setTimeout(open, 1100);
    }
    Array.prototype.forEach.call(listEl.children, function (li) {
      var b = li.querySelector(".place-item");
      if (b) b.classList.toggle("on", b.dataset.key === id);
    });
    if (mk && mk.getElement()) mk.getElement().classList.add("sel");
  }

  function boundsOfGu(gu) {
    var f = GU.features.filter(function (x) { return x.properties.name === gu; })[0];
    return f ? L.geoJSON(f).getBounds() : null;
  }

  function selectGu(gu, opts) {
    opts = opts || {};
    currentGu = gu || null;
    if (gu) { query = ""; document.getElementById("search").value = ""; document.getElementById("searchClear").hidden = true; }
    renderChips();
    var list = renderList();

    if (currentGu) {
      var b = boundsOfGu(currentGu);
      if (b && opts.fly !== false) {
        var fo = fitOptions({ maxZoom: 14.5 });
        fo.duration = 0.8;
        map.flyToBounds(b.pad(0.05), fo);
      }
      introEl.hidden = false;
      introEl.innerHTML = "<strong>" + currentGu + "</strong> · " + metaByGu[currentGu].region +
        "권역 — " + esc(metaByGu[currentGu].intro) + ". <br>이 구의 10곳을 번호 순서대로 담았어요.";
      subtitleEl.textContent = currentGu + " 10곳을 지도에서 보고 있어요";
    } else {
      introEl.hidden = true;
      subtitleEl.textContent = "구를 고르면 그 구의 10곳으로 확대됩니다";
      if (opts.fly !== false) map.flyToBounds(L.geoJSON(GU).getBounds(), fitOptions());
    }
    closePopup();
    markSelected(null);
    return list;
  }

  /* ── 검색 ─────────────────────────────────────────── */
  var searchEl = document.getElementById("search");
  var clearEl = document.getElementById("searchClear");
  var t = null;
  searchEl.addEventListener("input", function () {
    query = searchEl.value.trim();
    clearEl.hidden = !query;
    clearTimeout(t);
    t = setTimeout(function () {
      var list = renderList();
      if (query && list.length) {
        var b = L.latLngBounds(list.map(function (p) { return [p.y, p.x]; }));
        var so = fitOptions({ maxZoom: 16 });
        so.duration = 0.7;
        map.flyToBounds(b.pad(0.12), so);
        subtitleEl.textContent = '"' + query + '" 검색 결과 ' + list.length + "곳";
      } else if (!query) {
        subtitleEl.textContent = currentGu ? currentGu + " 10곳을 지도에서 보고 있어요" : "구를 고르면 그 구의 10곳으로 확대됩니다";
      }
    }, 160);
  });
  searchEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      var list = filteredPlaces();
      if (list.length) focusPlace(list[0].id);
      searchEl.blur();
    }
    if (e.key === "Escape") { searchEl.value = ""; query = ""; clearEl.hidden = true; renderList(); }
  });
  clearEl.addEventListener("click", function () {
    searchEl.value = ""; query = ""; clearEl.hidden = true; renderList(); searchEl.focus();
  });

  /* ── 버튼들 ───────────────────────────────────────── */
  document.getElementById("btnReset").addEventListener("click", function () {
    searchEl.value = ""; query = ""; clearEl.hidden = true;
    selectGu(null);
  });

  var themeBtn = document.getElementById("btnTheme");
  function setTheme(dark) {
    document.body.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("dark", dark);
    themeBtn.textContent = dark ? "☀️" : "🌙";
    try { localStorage.setItem("seoul250-theme", dark ? "dark" : "light"); } catch (e) {}
  }
  themeBtn.addEventListener("click", function () {
    setTheme(!document.body.classList.contains("dark"));
  });
  try { if (localStorage.getItem("seoul250-theme") === "dark") setTheme(true); } catch (e) {}

  var sidebar = document.getElementById("sidebar");
  function toggleSheet(collapse) {
    var to = typeof collapse === "boolean" ? collapse : !sidebar.classList.contains("collapsed");
    sidebar.classList.toggle("collapsed", to);
    document.body.classList.toggle("sheet-collapsed", to);
  }
  document.getElementById("sheetHandle").addEventListener("click", function () { toggleSheet(); });

  /* ── 시작 ─────────────────────────────────────────── */
  renderChips();
  renderList();
  syncLabels();
  map.fitBounds(L.geoJSON(GU).getBounds(), fitOptions());
  map.on("popupclose", function () { markSelected(null); });

  /* 검증용 훅 */
  window.__seoul = {
    map: map, group: group, markers: allMarkers, places: PLACES, meta: META,
    selectGu: selectGu, focusPlace: focusPlace, filtered: filteredPlaces,
    openFirst: function (gu) { var l = filteredPlaces(); return l.length ? l[0].id : null; },
    count: function () { return allMarkers.length; }
  };
})();
