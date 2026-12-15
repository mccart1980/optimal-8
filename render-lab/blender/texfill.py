"""STUDIO RENDER LAB — fills the black gaps between the athlete's texture islands.

The athlete's textures are islands of skin on black. A few of the model's faces (and the edges of many,
once the skin is smoothed for filming) reach just past their island and pick up the black, which shows
as dark slivers on the skin. Filling the gaps with the colours of the nearest islands (coarse to fine)
removes them and leaves every island pixel exactly as it was. Plain numpy.
"""
import numpy as np


def islands(rgb, thresh=10 / 255.0, erode=3):
    """the pixels that belong to the islands, trimmed of the JPEG fringe round their edges"""
    m = rgb.max(2) > thresh
    for _ in range(erode):
        e = m.copy()
        e[1:] &= m[:-1]; e[:-1] &= m[1:]; e[:, 1:] &= m[:, :-1]; e[:, :-1] &= m[:, 1:]
        m = e
    return m


def resize_mask(m, shape):
    f = m.shape[0] // shape[0]
    return m if f == 1 else m.reshape(shape[0], f, shape[1], f).all(axis=(1, 3))


def push_pull(img, m):
    """everything outside the islands takes the nearby island colours; the islands are untouched"""
    c = img * m[..., None]
    w = m.astype(np.float32)
    pyr = []
    while c.shape[0] > 1 and c.shape[0] % 2 == 0 and c.shape[1] % 2 == 0:
        pyr.append((c, w))
        h, wd = c.shape[0] // 2, c.shape[1] // 2
        c = c.reshape(h, 2, wd, 2, -1).sum(axis=(1, 3))
        w = w.reshape(h, 2, wd, 2).sum(axis=(1, 3))
    fill = c / np.maximum(w, 1e-8)[..., None]
    if (w <= 1e-8).any():
        fill[w <= 1e-8] = (c.sum(axis=(0, 1)) / max(w.sum(), 1e-8))
    for c, w in reversed(pyr):
        up = np.repeat(np.repeat(fill, 2, 0), 2, 1)
        fill = np.where((w > 1e-8)[..., None], c / np.maximum(w, 1e-8)[..., None], up)
    return np.where(m[..., None], img, fill)
