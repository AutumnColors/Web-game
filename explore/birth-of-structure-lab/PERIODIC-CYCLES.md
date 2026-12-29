# Periodic Cycles overlay
In a native Cartesian Julia view of (f(z)=z^d+c), open Layers → Periodic Cycles.
The same independent switch appears in the Path Finder's native Julia player,
including its satellite player. The layer is off initially and remains independent
of base measurements, important points, and camera/parameter motion.

- Filled green circles: attracting. Pink rings: repelling. Amber squares:
  numerically near-neutral (multiplier modulus within 10⁻⁶ of one).
- Each cycle is grouped up to cyclic permutation and marked with its primitive
  period and multiplier modulus; filters show individual periods or stability
  classes. The details list includes the complex multiplier.
- Auto searches low periods, divisors of the verified attracting period, and
  the bound Path Finder's multiplicative period clock (up to P64). The
  periodic roots at each current parameter are solved independently, not
  presumed to inherit stability or identity from the path.
- The existing attracting-cycle detector supplies a seed, the Attachment
  Finder jet evaluates a return and its complex derivative, and a bounded
  Newton search discovers additional cycles. Quadratic period 1 and 2 use
  their exact algebraic formulas. Every accepted cycle is checked for closure,
  proper-divisor returns and multiplier consistency at every phase.
- The numerical inventory is **not exhaustive** (especially for high periods,
  high degree, near bifurcations, and high repelling multipliers). A missing
  cycle is unresolved, not evidence of nonexistence. Coalescing higher-period
  roots near multiplier one are refused rather than counted twice.
- Search uses a bounded worker and exact parameter-keyed cache. A previous
  parameter's markers are never drawn for the current parameter.
- Integer degrees 2–64, primitive periods 1–64, native Cartesian coordinates.
  Normalized return maps and nonholomorphic degree lenses are deliberately
  unsupported: their periods and coordinates have different interpretations.
