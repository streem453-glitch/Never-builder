(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const themeToggle = $('themeToggle');
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem('neverbuilder-theme') || 'dark'; } catch (_) {}
  root.dataset.theme = savedTheme === 'light' ? 'light' : 'dark';
  function updateThemeButton() {
    const light = root.dataset.theme === 'light';
    themeToggle.setAttribute('aria-label', light ? 'Включить тёмную тему' : 'Включить светлую тему');
    themeToggle.setAttribute('title', light ? 'Включить тёмную тему' : 'Включить светлую тему');
  }
  updateThemeButton();
  themeToggle.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('neverbuilder-theme', root.dataset.theme); } catch (_) {}
    updateThemeButton();
  });
  // Decorative canvas disabled for smoother performance on mobile devices.
  const canvas = $('bgCanvas');
  if (canvas) canvas.style.display = 'none';

  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {threshold: .08, rootMargin: '0px 0px 40px 0px'});
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  const toast = $('toast');
  let toastTimer;
  function showToast(message) {
    toast.textContent = message; toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  const dropzone = $('dropzone'), fileInput = $('fileInput');
  const fileInfo = $('fileInfo'), fileName = $('fileName'), fileSize = $('fileSize');
  const nextBtn = $('toStep2');
  let selectedFile = null;
  const allowed = /\.(zip|rar|7z)$/i;
  const formatSize = bytes => bytes < 1048576 ? (bytes / 1024).toFixed(1) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';

  function chooseFile(file) {
    if (!file) return;
    if (!allowed.test(file.name)) { showToast('Выбери архив ZIP, RAR или 7Z'); return; }
    if (file.size > 500 * 1024 * 1024) { showToast('Максимальный размер архива — 500 МБ'); return; }
    selectedFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = formatSize(file.size);
    fileInfo.classList.remove('hidden');
    nextBtn.disabled = false;
    updateArchivePreview(file.name);
    showToast('Архив выбран');
  }
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }});
  fileInput.addEventListener('change', e => chooseFile(e.target.files[0]));
  ['dragenter','dragover'].forEach(type => dropzone.addEventListener(type, e => {e.preventDefault();dropzone.classList.add('dragover');}));
  ['dragleave','drop'].forEach(type => dropzone.addEventListener(type, e => {e.preventDefault();dropzone.classList.remove('dragover');}));
  dropzone.addEventListener('drop', e => chooseFile(e.dataTransfer.files[0]));

  const steps = [...document.querySelectorAll('.step')], panes = [...document.querySelectorAll('.step-pane')];
  function goToStep(n) {
    // Keep the builder anchored when panes of different heights swap.
    const builder = $('builder');
    const beforeTop = builder ? builder.getBoundingClientRect().top : 0;
    steps.forEach(s => {
      const num = Number(s.dataset.step);
      s.classList.toggle('active', num === n);
      s.classList.toggle('done', num < n);
    });
    panes.forEach(p => p.classList.toggle('active', Number(p.dataset.pane) === n));

    // Prevent mobile scroll anchoring from jumping toward the page footer.
    requestAnimationFrame(() => {
      if (!builder) return;
      const afterTop = builder.getBoundingClientRect().top;
      const shift = afterTop - beforeTop;
      if (Math.abs(shift) > 2) {
        window.scrollTo({ top: window.scrollY + shift, behavior: 'auto' });
      }
    });
  }
  nextBtn.addEventListener('click', () => { if (selectedFile) goToStep(2); });
  $('backToStep1').addEventListener('click', () => goToStep(1));

  // Read-only preview: use the archive filename as a friendly app label.
  const previewLabel = $('previewAppLabel');
  const previewMonogram = $('previewMonogram');
  const previewArchiveName = $('previewArchiveName');
  function initials(value) {
    const words = (value || 'Приложение').trim().split(/[\s_-]+/).filter(Boolean);
    return words.slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase() || 'AP';
  }
  function updateArchivePreview(filename) {
    const name = (filename || 'Моё приложение').replace(/\.(zip|rar|7z)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Моё приложение';
    previewLabel.textContent = name;
    previewLabel.title = name;
    previewMonogram.textContent = initials(name);
    previewArchiveName.textContent = name;
  }
  updateArchivePreview('Моё приложение.zip');

  let timers = [];
  $('buildBtn').addEventListener('click', () => {
    goToStep(3);
    $('successBox').classList.add('hidden');
    $('buildProgress').classList.remove('hidden');
    $('buildBtn').disabled = true;
    $('progressFill').style.width = '0%'; $('progressPercent').textContent = '0%';
    const phases = [
      ['Проверка параметров…', 18], ['Подготовка файлов…', 42],
      ['Проверка конфигурации…', 68], ['Подготовка результата…', 88],
      ['Демонстрация завершена', 100]
    ];
    timers.forEach(clearTimeout); timers = [];
    phases.forEach(([label, percent], i) => timers.push(setTimeout(() => {
      $('progressText').textContent = label;
      $('progressFill').style.width = percent + '%';
      $('progressPercent').textContent = percent + '%';
      if (percent === 100) {
        setTimeout(() => {
          $('buildProgress').classList.add('hidden');
          $('successBox').classList.remove('hidden');
          $('buildBtn').disabled = false;
        }, 450);
      }
    }, i * 600)));
  });
  $('restartBtn').addEventListener('click', () => {
    timers.forEach(clearTimeout); selectedFile = null; fileInput.value = '';
    fileInfo.classList.add('hidden'); nextBtn.disabled = true;
    updateArchivePreview('Моё приложение.zip');
    $('buildBtn').disabled = false; goToStep(1);
    document.querySelector('#builder').scrollIntoView({behavior:'smooth'});
  });

  const modal = $('telegramModal'), openModal = $('telegramButton');
  const closeModal = () => {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden','true');
    document.body.style.overflow = '';
    openModal.focus();
  };
  openModal.addEventListener('click', () => {
    modal.classList.add('open'); modal.setAttribute('aria-hidden','false');
    document.body.style.overflow = 'hidden'; $('modalCancel').focus();
  });
  $('modalClose').addEventListener('click', closeModal);
  $('modalCancel').addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });
  $('modalContinue').addEventListener('click', () => {
    closeModal();
  });
})();
