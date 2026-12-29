/* FinanzasPro como app instalable (celular y computador): service worker, aviso de versión nueva, botón "Instalar" y accesos directos. */
(function () {
  'use strict';
  var DISMISS_KEY = 'finanzaspro_instalar_oculto';
  var promptEvent = null;
  var registration = null;
  var ua = navigator.userAgent;
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);
  var isSafari = /safari/i.test(ua) && !/chrome|chromium|crios|fxios|edg|opr|android/i.test(ua);
  var isFirefox = /firefox|fxios/i.test(ua);

  function isInstalled() {
    return ['standalone', 'minimal-ui', 'window-controls-overlay'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; }) || navigator.standalone === true;
  }

  // ---------- botones y tarjeta de instalar ----------
  function refreshInstallUI() {
    var installed = isInstalled();
    document.documentElement.classList.toggle('fp-installed', installed);
    document.querySelectorAll('[data-fp-install]').forEach(function (el) { el.hidden = installed; });
    var card = document.getElementById('install-card');
    if (card) {
      var dismissed = false;
      try { dismissed = localStorage.getItem(DISMISS_KEY) === '1'; } catch (e) {}
      card.hidden = installed || dismissed || !(promptEvent || isIOS);
    }
  }

  function steps() {
    if (isIOS) return { title: 'Instalar en tu iPhone o iPad', list: ['Toca <strong>Compartir</strong> (el cuadro con una flecha hacia arriba).', 'Baja y elige <strong>Agregar a inicio</strong>.', 'Confirma con <strong>Agregar</strong>. La app queda junto a las demás.'], note: 'Si no ves la opción, abre esta página en Safari.' };
    if (isAndroid) return { title: 'Instalar en tu celular', list: ['Abre el menú <strong>⋮</strong> del navegador.', 'Toca <strong>Instalar app</strong> o <strong>Agregar a pantalla principal</strong>.', 'Confirma con <strong>Instalar</strong>.'], note: 'Si no ves la opción, abre esta página en Chrome.' };
    if (isSafari) return { title: 'Instalar en tu Mac', list: ['En la barra de menús, abre <strong>Archivo</strong>.', 'Elige <strong>Agregar al Dock</strong>.', 'Confirma con <strong>Agregar</strong>.'], note: '' };
    if (isFirefox) return { title: 'Instalar en tu computador', list: ['Abre <strong>finanzaspro.com.co/app</strong> en Chrome o Edge.', 'Vuelve a tocar <strong>Instalar app</strong>.'], note: 'Este navegador no instala aplicaciones web en todos los equipos.' };
    return { title: 'Instalar en tu computador', list: ['En la barra de direcciones, busca el ícono de <strong>instalar</strong> (un monitor con una flecha), a la derecha.', 'Si no aparece, abre el menú <strong>⋮</strong> y elige <strong>Instalar FinanzasPro</strong>.', 'Confirma con <strong>Instalar</strong>.'], note: 'Si ya la instalaste, ábrela desde tu escritorio o el menú de inicio.' };
  }

  function showSteps() {
    var s = steps();
    var old = document.getElementById('install-steps');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'install-steps';
    el.className = 'install-steps';
    el.innerHTML = '<div class="install-steps-card" role="dialog" aria-modal="true" aria-labelledby="install-steps-title">' +
      '<img src="/assets/img/app-192.png" alt="" width="56" height="56"><h2 id="install-steps-title">' + s.title + '</h2>' +
      '<ol>' + s.list.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol>' + (s.note ? '<p>' + s.note + '</p>' : '') +
      '<button type="button">Entendido</button></div>';
    function close() { el.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    el.addEventListener('click', function (e) { if (e.target === el || e.target.tagName === 'BUTTON') close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(el);
    el.querySelector('button').focus();
  }

  function install() {
    if (!promptEvent) { showSteps(); return Promise.resolve(false); }
    var ev = promptEvent;
    promptEvent = null;                       // cada invitación del navegador sirve una sola vez
    ev.prompt();
    return ev.userChoice.then(function (r) { refreshInstallUI(); return r.outcome === 'accepted'; });
  }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); promptEvent = e; refreshInstallUI(); });
  window.addEventListener('appinstalled', function () {
    promptEvent = null;
    refreshInstallUI();
    document.querySelectorAll('[data-fp-install], #install-card').forEach(function (el) { el.hidden = true; });
    if (window.toastSuccess) window.toastSuccess('App instalada', 'Ábrela desde tu pantalla de inicio o tu escritorio');
    keepData();
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-fp-install], [data-fp-install-now], [data-fp-install-dismiss]');
    if (!t) return;
    if (t.hasAttribute('data-fp-install-dismiss')) { try { localStorage.setItem(DISMISS_KEY, '1'); } catch (err) {} refreshInstallUI(); return; }
    if (window.closeSideMenu) window.closeSideMenu();
    install();
  });

  // Pide al navegador que no borre los datos guardados cuando falte espacio
  function keepData() { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); }

  // ---------- versión nueva ----------
  var updating = false;
  function showUpdateBanner() {
    if (document.getElementById('update-banner')) return;
    var el = document.createElement('div');
    el.id = 'update-banner';
    el.className = 'update-banner';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span>Hay una versión nueva de FinanzasPro.</span><button type="button" class="update-banner-btn">Actualizar</button>' +
      '<button type="button" class="update-banner-close" aria-label="Cerrar aviso">×</button>';
    el.querySelector('.update-banner-btn').addEventListener('click', function () {
      updating = true;
      if (registration && registration.waiting) { registration.waiting.postMessage('ACTUALIZAR'); setTimeout(function () { location.reload(); }, 3000); }
      else location.reload();
    });
    el.querySelector('.update-banner-close').addEventListener('click', function () { el.remove(); });
    document.body.appendChild(el);
  }

  function watch(reg) {
    registration = reg;
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner();
    reg.addEventListener('updatefound', function () {
      var w = reg.installing;
      if (w) w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(); });
    });
    var last = Date.now();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || Date.now() - last < 30 * 60 * 1000) return;
      last = Date.now();
      reg.update().catch(function () {});
    });
  }

  if ('serviceWorker' in navigator) {
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; }     // primera instalación: no hay nada que recargar
      if (reloaded) return;
      if (updating) { reloaded = true; location.reload(); } else showUpdateBanner();   // la actualizaron desde otra ventana
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(watch).catch(function (e) { console.warn('Sin modo sin conexión:', e.message); });
    });
  }

  // ---------- accesos directos del ícono (/app/?accion=gasto, /app/?ir=deudas) ----------
  document.addEventListener('fp:ready', function () {
    var q = new URLSearchParams(location.search);
    var tab = q.get('ir'), action = q.get('accion');
    if (!tab && !action) return;
    history.replaceState(null, '', location.pathname);
    window._tabRestored = true;
    setTimeout(function () {
      if (tab && /^[a-z-]+$/.test(tab) && document.querySelector('.fin-tab[data-tab="' + tab + '"]')) window.navigateTab(tab);
      if (action === 'gasto') window.openAddExpenseModal();
      if (action === 'instalar') install();
    }, 250);
  });

  refreshInstallUI();
  if (isInstalled()) keepData();
  window.FPApp = { isInstalled: isInstalled, install: install, refresh: refreshInstallUI };
})();
