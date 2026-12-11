import json,re,glob,sys
root='/home/claude/bofao/v2'
en=json.load(open(f'{root}/i18n/en.json'))
code=''.join(open(f).read() for f in glob.glob(f'{root}/js/**/*.js',recursive=True))
NS='nav|common|search|err|time|land|ob|persona|path|sector|region|level|xp|streak|badge|goal|goals|act|dash|topic|mkt|src|asset|lens|practice|trade|ch|learn|quiz|gloss|gl|hist|people|ai|saved|prog|settings|connect|tr|legal'
lits=set(re.findall(r"'((?:%s)\.[A-Za-z0-9_.\-]+)'"%NS,code))
lits={k for k in lits if not k.endswith('.')}
missing=sorted(k for k in lits if k not in en and k+'.other' not in en)
# dynamic families
fam={}
sys.path.insert(0,'.')
def need(keys):
  return [k for k in keys if k not in en]
dyn=[]
dyn+=need(['path.'+p for p in ['investing','trading','crypto','economics']]+['path.'+p+'.d' for p in ['investing','trading','crypto','economics']])
dyn+=need(['sector.'+s for s in 'tech comm cons stap hlth fin indu ener matl util real etf crypto other'.split()])
dyn+=need(['level.%d'%i for i in range(1,14)])
badges=re.findall(r"\{ id: '([a-z0-9-]+)', icon",open(f'{root}/js/game.js').read())
dyn+=need(['badge.'+b for b in badges]+['badge.'+b+'.d' for b in badges])
chs=re.findall(r"\{ id: '([a-z0-9]+)', xp:",open(f'{root}/js/portfolio.js').read())
dyn+=need(['ch.'+c for c in chs]+['ch.'+c+'.d' for c in chs])
cat=open(f'{root}/js/core.js').read()
def arr(name): return re.findall(r"'([a-z]+)'",re.search(name+r": \[([^\]]*)\]",cat).group(1))
for k,n in [('reasons','reasons'),('level','level'),('interests','interests'),('goal','goal'),('pace','pace')]:
  dyn+=need(['ob.o.%s.%s'%(k,o) for o in arr(n)])
  dyn+=need(['ob.q.'+k,'ob.h.'+k])
dyn+=need(['ob.d.level.'+o for o in arr('level')]+['ob.d.pace.'+o for o in arr('pace')]+['ob.q.name','ob.h.name'])
dyn+=need(['persona.%s.%s'%(p,x) for p in 'builder explorer trader crypto analyst economist'.split() for x in 'hp'])
dyn+=need(['goal.'+g for g in 'lesson daily trade history people'.split()])
dyn+=need(['mkt.tab.'+x for x in 'stocks crypto funds map'.split()]+['dash.mtab.'+x for x in 'crypto watch indexes'.split()])
dyn+=need(['region.'+x for x in 'na latam eu apac mea'.split()]+['hist.cat.'+x for x in 'money banking stocks crash rules tech crypto'.split()])
dyn+=need(['people.kind.'+x for x in 'investor economist builder crypto'.split()]+['practice.range.'+x for x in 'week month all'.split()])
dyn+=need(['practice.tip.%s.%s'%(x,y) for x in ['risk-management','diversification','trading-psychology'] for y in 'hp'])
dyn+=need(['learn.lvl.%d'%i for i in (1,2,3)]+['search.g.'+x for x in 'pages assets crypto lessons people history glossary live'.split()])
dyn+=need(['settings.theme.'+x for x in 'auto light dark'.split()]+['connect.fail.'+x for x in 'bad-key busy no-data network'.split()])
dyn+=need(['trade.err.'+x for x in 'amount price min cash qty invalid'.split()]+['quiz.vs.'+x for x in 'win tie lose'.split()])
dyn+=need(['legal.%s.%s'%(x,y) for x in 'edu virtual advice privacy ai age content'.split() for y in 'hp'])
dyn+=need(['lens.%s.h'%x for x in 'graham lynch buffett income'.split()]+['xp.r.'+x for x in 'events people'.split()])
dyn+=need(['nav.'+x for x in 'home markets practice learn history people ai saved progress settings more main'.split()])
dyn+=need(['act.'+x for x in 'lesson buy sell badge level dailyRight dailyTried challenge joined reset'.split()])
print('missing literal keys:',missing)
print('missing dynamic keys:',dyn)
