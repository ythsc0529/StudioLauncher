'use strict';
// Large game packages may take many minutes; fail stalled transfers, not healthy slow ones.
async function downloadResponse(url,{signal,headers,inactivityTimeout=60000}={}){
    const idle=new AbortController();
    const combined=AbortSignal.any([signal,idle.signal].filter(Boolean));
    let timer;
    const stop=()=>{clearTimeout(timer);combined.removeEventListener('abort',stop);};
    const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>idle.abort(Error('下載連線逾時，請重試')),inactivityTimeout);timer.unref?.();};
    combined.addEventListener('abort',stop,{once:true});
    try{
        refresh();
        const response=await fetch(url,{headers,signal:combined,redirect:'error'});
        if(!response.ok||!response.body){stop();return response;}
        const reader=response.body.getReader();
        const body=new ReadableStream({
            async pull(controller){
                try{const {value,done}=await reader.read();if(done){stop();controller.close();return;}refresh();controller.enqueue(value);}
                catch(error){stop();controller.error(error);}
            },
            cancel(reason){stop();return reader.cancel(reason);}
        });
        return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
    }catch(error){stop();throw error;}
}
module.exports={downloadResponse};
