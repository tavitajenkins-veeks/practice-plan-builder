import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, out, maskout = sys.argv[1:4]
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
lum = a.mean(2); sat = a.max(2) - a.min(2)
emb = (lum > 150) | (sat > 45)                       # white lettering + blue art
emb = nd.binary_closing(emb, structure=np.ones((3,3)), iterations=10)
emb = nd.binary_fill_holes(emb)
lab, n = nd.label(emb); sizes = nd.sum(emb, lab, range(1, n+1))
big = 1 + np.where(sizes > 400)[0]
cy = nd.center_of_mass(emb, lab, big)
big = [b for b, c in zip(big, cy) if c[0] < 0.84 * lum.shape[0]]   # leave EST. 2005 to be recolored
keep = np.isin(lab, big)
keep = nd.binary_dilation(keep, iterations=3)          # take in the black outline
alpha = nd.gaussian_filter(keep.astype(float), 1.2)[..., None]
Image.fromarray((keep*255).astype(np.uint8)).save(maskout)

# background: flat light gray, keep halftone/speed-line texture as blue dots / white streaks
base = np.array([233, 235, 239], float)               # #e9ebef
blue = np.array([26, 86, 168], float)                 # royal blue #1a56a8
detail = lum - nd.gaussian_filter(lum, 12)            # strips the vignette
h, w = lum.shape
yy, xx = np.mgrid[0:h, 0:w]
edge = np.minimum.reduce([yy, xx, h-1-yy, w-1-xx]).astype(float)
fade = np.clip((edge - 10) / 40, 0, 1)                # texture fades out at the border
dark = np.clip(-detail / 22, 0, 1) * 0.55 * fade
tz = nd.binary_dilation((lum > 140) & ~keep & (yy > 0.84*h), iterations=9)
dark = np.where(tz, 0, dark)
light = np.clip(detail / 22, 0, 1) * 0.8 * fade
bg = base * (1 - dark[..., None]) + blue * dark[..., None]
bg = bg * (1 - light[..., None]) + 255 * light[..., None]
txt = (lum > 140)[..., None] & ~keep[..., None] & (yy > 0.84*h)[..., None]
bg = np.where(txt, np.array([22,71,143],float), bg)
res = a * alpha + bg * (1 - alpha)
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out, quality=90)
