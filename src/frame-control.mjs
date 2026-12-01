// Keep the host clock still while paused, excluding paused wall time on resume.
export class FrameControl{
 constructor(now,{preview=false,paused=false}={}){this.readNow=now;this.offset=0;this.preview=preview;this.paused=false;this.presented=false;this.stepBudget=0;this.lastFrameStepped=false;if(preview||paused)this.pause()}
 now(){return(this.paused?this.pausedAt:this.readNow())-this.offset}
 pause(){if(!this.paused){this.pausedAt=this.readNow();this.paused=true}}
 resume(){this.preview=false;this.stepBudget=0;if(this.paused){this.offset+=this.readNow()-this.pausedAt;this.paused=false}}
 step(){this.pause();this.preview=false;this.stepBudget++}
 get canFrame(){return!this.paused||!this.presented||this.stepBudget>0}
 beginFrame(){this.lastFrameStepped=false;if(!this.canFrame)return false;if(this.paused&&this.presented&&this.stepBudget>0){this.stepBudget--;this.pausedAt+=1/60;this.lastFrameStepped=true}return true}
 present(){this.presented=true}
 get captureUpdates(){return!this.preview}
}
