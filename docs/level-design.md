# 레벨 디자인 조사 (2026-12-30)

자릿세를 내며 버티는 비슷한 게임이 난이도를 어떻게 올리는지 찾아보고, 우리 게임과 견준 기록이다.

## 요구 금액 곡선

첫 요구 금액을 1로 놓고 견줬다. 우리 게임은 한도가 저절로 오르므로 자릿세를 한도로 나눈 값이다.

| 게임 | 곡선 | 특징 |
|---|---|---|
| 발라트로 (앤티 1~8) | 1, 2.7, 6.7, 16.7, 36.7, 66.7, 117, 167 | 초반에 가파르고 뒤로 갈수록 완만하다. 대신 마지막 앤티에는 특별 보스가 있다 [1] |
| Luck be a Landlord (12번) | 1, 2, 4, 6, 9, 12, 14, 17, 23, 25, 27, 31 | 완만하다. 납부 간격이 5번에서 10번으로 길어진다 [2] |
| CloverPit (데드라인 1~8) | 1, 2.7, 8.9, 30, 167, 444, 889, 2667 | 가파르다. 일찍 내면 남은 라운드마다 표 4장을 준다 [3][4][5] |
| 명당 룰렛 (고치기 전) | 1, 1.2, 1.7, 2.7, 5.5, 11, 20, 37, 67, 110 | 초반이 평평하고 뒤가 가파르다 |

## 배운 것

1. **마지막은 고비여야 한다.** 발라트로는 앤티 8에만 나오는 보스를 둔다 [1]. 우리는 10번째가 9번째보다 쉽거나 비슷했다.
2. **끝없이 모드는 오르는 속도 자체가 빨라진다.** 발라트로는 앤티 9부터 식이 바뀌어 2.2배, 5배, 13배, 42배로 오른다 [1]. CloverPit은 10번째부터 6배, 24배, 96배다 [4]. 우리 4배, 6배, 8배도 같은 방향이다.
3. **기본 난이도는 두고 어려운 단계를 따로 쌓는다.** 발라트로는 스테이크마다 요구 금액 표가 다르다 [1]. Luck be a Landlord는 12번을 내면 다음 층이 열린다 [6].
4. **물건은 고른 비율과 이긴 판에 든 비율로 본다.** Slay the Spire 개발자가 가장 중요하게 본 두 숫자다. 무한히 도는 조합은 아주 드물게 만든다고 했다 [7]. 우리 용수철 한도가 이 경우다.
5. **숫자가 맞는 것보다 느낌이 맞는 것이 먼저다.** 발라트로 개발자는 밸런스를 벽에 그림 거는 일에 빗댔다 [8].

## 적용한 것

자릿세 6~9번째를 6~16% 내리고 10번째를 18% 올렸다. 그 납부까지 온 판 중 거기서 떨어진 비율(봇 300판씩):

| 덱 | 9번째 전 -> 후 | 10번째 전 -> 후 |
|---|---|---|
| 익숙, 색 | 14 -> 16% | 11 -> 16% |
| 익숙, 색과 홀짝 | 13 -> 16% | 18 -> 25% |
| 익숙, 조합 | 20 -> 14% | 21 -> 44% |
| 보통, 색 | 28 -> 35% | 16 -> 45% |

10번 다 깨는 비율: 익숙 색 52 -> 52, 색과 홀짝 47 -> 46, 조합 28 -> 25, 번호 1개 15 -> 13, 보통 색 22 -> 15, 처음 1 -> 3.

난이도 단계도 만들었다(배운 것 3). 1단계는 처음 하는 사람용, 2단계는 기본, 3~5단계는 앞 단계를 깨면 열린다. 수치는 `WORKLOG.md`에 있다.

## 적용하지 않은 것

- 보스 기믹: 사용자가 뺐다.
- 요구 금액을 초반부터 가파르게: 처음 하는 사람이 이미 5~8번째에서 거의 다 떨어진다.

## 출처

1. [Balatro Wiki, Blinds and Antes](https://balatrowiki.org/w/Blinds_and_Antes)
2. [Luck be a Landlord Wiki, Rent](https://luck-be-a-landlord.fandom.com/wiki/Rent). 사이트가 자동 읽기를 막아 검색 결과에 나온 숫자를 썼다. 원문은 확인하지 못했다.
3. [GameTruth, CloverPit guide](https://www.gametruth.com/guides/cloverpit-beginner-guide-debt-slot-machine-tips/). 7번째까지. 8번째는 [CloverPit Wiki, Key Box](https://cloverpit.wiki.gg/wiki/Key_Box)의 검색 결과다. 다른 안내서 하나는 7, 8번째를 다르게 적었다.
4. [deilru, CloverPit interest guide](https://deilru.com/cloverpit-interest-build-guide/)
5. [deilru, CloverPit early game guide](https://deilru.com/cloverpit-early-game-guide/)
6. [Luck be a Landlord Wiki, Floors](https://luck-be-a-landlord.fandom.com/wiki/Floors). 검색 결과로만 봤다.
7. [Game Developer, How Slay the Spire's devs use data](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder)
8. [Rogueliker, Balatro interview](https://rogueliker.com/balatro-interview/)
