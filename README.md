# 송도 3D (프로토타입)

송도국제도시를 3D로 보여 주는 웹앱입니다. API 키가 필요 없습니다.

- 지도 엔진: MapLibre GL JS (오픈소스)
- 데이터: OpenStreetMap 건물(높이 포함), 타일은 OpenFreeMap 무료 공개 인스턴스
- 기능: 높이별 색상 3D 건물, 명소 바로가기(OSM 좌표), 건물 클릭 시 이름·높이·입점 정보와 강조(빈 곳 클릭/Esc로 해제), 자동 회전(조작하면 멈춤), 야간 모드(도로·공원·라벨까지)

## 실행
```
npm install
npm run dev      # 개발 서버
npm run build    # dist/index.html 한 파일로 빌드 (그대로 열어도 동작)
```
빌드된 dist/index.html 은 라이브러리까지 모두 들어 있는 단일 파일이라 더블클릭으로 열 수 있습니다. Claude 앱 미리보기에서는 외부 접속이 막혀 지도가 안 보입니다.

## 다음 단계 후보
- Google Photorealistic 3D Tiles(CesiumJS) 또는 VWorld 3D 건물로 실사 품질 (API 키 필요)
- 지형(DEM), 갯벌·바다 표현, 실시간 교통/날씨 오버레이

## 배포 (Vercel)
GitHub 저장소가 Vercel에 연결되어 있어 `main`에 push하면 자동으로 빌드·배포됩니다.
Vercel 설정: Framework Preset `Vite`, Build Command `npm run build`, Output Directory `dist` (자동 감지 값 그대로).
