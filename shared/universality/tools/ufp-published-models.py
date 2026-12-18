#!/usr/bin/env python3
"""Verification of the published coefficient expansions of two universal fixed points (Universal Fixed Points, Stage 1).

    g(z) = 1 + sum_{k>=1} b_{dk} z^(dk),   g(z) = alpha * g^(m)(z/alpha),   alpha = 1 / g^(m-1)(1)

  quartic Feigenbaum   d = 4, m = 2, real     published: R. J. Mathar, arXiv:1008.4608 (2010), Sec. 3.3 (Taylor table, z = 4)
                                              and 1/lambda = |alpha| (Mathar; Briggs, Math. Comp. 57 (1991) 435-439)
  GSK period tripling  d = 2, m = 3, complex  published: O. B. Isaeva, S. P. Kuznetsov, arXiv:nlin/0110032 (2001), Table 1,
                                              alpha (after Golberg, Sinai, Khanin, Russ. Math. Surv. 38:1 (1983) 187)

The functional equation is solved independently (collocation in u = z^d at N Chebyshev nodes of (0, 1), Newton,
mpmath), seeded from the published leading coefficients, and the published values are compared with it.
Writes (upserts) the two models into shared/universality/fixed-points.json; the quadratic model is left untouched.
  GSK: the Lab evaluates the published expansion verbatim (7 complex coefficients, 9 decimals, through z^14).
  Quartic: only part of Mathar's table could be read here (n = 4, 8, 12, 16, 32, 64, 128 and |alpha| to 49 digits);
  the stored coefficients are the independent solution truncated at n = 128 as in that table, and every published
  entry that was read agrees with it to the printed precision (checked below; the script fails otherwise).
Usage: python3 shared/universality/tools/ufp-published-models.py   (needs mpmath; about two minutes)
"""
import json, os, sys
import mpmath as mp
mp.mp.dps = 80
HERE = os.path.dirname(os.path.abspath(__file__))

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
        return [horner(cs, x, d) - al * it(cs, x / al, m) for x in xs]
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

def residual(c, d, m, alpha, radius, n=64):
    """max |g(z) - alpha g^m(z/alpha)| on the circle |z| = radius (and the disk via the maximum principle)."""
    worst = mp.mpf(0)
    for k in range(n):
        z = radius * mp.expj(2 * mp.pi * (k + mp.mpf(1) / 3) / n)
        w = z / alpha
        for _ in range(m): w = horner(c, w, d)
        worst = max(worst, abs(horner(c, z, d) - alpha * w))
    return worst


def parse(v):
    v = v.replace('j', ''); i = max(v.rfind('+'), v.rfind('-'))
    return mp.mpc(mp.mpf(v[:i]), mp.mpf(v[i:]))
def last_unit(s): return mp.mpf(10) ** (-len(s.split('.')[1]))
def lab_residual(c, d, m, alpha, radii, n=96):
    return {str(r): float(mp.nstr(residual(c, d, m, alpha, mp.mpf(r), n), 3)) for r in radii}

# ---------- quartic Feigenbaum (Mathar 2010 Sec. 3.3; Briggs 1991) ----------
mp.mp.dps = 110
pub4 = {4: '-1.83410790700941066477722032786167658753580656671', 8: '0.012962226191371748194249954526500692423364159',
        12: '0.3119017366428453740938210685407183598371022', 16: '-0.0620146232838494154168020915170780000963',
        32: '-0.002811394115124136184245956801096', 64: '0.0000002101623794439990936', 128: '-0.0000000000006104'}
inv_lambda4 = '1.690302971405244853343780150324161348228278059709'
a4, c4, r4 = solve(4, 2, [pub4[n] for n in (4, 8, 12, 16)], 72)
checks4 = []
for n, s in pub4.items():
    diff = abs(c4[n // 4 - 1] - mp.mpf(s)); checks4.append({'n': n, 'published': s, 'difference': float(mp.nstr(diff, 3)), 'lastPrintedUnit': float(last_unit(s))})
    assert diff < last_unit(s), ('quartic coefficient disagrees with Mathar', n, diff)
assert abs(-a4 - mp.mpf(inv_lambda4)) < mp.mpf(10) ** -48, 'quartic alpha disagrees with Mathar 1/lambda'
lab4 = c4[:32]                                   # n <= 128, the truncation of Mathar's table
quartic = {
  "id": "feigenbaum-doubling-4", "name": "Feigenbaum \u00b7 Period doubling \u00b7 Critical degree 4",
  "universality": "period doubling", "criticalDegree": 4, "repetition": 2,
  "normalization": "g(0) = 1, g(z) = G(z^4), g(z) = alpha g(g(z/alpha)); equivalently g(g(lambda z)) = -lambda g(z), lambda = 1/|alpha| = -g(1) (Mathar: -lambda g(x) = g(g(lambda x)))",
  "alpha": "-" + inv_lambda4, "lambda": mp.nstr(1 / mp.mpf(inv_lambda4), 45),
  "evaluation": "unrestricted",
  "series": {"variable": "u = z^4", "truncation": "n <= 128 (32 terms), as in Mathar's table", "coefficients": ["1"] + [mp.nstr(v, 40) for v in lab4],
    "source": "independent solution of the functional equation (collocation at 72 Chebyshev nodes in u = z^4, Newton, mpmath 110 digits), checked against every entry of Mathar's Sec. 3.3 table that was read",
    "publishedCheck": checks4, "alphaCheck": "|alpha| = 1/lambda of Mathar to all 49 printed digits (difference %s); Briggs 1991: 1.690302971..." % mp.nstr(abs(-a4 - mp.mpf(inv_lambda4)), 3),
    "collocationResidual": mp.nstr(r4, 3)},
  "functionalEquationResidual": {"definition": "max |g(z) - alpha g(g(z/alpha))| on |z| = r for the stored (truncated) polynomial", "values": lab_residual(lab4, 4, 2, mp.mpf('-' + inv_lambda4), ('0.1', '0.25', '0.5', '0.75', '1', '1.25'))},
  "references": [
    {"title": "R. J. Mathar, Chebyshev series representation of Feigenbaum's period-doubling function (2010), Sec. 3.3 (z = 4)", "url": "https://arxiv.org/abs/1008.4608"},
    {"title": "K. Briggs, A precise calculation of the Feigenbaum constants, Math. Comp. 57 (1991) 435-439", "url": "https://doi.org/10.1090/S0025-5718-1991-1079009-6"}]
}

# ---------- GSK period tripling (Isaeva-Kuznetsov 2001, Table 1; Golberg-Sinai-Khanin 1983) ----------
mp.mp.dps = 80
pubg = ['0.054665304-0.749020944j', '-0.024397241-0.052466461j', '-0.002529112-0.001197430j', '-0.000088081+0.000137556j',
        '0.000000729+0.000018289j', '0.000000541+0.000001194j', '0.000000074+0.000000048j']
alpha_g_text = '-2.09691989+2.35827964j'
cg = [parse(v) for v in pubg]; alpha_g = parse(alpha_g_text)
gi, cgi, rg = solve(2, 3, cg, 32, True)
checksg = [{'n': 2 * (k + 1), 'published': pubg[k], 'independent': mp.nstr(cgi[k], 15), 'difference': float(mp.nstr(abs(cgi[k] - cg[k]), 3))} for k in range(len(cg))]
assert max(c['difference'] for c in checksg) < 1e-9, 'GSK coefficients disagree with the independent solution beyond one printed unit'
assert abs(gi - alpha_g) < 1e-8, 'GSK alpha disagrees'
implied = 1 / horner(cg, horner(cg, mp.mpf(1), 2), 2)
gsk = {
  "id": "gsk-tripling-2", "name": "GSK \u00b7 Complex period tripling \u00b7 Critical degree 2",
  "universality": "complex period tripling (Golberg-Sinai-Khanin)", "criticalDegree": 2, "repetition": 3,
  "normalization": "g(0) = 1, g(z) = G(z^2), g(z) = alpha g(g(g(z/alpha))), alpha = 1/g(g(1)); this alpha pairs with these coefficients (the complex-conjugate pair describes the conjugate accumulation point)",
  "alpha": alpha_g_text.replace('j', 'i'), "alphaRe": "-2.09691989", "alphaIm": "2.35827964",
  "evaluation": "unrestricted",
  "series": {"variable": "u = z^2", "truncation": "z^14 (7 terms), as published", "coefficients": [["1", "0"]] + [[mp.nstr(c.real, 12), mp.nstr(c.imag, 12)] for c in cg],
    "published": ["1"] + pubg, "precision": "9 decimal places (published)",
    "source": "published verbatim; an independent solution (collocation at 32 Chebyshev nodes, Newton, mpmath 80 digits) agrees with every coefficient within one printed unit",
    "independentCheck": checksg, "alphaCheck": "independent alpha = %s; implied by the published series alone 1/g(g(1)) = %s" % (mp.nstr(gi, 15), mp.nstr(implied, 10))},
  "functionalEquationResidual": {"definition": "max |g(z) - alpha g(g(g(z/alpha)))| on |z| = r for the published polynomial and the published alpha", "values": lab_residual(cg, 2, 3, alpha_g, ('0.1', '0.25', '0.5', '0.75', '1'))},
  "references": [
    {"title": "O. B. Isaeva, S. P. Kuznetsov, Scaling properties in dynamics of non-analytic complex maps near the accumulation point of the period-tripling cascade (2001), Table 1", "url": "https://arxiv.org/abs/nlin/0110032"},
    {"title": "A. I. Golberg, Ya. G. Sinai, K. M. Khanin, Universal properties for sequences of bifurcations of period three, Russian Math. Surveys 38:1 (1983) 187-188", "url": "https://mathnet.ru/eng/rm2832"}]
}
path = os.path.join(HERE, '..', 'fixed-points.json')
data = json.load(open(path))
data['models'] = [m for m in data['models'] if m['id'] not in (quartic['id'], gsk['id'])] + [quartic, gsk]
with open(path, 'w') as fh: json.dump(data, fh, indent=1); fh.write('\n')
print(json.dumps({'quartic': quartic['functionalEquationResidual'], 'gsk': gsk['functionalEquationResidual'], 'gskAlpha': gsk['series']['alphaCheck'], 'quarticAlpha': quartic['series']['alphaCheck']}, indent=1))
