# Checks that src/ai/brain-prompts.js asks the browser's model exactly what tools/mimic_brain.py asks Ollama.
# Run from the repo root: python3 tools/ai_prompt_check.py
import json,sys,subprocess,types
sys.path.insert(0,'tools')
for m in ('faster_whisper','numpy'):
    sys.modules.setdefault(m,types.ModuleType(m))
import mimic_brain as b
seen=[]
b.chat_json=lambda prompt,schema,keys=None,temperature=0.4,predict=80:(seen.append((prompt,schema,temperature,predict)),None)[1]
qs={'npc':{'name':'Ossi','role':'a spice seller','story':'Grew up  in the dunes.','manner':'quick','knows':'likes Teb','secret':'','mood':'warm','crawler':{'name':'Andy','level':'3','race':'Elf','job':'Bard'},'history':[{'who':'npc','text':'Hi there'},{'who':'me','text':'hello'}],'say':'What do you sell?'},
 'riddle':{'depth':4,'salt':'abc'},'judge':{'riddle':'What has keys?','answer':'a piano','guess':'piano'},
 'pick':{'as':'Andy','victim':'Hannah','distance':4.2,'dark':True,'last':'a:1','clips':[{'key':'a:1','text':'help'},{'key':'a:2','text':'over here'},{'key':'a:3','text':'wait'}]}}
b.npc_line(qs['npc']);b.make_riddle(qs['riddle']);b.judge_riddle(qs['judge']);b.pick(qs['pick'])
js=subprocess.run(['node','-e','''
import("./src/ai/brain-prompts.js").then(m=>{const q=JSON.parse(process.argv[1]);
const out=[m.npcAsk(q.npc),m.riddleAsk(q.riddle),m.judgeAsk(q.judge),m.pickAsk(q.pick)].map(a=>[a.prompt,a.schema,a.temperature,a.maxTokens]);
console.log(JSON.stringify(out))})''',json.dumps(qs)],capture_output=True,text=True,check=True).stdout
js=json.loads(js);bad=False
for name,(p,schema,t,n),(jp,js_schema,jt,jn) in zip(['npc','riddle','judge','pick'],seen,js):
    ok=p==jp and schema==js_schema and t==jt and n==jn
    print(name,'same' if ok else 'DIFFERENT');bad=bad or not ok
    if not ok:
        import difflib;print('\n'.join(difflib.unified_diff(p.splitlines(),jp.splitlines(),lineterm='')));print(schema,js_schema,t,jt,n,jn)
sys.exit(1 if bad else 0)
