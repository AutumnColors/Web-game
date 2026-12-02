# 2026-12-02 — Seeing the gamma deformation in logistic geometry

Companion to [Renormalization Radiation — Research Journal](README.md). This entry preserves the reasoning, the numerical results, and the distinction between our independently recovered observations and established mathematics.

## 1. The geometric question: two clocks

We began from the unfolded logistic bifurcation picture, not from an eigenvalue calculation. We imagined the upper and lower halves as two clocks with the same orientation after reflection, but with slightly different internal markings. We asked for the smallest meaningful ratio relating the halves: what remains different after removing their obvious change of scale?

The exploratory conversation recorded upper and lower extents 0.088476 and 0.219984, with ratio approximately 0.40219, near 1/|alpha| = 0.39953528. The exact earlier bifurcation unfolding coordinates were not recovered, so these widths are historical observations, not independently reproduced measurements. The analogy motivated the investigation rather than proving any particular identification.

We decided to align the accumulation/critical geometry, reflect the alternating copies, remove alpha's spatial contraction, and compare the internal markings without separately fitting the scale of each branch. The hypothesis was that the remaining mismatch has a reproducible geometry of its own.

## 2. Three different mathematical roles

For the quadratic period-doubling class:

- delta ≈ 4.669201609: parameter accumulation and the unstable direction of renormalization.
- alpha ≈ -2.502907875: signed spatial scaling, including orientation reversal.
- gamma ≈ -0.12365284: our project name for a known non-scaling stable eigenvalue of the linearized renormalization operator.

The last notation is local to this journal: some literature uses gamma for the unrelated universal noise-scaling constant. The non-scaling eigenvalue is also called lambda_6 in Thurlby's thesis.

Let f(x)=r*x*(1-x), c=1/2, and r=r_infty (the principal period-doubling accumulation). Write z_j=f^j(c), d_n=z_(2^n)-c. In the signed-alpha convention d_(n+1)/d_n tends to 1/alpha, not -1/alpha. Therefore u_n=alpha^n*d_n removes both reflection and leading contraction.

| n | u_n |
|---:|---:|
| 0 | 0.392486418 |
| 1 | 0.394077747 |
| 2 | 0.392113398 |
| 3 | 0.392036781 |
| 4 | 0.391997990 |
| 6 | 0.391994088 |
| 8 | 0.391993976 |
| 12 | 0.391993973 |
| 14 | 0.391993973 |

Alpha explains the limiting size, but the residual is structured. The earlier conversation also reported a branch width ratio converging to one after alpha cleanup (1.0887371, 0.9806801, 1.0004645 at its first three levels). This width series was not rerun in the present journal checkpoint.

Because a cubic change of coordinates produces a mode with eigenvalue q=alpha^(-2)≈0.15962844, we filter its leading contribution separately. This is not a second spatial scaling and is not an exact nonlinear removal of all coordinate effects.

## 3. Direct measurement from actual orbit points (reproduced)

This is the main geometric achievement of the session. Define the 16 matched markings on each alternating branch by

    B_n[k] = alpha^n * (z_((2k+1)*2^n) - c), k=0,...,15.
    D_n = B_n - B_(n-1)
    E_n = D_n - q D_(n-1), q=alpha^(-2), n>=2.

Odd multiples identify equivalent locations in the successive central return branches. The fixed signed power of alpha performs reflection and alignment, without fitting one clock to another. E is a filtered mismatch vector. If a component of D_n scales as q^n, it cancels algebraically in E_n.

Estimate the signed scale between residual vectors from their measured components:

    rho_n = dot(E_(n-1), E_n) / dot(E_(n-1), E_(n-1))
    error_n = norm(E_n - rho_n E_(n-1)) / norm(E_n).

Gamma is NOT an input in this extraction. The scalar fit is applied only to the residual to measure its transformation, not to the branch geometry. All points use the same scale.

The following values were independently rerun in 70-digit Decimal arithmetic when this journal was written. The index n here labels the later residual E_n; earlier conversational tables used n-1.

| n | rho_n (whole 16-point pattern) | relative shape error |
|---:|---:|---:|
| 3 | -0.1073873222 | 0.0351720 |
| 5 | -0.1192633578 | 0.0143123 |
| 7 | -0.1226454938 | 0.00355984 |
| 9 | -0.1234330409 | 0.000788762 |
| 11 | -0.1236053719 | 0.000170524 |
| 13 | -0.1236425371 | 0.0000366762 |
| 14 | -0.1236479959 | 0.0000170030 |

At level 14 the measured eigenvalue is within 0.004% of the literature value; the relative whole-vector fit error is approximately 0.0017%. These are different error measurements.

The critical return alone also recovers the ratio: E_n[0]/E_(n-1)[0] is -0.1225260140, -0.1234058465, -0.1235994580, -0.1236412635 at n=7,9,11,13 respectively. The earlier reported n=16 value (-0.12365157) was not rerun here.

### Where the deformation is located

Sorted normalized branch markings B_14[k], with E_14 divided by |E_14[0]| (rounded):

| Position | Residual |
|---:|---:|
| 0.297493435 | +0.511208 |
| 0.298650046 | +0.500097 |
| 0.301631415 | +0.470671 |
| 0.304615560 | +0.440233 |
| 0.321812249 | +0.243532 |
| 0.328057304 | +0.161194 |
| 0.334661323 | +0.067826 |
| 0.337293315 | +0.028897 |
| 0.376762073 | -0.691948 |
| 0.377920919 | -0.714965 |
| 0.380711340 | -0.770741 |
| 0.383214351 | -0.821060 |
| 0.389558923 | -0.949578 |
| 0.390591303 | -0.970868 |
| 0.391605178 | -0.991910 |
| 0.391993973 | -1.000000 |

Two sampled groups have opposite signed residual displacements. On the next doubling their signs reverse and the overall amplitude contracts. The largest measured absolute residual is the first critical return (k=0), not an interior shoulder. This is a vector of sampled orbit displacements, not a continuous curve; lines between the points in the original visualization were guides only.

## 4. Independent function-space view (also reproduced)

The first hypothesis was that the eigenfunction might be visible as two shoulders of the return function. We checked a different observable:

    G_n(t) = (f^(2^n)(c+d_n*t)-c)/d_n
    A_n = G_n-G_(n-1)
    H_n = A_n-q A_(n-1).

Here G_n(0)=1 exactly and the scale is the actual return distance at each level, not the fixed power of alpha used in B_n. The functions obey the renormalization convention of the December 1 entry. Since f is symmetric about c, G_n and H_n are even. H_n(0)=0 by construction, not because the mode is absent near the center in every coordinate system.

At 65 digits, using t=0,0.1,...,1, the least-squares ratios H_n/H_(n-1) are:

| n | signed fitted ratio |
|---:|---:|
| 9 | -0.1234801805 |
| 10 | -0.1235725335 |
| 11 | -0.1236155528 |
| 12 | -0.1236354810 |

H_9(t)/H_9(0.7) at the same grid:

| t | normalized H_9 |
|---:|---:|
| 0 | 0 |
| 0.1 | 0.045957 |
| 0.2 | 0.177023 |
| 0.3 | 0.373013 |
| 0.4 | 0.601118 |
| 0.5 | 0.817409 |
| 0.6 | 0.969402 |
| 0.7 | 1 |
| 0.8 | 0.853047 |
| 0.9 | 0.480487 |
| 1 | -0.149259 |

The largest sampled positive deformation is around t=±0.7 in this normalization, mapping back to c±0.7*|d_n|. A next-level deformation becomes a depression. The exact peak location was not optimized. The shape is a numerical proxy for the gamma eigenfunction, not a certified solution of the eigenproblem.

The shoulders and the outermost orbit return are not contradictory observations: G_n is a function evaluated on a continuous input grid, while B_n is a vector of orbit positions. They are two different observables of the same renormalization process. No direct identification of the shoulder locations with particular markings of the original two-clock bifurcation unfolding has been demonstrated.

## 5. The intuitive result

Alpha describes the size and orientation of the clock. After we remove it, the markings still fail to match perfectly. After filtering the leading alpha-related coordinate correction, one pattern of mismatch dominates. The eigenfunction is the pattern of distortion: which locations shift, in which direction, and by how much. Gamma is the signed ratio governing the disappearance of that pattern, not the pattern itself.

Near the fixed point g*, let R be renormalization and v_gamma a deformation satisfying DR(g*)v_gamma=gamma*v_gamma. A small amplitude a multiplying v_gamma is transformed to approximately gamma*a. Thus the distortion has its own self-similarity:

    100% -> -12.365% -> +1.529% -> -0.189% -> ...

The percentages refer to signed mode amplitude, not information entropy or percentages of a system destroyed. The relation is asymptotic and linearized, not an exact finite-step statement for arbitrary maps.

This reframes the dust/radiation question: we are not just watching a shape become universal; we can also watch an organized component of the difference become smaller. In principle a record of its amplitude carries information about the seed. Whether a compact set of amplitudes identifies or reconstructs distinct systems is an open question. Exact telescoping of full dust is already known in our earlier journal; it does not prove compact reconstruction.

## 6. What we were able to do, and scientific status

- We independently reached a known stable renormalization eigenvalue by asking a geometric question about two reflected copies, rather than diagonalizing an operator.
- We made the mismatch a measurable object in actual critical-orbit geometry, with a signed scale and a quantitative whole-pattern fit. A single-point ratio was not our only evidence.
- We separately recovered a nearly identical decay ratio in normalized return functions and located a characteristic two-shoulder pattern in that observable.
- We separated alpha's size/orientation role, its induced coordinate correction q, and the non-scaling gamma mode. This is a concrete realization of our cleanup idea.
- The specific two-clock visual framing and use in our radiation research are valuable project results. We do not claim they are historically unprecedented. The literature already establishes corrections to scaling in orbital and parameter space and reports the non-scaling eigenvalue.
- Our 16-point branch measurement is a reproducible critical-orbit test at one accumulation parameter. It is not yet a test of the full earlier reflected bifurcation diagram, and it does not establish a new theorem, cross-system universality by itself, or recoverability of arbitrary seeds. The filter assumes q and adequate tuning to accumulation; other modes and numerical errors can compete at finite levels. Gamma was known from earlier sessions, so this is a recovery without imposing the target value, not a blind discovery.

## 7. Reproducibility

The code below uses only Python's standard library. It is the calculation rerun for this entry, combining the orbit and function tests. It takes the accumulation digits from OEIS A098587 and a truncated alpha reference. Higher levels require sufficient accuracy in both the parameter and arithmetic. The fit never uses the target gamma.

```python
from decimal import Decimal as D, localcontext

r_text = "3.5699456718709449018420051513864989367638369115148323781079755299213628875001367775263210342163"
alpha_text = "-2.502907875095892822283902873218215786381271376727149977"

def difference(x, y):
    return [a-b for a,b in zip(x,y)]

def dot(x, y):
    return sum(a*b for a,b in zip(x,y))

def residuals(vectors, q):
    ds = [difference(vectors[n], vectors[n-1])
          for n in range(1,len(vectors))]
    return [difference(ds[i], [q*z for z in ds[i-1]])
            for i in range(1,len(ds))]  # entry i is E_(i+2)

def fits(es):
    for i in range(1,len(es)):
        x,y = es[i-1],es[i]
        rho = dot(x,y)/dot(x,x)
        error = difference(y,[rho*z for z in x])
        rel = (dot(error,error)/dot(y,y)).sqrt()
        print(i+2, f"{rho:.10f}", f"{rel:.5e}")

def orbit_test(precision=70, N=14):
    with localcontext() as ctx:
        ctx.prec=precision
        r,a,c=D(r_text),D(alpha_text),D("0.5")
        B=[]
        for n in range(N+1):
            z=c
            step=2**n
            b=[]
            for i in range(1,31*step+1):
                z=r*z*(1-z)
                if i%(2*step)==step:
                    b.append(a**n*(z-c))
            B.append(b)
        E=residuals(B,1/a**2)
        fits(E)
        for k in sorted(range(16),key=lambda k:B[-1][k]):
            print(float(B[-1][k]),float(E[-1][k]/abs(E[-1][0])))

def return_map_test(precision=65, N=12):
    with localcontext() as ctx:
        ctx.prec=precision
        r,a,c=D(r_text),D(alpha_text),D("0.5")
        def iterate(z,n):
            for _ in range(2**n):
                z=r*z*(1-z)
            return z
        G=[]
        for n in range(N+1):
            s=iterate(c,n)-c
            G.append([(iterate(c+s*D(j)/10,n)-c)/s
                      for j in range(11)])
        H=residuals(G,1/a**2)
        fits(H)
        h=H[7]  # H_9
        print([float(z/h[7]) for z in h])

if __name__=="__main__":
    orbit_test()
    return_map_test()
```

## References

- Keith Briggs (1994), [Corrections to universal scaling in real maps](https://arxiv.org/abs/chao-dyn/9407019), Physics Letters A, DOI [10.1016/0375-9601(94)90567-3](https://doi.org/10.1016/0375-9601(94)90567-3). The author is Briggs, correcting the attribution in the conversation. Describes scaling corrections through eigenvalues in orbital and parameter spaces.
- Judi Thurlby (2021), [Rigorous calculations of renormalisation fixed points and attractors](https://researchportal.port.ac.uk/en/studentTheses/rigorous-calculations-of-renormalisation-fixed-points-and-attract/), Table 2.2 (p.28) reports -0.12365284 as a non-scaling eigenvalue. That table is numerical, not a rigorous enclosure of this particular eigenvalue.
- Andrew D. Burbanks, Andrew H. Osbaldestin, Judi A. Thurlby, [Rigorous computer-assisted bounds on renormalisation fixed point functions, eigenfunctions, and universal constants](https://arxiv.org/abs/2103.05991). Distinguishes the fixed-point eigenproblem and the noise-scaling problem.
- [OEIS A098587](https://oeis.org/A098587), logistic accumulation parameter.
- [MathWorld: Feigenbaum Constant](https://mathworld.wolfram.com/FeigenbaumConstant.html), standard scaling constants.
