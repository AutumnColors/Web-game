"""Character tables for the alternating tiles A7-A12 and every Lie-type member shown in the periodic table.

Usage: python3 -I tools/chartable_members.py <ctbllib data dir> explore/simple-groups/chartables [--max-classes 500]

Walks the same members the page lists (each Lie tile: ranks as in FAM, first 8 admissible field sizes q),
computes each member's order with the page's formula, and looks for an ordinary table in CTblLib under the
standard ATLAS name (L_n(q), U_n(q), S_2n(q), O_2n+1(q), O_2n^±(q), G2(q), F4(q), E6(q), Sz(q), R(q), 2F4(q),
3D4(q), 2E6(q)), following CTblLib's ALN aliases (so L2(4) and L2(5) both land on A5, B2(3) on U4(2), ...).
A member is accepted only if the library table's group order equals the computed order. Accepted tables are
converted with chartable_convert.convert (same checks: square, sum of squared degrees = |G|, every row norm 1).

Prints the two maps to paste into explore/simple-groups/index.html:
  CT_LIE   member key 'fid:n:q' -> table id
  CT_LIE_K table id -> number of classes (Lie tables only; alternating ones go into CT_K)
Members without a library table are listed at the end; nobody has published those tables explicitly.
"""
import sys, re, json, math, runpy, os
from math import gcd

DATA, OUT = sys.argv[1], sys.argv[2]
MAXC = int(sys.argv[sys.argv.index('--max-classes') + 1]) if '--max-classes' in sys.argv else 500
# chartable_convert reads argv[1:3] (data dir, output dir) when loaded, which are the same two arguments here
conv = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chartable_convert.py'), run_name='lib')
TEXT = conv['TEXT']

MOT, ALN = {}, {}
for t in TEXT.values():
    for m in re.finditer(r'^MOT\("([^"]+)",\s*\[(?:\s*"(?:[^"\\]|\\.)*"\s*,?)*\s*\]\s*,\s*\[\s*([\d\\\n]+)', t, re.M):
        MOT[m.group(1)] = int(re.sub(r'\D', '', m.group(2)))
    for m in re.finditer(r'^ALN\("([^"]+)",\s*\[(.*?)\]\);', t, re.M | re.S):
        for a in re.findall(r'"([^"]+)"', m.group(2)): ALN[a] = m.group(1)

def prime_power(q):
    p = next(p for p in range(2, q + 1) if q % p == 0)
    while q % p == 0: q //= p
    return q == 1
Mt = lambda k: (k, -1); Pt = lambda k: (k, 1)
FAM = {  # mirrors FAM in index.html: N, order terms, g = |centre| divisor, excluded (n, q), ATLAS names
 'A': dict(nmin=1, N=lambda n: n*(n+1)//2, t=lambda n: [Mt(i+1) for i in range(1, n+1)], g=lambda n, q: gcd(n+1, q-1), x=lambda n, q: n == 1 and q <= 3, nm=lambda n, q: [f'L{n+1}({q})']),
 'B': dict(nmin=2, N=lambda n: n*n, t=lambda n: [Mt(2*i) for i in range(1, n+1)], g=lambda n, q: gcd(2, q-1), x=lambda n, q: n == 2 and q == 2, nm=lambda n, q: [f'O{2*n+1}({q})', f'S{2*n}({q})']),
 'C': dict(nmin=3, N=lambda n: n*n, t=lambda n: [Mt(2*i) for i in range(1, n+1)], g=lambda n, q: gcd(2, q-1), x=lambda n, q: False, nm=lambda n, q: [f'S{2*n}({q})']),
 'D': dict(nmin=4, N=lambda n: n*(n-1), t=lambda n: [Mt(n)] + [Mt(2*i) for i in range(1, n)], g=lambda n, q: gcd(4, q**n-1), x=lambda n, q: False, nm=lambda n, q: [f'O{2*n}+({q})']),
 '2A': dict(nmin=2, N=lambda n: n*(n+1)//2, t=lambda n: [Mt(i+1) if (i+1) % 2 == 0 else Pt(i+1) for i in range(1, n+1)], g=lambda n, q: gcd(n+1, q+1), x=lambda n, q: n == 2 and q == 2, nm=lambda n, q: [f'U{n+1}({q})']),
 '2D': dict(nmin=4, N=lambda n: n*(n-1), t=lambda n: [Pt(n)] + [Mt(2*i) for i in range(1, n)], g=lambda n, q: gcd(4, q**n+1), x=lambda n, q: False, nm=lambda n, q: [f'O{2*n}-({q})']),
 'G2': dict(rank=2, N=lambda n: 6, t=lambda n: [Mt(6), Mt(2)], g=lambda n, q: 1, x=lambda n, q: q == 2, nm=lambda n, q: [f'G2({q})']),
 'F4': dict(rank=4, N=lambda n: 24, t=lambda n: [Mt(12), Mt(8), Mt(6), Mt(2)], g=lambda n, q: 1, x=lambda n, q: False, nm=lambda n, q: [f'F4({q})']),
 'E6': dict(rank=6, N=lambda n: 36, t=lambda n: [Mt(k) for k in (12, 9, 8, 6, 5, 2)], g=lambda n, q: gcd(3, q-1), x=lambda n, q: False, nm=lambda n, q: [f'E6({q})']),
 'E7': dict(rank=7, N=lambda n: 63, t=lambda n: [Mt(k) for k in (18, 14, 12, 10, 8, 6, 2)], g=lambda n, q: gcd(2, q-1), x=lambda n, q: False, nm=lambda n, q: [f'E7({q})']),
 'E8': dict(rank=8, N=lambda n: 120, t=lambda n: [Mt(k) for k in (30, 24, 20, 18, 14, 12, 8, 2)], g=lambda n, q: 1, x=lambda n, q: False, nm=lambda n, q: [f'E8({q})']),
 '2B2': dict(rank=2, odd=2, N=lambda n: 2, t=lambda n: [Pt(2), Mt(1)], g=lambda n, q: 1, x=lambda n, q: False, nm=lambda n, q: [f'Sz({q})']),
 '2G2': dict(rank=2, odd=3, N=lambda n: 3, t=lambda n: [Pt(3), Mt(1)], g=lambda n, q: 1, x=lambda n, q: False, nm=lambda n, q: [f'R({q})']),
 '2F4': dict(rank=4, odd=2, N=lambda n: 12, t=lambda n: [Pt(6), Mt(4), Pt(3), Mt(1)], g=lambda n, q: 1, x=lambda n, q: False, nm=lambda n, q: [f'2F4({q})']),
 '3D4': dict(rank=4, N=lambda n: 12, t=lambda n: ['T', Mt(6), Mt(2)], g=lambda n, q: 1, x=lambda n, q: False, nm=lambda n, q: [f'3D4({q})']),
 '2E6': dict(rank=6, N=lambda n: 36, t=lambda n: [Mt(12), Pt(9), Mt(8), Mt(6), Pt(5), Mt(2)], g=lambda n, q: gcd(3, q+1), x=lambda n, q: False, nm=lambda n, q: [f'2E6({q})']),
}
def order(f, n, q):
    r = q ** f['N'](n)
    for t in f['t'](n): r *= (q**8 + q**4 + 1) if t == 'T' else q**t[0] + t[1]
    return r // f['g'](n, q)
def qs(f):
    if 'odd' in f:
        k = 3
        while True: yield f['odd'] ** k; k += 2
    q = 2
    while True:
        if prime_power(q): yield q
        q += 1
def table_id(name):
    m = re.fullmatch(r'A(\d+)', name)
    if m: return 'alt' + m.group(1)
    return re.sub(r'[()]', '', name.replace('(', '_')).replace('+', 'p').replace('-', 'm').replace("'", '')

made, ct_lie, lie_k, alt_k, missing, too_big = {}, {}, {}, {}, [], []
def make(name):
    i = table_id(name)
    if i not in made:
        if os.path.exists(f'{OUT}/{i}.json'):
            made[i] = len(json.load(open(f'{OUT}/{i}.json'))['classes'])
        else:
            made[i] = conv['convert'](name, i)[0]
            print(f'  {name:10} -> {i}.json  {made[i]} classes', file=sys.stderr)
    return i, made[i]
for n in range(7, 13):
    i, k = make(f'A{n}'); alt_k[i] = k
for fid, f in FAM.items():
    for n in ([f['rank']] if 'rank' in f else range(f['nmin'], 9)):
        count = 0
        for q in qs(f):
            if f['x'](n, q): continue
            count += 1
            o, key = order(f, n, q), f'{fid}:{n}:{q}'
            hit = None
            for nm in f['nm'](n, q):
                r = nm if nm in MOT else ALN.get(nm)
                if r in MOT and MOT[r] == o: hit = r; break
            if not hit: missing.append(key)
            else:
                text = conv['block'](hit)
                k = len(conv['parse_mot'](hit)[1])
                if k > MAXC: too_big.append((key, hit, k))
                else:
                    i, k = make(hit); ct_lie[key] = i
                    if not i.startswith('alt'): lie_k[i] = k
            if count >= 8: break
print('const CT_ALT_K =', json.dumps(alt_k, separators=(', ', ': ')).replace('"', ''))
print('const CT_LIE =', json.dumps(ct_lie, separators=(', ', ': ')).replace('"', "'"))
print('const CT_LIE_K =', json.dumps(lie_k, separators=(', ', ': ')).replace('"', "'"))
print(f'// over {MAXC} classes, not drawn: ' + ', '.join(f'{h} ({k})' for _, h, k in too_big))
print(f'// {len(missing)} members without a CTblLib table: ' + ' '.join(missing))
