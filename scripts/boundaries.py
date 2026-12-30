"""Build a compact GeoFill atlas from the Natural Earth 1:50m countries ZIP."""
import json
import sys
from struct import unpack_from
from zipfile import ZipFile
from pathlib import Path

def records(data):
    count, header, length = unpack_from('<IHH', data, 4)
    columns = []
    for i in range(32, header, 32):
        if data[i] == 13:
            break
        columns.append((data[i:i+11].split(b'\0')[0].decode(), data[i+16]))
    for i in range(count):
        pos = header + length*i + 1
        row = {}
        for key, size in columns:
            row[key] = data[pos:pos+size].decode().strip('\0 ')
            pos += size
        yield row

def shapes(data):
    pos = 100
    while pos < len(data):
        size = unpack_from('>i', data, pos+4)[0]*2
        pos += 8
        kind, = unpack_from('<i', data, pos)
        assert kind == 5
        n, m = unpack_from('<ii', data, pos+36)
        starts = (*unpack_from(f'<{n}i', data, pos+44), m)
        points = [unpack_from('<dd', data, pos+44+4*n+16*j) for j in range(m)]
        yield [points[a:b] for a,b in zip(starts, starts[1:])]
        pos += size

def load(filename):
    with ZipFile(filename) as z:
        base = 'ne_50m_admin_0_countries.'
        yield from zip(records(z.read(base+'dbf')), shapes(z.read(base+'shp')), strict=True)


def build(filename):
    atlas = {}
    for row, rings in load(filename):
        code = row['ISO_A2_EH']
        if row['ADM0_A3'] in ('SOL', 'CYN'):
            code = {'SOL': 'SO', 'CYN': 'CY'}[row['ADM0_A3']]
        if code == '-99':
            continue
        entry = atlas.setdefault(code, [])
        for ring in rings:
            # Integers in ten-thousandths of a degree, implicit closing edge.
            compact = []
            for x,y in ring[:-1]:
                point = [round(x*10000),round(y*10000)]
                if not compact or compact[-1] != point:
                    compact.append(point)
            if len(compact) >= 3:
                entry.append(compact)
    Path('public/atlas.json').write_text(json.dumps(atlas,separators=(',',':'))+'\n')

if __name__ == '__main__':
    build(sys.argv[1])
