import {company} from './company';
import {bondVisit, type CoreTownNpcId, type StoryBeat, type StoryScene} from './v7NarrativeCore';
import type {CampaignState} from '../domain/types';

const names: Record<CoreTownNpcId, string> = {
  keeper: '守火人·璃灯', smith: '失臂铁匠·索恩', wanderer: '寻名者·阿兰',
  mentor: '无目剑师·白鸦', xiaohe: '巡夜灯童·小禾',
};

/** Telling the story is the handover. No inventory reward, no interruption on town entry. */
export function bondScene(id: CoreTownNpcId, state: CampaignState): StoryScene | null {
  if (state.town !== 'sanctuary') return null;
  const visit = bondVisit(state, id);
  if (!visit) return null;
  const o = state.v7Oaths;
  const hero = company[state.profession ?? state.classId];
  const conversation = (first: string, ask: string, answer: string, last: string): StoryScene => {
    const npc = (text: string, warm = false): StoryBeat => ({
      speakerId: id, speakerName: names[id], side: 'right', text,
      expression: warm ? 'warm' : 'sorrow', ...(warm ? {cue: 'ember'} : {}),
    });
    return {
      id: visit.sceneId,
      title: visit.title,
      subtitle: visit.stage === 2 ? '阿兰的托付 · 带往退潮庭' : '守火庭 · 心结终章',
      backdrop: 'assets/bg-sanctuary-hd.webp',
      beats: [
        npc(first),
        {speakerId: 'player', speakerName: hero.name, side: 'left', expression: 'neutral', text: ask},
        npc(answer), npc(last, true),
      ],
    };
  };
  switch (id) {
    case 'xiaohe':
      return conversation(
        '窗下这块蓝布，我洗了三遍。上面两短一长，怎么也洗不掉。',
        '那是你在笼里敲的暗号。谁给你的？',
        o?.act1_lamp === 'open_road'
          ? '循着白布逃出来的炭工。最后一个人过桥时，扯了块袖子叫我别再等了。'
          : '那晚在窗下挤过一宿的炭工。他们说，挤是挤了些，一个也没冻着。',
        '那我把它系在灯把上。以后我在前头带路，听见这三声，才算人到齐了。',
      );
    case 'mentor':
      return conversation(
        o?.act2_bell === 'post_names'
          ? '有人往钟楼的榜上添了第三十个名字。是我。底下还钉了半截钟绳。'
          : '有一封抄本退回来了。里面没信，只有半截按钟的绳子。',
        '您带着这截绳子练了半天，怎么一次都没拔剑？',
        '北坡的伤兵说，想听一遍没来得及听的警钟。我一摸绳子，手就发抖。',
        '你来握剑，我来敲。钟声停下之前，听清风从哪边来。',
      );
    case 'wanderer':
      return visit.stage === 2
        ? conversation(
            '我在渡口等了三天。下船的人里，没一个认得这块木牌。',
            '木牌上只有一块焦斑。你爱人的名字呢？',
            '我想不起来了。她每次出炉都要烤焦一张麦饼，说那张留给我。',
            '带这块木牌去月井吧。万一她也忘了，就让她闻一闻。',
          )
        : conversation(
            '我照她的法子烤了整整一炉。头一张饼，怎么也烤不焦。',
            '原来她是故意的？',
            '嗯。烤焦了就卖不出去。铺子再忙，我回来也有一口吃的。',
            o?.act3_name === 'burn_deed'
              ? '这张热的归你。新册子翻开了，头一个名字，你自己写。'
              : '这张热的归你。明天我照旧去井边点灯，会记得给自己也留一张。',
          );
    case 'smith':
      return o?.act4_anvil === 'forge_axles'
        ? conversation(
            '三十六扇门，三十五扇都装好了。偏偏这最后一扇，旧门板小了一寸。',
            '门上这一排刻痕……是量孩子个头用的？',
            '我徒弟一年刻一道。最后那道，是他出征前垫着脚刻的。',
            '替我扶住。往后谁家的孩子也能来量。缺的那一寸，我拿锤柄补。',
          )
        : conversation(
            '天一亮我就走。那柄重刃拿来，临走前我得从上头取点东西。',
            '刃根刻的这个字，是你徒弟的姓？',
            '那孩子怕我认不出他打的铁，连废料都要签名。你瞧，这里还剩半个字。',
            '你留着锋。我拿这半个字，去雪线下替他立块碑。',
          );
    case 'keeper':
      return conversation(
        '别翻正面了。四次上路，你的名字都写在背面。',
        '每一行都空着回来的时辰。连一回也没有？',
        '有一回，夜里有人敲了三下。两短一长。我没敢开，怕门外是戴了王冠的你。',
        o?.act5_truth === 'sever_hearth'
          ? '钥匙归你。哪怕你再也不来见我，这道门也不能只从里头开。'
          : '钥匙一人一把。你若回来得晚，敲三下。我一定来开。',
      );
  }
}
