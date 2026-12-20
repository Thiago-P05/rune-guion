const services={},ctx={GetService:k=>services[k],CreateSignal:()=>({Fire(){}}),CreateEditor:()=>ed,
 AddCommand:c=>ctx[c.id]=c,AddMcpTool:t=>ctx.tool=t,AddPanel:p=>ctx.panel=p,AddSlot:p=>ctx.slot=p};
services.Layout={OpenPanel(){}};
services.Timeline={Turns:()=>[{messageId:"m",completed:true,role:"assistant",text:"```guion\nHook\n```"}],Changed:{Connect(){}}};
let server="local",id="s",change,route,text,quote,prompt;
services.System={CopyText:t=>quote=t,Now:()=>100};let blur;const ed={KeyPressed:{Connect(){}},Selection:()=>({start:0,stop:0}),Focused:()=>false,FocusChanged:{Connect:f=>blur=f},Changed:{Connect:f=>change=f},Blur(){},Focus(){},Text:()=>text,SetText:v=>{text=v;change(v)}};
const jobs=[],calls=[];
services.Server={RequestAsync:async(method,path,body,options)=>{
 calls.push({method,path,body,options});
 return {ok:true,json:{type:"synthetic",sessionID:path.split("/")[3],payload:body}};
}};
const data=new Map();
services.Store={SessionValue:()=>({Get:k=>data.get(server+k)||[],Set:(k,v)=>data.set(server+k,v)})};
services.Sessions={Routed:()=>({id,serverId:server,directory:"/test"}),Get:()=>null,RoutedChanged:{Connect:f=>{const prev=route;route=()=>{if(prev)prev();f()}}}};
services.Servers={List:()=>[{key:server}],Current:()=>server};
services.Composer={Active:()=>true,InsertText:t=>prompt=t,Focus(){},Quotable:()=>true,AttachQuote:q=>quote=q.text};
const ui={button:b=>b,row:(_,a)=>a,markdown:p=>p,col:(p,a)=>p.onPress?p:a,text:t=>t,iconButton:b=>b,field:f=>f};
const js=require("fs").readFileSync(__dirname+"/init.js","utf8");
new Function("module","require","task",js)({},n=>n.endsWith("/ui")?ui:{defineWindow:f=>f(ctx)},{defer:f=>f(),spawn:f=>jobs.push(f())});
const view=()=>ctx.slot.render({},{sessionId:id,messageId:"m"});
const open=()=>{const p=view()[1];p.onPress();p.onPress();};
function check(x){if(!x)throw Error("assertion failed")}
ctx.guion.run();check(prompt.includes("<!-- guion"));
for(const dest of ["local","vps"]){
 server=dest;route();open();check(text==="Hook");
 ed.SetText("");route();open();check(text==="");
 ed.SetText(dest);const old=view()[0][0];old.onPress();check(quote===dest);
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
const other=ctx.slot.render({},{sessionId:id,messageId:"otro"})[1];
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
 check(view()[0][1].text==="Sin confirmar · reintentar");
 services.Server.RequestAsync=request;
 view()[0][1].onPress();await Promise.all(jobs);
 check(ctx.tool.call({},{...p,serverId:server}).guion==="offline");
 console.log("OK sync, scope, empty draft");
}
syncTest().catch(e=>{console.error(e);process.exitCode=1});
