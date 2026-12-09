from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
paper = (246, 241, 231)
sheet = (253, 250, 243)
line = (226, 215, 196)
ink = (35, 32, 28)
soft = (95, 87, 76)

img = Image.new("RGB", (W, H), paper)
d = ImageDraw.Draw(img)

for y in range(0, H, 29):
    d.line([(0, y), (W, y)], fill=(240, 233, 221), width=1)

sx0, sy0, sx1, sy1 = 140, 104, 1060, 526
sh = Image.new("RGB", (sx1 - sx0 + 40, sy1 - sy0 + 40), paper)
dsh = ImageDraw.Draw(sh)
dsh.rectangle([20, 20, sx1 - sx0 + 20, sy1 - sy0 + 20], fill=(235, 227, 213))
img.paste(sh, (sx0 - 20, sy0 - 16))
d.rectangle([sx0, sy0, sx1, sy1], fill=sheet, outline=line, width=2)
d.rectangle([sx0, sy0, sx0 + 4, sy1], fill=(176, 121, 100))


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


f_eyebrow = font("C:/Windows/Fonts/segoeui.ttf", 22)
f_title = font("C:/Windows/Fonts/georgia.ttf", 86)
f_sub = font("C:/Windows/Fonts/georgiai.ttf", 40)
f_foot = font("C:/Windows/Fonts/segoeui.ttf", 22)

d.text((sx0 + 96, sy0 + 84), "AN ANONYMOUS ARCHIVE", font=f_eyebrow, fill=soft)
d.text((sx0 + 92, sy0 + 128), "The Unsent Project", font=f_title, fill=ink)
d.text((sx0 + 96, sy0 + 258), "letters that were never sent.", font=f_sub, fill=soft)

for i, y in enumerate(range(sy0 + 340, sy0 + 390, 24)):
    d.line([(sx0 + 96, y), (sx0 + 620 - i * 90, y)], fill=(228, 219, 204), width=2)

d.text(
    (sx0 + 96, sy1 - 62),
    "Read one. Leave one. Let it arrive somewhere.",
    font=f_foot,
    fill=soft,
)
img.save("public/og.png", optimize=True)
print("wrote public/og.png", img.size)
