import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, out, diag = sys.argv[1:4]
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
lum = a.mean(2); sat = a.max(2) - a.min(2); h, w = lum.shape
yy, xx = np.mgrid[0:h, 0:w]
emb = (lum > 150) | (sat > 45)
emb = nd.binary_closing(emb, structure=np.ones((3,3)), iterations=10)
emb = nd.binary_fill_holes(emb)
lab, n = nd.label(emb); sizes = nd.sum(emb, lab, range(1, n+1))
big = 1 + np.where(sizes > 400)[0]
cy = nd.center_of_mass(emb, lab, big)
big = [b for b, c in zip(big, cy) if c[0] < 0.84 * h]      # drop EST. 2005
core = np.isin(lab, big)
# add the black outline / outer ring / home-plate wedge: large dark regions touching the emblem
inner = (np.minimum.reduce([yy, xx, h-1-yy, w-1-xx]) > 25)
dark = (lum < float(sys.argv[4]) if len(sys.argv) > 4 else lum < 30) & inner
dark = nd.binary_opening(dark, iterations=2)               # breaks halftone dots off
dl, dn = nd.label(dark)
touch = np.unique(dl[nd.binary_dilation(core, iterations=2) & dark])
touch = touch[touch > 0]
dsz = nd.sum(dark, dl, touch)
add = np.isin(dl, touch[dsz > 300])
sil = nd.binary_fill_holes(nd.binary_closing(core | add, iterations=4))
sil = nd.binary_opening(sil, structure=nd.generate_binary_structure(2,1), iterations=5)
alpha = nd.gaussian_filter(sil.astype(float), 1.0)
v = a.copy(); v[~sil] = v[~sil]*0.35 + np.array([255,0,0])*0.65
Image.fromarray(np.hstack([a, v]).astype(np.uint8)).save(diag)
im = Image.fromarray(np.dstack([a, alpha*255]).clip(0,255).astype(np.uint8), 'RGBA')
im.crop(im.getbbox()).save(out, optimize=True)
