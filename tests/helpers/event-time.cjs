module.exports=(c,E)=>(id,active=true,from=c.liveEventSettings.epoch)=>{
 for(let n=0;n<30*24*12;n++){const now=from+n*300000;if(E.has(id,now)===active)return now}
 throw Error('No matching event: '+id);
};
