import assert from 'node:assert/strict';
import test from 'node:test';

import {
  PLATFORM_CATALOG,
  PLATFORM_GROUPS,
  convertUrl,
  detectPlatforms,
  extractLinks,
  normalizeDomain,
  platformPrefix,
  reverseUrl
} from '../public/xget-core.js';

const DOMAIN = 'xget.example.com';

const forward = (url, platform = 'auto') => convertUrl(url, { domain: DOMAIN, platform });
const expectOk = (url, expected, platform = 'auto') => {
  const result = forward(url, platform);
  assert.equal(result.ok, true, url + ' -> ' + JSON.stringify(result));
  assert.equal(result.output, expected);
  return result;
};

test('platform prefixes follow the Xget routing table', () => {
  assert.equal(platformPrefix('gh'), '/gh');
  assert.equal(platformPrefix('hf'), '/hf');
  assert.equal(platformPrefix('cr-docker'), '/cr/docker');
  assert.equal(platformPrefix('pypi-files'), '/pypi/files');
  assert.equal(platformPrefix('ip-openai'), '/ip/openai');
  assert.equal(platformPrefix('homebrew-api'), '/homebrew/api');
  assert.equal(Object.keys(PLATFORM_CATALOG).length, 84);
  assert.equal(new Set(PLATFORM_GROUPS.flatMap(group => group.keys)).size, Object.keys(PLATFORM_CATALOG).length);
});

test('GitHub links keep their full path', () => {
  expectOk(
    'https://github.com/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz',
    'https://xget.example.com/gh/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz'
  );
  expectOk(
    'https://github.com/xixu-me/Xget/archive/refs/heads/main.zip',
    'https://xget.example.com/gh/xixu-me/Xget/archive/refs/heads/main.zip'
  );
  expectOk(
    'https://github.com/o/r/releases/download/v1/f.zip?download=1',
    'https://xget.example.com/gh/o/r/releases/download/v1/f.zip?download=1'
  );
  expectOk('https://GitHub.com/o/r/raw/main/a.txt', 'https://xget.example.com/gh/o/r/raw/main/a.txt');
});

test('gist, GitLab, Codeberg and Hugging Face are detected', () => {
  assert.equal(
    forward('https://gist.github.com/user/abc123/raw/file.txt').output,
    'https://xget.example.com/gist/user/abc123/raw/file.txt'
  );
  assert.equal(forward('https://gitlab.com/g/p/-/archive/main/p-main.zip').platform, 'gl');
  assert.equal(forward('https://codeberg.org/o/r/archive/main.tar.gz').platform, 'codeberg');
  assert.equal(forward('https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/resolve/main/config.json').platform, 'hf');
  assert.equal(
    forward('https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/resolve/main/model.safetensors').output,
    'https://xget.example.com/hf/Qwen/Qwen2.5-7B-Instruct/resolve/main/model.safetensors'
  );
});

test('package registries use their documented prefixes', () => {
  expectOk('https://registry.npmjs.org/react/-/react-19.0.0.tgz', 'https://xget.example.com/npm/react/-/react-19.0.0.tgz');
  expectOk('https://pypi.org/simple/requests/', 'https://xget.example.com/pypi/simple/requests/');
  const wheel = forward('https://files.pythonhosted.org/packages/source/r/requests/requests-2.32.3.tar.gz');
  assert.equal(wheel.platform, 'pypi-files');
  assert.equal(
    wheel.output,
    'https://xget.example.com/pypi/files/packages/source/r/requests/requests-2.32.3.tar.gz'
  );
  expectOk('https://repo1.maven.org/maven2/org/x/y/1.0/y-1.0.jar', 'https://xget.example.com/maven/maven2/org/x/y/1.0/y-1.0.jar');
  expectOk('https://crates.io/api/v1/crates/serde/1.0.0/download', 'https://xget.example.com/crates/api/v1/crates/serde/1.0.0/download');
});

test('base paths of Homebrew platforms are stripped', () => {
  const api = forward('https://formulae.brew.sh/api/cask.json');
  assert.equal(api.platform, 'homebrew-api');
  assert.equal(api.output, 'https://xget.example.com/homebrew/api/cask.json');

  const repo = forward('https://github.com/Homebrew/homebrew-core/archive/refs/heads/master.tar.gz');
  assert.equal(repo.platform, 'homebrew');
  assert.equal(repo.output, 'https://xget.example.com/homebrew/homebrew-core/archive/refs/heads/master.tar.gz');
});

test('container registries win over generic hosts', () => {
  const docker = forward('https://registry-1.docker.io/v2/library/nginx/manifests/latest');
  assert.equal(docker.platform, 'cr-docker');
  assert.equal(docker.output, 'https://xget.example.com/cr/docker/v2/library/nginx/manifests/latest');

  const ghcr = forward('https://ghcr.io/v2/homebrew/core/wget/manifests/latest');
  assert.equal(ghcr.platform, 'cr-ghcr');
  assert.equal(ghcr.output, 'https://xget.example.com/cr/ghcr/v2/homebrew/core/wget/manifests/latest');

  assert.deepEqual(
    detectPlatforms('https://ghcr.io/v2/homebrew/core/wget/manifests/latest').map(item => item.key),
    ['cr-ghcr', 'homebrew-bottles']
  );
});

test('AI endpoints and Linux mirrors map to ip/ and distro prefixes', () => {
  expectOk('https://api.openai.com/v1/chat/completions', 'https://xget.example.com/ip/openai/v1/chat/completions');
  assert.equal(forward('https://generativelanguage.googleapis.com/v1beta/models').platform, 'ip-gemini');
  assert.equal(forward('https://deb.debian.org/debian/dists/bookworm/Release').platform, 'debian');
  assert.equal(
    forward('https://downloads.apache.org/kafka/3.7.0/kafka.tgz').output,
    'https://xget.example.com/apache/kafka/3.7.0/kafka.tgz'
  );
});

test('bare hosts without a scheme are accepted', () => {
  expectOk(
    'github.com/o/r/releases/download/v1/a.zip',
    'https://xget.example.com/gh/o/r/releases/download/v1/a.zip'
  );
  assert.equal(
    reverseUrl('xget.example.com/gh/o/r/archive/main.zip', DOMAIN).output,
    'https://github.com/o/r/archive/main.zip'
  );
});

test('unknown hosts and invalid input are reported', () => {
  const unknown = forward('https://example.com/file.zip');
  assert.equal(unknown.ok, false);
  assert.equal(unknown.code, 'unknown-platform');

  assert.equal(forward('').code, 'empty');
  assert.equal(forward('not-a-url').code, 'invalid-url');
  assert.equal(forward('ftp://github.com/a/b').code, 'unsupported-protocol');
  assert.equal(forward('https://xget.example.com/gh/o/r').code, 'already-accelerated');
});

test('a manual platform override still works for unknown hosts', () => {
  const forced = forward('https://mirror.example.com/file.zip', 'gh');
  assert.equal(forced.ok, true);
  assert.equal(forced.output, 'https://xget.example.com/gh/file.zip');

  const mismatch = forward('https://github.com/o/r', 'homebrew');
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.code, 'path-mismatch');
});

test('domain normalization accepts loose input', () => {
  assert.deepEqual(normalizeDomain('xget.example.com'), {
    ok: true,
    origin: 'https://xget.example.com',
    host: 'xget.example.com',
    protocol: 'https:'
  });
  assert.equal(normalizeDomain('https://xget.example.com/').ok, true);
  assert.equal(normalizeDomain('  HTTP://Xget.Example.com  ').origin, 'http://xget.example.com');
  assert.equal(normalizeDomain('').code, 'empty-domain');
  assert.equal(normalizeDomain('https://xget.example.com/gh/o/r').code, 'invalid-domain');
  assert.equal(normalizeDomain('localhost:8787').code, 'invalid-domain');
});

test('reverse conversion restores the upstream URL', () => {
  const ghub = reverseUrl('https://xget.example.com/gh/o/r/archive/refs/heads/main.zip', DOMAIN);
  assert.equal(ghub.ok, true);
  assert.equal(ghub.output, 'https://github.com/o/r/archive/refs/heads/main.zip');

  const docker = reverseUrl('https://xget.example.com/cr/docker/v2/library/nginx/manifests/latest', DOMAIN);
  assert.equal(docker.output, 'https://registry-1.docker.io/v2/library/nginx/manifests/latest');

  const brew = reverseUrl('https://xget.example.com/homebrew/api/cask.json', DOMAIN);
  assert.equal(brew.output, 'https://formulae.brew.sh/api/cask.json');

  assert.equal(reverseUrl('https://xget.example.com/nope/x', DOMAIN).code, 'unknown-prefix');
  assert.equal(reverseUrl('https://other.example.com/gh/o/r', DOMAIN).code, 'not-accelerated');
});

test('extractLinks handles multi-line and messy pastes', () => {
  const text = [
    'https://github.com/o/r/releases/download/v1/a.zip',
    '',
    '  https://huggingface.co/a/b/resolve/main/c.bin  ',
    '<https://files.pythonhosted.org/packages/x.tar.gz>',
    'download: https://registry.npmjs.org/a/-/a-1.0.0.tgz'
  ].join('\n');
  assert.deepEqual(extractLinks(text), [
    'https://github.com/o/r/releases/download/v1/a.zip',
    'https://huggingface.co/a/b/resolve/main/c.bin',
    'https://files.pythonhosted.org/packages/x.tar.gz',
    'https://registry.npmjs.org/a/-/a-1.0.0.tgz'
  ]);
});
