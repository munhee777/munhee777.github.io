/*
 * main.js — 모션과 상관없이 늘 동작해야 하는 화면 동작
 * 헤더 상태, 현재 장 표시, 프로젝트 탭, 문제 해결 아코디언, 처리량 격자, 이메일 복사
 */
(function () {
  'use strict';

  function refreshTriggers() {
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }

  // ---------- 헤더: 스크롤하면 배경을 깐다 ----------
  var header = document.querySelector('.site-header');
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- 현재 보고 있는 섹션을 메뉴에 표시 ----------
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  if ('IntersectionObserver' in window && links.length) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('is-active'); a.removeAttribute('aria-current'); });
        var link = byId[entry.target.id];
        if (link) { link.classList.add('is-active'); link.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(byId).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) io.observe(section);
    });
  }

  // ---------- 문제 해결 아코디언 ----------
  document.querySelectorAll('.incident-toggle').forEach(function (button) {
    button.addEventListener('click', function () {
      var item = button.closest('.incident');
      var open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      item.classList.toggle('is-open', open);
      // 패널 높이가 바뀌면 아래쪽 스크롤 트리거 위치를 다시 잰다
      setTimeout(refreshTriggers, 480);
    });
  });

  // ---------- 프로젝트 안의 탭 (좌우 화살표로도 이동) ----------
  document.querySelectorAll('[data-tabs]').forEach(function (wrap) {
    // 프로젝트 묶음 안에 각 프로젝트의 탭 묶음이 또 있으므로, 이 묶음에 바로 속한 탭만 고른다
    var tabs = Array.prototype.slice.call(wrap.querySelectorAll('[role="tab"]')).filter(function (t) { return t.closest('[data-tabs]') === wrap; });
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        var wasHidden = panel.hidden;
        panel.hidden = !on;
        if (!on || !wasHidden) return;
        if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          window.gsap.fromTo(panel, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' });
        }
        panel.dispatchEvent(new CustomEvent('tab:show'));
      });
      refreshTriggers(); // 패널 높이가 바뀌면 아래쪽 스크롤 트리거 위치를 다시 잰다
    }
    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { select(tab); });
      tab.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        var next = tabs[(index + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        next.focus();
        select(next);
      });
    });
  });

  // 숨은 탭 안을 가리키는 링크는 그 탭을 먼저 연다 (motion.js의 부드러운 스크롤보다 먼저 등록돼 먼저 실행된다)
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[href^="#"]');
    var target = link && link.getAttribute('href').length > 1 && document.getElementById(link.getAttribute('href').slice(1));
    var panel = target && target.closest('[role="tabpanel"]');
    if (panel && panel.hidden) document.querySelector('[aria-controls="' + panel.id + '"]').click();
  });

  // ---------- 초당 처리량 격자 (칸 하나 = 초당 6건) ----------
  // 정해진 무작위 순서로 켜져서 숫자가 늘수록 화면이 고르게 채워진다
  function TpsGrid(canvas) {
    var ctx = canvas.getContext('2d');
    var cols = 45, rows = 10, total = cols * rows;
    var rank = new Array(total);
    var order = [];
    var n, seed = 7;
    for (n = 0; n < total; n++) order.push(n);
    for (n = total - 1; n > 0; n--) {
      seed = (seed * 16807) % 2147483647;
      var j = seed % (n + 1);
      var tmp = order[n]; order[n] = order[j]; order[j] = tmp;
    }
    order.forEach(function (cell, position) { rank[cell] = position; });

    var lit = Number(canvas.getAttribute('data-lit')) || 0;
    var colors = {};
    function readColors() {
      var cs = getComputedStyle(canvas);
      colors.on = cs.getPropertyValue('--go').trim() || '#2440FF';
      colors.off = cs.getPropertyValue('--shade').trim() || '#ECEFF4';
    }
    function draw(count) {
      if (count != null) lit = count;
      var rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = Math.round(rect.width * dpr), h = Math.round(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      var gap = rect.width < 420 ? 2 : 3;
      var size = Math.min((rect.width - gap * (cols - 1)) / cols, (rect.height - gap * (rows - 1)) / rows);
      for (var c = 0; c < total; c++) {
        ctx.fillStyle = rank[c] < lit ? colors.on : colors.off;
        ctx.fillRect((c % cols) * (size + gap), Math.floor(c / cols) * (size + gap), size, size);
      }
    }
    readColors();
    if ('ResizeObserver' in window) new ResizeObserver(function () { draw(); }).observe(canvas);
    draw();
    window.addEventListener('theme:change', function () { readColors(); draw(); });
    return { draw: draw };
  }

  // ---------- 이메일 복사 ----------
  document.querySelectorAll('[data-copy]').forEach(function (button) {
    var label = button.textContent;
    button.addEventListener('click', function () {
      if (!navigator.clipboard) { button.textContent = '주소를 직접 복사해 주세요'; return; }
      navigator.clipboard.writeText(button.getAttribute('data-copy')).then(function () {
        button.textContent = '복사했습니다';
      }, function () {
        button.textContent = '주소를 직접 복사해 주세요';
      });
      setTimeout(function () { button.textContent = label; }, 2000);
    });
  });

  // ---------- 다크 / 라이트 ----------
  // 첫 값은 index.html 맨 위 스크립트가 정했다(저장한 값 → 기기 설정 순). 여기서는 바꾸기만 한다.
  var themeRoot = document.documentElement;
  var themeBtn = document.querySelector('[data-theme-toggle]');
  function applyTheme(theme, save) {
    themeRoot.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#090C10' : '#EFEDE6');
    if (themeBtn) themeBtn.setAttribute('aria-checked', String(theme === 'dark'));
    if (save) { try { localStorage.setItem('theme', theme); } catch (e) { /* 저장 못 해도 이번 방문엔 적용된다 */ } }
    window.dispatchEvent(new CustomEvent('theme:change'));
  }
  if (themeBtn) {
    themeBtn.setAttribute('aria-checked', String(themeRoot.getAttribute('data-theme') === 'dark'));
    themeBtn.addEventListener('click', function () {
      themeRoot.classList.add('theme-anim');
      applyTheme(themeRoot.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
      setTimeout(function () { themeRoot.classList.remove('theme-anim'); }, 400);
    });
  }
  // 저장한 선택이 없으면 기기의 다크 모드 설정을 따라간다
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    var saved; try { saved = localStorage.getItem('theme'); } catch (err) { /* 무시 */ }
    if (!saved) applyTheme(e.matches ? 'dark' : 'light', false);
  });
  // 인쇄는 늘 라이트로
  var beforePrint = null;
  window.addEventListener('beforeprint', function () { beforePrint = themeRoot.getAttribute('data-theme'); themeRoot.setAttribute('data-theme', 'light'); });
  window.addEventListener('afterprint', function () { if (beforePrint) themeRoot.setAttribute('data-theme', beforePrint); beforePrint = null; });

  var gridCanvas = document.querySelector('[data-tps-grid]');
  if (gridCanvas && gridCanvas.getContext) window.tpsGrid = TpsGrid(gridCanvas);

  // ---------- 전후 비교 막대·칸: 마지막 값으로 그려 둔다 (motion.js가 탭을 열 때 처음부터 재생) ----------
  // data-seq는 단계별 값, data-max는 막대 끝(= 개선 전) 값, 칸은 data-total개
  document.querySelectorAll('[data-seq]').forEach(function (el) {
    var seq = el.getAttribute('data-seq').split(' ').map(Number);
    var last = seq[seq.length - 1];
    var fill = el.querySelector('.bar-fill');
    if (fill) fill.style.transform = 'scaleX(' + last / Number(el.getAttribute('data-max')) + ')';
    if (el.classList.contains('cells')) {
      for (var i = 0; i < Number(el.getAttribute('data-total')); i++) {
        var cell = document.createElement('i');
        if (i < last) cell.className = 'is-on';
        el.appendChild(cell);
      }
    }
  });
})();
