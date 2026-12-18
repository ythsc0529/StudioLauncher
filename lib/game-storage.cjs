'use strict';
function gameStorage(input){
    if(!input||typeof input!=='object'||Array.isArray(input))return {};
    const output={};let bytes=0;
    for(const [key,value] of Object.entries(input).slice(0,300)){
        if(typeof value!=='string'||key.length>200||/firebase|token|password|credential|^auth/i.test(key))continue;
        if(value.length>16000||bytes+key.length+value.length>60000)continue;
        output[key]=value;bytes+=key.length+value.length;
    }
    return output;
}
module.exports={gameStorage};
