"""Sample historical Mapzen Terrarium tiles around the Atlas label points.
Run from the project root with Python 3 and Pillow. Source and attribution
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
"""
from functools import lru_cache
from io import BytesIO
from math import asinh, cos, pi, radians, tan
from pathlib import Path
from urllib.request import urlopen
from PIL import Image
import json

ZOOM, STEP, HALF = 11, 4, 16
WORLD = 256 * (2 ** ZOOM)
SOURCE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium"

@lru_cache(maxsize=60)
def tile(x,y):
    with urlopen(f"{SOURCE}/{ZOOM}/{x}/{y}.png", timeout=25) as request:
        image = Image.open(BytesIO(request.read())).convert("RGB")
    assert image.size == (256,256)
    return image

def height(x,y):
    r,g,b = tile(x//256,y//256).getpixel((x%256,y%256))
    value = round(r*256 + g + b/256 - 32768)
    if not -500 < value < 5000:
        raise ValueError("Missing or implausible Bay Area height")
    return value

def sample(c):
    lon = (c["x"]-385)/290 - 122.2
    lat = 39-c["y"]/368
    cx = int((lon+180)/360*WORLD)
    cy = int((1-asinh(tan(radians(lat)))/pi)/2*WORLD)
    ticks = range(-STEP*HALF,STEP*HALF+1,STEP)
    values = [[height(cx+x,cy+y) for x in ticks] for y in ticks]
    print(c["name"], min(map(min,values)), max(map(max,values)),flush=True)
    return dict(code=c["code"],lat=round(lat,4),lon=round(lon,4),
        spacing=round(STEP*40075016.686*cos(radians(lat))/WORLD,2), values=values)

if __name__=="__main__":
    data=[sample(c) for c in json.loads(Path("data/bay.json").read_text())]
    Path("data/terrain.json").write_text(json.dumps(data,separators=(",",":"))+"\n")
