const cached=new Map();
export async function collectPlayerHomes({ids,readHome,signal,onProgress=()=>{},force=false}) {
  let next=0,completed=0;
  async function worker(){while(next<ids.length){signal?.throwIfAborted();const id=ids[next++];try{
    let entry=cached.get(id);
    if(force||!entry||Date.now()-entry.cachedAt>=300000){
      const data=await readHome(id,signal);
      if(data.playerId!==id||!["verified","not-returned","ambiguous"].includes(data.status)||!Number.isFinite(data.checkedAt))throw Error("Invalid home-community response.");
      if(data.status==="verified"&&(!/^[1-9][0-9]{0,24}$/.test(data.community?.id)||!Number.isSafeInteger(data.community.overallRank)||data.community.overallRank<1))throw Error("Invalid verified community.");
      signal?.throwIfAborted();entry={data,cachedAt:Date.now()};cached.set(id,entry);if(cached.size>500)cached.delete(cached.keys().next().value);
    }
    onProgress({id,data:entry.data,completed:++completed,total:ids.length});
  }catch(error){if(signal?.aborted)throw error;onProgress({id,error:true,completed:++completed,total:ids.length});}}}
  await Promise.all(Array.from({length:Math.min(2,ids.length)},worker));
}
