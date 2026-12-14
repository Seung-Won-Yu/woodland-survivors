# RIFT 기획 안내

2026-12-14 · 다음 개발 제안 1.2 · 현재 공개 게임 0.201

**해안에서 피한 보스의 다섯 갈래 공격을 빼앗아 철도에서 길을 연다.** 잔해를 분해해 당장 버틸 수도 있고, 노획해 다음 전선으로 가거나 일찍 귀환해 다음 판에 시험할 수도 있다.

| 지금 알고 싶은 것 | 먼저 볼 문서 |
|---|---|
| 한 판이 어떻게 흘러가고 같은 해안에서 어떻게 다른 빌드가 나오는가 | [기획 1.2 · 한 판의 두 사례부터](RIFT-GAME-DESIGN-1.2.md) |
| 무엇을 근거로 바꾸며 어떤 결과라면 기각하는가 | [독립 리뷰 · 128개 시드 대조와 검증표](RIFT-DESIGN-REVIEW-1.2.md) |
| 지금 플레이할 수 있는 범위는 어디까지인가 | [세 전장 구현 0.200](RIFT-STAGES-V0200.md) · [해안 개선 0.201](RIFT-STAGE1-V0201.md) |

## 이번에 정리한 결정

- 첫 출격부터 해안 → 철도 → 항구까지 이어진다. 90초는 첫 선택의 효과를 관찰하는 구간이다.
- 첫 랙은 다른 거리에서 유리한 무기 둘과 전리품 또는 예약 장비 하나를 제시한다. 시작 무기와 합체할 길은 남겨 둔다.
- 보스 격파 뒤에는 잔해에서 분해·노획을, 게이트에서 전진·도안 반출·위험 도전을 고른다. 닫으면 자유 잔류다.
- 첫 반출 장비는 한 번 시험하고, 영구 연구 후 매판 예약한다. 같은 도안은 중복 발급하지 않는다.

이는 다음 구현에서 시험할 안이다. **현재 공개판에 위 규칙이 모두 적용된 것은 아니다.** 공개판은 현행 코드와 구현 기록, 다음 변경은 1.2 문서와 검증표를 기준으로 읽는다.

## 제작·분석 자료

| 목적 | 참조 |
|---|---|
| 참고작의 근거와 한계 | [비교 분석](REFERENCE-GAMES-COMPARISON.md) · [관찰 기록](REFERENCE-GAMES-OBSERVATION-REPORT.md) · [뱀서에서 메가봉크로](VAMPIRE-SURVIVORS-TO-MEGABONK.md) |
| 성장과 보상 | [메가봉크의 성장](MEGABONK-SYSTEMS-ANALYSIS.md) · [위험과 보상](MEGABONK-REWARDS-AND-DECISIONS.md) · [Pokémon Survivor Burst](POKEMON-SURVIVOR-BURST-SYSTEMS-ANALYSIS.md) |
| 기존 세부안 | [기획 1.1](RIFT-GAME-DESIGN-1.1.md) · [시스템 수치](RIFT-SYSTEMS-SPEC-1.1.md) · [카탈로그 JSON](design/rift-design-contract-1.1.json) · [시각 설계](RIFT-VISUAL-DESIGN-1.1.md) · [아이템 아트](RIFT-ITEM-ART-1.1.md) |
| 과거 제안 | [기획 1.0](RIFT-GAME-DESIGN-1.0.md) · [성장 1.0](RIFT-GROWTH-REWARDS-1.0.md) · [초기 제안 0.2](RIFT-V2-GAME-DESIGN-0.2-ARCHIVE.md) |
