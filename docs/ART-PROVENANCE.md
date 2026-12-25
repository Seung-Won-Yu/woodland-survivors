# 아트 제작 기록

0.215의 `*-v215.webp` 7장과 `src/frontline/atlas.js`는 [pack-art.py](../scripts/pack-art.py)가 기존 PNG 원본을 화면에 필요한 크기로 줄이고 그림마다 경계를 한 번 재서 만듭니다. 새로 그린 그림은 없습니다. 글꼴 `Galmuri11-rift`와 `Galmuri11-Bold-rift`는 [pack-fonts.py](../scripts/pack-fonts.py)가 게임에 나오는 글자만 남긴 것이고, 원본 글꼴과 라이선스는 같은 폴더에 있습니다. 대원 도장은 [paint.js](../src/frontline/paint.js)가 기존 대원 그림의 옷 색만 실시간으로 바꿉니다. 그림이나 문구를 고치면 두 스크립트를 다시 실행합니다. 빠뜨리면 `npm test`가 알려 줍니다.

0.214의 전장 대표 그림 `front-0-v214`~`front-2-v214`는 [front-pictures.mjs](../scripts/front-pictures.mjs)가 게임의 전장과 적, 보스 원화를 배치해 게임과 같은 코드로 그린 장면입니다. 날씨는 [sky-art.js](../src/frontline/sky-art.js), 불타는 보스는 [boss-art.js](../src/frontline/boss-art.js)가 실시간으로 그립니다. 전술, 날씨, 지령 아이콘 14개는 [draw-ui-kit.py](../scripts/draw-ui-kit.py)에 있습니다. 외부 그림이나 생성 이미지를 쓰지 않았습니다.

0.212의 아이콘, 드론과 광선, 창과 단추의 틀(`public/art/ui`)은 [draw-ui-kit.py](../scripts/draw-ui-kit.py)가 코드로 그립니다. 0.213에서 전장에 나는 드론은 [drone.js](../src/frontline/drone.js)가 그립니다. 외부 그림이나 생성 이미지를 쓰지 않았습니다. 고칠 때는 PNG가 아니라 스크립트를 바꾸고 다시 만듭니다.

0.211부터 런타임 WebP 7장(`hangar-v014`·`operators`·`enemies`·`environment-v014`·`coast-armor-v192`·`field-kit-v018`·`shotgun-v193`)은 같은 PNG 원본에서 `cwebp -q 90 -alpha_q 100 -sharp_yuv -m 6`으로 만듭니다. 그림과 투명 경계는 바꾸지 않았고, PNG 원본은 저장소에 그대로 둡니다.

전장마다 다른 군복은 0.213의 `fronts-v213`입니다. `enemies.png`의 자세와 외곽선은 그대로 두고 [restyle-enemies.py](../scripts/restyle-enemies.py)가 옷, 배낭, 방패의 색만 바꿉니다. 진화 카드의 작전도는 [icons.js](../src/frontline/icons.js)가 그립니다. 외부 그림이나 생성 이미지를 쓰지 않았습니다.

대원 그림은 0.214의 `operators-v214`입니다. 위 네 줄은 0.211에서 다시 칠한 하진과 다온 그대로이고, 아래 두 줄이 마루입니다. 마루는 하진과 같은 원본 자세에 빨간 철모와 회색 조끼를 코드로 그렸습니다. `cwebp -q 88 -alpha_q 100 -sharp_yuv -m 6`으로 만듭니다. 기존 `operators.png`의 걷기 자세와 크기는 그대로 두고 [restyle-operators.py](../scripts/restyle-operators.py)가 머리, 머리띠와 모자, 고글, 조끼의 색과 모양을 코드로 다시 칠합니다. 다른 게임의 인물과 닮아 보이던 금발과 붉은 머리띠, 안경을 없애려는 변경입니다. 새로 생성하거나 외부에서 가져온 이미지는 없습니다.

0.201 런타임은 기존 군사 원화·방향별 차체와 코드로 작성한 아이템/조작 기호를 사용합니다. 보급 랙의 무기는 기존 `field-kit-v018.webp`이며, 장비 실루엣·화염·연계·해안 장식은 Canvas 코드로 작성했습니다. [0.201 캡처](RIFT-STAGE1-V0201.md)에 적용 장면을 기록했습니다. [실제 구현 기록](RIFT-STAGES-V0200.md)에 제작 상태와 검증 조건을 구분했습니다.

새 제작 기준은 [시각 기획1.1](RIFT-VISUAL-DESIGN-1.1.md)과 [아이템 아트 명세1.1](RIFT-ITEM-ART-1.1.md)에 정리했습니다. `docs/design/visual-1.1/item-shapes.svg`는 코드로 작성한24종 형태 연구이며 최종 픽셀 원화·게임 반영본이 아닙니다. 화면 배치 초안은 기존 원화 경로를 참조하며 외부 게임 이미지를 사용하지 않습니다.

현재 RIFT의 해안 차량 변경은 [0.192 방향별 입체 원화](MISSION-ART-V192.md)에 기록했습니다. 아래 동물 원화는 초기 프로젝트 버전의 제작 이력입니다.

동물 수호대는 프로젝트의 동물 모험가 원화와 야영지 원화를 기준으로 따뜻한 픽셀 일러스트를 제작했습니다. 2026-11-03 내장 ImageGen으로 보행·공격·적·환경 시트를 생성했으며, 런타임에서는 주요 실루엣 분리, 발 피벗 정렬과 방향별 합성을 적용합니다.

## 현재 사용하는 자산

| 파일 · `public/art/v2/` | 용도 |
| :-- | :-- |
| `party-walk-side.png` | 여섯 대원의 측면 보행 8포즈 |
| `party-walk-front-back.png` | 정면·후면 보행 각 4포즈 |
| `party-combat.png` | 측면·정면 공격 준비·발사·복귀·피격 |
| `party-combat-back.png` | 후면 공격·피격 |
| `enemy-motion.png` | 버섯·돌격병·포자 사수·딱정벌레 모션 |
| `forest-atlas.png` | 풀·흙 등의 지면 텍스처 |
| `forest-props.png` | 수목·바위·야영지·보급·둥지·샘 등 |
| `camp-reference.png` | 기존 야영지 원화, 대원 선택 배경 |

파일별 프롬프트, 참조 파일과 SHA-256은 [생성 기록](../public/art/v2/generation-record.json)에 있습니다. 모든 경로는 저장소 기준입니다. 원본 PNG는 유지하고 런타임에서 정렬합니다.

## 참고 자료와 이전 버전

- [대원 원화](reference/party-base.png)
- [0.1 전투 아틀라스](reference/combat-atlas.png): 현재 런타임에서는 사용하지 않는 이전 버전 기록
- [원화 생성 프롬프트](REFERENCE-ART-PROMPTS.md)

외부 게임의 코드나 아트를 가져오지 않았습니다. 코드와 게임 아트에 대한 별도 재사용 라이선스는 아직 정하지 않았습니다.

## 폰트와 사운드

- **Galmuri 2.40.3** — Lee Minseo, SIL Open Font License 1.1. [프로젝트](https://github.com/quiple/galmuri) · [동봉 라이선스](../public/fonts/woodland/LICENSE.txt)
- **사운드** — `src/game/audio.js`의 Web Audio 합성. 외부 음원 파일이나 재생 CDN에 의존하지 않습니다.
- **배경 음악** — `src/frontline/music.js`. 다섯 곡을 이 프로젝트에서 새로 쓰고 Web Audio로 연주합니다. 기존 곡이나 음원을 가져오지 않았습니다.
