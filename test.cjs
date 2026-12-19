const services={},ctx={GetService:k=>services[k],CreateSignal:()=>({Fire(){}}),CreateEditor:()=>ed,
 AddCommand:c=>ctx[c.id]=c,AddPanel:p=>ctx.panel=p,AddSlot:p=>ctx.slot=p};
services.Layout={OpenPanel(){}};
services.Timeline={Turns:()=>[{messageId:"m",completed:true,role:"assistant",text:"```guion\nHook\n```"}],Changed:{Connect(){}}};
let server="local",id="s",change,route,text,quote,prompt;
services.System={CopyText:t=>quote=t,Now:()=>100};const ed={FocusChanged:{Connect(){}},Changed:{Connect:f=>change=f},Blur(){},Focus(){},Text:()=>text,SetText:v=>{text=v;change(v)}};
const data=new Map();
services.Store={SessionValue:()=>({Get:k=>data.get(server+k)||[],Set:(k,v)=>data.set(server+k,v)})};
services.Sessions={Routed:()=>({id,serverId:server}),RoutedChanged:{Connect:f=>{const prev=route;route=()=>{if(prev)prev();f()}}}};
services.Servers={Current:()=>server};
services.Composer={Active:()=>true,InsertText:t=>prompt=t,Focus(){},Quotable:()=>true,AttachQuote:q=>quote=q.text};
const ui={row:(_,a)=>a,markdown:p=>p,col:(p,a)=>p.onPress?p:a,text:t=>t,iconButton:b=>b,field:f=>f};
const js=require("fs").readFileSync(__dirname+"/init.js","utf8");
new Function("module","require","task",js)({},n=>n.endsWith("/ui")?ui:{defineWindow:f=>f(ctx)},{defer:f=>f()});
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
