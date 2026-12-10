import sys
from PIL import Image, ImageFilter, ImageEnhance, ImageChops, ImageDraw
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); w, h = im.size
# bloom: blur bright parts and screen them back
bright = im.point(lambda v: max(0, v - 190) * 3)
bloom = bright.filter(ImageFilter.GaussianBlur(w / 60))
im = ImageChops.screen(im, bloom.point(lambda v: int(v * 0.5)))
# warm golden grade + gentle contrast
r, g, b = im.split()
r = r.point(lambda v: min(255, int(v * 1.04 + 3))); b = b.point(lambda v: int(v * 0.96))
im = Image.merge('RGB', (r, g, b))
im = ImageEnhance.Contrast(im).enhance(1.06); im = ImageEnhance.Color(im).enhance(1.05)
# sun glow from the left horizon
glow = Image.new('RGB', (w, h), (0, 0, 0)); d = ImageDraw.Draw(glow)
d.ellipse((-w * 0.6, h * 0.12, w * 0.5, h * 0.62), fill=(120, 90, 50)); glow = glow.filter(ImageFilter.GaussianBlur(w / 6))
im = ImageChops.screen(im, glow)
# vignette
vg = Image.new('L', (w, h), 0); dv = ImageDraw.Draw(vg); dv.ellipse((-w * 0.25, -h * 0.2, w * 1.25, h * 1.2), fill=255)
vg = vg.filter(ImageFilter.GaussianBlur(w / 5)); dark = ImageEnhance.Brightness(im).enhance(0.78)
im = Image.composite(im, dark, vg)
im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
im.save(dst, quality=93)
