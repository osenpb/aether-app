"""Writes the logo SVGs from one description of the figure."""
import pathlib

here = pathlib.Path(__file__).parent
T, UR, LR, B, LL, UL = (392.5,190), (516,261.5), (516,405), (393,476), (269.5,405), (269.5,261.5)
IT, IL, IR, C = (392.5,273), (340,364), (445,364), (392.5,333)
EDGES = [(T,UR),(UR,LR),(LR,B),(B,LL),(LL,UL),(UL,T),(T,LL),(T,LR),(T,IT),(UL,UR),(LL,LR),
         (UL,LR),(LL,UR),(UL,B),(UR,B),(C,B),(IT,IL),(IT,IR),(IL,LL),(IR,LR)]
# Darkest tones are lifted from the original so they stay visible on dark backgrounds.
NODES = [(T,"#5b7ea8"),(UR,"#8f6bff"),(LR,"#7452e0"),(B,"#424a9e"),(LL,"#3b4488"),(UL,"#3b4488")]
INNER = [(IT,"#5b7ea8"),(IL,"#5b7ea8"),(IR,"#9b6dff")]
RING = [(340,242),(446,242),(498,333),(446,424),(340,424),(287,333)]
HOLE = [IT,(445,303),IR,(392.5,394),IL,(340,303)]

def path(points):
    return "M" + "L".join(f"{x} {y}" for x, y in points) + "Z"

def figure(line, node, edges=EDGES, inner=INNER):
    out = [f'<path d="{path(RING)}{path(HOLE)}" fill="url(#g)" fill-rule="evenodd" opacity=".55"/>']
    d = "".join(f"M{a[0]} {a[1]}L{b[0]} {b[1]}" for a, b in edges)
    out.append(f'<path d="{d}" stroke="url(#g)" stroke-width="{line}" stroke-linecap="round" fill="none"/>')
    out += [f'<circle cx="{x}" cy="{y}" r="{node}" fill="{c}"/>' for (x, y), c in NODES]
    out += [f'<circle cx="{x}" cy="{y}" r="{node*.85:.1f}" fill="{c}"/>' for (x, y), c in inner]
    return "".join(out)

GRADIENT = ('<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="270" y1="420" x2="516" y2="250">'
            '<stop offset="0" stop-color="#3f468f"/><stop offset=".5" stop-color="#52709c"/>'
            '<stop offset="1" stop-color="#8f6bff"/></linearGradient>')
TILE = ('<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4b60"/>'
        '<stop offset=".45" stop-color="#22222d"/><stop offset="1" stop-color="#3a3444"/></linearGradient>')

def svg(name, box, body, defs=GRADIENT):
    (here / name).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" width="1024" height="1024">'
        f"<defs>{defs}</defs>{body}</svg>\n", encoding="utf-8", newline="\n")

svg("logo.svg", "237.5 178 310 310", figure(3.4, 8))
tile = '<rect x="207.5" y="148" width="370" height="370" rx="82" fill="url(#b)"/>'
svg("icon.svg", "207.5 148 370 370", tile + figure(4.5, 10), GRADIENT + TILE)
# Below 48 px: only the silhouette and three spokes, drawn heavy.
few = [(T,UR),(UR,LR),(LR,B),(B,LL),(LL,UL),(UL,T),(C,T),(C,LR),(C,LL)]
svg("icon-small.svg", "230 170.5 325 325",
    '<rect x="230" y="170.5" width="325" height="325" rx="68" fill="url(#b)"/>' + figure(15, 22, few, []),
    GRADIENT + TILE)
