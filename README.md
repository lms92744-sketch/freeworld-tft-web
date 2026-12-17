# FreeWorld TFT 웹

안드로이드 오버레이 앱 [FreeWorld TFT](https://github.com/freeworldtft/freeworld-tft)의 **iPhone·iPad용 웹 버전**입니다.
롤토체스(TFT 모바일)와 분할 화면(Split View·Slide Over)으로 나란히 띄워 메타 조합·덱 상세·콜라보·아이템·증강 티어를 봅니다.

- 데이터: 원 저장소 `data` 브랜치(MetaTFT 집계, 매일 자정 갱신)를 매일 01:20(한국 시간)에 받아 자동 배포
- 서버 통신 없음: 페이지가 열릴 때 `data.json`(약 2MB)과 스프라이트 4장만 받음
- 개인 용도이며 Riot Games·MetaTFT와 무관

## 구성

| 파일 | 내용 |
| --- | --- |
| `index.html`, `app.css`, `app.js` | 페이지 본체 |
| `tools/sprites.py` | 아이콘 657개를 스프라이트 4장 + `sprites.json`으로 묶음 (증강은 등급 색으로 재채색) |
| `.github/workflows/deploy.yml` | 매일 데이터 갱신 + GitHub Pages 배포 |

## 수동 갱신

GitHub 저장소 → Actions → "사이트 배포 (매일 데이터 갱신)" → Run workflow
