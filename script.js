/* ==========================================================================
   Mesa/Boogie Express 5:25 — гайд по модификации
   Поведение страницы: язык, активный пункт меню, лайтбокс, заглушки картинок.
   Без зависимостей и без inline-обработчиков в разметке.
   ========================================================================== */
(function () {
  'use strict';

  var LANG_KEY = 'mesa_mod_lang';

  function $(selector, context) {
    return (context || document).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }

  /* ---------------------------------------------------------------- язык */
  function readLang() {
    try {
      return window.localStorage.getItem(LANG_KEY);
    } catch (err) {
      return null; // приватный режим или запрет storage
    }
  }

  function writeLang(value) {
    try {
      window.localStorage.setItem(LANG_KEY, value);
    } catch (err) {
      /* сохранять нечем — работаем без памяти о выборе */
    }
  }

  function applyLang(lang) {
    document.documentElement.setAttribute('lang', lang);
    document.body.setAttribute('data-lang', lang);

    $$('[data-lang-btn]').forEach(function (btn) {
      var isActive = btn.getAttribute('data-lang-btn') === lang;
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    writeLang(lang);
  }

  function initLang() {
    var params = new URLSearchParams(window.location.search);
    var fromUrl = params.get('lang');
    var saved = readLang();
    var lang;

    if (fromUrl === 'en' || fromUrl === 'ru') {
      lang = fromUrl;
    } else if (saved === 'en' || saved === 'ru') {
      lang = saved;
    } else {
      lang = 'ru';
    }

    applyLang(lang);
  }

  /* ------------------------------------------------- высота липкой шапки */
  var header = $('.site-header');

  function syncHeaderHeight() {
    if (!header) return;
    document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  }

  /* --------------------------------------------- активный пункт меню */
  var nav = $('.section-nav');
  var navList = nav ? $('.section-nav ul', nav) : null;
  var navLinks = $$('.section-nav a[href^="#"]');

  var sections = navLinks
    .map(function (link) {
      return document.getElementById(link.getAttribute('href').slice(1));
    })
    .filter(Boolean);

  /* показываем подсказку о прокрутке, когда пункты не помещаются в строку */
  function syncNavOverflow() {
    if (!nav || !navList) return;
    nav.classList.toggle('is-overflowing', navList.scrollWidth > navList.clientWidth + 1);
  }

  /* держим активный пункт в видимой части полосы навигации */
  function revealActiveLink(link) {
    if (!nav || !navList || !link) return;
    var navRect = nav.getBoundingClientRect();
    var linkRect = link.getBoundingClientRect();
    if (linkRect.left < navRect.left + 6) {
      navList.scrollLeft -= (navRect.left + 6 - linkRect.left);
    } else if (linkRect.right > navRect.right - 6) {
      navList.scrollLeft += (linkRect.right - navRect.right + 6);
    }
  }

  function setActive(id) {
    var active = null;

    navLinks.forEach(function (link) {
      if (link.getAttribute('href') === '#' + id) {
        link.setAttribute('aria-current', 'true');
        active = link;
      } else {
        link.removeAttribute('aria-current');
      }
    });

    revealActiveLink(active);
  }

  function updateActive() {
    if (!sections.length) return;

    var offset = (header ? header.offsetHeight : 72) + 32;
    var position = window.scrollY + offset;
    var current = sections[0].id;

    for (var i = 0; i < sections.length; i++) {
      var top = sections[i].getBoundingClientRect().top + window.scrollY;
      if (top <= position) current = sections[i].id;
    }

    // в самом низу страницы подсвечиваем последний раздел
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = sections[sections.length - 1].id;
    }

    setActive(current);
  }

  var scrollScheduled = false;

  function onScroll() {
    if (scrollScheduled) return;
    scrollScheduled = true;
    window.requestAnimationFrame(function () {
      updateActive();
      scrollScheduled = false;
    });
  }

  /* ------------------------------------------------------- лайтбокс */
  function openLightbox(id) {
    var dialog = document.getElementById(id);
    if (dialog && typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
  }

  function closeLightbox(dialog) {
    if (dialog && typeof dialog.close === 'function') {
      dialog.close();
    }
  }

  /* ------------------------------------------------- заглушки картинок */
  function initImageFallbacks() {
    $$('img[data-fallback]').forEach(function (img) {
      img.addEventListener('error', function () {
        var placeholder = img.parentElement && img.parentElement.querySelector('.img-placeholder');
        img.hidden = true;
        if (placeholder) placeholder.hidden = false;
      });
    });
  }

  /* ------------------------------------------------------ аудиозаписи
     Слот содержит и текстовую заглушку, и настоящий <audio>.
     Пока файла нет в assets/audio — видна заглушка; как только mp3
     появляется на сервере, плеер показывается автоматически.

     Список файлов берётся из assets/audio/manifest.json: GitHub Pages
     не умеет отдавать содержимое каталога. Файл подбирается по имени:
     точное совпадение с data-audio-src, иначе — по правилу
     data-audio-match. Правило состоит из групп, разделённых «|»;
     в каждой группе перечислены альтернативы через запятую. Имя файла
     подходит слоту, если в каждой группе совпала хотя бы одна
     альтернатива. Альтернатива из нескольких слов ищется как
     последовательность слов в имени файла.                        */
  var AUDIO_DIR = 'assets/audio/';

  function tokenize(value) {
    return String(value)
      .toLowerCase()
      .split(/[^a-z0-9а-яё]+/i)
      .filter(Boolean);
  }

  /* Совпадает ли последовательность слов alt с фрагментом tokens. */
  function containsSequence(tokens, alt) {
    if (!alt.length) return false;
    if (alt.length === 1) return tokens.indexOf(alt[0]) !== -1;

    for (var i = 0; i + alt.length <= tokens.length; i++) {
      var hit = true;
      for (var j = 0; j < alt.length; j++) {
        if (tokens[i + j] !== alt[j]) {
          hit = false;
          break;
        }
      }
      if (hit) return true;
    }

    return false;
  }

  /* Насколько хорошо файл подходит правилу.
     За каждую группу берём самую «длинную» совпавшую альтернативу:
     так «mods123» побеждает «01», и файл попадает в правильный этап. */
  function ruleScore(fileTokens, rule) {
    var groups = rule.split('|');
    var score = 0;

    for (var i = 0; i < groups.length; i++) {
      var alternatives = groups[i].split(',');
      var best = 0;

      for (var j = 0; j < alternatives.length; j++) {
        var alt = tokenize(alternatives[j]);
        if (alt.length && containsSequence(fileTokens, alt)) {
          best = Math.max(best, alternatives[j].length);
        }
      }

      if (!best) return 0;
      score += best;
    }

    return score;
  }

  /* Ведётся один источник на слот: повторный вызов просто меняет файл. */
  function attachPlayer(slot, fileName) {
    var player = $('.audio-player', slot);
    var placeholder = $('.audio-placeholder', slot);
    if (!player) return;

    var src = AUDIO_DIR + encodeURIComponent(fileName);
    var label = placeholder && $('.audio-file', placeholder);
    if (label) label.textContent = src;

    function showPlayer() {
      if (placeholder) placeholder.hidden = true;
      player.hidden = false;
    }

    function showPlaceholder() {
      player.hidden = true;
      if (placeholder) placeholder.hidden = false;
    }

    if (!player.dataset.audioBound) {
      player.addEventListener('loadedmetadata', showPlayer);
      player.addEventListener('canplay', showPlayer);
      player.addEventListener('error', showPlaceholder);
      player.dataset.audioBound = '1';
    }

    player.hidden = true;
    player.src = src;
    player.load();
  }

  function initAudioSlots() {
    var slots = $$('.audio-slot');
    if (!slots.length) return;

    fetch('assets/audio/manifest.json', { cache: 'no-cache' })
      .then(function (response) {
        if (!response.ok) throw new Error('no manifest');
        return response.json();
      })
      .then(function (files) {
        // манифест — единственный источник правды: файлов в нём нет,
        // значит и плееров показывать нечего (заглушка остаётся видимой)
        if (Array.isArray(files)) {
          applyManifest(files);
        } else {
          applyExactNames();
        }
      })
      .catch(function () {
        // манифеста нет — пробуем только точные имена из разметки
        applyExactNames();
      });
  }

  /* Раскладывает файлы по слотам.
     Сначала слоты с самыми строгими правилами: чем больше совпало
     альтернатив, тем увереннее подбор. Это не даёт, например, файлу
     «Mods 1-2 Highgain.mp3» уехать в слот «сток, хай-гейн». */
  function applyManifest(files) {
    var slots = $$('.audio-slot');
    var used = {};

    var plans = slots.map(function (slot) {
      return {
        slot: slot,
        exact: (slot.getAttribute('data-audio-src') || '').replace(AUDIO_DIR, ''),
        rule: slot.getAttribute('data-audio-match')
      };
    });

    // 1. точные имена из разметки
    plans.forEach(function (plan) {
      if (!plan.exact || used[plan.exact]) return;
      if (files.indexOf(plan.exact) === -1) return;
      used[plan.exact] = true;
      attachPlayer(plan.slot, plan.exact);
      plan.done = true;
    });

    // 2. подбор по правилам, от строгих к свободным
    var scored = [];

    plans.forEach(function (plan) {
      if (plan.done || !plan.rule) return;

      files.forEach(function (file) {
        if (used[file]) return;
        var score = ruleScore(tokenize(file), plan.rule);
        if (score > 0) scored.push({ plan: plan, file: file, score: score });
      });
    });

    scored.sort(function (a, b) {
      return b.score - a.score;
    });

    scored.forEach(function (item) {
      if (item.plan.done || used[item.file]) return;
      item.plan.done = true;
      used[item.file] = true;
      attachPlayer(item.plan.slot, item.file);
    });
  }

  /* Если манифест недоступен — подставляем имена из разметки как есть. */
  function applyExactNames() {
    $$('.audio-slot').forEach(function (slot) {
      var exact = (slot.getAttribute('data-audio-src') || '').replace(AUDIO_DIR, '');
      if (exact) attachPlayer(slot, exact);
    });
  }

  /* ------------------------------------------------------- делегирование */
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    var closeButton = target.closest('[data-close]');
    if (closeButton) {
      closeLightbox(closeButton.closest('dialog'));
      return;
    }

    var langButton = target.closest('[data-lang-btn]');
    if (langButton) {
      applyLang(langButton.getAttribute('data-lang-btn'));
      syncNavOverflow();
      return;
    }

    var zoomTrigger = target.closest('[data-zoom]');
    if (zoomTrigger) {
      openLightbox(zoomTrigger.getAttribute('data-zoom'));
      return;
    }

    var navLink = target.closest('.section-nav a[href^="#"]');
    if (navLink) {
      setActive(navLink.getAttribute('href').slice(1));
      return;
    }

    // клик по подложке диалога
    if (target.tagName === 'DIALOG' && target.open) {
      closeLightbox(target);
    }
  });

  /* ---------------------------------------------------------- инициализация */
  function init() {
    initLang();
    initImageFallbacks();
    initAudioSlots();
    syncHeaderHeight();
    syncNavOverflow();
    updateActive();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      syncHeaderHeight();
      syncNavOverflow();
      updateActive();
    });

    if ('ResizeObserver' in window && header) {
      new ResizeObserver(function () {
        syncHeaderHeight();
        syncNavOverflow();
        updateActive();
      }).observe(header);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
