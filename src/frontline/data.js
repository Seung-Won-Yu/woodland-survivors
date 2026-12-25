// RIFT 1.1 production data. Rules and catalog parity are checked by frontline.test.mjs.
export const VERSION = '0.215.0';
// Everything the game says about an operator. Rename one by editing `name`.
export const HEROES = {
  hajin: {
    name: '하진',
    gun: 'H',
    row: 0,
    trait: '관통탄',
    steps: 3,
    role: '표적 옆을 스치면 관통탄이 나가요',
    how: [
      '주황 표적을 단 적 옆으로 달리면 약점이 드러나요',
      '표적이나 약점을 3번 맞히면 줄지어 선 적을 관통탄이 꿰뚫어요',
      '정예와 보스의 약점을 부수면 피해가 2%씩 올라요',
    ],
  },
  daon: {
    name: '다온',
    gun: 'R',
    row: 2,
    trait: '부품',
    steps: 6,
    role: '부품을 주우면 XP가 따라와요',
    how: [
      '파란 표식을 단 적과 정예, 군수함이 부품을 떨어뜨려요',
      '주우면 주변 XP를 끌어오고 3초 동안 빨라져요',
      '6개마다 전리품을 하나 더 얻어요. 한 판에 8번까지예요',
    ],
  },
  maru: {
    name: '마루',
    gun: 'S',
    row: 4,
    trait: '방탄판',
    steps: 12,
    medals: 5,
    role: '코앞의 적을 쓰러뜨리면 보호막이 생겨요',
    how: [
      '몇 걸음 안에서 쓰러뜨린 적만 세요',
      '12명을 채우면 보호막을 6 얻어요. 10초마다 한 번이에요',
      '보호막은 5초 동안 남아요. 그사이 더 깊이 파고드세요',
    ],
  },
};
// Two operators are there from the start. The third joins after a few orders are done.
export const enlisted = (id, medals) => medals >= (HEROES[id].medals || 0);
// Saves made before 0.211 carry the old ids.
export const OLD_HEROES = { marco: 'hajin', fio: 'daon', pio: 'daon' };
// Grade 1 is the tuned campaign. Clearing one opens the next.
export const GRADES = [
  { name: '표준', note: '처음 세 전선', spawn: 1, hp: 1, boss: 1, elite: 1, hurt: 1, pay: 1 },
  { name: '강화', note: '적이 더 많이 몰려와요', spawn: 1.35, hp: 1.1, boss: 1.25, elite: 1, hurt: 1.1, pay: 1.25 },
  { name: '정예', note: '정예가 두 배로 나오고 적이 단단해요', spawn: 1.4, hp: 1.3, boss: 1.5, elite: 2, hurt: 1.2, pay: 1.5 },
  { name: '한계', note: '맞으면 더 아프고 보스가 오래 버텨요', spawn: 1.4, hp: 1.3, boss: 1.65, elite: 2, hurt: 1.3, pay: 2 },
];
// Taken on by hand after the last grade. No reward but pay and a line in the record.
export const CLAUSES = [
  { id: 'dry', name: '구급 두절', line: '적이 구급 상자를 떨어뜨리지 않아요' },
  { id: 'hunt', name: '정예 추격', line: '정예가 더 빠르고 단단하게, 자주 와요' },
  { id: 'hull', name: '증가 장갑', line: '보스 내구가 35% 늘어요' },
  { id: 'sky', name: '악천후', line: '세 전선 모두 날씨가 궂어요' },
  { id: 'fixed', name: '선택 고정', line: '강화를 다시 뽑을 수 없어요' },
];
export const PACKS = [
  { id: 'reroll', name: '예비 도면', line: '강화를 한 번 더 다시 뽑아요', cost: 15 },
  { id: 'charge', name: '선발 포대', line: '지원을 가득 채우고 시작해요', cost: 20 },
  { id: 'relic', name: '전리품 꾸러미', line: '전리품 하나를 들고 시작해요', cost: 30 },
];
export const LINKS = [
  ['H', 'R', 'conduction', '전도 탄막'],
  ['F', 'R', 'thermobaric', '열압 소각'],
  ['H', 'F', 'incendiary', '소이 관통'],
];
export const REGIONS = [
  {
    id: 'coast',
    baseSeconds: 420,
    ordinaryHp: 22,
    eliteHp: 300,
    bossHp: 5000,
    bossGold: 40,
    bossCredits: 10,
    spawnRates: [
      [0, 2.5],
      [30, 3.5],
      [90, 5],
      [210, 7],
      [330, 9],
      [420, 11],
    ],
    residualChallenge: 'pursue_truck',
    residualDeadline: 20,
  },
  {
    id: 'rail',
    baseSeconds: 360,
    ordinaryHp: 30,
    eliteHp: 600,
    bossHp: 8500,
    bossGold: 60,
    bossCredits: 15,
    spawnRates: [
      [0, 5],
      [60, 6],
      [150, 8],
      [270, 10],
      [360, 12],
    ],
    residualChallenge: 'alternating_recovery',
    residualDeadline: 30,
  },
  {
    id: 'harbor',
    baseSeconds: 360,
    ordinaryHp: 40,
    eliteHp: 1000,
    bossHp: 12500,
    bossGold: 100,
    bossCredits: 25,
    spawnRates: [
      [0, 7],
      [60, 9],
      [150, 12],
      [270, 15],
      [360, 18],
    ],
    residualChallenge: 'relay_drones',
    residualDeadline: 30,
  },
];
export const RELICS = [
  {
    id: 'feed_link',
    rarity: 'common',
    stackCap: null,
    name: '급탄 링크',
    effect: '공격이 빨라져요',
    condition: '모든 무기',
    unlock: false,
  },
  {
    id: 'reinforced_casing',
    rarity: 'common',
    stackCap: null,
    name: '강화 탄피',
    effect: '피해가 늘어요',
    condition: '모든 무기',
    unlock: false,
  },
  {
    id: 'expanding_warhead',
    rarity: 'common',
    stackCap: null,
    name: '확장 탄두',
    effect: '공격 범위가 넓어져요',
    condition: '모든 무기',
    unlock: false,
  },
  {
    id: 'magnetic_ring',
    rarity: 'common',
    stackCap: null,
    name: '자기 고리',
    effect: 'XP를 더 멀리서 끌어와요',
    condition: '항상',
    unlock: false,
  },
  {
    id: 'reinforced_armor',
    rarity: 'common',
    stackCap: null,
    name: '강화 장갑',
    effect: '받는 피해가 줄어요',
    condition: '항상',
    unlock: false,
  },
  {
    id: 'luck_patch',
    rarity: 'common',
    stackCap: 25,
    name: '행운 패치',
    effect: '좋은 등급이 더 자주 나와요',
    condition: '항상',
    unlock: false,
  },
  {
    id: 'orbital_shards',
    rarity: 'rare',
    stackCap: null,
    name: '궤도 파편',
    effect: '가까운 적 둘에게 파편이 튀어요',
    condition: '8번 쏠 때마다',
    unlock: false,
  },
  {
    id: 'conduction_coil',
    rarity: 'rare',
    stackCap: null,
    name: '전도 코일',
    effect: '적 셋까지 전기가 번져요',
    condition: '맞힐 때 확률로',
    unlock: false,
  },
  {
    id: 'carbon_catalyst',
    rarity: 'rare',
    stackCap: null,
    name: '탄화 촉매',
    effect: '쓰러진 자리가 폭발해요',
    condition: '불붙은 적을 잡을 때',
    unlock: false,
  },
  {
    id: 'split_fuse',
    rarity: 'rare',
    stackCap: null,
    name: '분열 신관',
    effect: '파편이 갈라져 나가요',
    condition: '로켓이 터질 때',
    unlock: false,
  },
  {
    id: 'pickup_drone',
    rarity: 'rare',
    stackCap: null,
    name: '회수 드론',
    effect: '주변 적에게 파동을 쏴요',
    condition: 'XP를 6번 모을 때마다',
    unlock: false,
  },
  {
    id: 'combat_bandage',
    rarity: 'rare',
    stackCap: null,
    name: '전투 붕대',
    effect: 'HP를 회복해요',
    condition: '정예를 잡을 때',
    unlock: false,
  },
  {
    id: 'thermobaric_heart',
    rarity: 'epic',
    stackCap: null,
    name: '열압 심장',
    effect: '한 번 더 크게 터져요',
    condition: '불붙은 적에 로켓이 닿을 때',
    unlock: false,
  },
  {
    id: 'storm_relay',
    rarity: 'epic',
    stackCap: 5,
    name: '폭풍 중계기',
    effect: '전기가 한 번 더 번져요',
    condition: '전기로 적을 잡을 때',
    unlock: false,
  },
  {
    id: 'medical_generator',
    rarity: 'epic',
    stackCap: null,
    name: '구급 발전기',
    effect: '회복한 만큼 충격파가 퍼져요',
    condition: 'HP를 회복할 때',
    unlock: false,
  },
  {
    id: 'growth_wrench',
    rarity: 'epic',
    stackCap: 6,
    name: '성장 렌치',
    effect: '전리품을 하나 더 얻어요',
    condition: '몇 레벨마다',
    unlock: false,
  },
  {
    id: 'barrage_generator',
    rarity: 'legendary',
    stackCap: 3,
    name: '탄막 발전기',
    effect: '부채꼴로 탄막을 쏴요',
    condition: '12번 쏠 때마다',
    unlock: false,
  },
  {
    id: 'reversal_beacon',
    rarity: 'legendary',
    stackCap: 1,
    name: '역전 신호기',
    effect: '보호막이 생기고 적이 느려져요',
    condition: 'HP 25% 아래에서 전선마다 한 번',
    unlock: false,
  },
  {
    id: 'recycling_belt',
    rarity: 'common',
    stackCap: null,
    name: '재활용 벨트',
    effect: 'G를 얻어요',
    condition: 'XP를 50 모을 때마다',
    unlock: true,
  },
  {
    id: 'speed_boots',
    rarity: 'common',
    stackCap: null,
    name: '급속 부츠',
    effect: '더 빨리 달려요',
    condition: '항상',
    unlock: true,
  },
  {
    id: 'precision_scope',
    rarity: 'rare',
    stackCap: null,
    name: '정밀 조준경',
    effect: '약점 피해가 더 커져요',
    condition: '약점을 맞힐 때',
    unlock: true,
  },
  {
    id: 'heavy_weight',
    rarity: 'rare',
    stackCap: null,
    name: '중량 추',
    effect: '적을 밀어내고 보스를 더 오래 멈춰요',
    condition: '맞힐 때',
    unlock: true,
  },
  {
    id: 'capture_lens',
    rarity: 'epic',
    stackCap: 3,
    name: '노획 렌즈',
    effect: '탄환이 둘로 갈라져요',
    condition: '노획 병기가 벽을 맞힐 때',
    unlock: true,
  },
  {
    id: 'resonance_transmitter',
    rarity: 'legendary',
    stackCap: 2,
    name: '공명 송신기',
    effect: '전기가 번질 기회가 늘어요',
    condition: '맞힐 때 확률로',
    unlock: true,
  },
];
export const CAPTURES = [
  {
    id: 'fan_turret',
    region: 'coast',
    damage: 8,
    projectiles: 5,
    angle: 80,
    range: 240,
    interval: 2.4,
    researchCredits: 50,
  },
  {
    id: 'cross_battery',
    region: 'rail',
    damage: 16,
    projectiles: 2,
    range: 280,
    interval: 3,
    researchCredits: 60,
  },
  {
    id: 'siege_mortar',
    region: 'harbor',
    damage: 40,
    radius: 90,
    interval: 3.6,
    delay: 0.7,
    researchCredits: 80,
  },
];
export const STAGES = ['해안 교두보', '철도 차단', '항구 지휘부'];
// One line on arrival, about the soldier only this front has.
export const STAGE_TIPS = ['', '박격포탄을 적 무리로 유인해요', '방패 돌진은 옆으로 비켜요'];
export const BOSSES = ['강습 장갑차', '교차 포격 열차', '항구 지휘 병기'];
// What a boss does after it turns at half health, for the banner.
export const BOSS_TURNS = ['연달아 돌진하고 포탄을 쏟아요', '포격이 차례로 떨어져요. 푸른 길로', '바다가 덮쳐요. 푸른 틈으로'];
export const QUALITY = [
  { name: '일반', color: '#b6c4c4', points: 1, weight: 60 },
  { name: '희귀', color: '#77bff0', points: 1.4, weight: 30 },
  { name: '영웅', color: '#c29be8', points: 1.8, weight: 9 },
  { name: '전설', color: '#f2bc5b', points: 2.4, weight: 1 },
];
// `pierce` is how many more bodies a round passes through, `repeat` what a second pellet of one
// shot still does to the same man, `shove` how far the first pellet pushes him back.
export const GUNS = {
  H: { name: '기관총', damage: 12, frequency: 5, range: 260, pierce: 1, color: '#ffe0a0' },
  F: { name: '화염방사기', damage: 10, frequency: 1 / 0.3, range: 165, color: '#f7a343' },
  R: { name: '로켓', damage: 32, frequency: 1 / 1.1, range: 300, color: '#f4bb7a' },
  S: { name: '산탄총', damage: 12, frequency: 1.5, range: 180, pierce: 1, repeat: 0.5, shove: 14, color: '#e6d6b3' },
  D: { name: '드론', damage: 29, frequency: 1, range: 200, pierce: 1, color: '#8edaf5' },
  L: { name: '레이저', damage: 9, frequency: 5, range: 320, color: '#a7edf5' },
};
// Reaching L6 asks one question per gun. The first form does more of the same, the second wants
// the player to stand or move differently. `form` on a weapon is the index here.
export const FORMS = {
  H: [
    { name: '관통 총열', line: '두 명을 더 꿰뚫어요' },
    { name: '등 뒤 사격', line: '등 뒤로도 함께 쏴요' },
  ],
  F: [
    { name: '불길', line: '지나온 길에 불이 남아요' },
    { name: '집속 분사', line: '좁고 길게, 더 뜨겁게 태워요' },
  ],
  R: [
    { name: '연속 폭격', line: '두 무리를 차례로 폭격해요' },
    { name: '대형 탄두', line: '한 발이 훨씬 크게 터져요' },
  ],
  S: [
    { name: '산탄 추가', line: '산탄이 2발 늘어요' },
    { name: '충격탄', line: '밀려난 적이 잠깐 멈춰요' },
  ],
  D: [
    { name: '드론 증원', line: '드론이 하나 늘어요' },
    { name: '회전 날', line: '빠르게 돌며 스친 적을 베어요' },
  ],
  L: [
    { name: '잔광', line: '광선이 잠깐 남아요' },
    { name: '쌍광선', line: '다른 쪽 적도 함께 꿰뚫어요' },
  ],
};
export const DOCTRINES = {
  power: { name: '화력', desc: '피해 +8%', first: '피해 +16%' },
  tempo: { name: '속사', desc: '공격 속도 +7%', first: '공격 속도 +14%' },
  coverage: { name: '확장', desc: '공격 범위 +8%', first: '공격 범위 +16%' },
  pickup: { name: '회수', desc: 'XP 끌어오는 거리 +20%', first: 'XP 끌어오는 거리 +40%' },
  learning: { name: '학습', desc: '얻는 XP +10%', first: '얻는 XP +20%' },
  luck: { name: '행운', desc: '행운 +10', first: '행운 +20' },
  armor: { name: '방호', desc: '방어 +5 · 최대 HP +4', first: '방어 +10 · 최대 HP +4' },
  precision: { name: '정밀', desc: '치명타 확률 +4%', first: '치명타 확률 +8%' },
};
// Two cards a run change how the operator fights instead of how much. They come up at these levels.
export const TACTIC_AT = [5, 14];
export const TACTICS = {
  mine: { name: '발밑 지뢰', line: '회피한 자리에 지뢰를 남겨요', tip: '쫓아오는 무리를 달고 있다가 회피하세요' },
  ram: { name: '들이받기', line: '회피로 적을 뚫으며 쓰러뜨려요', tip: '뭉친 곳을 향해 회피하세요' },
  dig: { name: '버티고 쏘기', line: '멈춰 서면 연사가 50% 빨라져요', tip: '1초 동안 자리를 지켜야 켜져요' },
  run: { name: '달리며 쏘기', line: '맞지 않고 계속 달리면 피해가 25% 늘어요', tip: '3초를 달려야 켜지고 멈추거나 맞으면 꺼져요' },
  counter: { name: '받아치기', line: '공격을 회피로 흘리면 피해가 두 배예요', tip: '맞기 직전에 회피하면 4초 동안 켜져요' },
  close: { name: '백병전', line: '코앞의 적에게 피해가 30% 늘어요', tip: '몇 걸음 안까지 붙어서 싸우세요' },
  barrage: { name: '이어지는 포격', line: '지원이 한 번 더 떨어져요', tip: '쏜 자리에 무리를 붙잡아 두세요' },
  last: { name: '벼랑 끝', line: 'HP가 낮으면 연사가 60% 빨라져요', tip: 'HP 40% 아래에서만 켜져요' },
  hunter: { name: '사냥꾼', line: '정예를 잡으면 회피와 지원이 차요', tip: '정예가 보이면 먼저 노리세요' },
};
// Weather over a front, drawn per sortie. Each one gives with one hand and takes with the other.
export const SKIES = {
  night: { name: '밤', line: '멀리 안 보이는 대신 G를 두 배로 얻어요' },
  rain: { name: '비', line: '불이 약해지는 대신 지원이 빨리 차요' },
  storm: { names: ['모래바람', '눈보라', '바닷바람'], line: '적이 느린 대신 더 많이 와요' },
};
export const skyName = (sky, stage) => SKIES[sky].name || SKIES[sky].names[stage];
export const RISKS = [
  { id: 'glass', name: '유리 탄창', gain: '피해 +30%', loss: '받는 피해 +20%' },
  { id: 'pressure', name: '고압 급탄', gain: '공격 속도 +25%', loss: '최대 HP −15%' },
  { id: 'magnet', name: '강력 자석', gain: 'XP 끌어오는 거리 +70%', loss: '이동 속도 −12%' },
];
export const MAP = { width: 4800, height: 3600 };
