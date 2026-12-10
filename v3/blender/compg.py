import sys, os
from PIL import Image, ImageFilter, ImageChops, ImageEnhance
plate = Image.open(sys.argv[3]).convert('RGB')
tw = Image.open(sys.argv[1]).convert('RGBA').resize(plate.size, Image.LANCZOS)
haze = float(os.environ.get('HZ', '0.12'))
rgb = tw.convert('RGB'); a = tw.getchannel('A')
hz = plate.filter(ImageFilter.GaussianBlur(50)); rgb = Image.blend(rgb, hz, haze)
rgb = ImageEnhance.Contrast(rgb).enhance(float(os.environ.get('CON', '1.0')))
out = Image.composite(rgb, plate, a)   # shadow catcher pixels come through as dark semi-transparent
out = out.filter(ImageFilter.UnsharpMask(radius=0.8, percent=30, threshold=2))
out.save(sys.argv[2], quality=93)
