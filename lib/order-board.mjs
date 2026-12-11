import {statusOrder} from './order-status.mjs';

export function fitOrderBoard(orders,space){
  if(!space)return null;
  let scale=1,layoutSpace={...space},packed;
  for(let attempt=0;attempt<80;attempt++){
    layoutSpace={...space,height:space.height/scale};
    packed=packOrderBoard(orders,{...layoutSpace,rowHeight:64});
    if(packed)break;
    scale*=.85;
  }
  if(!packed)throw new Error('Unable to fit order board');
  let low=64,high=180;
  while(high-low>1){const mid=Math.floor((low+high)/2);if(packOrderBoard(orders,{...layoutSpace,rowHeight:mid}))low=mid;else high=mid;}
  return {columns:packOrderBoard(orders,{...layoutSpace,rowHeight:low}),rowHeight:low,scale,space:layoutSpace};
}

export function packOrderBoard(orders,{height,columns,rowHeight=56}){
  const groups=statusOrder.map(status=>({status,items:orders.filter(order=>order.status===status)}));
  const header=112,gap=12,emptyRow=48;
  function pack(limit){
    const result=[[]];let used=0;
    for(const group of groups){
      let offset=0;
      do{
        const minimum=header+(group.items.length?rowHeight:emptyRow);
        if(used&&limit-used<minimum){result.push([]);used=0;}
        const count=group.items.length?Math.max(1,Math.floor((limit-used-header)/rowHeight)):0;
        const items=group.items.slice(offset,offset+count);
        result.at(-1).push({status:group.status,items,continued:offset>0});
        used+=header+(items.length?items.length*rowHeight:emptyRow)+gap;
        offset+=items.length;
      }while(offset<group.items.length);
    }
    return result;
  }
  let fitted=pack(height);
  if(fitted.length>columns)return null;
  let low=160,high=Math.floor(height);
  while(high-low>1){const mid=Math.floor((low+high)/2);if(pack(mid).length<=columns)high=mid;else low=mid;}
  return pack(high);
}
