// A round contains only listed sites. Looking ahead reserves addresses, not visits.
class NeighborhoodFeed {
  constructor(catalog,mode,tuning){
    this.catalog=catalog;
    this.mode=mode;
    this.tuning=tuning;
    this.seen=new Set();
    this.queue=[];
  }
  visited(base){
    this.seen.add(base);
    this.queue=this.queue.filter(url=>url!==base);
  }
  plan(here){
    const rows=[...this.catalog.values()].filter(row=>row.listed && !this.tuning.skips.includes(row.base) &&
      (this.mode!=='playable' || row.playable));
    const options=rows.filter(row=>row.base!==here);
    if(this.mode==='ring'){
      const sorted=options.map(row=>row.base).sort();
      this.queue=[...sorted.filter(url=>url>(here||'')),...sorted.filter(url=>url<=(here||''))].slice(0,5);
      return this.queue;
    }
    if(options.length && options.every(row=>this.seen.has(row.base))){
      this.seen.clear();
      if(here)this.seen.add(here);
    }
    const fresh=options.filter(row=>!this.seen.has(row.base));
    const available=new Set(fresh.map(row=>row.base));
    this.queue=this.queue.filter(url=>available.has(url));
    const favorites=new Set(this.tuning.likes.flatMap(url=>this.catalog.get(url)?.subjects||[]));
    let last=this.catalog.get(this.queue.at(-1)||here);
    while(this.queue.length<5){
      const candidates=fresh.filter(row=>!this.queue.includes(row.base));
      if(!candidates.length)break;
      let best,high=-Infinity;
      for(const row of candidates){
        let score=Math.random()*3;
        if(last?.creatorKey && row.creatorKey!==last.creatorKey)score+=2;
        if(last?.subjects.length && !row.subjects.some(tag=>last.subjects.includes(tag)))score+=1;
        if(row.subjects.some(tag=>favorites.has(tag)))score+=2;
        if(Date.now()-row.updated<7*86400000)score+=1;
        if(score>high){best=row;high=score;}
      }
      this.queue.push(best.base);last=best;
    }
    return this.queue;
  }
}
