/* SEOUL MAP · 테마별 7종 — Leaflet 인터랙티브 지도 */
(function () {
  "use strict";

  var GU = window.SEOUL_GU;
  var META = window.SEOUL_META;
  var PLACES = window.SEOUL_PLACES;

  var THEMES = [
    { id: "shop", name: "쇼핑", e: "🛍️", c: "#e64980" },
    { id: "park", name: "테마파크", e: "🎢", c: "#f76707" },
    { id: "food", name: "맛집", e: "🍽️", c: "#f59f00" },
    { id: "popup", name: "팝업", e: "\u2728\uFE0F", c: "#7048e8", badge: "12/26–29" },
    { id: "fashion", name: "패션", e: "👕", c: "#1c7ed6" },
    { id: "play", name: "환대·오락", e: "🎮", c: "#0ca678" },
    { id: "culture", name: "교양·문학", e: "📚", c: "#5f3dc4" }
  ];
  var THEME_BY = {};
  THEMES.forEach(function (t) { THEME_BY[t.id] = t; });

  var metaByGu = {};
  META.forEach(function (m) { metaByGu[m.gu] = m; });
  var FALLBACK = { region: "근교", color: "#868e96", intro: "서울 밖 근교" };

  function metaOf(gu) { return metaByGu[gu] || FALLBACK; }
  function themeOf(p) { return p.th ? THEME_BY[p.th] : null; }
  function colorOf(p) { var t = themeOf(p); return t ? t.c : metaOf(p.gu).color; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function isMobile() { return window.matchMedia("(max-width: 860px)").matches; }

  /* ── 지도 ─────────────────────────────────────────── */
  var map = L.map("map", {
    zoomControl: true, minZoom: 9, maxZoom: 19, zoomSnap: 1,
    attributionControl: true, zoomAnimation: true, tap: true
  }).setView([37.5665, 126.978], 11);
  map.zoomControl.setPosition("bottomright");

  var baseDark = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    { attribution: 'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a> · OpenStreetMap contributors',
      maxZoom: 19, maxNativeZoom: 16, crossOrigin: true });
  var baseLight = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    { attribution: 'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a> · OpenStreetMap contributors',
      maxZoom: 19, maxNativeZoom: 16, crossOrigin: true });
  baseDark.addTo(map);

  function guStyle(f, light) {
    return {
      color: f.properties.color, weight: 1.5, opacity: light ? 0.55 : 0.42,
      fillColor: f.properties.color, fillOpacity: light ? 0.075 : 0.035, lineJoin: "round"
    };
  }
  var guLayer = L.geoJSON(GU, {
    style: function (f) { return guStyle(f, document.documentElement.classList.contains("light")); },
    onEachFeature: function (f, layer) {
      layer.on("mouseover", function () { layer.setStyle({ weight: 2.4, opacity: 0.9, fillOpacity: 0.11 }); });
      layer.on("mouseout", function () { layer.setStyle(guStyle(f, document.documentElement.classList.contains("light"))); });
      layer.on("click", function () { selectGu(f.properties.name); });
    }
  }).addTo(map);

  /* 구 이름 라벨 */
  var labelLayer = L.layerGroup().addTo(map);
  META.forEach(function (m) {
    if (m.gu === "과천시") return;
    var icon = L.divIcon({ className: "gu-label", html: '<span>' + m.gu + "</span>", iconSize: null, iconAnchor: [0, 0] });
    L.marker(m.center, { icon: icon, interactive: false, keyboard: false }).addTo(labelLayer);
  });
  function syncLabels() {
    var show = map.getZoom() <= 12.5;
    if (show && !map.hasLayer(labelLayer)) map.addLayer(labelLayer);
    if (!show && map.hasLayer(labelLayer)) map.removeLayer(labelLayer);
  }
  map.on("zoomend", syncLabels);

  /* ── 팝업 카드 ─────────────────────────────────────── */
  function cardHtml(p) {
    var t = themeOf(p);
    var m = metaOf(p.gu);
    var c = t ? t.c : m.color;
    var q = encodeURIComponent(p.n + " " + p.gu);
    var naver = "https://map.naver.com/p/search/" + q;
    var kakao = "https://map.kakao.com/link/search/" + q;
    var google = "https://www.google.com/maps/search/?api=1&query=" + p.y + "," + p.x;

    var html = '<div class="card" style="--c:' + c + '">' +
      '<div class="card-hero">' +
        '<div class="hero-emoji">' + (p.e || "📍") + "</div>" +
        '<div class="hero-text">' +
          (t ? '<span class="chip-theme">' + t.e + " " + t.name + "</span>"
             : '<span class="chip-theme" style="background:' + m.color + '">📍 ' + esc(m.region) + "권역</span>") +
          '<h3 class="card-title">' + esc(p.n) + "</h3>" +
          '<div class="card-where">' + esc(p.gu) + " · " + esc(p.d) +
            (p.c && p.c !== (t && t.name) ? ' · ' + esc(p.c) : "") + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="card-body">' +
        '<p class="card-desc">' + esc(p.t) + "</p>";

    if (p.pr) {
      html += '<div class="price-row"><span class="pico">🎫</span>' +
        '<span class="ptext">' + esc(p.pr) + "</span>" +
        '<i class="ptag' + (p.pk === "official" ? "" : " ref") + '">' + (p.pk === "official" ? "공식" : "참고") + "</i></div>";
    }

    var tags = [];
    if (p.win) tags.push('<span class="mtag win">12/26~29 운영</span>');
    if (p.exp) tags.push('<span class="mtag exp">📅 ' + esc(p.exp) + "</span>");
    if (p.hrs) tags.push('<span class="mtag">🕒 ' + esc(p.hrs) + "</span>");
    if (tags.length) html += '<div class="meta-row">' + tags.join("") + "</div>";

    if (p.bk) {
      html += '<a class="book-btn" href="' + esc(p.bk) + '" target="_blank" rel="noopener">🎫 ' +
        esc(p.bkl || "예매 · 공식 사이트") + "</a>";
    }
    html += '<div class="map-links">' +
      '<a class="naver" href="' + naver + '" target="_blank" rel="noopener"><b>N</b>네이버</a>' +
      '<a class="kakao" href="' + kakao + '" target="_blank" rel="noopener"><b>K</b>카카오</a>' +
      '<a class="google" href="' + google + '" target="_blank" rel="noopener"><b>G</b>구글</a>' +
      "</div></div></div>";
    return html;
  }

  /* ── 핀 ───────────────────────────────────────────── */
  var allMarkers = [];
  var markerByKey = {};
  PLACES.forEach(function (p) {
    var c = colorOf(p);
    var icon = L.divIcon({
      className: "pin-wrap",
      html: '<div class="pin" style="--c:' + c + '"><span>' + (p.e || "📍") + "</span></div>",
      iconSize: [33, 33], iconAnchor: [16, 30], popupAnchor: [0, -26]
    });
    var mk = L.marker([p.y, p.x], { icon: icon, title: p.n + " · " + p.gu, key: p.id, th: p.th, riseOnHover: true });
    mk.bindPopup(cardHtml(p), {
      maxWidth: 300, minWidth: 288, autoPan: true, autoPanPadding: [22, 22],
      closeButton: true, className: "place-popup", keepInView: false
    });
    mk.on("click", function () {
      markSelected(p.id);
      if (isMobile() && !sidebar.classList.contains("collapsed")) toggleSheet(true);
    });
    allMarkers.push(mk);
    markerByKey[p.id] = mk;
  });

  var useCluster = typeof L.markerClusterGroup === "function";
  var group = useCluster
    ? L.markerClusterGroup({
        maxClusterRadius: 46,
        disableClusteringAtZoom: 14,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: false,
        removeOutsideVisibleBounds: true,
        chunkedLoading: true,
        iconCreateFunction: function (cluster) {
          var kids = cluster.getAllChildMarkers();
          var ths = {}, gus = {};
          kids.forEach(function (k) { if (k.options.th) ths[k.options.th] = 1; });
          var thKeys = Object.keys(ths);
          var n = cluster.getChildCount();
          var size = n < 5 ? 34 : n < 15 ? 42 : n < 40 ? 50 : 58;
          var mixed = thKeys.length > 1;
          var col = thKeys.length === 1 ? THEME_BY[thKeys[0]].c : "#343a40";
          if (!thKeys.length) { mixed = true; }
          return L.divIcon({
            html: '<div class="cluster' + (mixed ? " multi" : "") + '" style="--c:' + col +
              ';font-size:' + Math.round(size / 3.1) + 'px">' + n + (n >= 10 ? "<small>곳</small>" : "") + "</div>",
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
      if (el) el.classList.toggle("sel", m.options.key === id);
    });
  }

  /* ── 상태 ─────────────────────────────────────────── */
  var currentTheme = null;
  var currentGu = null;
  var query = "";

  function norm(s) { return String(s).toLowerCase().replace(/\s+/g, ""); }

  function matches(p, q) {
    if (currentTheme && p.th !== currentTheme) return false;
    if (currentGu && p.gu !== currentGu) return false;
    if (!q) return true;
    var t = themeOf(p);
    return (norm(p.n) + "|" + norm(p.d) + "|" + norm(p.gu) + "|" + norm(p.c) +
      "|" + norm(p.t) + "|" + norm(t ? t.name + t.e : "")).indexOf(q) >= 0;
  }
  function filteredPlaces() {
    var q = norm(query);
    return PLACES.filter(function (p) { return matches(p, q); });
  }

  function applyMarkers(list) {
    var ids = {};
    list.forEach(function (p) { ids[p.id] = 1; });
    var show = allMarkers.filter(function (m) { return ids[m.options.key]; });
    group.clearLayers();
    if (useCluster) group.addLayers(show);
    else show.forEach(function (m) { group.addLayer(m); });
  }

  /* ── DOM ──────────────────────────────────────────── */
  var tabsEl = document.getElementById("themeTabs");
  var chipsEl = document.getElementById("chips");
  var listEl = document.getElementById("placeList");
  var titleEl = document.getElementById("listTitle");
  var countEl = document.getElementById("listCount");
  var emptyEl = document.getElementById("emptyState");
  var introEl = document.getElementById("guIntro");
  var subtitleEl = document.getElementById("subtitle");
  var sideNoteEl = document.getElementById("sideNote");
  var sidebar = document.getElementById("sidebar");

  /* 테마 탭 */
  var tabEls = {};
  var allTab = document.createElement("button");
  allTab.type = "button";
  allTab.className = "ttab all";
  allTab.innerHTML = '<span class="te">🗺️</span><span class="tn">전체</span><span class="tc"></span>';
  allTab.addEventListener("click", function () { selectTheme(null); });
  tabsEl.appendChild(allTab);
  tabEls.__all = allTab;

  THEMES.forEach(function (t) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ttab";
    b.style.setProperty("--c", t.c);
    b.dataset.theme = t.id;
    b.innerHTML = '<span class="te">' + t.e + '</span><span class="tn">' + t.name + '</span><span class="tc"></span>' +
      (t.badge ? '<span class="badge">' + t.badge + "</span>" : "");
    b.title = t.name + " 테마만 보기";
    b.addEventListener("click", function () { selectTheme(t.id); });
    tabsEl.appendChild(b);
    tabEls[t.id] = b;
  });

  function renderTabCounts() {
    Object.keys(tabEls).forEach(function (k) {
      var el = tabEls[k];
      var n = PLACES.filter(function (p) {
        if (k !== "__all" && p.th !== k) return false;
        if (currentGu && p.gu !== currentGu) return false;
        if (query) return matches(p, norm(query));
        return true;
      }).length;
      el.querySelector(".tc").textContent = n;
      el.classList.toggle("on", k === "__all" ? !currentTheme : currentTheme === k);
    });
  }

  /* 구 칩 */
  var guChips = {};
  var allChip = document.createElement("button");
  allChip.type = "button";
  allChip.className = "chip all";
  allChip.style.setProperty("--c", "#6ea8ff");
  allChip.innerHTML = '<span class="dot"></span>서울 전체';
  allChip.addEventListener("click", function () { selectGu(null); });
  chipsEl.appendChild(allChip);
  guChips.__all = allChip;

  META.forEach(function (m) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.gu = m.gu;
    b.style.setProperty("--c", m.color);
    b.innerHTML = '<span class="dot"></span>' + (m.gu === "과천시" ? "근교·과천" : m.gu);
    b.title = m.gu + " · " + m.intro;
    b.addEventListener("click", function () { selectGu(m.gu); });
    chipsEl.appendChild(b);
    guChips[m.gu] = b;
  });

  function renderChips() {
    Object.keys(guChips).forEach(function (k) {
      var el = guChips[k];
      el.classList.toggle("on", k === "__all" ? !currentGu : currentGu === k);
    });
  }

  /* 목록 */
  function renderList() {
    var list = filteredPlaces();
    var t = currentTheme ? THEME_BY[currentTheme] : null;
    titleEl.textContent = (t ? t.e + " " + t.name : currentGu || (query ? "검색 결과" : "서울 전체"));
    countEl.textContent = list.length + "곳";

    listEl.innerHTML = "";
    list.forEach(function (p) {
      var c = colorOf(p);
      var tt = themeOf(p);
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "place-item";
      btn.dataset.key = p.id;
      btn.style.setProperty("--c", c);
      btn.innerHTML =
        '<span class="no-badge">' + (p.e || "📍") + "</span>" +
        '<span class="pi-main">' +
          '<span class="pi-name">' + esc(p.n) + "</span>" +
          '<span class="pi-meta">' + esc(p.gu) + " " + esc(p.d) + " · " + (tt ? tt.e + " " + tt.name : esc(p.c)) + "</span>" +
          (p.pr ? '<span class="pi-price">🎫 ' + esc(p.pr) + "</span>" : "") +
        "</span>" +
        '<span class="pi-go">›</span>';
      btn.addEventListener("click", function () { focusPlace(p.id); });
      li.appendChild(btn);
      listEl.appendChild(li);
    });
    emptyEl.hidden = list.length !== 0;
    applyMarkers(list);
    return list;
  }

  function updateSubtitle() {
    var list = filteredPlaces();
    var t = currentTheme ? THEME_BY[currentTheme] : null;
    var where = currentGu ? currentGu : "서울 전체";
    subtitleEl.textContent = (t ? t.e + " " + t.name + " · " : "") + where + " " + list.length + "곳";
    if (currentTheme === "popup") {
      sideNoteEl.textContent = "2026년 12월 26~29일 사이 실제 운영이 확인된 서울 팝업만 모았어요. 기간·예약 방법은 카드의 공식 안내를 확인하세요.";
    } else if (currentTheme) {
      sideNoteEl.textContent = "핀을 누르면 이모지·입장료·예매 링크가 담긴 카드가 열립니다.";
    } else {
      sideNoteEl.textContent = "구를 고르면 그 구로 확대되고, 테마를 고르면 테마만 남습니다.";
    }
  }

  /* 확대 */
  function fitOptions(extra) {
    var o = { duration: 0.8 };
    if (isMobile()) {
      var peek = isSheetCollapsed()
        ? peekPx()
        : Math.min(window.innerHeight * 0.42, 340);
      o.paddingTopLeft = [12, 12];
      o.paddingBottomRight = [12, peek + 12];
    } else {
      o.paddingTopLeft = [24, 24];
      o.paddingBottomRight = [24, 24];
    }
    if (extra && extra.maxZoom) o.maxZoom = extra.maxZoom;
    return o;
  }

  function fitPlaces(list, maxZoom) {
    if (!list.length) return;
    var b = L.latLngBounds(list.map(function (p) { return [p.y, p.x]; }));
    map.flyToBounds(b.pad(0.12), fitOptions({ maxZoom: maxZoom || 15 }));
  }

  function boundsOfGu(gu) {
    var f = GU.features.filter(function (x) { return x.properties.name === gu; })[0];
    return f ? L.geoJSON(f).getBounds() : null;
  }

  function selectTheme(id) {
    currentTheme = id || null;
    renderTabCounts();
    renderChips();
    var list = renderList();
    updateSubtitle();
    introEl.hidden = true;
    map.closePopup();
    markSelected(null);
    fitPlaces(list, id ? 13 : 11);
  }

  function selectGu(gu) {
    currentGu = gu || null;
    if (gu) {
      query = "";
      document.getElementById("search").value = "";
      document.getElementById("searchClear").hidden = true;
    }
    renderChips();
    renderTabCounts();
    var list = renderList();
    updateSubtitle();

    if (currentGu) {
      var m = metaOf(currentGu);
      introEl.hidden = false;
      introEl.innerHTML = "<strong>" + esc(currentGu) + "</strong> · " + esc(m.region) + "권역 — " + esc(m.intro) +
        "<br>" + list.length + "곳을 지도에 표시했어요.";
      if (list.length > 1) fitPlaces(list, 14);
      else if (list.length === 1) map.flyTo([list[0].y, list[0].x], 15, { duration: 0.7 });
    } else {
      introEl.hidden = true;
      if (list.length) fitPlaces(list, currentTheme ? 13 : 11);
    }
    map.closePopup();
    markSelected(null);
    return list;
  }

  /* 장소 포커스 */
  function focusPlace(id) {
    var p = null;
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i].id === id) { p = PLACES[i]; break; }
    if (!p) return;
    var mk = markerByKey[id];
    if (isMobile()) toggleSheet(true);
    map.flyTo([p.y, p.x], Math.max(map.getZoom(), 16), { duration: 0.7 });
    markSelected(id);
    if (mk) {
      var opened = false;
      var open = function () { if (!opened) { opened = true; mk.openPopup(); } };
      map.once("moveend", function () { setTimeout(open, 60); });
      setTimeout(open, 1100);
    }
    Array.prototype.forEach.call(listEl.children, function (li) {
      var b = li.querySelector(".place-item");
      if (b) b.classList.toggle("on", b.dataset.key === id);
    });
  }

  /* 검색 */
  var searchEl = document.getElementById("search");
  var clearEl = document.getElementById("searchClear");
  var timer = null;
  searchEl.addEventListener("input", function () {
    query = searchEl.value.trim();
    clearEl.hidden = !query;
    clearTimeout(timer);
    timer = setTimeout(function () {
      renderTabCounts();
      var list = renderList();
      updateSubtitle();
      if (query && list.length) fitPlaces(list, 15);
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
    searchEl.value = ""; query = ""; clearEl.hidden = true; renderList(); updateSubtitle(); searchEl.focus();
  });

  /* 버튼 */
  document.getElementById("btnReset").addEventListener("click", function () {
    searchEl.value = ""; query = ""; clearEl.hidden = true;
    currentTheme = null;
    selectGu(null);
    renderTabCounts();
    map.flyToBounds(L.geoJSON(GU).getBounds(), fitOptions());
  });

  var themeBtn = document.getElementById("btnTheme");
  function setTheme(light) {
    document.documentElement.classList.toggle("light", light);
    themeBtn.textContent = light ? "🌙" : "☀️";
    var tm = document.querySelector('meta[name="theme-color"]');
    if (tm) tm.setAttribute("content", light ? "#eaeff7" : "#070b16");
    if (map) {
      if (light) { map.removeLayer(baseDark); baseLight.addTo(map); }
      else { map.removeLayer(baseLight); baseDark.addTo(map); }
    }
    if (guLayer) guLayer.setStyle(function (f) { return guStyle(f, light); });
    try { localStorage.setItem("seoulmap-theme", light ? "light" : "dark"); } catch (e) {}
  }
  themeBtn.addEventListener("click", function () {
    setTheme(!document.documentElement.classList.contains("light"));
  });
  try {
    var saved = localStorage.getItem("seoulmap-theme");
    setTheme(saved === "light");
  } catch (e) { setTheme(false); }

  /* ── 모바일 바텀시트 ──────────────────────────────── */
  var handleEl = document.getElementById("sheetHandle");
  var headEl = document.querySelector(".side-head");
  var toggleBtn = document.getElementById("sheetToggle");
  var toggleArrow = toggleBtn ? toggleBtn.querySelector(".st-arrow") : null;
  var toggleLabel = toggleBtn ? toggleBtn.querySelector(".st-label") : null;
  var sheetTimer = null;
  var suppressClickUntil = 0;
  var drag = null;

  /* 접힘 상태에서 남겨야 하는 높이 = 핸들 + 헤더 한 줄 (칩이 잘려 보이지 않게) */
  function peekPx() {
    if (!handleEl || !headEl) return 88;
    var cs = getComputedStyle(headEl);
    var padTop = parseFloat(cs.paddingTop) || 0;
    var padBottom = parseFloat(cs.paddingBottom) || 0;
    var rowEl = headEl.querySelector(".side-title");
    var rowH = Math.max(rowEl ? rowEl.getBoundingClientRect().height : 0,
                        toggleBtn ? toggleBtn.getBoundingClientRect().height : 0);
    var handleH = handleEl.getBoundingClientRect().height || 24;
    return Math.round(handleH + padTop + padBottom + rowH + 6);
  }

  function isSheetCollapsed() { return sidebar.classList.contains("collapsed"); }

  function syncPeek() {
    if (!isMobile()) { document.documentElement.style.removeProperty("--peek"); return; }
    document.documentElement.style.setProperty("--peek", peekPx() + "px");
  }

  /* 지도 하단 컨트롤(어트리뷰션·줌)이 시트에 가리지 않도록 높이 전달 */
  function syncMapCover() {
    if (!isMobile()) { document.documentElement.style.removeProperty("--sheet-cover"); return; }
    var cover = isSheetCollapsed() ? peekPx() : Math.round(sidebar.offsetHeight);
    document.documentElement.style.setProperty("--sheet-cover", cover + "px");
  }

  function syncSheetUi() {
    var open = !isSheetCollapsed();
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
      toggleBtn.setAttribute("aria-label", open ? "목록 접기" : "목록 열기");
      if (toggleArrow) toggleArrow.textContent = open ? "▼" : "▲";
      if (toggleLabel) toggleLabel.textContent = open ? "접기" : "목록 열기";
    }
    if (handleEl) {
      handleEl.setAttribute("aria-expanded", open ? "true" : "false");
      handleEl.setAttribute("aria-label", open ? "목록 접기" : "목록 열기");
    }
    syncMapCover();
  }

  function setSheet(collapsed) {
    if (!isMobile()) return;
    sidebar.classList.toggle("collapsed", !!collapsed);
    sidebar.style.transform = "";
    syncPeek();
    syncSheetUi();
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(function () { map.invalidateSize(); syncSheetUi(); }, 360);
  }

  function toggleSheet(collapse) {
    setSheet(typeof collapse === "boolean" ? collapse : !isSheetCollapsed());
  }

  function collapseOffset() { return Math.max(0, sidebar.offsetHeight - peekPx()); }

  function dragStart(y) {
    if (!isMobile()) return;
    drag = { y0: y, base: isSheetCollapsed() ? collapseOffset() : 0, dy: 0, moved: false };
    sidebar.classList.add("dragging");
  }

  function dragMove(y, ev) {
    if (!drag) return;
    var dy = y - drag.y0;
    drag.dy = dy;
    if (Math.abs(dy) > 10) drag.moved = true;
    var max = collapseOffset();
    var next = Math.min(Math.max(drag.base + dy, 0), max);
    sidebar.style.transform = "translateY(" + Math.round(next) + "px)";
    if (ev && ev.cancelable) ev.preventDefault();
  }

  function dragAbort() {
    drag = null;
    sidebar.classList.remove("dragging");
    sidebar.style.transform = "";
  }

  function dragEnd() {
    if (!drag) return;
    var dy = drag.dy, moved = drag.moved, base = drag.base;
    var max = collapseOffset();
    drag = null;
    sidebar.classList.remove("dragging");
    sidebar.style.transform = "";
    suppressClickUntil = Date.now() + 450;
    if (!moved) { toggleSheet(); return; }
    var to;
    if (dy <= -28) to = false;                     // 위로 쓸어올림 → 열기
    else if (dy >= 28) to = true;                  // 아래로 쓸어내림 → 접기
    else to = (base + dy) > max * 0.5;             // 살짝만 움직였으면 제자리
    setSheet(to);
  }

  function bindSheetDrag(el) {
    if (!el) return;
    el.addEventListener("touchstart", function (e) {
      if (!isMobile() || e.touches.length !== 1) return;
      dragStart(e.touches[0].clientY);
    }, { passive: true });
    el.addEventListener("touchmove", function (e) {
      if (!drag || e.touches.length !== 1) return;
      dragMove(e.touches[0].clientY, e);
    }, { passive: false });
    el.addEventListener("touchend", function () { dragEnd(); });
    el.addEventListener("touchcancel", dragAbort);
  }
  bindSheetDrag(handleEl);
  bindSheetDrag(headEl);

  /* 탭/클릭: 핸들·헤더·토글 버튼 어디를 눌러도 열리고 닫힘 */
  if (handleEl) handleEl.addEventListener("click", function () {
    if (Date.now() < suppressClickUntil) return;
    toggleSheet();
  });
  if (toggleBtn) toggleBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (Date.now() < suppressClickUntil) return;
    toggleSheet();
  });
  if (headEl) headEl.addEventListener("click", function (e) {
    if (Date.now() < suppressClickUntil) return;
    if (e.target && e.target.closest && e.target.closest("button")) return;
    toggleSheet();
  });

  window.addEventListener("resize", function () {
    map.invalidateSize();
    syncPeek();
    syncMapCover();
  });
  window.addEventListener("orientationchange", function () {
    setTimeout(function () { map.invalidateSize(); syncPeek(); syncSheetUi(); }, 250);
  });

  /* 시작 */
  if (isMobile()) sidebar.classList.add("collapsed");
  syncPeek();
  syncSheetUi();
  renderTabCounts();
  renderChips();
  renderList();
  updateSubtitle();
  syncLabels();
  function fitSeoul() {
    map.invalidateSize();
    syncPeek();
    syncMapCover();
    map.fitBounds(L.geoJSON(GU).getBounds(), fitOptions());
  }
  requestAnimationFrame(fitSeoul);
  setTimeout(fitSeoul, 260);
  map.on("popupclose", function () { markSelected(null); });

  /* 검증용 훅 */
  window.__seoul = {
    map: map, markers: allMarkers, places: PLACES, themes: THEMES,
    selectTheme: selectTheme, selectGu: selectGu, focusPlace: focusPlace,
    filtered: filteredPlaces, setTheme: setTheme,
    setSheet: setSheet, toggleSheet: toggleSheet, isCollapsed: isSheetCollapsed,
    peek: peekPx,
    count: function (th) { return PLACES.filter(function (p) { return th ? p.th === th : true; }).length; },
    visible: function () { return filteredPlaces().length; }
  };
})();
