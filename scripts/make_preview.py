from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

SRC = r"C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing\data\shot_clean.png"
OUT = r"C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing\assets\preview.jpg"
W, H = 1200, 630

im = Image.open(SRC).convert("RGB")
# cover crop
scale = max(W / im.width, H / im.height)
im = im.resize((int(im.width * scale + 0.5), int(im.height * scale + 0.5)), Image.LANCZOS)
x = (im.width - W) // 2
y = int((im.height - H) * 0.35)
im = im.crop((x, y, x + W, y + H))

# dark gradient bottom for text
grad = Image.new("L", (1, H), 0)
for yy in range(H):
    t = max(0.0, (yy - H * 0.48) / (H * 0.52))
    grad.putpixel((0, yy), int(210 * (t ** 1.35)))
grad = grad.resize((W, H))
dark = Image.new("RGB", (W, H), (5, 11, 15))
im = Image.composite(dark, im, grad.point(lambda v: int(v * 0.82)))
im = Image.blend(im, dark, 0.06)

d = ImageDraw.Draw(im)
font_b = r"C:\Windows\Fonts\msyhbd.ttc"
font_r = r"C:\Windows\Fonts\msyh.ttc"
try:
    f1 = ImageFont.truetype(font_b, 54)
    f2 = ImageFont.truetype(font_r, 24)
    f3 = ImageFont.truetype(font_r, 17)
except Exception:
    f1 = f2 = f3 = ImageFont.load_default()

# gold rule
d.rectangle([70, 405, 74, 560], fill=(217, 179, 108))
d.text((96, 400), "西安交通大学 · 兴庆校区", font=f1, fill=(244, 239, 228))
d.text((98, 470), "3D 数字沙盘  ·  第一人称漫游", font=f2, fill=(217, 179, 108))
d.text((98, 512), "北门  /  钱学森图书馆  /  主楼 E  /  腾飞塔  /  四大发明广场", font=f3, fill=(190, 198, 204))
d.text((98, 548), "真实 OSM 建筑轮廓 · Esri 卫星底图 · Blender 精雕地标", font=f3, fill=(140, 151, 160))
d.text((W - 250, H - 42), "XJTU XINGQING · 3D", font=f3, fill=(150, 160, 168))

os.makedirs(os.path.dirname(OUT), exist_ok=True)
im.save(OUT, "JPEG", quality=88, optimize=True)
print(OUT, im.size, os.path.getsize(OUT))
