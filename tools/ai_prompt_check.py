# Checks that src/ai/brain-prompts.js asks the browser's model exactly what tools/mimic_brain.py asks Ollama.
# Run from the repo root: python3 tools/ai_prompt_check.py
import json,sys,subprocess,types
sys.path.insert(0,'tools')
for m in ('faster_whisper','numpy'):
    sys.modules.setdefault(m,types.ModuleType(m))
import mimic_brain as b
seen=[]
b.chat_json=lambda prompt,schema,keys=None,temperature=0.4,predict=80,ctx=2048:(seen.append((prompt,schema,temperature,predict)),None)[1]
qs={'npc':{'name':'Ossi','role':'a spice seller','story':'Grew up  in the dunes.','manner':'quick','knows':'likes Teb','secret':'','mood':'warm','crawler':{'name':'Andy','level':'3','race':'Elf','job':'Bard'},'history':[{'who':'npc','text':'Hi there'},{'who':'me','text':'hello'}],'say':'What do you sell?'},
 'system':{'question':'How do I sprint?','player':'Andy','history':[{'who':'player','text':'hi'},{'who':'ai','text':'Hello.'}],'facts':[{'title':'Sprint','text':'Hold Shift to sprint.'},{'title':'Hearts','text':'You have hearts.'}]},
 'riddle':{'depth':4,'salt':'abc'},'judge':{'riddle':'What has keys?','answer':'a piano','guess':'piano'},
 'pick':{'as':'Andy','victim':'Hannah','distance':4.2,'dark':True,'last':'a:1','clips':[{'key':'a:1','text':'help'},{'key':'a:2','text':'over here'},{'key':'a:3','text':'wait'}]}}
LANGS=[{'reply':'Dervish','style':'plain','heard':'','understood':True},{'reply':'Beast','style':'beast','heard':'Dervish','understood':False},
  {'reply':'Spanish','style':'real','heard':'Spanish','understood':True},{'reply':'Dead','style':'dead','heard':'Dead','understood':True},{'reply':'Plant','style':'plant','heard':'','understood':True}]
qs['langs']=[dict(qs['npc'],language=l) for l in LANGS]
qs['gossips']=[dict(qs['npc'],say='',topic='gossip',heard=['Teb told you: Andy  gave back the lamp.','You saw it yourself: rain.'],notes=['Ossi once sold umbrellas.'],nature='You love to talk,  and you forget things easily.',**{'pass':'Teb told you: Andy gave back the lamp.'}),dict(qs['npc'],say='',topic='gossip',**{'pass':''}),dict(qs['npc'],heard=['x'],topic='market')]
for q in qs['langs']:b.npc_line(q)
for q in qs['gossips']:b.npc_line(q)
qs['forge']={'task':'upgrade','kind':'weapon','tier':'1','item':'{"name":"Rusty Shortsword"}','existing':'none','profile':'{"tags":["Striker"]}','menu':'- dice','limits':'Step 1','drawbacks':'cost'}
qs['forges']=[{'task':'premise','prompt':'a haunted   oasis','crawler':'Andy, a level 2 Elf Bard','market':'people: Ossi, Teb','take':''},
 {'task':'episode','prompt':'a haunted   oasis','premise':'Salt in the spring. Tone: spooky.','crawler':'Andy, a level 2 Elf Bard','market':'people: Ossi, Teb'},
 {'task':'character','premise':'The Weeping Oasis. Salt in the spring.','cast':'Nima (a water carrier)','name':'Nima','role':'a water carrier','want':'help'},
 {'task':'item','premise':'The Weeping Oasis.','name':'Dewcatcher Ring','kind':'ring','menu':'{"name"}'},
 {'task':'mob','premise':'The Weeping Oasis.','name':'Mire Wisp','description':'A knot of light.','menu':'{"name"}'},
 {'task':'place','premise':'The Weeping Oasis.','place':'a cool green   cave','keep':'Keep: sky night.','fabricator':'The Fabricator is ready.','menu':'sky (one of): roofed'},
 {'task':'quest','premise':'The Weeping Oasis.','beats':'a; b; c','name':'Salt in the Spring','goal':'Drive it off.','steps':'{"kind":"win","who":"episode"} beat it','rewards':'"ep-ring"'},
 {'task':'revise','plan':'{"premise":{},"outline":{}}','feedback':'make it  night','market':'people: Ossi'},
 {'task':'script','premise':'The Weeping Oasis.','beats':'a; b','cast':'Nima, a water carrier','villain':'Mire Wisp: a knot of light','place':'the cave','steps':'"s0": Talk to Nima'},
 {'task':'narrate','premise':'The Weeping Oasis.','event':'the crawler just lost in the pit','script':'The pit throws you  out.','direct':'Beat it in the pit.','player':'Andy, 3 of 25 HP','recent':'nothing yet'}]
for q in qs['forges']:b.forge(q)
b.forge(qs['forge']);b.npc_line(qs['npc']);b.system_answer(qs['system']);b.system_answer({'question':'?','facts':[]});b.make_riddle(qs['riddle']);b.judge_riddle(qs['judge']);b.pick(qs['pick'])
texts=[]
b.chat_text=lambda messages,temperature=0.7,top_p=0.9,presence=0.3,predict=90,ctx=2048:(texts.append([messages,temperature,top_p,presence,predict]),None)[1]
plain={'name':'Gorrum','short':'Gorrum','role':'a smith','place':'the lower hall','story':'Came up  from the deep forges.','manner':'blunt and warm','opinions':'Hates rust.','knows':'Ilse draws maps.',
  'secret':'','keeps':True,'mood':'friendly','scene':'It is quiet.','remembered':['Andy has a sister named Mia.'],'nature':'You love to talk.','heard':['Pat told you: rain.','two','three','four'],
  'player':{'name':'Andy "the\nbrave":','what':'a level 3 Elf Bard'},'history':[{'who':'npc','text':'Hello there.'},{'who':'crawler','text':'Hi "you"'},{'who':'crawler','text':'Me again'},{'who':'npc','text':'Again.'},{'who':'crawler','text':'unanswered'}],
  'words':'  What do you "eat"?\n','facts':['I like onion soup.','Too much salt.'],'askBack':True,'again':False}
qs['talks']=[plain,dict(plain,again=True,secret='I cannot read.',keeps=False,language='Dervish',overheard={'name':'Brakk','text':'I eat "rocks".'}),
  {'name':'Ossi','words':'hello'},
  dict(plain,words='do you remember my sister?',remembered=['Andy said: my sister Mia is a baker','Andy said: I love boats','Andy\'s sister sings','It has been 3 days since you two last talked.'],
    facts=['A bracket ) alone','(a pair)'],overheard={'name':'Brakk','text':'Oh :('}),
  dict(plain,story='s '*600,knows='k '*600,manner='m '*200,history=[{'who':'npc' if i%2 else 'crawler','text':(str(i)+' word ')*40} for i in range(12)]+[{'who':'npc','text':'end'}])]
qs['notes']=[{'name':'Gorrum','short':'Gorrum','player':{'name':'Andy'},'words':'I have a sister named Mia who bakes','line':'Bread! I like your sister already.'},{'name':'Ossi','words':'hi'}]
for q in qs['talks']:b.talk(q)
qs['choices']=[{'name':'Gorrum Ironhand','short':'Gorrum','player':{'name':'Andy'},'line':'Bread! Do you like "bread"?','words':'What do you eat?'},{'name':'Ossi','line':'Spices  today.'},
  {'name':'Ossi','short':'Ossi','player':{'name':'Andy "the\nbrave":'},'line':'l '*400,'words':'w '*400}]
said=len(texts)
for q in qs['choices']:b.choices(q)
chosen=texts[said:];del texts[said:]
js=subprocess.run(['node','-e','''
import("./src/ai/brain-prompts.js").then(m=>{const q=JSON.parse(process.argv[1]);
const out=[...q.langs.map(x=>m.npcAsk(x)),...q.gossips.map(x=>m.npcAsk(x)),...q.forges.map(x=>m.forgeAsk(x)),m.forgeAsk(q.forge),m.npcAsk(q.npc),m.systemAsk(q.system),m.systemAsk({question:'?',facts:[]}),m.riddleAsk(q.riddle),m.judgeAsk(q.judge),m.pickAsk(q.pick)].map(a=>[a.prompt,a.schema,a.temperature,a.maxTokens]);
console.log(JSON.stringify({out,talks:q.talks.map(x=>m.talkAsk(x)).map(a=>[a.messages,a.temperature,a.topP,a.presence,a.maxTokens]),
  notes:q.notes.map(x=>m.notesAsk(x)).map(a=>[a.prompt,a.schema,a.temperature,a.maxTokens]),
  choices:q.choices.map(x=>m.choicesAsk(x)).map(a=>[a.messages,a.temperature,a.topP,0,a.maxTokens])}))})''',json.dumps(qs)],capture_output=True,text=True,check=True).stdout
js=json.loads(js);bad=False
for i,(mine,theirs) in enumerate(zip(texts,js['talks'])):
    ok=mine==theirs;print(f'talk {i}','same' if ok else 'DIFFERENT');bad=bad or not ok
    if not ok:print(json.dumps(mine,indent=1),json.dumps(theirs,indent=1))
bad=bad or len(texts)!=len(qs['talks'])
for i,(mine,theirs) in enumerate(zip(chosen,js['choices'])):
    ok=mine==theirs;print(f'choices {i}','same' if ok else 'DIFFERENT');bad=bad or not ok
    if not ok:print(json.dumps(mine,indent=1),json.dumps(theirs,indent=1))
bad=bad or len(chosen)!=len(qs['choices'])
first=len(seen)
for q in qs['notes']:b.notes(q)
for i,(mine,theirs) in enumerate(zip(seen[first:],js['notes'])):
    ok=list(mine)==theirs;print(f'notes {i}','same' if ok else 'DIFFERENT');bad=bad or not ok
    if not ok:print(mine,theirs)
bad=bad or len(seen)-first!=len(qs['notes'])
del seen[first:]
js=js['out']
for name,(p,schema,t,n),(jp,js_schema,jt,jn) in zip(['npc in Dervish','npc in Beast, not understood','npc in Spanish','npc in Dead','npc in Plant','npc gossip to pass','npc gossip with nothing new','npc with heard gossip','forge premise','forge episode','forge character','forge item','forge mob','forge place','forge quest','forge revise','forge script','forge narrate','forge upgrade','npc','system','system with no facts','riddle','judge','pick'],seen,js):
    ok=p==jp and schema==js_schema and t==jt and n==jn
    print(name,'same' if ok else 'DIFFERENT');bad=bad or not ok
    if not ok:
        import difflib;print('\n'.join(difflib.unified_diff(p.splitlines(),jp.splitlines(),lineterm='')));print(schema,js_schema,t,jt,n,jn)
sys.exit(1 if bad else 0)
