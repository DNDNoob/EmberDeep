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
js=subprocess.run(['node','-e','''
import("./src/ai/brain-prompts.js").then(m=>{const q=JSON.parse(process.argv[1]);
const out=[...q.langs.map(x=>m.npcAsk(x)),...q.gossips.map(x=>m.npcAsk(x)),...q.forges.map(x=>m.forgeAsk(x)),m.forgeAsk(q.forge),m.npcAsk(q.npc),m.systemAsk(q.system),m.systemAsk({question:'?',facts:[]}),m.riddleAsk(q.riddle),m.judgeAsk(q.judge),m.pickAsk(q.pick)].map(a=>[a.prompt,a.schema,a.temperature,a.maxTokens]);
console.log(JSON.stringify(out))})''',json.dumps(qs)],capture_output=True,text=True,check=True).stdout
js=json.loads(js);bad=False
for name,(p,schema,t,n),(jp,js_schema,jt,jn) in zip(['npc in Dervish','npc in Beast, not understood','npc in Spanish','npc in Dead','npc in Plant','npc gossip to pass','npc gossip with nothing new','npc with heard gossip','forge premise','forge episode','forge character','forge item','forge mob','forge place','forge quest','forge revise','forge script','forge narrate','forge upgrade','npc','system','system with no facts','riddle','judge','pick'],seen,js):
    ok=p==jp and schema==js_schema and t==jt and n==jn
    print(name,'same' if ok else 'DIFFERENT');bad=bad or not ok
    if not ok:
        import difflib;print('\n'.join(difflib.unified_diff(p.splitlines(),jp.splitlines(),lineterm='')));print(schema,js_schema,t,jt,n,jn)
sys.exit(1 if bad else 0)
