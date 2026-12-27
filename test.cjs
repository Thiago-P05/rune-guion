const services={},ctx={GetService:k=>services[k],CreateSignal:()=>({Fire(){},Version:()=>0}),CreateEditor:()=>ed,
 AddCommand:c=>ctx[c.id]=c,AddMcpTool:t=>ctx.tool=t,AddPanel:p=>ctx.panel=p,AddSlot:p=>ctx.slot=p};
services.Layout={OpenPanel(){}};
services.Timeline={Turns:()=>[{messageId:"m",completed:true,role:"assistant",text:"```guion\nHook\n```"}],Changed:{Connect(){}}};
let server="local",id="s",change,route,text,quote,prompt;
services.System={CopyText:t=>quote=t,Now:()=>100};let blur;const ed={KeyPressed:{Connect(){}},Selection:()=>({start:0,stop:0}),Focused:()=>false,FocusChanged:{Connect:f=>blur=f},Changed:{Connect:f=>change=f},Blur(){},Focus(){},Version:()=>0,Text:()=>text,SetText:v=>{text=v;change(v)}};
const jobs=[],calls=[];
services.Server={RequestAsync:async(method,path,body,options)=>{
 calls.push({method,path,body,options});
 return {ok:true,json:{type:"synthetic",sessionID:path.split("/")[3],payload:body}};
}};
const data=new Map();
services.Store={SessionValue:()=>({Get:k=>data.get(server+k)||[],Set:(k,v)=>data.set(server+k,v),Version:()=>0})};
services.Toast={Error:m=>toast=m};let toast;
services.Sessions={Routed:()=>({id,serverId:server,directory:"/test"}),Get:()=>null,RoutedChanged:{Connect:f=>{const prev=route;route=()=>{if(prev)prev();f()}}}};
services.Servers={List:()=>[{key:server}],Current:()=>server};
services.Composer={Active:()=>true,InsertText:t=>prompt=t,Focus(){},Quotable:()=>true,AttachQuote:q=>quote=q.text};
const ui={button:b=>b,row:(_,a)=>a,markdown:p=>p,col:(p,a)=>p.onPress?p:a,text:t=>t,iconButton:b=>b,field:f=>f};
const js=require("fs").readFileSync(__dirname+"/init.js","utf8");
new Function("module","require","task",js)({},n=>n.endsWith("/ui")?ui:{defineWindow:f=>f(ctx)},{defer:f=>f(),spawn:f=>jobs.push(f())});
const frame={dark:true,Memo:(k,v,f)=>f()};
const find=(k,n=view())=>Array.isArray(n)?n.map(x=>find(k,x)).find(Boolean):n&&n.key===k?n:undefined;
const view=()=>ctx.slot.render(frame,{sessionId:id,messageId:"m"});
const open=()=>{const p=view()[1];p.onPress();p.onPress();};
function check(x){if(!x)throw Error("assertion failed")}
ctx.guion.run();check(prompt.includes("<!-- guion"));
for(const dest of ["local","vps"]){
 server=dest;route();open();check(text==="Hook");
 ed.SetText("");route();open();check(text==="");
 ed.SetText(dest);const old=find("copy");old.onPress();check(quote===dest);
 id="b";route();quote=null;old.onPress();check(!quote);open();check(text==="Hook");
 id="s";route();open();check(text===dest);
}
server="local";route();open();check(text==="local");console.log("OK simulated Rune");

data.set("locals",[{original:"Hook",text:"Anterior"}]);
route();open();check(text==="Anterior");ed.SetText("Nuevo");
route();open();check(text==="Nuevo");
const prior=services.Timeline.Turns;
services.Timeline.Turns=()=>prior().map(t=>({...t,messageId:"otro"}));
route();
const other=ctx.slot.render(frame,{sessionId:id,messageId:"otro"})[1];
other.onPress();other.onPress();check(text==="Anterior");
console.log("OK legacy duplicate");

async function syncTest(){
 services.Timeline.Turns=prior;
 id="ses_demo";server="vps";route();open();
 ed.SetText("A");ed.SetText("B");check(!calls.length);
 blur(false);await Promise.all(jobs);
 const p={sessionId:id,directory:"/test",serverId:server};
 check(calls.length===1 && calls[0].options.server==="vps" && calls[0].path==="/api/session/ses_demo/synthetic");
 check(calls[0].body.resume===false && calls[0].body.delivery==="steer");
 check(ctx.tool.call({},p).guion==="B");
 let denied=false;
 try{ctx.tool.call({},{...p,sessionId:"ses_other"})}catch{denied=true}
 check(denied);
 open();ed.SetText("C");view()[1][1][0][0].onSubmit();await Promise.all(jobs);
 check(ctx.tool.call({},p).guion==="C");
 server="local";route();check(!ctx.tool.call({},{...p,serverId:server}).available);
 open();ed.SetText("");blur(false);await Promise.all(jobs);
 check(calls[2].options.server==="local" && calls[2].body.text.includes('"guion":""'));
 const request=services.Server.RequestAsync;
 services.Server.RequestAsync=async()=>{throw Error("offline")};
 open();ed.SetText("offline");blur(false);await Promise.all(jobs);
 check(!ctx.tool.call({},{...p,serverId:server}).available);
 check(find("sync").text==="Sin confirmar · reintentar");
 services.Server.RequestAsync=request;
 find("sync").onPress();await Promise.all(jobs);
 check(ctx.tool.call({},{...p,serverId:server}).guion==="offline");
 console.log("OK sync, scope, empty draft");
 // Undo takes back whole edits, ends at the original, and redo returns.
 check(!find("undo").disabled && find("redo").disabled);
 for(let i=0;i<9 && !find("undo").disabled;i++){find("undo").onPress();await Promise.all(jobs)}
 check(find("undo").disabled && view()[1].children!==null);
 check(ctx.tool.call({},{...p,serverId:server}).guion==="Hook");
 for(let i=0;i<9 && !find("redo").disabled;i++){find("redo").onPress();await Promise.all(jobs)}
 check(ctx.tool.call({},{...p,serverId:server}).guion==="offline");
 // The agent's copy is known after a reload: it is saved with the draft.
 check(data.get("localses_demo").at(-1).sent==="offline");
 console.log("OK undo, redo, saved state");
 // Another window saved meanwhile: ours wins, theirs is one undo away.
 open();data.set("localses_demo",[{original:"Hook",mid:"m",text:"otra ventana"}]);
 ed.SetText("mia");blur(false);await Promise.all(jobs);
 check(ctx.tool.call({},{...p,serverId:server}).guion==="mia");
 // Store failure on leaving: the text goes to the clipboard.
 const S=data.set;open();data.set=()=>{throw Error("lleno")};
 quote=null;ed.SetText("sin lugar");id="b";route();
 check(quote==="sin lugar" && toast);data.set=S;id="ses_demo";
 console.log("OK conflict, unsaved text");
 // Store failure and the reader panel closes: same rescue, and the guion can be edited again.
 services.Layout.ClosePanel=()=>{};
 route();find("expand").onPress();
 const reader=()=>ctx.panel.render({...frame,width:9,height:9},{sessionId:id,width:9,height:9});
 const part=()=>find("reader-part-0",reader());
 part().onPress();part().onPress();data.set=()=>{throw Error("lleno")};
 quote=null;ed.SetText("panel sin lugar");ctx.panel.onClose();
 check(quote==="panel sin lugar");data.set=S;
 open();ed.SetText("vuelve a editar");blur(false);await Promise.all(jobs);
 check(data.get("localses_demo").at(-1).text==="vuelve a editar");
 // Undo that cannot be saved keeps the version it was going to restore.
 data.set=()=>{throw Error("lleno")};const steps=()=>[find("undo").disabled,find("undo").help,find("redo").disabled].join();
 const was=steps();find("undo").onPress();check(steps()===was);data.set=S;
 find("undo").onPress();check(data.get("localses_demo").at(-1).text==="mia");await Promise.all(jobs);
 // Another window saves after our last keystroke: our version is one undo away.
 open();ed.SetText("la mia");data.set("localses_demo",[{original:"Hook",mid:"m",text:"la otra"}]);
 blur(false);await Promise.all(jobs);find("undo").onPress();
 check(data.get("localses_demo").at(-1).text==="la mia");await Promise.all(jobs);
 // Going back to the saved text ends the error.
 open();data.set=()=>{throw Error("lleno")};ed.SetText("x");data.set=S;ed.SetText("la mia");
 quote=null;blur(false);check(quote===null && view()[1].key==="part-0");
 console.log("OK panel rescue, safe undo, late conflict");
}
syncTest().catch(e=>{console.error(e);process.exitCode=1});
