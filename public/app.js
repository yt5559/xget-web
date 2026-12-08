/**
 * Xget Link — browser UI.
 */

import {
  DEFAULT_EXAMPLES,
  PLATFORM_CATALOG,
  PLATFORM_GROUPS,
  convertUrl,
  extractLinks,
  normalizeDomain,
  platformLabel,
  platformPrefix,
  reverseUrl
} from './xget-core.js';

const STORAGE = {
  domain: 'xget-link.domain',
  theme: 'xget-link.theme'
};

const state = {
  domain: '',
  mode: 'forward',
  platform: 'auto',
  results: []
};

const $ = id => document.getElementById(id);

const els = {
  domain: $('domain'),
  saveDomain: $('saveDomain'),
  domainStatus: $('domainStatus'),
  domainHint: $('domainHint'),
  links: $('links'),
  lineCounter: $('lineCounter'),
  examples: $('examples'),
  convert: $('convertBtn'),
  clear: $('clearBtn'),
  platform: $('platformSelect'),
  tips: $('tips'),
  resultList: $('resultList'),
  emptyState: $('emptyState'),
  resultCounter: $('resultCounter'),
  copyAll: $('copyAllBtn'),
  modeForward: $('modeForward'),
  modeReverse: $('modeReverse'),
  toast: $('toast'),
  themeToggle: $('themeToggle'),
  footerMeta: $('footerMeta')
};

/* ---------------------------------------------------------------- helpers */

let toastTimer = null;

function toast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 1900);
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    if (child == null) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function copyWithFeedback(text, label = '已复制') {
  const ok = await copyText(text);
  toast(ok ? label : '复制失败，请手动选中');
}

function shortUrl(url, max = 96) {
  if (url.length <= max) return url;
  return url.slice(0, max - 1) + '…';
}

function displayDomain(origin) {
  return origin ? origin.replace(/^https?:\/\//, '') : '';
}

/* ------------------------------------------------------------- bootstrap */

function applyTheme(theme) {
  if (theme === 'dark' || theme === 'light') {
    document.documentElement.dataset.theme = theme;
  } else {
    delete document.documentElement.dataset.theme;
  }
  const effective =
    theme ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', effective === 'dark' ? '#080b14' : '#f4f6fb');
}

function currentTheme() {
  return document.documentElement.dataset.theme || '';
}

function setupTheme() {
  let stored = '';
  try {
    stored = localStorage.getItem(STORAGE.theme) || '';
  } catch {
    stored = '';
  }
  applyTheme(stored);
  els.themeToggle?.addEventListener('click', () => {
    const effective =
      currentTheme() || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = effective === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem(STORAGE.theme, next);
    } catch {
      /* private mode */
    }
  });
}

function setupPlatformSelect() {
  const select = els.platform;
  select.append(el('option', { value: 'auto', text: '平台：自动识别' }));
  for (const group of PLATFORM_GROUPS) {
    const optgroup = el('optgroup', { label: group.name });
    for (const key of group.keys) {
      optgroup.append(
        el('option', { value: key, text: platformLabel(key) + '  ' + platformPrefix(key) })
      );
    }
    select.append(optgroup);
  }
  select.addEventListener('change', () => {
    state.platform = select.value;
    if (els.links.value.trim()) run(false);
  });
}

function setupExamples() {
  for (const example of DEFAULT_EXAMPLES) {
    const chip = el('button', {
      type: 'button',
      class: 'chip',
      text: example.label,
      title: example.url
    });
    chip.addEventListener('click', () => {
      els.links.value = example.url;
      updateCounters();
      run(true);
    });
    els.examples.append(chip);
  }
}

function setupMode() {
  const setMode = mode => {
    state.mode = mode;
    els.modeForward.classList.toggle('is-active', mode === 'forward');
    els.modeReverse.classList.toggle('is-active', mode === 'reverse');
    els.modeForward.setAttribute('aria-selected', String(mode === 'forward'));
    els.modeReverse.setAttribute('aria-selected', String(mode === 'reverse'));
    els.platform.toggleAttribute('hidden', mode === 'reverse');
    els.links.placeholder =
      mode === 'reverse'
        ? '每行一条加速链接：\nhttps://xget.example.com/gh/owner/repo/releases/download/v1.0.0/app.zip'
        : '每行一个链接，可一次粘贴多条：\nhttps://github.com/owner/repo/releases/download/v1.0.0/app.zip\nhttps://huggingface.co/Qwen/Qwen2.5-7B-Instruct/resolve/main/config.json';
    els.tips.textContent =
      mode === 'reverse'
        ? '把已经生成的加速链接还原成原始地址，便于核对来源。'
        : '支持 GitHub、Hugging Face、npm、PyPI、Docker、Linux 镜像等 ' +
          Object.keys(PLATFORM_CATALOG).length +
          ' 个平台前缀；识别失败的域名可手动指定平台。';
    if (els.links.value.trim()) run(false);
  };

  els.modeForward.addEventListener('click', () => setMode('forward'));
  els.modeReverse.addEventListener('click', () => setMode('reverse'));
}

function setDomain(origin, { persist = true, silent = false } = {}) {
  state.domain = origin || '';
  els.domain.value = displayDomain(state.domain);

  if (state.domain) {
    els.domainStatus.hidden = false;
    els.domainHint.classList.remove('is-error');
    els.domainHint.innerHTML = '';
    els.domainHint.append(
      document.createTextNode('加速链接前缀：'),
      el('code', { text: state.domain })
    );
    if (persist) {
      try {
        localStorage.setItem(STORAGE.domain, state.domain);
      } catch {
        /* ignore */
      }
    }
  } else {
    els.domainStatus.hidden = true;
    els.domainHint.classList.remove('is-error');
    els.domainHint.textContent = '填入你部署好的 Xget 域名，只需域名本身，例如 xget.example.com。';
  }

  for (const node of document.querySelectorAll('[data-domain-label]')) {
    node.textContent = displayDomain(state.domain) || '你的域名';
  }
  if (!silent) els.domainStatus.textContent = '已保存';
}

function saveDomainFromInput() {
  const raw = els.domain.value.trim();
  if (!raw) {
    setDomain('');
    toast('已清除域名');
    return false;
  }
  const normalized = normalizeDomain(raw);
  if (!normalized.ok) {
    els.domainHint.textContent = normalized.message;
    els.domainHint.classList.add('is-error');
    els.domainStatus.hidden = true;
    els.domain.focus();
    return false;
  }
  setDomain(normalized.origin);
  els.domainStatus.textContent = '已保存';
  toast('域名已保存：' + displayDomain(normalized.origin));
  return true;
}

function updateCounters() {
  const lines = els.links.value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean).length;
  els.lineCounter.textContent = lines + ' 条';
}

/* ----------------------------------------------------------------- run */

function run(showToast = true) {
  const text = els.links.value;
  const inputs =
    state.mode === 'reverse'
      ? text
          .split(/\r?\n/)
          .map(line => line.trim())
          .filter(Boolean)
      : extractLinks(text);

  if (!inputs.length) {
    els.resultList.innerHTML = '';
    els.emptyState.hidden = false;
    els.resultCounter.hidden = true;
    els.copyAll.hidden = true;
    if (showToast) toast('先粘贴几条链接吧');
    return;
  }

  const typed = normalizeDomain(els.domain.value);
  if (els.domain.value.trim() && !typed.ok) {
    els.domainHint.textContent = typed.message;
    els.domainHint.classList.add('is-error');
    els.domainStatus.hidden = true;
    els.domain.focus();
    if (showToast) toast('加速域名格式不正确');
    return;
  }
  if (typed.ok && typed.origin !== state.domain) setDomain(typed.origin);

  if (!state.domain) {
    els.domainHint.textContent = '请先填写并保存你的 Xget 加速域名';
    els.domainHint.classList.add('is-error');
    els.domain.focus();
    if (showToast) toast('请先填写加速域名');
    return;
  }

  const results =
    state.mode === 'reverse'
      ? inputs.map(input => ({ input, ...reverseUrl(input, state.domain) }))
      : inputs.map(input => ({
          input,
          ...convertUrl(input, { domain: state.domain, platform: state.platform })
        }));

  state.results = results;
  render(results);

  if (showToast) {
    const ok = results.filter(item => item.ok).length;
    toast(ok === results.length ? '已生成 ' + ok + ' 条加速链接' : '成功 ' + ok + ' / ' + results.length + ' 条');
  }
}

function render(results) {
  const list = els.resultList;
  list.innerHTML = '';

  const okCount = results.filter(item => item.ok).length;
  els.emptyState.hidden = results.length > 0;
  els.resultCounter.hidden = results.length === 0;
  els.resultCounter.textContent = okCount + ' / ' + results.length + ' 条可用';
  els.copyAll.hidden = okCount === 0;

  results.forEach((item, index) => {
    const li = el('li', {
      class: 'result' + (item.ok ? '' : ' is-error')
    });

    const badgeText = item.ok
      ? (item.platformLabel || item.platform || '链接')
      : '失败';
    const badge = el('span', { class: 'badge' + (item.ok ? '' : ' err'), text: badgeText });

    const source = String(item.input || '');
    const label = el('span', {
      class: 'result-label',
      text: (index + 1) + '. ' + (source ? shortUrl(source, 72) : '未提供链接'),
      title: source
    });

    li.append(el('div', { class: 'result-top' }, [badge, label]));

    if (item.ok) {
      li.append(el('div', { class: 'result-url', text: item.output }));

      const actions = el('div', { class: 'result-actions' });
      const copyBtn = el('button', { type: 'button', class: 'btn tiny', text: '复制' });
      copyBtn.addEventListener('click', () => copyWithFeedback(item.output, '链接已复制'));
      actions.append(copyBtn);

      const openLink = el('a', {
        class: 'btn tiny',
        href: item.output,
        target: '_blank',
        rel: 'noreferrer noopener',
        text: state.mode === 'reverse' ? '打开原链接' : '打开加速链接'
      });
      actions.append(openLink);

      const curlBtn = el('button', { type: 'button', class: 'btn tiny', text: 'curl' });
      curlBtn.addEventListener('click', () =>
        copyWithFeedback('curl -L -O "' + item.output + '"', 'curl 命令已复制')
      );
      actions.append(curlBtn);

      if (state.mode === 'forward' && item.alternatives && item.alternatives.length > 1) {
        const others = item.alternatives
          .filter(key => key !== item.platform)
          .map(key => platformLabel(key))
          .join('、');
        actions.append(el('span', { class: 'result-note', text: '也可能是：' + others }));
      }

      li.append(actions);
    } else {
      li.append(el('div', { class: 'result-url', text: item.message || '转换失败' }));

      const actions = el('div', { class: 'result-actions' });
      if (item.code === 'already-accelerated') {
        const swap = el('button', { type: 'button', class: 'btn tiny', text: '切换到还原模式' });
        swap.addEventListener('click', () => els.modeReverse.click());
        actions.append(swap);
      } else if (item.code === 'unknown-platform') {
        const pick = el('button', { type: 'button', class: 'btn tiny', text: '手动选择平台' });
        pick.addEventListener('click', () => {
          els.platform.focus();
          els.platform.click();
        });
        actions.append(pick);
      }
      if (actions.childNodes.length) li.append(actions);
    }

    list.append(li);
  });
}

/* --------------------------------------------------------------- events */

function setupEvents() {
  els.saveDomain.addEventListener('click', saveDomainFromInput);
  els.domain.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveDomainFromInput();
    }
  });
  els.domain.addEventListener('input', () => {
    els.domainHint.classList.remove('is-error');
    els.domainStatus.hidden = true;
  });

  els.convert.addEventListener('click', () => run(true));
  els.clear.addEventListener('click', () => {
    els.links.value = '';
    els.resultList.innerHTML = '';
    els.results = [];
    els.emptyState.hidden = false;
    els.resultCounter.hidden = true;
    els.copyAll.hidden = true;
    updateCounters();
    els.links.focus();
  });

  els.links.addEventListener('input', updateCounters);
  els.links.addEventListener('paste', () => setTimeout(updateCounters, 0));

  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      if (document.activeElement === els.domain) saveDomainFromInput();
      else run(true);
    }
  });

  els.copyAll.addEventListener('click', () => {
    const urls = state.results.filter(item => item.ok).map(item => item.output);
    if (!urls.length) return;
    copyWithFeedback(urls.join('\n'), '已复制 ' + urls.length + ' 条链接');
  });
}

async function loadRemoteConfig() {
  try {
    const response = await fetch('./api/config', { headers: { accept: 'application/json' } });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function boot() {
  setupTheme();
  setupPlatformSelect();
  setupExamples();
  setupMode();
  setupEvents();
  updateCounters();

  const config = await loadRemoteConfig();

  let stored = '';
  try {
    stored = localStorage.getItem(STORAGE.domain) || '';
  } catch {
    stored = '';
  }

  const params = new URLSearchParams(location.search);
  const themeParam = params.get('theme');
  if (themeParam === 'dark' || themeParam === 'light') applyTheme(themeParam);

  const fromQuery = params.get('domain') || '';
  const candidate = stored || fromQuery || (config && config.defaultDomain) || '';

  if (candidate) {
    const normalized = normalizeDomain(candidate);
    if (normalized.ok) setDomain(normalized.origin, { persist: Boolean(stored || fromQuery) });
    else els.domain.value = displayDomain(candidate);
  }

  if (config) {
    if (config.siteTitle) document.title = config.siteTitle;
    els.footerMeta.textContent =
      'xget-link v' + (config.version || '1.0.0') + ' · 接口就绪：/api/convert';
  } else {
    els.footerMeta.textContent = 'xget-link · 静态模式（未连接 Worker 接口）';
  }

  if (els.links.value.trim()) run(false);
}

boot();
