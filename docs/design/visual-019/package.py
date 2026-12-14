"""Run after build.mjs to package the offline preview from the repository root."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
from hashlib import sha256

files = {
    'RIFT-coast.html': Path('outputs/RIFT-01-09.html'),
    'Galmuri-LICENSE.txt': Path('public/fonts/woodland/LICENSE.txt'),
}
target = Path('docs/downloads/RIFT-coast.zip')
target.parent.mkdir(exist_ok=True, parents=True)
with ZipFile(target, 'w') as archive:
    for name, source in files.items():
        entry = ZipInfo(name, (2026, 12, 14, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, source.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(target) as archive:
    for name, source in files.items():
        if archive.read(name) != source.read_bytes():
            raise ValueError(name)
print(target, target.stat().st_size, sha256(target.read_bytes()).hexdigest())
