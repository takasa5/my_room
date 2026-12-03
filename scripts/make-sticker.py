# Likes のシール画像を作る。写真の背景を抜いて「型抜きシール」にする（shape: "cut" で使う）。
# 向きを直し、背景を抜き、余白を切り、長辺 480px の WebP にして、メタデータ（撮影場所の GPS など）を付けずに保存する。
# 白フチはページの CSS（drop-shadow）が付けるので、画像には描かない。
#
#   pip install "rembg[cpu]" pillow          （初回だけ。モデルは初回に自動で取ってくる）
#   python scripts/make-sticker.py 元の写真.jpg likes/なまえ.webp
#   python scripts/make-sticker.py 元の写真.jpg likes/なまえ.webp --keep   背景を抜かない（写真シール。shape: "photo" / "round"）
#   --crop=左,上,右,下   先にこの範囲（写真の幅・高さに対する 0〜1）だけを切り出す。ほかの人や物が写っているときに使う
#
# 背景を抜いたあと、いちばん大きいかたまりの 5% に満たない離れた小片（拾ってしまった床のかけらなど）は消す。
# 人が写り込んでいないかは、できた画像を必ず目で確かめる。
# 元の写真はリポジトリに入れない（位置情報が入っていることがある）。
import sys
from PIL import Image, ImageOps

SIZE = 480
MODEL = "birefnet-general-lite"   # isnet・u2net より輪郭がきれいで、床や柵を拾いにくかった

args = [a for a in sys.argv[1:] if not a.startswith("--")]
crop = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--crop=")), None)
if len(args) != 2:
    sys.exit(__doc__ or "usage: make-sticker.py SRC DST.webp [--keep]")
src, dst = args
im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
if crop:
    l, t, r, b = (float(v) for v in crop.split(","))
    im = im.crop((round(l * im.width), round(t * im.height), round(r * im.width), round(b * im.height)))

if "--keep" in sys.argv:
    out = im
else:
    from rembg import remove, new_session
    im.thumbnail((1600, 1600))
    out = remove(im, session=new_session(MODEL))
    import numpy as np
    from scipy import ndimage
    a = np.array(out.getchannel("A"))
    labels, n = ndimage.label(a > 24)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(a), labels, range(1, n + 1))
        a[np.isin(labels, [i + 1 for i, s in enumerate(sizes) if s < sizes.max() * 0.05])] = 0
        out.putalpha(Image.fromarray(a))
    out = out.crop(Image.fromarray(a).point(lambda v: 255 if v > 24 else 0).getbbox())

out.thumbnail((SIZE, SIZE), Image.LANCZOS)
out.save(dst, "WEBP", quality=86, method=6)   # exif を渡さないので、位置情報などは残らない
print(dst, out.size)
