#!/usr/bin/env python3
"""Export exact noninteger ordinary character spectra from GAP/CTblLib.
Run from repo root: python3 tools/export-family-characters.py --family 2A
The source dictionary is independent of the browser; output is a spectrum
cache, not a replacement for complete character matrices.
"""
import argparse
import cmath
from fractions import Fraction
import json
import math
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "explore/simple-groups/family-character-sources.json"
DEST = ROOT / "explore/simple-groups/family-spectra"

def gap_program(member, family, max_classes):
    names = json.dumps(member["gapCandidates"])
    q = member["q"]
    generic = member["generic"]
    # Avoid specializing generic families at huge parameters.
    fallback = "t := fail;"
    if q <= 128:
        if generic == "PSL":
            fallback = f't := CharacterTable("PSL", 2, {q});'
        elif generic == "Suzuki":
            fallback = f't := CharacterTable("Suzuki", {q});'
        elif generic == "SU quotient":
            fallback = (f't := CharacterTable("SU", 3, {q});\n'
                        'if t <> fail and Size(t) <> expected then\n'
                        '  t := CharacterTableFactorGroup(t, ClassPositionsOfCenter(t));\nfi;')
    return f'''
if LoadPackage("ctbllib") = fail then
  Print("@@STATUS\\tmissing-package\\n"); QUIT_GAP(2);
fi;
expected := {member["order"]};;
t := fail;;
for name in {names} do
  candidate := CharacterTable(name);;
  if candidate <> fail and Size(candidate) = expected then
    t := candidate;; break;
  fi;
od;
if t = fail then {fallback} fi;
if t = fail or Size(t) <> expected then
  Print("@@STATUS\\tunavailable\\n"); QUIT_GAP(0);
fi;
n := Length(SizesCentralizers(t));;
if n > {max_classes} then
  Print("@@STATUS\\tclass-limit\\n"); QUIT_GAP(0);
fi;
chars := Irr(t);;
rows := List(chars, ValuesOfClassFunction);;
if Length(rows) <> n or not ForAll(rows, r -> Length(r) = n)
   or Sum(rows, r -> r[1]^2) <> expected
   or not ForAll(chars, c -> ScalarProduct(t, c, c) = 1) then
  Print("@@STATUS\\tvalidation-failed\\n"); QUIT_GAP(3);
fi;
Print("@@TABLE\\t", Identifier(t), "\\t", n, "\\t", expected, "\\n");
all := Collected(Concatenation(rows));;
for item in all do
  v := item[1];;
  if not IsInt(v) then
    c := Conductor(v);;
    coeff := CoeffsCyc(v,c);;
    terms := [];;
    for k in [1..Length(coeff)] do
      if coeff[k] <> 0 then Add(terms, Concatenation(String(k-1),":",String(coeff[k]))); fi;
    od;
    orbit := Set(List(PrimeResidues(c), k -> GaloisCyc(v,k)));;
    quad := "-";;
    if Length(orbit) = 2 and IsInt(Sum(orbit)) and IsInt(Product(orbit)) then
      quad := Concatenation(String(Sum(orbit)),":",String(Product(orbit)));;
    fi;
    Print("@@VALUE\\t",c,"\\t",item[2],"\\t",JoinStringsWithSeparator(terms,","),"\\t",quad,"\\n");
  fi;
od;
Print("@@STATUS\\tcomplete\\n");
QUIT_GAP(0);
'''

def radical_label(trace, norm, z):
    d = trace * trace - 4 * norm
    if not d:
        return None
    n, factor, p = abs(d), 1, 2
    while p*p <= n:
        while n % (p*p) == 0:
            n //= p*p
            factor *= p
        p += 1
    sign = z.imag if d < 0 else z.real - trace/2
    rad = (str(factor) if factor != 1 else "") + ("i" if d < 0 else "") + ("√"+str(n) if n != 1 else "")
    if n == 1 and d > 0:
        rad = str(factor)
    op = "+" if sign > 0 else "−"
    if trace % 2 == 0 and factor % 2 == 0:
        a, b = trace//2, factor//2
        rad = (str(b) if b != 1 else "") + ("i" if d < 0 else "") + ("√"+str(n) if n != 1 else "")
        return (str(a) if a else "") + (op if a or op == "−" else "") + rad
    return f"({trace}{op}{rad})/2"

def parse_output(text, member):
    result = {"id": member["id"], "order": member["order"], "status": "invalid-output",
              "source": "GAP Character Table Library", "values": []}
    for line in text.splitlines():
        if not line.startswith("@@"):
            continue
        parts = line.split("\t")
        if parts[0] == "@@STATUS":
            result["status"] = parts[1]
        elif parts[0] == "@@TABLE":
            _, ident, n, order = parts
            if order != member["order"]:
                raise ValueError("Group order mismatch")
            result.update(identifier=ident, classes=int(n))
        elif parts[0] == "@@VALUE":
            _, conductor, count, sparse, quad = parts
            c = int(conductor)
            terms = [(int(k), Fraction(a)) for k,a in (x.split(":") for x in sparse.split(",") if x)]
            z = sum((float(a)*cmath.exp(2j*math.pi*k/c) for k,a in terms), 0j)
            expr = "+".join(f"{a}·ζ_{c}^{k}" if k else str(a) for k,a in terms).replace("+-","−")
            label = expr
            if quad != "-":
                label = radical_label(*map(int,quad.split(":")),z) or expr
            result["values"].append({"conductor":c,"terms":[[k,str(a)] for k,a in terms],
                "label":label,"re":z.real,"im":0.0 if abs(z.imag)<1e-12 else z.imag,"count":int(count)})
    if result["status"] == "complete":
        if "classes" not in result or sum(v["count"] for v in result["values"]) > result["classes"]**2:
            raise ValueError("Incomplete or inconsistent export")
        keys = [(v["conductor"],tuple(map(tuple,v["terms"]))) for v in result["values"]]
        if len(set(keys)) != len(keys):
            raise ValueError("Duplicate exact cyclotomic representation")
    else:
        result["values"] = []
    return result

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--family", action="append", help="Repeat to select multiple families")
    p.add_argument("--step", type=int, choices=range(1,7))
    p.add_argument("--max-classes", type=int, default=250)
    p.add_argument("--timeout", type=int, default=90)
    args = p.parse_args()
    gap = shutil.which("gap")
    if not gap:
        p.error("GAP and its CTblLib package must be installed")
    manifest = json.loads(SOURCE.read_text())
    DEST.mkdir(exist_ok=True)
    for family in manifest["families"]:
        if args.family and family["id"] not in args.family:
            continue
        for member in family["members"]:
            if args.step and member["step"] != args.step:
                continue
            with tempfile.TemporaryDirectory() as tmp:
                f = Path(tmp)/"export.g"
                f.write_text(gap_program(member,family,args.max_classes))
                try:
                    proc = subprocess.run([gap,"-q","-b",str(f)],capture_output=True,text=True,timeout=args.timeout)
                    data = parse_output(proc.stdout,member)
                    if proc.returncode != 0 and data["status"] == "complete":
                        raise ValueError("GAP exited unsuccessfully")
                except (subprocess.TimeoutExpired, ValueError) as err:
                    data = {"id":member["id"],"order":member["order"],"status":"export-failed","values":[],"reason":str(err)}
            target = DEST/(member["id"].replace(":","-")+".json")
            target.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
            print(member["id"], data["status"], len(data["values"]), flush=True)

if __name__ == "__main__":
    main()
