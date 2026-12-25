import type {PathId} from './advancedArts';

export const company:Record<PathId,{name:string;vow:string;voice:string}> = {
 swordsman:{name:'燕迟',vow:'断刃的另一半，还在西桥那头。',voice:'留条路，我来开！'},
 mage:{name:'泠砂',vow:'师父教我算潮汐，没教我替人改星图。',voice:'往左半步。就是现在。'},
 paladin:{name:'贺兰',vow:'徽章折了。第十三声，我自己听。',voice:'这一剑我来签。'},
 assassin:{name:'墨灯',vow:'账上少一个名字，门外就得多点一盏灯。',voice:'别回头，背后交给我。'},
 guardian:{name:'磐岳',vow:'那封撤退令，我迟了整整一个冬天。',voice:'往我盾后站！'},
 priest:{name:'乌铎',vow:'熔了矿井的丧钟，正好铸一柄锤。',voice:'听，钟又响了。'},
 elementalist:{name:'曜璃',vow:'我拆过那座炉子，里面有人敲了三下。',voice:'三声之后，封炉！'},
};
