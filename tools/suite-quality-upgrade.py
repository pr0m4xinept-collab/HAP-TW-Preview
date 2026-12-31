"""Keep formulas and values intact; surface normalization in the calculator UI."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    old="const num=(id,min=0,max=1000000,d=0)=>{let x=$(id).valueAsNumber;return Number.isFinite(x)?Math.max(min,Math.min(max,x)):d};const count=id=>Math.floor(num(id,0,id==='uqty-snob'?10000:1000000));"
    assert out.count(old)==1
    return out.replace(old,(ROOT/'src/suite-numeric.js').read_text()+"\nconst num=(id,min=0,max=1000000,d=0)=>hapReadNumber(id,min,max,d);const count=id=>hapReadNumber(id,0,id==='uqty-snob'?10000:1000000,0,true);",1)
