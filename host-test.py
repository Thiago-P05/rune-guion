"""Run with python host-test.py on Windows with OpenCode Rune installed."""
import json, os, pathlib, shutil, subprocess, tempfile

L = pathlib.Path(os.environ["LOCALAPPDATA"])
EXE = L / "Programs/OpenCode Rune/opencode-desktop.exe"
ROOT = root = pathlib.Path(tempfile.mkdtemp(prefix="guion-", dir=L / "Temp"))
print(root)
PROJ = root / "project"
PROJ.mkdir()
SESSION = s = "ses_guiontestaaaaaaaaaaaaaa"

def fixture():
    return {
        "now": 1792659400000, "home": str(PROJ), "agents": ["build"],
        "projects": [{"id": "e2e", "canonical": str(PROJ), "vcs": "git",
                      "time": {"created": 1, "updated": 1}, "sandboxes": []}],
        "sessions": [{"id": SESSION, "projectID": "e2e", "title": "Guion",
                      "directory": str(PROJ), "location": {"directory": str(PROJ)},
                      "time": {"created": 1, "updated": 1}}],
        "open": SESSION, "tabs": [SESSION], "messages": {SESSION: []},
    }


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")



def run(case, tree, events, at):
    out = ROOT / case / "out"
    out.mkdir(parents=True, exist_ok=True)
    write(out / "events.json", json.dumps({"events": events}))
    args = [str(EXE), "--harness-writes", "--fixture", str(ROOT / "fixture.json"), "--scene", "session",
            "--plugin-dir", str(tree), "--plugin-index", "--size", "1500x860", "--scale", "1",
            "--realtime", "--script", str(out / "events.json"), "--at", str(at),
            "--snap", str(out / "screen.png"), "--tree", str(out / "tree.json")]
    env = dict(os.environ, RUNE_DIRS_ROOT=str(out / "profile"), TEMP=str(out), TMP=str(out))
    with (out / "log.txt").open("wb") as log:
        p = subprocess.run(args, env=env, cwd=out, stdout=log, stderr=log, timeout=60)
    tree_path = out / "tree.json"
    if p.returncode != 0 or not tree_path.exists():
        raise RuntimeError("%s: exit %s, tree=%s; see %s" % (case, p.returncode, tree_path.exists(), out / "log.txt"))
    els = json.loads(tree_path.read_text(encoding="utf-8"))["elements"]
    r = dict(keys={e.get("key"): e for e in els if e.get("key")},
             texts=[e.get("text") for e in els if isinstance(e.get("text"), str)],
             log=(out / "log.txt").read_text(encoding="utf-8", errors="replace"),
             out=out)
    assert "script:" not in r["log"], r["log"][-500:]
    assert "task-error" not in r["log"] and "plugin index: error" not in r["log"], r["log"][-500:]
    return r



f=fixture()
def msg(role,i,t):
 mid="msg_0000000000000000000000000"+str(i)
 if i==1:return dict(id=mid,type=role,text=t,time=dict(created=1792658320000))
 return dict(id=mid,type=role,agent="build",model=dict(id="test",providerID="test"),content=[dict(type="text",text=t)],time=dict(created=1792658321000,completed=1792658322000))
f["messages"][s]=[msg("user",1,"Escribi un guion"),msg("assistant",2,"Prueba\n\n<!-- guion\n## HOOK\n\nHook de prueba"+19*"\n\nUn párrafo para comprobar que el resto del guion permanece visible y se desplaza con la conversación."+"\n\n## CTA\n\nÚltimo párrafo\n-->")]
write(root/"fixture.json",json.dumps(f))
source=pathlib.Path(__file__).resolve().parent
target=root/"plugins/rune-guion"
shutil.copytree(source/"icons",target/"icons")
for file in ("plugin.toml","init.js"):
    shutil.copy2(source/file,target/file)
tree=root/"plugins"
r=run("inline",tree,[dict(t=.5,type="tap",key="part-44"),dict(t=.65,type="tap",key="part-44"),dict(t=1.1,type="type",text="EDITADO")],2.3)
assert "Último párrafoEDITADO" in r["texts"] and "reader-copy" not in r["keys"]
assert "quote" not in r["keys"] and "copy" in r["keys"] and "expand" in r["keys"]
print("OK inline")
f["messages"][s]=[msg("user",1,"Escribi un guion"),msg("assistant",2,"Prueba\n\n<!-- guion\n## HOOK\n\nAsí podés crear **tu propio editor**.\n\n## PROBLEMA\n\nUn guion muy largo necesita más espacio.\n-->")]
write(root/"fixture.json",json.dumps(f))

events=[dict(t=.55,type="tap",key="expand"),dict(t=1.2,type="tap",key="reader-part-6"),dict(t=1.35,type="tap",key="reader-part-6"),dict(t=1.8,type="type",text="EDITADO")]
r=run("expanded",tree,events,2.8)
assert sum("EDITADO" in (e.get("text") or "") and e.get("opacity",1)>0 for e in json.loads((r["out"]/"tree.json").read_text(encoding="utf8"))["elements"])==2 and "reader-copy" in r["keys"]
r=run("closed",tree,events+[dict(t=2.6,type="tap",key="reader-expand")],3.4)
assert "reader-copy" not in r["keys"] and any("EDITADO" in t for t in r["texts"])
print("OK expand, edit, collapse")

f["messages"][s][1]["content"][0]["text"]="Prueba\n\n<!-- guion\n## HOOK\n\n"+"Estás usando inteligencia artificial para ahorrar tiempo, pero todavía hacés todo manualmente. Estás usando inteligencia artificial para ahorrar tiempo, pero todavía hacés todo manualmente."+"\n\n## CTA\n-->"
write(root/"fixture.json",json.dumps(f))
def metrics(name,actions):
    result=run(name,tree,actions,1.6)
    els=json.loads((result["out"]/"tree.json").read_text(encoding="utf8"))["elements"]
    p=next(e for e in els if e.get("text","").startswith("Estás usando") and e.get("opacity",1)>0)
    return p["textStyle"],p["rect"],p["textSize"],result["keys"]["part-4"]["rect"]
before=metrics("read",[])
after=metrics("edit",[dict(t=.5,type="tap",key="part-2"),dict(t=.65,type="tap",key="part-2")])
assert before==after and before[2][1]>20,(before,after)
print("OK typography & wrapping")

actions=[dict(t=.5,type="tap",key="part-2"),dict(t=.65,type="tap",key="part-2"),dict(t=1.1,type="type",text="EDITADO"),dict(t=1.9,type="key",name="Enter",ctrl=True)]
saved=run("submit",tree,actions,2.5)
assert "part-2" in saved["keys"] and "body-2" not in saved["keys"]
assert any(t.endswith("EDITADO") for t in saved["texts"])
assert saved["keys"]["sync"]["label"]=="Sin confirmar · reintentar"
print("OK Ctrl+Enter and offline retry")

f["messages"][s][1]["content"][0]["text"]="Prueba\n\n<!-- guion\n## PROBLEMA\n\nAbrís ChatGPT, escribís un prompt, copiás la respuesta y la pegás en otra aplicación.\n\nY repetís ese proceso todos los días.\n-->"
write(root/"fixture.json",json.dumps(f))
clicks=actions[:2]
def next_y(case,events):
    res=run(case,tree,events,1.8)
    return res["keys"]["part-4"]["rect"][1]
y=next_y("short",[])
assert next_y("focus",clicks)==y
assert next_y("newline",clicks+[dict(t=1,type="key",name="Enter"),dict(t=1.25,type="type",text="Hola")])==y+17.5
print("OK single line + Enter")

down=dict(t=1.4,type="key",name="ArrowDown")
up=dict(t=1.7,type="key",name="ArrowUp")
nav=run("down",tree,actions[:3]+[down,dict(t=1.8,type="type",text="X")],2.3)
assert "body-4" in nav["keys"] and any(t.endswith("EDITADO") for t in nav["texts"]) and any(t.endswith("X") for t in nav["texts"])
back=run("up",tree,clicks+[down,up,dict(up,t=2.0)],2.5)
assert "body-2" in back["keys"],back["texts"]
multi=run("multi",tree,clicks+[dict(t=1,type="key",name="Enter"),dict(t=1.2,type="type",text="Hola"),up],2.2)
assert "body-2" in multi["keys"]
print("OK paragraph navigation")
