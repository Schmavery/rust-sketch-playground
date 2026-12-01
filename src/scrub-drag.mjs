// Ordinary captured dragging: no pointer lock or cursor hiding.
export function startScrubDrag(handle,event,{move,finish}){
 const doc=handle.ownerDocument,win=doc.defaultView;let active=true;
 function stop(){if(!active)return;active=false;handle.removeEventListener('pointermove',pointerMove);handle.removeEventListener('pointerup',stop);handle.removeEventListener('pointercancel',stop);handle.removeEventListener('lostpointercapture',stop);doc.removeEventListener('mouseup',stop);win?.removeEventListener('blur',stop);try{handle.releasePointerCapture(event.pointerId)}catch{}finish()}
 function pointerMove(e){if(active)move(e.clientX-event.clientX,e)}
 handle.addEventListener('pointermove',pointerMove);handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);handle.addEventListener('lostpointercapture',stop);doc.addEventListener('mouseup',stop);win?.addEventListener('blur',stop);try{handle.setPointerCapture(event.pointerId)}catch{}
 return stop;
}
