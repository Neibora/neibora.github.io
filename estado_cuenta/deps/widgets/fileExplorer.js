// Each item supplies {path: ['folder', ...], name, detail?, ...}.
// The host handles "file-open" using event.detail. No public URL is required.
(() => {
 'use strict'
 if (customElements.get('panax-file-explorer')) return
 const node=(tag,text='')=>{const el=document.createElement(tag); el.textContent=text; return el}
 class FileExplorer extends HTMLElement {
  constructor(){
   super()
   this.attachShadow({mode:'open'})
   const style=node('style',`
    :host{display:block;color:#173733;font:15px/1.4 system-ui}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    nav{display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:8px 0 12px}
    button{font:inherit;cursor:pointer;border:0;border-radius:8px;color:#07594f;background:transparent;padding:8px 10px;overflow-wrap:anywhere}
    button:hover,button:focus-visible{background:#e8f5f1}
    button:focus-visible{outline:2px solid #0a7569}
    [aria-current]{background:#edf6f3;font-weight:650}
    section{display:grid;grid-template-columns:minmax(120px,1fr) minmax(0,3fr);border:1px solid #d6e6e1;border-radius:12px;overflow:hidden}
    aside{padding:8px;background:#f3f8f7;max-height:52vh;overflow:auto}
    aside button{width:100%;text-align:left}
    aside button[aria-current]{background:#07594f;color:white}
    ul{padding:6px;margin:0;list-style:none;max-height:52vh;overflow:auto}
    li+li{border-top:1px solid #e8efed}
    li button{display:grid;width:100%;text-align:left;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;min-height:48px}
    li button:before{content:'';width:22px;height:18px;background:#168473;clip-path:polygon(0 0,40% 0,52% 20%,100% 20%,100% 100%,0 100%)}
    li .file:before{background:#53766f;width:17px;height:21px;margin-inline:2px;clip-path:polygon(0 0,60% 0,100% 35%,100% 100%,0 100%)}
    strong,small{display:block}
    small{color:#546f68;font-size:13px}
    @media(max-width:560px){section{display:block}aside{display:flex;overflow:auto}aside button{width:auto;white-space:nowrap}li button{gap:8px}}
   `)
   this.nav=node('nav')
   this.nav.setAttribute('aria-label','Ruta de carpetas')
   this.side=node('aside')
   this.side.setAttribute('aria-label','Carpetas principales')
   this.list=node('ul')
   const body=node('section')
   body.append(this.side,this.list)
   this.shadowRoot.append(style,this.nav,body)
  }
  set items(files){
   const folder=()=>({folders:new Map(),files:[],count:0})
   this.root=folder()
   for(const file of files){
    let current=this.root
    for(const name of file.path||[]){
     if(!current.folders.has(name))current.folders.set(name,folder())
     current=current.folders.get(name)
     current.count++
    }
    current.files.push(file)
   }
   this.show([],false)
  }
  show(path,focus=true){
   const button=(name,action)=>{
    const b=node('button',name)
    b.type='button'
    b.onclick=action
    return b
   }
   let current=this.root
   this.nav.replaceChildren(button(this.getAttribute('label')||'Archivos',()=>this.show([])))
   path.forEach((name,i)=>{
    current=current.folders.get(name)
    this.nav.append(node('span','›'),button(name,()=>this.show(path.slice(0,i+1))))
   })
   const here=this.nav.lastElementChild
   here.setAttribute('aria-current','location')
   this.side.replaceChildren()
   for(const name of this.root.folders.keys()){
    const b=button(name,()=>this.show([name]))
    if(path[0]===name)b.setAttribute('aria-current','true')
    this.side.append(b)
   }
   this.side.hidden=!this.side.childElementCount
   this.list.style.gridColumn=this.side.hidden?'1 / -1':'auto'
   this.list.replaceChildren()
   const row=(name,info,suffix,action,isFile)=>{
    const li=node('li'),b=button('',action),label=node('span')
    if(isFile)b.className='file'
    label.append(node('strong',name))
    if(info)label.append(node('small',info))
    b.append(label,node('span',suffix))
    li.append(b)
    this.list.append(li)
   }
   for(const [name,child] of current.folders){
    row(name,child.count+(child.count===1?' archivo':' archivos'),'›',()=>this.show([...path,name]))
   }
   for(const file of current.files){
    row(file.name,file.detail,file.action||'Abrir',()=>this.dispatchEvent(new CustomEvent('file-open',{detail:file,bubbles:true})),true)
   }
   if(!this.list.childElementCount)this.list.append(node('li','Carpeta vacía'))
   this.list.scrollTop=0
   if(focus)here.focus()
  }
 }
 customElements.define('panax-file-explorer',FileExplorer)
})()
