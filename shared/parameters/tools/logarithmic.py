"""Exact principal-log family landmarks; independently evaluated at 50 digits."""
from mpmath import mp, pi, exp, sqrt, sin, log, cos, nstr
def records():
    out=[]
    with mp.workdps(50):
        def add(family, key, c, name, source, q=None):
            kind='landmark' if q is None else 'superstable'
            r=dict(id=family+'-'+key,family=family,value=dict(re=float(c),im=0),decimal=[nstr(c,25) if c else '0','0'],kind=kind,name=name,status='exact',source=source,group='exact')
            if q is not None:
                w=log(q)**(2 if family=='logchirp' else 1)
                assert abs(sin(w)+c-q)<mp.mpf('1e-45')
                assert abs(cos(w)*(2*log(q) if family=='logchirp' else 1)/q)<mp.mpf('1e-45')
                r.update(period=1,point=dict(re=float(q),im=0),multiplier=[0,0])
            out.append(r)
        for f in ('logsine','logchirp'):
            add(f,'zero',0,'c = 0 · 1 returns to branch point','Exact: the distinguished value 1 maps to 0, where Log is undefined.')
            add(f,'minus-one',-1,'c = −1 · critical value at branch point','Exact: c + 1 = 0.')
            if f=='logsine':
                add(f,'plus-one',1,'c = 1 · critical value at branch point','Exact: c − 1 = 0.')
                for k in (-2,-1,0):
                    q=exp(pi/2+k*pi); c=q-(-1)**k
                    add(f,'fixed-'+str(k+2),c,'Superattracting fixed point q = exp('+ { -2:'−3π/2',-1:'−π/2',0:'π/2'}[k]+')','Exact: c = q − sin(Log q), cos(Log q) = 0.',q)
            else:
                add(f,'plus-one',1,'c = 1 · superattracting fixed point 1; c − 1 = 0','Exact: Log 1 = 0, so f(1) = 1 and f′(1) = 0; another critical value is 0.',mp.mpf(1))
                for k in (0,1):
                    q=exp(-sqrt(pi/2+k*pi)); c=q-(-1)**k
                    add(f,'fixed-'+str(k),c,'Superattracting fixed point q = exp(−√('+('π/2' if k==0 else '3π/2')+'))','Exact: c = q − sin((Log q)²), cos((Log q)²) = 0.',q)
    return out
