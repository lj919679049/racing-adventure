"""Prepare the two local tracks. This folder and the personal HTML stay outside Git."""
import json
from pathlib import Path
from subprocess import run, PIPE
import sys
from tempfile import TemporaryDirectory
from shutil import rmtree

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'audio-local'
RATE = 44100
CHANNELS = 2
WIDTH = 2
BPS = CHANNELS * WIDTH * RATE
STEP = 18 * BPS
OVERLAP = int(.08 * BPS)
SONGS = [('抬头望望天', '顾海滨'), ('ウィニング・ラン！ -風になりたい-', '山形ユキオ')]


def unpack(filename):
    base = ['ffmpeg', '-hide_banner', '-nostdin', '-i', str(filename), '-map', '0:a:0', '-vn']
    measure = run(base + ['-af', 'loudnorm=I=-15:TP=-2:LRA=9:print_format=json',
                          '-f', 'null', '-'], stderr=PIPE, check=True).stderr.decode()
    result = json.loads(measure[measure.rfind('{'):])
    # Keep the original dynamics. Apply only a constant, measured gain.
    db = min(-15 - float(result['input_i']), -2 - float(result['input_tp']))
    pcm = run(base + ['-v', 'error', '-af', f'volume={db:.3f}dB', '-ac', '2',
                      '-ar', str(RATE), '-f', 's16le', '-'], stdout=PIPE, check=True).stdout
    print(filename.name, round(len(pcm) / BPS, 2), 's', round(db, 2), 'dB')
    return pcm


def prepare(folder, i, song, filename):
    pcm = unpack(filename)
    if len(pcm) < 5 * BPS:
        raise ValueError('Track too short')
    # Background streaming only needs two small decoded blocks at a time.
    # Adjacent segments overlap for 80 ms to hide decoder edge padding.
    parts = []
    left = 0
    while left < len(pcm):
        right = left + STEP if len(pcm) - left > STEP + 4 * BPS else len(pcm)
        chunk = pcm[left:right + OVERLAP]
        name = f'music-{i}-{len(parts):02}.mp3'
        run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE),
             '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame',
             '-b:a', '192k', '-write_xing', '1', str(folder / name)], input=chunk, check=True)
        parts.append({'file': name, 'duration': len(chunk)/BPS})
        left = right
    return {'name': song[0], 'artist': song[1], 'parts': parts}


def main():
    if len(sys.argv) != 3:
        raise SystemExit('python3 tools/soundtrack.py <抬头望望天> <ウィニング・ラン！>')
    with TemporaryDirectory(dir=ROOT) as tmp:
        folder = Path(tmp) / 'render'
        folder.mkdir()
        music = [prepare(folder, i, item, Path(sys.argv[i+1])) for i, item in enumerate(SONGS)]
        (folder/'library.json').write_text(json.dumps(music, ensure_ascii=False, indent=2), encoding='utf8')
        if TARGET.exists():
            if TARGET.is_symlink() or any(p.name != 'library.json' and not p.match('music-*-*.mp3')
                                         for p in TARGET.iterdir()):
                raise RuntimeError('Unexpected files in audio-local')
            rmtree(TARGET)
        folder.rename(TARGET)


if __name__ == '__main__':
    main()
