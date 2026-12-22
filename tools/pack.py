"""Build and verify the game archive. The large gameplay movie stays separate."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
TITLE = '四驱大冒险'
VERSION = json.loads((ROOT/'package.json').read_text(encoding='utf-8'))['version']
OUTPUT = ROOT.parent / f'{TITLE}-完整项目-v{VERSION}.zip'
FOLDER = 'racing-adventure/'
TYPES = {
    'net': {'.js', '.cjs', '.mjs', '.md', '.sql'},
    'src': {'.js'}, 'lib': {'.js', '.txt'}, 'tools': {'.mjs', '.cjs', '.py', '.html'},
    'assets': {'.png', '.webp', '.woff2', '.mp3'}, 'docs': {'.md', '.html'}, 'preview': {'.jpg'},
}


def inputs():
    files = {'.gitignore', '.gitattributes', '.nojekyll', 'README.md', 'package.json', 'index.html', 'game.css',
             TITLE+'.html', 'lib/LICENSE', 'lib/OFL-racing.txt','lib/OFL-barlow.txt'}
    for name, exts in TYPES.items():
        for p in (ROOT/name).iterdir():
            if p.is_file() and not p.name.startswith('.') and p.suffix in exts:
                files.add(p.relative_to(ROOT).as_posix())
    for name in sorted(files):
        p = ROOT / name
        if not p.is_file() or p.is_symlink() or (name != '.nojekyll' and p.stat().st_size < 1):
            raise ValueError(f'Invalid release file {name}')
    readme = (ROOT/'README.md').read_text(encoding='utf-8')
    for link in re.findall(r'\]\(([^)]+)\)',readme):
        if '://' in link or link in files:
            continue
        if not (link.endswith('/') and any(f.startswith(link) for f in files)):
            raise ValueError(f'Missing README link {link}')
    return sorted(files)


def pack():
    subprocess.run(['node','tools/build.mjs'], cwd=ROOT, check=True)
    subprocess.run(['node','tools/test.mjs'], cwd=ROOT, check=True)
    subprocess.run(['node','tools/tour.mjs'], cwd=ROOT, check=True)
    subprocess.run(['node','tools/weapons.mjs'], cwd=ROOT, check=True)
    subprocess.run(['node','tools/rivals.mjs'], cwd=ROOT, check=True)
    subprocess.run(['node','net/test.mjs'], cwd=ROOT, check=True)
    subprocess.run(['node','net/sim.mjs'], cwd=ROOT, check=True)
    names = inputs()
    hashes = {n: hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in names}
    manifest = ''.join(f'{digest}  {name}\n' for name,digest in hashes.items())
    with TemporaryDirectory(dir=OUTPUT.parent) as temp:
        draft = Path(temp)/OUTPUT.name
        with ZipFile(draft, 'w', ZIP_DEFLATED, compresslevel=9) as archive:
            for n in names:
                archive.write(ROOT/n, FOLDER+n)
            archive.writestr(FOLDER+'SHA256SUMS.txt', manifest.encode('utf-8'))
        with ZipFile(draft) as archive:
            if archive.testzip() is not None:
                raise ValueError('The archive failed its CRC check')
            for n in names:
                if hashlib.sha256(archive.read(FOLDER+n)).hexdigest() != hashes[n]:
                    raise ValueError(f'Checksum mismatch in {n}')
        os.replace(draft, OUTPUT)
    print(f'{OUTPUT}   {len(names)+1} files   {OUTPUT.stat().st_size:,} bytes')
    print('SHA-256', hashlib.sha256(OUTPUT.read_bytes()).hexdigest())


if __name__ == '__main__':
    pack()
