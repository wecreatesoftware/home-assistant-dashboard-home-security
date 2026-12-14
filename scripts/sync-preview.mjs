import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const options = { host: null, identity: null, sudo: false };

for (let index = 2; index < process.argv.length; index += 1) {
  const arg = process.argv[index];
  const equals = arg.startsWith('--') ? arg.indexOf('=') : -1;
  const flag = equals > 2 ? arg.slice(0, equals) : arg;
  const inline = equals > 2 ? arg.slice(equals + 1) : undefined;
  const value = () => inline ?? process.argv[++index];
  if (flag === '--host' || flag === '--ssh') options.host = value();
  else if (flag === '--identity') options.identity = value();
  else if (flag === '--sudo') options.sudo = true;
  else if (!arg.startsWith('-') && !options.host) options.host = arg;
  else throw new Error(`Unknown argument: ${arg}`);
}

if (!options.host) {
  console.error('Usage: node scripts/sync-preview.mjs <ssh-host> [--identity <file>] [--sudo]');
  console.error('       node scripts/sync-preview.mjs --ssh <host> [--identity <file>] [--sudo]');
  process.exit(1);
}

const replacements = [
  ["'wcs-camera-grid'", "'wcs-preview-camera-grid'"],
  ["'custom:wcs-camera-grid'", "'custom:wcs-preview-camera-grid'"],
  ["'wcs-door-tile'", "'wcs-preview-door-tile'"],
  ["'custom:wcs-door-tile'", "'custom:wcs-preview-door-tile'"],
  ["'wcs-status-tile'", "'wcs-preview-status-tile'"],
  ["'custom:wcs-status-tile'", "'custom:wcs-preview-status-tile'"],
  ["'ll-strategy-dashboard-wcs-home-security'", "'ll-strategy-dashboard-wcs-home-security-preview'"],
  ["type: 'wcs-home-security'", "type: 'wcs-home-security-preview'"],
  ["name: 'WCS Home Security'", "name: 'WCS Home Security Preview'"],
  ["title: 'Security Monitor'", "title: 'Security Monitor Preview'"],
  ["'./wcs-home-security.css'", "'./wcs-home-security-preview.css'"],
];

const loader = `const versionUrl = new URL('./version.json', import.meta.url);
const response = await fetch(versionUrl, { cache: 'no-store' });
if (!response.ok) throw new Error(\`WCS preview manifest: \${response.status}\`);
const { build } = await response.json();
const moduleUrl = new URL('./preview-module.js', import.meta.url);
moduleUrl.searchParams.set('v', build);
await import(moduleUrl.href);
`;

const files = ['preview-module.js', 'wcs-home-security-preview.css', 'preview.js', 'version.json'];
const stage = mkdtempSync(join(tmpdir(), 'wcs-ha-preview-'));

try {
  const build = Date.now();
  let source = readFileSync(join(repo, 'wcs-home-security.js'), 'utf8');
  for (const [from, to] of replacements) source = source.split(from).join(to);
  writeFileSync(join(stage, 'preview-module.js'), source);
  copyFileSync(join(repo, 'wcs-home-security.css'), join(stage, 'wcs-home-security-preview.css'));
  writeFileSync(join(stage, 'preview.js'), loader);
  writeFileSync(join(stage, 'version.json'), JSON.stringify({ build: String(build) }));

  const tar = spawnSync('tar', ['-czf', 'preview.tar.gz', ...files], { cwd: stage, stdio: 'inherit' });
  if (tar.error) throw tar.error;
  if (tar.status !== 0) throw new Error('Could not package the preview.');

  const payload = readFileSync(join(stage, 'preview.tar.gz')).toString('base64');
  const remote = `set -eu
dashboards=/config/.storage/lovelace_dashboards
if ! grep -q '"url_path"[[:space:]]*:[[:space:]]*"home-security-preview"' "$dashboards" 2>/dev/null; then
  echo "No dashboard with URL home-security-preview exists. Create it before you sync. See README." >&2
  exit 1
fi
root=/config/www/wcs-home-security-preview
mkdir -p "$root"
stage=$(mktemp -d "$root/.incoming.XXXXXX")
trap 'rm -f "$stage/preview-module.js" "$stage/wcs-home-security-preview.css" "$stage/preview.js" "$stage/version.json"; rmdir "$stage"' EXIT
base64 -d <<'WCS_PREVIEW_ARCHIVE' | tar -xzf - -C "$stage"
${payload}
WCS_PREVIEW_ARCHIVE
for name in ${files.join(' ')}; do
  mv "$stage/$name" "$root/$name"
done
`;

  const sshArgs = ['-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10'];
  if (process.platform === 'win32') {
    sshArgs.push('-o', 'KexAlgorithms=^curve25519-sha256', '-o', 'Ciphers=^aes128-gcm@openssh.com');
  }
  if (options.identity) sshArgs.push('-o', 'IdentitiesOnly=yes', '-i', options.identity);
  const shell = options.sudo
    ? "tr -d '\\015' | sudo -n sh -s"
    : "tr -d '\\015' | sh -c 'if [ \"$(id -u)\" = 0 ]; then exec sh -s; else exec sudo -n sh -s; fi'";
  console.log(`Sending preview build ${build} to ${options.host}...`);
  const result = spawnSync('ssh', [...sshArgs, '--', options.host, shell], {
    input: remote, stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(`ssh exited with code ${result.status}.`);
    throw new Error('Home Assistant preview sync failed.');
  }
  console.log(`Synced preview build ${build}. Reload Home Security Preview to see it.`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
