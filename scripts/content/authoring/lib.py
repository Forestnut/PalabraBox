"""Authoring helpers used to write the es-en course (units 1-8) quickly and consistently.

Usage (from the repository root):
    1. Create a small script, e.g. /tmp/u09.py, that does:
           import sys; sys.path.insert(0, 'scripts/content/authoring'); from lib import *
    2. Build lexemes with lx(), sentences with st(), exercises with tc/lc/wb/tt/lt/fb, explanations with ex(),
       lessons with lesson(), then w('content/lexicon/<topic>.json', [...]), w('content/sentences/<topic>.json', [...])
       and unit('NN-name', slug, icon, es_title, en_title, es_desc, en_desc, [lessons]).
    3. python3 your_script.py && npx prettier --write "content/**/*.json" && npm run content:lint

Rules the linter enforces (see docs/CONTENT_GUIDE.md): exactly 3 distractors, same part of speech, only words
introduced so far, no two options with the same displayed lemma, fill_blank needs a blank_slot tag that only the
answer carries, word-bank extras are lowercase and not in the sentence, Spanish nouns need gender + article.
Slot tags are put on lexemes (tags=[...]); keep them honest.
"""
import json, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))  # repository root
def w(rel, data):
    p=os.path.join(ROOT,rel); os.makedirs(os.path.dirname(p),exist_ok=True)
    open(p,'w',encoding='utf-8').write(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def lx(slug,pos,tags,en,es,cefr="A1",plural=None,gender=None,article=None,en_note=None,es_note=None):
    e={"lemma":en}; 
    if plural: e["plural"]=plural
    if en_note: e["note"]=en_note
    s={"lemma":es}
    if gender: s["gender"]=gender
    if article: s["article"]=article
    if es_note: s["note"]=es_note
    return {"slug":slug,"pos":pos,"cefr":cefr,"tags":tags,"illustration":"none","forms":{"en":[e],"es":[s]}}
def st(slug,en,es,lexemes,variants=None,cefr="A1"):
    return {"slug":slug,"cefr":cefr,"lexemes":lexemes,"texts":{"en":[{"text":en,"variants":variants or []}],"es":[{"text":es}]}}
def tc(s,d,t="source_to_target"): return {"type":"translate_choice","subject":s,"distractors":d,"payload":{"direction":t}}
def lc(s,d): return {"type":"listen_choice","subject":s,"distractors":d}
def wb(sen,extra): return {"type":"word_bank","sentence":sen,"payload":{"extra_tokens":{"en":extra}}}
def tt(sen): return {"type":"type_translation","sentence":sen,"payload":{"direction":"source_to_target"}}
def lt(sen): return {"type":"listen_type","sentence":sen}
def fb(sen,idx,ans,slot,d): return {"type":"fill_blank","sentence":sen,"subject":ans,"distractors":d,"blank_slot":slot,"payload":{"blank_token_index":idx}}
def ex(kind,mood,title,body,examples=None):
    return {"kind":kind,"boxik_mood":mood,"title":{"es":title},"body_md":{"es":body},"examples":[{"source":a,"target":b} for a,b in (examples or [])]}
def lesson(slug,kind,es,en,intro,expl,exs):
    return {"slug":slug,"kind":kind,"title":{"es":es,"en":en},"introduces":intro,"explanations":expl,"exercises":exs}
def unit(fname,slug,icon,es,en,des,den,lessons,cefr="A1"):
    w(f"content/courses/es-en/units/{fname}.json",{"slug":slug,"cefr":cefr,"icon":icon,"title":{"es":es,"en":en},"description":{"es":des,"en":den},"lessons":lessons})
