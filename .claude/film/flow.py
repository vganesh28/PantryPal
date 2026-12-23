# In-between pictures worked out from the two rendered ones around them, for stretches where things move slowly.
# python flow.py <first> <last> : fills ../pictures/out/film with every picture between those (counted in thirds) that isn't there yet
import sys, os, cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../pictures/out/'
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(0); dis.setPatchSize(8); dis.setPatchStride(3); dis.setGradientDescentIterations(25); dis.setVariationalRefinementIterations(8); dis.setUseSpatialPropagation(True)
def flows(a, b):
    ga, gb = (cv2.createCLAHE(2.0, (16, 9)).apply(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)) for x in (a, b)); return dis.calc(ga, gb, None), dis.calc(gb, ga, None)
def between(a, b, fab, fba, t):
    h, w = a.shape[:2]; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    def pull(img, f, k): # look back along the motion, refined three times
        g = f.copy()
        for _ in range(3): g = cv2.remap(f, gx - k * g[..., 0], gy - k * g[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        return cv2.remap(img, gx - k * g[..., 0], gy - k * g[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    A, B = pull(a, fab, t), pull(b, fba, 1 - t); d = np.abs(A.astype(np.float32) - B).max(-1)
    # where the two disagree the motion was misread: there, use the plain mix of both pictures
    bad = np.clip((cv2.GaussianBlur(d, (0, 0), 1.5) - 9) / 14, 0, 1)[..., None]; plain = a * (1 - t) + b.astype(np.float32) * t
    return np.clip((A * (1 - t) + B * t) * (1 - bad) + plain * bad, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    first, last = int(sys.argv[1]), int(sys.argv[2]); os.makedirs(OUT + 'film', exist_ok=True); n = 0
    for k in range(first // 3, last // 3 + 1):
        todo = [i for i in (1, 2) if first <= k * 3 + i <= last and not os.path.exists(OUT + f'film/{k * 3 + i:03d}.png')]
        if not todo: continue
        a, b = (cv2.imread(OUT + f'story/{q:03d}.png') for q in (k, k + 1)); f = flows(a, b)
        for i in todo: cv2.imwrite(OUT + f'film/{k * 3 + i:03d}.png', between(a, b, *f, i / 3)); n += 1
    print(n, 'pictures')
