"""Exact principal-log family landmarks; independently evaluated at 50 digits."""
from mpmath import mp, pi, exp, sqrt, sin, log, cos, nstr, lambertw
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
        # These two control families keep the sine out of the map.
        def xy(z):
            z=mp.mpc(z)
            return dict(re=float(z.real),im=float(z.imag))
        def decimal(z):
            z=mp.mpc(z)
            return [nstr(v,25) if v else '0' for v in (z.real,z.imag)]
        def control(family, key, c, name, source, q=None, mu=None):
            r=dict(id=family+'-'+key,family=family,value=xy(c),decimal=decimal(c),kind='superstable' if q is not None and mu==0 else 'landmark',name=name,status='exact',source=source,group='exact')
            if q is not None:
                w=log(q)
                assert abs((w if family=='logarithm' else w*w)+c-q)<mp.mpf('1e-45')
                derivative=(1 if family=='logarithm' else 2*w)/q
                assert abs(derivative-mu)<mp.mpf('1e-45')
                r.update(period=1,point=xy(q),multiplier=list(xy(mu).values()))
            out.append(r)
        for f in ('logarithm','logsquared'):
            control(f,'zero',0,'c = 0 · probe 1 maps to branch point','Exact: f(1) = 0, where Log is undefined.')
        control('logarithm','neutral-one',1,'c = 1 · neutral fixed point 1','Exact: f(1) = 1 and f′(1) = 1.',1,1)
        control('logarithm','attracting-two',2-log(2),'Attracting fixed point 2 · c = 2 − Log 2','Exact: multiplier 1/2.',2,mp.mpf('0.5'))
        control('logarithm','repelling-half',mp.mpf('0.5')+log(2),'Repelling fixed point 1/2 · c = 1/2 + Log 2','Exact: multiplier 2.',mp.mpf('0.5'),2)
        for sign in (1,-1):
            q=sign*mp.j
            control('logarithm','neutral-'+('i' if sign==1 else 'minus-i'),q-log(q),'Neutral fixed point '+('i' if sign==1 else '−i'),'Exact: c = q − Log q; multiplier 1/q.',q,1/q)
        control('logsquared','superstable-one',1,'c = 1 · superattracting fixed point 1','Exact: Log 1 = 0, so f(1) = 1 and f′(1) = 0.',1,0)
        for q,key,name in [(mp.mpf(2),'attracting-two','Attracting fixed point 2'),(mp.e,'attracting-e','Attracting fixed point e')]:
            control('logsquared',key,q-log(q)**2,name,'Exact: c = q − (Log q)²; multiplier 2 Log(q)/q.',q,2*log(q)/q)
        q=2*lambertw(mp.mpf('0.5'))
        control('logsquared','flip',q-log(q)**2,'Neutral fixed point · multiplier −1','Exact: q = 2 W(1/2), so 2 Log(q)/q = −1.',q,-1)
    return out
