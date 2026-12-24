# 오늘 공부 — 자동 재배치 공부 계획표

문제집 분량을 기간에 맞춰 하루 분량으로 나누고, 못 한 날은 자동으로 뒤로 밀어 다시 배치합니다.

- 웹: https://ki1758.github.io/study-raplan/
- 안드로이드: https://github.com/ki1758/study-raplan/releases/latest/download/study-raplan.apk
- 마감 고정: 끝나는 날은 그대로, 남은 공부 요일에 다시 나눔 (하루 분량이 처음의 2배를 넘으면 경고)
- 마감 자유: 하루 분량은 그대로, 밀린 만큼 끝나는 날이 다음 공부 요일로 늘어남
- 기록은 기기에만 저장. 계획 화면 › 부모님 설정에서 GitHub 자동 백업(여러 기기 함께 사용) 또는 기록 옮기기

## 고칠 때
- 버전은 `app.js`의 `VER`, `sw.js`의 `V`, `index.html`의 `?v=`를 같은 숫자로 올린다 (`node test.js`가 확인). APK 버전도 `VER`를 따른다.
- `main`에 올리면 웹과 APK(릴리스 `android-app`)가 함께 갱신된다. `claude/**` 브랜치에 올리면 가상 안드로이드 폰 시험(`scripts/phone-test.mjs`)이 돈다.
- `android/app/sideload-debug.keystore`는 직접 설치용 공개 열쇠다. 바꾸면 기존 설치 위에 덮어 설치할 수 없다. 플레이스토어에는 쓰지 않는다.
