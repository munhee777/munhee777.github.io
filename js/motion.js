/*
 * motion.js — GSAP(ScrollTrigger, SplitText, ScrambleText) + Lenis
 *
 * 움직임은 세 군데에만 쓴다.
 *   1) 첫 화면 등장: 한 번의 짜인 시퀀스
 *   2) 성능 개선 탭: 열 때마다 개선 과정을 재생 (제주 야호 메인 목록, pAIr·청년핏 전후 비교)
 *   3) 사용자 동작에 대한 반응: 시뮬레이션, 아코디언, 버튼
 * 콘텐츠는 이 파일 없이도 모두 보이고, prefers-reduced-motion이면 모션을 끈다.
 * 규칙은 GreenSock 공식 gsap-skills(core, timeline, scrolltrigger, plugins, performance)를 따른다.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  var SplitText = window.SplitText;

  function emit(name) { window.dispatchEvent(new CustomEvent(name)); }
  function ready() { root.classList.add('motion-ready'); }

  if (!gsap || !ScrollTrigger || !SplitText) {
    ready();
    emit('intro:start');
    emit('intro:done');
    return;
  }

  gsap.registerPlugin(ScrollTrigger, SplitText);
  if (window.ScrambleTextPlugin) gsap.registerPlugin(window.ScrambleTextPlugin);

  var EASE = 'expo.out';
  var introPlayed = false;

  function cssColor(name, fallback) {
    return getComputedStyle(root).getPropertyValue(name).trim() || fallback;
  }
  function headerOffset() {
    var header = document.querySelector('.site-header');
    return (header ? header.offsetHeight : 68) + 12;
  }

  // ---------- 부드러운 스크롤 (Lenis를 GSAP ticker 하나로 구동) ----------
  function smoothScroll() {
    if (!window.Lenis) return null;
    var lenis = new window.Lenis({ autoRaf: false, lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    var tick = function (time) { lenis.raf(time * 1000); };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    var onClick = function (e) {
      var link = e.target.closest && e.target.closest('a[href^="#"]');
      if (!link || link.classList.contains('skip')) return;
      var hash = link.getAttribute('href');
      var target = hash.length > 1 && document.getElementById(hash.slice(1));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -headerOffset(), duration: 1.3 });
      history.replaceState(null, '', hash);
    };
    document.addEventListener('click', onClick);

    return function () {
      lenis.destroy();
      gsap.ticker.remove(tick);
      document.removeEventListener('click', onClick);
    };
  }

  // ---------- 1) 첫 화면 등장 ----------
  function intro() {
    if (introPlayed) { ready(); return; }
    introPlayed = true;

    var split = SplitText.create('.hero-title', { type: 'lines', mask: 'lines', linesClass: 'line' });
    var tl = gsap.timeline({
      defaults: { ease: EASE },
      onStart: function () { emit('intro:start'); },
      onComplete: function () { split.revert(); emit('intro:done'); },
    });

    // fromTo로 도착값까지 적는다. from()은 현재 상태를 도착값으로 읽는데,
    // 가림막(visibility: hidden) 안의 요소는 투명도 0으로 읽혀 그대로 멈춘다.
    function enter(extra) { var v = { autoAlpha: 1, y: 0 }; for (var k in extra) v[k] = extra[k]; return v; }
    tl.fromTo('.site-header .wordmark, .site-header .nav a', { autoAlpha: 0, y: -10 }, enter({ duration: 0.8, stagger: 0.04 }), 0)
      .fromTo(split.lines, { yPercent: 108 }, { yPercent: 0, duration: 1.15, stagger: 0.1 }, 0.05)
      .fromTo('.hero-lede', { autoAlpha: 0, y: 16 }, enter({ duration: 0.9 }), 0.4)
      .fromTo('.hero-actions .btn', { autoAlpha: 0, y: 12 }, enter({ duration: 0.8, stagger: 0.07 }), 0.5)
      .fromTo('.stage', { autoAlpha: 0, y: 48 }, enter({ duration: 1.2 }), 0.3)
      .fromTo('.stage-caption', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 1.0);

    // 제목 속 숫자는 POS 단말기 화면처럼 숫자가 굴러가다 멈춘다
    if (window.ScrambleTextPlugin) {
      gsap.utils.toArray('.hero-title .num').forEach(function (num, k) {
        tl.to(num, { duration: 0.9, ease: 'none', scrambleText: { text: num.textContent, chars: '0123456789', speed: 0.7 } }, 0.3 + k * 0.08);
      });
    }

    // from() 트윈이 시작 상태를 먼저 깔았으니 이제 가림막을 걷는다
    ready();
  }

  // 섹션 제목: 줄 단위로 마스크 안에서 올라온다 (폰트·폭이 바뀌면 다시 나눈다)
  function revealTitle(el) {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'line',
      autoSplit: true,
      onSplit: function (self) {
        return gsap.from(self.lines, {
          yPercent: 108,
          duration: 1.1,
          ease: EASE,
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        });
      },
    });
  }

  // ---------- 티켓이 프린터에서 나오듯 위에서부터 인쇄된다 ----------
  function printTickets(selector) {
    var tickets = gsap.utils.toArray(selector);
    if (!tickets.length) return;
    var hidden = 'inset(0% 0% 100% 0% round 14px)';
    var shown = 'inset(0% 0% 0% 0% round 14px)';
    gsap.set(tickets, { clipPath: hidden, y: -18 });
    ScrollTrigger.batch(tickets, {
      start: 'top 88%',
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, { clipPath: shown, y: 0, duration: 1.15, ease: 'power3.out', stagger: 0.12, overwrite: true, clearProps: 'clipPath,transform' });
      },
    });
  }

  function revealTitles(ids) {
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) revealTitle(el);
    });
  }

  // ---------- 장 제목과 프로젝트 블록 ----------
  // 숨은 탭 안의 티켓은 화면에 들어오는 순간이 없으므로, 탭 묶음 전체를 한 장으로 인쇄한다
  function chapters() {
    // 프로젝트는 골라야 열리므로(숨은 패널은 스크롤로 들어올 일이 없다) 처음 보이는 제주 야호까지만 건다
    revealTitles(['about-title', 'projects-title', 'jeju-title', 'contact-title']);
    printTickets('#jeju .tabs-block');

    var cover = document.querySelector('.ticket-cover img');
    if (cover) {
      gsap.set(cover, { scale: 1.14 });
      gsap.fromTo(cover, { yPercent: -6 }, {
        yPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: '.ticket-cover', start: 'top bottom', end: 'bottom top', scrub: true },
      });
    }
  }

  // ---------- 2) 성능 개선: 탭을 열 때마다 과정을 재생 ----------
  function latencyStory() {
    var sec = document.querySelector('.latency');
    if (!sec) return null;

    var steps = gsap.utils.toArray('.step', sec);
    var valueEl = sec.querySelector('[data-latency-value]');
    var fill = sec.querySelector('[data-latency-bar]');
    var sizeEl = sec.querySelector('[data-size]');
    var sizeBar = sec.querySelector('[data-size-bar]');
    var tpsEl = sec.querySelector('[data-tps]');
    var color = { get go() { return cssColor('--go', '#0B7A55'); }, get stop() { return cssColor('--stop', '#D9381E'); } };
    var FULL_MS = 5200, FULL_KB = 232, PER_CELL = 6; // 막대 끝 = 캐시 없음 5.2초 / 처음 응답 232KB, 격자 칸 하나 = 초당 6건
    var s = { ms: 5200, tps: 184, kb: 232 };

    function render() {
      valueEl.textContent = (s.ms / 1000).toFixed(1);
      sizeEl.textContent = String(Math.round(s.kb));
      tpsEl.textContent = Math.round(s.tps).toLocaleString('ko-KR');
      if (window.tpsGrid) window.tpsGrid.draw(Math.round(s.tps / PER_CELL));
    }
    function setStep(active) {
      steps.forEach(function (step, k) {
        step.classList.toggle('is-active', k === active);
        step.classList.toggle('is-done', k < active);
      });
    }

    sec.classList.add('is-story');
    gsap.set(fill, { scaleX: 0, backgroundColor: color.stop });
    gsap.set(sizeBar, { scaleX: 1 });
    render();
    setStep(0);

    var tl = gsap.timeline({
      paused: true,
      defaults: { ease: 'none' },
      onUpdate: function () {
        var t = tl.time();
        setStep(t < 1 ? 0 : t < 2.1 ? 1 : t < 3.2 ? 2 : 3);
        render();
      },
    });

    tl.to(fill, { scaleX: 1, duration: 1, ease: 'power1.inOut' }, 0)                          // 측정: 5.2초짜리 응답이 차오른다
      .to(s, { ms: 500, tps: 1987, duration: 0.9, ease: 'power2.inOut' }, 1.1)               // 캐시
      .to(fill, { scaleX: 500 / FULL_MS, backgroundColor: color.go, duration: 0.9, ease: 'power2.inOut' }, 1.1)
      .to(s, { kb: 137, duration: 0.9, ease: 'power2.inOut' }, 2.2)                          // 최종 개선: 응답 크기
      .to(sizeBar, { scaleX: 137 / FULL_KB, duration: 0.9, ease: 'power2.inOut' }, 2.2)
      .to(s, { ms: 400, tps: 2412, duration: 0.9, ease: 'power2.inOut' }, 3.3)               // 결과
      .to(fill, { scaleX: 400 / FULL_MS, duration: 0.9, ease: 'power2.inOut' }, 3.3)
      .to({}, { duration: 0.45 });

    var play = function () { tl.restart(); };
    sec.addEventListener('tab:show', play);

    return function () { sec.removeEventListener('tab:show', play); sec.classList.remove('is-story'); setStep(-1); };
  }

  // ---------- 2-2) pAIr·청년핏 성능 탭: 단계마다 data-seq 값으로 막대·숫자·칸이 바뀐다 ----------
  // 단계 하나 = 1.1초. 막대와 칸은 0에서 시작해 첫 값까지 차오르고, 숫자는 첫 값에서 시작한다.
  function stories() {
    var offs = [];
    var color = { get go() { return cssColor('--go', '#0B7A55'); }, get stop() { return cssColor('--stop', '#D9381E'); } };
    var STEP = 1.1, MOVE = 0.9;

    gsap.utils.toArray('[data-story]').forEach(function (sec) {
      var steps = gsap.utils.toArray('.step', sec);
      var n = Math.max(steps.length, 1);
      var tl = gsap.timeline({
        paused: true,
        onUpdate: function () {
          var active = Math.min(n - 1, Math.floor(tl.time() / STEP));
          steps.forEach(function (step, k) {
            step.classList.toggle('is-active', k === active);
            step.classList.toggle('is-done', k < active);
          });
        },
      });

      gsap.utils.toArray('[data-seq]', sec).forEach(function (el) {
        var seq = el.getAttribute('data-seq').split(' ').map(Number);
        var at = function (k) { return seq[Math.min(k, seq.length - 1)]; };
        var dec = Number(el.getAttribute('data-dec') || 0);
        var fill = el.querySelector('.bar-fill');
        var cells = el.classList.contains('cells') ? el.children : null;
        var label = fill ? el.querySelector('[data-val]') : cells ? null : el;
        var max = Number(el.getAttribute('data-max'));
        var s = { v: fill || cells ? 0 : at(0) };
        var render = function () {
          if (label) label.textContent = s.v.toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
          if (fill) gsap.set(fill, { scaleX: s.v / max });
          if (cells) for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('is-on', i < Math.round(s.v));
        };
        var good = fill && el.hasAttribute('data-good');
        if (good) tl.set(fill, { backgroundColor: color.stop }, 0);

        tl.to(s, { v: at(0), duration: MOVE, ease: 'power2.inOut', onUpdate: render }, 0);
        for (var k = 1; k < n; k++) {
          if (at(k) === at(k - 1)) continue;
          tl.to(s, { v: at(k), duration: MOVE, ease: 'power2.inOut', onUpdate: render }, k * STEP);
          if (good) { tl.to(fill, { backgroundColor: color.go, duration: MOVE }, k * STEP); good = false; }
        }
      });
      tl.to({}, { duration: 0.01 }, n * STEP);

      sec.classList.add('is-story');
      var play = function () { tl.restart(); };
      sec.addEventListener('tab:show', play);
      offs.push(function () {
        sec.removeEventListener('tab:show', play);
        sec.classList.remove('is-story');
        tl.progress(1).kill();
        steps.forEach(function (step) { step.classList.remove('is-active', 'is-done'); });
      });
    });
    return function () { offs.forEach(function (off) { off(); }); };
  }

  // ---------- 3) 버튼이 커서 쪽으로 살짝 끌려온다 (화면당 1~2개만) ----------
  function magnetic() {
    var offs = [];
    gsap.utils.toArray('[data-magnetic]').forEach(function (el) {
      var xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' });
      var yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3' });
      var move = function (e) {
        var r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.28);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.28);
      };
      var leave = function () { xTo(0); yTo(0); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      offs.push(function () {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
        gsap.set(el, { x: 0, y: 0 });
      });
    });
    return function () { offs.forEach(function (off) { off(); }); };
  }

  // ---------- 조건별 실행 ----------
  var fonts = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1200); })])
    : Promise.resolve();

  fonts.then(function () {
    var mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', function () {
      ready();
      emit('intro:start');
      emit('intro:done');
    });

    mm.add('(prefers-reduced-motion: no-preference)', function () {
      var offScroll = smoothScroll();
      intro();
      chapters();
      var offLatency = latencyStory();
      var offStories = stories();
      var offMagnetic = window.matchMedia('(hover: hover) and (pointer: fine)').matches ? magnetic() : null;
      return function () {
        if (offScroll) offScroll();
        if (offLatency) offLatency();
        if (offStories) offStories();
        if (offMagnetic) offMagnetic();
      };
    });

    ScrollTrigger.refresh();
  });
})();
