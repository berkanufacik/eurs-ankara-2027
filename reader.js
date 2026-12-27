const {labels,links,options,ratio,title}=publication
document.title=title
const $=q=>document.querySelector(q),book=$('#book'),menu=$('select'),detail=$('dialog')
const count=labels.length
const pageImage=n=>n+'.jpg'+(n===1||n===count?'?v=4':'')
book.innerHTML=labels.map((title,i)=>`<div class="sheet"><img draggable="false" src="${pageImage(i+1)}" alt=""></div>`).join('')
labels.forEach((label,i)=>menu.add(new Option((i+1)+' · '+label,i)))
document.querySelectorAll('.sheet').forEach((sheet,i)=>{
 sheet.firstChild.alt=publication.text?.[i]||labels[i]
 for(const [target,x,y,w,h] of links[i]){
  const area=document.createElement('a')
  area.href='#page-'+(target+1)
  area.setAttribute('aria-label',labels[target])
  area.style.cssText='left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%'
  sheet.append(area)
 }
})
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(x,max))
const deepLink=()=>clamp(Number(location.hash.match(/^#page-(\d+)$/)?.[1]||1)-1,0,count-1)
let active=0,focusPage=deepLink(),wide=false,width,height,gesture,turn,frame,queue=[]
let reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const flip=new St.PageFlip(book,{size:'stretch',width:740,height:740/ratio,minWidth:300,minHeight:1,
 maxWidth:3000,maxHeight:4200,showCover:true,usePortrait:true,autoSize:false,
 useMouseEvents:false,showPageCorners:false,maxShadowOpacity:.19,flippingTime:options.duration})
const ctl=flip.getFlipController.bind(flip)
const spread=n=>wide&&n>0?n-(n%2===0?1:0):n
const end=n=>wide&&n>0&&n<count-1?n+1:n
const offset=n=>!wide?0:n===0?-width/2:n===count-1?width/2:0
function position(x){book.style.transform='translate3d('+x+'px,0,0)'}
function sync(n){
 active=spread(n)
 focusPage=n
 menu.value=n
 position(offset(active))
 const last=end(active)
 $('output').textContent=(active+1)+(last>active?'–'+(last+1):'')+' / '+count
 $('#previous').disabled=!active
 const atEnd=last===count-1
 $('nav').classList.toggle('atEnd',atEnd)
 $('nav a').textContent=atEnd?'Download PDF':'↓ PDF'
 $('#next').disabled=atEnd
 $('#motion').setAttribute('aria-pressed',String(reduced))
 if(location.hash!=='#page-'+(n+1))history.replaceState(null,'','#page-'+(n+1))
}
function size(){
 const stage=$('main')
 wide=stage.clientWidth>=options.dualWidth
 width=Math.floor(Math.min((stage.clientWidth-16)/(wide?2:1),(stage.clientHeight-18)*ratio))
 height=Math.ceil(width/ratio)
 Object.assign(book.style,{width:width*(wide?2:1)+'px',height:height+'px'})
 flip.getSettings().minWidth=wide?width*.85:width*.75
 // Portrait is selected by the engine when block width < 2 × minWidth.
}
size()
flip.loadFromHTML(document.querySelectorAll('.sheet'))
function clearFold(){
 cancelAnimationFrame(frame)
 if(!turn)return
 if(turn.stage){
  turn.stage.remove()
  book.style.opacity=''
  turn=null
  return
 }
 const render=flip.getRender()
 render.setBottomPage(null)
 render.setFlippingPage(null)
 render.clearShadow()
 ctl().setState('read')
 ctl().reset()
 turn=null
}
function go(n){
 gesture=null
 queue=[]
 clearFold()
 n=clamp(n,0,count-1)
 flip.turnToPage(n)
 sync(n)
}
function resize(){
 const target=focusPage
 clearFold()
 size()
 flip.update()
 go(target)
 if(detail.open)scale(zoom)
}
flip.on('init',()=>go(focusPage))
addEventListener('resize',resize)
document.addEventListener('fullscreenchange',resize)
addEventListener('hashchange',()=>go(deepLink()))
// A rigid cover turns around the binding. Inner pages retain the flexible fold.
function mountCover(back){
 const stage=document.createElement('div')
 stage.className='coverStage'+(back?' rear':'')
 stage.setAttribute('aria-hidden','true')
 stage.style.cssText='width:'+2*width+'px;height:'+height+'px;perspective:'+width*14+'px'
 const leaf=document.createElement('div')
 leaf.className='leaf'
 const face=n=>{
  const img=new Image()
  img.src=pageImage(n)
  return img
 }
 leaf.append(face(back?count:1),face(back?count-1:2))
 stage.append(face(back?count-2:3),leaf)
 $('main').append(stage)
 book.style.opacity='0'
 return stage
}
function begin(dir,top=false){
 const to=dir>0?end(active)+1:spread(active-1)
 if(to<0||to>=count)return false
 if(reduced){go(to);return false}
 const cover=[active,to].some(n=>n===0||n===count-1)
 if(wide&&cover){
  const back=active===count-1||to===count-1
  turn={to,dir,cover,back,opening:active===0||active===count-1,stage:mountCover(back)}
  draw(0)
  return true
 }
 const bounds=flip.getBoundsRect()
 if(!ctl().start({x:dir>0?bounds.left+2*bounds.pageWidth-2:2,y:top?1:height-1}))return false
 ctl().setState('user_fold')
 turn={to,dir,top,cover,progress:0,start:offset(active),finish:offset(to)}
 return true
}
function draw(p){
 const t=turn
 t.progress=p
 if(t.stage){
  const q=t.opening?p:1-p,sign=t.back?1:-1
  const shift=sign*width*.25*(1+Math.cos(Math.PI*q))
  const scale=1-Math.sin(Math.PI*q)/14
  t.stage.style.transform='translate(-50%,-50%) translateX('+shift+'px) scale('+scale+')'
  t.stage.lastChild.style.transform='rotateY('+sign*180*q+'deg)'
  t.stage.style.setProperty('--shade',String(.21*Math.sin(Math.PI*q)))
  return
 }
 const bend=Math.sin(Math.PI*p)*Math.min(58,height*.076)
 ctl().do({x:width*(1-2*clamp(p,.001,.999)),y:t.top?bend:height-bend})
 position(t.start+(t.finish-t.start)*p)
}
function settle(commit){
 if(!turn)return
 const start=turn.progress,target=commit?1:0
 const speed=turn.cover?options.coverDuration||800:options.duration
 const duration=Math.max(110,speed*Math.abs(target-start))
 const time=performance.now()
 function tick(now){
  const u=clamp((now-time)/duration)
  draw(start+(target-start)*u*u*(3-2*u))
  if(u<1){frame=requestAnimationFrame(tick);return}
  const n=commit?turn.to:active
  clearFold()
  flip.turnToPage(n)
  sync(n)
  if(queue.length)step(queue.shift())
 }
 frame=requestAnimationFrame(tick)
}
function step(dir){
 if(turn){if(queue.length<5)queue.push(dir);return}
 if(begin(dir))settle(true)
}
book.addEventListener('click',ev=>{
 const a=ev.target.closest('a')
 if(a){ev.preventDefault();if(!turn)go(Number(a.hash.slice(6))-1)}
})
book.onpointerdown=ev=>{
 if(turn||gesture||ev.button!==0||ev.target.closest('a'))return
 const box=book.getBoundingClientRect()
 const x=ev.clientX-box.left-(wide&&active===0?width:0)
 const span=end(active)>active?width*2:width
 if(x<0||x>span)return
 const dir=x<span/2?-1:1
 const edge=Math.min(x,span-x)<Math.min(80,width*.2)
 if(!edge&&ev.pointerType==='mouse')return
 book.setPointerCapture(ev.pointerId)
 gesture={id:ev.pointerId,x:ev.clientX,y:ev.clientY,dir,edge,top:ev.clientY-box.top<height/2}
}
book.onpointermove=ev=>{
 if(!gesture||ev.pointerId!==gesture.id)return
 const dx=gesture.x-ev.clientX
 if(!turn&&Math.abs(dx)>8){
  if(ev.pointerType!=='mouse')gesture.dir=Math.sign(dx)
  if(dx*gesture.dir<0||reduced)return
  begin(gesture.dir,gesture.top)
 }
 if(turn)draw(clamp(dx*gesture.dir/(width*(wide?1.45:1))))
}
function release(ev,cancel){
 const g=gesture
 if(!g||ev.pointerId!==g.id)return
 gesture=null
 if(turn)settle(!cancel&&turn.progress>.28)
 else if(!cancel){
  const dx=g.x-ev.clientX
  if(Math.abs(dx)>36)step(Math.sign(dx))
  else if(g.edge&&Math.abs(dx)<8)step(g.dir)
 }
}
book.onpointerup=ev=>release(ev,false)
book.onpointercancel=book.onlostpointercapture=ev=>release(ev,true)
$('#previous').onclick=()=>step(-1)
$('#next').onclick=()=>step(1)
menu.onchange=()=>{go(Number(menu.value));menu.blur()}
$('#motion').onclick=()=>{reduced=!reduced;go(focusPage)}
$('#full').hidden=!document.fullscreenEnabled
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
let zoom=1
function scale(n){
 zoom=clamp(n,0,options.zoom.length-1)
 $('#canvas').style.width=width*options.zoom[zoom]+'px'
 $('.zoomTools span').textContent=Math.round(options.zoom[zoom]*100)+'%'
 $('#less').disabled=!zoom
 $('#more').disabled=zoom===options.zoom.length-1
}
$('#zoom').onclick=()=>{
 go(focusPage)
 $('#canvas').replaceChildren()
 for(let i=active;i<=end(active);i++){
  const img=new Image()
  img.src=pageImage(i+1)
  img.alt=labels[i]
  $('#canvas').append(img)
 }
 detail.showModal()
 scale(2)
 detail.scrollTo(0,0)
}
$('#less').onclick=()=>scale(zoom-1)
$('#more').onclick=()=>scale(zoom+1)
$('#close').onclick=()=>detail.close()
addEventListener('keydown',ev=>{
 if(detail.open||ev.target===menu||ev.altKey||ev.ctrlKey)return
 if(ev.key==='ArrowLeft')step(-1)
 if(ev.key==='ArrowRight')step(1)
 if(ev.key==='Escape'&&turn){gesture=null;queue=[];cancelAnimationFrame(frame);settle(false)}
})
$('#again').onclick=()=>go(0)
$('#toc').onclick=()=>go(1)
