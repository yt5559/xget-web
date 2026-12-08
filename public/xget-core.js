/**
 * Xget Link — shared URL conversion core.
 *
 * Works both in the browser (ES module) and in the Cloudflare Worker.
 * The platform prefix table mirrors the routing table of the upstream
 * Xget project (https://github.com/xixu-me/Xget, AGPL-3.0):
 * accelerated URL = <your xget origin> + "/" + prefix + <original path>
 * where prefix is the platform key with its first "-" turned into "/"
 * (e.g. "cr-docker" -> "/cr/docker", "pypi-files" -> "/pypi/files").
 */

export const XGET_REPO = 'https://github.com/xixu-me/Xget';

/** Platform key -> upstream base URL. Mirrors Xget's src/config/platform-catalog.js */
export const PLATFORM_CATALOG = {
  // Code hosting, models & datasets
  gh: 'https://github.com',
  gist: 'https://gist.github.com',
  gl: 'https://gitlab.com',
  gitea: 'https://gitea.com',
  codeberg: 'https://codeberg.org',
  sf: 'https://sourceforge.net',
  aosp: 'https://android.googlesource.com',
  hf: 'https://huggingface.co',
  civitai: 'https://civitai.com',

  // Package managers
  npm: 'https://registry.npmjs.org',
  pypi: 'https://pypi.org',
  'pypi-files': 'https://files.pythonhosted.org',
  conda: 'https://repo.anaconda.com',
  'conda-community': 'https://conda.anaconda.org',
  maven: 'https://repo1.maven.org',
  apache: 'https://downloads.apache.org',
  gradle: 'https://plugins.gradle.org',
  homebrew: 'https://github.com/Homebrew',
  'homebrew-api': 'https://formulae.brew.sh/api',
  'homebrew-bottles': 'https://ghcr.io',
  rubygems: 'https://rubygems.org',
  cran: 'https://cran.r-project.org',
  cpan: 'https://www.cpan.org',
  ctan: 'https://tug.ctan.org',
  golang: 'https://proxy.golang.org',
  nuget: 'https://api.nuget.org',
  crates: 'https://crates.io',
  packagist: 'https://repo.packagist.org',
  flathub: 'https://dl.flathub.org',

  // Linux distributions
  debian: 'https://deb.debian.org',
  ubuntu: 'https://archive.ubuntu.com',
  fedora: 'https://mirrors.kernel.org/fedora',
  rocky: 'https://download.rockylinux.org',
  opensuse: 'https://download.opensuse.org',
  arch: 'https://geo.mirror.pkgbuild.com',

  // Other resources
  arxiv: 'https://arxiv.org',
  fdroid: 'https://f-droid.org',
  jenkins: 'https://updates.jenkins.io',

  // AI inference providers
  'ip-openai': 'https://api.openai.com',
  'ip-anthropic': 'https://api.anthropic.com',
  'ip-gemini': 'https://generativelanguage.googleapis.com',
  'ip-vertexai': 'https://aiplatform.googleapis.com',
  'ip-cohere': 'https://api.cohere.ai',
  'ip-mistralai': 'https://api.mistral.ai',
  'ip-xai': 'https://api.x.ai',
  'ip-githubmodels': 'https://models.github.ai',
  'ip-nvidiaapi': 'https://integrate.api.nvidia.com',
  'ip-perplexity': 'https://api.perplexity.ai',
  'ip-braintrust': 'https://api.braintrust.dev',
  'ip-groq': 'https://api.groq.com',
  'ip-cerebras': 'https://api.cerebras.ai',
  'ip-sambanova': 'https://api.sambanova.ai',
  'ip-siray': 'https://api.siray.ai',
  'ip-huggingface': 'https://router.huggingface.co',
  'ip-together': 'https://api.together.xyz',
  'ip-replicate': 'https://api.replicate.com',
  'ip-fireworks': 'https://api.fireworks.ai',
  'ip-nebius': 'https://api.studio.nebius.ai',
  'ip-jina': 'https://api.jina.ai',
  'ip-voyageai': 'https://api.voyageai.com',
  'ip-falai': 'https://fal.run',
  'ip-novita': 'https://api.novita.ai',
  'ip-burncloud': 'https://ai.burncloud.com',
  'ip-openrouter': 'https://openrouter.ai',
  'ip-poe': 'https://api.poe.com',
  'ip-featherlessai': 'https://api.featherless.ai',
  'ip-hyperbolic': 'https://api.hyperbolic.xyz',

  // Container registries
  'cr-docker': 'https://registry-1.docker.io',
  'cr-quay': 'https://quay.io',
  'cr-gcr': 'https://gcr.io',
  'cr-mcr': 'https://mcr.microsoft.com',
  'cr-ecr': 'https://public.ecr.aws',
  'cr-ghcr': 'https://ghcr.io',
  'cr-gitlab': 'https://registry.gitlab.com',
  'cr-redhat': 'https://registry.redhat.io',
  'cr-oracle': 'https://container-registry.oracle.com',
  'cr-cloudsmith': 'https://docker.cloudsmith.io',
  'cr-digitalocean': 'https://registry.digitalocean.com',
  'cr-vmware': 'https://projects.registry.vmware.com',
  'cr-k8s': 'https://registry.k8s.io',
  'cr-heroku': 'https://registry.heroku.com',
  'cr-suse': 'https://registry.suse.com',
  'cr-opensuse': 'https://registry.opensuse.org',
  'cr-gitpod': 'https://registry.gitpod.io'
};

/** Human readable names for the UI. */
export const PLATFORM_LABELS = {
  gh: 'GitHub',
  gist: 'GitHub Gist',
  gl: 'GitLab',
  gitea: 'Gitea',
  codeberg: 'Codeberg',
  sf: 'SourceForge',
  aosp: 'Android 源码',
  hf: 'Hugging Face',
  civitai: 'Civitai',
  npm: 'npm',
  pypi: 'PyPI',
  'pypi-files': 'PyPI 安装包',
  conda: 'Anaconda',
  'conda-community': 'conda-forge',
  maven: 'Maven Central',
  apache: 'Apache 镜像',
  gradle: 'Gradle 插件',
  homebrew: 'Homebrew',
  'homebrew-api': 'Homebrew API',
  'homebrew-bottles': 'Homebrew Bottles',
  rubygems: 'RubyGems',
  cran: 'CRAN',
  cpan: 'CPAN',
  ctan: 'CTAN',
  golang: 'Go 模块代理',
  nuget: 'NuGet',
  crates: 'crates.io',
  packagist: 'Packagist',
  flathub: 'Flathub',
  debian: 'Debian',
  ubuntu: 'Ubuntu',
  fedora: 'Fedora',
  rocky: 'Rocky Linux',
  opensuse: 'openSUSE',
  arch: 'Arch Linux',
  arxiv: 'arXiv',
  fdroid: 'F-Droid',
  jenkins: 'Jenkins',
  'cr-docker': 'Docker Hub',
  'cr-quay': 'Quay.io',
  'cr-gcr': 'Google Container Registry',
  'cr-mcr': 'Microsoft MCR',
  'cr-ecr': 'AWS ECR Public',
  'cr-ghcr': 'GitHub Container Registry',
  'cr-gitlab': 'GitLab Registry',
  'cr-redhat': 'Red Hat Registry',
  'cr-oracle': 'Oracle Registry',
  'cr-cloudsmith': 'Cloudsmith',
  'cr-digitalocean': 'DigitalOcean Registry',
  'cr-vmware': 'VMware Registry',
  'cr-k8s': 'Kubernetes Registry',
  'cr-heroku': 'Heroku Registry',
  'cr-suse': 'SUSE Registry',
  'cr-opensuse': 'openSUSE Registry',
  'cr-gitpod': 'Gitpod Registry',
  'ip-openai': 'OpenAI API',
  'ip-anthropic': 'Anthropic API',
  'ip-gemini': 'Gemini API',
  'ip-vertexai': 'Vertex AI',
  'ip-cohere': 'Cohere API',
  'ip-mistralai': 'Mistral AI',
  'ip-xai': 'xAI API',
  'ip-githubmodels': 'GitHub Models',
  'ip-nvidiaapi': 'NVIDIA API',
  'ip-perplexity': 'Perplexity API',
  'ip-braintrust': 'Braintrust',
  'ip-groq': 'Groq API',
  'ip-cerebras': 'Cerebras API',
  'ip-sambanova': 'SambaNova',
  'ip-siray': 'Siray',
  'ip-huggingface': 'Hugging Face Router',
  'ip-together': 'Together AI',
  'ip-replicate': 'Replicate',
  'ip-fireworks': 'Fireworks AI',
  'ip-nebius': 'Nebius',
  'ip-jina': 'Jina AI',
  'ip-voyageai': 'Voyage AI',
  'ip-falai': 'fal.ai',
  'ip-novita': 'Novita AI',
  'ip-burncloud': 'BurnCloud',
  'ip-openrouter': 'OpenRouter',
  'ip-poe': 'Poe',
  'ip-featherlessai': 'Featherless AI',
  'ip-hyperbolic': 'Hyperbolic'
};

export const PLATFORM_GROUPS = [
  {
    id: 'code',
    name: '代码托管 / 模型',
    keys: ['gh', 'gist', 'gl', 'gitea', 'codeberg', 'sf', 'aosp', 'hf', 'civitai']
  },
  {
    id: 'pkg',
    name: '包管理器',
    keys: [
      'npm', 'pypi', 'pypi-files', 'conda', 'conda-community', 'maven', 'apache',
      'gradle', 'homebrew', 'homebrew-api', 'homebrew-bottles', 'rubygems', 'cran',
      'cpan', 'ctan', 'golang', 'nuget', 'crates', 'packagist', 'flathub'
    ]
  },
  {
    id: 'linux',
    name: 'Linux 发行版 / 镜像',
    keys: ['debian', 'ubuntu', 'fedora', 'rocky', 'opensuse', 'arch']
  },
  { id: 'other', name: '其他资源', keys: ['arxiv', 'fdroid', 'jenkins'] },
  {
    id: 'cr',
    name: '容器镜像仓库',
    keys: Object.keys(PLATFORM_CATALOG).filter(k => k.startsWith('cr-'))
  },
  {
    id: 'ip',
    name: 'AI 推理接口',
    keys: Object.keys(PLATFORM_CATALOG).filter(k => k.startsWith('ip-'))
  }
];

/** Preferred pick order when several platforms share a host (e.g. ghcr.io). */
const DETECTION_ORDER = PLATFORM_GROUPS.flatMap(group => group.keys);

/** Platform key -> URL prefix, e.g. "cr-docker" -> "/cr/docker". */
export function platformPrefix(key) {
  return '/' + key.replace('-', '/');
}

export function platformLabel(key) {
  if (PLATFORM_LABELS[key]) return PLATFORM_LABELS[key];
  if (key.startsWith('ip-')) return key.slice(3);
  if (key.startsWith('cr-')) return key.slice(3);
  return key;
}

const RULES = Object.keys(PLATFORM_CATALOG)
  .map(key => {
    const base = new URL(PLATFORM_CATALOG[key]);
    return {
      key,
      base,
      host: base.host.toLowerCase(),
      basePath: base.pathname.replace(/\/+$/, ''),
      prefix: platformPrefix(key),
      rank: DETECTION_ORDER.indexOf(key)
    };
  })
  .sort((a, b) => b.basePath.length - a.basePath.length || a.rank - b.rank);

/** Add a scheme when the user pasted a bare host such as "github.com/a/b". */
function withScheme(value) {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(value) ? value : 'https://' + value;
}

/** Normalize a user supplied domain into an https origin. */
export function normalizeDomain(raw) {
  const input = String(raw ?? '').trim().replace(/^["'<]+|["'>]+$/g, '');
  if (!input) return { ok: false, code: 'empty-domain', message: '请先填写你的 Xget 加速域名' };

  let candidate = input;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) candidate = 'https://' + candidate;

  let url;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, code: 'invalid-domain', message: '域名格式不正确，例如：xget.example.com' };
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, code: 'invalid-domain', message: '域名必须以 http:// 或 https:// 开头' };
  }
  if (!url.hostname || !url.hostname.includes('.')) {
    return { ok: false, code: 'invalid-domain', message: '请填写完整的域名，例如：xget.example.com' };
  }
  if (url.pathname.replace(/\/+$/, '') !== '' || url.search || url.hash) {
    return {
      ok: false,
      code: 'invalid-domain',
      message: '只需填写域名，不要带路径或参数，例如：xget.example.com'
    };
  }

  return { ok: true, origin: url.origin, host: url.hostname, protocol: url.protocol };
}

/** Find every platform whose base URL contains the given URL. */
export function detectPlatforms(input) {
  let url;
  try {
    url = new URL(withScheme(String(input ?? '').trim()));
  } catch {
    return [];
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];

  const host = url.hostname.toLowerCase();
  const path = url.pathname || '/';
  const matches = [];

  for (const rule of RULES) {
    if (rule.host !== host) continue;
    if (rule.basePath && path !== rule.basePath && !path.startsWith(rule.basePath + '/')) continue;
    matches.push(rule);
  }

  // Registry API paths (/v2/...) belong to a container registry even when the
  // host is shared with another platform (ghcr.io serves both GHCR and Homebrew).
  const isRegistryRequest = path.startsWith('/v2/');
  const registryScore = rule => (isRegistryRequest && rule.key.startsWith('cr-') ? 0 : 1);

  return matches
    .sort(
      (a, b) =>
        b.basePath.length - a.basePath.length ||
        registryScore(a) - registryScore(b) ||
        a.rank - b.rank
    )
    .map(rule => ({ key: rule.key, prefix: rule.prefix, base: rule.base.origin + rule.basePath }));
}

/**
 * Convert one upstream URL into an accelerated URL.
 * @param {string} input Raw URL pasted by the user.
 * @param {{ domain?: string, platform?: string }} options
 */
function convertUrlRaw(input, options = {}) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: false, code: 'empty', message: '请输入链接' };

  const domain = normalizeDomain(options.domain);
  if (!domain.ok) return { ok: false, code: domain.code, message: domain.message };

  let url;
  try {
    url = new URL(withScheme(raw));
  } catch {
    return { ok: false, code: 'invalid-url', message: '不是有效的链接，请包含 http:// 或 https://' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, code: 'unsupported-protocol', message: '只支持 http / https 链接' };
  }
  if (!url.hostname.includes('.')) {
    return { ok: false, code: 'invalid-url', message: '链接里没有有效的域名' };
  }

  if (url.hostname.toLowerCase() === domain.host || url.origin === domain.origin) {
    return {
      ok: false,
      code: 'already-accelerated',
      message: '这看起来已经是一条加速链接了'
    };
  }

  const matches = detectPlatforms(url.href);
  const forced = options.platform ? String(options.platform).trim() : '';
  let rule = null;

  if (forced && forced !== 'auto') {
    const base = PLATFORM_CATALOG[forced];
    if (!base) return { ok: false, code: 'unknown-platform', message: '不支持的平台：' + forced };
    const baseUrl = new URL(base);
    const basePath = baseUrl.pathname.replace(/\/+$/, '');
    rule = {
      key: forced,
      base: baseUrl.origin + basePath,
      basePath,
      prefix: platformPrefix(forced)
    };
    if (basePath && url.pathname !== basePath && !url.pathname.startsWith(basePath + '/')) {
      return {
        ok: false,
        code: 'path-mismatch',
        message: '该平台的路径应以 ' + basePath + '/ 开头'
      };
    }
  } else {
    if (!matches.length) {
      return {
        ok: false,
        code: 'unknown-platform',
        message: '暂不支持这个域名，可以在下方手动选择平台',
        candidates: []
      };
    }
    const picked = matches[0];
    rule = {
      key: picked.key,
      base: picked.base,
      basePath: new URL(picked.base).pathname.replace(/\/+$/, ''),
      prefix: picked.prefix
    };
  }

  // Keep the original path (minus the platform base path) and query string.
  let path = url.pathname || '/';
  if (rule.basePath && path !== rule.basePath) path = path.slice(rule.basePath.length);
  if (!path) path = '/';

  const output =
    domain.origin + rule.prefix + (path.startsWith('/') ? path : '/' + path) + url.search;

  return {
    ok: true,
    input: raw,
    output,
    platform: rule.key,
    platformLabel: platformLabel(rule.key),
    prefix: rule.prefix,
    base: rule.base,
    path: path + url.search,
    alternatives: matches.map(m => m.key)
  };
}

/**
 * Public entry point: every result carries the original input so callers can
 * show it next to the error.
 */
export function convertUrl(input, options = {}) {
  const raw = String(input ?? '').trim();
  const result = convertUrlRaw(input, options);
  if (result.input) return result;
  return { input: raw, ...result };
}

/**
 * Turn an accelerated URL back into the upstream URL.
 * @param {string} input Accelerated URL.
 * @param {string} rawDomain The Xget domain.
 */
export function reverseUrl(input, rawDomain) {
  const domain = normalizeDomain(rawDomain);
  if (!domain.ok) return { ok: false, code: domain.code, message: domain.message };

  let url;
  try {
    url = new URL(withScheme(String(input ?? '').trim()));
  } catch {
    return { ok: false, code: 'invalid-url', message: '不是有效的链接' };
  }
  if (url.hostname.toLowerCase() !== domain.host) {
    return { ok: false, code: 'not-accelerated', message: '这条链接不属于当前加速域名' };
  }

  const path = url.pathname || '/';
  const rules = RULES.slice().sort((a, b) => b.prefix.length - a.prefix.length);

  for (const rule of rules) {
    if (path !== rule.prefix && !path.startsWith(rule.prefix + '/')) continue;
    let rest = path.slice(rule.prefix.length);
    if (!rest.startsWith('/')) rest = '/' + rest;
    return {
      ok: true,
      input,
      output: rule.base.origin + rule.basePath + (rest === '/' ? '' : rest) + url.search,
      platform: rule.key,
      platformLabel: platformLabel(rule.key)
    };
  }

  return { ok: false, code: 'unknown-prefix', message: '没有识别出平台前缀' };
}

/** Parse a pasted text blob into candidate links (one per line, commas and spaces allowed). */
export function extractLinks(text) {
  const lines = String(text ?? '').split(/[\r\n]+/);
  const out = [];
  for (const line of lines) {
    const trimmed = line.trim().replace(/^["'<]+|["'>]+$/g, '');
    if (!trimmed) continue;
    if (/\s/.test(trimmed)) {
      // A line with several URLs: keep the URL-looking tokens only.
      const tokens = trimmed.split(/\s+/).filter(token => /^https?:\/\//i.test(token));
      if (tokens.length) {
        out.push(...tokens.map(token => token.replace(/^["'<]+|["'>]+$/g, '')));
        continue;
      }
    }
    out.push(trimmed);
  }
  return out;
}

export const DEFAULT_EXAMPLES = [
  {
    label: 'GitHub Release',
    url: 'https://github.com/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz'
  },
  {
    label: 'GitHub 源码包',
    url: 'https://github.com/xixu-me/Xget/archive/refs/heads/main.zip'
  },
  {
    label: 'Hugging Face 模型',
    url: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/resolve/main/config.json'
  },
  {
    label: 'npm 包',
    url: 'https://registry.npmjs.org/react/-/react-19.0.0.tgz'
  },
  {
    label: 'PyPI 安装包',
    url: 'https://files.pythonhosted.org/packages/source/r/requests/requests-2.32.3.tar.gz'
  },
  {
    label: 'Civitai 模型',
    url: 'https://civitai.com/api/download/models/123456'
  }
];
