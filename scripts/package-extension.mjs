// The two zips the stores ask for, after npm run build:extension (docs/PUBLISHING.md, docs/STORE-LISTING.md):
// - dist/future-for-ogame-<version>.zip: dist/extension as it is, for the Chrome Web Store and AMO;
// - dist/future-for-ogame-<version>-source.zip: the committed source (git archive HEAD), for AMO's review, which
//   rebuilds it with `npm ci && npm run build:extension` and compares. Uncommitted changes would not be in it,
//   so a dirty working tree stops here.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';

const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const manifest = 'dist/extension/manifest.json';
if (!existsSync(manifest)) throw new Error(`${manifest} missing: run npm run build:extension first`);
if (JSON.parse(readFileSync(manifest, 'utf8')).version !== version) throw new Error(`${manifest} is not ${version}: run npm run build:extension again`);
if (execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()) throw new Error('uncommitted changes: commit first, the source zip is built from HEAD');

const pkgZip = `dist/future-for-ogame-${version}.zip`;
const srcZip = `dist/future-for-ogame-${version}-source.zip`;
rmSync(pkgZip, { force: true });
execFileSync('npx', ['--yes', 'web-ext@10.10.0', 'build', '-s', 'dist/extension', '-a', 'dist', '-n', `future-for-ogame-${version}.zip`, '--overwrite-dest'], { stdio: 'inherit' });
execFileSync('git', ['archive', '--format=zip', '-o', srcZip, 'HEAD']);
console.log(`store package → ${pkgZip}\nAMO source → ${srcZip}`);
