#!/usr/bin/env python3
"""Generate shared/parameters/important-parameters.js (python3 tools/generate.py; needs mpmath and numpy).

Every number is computed here from the family's formula at 50 digits, independently of the viewer's kernel; the
JavaScript tests then check each record with that kernel. Three things are never guessed: a superstable parameter is a root of
f^N(q) = q with every shorter return excluded, a bifurcation solves f^N(x) = x with a prescribed multiplier, and an
accumulation point is the extrapolated limit of a computed superstable cascade whose spacing ratios have settled.
"""
import json, os, sys, cmath, math
from mpmath import mp, mpf, mpc, pi, sin, cos, exp, sqrt, fabs, nstr, findroot
import numpy as np
mp.dps = 50
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
CLASSES = json.load(open(os.path.join(ROOT, 'shared/universality/classes.json')))
from logarithmic import records as logarithmic_records
from scale_studies import records as scale_study_records
if '--logarithmic-only' in sys.argv:
    target = os.path.join(HERE, '..', 'important-parameters.js')
    with open(target) as f: previous = f.read()
    prefix, rows = previous.split('self,[\n', 1)
    existing = json.loads('[' + rows.rsplit('\n]);', 1)[0] + ']')
    updated = [r for r in existing if r['family'] not in ('logsine', 'logchirp', 'logarithm', 'logsquared')] + logarithmic_records()
    body = ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in updated)
    with open(target, 'w') as f: f.write(prefix + 'self,[\n' + body + '\n]);\n')
    sys.exit(0)
J = mpc(0, 1)
W = lambda k, n: exp(2*pi*J*k/n)
OUT = []

# ---------- families: f(z, p), critical point q(p) ----------
def poly(d): return (lambda z, c: z**d + c), (lambda c: mpc(0))
SINE = (lambda z, l: l*sin(z)), (lambda l: mpc(pi/2))
CUBIC = (lambda z, a: z*z*z + a*z), (lambda a: sqrt(-a/3) if (-a/3).imag or (-a/3).real >= 0 else J*sqrt(a.real/3))
def rational(b): return (lambda z, c: (z*z + c)/(1 + b*z*z)), (lambda c: mpc(0))
def mcm(n, m): return (lambda z, l: z**n + l/z**m), (lambda l: (m*l/n)**(mpf(1)/(n+m)))
def elliptic(tau):
    w1 = mpf(2); nome = exp(J*pi*tau)          # scale = 2, orientation 0
    from mpmath import jtheta
    t2, t3 = (jtheta(k, 0, nome) for k in (2, 3))
    def wp(z):
        v = pi*z/w1
        return (pi/w1)**2*((t2*t3*jtheta(4, v, nome)/jtheta(1, v, nome))**2 - (t2**4 + t3**4)/3)
    return (lambda z, c: wp(z) + c), (lambda c: mpc(w1/2)), wp, w1

def ret(F, p, N):
    f, q = F; z = q(p)
    for _ in range(N): z = f(z, p)
    return z - q(p)
def newton(F, p, N, steps=60, target=None):
    p = mpc(p); h = mpf(10)**(-int(mp.dps*.4)); tol = mpf(10)**(-int(mp.dps*.74))
    for _ in range(steps):
        a = ret(F, p, N); d = (ret(F, p+h, N) - ret(F, p-h, N))/(2*h)
        s = a/d; p -= s
        if fabs(s) < tol*max(1, fabs(p)): return p
    raise ValueError('no convergence')
def primitive(F, p, N): return all(fabs(ret(F, p, k)) > mpf(10)**-8 for k in range(1, N) if N % k == 0)

def neutral(F, x, p, N, mu):
    """f^N(x) = x with (f^N)′(x) = mu"""
    f = F[0]; h = mpf(10)**-18
    def it(x, p):
        for _ in range(N): x = f(x, p)
        return x
    def G(x, p): a, b = it(x+h, p), it(x-h, p); return (a+b)/2 - x, (a-b)/(2*h) - mu
    x, p = mpc(x), mpc(p); k = mpf(10)**-12
    for _ in range(60):
        g = G(x, p); gx = G(x+k, p); gp = G(x, p+k)
        a, b, c, d = (gx[0]-g[0])/k, (gp[0]-g[0])/k, (gx[1]-g[1])/k, (gp[1]-g[1])/k; D = a*d - b*c
        dx, dp = (d*g[0]-b*g[1])/D, (a*g[1]-c*g[0])/D; x -= dx; p -= dp
        if fabs(dx)+fabs(dp) < mpf(10)**-26: return x, p
    raise ValueError('no convergence')

# ---------- real cascades ----------
def scan(F, N, a, b, u=1, n=4000):
    """first primitive root of f^N(q) = q from a towards b along the real ray p = s·u"""
    last = None
    for k in range(1, n+1):
        s = a + (b-a)*mpf(k)/n
        try: v = ret(F, u*s, N)
        except ZeroDivisionError: last = None; continue
        q = F[1](u*s); v = (v/q if fabs(q) > mpf(10)**-20 and fabs(mp.im(q)) > mpf(10)**-20 else v).real
        if last is not None and v*last[1] < 0 and fabs(v) < 5 and fabs(last[1]) < 5:
            try: r = newton(F, u*(s+last[0])/2, N)
            except (ValueError, ZeroDivisionError, OverflowError): r = None
            if r is not None and fabs(r-u*s) < fabs(b-a)*3/n and primitive(F, r, N): return (r/u).real
        last = (s, v)
    return None
def cascade(F, start, end, base=1, u=1, levels=12, n=4000, scanned=3):
    old = mp.dps; mp.dps = 25
    s = [start]
    for k in range(1, scanned+1):
        r = scan(F, base*2**k, s[-1] + (end-s[-1])*mpf(10)**-6, end, u, n)
        if r is None: mp.dps = old; return None
        s.append(r); end = r + (r-s[-2])   # the next one is closer than the last gap
    mp.dps = old; s = [(newton(F, u*x, base*2**k)/u).real for k, x in enumerate(s)]
    for k in range(scanned+1, levels+1):
        ratio = (s[-2]-s[-3])/(s[-1]-s[-2]) if len(s) > 2 else mpf('4.67')
        s.append((newton(F, u*(s[-1] + (s[-1]-s[-2])/ratio), base*2**k)/u).real)
    return s
def limit(s, delta=None):
    """repeated Aitken extrapolation; the uncertainty is the change made by the last two estimates"""
    row, best = list(s), []
    while len(row) >= 3:
        row = [c - (c-b)**2/((c-b)-(b-a)) for a, b, c in zip(row, row[1:], row[2:])]; best.append(row[-1])
        if len(best) >= 4: break
    return best[-1], fabs(best[-1]-best[-2])
def gaps(s): return [float((s[k]-s[k-1])/(s[k+1]-s[k])) if not isinstance(s[k], mpc) else complex((s[k]-s[k-1])/(s[k+1]-s[k])) for k in range(1, len(s)-1)]

# ---------- records ----------
def num(x):
    x = mpc(x); g = lambda t: 0 if fabs(t) < mpf(10)**-25 else float(t)
    return {'re': g(x.real), 'im': g(x.imag)}
def dec(x):
    x = mpc(x); g = lambda t: '0' if fabs(t) < mpf(10)**-25 else nstr(t, 25)
    return [g(x.real), g(x.imag)]
def add(family, value, kind, name, **k):
    v = num(value)
    for r in OUT:
        if r['family'] == family and r.get('fixed', {}) == k.get('fixed', {}) and abs(r['value']['re']-v['re'])+abs(r['value']['im']-v['im']) < 1e-11: return r
    r = {'id': None, 'family': family, 'fixed': k.pop('fixed', {}), 'value': v, 'decimal': dec(value), 'kind': kind, 'name': name, **{a: b for a, b in k.items() if b is not None}}
    if not r['fixed']: del r['fixed']
    OUT.append(r); return r
SOLVED = 'Computed: 50-digit Newton solution of f^N(q) = q, shorter returns excluded'
BIF = 'Computed: 50-digit solution of f^N(x) = x with the stated multiplier'
def ORD(n): return {2: 'quadratic-doubling', 4: 'quartic-doubling', 6: 'sextic-doubling'}.get(n)
def real_family(family, F, s, order, u=1, base=1, center='c0', symmetries=(), fixed={}, show=9, name='Period doubling', group=None):
    """records of one real cascade and its exact counterparts. symmetries: (map, label, period rule)"""
    lim, err = limit(s); ratios = gaps(s); group = group or ('doubling' if base == 1 else 'doubling-'+str(base))
    print(family, fixed, 'base', base, 'limit', nstr(lim, 20), 'unc', nstr(err, 2), 'ratios', [round(r, 5) for r in ratios[-3:]], file=sys.stderr)
    assert err < mpf(10)**-13*max(1, fabs(lim)) and abs(ratios[-1]-ratios[-2]) < 2e-3, (family, fixed, base)
    for g, label, rule in [(lambda p: p, '', lambda N: N)] + list(symmetries):
        p2 = rule(base)
        add(family, g(u*lim), 'accumulation', name+' accumulation'+(' · '+label if label else ''), base=p2, repetition=2, center=center, universality=ORD(order), criticalOrder=order,
            uncertainty=float(max(err, mpf(10)**-17)), ratio=ratios[-1], levels=len(s)-1, status='verified numerical estimate', group=group, fixed=dict(fixed), counterpart=label or None,
            source='Computed: limit of '+str(len(s))+' superstable parameters (50 digits, repeated Aitken extrapolation); spacing ratio '+format(ratios[-1], '.6f'))
        for k, x in enumerate(s[:show]):
            N = base*2**k
            add(family, g(u*x), 'superstable', ('Window centre · ' if k == 0 and base > 1 else '')+'P'+str(rule(N)), period=rule(N), center=center, status='verified', group=group, fixed=dict(fixed), counterpart=label or None, source=SOLVED, window=(k == 0 and base > 1) or None)
def bifurcations(family, F, s, u=1, base=1, count=7, symmetries=(), fixed={}, orbit=None, holo=True):
    f, q = F
    for k in range(min(count, len(s)-1)):
        N = base*2**k; z = q(u*s[k]); h = mpf(10)**-18
        for j in range(1, 121):                       # follow the cycle from the superstable parameter until its multiplier passes −1
            p = u*(s[k] + (s[k+1]-s[k])*j/120)
            for _ in range(5):
                a, b = z, z+h
                for _ in range(N): a, b = f(a, p), f(b, p)
                slope = (b-a)/h; z -= (a-z)/(slope - 1)
            if slope.real < -1: break
        x, r = neutral(F, z, p, N, -1); t = (r/u).real
        assert min(s[k], s[k+1]) < t < max(s[k], s[k+1]), (family, k, t)
        for g, label, rule in [(lambda p: p, '', lambda N: N)] + list(symmetries):
            add(family, g(u*t), 'bifurcation', 'P'+str(rule(N))+' → P'+str(2*rule(N)), period=rule(N), multiplier=[-1, 0], status='verified', group='doubling' if base == 1 else 'doubling-'+str(base), fixed=dict(fixed), counterpart=label or None, source=BIF, point=num(x) if not label else None)
def complex_centers(family, F, box, N, seeds=44, fixed={}, center='c0', symmetries=(), inside=lambda p: True, limit_count=60):
    f, q = F; found = []
    mp.dps = 20
    for a in range(seeds):
        for b in range(seeds):
            p = mpc(box[0]+(box[1]-box[0])*(a+.5)/seeds, box[2]+(box[3]-box[2])*(b+.5)/seeds)
            try:
                h = mpf(10)**-8
                for _ in range(40):
                    v = ret(F, p, N); d = (ret(F, p+h, N)-v)/h; t = v/d; p -= t
                    if fabs(p) > 50: raise ValueError
                    if fabs(t) < mpf(10)**-9: break
                else: continue
            except (ValueError, ZeroDivisionError, OverflowError): continue
            if box[0] <= p.real <= box[1] and box[2] <= p.imag <= box[3] and inside(p) and not any(fabs(p-r) < mpf(10)**-6 for r in found): found.append(p)
    mp.dps = 50; found = [newton(F, p, N) for p in found]; found = sorted([p for p in found if primitive(F, p, N)], key=lambda p: (float(fabs(p)), float(p.imag)))[:limit_count]
    for p in found:
        if fabs(p.imag) < mpf(10)**-25: p = mpc(p.real)
        for g, label, rule in [(lambda p: p, '', lambda N: N)] + list(symmetries):
            add(family, g(p), 'superstable', 'P'+str(rule(N)), period=rule(N), center=center, status='verified', fixed=dict(fixed), counterpart=label or None, source=SOLVED, group='centers')
    return found
DELTA3 = mpc('4.60022558', '8.98122473')      # complex tripling, classes.json
def tripling(family, F, first, x0, mult, center='c0', fixed={}, u_conj=True):
    """superstable 1, 3, 9, … through the 1/3 satellites; first = period-1 centre, x0 its fixed point"""
    f, q = F; x, p = x0, first
    for j in range(1, 31): x, p = neutral(F, x, p, 1, mult*j/30 if j > 0 else 0)
    root = p; best = None
    for r in (.02, .05, .1, .2):                      # the period-3 centre next to the satellite root
        for k in range(24):
            try: c = newton(F, root + r*fabs(root-first)*4*W(k, 24), 3)
            except (ValueError, ZeroDivisionError, OverflowError): continue
            if primitive(F, c, 3) and (best is None or fabs(c-root) < fabs(best-root)): best = c
    s = [first, best]
    for d in (DELTA3, mp.conj(DELTA3)):
        t = list(s)
        try:
            for k in range(2, 8):
                step = (t[-1]-t[-2])/(d if k < 4 else (t[-2]-t[-3])/(t[-1]-t[-2])); near = []
                for m in ([1] if k > 2 else [1]+[1+mpf(e)/10*W(a, 6) for e in (1, 3) for a in range(6)]):
                    try: c = newton(F, t[-1]+m*step, 3**k, steps=14)
                    except (ValueError, ZeroDivisionError, OverflowError): continue
                    if primitive(F, c, 3**k) and fabs(c-t[-1]-step) < fabs(step): near.append(c)
                if not near: raise ValueError
                t.append(min(near, key=lambda c: fabs(c-t[-1]-step)))
                if k > 2 and abs(gaps(t)[-1]-complex(d)) > 3: raise ValueError
            r = gaps(t)
        except (ValueError, ZeroDivisionError, OverflowError): continue
        if abs(r[-1]-complex(d)) < .05: break
    else: print('no tripling cascade for', family, file=sys.stderr); return
    lim, err = limit(t); print(family, fixed, 'tripling', nstr(lim, 20), 'unc', nstr(err, 2), 'ratio', r[-1], file=sys.stderr)
    assert err < mpf(10)**-9
    side = 'lower' if r[-1].imag < 0 else 'upper'
    for g, label in ((lambda p: p, ''), (mp.conj, 'conjugate')):
        cls = 'quadratic-tripling-'+(side if not label else ('upper' if side == 'lower' else 'lower'))
        add(family, g(lim), 'accumulation', 'Period tripling accumulation'+(' · conjugate' if label else ''), base=1, repetition=3, center=center, universality=cls, criticalOrder=2, uncertainty=float(max(err, mpf(10)**-17)), levels=len(t)-1,
            status='verified numerical estimate', group='tripling', fixed=dict(fixed), counterpart=label or None, source='Computed: limit of '+str(len(t))+' superstable parameters 1 → 3 → 9 → … (50 digits); spacing ratio '+format(r[-1].real, '.5f')+' '+('−' if r[-1].imag < 0 else '+')+' '+format(abs(r[-1].imag), '.5f')+'i')
        for k, x in enumerate(t[:5]): add(family, g(x), 'superstable', 'P'+str(3**k), period=3**k, center=center, status='verified', group='tripling', fixed=dict(fixed), counterpart=label or None, source=SOLVED)
def exact(family, value, kind, name, why, **k): add(family, value, kind, name, status='exact', source=why, group='exact', **k)

# ---------- sine: f₋λ = −f_λ, so even iterates agree and an odd period p becomes 2p ----------
conj = (mp.conj, 'conjugate', lambda N: N)
odd = lambda N: 2*N if N % 2 else N
minus = (lambda p: -p, 'λ → −λ', odd)
minusconj = (lambda p: -mp.conj(p), 'λ → −λ̄', odd)
s0 = pi/2
s = cascade(SINE, s0, mpf('2.75')); real_family('sine', SINE, s, 2, center='k0', symmetries=[minus]); bifurcations('sine', SINE, s, symmetries=[minus])
w = scan(SINE, 3, mpf('2.73'), pi); t = cascade(SINE, w, w+mpf('.02'), base=3); real_family('sine', SINE, t, 2, base=3, center='k0', symmetries=[minus], show=4, name='Period-3 window')
for N in (5, 6):                                      # further windows on the real line, first of each period after the accumulation point
    r = scan(SINE, N, mpf('2.7194'), pi)
    if r: [add('sine', g*r, 'superstable', 'Window centre · P'+str(odd(N) if g < 0 else N), period=odd(N) if g < 0 else N, center='k0', status='verified', group='windows', window=True, counterpart='λ → −λ' if g < 0 else None, source=SOLVED) for g in (1, -1)]
tripling('sine', SINE, mpc(pi/2), mpc(pi/2), W(1, 3), center='k0')
for N in (2, 3): complex_centers('sine', SINE, (0, 4, 0, 3.2), N, center='k0', symmetries=[conj, minus, minusconj], inside=lambda p: fabs(p) < 4)
for k, n, nm in ((0, 1, 'λ = 1 · pitchfork at 0'), (1, 2, 'λ = −1 · period doubling at 0'), (1, 4, 'multiplier i at 0'), (3, 4, 'multiplier −i at 0'), (1, 3, 'multiplier e^(2πi/3) at 0'), (2, 3, 'multiplier e^(−2πi/3) at 0')):
    exact('sine', W(k, n), 'bifurcation', nm, 'Exact: f′(0) = λ', period=1, multiplier=[float(W(k, n).real), float(W(k, n).imag)], point={'re': 0, 'im': 0})
for g in (1, -1): exact('sine', g*pi, 'misiurewicz', ('−' if g < 0 else '')+'π · critical orbit ends on the repelling 0', 'Exact: f(π/2) = ±π and f(±π) = 0, multiplier ±π')

# ---------- symmetric cubic: f₋ₐ(iz) = −i fₐ(z), the same rule ----------
s = cascade(CUBIC, mpf(3)/2, mpf('2.4')); real_family('cubic', CUBIC, s, 2, symmetries=[(lambda p: -p, 'a → −a', odd)]); bifurcations('cubic', CUBIC, s, symmetries=[(lambda p: -p, 'a → −a', odd)])
end = 3*sqrt(3)/2; w = scan(CUBIC, 3, mpf('2.32'), end); t = cascade(CUBIC, w, w+mpf('.03'), base=3); real_family('cubic', CUBIC, t, 2, base=3, symmetries=[(lambda p: -p, 'a → −a', odd)], show=4, name='Period-3 window')
tripling('cubic', CUBIC, mpc('1.5'), J*sqrt(mpf('.5')), W(1, 3))
CS = [(mp.conj, 'conjugate', lambda N: N), (lambda p: -p, 'a → −a', odd), (lambda p: -mp.conj(p), 'a → −ā', odd)]
for N in (2, 3): complex_centers('cubic', CUBIC, (0, 3.2, 0, 2.6), N, symmetries=CS)
for v, k, nm, why in ((0, 'superstable', 'a = 0 · merged critical point, P1', 'Exact: z³, 0 is superattracting'), (1, 'bifurcation', 'a = 1 · pitchfork at 0', 'Exact: f′(0) = a'), (-1, 'bifurcation', 'a = −1 · period doubling at 0', 'Exact: f′(0) = a'),
        (end, 'misiurewicz', '3√3/2 · critical orbit ends on the repelling 0', 'Exact: f(q)² = −a and f(±√−a) = 0'), (-end, 'misiurewicz', '−3√3/2 · critical orbit ends on the repelling 0', 'Exact: f(q)² = −a and f(±√−a) = 0')):
    exact('cubic', mpf(v) if not isinstance(v, mpf) else v, k, nm, why, period=1 if k != 'misiurewicz' else None, multiplier=[v, 0] if k == 'bifurcation' else None, point={'re': 0, 'im': 0} if k == 'bifurcation' else None)

# ---------- zᵈ + c: c → ωc with ω^(d−1) = 1 is a conjugation z → ωz ----------
def rotations(k): return [(lambda p, j=j: p*W(j, k), 'rotation '+str(j)+'/'+str(k), lambda N: N) for j in range(1, k)]
even = {}
for d in range(3, 9):
    F = poly(d); fx = {'d': d}; sym = rotations(d-1)
    if d % 2 == 0:
        s = cascade(F, mpf(0), mpf(-2)); even[d] = s; real_family('multibrot', F, s, d, symmetries=sym, fixed=fx, show=8); bifurcations('multibrot', F, s, symmetries=sym, fixed=fx, count=5)
        stored = next((k for k in CLASSES['returnClasses'] if k['id'] == ORD(d)), None)
    for N in (1, 2, 3): complex_centers('multibrot', F, (-1.6, 1.6, -1.6, 1.6), N, fixed=fx, seeds=46, limit_count=70)
    for k, n, nm in ((0, 1, 'cusp · multiplier 1'), (1, 2, 'P1 → P2'), (1, 3, 'P1 → P3'), (2, 3, 'P1 → P3')):
        mu = W(k, n); z = (mu/d)**(mpf(1)/(d-1))
        for g, label, _ in [(lambda p: p, '', None)] + sym: exact('multibrot', g(z-z**d), 'bifurcation', nm, 'Exact: c = z − zᵈ with d·zᵈ⁻¹ equal to the multiplier', fixed=fx, period=1, multiplier=[float(mu.real), float(mu.imag)], counterpart=label or None)
# conj(z)ⁿ + c agrees with zⁿ + c on the real line, and c → ωc with ω^(n+1) = 1 is a conjugation
even[2] = cascade(poly(2), mpf(0), mpf(-2))
for n in range(2, 9):
    fx = {'n': n}; F = poly(n)
    if n % 2 == 0: real_family('anti', F, even[n], n, symmetries=rotations(n+1), fixed=fx, show=8, name='Real-slice doubling')
    exact('anti', 0, 'superstable', 'P1', 'Exact: 0 is fixed', fixed=fx, period=1, center='c0')
    for j in range(n+1): exact('anti', exp(J*pi*(2*j+1)/(n+1)), 'superstable', 'P2', 'Exact: c̄ⁿ = −c', fixed=fx, period=2, center='c0')
    if n == 2:
        t = cascade(F, scan(F, 3, mpf('-1.74'), mpf('-1.77')), mpf('-1.785'), base=3); real_family('anti', F, t, 2, base=3, symmetries=rotations(3), fixed=fx, show=4, name='Period-3 window')

# ---------- rational quadratic, real slice of the stored family parameters ----------
for b in ('0.1',):
    F = rational(mpf(b)); fx = {'b': {'re': float(b), 'im': 0}}
    s = cascade(F, mpf(0), mpf(-2)); real_family('rational', F, s, 2, fixed=fx); bifurcations('rational', F, s, fixed=fx)
    tripling('rational', F, mpc(0), mpc(0), W(1, 3), fixed=fx)
    for N in (2, 3, 4): complex_centers('rational', F, (-2.5, 1.5, -2, 2), N, fixed=fx)
    w = scan(F, 3, s[-1]-mpf('.05'), mpf('-2.4'))
    if w: t = cascade(F, w, w-mpf('.05'), base=3); t and real_family('rational', F, t, 2, base=3, fixed=fx, show=4, name='Period-3 window')

# ---------- McMullen, positive real λ: zⁿ + λ/zᵐ is unimodal on x > 0 ----------
for n in range(2, 6):
    for m in range(1, 6):
        F = mcm(n, m); fx = {'n': n, 'm': m}
        q = (mpf(m)/(n+m))**(mpf(1)/(n-1)); p1 = n*q**(n+m)/m      # f(q) = q ⇔ qⁿ⁻¹(1 + n/m) = 1
        assert fabs(ret(F, mpc(p1), 1)) < mpf(10)**-40
        try: s = cascade(F, p1, p1*mpf('.005'), n=3000, scanned=5 if n == 2 else 3)
        except (ValueError, ZeroDivisionError): s = None
        if s is None or abs(gaps(s)[-1]-4.6692) > .001: print('no real cascade', fx, file=sys.stderr); continue
        sym = [(lambda p, j=j: p*W(j*(m+1), n-1), 'rotation '+str(j)+'/'+str(n-1), lambda N: N) for j in range(1, n-1)]
        real_family('mcmullen', F, s, 2, fixed=fx, symmetries=sym if n == 3 or n > 3 else (), show=7)
        bifurcations('mcmullen', F, s, fixed=fx, symmetries=sym, count=5)

# ---------- elliptic: ℘ + c at the kernel's default scale, real c, minimum of ℘ at ω₁/2 ----------
for name, tau in (('square', J), ):
    f, q, wp, w1 = elliptic(tau); F = (f, q); fx = {'lattice': name, 'scale': 2, 'angle': 0}
    p1 = (q(0)-wp(q(0))).real; mp.dps = 30
    s = cascade(F, p1, p1-mpf('1.2'), levels=9, n=500); mp.dps = 50
    if s: real_family('elliptic', F, s, 2, fixed=fx, show=7); bifurcations('elliptic', F, s, fixed=fx, count=4)

# ---------- maps without a free critical orbit: exact landmarks only ----------
for k, n, nm in ((0, 1, 'λ = 1 · 0 becomes neutral'), (1, 2, 'λ = −1 · period doubling at 0'), (1, 4, 'multiplier i at 0'), (3, 4, 'multiplier −i at 0'), (1, 3, 'multiplier e^(2πi/3) at 0'), (2, 3, 'multiplier e^(−2πi/3) at 0')):
    exact('tangent', W(k, n), 'bifurcation', nm, 'Exact: f′(0) = λ', period=1, multiplier=[float(W(k, n).real), float(W(k, n).imag)], point={'re': 0, 'im': 0})
for k in (0, 1):
    for g in (1, -1): exact('tangent', g*J*(pi/2+k*pi), 'landmark', 'Virtual centre · asymptotic value at a pole', 'Exact: iλ = ∓(π/2 + kπ) is a pole of tan; not a superstable cycle')
exact('feignewton', 2, 'bifurcation', 'λ = 2 · multiplier −1 at the roots', 'Exact: the relaxed Newton map has multiplier 1 − λ at a simple root', period=1, multiplier=[-1, 0])
exact('exponential', exp(mpf(-1)), 'bifurcation', '1/e · saddle-node', 'Exact: fixed point 1 with multiplier 1', period=1, multiplier=[1, 0], point={'re': 1, 'im': 0})
exact('exponential', -exp(mpf(1)), 'bifurcation', '−e · P1 → P2', 'Exact: fixed point −1 with multiplier −1', period=1, multiplier=[-1, 0], point={'re': -1, 'im': 0})
for k, n in ((1, 3), (2, 3), (1, 4), (3, 4)):
    mu = W(k, n); exact('exponential', mu*exp(-mu), 'bifurcation', 'P1 → P'+str(n), 'Exact: λ = μe^(−μ), the fixed point μ has multiplier μ', period=1, multiplier=[float(mu.real), float(mu.imag)], point=num(mu))
for g in (1, -1): exact('exponential', g*2*pi*J, 'misiurewicz', ('' if g > 0 else '−')+'2πi · singular orbit is preperiodic', 'Exact: 0 → 2πi → 2πi, a repelling fixed point')

# ---------- Newton and Moonshine: published in the Lab before this library; kept digit for digit ----------
LEGACY = json.load(open(os.path.join(HERE, 'newton-moonshine.json')))
for r in LEGACY: OUT.append(r)

kinds = {'accumulation': 'acc', 'superstable': 'p', 'bifurcation': 'bif', 'misiurewicz': 'mis', 'landmark': 'lm'}; seen = {}
for r in OUT:
    if r['id']: continue
    base = '-'.join([r['family'], *(''.join(str(a)+str(b if not isinstance(b, dict) else b['re']) for a, b in r.get('fixed', {}).items()).split() or []), kinds[r['kind']]+str(r.get('period', r.get('base', '')))])
    if r['kind'] == 'accumulation':               # links, buttons and tests name these
        c = r.get('counterpart', ''); fx = ''.join(str(a)+(str(b) if not isinstance(b, dict) else str(b['re'])) for a, b in r.get('fixed', {}).items() if a not in ('scale', 'angle'))
        tail = '' if not c else '-conjugate' if c == 'conjugate' else '-'+c.replace('/', '-').replace(' ', '-') if c.startswith('rotation') else '-mirror'
        r['id'] = '-'.join(x for x in (r['family'], fx, r['group']) if x)+tail
    else: seen[base] = seen.get(base, 0)+1; r['id'] = (base+'-'+str(seen[base])).lower()
# Rotated McMullen copies: λ′ = ωᵐ⁺¹λ with ωⁿ⁻¹ = 1 is conjugate by z → ωz, so the returning critical point is ω·c0. Name it as the adapter
# does: c_j = |q|·exp(i(arg λ′ + 2πj)/(n+m)).
for r in OUT:
    if r['family'] != 'mcmullen' or not r.get('counterpart') or 'center' not in r: continue
    import cmath
    n, m = r['fixed']['n'], r['fixed']['m']; l = complex(r['value']['re'], r['value']['im']); u = l/abs(l)
    w = next(x for x in (cmath.exp(2j*cmath.pi*t/(n-1)) for t in range(n-1)) if abs(x**(m+1)-u) < 1e-9)
    r['center'] = 'c'+str(next(j for j in range(n+m) if abs(cmath.exp(1j*(cmath.phase(l)+2*cmath.pi*j)/(n+m))-w) < 1e-9))
OUT.extend(logarithmic_records())
OUT.extend(scale_study_records())
body = ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in OUT)
open(os.path.join(HERE, '..', 'important-parameters.js'), 'w').write("""/* Important parameters of the dynamical families: the single source for parameter-plane markers, magnets, the renormalization
   panel and the Julia Album. GENERATED by tools/generate.py; do not edit by hand. Fields are described in README.md.
   z² + c is not repeated here: its records stay in ../universality/classes.json and ../atlas/sources/combinatorial.json. */
(function(root,data){ if(typeof module==='object'&&module.exports)module.exports=data; else root.IMPORTANT_PARAMETERS=data; })(typeof globalThis!=='undefined'?globalThis:self,[
"""+body+"\n]);\n")
from collections import Counter
assert len({r['id'] for r in OUT}) == len(OUT), 'duplicate id'
print(len(OUT), Counter((r['family'], r['kind']) for r in OUT), file=sys.stderr)
