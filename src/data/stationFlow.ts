/**
 * 副本流脚本：每站的入场字幕、本站规矩、过场字幕与完成条件。
 * 文字预算：字幕单句 ≤20 字，每站入场 ≤4 句。故事靠画面与动作推进，
 * 这里只留短剧式的字幕，不再有整页文字。
 */
export interface StationFlow {
  /** 入场镜头字幕，逐句淡入 */
  intro: string[];
  /** 本站规矩（禁忌），入场后常驻一角，玩家犯忌的参照 */
  rule: string;
  /** 离开本张时的过场字幕 */
  outro: string;
  /** 探索几个热点后可继续前行 */
  requiredExplore: number;
}

export const STATION_FLOW: Record<string, StationFlow> = {
  'station-01': {
    intro: ['雨下了一夜。', '巷口的灯，还亮着。', '有人叫你。'],
    rule: '夜里有人叫你名字，不要应。',
    outro: '你没有应。雨声替你应了。',
    requiredExplore: 2,
  },
  'station-02': {
    intro: ['旧书摊还没收。', '灯下压着一本书。', '书名叫《尸变》。'],
    rule: '扉页上的名字，不要念出声。',
    outro: '摊主一直看着你走远。',
    requiredExplore: 2,
  },
  'station-03': {
    intro: ['教室空了。', '课桌上，字写了一半。', '笔尖停在「沈」字。'],
    rule: '别人写了一半的字，不要替他写完。',
    outro: '桌底的敲击，跟到了门口。',
    requiredExplore: 2,
  },
  'station-04': {
    intro: ['祖宅的门，自己开了。', '红嫁衣挂在堂屋。', '像刚从水里捞起来。'],
    rule: '嫁衣不能碰，供品不能动。',
    outro: '衣架转了半圈，停住了。',
    requiredExplore: 2,
  },
  'station-05': {
    intro: ['唢呐响了。', '哭声也响了。', '红的和白的，撞上了。'],
    rule: '红白队相遇，让路，莫回头。',
    outro: '两队从你身边过去，没人看你。',
    requiredExplore: 2,
  },
  'station-06': {
    intro: ['纸扎铺还开着。', '纸人排成一排。', '都在等名字。'],
    rule: '纸人没点眼睛，不能给它起名字。',
    outro: '你数了数，纸人多了一个。',
    requiredExplore: 2,
  },
  'station-07': {
    intro: ['客栈后廊，灯一盏一盏灭。', '身后有脚步。', '始终差三步。'],
    rule: '门槛不能踩，夜里过廊不要数门。',
    outro: '木闸落下，脚步停在门外。',
    requiredExplore: 2,
  },
  'station-08': {
    intro: ['戏台开锣了。', '台下没有人。', '唱的是拉魂腔。'],
    rule: '台上喊错名字，台下不要答应。',
    outro: '空座位应了一声，戏就停了。',
    requiredExplore: 2,
  },
  'station-09': {
    intro: ['放映机自己转起来。', '胶片里，是一家人。', '中间那个，太高了。'],
    rule: '胶片里的人看你时，不要暂停。',
    outro: '最后一帧，他离镜头近了一格。',
    requiredExplore: 2,
  },
  'station-10': {
    intro: ['游戏铺只剩一台机子亮着。', '屏幕上，是你的存档。', '第三次。'],
    rule: '第三次存档，不要读。',
    outro: '屏幕暗了，倒影里还有人。',
    requiredExplore: 2,
  },
  'station-11': {
    intro: ['旅社账房，灯还亮着。', '夜簿摊在柜台上。', '黑白两位，等着核名。'],
    rule: '核对名字时，一个字都不能念错。',
    outro: '笔落下了。名字，各归各位。',
    requiredExplore: 2,
  },
  'station-12': {
    intro: ['天快亮了。', '石桥上，七盏灯。', '只剩你手里这盏，没点。'],
    rule: '灯只能点一盏。点错的人，回不了家。',
    outro: '河面浮起所有写错的名字。',
    requiredExplore: 2,
  },
};

export const ENDING_FLOW: Record<string, { lines: string[]; label: string }> = {
  'ending_release': {
    label: '点灯，送母亲回家',
    lines: ['你划开那个名字。', '沈，归家。', '灯顺水去了。', '天亮了。'],
  },
  'ending_called': {
    label: '接过黄灯，守这条巷子',
    lines: ['你接过黄灯。', '母亲的影子，散在晨雾里。', '从今夜起，巷口的灯归你点。', '有人叫你名字时，记得不要应。'],
  },
};

/** 每站入场视频（AI 生成，贴合进副本作入场镜头）；没有的站走字幕+3D 场景。 */
export const STATION_VIDEO: Record<string, string> = {
  'station-01': '/assets/video/station-01.mp4',
  'station-02': '/assets/video/station-02.mp4',
  'station-03': '/assets/video/station-03.mp4',
  'station-04': '/assets/video/station-04.mp4',
  'station-05': '/assets/video/station-05.mp4',
  'station-06': '/assets/video/station-06.mp4',
  'station-07': '/assets/video/station-07.mp4',
  'station-08': '/assets/video/station-08.mp4',
  'station-09': '/assets/video/station-09.mp4',
  'station-10': '/assets/video/station-10.mp4',
  'station-11': '/assets/video/station-11.mp4',
  'station-12': '/assets/video/station-12.mp4',
};

/** 手机竖屏版入场视频（9:16）；缺失时回退横屏版。 */
export const STATION_VIDEO_PORTRAIT: Record<string, string> = {
  'station-01': '/assets/video/station-01-portrait.mp4',
  'station-02': '/assets/video/station-02-portrait.mp4',
  'station-03': '/assets/video/station-03-portrait.mp4',
  'station-04': '/assets/video/station-04-portrait.mp4',
  'station-05': '/assets/video/station-05-portrait.mp4',
  'station-06': '/assets/video/station-06-portrait.mp4',
  'station-07': '/assets/video/station-07-portrait.mp4',
  'station-08': '/assets/video/station-08-portrait.mp4',
  'station-09': '/assets/video/station-09-portrait.mp4',
  'station-10': '/assets/video/station-10-portrait.mp4',
  'station-11': '/assets/video/station-11-portrait.mp4',
  'station-12': '/assets/video/station-12-portrait.mp4',
};
