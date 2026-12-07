import {useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {createPortal} from 'react-dom';
export function AnchoredMenu({open,onClose,anchor,label,children,withinDialog=false,id}:{open:boolean;onClose:()=>void;anchor:RefObject<HTMLButtonElement|null>;label:string;children:ReactNode;withinDialog?:boolean;id?:string}){
 const ref=useRef<HTMLDivElement>(null);const [position,setPosition]=useState({left:0,top:0});
 // Keep dialog menus inside the Radix focus trap and above the list without reflow.
 const dialog=withinDialog?anchor.current?.closest<HTMLElement>('[role="dialog"]'):null;
 useLayoutEffect(()=>{
  if(!open)return;
  const trigger=anchor.current,a=trigger?.getBoundingClientRect(),m=ref.current;
  if(!a||!m)return;
  const bounds=dialog?.getBoundingClientRect();
  const left=bounds&&dialog?bounds.left+dialog.clientLeft:0;
  const top=bounds&&dialog?bounds.top+dialog.clientTop:0;
  const width=dialog?.clientWidth||window.innerWidth,height=dialog?.clientHeight||window.innerHeight;
  const w=m.offsetWidth,h=m.offsetHeight;
  const x=Math.max(left+8,Math.min(a.right-w,left+width-w-8));
  const y=a.bottom+h+8<=top+height?a.bottom+6:Math.max(top+8,Math.min(a.top-h-6,top+height-h-8));
  setPosition({left:x-left+(dialog?.scrollLeft||0),top:y-top+(dialog?.scrollTop||0)});
  m.querySelector<HTMLElement>('[role=menuitem]:not(:disabled)')?.focus({preventScroll:true});
  const closeOnScroll=(e:Event)=>{if(!m.contains(e.target as Node))onClose()};
  const closeOutside=(e:Event)=>{const target=e.target as Node;if(!m.contains(target)&&!trigger?.contains(target))onClose()};
  window.addEventListener('resize',onClose);window.addEventListener('scroll',closeOnScroll,true);
  if(dialog)document.addEventListener('pointerdown',closeOutside,true);
  return()=>{
   window.removeEventListener('resize',onClose);window.removeEventListener('scroll',closeOnScroll,true);
   if(dialog)document.removeEventListener('pointerdown',closeOutside,true);
   trigger?.focus({preventScroll:true});
  };
 },[open,dialog]);
 if(!open||(withinDialog&&!dialog))return null;
 return createPortal(<>{!dialog&&<div className="bubble-menu-backdrop" onPointerDown={onClose}/>}<div id={id} ref={ref} role="menu" aria-label={label} className="bubble-menu" style={dialog?{...position,position:'absolute',maxWidth:'calc(100% - 16px)',maxHeight:'calc(100% - 16px)'}:position} onKeyDown={e=>{if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();e.stopPropagation();onClose();return}if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const items=[...e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)')];const i=items.indexOf(document.activeElement as HTMLElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus()}}}>{children}</div></>,dialog||document.body);
}
