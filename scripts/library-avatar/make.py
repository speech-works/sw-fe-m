#!/usr/bin/env python3
"""Make the moving teacher for Home from one Library video. macOS only (uses Apple's own person cut-out, offline).

    python3 scripts/library-avatar/make.py TECHNIQUE_ID video.mp4 [--from 9.2] [--to 180]

It finds the face, picks two calm seconds (no name tag, no hands, no scene change, open eyes), cuts the
teacher out and saves app/assets/library/avatars/TECHNIQUE_ID.webp: 50 frames, 10 by 5, 25 a second.
It stops with an error when no moment is good enough. Needs ffmpeg, opencv-python, numpy and pillow.
"""
import argparse, json, os, subprocess, sys, tempfile
import cv2, numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
N, JOIN, FPS = 50, 7, 25          # frames in the loop, frames that glide the end into the start
UW, UH = 84, 96                   # drawing units: a tile of 76 by 76 at (4, 18), the head leans out above it
FW, FH, COLS, K = 228, 261, 10, 6
FACE = 31                         # a face is this wide, in units
FACE_VISION = 1.04                # Apple's face box is a little wider than the face we size by


def tools():
    out = os.path.join(tempfile.gettempdir(), "library-avatar"); os.makedirs(out, exist_ok=True)
    for t in ("look", "cut"):
        b, s = os.path.join(out, t), os.path.join(HERE, t + ".swift")
        if not os.path.exists(b) or os.path.getmtime(b) < os.path.getmtime(s):
            subprocess.run(["swiftc", "-O", s, "-o", b + f".{os.getpid()}"], check=True, stderr=subprocess.DEVNULL); os.replace(b + f".{os.getpid()}", b)
    return out


def look(bin_, video, every, first=0, count=10**8):
    r = subprocess.run([bin_ + "/look", video, str(every), str(first), str(count)], capture_output=True, text=True, check=True)
    return [json.loads(l) for l in r.stdout.splitlines()]


def frames(video, first, count):
    v = cv2.VideoCapture(video); v.set(cv2.CAP_PROP_POS_FRAMES, first); out = []
    for _ in range(count):
        ok, i = v.read()
        if not ok: break
        out.append(cv2.cvtColor(i, cv2.COLOR_BGR2GRAY))
    return out


def frame_box(faces, zoom, width):
    """The part of the picture that the tile shows, from the middle face of the window."""
    x, y, w, h = np.median(np.array(faces), axis=0); u = w / FACE_VISION / FACE / zoom
    cx = min(max(x + w / 2, 38 * u + 2), width - 38 * u - 2); top = y - h * 0.42
    return cx, top, u


def dirty(s, cx, top, u, below=0):
    """Name tags, logos and hands inside the tile, or a little below it: fingertips come before the hand is seen."""
    x0, x1, y1 = cx - 38 * u, cx + 38 * u, top + 92 * u; bad = 0
    for x, y, w, h in s["text"]:
        if x < x1 and x + w > x0 and y < y1 and y + h > top + 30 * u: bad += 4
    for x, y in s["hands"]:
        if x0 - below * u < x < x1 + below * u and top < y < y1 + below * u: bad += 1
    return bad


def choose(bin_, video):
    every = 6; L = look(bin_, video, every); need = N // every + 2; found = []
    for i in range(2, len(L) - need):
        w = L[i : i + need]
        if any(not s["face"] for s in w): continue
        F = np.array([s["face"] for s in w]); mid = F[:, 0] + F[:, 2] / 2
        if np.ptp(mid) > np.median(F[:, 2]) * 0.4 or F[:, 2].max() > F[:, 2].min() * 1.25: continue
        for zoom in (1, 1.12, 1.25):
            box = frame_box(F, zoom, w[0]["w"]); bad = sum(dirty(s, *box) for s in w)
            blink = np.mean([s["eyes"] < 0.18 for s in w])
            found.append((bad * 3 + (zoom - 1) * 30 + blink * 12 + np.ptp(mid) / box[2], w[0]["n"], zoom, bad, F))
    found.sort(key=lambda f: f[0]); best = []; tried = 0; seen = []
    for score, n, zoom, bad, F in found:
        if any(abs(n - m) < 13 for m in seen): continue
        seen.append(n); tried += 1
        if tried > 20: break
        cx, top, u = frame_box(F, zoom, L[0]["w"]); G = frames(video, n - JOIN, N + JOIN + 12)
        if len(G) < N + JOIN + 12: continue
        crop = [cv2.GaussianBlur(cv2.resize(g[max(0, int(top)) : int(top + 92 * u), max(0, int(cx - 38 * u)) : int(cx + 38 * u)], (76, 92)), (3, 3), 0).astype(np.int16) for g in G]
        for s in range(JOIN, JOIN + 12, 2):
            step = [np.abs(crop[j + 1] - crop[j]).mean() for j in range(s - 1, s + N - 1)]
            if max(step) > 16: continue   # a scene change
            seam = np.abs(crop[s] - crop[s + N]).mean() if s + N < len(crop) else 99
            best.append((score + seam * 1.2 + max(step), n - JOIN + s, zoom, bad, F))
    if not best: raise SystemExit("No calm moment found. Try another part with --from and --to.")
    best.sort(key=lambda q: q[0]); top = []
    for b in best:
        if b[3] <= 3 and all(abs(b[1] - t[1]) >= 13 for t in top): top.append(b)
        if len(top) == 8: break
    if not top: raise SystemExit(f"Every moment has hands or a name tag in the picture (best: frame {best[0][1]}). Try --from and --to.")
    return top


def edge(m):
    """Only the person, without the soft half-seen room around the hair."""
    return np.clip((m - 0.45) / 0.45, 0, 1)


def jitter(work, F, zoom):
    """How much the cut-out edge jumps at worst, inside the tile."""
    a = [cv2.imread(f"{work}/m{i:03d}.png", 0).astype(np.float32) / 255 for i in range(N + JOIN)]
    cx, top, u = frame_box(F, zoom, a[0].shape[1]); box = np.s_[max(0, int(top)) : int(top + 92 * u), max(0, int(cx - 38 * u)) : int(cx + 38 * u)]
    a = [cv2.resize(edge(m[box]), (76, 92), interpolation=cv2.INTER_AREA) for m in a]
    return max(np.abs(a[i + 1] - a[i]).mean() for i in range(len(a) - 1)) * 255


def warp(i, f):
    h, w = f.shape[:2]; g = np.mgrid[0:h, 0:w].astype(np.float32)
    return cv2.remap(i, g[1] + f[..., 0], g[0] + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def shape():
    q = 2 * K; m = Image.new("L", (UW * q, UH * q), 0); d = ImageDraw.Draw(m)
    d.rectangle((4 * q, 0, 80 * q - 1, 56 * q), fill=255); d.rounded_rectangle((4 * q, 18 * q, 80 * q - 1, 94 * q - 1), 24 * q, fill=255)
    return np.asarray(m.resize((UW * K, UH * K), Image.LANCZOS)).astype(np.float32) / 255


def bake(bin_, video, start, zoom, F, out, work):
    total = N + JOIN
    a = [cv2.imread(f"{work}/m{i:03d}.png", 0).astype(np.float32) / 255 for i in range(total)]
    cx, _, u = frame_box(F, zoom, a[0].shape[1]); top = min(np.where((m > 0.5).sum(1) > 6)[0][0] for m in a)
    T = np.float32([[K / u, 0, 42 * K - cx * K / u], [0, K / u, 2 * K - top * K / u]]); size = (UW * K, UH * K); fr = []
    for i in range(total):   # a steady edge: each frame also listens to its neighbours
        m = edge((a[max(0, i - 1)] + 2 * a[i] + a[min(total - 1, i + 1)]) / 4)
        fr.append((cv2.warpAffine(cv2.imread(f"{work}/{i:03d}.png"), T, size, flags=cv2.INTER_AREA).astype(np.float32), cv2.warpAffine(m, T, size, flags=cv2.INTER_AREA)))
    loop = fr[JOIN:]; flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    for i in range(JOIN):    # the end glides into the start
        r = (i + 1) / (JOIN + 1); A, B = fr[N + i], fr[i]; ga, gb = (cv2.cvtColor(x[0].astype(np.uint8), cv2.COLOR_BGR2GRAY) for x in (A, B))
        ab, ba = flow.calc(ga, gb, None), flow.calc(gb, ga, None)
        loop[N - JOIN + i] = tuple(warp(A[j], -ab * r) * (1 - r) + warp(B[j], -ba * (1 - r)) * r for j in (0, 1))
    # It rests on the first frame, so that one needs wide open eyes and a quiet mouth.
    L = look(bin_, video, 1, start, N - JOIN); rest = max(range(len(L)), key=lambda i: L[i]["eyes"] * 6 - L[i]["mouth"])
    loop = loop[rest:] + loop[:rest]; M = shape(); sheet = np.zeros((FH * (N // COLS), FW * COLS, 4), np.uint8)
    for i, (c, m) in enumerate(loop):
        p = np.dstack([c, m * M * 255]).clip(0, 255); p[..., :3] *= p[..., 3:] / 255; p = cv2.resize(p, (FW, FH), interpolation=cv2.INTER_AREA)
        p[..., :3] = p[..., :3] * 255 / np.maximum(p[..., 3:], 1); y, x = i // COLS * FH, i % COLS * FW; sheet[y : y + FH, x : x + FW] = p.clip(0, 255)
    os.makedirs(os.path.dirname(out), exist_ok=True); Image.fromarray(cv2.cvtColor(sheet, cv2.COLOR_BGRA2RGBA)).save(out, quality=74, method=5)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("technique"); p.add_argument("video"); p.add_argument("--from", dest="a", type=float, default=0.3); p.add_argument("--to", dest="b", type=float); p.add_argument("--out")
    o = p.parse_args(); bin_ = tools(); out = o.out or os.path.join(HERE, "../../app/assets/library/avatars", o.technique + ".webp")
    with tempfile.TemporaryDirectory() as work:
        v = work + "/v.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(o.a), *(["-t", str(o.b - o.a)] if o.b else []), "-i", o.video, "-map", "0:v:0", "-vf", f"fps={FPS},scale=720:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", v], check=True)
        tried = []
        for i, (score, start, zoom, _, F) in enumerate(choose(bin_, v)):
            d = f"{work}/{i}"; os.makedirs(d); subprocess.run([bin_ + "/cut", v, str(start - JOIN), str(N + JOIN), d], check=True)
            shake = jitter(d, F, zoom); L = look(bin_, v, 2, start - 2, N + 4); hands = np.mean([min(6, dirty(s, *frame_box(F, zoom, s["w"]), below=14)) for s in L])
            tried.append((score + shake * 6 + hands * 12, i, start, zoom, F, d, shake))
        score, _, start, zoom, F, d, shake = min(tried); bake(bin_, v, start, zoom, F, out, d)
    print(f"{o.technique}: second {o.a + start / FPS:.1f}, zoom {zoom}, score {score:.0f}, edge {shake:.1f}, {os.path.getsize(out) // 1024} KB")


if __name__ == "__main__":
    main()
