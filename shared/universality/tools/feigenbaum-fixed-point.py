#!/usr/bin/env python3
"""Taylor coefficients of the quadratic Feigenbaum fixed point (Universal Fixed Points family).

    g(z) = 1 + sum_{k>=1} c_k z^(2k),   g(z) = alpha g(g(z/alpha)),   alpha = 1/g(1).

Method: collocation of the functional equation at N Chebyshev nodes of (0, 1) for the N unknowns c_1..c_N,
Newton's method with a finite-difference Jacobian, mpmath at 110 significant digits. The interpolant in
u = z^2 converges geometrically inside the Bernstein ellipse of [0, 1] that avoids the nearest singularity
(|u| ~ 9.6), so the low coefficients converge to the Taylor coefficients far beyond binary64; the result is
compared with an independent solve at N/2 (reported as `coefficientChangeHalfN`).

Writes (upserts) its model in shared/universality/fixed-points.json (the single source used by the Lab's evaluator snapshot).
Usage:  python3 shared/universality/tools/feigenbaum-fixed-point.py [N=48]   (needs mpmath)
"""
import json, math, os, sys
import mpmath as mp

mp.mp.dps = 110

def solve(N):
    init = [-1.5276330719415283, 0.10481007944230959, 0.026734399388028098, -0.0035890658989487997, 0.00014239822106209762]
    c = [mp.mpf(v) for v in init][:N] + [mp.mpf(0)] * max(0, N - len(init))
    xs = [mp.cos(mp.pi * (j + mp.mpf(1) / 2) / (2 * N)) for j in range(N)]
    def g(cs, x):
        u = x * x; s = mp.mpf(0)
        for a in reversed(cs): s = s * u + a
        return 1 + s * u
    def F(cs):
        al = 1 / g(cs, mp.mpf(1))
        return [g(cs, x) - al * g(cs, g(cs, x / al)) for x in xs]
    for _ in range(40):
        f = F(c)
        if max(abs(v) for v in f) < mp.mpf(10) ** (-95): break
        h = mp.mpf(10) ** -50; J = mp.matrix(N, N)
        for k in range(N):
            cc = c[:]; cc[k] += h; fk = F(cc)
            for j in range(N): J[j, k] = (fk[j] - f[j]) / h
        d = mp.lu_solve(J, mp.matrix(f))
        c = [c[k] - d[k] for k in range(N)]
    return 1 / g(c, mp.mpf(1)), c, max(abs(v) for v in F(c))

N = int(sys.argv[1]) if len(sys.argv) > 1 else 48
alpha, c, res = solve(N)
alpha2, c2, _ = solve(N // 2)
change = max(abs(c[k] - c2[k]) for k in range(8))
coef = [float(v) for v in c]
# geometric model |c_k| <= C rho^(-2k) fitted to the upper half of the coefficients (an estimate, not a bound)
ks = [k for k in range(N // 2, N + 1) if coef[k - 1] != 0]
lr = [-math.log(abs(coef[k - 1])) / (2 * k) for k in ks]
rho = min(math.exp(v) for v in lr[len(lr) // 2:])
C = max(abs(coef[k - 1]) * rho ** (2 * k) for k in ks)
R0 = 2.0
q = (R0 / rho) ** 2
tail = C * q ** (N + 1) / (1 - q)
out = {
  "schemaVersion": 1,
  "models": [{
    "id": "feigenbaum-doubling-2",
    "name": "Feigenbaum · Period doubling · Critical degree 2",
    "universality": "period doubling", "criticalDegree": 2, "repetition": 2,
    "normalization": "g(0) = 1, g(z) = G(z^2), g(z) = alpha g(g(z/alpha)); equivalently g(g(lambda z)) = -lambda g(z), lambda = 1/|alpha| = -g(1)",
    "alpha": mp.nstr(alpha, 40), "lambda": mp.nstr(-1 / alpha, 40),
    "series": {
      "variable": "u = z^2", "coefficients": ["1"] + [mp.nstr(v, 40) for v in c],
      "method": "collocation of the functional equation at %d Chebyshev nodes of (0,1), Newton, mpmath %d digits" % (N, mp.mp.dps),
      "collocationResidual": mp.nstr(res, 3), "coefficientChangeHalfN": mp.nstr(change, 3),
      "radiusEstimate": round(rho, 4), "localRadius": R0, "estimatedTailAtLocalRadius": float('%.3g' % tail),
      "radiusNote": "rho from the root test of the computed coefficients (estimate); the local disk |z| <= localRadius is used for evaluation"
    },
    "references": [{"title": "Xavier Buff, Geometry of the Feigenbaum map (Conform. Geom. Dyn. 3, 1999)", "url": "https://arxiv.org/abs/math/9711216"}]
  }]
}
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fixed-points.json')
# upsert: other models in the file (ufp-published-models.py) are kept
if os.path.exists(path):
    data = json.load(open(path)); data['models'] = out['models'] + [m for m in data['models'] if m['id'] != out['models'][0]['id']]; out = data
with open(path, 'w') as fh: json.dump(out, fh, indent=1); fh.write('\n')
print('alpha', mp.nstr(alpha, 30), 'residual', mp.nstr(res, 3), 'change N/2', mp.nstr(change, 3), 'rho', rho, 'tail', tail)
