"""Bundle the stdio server and make both website downloads from the same files."""
import json
import shutil
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / '.build'
DOCS = ROOT.parent / 'docs'


def build():
    BUILD.mkdir(exist_ok=True)
    options = dict(entryPoints=['server.mjs'], bundle=True, platform='node', format='cjs',
                   target='node22', outfile='.build/server.cjs', metafile=True, legalComments='inline')
    result = subprocess.run(['node', '-e', "const out=require('esbuild').buildSync(JSON.parse(process.argv[1]));"
                             "process.stdout.write(JSON.stringify(out.metafile.inputs))", json.dumps(options)],
                            cwd=ROOT, check=True, capture_output=True)
    manifest = json.loads((ROOT/'manifest.json').read_text())
    assert manifest['version'] == json.loads((ROOT/'package.json').read_text())['version']
    files = {'server.cjs': (BUILD/'server.cjs').read_bytes(), 'manifest.json': (ROOT/'manifest.json').read_bytes(),
             'README.md': (ROOT/'README.md').read_bytes(), 'icon.png': (DOCS/'assets/mark.png').read_bytes()}
    packages = set()
    for name in json.loads(result.stdout):
        parts = Path(name).parts
        if 'node_modules' in parts:
            index = max(i for i, part in enumerate(parts) if part == 'node_modules') + 1
            end = index + (2 if parts[index].startswith('@') else 1)
            packages.add(Path(*parts[:end]))
    for package in sorted(packages):
        notices = [p for p in (ROOT/package).iterdir() if p.is_file() and
                   p.name.lower().startswith(('licence', 'license', 'copying', 'notice'))]
        if not notices:
            raise RuntimeError(f'Missing dependency notice for {package}')
        for notice in notices:
            files['notices/' + package.relative_to('node_modules').as_posix() + '/' + notice.name] = notice.read_bytes()
    output = DOCS/'downloads'
    output.mkdir(exist_ok=True)
    bundle = output/'bootstrap-science-mcp.zip'
    identical = False
    if bundle.exists():
        with ZipFile(bundle) as old:
            identical = set(old.namelist()) == set(files) and all(old.read(k) == v for k,v in files.items())
    if not identical:
        with ZipFile(bundle, 'w') as archive:
            for name, content in sorted(files.items()):
                entry = ZipInfo(name)
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    shutil.copyfile(bundle, output/'bootstrap-science.mcpb')


if __name__ == '__main__':
    build()
