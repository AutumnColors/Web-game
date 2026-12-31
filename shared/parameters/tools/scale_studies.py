"""Scale-study landmarks: high-precision independent evaluation, not a renormalizability claim."""
from mpmath import mp, sin, log, exp, sqrt, pi, diff, findroot, nstr
import json
from pathlib import Path

FAMILIES = ('competinglogs', 'breathingchirp', 'inversechirp', 'exponentialchirp', 'scalecollision')

def records():
    out = []
    with mp.workdps(65):
        maps = [
            lambda z: sin(log(z)) + sin(sqrt(2)*log(z)),
            lambda z: sin(log(z)*sin(log(z))),
            lambda z: sin(1/z),
            lambda z: sin(exp(1/z)),
            lambda z: sin(log(z))*sin(1/z),
        ]
        roots = [
            [(findroot(lambda q: diff(maps[0],q), (.27,.29)), False),
             (findroot(lambda q: diff(maps[0],q), (3.4,3.6)), False)],
            [(exp(-pi/2), True), (exp(pi/2), True)],
            [(2/pi, True), (2/(3*pi), True)],
            [(1/log(pi/2), True), (1/log(3*pi/2), True)],
            [(findroot(lambda q: diff(maps[4],q), (.47,.49)), False),
             (findroot(lambda q: diff(maps[4],q), (2.2,2.3)), False)]
        ]
        for family,g,qs in zip(FAMILIES,maps,roots):
            def add(key, c, name, status, source, q=None, critical=False):
                r = dict(id=family+'-'+key,family=family,value=dict(re=float(c),im=0),
                         decimal=[nstr(c,55) if c else '0','0'],
                         kind='superstable' if critical and status=='exact' else 'landmark',
                         name=name,status=status,source=source,group=status)
                if q is not None:
                    assert abs(g(q)+c-q)<mp.mpf('1e-55')
                    mu=diff(g,q)
                    if critical:
                        assert abs(mu)<mp.mpf('1e-55')
                        mu=mp.mpf(0)
                    r.update(point=dict(re=float(q),im=0),multiplier=[float(mu),0],period=1)
                out.append(r)
            add('singular-hit',-g(1),'Probe 1 maps to singularity 0','exact','c = −g(1), so f(1) = 0.')
            add('fixed-one',1-g(1),'Fixed point z = 1','exact','c = 1 − g(1), so f(1) = 1.',mp.mpf(1))
            for k,(q,exact) in enumerate(qs):
                add('critical-'+str(k),q-g(q),'Superattracting fixed point q ≈ '+nstr(q,8),
                    'exact' if exact else 'verified',
                    'c = q − g(q), g′(q) = 0. '+('Closed-form q.' if exact else 'Numerical real critical root, checked at 65 digits.'),q,True)
    return out

if __name__=='__main__':
    here=Path(__file__).resolve().parent
    target=here.parent/'important-parameters.js'
    prefix,rows=target.read_text().split('self,[\n',1)
    existing=json.loads('['+rows.rsplit('\n]);',1)[0]+']')
    generated=records()
    rows=[r for r in existing if r['family'] not in FAMILIES]+generated
    target.write_text(prefix+'self,[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows)+'\n]);\n')
    target=here.parent.parent/'atlas'/'sources'/'family-presets.json'
    text=target.read_text()
    lines=[l for l in text.splitlines() if not any('"id":"'+i+'-' in l for i in FAMILIES)]
    presets=[]
    for r in generated:
        p=dict(id=r['id']+'-view',family=r['family'],name=r['name'],params={'c':r['value']},layer='waves',tags=['scale study','comparison'])
        if 'point' in r:
            p['classification']=dict(label=r['name'],status='exact' if r['status']=='exact' else 'numerical')
            p['check']=dict(type='cycle',points=[r['point']],multiplier=dict(re=r['multiplier'][0],im=0))
        presets.append('  '+json.dumps(p,ensure_ascii=False,separators=(',',':'))+',')
    at=next(i for i,l in enumerate(lines) if '"entries": [' in l)+1
    lines[at:at]=presets
    target.write_text('\n'.join(lines)+'\n')
