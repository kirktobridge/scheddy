#!/usr/bin/env python3
"""Draws the development loop as loop-light.svg and loop-dark.svg.

Run:  python3 loop_diagram.py      (no packages needed)

When a part moves along, change its word in STATUS and run this again.
"""
from html import escape
from pathlib import Path

# ---- 1. Status: the part you'll edit most ---------------------------------
# working = seen for real | built = not seen for real yet | planned | you
STATUS = {
    # intake
    "ideas":    "you",
    "pipeline": "planned",
    "check":    "working",
    "backlog":  "working",
    # trigger
    "nas":      "working",
    "gh":       "working",
    # the loop
    "pick":     "working",
    "usage":    "working",
    "wait":     "built",
    "build":    "working",
    "save":     "working",
    "review":   "working",
    "merge":    "working",
    "next":     "working",
    "stuck":    "built",
    # feedback
    "site":     "working",
    "ask":      "working",
    "playtest": "working",
    "checkin":  "planned",
    "comments": "you",
}

# ---- 2. Boxes: x, y, width, height, title, smaller text (\n = new line) ----
NODES = {
    "ideas":    (44, 132, 170, 80, "Your ideas", ""),
    "pipeline": (264, 132, 220, 80, "Idea-to-backlog\npipeline", ""),
    "check":    (534, 132, 220, 80, "Idea check", "real example, risk,\nyour OK"),
    "backlog":  (944, 132, 188, 80, "Backlog", "in build order"),

    "nas":      (40, 324, 138, 60, "NAS timer", "every 2 hours"),
    "gh":       (40, 400, 138, 60, "GitHub timer", "backup"),
    "stuck":    (24, 536, 170, 88, "Stuck", "it stops and\nassigns it to you"),

    "pick":     (294, 324, 120, 286, "What\nneeds\ndoing?", ""),
    "usage":    (464, 324, 120, 84, "Usage\nunder 70%?", ""),
    "build":    (634, 324, 160, 84, "Claude does\none step", "fix, finish, sort\nfeedback or build"),
    "review":   (844, 324, 148, 84, "Tests and review", "screenshots, separate\nClaude review"),
    "merge":    (1042, 324, 90, 84, "Merge", ""),
    "wait":     (464, 450, 120, 60, "Wait for\nthe timer", ""),
    "save":     (634, 450, 160, 60, "Save unfinished\nwork", ""),
    "next":     (464, 550, 150, 60, "Start next run", "right away"),

    "playtest": (294, 734, 180, 66, "'Playtest time' issue", "when nothing is left"),
    "checkin":  (294, 814, 180, 66, "Daily check-in", "books calendar time"),
    "comments": (534, 734, 170, 146, "You comment\nand close\nthe issue", ""),
    "ask":      (774, 767, 150, 80, "'Try it' issue", "for 'ask me' items"),
    "site":     (1002, 767, 130, 80, "Live site", ""),
}

# ---- 3. Groups: x, y, width, height, title, smaller text, title x ----------
GROUPS = [
    (24, 92, 1128, 140, "Intake", "you decide what's worth building", 44),
    (24, 280, 170, 200, "Trigger", "", 40),
    (274, 280, 878, 354, "The loop", "runs by itself", 464),
    (274, 690, 878, 214, "Feedback", "you try it", 534),
]

# ---- 4. Arrows: corner points, then optional label, label x, label y -------
EDGES = [
    ([(214, 172), (264, 172)],),
    ([(484, 172), (534, 172)],),
    ([(754, 172), (944, 172)], "OK: 'just ship' or 'ask me'", 846, 156),
    ([(1038, 212), (1038, 256), (354, 256), (354, 324)],),

    ([(178, 354), (294, 354)],),
    ([(178, 430), (294, 430)],),
    ([(294, 580), (194, 580)], "too many\ntries", 234, 552),

    ([(414, 366), (464, 366)], "work", 437, 352),
    ([(584, 366), (634, 366)], "yes", 607, 352),
    ([(794, 366), (844, 366)], "done", 817, 352),
    ([(992, 366), (1042, 366)], "passed", 1016, 352),
    ([(524, 408), (524, 450)], "no", 542, 428),
    ([(714, 408), (714, 450)], "cut off", 742, 428),
    ([(1070, 408), (1070, 580), (614, 580)],),
    ([(918, 408), (918, 580)], "problems", 952, 494, "join"),
    ([(714, 510), (714, 580)], "", 0, 0, "join"),
    ([(464, 580), (414, 580)],),

    ([(354, 610), (354, 734)], "nothing left", 398, 662),
    ([(1110, 408), (1110, 767)],),
    ([(1002, 807), (924, 807)],),
    ([(774, 807), (704, 807)],),
    ([(474, 767), (534, 767)],),
    ([(474, 847), (534, 847)], "", 0, 0, "dashed"),
    ([(619, 880), (619, 926), (1176, 926), (1176, 74), (644, 74), (644, 132)],
     "sorted into items", 898, 926),
]

TITLE = "The development loop"
WIDTH, HEIGHT = 1200, 950

# ---- 5. Colors: fill, border, icon -----------------------------------------
THEMES = {
    "light": dict(
        bg="#ffffff", group="#f6f8fa", group_line="#d8dee4", ink="#1f2328",
        soft="#59636e", line="#7d8894", on_icon="#ffffff",
        working=("#dcfce7", "#22a35a", "#16803f"),
        built=("#fef3c7", "#d99a1c", "#a16207"),
        planned=("#ffffff", "#8c96a1", "#6b7280"),
        you=("#e0e7ff", "#6675e8", "#4351c9")),
    "dark": dict(
        bg="#0d1117", group="#151b23", group_line="#2f3742", ink="#f0f6fc",
        soft="#a3adb8", line="#7d8894", on_icon="#0d1117",
        working=("#12351f", "#2ea35a", "#4ade80"),
        built=("#3a2c0b", "#c08a1e", "#fbbf24"),
        planned=("#151b23", "#6f7a86", "#9aa4af"),
        you=("#232a56", "#7482f0", "#a5b0ff")),
}
KEY = [("working", "Working, seen for real"), ("built", "Built, not seen for real yet"),
       ("planned", "Planned"), ("you", "You")]


def text(x, y, s, size, color, weight=400, anchor="middle"):
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" '
            f'fill="{color}" text-anchor="{anchor}">{escape(s)}</text>')


def icon(cx, cy, status, t):
    """A small mark per status, so color isn't the only signal."""
    c, on = t[status][2], t["on_icon"]
    if status == "working":
        return (f'<circle cx="{cx}" cy="{cy}" r="7" fill="{c}"/><path d="M{cx-3} {cy}l2.2 2.3 4-4.6" '
                f'fill="none" stroke="{on}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>')
    if status == "built":
        return (f'<circle cx="{cx}" cy="{cy}" r="6" fill="none" stroke="{c}" stroke-width="1.8"/>'
                f'<path d="M{cx} {cy-6}a6 6 0 0 1 0 12z" fill="{c}"/>')
    if status == "planned":
        return (f'<circle cx="{cx}" cy="{cy}" r="6" fill="none" stroke="{c}" '
                f'stroke-width="1.8" stroke-dasharray="2.6 2.1"/>')
    return (f'<circle cx="{cx}" cy="{cy-3}" r="3.2" fill="{c}"/>'
            f'<path d="M{cx-6} {cy+6.5}a6 6 0 0 1 12 0z" fill="{c}"/>')


def route(points, r=12):
    """Straight segments with rounded corners."""
    d = f"M{points[0][0]} {points[0][1]}"
    for (ax, ay), (bx, by), (cx, cy) in zip(points, points[1:], points[2:]):
        def toward(px, py):
            n = abs(px - bx) + abs(py - by)
            k = min(r, n / 2) / n
            return f"{bx + (px - bx) * k:g} {by + (py - by) * k:g}"
        d += f"L{toward(ax, ay)}Q{bx} {by} {toward(cx, cy)}"
    return d + f"L{points[-1][0]} {points[-1][1]}"


def draw(t):
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" role="img" '
           f'aria-label="{TITLE}: ideas go through a check into a backlog, an automatic loop builds '
           f'and merges them, and feedback becomes new items." font-family="-apple-system, '
           f'BlinkMacSystemFont, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif">',
           f'<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
           f'orient="auto"><path d="M1 1L9 5L1 9z" fill="{t["line"]}"/></marker></defs>',
           f'<rect width="{WIDTH}" height="{HEIGHT}" rx="16" fill="{t["bg"]}"/>',
           text(24, 44, TITLE, 24, t["ink"], 700, "start")]

    x = 470
    for status, label in KEY:
        n = sum(s == status for s in STATUS.values())
        out += [icon(x, 37, status, t), text(x + 14, 42, f"{label} ({n})", 13, t["soft"], 400, "start")]
        x += 44 + len(label + f" ({n})") * 6.6

    for gx, gy, w, h, title, sub, tx in GROUPS:
        out.append(f'<rect x="{gx}" y="{gy}" width="{w}" height="{h}" rx="16" fill="{t["group"]}" stroke="{t["group_line"]}"/>')
        out.append(f'<text x="{tx}" y="{gy + 28}" font-size="15" font-weight="700" fill="{t["ink"]}">{escape(title)}'
                   f'<tspan dx="8" font-size="13" font-weight="400" fill="{t["soft"]}">{escape(sub)}</tspan></text>')

    labels = []
    for points, *rest in EDGES:
        label, lx, ly, kind = (rest + ["", 0, 0, ""][len(rest):])
        end = "" if kind == "join" else ' marker-end="url(#a)"'
        dash = ' stroke-dasharray="6 5"' if kind == "dashed" else ""
        out.append(f'<path d="{route(points)}" fill="none" stroke="{t["line"]}" stroke-width="1.8"{dash}{end}/>')
        if label == "sorted into items":
            labels.append(f'<rect x="{lx - 62}" y="{ly - 11}" width="124" height="22" fill="{t["bg"]}"/>')
        for i, line in enumerate(label.split("\n") if label else []):
            labels.append(text(lx, ly + 4 + i * 15, line, 13, t["soft"], 500))
    out += labels

    for name, (nx, ny, w, h, title, sub) in NODES.items():
        status = STATUS[name]
        fill, border, _ = t[status]
        dash = ' stroke-dasharray="6 4"' if status == "planned" else ""
        out.append(f'<rect x="{nx}" y="{ny}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{border}" stroke-width="1.6"{dash}/>')
        out.append(f'<circle cx="{nx + w - 2}" cy="{ny + 2}" r="11" fill="{t["group"]}"/>')
        out.append(icon(nx + w - 2, ny + 2, status, t))
        heads, subs = title.split("\n"), sub.split("\n") if sub else []
        y = ny + h / 2 - (len(heads) * 18 + len(subs) * 16) / 2 + 14
        for line in heads:
            out.append(text(nx + w / 2, y, line, 15, t["ink"], 600))
            y += 18
        for line in subs:
            out.append(text(nx + w / 2, y, line, 13, t["soft"]))
            y += 16
    return "\n".join(out + ["</svg>"]) + "\n"


if __name__ == "__main__":
    allowed = [k for k, _ in KEY]
    bad = {n: s for n, s in STATUS.items() if s not in allowed or n not in NODES}
    missing = set(NODES) - set(STATUS)
    if bad or missing:
        raise SystemExit(f"Fix STATUS. Unknown: {bad or 'none'}. Missing: {missing or 'none'}. Use one of {allowed}.")
    here = Path(__file__).resolve().parent
    for theme, colors in THEMES.items():
        (here / f"loop-{theme}.svg").write_text(draw(colors), encoding="utf-8")
        print(f"wrote loop-{theme}.svg")