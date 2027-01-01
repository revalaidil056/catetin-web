import os
import re
from PIL import Image, ImageDraw, ImageFont

OUT = "D:/catetin-web/public"

PATH1 = "M23.5 8.5 C21.2 6.6 18.2 5.5 15 5.5 C9.2 5.5 4.5 10.2 4.5 16 C4.5 21.8 9.2 26.5 15 26.5 C18.2 26.5 21.2 25.4 23.5 23.5"
PATH2 = "M20.2 12.1 C18.9 10.8 17.1 10 15.1 10 C11.8 10 9.1 12.7 9.1 16 C9.1 19.3 11.8 22 15.1 22 C17.1 22 18.9 21.2 20.2 19.9"

def sample_path(d, steps=24):
    # parse M and C commands, return list of (x,y)
    pts = []
    for m in re.finditer(r'([MmCcLlHhVvZz])\s*([^MmCcLlHhVvZz]*)', d):
        cmd = m.group(1)
        nums = [float(x) for x in re.findall(r'[-+]?[0-9]*\.?[0-9]+(?:[eE][-+]?[0-9]+)?', m.group(2))]
        if cmd == 'M':
            pts.append((nums[0], nums[1]))
        elif cmd == 'C':
            # last point is current start
            p0 = pts[-1]
            p1 = (nums[0], nums[1])
            p2 = (nums[2], nums[3])
            p3 = (nums[4], nums[5])
            for i in range(1, steps + 1):
                t = i / steps
                x = (1-t)**3*p0[0] + 3*(1-t)**2*t*p1[0] + 3*(1-t)*t**2*p2[0] + t**3*p3[0]
                y = (1-t)**3*p0[1] + 3*(1-t)**2*t*p1[1] + 3*(1-t)*t**2*p2[1] + t**3*p3[1]
                pts.append((x, y))
    return pts

def transform(pt, scale, pad):
    return (pad + pt[0] * scale, pad + pt[1] * scale)

def draw_icon(draw, size, padding=0.125, origin=(0, 0)):
    pad = int(size * padding)
    inner = size - pad * 2
    scale = inner / 32.0
    ox, oy = origin
    # transform wrapper
    def T(pt):
        return (ox + pad + pt[0]*scale, oy + pad + pt[1]*scale)
    # path1
    pts1 = [T(p) for p in sample_path(PATH1)]
    w1 = max(1, int(round(3.4 * scale)))
    for i in range(len(pts1)-1):
        draw.line([pts1[i], pts1[i+1]], fill="#1D4ED8", width=w1)
    r1 = max(1, w1//2)
    for p in pts1:
        draw.ellipse((p[0]-r1, p[1]-r1, p[0]+r1, p[1]+r1), fill="#1D4ED8")
    # path2
    pts2 = [T(p) for p in sample_path(PATH2)]
    w2 = max(1, int(round(3.1 * scale)))
    for i in range(len(pts2)-1):
        draw.line([pts2[i], pts2[i+1]], fill="#2563EB", width=w2)
    r2 = max(1, w2//2)
    for p in pts2:
        draw.ellipse((p[0]-r2, p[1]-r2, p[0]+r2, p[1]+r2), fill="#2563EB")
    # center rect
    rx0, ry0, rw, rh = 13.8, 13.6, 4.8, 4.8
    x0 = ox + pad + rx0*scale
    y0 = oy + pad + ry0*scale
    x1 = x0 + rw*scale
    y1 = y0 + rh*scale
    rr = 2.4*scale
    draw.rounded_rectangle((x0, y0, x1, y1), radius=rr, fill="#2563EB")

def make_icon_image(size, padding=0.125, rounded=True, solid_bg=False):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    if solid_bg:
        draw.rectangle((0, 0, size, size), fill="#FFFFFF")
    elif rounded:
        r = int(size * 0.22)
        draw.rounded_rectangle((0, 0, size, size), radius=r, fill="#FFFFFF")
    else:
        draw.rectangle((0, 0, size, size), fill="#FFFFFF")
    draw_icon(draw, size, padding=padding, origin=(0, 0))
    return img

# favicon PNGs (rounded white bg, transparent corners)
for size in (48, 192):
    make_icon_image(size, padding=0.125, rounded=True, solid_bg=False).save(os.path.join(OUT, f"favicon-{size}.png"))

# apple-touch-icon: solid square white bg, no transparent corners
make_icon_image(180, padding=0.125, rounded=False, solid_bg=True).save(os.path.join(OUT, "apple-touch-icon.png"))

# favicon.ico
i16 = make_icon_image(16, padding=0.125, rounded=True, solid_bg=False)
i32 = make_icon_image(32, padding=0.125, rounded=True, solid_bg=False)
i48 = make_icon_image(48, padding=0.125, rounded=True, solid_bg=False)
i48.save(os.path.join(OUT, "favicon.ico"), format="ICO", sizes=[(16,16),(32,32),(48,48)], append_images=[i16, i32])

# OG image
W, H = 1200, 630
og = Image.new("RGB", (W, H), "#F8FAFC")
draw = ImageDraw.Draw(og)

icon_size = 180
icon = make_icon_image(icon_size, padding=0.1, rounded=True, solid_bg=True)
og.paste(icon, (80, (H - icon_size)//2), icon)

try:
    font_title = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 64)
    font_sub = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 34)
    font_small = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 26)
except Exception:
    font_title = ImageFont.load_default()
    font_sub = ImageFont.load_default()
    font_small = ImageFont.load_default()

draw.text((300, 200), "Catetin", font=font_title, fill="#1E293B")
draw.text((300, 275), "Transkripsi Audio & Notulensi Rapat Otomatis", font=font_sub, fill="#2563EB")
features = [
    "Transkripsi audio dan video ke teks",
    "Pemisahan pembicara dan cek bagian samar",
    "Terjemahan per segmen dan ringkasan rapat",
    "Ekspor PDF, DOCX, TXT, penyimpanan lokal",
]
y = 345
for f in features:
    draw.text((300, y), "- " + f, font=font_small, fill="#475569")
    y += 36

og.save(os.path.join(OUT, "og-image.png"))
print("done")
