const plugin=require("@opencode/plugin"), ui=require("@opencode/ui");
module.exports=plugin.defineWindow(ctx=>{
  const get=n=>ctx.GetService(n), sessions=get("Sessions"), chat=get("Composer");
  const drafts=get("Store").SessionValue("scripts",[]);
  const editor=ctx.CreateEditor(""), redraw=ctx.CreateSignal();
  let active=null, expanded=null;
  const layout=get("Layout");
  function current(d){
    const s=sessions.Routed();
    return s && s.id===d.id && s.serverId===d.server && get("Servers").Current()===d.server;
  }
  function read(d){
    const rows=drafts.Get(d.id);
    const exact=rows.find(r=>r.mid===d.mid && r.original===d.original);
    const legacy=rows.find(r=>!r.mid && r.original===d.original);
    return exact?.text ?? legacy?.text ?? d.original;
  }
  function close(){active=null;editor.Blur();redraw.Fire();}
  sessions.RoutedChanged.Connect(()=>{expanded=null;tap=null;close();});
  editor.Changed.Connect(part=>{
    const d=active;
    if(!d || !current(d)) return;
    const text=d.before+part+d.after;
    if(text===d.last) return;
    try {
      if(read(d)!==d.last) throw Error("Conflicto");
      const rows=drafts.Get(d.id).filter(r=>r.original!==d.original || r.mid!==d.mid);
      if(text!==d.original || rows.some(r=>!r.mid && r.original===d.original)) rows.push({original:d.original,mid:d.mid,text});
      drafts.Set(d.id,rows);
      if(read(d)!==text) throw Error("Sin guardar");
      d.last=text; d.error=false;
    } catch(_){ d.error=true; }
    redraw.Fire();
  });
  ctx.AddCommand({id:"guion",title:"Pedir guion editable",slash:{name:"guion"},run(){
    if(!chat.Active()) return;
    chat.InsertText("Entregá el guion Markdown completo entre una línea <!-- guion y otra línea -->, sin cercas de código. Poné el título fuera, antes del bloque. Tema o cambios: ");
    chat.Focus();
  }});
  const timeline=get("Timeline");
  function extract(t){
    if(!t || t.role!=="assistant" || !t.completed) return;
    const article=/(?:^|\n)<!-- guion[ \t]*\r?\n([\s\S]*?)\r?\n-->(?:\s|$)/i.exec(t.text);
    if(article && article[1].trim()) return article[1];
    const m=/(?:^|\n)\x60{3}guion[ \t]*\r?\n([\s\S]*?)\r?\n\x60{3}[ \t]*(?:\r?\n|$)/i.exec(t.text);
    if(m && m[1].trim()) return m[1];
  }
  function markdown(text){
    return text.replace(/^(HOOK|PROBLEMA|INSIGHT \/ SOLUCIÓN|SOLUCIÓN|PRUEBA SOCIAL|CTA|DESARROLLO|CIERRE)[ \t]*$/gm,"## $1");
  }
  let tap=null;
  editor.FocusChanged.Connect(focused=>{
    const d=active;
    if(!focused && d && !d.error) task.defer(()=>{
      if(active===d && !editor.Focused() && !d.error) close();
    });
  });
  function begin(d,index){
    if(!current(d) || active?.error) return;
    const last=read(d), parts=last.split(/(\r?\n[ \t]*\r?\n+)/);
    if(index>=parts.length) return;
    const prefix=/^#{1,6} +/.exec(parts[index])?.[0] || "";
    active=null;
    editor.SetText(parts[index].slice(prefix.length));
    const state={...d,index,last,parts,before:parts.slice(0,index).join("")+prefix,after:parts.slice(index+1).join("")};
    active=state;
    redraw.Fire();
    task.defer(()=>{if(active===state && current(d)) editor.Focus();});
  }
  function press(d,i){
    if(!current(d)) return;
    const now=get("System").Now();
    if(tap && tap.side===d.side && tap.mid===d.mid && tap.id===d.id && tap.server===d.server && tap.i===i && now-tap.at<=500){
      tap=null;begin(d,i);
    }else tap={side:d.side,mid:d.mid,id:d.id,server:d.server,i,at:now};
  }
  ctx.AddCommand({id:"editar",title:"Ir al último guion",slash:{name:"editar-guion"},run(){
    const s=sessions.Routed();
    if(!s) return;
    const t=timeline.Turns(s.id).slice().reverse().find(extract);
    if(t) timeline.ScrollToMessage(s.id,t.messageId);
  }});
  ctx.AddSlot({id:"article",at:"session.message.footer",render(_,p){
    const s=sessions.Routed();
    if(!s || p.sessionId!==s.id || !p.messageId) return null;
    const original=extract(timeline.Turns(s.id).find(t=>t.messageId===p.messageId));
    if(!original) return null;
    const d={server:s.serverId,id:s.id,mid:p.messageId,original};
    if(!current(d)) return null;
    return article({...d,side:false},_.dark);
  }});
  ctx.AddPanel({id:"reader",title:"Guion",icon:"guion-document",launcher:false,transient:true,width:760,
    onClose(){if(active?.side && !active.error) close();expanded=null;},
    render(view,p){
      if(!expanded || p.sessionId!==expanded.id || !current(expanded)) return ui.text("Abrí un guion desde el chat.");
      return ui.col({w:p.width,h:p.height,pad:16,gap:12},[
        toolbar(expanded),
        ui.col({key:"reading",w:"full",grow:1,scrollY:true},[article(expanded,view.dark)])
      ]);
    }
  });
  function toolbar(d){
    const key=d.side?"reader-":"";
    const label=d.side?"Volver al chat":"Ampliar guion";
    return ui.row({w:"full",justify:"between",align:"center"},[
      ui.iconButton({key:key+"copy",icon:"guion-copy",label:"Copiar guion",help:"Copiar guion",onPress(){
        if(current(d)) get("System").CopyText(read(d));
      }}),
      ui.iconButton({key:key+"expand",icon:d.side?"guion-collapse":"guion-expand",label,help:label,onPress(){
        if(!current(d) || active?.error) return;
        if(d.side) layout.ClosePanel("reader",{sessionId:d.id});
        else {
          expanded={...d,side:true};
          layout.OpenPanel("reader",{sessionId:d.id});
          redraw.Fire();
        }
      }})
    ]);
  }
  // Match the native multiline field metrics, including tracking for line breaks.
  function paragraph(part){
    const source=markdown(part);
    const heading=/^#{1,6} +([^\n]+)$/.exec(source);
    const body=heading?heading[1]:source;
    if(!/[\n*_\x60\[~]|^(- |---|>|\d+\. )/.test(body))
      return ui.text(body || "…",{size:13,lineHeight:17.5,wrap:true,tracking:-0.04,color:"text-strong",weight:heading?600:440,w:"full"});
    return ui.markdown({source:heading?"**"+body+"**":source,w:"full",size:13,lineHeight:17.5,selectable:false});
  }
  function article(d,dark){
    const a=active && current(active) && active.mid===d.mid && active.side===d.side?active:null;
    const parts=a?a.parts:read(d).split(/(\r?\n[ \t]*\r?\n+)/);
    const children=d.side?[]:[toolbar(d)];
    const prefix=d.side?"reader-":"";
    for(let i=0;i<parts.length;i+=2){
      if(a && a.index===i){
        // Let wrapped text size the row: the native editor reserves two lines even for one.
        // Pin the field over that measurement and clip its focus ring.
        const field=ui.field({
          key:prefix+"body-"+i,editor,w:"full",h:"full",label:"Párrafo",multiline:true,
          fill:"#00000000",border:"#00000000",borderWidth:0,radius:0,minH:24,maxH:8000,
          onSubmit(){
            if(active===a && current(d) && !a.error && read(d)===a.before+editor.Text()+a.after) close();
          }
        });
        children.push(ui.col({w:"full",pad:8},[
          ui.text((editor.Text() || " ")+(editor.Text().endsWith("\n")?" ":""),{opacity:0,w:"full",wrap:true,size:13,lineHeight:17.5,tracking:-0.04,weight:440}),
          ui.col({pin:{left:2,right:2,top:2,bottom:2},clip:true},[ui.col({pin:{left:-2,right:-2,top:-2,bottom:-2}},[field])])
        ]));
      }else{
        children.push(ui.col({key:prefix+"part-"+i,w:"full",pad:8,minH:24,cursor:"text",onPress:()=>press(d,i)},[
          paragraph(parts[i])
        ]));
      }
    }
    if(a?.error) children.push(ui.text("Sin guardar · copiá el párrafo antes de salir"));
    return ui.col(d.side?{w:"full",gap:4,pad:8}:{
      w:"full",gap:2,px:12,pt:10,pb:12,radius:18,
      fill:dark?"#252525":"#f7f7f7",border:dark?"#414141":"#dedede"
    },children);
  }
});