"""CribSheets brand mark generator (moon + sheet). Writes SVG strings; render PNGs with rsvg-convert.

mark(bg, shape, scale, simple, ident)
  bg     background colour or None (transparent)
  shape  'square' | 'circle' | 'rounded' (ignored when bg is None)
  scale  mark size relative to the 2048 master (1 = as designed)
  simple drop grid lines, dotted arc and small sparkle (for <= 64 px and UI logos)
  ident  id prefix, so several inline copies can share a page
"""
import math

NAVY = "#111827"
OX, OY, OR = 968, 972, 583          # moon outer circle
IX, IY, IR = 1202, 801, 458          # bite circle
MCX, MCY = 968, 972                  # mark centre (scaled around this)


def _circ(p1, p2, p3):
    ax, ay = p1; bx, by = p2; cx, cy = p3
    d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    ux = ((ax*ax+ay*ay)*(by-cy)+(bx*bx+by*by)*(cy-ay)+(cx*cx+cy*cy)*(ay-by)) / d
    uy = ((ax*ax+ay*ay)*(cx-bx)+(bx*bx+by*by)*(ax-cx)+(cx*cx+cy*cy)*(bx-ax)) / d
    return ux, uy, math.hypot(ax - ux, ay - uy)


def _spark(x, y, s, c):
    k = s * 0.14
    return (f'<path d="M{x},{y-s} Q{x+k},{y-k} {x+s},{y} Q{x+k},{y+k} {x},{y+s} '
            f'Q{x-k},{y+k} {x-s},{y} Q{x-k},{y-k} {x},{y-s}Z" fill="{c}"/>')


def mark(bg=NAVY, shape="square", scale=1.0, simple=False, ident="cs"):
    p = ident
    flap = ("M940,722 C992,728 1009,776 1011,846 L1013,950 C1015,1014 1046,1040 1110,1042 "
            "L1228,1045 C1276,1047 1300,1072 1304,1116 C1296,1080 1286,1058 1290,1022 L986,728 Z")
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048">']
    o.append(f'''<defs>
<clipPath id="{p}b"><circle cx="{IX}" cy="{IY}" r="{IR+6}"/></clipPath>
<clipPath id="{p}s"><path d="M700,738 C790,712 870,704 945,722 L1282,722 L1290,1040 C1314,1115 1286,1185 1306,1262 L700,1262Z"/></clipPath>
<linearGradient id="{p}c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".7" stop-color="#fff3d6"/><stop offset="1" stop-color="#f3dfaa"/></linearGradient>
<linearGradient id="{p}k" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe9f5"/><stop offset="1" stop-color="#bfd1e6"/></linearGradient>
<linearGradient id="{p}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f6fd"/><stop offset="1" stop-color="#d9e5f3"/></linearGradient>
<radialGradient id="{p}g" cx=".35" cy=".6" r=".75"><stop offset="0" stop-color="#ffcf3f"/><stop offset="1" stop-color="#f5ac17"/></radialGradient>
<mask id="{p}m"><rect width="2048" height="2048" fill="#fff"/><circle cx="{IX}" cy="{IY}" r="{IR}" fill="#000"/></mask>
<filter id="{p}f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter>
</defs>''')
    if bg:
        if shape == "circle":
            o.append(f'<circle cx="1024" cy="1024" r="1024" fill="{bg}"/>')
        elif shape == "rounded":
            o.append(f'<rect width="2048" height="2048" rx="460" fill="{bg}"/>')
        else:
            o.append(f'<rect width="2048" height="2048" fill="{bg}"/>')
    tx = 1024 - MCX * scale
    ty = 1024 - MCY * scale
    o.append(f'<g transform="translate({tx:.1f},{ty:.1f}) scale({scale:.4f})">')
    gs = [f'<rect x="700" y="700" width="620" height="580" fill="url(#{p}p)"/>']
    if not simple:
        for x in range(855, 1320, 112):
            gs.append(f'<line x1="{x}" y1="700" x2="{x}" y2="1280" stroke="#a7bcd6" stroke-width="7"/>')
        for y in range(812, 1280, 112):
            gs.append(f'<line x1="700" y1="{y}" x2="1320" y2="{y}" stroke="#a7bcd6" stroke-width="7"/>')
    gs.append(f'<circle cx="{IX}" cy="{IY}" r="{IR-6}" fill="none" stroke="#aabfda" stroke-width="{64 if not simple else 80}"/>')
    if not simple:
        gs.append(f'<circle cx="{IX}" cy="{IY}" r="{IR-40}" fill="none" stroke="#c9d8ea" stroke-width="10"/>')
    gs.append(f'<rect x="990" y="748" width="288" height="360" rx="46" fill="url(#{p}k)" stroke="#f3e2a6" stroke-width="16"/>')
    if not simple:
        gs.append(f'<path d="{flap}" fill="#5b7396" opacity=".38" transform="translate(-22,20)" filter="url(#{p}f)"/>')
    gs.append('<path d="M1012,742 L1290,1006" stroke="#9fb5d0" stroke-width="30" stroke-linecap="round" opacity=".85"/>')
    gs.append(f'<path d="{flap}" fill="url(#{p}c)"/>')
    if not simple:
        gs.append('<path d="M1013,955 C1015,1014 1046,1040 1110,1042 L1228,1045 C1276,1047 1300,1072 1304,1116" '
                  'stroke="#fff" stroke-width="8" fill="none" opacity=".8"/>')
    o.append(f'<g clip-path="url(#{p}b)"><g clip-path="url(#{p}s)">' + ''.join(gs) + '</g></g>')
    o.append(f'<circle cx="{OX}" cy="{OY}" r="{OR}" fill="url(#{p}g)" mask="url(#{p}m)"/>')
    if not simple:
        DX, DY, DR = _circ((915, 520), (1425, 900), (1375, 1150))
        a0 = math.atan2(520 - DY, 915 - DX); a1 = math.atan2(1150 - DY, 1375 - DX)
        pat = [(0, 'r', 22), (.05, 'r', 62), (.10, 'd', 13), (.16, 't', 62), (.22, 'd', 14), (.27, 'r', 66), (.32, 'd', 8),
               (.37, 'd', 11), (.42, 'd', 15), (.47, 'd', 9), (.52, 't', 70), (.57, 'd', 8), (.62, 'r', 40), (.67, 't', 30),
               (.72, 'd', 9), (.77, 'r', 60), (.82, 'd', 11), (.87, 'd', 9), (.92, 'd', 14), (1.0, 'd', 10)]
        for t, k, s in pat:
            a = a0 + (a1 - a0) * t
            x = DX + DR * math.cos(a); y = DY + DR * math.sin(a)
            if k == 'd':
                o.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{s}" fill="#fbd77c"/>')
            else:
                ang = math.degrees(a) + (90 if k == 't' else 0)
                o.append(f'<line x1="{-s/2}" y1="0" x2="{s/2}" y2="0" stroke="#fbd77c" stroke-width="18" '
                         f'stroke-linecap="round" transform="translate({x:.0f},{y:.0f}) rotate({ang:.0f})"/>')
        o.append(_spark(1497, 1055, 22, "#fff3d6"))
    o.append(_spark(1130, 452, 32 if not simple else 70, "#ffcf3f"))
    o.append('</g></svg>')
    return '\n'.join(o)
