(function () {
  try {
    var saved = localStorage.getItem('nexus-desk-theme');
    var theme =
      saved === 'dark' || saved === 'light'
        ? saved
        : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    document.documentElement.setAttribute('data-theme', theme);

    var assetPrefix = window.location.protocol === 'file:' ? './assets/' : '/assets/';
    var iconPath = theme === 'dark' ? assetPrefix + 'favicon-dark.png' : assetPrefix + 'favicon-light.png';
    var fav = document.getElementById('app-favicon');
    var apple = document.getElementById('app-apple-icon');
    if (fav) fav.href = iconPath;
    if (apple) apple.href = iconPath;

    // Padrão minimalista: menu inicia retraído no desktop para dar foco total ao Kanban
    var sidebarState = localStorage.getItem('nexus-desk-sidebar');
    if (sidebarState !== 'expanded') {
      document.documentElement.setAttribute('data-sidebar', 'collapsed');
    }

    var savedWidth = parseInt(localStorage.getItem('nexus-desk-sidebar-width'), 10);
    if (savedWidth >= 210 && savedWidth <= 440) {
      document.documentElement.style.setProperty('--sidebar-width', savedWidth + 'px');
    }
  } catch (_e) {
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.setAttribute('data-sidebar', 'collapsed');
  }
})();
