(function () {
  'use strict';
  const welcome = document.getElementById('mwWelcome');
  const choices = document.getElementById('mwRoleChoices');
  const start = document.getElementById('mwWelcomeStart');
  if (!welcome || !choices || !start) return;
  const pending = document.documentElement.classList.contains('mw-welcome-pending');
  welcome.hidden = !pending;
  choices.hidden = pending;
  start.addEventListener('click', function () {
    try { localStorage.setItem('mwWelcomeSeenV1', '1'); } catch (e) {}
    welcome.hidden = true;
    choices.hidden = false;
    document.documentElement.classList.remove('mw-welcome-pending');
    const stage = choices.querySelector('.role-stage');
    if (stage) { stage.setAttribute('tabindex', '-1'); stage.focus(); }
  });
})();
