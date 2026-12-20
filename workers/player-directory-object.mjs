import {DurableObject} from 'cloudflare:workers';
import {readDirectory,refreshDirectory} from './player-directory.mjs';

export class PublicPlayerDirectory extends DurableObject {
  constructor(ctx,env) {super(ctx,env);this.ctx=ctx;}
  async refresh() {
    this.refreshing ||= refreshDirectory(this.ctx.storage).then(async meta=>{
      // Backfill the first pass promptly; subsequent passes refresh in batches.
      await this.ctx.storage.setAlarm(Date.now()+(meta.complete?5:1)*60_000);
    }).catch(async error=>{
      await this.ctx.storage.setAlarm(Date.now()+60_000);throw error;
    }).finally(()=>{this.refreshing=null;});
    return this.refreshing;
  }
  async fetch(request) {
    if(request.method!=='GET'||new URL(request.url).pathname!=='/names')return new Response('Not found',{status:404});
    try {
      if(!await this.ctx.storage.get('meta'))await this.refresh();
      if(!await this.ctx.storage.getAlarm())await this.ctx.storage.setAlarm(Date.now()+60_000);
      return Response.json(await readDirectory(this.ctx.storage),{headers:{'Cache-Control':'no-store'}});
    } catch {return Response.json({error:'Public player directory is temporarily unavailable.'},{status:503});}
  }
  async alarm() {await this.refresh();}
}
