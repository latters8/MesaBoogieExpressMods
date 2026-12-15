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
