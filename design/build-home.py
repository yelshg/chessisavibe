"""Builds the puzzle of the day. Not part of the website (see _config.yml).
Run: python design/build-home.py     picks the puzzle of the day for 840 dates out of puzzles/db
840 days, then the list starts again. 24 files of 35 puzzles, so a visitor downloads about 5 KB, not a whole rating file.
Monday is the easiest and Sunday the hardest. Changing the seed changes every future daily puzzle."""
import json,glob,random,os,sys,chess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DAYS,PER=840,35
T=json.load(open(R+'/puzzles/themes.json',encoding='utf-8'))['themes']
BAND=[(800,1000),(900,1100),(1000,1200),(1100,1300),(1200,1400),(1300,1500),(1400,1700)]   # Monday to Sunday
lib=[p for f in sorted(glob.glob(R+'/puzzles/db/*.json')) for p in json.load(open(f,encoding='utf-8'))]
good=[p for p in lib if not p[0].startswith('civ-') and len(p)==5 and 4<=len(p[2].split())<=6 and not any(T.get(k,{}).get('goal')=='draw' for k in p[4])]
random.Random(20261).shuffle(good); used=set(); out=[]; prev=None
for d in range(DAYS):
    lo,hi=BAND[(d+3)%7]                      # day 0 of the count, 1 January 1970, was a Thursday
    p=next(x for x in good if x[0] not in used and lo<=x[3]<hi and x[4] and x[4][0]!=prev)
    b=chess.Board(p[1])
    for u in p[2].split():
        m=chess.Move.from_uci(u); assert m in b.legal_moves,p; b.push(m)
    used.add(p[0]); prev=p[4][0]; out.append(p)
for i in range(0,DAYS,PER): json.dump(out[i:i+PER],open(f'{R}/puzzles/daily/{i//PER}.json','w',encoding='utf-8',newline='\n'),separators=(',',':'))
print(len(lib),'in the library,',len(good),'suitable,',len(used),'chosen, all played through; themes first:',len({p[4][0] for p in out}))
