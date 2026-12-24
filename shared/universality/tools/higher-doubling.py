"""Generate finite Feigenbaum polynomials by continuation in critical order."""
from pathlib import Path
import json
import mpmath as mp
mp.mp.dps = 80
def horner(c, z, d):
    u = z ** d; s = mp.mpf(0)
    for a in reversed(c): s = s * u + a
    return 1 + s * u

def solve(d, m, seed, N, complex_=False):
    c = [mp.mpc(v) if complex_ else mp.mpf(v) for v in seed][:N] + [mp.mpf(0)] * max(0, N - len(seed))
    us = [(1 + mp.cos(mp.pi * (j + mp.mpf(1) / 2) / N)) / 2 for j in range(N)]
    xs = [u ** (mp.mpf(1) / d) for u in us]
    def it(cs, z, k):
        for _ in range(k): z = horner(cs, z, d)
        return z
    def F(cs):
        al = 1 / it(cs, mp.mpf(1), m - 1)
        return [horner(cs, x, d) - al * it(cs, x / abs(al), m) for x in xs]
    for _ in range(60):
        f = F(c); r = max(abs(v) for v in f)
        if r < mp.mpf(10) ** (-(mp.mp.dps - 12)): break
        h = mp.mpf(10) ** (-(mp.mp.dps // 2)); J = mp.matrix(N, N)
        for k in range(N):
            cc = c[:]; cc[k] += h; fk = F(cc)
            for j in range(N): J[j, k] = (fk[j] - f[j]) / h
        dlt = mp.lu_solve(J, mp.matrix(f))
        c = [c[k] - dlt[k] for k in range(N)]
    al = 1 / it(c, mp.mpf(1), m - 1)
    return al, c, max(abs(v) for v in F(c))
data = json.loads(Path(__file__).parents[1].joinpath('fixed-points.json').read_text())
seed = next(m for m in data['models'] if m['id']=='feigenbaum-doubling-4')['series']['coefficients'][1:]
for d in range(5,13):
    a, seed, r = solve(d,2,seed,14)
    print(d,float(a),float(r),float(seed[0]),flush=True)
    if d in (6,12):
        a,c,r = solve(d,2,seed,34)
        print(d,a,r,flush=True)
        assert r < mp.mpf('1e-60') and a < -1
        model = next(m for m in data['models'] if m['id']==f'feigenbaum-doubling-{d}')
        assert model['alpha'] == float(a)
        assert model['series']['coefficients'] == [1]+list(map(float,c))
