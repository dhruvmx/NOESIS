"""Verify three pinned public source files and rebuild the Bay Area subset.
Run from the repository root with the folder containing gev8.json, official8.zip
and noaa8.txt. Download locations are in docs/STAGE-8-REVIEW.md.
"""
from hashlib import sha256
from pathlib import Path
from struct import unpack_from
from zipfile import ZipFile
import json
import math
import sys

source = Path(sys.argv[1])
def read(name, digest):
    raw = (source/name).read_bytes()
    if sha256(raw).hexdigest() != digest:
        raise ValueError("Changed input " + name)
    return raw

pack = json.loads(read('gev8.json', 'b6d5d1dc631cfe0dcdf784b518a2fd59ef34fc8022d06d7cf318619419b62c8a'))
read('official8.zip', pack['meta']['sha256'])
with ZipFile(source/'official8.zip') as z:
    db = z.read('cb_2025_us_county_5m.dbf')
count, start, size = unpack_from('<IHH', db, 4)
fields = {}
offset = 1
for pos in range(32,start-1,32):
    name = db[pos:pos+11].split(b'\0')[0].decode()
    width = db[pos+16]
    fields[name] = slice(offset,offset+width)
    offset += width
official = {}
for i in range(count):
    record = db[start+i*size:start+(i+1)*size]
    official[record[fields['GEOID']].decode().strip()] = record[fields['NAME']].strip()
raw = read('noaa8.txt','1d729201336f9f57a061460497392fb5c33fe77a18f0e81e24fce3f6290cb31a')
counties = '06001 06013 06041 06055 06075 06081 06085 06095 06097'.split()
# NOAA climate state code 04 = California, Census state FIPS 06.
records = {s[:11].decode():s for s in raw.splitlines() if s.startswith(b'04') and s[5:7]==b'27'}
def project(coords):
    x = y = 0
    points = []
    for dx,dy in zip(coords[::2],coords[1::2],strict=True):
        x += dx
        y += dy
        points.append((round((x/10000+122.2)*290+385,1),round((39-y/10000)*368,1)))
    return points

def centroid(points):
    a = cx = cy = 0
    for (x,y),(u,v) in zip(points,points[1:]+points[:1]):
        cross = x*v-u*y
        a += cross
        cx += cross*(x+u)
        cy += cross*(y+v)
    return round(cx/(3*a)), round(cy/(3*a))

def path(ring):
    return 'M'+' '.join('%g,%g'%(x,y) for x,y in project(ring))+'Z'

data, shapes = [], []
for f in pack['features']:
    code = f['geoid']
    if f['st']!='CA':
        continue
    pts = project(f['polygons'][0][0])
    xs,ys = zip(*pts)
    if min(xs)>820 or min(ys)>860 or max(xs)<-20 or max(ys)<-40:
        continue
    if f.get('d',pack['meta']['decimals']) != 4:
        raise ValueError(code)
    shapes.append([code, ''.join(path(r) for poly in f['polygons'] for r in poly)])
    if code not in counties:
        continue
    if official[code] != f['name'].encode():
        raise ValueError(code)
    x,y = centroid(pts)
    print(code, f['name'], (x,y), 'bounds',min(xs),max(xs),min(ys),max(ys))
    values = []
    for year in range(2021,2026):
        row = records['04'+code[2:]+'27'+str(year)]
        for pos in range(11,95,7):
            temp = float(row[pos:pos+7])
            if temp==-99.99:
                values.append(None)
            elif -50<=temp<=140 and math.isfinite(temp):
                values.append(round(10*temp))
            else:
                raise ValueError(row)
    data.append(dict(code=code,name=f['name'],latitude=round(39-y/368,2),x=x,y=y,tenths=values))
if sorted(i['code'] for i in data)!=counties:
    raise ValueError("Incomplete geography")
Path("data").mkdir(exist_ok=True)
Path('data/bay.json').write_bytes((json.dumps(data,indent=2)+'\n').encode())
geo = (json.dumps(dict(version='cb_2025_us_county_5m',shapes=shapes),separators=(',',':'))+'\n').encode()
Path('public/bay.json').write_bytes(geo)
print("Map SHA-256",sha256(geo).hexdigest())
