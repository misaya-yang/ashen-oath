import {whiteClothDelivered,whiteClothEligible} from '../data/whiteClothPassage';
import {runtime} from '../game/Runtime';

export function WhiteClothLetter(){
 const c=runtime.campaign;if(!c||!whiteClothEligible(c.state))return null;
 if(whiteClothDelivered(c.state))return <p data-cloth-receipt>弦生把第七盏灯描亮，又在港图背面画了一道梯：“衣室本来就是往上搬钟的。扶手系白布的那条，不经过唱席。”</p>;
 return c.canDeliverClothWord()?<button className="small" data-cloth-letter onClick={()=>runtime.act(()=>c.deliverClothWord())}>替小禾在港簿上报平安</button>:null;
}
