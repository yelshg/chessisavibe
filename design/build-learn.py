"""Builds two small lists for the learning pages. Not part of the website (see _config.yml).
Run: python design/build-learn.py
courses/list.json            what the Learn and Openings pages show about a course, so they don't have to load all the lessons (1.5 MB)
endgame-lessons/boards.json  the first position of every endgame lesson, for the small boards in the list
Both only repeat what is in the courses and lessons. Run it again after changing one of those, and raise ?v= where they are fetched."""
import json,re,os,chess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; rd=lambda p:open(R+p,encoding='utf-8').read()
# The main ideas of each opening, in our own words: what White wants, what Black wants
IDEAS={
'london':('d4 d5 Bf4',['Build the same solid pawn triangle every time: c3, d4 and e3','Bring the bishop to f4 before the pawns close it in','Put a knight on e5 and start an attack on the king'],['Attack the centre early with ...c5','Hit the b2 pawn with ...Qb6, now that the bishop has left','Trade the strong bishop on f4']),
'queens-gambit':('d4 d5 c4',['Use the c-pawn to pull Black away from the centre','Play e4 when the pieces are ready','Press on the queenside down the open c-file'],['Hold the point d5, or give it up and win time','Find a good square for the bishop on c8','Free the game with ...c5 or ...e5']),
'italian-game':('e4 e5 Nf3 Nc6 Bc4',['Castle quickly and keep the c4 bishop safe','Build a centre with c3 and d4','Punish slow play on f7'],['Develop and castle before the centre opens','Hit back with ...d5 at the right moment','Trade or chase the c4 bishop']),
'vienna-game':('e4 e5 Nc3',['Keep the f-pawn free, and push it to f4','Protect e4 first, then attack','Aim at the king with the bishop on c4'],['Strike in the centre with ...d5','Develop with threats while White prepares f4','Keep the king out of the open lines']),
'scotch-game':('e4 e5 Nf3 Nc6 d4',['Open the centre at once and use the space','Develop quickly while the lines are open','Gain time on the black pieces with e5'],['Put pressure on the knight on d4','Attack the pawn on e4','Get the king safe before the centre opens fully']),
'ruy-lopez':('e4 e5 Nf3 Nc6 Bb5',['Press on the knight that guards e5','Prepare the centre slowly with c3 and d4','Keep the light-squared bishop: it is the best attacker'],['Chase the bishop with ...a6 and ...b5','Keep the e5 pawn safe and castle','Free the game with ...d5 or ...c5']),
'english-opening':('c4',['Control d5 from the side','Put the bishop on g2, on the long diagonal','Play on the queenside, where White has more space'],['Take the centre with ...e5, or copy with ...c5','Break with ...d5 when it works','Look for play on the kingside']),
'reti-opening':('Nf3',['Control the centre with pieces before pawns','Attack the pawn on d5 with c4','Put one or both bishops on the long diagonals'],['Take the space that White leaves','Hold d5, or push on to d4','Bring the bishop on c8 out early']),
'kings-gambit':('e4 e5 f4',['Give a pawn to open the f-file','Take the whole centre with d4','Attack f7 before Black is ready'],['Keep the extra pawn with ...g5, or give it back for quick development','Hit the centre with ...d5','Check on h4 when the king has no good square']),
}
NUM=re.compile(r'\{[^}]*\}'); maps=json.load(open(R+'courses/map.json',encoding='utf-8')); out=[]
for c in maps:
    f=c['id'].replace('-black',''); s=rd(f'courses/{f}.js'); line,white,black=IDEAS[f]
    if f=='london': blurb=re.search(r"blurb: '((?:[^'\\]|\\.)*)'",s)[1]
    else: m=re.search(r"""id: '%s', side.*?blurb: (?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")"""%c['id'],s); blurb=m[1] or m[2]
    b=chess.Board(); txt=''
    for i,m in enumerate(line.split()): txt+=(f'{i//2+1}.' if i%2==0 else '')+m+' '; b.push_san(m)
    ids=[x for g in c['f'] for x in g[2].split()]; lv=dict(re.findall(r'\{ ?id: "([^"]+)", name: "(?:[^"\\]|\\.)*", level: \'(\w)\'',s))
    assert f=='london' or all(i in lv for i in ids),(c['id'],[i for i in ids if i not in lv][:5])
    o=dict(id=c['id'],name=c['name'],side=c['side'],blurb=blurb.replace("\\'","'"),line=txt.strip(),fen=b.fen(),n=len(ids),v=len(c['f']),ids=' '.join(ids),white=white,black=black)
    if lv: o['lv']=[sum(lv[i]==k for i in ids) for k in 'bia']
    out.append(o); print(o['id'],o['n'],o['v'],o.get('lv'),o['line'],'|',o['blurb'][:60])
json.dump(out,open(R+'courses/list.json','w',encoding='utf-8',newline='\n'),ensure_ascii=False,separators=(',',':'))
E=re.findall(r'"id": "([\w-]+)"',rd('endgame-lessons/index.js')); B={}
for e in E: B[e]=json.loads(rd(f'endgame-lessons/{e}.json'))['demo']['fen']; chess.Board(B[e])
json.dump(B,open(R+'endgame-lessons/boards.json','w',encoding='utf-8',newline='\n'),separators=(',',':')); print(len(out),'courses,',len(B),'endgame lessons')
