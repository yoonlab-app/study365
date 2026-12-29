  (function () {
    "use strict";

    /* ---------------- 저장소 ---------------- */
    var memStore = {};
    function getStore(k, def) {
      try { var v = window.localStorage.getItem(k); if (v !== null) return v; } catch (e) {}
      return memStore[k] !== undefined ? memStore[k] : def;
    }
    function setStore(k, v) {
      memStore[k] = v;
      try { window.localStorage.setItem(k, v); } catch (e) {}
    }
    function $(id) { return document.getElementById(id); }
    function esc(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    /* ---------------- 라인 아이콘 ---------------- */
    // 화면의 그림글자(이모지)를 대신하는 모노 라인 아이콘. stroke 두께 1.75로 통일합니다.
    var ICONS = {
      "menu": "M4 6h16M4 12h16M4 18h16",
      "refresh": "M21 12a9 9 0 1 1-3.2-6.9M21 3v6h-6",
      "mic": "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3",
      "mic-off": "M15 9.3V6a3 3 0 0 0-5.9-.8M9 9v3a3 3 0 0 0 5.1 2.1M19 11a7 7 0 0 1-10.6 6.1M12 18v3M2 2l20 20",
      "phone": "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
      "phone-off": "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2zM2 2l20 20",
      "book-open": "M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
      "chart": "M3 3v18h18M7 15l4-4 3 3 5-6",
      "book": "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
      "sliders": "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
      "graduation": "M22 10 12 5 2 10l10 5 10-5zM6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5",
      "calendar": "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
      "layers": "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
      "pencil": "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
      "clipboard": "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3h6v4H9zM9 12h6M9 16h4",
      "message": "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
      "palette": "M12 22a10 10 0 1 1 0-20c4.4 0 8 3.6 8 8 0 2.2-1.8 4-4 4h-2a2 2 0 0 0-1.4 3.4A2 2 0 0 1 12 22z",
      "moon": "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
      "headphones": "M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z",
      "zap": "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
      "bot": "M12 8V4H8M4 8h16v12H4zM2 14h2M20 14h2M9 13v2M15 13v2",
      "keyboard": "M2 6h20v12H2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8",
      "key": "M15.5 2a6.5 6.5 0 0 1 0 13 6.5 6.5 0 0 1 0-13zM11.6 9.4 2 19v3h3l1-1v-2h2v-2h2l1.6-1.6",
      "lightbulb": "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z",
      "target": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
      "x": "M18 6 6 18M6 6l12 12",
      "arrow-right": "M5 12h14M13 6l6 6-6 6",
      "arrow-down": "M12 5v14M6 13l6 6 6-6",
      "check": "M20 6 9 17l-5-5",
      "activity": "M22 12h-4l-3 9L9 3l-3 9H2",
      "folder": "M4 4h6l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
      "film": "M3 4h18v16H3zM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4",
      "globe": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z",
      "briefcase": "M3 7h18v12H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
      "coffee": "M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM6 2v3M10 2v3M14 2v3",
      "megaphone": "M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1zM14 8a4 4 0 0 1 0 8M17 5a8 8 0 0 1 0 14",
      "shuffle": "M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5",
      "lock": "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
      "play": "M7 4l13 8-13 8z",
      "trash": "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14",
      "user": "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
      "clock": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2",
      "signal": "M3 21h2M8 21v-6M14 21V9M20 21V3"
    };
    function ico(name, size) {
      var d = ICONS[name] || ICONS.message, px = size || 18;
      return '<svg viewBox="0 0 24 24" width="' + px + '" height="' + px + '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
    }
    // 정적 마크업의 <span data-ic="mic"> 같은 자리를 채웁니다.
    function hydrateIcons() {
      var nodes = document.querySelectorAll ? document.querySelectorAll("[data-ic]") : [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i], name = n.getAttribute ? n.getAttribute("data-ic") : "";
        if (!name) continue;
        n.innerHTML = ico(name, parseInt(n.getAttribute("data-ic-size"), 10) || 18);
      }
    }

    /* ---------------- 앱 버전 · 업데이트 안내 ---------------- */
    // 바뀐 내용이 있으면 APP_VERSION을 새로 올리면 됩니다. 그때마다 상단 배너가 한 번 다시 뜨고,
    // 배너의 설명에는 APP_RELEASE_NOTE가 그대로 나옵니다.
    var APP_VERSION = "v15.2.1";
    var APP_RELEASE_NOTE = "🔤 중국어 문장 두 개의 병음이 밀려 보이던 문제를 고쳤어요.";
    var SEEN_VERSION_KEY = "study365_seen_version";

    // 버전별 업데이트 이력 · 날짜 없이 버전 이름과 짧은 설명만 남깁니다.
    // 새 버전을 올릴 때는 맨 위에 한 칸을 추가하고 APP_VERSION과 맞춰 주세요(최신이 맨 위).
    var APP_CHANGELOG = [
      {
        version: "v15.2.1",
        title: "🔤 중국어 병음 바로잡기",
        items: [
          "키즈 중국어 '多少钱？'에서 빠져 있던 钱(qián) 병음을 넣었어요.",
          "키즈 중국어 '公共汽车几点来？'에서 병음이 한 칸씩 밀려 단어마다 다른 발음이 붙던 문제를 고쳤어요.",
          "같은 실수가 다시 생기지 않도록 모든 중국어 단어의 병음 음절 수를 검사하는 테스트를 더했어요."
        ]
      },
      {
        version: "v15.2.0",
        title: "✍️ 영어·중국어 쓰기 연습",
        items: [
          "쓰기 탭에서 일본어·중국어·영어를 골라 연습할 수 있어요.",
          "영어 알파벳 대소문자를 네 줄 위에서 획 순서대로 따라 쓰고, 중국어 간체자도 한 획씩 확인해요.",
          "중국어 병음을 듣고 성조 부호를 직접 그리는 '성조 쓰기'가 생겼어요."
        ]
      },
      {
        version: "v15.1.0",
        title: "✍️ 쓰기 연습",
        items: [
          "히라가나·가타카나 92자를 획 순서대로 따라 쓰는 연습이 생겼어요. 한 획마다 시작점과 방향을 바로 확인해요.",
          "뜻과 발음을 보고 글자를 직접 쓰는 단어 쓰기 문제가 레슨과 약점 복습에 들어갔어요.",
          "아래 메뉴에 '쓰기' 탭을 더했고, 단어·오답 목록에서도 바로 써 볼 수 있어요."
        ]
      },
      {
        version: "v15.0.1",
        title: "🔊 실시간 통화 소리·반응 복구",
        items: [
          "코치가 길게 말할 때 3초마다 마이크가 열려 코치 목소리가 되돌아가던 문제를 고쳤어요(코치가 말하는 동안에는 마이크가 닫혀 있어요).",
          "코치 말이 중간에 잘렸을 때 통화 상태가 '코치가 말하는 중'에 멈춰 있던 문제를 고쳤어요.",
          "아이폰에서 학습 패스의 AI 전화 미션으로 통화를 시작할 때 소리가 묶이지 않도록, 시작 버튼을 누른 순간 오디오 장치를 먼저 깨워 둡니다.",
          "실시간 통화가 기본 통화로 자동 전환된 뒤 다음 통화가 시작되지 않던 문제를 고쳤어요.",
          "코치 말풍선이 글자 단위로 바로바로 갱신되도록 되돌렸어요."
        ]
      },
      {
        version: "v15.0.0",
        title: "🆕 v15 새 아키텍처 · 레벨별 커리큘럼 · 새 실시간 통화",
        items: [
          "학습 패스를 단계 선택형으로 다시 만들었어요. 키즈 1~3단계·직장인 1~5단계마다 유닛과 레슨이 달라요.",
          "키즈 일본어 1단계 맨 앞에 히라가나 50음 입문(소리 듣고 글자 찾기 → 글자 보고 소리 → 짧은 단어)을 넣었어요.",
          "키즈 중국어는 성모·운모·성조(병음) 입문, 키즈 영어는 알파벳·파닉스 입문이 먼저 나와요.",
          "모든 레슨이 도입 카드 → 듣기 → 짝·빈칸 → 배열·말하기 순서로 나오고, 1토큰 문장은 배열 문제를 내지 않아요.",
          "실시간 통화는 마이크 게이트·지터 버퍼·재연결을 새로 짜서, 연결이 안 되면 통화를 끄지 않고 기본 통화로 이어서 진행해요.",
          "유닛 전화 미션이 그 유닛 주제와 추천 문장으로 시작되고, 통화가 실제로 시작된 뒤에만 완료돼요.",
          "무료 체험 서버에 키가 없을 때는 설정에 분명히 알려 주고 내 API 키를 안내해요."
        ]
      },
      {
        version: "v14.0.2",
        title: "🔊 통화 중 코치 목소리 끊김 개선",
        items: [
          "코치 목소리가 도착하는 간격이 잠깐 늦어져도 소리가 뚝뚝 끊기지 않도록 재생 여유를 넉넉하게 잡았어요.",
          "아이폰 스피커 소리가 마이크로 다시 들어가 코치가 자기 말을 중간에 끊던 문제를 줄였어요.",
          "통화 중 연결이 잠깐 끊겼을 때 다시 이어 붙이는 횟수를 늘렸어요."
        ]
      },
      {
        version: "v14.0.1",
        title: "🔧 AI 추가 레슨 병음 타일 분리 수정",
        items: [
          "AI 추가 레슨에서 您好|nín hǎo처럼 병음 안에 공백이 있으면 병음만 따로 타일로 떨어지던 문제를 고쳤어요.",
          "이제 병음은 한자 타일 안에 함께 붙어 한 개 타일로 보여요.",
          "중국어·일본어 단어 배열 문제의 오답 후보에 병음만 남은 토큰이 나오지 않게 했어요.",
          "AI 추가 레슨이 병음·후리가나 안에 띄어쓰기를 넣지 않도록 지침을 분명히 했어요."
        ]
      },
      {
        version: "v14.0.0",
        title: "🏠 학습 패스 · 퀘스트 · 단어·오답 노트",
        items: [
          "아래 탭이 5개로 바뀌었어요: 학습 패스, AI 전화, 단어·오답, 퀘스트·기록, 설정.",
          "유닛별 레슨 노드를 차례로 풀고, 유닛 마지막에는 1:1 AI 실전 전화 미션이 열려요.",
          "듣고 고르기, 단어 블록 조립, 빈칸 채우기, 짝 맞추기, 따라 말하기, AI 미니 롤플레이 6가지 레슨이 생겼어요.",
          "위쪽에 연속 학습일, 보석, 하트가 보여요. 하트는 30분마다 1개씩 다시 차고, 설정에서 무제한으로 바꿀 수 있어요.",
          "하루 XP 목표와 오늘의 퀘스트 3개, 연속 정답 보너스가 추가됐어요.",
          "레슨과 통화에서 틀린 표현이 단어·오답 노트에 자동으로 모이고, 약점 복습을 하면 하트가 차요.",
          "진도, 보석, 하트, 오답 노트도 클라우드 동기화에 함께 저장돼요. 직장인과 키즈 기록은 따로 관리돼요.",
          "밝은 화면과 어두운 화면 모두 글자 대비를 7:1 이상으로 올렸어요."
        ]
      },
      {
        version: "v13.10",
        title: "⚡ 통화 반응 속도 (듀오링고급 즉시 응답)",
        items: [
          "통화를 걸 때 모델 목록을 먼저 받아 오느라 생기던 대기를 없애고 바로 연결돼요.",
          "말이 끝나기를 기다리는 시간을 0.75초에서 0.45초로 줄여 코치가 더 빨리 답해요.",
          "코치 목소리가 끝난 뒤 마이크가 잠겨 있던 시간을 0.25초에서 0.08초로 줄였어요.",
          "코치가 말하는 동안 받아쓰기 글자가 올라올 때마다 화면을 통째로 다시 그리지 않아 글자가 끊기지 않아요.",
          "답할 때 실제로 있는 초고속 모델부터 시도해서 첫 답이 늦게 뜨던 문제를 줄였어요."
        ]
      },
      {
        version: "v13.9.1",
        title: "🐥 키즈 모드 파인만 토글 가독성",
        items: [
          "키즈 모드에서 [파인만 설명 연습]이 켜져 있을 때 글자와 스위치가 흰색이라 보이지 않던 문제를 고쳤어요.",
          "이제 켜지면 키즈 화면의 시작 버튼과 같은 하늘색 바탕에 딥 네이비 글자, 파란 스위치로 또렷하게 보여요.",
          "직장인·키즈 모드 모두 라이트/다크 화면에서 켜짐·꺼짐 글자가 잘 읽히도록 맞췄어요."
        ]
      },
      {
        version: "v13.9",
        title: "🧠 파인만 설명 연습",
        items: [
          "첫 화면 직장인/키즈 스위치 아래에 [파인만 설명 연습] 토글을 넣었어요. 끄고 켜는 것은 통화 밖에서만 돼요.",
          "켜면 코치가 오늘의 상황·핵심 표현을 아주 쉽게 먼저 설명하고, 바로 '방금 내용을 자기 말로 다시 설명해 보세요'라고 바통을 넘겨요.",
          "내가 설명하면 긴 강의 대신 빠뜨린 점·어색한 표현 딱 1~2개만 짚고, '방금 고친 표현 넣어서 한 번만 더 말해볼까요?'로 다시 말하게 해요.",
          "키즈 모드는 쉬운 단어와 칭찬 톤, 직장인 모드는 비즈니스 보고·설명 톤으로 맞춰요.",
          "통화 성적표에 [내가 직접 설명한 표현] 한 줄이 생기고, 파인만 모드로 통화를 마치면 보너스 +30 XP를 받아요."
        ]
      },
      {
        version: "v13.8",
        title: "내 성장 · 씨앗 → 거목",
        items: [
          "상단에 내 등급 아이콘과 XP 게이지가 보여요. 누르면 '내 성장' 화면이 열려요.",
          "등급은 🌰 씨앗(A1) → 🌱 새싹(A2) → 🌿 잎새(B1) → 🌷 꽃봉오리(B2) → 🌳 거목(C1) 순서로 자라요.",
          "내 성장 화면에서 연속 학습일, 누적 통화 시간, 레벨 테스트 발음·유창성·어휘 점수 변화, 달성 배지를 볼 수 있어요.",
          "통화·레벨 테스트·복습을 마칠 때마다 +XP와 다음 등급까지 남은 게이지가 떠요. 직장인과 키즈 등급은 따로 쌓여요.",
          "상단 Study365 로고를 누르면 새로고침돼요."
        ]
      },
      {
        version: "v13.1",
        title: "바로 시작 · 키즈 파스텔 블루",
        items: [
          "이미 로그인했거나 내 AI 키가 있으면 앱을 열 때마다 시작 카드가 다시 뜨던 문제를 고쳤어요. 이제 바로 첫 화면으로 들어가요.",
          "키즈 모드의 첫 화면을 부드러운 파스텔 블루 카드와 버튼으로 바꿨어요."
        ]
      },
      {
        version: "v13",
        title: "한눈에 쉬운 새 화면 · 딥 네이비와 스카이블루",
        items: [
          "첫 화면을 단순하게 바꿨어요. 위에는 직장인/키즈 토글과 연속 학습·단계 한 줄, 가운데에는 큰 '오늘의 20분 통화 시작' 버튼과 오늘의 주제 3개, 아래에는 1분 레벨 테스트와 복습 카드만 있어요.",
          "언어·단계·승급 진행·주제 24개는 ⚙️ 설정 시트 안으로 옮겼어요.",
          "통화 중에는 맨 위 진행 바로 20분 중 어디쯤인지, 레벨 테스트 중에는 몇 번째 질문인지 보여 줘요.",
          "색을 딥 네이비·화이트·스카이블루로 통일하고, 시작 화면은 로고와 '이메일로 시작하기' 버튼 하나로 정리했어요.",
          "다크 모드를 켜고 끄면 직장인/키즈 모드가 바뀌던 문제를 고쳤어요."
        ]
      },
      {
        version: "v12",
        title: "💼 직장인 / 🐥 키즈 모드 · 1분 레벨 테스트 · 성적표",
        items: [
          "첫 화면 위 스위치로 직장인·키즈 모드를 바꾸면 오늘의 추천 상황 카드 3개가 바뀌어요. 직장인은 미팅·스몰토크·출장 같은 실전 5분 상황, 키즈는 음식·동물·학교 같은 쉬운 일상 상황이에요.",
          "🎯 1분 레벨 테스트(1분 카운트다운, 질문 4개)로 초급·중급·고급을 AI가 진단하고, 추천 단계를 직장인·키즈 따로 자동 저장해요. AI 연결이 없거나 채점에 실패하면 저장하지 않고 다시 채점을 안내해요.",
          "키즈 모드 코치는 천천히, 쉬운 단어로, 칭찬을 많이 하며 한 문장씩 물어요. [힌트 보기]에는 한국어 뜻과 따라 읽기 가이드가 함께 나와요.",
          "통화가 끝나면 성적표와 3줄 복습 카드가 나와요. 직장인은 유창성·표현·전달력 점수와 교정 3개, 키즈는 별점과 잘 말한 표현 3개, 칭찬 스티커가 쌓여요. 다음에 첫 화면에서 바로 다시 볼 수 있어요."
        ]
      },
      {
        version: "v11",
        title: "구글 로그인만 하면 무료 체험으로 바로 대화",
        items: [
          "API 키를 발급받지 않아도 Google 로그인만 하면 1:1 회화를 바로 연습합니다. 설정의 무료 체험에서 로그인하거나, 시작 안내의 Google 버튼을 누르세요.",
          "하루 무료 횟수와 남은 횟수가 설정에 나오고, 다 쓰면 내일 자정에 다시 채워집니다. 내 Gemini 키를 넣으면 제한 없이 이어서 쓸 수 있어요.",
          "로그인은 구글 ID 확인 한 번으로 끝나고 구글 비밀번호·메일·일정은 보지 않습니다. 대화 내용은 이 브라우저에만 저장되고, 로그인 세션과 API 키는 기기 간 동기화에 실리지 않습니다."
        ]
      },
      {
        version: "v10",
        title: "개선 의견 바로 보내기 · 어드민 공지·메뉴 설정",
        items: [
          "설정의 '개선 의견'을 구글 설문 대신 앱 안에서 바로 적어 보냅니다. 종류·이름·회신 이메일을 함께 보내면 담당자 의견함에 바로 쌓입니다.",
          "어드민에서 공지 배너를 켜면 학습 화면 맨 위에 한 줄로 보이고, 메뉴를 끄면 사이드바에서 그 메뉴가 사라집니다.",
          "서버에 닿지 않으면 예전처럼 기본 화면 그대로 동작하고, 의견은 예전 설문지로도 보낼 수 있습니다."
        ]
      },
      {
        version: "v9",
        title: "폰과 PC가 같은 학습 기록으로 · 기기 간 동기화",
        items: [
          "구글 로그인 한 번이면 레벨·회차·리포트·학습 메모리가 기기끼리 저절로 맞춰져요.",
          "클라이언트 ID 발급 없이 로그인만 하면 되고, 앱을 열 때 최신 기록을 받아 옵니다."
        ]
      },
      {
        version: "v8",
        title: "넓은 화면 전체 배치 · 사이드바 옆 가득 채우기",
        items: [
          "데스크톱에서 대화창·주제·설정이 가운데 좁은 박스 대신 화면 폭을 그대로 채웁니다.",
          "레벨·리포트·설정 화면은 두 칸으로 나눠 한 화면에서 더 많이 보입니다."
        ]
      },
      {
        version: "v7",
        title: "웰컴 게이트 · 와이드 코칭 시작 · 라인 아이콘",
        items: [
          "앱을 열면 웰컴 화면에서 시작하고, 아래 넓은 1:1 코칭 시작 버튼으로 통화를 시작해요.",
          "그림글자를 라인 아이콘으로 바꾸고 설명을 줄여 화면을 더 차분하게 다듬었어요."
        ]
      },
      {
        version: "v6",
        title: "언어 1탭 전환 · 수업 메모리 · 승급 시험",
        items: [
          "화면 맨 위에서 English·中文·日本語를 1탭으로 바꾸고, 주제 24개를 카테고리로 골라요.",
          "지난 수업을 기억해 이어가고, 10분 이상 통화만 유효 회차로 세어 10회마다 승급 시험을 봐요."
        ]
      },
      {
        version: "v5",
        title: "민트 리뉴얼 · 좌측 메뉴 · 5단계 레벨",
        items: [
          "오렌지 화면을 민트·딥슬레이트로 정리하고, 왼쪽 메뉴로 코칭·레벨·리포트·설정을 나눴습니다.",
          "언어마다 기초·초급·중급·고급·원어민 5단계를 고르면 그 단계대로 코치가 말합니다."
        ]
      },
      {
        version: "v4",
        title: "개선 의견 보내기",
        items: ["설정과 업데이트 이력에서 바로 의견을 보낼 수 있습니다."]
      },
      {
        version: "v3",
        title: "업데이트 이력 보관",
        items: ["새 버전 배너와 설정에서 지난 변경 내용을 언제든 다시 봅니다."]
      },
      {
        version: "v2",
        title: "새로고침 · 새 버전 안내",
        items: ["상단 새로고침, 아이폰 입력창 확대 방지, 새 버전 한 줄 안내를 넣었습니다."]
      },
      {
        version: "v1",
        title: "1:1 AI 전화외국어 공개",
        items: ["중국어·영어·일본어 코치와 전화처럼 회화 연습을 시작했습니다."]
      }
    ];

    /* ---------------- 웰컴 게이트 ---------------- */
    // 앱을 열거나 새로고침할 때마다 한 번 보여 줍니다. 저장된 기록이 있는 분에게만 보관 안내를 덧붙입니다.
    var GATE_RETURNING = !!window.__S365_RETURNING;
    // v13.1: 이미 로그인했거나 내 API 키가 있으면 진입 카드를 띄우지 않고 바로 첫 화면으로 들어갑니다.
    // (initGate 는 initTrial 보다 먼저 돌기 때문에 여기서 저장된 로그인 세션을 먼저 읽어 둡니다)
    var gatePassed = false;
    function gateSkippable() {
      try { if (!s365IsSignedIn()) s365LoadAuth(); } catch (e) {}
      var ok = false;
      try { ok = s365IsSignedIn(); } catch (e) {}
      try { ok = ok || hasApiKey(); } catch (e) {}
      return ok;
    }
    function initGate() {
      var g = $("welcomeGate"), note = $("gateNote");
      if (!g) return;
      if (gatePassed || gateSkippable()) { window.__gateStart(); return; }
      document.documentElement.classList.remove("gate-skip");
      if (note) note.style.display = GATE_RETURNING ? "flex" : "none";
      g.classList.remove("hide");
      document.body.classList.add("gate-open");
    }
    window.__gateStart = function () {
      var g = $("welcomeGate");
      gatePassed = true;
      if (g) g.classList.add("hide");
      document.body.classList.remove("gate-open");
      if ($("chatList")) setTimeout(function () { try { $("chatList").scrollTop = $("chatList").scrollHeight; } catch (e) {} }, 340);
    };
    // 이메일로 시작하기: 로그인돼 있거나 내 키가 있으면 바로 들어가고, 아니면 이메일(계정) 로그인 창을 엽니다
    window.__gateEmailStart = function () {
      window.__gateStart();
      try { if (!s365IsSignedIn() && !hasApiKey()) s365OpenTrialSheet(); } catch (e) {}
    };
    window.__s365gate = {
      isReturning: function () { return GATE_RETURNING; },
      isOpen: function () { var g = $("welcomeGate"); return !!g && !g.classList.contains("hide") && !document.documentElement.classList.contains("gate-skip"); },
      reinit: function () { gatePassed = false; initGate(); },
      noteShown: function () { var n = $("gateNote"); return !!n && n.style.display !== "none"; }
    };

    /* ---------------- 토스트 ---------------- */
    var toastTimer = null;
    function toast(msg, ms) {
      var el = $("toast");
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.classList.remove("show"); }, ms || 3200);
    }

    /* ================= 무료 체험 · Google 로그인 (v11) =================
       구글 로그인(ID token) 을 워커 /api/auth/google 에 확인받아 hns_ 세션을 받고,
       그 세션으로 /api/ai/trial 을 부릅니다. 워커에는 구글 액세스 토큰을 보내지 않습니다.
       · 세션은 이 브라우저 localStorage 에만 두고, 기기 간 동기화(s365_·steady_) 대상에서 뺍니다.
       · 워커가 아직 로그인 개편 전 판이면(404) 전환용으로만 액세스 토큰을 메모리에 두고 씁니다.
       · 내 API 키를 넣은 사용자는 그 키로 직접 부르고, 이 경로를 쓰지 않습니다. */
    var S365_API = "https://yoonlab-oauth.kaiserjinta.workers.dev";
    var S365_GOOGLE_CLIENT_ID = "101735770554-q5t58ta2g67m2hja67ihq5vt8766q5qf.apps.googleusercontent.com";
    var S365_AUTH_KEY = "s365_auth_session_v1";
    var S365_TRIAL_MODEL = "gemini-3.5-flash-lite";

    var s365Auth = { token: "", email: "", hd: "", expires: 0, absolute: 0, reauthDue: 0 };
    var s365Trial = { limit: 0, remaining: null, unlimited: false, resetsAt: "", checked: false, note: "" };
    var s365Legacy = { token: "", expires: 0 };
    var s365GsiLoading = null, s365GsiInit = false, s365RenewWaiter = null;

    function s365LoadAuth() {
      var raw = getStore(S365_AUTH_KEY, "");
      if (!raw) return;
      try {
        var d = JSON.parse(raw);
        if (d && typeof d.token === "string") {
          s365Auth = {
            token: d.token, email: String(d.email || ""), hd: String(d.hd || ""),
            expires: Number(d.expires) || 0, absolute: Number(d.absolute) || 0, reauthDue: Number(d.reauthDue) || 0
          };
        }
      } catch (e) { s365Auth = { token: "", email: "", hd: "", expires: 0, absolute: 0, reauthDue: 0 }; }
    }
    function s365SaveAuth(token, email, hd, sessionExpiresAt, absoluteExpiresAt, reauthDueAt) {
      s365Auth = {
        token: String(token || ""), email: String(email || ""), hd: String(hd || ""),
        expires: Date.parse(String(sessionExpiresAt || "")) || (Date.now() + 30 * 24 * 3600 * 1000),
        absolute: Date.parse(String(absoluteExpiresAt || "")) || 0,
        reauthDue: Date.parse(String(reauthDueAt || "")) || 0
      };
      try { setStore(S365_AUTH_KEY, JSON.stringify(s365Auth)); } catch (e) {}
    }
    function s365ClearAuth() {
      s365Auth = { token: "", email: "", hd: "", expires: 0, absolute: 0, reauthDue: 0 };
      s365Legacy = { token: "", expires: 0 };
      s365Trial.checked = false;
      s365Trial.remaining = null;
      s365Trial.unlimited = false;
      try { window.localStorage.removeItem(S365_AUTH_KEY); } catch (e) {}
    }
    function s365SessionToken() {
      if (!s365Auth.token) return "";
      if (s365Auth.expires && Date.now() > s365Auth.expires) return "";
      return s365Auth.token;
    }
    function s365AuthToken() {
      var t = s365SessionToken();
      if (t) return t;
      if (s365Legacy.token && Date.now() < s365Legacy.expires - 30000) return s365Legacy.token;
      return "";
    }
    function s365IsSignedIn() { return !!s365AuthToken(); }
    function s365TrialReady() { return !!s365AuthToken() && s365Trial.remaining !== 0 && s365Trial.configured !== false; }
    var aiMock = null;   // 테스트 전용 (window.__s365debug.aiMock)
    function s365AIReady() { return !!aiMock || hasApiKey() || s365TrialReady(); }

    function s365AuthErrorText(code) {
      if (code === "invalid_id_token") return "구글 로그인 정보를 확인하지 못했어요. 한 번 더 눌러 주세요.";
      if (code === "identity_conflict") return "이 이메일에 다른 구글 계정이 연결되어 있어요. 담당자에게 알려 주세요.";
      if (code === "trial_limit_exceeded") return "오늘 무료 체험 횟수를 다 썼어요. 내 API 키를 넣으면 계속할 수 있어요.";
      if (code === "trial_not_configured" || code === "db_not_bound") return "무료 체험 서버에 Gemini 체험 키가 아직 등록되지 않았어요. 설정의 ‘내 API 키’를 넣으면 바로 쓸 수 있어요.";
      if (code === "auth_temporarily_unavailable") return "구글 확인이 잠시 안 돼요. 조금 뒤 다시 시도해 주세요.";
      if (code === "rate_limited") return "요청이 잠시 많았어요. 1분 뒤 다시 시도해 주세요.";
      if (code === "invalid_session" || code === "session_expired") return "로그인이 만료됐어요. 한 번 더 눌러 주세요.";
      if (code === "reauth_required") return "보안 확인이 필요해요. 구글 로그인을 한 번 더 눌러 주세요.";
      if (code === "login_required") return "Google 로그인이 필요해요.";
      return "로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
    }

    function s365ApiJson(path, opts, timeoutMs) {
      opts = opts || {};
      var headers = opts.headers || {};
      var init = { method: opts.method || "GET", cache: "no-store", headers: headers };
      if (opts.body !== undefined) {
        init.body = typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body);
        headers["Content-Type"] = "application/json";
      }
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 20000) : null;
      if (ctrl) init.signal = ctrl.signal;
      return fetch(S365_API + path, init).then(function (res) {
        return res.text().then(function (t) {
          var j = {};
          try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { error: "bad_response" }; }
          var out = { ok: !!res.ok, status: Number(res.status) || 0, j: j };
          try {
            if (res.headers && res.headers.get) {
              out.trialRemaining = res.headers.get("X-Trial-Remaining");
              out.trialLimit = res.headers.get("X-Trial-Limit");
              out.trialAdmin = res.headers.get("X-Trial-Admin");
            }
          } catch (e) {}
          return out;
        });
      }).then(function (out) {
        if (timer) clearTimeout(timer);
        return out;
      }, function (err) {
        if (timer) clearTimeout(timer);
        var e2 = new Error((err && err.name === "AbortError") ? "timeout" : "network");
        e2.network = true;
        throw e2;
      });
    }

    function s365LoadGsi() {
      if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve(true);
      if (s365GsiLoading) return s365GsiLoading;
      s365GsiLoading = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        s.defer = true;
        s.onload = function () { resolve(true); };
        s.onerror = function () { s365GsiLoading = null; reject(new Error("gsi_load_failed")); };
        document.head.appendChild(s);
      });
      return s365GsiLoading;
    }
    function s365InitGoogle() {
      return s365LoadGsi().then(function () {
        var g = window.google;
        if (!g || !g.accounts || !g.accounts.id) throw new Error("gsi_unavailable");
        if (!s365GsiInit) {
          g.accounts.id.initialize({
            client_id: S365_GOOGLE_CLIENT_ID,
            callback: s365OnGoogleCredential,
            auto_select: false,
            cancel_on_tap_outside: true,
            ux_mode: "popup",
            context: "signin",
            use_fedcm_for_prompt: true
          });
          s365GsiInit = true;
        }
        return true;
      });
    }
    function s365OnGoogleCredential(resp) {
      var cred = String((resp && resp.credential) || "");
      if (!cred) return;
      if (s365RenewWaiter) { var w = s365RenewWaiter; s365RenewWaiter = null; w(cred); return; }
      s365ExchangeIdToken(cred);
    }
    function s365RenderGoogleButton(box) {
      if (!box) return Promise.resolve(false);
      if (s365IsSignedIn()) { box.innerHTML = ""; return Promise.resolve(false); }
      return s365InitGoogle().then(function () {
        box.innerHTML = "";
        window.google.accounts.id.renderButton(box, {
          theme: "outline", size: "large", shape: "pill", text: "continue_with", logo_alignment: "left", width: 300
        });
        return true;
      }).catch(function () {
        box.innerHTML = '<button type="button" class="btn ghost" style="width:auto; padding:9px 14px;" onclick="window.__s365TrialStart()">Google 로그인 다시 시도</button>';
        return false;
      });
    }
    function s365EnsureGoogleButtons() {
      if (s365IsSignedIn()) return;
      s365RenderGoogleButton($("trialGoogleBox"));
      s365RenderGoogleButton($("gateGoogleBox"));
    }

    function s365ExchangeIdToken(idToken) {
      return s365ApiJson("/api/auth/google", { method: "POST", body: { id_token: idToken } }, 20000)
      .then(function (r) {
        if (r.ok && r.j && r.j.token) {
          s365SaveAuth(r.j.token, r.j.email, r.j.hd, r.j.session_expires_at, r.j.absolute_expires_at, r.j.reauth_due_at);
          s365Trial.note = "";
          s365AfterSignIn();
          return true;
        }
        if (r.status === 404 || (r.j && r.j.error === "not_found")) return s365LegacySignIn();
        var ecode = (r.j && r.j.error) || ("HTTP " + r.status);
        if (ecode === "trial_not_configured" || ecode === "db_not_bound") s365Trial.configured = false;
        s365Trial.note = s365AuthErrorText(ecode);
        renderTrialCard();
        return false;
      })
      .catch(function () {
        s365Trial.note = "로그인 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
        renderTrialCard();
        return false;
      });
    }

    // 워커가 로그인 개편 전 판(v1.2.0)일 때만 쓰는 전환용 경로입니다.
    // 구글 액세스 토큰은 메모리에만 두고 저장하지 않습니다.
    function s365LegacySignIn() {
      return s365LoadGsi().then(function () {
        var oauth2 = window.google && window.google.accounts && window.google.accounts.oauth2;
        if (!oauth2) throw new Error("gsi_unavailable");
        return new Promise(function (resolve, reject) {
          var settled = false;
          var client = oauth2.initTokenClient({
            client_id: S365_GOOGLE_CLIENT_ID,
            scope: "openid email profile",
            prompt: "consent",
            callback: function (resp) {
              if (settled) return;
              settled = true;
              if (!resp || !resp.access_token) { reject(new Error("login_failed")); return; }
              resolve(resp);
            },
            error_callback: function (e) {
              if (settled) return;
              settled = true;
              reject(new Error((e && e.type) || "login_closed"));
            }
          });
          try { client.requestAccessToken(); } catch (e) { reject(e); }
        });
      }).then(function (resp) {
        s365Legacy = { token: String(resp.access_token || ""), expires: Date.now() + (Number(resp.expires_in) || 3600) * 1000 };
        return s365RefreshTrial().then(function (ok) {
          if (!ok) {
            s365Legacy = { token: "", expires: 0 };
            renderTrialCard();
            return false;
          }
          s365AfterSignIn();
          return true;
        });
      }).catch(function () {
        s365Trial.note = "구글 로그인을 마치지 못했어요. 다시 시도해 주세요.";
        renderTrialCard();
        return false;
      });
    }

    function s365RefreshTrial() {
      var token = s365AuthToken();
      if (!token) return Promise.resolve(false);
      return s365ApiJson("/api/ai/trial", { headers: { Authorization: "Bearer " + token } }, 15000).then(function (r) {
        if (r.ok && r.j && r.j.ok) {
          s365Trial.checked = true;
          s365Trial.limit = Number(r.j.limit) || 0;
          s365Trial.remaining = (r.j.remaining === null || r.j.remaining === undefined) ? null : Number(r.j.remaining);
          s365Trial.unlimited = !!r.j.unlimited;
          s365Trial.resetsAt = r.j.resets_at || "";
          s365Trial.configured = true;
          if (r.j.email && !s365Auth.email) s365Auth.email = r.j.email;
          s365Trial.note = s365Trial.remaining === 0 ? s365AuthErrorText("trial_limit_exceeded") : "";
          renderTrialCard();
          return true;
        }
        if (r.status === 401) {
          var code = (r.j && r.j.error) || "";
          if (code === "reauth_required") {
            return s365Renew().then(function (ok) { return ok ? s365RefreshTrial() : false; });
          }
          s365ClearAuth();
          s365Trial.note = "로그인이 만료됐어요. Google 로그인을 한 번 더 눌러 주세요.";
          renderTrialCard();
          return false;
        }
        var ecode = (r.j && r.j.error) || ("HTTP " + r.status);
        if (ecode === "trial_not_configured" || ecode === "db_not_bound") s365Trial.configured = false;
        s365Trial.note = s365AuthErrorText(ecode);
        renderTrialCard();
        return false;
      }).catch(function () { return false; });
    }

    // 하루 한 번 다시 구글에게 확인받는 자리입니다. 새 ID token 이 필요할 때만 조용히 시도합니다.
    function s365Renew() {
      var token = s365SessionToken();
      if (!token) return Promise.resolve(false);
      return s365InitGoogle().then(function () {
        return new Promise(function (resolve) {
          s365RenewWaiter = resolve;
          try { window.google.accounts.id.prompt(); } catch (e) { s365RenewWaiter = null; resolve(""); }
          setTimeout(function () { if (s365RenewWaiter === resolve) { s365RenewWaiter = null; resolve(""); } }, 4000);
        });
      }).then(function (idToken) {
        if (!idToken) return false;
        return s365ApiJson("/api/auth/google/renew", {
          method: "POST", headers: { Authorization: "Bearer " + token }, body: { id_token: idToken }
        }, 20000).then(function (r) {
          if (r.ok && r.j && r.j.ok) {
            s365Auth.reauthDue = Date.parse(String(r.j.reauth_due_at || "")) || 0;
            s365Auth.expires = Date.parse(String(r.j.session_expires_at || "")) || s365Auth.expires;
            if (r.j.absolute_expires_at) s365Auth.absolute = Date.parse(String(r.j.absolute_expires_at)) || s365Auth.absolute;
            try { setStore(S365_AUTH_KEY, JSON.stringify(s365Auth)); } catch (e) {}
            return true;
          }
          return false;
        });
      }).catch(function () { return false; });
    }

    function s365TrialCall(payload, gen) {
      var token = s365AuthToken();
      if (!token) return Promise.reject(new Error("login_required"));
      var body = JSON.parse(JSON.stringify(payload || {}));
      var g = JSON.parse(JSON.stringify(gen || {}));
      delete g.thinkingConfig;
      if (!g.maxOutputTokens) g.maxOutputTokens = 700;
      body.generationConfig = g;
      return s365ApiJson("/api/ai/trial?model=" + encodeURIComponent(S365_TRIAL_MODEL), {
        method: "POST", headers: { Authorization: "Bearer " + token }, body: body
      }, 30000).then(function (res) {
        res.model = S365_TRIAL_MODEL;
        s365NoteTrial(res);
        return res;
      });
    }
    function s365NoteTrial(res) {
      if (!res) return;
      var te = res.j && res.j.error;
      if (te === "trial_not_configured" || te === "db_not_bound") {
        s365Trial.configured = false;
        s365Trial.note = s365AuthErrorText(te);
        renderTrialCard();
        return;
      }
      if (res.trialAdmin === "1") { s365Trial.unlimited = true; s365Trial.remaining = null; }
      else if (res.trialRemaining !== undefined && res.trialRemaining !== null && res.trialRemaining !== "") {
        s365Trial.checked = true;
        s365Trial.remaining = Number(res.trialRemaining);
      }
      if (res.trialLimit) s365Trial.limit = Number(res.trialLimit);
      renderTrialCard();
    }

    function s365TrialStatusText() {
      if (!s365IsSignedIn()) return "구글 로그인만 하면 API 키 없이 바로 1:1 회화를 연습할 수 있어요.";
      if (s365Trial.configured === false) return "무료 체험 서버에 Gemini 체험 키가 등록되지 않아 지금은 무료 체험이 꺼져 있어요. 설정의 ‘내 API 키’를 넣으면 바로 이어서 쓸 수 있어요.";
      var who = s365Auth.email ? (s365Auth.email + " 계정") : "구글 계정";
      if (s365Trial.unlimited) return who + "으로 무료 체험 중이에요. 오늘은 횟수 제한 없이 쓸 수 있어요.";
      if (s365Trial.remaining === null) return who + "으로 로그인됐어요. 무료 체험으로 대화를 이어갑니다.";
      if (s365Trial.remaining <= 0) return "오늘 무료 체험 " + s365Trial.limit + "회를 다 썼어요. 내일 자정에 다시 채워지고, 내 API 키를 넣으면 바로 이어갈 수 있어요.";
      return who + " · 오늘 남은 무료 체험 " + s365Trial.remaining + "회" + (s365Trial.limit ? " (하루 " + s365Trial.limit + "회)" : "") + " · 자정에 다시 채워져요.";
    }
    function renderTrialCard() {
      var body = $("trialBody"), pill = $("trialPill"), row = $("trialBtnRow");
      if (body) body.textContent = (s365Trial.note ? s365Trial.note + " " : "") + s365TrialStatusText();
      if (pill) {
        var offTrial = s365Trial.configured === false;
        pill.textContent = !s365IsSignedIn() ? "로그인 전" : (offTrial ? "설정 필요" : (s365Trial.remaining === 0 ? "오늘 다 씀" : "사용 중"));
        pill.style.color = (!s365IsSignedIn() || offTrial || s365Trial.remaining === 0) ? "var(--sub)" : "var(--accent-dark)";
      }
      if (row) row.style.display = s365IsSignedIn() ? "flex" : "none";
      if (s365IsSignedIn()) {
        if ($("trialGoogleBox")) $("trialGoogleBox").innerHTML = "";
        if ($("gateGoogleBox")) $("gateGoogleBox").innerHTML = "";
        if ($("keySheetGoogleBox")) $("keySheetGoogleBox").innerHTML = "";
      }
      var st = $("trialSheetStatus");
      if (st) st.textContent = s365IsSignedIn() ? s365Trial.note || "로그인됐어요." : "";
    }
    function s365AfterSignIn() {
      s365CloseTrialSheet();
      closeKeySheet();
      renderTrialCard();
      s365RefreshTrial();
      // 같은 계정이면 기기 간 동기화도 이어서 맞춥니다. (세션이 그대로 증명이 됩니다)
      try { if (studySync) studySyncBoot(); } catch (e) {}
      try { if (window.__gateStart) window.__gateStart(); } catch (e) {}
      toast("로그인됐어요. 이제 무료로 대화할 수 있어요.", 3500);
    }
    function s365SignOut() {
      var token = s365AuthToken();
      s365ClearAuth();
      s365Trial.note = "";
      renderTrialCard();
      s365EnsureGoogleButtons();
      toast("로그아웃했어요. 기록은 이 기기에 그대로 남아 있어요.", 3000);
      if (!token) return;
      s365ApiJson("/api/auth/logout", { method: "POST", headers: { Authorization: "Bearer " + token } }, 8000).catch(function () {});
    }
    function s365OpenTrialSheet() {
      var sh = $("trialSheet");
      if (!sh) { s365EnsureGoogleButtons(); return; }
      sh.classList.add("show");
      renderTrialCard();
      s365RenderGoogleButton($("trialSheetBox"));
      try { if (window.google && window.google.accounts && window.google.accounts.id) window.google.accounts.id.prompt(); } catch (e) {}
    }
    function s365CloseTrialSheet() { var sh = $("trialSheet"); if (sh) sh.classList.remove("show"); }
    window.__s365TrialStart = s365OpenTrialSheet;
    window.__s365CloseTrial = s365CloseTrialSheet;
    window.__s365TrialSignOut = s365SignOut;
    window.__s365Trial = {
      state: function () { return { signedIn: s365IsSignedIn(), email: s365Auth.email, remaining: s365Trial.remaining, limit: s365Trial.limit, note: s365Trial.note }; },
      signIn: function () { s365OpenTrialSheet(); },
      signOut: s365SignOut
    };
    function initTrial() {
      s365LoadAuth();
      renderTrialCard();
      if (s365IsSignedIn()) s365RefreshTrial();
      else s365EnsureGoogleButtons();
    }

    /* ---------------- 새 버전 배너 · 새로고침 ---------------- */
    // 이 브라우저에서 아직 확인하지 않은 버전이면 앱 맨 위에 한 줄 띄웁니다.
    function initVersionBanner() {
      var el = $("versionBanner");
      if (!el) return;
      var seen = "";
      try { seen = window.localStorage.getItem(SEEN_VERSION_KEY) || ""; } catch (e) {}
      if (seen === APP_VERSION) { hideVersionBanner(); return; }
      var verEl = $("vbVersion"), noteEl = $("vbNote");
      if (verEl) verEl.textContent = APP_VERSION;
      if (noteEl) noteEl.textContent = APP_RELEASE_NOTE;
      el.classList.add("show");
      document.body.classList.add("show-version-banner");
    }
    function hideVersionBanner() {
      var el = $("versionBanner");
      if (el) el.classList.remove("show");
      document.body.classList.remove("show-version-banner");
    }
    // '확인'을 누르면 이 버전을 확인한 것으로 기록해서 다음 버전이 나올 때까지 다시 뜨지 않습니다.
    window.__dismissVersionBanner = function () {
      try { window.localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION); } catch (e) {}
      hideVersionBanner();
    };

    /* ---------------- 📋 업데이트 이력 ---------------- */
    // 배너를 닫아도 배너의 '이력 보기'·설정의 '업데이트 이력'에서 언제든 다시 봅니다.
    function changelogMetaText(entry) {
      var dateKey = String(entry.date || "").replace(/-/g, ".");
      var showDate = entry.date && dateKey && String(entry.version || "").indexOf(dateKey) === -1;
      return showDate ? entry.version + " · " + entry.date : String(entry.version || "");
    }
    function renderChangelog() {
      var box = $("changelogList");
      if (!box) return;
      var html = APP_CHANGELOG.map(function (entry, idx) {
        var now = entry.version === APP_VERSION;
        var badge = now ? '<span class="cl-badge">지금 버전</span>' : (idx === 0 ? '<span class="cl-badge" style="background:var(--sub);">최신</span>' : "");
        var items = (entry.items || []).map(function (t) { return "<li><span>" + esc(t) + "</span></li>"; }).join("");
        return '<div class="cl-card' + (now ? ' now' : '') + '">' +
          '<div class="cl-meta"><span class="cl-ver">' + esc(changelogMetaText(entry)) + '</span>' + badge + '</div>' +
          '<div class="cl-title">' + esc(entry.title || '') + '</div>' +
          '<ul class="cl-list">' + items + '</ul>' +
          '</div>';
      }).join("");
      box.innerHTML = html || '<div class="empty">아직 기록된 이력이 없습니다.</div>';
    }
    window.__openChangelog = function () {
      renderChangelog();
      var el = $("changelogModal");
      if (!el) return;
      el.classList.add("show");
      var body = $("changelogList");
      if (body) body.scrollTop = 0;
    };
    window.__closeChangelog = function () {
      var el = $("changelogModal");
      if (el) el.classList.remove("show");
    };
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") window.__closeChangelog();
    });

    // 헤더 오른쪽 '' · localStorage에 저장된 학습 기록·설정은 그대로 두고 앱만 다시 엽니다.
    window.__reloadApp = function () {
      // 통화 중에 새로고침하면 말하던 통화가 끊기므로 한 번 더 물어봅니다.
      if (isCalling) {
        var goOn = false;
        try { goOn = window.confirm("통화 중입니다. 새로고침하면 지금 통화가 끊깁니다. 계속할까요?"); } catch (e) { goOn = false; }
        if (!goOn) return;
      }
      try { toast("새로고침합니다. 학습 기록과 설정은 그대로 유지됩니다.", 1500); } catch (e) {}
      setTimeout(function () { try { location.reload(); } catch (e) {} }, 180);
    };

    function playTone(f1, f2) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        var ctx = new AC(), osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f1, ctx.currentTime);
        osc.frequency.setValueAtTime(f2, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 0.3);
        setTimeout(function () { try { ctx.close(); } catch (e) {} }, 500);
      } catch (e) {}
    }

    /* ---------------- 언어 데이터 ---------------- */
    var LANGS = {
      zh: {
        code: "zh-CN", label: "중국어", langName: "Mandarin Chinese (Simplified)", avatar: "林",
        name: "林老师 · AI 전화중국어", role: "중고급(HSK 5~6) → 원어민 수준 자유대화",
        persona: "林老师 (Teacher Lin), a warm Mandarin teacher from Beijing",
        readingRule: "Hanyu Pinyin with tone marks for the whole target text",
        topics: ["일상 및 최근 근황 자유대화", "직장 생활 및 커리어 고민", "시사, 트렌드 및 문화 토론", "성어·관용어·고급 구어 표현", "원어민 수준 심층 협상·토론"],
        hints: [
          "'我觉得……，因为……'(저는 ~라고 생각해요, 왜냐하면~)로 이유까지 붙여 말해 보세요.",
          "'说实话，……'(솔직히 말하면~)로 시작하면 훨씬 자연스러워요.",
          "'一方面……，另一方面……'(한편으로는~, 다른 한편으로는~)로 문장을 길게 늘려 보세요.",
          "잘 모르겠으면 '这个问题挺难回答的，让我想想。'(어려운 질문이네요, 생각 좀 해볼게요)라고 말해도 좋아요."
        ],
        reactions: [
          { t: "原来是这样！", p: "위엔라이 스 쩌양!", r: "Yuánlái shì zhèyàng!", k: "그렇군요!" },
          { t: "听起来很不错！", p: "팅 치라이 헌 부춰!", r: "Tīng qǐlái hěn búcuò!", k: "좋게 들리네요!" },
          { t: "我明白你的意思。", p: "워 밍바이 니 더 이쓰.", r: "Wǒ míngbai nǐ de yìsi.", k: "무슨 말인지 알겠어요." },
          { t: "真有意思！", p: "쩐 여우 이쓰!", r: "Zhēn yǒu yìsi!", k: "정말 흥미롭네요!" },
          { t: "说得很好！", p: "숴 더 헌 하오!", r: "Shuō de hěn hǎo!", k: "말 잘하셨어요!" }
        ],
        questions: [
          { t: "你好！最近工作和生活节奏怎么样？有什么新鲜事跟我分享吗？", p: "니하오! 쭈이진 꽁쭤 허 셩훠 지에쩌우 쩐머양? 여우 션머 신시엔 스 껀 워 펀샹 마?", r: "Nǐ hǎo! Zuìjìn gōngzuò hé shēnghuó jiézòu zěnmeyàng? Yǒu shénme xīnxiān shì gēn wǒ fēnxiǎng ma?", k: "안녕하세요! 최근 일과 삶의 리듬은 어떠세요? 새로운 소식이 있으면 들려주세요." },
          { t: "最近有没有让你特别开心的事情？", p: "쭈이진 여우메이여우 랑 니 터비에 카이신 더 스칭?", r: "Zuìjìn yǒu méiyǒu ràng nǐ tèbié kāixīn de shìqing?", k: "최근에 특별히 기뻤던 일이 있나요?" },
          { t: "你平时下班以后一般喜欢做什么？", p: "니 핑스 샤빤 이허우 이빤 시환 쭤 션머?", r: "Nǐ píngshí xiàbān yǐhòu yìbān xǐhuan zuò shénme?", k: "평소 퇴근 후에는 보통 뭘 하는 걸 좋아하세요?" },
          { t: "周末你一般怎么过？有没有固定的爱好？", p: "쩌우모 니 이빤 쩐머 꿔? 여우메이여우 꾸띵 더 아이하오?", r: "Zhōumò nǐ yìbān zěnme guò? Yǒu méiyǒu gùdìng de àihào?", k: "주말은 보통 어떻게 보내세요? 꾸준히 하는 취미가 있나요?" },
          { t: "你现在的工作最大的挑战是什么？", p: "니 시엔짜이 더 꽁쭤 쭈이 따 더 티아오짠 스 션머?", r: "Nǐ xiànzài de gōngzuò zuì dà de tiǎozhàn shì shénme?", k: "지금 하시는 일에서 가장 큰 도전은 뭔가요?" },
          { t: "如果可以换一个城市生活，你想去哪儿？为什么？", p: "루궈 커이 환 이 거 청스 셩훠, 니 샹 취 날? 웨이션머?", r: "Rúguǒ kěyǐ huàn yí ge chéngshì shēnghuó, nǐ xiǎng qù nǎr? Wèishénme?", k: "다른 도시에서 살 수 있다면 어디로 가고 싶나요? 왜요?" },
          { t: "最近看过什么好看的电视剧或者电影吗？", p: "쭈이진 칸궈 션머 하오칸 더 띠엔스쥐 훠저 띠엔잉 마?", r: "Zuìjìn kànguo shénme hǎokàn de diànshìjù huòzhě diànyǐng ma?", k: "최근에 재미있게 본 드라마나 영화가 있나요?" },
          { t: "你觉得AI会怎样改变我们的工作方式？", p: "니 쥐에더 에이아이 후이 쩐양 가이삐엔 워먼 더 꽁쭤 팡스?", r: "Nǐ juéde AI huì zěnyàng gǎibiàn wǒmen de gōngzuò fāngshì?", k: "AI가 우리의 일하는 방식을 어떻게 바꿀 것 같나요?" },
          { t: "你学中文多久了？觉得最难的部分是什么？", p: "니 쉬에 쭝원 뚜어 지우 러? 쥐에더 쭈이 난 더 뿌펀 스 션머?", r: "Nǐ xué Zhōngwén duō jiǔ le? Juéde zuì nán de bùfen shì shénme?", k: "중국어를 배운 지 얼마나 됐나요? 가장 어려운 부분은 뭐라고 생각하세요?" },
          { t: "如果明天放一天假，你最想做什么？", p: "루궈 밍티엔 팡 이 티엔 지아, 니 쭈이 샹 쭤 션머?", r: "Rúguǒ míngtiān fàng yì tiān jià, nǐ zuì xiǎng zuò shénme?", k: "내일 하루 쉰다면 가장 하고 싶은 건 뭔가요?" },
          { t: "你最近有没有去过什么有意思的地方？", p: "니 쭈이진 여우메이여우 취궈 션머 여우 이쓰 더 띠팡?", r: "Nǐ zuìjìn yǒu méiyǒu qùguo shénme yǒu yìsi de dìfang?", k: "최근에 가 본 곳 중에 재미있는 곳이 있나요?" },
          { t: "你觉得韩国和中国的职场文化有什么不同？", p: "니 쥐에더 한궈 허 쭝궈 더 즈창 원화 여우 션머 뿌 통?", r: "Nǐ juéde Hánguó hé Zhōngguó de zhíchǎng wénhuà yǒu shénme bù tóng?", k: "한국과 중국의 직장 문화는 어떤 점이 다르다고 생각하세요?" }
        ],
        vocab: [
          { word: "节奏", kor: "지에쩌우", read: "jiézòu", meaning: "리듬, 속도" },
          { word: "成就感", kor: "청지우간", read: "chéngjiùgǎn", meaning: "성취감" },
          { word: "耐人寻味", kor: "나이런쉰웨이", read: "nàirénxúnwèi", meaning: "음미할 만하다, 여운이 있다" },
          { word: "替代", kor: "티따이", read: "tìdài", meaning: "대체하다" },
          { word: "挑战", kor: "티아오짠", read: "tiǎozhàn", meaning: "도전" },
          { word: "说实话", kor: "숴 스화", read: "shuō shíhuà", meaning: "솔직히 말하면" }
        ]
      },
      en: {
        code: "en-US", label: "영어", langName: "American English", avatar: "Mia",
        name: "Coach Mia · AI 전화영어", role: "원어민 1:1 맞춤형 자유 회화 코칭",
        persona: "Coach Mia, a friendly and encouraging American English coach",
        readingRule: "an empty string \"\"",
        topics: ["일상 루틴 및 최근 근황 자유대화", "직장 생활 및 커리어 대화", "문화, 영화 및 트렌드 이야기", "내 의견 말하기 및 심층 토론", "원어민 수준 협상·토론"],
        hints: [
          "'I think ... because ...'로 이유까지 붙여서 길게 말해 보세요.",
          "'To be honest, ...'(솔직히 말하면)로 시작하면 자연스러워요.",
          "'On one hand ..., on the other hand ...'로 두 가지 관점을 말해 보세요.",
          "생각할 시간이 필요하면 'Let me think about that for a second.'라고 말하세요."
        ],
        reactions: [
          { t: "Oh, I see!", p: "오, 아이 씨!", r: "", k: "아, 그렇군요!" },
          { t: "That sounds great!", p: "댓 사운즈 그레잇!", r: "", k: "좋네요!" },
          { t: "Interesting!", p: "인터레스팅!", r: "", k: "흥미롭네요!" },
          { t: "Got it, thanks for sharing.", p: "갓 잇, 땡스 포 쉐어링.", r: "", k: "알겠어요, 얘기해 줘서 고마워요." },
          { t: "Nice, you explained that really well!", p: "나이스, 유 익스플레인드 댓 리얼리 웰!", r: "", k: "좋아요, 설명 정말 잘하셨어요!" }
        ],
        questions: [
          { t: "Hi there! How is everything going with you lately? Tell me what's on your mind.", p: "하이 데어! 하우 이즈 에브리띵 고잉 위드 유 레이틀리? 텔 미 왓츠 온 유어 마인드.", r: "", k: "안녕하세요! 요즘 어떻게 지내세요? 무슨 생각을 하고 계신지 편하게 얘기해 주세요." },
          { t: "What's something that made you smile this week?", p: "왓츠 썸띵 댓 메이드 유 스마일 디스 윅?", r: "", k: "이번 주에 당신을 웃게 만든 일은 뭐였나요?" },
          { t: "What do you usually do after work to relax?", p: "왓 두 유 유쥬얼리 두 애프터 워크 투 릴랙스?", r: "", k: "퇴근 후에 보통 뭘 하면서 쉬세요?" },
          { t: "How do you usually spend your weekends?", p: "하우 두 유 유쥬얼리 스펜드 유어 위켄즈?", r: "", k: "주말은 보통 어떻게 보내세요?" },
          { t: "What's the biggest challenge in your job right now?", p: "왓츠 더 비기스트 챌린지 인 유어 잡 라잇 나우?", r: "", k: "지금 하시는 일에서 가장 큰 도전은 뭔가요?" },
          { t: "If you could live in any city in the world, where would it be and why?", p: "이프 유 쿠드 리브 인 애니 씨티 인 더 월드, 웨어 우드 잇 비 앤 와이?", r: "", k: "세계 어느 도시에서든 살 수 있다면 어디서 살고 싶나요? 왜요?" },
          { t: "Have you watched any good shows or movies recently?", p: "해브 유 왓치드 애니 굿 쇼즈 오어 무비즈 리쓴틀리?", r: "", k: "최근에 재미있게 본 드라마나 영화 있어요?" },
          { t: "How do you think AI will change the way we work?", p: "하우 두 유 띵크 에이아이 윌 체인지 더 웨이 위 워크?", r: "", k: "AI가 우리가 일하는 방식을 어떻게 바꿀 것 같나요?" },
          { t: "What's one goal you're working toward this year?", p: "왓츠 원 골 유어 워킹 투워드 디스 이어?", r: "", k: "올해 이루려고 노력 중인 목표 하나는 뭔가요?" },
          { t: "If you had a day off tomorrow, what would you do?", p: "이프 유 해드 어 데이 오프 투모로우, 왓 우드 유 두?", r: "", k: "내일 하루 쉰다면 뭘 하시겠어요?" },
          { t: "What's a place you've visited that you'd love to go back to?", p: "왓츠 어 플레이스 유브 비지티드 댓 유드 러브 투 고 백 투?", r: "", k: "다시 가 보고 싶은 여행지가 있나요?" },
          { t: "What's the best advice anyone has ever given you?", p: "왓츠 더 베스트 어드바이스 애니원 해즈 에버 기븐 유?", r: "", k: "지금까지 들은 최고의 조언은 뭔가요?" }
        ],
        vocab: [
          { word: "routine", kor: "루틴", read: "", meaning: "(일상적인) 루틴, 일과" },
          { word: "refreshing", kor: "리프레싱", read: "", meaning: "상쾌한, 기분 전환이 되는" },
          { word: "productive", kor: "프로덕티브", read: "", meaning: "생산적인" },
          { word: "perspective", kor: "퍼스펙티브", read: "", meaning: "관점, 시각" },
          { word: "to be honest", kor: "투 비 아니스트", read: "", meaning: "솔직히 말하면" },
          { word: "look forward to", kor: "룩 포워드 투", read: "", meaning: "~을 기대하다" }
        ]
      },
      ja: {
        code: "ja-JP", label: "일본어", langName: "Japanese", avatar: "遥",
        name: "Coach Haruka · AI 전화일본어", role: "원어민 1:1 맞춤형 자연스러운 회화 코칭",
        persona: "Coach Haruka (遥), a friendly Japanese conversation coach from Tokyo",
        readingRule: "the full hiragana reading of the target text",
        topics: ["일상 잡담 및 최근 있었던 일", "일·커리어·직장 이야기", "취미, 트렌드 및 최근 관심사", "내 의견·사회 이슈 이야기", "비즈니스 협상·고급 토론"],
        hints: [
          "'〜と思います。なぜなら〜からです。'(~라고 생각해요. 왜냐하면~)로 이유까지 말해 보세요.",
          "'正直に言うと、〜'(솔직히 말하면~)로 시작하면 자연스러워요.",
          "'最近、特に感じているのは〜ということです。'처럼 길게 말해 보세요.",
          "생각할 시간이 필요하면 'そうですね…、ちょっと考えさせてください。'라고 하세요."
        ],
        reactions: [
          { t: "なるほど！", p: "나루호도!", r: "なるほど！", k: "그렇군요!" },
          { t: "いいですね！", p: "이이데스네!", r: "いいですね！", k: "좋네요!" },
          { t: "そうなんですね。", p: "소-난데스네.", r: "そうなんですね。", k: "그렇군요." },
          { t: "面白いですね！", p: "오모시로이데스네!", r: "おもしろいですね！", k: "재미있네요!" },
          { t: "上手に話せていますね！", p: "죠-즈니 하나세테 이마스네!", r: "じょうずにはなせていますね！", k: "말씀 잘하고 계세요!" }
        ],
        questions: [
          { t: "こんにちは！最近はいかがお過ごしですか？何か面白いことありましたか？", p: "곤니치와! 사이킨와 이카가 오스고시데스카? 나니카 오모시로이 코토 아리마시타카?", r: "こんにちは！さいきんはいかがおすごしですか？なにかおもしろいことありましたか？", k: "안녕하세요! 요즘 어떻게 지내세요? 뭔가 재미있는 일이 있었나요?" },
          { t: "今週、何か嬉しいことはありましたか？", p: "콘슈-, 나니카 우레시이 코토와 아리마시타카?", r: "こんしゅう、なにかうれしいことはありましたか？", k: "이번 주에 뭔가 기쁜 일이 있었나요?" },
          { t: "仕事の後は、いつも何をしてリラックスしていますか？", p: "시고토노 아토와, 이츠모 나니오 시테 리락쿠스 시테 이마스카?", r: "しごとのあとは、いつもなにをしてリラックスしていますか？", k: "퇴근 후에는 보통 뭘 하면서 쉬세요?" },
          { t: "週末はたいていどう過ごしていますか？", p: "슈-마츠와 타이테이 도- 스고시테 이마스카?", r: "しゅうまつはたいていどうすごしていますか？", k: "주말은 보통 어떻게 보내세요?" },
          { t: "今のお仕事で一番大変なことは何ですか？", p: "이마노 오시고토데 이치방 타이헨나 코토와 난데스카?", r: "いまのおしごとでいちばんたいへんなことはなんですか？", k: "지금 하시는 일에서 가장 힘든 건 뭔가요?" },
          { t: "もし好きな街に住めるとしたら、どこに住みたいですか？", p: "모시 스키나 마치니 스메루 토시타라, 도코니 스미타이데스카?", r: "もしすきなまちにすめるとしたら、どこにすみたいですか？", k: "원하는 도시에서 살 수 있다면 어디에 살고 싶나요?" },
          { t: "最近、面白いドラマや映画を見ましたか？", p: "사이킨, 오모시로이 도라마야 에-가오 미마시타카?", r: "さいきん、おもしろいドラマやえいがをみましたか？", k: "최근에 재미있는 드라마나 영화 봤어요?" },
          { t: "AIは私たちの働き方をどう変えると思いますか？", p: "에-아이와 와타시타치노 하타라키카타오 도- 카에루토 오모이마스카?", r: "エーアイはわたしたちのはたらきかたをどうかえるとおもいますか？", k: "AI가 우리의 일하는 방식을 어떻게 바꿀 것 같나요?" },
          { t: "日本語を勉強していて、一番難しいと感じるのはどこですか？", p: "니혼고오 벤쿄- 시테이테, 이치방 무즈카시이토 칸지루노와 도코데스카?", r: "にほんごをべんきょうしていて、いちばんむずかしいとかんじるのはどこですか？", k: "일본어를 공부하면서 가장 어렵다고 느끼는 부분은 어디인가요?" },
          { t: "もし明日お休みだったら、何がしたいですか？", p: "모시 아시타 오야스미닷타라, 나니가 시타이데스카?", r: "もしあしたおやすみだったら、なにがしたいですか？", k: "내일 쉬는 날이라면 뭘 하고 싶나요?" },
          { t: "最近行った場所で、印象に残っているところはありますか？", p: "사이킨 잇타 바쇼데, 인쇼-니 노콧테이루 토코로와 아리마스카?", r: "さいきんいったばしょで、いんしょうにのこっているところはありますか？", k: "최근에 가 본 곳 중 인상에 남은 곳이 있나요?" },
          { t: "日本と韓国の文化で、違うなと思うところはどこですか？", p: "니혼토 칸코쿠노 붕카데, 치가우나토 오모우 토코로와 도코데스카?", r: "にほんとかんこくのぶんかで、ちがうなとおもうところはどこですか？", k: "일본과 한국 문화에서 다르다고 느끼는 점은 어디인가요?" }
        ],
        vocab: [
          { word: "リズム", kor: "리즈무", read: "りずむ", meaning: "리듬, 생활 패턴" },
          { word: "充実感", kor: "쥬-지츠칸", read: "じゅうじつかん", meaning: "충실감, 보람" },
          { word: "リフレッシュ", kor: "리후렛슈", read: "りふれっしゅ", meaning: "기분 전환" },
          { word: "効率的", kor: "코-리츠테키", read: "こうりつてき", meaning: "효율적" },
          { word: "正直に言うと", kor: "쇼-지키니 이우토", read: "しょうじきにいうと", meaning: "솔직히 말하면" },
          { word: "印象に残る", kor: "인쇼-니 노코루", read: "いんしょうにのこる", meaning: "인상에 남다" }
        ]
      }
    };
    var LANG_MARK = { zh: "中", en: "EN", ja: "日" };

    /* ---------------- 5단계 레벨 (언어 공통) ----------------
       기초 · 초급 · 중급 · 고급 · 원어민 · 고른 단계의 설명이 코치 프롬프트에 그대로 들어가고,
       언어마다 따로 저장됩니다(s365_prof_<lang>). */
    var PROF_LEVELS = [
      {
        key: "starter", ko: "기초", en: "STARTER", tag: "천천히 · 기본 표현", rate: 0.8,
        desc: "아주 천천히, 짧은 한 문장씩. 인사·주문 같은 기본 표현부터.",
        prompt: "The learner is at level 1 of 5 (Starter / 기초). Speak slowly and clearly, about 60-70% of natural speed, in short sentences of 8-12 words, one idea per turn. Use only the ~700 most frequent words and the simplest patterns (present tense, basic past, yes/no questions). Ask yes/no or A-or-B questions; when the learner is stuck, say the target phrase slowly once and invite them to repeat it. Give warm encouragement every turn. Never use idioms, slang or long clauses."
      },
      {
        key: "beginner", ko: "초급", en: "BEGINNER", tag: "짧은 일상 문장", rate: 0.85,
        desc: "짧은 일상 문장으로 대화하고, 고칠 점은 한 번만 짚어요.",
        prompt: "The learner is at level 2 of 5 (Beginner / 초급). Speak slightly slower than natural in short everyday sentences of 12-20 words. Keep vocabulary high-frequency and avoid idioms. Correct gently and briefly: say the natural version back inside your own reply, then continue; never lecture about grammar. When the learner is stuck, offer a sentence starter they can complete."
      },
      {
        key: "intermediate", ko: "중급", en: "INTERMEDIATE", tag: "또박또박 · 자연스러운 대화", rate: 0.9,
        desc: "직장·일상 대화를 적당한 속도로, 표현을 한 번씩 다듬어요.",
        prompt: "The learner is at level 3 of 5 (Intermediate / 중급). Speak at a comfortable, clear learner pace (about 75-85% of natural native speed), enunciating clearly with brief pauses between phrases so a non-native learner can follow comfortably without rushing. Expect full answers: ask why and how, and invite examples. In each turn polish at most one thing in the learner's phrasing (word choice, connector or nuance) by modelling the better version naturally, then keep the conversation moving. Introduce one useful expression per turn."
      },
      {
        key: "advanced", ko: "고급", en: "ADVANCED", tag: "비즈니스 · 협상", rate: 1.0,
        desc: "협상·발표·회의. 관용어와 격식 있는 표현까지 다뤄요.",
        prompt: "The learner is at level 4 of 5 (Advanced / 고급). Speak at natural speed on business situations: meetings, negotiation, presentations, client calls. Use idioms, collocations and precise register (formal vs. casual), and expect structured multi-sentence answers. Push for nuance, hedging and counter-arguments; challenge weak reasoning politely and ask them to restate more precisely. Correct only when it affects meaning or tone."
      },
      {
        key: "native", ko: "원어민", en: "NATIVE", tag: "원어민 속도 · 뉘앙스", rate: 1.05,
        desc: "원어민 속도와 뉘앙스로 대등하게 토론해요.",
        prompt: "The learner is at level 5 of 5 (Native / 원어민). Speak at full natural speed with idioms, slang, humour and cultural references, as with a native colleague. Do not simplify, and do not correct unless the learner asks. Treat the learner as a peer: debate opinions, interrupt naturally, and expect them to keep up."
      }
    ];
    function profIdx(lang) {
      var n = parseInt(getStore(profKey(lang), ""), 10);
      if (!(n >= 1 && n <= 5)) return isKids() ? 1 : 3;
      if (isKids() && n > 3) return 3;   // v15: 키즈 코스는 1~3단계
      return n;
    }
    function maxLevel() { return isKids() ? 3 : 5; }
    function profLevel(lang) { return PROF_LEVELS[profIdx(lang) - 1]; }
    function profName(lang) { return profLevel(lang).ko; }
    // 주제는 언어별 24개(6개 카테고리)에서 고릅니다 · 자세한 데이터는 아래 TOPIC_GROUPS.
    function topicOf(lang) {
      if (missionSit && missionSit.lang === (lang || currentLang) && missionSit.mode === userMode()) return missionSit.n;
      var d = topicDetail(lang); return d ? d.t.n : "";
    }
    // v14: 학습 패스의 '1:1 AI 실전 전화 미션' 상황 (통화가 끝나면 비웁니다)
    var missionSit = null;

    /* ---------------- 상태 ---------------- */
    var currentLang = "zh";
    var isCalling = false;
    var phase = "idle";          // idle | coach | listen | think | type
    var showSub = true;
    var baseRate = parseFloat(getStore("s365_rate", "0.95")) || 0.95;
    var slowMode = false;
    var autoSend = getStore("s365_auto", "0") === "1";
    var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // 아이폰은 사용자가 버튼을 누른 순간에 마이크를 켜야 인식이 안정적 → 기본으로 '눌러서 말하기'
    var tapMode = getStore("s365_tap", isIOS ? "1" : "0") === "1";
    var chats = { zh: [], en: [], ja: [] };
    var qOrder = { zh: [], en: [], ja: [] };
    var hintIdx = 0;
    var callSeconds = 0;
    var timerId = null;
    var LESSON_LIMIT = 20 * 60;
    var lastLatency = "";

    /* =====================================================================
       🚀 v6 코어
       ① 언어 1탭 전환  ② 주제 24개(카테고리)  ③ 단계별 한글 발음 표기
       ④ 수업 메모리    ⑤ 10분 유효 회차·회차 리포트  ⑥ 10/20회 승급 시험
    ===================================================================== */
    var EXAM_NEED = 10, CLINIC_NEED = 20, EXAM_QUESTIONS = 5;
    var TOPIC_CATS = [
      { key: "all", label: "전체", emoji: "layers" },
      { key: "drama", label: "드라마/영화", emoji: "film" },
      { key: "culture", label: "현지 문화", emoji: "globe" },
      { key: "business", label: "비즈니스", emoji: "briefcase" },
      { key: "daily", label: "일상/여행", emoji: "coffee" },
      { key: "news", label: "뉴스/토론", emoji: "megaphone" },
      { key: "study", label: "학습/시험", emoji: "graduation" }
    ];

    // 언어마다 24개 주제 · 6개 카테고리. fit = 어울리는 단계 범위(1~5).
    var TOPIC_GROUPS = {
      zh: [
        { key: "drama", label: "드라마·영화", emoji: "film", items: [
          { n: "《환嬛传》 궁중 롤플레이", d: "황후·신하 역할로 격식 있는 궁중 대사를 주고받아요.", h: "Role-play a palace scene from Zhen Huan Zhuan: you are the empress's senior attendant, the learner is a newly appointed official.", fit: [3, 5] },
          { n: "《이가인지명》 가족 대화", d: "부모·형제와 티격태격하는 가족 드라마 말투.", h: "Role-play a family scene from Go Ahead: you are the learner's older sibling, warm but blunt.", fit: [2, 5] },
          { n: "《狂飙》 경찰·조직 대화", d: "강한 어조와 은어가 섞인 긴장감 있는 대화.", h: "Role-play a tense scene from The Knockout: you are a detective questioning the learner.", fit: [4, 5] },
          { n: "영화 《你好，李焕英》 감정 표현", d: "울컥하는 장면처럼 진심을 담아 말하기.", h: "Role-play the emotional mother-daughter scene from Hi, Mom; focus on sincere feeling.", fit: [2, 4] }
        ] },
        { key: "culture", label: "현지 문화·트렌드", emoji: "globe", items: [
          { n: "춘절·중추절 명절 문화", d: "명절 인사·세뱃돈·가족 모임 이야기.", h: "Talk about Spring Festival and Mid-Autumn customs, gifts and family gatherings.", fit: [1, 4] },
          { n: "996·躺平 세대론", d: "중국 직장 문화와 세대별 생각 차이.", h: "Discuss 996 work culture, tangping, and how generations see work.", fit: [3, 5] },
          { n: "샤오홍슈·웨이보 트렌드", d: "요즘 중국에서 뜨는 것들 이야기.", h: "Chat about what is trending on Xiaohongshu and Weibo right now.", fit: [2, 5] },
          { n: "지역별 말투·음식", d: "베이징·상하이·쓰촨 차이를 비교해요.", h: "Compare Beijing, Shanghai and Sichuan accents and food.", fit: [1, 4] }
        ] },
        { key: "business", label: "실전 비즈니스·협상", emoji: "briefcase", items: [
          { n: "첫 비즈니스 미팅 자기소개", d: "명함 교환처럼 정중한 첫인사.", h: "Role-play a first business meeting: the learner introduces their company and role.", fit: [3, 5] },
          { n: "가격·납기 협상", d: "단가·수량·납기를 두고 협상하기.", h: "Negotiate price, volume and delivery schedule with the learner as a supplier.", fit: [4, 5] },
          { n: "위챗 거래처 팔로업", d: "미팅 후 위챗으로 후속 연락하기.", h: "Role-play following up with a client on WeChat after a meeting.", fit: [3, 5] },
          { n: "MCN·라이브커머스 논의", d: "크리에이터·수익 배분 이야기.", h: "Discuss a live-commerce project with an MCN: creators, commission and schedule.", fit: [3, 5] }
        ] },
        { key: "daily", label: "일상·여행·트러블", emoji: "coffee", items: [
          { n: "공항·호텔 체크인", d: "체크인·짐 보관·늦은 체크아웃 요청.", h: "Role-play hotel check-in and asking to store luggage.", fit: [1, 3] },
          { n: "택시·지하철 길 묻기", d: "목적지 말하고 환승 묻기.", h: "Role-play asking a taxi driver and a passer-by for directions.", fit: [1, 3] },
          { n: "식당 주문·컴플레인", d: "주문, 맵기 조절, 잘못 나온 음식 이야기.", h: "Role-play ordering food and politely complaining about a wrong dish.", fit: [1, 4] },
          { n: "병원·약국에서", d: "증상 설명하고 약 받기.", h: "Role-play describing symptoms at a clinic and buying medicine.", fit: [2, 4] }
        ] },
        { key: "news", label: "뉴스·토론", emoji: "megaphone", items: [
          { n: "AI와 일자리", d: "AI가 바꿀 직업과 기회 이야기.", h: "Debate how AI will change jobs and what skills matter.", fit: [3, 5] },
          { n: "한·중 관계와 문화 교류", d: "요즘 문화 교류와 여행 이야기.", h: "Discuss Korea-China cultural exchange and travel trends.", fit: [4, 5] },
          { n: "전기차·배터리 산업", d: "산업 경쟁과 기술 이야기.", h: "Discuss the EV and battery industry and technology competition.", fit: [4, 5] },
          { n: "최근 사회 이슈 의견", d: "뉴스 한 줄을 골라 의견 말하기.", h: "Pick a recent social issue and have the learner argue a position.", fit: [3, 5] }
        ] },
        { key: "study", label: "학습·시험", emoji: "graduation", items: [
          { n: "성조 4성 집중 교정", d: "비슷하게 들리는 성조를 또박또박.", h: "Drill tone pairs that learners confuse, one word at a time.", fit: [1, 3] },
          { n: "HSK 5~6급 말하기", d: "시험 말하기 유형으로 답하기.", h: "Practice HSK 5-6 speaking tasks: describe a picture and give an opinion.", fit: [3, 5] },
          { n: "면접 자기소개 연습", d: "경력·강점을 1분으로 정리.", h: "Role-play a job interview in Chinese: self-introduction and strengths.", fit: [2, 5] },
          { n: "성어로 문장 늘리기", d: "성어·관용어를 넣어 한 문장 더.", h: "Use chengyu and idioms to extend the learner's sentences.", fit: [4, 5] }
        ] }
      ],
      en: [
        { key: "drama", label: "드라마·영화", emoji: "film", items: [
          { n: "《The Office》 사무실 티키타카", d: "미국 오피스 코미디식 농담과 잡담.", h: "Role-play an office scene from The Office: deadpan humour and small talk.", fit: [3, 5] },
          { n: "《Friends》 카페 잡담", d: "친구끼리 가볍게 주고받는 대화.", h: "Role-play a Friends-style cafe chat among close friends.", fit: [2, 5] },
          { n: "《Sherlock》 영국식 위트", d: "빠르고 건조한 영국 억양·표현.", h: "Role-play a Sherlock-style scene; use dry British wit and formal vocabulary.", fit: [4, 5] },
          { n: "영화 《The Intern》 면접 장면", d: "세대 차이를 넘는 인터뷰 대화.", h: "Role-play the interview scene from The Intern.", fit: [2, 4] }
        ] },
        { key: "culture", label: "현지 문화·트렌드", emoji: "globe", items: [
          { n: "미국 팁·스몰토크 문화", d: "팁·줄서기·날씨 이야기 같은 문화 차이.", h: "Talk about tipping, small talk and what surprises visitors in the US.", fit: [1, 4] },
          { n: "영국식 vs 미국식 표현", d: "같은 뜻, 다른 단어와 철자.", h: "Compare British and American words, spellings and habits.", fit: [2, 5] },
          { n: "Thanksgiving·Christmas", d: "명절 음식과 가족 모임 이야기.", h: "Talk about holiday traditions, food and family gatherings.", fit: [1, 4] },
          { n: "지역 악센트와 슬랭", d: "억양·슬랭이 주는 인상 이야기.", h: "Discuss regional accents, slang and how people perceive them.", fit: [3, 5] }
        ] },
        { key: "business", label: "실전 비즈니스·협상", emoji: "briefcase", items: [
          { n: "컨퍼런스 첫인사·스몰토크", d: "네트워킹 자리에서 자연스럽게 말 걸기.", h: "Role-play networking at a conference: introduce yourself and keep small talk going.", fit: [3, 5] },
          { n: "가격·계약 협상", d: "범위·일정·단가를 두고 협상하기.", h: "Negotiate price, scope and timeline with the learner as a vendor.", fit: [4, 5] },
          { n: "미팅 후 팔로업 콜", d: "요약하고 다음 액션을 정하기.", h: "Role-play a follow-up call after a meeting: recap and agree next steps.", fit: [3, 5] },
          { n: "스타트업 피치 피드백", d: "30초 피치를 듣고 날카롭게 질문하기.", h: "Give feedback on the learner's 30-second startup pitch.", fit: [4, 5] }
        ] },
        { key: "daily", label: "일상·여행·트러블", emoji: "coffee", items: [
          { n: "공항·호텔 체크인", d: "체크인·좌석 변경·짐 보관 요청.", h: "Role-play hotel and airport check-in with a small problem.", fit: [1, 3] },
          { n: "길 묻기·대중교통", d: "환승·표 끊기·늦은 시간 막차 묻기.", h: "Role-play asking for directions and buying transit tickets.", fit: [1, 3] },
          { n: "식당 주문·컴플레인", d: "주문, 알레르기, 잘못 나온 음식 이야기.", h: "Role-play ordering and politely complaining about a wrong order.", fit: [1, 4] },
          { n: "병원·약국에서", d: "증상 설명하고 처방 받기.", h: "Role-play describing symptoms at a clinic and at a pharmacy.", fit: [2, 4] }
        ] },
        { key: "news", label: "뉴스·토론", emoji: "megaphone", items: [
          { n: "AI와 일자리", d: "AI가 바꿀 직업과 필요한 능력.", h: "Debate how AI will change jobs and which skills will matter.", fit: [3, 5] },
          { n: "기후·환경 이슈", d: "기후 변화와 생활 속 선택 이야기.", h: "Discuss climate change and everyday choices.", fit: [3, 5] },
          { n: "SNS와 미디어 리터러시", d: "가짜 뉴스·알고리즘 이야기.", h: "Discuss social media, algorithms and misinformation.", fit: [3, 5] },
          { n: "요즘 뉴스 의견 말하기", d: "최근 뉴스 한 가지로 토론하기.", h: "Pick a recent news story and debate it with the learner.", fit: [3, 5] }
        ] },
        { key: "study", label: "학습·시험", emoji: "graduation", items: [
          { n: "발음 교정 th·r·l", d: "한국인이 어려운 소리를 집중 연습.", h: "Drill th, r and l sounds with minimal pairs.", fit: [1, 3] },
          { n: "면접 자기소개", d: "경력·강점을 1분으로 말하기.", h: "Role-play a job interview: self-introduction and strengths.", fit: [2, 5] },
          { n: "과거시제로 하루 이야기", d: "어제 한 일을 시제 정확히 말하기.", h: "Have the learner retell yesterday in the past tense; fix tense slips.", fit: [1, 4] },
          { n: "이디엄으로 문장 늘리기", d: "관용 표현을 넣어 한 문장 더.", h: "Use idioms to extend the learner's sentences naturally.", fit: [4, 5] }
        ] }
      ],
      ja: [
        { key: "drama", label: "드라마·영화", emoji: "film", items: [
          { n: "《半沢直樹》 비즈니스 명대사", d: "은행·회사 정치 속 강한 말투.", h: "Role-play a Hanzawa Naoki-style office confrontation.", fit: [4, 5] },
          { n: "《逃げ恥》 커플 대화", d: "가볍고 리듬 있는 커플 잡담.", h: "Role-play a light couple chat from The Full-Time Wife Escapist.", fit: [2, 5] },
          { n: "《silent》 감정 표현", d: "말하지 못한 마음을 조심스럽게 말하기.", h: "Role-play a quiet, emotional scene from silent.", fit: [3, 5] },
          { n: "영화 《君の名は。》 명장면", d: "애니 영화의 명대사를 따라 말하기.", h: "Role-play a famous scene from Your Name.", fit: [2, 4] }
        ] },
        { key: "culture", label: "현지 문화·트렌드", emoji: "globe", items: [
          { n: "오봉·정월 문화", d: "명절 인사·음식·가족 모임 이야기.", h: "Talk about Obon and New Year customs, food and family.", fit: [1, 4] },
          { n: "편의점·카페 문화", d: "일상에서 자주 쓰는 편의점·카페 표현.", h: "Role-play everyday convenience-store and cafe situations.", fit: [1, 3] },
          { n: "오시카츠·애니 이야기", d: "좋아하는 작품과 최애 이야기.", h: "Chat about oshikatsu, anime and favourite characters.", fit: [2, 5] },
          { n: "도쿄 vs 오사카 말투", d: "억양·표현 차이를 비교해요.", h: "Compare Tokyo and Osaka speech and humour.", fit: [2, 5] }
        ] },
        { key: "business", label: "실전 비즈니스·협상", emoji: "briefcase", items: [
          { n: "명함 교환·자기소개", d: "경어로 정중하게 첫인사.", h: "Role-play meishi exchange and a polite self-introduction.", fit: [2, 5] },
          { n: "견적·납기 협상", d: "가격·일정 조정을 정중하게.", h: "Negotiate a quote and delivery date politely.", fit: [4, 5] },
          { n: "호렌소(報連相) 연습", d: "보고·연락·상담을 짧고 정확하게.", h: "Practice hourensou: report, contact and consult briefly.", fit: [3, 5] },
          { n: "거래처와의 잡담", d: "업무 밖 이야기로 거리 좁히기.", h: "Make small talk with a client before a meeting.", fit: [3, 5] }
        ] },
        { key: "daily", label: "일상·여행·트러블", emoji: "coffee", items: [
          { n: "공항·호텔 체크인", d: "체크인·짐 보관·요청 사항 말하기.", h: "Role-play hotel and airport check-in.", fit: [1, 3] },
          { n: "길 묻기·전철", d: "환승·막차·표 끊기 묻기.", h: "Role-play asking for directions and navigating trains.", fit: [1, 3] },
          { n: "이자카야 주문", d: "메뉴 묻고 추천 받고 주문하기.", h: "Role-play ordering at an izakaya and asking for recommendations.", fit: [1, 4] },
          { n: "병원·약국에서", d: "증상 설명하고 약 받기.", h: "Role-play describing symptoms at a clinic and pharmacy.", fit: [2, 4] }
        ] },
        { key: "news", label: "뉴스·토론", emoji: "megaphone", items: [
          { n: "AI와 일", d: "AI가 바꿀 일하는 방식 이야기.", h: "Discuss how AI will change the way people work.", fit: [3, 5] },
          { n: "한일 문화 교류", d: "요즘 여행·콘텐츠 교류 이야기.", h: "Discuss Korea-Japan cultural exchange and travel.", fit: [3, 5] },
          { n: "인구 감소·지방 소멸", d: "지역 사회가 겪는 변화 이야기.", h: "Discuss population decline and shrinking local towns.", fit: [4, 5] },
          { n: "최근 뉴스 의견", d: "뉴스 한 줄로 의견 말하기.", h: "Pick a recent news story and have the learner give an opinion.", fit: [3, 5] }
        ] },
        { key: "study", label: "학습·시험", emoji: "graduation", items: [
          { n: "장음·촉음 발음", d: "한국인이 놓치기 쉬운 소리 집중 연습.", h: "Drill long vowels and small tsu with minimal pairs.", fit: [1, 3] },
          { n: "JLPT N2 말하기", d: "N2 수준 질문에 길게 답하기.", h: "Practice JLPT N2-style speaking: explain and give opinions.", fit: [3, 5] },
          { n: "면접 자기소개", d: "경력·강점을 경어로 정리.", h: "Role-play a job interview in polite Japanese.", fit: [2, 5] },
          { n: "경어(敬語) 연습", d: "존경어·겸양어를 상황에 맞게.", h: "Practise keigo in customer and client situations.", fit: [3, 5] }
        ] }
      ]
    };

    function topicGroupsOf(lang) { return TOPIC_GROUPS[lang || currentLang] || []; }
    function flatTopics(lang) {
      var out = [];
      topicGroupsOf(lang).forEach(function (g) {
        (g.items || []).forEach(function (it, ii) { out.push({ id: g.key + "." + ii, g: g, t: it }); });
      });
      return out;
    }
    function topicById(id, lang) {
      if (!id) return null;
      var md = modeTopicById(id);
      if (md) return md;
      var all = flatTopics(lang);
      for (var i = 0; i < all.length; i++) if (all[i].id === String(id)) return all[i];
      return null;
    }
    function topicDetail(lang) { return topicById(getStore("s365_topic_" + (lang || currentLang), ""), lang); }
    function topicPrompt(lang) {
      var l = lang || currentLang;
      if (missionSit && missionSit.lang === l && missionSit.mode === userMode()) {
        var parts = [];
        if (missionSit.n) parts.push("MISSION: " + missionSit.n);
        if (missionSit.topic) parts.push(String(missionSit.topic));
        else if (missionSit.d) parts.push(String(missionSit.d));
        var mx = missionSit.x && missionSit.x[l];
        if (mx && mx.t) parts.push("Model sentence: " + mx.t + (mx.ko ? " (" + mx.ko + ")" : ""));
        if (missionSit.d) parts.push("Scenario: " + missionSit.d);
        return parts.join(" · ");
      }
      var d = topicDetail(lang);
      if (!d) return "";
      return d.g.label + " · " + d.t.n + " · " + d.t.d + (d.t.h ? " | Scenario: " + d.t.h : "");
    }
    function topicCount(lang) { return flatTopics(lang).length; }
    function fitLabel(fit) {
      if (!fit) return "";
      if (fit[0] <= 1 && fit[1] >= 5) return "전 단계";
      if (fit[0] >= 4) return "고급+";
      if (fit[0] === 3) return "중급+";
      if (fit[1] <= 3) return "입문~초급";
      return "";
    }

    /* ---------- ③ 단계별 한글 발음 ---------- */
    // 기초·초급·중급은 외국어 아래 한글 발음을 보여주고, 고급·원어민은 숨깁니다.
    function korVisible(lang) { return isKids() || profIdx(lang || currentLang) <= 3; }
    // v14.0.1: AI가 kor·ko에 같은 한국어를 넣어 '처음 뵙겠습니다 처음 뵙겠습니다'처럼 두 번 보이는 것을 막습니다.
    function sameKorText(a, b) {
      a = String(a || "").replace(/\s+/g, ""); b = String(b || "").replace(/\s+/g, "");
      return !!a && a === b;
    }

    /* ---------- ④ 수업 메모리 ---------- */
    function memKey(lang) { return "s365_memory_" + (lang || currentLang); }
    function loadMemory(lang) {
      try {
        var o = JSON.parse(getStore(memKey(lang), "null"));
        if (o && typeof o === "object") return {
          goals_or_job: o.goals_or_job || "",
          recent_topics: Array.isArray(o.recent_topics) ? o.recent_topics : [],
          recurring_mistakes: Array.isArray(o.recurring_mistakes) ? o.recurring_mistakes : [],
          last_summary: o.last_summary || "",
          calls: parseInt(o.calls, 10) || 0,
          updated_at: o.updated_at || 0
        };
      } catch (e) {}
      return { goals_or_job: "", recent_topics: [], recurring_mistakes: [], last_summary: "", calls: 0, updated_at: 0 };
    }
    function saveMemory(lang, m) { m.updated_at = Date.now(); setStore(memKey(lang), JSON.stringify(m)); }
    function hasMemory(lang) { var m = loadMemory(lang); return !!(m.updated_at || m.calls || m.last_summary || m.goals_or_job); }
    function uniq(arr) {
      var out = [];
      (arr || []).forEach(function (x) {
        x = String(x == null ? "" : x).trim();
        if (x && out.indexOf(x) === -1) out.push(x);
      });
      return out;
    }
    function cleanSnippet(t, n) {
      t = String(t == null ? "" : t).replace(/\s+/g, " ").trim();
      return t.length <= n ? t : t.slice(0, n - 1) + "…";
    }
    function memoryPrompt(lang) {
      if (!hasMemory(lang)) return "";
      var m = loadMemory(lang), L = [];
      L.push("STUDENT MEMORY · from earlier lessons with this same learner (use it naturally; never read it out or mention that you keep notes):");
      if (m.goals_or_job) L.push("- Their work / goal: " + m.goals_or_job);
      if (m.recent_topics.length) L.push("- Topics you already talked about: " + m.recent_topics.slice(0, 6).join(" / "));
      if (m.recurring_mistakes.length) L.push("- Patterns they keep getting wrong (watch for these; correct them naturally, do not list them): " + m.recurring_mistakes.slice(0, 5).join(" / "));
      if (m.last_summary) L.push("- How the last session went: " + m.last_summary);
      L.push("OPENING: never open with a generic greeting. Pick up ONE specific thing above (how it went, the weak point, or the topic) and ask a fresh follow-up. Move to a new topic only if the learner clearly wants one.");
      return L.join("\n");
    }
    function extractMemoryFallback(opts, prev) {
      var lang = opts.lang || currentLang;
      var m = prev || loadMemory(lang);
      var texts = (opts.texts || []).filter(Boolean);
      var joined = texts.join("  ");
      var jobMatch = joined.match(/[^.!?。！？]{0,40}(회사|업무|직장|일하는|프로젝트|출장|회의|면접|이직|사업|거래처|바이어|MCN|work|job|company|office|project|business|meeting)[^.!?。！？]{0,40}/i);
      if (jobMatch && !m.goals_or_job) m.goals_or_job = cleanSnippet(jobMatch[0], 70);
      var topics = [];
      if (opts.topic) topics.push(opts.topic);
      texts.slice(-6).forEach(function (t) { if (String(t).length >= 8) topics.push(cleanSnippet(t, 40)); });
      m.recent_topics = uniq(topics.concat(m.recent_topics)).slice(0, 8);
      var corr = (opts.corrections || []).map(function (c) { return cleanSnippet(c.fixed || c, 40); });
      m.recurring_mistakes = uniq(corr.concat(m.recurring_mistakes)).slice(0, 6);
      var mins = Math.max(1, Math.round((opts.seconds || 0) / 60));
      var lv = opts.level || profIdx(lang);
      m.last_summary = (opts.topic ? opts.topic + " 주제로 " : "") + mins + "분 통화 · " + (opts.turns || 0) + "회 발화 · " + PROF_LEVELS[Math.max(0, Math.min(4, lv - 1))].ko + " 단계";
      m.calls = (m.calls || 0) + 1;
      return m;
    }
    function updateMemoryFromSession(opts) {
      var lang = opts.lang || currentLang;
      saveMemory(lang, extractMemoryFallback(opts, loadMemory(lang)));
      var key = providerKey();
      if (!key) return;
      var info = LANGS[lang];
      var sys = [
        "You keep a short student profile for a Korean learner of " + info.langName + " who takes 1:1 phone lessons.",
        "Read this session and update the profile. Write every value in KOREAN, short and factual. Return JSON only:",
        '{"goals_or_job":"","recent_topics":[""],"recurring_mistakes":[""],"last_summary":""}',
        "goals_or_job: their work or study goal if it is clear (else empty string).",
        "recent_topics: up to 5 short Korean topic labels they actually talked about, keeping older ones that still matter.",
        "recurring_mistakes: up to 4 short Korean notes about mistakes or weak points seen (e.g. '과거시제 -ed 누락', '3성 발음').",
        "last_summary: one Korean sentence, max 60 characters, on how the session went."
      ].join("\n");
      var payload = "LEVEL: " + (opts.level || 3) + "/5 · TOPIC: " + (opts.topic || "free talk") +
        "\nLEARNER SAID: " + (opts.texts || []).slice(-12).map(function (t) { return "- " + t; }).join("\n") +
        "\nCOACH SAID: " + (opts.coach || []).slice(-4).map(function (t) { return "- " + t; }).join("\n") +
        "\nCORRECTIONS: " + (opts.corrections || []).map(function (c) { return (c.original || "") + " -> " + (c.fixed || ""); }).join(" / ");
      function merge(p) {
        if (!p) return;
        var mm = loadMemory(lang);
        if (p.goals_or_job) mm.goals_or_job = cleanSnippet(p.goals_or_job, 80);
        if (p.recent_topics && p.recent_topics.length) mm.recent_topics = uniq(p.recent_topics.concat(mm.recent_topics)).slice(0, 8);
        if (p.recurring_mistakes && p.recurring_mistakes.length) mm.recurring_mistakes = uniq(p.recurring_mistakes.concat(mm.recurring_mistakes)).slice(0, 6);
        if (p.last_summary) mm.last_summary = cleanSnippet(p.last_summary, 90);
        saveMemory(lang, mm);
        if (lang === currentLang) renderMemory();
      }
      if (getProvider() === "claude") {
        callClaude(key, sys, [{ role: "user", content: payload }], 500).then(function (res) {
          if (res.ok && !res.j.error) merge(parseJsonLoose(claudeText(res)));
        }).catch(function () {});
      } else {
        callGemini(key, { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: payload }] }] },
          { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 600 }, null, 2)
          .then(function (res) { if (res.ok && !res.j.error) merge(parseJsonLoose(extractText(res).text)); })
          .catch(function () {});
      }
    }
    function renderMemory() {
      var box = $("memoryBody");
      if (!box) return;
      var m = loadMemory(currentLang);
      if (!hasMemory(currentLang)) {
        box.innerHTML = '<div class="empty">아직 쌓인 메모리가 없어요.<br>10분 이상 통화를 마치면 코치가 이전 대화를 기억해 다음 통화에 이어갑니다.</div>';
        return;
      }
      var html = "";
      html += '<div class="rep-line"><b>하는 일·목표</b> · ' + esc(m.goals_or_job || "아직 파악 중") + "</div>";
      html += '<div class="rep-line" style="margin-top:5px;"><b>최근 주제</b> · ' + esc(m.recent_topics.slice(0, 5).join(" / ") || "-") + "</div>";
      html += '<div class="rep-line" style="margin-top:5px;"><b>반복 약점</b> · ' + esc(m.recurring_mistakes.slice(0, 4).join(" / ") || "-") + "</div>";
      html += '<div class="rep-line" style="margin-top:5px;"><b>지난 수업</b> · ' + esc(m.last_summary || "-") + "</div>";
      html += '<div style="font-size:12px; color:var(--sub); margin-top:7px;">' + m.calls + "회 통화 기록" + (m.updated_at ? " · " + new Date(m.updated_at).toLocaleDateString("ko-KR") + " 갱신" : "") + "</div>";
      box.innerHTML = html;
    }

    /* ---------- ⑤ 유효 회차 · 회차 리포트 ---------- */
    function validSecTarget() { return getStore("s365_valid_short", "0") === "1" ? 60 : 600; }
    function validSecLabel() { return validSecTarget() === 60 ? "60초 (테스트)" : "10분"; }
    function countKey(lang, lv) { return (isKids() ? "s365_count_kids_" : "s365_count_") + (lang || currentLang) + "_" + (lv || profIdx(lang || currentLang)); }
    function levelCount(lang, lv) { return parseInt(getStore(countKey(lang, lv), "0"), 10) || 0; }
    function addLevelCount(lang, lv, n) { setStore(countKey(lang, lv), String(Math.max(0, levelCount(lang, lv) + n))); }
    function loadSessions(lang) { try { return JSON.parse(getStore("s365_sessions_" + lang, "[]")) || []; } catch (e) { return []; } }
    function loadReports(lang) { try { return JSON.parse(getStore("s365_reports_" + lang, "[]")) || []; } catch (e) { return []; } }
    function saveReport(lang, repId) {
      var arr = loadReports(lang).filter(function (r) { return r.id !== repId.id; });
      arr.unshift(repId);
      setStore("s365_reports_" + lang, JSON.stringify(arr.slice(0, 20)));
    }
    function buildFallbackReport(opts, lv) {
      var corr = (opts.corrections || []).slice(0, 3);
      var mins = Math.max(1, Math.round((opts.seconds || 0) / 60));
      var strengths = [
        (opts.turns || 0) >= 8 ? "짧지 않게 " + opts.turns + "번 말하며 대화를 이어갔어요." : (opts.turns || 0) + "번의 답변으로 대화를 끝까지 유지했어요."
      ];
      if (!corr.length) strengths.push("눈에 띄는 교정 없이 자연스럽게 말했어요.");
      var fixes = corr.map(function (c) { return (c.original ? c.original + " → " : "") + c.fixed; });
      if (!fixes.length) fixes.push("같은 표현을 반복하지 말고 문장을 조금씩 늘려 보세요.");
      return {
        id: "r" + Date.now() + "_" + Math.floor(Math.random() * 1000),
        date: dayKey(new Date()), lang: opts.lang, level: lv, levelName: PROF_LEVELS[Math.max(0, Math.min(4, lv - 1))].ko,
        topic: opts.topic || "자유 대화", seconds: opts.seconds || 0, turns: opts.turns || 0, valid: true,
        engine: "basic", score: Math.min(100, 45 + Math.min(40, (opts.turns || 0) * 3)),
        strengths: strengths, improvements: fixes,
        next_steps: [
          opts.topic ? "오늘 주제(" + cleanSnippet(opts.topic, 20) + ")로 1분 말하기 한 번 더" : "오늘 나눈 이야기로 1분 말하기 한 번 더",
          "교정 표현 " + (corr.length ? corr.length + "개" : "1개") + "를 소리 내어 3번씩 따라 읽기"
        ],
        expressions: corr.map(function (c) { return { text: c.fixed, kor: "", ko: c.reason || "" }; }),
        summary: (opts.topic ? opts.topic + " 주제로 " : "") + mins + "분 대화 · " + (opts.turns || 0) + "회 발화",
        created: Date.now()
      };
    }
    function generateReportAI(opts, lv, report) {
      var key = providerKey();
      if (!key) return;
      var info = LANGS[opts.lang], showKor = korVisible(opts.lang);
      var sys = [
        "You write a short end-of-session feedback report for a Korean learner of " + info.langName + " after a 1:1 phone lesson.",
        "Level: " + lv + "/5 (" + PROF_LEVELS[Math.max(0, Math.min(4, lv - 1))].ko + "). Topic: " + (opts.topic || "free talk") + ". Duration: " + Math.round((opts.seconds || 0) / 60) + " min, learner turns: " + (opts.turns || 0) + ".",
        "Be specific and practical. All text in KOREAN. Return JSON only:",
        '{"score":0,"summary":"","strengths":["",""],"improvements":["",""],"next_steps":["",""],"expressions":[{"text":"","kor":"","ko":""}]}',
        "score 0-100 for this session only (it is not the official level). summary: one short Korean sentence.",
        "strengths: 2 things they actually did well, quoting their words when possible. improvements: up to 2 concrete fixes. next_steps: 2 things to practise before the next call.",
        "expressions: up to 3 useful " + info.langName + " sentences for this topic; ko = Korean meaning; kor = " + (showKor ? "pronunciation in Korean Hangul letters" : "empty string (this learner is advanced and does not use pronunciation hints)") + "."
      ].join("\n");
      var payload = "LEARNER SAID:\n" + (opts.texts || []).slice(-14).map(function (t) { return "- " + t; }).join("\n") +
        "\nCORRECTIONS:\n" + (opts.corrections || []).map(function (c) { return "- " + (c.original || "") + " -> " + (c.fixed || "") + (c.reason ? " (" + c.reason + ")" : ""); }).join("\n");
      function merge(p) {
        if (!p) return;
        var r = report;
        if (p.score) r.score = Math.max(0, Math.min(100, parseInt(p.score, 10) || r.score));
        if (p.summary) r.summary = cleanSnippet(p.summary, 90);
        if (p.strengths && p.strengths.length) r.strengths = p.strengths.slice(0, 3);
        if (p.improvements && p.improvements.length) r.improvements = p.improvements.slice(0, 3);
        if (p.next_steps && p.next_steps.length) r.next_steps = p.next_steps.slice(0, 3);
        if (p.expressions && p.expressions.length) {
          r.expressions = p.expressions.filter(function (x) { return x && x.text; }).slice(0, 3).map(function (x) {
            return { text: x.text, kor: showKor ? (x.kor || "") : "", ko: x.ko || "" };
          });
        }
        r.engine = "ai";
        saveReport(opts.lang, r);
        if (opts.lang === currentLang) {
          if (currentTab === "review") renderReports();
          var sh = $("reportSheet");
          if (sh && sh.classList.contains("show")) { var b = $("reportSheetBody"); if (b) b.innerHTML = reportHTML(r); }
        }
      }
      if (getProvider() === "claude") {
        callClaude(key, sys, [{ role: "user", content: payload }], 700).then(function (res) {
          if (res.ok && !res.j.error) merge(parseJsonLoose(claudeText(res)));
        }).catch(function () {});
      } else {
        callGemini(key, { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: payload }] }] },
          { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 900 }, null, 2)
          .then(function (res) { if (res.ok && !res.j.error) merge(parseJsonLoose(extractText(res).text)); })
          .catch(function () {});
      }
    }
    function reportHTML(r) {
      var mins = Math.floor((r.seconds || 0) / 60), secs = (r.seconds || 0) % 60;
      var li = function (a) { return (a || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join(""); };
      var n = levelCount(currentLang, r.level);
      return '<div class="rep-h"><span>' + esc(r.levelName || "") + " · " + esc(r.date) + '</span><span class="rep-badge' + (r.engine === "ai" ? "" : " basic") + '">' + (r.engine === "ai" ? "AI 리포트" : "기본 리포트") + "</span></div>" +
        '<div class="rep-line">' + mins + "분 " + secs + "초 · 내 발화 " + (r.turns || 0) + "회 · 점수 " + (r.score || 0) + "점</div>" +
        '<div class="rep-line" style="color:var(--sub); margin-top:2px;">주제 ' + esc(r.topic || "자유 대화") + " · 유효 회차 " + n + " / " + EXAM_NEED + "회</div>" +
        (r.summary ? '<div class="rep-line" style="margin-top:5px;">' + esc(r.summary) + "</div>" : "") +
        '<div class="rep-sec"><div class="t">잘한 점</div><ul>' + li(r.strengths) + "</ul></div>" +
        '<div class="rep-sec"><div class="t">고칠 점</div><ul>' + li(r.improvements) + "</ul></div>" +
        '<div class="rep-sec"><div class="t">다음에 이어갈 것</div><ul>' + li(r.next_steps) + "</ul></div>" +
        ((r.expressions && r.expressions.length) ? '<div class="rep-sec"><div class="t">오늘의 표현</div><div style="display:flex; flex-direction:column; gap:5px;">' +
          r.expressions.slice(0, 4).map(function (x) {
            return '<div class="ex-row"><b>' + esc(x.text) + "</b>" + (x.kor ? '<span class="k">' + esc(x.kor) + "</span>" : "") + (x.ko ? '<span class="m">' + esc(x.ko) + "</span>" : "") + "</div>";
          }).join("") + "</div></div>" : "");
    }
    function renderReports() {
      var box = $("lastReportBody");
      if (!box) return;
      var arr = loadReports(currentLang);
      if (!arr.length) {
        box.innerHTML = '<div class="empty">10분 이상 통화를 마치면 회차 피드백 리포트가 여기에 쌓여요.<br>지금은 기록에만 남고, 유효 회차로도 세지 않습니다.</div>';
        if ($("lastReportBadge")) { $("lastReportBadge").textContent = "10분 이상"; $("lastReportBadge").className = "rep-badge basic"; }
        return;
      }
      box.innerHTML = reportHTML(arr[0]);
      if ($("lastReportBadge")) {
        $("lastReportBadge").textContent = arr[0].engine === "ai" ? "AI 리포트" : "기본 리포트";
        $("lastReportBadge").className = "rep-badge" + (arr[0].engine === "ai" ? "" : " basic");
      }
    }
    window.__openReportSheet = function (id) {
      var arr = loadReports(currentLang), r = null;
      if (id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) r = arr[i]; }
      r = r || arr[0];
      var body = $("reportSheetBody"), sub = $("reportSheetSub");
      if (!r) {
        if (body) body.innerHTML = '<div class="empty">아직 회차 리포트가 없어요.<br>10분 이상 통화를 마치면 자동으로 만들어집니다.</div>';
        if (sub) sub.textContent = "";
      } else {
        if (body) body.innerHTML = reportHTML(r);
        if (sub) sub.textContent = LANGS[currentLang].label + " · " + r.levelName + " · " + Math.round((r.seconds || 0) / 60) + "분";
      }
      var el = $("reportSheet");
      if (el) el.classList.add("show");
    };
    window.__closeReportSheet = function () { var el = $("reportSheet"); if (el) el.classList.remove("show"); };

    /* ---------- ⑥ 승급 시험 · 보강 · 클리닉 ---------- */
    var exam = null;
    function boostInfo(lang) {
      try { var b = JSON.parse(getStore("s365_boost_" + (lang || currentLang), "null")); return (b && b.remaining > 0) ? b : null; } catch (e) { return null; }
    }
    function setBoost(lang, b) { setStore("s365_boost_" + (lang || currentLang), b ? JSON.stringify(b) : ""); }
    function clinicInfo(lang) {
      try { var c = JSON.parse(getStore("s365_clinic_" + (lang || currentLang), "null")); return (c && c.level) ? c : null; } catch (e) { return null; }
    }
    function setClinic(lang, c) { setStore("s365_clinic_" + (lang || currentLang), c ? JSON.stringify(c) : ""); }
    function policyPrompt(lang) {
      var out = [], b = boostInfo(lang), c = clinicInfo(lang), lv = profIdx(lang);
      if (b && b.level === lv) out.push("FOCUSED WEAK-POINT TRACK · the learner failed the level-up test and has " + b.remaining + " sessions of focused repair. Build each session around: " + ((b.weak && b.weak.length) ? b.weak.join(" / ") : "accuracy and fluency at this level") + ". Recycle them naturally and check them again near the end.");
      if (c && c.level === lv) out.push("INTENSIVE CLINIC · after many sessions at this level the learner still has not passed the level-up test. Diagnose the root cause (pronunciation, listening, grammar habits, confidence), slow down, rebuild the basics of this level, and near the end say honestly whether stepping down one level to consolidate would help.");
      return out.join("\n");
    }
    function examPrompt() {
      if (!exam || !exam.active) return "";
      return "LEVEL-UP TEST MODE: this call is the learner's level-up test from level " + exam.level + " to level " + (exam.level + 1) + ". Ask exactly ONE question at a time at the difficulty of the NEXT level, about everyday, work and opinion topics. Question " + (exam.answers.length + 1) + " of " + EXAM_QUESTIONS + ". Give no corrections and no help during the test, and never answer for the learner. After the " + EXAM_QUESTIONS + "th answer, say one short closing line and stop.";
    }
    function noteExamAnswer(text) {
      if (levelTestOn()) return noteLevelTestAnswer(text);
      if (!exam || !exam.active) return false;
      var q = "";
      for (var i = chats[currentLang].length - 1; i >= 0; i--) if (chats[currentLang][i].sender === "coach") { q = chats[currentLang][i].target; break; }
      exam.answers.push({ q: q, a: String(text || "") });
      updateCallProgress();
      if (exam.answers.length >= EXAM_QUESTIONS) {
        exam.active = false;
        setTimeout(function () { finishExam(); }, 600);
        return true;
      }
      return false;
    }
    function applyExamResult(lang, lv, passed, detail) {
      detail = detail || {};
      var target = lv;
      if (passed && lv < 5) {
        target = lv + 1;
        setStore(profKey(lang), String(target));
        setStore(countKey(lang, target), "0");
        setBoost(lang, null); setClinic(lang, null);
      } else if (passed) {
        setStore(countKey(lang, lv), "0");
        setBoost(lang, null);
      } else {
        setBoost(lang, { level: lv, remaining: 10, weak: (detail.weak_points || []).slice(0, 3), started: Date.now() });
      }
      var rec = {
        date: dayKey(new Date()), level: lv, target: target, passed: !!passed,
        score: parseInt(detail.score, 10) || 0,
        strengths: detail.strengths || "",
        weak: (detail.weak_points || []).slice(0, 4),
        summary: detail.summary || "", created: Date.now()
      };
      var arr = [];
      try { arr = JSON.parse(getStore("s365_exams_" + lang, "[]")) || []; } catch (e) {}
      arr.unshift(rec);
      setStore("s365_exams_" + lang, JSON.stringify(arr.slice(0, 20)));
      if (lang === currentLang) {
        refreshRole(); refreshSidebar(); renderLangCards(); renderLevels(); renderProgressUI();
        if ($("stageSelect")) $("stageSelect").value = String(profIdx(lang));
        renderMemory();
      }
      return rec;
    }
    function finishExam() {
      var e = exam;
      if (!e) return;
      e.active = false;
      stopCall();
      var lang = e.lang, lv = e.level;
      var transcript = e.answers.map(function (x, i) { return "Q" + (i + 1) + ": " + x.q + "\nA: " + x.a; }).join("\n");
      function basic() {
        // 키가 없을 때의 간이 채점: 5문항 중 4개 이상을 문장으로 답하면 통과
        var good = e.answers.filter(function (x) { return String(x.a).trim().split(/\s+/).length >= 6 || String(x.a).trim().length >= 12; }).length;
        applyAndShow({ pass: good >= 4, score: Math.round(good / EXAM_QUESTIONS * 100), weak_points: good >= 4 ? [] : ["답변을 문장으로 늘리기"], summary: "간이 채점 (AI 키 없음) · " + good + "/" + EXAM_QUESTIONS + "문항 양호", strengths: "" });
      }
      function applyAndShow(p) {
        var rec = applyExamResult(lang, lv, !!(p && p.pass), p);
        if (lang === currentLang) { renderExamSheet(rec); var el = $("examSheet"); if (el) el.classList.add("show"); }
        toast(rec.passed ? "승급 시험 합격! " + (rec.target > rec.level ? rec.target + "단계로 올라갔어요" : "원어민 단계를 유지합니다") : "불합격 · 다음 10회는 약점 보강 트랙으로 진행해요", 4200);
      }
      var key = providerKey();
      if (!key) { basic(); return; }
      var info = LANGS[lang];
      var sys = [
        "You are a strict but fair oral examiner for a Korean learner of " + info.langName + ".",
        "The learner took a level-up test from level " + lv + "/5 (" + PROF_LEVELS[Math.max(0, Math.min(4, lv - 1))].ko + ") to level " + Math.min(5, lv + 1) + "/5.",
        "Judge whether their speech is ready for the next level: sentence length, vocabulary range, coherence, naturalness, and how well they handled follow-up questions.",
        "Return JSON only:",
        '{"pass":true,"score":0,"strengths":"","weak_points":["",""],"summary":""}',
        "score 0-100. pass only if they clearly answered in the target language at the target level. strengths/weak_points/summary in KOREAN, one short sentence each; weak_points up to 3 short Korean phrases."
      ].join("\n");
      var payload = "TEST TRANSCRIPT\n" + transcript;
      if (getProvider() === "claude") {
        callClaude(key, sys, [{ role: "user", content: payload }], 600).then(function (res) {
          applyAndShow(res.ok && !res.j.error ? parseJsonLoose(claudeText(res)) : null);
        }).catch(function () { applyAndShow(null); });
      } else {
        callGemini(key, { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: payload }] }] },
          { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 700 }, null, 2)
          .then(function (res) { applyAndShow(res.ok && !res.j.error ? parseJsonLoose(extractText(res).text) : null); })
          .catch(function () { applyAndShow(null); });
      }
    }
    function renderExamSheet(rec) {
      var lang = currentLang, lv = profIdx(lang), n = levelCount(lang, lv);
      var sub = $("examSheetSub"), body = $("examSheetBody"), foot = $("examFoot");
      if (sub) sub.textContent = LANGS[lang].label + " · " + lv + "단계 " + profName(lang) + " · 유효 " + n + " / " + EXAM_NEED + "회";
      var html = "";
      if (exam && exam.active) {
        html = '<div class="panel soft"><b>시험 진행 중 · 질문 ' + (exam.answers.length + 1) + " / " + EXAM_QUESTIONS + '</b><div class="rep-line" style="margin-top:6px;">코치의 질문에 ' + LANGS[lang].label + "로 답하세요. 도중에 힌트나 교정은 없어요.</div></div>";
      } else if (rec) {
        html = '<div class="rep-h"><span>' + (rec.passed ? "합격" : "불합격 · 약점 보강") + '</span><span class="rep-badge' + (rec.passed ? "" : " basic") + '">' + (rec.score || 0) + "점</span></div>" +
          '<div class="rep-line">' + (rec.passed
            ? "축하합니다! " + (rec.target > rec.level ? (rec.target + "단계 " + PROF_LEVELS[Math.min(4, rec.target - 1)].ko + "로 올라갔어요.") : "원어민 단계를 유지합니다.")
            : "다음 10회는 약점 보강 트랙으로 진행해요.") + "</div>" +
          (rec.summary ? '<div class="rep-line" style="color:var(--sub); margin-top:4px;">' + esc(rec.summary) + "</div>" : "") +
          ((rec.weak && rec.weak.length) ? '<div class="rep-sec"><div class="t">보강 포인트</div><ul>' + rec.weak.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></div>" : "");
      } else {
        html = '<div class="rep-line">5개 질문에 ' + LANGS[lang].label + "로 답하면 합격 여부를 판정합니다. 합격하면 다음 단계로 올라가고, 불합격하면 다음 10회는 약점 보강 트랙으로 진행해요.</div>" +
          '<div class="rep-sec"><div class="t">이렇게 진행돼요</div><ul><li>지금 단계보다 한 단계 높은 난이도로 질문해요.</li><li>도중에 교정·힌트는 없어요 (실력 측정).</li><li>5번째 답변이 끝나면 자동으로 채점합니다.</li></ul></div>' +
          (n < EXAM_NEED ? '<div class="panel warn" style="margin-top:10px;">아직 유효 회차가 ' + n + " / " + EXAM_NEED + "회예요. " + (EXAM_NEED - n) + "회 더 채우면 시험을 볼 수 있어요.</div>" : "");
      }
      if (body) body.innerHTML = html;
      if (foot) {
        foot.innerHTML = (exam && exam.active)
          ? '<button type="button" class="btn ghost" style="width:100%;" onclick="window.__closeExam()">닫기 (시험은 계속돼요)</button>'
          : '<button type="button" class="btn" style="width:100%;"' + (n < EXAM_NEED ? " disabled" : "") + ' onclick="window.__startExam()">승급 시험 시작</button>' +
            '<button type="button" class="btn ghost" style="width:100%; margin-top:6px;" onclick="window.__closeExam()">닫기</button>';
      }
    }
    window.__openExam = function () { renderExamSheet(); var el = $("examSheet"); if (el) el.classList.add("show"); };
    window.__closeExam = function () { var el = $("examSheet"); if (el) el.classList.remove("show"); };
    window.__startExam = function () {
      var lv = profIdx(), n = levelCount();
      if (n < EXAM_NEED) { toast("유효 회차 " + EXAM_NEED + "회를 채우면 승급 시험을 볼 수 있어요 (지금 " + n + "회)", 3200); return; }
      if (!hasApiKey()) { toast("승급 시험은 AI 대화 모드에서 볼 수 있어요 · 설정에서 키를 등록해 주세요", 4200); return; }
      exam = { active: true, lang: currentLang, level: lv, answers: [], started: Date.now() };
      if (isCalling) stopCall();
      window.__closeExam();
      window.__tab("call");
      window.__call();
      toast("승급 시험 시작 · " + EXAM_QUESTIONS + "개 질문에 답하면 채점해요", 3600);
      renderProgressUI();
    };
    window.__openClinic = function () {
      var lv = profIdx(), n = levelCount(), body = $("examSheetBody"), sub = $("examSheetSub"), foot = $("examFoot");
      if (sub) sub.textContent = "집중 클리닉 · " + LANGS[currentLang].label + " " + lv + "단계 · 유효 " + n + "회";
      if (body) body.innerHTML = '<div class="rep-line">유효 회차 ' + n + "회를 넘도록 승급하지 못했어요. 같은 방식으로 더 반복하기보다, 원인을 먼저 짚는 편이 빠릅니다.</div>" +
        '<div class="rep-sec"><div class="t">권장 순서</div><ul><li><b>진단</b> · 최근 회차 리포트에서 반복되는 교정과 약점을 다시 봅니다.</li><li><b>집중 클리닉 3회</b> · 코치가 원인을 파고들며 기초를 다시 세웁니다.</li><li><b>한 단계 내려 다지기</b> · 아래 버튼으로 내려 10회를 채우면 더 안정적으로 올라갑니다.</li></ul></div>';
      if (foot) {
        foot.innerHTML = '<button type="button" class="btn" style="width:100%;" onclick="window.__startClinic()">집중 클리닉 시작</button>' +
          (lv > 1 ? '<button type="button" class="btn ghost" style="width:100%; margin-top:6px;" onclick="window.__stepDown()">한 단계 내려 다지기</button>' : "") +
          '<button type="button" class="btn ghost" style="width:100%; margin-top:6px;" onclick="window.__closeExam()">닫기</button>';
      }
      var el = $("examSheet"); if (el) el.classList.add("show");
    };
    window.__startClinic = function () {
      setClinic(currentLang, { level: profIdx(), started: Date.now() });
      window.__closeExam();
      window.__tab("call");
      toast("집중 클리닉 시작 · 원인을 짚으며 진행해요", 3200);
      renderProgressUI();
    };
    window.__stepDown = function () {
      var lv = profIdx();
      if (lv <= 1) { toast("더 내려갈 단계가 없어요", 2000); return; }
      var ok = true;
      try { ok = window.confirm("한 단계 내려 " + (lv - 1) + "단계 " + PROF_LEVELS[lv - 2].ko + "로 다질까요? 회차 카운트는 새로 시작합니다."); } catch (e) {}
      if (!ok) return;
      setStore(profKey(currentLang), String(lv - 1));
      setStore(countKey(currentLang, lv - 1), "0");
      setBoost(currentLang, null); setClinic(currentLang, null);
      window.__closeExam();
      refreshRole(); refreshSidebar(); renderLangCards(); renderLevels(); renderProgressUI();
      toast((lv - 1) + "단계로 내려 다지기를 시작해요", 3000);
    };
    window.__resetRound = function () {
      var ok = true;
      try { ok = window.confirm("지금 언어·단계의 유효 회차를 0으로 되돌릴까요?"); } catch (e) {}
      if (!ok) return;
      setStore(countKey(), "0");
      renderProgressUI();
      toast("회차를 0으로 되돌렸어요", 2200);
    };
    window.__clearMemory = function () {
      var ok = true;
      try { ok = window.confirm("이 언어(" + LANGS[currentLang].label + ")의 수업 메모리를 비울까요? 다음 통화는 처음처럼 시작합니다."); } catch (e) {}
      if (!ok) return;
      setStore(memKey(currentLang), "");
      renderMemory();
      toast(LANGS[currentLang].label + " 수업 메모리를 비웠어요", 2400);
    };
    window.__setValidShort = function (on) {
      setStore("s365_valid_short", on ? "1" : "0");
      renderSettings(); renderProgressUI();
      toast(on ? "테스트 모드 · 60초만 넘어도 유효 회차로 셉니다" : "10분 기준으로 돌아왔어요", 2800);
    };

    /* ---------- 세션 기록 ---------- */
    function recordSession(opts) {
      var lang = opts.lang || currentLang, lv = opts.level || profIdx(lang);
      var need = validSecTarget();
      var valid = (opts.seconds || 0) >= need;
      var rec = { date: dayKey(new Date()), level: lv, seconds: opts.seconds || 0, turns: opts.turns || 0, topic: opts.topic || "", valid: valid };
      var ss = loadSessions(lang);
      ss.unshift(rec);
      setStore("s365_sessions_" + lang, JSON.stringify(ss.slice(0, 80)));
      if (!valid) return { valid: false, needed: need, rec: rec };
      addLevelCount(lang, lv, 1);
      var b = boostInfo(lang);
      if (b && b.level === lv) setBoost(lang, { level: b.level, remaining: Math.max(0, b.remaining - 1), weak: b.weak || [], started: b.started });
      var report = buildFallbackReport(opts, lv);
      saveReport(lang, report);
      updateMemoryFromSession(opts);
      generateReportAI(opts, lv, report);
      if (lang === currentLang) { renderProgressUI(); renderLevels(); if (currentTab === "review") renderReports(); }
      return { valid: true, needed: need, rec: rec, report: report };
    }
    var sessionActive = false, sessionLang = "zh", sessionLevel = 3, sessionTurns = 0, sessionStartIdx = 0, sessionTopic = "";
    function startSession() {
      sessionActive = true;
      sessionLang = currentLang;
      sessionLevel = profIdx();
      sessionTurns = 0;
      sessionStartIdx = (chats[currentLang] || []).length;
      sessionTopic = topicOf();
      callSeconds = 0;
      if ($("callTimer")) $("callTimer").textContent = levelTestOn() ? "테스트 1:00 남음" : "00:00 / 20:00";
      renderProgressUI();
      updateCallProgress();
    }
    function endSession(ended) {
      if (!sessionActive) return null;
      sessionActive = false;
      // 레벨 테스트를 중간에 끊으면 기록 없이 취소합니다
      if (levelTestOn()) { cancelLevelTest(); callSeconds = 0; toast("레벨 테스트를 취소했어요 · 다시 하려면 🎯 버튼을 눌러 주세요", 2600); return null; }
      // 잘못 눌러 바로 끊은 통화는 기록도 안내도 남기지 않습니다
      if (callSeconds < 30 && sessionTurns === 0) { callSeconds = 0; return null; }
      var lang = sessionLang, list = (chats[lang] || []).slice(sessionStartIdx);
      var texts = [], coach = [], corr = [];
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.sender === "user") { texts.push(m.target); if (m.fix) corr.push({ original: m.target, fixed: m.fix, reason: m.reason || "" }); }
        else if (m.sender === "coach") coach.push(m.target);
      }
      var res = recordSession({ lang: lang, level: sessionLevel, seconds: callSeconds, turns: sessionTurns, texts: texts, coach: coach, corrections: corr, topic: sessionTopic, ended: !!ended });
      var feyn = feynmanOn();
      try { res.growth = growthOnCall({ mode: userMode(), seconds: callSeconds, turns: sessionTurns, feynman: feyn }); } catch (e) {}
      duoCall("onCallEnd", { mode: userMode(), lang: lang, seconds: callSeconds, corrections: corr.slice(0, 20) });
      if (chats[lang]) {
        if (!res.valid) {
          chats[lang].push({ sender: "sys", target: Math.floor(callSeconds / 60) + "분 " + (callSeconds % 60) + "초 연습 · " + Math.round(res.needed / 60) + "분을 넘겨야 유효 회차(+1)와 회차 리포트가 생겨요. 지금은 기록에만 남겼어요." });
        } else {
          chats[lang].push({ sender: "sys", target: "유효 회차 +1 · " + LANGS[lang].label + " " + sessionLevel + "단계 " + levelCount(lang, sessionLevel) + "/" + EXAM_NEED + "회 · 회차 리포트를 만들었어요." });
        }
        if (lang === currentLang) renderChat();
      }
      // 통화가 끝나면 성적표 + 3줄 복습 카드 (회차 리포트는 성적표에서 이어서 볼 수 있어요)
      if (!(exam && exam.lang === lang && !exam.active && exam.answers && exam.answers.length >= EXAM_QUESTIONS)) {
        res.card = afterCallScorecard({ lang: lang, mode: userMode(), seconds: callSeconds, turns: sessionTurns, texts: texts, corrections: corr, topic: sessionTopic, reportId: (res.valid && res.report) ? res.report.id : "", feynman: feyn });
      }
      missionSit = null;
      if (!res.card && res.valid && res.report) {
        var rid = res.report.id;
        setTimeout(function () {
          if (currentLang !== lang) return;
          window.__openReportSheet(rid);
        }, 260);
      }
      return res;
    }

    /* ---------- 진행 UI ---------- */
    function setTxt(id, v) { var el = $(id); if (el) el.textContent = v; }
    function setHTML(id, v) { var el = $(id); if (el) el.innerHTML = v; }
    function showEl(id, on) { var el = $(id); if (el) el.style.display = on ? "" : "none"; }
    function renderProgressUI() {
      var lang = currentLang, lv = profIdx(lang), n = levelCount(lang, lv);
      var pct = Math.min(100, Math.round(n / EXAM_NEED * 100));
      var left = Math.max(0, EXAM_NEED - n), b = boostInfo(lang), c = clinicInfo(lang);
      var txt = left > 0
        ? (n + "/" + EXAM_NEED + "회 · 승급 시험까지 " + left + "회")
        : (n >= CLINIC_NEED ? (n + "/" + EXAM_NEED + "회 · 집중 클리닉") : (n + "/" + EXAM_NEED + "회 · 승급 시험 가능"));
      setTxt("roundChip", n + " / " + EXAM_NEED);
      setTxt("progTxt", txt);
      setTxt("roundCountPill", n + " / " + EXAM_NEED);
      setTxt("roundCountPillReview", n + " / " + EXAM_NEED);
      ["progFill", "progFill2", "progFill3"].forEach(function (id) { var el = $(id); if (el) el.style.width = pct + "%"; });
      showEl("examBtn", n >= EXAM_NEED);
      showEl("examBtn2", n >= EXAM_NEED);
      showEl("clinicBtn", n >= CLINIC_NEED);
      showEl("stepDownBtn", n >= CLINIC_NEED && lv > 1);
      var help = "";
      if (left > 0) help = "유효 회차 <b>" + n + " / " + EXAM_NEED + "회</b> · 승급 시험까지 <b>" + left + "회</b> 남았어요. " + validSecLabel() + " 이상 대화를 마치면 1회로 셉니다.";
      else if (n >= CLINIC_NEED) help = "<b>집중 클리닉</b> 단계예요 · " + n + "회를 넘도록 승급하지 못했습니다. 원인을 깊게 짚고, 한 단계 내려 다지는 것도 좋아요.";
      else help = "<b>승급 시험</b>을 볼 수 있어요 · 5개 질문에 답하면 합격/불합격을 판정합니다.";
      if (b && b.level === lv) help += '<br><span style="color:#0369A1; font-weight:800;">약점 보강 트랙 · 남은 ' + b.remaining + "회" + ((b.weak && b.weak.length) ? " · " + esc(b.weak.join(" / ")) : "") + "</span>";
      if (c && c.level === lv) help += '<br><span style="color:#0369A1; font-weight:800;">집중 클리닉 진행 중</span>';
      setHTML("roundHelp", help);
      setHTML("roundHelpReview", help);
      var lp = $("callLevelPill");
      if (lp) lp.textContent = lv + "단계 · " + profName(lang);
      try { updateHomeSummary(); } catch (e) {}
      var bc = $("boostChip");
      if (bc) {
        var on = !!(b && b.level === lv);
        bc.style.display = on ? "" : "none";
        bc.textContent = on ? "보강 " + b.remaining + "회" : "";
      }
    }

    /* ---------- 주제 UI ---------- */
    var topicCat = "all";
    function catChipsHTML() {
      return TOPIC_CATS.map(function (c) {
        return '<button type="button" class="cat-chip' + (topicCat === c.key ? " on" : "") + '" onclick="window.__setTopicCat(\'' + c.key + '\')">' + ico(c.emoji, 14) + c.label + "</button>";
      }).join("");
    }
    function topicItemsHTML(pick, cur, limit) {
      if (!pick.length) return '<div class="topic-empty">이 카테고리에 주제가 없어요.</div>';
      var shown = limit ? pick.slice(0, limit) : pick;
      var html = "";
      if (!limit) html += '<button type="button" class="topic-item' + (cur === "" ? " on" : "") + '" onclick="window.__setTopic(\'\')"><span class="ti-emoji">' + ico("shuffle", 16) + '</span><span class="ti-body"><b>자유 대화</b><span class="d">정해진 주제 없이 오늘 하루와 관심사로 이야기해요.</span></span></button>';
      shown.forEach(function (x) {
        var fit = fitLabel(x.t.fit);
        html += '<button type="button" class="topic-item' + (cur === x.id ? " on" : "") + '" onclick="window.__setTopic(\'' + x.id + '\')">' +
          '<span class="ti-emoji">' + ico(x.g.emoji, 16) + '</span><span class="ti-body"><b>' + esc(x.t.n) + '</b><span class="d">' + esc(x.t.d) + '</span></span>' +
          (fit ? '<span class="fit">' + fit + "</span>" : "") + "</button>";
      });
      return html;
    }
    function renderTopics() {
      var lang = currentLang, cur = getStore("s365_topic_" + lang, ""), all = flatTopics(lang);
      var pick = all.filter(function (x) { return topicCat === "all" || x.g.key === topicCat; });
      var cats = catChipsHTML();
      setHTML("callTopicCats", cats);
      var strip = $("callTopicStrip");
      if (strip) {
        var html = '<button type="button" class="tp-chip free' + (cur === "" ? " on" : "") + '" onclick="window.__setTopic(\'\')">' + ico("shuffle", 13) + '자유 대화</button>';
        pick.slice(0, 8).forEach(function (x) {
          html += '<button type="button" class="tp-chip' + (cur === x.id ? " on" : "") + '" onclick="window.__setTopic(\'' + x.id + '\')" title="' + esc(x.t.d) + '">' + (topicCat === "all" ? ico(x.g.emoji, 13) : "") + esc(x.t.n) + "</button>";
        });
        if (pick.length > 8) html += '<button type="button" class="tp-more" onclick="window.__openTopicSheet()">+ ' + (pick.length - 8) + "개</button>";
        strip.innerHTML = html;
      }
      setHTML("topicCats", cats);
      setHTML("topicChips", topicItemsHTML(pick, cur, 8));
      setTxt("topicCount", all.length + "개");
      setTxt("topicCur", cur ? (topicDetail(lang) ? topicDetail(lang).t.n : "") : "자유 대화");
      setHTML("topicSheetCats", cats);
      setHTML("topicSheetList", topicItemsHTML(pick, cur, 0));
      var d = topicDetail(lang);
      setTxt("topicSheetSub", LANGS[lang].label + " · 주제 " + all.length + "개 · 지금 " + profIdx(lang) + "단계 " + profName(lang) + (d ? " · 선택: " + d.g.label : ""));
      renderProgressUI();
    }
    window.__setTopicCat = function (k) { topicCat = k || "all"; renderTopics(); };
    window.__setTopic = function (id) {
      setStore("s365_topic_" + currentLang, id ? String(id) : "");
      renderTopics(); renderLevels(); renderModeHome(); window.__closeTopicSheet();
      var d = topicDetail(currentLang);
      toast(d ? "주제 · " + d.t.n : "자유 대화로 두었어요", 2200);
    };
    window.__setTopicIdx = function (i) {
      var all = flatTopics(currentLang), n = parseInt(i, 10);
      window.__setTopic((n >= 0 && all[n]) ? all[n].id : "");
    };
    window.__openTopicSheet = function () { renderTopics(); var el = $("topicSheet"); if (el) el.classList.add("show"); };
    window.__closeTopicSheet = function () { var el = $("topicSheet"); if (el) el.classList.remove("show"); };

    // 통화를 열 때 AI가 기억을 이어받아 인사하면, 준비된 기본 인사말은 지웁니다.
    function dropPlaceholderGreeting(lang) {
      var list = chats[lang || currentLang] || [], q0 = LANGS[lang || currentLang].questions[0];
      for (var i = list.length - 1; i >= 0; i--) {
        if (list[i].sender === "coach") {
          if (list[i].target === q0.t || isGreetingText(lang || currentLang, list[i].target)) { list.splice(i, 1); return true; }
          return false;
        }
      }
      return false;
    }

    /* ---------- 테스트·진단용 (앱 화면에서는 쓰지 않습니다) ---------- */
    window.__s365debug = {
      version: APP_VERSION,
      growth: function (m) { return loadGrowth(m); },
      grade: function (m) { var g = loadGrowth(m); return gradeOf(g.xp); },
      addXP: function (m, n, why) { return addXP(m, n, why || "테스트"); },
      growthOnCall: function (o) { return growthOnCall(o); },
      ico: function (n, sz) { return ico(n, sz); },
      icons: function () { return Object.keys(ICONS); },
      korVisible: function (l) { return korVisible(l); },
      topicGroups: function (l) { return topicGroupsOf(l).map(function (g) { return { key: g.key, label: g.label, count: g.items.length }; }); },
      topicCount: function (l) { return topicCount(l); },
      topicId: function (cat, i, l) {
        var gs = topicGroupsOf(l);
        for (var k = 0; k < gs.length; k++) if (gs[k].key === cat && gs[k].items[i]) return gs[k].key + "." + i;
        return "";
      },
      memory: function (l) { return loadMemory(l); },
      setMemory: function (l, m) { saveMemory(l, m); },
      clearMemory: function (l) { setStore(memKey(l), ""); },
      count: function (l, lv) { return levelCount(l, lv); },
      setCount: function (l, lv, n) { setStore(countKey(l, lv), String(n)); renderProgressUI(); },
      validTarget: function () { return validSecTarget(); },
      record: function (o) { return recordSession(o || {}); },
      examAvailable: function (l) { return levelCount(l) >= EXAM_NEED; },
      clinicAvailable: function (l) { return levelCount(l) >= CLINIC_NEED; },
      examResult: function (l, lv, pass, d) { return applyExamResult(l, lv, pass, d || {}); },
      boost: function (l) { return boostInfo(l); },
      clinic: function (l) { return clinicInfo(l); },
      reports: function (l) { return loadReports(l); },
      sessions: function (l) { return loadSessions(l); },
      prompt: function () { return { chat: buildSystemPrompt(), live: liveSystemPrompt(), kor: korVisible(), topic: topicPrompt() }; },
      chatHTML: function () { renderChat(); return document.getElementById("chatList").innerHTML; },
      pushCoach: function (m) { chats[currentLang].push({ sender: "coach", target: m.target || "", reading: m.reading || "", kor: m.kor || "", ko: m.ko || "" }); return chats[currentLang].length - 1; },
      pushUser: function (t) { chats[currentLang].push({ sender: "user", target: t }); },
      endSession: function (ended) { return endSession(!!ended); },
      mode: function () { return userMode(); },
      setMode: function (m) { window.__setMode(m); return userMode(); },
      situations: function (m) { return todaySituations(m).map(function (x) { return { id: x.id, n: x.s.n }; }); },
      levelTest: function () { return levelTest ? JSON.parse(JSON.stringify(levelTest)) : null; },
      startLevelTestState: function () { levelTest = { active: true, lang: currentLang, mode: userMode(), answers: [], started: Date.now() }; return true; },
      noteAnswer: function (t) { return noteExamAnswer(t); },
      latestLevelTest: function (l, m) { return latestLevelTest(l, m); },
      prof: function (l, m) { return getStore(profKey(l, m), ""); },
      progress: function () { updateCallProgress(); return { text: ($("cpText") || {}).textContent, width: ($("cpFill") || { style: {} }).style.width }; },
      // 테스트 전용: AI 응답을 흉내 냅니다 (fn 이 null 이면 해제). 앱 화면에서는 쓰지 않습니다.
      aiMock: function (fn) { aiMock = typeof fn === "function" ? fn : null; return !!aiMock; },
      ltPending: function () { return !!ltPending; },
      retryGrade: function () { window.__retryLevelTestGrade(); },
      timerText: function () { return $("callTimer").textContent; },
      setCallSeconds: function (n) { callSeconds = n; },
      reviewCards: function () { return loadReviewCards(); },
      stickers: function () { return loadStickers(); },
      rate: function () { return curRate(); },
      simulateSession: function (sec, turns, topic) {
        startSession();
        callSeconds = sec;
        sessionTurns = turns || 0;
        if (topic) sessionTopic = topic;
        return endSession(true);
      }
    };


    function curRate() { return modeRate(slowMode ? Math.max(0.5, baseRate * 0.78) : baseRate); }
    function isCJK() { return currentLang === "zh" || currentLang === "ja"; }

    /* ---------------- 테마 ---------------- */
    var PRESETS = ["#0284C7", "#38BDF8", "#2F6BFF", "#0F172A", "#E83E8C", "#38BDF8"];
    // 예전 기본값(오렌지)이 저장돼 있으면 새 기본값(민트)으로 옮깁니다. 직접 고른 색은 그대로 둡니다.
    // v13: 강조색은 스카이블루로 고정합니다 (예전에 고른 테마 색은 쓰지 않습니다)
    var themeColor = "#075985";
    var darkMode = getStore("s365_mode", "light") === "dark";

    function hexToRgb(h) {
      h = String(h).replace("#", "");
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      if (isNaN(n)) n = 0x12B886;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function rgbToHex(r) {
      return "#" + r.map(function (v) { v = Math.round(Math.max(0, Math.min(255, v))); return (v < 16 ? "0" : "") + v.toString(16); }).join("");
    }
    function mix(a, b, t) {
      var x = hexToRgb(a), y = hexToRgb(b);
      return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
    }
    function applyTheme() {
      var root = document.documentElement;
      var surface = darkMode ? "#0F172A" : "#FFFFFF";
      root.setAttribute("data-mode", darkMode ? "dark" : "light");
      root.style.setProperty("--accent", themeColor);
      root.style.setProperty("--accent-dark", darkMode ? "#7DD3FC" : "#075985");
      root.style.setProperty("--accent-soft", mix(themeColor, surface, darkMode ? 0.8 : 0.9));
      root.style.setProperty("--accent-border", mix(themeColor, surface, darkMode ? 0.55 : 0.68));
      root.style.setProperty("--accent-light", "#38BDF8");
      root.style.setProperty("--accent-rgb", hexToRgb(themeColor).join(", "));
      $("metaTheme").setAttribute("content", darkMode ? "#0F172A" : "#FFFFFF");
      renderSwatches();
    }
    function renderSwatches() {
      var box = $("swatches");
      if (!box) return;
      var html = "";
      var isPreset = false;
      for (var i = 0; i < PRESETS.length; i++) {
        var on = PRESETS[i].toLowerCase() === themeColor.toLowerCase();
        if (on) isPreset = true;
        html += '<div class="swatch' + (on ? " active" : "") + '" style="background:' + PRESETS[i] + '" onclick="window.__setTheme(\'' + PRESETS[i] + '\')" title="' + PRESETS[i] + '"></div>';
      }
      html += '<label class="swatch custom' + (!isPreset ? " active" : "") + '" title="직접 고르기"><input type="color" value="' + themeColor + '" oninput="window.__setTheme(this.value)"></label>';
      box.innerHTML = html;
    }
    window.__setTheme = function () { applyTheme(); };   // v13: 테마 색 고정
    window.__setDark = function (on) { darkMode = !!on; setStore("s365_mode", darkMode ? "dark" : "light"); applyTheme(); duoCall("renderTop"); };

    /* ---------------- UI 상태 ---------------- */
    var speakingIdx = -1;
    function setPhase(p) {
      if (p !== phase) logSR("상태→" + p);
      phase = p;
      if (!isCalling && p !== "think") p = phase = "idle";
      var big = $("bigBtn"), ic = $("bigIc"), lbl = $("bigLabel"), st = $("statusLine"), av = $("callerAvatar");
      big.className = "big-btn";
      av.classList.remove("ringing", "listening");
      if (p === "idle") {
        ic.innerHTML = ico("mic", 26); lbl.textContent = "눌러서 말하기";
        st.textContent = "코치가 먼저 말을 걸어요";
      } else if (p === "coach") {
        big.classList.add("coach"); ic.innerHTML = ico("mic", 26); lbl.textContent = "끊고 말하기";
        av.classList.add("ringing");
        st.textContent = lastLatency ? "코치가 말하는 중 · " + lastLatency : "코치가 말하는 중 · 말풍선을 누르면 다시 들어요";
        lastLatency = "";
      } else if (p === "listen") {
        big.classList.add("listen"); lbl.textContent = (autoSend || aiRecMode) ? "듣는 중…" : "다 말했으면 탭";
        av.classList.add("listening");
        st.textContent = autoSend ? "편하게 말하세요 · 멈추면 자동 전송돼요" : "편하게 말하세요 · 끝나면 가운데 버튼을 누르세요";
      } else if (p === "kbd") {
        ic.innerHTML = ico("keyboard", 26); lbl.textContent = "키보드로 말하기";
        st.textContent = "키보드 받아쓰기로 말한 뒤 전송을 누르세요";
      } else if (p === "confirm") {
        ic.innerHTML = ico("check", 26); lbl.textContent = "보내기";
        st.textContent = "인식된 말을 확인하세요 · 틀렸으면 고치기를 누르세요";
      } else if (p === "ready") {
        ic.innerHTML = ico("mic", 26); lbl.textContent = "눌러서 말하기";
        st.textContent = "가운데 버튼을 누르고 말하세요";
      } else if (p === "think") {
        big.classList.add("think"); lbl.textContent = "생각 중…";
        st.textContent = "코치가 답을 고르고 있어요";
      } else if (p === "type") {
        big.classList.add("type"); ic.innerHTML = ico("mic", 26); lbl.textContent = "다시 시도";
        st.textContent = "음성인식을 쓸 수 없어요 · 입력창에 답해 주세요";
        showType(true);
      }
      if (p !== "coach") clearSpeaking();
      syncCallButtons();
      if (p !== "listen" && p !== "confirm") showLive("");
      if (p === "confirm") showConfirmChips(); else hideConfirmChips();
      renderTyping();
    }

    function syncCallButtons() {
      setCallingClass();
      var t = $("callTimer");
      t.classList.toggle("live", isCalling);
      renderDock();
    }
    // 통화 화면 버튼 배치: 통화 전 = 가운데 버튼 1개 / 통화 중 = 왼쪽·가운데·오른쪽 3개
    //  - 실시간 통화: [음소거] [종료] [입력]   - 기존 방식: [종료] [말하기] [입력]
    function renderDock() {
      var bar = $("callBar"), cta = $("startCta"), L = $("btnLeft"), R = $("btnType"), big = $("bigBtn");
      if (!bar) return;
      var hint = $("btnHint");
      if (hint) hint.style.display = ((LV && LV.isActive()) ? "none" : "");
      var idleNow = !isCalling && phase === "idle";
      if (cta) cta.style.display = idleNow ? "" : "none";
      bar.style.display = idleNow ? "none" : "flex";
      if (!L || !R || !big || !isCalling) return;
      L.classList.remove("danger", "muted");
      big.classList.remove("idle");
      if (LV && LV.isActive()) {
        var muted = LV.session().muted;
        $("btnLeftIc").innerHTML = ico(muted ? "mic-off" : "mic", 20);
        $("btnLeftLbl").textContent = muted ? "음소거 해제" : "음소거";
        if (muted) L.classList.add("muted");
        big.className = "big-btn end";
        $("bigIc").innerHTML = ico("phone-off", 26);
        $("bigLabel").textContent = "통화 종료";
      } else {
        big.classList.remove("end");
        $("btnLeftIc").innerHTML = ico("phone-off", 20);
        $("btnLeftLbl").textContent = "종료";
        L.classList.add("danger");
      }
    }
    window.__dockCenter = function () {
      if (isCalling && LV && LV.isActive()) { window.__hangup(); return; }
      window.__mic();
    };
    // 넓은 '1:1 코칭 시작' 버튼 · AI 가 아직 없으면 Google 로그인(무료 체험)을 먼저 안내합니다.
    function openKeySheet() {
      var el = $("keySheet");
      if (!el) return;
      el.classList.add("show");
      if (!s365IsSignedIn()) s365RenderGoogleButton($("keySheetGoogleBox"));
    }
    function closeKeySheet() { var el = $("keySheet"); if (el) el.classList.remove("show"); }
    window.__openKeySheet = openKeySheet;
    window.__closeKeySheet = function () { closeKeySheet(); if (!isCalling) cancelLevelTest(); };
    window.__startCoaching = function () {
      if (isCalling) { window.__mic(); return; }
      if (!s365AIReady()) { openKeySheet(); return; }
      // 아이폰: 버튼을 누른 이 순간(사용자 제스처 안)에 오디오 장치를 깨워 둡니다
      try { getACtx(); } catch (e) {}
      window.__mic();
    };
    window.__keySheetContinue = function () {
      closeKeySheet();
      // 연습 모드(AI 없음)로는 레벨 테스트를 하지 않습니다
      if (levelTestOn()) { cancelLevelTest(); toast("레벨 테스트는 AI 연결이 필요해 취소했어요 · 연습 모드로 대화를 시작해요", 3600); }
      window.__mic();
    };
    window.__keySheetSetup = function () {
      closeKeySheet();
      window.__tab("settings");
      setTimeout(function () {
        var p = $("aiPanel");
        if (p && p.scrollIntoView) { try { p.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { p.scrollIntoView(); } }
      }, 80);
    };
    window.__dockLeft = function () {
      if (LV && LV.isActive()) {
        if (phase === "coach") { LV.stopPlayback(); LV.setListen(); return; }
        if (LV.session() && LV.session().ready) LV.toggleMute();
        return;
      }
      window.__hangup();
    };

    function showLive(text) {
      var el = $("liveBubble");
      if (text) {
        if (!el) {
          el = document.createElement("div");
          el.id = "liveBubble";
          el.className = "msg user ghost";
          el.innerHTML = '<div class="bubble"></div>';
          el.firstChild.onclick = function () { if (phase === "confirm") window.__editLive(); };
          $("chatList").appendChild(el);
        }
        el.firstChild.textContent = text;
        $("waves").classList.add("loud");
        clearTimeout(showLive._t);
        showLive._t = setTimeout(function () { $("waves").classList.remove("loud"); }, 600);
        scrollChat();
      } else if (el) {
        el.parentNode.removeChild(el);
      }
    }

    function showConfirmChips() {
      var el = $("liveBubble");
      if (!el) return;
      if (!$("confirmChips")) {
        var c = document.createElement("div");
        c.id = "confirmChips";
        c.style.cssText = "display:flex; gap:6px; margin-top:5px;";
        c.innerHTML = '<button type="button" class="chip-btn on" onclick="window.__editLive()">고치기</button>' +
                      '<button type="button" class="chip-btn" onclick="window.__retalk()">다시 말하기</button>' +
                      '<button type="button" class="chip-btn" style="background:var(--accent); color:#fff; border-color:var(--accent);" onclick="window.__mic()">보내기</button>';
        el.appendChild(c);
      }
      scrollChat();
    }
    function hideConfirmChips() { var c = $("confirmChips"); if (c) c.parentNode.removeChild(c); }

    function renderTyping() {
      var el = $("typingBubble");
      if (phase === "think") {
        if (!el) {
          el = document.createElement("div");
          el.id = "typingBubble";
          el.className = "msg coach";
          el.innerHTML = '<div class="msg-row"><div class="mini-av">' + esc(LANGS[currentLang].avatar) + '</div><div class="bubble" style="cursor:default"><span class="typing"><i></i><i></i><i></i></span></div></div>';
          $("chatList").appendChild(el);
          scrollChat();
        }
      } else if (el) {
        el.parentNode.removeChild(el);
      }
    }

    function scrollChat() {
      var c = $("chatList");
      requestAnimationFrame(function () { c.scrollTop = c.scrollHeight; });
    }

    function updateCoachCard(m) { /* 최신 코치 말은 대화창 말풍선에 표시됨 */ }

    var chatRenderLen = -1;   // v13.10 · 직전 renderChat이 그린 메시지 개수 (부분 갱신 가능 여부 판단)
    function renderChat() {
      var list = chats[currentLang], html = "";
      var av = esc(LANGS[currentLang].avatar);
      var showKor = korVisible(currentLang);   // 고급·원어민은 한글 발음 숨김
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.sender === "user") {
          html += '<div class="msg user"><div class="bubble">' + esc(m.target) + '</div>' +
            (m.audioUrl ? '<button type="button" class="chip-btn" style="margin-top:4px;" onclick="window.__playMine(' + i + ')">▶ 내 녹음 듣기</button>' : '') +
            (m.fix ? '<div class="fix-note">더 자연스럽게: <b>' + esc(m.fix) + '</b>' + (m.reason ? '<br>' + esc(m.reason) : '') + '</div>' : '') + '</div>';
        } else if (m.sender === "sys" && m.kidsHint) {
          html += kidsHintHTML(m, i);
        } else if (m.sender === "sys") {
          html += '<div class="sys-chip' + (m.workHint ? ' work-hint' : '') + '">' + esc(m.target) +
            (m.retry ? '<br><button type="button" class="top-btn" style="margin-top:6px; color:var(--accent);" onclick="window.__retryAI()">다시 시도</button>' : '') + '</div>';
        } else {
          var sub = "";
          if (m.reading && m.reading !== m.target) sub += '<div class="b-reading">' + esc(m.reading) + '</div>';
          if (m.kor && showKor && !sameKorText(m.kor, m.ko)) sub += '<div class="b-kor">' + esc(m.kor) + '</div>';
          if (m.ko) sub += '<div class="b-ko">' + esc(m.ko) + '</div>';
          html += '<div class="msg coach' + (i === speakingIdx ? ' speaking' : '') + '"><div class="msg-row"><div class="mini-av">' + av + '</div>' +
            '<div class="bubble" onclick="window.__replayAt(' + i + ')"><div class="b-target">' + (m.target ? esc(m.target) : '<span class="typing"><i></i><i></i><i></i></span>') + '</div>' +
            (sub ? '<div class="b-sub">' + sub + '</div>' : '') + '</div></div>' +
            renderTipBox(m) +
            '</div>';
        }
      }
      var el = $("chatList");
      el.innerHTML = html;
      chatRenderLen = list.length;
      el.classList.toggle("hide-sub", !showSub);
      renderTyping();
      scrollChat();
    }

    function renderTipBox(m) {
      if (!m.suggest && !m.tip && !m.tipLoading) return "";
      var box = '<div class="fix-note sugg" style="margin-left:35px; background:var(--accent-soft); border-color:var(--accent-border); color:var(--text); line-height:1.55;">';
      if (m.tipLoading && !m.tip && !m.suggest) return box + '답변 팁 만드는 중 <span class="typing"><i></i><i></i><i></i></span></div>';
      box += '<div style="font-weight:800; color:var(--accent-dark);">이렇게 답해 보세요</div>';
      if (m.tip) box += '<div style="margin-top:2px;">' + esc(m.tip) + '</div>';
      if (m.keys && m.keys.length) {
        box += '<div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:6px;">' + m.keys.map(function (k) {
          return '<span style="background:var(--surface); border:1px solid var(--accent-border); border-radius:10px; padding:3px 8px; font-size:12px;"><b>' + esc(k.w) + '</b>' +
            (k.kor && korVisible() && !sameKorText(k.kor, k.ko) ? ' <span style="color:var(--green);">' + esc(k.kor) + '</span>' : '') + (k.ko ? ' <span style="color:var(--sub);">' + esc(k.ko) + '</span>' : '') + '</span>';
        }).join("") + '</div>';
      }
      if (m.suggest) {
        box += '<div style="margin-top:7px; padding-top:6px; border-top:1px dashed var(--accent-border);">예시 <b>' + esc(m.suggest.text) + '</b>' +
          (m.suggest.kor && korVisible() && !sameKorText(m.suggest.kor, m.suggest.ko) ? '<br><span style="color:var(--green); font-weight:600;">' + esc(m.suggest.kor) + '</span>' : '') +
          (m.suggest.ko ? '<br><span style="color:var(--sub);">' + esc(m.suggest.ko) + '</span>' : '') + '</div>';
      }
      return box + '</div>';
    }

    function getLastCoachMsg() {
      var list = chats[currentLang];
      for (var i = list.length - 1; i >= 0; i--) if (list[i].sender === "coach") return list[i];
      var q = LANGS[currentLang].questions[0];
      return { target: q.t, reading: q.r, kor: q.p, ko: q.k };
    }
    function lastCoachIndex() {
      var list = chats[currentLang];
      for (var i = list.length - 1; i >= 0; i--) if (list[i].sender === "coach") return i;
      return -1;
    }

    /* ---------------- 교정 노트 ---------------- */
    function getCorr() { try { return JSON.parse(getStore("steady_corr_" + currentLang, "[]")) || []; } catch (e) { return []; } }
    function saveCorr(orig, fix, reason) {
      if (!fix || !orig) return;
      if (String(orig).trim() === String(fix).trim()) return;
      var arr = getCorr();
      arr.unshift({ original: orig, fixed: fix, reason: reason || "" });
      setStore("steady_corr_" + currentLang, JSON.stringify(arr.slice(0, 50)));
      // 방금 내가 한 말 말풍선 아래에 교정 표시
      var l = chats[currentLang];
      for (var i = l.length - 1; i >= 0; i--) if (l[i].sender === "user") { l[i].fix = fix; l[i].reason = reason || ""; break; }
      refreshCorrBanner(true);
    }
    function refreshCorrBanner() {
      var n = getCorr().length, b = $("reviewBadge");
      b.textContent = n > 99 ? "99+" : String(n);
      b.classList.toggle("show", n > 0);
      var b2 = $("reviewBadgeSide");
      if (b2) { b2.textContent = n > 99 ? "99+" : String(n); b2.classList.toggle("show", n > 0); }
    }
    window.__clearCorr = function () {
      if (!getCorr().length) return;
      setStore("steady_corr_" + currentLang, "[]");
      refreshCorrBanner();
      renderReview();
      toast("교정 노트를 비웠어요.", 1800);
    };

    /* ---------------- 오프라인 질문 (반복 방지) ---------------- */
    function shuffle(a) {
      for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function resetQuestionOrder(lang) {
      var n = LANGS[lang].questions.length, arr = [];
      for (var i = 1; i < n; i++) arr.push(i);   // 0번은 인사말이라 제외
      qOrder[lang] = shuffle(arr);
    }
    function nextQuestion() {
      if (!qOrder[currentLang].length) {
        resetQuestionOrder(currentLang);
        var last = getLastCoachMsg().target;
        if (qOrder[currentLang].length > 1 && last.indexOf(LANGS[currentLang].questions[qOrder[currentLang][0]].t) !== -1) {
          qOrder[currentLang].push(qOrder[currentLang].shift());
        }
      }
      return LANGS[currentLang].questions[qOrder[currentLang].shift()];
    }
    function offlineReply() {
      if (isKids()) return kidsOfflineReply();
      var info = LANGS[currentLang];
      var r = info.reactions[Math.floor(Math.random() * info.reactions.length)];
      var q = nextQuestion();
      var sep = isCJK() ? "" : " ";
      return { target: r.t + sep + q.t, reading: (r.r ? r.r + " " : "") + q.r, kor: r.p + " " + q.p, ko: r.k + " " + q.k };
    }

    /* ---------------- TTS (문장 단위 분할 → 끊김/조기 종료 방지) ---------------- */
    var voiceCache = [];
    function loadVoices() { try { voiceCache = window.speechSynthesis.getVoices() || []; } catch (e) {} }
    if ("speechSynthesis" in window) {
      loadVoices();
      try { window.speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {}
    }
    function pickVoice(langKey) {
      var lk = LANGS[langKey] ? langKey : currentLang;
      if (!voiceCache.length) loadVoices();
      var code = LANGS[lk].code.toLowerCase();
      var best = null, prefix = null;
      var good = /google|natural|premium|enhanced|siri|neural/i;
      for (var i = 0; i < voiceCache.length; i++) {
        var v = voiceCache[i], l = String(v.lang || "").toLowerCase().replace("_", "-");
        if (l === code) {
          if (!best || (good.test(v.name) && !good.test(best.name))) best = v;
        } else if (!prefix && l.indexOf(lk) === 0 && !/hk|tw|yue/.test(l)) {
          prefix = v;
        }
      }
      return best || prefix || null;
    }
    function splitSentences(text) {
      var parts = String(text).match(/[^。！？!?.\n]+[。！？!?.]*/g) || [text];
      var out = [];
      for (var i = 0; i < parts.length; i++) { var p = parts[i].trim(); if (p) out.push(p); }
      return out.length ? out : [text];
    }

    var speakToken = 0, ttsWarned = false;
    function cancelSpeech() {
      speakToken++;
      if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    }
    function ttsFailed() {
      logSR("코치 음성 재생 실패");
      if (ttsWarned) return;
      ttsWarned = true;
      toast("코치 음성이 재생되지 않아요.\n· 휴대폰 무음/진동 모드 해제, 미디어 볼륨 올리기\n· 설정에서 " + LANGS[currentLang].label + " 음성(TTS) 데이터 설치 확인\n그동안은 화면 자막을 보고 대답해 주세요.", 8000);
    }
    function speakCoach(text, done) {
      stopListening();
      var synth = window.speechSynthesis;
      if (!synth || !text) { ttsFailed(); if (done) done(); return; }
      var busy = false;
      try { busy = synth.speaking || synth.pending; } catch (e) {}
      speakToken++;
      var token = speakToken;
      if (busy) { try { synth.cancel(); } catch (e) {} }
      setPhase("coach");

      var chunks = splitSentences(text), idx = 0, finished = false, useVoice = true, retried = false;

      function finishAll() {
        if (finished || token !== speakToken) return;
        finished = true;
        logSR("코치 음성 끝");
        if (done) done();
      }
      function next() {
        if (token !== speakToken || finished) return;
        if (idx >= chunks.length) { finishAll(); return; }
        var chunk = chunks[idx++];
        var u = new SpeechSynthesisUtterance(chunk);
        u.lang = LANGS[currentLang].code;
        u.rate = curRate();
        u.volume = 1;
        if (useVoice) { var v = pickVoice(); if (v) u.voice = v; }

        var gotStart = false, ended = false;
        var perChar = isCJK() ? 420 : 120;
        var cap, poll, startCheck;
        function clearAll() { clearTimeout(cap); clearInterval(poll); clearTimeout(startCheck); }
        function endChunk() {
          if (ended) return;
          ended = true; clearAll();
          setTimeout(next, 60);
        }
        u.onstart = function () { gotStart = true; };
        u.onend = endChunk;
        u.onerror = function (e) {
          if (token !== speakToken) return;
          if (!gotStart && e && (e.error === "not-allowed" || e.error === "synthesis-failed" || e.error === "voice-unavailable" || e.error === "language-unavailable")) {
            ended = true; clearAll();
            if (!retried) { retried = true; useVoice = false; idx--; setTimeout(next, 150); }
            else { ttsFailed(); finishAll(); }
            return;
          }
          endChunk();
        };
        cap = setTimeout(endChunk, 6000 + (chunk.length * perChar) / curRate());
        poll = setInterval(function () {
          try { if (gotStart && !synth.speaking && !synth.pending) endChunk(); } catch (e) {}
        }, 400);
        // 3초 안에 재생이 시작 안 되면: 기본 음성으로 한 번 재시도 → 그래도 안 되면 자막만 보여주고 진행
        startCheck = setTimeout(function () {
          var speakingNow = false;
          try { speakingNow = synth.speaking && !synth.pending; } catch (e) {}
          if (gotStart || speakingNow || ended) { gotStart = true; return; }
          ended = true; clearAll();
          try { synth.cancel(); } catch (e) {}
          if (!retried) { retried = true; useVoice = false; idx--; setTimeout(next, 200); }
          else { ttsFailed(); finishAll(); }
        }, 3000);

        function go() {
          if (token !== speakToken) return;
          try { synth.resume(); } catch (e) {}
          try { synth.speak(u); } catch (e) { endChunk(); }
        }
        // 직전에 cancel 했으면 크롬 버그 때문에 잠깐 쉬고 재생, 아니면 즉시 재생(아이폰은 터치 직후 재생해야 소리가 남)
        if (busy && idx === 1) setTimeout(go, 150); else go();
      }
      // 스피커 사용 시: 마이크가 완전히 꺼지고 휴대폰 소리가 '미디어(스피커)' 모드로 돌아온 뒤 재생
      logSR("코치 음성 시작");
      whenMicReleased(token, function () {
        // (재생 전용 모드로 바꾸면 아이폰에서 다음 마이크 사용이 막혀서 바꾸지 않음)
        next();
      });
    }

    var lastRecEnd = 0;
    function setAudioSession(type) {
      // 아이폰 사파리 17+ : 소리를 수화기 대신 스피커로 내보내도록 지정
      try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {}
    }
    function whenMicReleased(token, cb) {
      var t0 = Date.now();
      (function wait() {
        if (token !== speakToken) return;
        if (recActive && Date.now() - t0 < 1500) { setTimeout(wait, 50); return; }
        var since = Date.now() - lastRecEnd;
        if (lastRecEnd && since < 500) { setTimeout(cb, 500 - since); return; }
        cb();
      })();
    }

    // 스피커로 나온 코치 목소리를 마이크가 다시 받아 적은 경우 걸러내기
    function normTxt(t) { return String(t || "").toLowerCase().replace(/[\s.,!?。，！？、…~'"“”‘’:;()\-]/g, ""); }
    function isEcho(text) {
      var t = normTxt(text), c = normTxt(getLastCoachMsg().target);
      if (t.length < 4 || !c) return false;
      if (c.indexOf(t) !== -1) return true;
      if (currentLang === "en") {
        var w = String(text).toLowerCase().match(/[a-z']+/g) || [], cw = String(getLastCoachMsg().target).toLowerCase().match(/[a-z']+/g) || [];
        if (w.length < 3) return false;
        var hit = w.filter(function (x) { return cw.indexOf(x) !== -1; }).length;
        return hit / w.length >= 0.85;
      }
      var hitc = 0;
      for (var i = 0; i < t.length; i++) if (c.indexOf(t[i]) !== -1) hitc++;
      return hitc / t.length >= 0.9 && t.length >= 6;
    }

    /* ---------------- 음성인식 (중복 단어 버그 수정) ---------------- */
    var rec = null, recActive = false, wantListen = false, pendingSend = false;
    var committed = "", sesFinal = "", sesInterim = "";
    var curTurn = 0, recTurn = 0, autoTimer = null, netErrors = 0, recBlocked = false, srWarned = false;

    function getSR() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }

    // 안드로이드 크롬은 결과가 '누적 문자열'로 오는 경우가 있어 단순히 이어 붙이면 단어가 반복됨 → 겹치는 부분 제거
    function joinText(a, b) {
      a = String(a || "").trim(); b = String(b || "").trim();
      if (!a) return b;
      if (!b) return a;
      var la = a.toLowerCase(), lb = b.toLowerCase();
      if (lb.indexOf(la) === 0) return b;
      if (la.indexOf(lb) === 0 || la.slice(-lb.length) === lb) return a;
      // 끝-시작 겹침 제거
      var max = Math.min(la.length, lb.length);
      for (var k = max; k >= 2; k--) {
        if (la.slice(-k) === lb.slice(0, k)) { return a + b.slice(k); }
      }
      return a + (isCJK() ? "" : " ") + b;
    }

    // 음성인식 진단 기록 (설정 화면에 표시)
    var srLog = [];
    function logSR(msg) {
      var d = new Date();
      srLog.push(pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()) + " " + msg);
      if (srLog.length > 60) srLog.shift();
    }

    // 매 턴마다 '새' 음성인식 객체를 만듦: 한 객체를 계속 재사용하면
    // 아이폰 사파리·일부 안드로이드에서 첫 대화 이후 인식이 멈추는 버그가 있음
    var recSeq = 0, startWatch = null, retryCount = 0;
    function createRec() {
      var SR = getSR();
      if (!SR) return null;
      if (rec) {
        var old = rec;
        rec = null;
        old.onstart = old.onresult = old.onerror = old.onend = null;
        try { old.abort(); } catch (e) {}
        recActive = false;
      }
      var r = new SR();
      var my = ++recSeq;
      // 안드로이드: continuous=true 가 중복 인식의 주범 → 짧은 세션 자동 재시작
      // 아이폰: 재시작이 잘 안 되므로 한 세션으로 계속 듣기
      // 아이폰: continuous=false 면 첫 마디(예: '喂')만 받아쓰고 나머지는 버려짐 → 버튼을 누를 때까지 계속 듣기
      // 안드로이드: continuous=true 가 중복 인식을 만들어서 짧은 세션을 자동 재시작
      r.continuous = false;
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.lang = LANGS[currentLang].code;
      function mine() { return rec === r && recSeq === my; }

      function alive(tag) {
        if (!mine()) return;
        clearTimeout(startWatch);
        recActive = true;
        if (isIOS) armHang(r);
        retryCount = 0;
        if (tag) logSR(tag);
        if (phase === "listen") $("statusLine").textContent = autoSend ? "듣고 있어요 · 멈추면 자동 전송돼요" : "듣고 있어요 · 다 말했으면 가운데 버튼";
      }
      r.onstart = function () { alive("시작"); };
      r.onaudiostart = function () { alive(""); };
      r.onspeechstart = function () { alive(""); };

      r.onresult = function (e) {
        if (!mine()) return;
        alive("");
        clearTimeout(hangWatch); hangCount = 0;
        var fin = "", inter = "";
        for (var i = 0; i < e.results.length; i++) {
          var t = e.results[i][0].transcript;
          if (e.results[i].isFinal) fin = joinText(fin, t); else inter = joinText(inter, t);
        }
        sesFinal = fin; sesInterim = inter;
        netErrors = 0;
        if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
        if (recTurn === curTurn) showLive(joinText(committed, joinText(sesFinal, sesInterim)));
      };

      r.onerror = function (e) {
        if (!mine()) return;
        var err = e && e.error;
        logSR("오류: " + err);
        if (err === "not-allowed" || err === "service-not-allowed") {
          // 첫 턴이 아니면 일시적인 거부일 수 있어 한 번 더 시도
          if (retryCount < 1 && curTurn > 1) { retryCount++; return; }
          wantListen = false; recBlocked = true;
          toast("마이크 권한이 막혀 있어요. 주소창의 사이트 설정에서 마이크를 '허용'한 뒤 새로고침해 주세요.", 6000);
          setPhase("type");
        } else if (err === "audio-capture") {
          // 코치 음성 재생 직후 마이크가 잠깐 바쁜 경우가 많음 → 잠시 후 재시도
          if (retryCount < 3) { retryCount++; return; }
          wantListen = false;
          toast("마이크를 쓸 수 없어요. 다른 앱이 마이크를 쓰고 있는지 확인해 주세요.", 5000);
          setPhase("type");
        } else if (err === "network") {
          netErrors++;
          if (netErrors >= 3) {
            wantListen = false;
            toast("음성인식 서버에 연결할 수 없어요(인터넷 확인). 입력창을 이용해 주세요.", 5000);
            setPhase("type");
          }
        } else if (err === "language-not-supported") {
          wantListen = false;
          toast("이 브라우저는 " + LANGS[currentLang].label + " 음성인식을 지원하지 않아요.", 5000);
          setPhase("type");
        }
        // no-speech / aborted 는 onend 에서 자동 재시작
      };

      r.onend = function () {
        if (!mine()) return;
        clearTimeout(startWatch);
        clearTimeout(hangWatch);
        recActive = false;
        lastRecEnd = Date.now();
        var piece = (sesFinal || sesInterim).trim();
        sesFinal = ""; sesInterim = "";
        if (recTurn === curTurn && piece) committed = joinText(committed, piece);
        logSR("종료" + (piece ? " (" + piece.slice(0, 12) + ")" : ""));

        if (pendingSend) { pendingSend = false; afterStop(); return; }

        if (wantListen && isCalling && phase === "listen" && isIOS) {
          if (committed) {
            wantListen = false;
            if (autoSend) { flushSend(); return; }
            showLive(committed);
            setPhase("confirm");
            return;
          }
          // 아무 말도 안 들렸으면 한 번만 다시 시도, 안 되면 버튼으로
          if (retryCount < 1) { retryCount++; setTimeout(function () { if (wantListen && !recActive && phase === "listen") { createRec(); safeStart(); } }, 200); }
          else { wantListen = false; setPhase("ready"); $("statusLine").textContent = "잘 안 들렸어요 · 버튼을 누르고 다시 말해 주세요"; }
          return;
        }
        if (wantListen && isCalling && phase === "listen") {
          if (autoSend && piece) {
            if (autoTimer) clearTimeout(autoTimer);
            autoTimer = setTimeout(function () {
              autoTimer = null;
              if (wantListen && phase === "listen" && committed) finishSpeaking();
            }, 1400);
          }
          // 같은 객체 재시작이 막히는 기기가 있어 새 객체로 다시 시작
          var delay = retryCount ? 300 * retryCount : 150;
          setTimeout(function () { if (wantListen && !recActive && phase === "listen") { createRec(); safeStart(); } }, delay);
        }
      };
      rec = r;
      return r;
    }
    function ensureRec() { return rec || createRec(); }

    function safeStart() {
      if (!rec || recActive || !wantListen || !isCalling) return;
      recTurn = curTurn;
      var r = rec;
      try {
        r.lang = LANGS[currentLang].code;
        setAudioSession("play-and-record");
        recActive = true;
        r.start();
        $("statusLine").textContent = "마이크 준비 중…";
        // 5초 안에 아무 신호가 없으면 새 객체로 조용히 다시 시도 (포기하지 않음)
        clearTimeout(startWatch);
        startWatch = setTimeout(function () {
          if (rec !== r || !wantListen || phase !== "listen") return;
          logSR("시작 지연 → 재시도");
          retryCount++;
          if (isIOS) { wantListen = false; try { r.abort(); } catch (e) {} setPhase("ready"); $("statusLine").textContent = "마이크가 안 켜졌어요 · 버튼을 다시 눌러 주세요"; return; }
          if (retryCount === 3) toast("마이크가 잘 켜지지 않아요. 계속 안 되면 입력 버튼으로 대답해 주세요.", 4000);
          createRec(); safeStart();
        }, 5000);
      } catch (e) {
        logSR("start 예외: " + (e && e.name));
        recActive = false;
        setTimeout(function () { if (wantListen && !recActive) { createRec(); safeStart(); } }, 400);
      }
    }

    /* ---------------- AI 음성인식 (녹음 → Gemini가 알아듣기) ----------------
       아이폰은 코치 음성이 재생된 뒤 브라우저 음성인식이 멈추는 버그가 있어,
       마이크로 직접 녹음해서 Gemini에게 '받아쓰기 + 답변'을 한 번에 요청함 */
    var actx = null, recStream = null, recNode = null, recSrc = null, recBufs = [], recLen = 0;
    var recording = false, aiRecMode = false, recStartT = 0, recSpeechMs = 0, recSilenceStart = 0;
    function sttMode() { return getStore("s365_stt3", isIOS ? "ai" : "browser"); }
    function useAISTT() {
      if (getProvider() !== "gemini" || !providerKey()) return false;
      return sttMode() === "ai" || !getSR();
    }
    function getACtx() {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { actx = new AC(); } catch (e) { return null; }
      }
      try { if (actx.state !== "running") actx.resume(); } catch (e) {}
      return actx;
    }
    // 녹음은 MediaRecorder(휴대폰이 직접 인코딩 → 소리 왜곡 없음)로 하고,
    // 오디오 장치는 음량 표시·말 끝 감지에만 사용
    var mr = null, mrChunks = [], mrMime = "", anaNode = null, levelTimer = null, levelAlive = false;
    function startRecording() {
      var ctx = getACtx();   // 버튼을 누른 순간에 깨워야 아이폰에서 음량 표시가 동작
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast("이 브라우저에서는 마이크 녹음을 쓸 수 없어요. 입력창을 이용해 주세요.", 4000);
        setPhase("type");
        return;
      }
      curTurn++;
      var turn = curTurn;
      wantListen = true; aiRecMode = true;
      setPhase("listen");
      $("statusLine").textContent = "마이크 준비 중…";
      setAudioSession("play-and-record");
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
      .then(function (stream) {
        if (turn !== curTurn || !wantListen) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        recStream = stream; recBufs = []; recLen = 0; recSpeechMs = 0; recSilenceStart = 0; levelAlive = false;
        recording = true; recStartT = Date.now();
        if (window.MediaRecorder) {
          var opts = {};
          try {
            if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported("audio/mp4")) opts.mimeType = "audio/mp4";
            else if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported("audio/webm")) opts.mimeType = "audio/webm";
          } catch (e) {}
          mrChunks = [];
          try { mr = new MediaRecorder(stream, opts); } catch (e) { mr = new MediaRecorder(stream); }
          mrMime = mr.mimeType || opts.mimeType || "audio/mp4";
          mr.ondataavailable = function (e) { if (e.data && e.data.size) mrChunks.push(e.data); };
          mr.start(250);
          // 음량 측정 (실패해도 녹음에는 영향 없음)
          if (ctx) {
            try {
              ctx.resume();
              recSrc = ctx.createMediaStreamSource(stream);
              anaNode = ctx.createAnalyser();
              anaNode.fftSize = 1024;
              recSrc.connect(anaNode);
              var fb = new Float32Array(anaNode.fftSize), bb = new Uint8Array(anaNode.fftSize);
              levelTimer = setInterval(function () {
                if (!recording || !anaNode) return;
                var sum = 0, n = anaNode.fftSize;
                if (anaNode.getFloatTimeDomainData) { anaNode.getFloatTimeDomainData(fb); for (var i = 0; i < n; i++) sum += fb[i] * fb[i]; }
                else { anaNode.getByteTimeDomainData(bb); for (var j = 0; j < n; j++) { var v = (bb[j] - 128) / 128; sum += v * v; } }
                var rms = Math.sqrt(sum / n);
                if (rms > 0.0005) levelAlive = true;
                else if (!levelAlive && Date.now() - recStartT > 2000 && phase === "listen") $("statusLine").textContent = "말씀하세요 · 다 말했으면 가운데 버튼";
                onLevel(rms, 100);
              }, 100);
            } catch (e) {}
          }
        } else {
          // MediaRecorder 미지원 브라우저: 직접 샘플 수집
          try { ctx.resume(); } catch (e) {}
          recSrc = ctx.createMediaStreamSource(stream);
          recNode = (ctx.createScriptProcessor || ctx.createJavaScriptNode).call(ctx, 4096, 1, 1);
          recNode.onaudioprocess = function (e) {
            if (!recording) return;
            var d = e.inputBuffer.getChannelData(0);
            recBufs.push(new Float32Array(d));
            recLen += d.length;
            var sum = 0;
            for (var i = 0; i < d.length; i += 4) sum += d[i] * d[i];
            levelAlive = true;
            onLevel(Math.sqrt(sum / (d.length / 4)), d.length / ctx.sampleRate * 1000);
          };
          recSrc.connect(recNode);
          recNode.connect(ctx.destination);
        }
        logSR("녹음 시작" + (mr ? " (" + mrMime + ")" : ""));
        $("statusLine").textContent = "말씀하세요 · 말을 멈추면 자동으로 보내요";
      })
      .catch(function (err) {
        logSR("마이크 오류: " + (err && err.name));
        wantListen = false; aiRecMode = false;
        if (err && (err.name === "NotAllowedError" || err.name === "SecurityError"))
          toast("마이크 권한이 필요해요. 아이폰 설정 → 크롬 → 마이크를 켠 뒤 다시 시도해 주세요.", 6000);
        else toast("마이크를 켤 수 없어요 (" + (err && err.name) + ")", 4000);
        setPhase("type");
      });
    }
    function onLevel(rms, ms) {
      if (rms > 0.02) {
        recSpeechMs += ms; recSilenceStart = 0;
        var w = $("waves"); w.classList.add("loud");
        clearTimeout(onLevel._t);
        onLevel._t = setTimeout(function () { w.classList.remove("loud"); }, 300);
        if (recSpeechMs > 200) showLive("듣고 있어요…");
      } else if (recSpeechMs > 400) {
        if (!recSilenceStart) recSilenceStart = Date.now();
        // 말을 하다 1.6초 조용하면 자동으로 보냄 (버튼을 안 눌러도 됨)
        if (Date.now() - recSilenceStart > 1600) { finishRecording(); return; }
      }
      if (Date.now() - recStartT > 45000) finishRecording();
    }
    function releaseMic() {
      clearInterval(levelTimer); levelTimer = null;
      try { if (recNode) { recNode.onaudioprocess = null; recNode.disconnect(); } } catch (e) {}
      try { if (recSrc) recSrc.disconnect(); } catch (e) {}
      try { if (anaNode) anaNode.disconnect(); } catch (e) {}
      if (recStream) recStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      recNode = recSrc = recStream = anaNode = null;
      lastRecEnd = Date.now();
    }
    function stopRecordingTracks() {
      recording = false;
      if (mr) { var m = mr; mr = null; m.ondataavailable = null; m.onstop = null; try { if (m.state !== "inactive") m.stop(); } catch (e) {} }
      mrChunks = [];
      releaseMic();
      aiRecMode = false;
    }
    function finishRecording() {
      if (!aiRecMode) return;
      var secs = (Date.now() - recStartT) / 1000, speech = recSpeechMs, alive = levelAlive;
      wantListen = false;
      curTurn++;
      showLive("");
      recording = false;
      aiRecMode = false;
      // 음량을 잴 수 있었는데 말소리가 거의 없으면 다시
      if (secs < 0.6 || (alive && speech < 250)) {
        if (mr) { try { mr.onstop = null; mr.stop(); } catch (e) {} mr = null; }
        mrChunks = []; releaseMic();
        logSR("녹음 종료 (목소리 없음)");
        toast("목소리가 잘 안 들렸어요. 조금 더 크게 말해 주세요.", 2500);
        resumeListen();
        return;
      }
      setPhase("think");
      if (mr) {
        var m = mr; mr = null;
        m.onstop = function () {
          var blob = new Blob(mrChunks, { type: mrMime }); mrChunks = [];
          releaseMic();
          logSR("녹음 종료 " + secs.toFixed(1) + "초 " + Math.round(blob.size / 1024) + "KB");
          blobToWav(blob, function (b64, mime) { handleUserAudio(b64, Math.max(1, Math.round(secs)), mime); });
        };
        try { m.stop(); } catch (e) { m.onstop(); }
        return;
      }
      var bufs = recBufs, len = recLen, sr = actx ? actx.sampleRate : 48000;
      recBufs = []; recLen = 0;
      releaseMic();
      logSR("녹음 종료 " + (len / sr).toFixed(1) + "초");
      handleUserAudio(encodeWav(bufs, len, sr, 16000), Math.max(1, Math.round(len / sr)), "audio/wav");
    }
    // 휴대폰 녹음 파일(mp4/webm) → 16kHz WAV 로 변환 (실패하면 원본 그대로 전송)
    function blobToWav(blob, cb) {
      function raw() {
        var fr = new FileReader();
        fr.onload = function () { cb(String(fr.result).split(",")[1] || "", (mrMime || "audio/mp4").split(";")[0]); };
        fr.readAsDataURL(blob);
      }
      var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) { raw(); return; }
      var fr2 = new FileReader();
      fr2.onload = function () {
        var oc;
        try { oc = new OAC(1, 16000, 16000); } catch (e) { try { oc = new OAC(1, 44100, 44100); } catch (e2) { raw(); return; } }
        var done = false;
        function ok(buf) {
          if (done) return; done = true;
          try {
            var d = buf.getChannelData(0);
            cb(encodeWav([d], d.length, buf.sampleRate, 16000), "audio/wav");
          } catch (e) { raw(); }
        }
        function bad() { if (done) return; done = true; logSR("변환 실패 → 원본 전송"); raw(); }
        try {
          var pr = oc.decodeAudioData(fr2.result, ok, bad);
          if (pr && pr.then) pr.then(ok, bad);
        } catch (e) { bad(); }
      };
      fr2.readAsArrayBuffer(blob);
    }
    function encodeWav(bufs, len, inRate, outRate) {
      var all = new Float32Array(len), off = 0;
      for (var i = 0; i < bufs.length; i++) { all.set(bufs[i], off); off += bufs[i].length; }
      // 작게 녹음된 목소리는 키워서(최대 8배) 알아듣기 쉽게
      var peak = 0;
      for (var pi = 0; pi < len; pi++) { var av = Math.abs(all[pi]); if (av > peak) peak = av; }
      var gain = peak > 0 ? Math.min(8, 0.9 / peak) : 1;
      if (gain > 1.05) for (var gi = 0; gi < len; gi++) all[gi] *= gain;
      var ratio = inRate / outRate, outLen = Math.floor(len / ratio), pcm = new Int16Array(outLen);
      for (var j = 0; j < outLen; j++) {
        var st = Math.floor(j * ratio), en = Math.min(len, Math.floor((j + 1) * ratio)), acc = 0, n = 0;
        for (var k = st; k < en; k++) { acc += all[k]; n++; }
        var v = n ? acc / n : 0;
        v = Math.max(-1, Math.min(1, v));
        pcm[j] = v < 0 ? v * 0x8000 : v * 0x7FFF;
      }
      var buf = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buf);
      function ws(o, str) { for (var q = 0; q < str.length; q++) dv.setUint8(o + q, str.charCodeAt(q)); }
      ws(0, "RIFF"); dv.setUint32(4, 36 + pcm.length * 2, true); ws(8, "WAVE"); ws(12, "fmt ");
      dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, outRate, true); dv.setUint32(28, outRate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
      ws(36, "data"); dv.setUint32(40, pcm.length * 2, true);
      for (var m = 0; m < pcm.length; m++) dv.setInt16(44 + m * 2, pcm[m], true);
      var bytes = new Uint8Array(buf), bin = "", CH = 0x8000;
      for (var c = 0; c < bytes.length; c += CH) bin += String.fromCharCode.apply(null, bytes.subarray(c, c + CH));
      return btoa(bin);
    }
    function handleUserAudio(b64, secs, mime) {
      mime = mime || "audio/wav";
      stopListening();
      cancelSpeech();
      var url = "";
      try {
        var bin = atob(b64), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        url = URL.createObjectURL(new Blob([arr], { type: mime }));
      } catch (e) {}
      chats[currentLang].push({ sender: "user", target: "음성 " + secs + "초 · 알아듣는 중…", audioB64: b64, audioMime: mime, audioUrl: url, pending: true });
      bumpStat("turns", 1);
      renderChat();
      setPhase("think");
      try { requestAI("", false); }
      catch (err) { toast("요청 준비 중 오류: " + (err && err.message)); resumeListen(); }
    }
    function pendingAudioMsg() {
      var l = chats[currentLang];
      for (var i = l.length - 1; i >= 0; i--) if (l[i].sender === "user") return l[i].pending ? l[i] : null;
      return null;
    }

    // ⌨️ 키보드 받아쓰기: 아이폰 자체 받아쓰기(키보드 🎤)를 사용 · 브라우저 음성인식 버그와 무관하고 실시간·수정 가능
    function kbdMode() { return getStore("s365_kbd2", "0") === "1"; }
    function openKeyboard() {
      wantListen = false;
      setPhase("kbd");
      showType(true);
      var inp = $("manualInput");
      try { inp.focus(); inp.click(); } catch (e) {}
    }

    function startListening() {
      if (!isCalling) return;
      if (kbdMode()) { openKeyboard(); return; }
      if (useAISTT()) { startRecording(); return; }
      if (!getSR()) {
        if (!srWarned) {
          srWarned = true;
          toast(inAppBrowser() ? "카카오톡 등 앱 내 브라우저는 음성인식이 안 돼요. 크롬(안드로이드)·사파리(아이폰)로 열어주세요." : "이 브라우저는 음성인식을 지원하지 않아요. 크롬이나 사파리를 사용하거나 입력창을 이용해 주세요.", 6000);
        }
        setPhase("type");
        return;
      }
      curTurn++;
      committed = ""; sesFinal = ""; sesInterim = "";
      netErrors = 0; retryCount = 0;
      recBlocked = false;
      wantListen = true;
      setPhase("listen");
      if (isIOS) {
        // 아이폰: 코치 음성 재생 뒤 마이크가 잠기는 버그 → 음성 엔진 정리 + 무음 재생으로 잠금 풀기
        try { window.speechSynthesis.cancel(); } catch (e) {}
        // (무음 재생 요령은 오히려 마이크를 잠글 수 있어 사용하지 않음)
      }
      createRec();          // 턴마다 새 객체
      safeStart();
    }

    // 아이폰 '멈춤' 감지: 마이크가 켜졌는데 8초 동안 아무 결과도 없으면 멈춘 것으로 보고 버튼으로 되돌림
    var hangWatch = null, hangCount = 0;
    function armHang(r) {
      clearTimeout(hangWatch);
      hangWatch = setTimeout(function () {
        if (rec !== r || phase !== "listen") return;
        if (committed || sesFinal || sesInterim) return;
        logSR("멈춤 감지");
        hangCount++;
        wantListen = false;
        try { r.abort(); } catch (e) {}
        setPhase("ready");
        $("statusLine").textContent = "마이크가 멈췄어요 · 버튼을 눌러 다시 말해 주세요";
        if (hangCount === 2) toast("아이폰에서 음성인식이 자꾸 멈추면 설정 → AI 음성인식을 켜 보세요 (실시간 글자 대신 말이 끝난 뒤 표시돼요)", 6000);
      }, 8000);
    }
    var silentEl = null;
    function silentUnlock() {
      try {
        if (!silentEl) {
          var z = [new Float32Array(4800)];
          silentEl = new Audio("data:audio/wav;base64," + encodeWav(z, 4800, 16000, 16000));
          silentEl.setAttribute("playsinline", "");
        }
        silentEl.currentTime = 0;
        var pr = silentEl.play();
        if (pr && pr.then) pr.then(function () { setTimeout(function () { try { silentEl.pause(); silentEl.currentTime = 0; } catch (e) {} }, 150); }).catch(function () {});
      } catch (e) {}
    }

    function stopListening() {
      clearTimeout(hangWatch);
      if (recStream || recording) stopRecordingTracks();
      wantListen = false;
      pendingSend = false;
      clearTimeout(startWatch);
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      curTurn++;
      if (rec && recActive) { try { rec.abort(); } catch (e) {} }
    }

    function finishSpeaking() {
      if (aiRecMode) { finishRecording(); return; }
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      wantListen = false;
      if (rec && recActive) {
        pendingSend = true;
        try { rec.stop(); } catch (e) {}
        setTimeout(function () { if (pendingSend) { pendingSend = false; afterStop(); } }, 1500);
      } else {
        afterStop();
      }
    }
    // 말하기를 마친 뒤: 인식된 글자를 보여주고 확인·고치기 (자동 전송 모드면 바로 보냄)
    function afterStop() {
      var t = joinText(committed, sesFinal || sesInterim).trim();
      if (autoSend || !t || isEcho(t)) { flushSend(); return; }
      committed = t; sesFinal = ""; sesInterim = "";
      showLive(t);
      setPhase("confirm");
    }

    function flushSend() {
      var text = joinText(committed, sesFinal || sesInterim).trim();
      committed = ""; sesFinal = ""; sesInterim = "";
      curTurn++;
      showLive("");
      if (text && isEcho(text)) {
        toast("코치 목소리가 마이크에 다시 들어갔어요. 휴대폰을 입에서 조금 떨어뜨리거나 볼륨을 낮춰 주세요. 다시 말씀하세요!", 4500);
        if (isCalling) resumeListen();
        return;
      }
      if (text) {
        handleUserReply(text);
      } else {
        toast("인식된 음성이 없어요. 조금 더 크게 말씀하시거나 아래 입력창을 이용해 주세요.");
        if (isCalling) resumeListen();
      }
    }

    function requestMicPermission() {
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
            s.getTracks().forEach(function (t) { t.stop(); });
          }).catch(function (err) {
            if (err && (err.name === "NotAllowedError" || err.name === "SecurityError")) {
              toast("마이크 권한이 필요해요. 브라우저에서 마이크를 '허용'해 주세요.", 5000);
            }
          });
        }
      } catch (e) {}
    }

    function inAppBrowser() { return /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent || ""); }

    /* ---------------- 통화 흐름 ---------------- */
    function coachSay(m) {
      var msg = { sender: "coach", target: m.target, reading: m.reading || "", kor: m.kor || "", ko: m.ko || "" };
      chats[currentLang].push(msg);
      speakingIdx = isCalling ? chats[currentLang].length - 1 : -1;
      renderChat();
      if (isCalling) speakCoach(msg.target, function () { afterCoach(); });
      else setPhase("idle");
    }
    function resumeListen() {
      if (!isCalling) { setPhase("idle"); return; }
      if (tapMode) setPhase("ready"); else startListening();
    }
    function afterCoach() {
      if (!isCalling) { setPhase("idle"); return; }
      if (tapMode) { setPhase("ready"); return; }
      // 스피커 여운이 마이크에 들어가지 않도록 잠깐 쉬었다가 듣기 시작
      setTimeout(function () { if (isCalling && phase === "coach") startListening(); }, 500);
    }

    function startTimer() {
      if (timerId) return;
      timerId = setInterval(function () {
        if (!isCalling) return;
        callSeconds++;
        bumpStat("sec", 1);
        updateCallProgress();
        if (levelTestOn()) {
          // 레벨 테스트: 1분 카운트다운, 60초가 되면 자동 마무리
          var left = Math.max(0, LT_SECONDS - callSeconds);
          $("callTimer").textContent = "테스트 " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + " 남음";
          if (left <= 0) { toast("1분이 지나 레벨 테스트를 마무리해요", 2400); finishLevelTest(); }
          return;
        }
        var m = String(Math.floor(callSeconds / 60)).padStart(2, "0");
        var s = String(callSeconds % 60).padStart(2, "0");
        $("callTimer").textContent = m + ":" + s + " / 20:00";
        if (callSeconds >= LESSON_LIMIT) { toast("20분 수업이 끝났어요. 수고하셨습니다!"); window.__end(); }
      }, 1000);
    }

    /* ================= ⚡ 실시간 통화 모드 (v15 · js/live-call.js 로 분리)
       상태 기계(idle → requesting-mic → connecting → live → reconnecting → closed)·
       마이크 게이트·적응형 지터 버퍼·모델 갱신·기존 경로 자동 전환은 js/live-call.js(S365Live)가 맡습니다. */
    var live = null;        // 호환용 자리 (실시간 세션 객체는 S365Live 가 가집니다)
    var liveFailed = false; // 이번 접속에서 실시간이 실패하면 기존 방식으로
    var LV = null;          // 아래에서 window.S365Live.create(bridge) 로 채웁니다
    var pendingMission = null;
    var liveLoudTimer = null;
    function liveMode() { return LV ? LV.liveMode() : false; }

    function liveSystemPrompt() {
      var info = LANGS[currentLang];
      var lv = parseFloat(getStore("s365_level_" + currentLang, "")) || 0;
      var pv = profLevel(), topic = topicPrompt();
      return [
        "You are " + info.persona + ", on a live 1:1 PHONE CALL lesson with a " + learnerWho() + ".",
        topic ? "Today's topic, chosen by the learner: " + topic + "." : "No fixed topic today: let the learner's day and work life lead.",
        "",
        "LEARNER LEVEL · fixed by the learner, do not change it on your own: " + profIdx() + " of 5 (" + pv.ko + " / " + pv.en + ").",
        pv.prompt,
        lv ? "For reference only: past calls suggest their speaking is around " + lv.toFixed(1) + "/5. Stay inside the fixed level above." : "",
        memoryPrompt(currentLang),
        policyPrompt(currentLang),
        examPrompt(),
        modePrompt(),
        feynmanPrompt(),
        levelTestPrompt(),
        lessonFlowPrompt(true),
        korVisible() ? "" : "PRONUNCIATION HINTS: this learner is at an advanced level · never spell out pronunciations or transliterate; let them rely on their ear.",
        "",
        "BE RESPONSIVE, NOT ONE-SIDED:",
        "- The learner should talk most of the time. Keep each of your turns to 1-2 short sentences, then stop and let them answer. Never give long monologues or explanations.",
        "- Always react specifically to what the learner actually said (mention their detail), then ask ONE natural follow-up about the same thing.",
        "- Keep adjusting to the learner's level every turn, based on how they speak:",
        "  * If they struggle (very short answers, long pauses, Korean, many mistakes): use simpler, shorter sentences and common words, speak slower, ask easy questions, offer choices (e.g. A or B?) or give a sentence starter they can complete.",
        "  * If they answer comfortably: speak at natural speed, ask why/how questions, and invite longer answers and opinions.",
        "  * If they are fluent: use richer vocabulary and idioms, challenge them with deeper questions.",
        "- If they answer in only a few words, encourage a fuller answer (ask a follow-up or give a hint) instead of moving to a new topic.",
        "",
        "CORRECT GENTLY IN REAL TIME:",
        "- When the learner makes a meaningful mistake, naturally say the correct version back in your reply (e.g. 'Oh, you mean ...?') and continue the conversation. Do it briefly; don't correct every tiny slip and don't lecture about grammar.",
        "- For an important or repeated mistake, you may briefly say the more natural way and ask them to try saying it once.",
        "- If the learner speaks Korean or gets stuck, give them the " + info.langName + " phrase and invite them to repeat it.",
        "- Never answer for the learner, and never repeat a question you already asked.",
        "",
        "Speak ONLY in " + info.langName + ", warmly, like a real phone call. Match the pace set by the level instructions above.",
        currentLang === "ja" ? "JAPANESE TEXT RULE (CRITICAL): Write your spoken Japanese in natural, pure Japanese only. NEVER add parenthesized furigana readings after kanji (e.g. 今日（きょう）は、会議（かいぎ）の… or お願（ねが）いします) and NEVER put a reading inside a kanji word. No (ふりがな), no brackets with readings, no romaji in your spoken text." : "",
        profIdx() <= 3 ? "PACING RULE (CRITICAL): The learner is NOT native. Speak noticeably slower and clearer than native speed (around " + Math.round(Math.min(0.85, curRate()) * 100) + "% speed), keep sentences short, pause briefly between clauses, and NEVER rush or swallow syllables. Wait patiently until the learner finishes their thought." : "",
        liveOpeningText() ? liveOpeningText() : hasMemory(currentLang)
          ? "Start the call: greet in one short sentence, pick up ONE specific thing from the student memory above, and ask a fresh follow-up. Never open with a generic 'how have you been lately?'."
          : "Start the call: greet the learner and ask how they have been lately."
      ].join("\n");
    }

    /* (v15) b64 변환·startLiveCall·liveConnect·liveOnMessage·liveTurnDone·liveSetListen 은 js/live-call.js 로 이동 */
    var renderQueued = false;
    function queueRender() {
      if (renderQueued) return;
      renderQueued = true;
      setTimeout(function () { renderQueued = false; renderChat(); }, 60);
    }

    // v13.10 · 실시간 통화 스트리밍: 마지막 코치 말풍선 글자만 늘어나는 경우에는
    // el.innerHTML 전체를 다시 만들지 않고 그 말풍선의 .b-target 텍스트만 갈아 끼운다.
    // (화면 구조가 어긋났을 때만 renderChat()으로 전체를 다시 그린다)
    function queueTailRender() {
      if (renderQueued) return;
      renderQueued = true;
      setTimeout(function () { renderQueued = false; if (!renderCoachTail()) renderChat(); }, 60);
    }
    function renderCoachTail() {
      // v15: 실시간 세션은 S365Live 가 갖고 있습니다(v15.0.0 은 항상 null 인 live 를 봐서 매번 전체 renderChat 으로 떨어졌음)
      var s = (LV && LV.isActive()) ? LV.session() : null;
      if (!s || !isCalling || s.coachIdx < 0) return false;
      var list = chats[currentLang];
      if (!list || s.coachIdx !== list.length - 1) return false;
      var m = list[s.coachIdx];
      if (!m || m.sender !== "coach") return false;
      var el = $("chatList");
      if (!el || chatRenderLen !== list.length) return false;
      var last = el.lastElementChild;
      if (!last || String(last.className).indexOf("coach") === -1) return false;
      var t = last.querySelector(".b-target");
      if (!t) return false;
      if (t.textContent !== m.target) t.textContent = m.target;
      scrollChat();
      return true;
    }

    function liveSys(text) {
      chats[currentLang].push({ sender: "sys", target: text });
      renderChat();
    }

    // 💡 코치가 말하는 도중 12자 이상이거나 턴 종료 시 '어떻게 답하면 좋을지' 팁을 초고속으로 만들기
    function maybeEarlyTip(ci, ui, force) {
      var cm = chats[currentLang][ci];
      if (!cm || cm.tipAsked) return;
      var t = (cm.target || "").trim();
      if (!force && t.length < 12 && !/[?？。!！]/.test(t)) return;
      if (!t) return;
      cm.tipAsked = true;
      cm.tipLoading = true;
      queueRender();
      var key = getStore("steady_api_key", "");
      if (!key) { cm.tipLoading = false; return; }
      var info = LANGS[currentLang], lang = currentLang;
      var learner = ui >= 0 && chats[currentLang][ui] ? chats[currentLang][ui].target : "";
      var sys = [
        "Korean learner of " + info.langName + " (level " + profIdx() + "/5 " + profName() + ") is on a phone call. Give an instant reply hint in JSON only:",
        "{\"tip\":\"\",\"keys\":[{\"w\":\"\",\"kor\":\"\",\"ko\":\"\"}],\"suggest\":{\"text\":\"\",\"kor\":\"\",\"ko\":\"\"}}",
        "Field meanings (never mix them up): w and suggest.text are in " + info.langName + "; ko is the Korean meaning (translation); kor is NOT a translation — it is how the foreign phrase SOUNDS, written in Korean Hangul letters for pronunciation (e.g. はじめまして → 하지메마시테, not 처음 뵙겠습니다).",
        "kor and ko must be different strings: never put the Korean translation in kor, and never repeat the same Korean text in both kor and ko. If unsure of the pronunciation, leave kor empty.",
        "tip: 1 short Korean tip (max 28 chars). keys: 2 key phrases. suggest: 1 short natural answer sentence.",
        korVisible() ? "" : "Advanced learner: set all kor fields to \"\"."
      ].join("\n");
      callGemini(key, {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: "user", parts: [{ text: "COACH: " + t + "\nPREV: " + (learner || "") }] }]
      }, { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 320 }, null, 2)
      .then(function (res) {
        cm.tipLoading = false;
        if (lang !== currentLang || !res.ok) { renderChat(); return; }
        var p = parseJsonLoose(extractText(res).text);
        if (p) {
          if (p.tip) cm.tip = String(p.tip);
          if (p.keys && p.keys.length) cm.keys = p.keys.filter(function (k) { return k && k.w; }).slice(0, 2);
          if (p.suggest && p.suggest.text) cm.suggest = { text: p.suggest.text, kor: p.suggest.kor || "", ko: p.suggest.ko || "" };
        }
        renderChat();
      })
      .catch(function () { cm.tipLoading = false; renderChat(); });
    }

    // 코치 말에 병음·한글 발음·뜻, 내 말에 교정을 붙이기 (빠른 일반 모델로 따로 요청)
    function enrichLive(ci, ui, learner) {
      var key = getStore("steady_api_key", "");
      var cm = chats[currentLang][ci];
      if (!key || !cm || !cm.target) return;
      var info = LANGS[currentLang], lang = currentLang;
      var sys = [
        "You help a Korean learner of " + info.langName + ". Return JSON only:",
        "{\"reading\":\"" + info.readingRule + " of COACH\",\"kor\":\"" + (korVisible() ? "how COACH SOUNDS in Korean Hangul letters (pronunciation guide, NOT a translation)" : "empty string - this learner is advanced, no Hangul pronunciation") + "\",\"ko\":\"natural Korean translation of COACH\",\"correction\":null,\"suggest\":{\"text\":\"\",\"kor\":\"\",\"ko\":\"\"},\"level\":0}",
        "suggest: a natural model answer the learner could say next in reply to COACH, in " + info.langName + ", 1-2 sentences, pitched just above their fixed level " + profIdx() + "/5 (" + profName() + "). text = the answer, kor = how it SOUNDS in Korean Hangul letters (pronunciation guide, NOT a translation), ko = Korean meaning. kor and ko must be different strings; if unsure of the pronunciation, leave kor empty. If COACH asked no question, suggest a natural response anyway.",
        "level: estimate LEARNER's speaking level from LEARNER's sentence, 1 (beginner) to 5 (near-native), as a number; 0 if LEARNER is empty or Korean only.",
        "correction: if LEARNER (speech transcript) has a grammar/word-choice mistake or unnatural expression, give {\"original\":LEARNER,\"fixed\":natural " + info.langName + ",\"reason\":short reason in Korean}; if LEARNER spoke Korean, put how to say it in " + info.langName + " in fixed; if natural or empty, null. Ignore small speech-recognition errors."
      ].join("\n");
      callGemini(key, {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: "user", parts: [{ text: "COACH: " + cm.target + "\nLEARNER: " + (learner || "") }] }]
      }, { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 900 }, null, 4)
      .then(function (res) {
        if (lang !== currentLang || !res.ok) return;
        var p = parseJsonLoose(extractText(res).text);
        if (!p) return;
        cm.reading = p.reading || ""; cm.kor = korVisible() ? (p.kor || "") : ""; cm.ko = p.ko || "";
        if (p.suggest && p.suggest.text && !cm.suggest) cm.suggest = { text: p.suggest.text, kor: p.suggest.kor || "", ko: p.suggest.ko || "" };
        var lvNew = parseFloat(p.level);
        if (lvNew >= 1 && lvNew <= 5) {
          var lvOld = parseFloat(getStore("s365_level_" + currentLang, "")) || 0;
          setStore("s365_level_" + currentLang, String(lvOld ? (lvOld * 0.75 + lvNew * 0.25) : lvNew));
        }
        if (p.correction && p.correction.fixed && ui >= 0 && chats[currentLang][ui]) {
          var um = chats[currentLang][ui];
          if (String(p.correction.fixed).trim() !== String(um.target).trim()) {
            var arr = getCorr();
            arr.unshift({ original: um.target, fixed: p.correction.fixed, reason: p.correction.reason || "" });
            setStore("steady_corr_" + currentLang, JSON.stringify(arr.slice(0, 50)));
            um.fix = p.correction.fixed; um.reason = p.correction.reason || "";
            refreshCorrBanner();
          }
        }
        queueRender();
      })
      .catch(function () {});
    }

    function stopCall() {
      // 실시간 통화가 아니어도 LV.stop 으로 상태 기계를 되돌립니다
      // (자동 전환된 legacy 상태에서 FSM 이 닫히지 않아 다음 실시간 시작이 조용히 무시되던 버그)
      if (LV) LV.stop("hangup");
      isCalling = false;
      stopListening();
      cancelSpeech();
      setPhase("idle");
    }

    /* v15: 기존 경로(브라우저 음성인식 + Gemini REST/TTS)로 통화를 시작합니다.
       실시간 연결이 실패했을 때도 여기로 이어서 들어와 '통화가 끊기지 않습니다'. */
    function beginLegacyCall(isFallback) {
      // 마이크를 미리 여는 코드는 휴대폰 소리를 '통화 모드(작은 수화기 소리)'로 바꿔버려서 제거.
      // 코치 음성은 터치 직후 바로 재생해야 아이폰에서도 소리가 남.
      if (useAISTT()) getACtx();   // 아이폰: 오디오 장치는 터치 순간에 깨워 둬야 함
      isCalling = true;
      // 기억이 있으면 AI가 첫인사를 만들므로, 준비된 기본 인사말은 먼저 지웁니다.
      var aiOpening = s365AIReady() && (hasMemory(currentLang) || isKids() || levelTestOn() || !!currentSituation());
      if (aiOpening) { dropPlaceholderGreeting(currentLang); renderChat(); }
      if (!sessionActive) startSession();
      syncCallButtons();
      startTimer();
      missionStarted();   // 통화가 실제로 시작된 뒤에만 미션 완료
      if (aiOpening) {
        openingRequest = true;
        setPhase("think");
        requestAI("(전화 연결됨)", false);
      } else {
        setPhase("listen");
        if (isFallback) { try { window.__replayAt(lastCoachIndex()); } catch (e) {} }
        else window.__replayAt(lastCoachIndex());
      }
    }
    function beginLiveCall() {
      if (!LV) { beginLegacyCall(false); return; }
      LV.start();
    }
    function missionStarted() {
      if (!pendingMission) return;
      var pm = pendingMission;
      pendingMission = null;
      try { duoCall("onMissionStarted", pm); } catch (e) {}
    }
    function onLiveGiveUp(info) {
      info = info || {};
      liveFailed = true;
      liveSys("실시간 연결을 쓸 수 없어 기본 통화(음성인식)로 이어서 진행할게요" + (info.reason ? " · " + info.reason : ""));
      // 통화를 끄지 않고 기존 경로로 이어서 진행합니다 (실패해도 통화는 계속됨)
      isCalling = true;
      beginLegacyCall(true);
    }
    window.__call = function () {
      if (isCalling) { playTone(440, 330); endSession(true); stopCall(); return; }
      if (liveMode()) { playTone(523, 659); dropPlaceholderGreeting(currentLang); renderChat(); startSession(); beginLiveCall(); return; }
      playTone(523, 659);
      beginLegacyCall(false);
    };

    window.__mic = function () {
      if (!isCalling) { window.__call(); return; }
      if (LV && LV.isActive()) {
        if (phase === "coach") { LV.stopPlayback(); LV.setListen(); return; }
        if (LV.session() && LV.session().ready) LV.toggleMute();
        return;
      }
      if (phase === "coach") { cancelSpeech(); startListening(); return; }
      if (phase === "listen") { finishSpeaking(); return; }
      if (phase === "confirm") { flushSend(); return; }
      if (phase === "think") return;
      startListening();   // ready / type 상태: 버튼을 누른 순간 마이크 켜기
    };

    function handleUserReply(text) {
      text = String(text).trim();
      if (!text) return;
      stopListening();
      cancelSpeech();
      chats[currentLang].push({ sender: "user", target: text });
      bumpStat("turns", 1);
      sessionTurns++;
      renderChat();
      setPhase("think");
      if (noteExamAnswer(text)) return;   // 승급 시험 5문항을 모두 답하면 채점으로 넘어갑니다
      var key = providerKey();
      if (key) {
        try { requestAI(text, false); }
        catch (err) { toast("요청 준비 중 오류: " + (err && err.message)); resumeListen(); }
      }
      else {
        if (!offlineWarned) {
          offlineWarned = true;
                  toast("지금은 연습 모드예요 · 다음 질문으로 넘어갑니다. 설정에서 AI 대화를 켜면 내 말에 맞춰 답해요.", 5200);
        }
        setTimeout(function () { coachSay(offlineReply()); }, 500);
      }
    }

    /* ---------------- Gemini ---------------- */
    var PROV = {
      claude: { keyStore: "s365_claude_key", modelStore: "s365_claude_model", label: "Claude",
        desc: "응답이 빨라요 · <b>console.anthropic.com</b>에서 키 발급과 충전(유료)이 필요해요.",
        ph: "sk-ant-… 로 시작하는 Claude API 키" },
      gemini: { keyStore: "steady_api_key", modelStore: "s365_model", label: "Gemini",
        desc: "무료예요 · <b>aistudio.google.com/apikey</b>에서 키를 받아요.",
        ph: "AQ.… 또는 AIza… 로 시작하는 Gemini API 키" }
    };
    function getProvider() {
      var p = getStore("s365_provider", "");
      if (p === "claude" || p === "gemini") return p;
      return getStore("s365_claude_key", "") ? "claude" : "gemini";
    }
    function providerKey(p) { return getStore(PROV[p || getProvider()].keyStore, ""); }
    function hasApiKey() { return !!providerKey(); }
    var offlineWarned = false;
    function refreshRole() {
      var info = LANGS[currentLang];
      $("callerRole").textContent = info.label + " · " + profIdx() + "단계 " + profLevel().ko + (feynmanOn() && !levelTestOn() ? " · 🧠 파인만" : "");
    }
    var KOR_EXAMPLE = {
      zh: "\"你最近忙吗？\" → \"니 쭈이진 망 마?\"",
      en: "\"How was your weekend?\" → \"하우 워즈 유어 위켄드?\"",
      ja: "\"週末はどうでしたか？\" → \"슈-마츠와 도-데시타카?\""
    };
    var TELL_MORE = {
      zh: { target: "嗯，能再具体说说吗？", reading: "Ń, néng zài jùtǐ shuōshuo ma?", kor: "응, 넝 짜이 쥐티 숴숴 마?", ko: "음, 좀 더 구체적으로 말해 줄래요?" },
      en: { target: "Hmm, could you tell me a bit more about that?", reading: "", kor: "흠, 쿠쥬 텔 미 어 빗 모어 어바웃 댓?", ko: "음, 그것에 대해 조금 더 얘기해 줄래요?" },
      ja: { target: "なるほど、もう少し詳しく教えてもらえますか？", reading: "なるほど、もうすこしくわしくおしえてもらえますか？", kor: "나루호도, 모- 스코시 쿠와시쿠 오시에테 모라에마스카?", ko: "그렇군요, 조금 더 자세히 알려 주실래요?" }
    };

    function buildSystemPrompt() {
      var info = LANGS[currentLang];
      var pv = profLevel(), topic = topicPrompt();
      var asked = [];
      var list = chats[currentLang];
      for (var i = 0; i < list.length; i++) if (list[i].sender === "coach") asked.push(list[i].target);
      asked = asked.slice(-12);
      return [
        "You are " + info.persona + ", having a live 1:1 PHONE conversation lesson with a " + learnerWho() + ".",
        topic ? "Today's topic, chosen by the learner: " + topic + "." : "Today's topic: the learner's everyday and work life · let them lead.",
        "LEARNER LEVEL · fixed by the learner, do not change it on your own: " + profIdx() + " of 5 (" + pv.ko + " / " + pv.en + "). " + pv.prompt,
        memoryPrompt(currentLang),
        policyPrompt(currentLang),
        examPrompt(),
        modePrompt(),
        feynmanPrompt(),
        levelTestPrompt(),
        lessonFlowPrompt(false),
        "",
        "RULES:",
        "1. 'target' must be ONLY in " + info.langName + ". Structure: (a) respond DIRECTLY to the content of the learner's LAST message - mention a specific detail they said (a place, person, activity, feeling) so it is obvious you understood; (b) then ask exactly ONE follow-up question that digs deeper into THAT SAME topic (why, how, who with, how it felt, what happened next). Do NOT jump to an unrelated new topic. Only change topic if the learner's answer was very short twice in a row or they ask to change it. Keep it to 2-3 short spoken sentences.",
        "2. If the learner asks YOU a question, answer it briefly first, then continue.",
        "2b. If the learner's message is unclear or seems mis-recognized, kindly ask them to say it again or guess what they meant and confirm.",
        "2c. Do not repeat a question you already asked word-for-word. Already asked: " + JSON.stringify(asked),
        "3. Do not start every reply with the same phrase. Vary your reactions.",
        "4. 'reading': " + info.readingRule + ".",
        currentLang === "ja" ? "4b. Write 'target' as natural, pure Japanese only. NEVER add parenthesized furigana readings after kanji (e.g. 今日（きょう）は、会議（かいぎ）の… or お願（ねが）いします), and never split a kanji word to put a reading inside it. Put readings only in 'reading', never in 'target'." : "",
        "5. 'ko': a natural Korean translation of 'target'.",
        korVisible()
          ? "5b. 'kor': how 'target' SOUNDS, written in Korean Hangul letters (한글 발음 표기) so a Korean beginner can read it aloud. Example: " + KOR_EXAMPLE[currentLang] + " Always fill this in · never leave it empty."
          : "5b. This learner is at an advanced level: set 'kor' to an empty string \"\" (no Korean pronunciation hints at all). Never transliterate.",
        "6. 'correction': if the learner's LAST message has a grammar mistake, wrong word, or unnatural expression, return {\"original\": learner's text, \"fixed\": natural native expression, \"reason\": short reason in Korean}. If the learner wrote/spoke in Korean, put how to say it in " + info.langName + " in 'fixed'. If it was already natural, return null.",
        "7. The learner's text comes from speech recognition, so ignore small recognition errors when understanding meaning.",
        (pendingAudioMsg() ? "8. The learner's LAST message is an AUDIO recording of a Korean learner speaking " + info.langName + " (they may also speak Korean). FIRST listen carefully and write a VERBATIM transcription in 'heard' - exactly the words you hear, including their mistakes. Do NOT guess, complete, or invent words, and do NOT copy text from earlier messages. If the audio is silent, noise only, or you are not sure what was said, set 'heard' to \"\" and in 'target' kindly ask them to say it again (do not pretend you understood). Then reply to 'heard' as the learner's message and use it for 'correction'.\n" : ""),
        openingRequest ? openingTurnText() : "",
        "Respond with JSON only: {" + (pendingAudioMsg() ? "\"heard\":\"...\"," : "") + "\"target\":\"...\",\"reading\":\"...\",\"kor\":\"...\",\"ko\":\"...\",\"correction\":null}"
      ].join("\n");
    }

    // (진단용) 지금 고른 언어·레벨·주제로 코치에게 실제 보내는 프롬프트를 확인합니다
    window.__promptPreview = function () {
      return { live: liveSystemPrompt(), chat: buildSystemPrompt(), level: profIdx(), levelName: profName(), topic: topicOf() };
    };

    function buildContents() {
      var list = chats[currentLang].slice(-10), contents = [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].sender === "sys") continue;
        var role = list[i].sender === "user" ? "user" : "model";
        var parts = list[i].audioB64
          ? [{ inlineData: { mimeType: list[i].audioMime || "audio/wav", data: list[i].audioB64 } }, { text: "(학습자가 방금 음성으로 말한 내용)" }]
          : [{ text: list[i].target }];
        var last = contents[contents.length - 1];
        if (last && last.role === role) last.parts = last.parts.concat(parts);
        else contents.push({ role: role, parts: parts });
      }
      if (!contents.length || contents[0].role !== "user") contents.unshift({ role: "user", parts: [{ text: "(전화 연결됨)" }] });
      // 통화를 여는 요청은 마지막이 user 여야 모델이 첫마디로 답합니다
      if (openingRequest && contents[contents.length - 1].role !== "user") {
        contents.push({ role: "user", parts: [{ text: "(전화가 연결되었습니다. 기억을 이어받아 먼저 인사해 주세요.)" }] });
      }
      return contents;
    }

    function parseJsonLoose(raw) {
      var s = String(raw || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
      try { return JSON.parse(s); } catch (e) {}
      var a = s.indexOf("{"), b = s.lastIndexOf("}");
      if (a !== -1 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e2) {} }
      return null;
    }

    // 키마다 쓸 수 있는 모델이 달라서, 안 맞으면 다음 모델로 자동 전환하고 되는 모델을 기억함
    // v13.10 · 실존하는 초고속 모델을 맨 앞에 둔다(없는 이름을 먼저 찔러 404를 왕복하던 지연 제거)
    var REAL_FAST_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"];
    var MODEL_CANDIDATES = REAL_FAST_MODELS.concat(["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.8-flash", "gemini-3.1-flash-lite"]);
    function isModelError(res) {
      if (res.status === 401 || res.status === 403 || res.status === 429) return false;
      var m = (res.j && res.j.error && res.j.error.message) || "";
      if (/API key/i.test(m)) return false;
      return res.status === 404 || /not found|is not supported|not supported for|does not support|unsupported model|no longer available|deprecated|thinking/i.test(m);
    }
    var API_BASE = "https://generativelanguage.googleapis.com/v1beta";
    function readRes(r) {
      return r.text().then(function (t) {
        var j = {};
        try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { error: { message: t.slice(0, 300) } }; }
        return { ok: r.ok, status: r.status, j: j };
      });
    }
    // 이 키로 실제로 쓸 수 있는 모델 목록을 구글에 직접 물어봄
    function listModels(key) {
      return fetch(API_BASE + "/models?pageSize=1000", { headers: { "x-goog-api-key": key } })
        .then(readRes)
        .then(function (res) {
          if (!res.ok || res.j.error) return res;
          var names = (res.j.models || []).filter(function (m) {
            return (m.supportedGenerationMethods || []).indexOf("generateContent") !== -1;
          }).map(function (m) { return String(m.name || "").replace(/^models\//, ""); })
            .filter(function (n) { return /gemini/.test(n) && !/tts|image|live|audio|embed|vision|robotics|transcribe|translate|omni|banana|veo|imagen|computer|aqa/i.test(n); });
          function score(n) {
            var v = parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0;
            var sc = v * 10;
            if (/flash/.test(n)) sc += 100;
            if (/lite/.test(n)) sc -= 30;
            if (/pro/.test(n)) sc -= 20;
            if (/preview|exp/.test(n)) sc -= 15;
            if (/latest/.test(n)) sc -= 5;
            return sc;
          }
          names.sort(function (a, b) { return score(b) - score(a); });
          res.models = names;
          if (names.length) setStore("s365_models", JSON.stringify(names));
          return res;
        });
    }
    function storedModels() { try { return JSON.parse(getStore("s365_models", "[]")) || []; } catch (e) { return []; } }

    var MODEL_CANDIDATES = REAL_FAST_MODELS.concat(["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.8-flash"]);
    function isModelError(res) {
      if (res.status === 401 || res.status === 403 || res.status === 429) return false;
      var m = (res.j && res.j.error && res.j.error.message) || "";
      if (/API key/i.test(m)) return false;
      return res.status === 404 || /not found|is not supported|not supported for|does not support|unsupported model|no longer available|deprecated|modality/i.test(m);
    }
    function speedMode() { return getStore("s365_speed", "1") === "1"; }
    // 모델별로 허용되는 '생각 최소화' 설정을 기억 (minimal → low → 설정 없음)
    var thinkLevelIdx = {};
    var THINK_LEVELS = ["minimal", "low", null];
    // v13.10 · 시도 순서: 직접 지정한 모델 → 마지막 성공 모델 → 실존 확인된 초고속 모델 → 나머지(원래 순서)
    function preferRealFast(arr, preferred) {
      var keep = getStore("s365_model", "");
      var front = [], real = [], rest = [];
      for (var i = 0; i < arr.length; i++) {
        var m = arr[i];
        if (preferred && m === preferred) front.push(m);
        else if (keep && m === keep) front.push(m);
        else if (REAL_FAST_MODELS.indexOf(m) !== -1) real.push(m);
        else rest.push(m);
      }
      real.sort(function (a, b) { return REAL_FAST_MODELS.indexOf(a) - REAL_FAST_MODELS.indexOf(b); });
      return front.concat(real, rest);
    }
    function callGemini(key, payload, baseGen, preferred, maxTries) {
      var all = [];
      function add(m) { m = String(m || "").trim(); if (m && all.indexOf(m) === -1) all.push(m); }
      add(preferred); add(getStore("s365_model", ""));
      storedModels().forEach(add);
      MODEL_CANDIDATES.forEach(add);
      var list = all;
      if (speedMode()) {
        // ⚡ 빠른 응답: 가볍고 빠른 lite 모델을 먼저 사용
        var lite = all.filter(function (m) { return /lite/.test(m); });
        lite.sort(function (a, b) { return (parseFloat((b.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0) - (parseFloat((a.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0); });
        if (preferred && /lite/.test(preferred)) { lite.splice(lite.indexOf(preferred), 1); lite.unshift(preferred); }
        list = lite.concat(all.filter(function (m) { return !/lite/.test(m); }));
      }
      list = preferRealFast(list, preferred);
      if (pendingAudioMsg()) {
        // 음성 받아쓰기는 lite 모델이 약해서 헛소리를 만들기 쉬움 → 일반 flash 모델 우선
        var full = all.filter(function (m) { return /flash/.test(m) && !/lite/.test(m); });
        full.sort(function (a, b) { return (parseFloat((b.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0) - (parseFloat((a.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0); });
        list = full.concat(list.filter(function (m) { return full.indexOf(m) === -1; }));
      }
      list = list.slice(0, maxTries || 8);
      var i = 0, attempts = [], noThink = {};
      function tryOne() {
        var model = list[i];
        var gen = JSON.parse(JSON.stringify(baseGen || {}));
        // 생각(thinking) 단계를 최소화해서 전화 대화처럼 빠르게 답하게 함
        if (!noThink[model]) {
          if (/gemini-2\.5-flash/.test(model)) gen.thinkingConfig = { thinkingBudget: 0 };
          else if (/gemini-[3-9]/.test(model)) {
            var lv = THINK_LEVELS[thinkLevelIdx[model] || 0];
            if (lv) gen.thinkingConfig = { thinkingLevel: lv };
          }
        }
        var body = JSON.parse(JSON.stringify(payload));
        body.generationConfig = gen;
        var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 25000);
        return fetch(API_BASE + "/models/" + encodeURIComponent(model) + ":generateContent", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify(body),
          signal: ctrl ? ctrl.signal : undefined
        })
        .then(readRes, function (err) {
          if (err && err.name === "AbortError") return { ok: false, status: 0, timeout: true, j: { error: { message: "응답 시간 초과(25초)" } } };
          throw err;
        })
        .then(function (res) {
          clearTimeout(timer);
          res.model = model;
          var em = (res.j.error && res.j.error.message) || "";
          attempts.push({ model: model, status: res.status, msg: em || "OK" });
          res.attempts = attempts;
          // thinking 설정을 모르는 모델이면 같은 모델로 설정 없이 재시도
          if (!res.ok && res.status === 400 && /thinking/i.test(em) && !noThink[model]) {
            if (/gemini-[3-9]/.test(model) && (thinkLevelIdx[model] || 0) < THINK_LEVELS.length - 1) {
              thinkLevelIdx[model] = (thinkLevelIdx[model] || 0) + 1;
              if (THINK_LEVELS[thinkLevelIdx[model]] === null) noThink[model] = true;
            } else noThink[model] = true;
            return tryOne();
          }
          // 시간 초과·서버 혼잡(429/5xx)이면 잠깐 쉬고 다른 모델로
          if ((res.timeout || res.status === 429 || res.status >= 500) && i < list.length - 1 && i < 3) {
            i++;
            return new Promise(function (ok) { setTimeout(ok, 500); }).then(tryOne);
          }
          if ((!res.ok || res.j.error) && isModelError(res) && i < list.length - 1) { i++; return tryOne(); }
          if (res.ok && !res.j.error) setStore("s365_model", model);
          return res;
        });
      }
      return tryOne();
    }

    function extractText(res) {
      var c = res.j && res.j.candidates && res.j.candidates[0];
      var parts = (c && c.content && c.content.parts) || [];
      var t = "";
      for (var i = 0; i < parts.length; i++) if (parts[i].text && !parts[i].thought) t += parts[i].text;
      if (!t && c && c.finishReason && c.finishReason !== "STOP") t = "";
      return { text: t, reason: c && c.finishReason, blocked: res.j && res.j.promptFeedback && res.j.promptFeedback.blockReason };
    }

    var thinkTimer = null;
    function startThinkClock() {
      var t0 = Date.now();
      clearInterval(thinkTimer);
      thinkTimer = setInterval(function () {
        if (phase !== "think") { clearInterval(thinkTimer); return; }
        var sec = Math.floor((Date.now() - t0) / 1000);
        $("bigLabel").textContent = "생각 중… " + sec + "초";
        if (sec >= 8) $("statusLine").textContent = "응답이 늦어지고 있어요 (최대 25초 대기)";
      }, 1000);
    }

    function useAIText(raw, userText) {
      var p = parseJsonLoose(raw);
      if (!p || !p.target) p = { target: String(raw).replace(/[{}"]/g, "").slice(0, 300), reading: "", ko: "" };
      if (openingRequest) { openingRequest = false; p.correction = null; }
      var pa = pendingAudioMsg();
      if (pa) {
        var heard = String(p.heard || "").trim();
        pa.target = heard || "(잘 안 들렸어요)";
        delete pa.audioB64; delete pa.pending;
        userText = heard;
        if (!heard && p.correction) p.correction = null;
      }
      if (p.correction && p.correction.fixed) saveCorr(p.correction.original || userText, p.correction.fixed, p.correction.reason);
      var list = chats[currentLang], dup = false;
      for (var i = 0; i < list.length; i++) if (list[i].sender === "coach" && list[i].target.trim() === String(p.target).trim()) dup = true;
      if (dup) { coachSay(TELL_MORE[currentLang]); return; }
      coachSay({ target: p.target, reading: p.reading || "", kor: korVisible() ? (p.kor || "") : "", ko: p.ko || "" });
    }
    function requestAI(userText, isRetry) {
      var key = providerKey();
      aiRetried = !!isRetry;
      if (key) {
        if (getProvider() === "claude") requestClaude(userText, key); else requestGemini(userText, key);
        return;
      }
      if (s365IsSignedIn() && s365Trial.remaining !== 0) { requestTrial(userText); return; }
      coachSay(offlineReply());
      if (s365IsSignedIn()) toast("오늘 무료 체험을 다 썼어요. 내 API 키를 넣으면 계속할 수 있어요.", 4200);
      else toast("Google 로그인만 하면 무료로 대화할 수 있어요.", 3500);
      if (!s365IsSignedIn()) s365OpenTrialSheet();
    }
    var aiRetried = false, lastAIError = "", openingRequest = false;
    function failAI(msg) {
      lastAIError = msg;
      logSR("AI 실패: " + String(msg).slice(0, 80));
      // 통화를 여는 인사말을 AI가 못 만들었으면 저장된 인사말로 대신합니다
      if (openingRequest) {
        openingRequest = false;
        if (isCalling) {
          var q0 = modeGreeting(currentLang);
          coachSay({ target: q0.t, reading: q0.r, kor: q0.p, ko: q0.k });
          return;
        }
      }
      var l = chats[currentLang];
      var lastUser = "";
      for (var i = l.length - 1; i >= 0; i--) if (l[i].sender === "user") { lastUser = l[i].target; break; }
      // 한 번은 조용히 자동 재시도
      if (!aiRetried && lastUser) {
        aiRetried = true;
        $("statusLine").textContent = "응답이 없어 한 번 더 요청하는 중…";
        setTimeout(function () { requestAI(lastUser, true); }, 800);
        return;
      }
      // 내 말은 그대로 두고, 오류 내용과 [다시 시도] 버튼을 대화창에 표시
      l.push({ sender: "sys", retry: true, target: "코치가 답하지 못했어요 · " + msg });
      renderChat();
      resumeListen();
    }
    window.__editLive = function () {
      var t = joinText(committed, sesFinal || sesInterim).trim();
      committed = ""; sesFinal = ""; sesInterim = "";
      stopListening();
      showLive("");
      setPhase(isCalling ? "ready" : "idle");
      $("manualInput").value = t;
      showType(true);
      $("statusLine").textContent = "고친 뒤 [전송]을 누르세요";
    };
    window.__retalk = function () {
      committed = ""; sesFinal = ""; sesInterim = "";
      showLive("");
      startListening();
    };
    window.__playMine = function (i) {
      var m = chats[currentLang][i];
      if (!m || !m.audioUrl) return;
      if (isCalling) stopCall();
      cancelSpeech();
      try { var a = new Audio(m.audioUrl); a.play().catch(function () { toast("녹음을 재생할 수 없어요"); }); } catch (e) {}
    };
    window.__retryAI = function () {
      var l = chats[currentLang];
      for (var i = l.length - 1; i >= 0; i--) if (l[i].sender === "sys" && l[i].retry) { l.splice(i, 1); break; }
      var lastUser = "";
      for (var j = l.length - 1; j >= 0; j--) if (l[j].sender === "user") { lastUser = l[j].target; break; }
      if (!lastUser) return;
      stopListening(); cancelSpeech();
      renderChat();
      setPhase("think");
      requestAI(lastUser, false);
    };

    function requestGemini(userText, apiKey) {
      var langAtRequest = currentLang, reqStart = Date.now();
      logSR("AI 요청" + (pendingAudioMsg() ? "(음성)" : ""));
      startThinkClock();
      callGemini(apiKey, {
        systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
        contents: buildContents()
      }, { responseMimeType: "application/json", temperature: pendingAudioMsg() ? 0.3 : 0.8, maxOutputTokens: 700 })
      .then(function (res) {
        applyGeminiRes(res, userText, reqStart, langAtRequest, false);
      })
      .catch(function (err) {
        if (langAtRequest !== currentLang) return;
        failAI((err && err.message) || "네트워크 오류");
      });
    }

    // 무료 체험 모드: 워커가 운영자 키로 대신 부릅니다. 응답 모양은 Gemini 와 같습니다.
    function requestTrial(userText) {
      var langAtRequest = currentLang, reqStart = Date.now();
      logSR("무료 체험 요청" + (pendingAudioMsg() ? "(음성)" : ""));
      startThinkClock();
      s365TrialCall({
        systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
        contents: buildContents()
      }, { responseMimeType: "application/json", temperature: pendingAudioMsg() ? 0.3 : 0.8, maxOutputTokens: 700 })
      .then(function (res) {
        applyGeminiRes(res, userText, reqStart, langAtRequest, true);
      })
      .catch(function (err) {
        if (langAtRequest !== currentLang) return;
        var msg = (err && err.message) || "네트워크 오류";
        if (err && err.network) msg = "체험 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요";
        else if (msg === "login_required") msg = s365AuthErrorText("login_required");
        else if (/로그인이 만료|로그인이 필요|한 번 더/.test(msg)) s365OpenTrialSheet();
        failAI(msg);
      });
    }

    function applyGeminiRes(res, userText, reqStart, langAtRequest, isTrial) {
      if (langAtRequest !== currentLang) return;
      lastLatency = ((Date.now() - reqStart) / 1000).toFixed(1) + "초 · " + res.model;
      logSR("AI 응답 " + res.status + " " + lastLatency + (res.attempts && res.attempts.length > 1 ? " (시도 " + res.attempts.length + "회)" : ""));
      if (!res.ok || res.j.error) {
        var e = res.j.error || {};
        var code = typeof e === "string" ? e : "";
        var emsg = (e && typeof e === "object" && e.message) ? e.message : "";
        if (isTrial && code) throw new Error(s365AuthErrorText(code));
        var msg = emsg || ("HTTP " + res.status);
        if (res.status === 400 && /API key/i.test(msg)) msg = "API 키가 올바르지 않아요";
        else if (res.status === 429) msg = "무료 사용량 한도 초과(1분 정도 뒤 다시) · " + msg;
        else if (res.status >= 500) msg = "구글 서버 혼잡(잠시 후 다시) · " + msg;
        else if (res.status === 401 || res.status === 403) msg = "API 키 인증 문제 · " + msg;
        else if (res.timeout) msg = "응답 시간 초과(25초). 네트워크가 느리거나 모델이 바빠요";
        else if (isModelError(res)) msg = "이 키로 쓸 수 있는 모델을 찾지 못했어요";
        throw new Error(msg);
      }
      var ex = extractText(res);
      if (!ex.text) throw new Error(ex.blocked ? "안전 필터에 막힘(" + ex.blocked + ")" : "빈 응답(" + (ex.reason || "?") + ")");
      useAIText(ex.text, userText);
    }

    /* ---------------- Claude ---------------- */
    var CLAUDE_MODELS = ["claude-haiku-5-5", "claude-sonnet-5-5"];
    var claudeNoEffort = {};   // 이 설정을 거부한 모델은 다음부터 바로 생략
    function callClaude(key, system, messages, maxTokens, preferred) {
      var list = [];
      function add(m) { m = String(m || "").trim(); if (m && list.indexOf(m) === -1) list.push(m); }
      add(preferred); add(getStore("s365_claude_model", "")); CLAUDE_MODELS.forEach(add);
      var i = 0, attempts = [], noEffort = claudeNoEffort;
      function tryOne() {
        var model = list[i];
        var body = { model: model, max_tokens: maxTokens || 500, messages: messages };
        if (system) body.system = system;
        if (!noEffort[model]) body.output_config = { effort: "low" };   // 빠른 응답
        var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 25000);
        return fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true"
          },
          body: JSON.stringify(body),
          signal: ctrl ? ctrl.signal : undefined
        })
        .then(readRes, function (err) {
          if (err && err.name === "AbortError") return { ok: false, status: 0, timeout: true, j: { error: { message: "응답 시간 초과(25초)" } } };
          throw err;
        })
        .then(function (res) {
          clearTimeout(timer);
          res.model = model;
          var em = (res.j.error && res.j.error.message) || "";
          attempts.push({ model: model, status: res.status, msg: em || "OK" });
          res.attempts = attempts;
          if (res.status === 400 && /effort|output_config/i.test(em) && !noEffort[model]) { noEffort[model] = true; return tryOne(); }
          if (res.status === 404 && i < list.length - 1) { i++; return tryOne(); }
          if (res.ok && !res.j.error) setStore("s365_claude_model", model);
          return res;
        });
      }
      return tryOne();
    }
    function claudeText(res) {
      var t = "", c = (res.j && res.j.content) || [];
      for (var i = 0; i < c.length; i++) if (c[i].type === "text" && c[i].text) t += c[i].text;
      return t;
    }
    function claudeErrMsg(res) {
      var e = res.j.error || {}, m = e.message || ("HTTP " + res.status);
      if (res.timeout) return "응답 시간 초과(25초)";
      if (res.status === 401) return "Claude API 키가 올바르지 않아요";
      if (res.status === 403) return "이 키로는 사용 권한이 없어요";
      if (/credit balance/i.test(m)) return "크레딧이 부족해요 (console.anthropic.com → Billing에서 충전)";
      if (res.status === 429) return "요청이 너무 많아요(잠시 후 다시)";
      if (res.status === 529 || res.status === 503) return "Claude 서버가 혼잡해요(잠시 후 다시)";
      return m;
    }
    function requestClaude(userText, apiKey) {
      var langAtRequest = currentLang, reqStart = Date.now();
      startThinkClock();
      var msgs = buildContents().map(function (c) { return { role: c.role === "model" ? "assistant" : "user", content: c.parts.map(function (x) { return x.text || ""; }).join("\n").trim() || "..." }; });
      callClaude(apiKey, buildSystemPrompt(), msgs, 800)
      .then(function (res) {
        if (langAtRequest !== currentLang) return;
        lastLatency = ((Date.now() - reqStart) / 1000).toFixed(1) + "초 · " + res.model;
        if (!res.ok || res.j.error) throw new Error(claudeErrMsg(res));
        var t = claudeText(res);
        if (!t) throw new Error("빈 응답(" + (res.j.stop_reason || "?") + ")");
        useAIText(t, userText);
      })
      .catch(function (err) {
        if (langAtRequest !== currentLang) return;
        failAI((err && err.message) || "네트워크 오류");
      });
    }

    /* ---------------- 버튼들 ---------------- */
    function clearSpeaking() {
      if (speakingIdx < 0) return;
      speakingIdx = -1;
      var el = document.querySelector(".msg.coach.speaking");
      if (el) el.classList.remove("speaking");
    }

    window.__setLang = function (lang) {
      if (!LANGS[lang]) return;
      setTimeout(function () { duoCall("onChange"); }, 0);
      if (isCalling || sessionActive) endSession(false);
      exam = null;
      stopCall();
      currentLang = lang;
      setStore("s365_lang", lang);
      var info = LANGS[lang];
      $("callerAvatar").textContent = info.avatar;
      $("callerName").textContent = info.name;
      refreshRole();
      // 통화 화면의 레벨 선택 · 언어마다 따로 저장됩니다 (기본 중급)
      var opts = "", nLv = maxLevel();
      for (var j = 0; j < nLv; j++) {
        opts += '<option value="' + (j + 1) + '">' + (j + 1) + '단계 · ' + esc(PROF_LEVELS[j].ko) + " · " + esc(PROF_LEVELS[j].tag) + '</option>';
      }
      $("stageSelect").innerHTML = opts;
      $("stageSelect").value = String(profIdx(lang));
      applyLevelRate(profIdx(lang));
      refreshSidebar();
      renderLangCards();
      renderLevels();

      chats[lang] = [];
      resetQuestionOrder(lang);
      if (!s365AIReady()) {
        var q = modeGreeting(lang);
        chats[lang].push({ sender: "coach", target: q.t, reading: q.r, kor: q.p, ko: q.k });
      }
      speakingIdx = -1;
      renderChat();
      refreshCorrBanner();
      renderTopics();
      renderProgressUI();
      renderMemory();
      renderReports();
      setPhase("idle");
      renderModeHome();
      if (currentTab !== "call") renderTab(currentTab);
    };

    // 레벨을 바꾸면 그 단계의 기본 말하기 속도를 함께 맞춥니다 (직접 만진 적이 있으면 그대로).
    function applyLevelRate(n) {
      var pv = PROF_LEVELS[n - 1];
      if (!pv) return;
      if (getStore("s365_rate_user", "0") === "1") return;
      baseRate = pv.rate;
      setStore("s365_rate", String(baseRate));
      if ($("rateRange")) $("rateRange").value = baseRate;
      if ($("rateLabel")) $("rateLabel").textContent = "×" + baseRate.toFixed(2);
    }

    /* ---------------- 좌측 메뉴 · 레벨 화면 ---------------- */
    function refreshSidebar() {
      if ($("sbLevelFlag")) $("sbLevelFlag").textContent = LANG_MARK[currentLang] || "·";
      // 화면 맨 위 언어 스위치의 활성 표시
      var pills = document.querySelectorAll ? document.querySelectorAll("#callLangSwitch .lang-pill") : [];
      for (var pi = 0; pi < pills.length; pi++) {
        var code = pills[pi].getAttribute ? pills[pi].getAttribute("data-lang") : "";
        pills[pi].classList.toggle("on", code === currentLang);
      }
      if ($("sbLevelLang")) $("sbLevelLang").textContent = LANGS[currentLang].label;
      if ($("sbLevelName")) $("sbLevelName").textContent = profIdx() + "단계 · " + profName();
      if ($("sbVersion")) $("sbVersion").textContent = APP_VERSION;
    }
    function renderLangCards() {
      var box = $("langCards");
      if (!box) return;
      var html = "";
      ["zh", "en", "ja"].forEach(function (k) {
        var info = LANGS[k], on = k === currentLang;
        html += '<button type="button" class="lang-card' + (on ? " is-active" : "") + '" onclick="window.__setLang(\'' + k + '\')">' +
          '<span class="lang-flag">' + esc(LANG_MARK[k]) + '</span>' +
          '<span class="lang-name">' + esc(info.label) + '</span>' +
          '<span class="lang-coach">' + esc(info.name) + '</span>' +
          '<span class="lang-badge">' + profIdx(k) + '단계 · ' + profName(k) + '</span>' +
          '</button>';
      });
      box.innerHTML = html;
    }
    function renderLevels() {
      var box = $("levelList");
      if (!box) return;
      var now = profIdx(), nLv = maxLevel();
      if ($("levelsLangLabel")) $("levelsLangLabel").textContent = LANGS[currentLang].label + " · " + now + "/" + nLv;
      box.innerHTML = PROF_LEVELS.slice(0, nLv).map(function (p, i) {
        var on = (i + 1) === now;
        return '<button type="button" class="level-card' + (on ? " is-active" : "") + '" onclick="window.__setProf(' + (i + 1) + ')">' +
          '<span class="level-num">' + (i + 1) + '</span>' +
          '<span class="level-main">' +
            '<span class="level-top"><span class="level-ko">' + esc(p.ko) + '</span>' +
            '<span class="level-en">' + esc(p.en) + '</span>' +
            (on ? '<span class="pill">지금 단계</span>' : '') + '</span>' +
            '<span class="level-desc">' + esc(p.desc) + '</span>' +
          '</span>' +
          (on ? '' : '<span class="level-pick">선택 ›</span>') +
          '</button>';
      }).join("");

      // 주제 24개 · 카테고리 (전화 화면과 같은 데이터)
      renderTopics();

      var topic = topicOf();
      if ($("topicCur")) $("topicCur").textContent = topic ? topic.replace(/^\d단계:\s*/, "") : "자유 대화";
      if ($("levelSummaryTitle")) $("levelSummaryTitle").textContent = LANGS[currentLang].label + " " + now + "단계 · " + profName();
      if ($("levelSummaryDesc")) $("levelSummaryDesc").textContent = "코치 속도 ×" + (baseRate).toFixed(2) + " · 주제 " + (topic ? topic.replace(/^\d단계:\s*/, "") : "자유 대화") + " · 통화를 시작하면 이 난이도로 대화합니다";
    }
    window.__setProf = function (n) {
      n = parseInt(n, 10);
      if (!(n >= 1 && n <= maxLevel())) return;
      setStore(profKey(currentLang), String(n));
      applyLevelRate(n);
      if ($("stageSelect")) $("stageSelect").value = String(n);
      refreshRole(); refreshSidebar(); renderLangCards(); renderLevels(); renderProgressUI(); renderModeHome();
      renderChat();   // 고급·원어민으로 바뀌면 한글 발음도 바로 숨깁니다
      try { duoCall("render", "path"); } catch (e) {}
      toast(LANGS[currentLang].label + " " + n + "단계 · " + PROF_LEVELS[n - 1].ko + "로 설정했어요", 2000);
    };
    /* v15: 학습 패스의 단계 선택 — 단계마다 유닛·레슨이 통째로 바뀝니다 */
    function setLevel(n) {
      n = parseInt(n, 10);
      if (!(n >= 1 && n <= maxLevel())) return;
      setStore(profKey(currentLang), String(n));
      applyLevelRate(n);
      if ($("stageSelect")) $("stageSelect").value = String(n);
      refreshRole(); refreshSidebar(); renderLangCards(); renderLevels(); renderProgressUI(); renderModeHome();
      renderChat();
      try { duoCall("render", "path"); } catch (e) {}
    }
    window.__setTopicIdx = function (i) {
      i = parseInt(i, 10);
      setStore("s365_topic_" + currentLang, (isNaN(i) || i < 0) ? "" : String(i));
      renderLevels();
    };
    window.__startFromLevels = function () { window.__tab("call"); };

    window.__toggleNav = function () {
      var wide = window.matchMedia && window.matchMedia("(min-width: 901px)").matches;
      if (wide) {
        var on = document.body.classList.toggle("sb-collapsed");
        setStore("s365_sb_collapsed", on ? "1" : "0");
      } else {
        document.body.classList.toggle("drawer-open");
      }
    };
    window.__closeDrawer = function () { document.body.classList.remove("drawer-open"); };

    $("stageSelect").addEventListener("change", function () {
      var n = parseInt(this.value, 10) || (isKids() ? 1 : 3);
      if (n > maxLevel()) n = maxLevel();
      setStore(profKey(currentLang), String(n));
      applyLevelRate(n);
      refreshRole(); refreshSidebar(); renderLangCards(); renderLevels(); renderProgressUI();
      renderChat();   // 고급·원어민으로 바뀌면 한글 발음도 바로 숨깁니다
      try { duoCall("render", "path"); } catch (e) {}
      toast(PROF_LEVELS[n - 1].ko + " 단계로 바꿨어요 · 다음 말부터 그 난이도로 대화합니다", 2200);
    });

    window.__replay = function () { window.__replayAt(lastCoachIndex()); };
    window.__replayAt = function (i) {
      var m = chats[currentLang][i];
      if (!m) return;
      if (m.pcm && m.pcm.length && LV && LV.replay(m)) return;
      if (LV && LV.isActive()) { toast("실시간 통화 중에는 코치가 직접 말한 말풍선만 다시 들을 수 있어요", 2500); return; }
      if (phase === "think") return;
      speakingIdx = i;
      var els = document.querySelectorAll("#chatList .msg.coach");
      for (var k = 0; k < els.length; k++) els[k].classList.remove("speaking");
      // i번째 메시지에 해당하는 DOM 찾기
      var all = $("chatList").children, idx = 0;
      for (var n = 0; n < all.length; n++) {
        if (all[n].id === "liveBubble" || all[n].id === "typingBubble") continue;
        if (idx === i) { all[n].classList.add("speaking"); break; }
        idx++;
      }
      speakCoach(m.target, afterCoach);
    };

    window.__toggleSub = function () {
      showSub = !showSub;
      $("chatList").classList.toggle("hide-sub", !showSub);
      var b = $("btnCcToggle");
      b.textContent = showSub ? "자막 ON" : "자막 OFF";
      b.classList.toggle("on", showSub);
      toast(showSub ? "발음·뜻을 보여줘요" : "자막을 숨겼어요 · 듣기 연습 모드", 1600);
    };

    window.__slow = function () {
      slowMode = !slowMode;
      $("btnSlowDown").classList.toggle("on", slowMode);
      toast(slowMode ? "코치가 천천히 말해요" : "원래 속도로 돌아왔어요", 1600);
      if (isCalling) window.__replay();
    };

    window.__hint = function () {
      if (isKids()) kidsHint(); else workHint();
    };

    window.__hangup = function () {
      playTone(440, 330);
      var res = endSession(true);
      stopCall();
      toast(res && res.valid ? "유효 회차 +1 · 회차 리포트를 열었어요" : "통화를 끊었어요. " + validSecLabel() + "을 넘기면 유효 회차로 집계돼요.", 2800);
    };

    window.__end = function () {
      var mins = Math.floor(callSeconds / 60), secs = callSeconds % 60;
      endSession(true);
      stopCall();
      openClass(mins, secs, true);
      window.__tab("review");
      callSeconds = 0;
      $("callTimer").textContent = "00:00 / 20:00";
    };

    function showType(on) {
      $("typeRow").classList.toggle("show", on);
      $("btnType").classList.toggle("on", on);
      if (on) setTimeout(function () { try { $("manualInput").focus(); } catch (e) {} }, 50);
      scrollChat();
    }
    window.__toggleType = function () { showType(!$("typeRow").classList.contains("show")); };

    window.__send = function () {
      var inp = $("manualInput"), v = inp.value.trim();
      if (!v) return;
      inp.value = "";
      if (LV && LV.session() && LV.session().ready) { LV.sendText(v); return; }
      if (phase === "think") { toast("코치 답변을 기다리는 중이에요"); return; }
      if (kbdMode()) { try { inp.blur(); } catch (e) {} }
      handleUserReply(v);
    };
    $("manualInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); window.__send(); }
    });

    /* ---------------- 탭 ---------------- */
    var currentTab = "call";
    function renderTab(name) {
      if (name === "review") renderReview();
      else if (name === "vocab") renderVocab();
      else if (name === "settings") renderSettings();
      else if (name === "levels") { renderLangCards(); renderLevels(); }
      else if (name === "call") scrollChat();
      if (name === "path" || name === "words" || name === "quests" || name === "write") duoCall("render", name);
      if (name === "settings") duoCall("renderSettings");
    }
    var NAV_IDS = { path: "nav-path", call: "nav-call", words: "nav-words", write: "nav-write", quests: "nav-quests", levels: "nav-levels", review: "nav-review", vocab: "nav-vocab", settings: "nav-settings" };
    // 하단 6탭: 리포트·레벨·단어장(예전 화면)은 '퀘스트·기록' 탭 아래로 묶습니다
    var TABBAR_IDS = { path: "tabbtn-path", call: "tabbtn-call", words: "tabbtn-words", write: "tabbtn-write", quests: "tabbtn-quests", settings: "tabbtn-settings" };
    var TAB_PARENT = { levels: "quests", review: "quests", vocab: "words" };
    window.__tab = function (name) {
      if (!NAV_IDS[name]) name = "path";
      currentTab = name;
      ["path", "call", "words", "write", "quests", "levels", "review", "vocab", "settings"].forEach(function (n) {
        var v = $("view-" + n);
        if (v) v.classList.toggle("active", n === name);
      });
      // 사이드바: 단어장은 '학습 리포트' 아래 묶여 있어 부모도 켜 둡니다
      Object.keys(NAV_IDS).forEach(function (k) {
        var b = $(NAV_IDS[k]);
        if (b) b.classList.toggle("is-active", k === name || (k === "review" && name === "vocab"));
      });
      Object.keys(TABBAR_IDS).forEach(function (k) {
        var b = $(TABBAR_IDS[k]);
        if (b) b.classList.toggle("active", k === name || TAB_PARENT[name] === k);
      });
      document.body.setAttribute("data-tab", name);
      window.__closeDrawer();
      renderTab(name);
    };
    window.__closeModal = function () {};
    window.__openClass = function () { window.__tab("review"); };
    window.__openVocab = function () { window.__tab("vocab"); };
    window.__openSettings = function () { window.__tab("settings"); };

    /* ---------------- 학습 기록 ---------------- */
    function pad2(n) { return (n < 10 ? "0" : "") + n; }
    function dayKey(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
    function getStats() { try { return JSON.parse(getStore("s365_stats", "{}")) || {}; } catch (e) { return {}; } }
    function bumpStat(field, n) {
      var s = getStats(), k = dayKey(new Date());
      if (!s[k]) s[k] = { sec: 0, turns: 0 };
      s[k][field] = (s[k][field] || 0) + n;
      var keys = Object.keys(s).sort();
      while (keys.length > 120) delete s[keys.shift()];
      setStore("s365_stats", JSON.stringify(s));
    }
    function studied(d) { return d && ((d.sec || 0) >= 30 || (d.turns || 0) > 0 || (d.les || 0) > 0); }
    function streakDays(s) {
      var d = new Date(), n = 0;
      if (!studied(s[dayKey(d)])) d.setDate(d.getDate() - 1);
      while (studied(s[dayKey(d)])) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }

    function renderReview() {
      var s = getStats(), today = s[dayKey(new Date())] || { sec: 0, turns: 0 };
      $("stToday").innerHTML = Math.floor((today.sec || 0) / 60) + "<small>분</small>";
      $("stStreak").innerHTML = streakDays(s) + "<small>일</small>";
      $("stTurns").innerHTML = (today.turns || 0) + "<small>회</small>";
      var lvShow = parseFloat(getStore("s365_level_" + currentLang, "")) || 0;
      $("reviewSub").textContent = LANGS[currentLang].label + " · " + profIdx() + "단계 " + profName() + (lvShow ? " (AI 추정 " + lvShow.toFixed(1) + "/5)" : "") +
        " · 유효 " + levelCount(currentLang) + "/" + EXAM_NEED + "회";

      var days = [], max = 1, total = 0, names = ["일", "월", "화", "수", "목", "금", "토"];
      for (var i = 6; i >= 0; i--) {
        var d = new Date(); d.setDate(d.getDate() - i);
        var rec = s[dayKey(d)] || {}, m = Math.round((rec.sec || 0) / 60);
        days.push({ m: m, l: i === 0 ? "오늘" : names[d.getDay()], today: i === 0 });
        if (m > max) max = m; total += m;
      }
      $("weekBars").innerHTML = days.map(function (x) {
        return '<div class="wcol' + (x.today ? ' today' : '') + '"><div style="font-size:12px; color:var(--sub); font-weight:700;">' + (x.m || "") + '</div>' +
          '<div class="wbar" style="height:' + Math.max(4, Math.round(x.m / max * 60)) + 'px"></div><div class="wlbl">' + x.l + '</div></div>';
      }).join("");
      $("weekTotal").textContent = "총 " + total + "분";

      var arr = getCorr(), box = $("reviewList");
      $("reviewCount").textContent = arr.length ? arr.length + "개" : "";
      if (!arr.length) {
        box.innerHTML = '<div class="panel empty">' + (hasApiKey()
          ? "아직 복습할 표현이 없어요.<br>통화하면서 AI가 고쳐준 표현이 여기에 쌓여요."
          : "교정 표현은 AI 대화를 연결하면 쌓여요.<br>설정에서 30초면 연결할 수 있어요.") + '</div>';
      } else {
        box.innerHTML = arr.map(function (c, i) {
          return '<div class="rcard" onclick="this.classList.toggle(\'open\')">' +
            '<div class="q">내가 한 말</div><div class="orig">' + esc(c.original) + '</div>' +
            '<div class="tap">눌러서 자연스러운 표현 보기</div>' +
            '<div class="ans"><div class="q">이렇게 말해요</div><div class="fixed">' + esc(c.fixed) + '</div>' +
            (c.reason ? '<div class="why">' + esc(c.reason) + '</div>' : '') +
            '<div class="acts"><button type="button" onclick="event.stopPropagation(); window.__sayFix(' + i + ')">듣기</button>' +
            '<button type="button" class="ok" onclick="event.stopPropagation(); window.__learned(' + i + ')">외웠어요</button></div></div></div>';
        }).join("");
      }
      renderMemory();
      renderReports();
      renderProgressUI();
      openClass(Math.floor(callSeconds / 60), callSeconds % 60, false, true);
    }
    window.__sayFix = function (i) { var c = getCorr()[i]; if (c) speakText(c.fixed); };
    window.__learned = function (i) {
      var arr = getCorr();
      if (!arr[i]) return;
      arr.splice(i, 1);
      setStore("steady_corr_" + currentLang, JSON.stringify(arr));
      refreshCorrBanner();
      renderReview();
      toast("잘했어요! 복습 목록에서 뺐어요.", 1500);
    };

    function userTurnCount() {
      var n = 0, l = chats[currentLang];
      for (var i = 0; i < l.length; i++) if (l[i].sender === "user") n++;
      return n;
    }
    function openClass(mins, secs, ended) {
      var info = LANGS[currentLang];
      var stageName = profIdx() + "단계 · " + profName() + (topicOf() ? " · " + topicOf().replace(/^\d단계:\s*/, "") : "");
      var turns = userTurnCount();
      var mm = pad2(mins), ss = pad2(secs);
      $("lessonStatsText").innerHTML =
        "과목: <b>" + info.label + "</b> · " + esc(stageName) + "<br>" +
        "상태: <b>" + (ended ? "수업 완료 " : (isCalling ? "수업 진행 중" : "대기 중")) + "</b><br>" +
        "통화 시간: <b>" + mm + "분 " + ss + "초</b> · 내 발화: <b>" + turns + "회</b><br>" +
        "유효 회차: <b>" + levelCount(currentLang) + " / " + EXAM_NEED + "회</b> · " + (callSeconds >= validSecTarget() ? "이번 통화는 유효 회차로 집계" : validSecLabel() + " 이상이면 유효 회차로 집계") + " · 승급 시험까지 <b>" + Math.max(0, EXAM_NEED - levelCount(currentLang)) + "회</b>";
      var arr = getCorr();
      var mine = [], l = chats[currentLang];
      for (var k = 0; k < l.length; k++) if (l[k].sender === "user") mine.push(l[k].target);
      $("studyCardText").value =
        "[Study 365 · " + info.label + " 1:1 전화 수업 카드]\n" +
        "학습 단계: " + stageName + "\n" +
        "통화 기록: " + mm + "분 " + ss + "초 (" + turns + "회 발화)\n" +
        (mine.length ? "내가 한 말: " + mine.slice(-3).join(" / ") + "\n" : "") +
        "마지막 코치 질문: " + getLastCoachMsg().target + "\n" +
        (arr.length ? "추천 교정 표현: " + arr.slice(0, 3).map(function (a) { return a.fixed; }).join(" / ") + "\n" : "") +
        "복습 미션: 교정 표현을 소리 내어 3회 반복하기";
    }

    window.__copyCard = function () {
      var ta = $("studyCardText"), text = ta.value;
      function ok() { toast("학습 카드가 복사되었습니다!", 1800); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok).catch(function () { ta.select(); try { document.execCommand("copy"); } catch (e) {} ok(); });
      } else {
        ta.focus(); ta.select(); try { document.execCommand("copy"); } catch (e) {} ok();
      }
    };

    /* ---------------- 단어장 ---------------- */
    /* ---------------- 📖 오늘의 단어장 (매일 자동 생성) ----------------
       하루 한 번 Gemini가 현재 단계에 맞는 단어 10개를 만들어 날짜별로 저장. 대화 기능과는 별개. */
    var vocabView = { date: "", list: null, loading: false };
    function todayStr() { return dayKey(new Date()); }
    function vocabKey(lang, date) { return "s365_vocab_" + lang + "_" + date; }
    function vocabDates(lang) { try { return JSON.parse(getStore("s365_vocab_dates_" + lang, "[]")) || []; } catch (e) { return []; } }
    function loadVocab(lang, date) { try { return JSON.parse(getStore(vocabKey(lang, date), "null")); } catch (e) { return null; } }
    function saveVocab(lang, date, data) {
      setStore(vocabKey(lang, date), JSON.stringify(data));
      var ds = vocabDates(lang).filter(function (d) { return d !== date; });
      ds.unshift(date);
      // 오래된 날짜(30일 넘은 것)는 정리
      while (ds.length > 30) { var old = ds.pop(); try { window.localStorage.removeItem(vocabKey(lang, old)); } catch (e) {} delete memStore[vocabKey(lang, old)]; }
      setStore("s365_vocab_dates_" + lang, JSON.stringify(ds));
    }
    function recentVocabWords(lang) {
      var words = [];
      vocabDates(lang).slice(0, 14).forEach(function (d) {
        var v = loadVocab(lang, d);
        if (v && v.items) v.items.forEach(function (x) { if (x.word) words.push(x.word); });
      });
      return words.slice(0, 120);
    }

    function generateVocab(lang, force) {
      var key = getStore("steady_api_key", "");
      var date = todayStr();
      if (!key || vocabView.loading) return;
      if (!force && loadVocab(lang, date)) return;
      vocabView.loading = true;
      if (currentTab === "vocab") renderVocab();
      var info = LANGS[lang];
      var stage = profIdx(lang) + "단계 " + profName(lang) + (topicOf(lang) ? " · " + topicOf(lang) : "");
      var corr = [];
      try { corr = (JSON.parse(getStore("steady_corr_" + lang, "[]")) || []).slice(0, 5).map(function (c) { return c.fixed; }); } catch (e) {}
      var avoid = recentVocabWords(lang);
      var sys = [
        "You create today's vocabulary list for a Korean adult learner of " + info.langName + ". Level/topic: " + stage + ".",
        "Pick 10 items that fit a level " + profIdx(lang) + "/5 (" + profName(lang) + ") learner: " + ["very basic survival words and set phrases", "everyday high-frequency words and short phrases", "natural workplace and daily expressions, with collocations", "business, negotiation and presentation vocabulary, idioms included", "idiomatic, nuanced native usage"][profIdx(lang) - 1] + ". Vary topics day to day.",
        avoid.length ? "Do NOT include any of these already-studied items: " + JSON.stringify(avoid) : "",
        corr.length ? "Include 1-2 items related to these expressions the learner recently needed: " + JSON.stringify(corr) : "",
        "For each item give: word (in " + info.langName + (lang === "zh" ? ", simplified Chinese" : "") + "), read (" + (lang === "zh" ? "pinyin with tone marks" : lang === "ja" ? "hiragana reading" : "empty string") + "), kor (pronunciation in Korean Hangul letters), meaning (Korean), example (one short natural example sentence in " + info.langName + "), exampleKo (Korean translation of the example).",
        korVisible(lang) ? "" : "Set every kor field to an empty string · this learner is at an advanced level and does not use pronunciation hints.",
        "Return JSON only: {\"theme\":\"오늘의 주제(한국어, 짧게)\",\"items\":[{\"word\":\"\",\"read\":\"\",\"kor\":\"\",\"meaning\":\"\",\"example\":\"\",\"exampleKo\":\"\"}]}"
      ].filter(Boolean).join("\n");
      // 빠르고 가벼운 lite 모델 우선
      var models = [];
      function add(m) { if (m && models.indexOf(m) === -1) models.push(m); }
      storedModels().forEach(function (m) { if (/flash-lite/.test(m)) add(m); });
      ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"].forEach(add);
      add(getStore("s365_model", ""));
      storedModels().forEach(function (m) { if (/flash/.test(m)) add(m); });
      ["gemini-3.6-flash", "gemini-3.7-flash", "gemini-flash-latest", "gemini-2.5-flash"].forEach(add);
      models = models.slice(0, 6);
      var i = 0, noThink = {}, lastErr = "";
      function tryOne() {
        var model = models[i];
        var gen = { responseMimeType: "application/json", temperature: 0.9, maxOutputTokens: 8000 };
        // 생각(thinking) 단계가 출력 한도를 다 써버려 빈 응답이 나오는 것 방지
        if (!noThink[model]) {
          if (/gemini-2\.5-flash/.test(model)) gen.thinkingConfig = { thinkingBudget: 0 };
          else if (/gemini-[3-9]/.test(model)) gen.thinkingConfig = { thinkingLevel: "minimal" };
        }
        var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
        var tmr = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
        return fetch(API_BASE + "/models/" + encodeURIComponent(model) + ":generateContent", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: ctrl ? ctrl.signal : undefined,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sys }] },
            contents: [{ role: "user", parts: [{ text: "오늘(" + date + ")의 단어 10개를 만들어 주세요." }] }],
            generationConfig: gen
          })
        }).then(readRes, function (err) {
          clearTimeout(tmr);
          if (err && err.name === "AbortError") return { ok: false, status: 0, j: { error: { message: "응답 시간 초과(30초) · " + model } } };
          throw err;
        }).then(function (res) {
          clearTimeout(tmr);
          var em = (res.j && res.j.error && res.j.error.message) || "";
          if (!res.ok && res.status === 400 && /thinking/i.test(em) && !noThink[model]) { noThink[model] = true; return tryOne(); }
          var ok = res.ok && !res.j.error;
          var p = ok ? parseJsonLoose(extractText(res).text) : null;
          if (!(p && p.items && p.items.length)) {
            lastErr = em || ("빈 응답 · " + (extractText(res).reason || res.status) + " · " + model);
            logSR("단어장 실패: " + lastErr.slice(0, 80));
            if (i < models.length - 1 && res.status !== 401 && res.status !== 403) { i++; return tryOne(); }
            res.vocabErr = lastErr;
            return res;
          }
          res.parsed = p;
          logSR("단어장 생성: " + model);
          return res;
        });
      }
      tryOne().then(function (res) {
        vocabView.loading = false;
        var p = res && res.parsed;
        var items = p && p.items ? p.items.filter(function (x) { return x && x.word; }).slice(0, 12) : [];
        if (!items.length) {
          vocabView.error = (res && res.vocabErr) || "단어를 만들지 못했어요";
        } else {
          vocabView.error = "";
          saveVocab(lang, date, { theme: p.theme || "", stage: stage, items: items, created: Date.now() });
          vocabView.date = date;
          if (lang === currentLang) refreshVocabBadge();
        }
        if (currentTab === "vocab" && lang === currentLang) renderVocab();
      }).catch(function (e) {
        vocabView.loading = false;
        vocabView.error = "네트워크 오류 (" + (e && e.message) + ")";
        if (currentTab === "vocab" && lang === currentLang) renderVocab();
      });
    }
    function refreshVocabBadge() {}

    function renderVocab() {
      var info = LANGS[currentLang];
      var hasKey = !!getStore("steady_api_key", "");
      var dates = vocabDates(currentLang);
      var today = todayStr();
      if (!vocabView.date || (vocabView.date !== today && dates.indexOf(vocabView.date) === -1)) vocabView.date = today;
      if (hasKey && !loadVocab(currentLang, today) && !vocabView.loading && !vocabView.error) { generateVocab(currentLang, false); }
      var data = loadVocab(currentLang, vocabView.date);
      $("vocabTitle").textContent = info.label + " 단어장";
      $("vocabRegen").style.display = hasKey ? "" : "none";
      $("vocabRegen").disabled = vocabView.loading;
      $("vocabRegen").textContent = vocabView.loading ? "만드는 중…" : "새로 만들기";

      // 날짜 선택 칩
      var chips = "";
      var allDates = dates.slice(0, 14);
      if (allDates.indexOf(today) === -1) allDates.unshift(today);
      if (hasKey) allDates.forEach(function (d) {
        var on = d === vocabView.date;
        var label = d === today ? "오늘" : (parseInt(d.slice(5, 7), 10) + "/" + parseInt(d.slice(8, 10), 10));
        chips += '<button type="button" class="chip-btn' + (on ? ' on' : '') + '" onclick="window.__vocabDate(\'' + d + '\')">' + label + '</button>';
      });
      $("vocabDates").innerHTML = chips;

      var html = "";
      if (vocabView.loading && vocabView.date === today) {
        $("vocabSub").textContent = "오늘의 단어를 만드는 중이에요… (몇 초 걸려요)";
        html = '<div class="panel empty"><span class="typing"><i></i><i></i><i></i></span><br>' + esc(info.label) + ' 단어 10개를 고르고 있어요</div>';
      } else if (data && data.items) {
        var dlabel = vocabView.date === today ? "오늘의 단어" : (parseInt(vocabView.date.slice(5, 7), 10) + "월 " + parseInt(vocabView.date.slice(8, 10), 10) + "일 단어");
        $("vocabSub").textContent = dlabel + (data.theme ? " · " + data.theme : "") + (data.stage ? " · " + data.stage.replace(/^\d단계:\s*/, "") : "");
        html = data.items.map(function (v, i) {
          return '<div class="vitem" style="align-items:flex-start;"><div style="min-width:0; flex:1;">' +
            '<div><span class="vword">' + esc(v.word) + '</span>' + (v.read && v.read !== v.word ? '<span class="vread">' + esc(v.read) + '</span>' : '') + '</div>' +
            (v.kor ? '<div class="vkor">' + esc(v.kor) + '</div>' : '') +
            '<div class="vmean">' + esc(v.meaning || "") + '</div>' +
            (v.example ? '<div style="margin-top:7px; padding-top:7px; border-top:1px dashed var(--border); font-size:13px; line-height:1.5; cursor:pointer;" onclick="window.__speakVocab(' + i + ',1)">' + esc(v.example) + '<div style="font-size:12px; color:var(--sub);">' + esc(v.exampleKo || "") + '</div></div>' : '') +
            '</div><button type="button" class="vplay" onclick="window.__speakVocab(' + i + ',0)" aria-label="발음 듣기"></button></div>';
        }).join("");
        if (vocabView.error && vocabView.date === today) html = '<div class="panel warn">' + esc(vocabView.error) + '</div>' + html;
      } else {
        // 키가 없거나 생성 실패 → 기본 단어
        $("vocabSub").textContent = hasKey
          ? "오늘의 단어를 만들지 못했어요" + (vocabView.error ? " (" + vocabView.error + ")" : "") + " · 새로 만들기로 다시 시도"
          : "기본 단어 · 설정에서 Gemini 키를 등록하면 매일 새 단어가 나와요";
        html = info.vocab.map(function (v, i) {
          return '<div class="vitem"><div style="min-width:0;"><div><span class="vword">' + esc(v.word) + '</span>' +
            (v.read ? '<span class="vread">' + esc(v.read) + '</span>' : '') + '</div>' +
            (v.kor ? '<div class="vkor">' + esc(v.kor) + '</div>' : '') +
            '<div class="vmean">' + esc(v.meaning) + '</div></div>' +
            '<button type="button" class="vplay" onclick="window.__speakWord(' + i + ')" aria-label="발음 듣기"></button></div>';
        }).join("");
      }
      $("vocabListContainer").innerHTML = html;
    }
    window.__vocabDate = function (d) { vocabView.date = d; renderVocab(); };
    window.__regenVocab = function () {
      if (vocabView.loading) { toast("단어를 만드는 중이에요. 잠시만 기다려 주세요.", 1800); return; }
      vocabView.error = ""; vocabView.date = todayStr();
      generateVocab(currentLang, true);
      renderVocab();
      try { $("view-vocab").scrollTop = 0; } catch (e) {}
    };
    window.__speakVocab = function (i, ex) {
      var data = loadVocab(currentLang, vocabView.date);
      var v = data && data.items && data.items[i];
      if (v) speakText(ex ? v.example : v.word);
    };
    // 단어장·복습 카드 발음 듣기 (통화 기능과 별개)
    // 단어장·복습용 발음 듣기 (통화 기능과 별개)
    // 1) 휴대폰 음성(speechSynthesis) → 2) 기본 음성으로 재시도 → 3) 안 되면 Gemini 음성(TTS)으로 재생
    var ttsCache = {}, ttsAudio = null, speakSeq = 0, synthBroken = false;
    function speakText(text, langKey) {
      if (!text) return;
      var lk = LANGS[langKey] ? langKey : currentLang;
      if (isCalling) stopCall();
      var my = ++speakSeq;
      // 아이폰: '재생' 모드로 해야 무음 스위치가 켜져 있어도 소리가 나고 스피커로 나옴 (지금은 마이크를 안 쓰는 상태)
      setAudioSession("playback");
      try { if (ttsAudio) { ttsAudio.pause(); } } catch (e) {}
      var synth = window.speechSynthesis;
      // 오디오 장치는 버튼을 누른 이 순간에 깨워 둬야 나중에 소리가 남 (아이폰)
      getACtx();
      // 아이폰 크롬은 휴대폰 음성이 '재생 중'이라고 하면서 소리를 안 내는 경우가 있어 처음부터 Gemini 음성 사용
      // 휴대폰 음성이 한 번 안 됐으면 이후로는 바로 Gemini 음성 사용 (기다림 없이)
      if (!synth || synthBroken || (isIOS && getStore("steady_api_key", ""))) { geminiSpeak(text, my, lk); return; }
      var started = false;
      function attempt(useVoice, next) {
        if (my !== speakSeq) return;
        var u = new SpeechSynthesisUtterance(text);
        u.lang = LANGS[lk].code;
        u.rate = 0.85;
        u.volume = 1;
        if (useVoice) { var v = pickVoice(lk); if (v) u.voice = v; }
        u.onstart = function () { started = true; };
        u.onerror = function (e) { logSR("발음 듣기 오류: " + (e && e.error)); };
        var busy = false;
        try { busy = synth.speaking || synth.pending; } catch (e) {}
        function go() { try { synth.resume(); } catch (e) {} try { synth.speak(u); } catch (e) {} }
        if (busy) { try { synth.cancel(); } catch (e) {} setTimeout(go, 180); } else go();
        setTimeout(function () {
          if (my !== speakSeq || started) return;
          var going = false;
          try { going = synth.speaking && !synth.pending; } catch (e) {}
          if (going) return;
          try { synth.cancel(); } catch (e) {}
          next();
        }, 1500);
      }
      attempt(true, function () {
        logSR("발음 듣기: 기본 음성으로 재시도");
        attempt(false, function () {
          logSR("발음 듣기: Gemini 음성으로 전환");
          synthBroken = true;
          geminiSpeak(text, my, lk);
        });
      });
    }

    function pickTtsModel(key) {
      var saved = getStore("s365_tts_model", "");
      if (saved) return Promise.resolve([saved]);
      return fetch(API_BASE + "/models?pageSize=1000", { headers: { "x-goog-api-key": key } })
        .then(readRes)
        .then(function (res) {
          var names = ((res.j && res.j.models) || []).map(function (m) { return String(m.name).replace(/^models\//, ""); })
            .filter(function (n) { return /tts/i.test(n); });
          names.sort(function (a, b) {
            var va = parseFloat((a.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0, vb = parseFloat((b.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0;
            return (vb + (/flash/.test(b) ? 0.5 : 0)) - (va + (/flash/.test(a) ? 0.5 : 0));
          });
          if (names.indexOf("gemini-2.5-flash-preview-tts") === -1) names.push("gemini-2.5-flash-preview-tts");
          return names;
        })
        .catch(function () { return ["gemini-2.5-flash-preview-tts"]; });
    }
    function pcmToWavUrl(b64, rate) {
      var bin = atob(b64), n = bin.length;
      var buf = new ArrayBuffer(44 + n), dv = new DataView(buf), u8 = new Uint8Array(buf);
      function ws(o, str) { for (var q = 0; q < str.length; q++) dv.setUint8(o + q, str.charCodeAt(q)); }
      ws(0, "RIFF"); dv.setUint32(4, 36 + n, true); ws(8, "WAVE"); ws(12, "fmt ");
      dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
      ws(36, "data"); dv.setUint32(40, n, true);
      for (var i = 0; i < n; i++) u8[44 + i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
    }
    function playUrl(url, my) {
      if (my !== speakSeq) return;
      try {
        if (!ttsAudio) { ttsAudio = new Audio(); ttsAudio.setAttribute("playsinline", ""); }
        ttsAudio.src = url;
        var pr = ttsAudio.play();
        if (pr && pr.catch) pr.catch(function (e) {
          logSR("발음 재생 실패: " + (e && e.name));
          toast("소리를 재생하지 못했어요 · 재생 버튼을 한 번 더 눌러 주세요.", 3000);
        });
      } catch (e) {}
    }
    function playTtsPcm(f, rate, my) {
      if (my !== speakSeq) return;
      var ctx = getACtx();
      if (!ctx) { logSR("발음: 오디오 장치 없음"); return; }
      try {
        if (ttsAudio && ttsAudio._node) { try { ttsAudio._node.stop(); } catch (e) {} }
        var buf = ctx.createBuffer(1, f.length, rate);
        if (buf.copyToChannel) buf.copyToChannel(f, 0); else buf.getChannelData(0).set(f);
        var node = ctx.createBufferSource();
        node.buffer = buf;
        node.connect(ctx.destination);
        node.start(ctx.currentTime + 0.02);
        ttsAudio = ttsAudio || {};
        ttsAudio._node = node;
        logSR("발음 재생 (" + ctx.state + ")");
        if (ctx.state !== "running") { try { ctx.resume(); } catch (e) {} toast("소리가 안 나면 재생 버튼을 한 번 더 눌러 주세요", 2500); }
      } catch (e) { logSR("발음 재생 오류: " + (e && e.name)); }
    }
    function b64PcmToFloat(b64) {
      var bin = atob(b64), n = bin.length >> 1, f = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
        if (v >= 0x8000) v -= 0x10000;
        f[i] = v / 0x8000;
      }
      return f;
    }
    function geminiSpeak(text, my, langKey) {
      var lk = LANGS[langKey] ? langKey : currentLang;
      var cacheKey = "v2|" + lk + "|" + text;
      var hit = ttsCache[cacheKey];
      if (hit && hit.pcm) { playTtsPcm(hit.pcm, hit.rate, my); return; }
      if (hit) { playUrl(hit, my); return; }
      var key = getStore("steady_api_key", "");
      if (!key) { toast("이 휴대폰에서 발음이 재생되지 않아요. 무음 모드와 볼륨을 확인해 주세요.", 5000); return; }
      toast("발음을 불러오는 중… (처음 한 번만 1~3초)", 2500);
      var lang = LANGS[lk];
      pickTtsModel(key).then(function (models) {
        var i = 0, noLangCode = false;
        // 음성 모델은 받은 글자를 그대로 읽기 때문에, 영어 지시문 없이 '읽을 문장만' 보냄
        var say = String(text).trim();
        if (lk !== "en" && !/[。！？!?.…]$/.test(say)) say += "。";
        var langCode = { zh: "cmn-CN", ja: "ja-JP", en: "en-US" }[lk];
        function tryOne() {
          var model = models[i];
          var speech = { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } };
          if (!noLangCode && langCode) speech.languageCode = langCode;
          return fetch(API_BASE + "/models/" + encodeURIComponent(model) + ":generateContent", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: say }] }],
              generationConfig: { responseModalities: ["AUDIO"], speechConfig: speech }
            })
          }).then(readRes).then(function (res) {
            // 언어 코드 설정을 거부하면 빼고 다시
            if (!res.ok && res.status === 400 && !noLangCode && /language/i.test((res.j.error && res.j.error.message) || "")) { noLangCode = true; return tryOne(); }
            var c = res.j && res.j.candidates && res.j.candidates[0];
            var parts = (c && c.content && c.content.parts) || [];
            var audio = null;
            for (var k = 0; k < parts.length; k++) if (parts[k].inlineData && parts[k].inlineData.data) { audio = parts[k].inlineData; break; }
            if (!audio) {
              logSR("Gemini 음성 실패: " + model + " " + res.status + " " + ((res.j.error && res.j.error.message) || "").slice(0, 60));
              if (i < models.length - 1 && i < 3) { i++; return tryOne(); }
              throw new Error((res.j.error && res.j.error.message) || "음성 없음");
            }
            setStore("s365_tts_model", model);
            var rate = parseInt(((audio.mimeType || "").match(/rate=(\d+)/) || [0, 24000])[1], 10) || 24000;
            if (/wav|mpeg|mp3|ogg/i.test(audio.mimeType || "") || !getACtx()) {
              var url = /wav|mpeg|mp3|ogg/i.test(audio.mimeType || "") ? URL.createObjectURL(new Blob([Uint8Array.from(atob(audio.data), function (ch) { return ch.charCodeAt(0); })], { type: audio.mimeType })) : pcmToWavUrl(audio.data, rate);
              ttsCache[cacheKey] = url;
              playUrl(url, my);
            } else {
              var f = b64PcmToFloat(audio.data);
              ttsCache[cacheKey] = { pcm: f, rate: rate };
              playTtsPcm(f, rate, my);
            }
          });
        }
        return tryOne();
      }).catch(function (e) {
        logSR("발음 듣기 최종 실패: " + (e && e.message));
        toast("발음을 재생하지 못했어요 (" + String((e && e.message) || "").slice(0, 60) + ")", 4000);
      });
    }
    window.__speakWord = function (i) { var v = LANGS[currentLang].vocab[i]; if (v) speakText(v.word); };

    /* ---------------- 설정 ---------------- */
    var DIAG_CALLS_KEY = "s365_diag_calls";
    function loadCallDiag() { try { var a = JSON.parse(getStore(DIAG_CALLS_KEY, "[]")); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function recordCallDiag(entry) {
      try {
        var core = window.S365CallCore;
        var list = core ? core.pushCallDiag(loadCallDiag(), entry, 3) : loadCallDiag().concat([entry]).slice(-3);
        setStore(DIAG_CALLS_KEY, JSON.stringify(list));
      } catch (e) {}
    }
    function callDiagLines() {
      var core = window.S365CallCore;
      if (!core) return [];
      try { return core.formatCallDiag(loadCallDiag()); } catch (e) { return []; }
    }
    function renderDiag() {
      var secure = window.isSecureContext || location.protocol === "https:" || location.hostname === "localhost";
      var sr = !!getSR(), tts = "speechSynthesis" in window;
      var lines = [];
      lines.push("음성인식: <b>" + (sr ? "지원 " : "미지원 ") + "</b> · 음성출력: <b>" + (tts ? "지원 " : "미지원 ") + "</b>");
      lines.push("보안 연결(HTTPS): <b>" + (secure ? "OK " : "아님 · 마이크가 막힐 수 있어요") + "</b>");
      if (inAppBrowser()) lines.push("<b>앱 내 브라우저</b>로 열려 있어요. 크롬/사파리로 열어야 음성인식이 됩니다.");
      if (!sr) lines.push("안드로이드는 <b>크롬</b>, 아이폰은 <b>사파리</b>에서 열어주세요.");
      if (srLog.length) lines.push("<span style='font-size:11px'>최근 음성인식 기록: " + srLog.slice(-8).map(esc).join(" · ") + "</span>");
      lines.push("<span style='font-size:11px'>최근 통화 기록: " + callDiagLines().map(esc).join(" · ") + "</span>");
      $("diagBox").innerHTML = lines.join("<br>");
    }
    function renderSettings() {
      $("darkToggle").checked = darkMode;
      $("autoToggle").checked = autoSend;
      $("tapToggle").checked = tapMode;
      $("liveToggle").checked = getStore("s365_live", "1") === "1";
      $("kbdToggle").checked = kbdMode();
      $("sttToggle").checked = sttMode() === "ai";
      $("rateRange").value = baseRate;
      $("rateLabel").textContent = "×" + baseRate.toFixed(2);
      renderProvider(getProvider());
      renderTrialCard();
      renderSwatches();
      renderDiag();
      if ($("validShortToggle")) $("validShortToggle").checked = getStore("s365_valid_short", "0") === "1";
      if ($("validSecDesc")) $("validSecDesc").textContent = validSecTarget() === 60 ? "테스트 모드 · 60초 이상이면 유효 회차로 셉니다." : "10분 이상 대화해야 유효 회차 1회로 셉니다.";
      if ($("korRulePill")) $("korRulePill").textContent = korVisible() ? "표시" : "숨김";
      if ($("memRuleDesc")) {
        var mm = loadMemory(currentLang);
        $("memRuleDesc").textContent = hasMemory(currentLang)
          ? ("기억 중 · " + mm.calls + "회 통화 · 최근 주제 " + (mm.recent_topics[0] || "-"))
          : "지난 통화의 목표·약점을 기억해 이어가요.";
      }
    }
    window.__setRate = function (v) {
      baseRate = parseFloat(v) || 0.95;
      setStore("s365_rate", String(baseRate));
      setStore("s365_rate_user", "1");   // 직접 만졌으니 레벨을 바꿔도 이 속도를 지킵니다
      $("rateLabel").textContent = "×" + baseRate.toFixed(2);
    };
    window.__copyDiag = function () {
      var lines = [
        "[Study365 진단] 버전 " + APP_VERSION + " · " + new Date().toLocaleString("ko-KR"),
        "UA: " + navigator.userAgent,
        "iOS:" + isIOS + " 언어:" + currentLang + " AI:" + getProvider() + (hasApiKey() ? "(키 있음)" : "(키 없음)") +
          " 모델:" + (getStore(getProvider() === "claude" ? "s365_claude_model" : "s365_model", "") || "-") +
          " 실시간:" + (liveMode() ? "켜짐" : ((LV && LV.failed()) || liveFailed ? "실패" : "꺼짐")) + (getStore("s365_live_model", "") ? "(" + getStore("s365_live_model", "") + ")" : "") + " 인식:" + sttMode() + " 눌러말하기:" + tapMode + " 자동전송:" + autoSend + " 빠른모드:" + speedMode() + " 레벨:" + profIdx() + "/" + maxLevel() + "(" + profName() + ")" + " 속도:" + baseRate,
        "상태:" + phase + " 통화중:" + isCalling + " 대화수:" + userTurnCount() + " 마지막오류:" + (lastAIError || "-"),
        "실시간 상태:" + (LV ? LV.state() + " · 경로:" + (LV.path() || "-") : "-"),
        "최근 통화 기록(최대 3회):"
      ].concat(callDiagLines()).concat(["기록:"]).concat(srLog);
      var text = lines.join("\n");
      function ok() { toast("진단 정보를 복사했어요. Claude 대화창에 붙여넣어 주세요.", 3000); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok).catch(function () { fallback(); });
      else fallback();
      function fallback() {
        var ta = $("studyCardText"); var keep = ta.value; ta.value = text; ta.select();
        try { document.execCommand("copy"); ok(); } catch (e) { toast("복사에 실패했어요"); }
        ta.value = keep;
      }
    };
    window.__setStt = function (on) {
      setStore("s365_stt3", on ? "ai" : "browser");
      toast(on ? (getProvider() === "gemini" && providerKey() ? "Gemini가 녹음을 듣고 알아들어요" : "AI 음성인식은 Gemini 키를 등록해야 동작해요") : "브라우저 음성인식을 사용해요", 2800);
    };
    window.__setKbd = function (on) {
      setStore("s365_kbd2", on ? "1" : "0");
      toast(on ? "가운데 버튼을 누르면 키보드가 열려요. 키보드 받아쓰기로 말해 보세요" : "앱 음성인식을 사용해요", 3000);
    };
    window.__setLive = function (on) {
      setStore("s365_live", on ? "1" : "0");
      liveFailed = false;
      if (LV) LV.resetFail();
      if (isCalling) stopCall();
      toast(on ? "다음 통화부터 실시간 통화로 연결해요" : "기존 방식(말하고 → 기다리기)으로 통화해요", 2500);
    };
    window.__setTap = function (on) {
      tapMode = !!on;
      setStore("s365_tap", tapMode ? "1" : "0");
      toast(tapMode ? "코치 말이 끝나면 가운데 버튼을 눌러 말하세요" : "코치 말이 끝나면 마이크가 자동으로 켜져요", 2500);
    };
    window.__setAuto = function (on) {
      autoSend = !!on;
      setStore("s365_auto", autoSend ? "1" : "0");
      if (phase === "listen") setPhase("listen");
    };
    var uiProvider = "gemini";
    function renderProvider(p) {
      uiProvider = p;
      $("prov-claude").classList.toggle("sel", p === "claude");
      $("prov-gemini").classList.toggle("sel", p === "gemini");
      $("providerDesc").innerHTML = PROV[p].desc;
      $("apiKeyInput").placeholder = PROV[p].ph;
      $("apiKeyInput").value = getStore(PROV[p].keyStore, "");
      $("modelInput").value = getStore(PROV[p].modelStore, "");
      $("modelInput").placeholder = p === "claude" ? "모델 (비워두면 claude-haiku-5-5)" : "모델 (비워두면 자동 선택 · 추천)";
      $("speedRow").style.display = p === "gemini" ? "flex" : "none";
      $("speedToggle").checked = speedMode();
      $("apiTestResult").innerHTML = "";
    }
    window.__setSpeed = function (on) {
      setStore("s365_speed", on ? "1" : "0");
      if (on && !/lite/.test(getStore("s365_model", ""))) { setStore("s365_model", ""); $("modelInput").value = ""; }
      toast(on ? "빠른 응답 모드: [연결 테스트]를 한 번 눌러 빠른 모델로 맞춰 주세요." : "기본 모드: 조금 느리지만 더 똑똑한 모델을 사용해요.", 3500);
    };
    window.__setProvider = function (p) {
      renderProvider(p);
      setStore("s365_provider", p);
      refreshRole();
      if (!isCalling) setPhase("idle");
    };
    window.__saveApi = function () {
      var k = $("apiKeyInput").value.trim().replace(/\s+/g, "");
      setStore(PROV[uiProvider].keyStore, k);
      setStore(PROV[uiProvider].modelStore, $("modelInput").value.trim());
      setStore("s365_provider", uiProvider);
      toast(k ? "연결됐어요 · 이제 코치가 내 말에 맞춰 답해요." : "키가 비어 있어요 · 연습 모드로 계속할 수 있어요.");
      refreshRole();
      if (!isCalling) setPhase("idle");
    };
    function authTip(status, msg) {
      msg = msg || "";
      if (status === 400 && /API key/i.test(msg)) return "키가 잘못됐어요. AI Studio에서 키를 다시 복사해 주세요(앞뒤 공백 주의).";
      if (status === 401) return "구글이 이 키를 인증하지 못했어요. AI Studio(aistudio.google.com/apikey)에서 키를 새로 만들어 보세요. 새 AQ 형식 키에서 구글 쪽 오류로 이런 경우가 보고되고 있어요.";
      if (status === 403) return "이 키에 Gemini API 권한이 없거나 사용 제한이 걸려 있어요. AI Studio에서 새 키를 만들어 보세요.";
      if (status === 429) return "무료 사용량 한도를 넘었어요. 1~2분 뒤 다시 해 보세요.";
      if (/location/i.test(msg)) return "현재 접속 지역에서 사용이 막혀 있어요(VPN 확인).";
      return "";
    }
    function testClaude() {
      var out = $("apiTestResult");
      var k = $("apiKeyInput").value.trim().replace(/\s+/g, "");
      var typed = $("modelInput").value.trim();
      if (!k) { out.innerHTML = "<b>Claude API 키를 입력해 주세요.</b>"; return; }
      $("apiKeyInput").value = k;
      out.innerHTML = "Claude 연결 테스트 중...";
      var t0 = Date.now();
      callClaude(k, "", [{ role: "user", content: "Reply with just: OK" }], 20, typed)
      .then(function (res) {
        var sec = ((Date.now() - t0) / 1000).toFixed(1);
        if (res.ok && !res.j.error) {
          setStore("s365_claude_key", k);
          setStore("s365_claude_model", res.model);
          setStore("s365_provider", "claude");
          $("modelInput").value = res.model;
          refreshRole();
          if (!isCalling) setPhase("idle");
          out.innerHTML = "<b>Claude 연결 성공! 키를 저장했어요.</b><br>모델: <b>" + esc(res.model) + "</b> · 응답 " + sec + "초 · \"" + esc(claudeText(res)) + "\"<br>이제 Claude가 답변에 맞춰 대화합니다.";
        } else {
          var log = res.attempts.map(function (a) { return "· " + esc(a.model) + " → " + a.status + " " + esc(String(a.msg).slice(0, 140)); }).join("<br>");
          var tip = "";
          if (res.status === 401) tip = "키를 다시 복사해 주세요. console.anthropic.com → API Keys에서 새로 만들 수 있어요.";
          else if (/credit balance/i.test((res.j.error || {}).message || "")) tip = "console.anthropic.com → Billing에서 크레딧을 충전해야 사용할 수 있어요.";
          out.innerHTML = "<b>" + esc(claudeErrMsg(res)) + "</b><br>" + log + (tip ? "<br>" + tip : "");
        }
      })
      .catch(function (err) {
        out.innerHTML = "<b>Claude 서버에 연결 자체가 안 돼요</b> (" + esc(err && err.message) + ")<br>인터넷, 회사 방화벽/보안 프로그램, 광고 차단기를 확인해 주세요.";
      });
    }

    window.__testApi = function () {
      if (uiProvider === "claude") { testClaude(); return; }
      var out = $("apiTestResult");
      var k = $("apiKeyInput").value.trim().replace(/\s+/g, "");
      var typed = $("modelInput").value.trim();
      if (!k) { out.innerHTML = "<b>API 키를 입력해 주세요.</b>"; return; }
      $("apiKeyInput").value = k;
      out.innerHTML = "1/2 이 키로 쓸 수 있는 모델 목록을 확인하는 중...";

      listModels(k).then(function (lr) {
        if (!lr.ok || lr.j.error) {
          var e = lr.j.error || {};
          var tip = authTip(lr.status, e.message);
          out.innerHTML = "<b>키 확인 실패 (HTTP " + lr.status + (e.status ? " · " + esc(e.status) : "") + ")</b><br>" + esc(e.message || "알 수 없는 오류") + "<br>" + (tip || "모델 문제가 아니라 키 문제예요. AI Studio에서 키를 새로 만들어 보세요.");
          return;
        }
        var ms = lr.models || [];
        $("modelList").innerHTML = ms.map(function (m) { return '<option value="' + esc(m) + '">'; }).join("");
        if (!ms.length) {
          out.innerHTML = "<b>키는 정상인데 대화용 모델이 하나도 없어요.</b><br>AI Studio에서 새 프로젝트로 키를 다시 만들어 보세요.";
          return;
        }
        if (speedMode() && typed && !/lite/.test(typed)) typed = "";
        if (speedMode() && !typed) setStore("s365_model", "");
        var pref = typed || (speedMode() ? (ms.filter(function (m) { return /lite/.test(m); })[0] || ms[0]) : ms[0]);
        out.innerHTML = "2/2 모델 " + ms.length + "개 확인됨 → 대화 테스트 중... (" + esc(pref) + ")";
        var t0 = Date.now();
        callGemini(k, { contents: [{ role: "user", parts: [{ text: "Reply with just: OK" }] }] }, {}, pref, 8)
        .then(function (res) {
          if (res.ok && !res.j.error) {
            var c = res.j.candidates && res.j.candidates[0];
            var t = c && c.content && c.content.parts && c.content.parts[0] && c.content.parts[0].text;
            setStore("steady_api_key", k);
            setStore("s365_model", res.model);
            setStore("s365_provider", "gemini");
            $("modelInput").value = res.model;
            refreshRole();
            if (!isCalling) setPhase("idle");
            out.innerHTML = "<b>연결 성공! 키와 모델을 저장했어요.</b><br>사용 모델: <b>" + esc(res.model) + "</b> · 응답 " + ((Date.now() - t0) / 1000).toFixed(1) + "초 · " + esc(t || "(빈 응답)") + "<br>이제 답변 내용에 맞춰 AI가 대화합니다.";
          } else {
            var e2 = res.j.error || {};
            var log = res.attempts.map(function (a) { return "· " + esc(a.model) + " → " + a.status + " " + esc(String(a.msg).slice(0, 120)); }).join("<br>");
            out.innerHTML = "<b>대화 테스트 실패</b><br>" + log + (authTip(res.status, e2.message) ? "<br>" + authTip(res.status, e2.message) : "<br>이 화면을 캡처해서 보내주세요.");
          }
        });
      }).catch(function (err) {
        out.innerHTML = "<b>구글 서버에 연결 자체가 안 돼요</b> (" + esc(err && err.message) + ")<br>인터넷 연결, 회사 방화벽/보안 프로그램, 광고 차단기를 확인해 주세요. 앱 안 미리보기(카톡·파일 앱)로 열었다면 크롬/사파리로 열어주세요.";
      });
    };

    window.__clearApi = function () {
      setStore(PROV[uiProvider].keyStore, "");
      $("apiKeyInput").value = "";
      toast("연결을 해제했어요 · 연습 모드로 계속할 수 있어요.");
      refreshRole();
      if (!isCalling) setPhase("idle");
    };

    // =========================================================================
    // v9: 기기 간 클라우드 동기화 (아이폰 ↔ PC 웹)
    //   · 구분값은 구글 계정 이메일 하나. [Google 로그인] 한 번이면 그 계정으로 묶입니다.
    //   · 클라이언트 ID 발급 없이 바로 로그인만 하면 됩니다.
    //   · 서버(Cloudflare Worker + D1)가 구글 토큰으로 본인임을 확인한 뒤에만 주고받습니다.
    // =========================================================================
    var CLOUD_SYNC_APP = "study365";
    var CLOUD_SYNC_CLIENT_ID = "101735770554-q5t58ta2g67m2hja67ihq5vt8766q5qf.apps.googleusercontent.com";
    var CLOUD_SYNC_TOKEN_KEY = "study365_sync_token_v1";
    var CLOUD_SYNC_KEY_PREFIXES = ["s365_", "steady_"];
    var CLOUD_SYNC_KEY_SKIP = ["study365_seen_version", "s365_sync_token_v1", "s365_auth_session_v1", "steady_api_key", "s365_claude_key", "s365_diag_calls"];

    var studySync = null;
    var studySyncState = { state: "idle" };
    var studySyncToken = { token: "", expires: 0 };

    // 학습 기록·설정은 s365_·steady_ 로 시작하는 키에 나뉘어 저장됩니다(언어·단계별 포함).
    function studySyncKeys() {
      var out = [];
      try {
        for (var i = 0; i < window.localStorage.length; i++) {
          var k = window.localStorage.key(i);
          if (!k) continue;
          if (CLOUD_SYNC_KEY_SKIP.indexOf(k) !== -1) continue;
          var hit = false;
          for (var j = 0; j < CLOUD_SYNC_KEY_PREFIXES.length; j++) {
            if (k.indexOf(CLOUD_SYNC_KEY_PREFIXES[j]) === 0) { hit = true; break; }
          }
          if (hit) out.push(k);
        }
      } catch (e) {}
      return out;
    }

    function loadStudySyncToken() {
      try {
        var raw = getStore(CLOUD_SYNC_TOKEN_KEY, "");
        var parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed.token === "string") {
          studySyncToken = { token: parsed.token, expires: Number(parsed.expires) || 0 };
        }
      } catch (e) { studySyncToken = { token: "", expires: 0 }; }
      return studySyncToken;
    }

    function saveStudySyncToken(token, expiresIn) {
      studySyncToken = { token: String(token || ""), expires: Date.now() + (Number(expiresIn) || 3600) * 1000 };
      try { setStore(CLOUD_SYNC_TOKEN_KEY, JSON.stringify(studySyncToken)); } catch (e) {}
    }

    function clearStudySyncToken() {
      studySyncToken = { token: "", expires: 0 };
      try { window.localStorage.removeItem(CLOUD_SYNC_TOKEN_KEY); } catch (e) {}
    }

    function loadStudyGsi() {
      if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
      if (studyGsiLoading) return studyGsiLoading;
      studyGsiLoading = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        s.onload = resolve;
        s.onerror = function () {
          studyGsiLoading = null;
          reject(new Error("구글 로그인 기능을 불러오지 못했습니다."));
        };
        document.head.appendChild(s);
      });
      return studyGsiLoading;
    }
    var studyGsiLoading = null;

    function requestStudySyncToken() {
      return loadStudyGsi().then(function () {
        return new Promise(function (resolve, reject) {
          var settled = false;
          var client;
          try {
            client = google.accounts.oauth2.initTokenClient({
              client_id: CLOUD_SYNC_CLIENT_ID,
              scope: "openid email profile",
              prompt: "consent",
              callback: function (resp) {
                if (settled) return;
                settled = true;
                if (!resp || !resp.access_token) { reject(new Error("login_failed")); return; }
                saveStudySyncToken(resp.access_token, resp.expires_in);
                resolve(resp.access_token);
              },
              error_callback: function (e) {
                if (settled) return;
                settled = true;
                reject(new Error((e && e.type) || "login_closed"));
              }
            });
          } catch (e) { reject(e); return; }
          try { client.requestAccessToken(); } catch (e) { reject(e); }
        });
      });
    }

    function studySyncAccessToken() {
      // 로그인 세션(hns_)이 있으면 그걸로 워커를 부릅니다. 구글 액세스 토큰은 없을 때만 씁니다.
      var sso = s365AuthToken();
      if (sso) return Promise.resolve(sso);
      var t = studySyncToken && studySyncToken.token;
      if (t && Date.now() < Number(studySyncToken.expires || 0) - 30000) return Promise.resolve(t);
      return Promise.resolve("");
    }

    function studySyncStateText() {
      var st = studySyncState || {};
      var name = st.state || "idle";
      if (name === "pushing") return "이 기기의 학습 기록을 올리는 중...";
      if (name === "synced") return "방금까지 모두 맞춰 두었습니다.";
      if (name === "pulled") return "다른 기기의 최신 학습 기록을 받아 왔습니다.";
      if (name === "unchanged") return "이미 최신입니다.";
      if (name === "too_large") return "저장할 기록이 너무 큽니다. 오래된 회차 리포트를 정리한 뒤 다시 시도해 주세요.";
      if (name === "error") {
        var code = String(st.error || "error");
        if (code === "no_google_token") return "구글 로그인이 필요합니다. 아래 Google 로그인을 눌러 주세요.";
        return "동기화하지 못했습니다(" + code + "). 잠시 뒤 다시 시도합니다.";
      }
      if (name === "disconnected") return "이 기기는 동기화에서 뺐습니다.";
      return "앱을 열 때 자동으로 맞추고, 바뀌면 바로 올립니다.";
    }

    function renderStudySyncCard() {
      var body = $("cloudSyncBody");
      if (!body) return;
      var badge = $("cloudSyncBadge");
      var st = studySyncState || {};
      var hasToken = !!(studySyncToken && studySyncToken.token && Date.now() < Number(studySyncToken.expires || 0));
      var account = (studySync && studySync.meta && studySync.meta.account) || "";
      if (badge) {
        badge.textContent = st.state === "error" ? "확인 필요" : (hasToken ? "연결됨" : "미연결");
        badge.style.color = st.state === "error" ? "#be123c" : (hasToken ? "var(--accent-dark)" : "var(--sub)");
      }
      body.innerHTML = "";
      var note = document.createElement("div");
      note.style.cssText = "font-size:12px; color:var(--sub); line-height:1.5;";
      note.textContent = account
        ? account + " 계정으로 동기화합니다. 같은 구글 계정으로 폰·PC 어디서든 열면 레벨·회차·리포트·학습 메모리가 그대로 이어집니다."
        : "구글 로그인 한 번이면 폰과 PC가 같은 레벨·회차·리포트·학습 메모리로 이어집니다. 클라이언트 ID 발급도, 동기화 코드 입력도 필요 없습니다.";
      body.appendChild(note);

      var line = document.createElement("div");
      line.style.cssText = "font-size:12px; color:var(--sub); line-height:1.5; margin-top:6px;";
      line.textContent = studySyncStateText();
      body.appendChild(line);

      var row = document.createElement("div");
      row.style.cssText = "display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;";

      var login = document.createElement("button");
      login.type = "button";
      login.className = "btn";
      login.style.cssText = "width:auto; margin:0; padding:8px 14px;";
      login.textContent = hasToken ? "Google 계정 다시 연결" : "Google 로그인";
      login.onclick = function () { studySyncConnect(); };
      row.appendChild(login);

      var now = document.createElement("button");
      now.type = "button";
      now.className = "btn ghost";
      now.style.cssText = "width:auto; margin:0; padding:8px 14px;";
      now.textContent = "지금 동기화";
      now.onclick = function () { studySyncNow(); };
      row.appendChild(now);

      if (hasToken) {
        var off = document.createElement("button");
        off.type = "button";
        off.className = "btn ghost";
        off.style.cssText = "width:auto; margin:0; padding:8px 14px;";
        off.textContent = "이 기기 연결 끊기";
        off.onclick = function () { studySyncDisconnect(); };
        row.appendChild(off);
      }
      body.appendChild(row);
    }

    function studySyncConnect() {
      requestStudySyncToken().then(function () {
        toast("구글 계정으로 기기 간 동기화를 시작합니다.", 3000);
        renderStudySyncCard();
        return studySyncBoot();
      }).catch(function (err) {
        toast("구글 로그인을 마치지 못했어요. (" + String((err && err.message) || err) + ")", 4000);
        renderStudySyncCard();
      });
    }

    function studySyncBoot() {
      if (!studySync) return Promise.resolve(studySyncState);
      return studySyncAccessToken().then(function (token) {
        if (!token) {
          studySyncState = { state: "error", error: "no_google_token" };
          renderStudySyncCard();
          return studySyncState;
        }
        return studySync.boot().then(function (state) {
          renderStudySyncCard();
          return state;
        });
      });
    }

    function studySyncNow() {
      if (!studySync) return;
      studySyncAccessToken().then(function (token) {
        if (!token) { toast("먼저 [Google 로그인]을 눌러 주세요.", 3000); return; }
        toast("기기 간 동기화를 확인합니다.", 2500);
        return studySync.flush().then(function () { renderStudySyncCard(); });
      });
    }

    function studySyncDisconnect() {
      if (!studySync) return;
      studySync.disconnect();
      clearStudySyncToken();
      studySyncState = { state: "disconnected" };
      renderStudySyncCard();
      toast("이 기기를 동기화에서 뺐어요. 다른 기기의 기록은 그대로 남아 있습니다.", 3500);
    }

    function initStudyCloudSync() {
      loadStudySyncToken();
      if (typeof window.CloudSync === "undefined" || !window.CloudSync || typeof window.CloudSync.create !== "function") {
        renderStudySyncCard();
        return;
      }
      try {
        studySync = window.CloudSync.create({
          app: CLOUD_SYNC_APP,
          keys: studySyncKeys,
          debounceMs: 2500,
          getToken: studySyncAccessToken,
          onStatus: function (state) { studySyncState = state || {}; try { renderStudySyncCard(); } catch (e) {} },
          onError: function (err) { studySyncState = { state: "error", error: String((err && (err.code || err.message)) || err) }; },
          onApplied: function (remote) {
            var stamp = String((remote && remote.updated_at) || "");
            var done = "";
            try { done = String(sessionStorage.getItem("study365_sync_applied") || ""); } catch (e) { done = ""; }
            if (stamp && done === stamp) return;
            try { sessionStorage.setItem("study365_sync_applied", stamp); } catch (e) {}
            toast("다른 기기의 최신 학습 기록을 받아 왔어요. 화면을 새로 고칩니다.", 3000);
            setTimeout(function () { try { location.reload(); } catch (e) {} }, 800);
          }
        });
      } catch (e) {
        if (window.console && console.warn) console.warn("v9 동기화 초기화 실패:", e);
      }
      renderStudySyncCard();
      if (studySyncToken.token) {
        setTimeout(function () { studySyncBoot(); }, 1200);
      }
    }

    /* ---------------- v10: 어드민 원격 설정 · 개선 의견 ---------------- */
    // 어드민(https://yoonlab-app.github.io/hands/admin.html)에서 앱 메뉴·공지를 바꾸면
    // 앱을 열 때 조용히 읽어 반영합니다. 실패하면 아무것도 바꾸지 않습니다.
    var S365_ADMIN_API = "https://yoonlab-oauth.kaiserjinta.workers.dev";
    var S365_REMOTE_BANNER_DISMISS = "s365_remote_banner_dismissed_v10";

    function applyRemoteConfig(cfg) {
      if (!cfg || typeof cfg !== "object") return;
      var hidden = Array.isArray(cfg.hidden_menus) ? cfg.hidden_menus : [];
      var menuIds = ["levels", "review", "vocab"];
      menuIds.forEach(function (id) {
        var side = $("nav-" + id);
        if (side) side.style.display = hidden.indexOf(id) !== -1 ? "none" : "";
        var tab = $("tabbtn-" + id);
        if (tab) tab.style.display = hidden.indexOf(id) !== -1 ? "none" : "";
      });
      applyRemoteBanner(cfg.banner);
    }

    function applyRemoteBanner(banner) {
      var box = $("remoteBanner");
      var textEl = $("remoteBannerText");
      var linkEl = $("remoteBannerLink");
      if (!box || !textEl) return;
      var text = String((banner && banner.text) || "").trim();
      if (!banner || banner.enabled !== true || !text) { box.style.display = "none"; return; }
      var dismissed = "";
      try { dismissed = sessionStorage.getItem(S365_REMOTE_BANNER_DISMISS) || ""; } catch (e) { dismissed = ""; }
      if (dismissed === text) { box.style.display = "none"; return; }
      textEl.textContent = text;
      var link = String(banner.link || "").trim();
      if (linkEl) {
        if (/^https?:\/\//i.test(link)) linkEl.setAttribute("href", link);
        else linkEl.removeAttribute("href");
      }
      box.style.display = "flex";
    }

    function loadRemoteConfig() {
      try {
        fetch(S365_ADMIN_API + "/api/config?app=study365", { cache: "no-store" })
          .then(function (res) { return res.ok ? res.json() : null; })
          .then(function (data) { if (data && data.config) applyRemoteConfig(data.config); })
          .catch(function () { /* 기본값으로 그대로 동작 */ });
      } catch (e) { /* 무시 */ }
    }

    window.__dismissRemoteBanner = function () {
      var textEl = $("remoteBannerText");
      try { sessionStorage.setItem(S365_REMOTE_BANNER_DISMISS, String((textEl && textEl.textContent) || "")); } catch (e) {}
      var box = $("remoteBanner");
      if (box) box.style.display = "none";
    };

    window.__openFeedback = function () {
      var sheet = $("feedbackSheet");
      if (!sheet) return;
      var emailEl = $("feedbackEmail");
      if (emailEl && !emailEl.value) {
        try {
          var acc = (studySync && studySync.meta && studySync.meta.account) || "";
          if (acc) emailEl.value = acc;
        } catch (e) { /* 무시 */ }
      }
      sheet.classList.add("show");
      setTimeout(function () { var m = $("feedbackMessage"); if (m) { try { m.focus(); } catch (e) {} } }, 80);
    };

    window.__closeFeedback = function () {
      var sheet = $("feedbackSheet");
      if (sheet) sheet.classList.remove("show");
    };

    window.__sendFeedback = function () {
      var msgEl = $("feedbackMessage");
      var message = String((msgEl && msgEl.value) || "").trim();
      if (!message) { toast("보낼 의견을 먼저 적어 주세요", 2600); if (msgEl) { try { msgEl.focus(); } catch (e) {} } return; }
      var btn = $("feedbackSendBtn");
      var catEl = $("feedbackCategory");
      var nameEl = $("feedbackName");
      var emailEl = $("feedbackEmail");
      var payload = {
        app_name: "study365",
        message: message,
        category: String((catEl && catEl.value) || "불편"),
        name: String((nameEl && nameEl.value) || "").trim(),
        email: String((emailEl && emailEl.value) || "").trim()
      };
      if (btn) { btn.disabled = true; btn.textContent = "보내는 중"; }
      fetch(S365_ADMIN_API + "/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok || !body.ok) throw new Error((body && body.error) || ("HTTP " + res.status));
          return body;
        });
      }).then(function () {
        if (msgEl) msgEl.value = "";
        window.__closeFeedback();
        toast("의견이 전달되었습니다. 감사합니다!", 3000);
      }).catch(function (err) {
        var reason = String((err && err.message) || "");
        toast(reason === "rate_limited" ? "오늘 보낸 의견이 많아요. 잠시 뒤에 다시 보내 주세요." : "보내지 못했어요. 잠시 뒤 다시 시도해 주세요.", 3200);
      }).then(function () {
        if (btn) { btn.disabled = false; btn.textContent = "의견 보내기"; }
      });
    };

    /* =====================================================================
       v12 · 💼 직장인 / 🐥 키즈 모드
       ① 첫 화면 모드 스위치 + 오늘의 추천 상황 카드 3개
       ② 🎯 1분 레벨 테스트 (4턴 → 초급/중급/고급 진단 · 추천 단계 자동 저장)
       ③ 모드별 코치 말투·속도·힌트
       ④ 통화 후 성적표 + 3줄 복습 카드 (다음 방문 때 첫 화면에서 바로 복습)
       저장 키는 모두 s365_ 로 시작해서 기존 D1 동기화(CLOUD_SYNC_KEY_PREFIXES)에 그대로 실립니다.
    ===================================================================== */
    var MODE_KEY = "s365_user_mode";
    var FEYN_KEY = "s365_feynman";
    // v12 는 직장인/키즈를 다크 모드와 같은 키(s365_mode)에 저장해서 서로 덮어썼습니다 → 새 키로 옮깁니다
    (function migrateUserMode() {
      var old = getStore("s365_mode", "");
      if (old === "kids" || old === "work") {
        if (!getStore("s365_user_mode", "")) setStore("s365_user_mode", old);
        setStore("s365_mode", "light");
      }
    })();
    var REVIEW_CARDS_KEY = "s365_review_cards";
    var STICKER_KEY = "s365_kids_stickers";
    var LT_TURNS = 4, LT_SECONDS = 60;
    var levelTest = null;   // { active, lang, mode, answers: [{q, a}], started }

    function userMode() { return getStore("s365_user_mode", "work") === "kids" ? "kids" : "work"; }
    // 레벨(단계)은 직장인·키즈를 따로 저장합니다. 직장인은 예전 키 그대로라 기존 기록·동기화가 이어집니다.
    function profKey(lang, mode) { return ((mode || userMode()) === "kids" ? "s365_prof_kids_" : "s365_prof_") + (lang || currentLang); }
    function levelTestKey(lang, mode) { return ((mode || userMode()) === "kids" ? "s365_leveltest_kids_" : "s365_leveltest_") + (lang || currentLang); }
    function isKids() { return userMode() === "kids"; }
    function levelTestOn() { return !!(levelTest && levelTest.active); }
    // 🧠 파인만 설명 연습 · 켜면 코치가 쉽게 설명하고 내 말로 다시 설명하게 합니다 (기기 간 동기화에 실림)
    function feynmanOn() { return getStore(FEYN_KEY, "") === "1"; }
    function setFeynman(on) { setStore(FEYN_KEY, on ? "1" : "0"); }

    // 직장인: 실전 5분 상황 · x = 상황에 맞는 자연스러운 한 줄 표현(언어별)
    var WORK_SITUATIONS = [
      { e: "💼", n: "비즈니스 미팅 첫 5분", d: "인사·소개·안건까지 첫 미팅을 매끄럽게.",
        h: "Role-play the first 5 minutes of a business meeting with a new partner: greetings, introductions and setting the agenda. You are the partner.",
        x: { en: { t: "Thanks for making the time today. Shall we start with quick introductions?", ko: "오늘 시간 내 주셔서 감사합니다. 간단히 소개부터 할까요?" },
             zh: { t: "感谢您今天抽出时间，我们先简单介绍一下吧？", ko: "오늘 시간 내 주셔서 감사합니다. 간단히 소개부터 할까요?" },
             ja: { t: "本日はお時間をいただきありがとうございます。まず簡単に自己紹介させてください。", ko: "오늘 시간 내 주셔서 감사합니다. 먼저 간단히 소개드릴게요." } } },
      { e: "☕", n: "회의 전 스몰토크", d: "날씨·주말·이동 이야기로 분위기 풀기.",
        h: "Role-play small talk with a client in the few minutes before a meeting starts: weather, the trip over, weekend plans. Keep it light and natural.",
        x: { en: { t: "How was your trip over here? I hope traffic wasn't too bad.", ko: "오시는 길은 괜찮으셨어요? 차가 많이 막히진 않았길 바라요." },
             zh: { t: "您过来的路上还顺利吗？没怎么堵车吧？", ko: "오시는 길은 괜찮으셨어요? 차는 많이 안 막혔죠?" },
             ja: { t: "こちらまでの道は混んでいませんでしたか？", ko: "여기까지 오시는 길은 막히지 않았나요?" } } },
      { e: "✈️", n: "해외 출장 · 공항/호텔", d: "체크인부터 거래처 가는 택시까지.",
        h: "Role-play a business trip abroad: hotel check-in with a small problem, then asking for a taxi to the client's office. You are the hotel clerk, then the taxi driver.",
        x: { en: { t: "I have a reservation under Kim, checking in for three nights.", ko: "김으로 3박 예약했어요. 체크인할게요." },
             zh: { t: "我用金的名字预订了三个晚上，现在办入住。", ko: "김으로 3박 예약했어요. 체크인할게요." },
             ja: { t: "キムの名前で三泊予約しています。チェックインをお願いします。", ko: "김으로 3박 예약했어요. 체크인 부탁드려요." } } },
      { e: "📞", n: "거래처 전화 · 일정 조율", d: "미팅 날짜를 정중하게 바꾸기.",
        h: "Role-play a phone call with a client to reschedule a meeting: propose new times, confirm details and wrap up politely.",
        x: { en: { t: "Would it be possible to move our meeting to Thursday afternoon?", ko: "미팅을 목요일 오후로 옮길 수 있을까요?" },
             zh: { t: "我们的会议能不能改到星期四下午？", ko: "회의를 목요일 오후로 바꿀 수 있을까요?" },
             ja: { t: "打ち合わせを木曜日の午後に変更していただけますか？", ko: "미팅을 목요일 오후로 바꿔 주실 수 있나요?" } } },
      { e: "📊", n: "30초 업무 보고", d: "상사에게 진행 상황을 짧고 정확하게.",
        h: "Role-play a quick status update to the learner's manager: the learner reports progress, a risk and the next step in about 30 seconds. Ask one sharp follow-up.",
        x: { en: { t: "Quick update: we're on track, but the launch may slip by a week.", ko: "짧게 보고드리면, 순조롭지만 출시가 일주일 늦어질 수 있어요." },
             zh: { t: "简单汇报一下：目前进展顺利，但上线可能会推迟一周。", ko: "간단히 보고드리면, 순조롭지만 출시가 일주일 늦어질 수 있어요." },
             ja: { t: "簡単にご報告します。順調ですが、リリースが一週間遅れるかもしれません。", ko: "간단히 보고드립니다. 순조롭지만 출시가 일주일 늦어질 수도 있어요." } } },
      { e: "🍽️", n: "출장지 거래처 저녁 식사", d: "식사 자리에서 감사·추천·가벼운 대화.",
        h: "Role-play a dinner with a client during a business trip: thanking them, ordering, recommending dishes and light conversation about work and culture.",
        x: { en: { t: "Thank you for dinner. This place is fantastic. Do you come here often?", ko: "저녁 감사합니다. 여기 정말 좋네요. 자주 오세요?" },
             zh: { t: "谢谢您的招待，这家店真不错。您常来吗？", ko: "대접해 주셔서 감사해요. 여기 정말 좋네요. 자주 오세요?" },
             ja: { t: "ごちそうさまです。素敵なお店ですね。よくいらっしゃるんですか？", ko: "잘 먹겠습니다. 멋진 가게네요. 자주 오세요?" } } }
    ];
    // 키즈: 쉽고 재밌는 일상 상황 · x = 따라 읽기 문장(언어별, kor = 한글 발음)
    var KIDS_SITUATIONS = [
      { e: "🍕", n: "좋아하는 음식", d: "피자·과일·간식, 뭐가 제일 좋아?", ko: "나는 피자를 좋아해요.",
        h: "Talk with a child about favourite foods, fruits and snacks. Use very easy food words.",
        x: { en: { t: "I like pizza.", kor: "아이 라이크 피자." }, zh: { t: "我喜欢吃比萨。", r: "Wǒ xǐhuan chī bǐsà.", kor: "워 시환 츠 비싸." }, ja: { t: "ピザが好きです。", r: "ぴざがすきです。", kor: "피자가 스키데스." } } },
      { e: "🐶", n: "좋아하는 동물", d: "강아지·고양이·사자 흉내도 내 봐요.", ko: "나는 강아지를 좋아해요.",
        h: "Talk with a child about animals they like, pets and animal sounds. Use very easy animal words.",
        x: { en: { t: "I like dogs.", kor: "아이 라이크 독스." }, zh: { t: "我喜欢小狗。", r: "Wǒ xǐhuan xiǎogǒu.", kor: "워 시환 샤오거우." }, ja: { t: "犬が好きです。", r: "いぬがすきです。", kor: "이누가 스키데스." } } },
      { e: "🏫", n: "학교생활", d: "친구·선생님·좋아하는 과목 이야기.", ko: "나는 우리 선생님이 좋아요.",
        h: "Talk with a child about school: friends, teacher, favourite class and lunch. Use very easy school words.",
        x: { en: { t: "I like my teacher.", kor: "아이 라이크 마이 티처." }, zh: { t: "我喜欢我的老师。", r: "Wǒ xǐhuan wǒ de lǎoshī.", kor: "워 시환 워 더 라오스." }, ja: { t: "先生が好きです。", r: "せんせいがすきです。", kor: "센세-가 스키데스." } } },
      { e: "🎨", n: "색깔과 장난감", d: "좋아하는 색과 장난감 소개하기.", ko: "나는 파란색이 제일 좋아요.",
        h: "Talk with a child about colours and their favourite toys. Use very easy colour and toy words.",
        x: { en: { t: "My favorite color is blue.", kor: "마이 페이버릿 컬러 이즈 블루." }, zh: { t: "我最喜欢蓝色。", r: "Wǒ zuì xǐhuan lánsè.", kor: "워 쭈이 시환 란써." }, ja: { t: "青が一番好きです。", r: "あおがいちばんすきです。", kor: "아오가 이치방 스키데스." } } },
      { e: "⚽", n: "놀이와 운동", d: "축구·줄넘기·놀이터에서 뭐 하고 놀아?", ko: "나는 축구를 좋아해요.",
        h: "Talk with a child about games, sports and the playground. Use very easy play words.",
        x: { en: { t: "I like soccer.", kor: "아이 라이크 사커." }, zh: { t: "我喜欢踢足球。", r: "Wǒ xǐhuan tī zúqiú.", kor: "워 시환 티 쭈치우." }, ja: { t: "サッカーが好きです。", r: "さっかーがすきです。", kor: "삭카-가 스키데스." } } },
      { e: "🎂", n: "생일 파티", d: "생일·케이크·선물 이야기.", ko: "내 생일은 5월이에요.",
        h: "Talk with a child about birthdays: when it is, cake, presents and party games. Use very easy words.",
        x: { en: { t: "My birthday is in May.", kor: "마이 버쓰데이 이즈 인 메이." }, zh: { t: "我的生日在五月。", r: "Wǒ de shēngrì zài wǔyuè.", kor: "워 더 셩르 짜이 우위에." }, ja: { t: "誕生日は五月です。", r: "たんじょうびはごがつです。", kor: "탄조-비와 고가츠데스." } } }
    ];
    // 키즈 모드 오프라인 인사·질문·칭찬 (AI 없이도 아이 눈높이로)
    var KIDS_TALK = {
      en: {
        greet: { t: "Hi, friend! I'm Mia. What's your name?", r: "", p: "하이, 프렌드! 아임 미아. 왓츠 유어 네임?", k: "안녕, 친구야! 나는 미아야. 이름이 뭐야?" },
        qs: [
          { t: "What food do you like?", r: "", p: "왓 푸드 두 유 라이크?", k: "무슨 음식 좋아해?" },
          { t: "Do you like dogs or cats?", r: "", p: "두 유 라이크 독스 오어 캣츠?", k: "강아지가 좋아, 고양이가 좋아?" },
          { t: "What color do you like?", r: "", p: "왓 컬러 두 유 라이크?", k: "무슨 색 좋아해?" },
          { t: "Who is your best friend?", r: "", p: "후 이즈 유어 베스트 프렌드?", k: "제일 친한 친구는 누구야?" },
          { t: "What do you play after school?", r: "", p: "왓 두 유 플레이 애프터 스쿨?", k: "학교 끝나고 뭐 하고 놀아?" }
        ],
        cheers: [
          { t: "Great job!", r: "", p: "그레잇 잡!", k: "잘했어!" },
          { t: "Wow, awesome!", r: "", p: "와우, 어썸!", k: "우와, 멋져!" },
          { t: "Good word!", r: "", p: "굿 워드!", k: "좋은 단어야!" }
        ]
      },
      zh: {
        greet: { t: "你好，小朋友！我是林老师。你叫什么名字？", r: "Nǐ hǎo, xiǎo péngyou! Wǒ shì Lín lǎoshī. Nǐ jiào shénme míngzi?", p: "니하오, 샤오펑여우! 워 스 린 라오스. 니 쟈오 션머 밍즈?", k: "안녕, 친구야! 나는 린 선생님이야. 이름이 뭐니?" },
        qs: [
          { t: "你喜欢吃什么？", r: "Nǐ xǐhuan chī shénme?", p: "니 시환 츠 션머?", k: "뭐 먹는 거 좋아해?" },
          { t: "你喜欢小狗还是小猫？", r: "Nǐ xǐhuan xiǎogǒu háishi xiǎomāo?", p: "니 시환 샤오거우 하이스 샤오마오?", k: "강아지가 좋아, 고양이가 좋아?" },
          { t: "你喜欢什么颜色？", r: "Nǐ xǐhuan shénme yánsè?", p: "니 시환 션머 옌써?", k: "무슨 색 좋아해?" },
          { t: "你最好的朋友是谁？", r: "Nǐ zuì hǎo de péngyou shì shéi?", p: "니 쭈이 하오 더 펑여우 스 셰이?", k: "제일 친한 친구는 누구야?" },
          { t: "放学以后你玩什么？", r: "Fàngxué yǐhòu nǐ wán shénme?", p: "팡쉐 이허우 니 완 션머?", k: "학교 끝나고 뭐 하고 놀아?" }
        ],
        cheers: [
          { t: "真棒！", r: "Zhēn bàng!", p: "쩐 빵!", k: "정말 잘했어!" },
          { t: "太好了！", r: "Tài hǎo le!", p: "타이 하오 러!", k: "너무 좋아!" },
          { t: "说得很好！", r: "Shuō de hěn hǎo!", p: "숴 더 헌 하오!", k: "말 잘했어!" }
        ]
      },
      ja: {
        greet: { t: "こんにちは！はるか先生だよ。お名前は？", r: "こんにちは！はるかせんせいだよ。おなまえは？", p: "곤니치와! 하루카 센세-다요. 오나마에와?", k: "안녕! 나는 하루카 선생님이야. 이름이 뭐야?" },
        qs: [
          { t: "何の食べ物が好き？", r: "なんのたべものがすき？", p: "난노 타베모노가 스키?", k: "무슨 음식 좋아해?" },
          { t: "犬と猫、どっちが好き？", r: "いぬとねこ、どっちがすき？", p: "이누토 네코, 돗치가 스키?", k: "강아지랑 고양이 중에 뭐가 좋아?" },
          { t: "何色が好き？", r: "なにいろがすき？", p: "나니이로가 스키?", k: "무슨 색 좋아해?" },
          { t: "一番の友だちはだれ？", r: "いちばんのともだちはだれ？", p: "이치방노 토모다치와 다레?", k: "제일 친한 친구는 누구야?" },
          { t: "学校のあと、何して遊ぶ？", r: "がっこうのあと、なにしてあそぶ？", p: "각코-노 아토, 나니시테 아소부?", k: "학교 끝나고 뭐 하고 놀아?" }
        ],
        cheers: [
          { t: "すごいね！", r: "すごいね！", p: "스고이네!", k: "대단해!" },
          { t: "上手だね！", r: "じょうずだね！", p: "죠-즈다네!", k: "잘하네!" },
          { t: "いいね！", r: "いいね！", p: "이이네!", k: "좋아!" }
        ]
      }
    };
    var kidsQIdx = 0, kidsHintIdx = 0;

    function modeSituations(mode) { return (mode || userMode()) === "kids" ? KIDS_SITUATIONS : WORK_SITUATIONS; }
    // 오늘의 추천 3개 · 날짜마다 돌아가며 바뀝니다 (같은 날에는 같은 3개)
    function todaySituations(mode) {
      var all = modeSituations(mode), d = new Date();
      var seed = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
      var start = seed % all.length, out = [];
      for (var i = 0; i < 3 && i < all.length; i++) {
        var idx = (start + i) % all.length;
        out.push({ idx: idx, s: all[idx], id: ((mode || userMode()) === "kids" ? "mk." : "mw.") + idx });
      }
      return out;
    }
    // topicById 가 "mw.N"(직장인) · "mk.N"(키즈) 주제를 찾을 때 씁니다
    function modeTopicById(id) {
      var m = /^m([wk])\.(\d+)$/.exec(String(id || ""));
      if (!m) return null;
      var kids = m[1] === "k", s = (kids ? KIDS_SITUATIONS : WORK_SITUATIONS)[parseInt(m[2], 10)];
      if (!s) return null;
      return { id: String(id), g: { key: kids ? "kids" : "work", label: kids ? "키즈 추천 상황" : "직장인 추천 상황", emoji: "target" }, t: { n: s.n, d: s.d, h: s.h, fit: [1, 5] }, s: s };
    }
    function currentSituation() {
      if (missionSit && missionSit.lang === currentLang && missionSit.mode === userMode()) return missionSit;
      var d = modeTopicById(getStore("s365_topic_" + currentLang, ""));
      return d ? d.s : null;
    }

    /* ---------- 코치 프롬프트 · 모드별 말투 ---------- */
    function learnerWho() { return isKids() ? "Korean child learner (elementary school, age 7-12)" : "Korean adult learner"; }
    function modePrompt() {
      var name = LANGS[currentLang].langName;
      if (isKids()) {
        return "KIDS MODE · HIGHEST PRIORITY, overrides any level or speed instruction above: the learner is a Korean elementary-school child. " +
          "Speak SLOWLY and clearly, like reading a picture book aloud. Use only very easy, basic words (food, animals, colours, family, school, numbers, play). " +
          "Each turn: one short reaction (max 8 words) plus exactly ONE very easy question; yes/no or A-or-B questions are best. Never ask two things at once. " +
          "Be warm, kind and cheerful like a favourite teacher, and praise every answer specifically (e.g. 'Great job!', 'Wow, good word!'). " +
          "Never criticise. If the child makes a mistake, happily say the correct short sentence back and invite them to say it once. " +
          "If the child answers in Korean, say the phrase in " + name + " slowly and ask them to repeat it. Never talk about work, news or adult topics. " +
          "'correction.reason' (if any) must be a short, encouraging Korean phrase for a child, e.g. '이렇게 말하면 더 멋져요!'.";
      }
      return "BUSY PROFESSIONAL MODE: the learner is a busy Korean office worker practising real 5-minute work situations (meetings, small talk, business trips, phone calls). " +
        "Act like a real counterpart in that situation, at a natural real-world pace, using natural business expressions. Keep turns crisp (1-2 sentences) and get to the point. " +
        "'correction.reason' must be ONE short practical Korean line on the more natural business phrasing.";
    }
    // 🧠 파인만 설명 연습 · 설명 → 내 말로 재설명 → 핵심 1~2개만 짚기 → 고친 표현으로 한 번 더 (v13.9)
    function feynmanPrompt() {
      if (!feynmanOn() || levelTestOn() || (exam && exam.active)) return "";
      var name = LANGS[currentLang].langName;
      if (isKids()) {
        return "FEYNMAN MODE · EXPLAIN-BACK LOOP (highest priority, replaces the usual one-question-per-turn style): " +
          "STEP 1: first explain today's topic or ONE easy expression in 2 very short, very simple sentences that a 7-10 year old understands. Use only basic everyday words. " +
          "STEP 2: then hand the turn over to the child: ask them to explain it back in their own words ('Can you tell me in your own words?'). Do not ask a different question yet. " +
          "STEP 3: when the child answers, never lecture. Point out at most 1-2 things warmly and simply (e.g. 'Almost! We can also say ...'), never more. " +
          "STEP 4: ask them to say it once more with the fixed words ('Can you say it again with that word?') and praise the second try specifically. " +
          "Keep every turn to 1-2 very short sentences, use easy words only, and never explain for a long time.";
      }
      return "FEYNMAN MODE · EXPLAIN-BACK LOOP (highest priority, replaces the usual one-question-per-turn style): " +
        "STEP 1: first explain today's situation or ONE key business expression in the simplest possible words, in 2-3 short sentences, like briefing a new colleague who knows nothing about it yet. " +
        "STEP 2: then hand the turn over to the learner and ask them to explain what you just said in their own words, in " + name + " ('Now explain that back to me in your own words.'). Do not move on to another question yet. " +
        "STEP 3: when the learner answers, do not lecture and do not change topic. Point out ONLY the 1-2 key points they missed or phrased awkwardly, giving the natural business expression for each. " +
        "STEP 4: ask them to say it one more time using that fixed expression ('Say it once more with the phrase I just gave you.'), then confirm briefly what is now right. " +
        "After that, continue with the next small point or the next part of the situation, explaining simply and handing it back again. " +
        "Keep your own turns short (1-2 sentences): the learner must do the explaining, not you. Never give a long lecture.";
    }
    function levelTestPrompt() {
      if (!levelTestOn()) return "";
      var n = Math.min(LT_TURNS, levelTest.answers.length + 1);
      return "1-MINUTE LEVEL TEST · HIGHEST PRIORITY, overrides the topic and the corrections rule: this short call measures the learner's speaking level. " +
        "The whole test lasts only 60 seconds, so keep every turn very short. Ask exactly ONE short question per turn, " + LT_TURNS + " questions in total, gradually harder (Q1 very easy, Q" + LT_TURNS + " asks for a reason or opinion). " +
        "This is question " + n + " of " + LT_TURNS + ". " +
        (isKids() ? "Questions must be about a child's everyday life (food, animals, school, play), with very easy words. " : "Questions should be about everyday work life (job, meetings, business trips, weekend). ") +
        "Give no corrections and no hints (set 'correction' to null), keep reactions to 2-4 words, and never answer for the learner.";
    }
    // 20분 통화의 호흡: 워밍업(0~3분) → 메인(3~17분) → 마무리(17~20분)
    function lessonFlowPrompt(forLive) {
      if (levelTestOn() || (exam && exam.active)) return "";
      if (forLive) {
        return "LESSON FLOW for this 20-minute call: (1) WARM-UP, about the first 3 minutes: light, easy questions to get them talking. " +
          "(2) MAIN, minutes 3-17: go deep into today's topic or situation, recycle useful expressions. " +
          "(3) WRAP-UP, the last 3 minutes: briefly recap 1-2 expressions they learned, have them say one again, and close warmly.";
      }
      var min = callSeconds / 60;
      if (min < 3) return "LESSON FLOW · now WARM-UP (minute " + Math.floor(min) + " of 20): keep it light and easy, short questions that get the learner talking and comfortable.";
      if (min < 17) return "LESSON FLOW · now MAIN PART (minute " + Math.floor(min) + " of 20): go deep into today's topic or situation, ask why/how, and recycle useful expressions from earlier.";
      return "LESSON FLOW · now WRAP-UP (minute " + Math.floor(min) + " of 20): start closing: recap 1-2 expressions the learner used or was corrected on, ask them to say one again, and end warmly within the next few turns.";
    }
    function openingTurnText() {
      if (levelTestOn()) return "OPENING TURN: this is the very first utterance of the 1-minute level test. Greet in one short sentence, say it is a quick level check, and ask question 1 (very easy). Leave 'correction' null.";
      if (feynmanOn()) return isKids()
        ? "OPENING TURN (FEYNMAN): greet the child in one short sentence, then explain today's topic or one easy expression in 2 very short, very simple sentences, and last ask the child to explain it back in their own words. Leave 'correction' null."
        : "OPENING TURN (FEYNMAN): greet in one short sentence, then explain today's situation or one key expression in 2-3 very short, simple sentences, and last ask the learner to explain it back in their own words. Leave 'correction' null.";
      var sit = currentSituation();
      if (isKids()) return "OPENING TURN: greet the child warmly in one very short sentence and ask ONE very easy question" + (sit ? " about today's situation (" + sit.n + ")" : "") + ". Leave 'correction' null.";
      if (sit) return "OPENING TURN: open the situation (" + sit.n + ") in character with one short line and one question that gets the learner talking. Leave 'correction' null.";
      return "OPENING TURN: this is the very first utterance of the call. Greet in one short sentence, pick up ONE specific thing from the student memory above, and ask one follow-up question. Never use a generic 'how have you been lately?' opener. Leave 'correction' null.";
    }
    function liveOpeningText() {
      if (levelTestOn() || isKids() || currentSituation() || feynmanOn()) return "Start the call: " + openingTurnText().replace(/^OPENING TURN( \([A-Z]+\))?: /, "").replace(/ Leave 'correction' null\.$/, "");
      return "";
    }
    // 말하기 속도 · 키즈는 천천히, 직장인은 실전 속도(직접 고른 느리게 듣기는 그대로)
    function modeRate(r) {
      if (isKids()) return Math.min(r, 0.78);
      return slowMode ? r : Math.max(r, 0.9);
    }
    function modeGreeting(lang) {
      if (isKids()) return KIDS_TALK[lang].greet;
      return LANGS[lang].questions[0];
    }
    function isGreetingText(lang, t) {
      return t === LANGS[lang].questions[0].t || t === KIDS_TALK[lang].greet.t;
    }
    function kidsOfflineReply() {
      var kt = KIDS_TALK[currentLang], c = kt.cheers[Math.floor(Math.random() * kt.cheers.length)];
      var q = kt.qs[kidsQIdx++ % kt.qs.length], sep = isCJK() ? "" : " ";
      return { target: c.t + sep + q.t, reading: (c.r ? c.r + " " : "") + q.r, kor: c.p + " " + q.p, ko: c.k + " " + q.k };
    }

    /* ---------- AI 호출 공용 (Claude · Gemini · 무료 체험) ---------- */
    function modeAI(sys, user, maxTok) {
      if (aiMock) { try { return Promise.resolve(aiMock(sys, user)); } catch (e) { return Promise.resolve(null); } }
      var key = providerKey();
      var gen = { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: maxTok || 700 };
      var payload = { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: user }] }] };
      function fromGem(res) { return (res && res.ok && !(res.j && res.j.error)) ? parseJsonLoose(extractText(res).text) : null; }
      try {
        if (key && getProvider() === "claude") {
          return callClaude(key, sys, [{ role: "user", content: user }], maxTok || 700)
            .then(function (res) { return (res.ok && !res.j.error) ? parseJsonLoose(claudeText(res)) : null; })
            .catch(function () { return null; });
        }
        if (key) return callGemini(key, payload, gen, null, 2).then(fromGem).catch(function () { return null; });
        if (s365TrialReady()) return s365TrialCall(payload, gen).then(fromGem).catch(function () { return null; });
      } catch (e) {}
      return Promise.resolve(null);
    }
    function hasHangul(s) { return /[가-힣]/.test(String(s || "")); }
    // 고른 언어로 말했는지 (영어로 중국어 테스트에 답하면 외국어 사용으로 치지 않습니다)
    function inTargetLang(t, lang) {
      t = String(t || "");
      if (lang === "zh") return /[一-鿿]/.test(t);
      if (lang === "ja") return /[぀-ヿ一-鿿]/.test(t);
      return /[A-Za-z]/.test(t);
    }
    function clampN(n, a, b) { n = Math.round(Number(n)); if (!isFinite(n)) n = a; return Math.max(a, Math.min(b, n)); }
    function speechLen(t) {
      t = String(t || "").trim();
      if (!t) return 0;
      // 중국어·일본어는 띄어쓰기가 없어서 글자 수로 단어 수를 어림합니다
      return /[぀-ヿ一-鿿]/.test(t) ? Math.round(t.replace(/\s+/g, "").length / 2.2) : t.split(/\s+/).length;
    }

    /* ---------- 💡 힌트 · 모드별 ---------- */
    function workHint() {
      var sit = currentSituation(), base = LANGS[currentLang].hints;
      var line;
      if (sit && sit.x && sit.x[currentLang] && hintIdx % 2 === 0) {
        var x = sit.x[currentLang];
        line = "한 줄 표현 · " + x.t + " (" + x.ko + ")";
      } else {
        line = "한 줄 힌트 · " + base[hintIdx % base.length];
      }
      hintIdx++;
      chats[currentLang].push({ sender: "sys", target: line, workHint: true });
      renderChat();
    }
    function staticKidsHint() {
      var sit = currentSituation();
      if (!sit || !sit.x || !sit.x[currentLang] || !sit.x[currentLang].t) sit = KIDS_SITUATIONS[kidsHintIdx++ % KIDS_SITUATIONS.length];
      var x = (sit.x && sit.x[currentLang]) || { t: "", r: "", kor: "", ko: "" };
      return { t: x.t, r: x.r || "", kor: x.kor || "", ko: x.ko || sit.ko || sit.d || "" };
    }
    function kidsHint() {
      var h = staticKidsHint(), cm = getLastCoachMsg();
      if (cm && cm.suggest && cm.suggest.text) h = { t: cm.suggest.text, r: "", kor: cm.suggest.kor || h.kor, ko: cm.suggest.ko || "" };
      var msg = { sender: "sys", target: "힌트 · " + h.t, kidsHint: h };
      chats[currentLang].push(msg);
      renderChat();
      if (!s365AIReady() || !cm || !cm.target) return;
      // 코치가 방금 한 질문에 딱 맞는 쉬운 대답으로 바꿔 줍니다
      var info = LANGS[currentLang], lang = currentLang;
      msg.loading = true;
      var sys = [
        "A Korean elementary-school child is learning " + info.langName + ". The teacher just asked a question. Give the child ONE very easy answer they can say right now (max 7 words, basic words only).",
        "Return JSON only: {\"t\":\"answer in " + info.langName + "\",\"r\":\"" + (currentLang === "en" ? "" : info.readingRule) + "\",\"kor\":\"how it sounds in Korean Hangul letters\",\"ko\":\"Korean meaning\"}"
      ].join("\n");
      if (missionSit && missionSit.lang === currentLang && missionSit.mode === userMode()) {
        sys += "\nTODAY'S MISSION: " + (missionSit.n || "") + (missionSit.d ? " · " + missionSit.d : "") + (missionSit.x && missionSit.x[currentLang] && missionSit.x[currentLang].t ? " / Model sentence: " + missionSit.x[currentLang].t : "");
      }
      modeAI(sys, "TEACHER: " + cm.target, 300).then(function (p) {
        msg.loading = false;
        if (p && p.t && lang === currentLang) {
          msg.kidsHint = { t: String(p.t), r: currentLang === "en" ? "" : String(p.r || ""), kor: String(p.kor || ""), ko: String(p.ko || "") };
          msg.target = "힌트 · " + p.t;
        }
        if (lang === currentLang) renderChat();
      });
    }
    function kidsHintHTML(m, i) {
      var h = m.kidsHint || {};
      var chunks = String(h.kor || "").replace(/[.!?。！？]/g, "").split(/\s+/).filter(Boolean);
      return '<div class="kids-hint">' +
        '<div class="kh-top"><span class="kh-badge">💡 힌트</span>' + (m.loading ? '<span class="typing"><i></i><i></i><i></i></span>' : "") +
        '<button type="button" class="kh-say" onclick="window.__kidsSay(' + i + ')" aria-label="천천히 듣기">🔊 천천히 듣기</button></div>' +
        '<div class="kh-target">' + esc(h.t) + "</div>" +
        (h.r && h.r !== h.t ? '<div class="kh-read">' + esc(h.r) + "</div>" : "") +
        '<div class="kh-ko">뜻 · ' + esc(h.ko) + "</div>" +
        (chunks.length ? '<div class="kh-follow"><b>따라 읽기</b>' + chunks.map(function (c) { return '<span class="kh-chunk">' + esc(c) + "</span>"; }).join('<span class="kh-sep">›</span>') + "</div>" : "") +
        '<div class="kh-tip">천천히 3번 따라 말해 봐요. 할 수 있어요! 👏</div></div>';
    }
    window.__kidsSay = function (i) {
      var m = chats[currentLang][i];
      if (!m || !m.kidsHint || !window.speechSynthesis) return;
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(m.kidsHint.t);
        u.lang = LANGS[currentLang].code; u.rate = 0.65;
        var v = pickVoice(); if (v) u.voice = v;
        window.speechSynthesis.speak(u);
      } catch (e) {}
    };

    /* ---------- 🎯 1분 레벨 테스트 ---------- */
    function noteLevelTestAnswer(text) {
      if (!levelTestOn()) return false;
      var q = "";
      for (var i = chats[currentLang].length - 1; i >= 0; i--) if (chats[currentLang][i].sender === "coach") { q = chats[currentLang][i].target; break; }
      levelTest.answers.push({ q: q, a: String(text || "") });
      renderModeHome();
      if (levelTest.answers.length >= LT_TURNS) {
        levelTest.active = false;
        setTimeout(finishLevelTest, 500);
        return true;
      }
      return false;
    }
    window.__startLevelTest = function () {
      if (exam && exam.active) { toast("승급 시험 중에는 레벨 테스트를 할 수 없어요", 2600); return; }
      if (isCalling) { toast("지금 통화를 끝낸 뒤 레벨 테스트를 시작해 주세요", 2600); return; }
      if (!s365AIReady()) {
        toast("레벨 테스트는 AI 연결이 필요해요 · Google 로그인(무료 체험)이나 API 키를 연결한 뒤 다시 눌러 주세요", 4200);
        openKeySheet();
        return;
      }
      levelTest = { active: true, lang: currentLang, mode: userMode(), answers: [], started: Date.now() };
      window.__tab("call");
      renderModeHome();
      toast("🎯 1분 레벨 테스트 · 질문 " + LT_TURNS + "개에 답하면 바로 진단해요", 3200);
      window.__startCoaching();
    };
    function cancelLevelTest() { if (levelTest && levelTest.active) levelTest = null; renderModeHome(); }
    function ltRecommend(mode, band, score) {
      if (mode === "kids") return { beginner: 1, intermediate: 2, advanced: 3 }[band] || 1;
      if (band === "advanced") return score >= 88 ? 5 : 4;
      return band === "intermediate" ? 3 : 2;
    }
    var LT_BAND = { beginner: "초급", intermediate: "중급", advanced: "고급" };
    var LT_ADVICE = {
      work: {
        beginner: "짧은 비즈니스 문장부터 · '회의 전 스몰토크', '거래처 전화 일정 조율' 상황을 추천해요.",
        intermediate: "실전 감각 키우기 · '비즈니스 미팅 첫 5분', '해외 출장' 상황으로 이어 가요.",
        advanced: "표현을 더 정교하게 · '30초 업무 보고', 협상·토론 주제로 도전해 보세요."
      },
      kids: {
        beginner: "인사와 '나는 ~을 좋아해요' 말하기부터 천천히 해 봐요.",
        intermediate: "동물·학교 이야기로 문장을 조금씩 늘려 봐요.",
        advanced: "'왜냐하면(because)'을 붙여 이유까지 말해 보는 데 도전!"
      }
    };
    function finishLevelTest() {
      var t = levelTest;
      if (!t) return;
      t.active = false;
      sessionActive = false;   // 레벨 테스트는 유효 회차·회차 리포트에 넣지 않습니다
      stopCall();
      var lang = t.lang, mode = t.mode;
      var answers = t.answers.filter(function (x) { return String(x.a || "").trim(); });
      levelTest = null;
      if (!answers.length) {
        renderModeHome();
        toast("답변이 없어 레벨 테스트를 저장하지 않았어요 · 다시 한 번 도전해 주세요", 3400);
        return;
      }
      ltPending = t;   // 채점이 실패하면 같은 답변으로 다시 채점합니다
      renderModeHome();
      gradeLevelTest(t);
    }
    var ltPending = null;
    function gradeLevelTest(t) {
      var lang = t.lang, mode = t.mode;
      var answers = t.answers.filter(function (x) { return String(x.a || "").trim(); });
      function failed(why) {
        renderModeHome();
        openModeSheet("🎯 레벨 테스트 채점 실패", LANGS[lang].label + " · " + (mode === "kids" ? "🐥 키즈" : "💼 직장인"),
          '<div class="sc-line">AI 채점을 끝내지 못해서 결과를 저장하지 않았어요. 지금 단계도 그대로예요.</div>' +
          '<div class="sc-line sub" style="margin-top:6px;">' + esc(why) + "</div>",
          '<button type="button" class="btn" style="width:100%;" onclick="window.__retryLevelTestGrade()">같은 답변으로 다시 채점</button>' +
          '<button type="button" class="btn ghost" style="width:100%; margin-top:6px;" onclick="window.__closeModeSheet(); window.__startLevelTest()">테스트 다시 보기</button>' +
          '<button type="button" class="btn ghost" style="width:100%; margin-top:6px;" onclick="window.__closeModeSheet()">닫기</button>');
      }
      function apply(p) {
        // 채점 결과가 비었거나 형식이 틀리면 임시 점수를 만들지 않고 실패로 처리합니다
        if (!p || !LT_BAND[p.band] || p.score === undefined || p.score === null || p.score === "" || !isFinite(Number(p.score))) {
          failed("인터넷 연결이나 오늘 남은 무료 횟수를 확인한 뒤 다시 채점해 주세요.");
          return;
        }
        ltPending = null;
        var band = p.band;
        var score = clampN(p.score, 0, 100);
        var stage = ltRecommend(mode, band, score);
        var rec = {
          date: dayKey(new Date()), lang: lang, mode: mode, band: band, label: LT_BAND[band], score: score, stage: stage,
          summary: cleanSnippet(p.summary || "", 90), strengths: cleanSnippet(p.strengths || "", 70), focus: cleanSnippet(p.focus || "", 70),
          advice: LT_ADVICE[mode][band], engine: "ai", answered: answers.length, created: Date.now()
        };
        var sk = {};
        ["pron", "fluency", "vocab"].forEach(function (k) { if (p[k] !== undefined && p[k] !== null && p[k] !== "" && isFinite(Number(p[k]))) sk[k] = clampN(p[k], 0, 100); });
        if (Object.keys(sk).length) rec.skills = sk;
        var arr = [];
        try { arr = JSON.parse(getStore(levelTestKey(lang, mode), "[]")) || []; } catch (e) {}
        arr.unshift(rec);
        setStore(levelTestKey(lang, mode), JSON.stringify(arr.slice(0, 8)));
        // 추천 단계 자동 저장
        setStore(profKey(lang, mode), String(stage));
        if (lang === currentLang && mode === userMode()) {
          applyLevelRate(stage);
          if ($("stageSelect")) $("stageSelect").value = String(stage);
          refreshRole(); refreshSidebar(); renderLangCards(); renderLevels(); renderProgressUI(); renderChat();
        }
        renderModeHome();
        openLevelTestSheet(rec);
        try { growthOnTest(rec); } catch (e) {}
      }
      if (!s365AIReady()) { failed("AI 연결이 끊겼어요 · Google 로그인(무료 체험)이나 API 키를 연결한 뒤 다시 채점해 주세요."); return; }
      openModeSheet("🎯 채점 중…", LANGS[lang].label + " · 답변 " + answers.length + "개", '<div class="sc-line">AI가 답변을 채점하고 있어요 <span class="typing"><i></i><i></i><i></i></span></div>', "");
      var info = LANGS[lang];
      var sys = [
        "You are a fair speaking-level examiner for a " + (mode === "kids" ? "Korean elementary-school child" : "Korean adult office worker") + " learning " + info.langName + ".",
        "They just took a 1-minute level test (up to " + LT_TURNS + " short questions; they answered " + answers.length + "). Judge sentence length, vocabulary range, grammar accuracy and whether they answered in " + info.langName + " (Korean answers = lower level).",
        "Return JSON only: {\"band\":\"beginner|intermediate|advanced\",\"score\":0,\"pron\":0,\"fluency\":0,\"vocab\":0,\"summary\":\"\",\"strengths\":\"\",\"focus\":\"\"}",
        "pron = pronunciation estimated from how clearly the speech-recognition transcript came out (garbled or mis-recognized words = lower), fluency = sentence length and flow, vocab = range and accuracy of words. Each 0-100.",
        "score 0-100. summary, strengths, focus: one short KOREAN sentence each" + (mode === "kids" ? ", warm and encouraging for a child" : ", practical") + "."
      ].join("\n");
      var transcript = t.answers.map(function (x, i) { return "Q" + (i + 1) + ": " + x.q + "\nA: " + x.a; }).join("\n");
      modeAI(sys, "LEVEL TEST TRANSCRIPT\n" + transcript, 500).then(apply, function () { apply(null); });
    }
    window.__retryLevelTestGrade = function () {
      if (!ltPending) { window.__closeModeSheet(); return; }
      gradeLevelTest(ltPending);
    };
    function latestLevelTest(lang, mode) {
      try { var a = JSON.parse(getStore(levelTestKey(lang, mode), "[]")) || []; return a[0] || null; } catch (e) { return null; }
    }
    function openLevelTestSheet(rec) {
      var kids = rec.mode === "kids";
      openModeSheet("🎯 1분 레벨 테스트 결과", LANGS[rec.lang].label + " · " + (kids ? "🐥 키즈" : "💼 직장인") + " · " + rec.date,
        '<div class="lt-result"><div class="lt-band band-' + rec.band + '">' + esc(rec.label) + "</div>" +
        '<div class="lt-score">' + rec.score + "<small>점</small></div></div>" +
        (rec.skills ? '<div class="sc-sec">' + skillRow("발음", rec.skills.pron) + skillRow("유창성", rec.skills.fluency) + skillRow("어휘", rec.skills.vocab) + "</div>" : "") +
        '<div class="sc-sec"><div class="t">추천 난이도 · ' + (kids ? "🐥 키즈" : "💼 직장인") + ' 단계로 자동 저장됨</div><div class="sc-line"><b>' + rec.stage + "단계 · " + esc(PROF_LEVELS[rec.stage - 1].ko) + "</b> · " + esc(rec.advice) + "</div></div>" +
        (rec.summary ? '<div class="sc-line sub">' + esc(rec.summary) + "</div>" : "") +
        (rec.strengths ? '<div class="sc-sec"><div class="t">잘한 점</div><div class="sc-line">' + esc(rec.strengths) + "</div></div>" : "") +
        (rec.focus ? '<div class="sc-sec"><div class="t">다음에 연습할 것</div><div class="sc-line">' + esc(rec.focus) + "</div></div>" : ""),
        '<button type="button" class="btn" style="width:100%;" onclick="window.__closeModeSheet(); window.__startCoaching()">추천 단계로 코칭 시작</button>' +
        '<button type="button" class="btn ghost" style="width:100%; margin-top:6px;" onclick="window.__closeModeSheet()">닫기</button>');
    }

    /* ---------- 📝 통화 후 성적표 + 3줄 복습 카드 ---------- */
    function loadReviewCards() { try { return JSON.parse(getStore(REVIEW_CARDS_KEY, "[]")) || []; } catch (e) { return []; } }
    function saveReviewCard(card) {
      var arr = loadReviewCards().filter(function (c) { return c.id !== card.id; });
      arr.unshift(card);
      setStore(REVIEW_CARDS_KEY, JSON.stringify(arr.slice(0, 12)));
    }
    function latestReviewCard(mode) {
      var arr = loadReviewCards();
      for (var i = 0; i < arr.length; i++) if (arr[i].mode === (mode || userMode())) return arr[i];
      return null;
    }
    function loadStickers() {
      try { var s = JSON.parse(getStore(STICKER_KEY, "null")); if (s && typeof s.total === "number") return s; } catch (e) {}
      return { total: 0, days: {} };
    }
    function addStickers(n) {
      var s = loadStickers(), k = dayKey(new Date());
      s.total = Math.max(0, s.total + n);
      s.days = s.days || {};
      s.days[k] = Math.max(0, (s.days[k] || 0) + n);
      var keys = Object.keys(s.days).sort();
      while (keys.length > 60) delete s.days[keys.shift()];
      setStore(STICKER_KEY, JSON.stringify(s));
      return s;
    }
    function buildReviewCard(o) {
      var mode = o.mode, texts = (o.texts || []).filter(function (t) { return String(t || "").trim(); });
      var card = { id: "c" + Date.now() + "_" + Math.floor(Math.random() * 1000), date: dayKey(new Date()), mode: mode, lang: o.lang,
        topic: o.topic || "자유 대화", seconds: o.seconds || 0, turns: o.turns || 0, reportId: o.reportId || "", engine: "basic", created: Date.now() };
      var n = texts.length || 1, len = 0, foreign = 0;
      texts.forEach(function (t) { len += speechLen(t); if (inTargetLang(t, o.lang)) foreign++; });
      var avg = len / n;
      if (mode === "kids") {
        var stars = texts.length >= 6 ? 5 : texts.length >= 4 ? 4 : texts.length >= 2 ? 3 : texts.length ? 2 : 1;
        if (foreign / n < 0.5 && stars > 2) stars--;
        var good = texts.filter(function (t) { return inTargetLang(t, o.lang); }).sort(function (a, b) { return speechLen(b) - speechLen(a); }).slice(0, 3)
          .map(function (t) { return { text: cleanSnippet(t, 60), ko: "", praise: "또박또박 잘 말했어요!" }; });
        var sit = null;
        try { sit = modeTopicById(getStore("s365_topic_" + o.lang, "")); } catch (e) {}
        var pool = KIDS_SITUATIONS.slice();
        if (sit && sit.s && sit.s.x) pool.unshift(sit.s);
        for (var p = 0; good.length < 3 && p < pool.length; p++) {
          var x = pool[p].x[o.lang];
          if (x && !good.some(function (g) { return g.text === x.t; })) good.push({ text: x.t, ko: pool[p].ko, praise: "다음엔 이 문장도 말해 봐요!", practice: true });
        }
        card.stars = stars;
        card.good = good;
        card.praise = texts.length ? "끝까지 씩씩하게 대화했어요! 정말 멋져요." : "다음에는 한 마디만 더 말해 봐요!";
        card.stickers = stars;
        card.stickerTotal = addStickers(stars).total;
      } else {
        var corr = (o.corrections || []).slice(0, 3);
        card.scores = {
          fluency: clampN(48 + Math.min(40, avg * 3.5) + (foreign / n) * 8, 30, 96),
          expression: clampN(88 - corr.length * 9 - (foreign / n < 0.7 ? 12 : 0), 35, 96),
          delivery: clampN(50 + Math.min(36, texts.length * 4), 30, 95)
        };
        card.fixes = corr.map(function (c) { return { original: cleanSnippet(c.original, 70), fixed: cleanSnippet(c.fixed, 90), reason: cleanSnippet(c.reason || "", 50) }; });
        padWorkFixes(card, o.lang);
        card.summary = texts.length + "번 말하며 " + Math.max(1, Math.round((o.seconds || 0) / 60)) + "분 대화했어요.";
      }
      card.total = mode === "kids" ? card.stars : Math.round((card.scores.fluency + card.scores.expression + card.scores.delivery) / 3);
      if (o.feynman) {
        card.feynman = { line: feynmanLine(o.texts, o.lang) };
        card.bonusXp = XP_RULE.feynman;
      }
      return card;
    }
    // 🧠 파인만 모드 · 내가 직접 설명한 표현 한 줄 (AI 다듬기 전 기본팀 · 가장 길게 말한 문장)
    function feynmanLine(texts, lang) {
      var best = "";
      (texts || []).forEach(function (t) {
        t = String(t || "").trim();
        if (!t || !inTargetLang(t, lang)) return;
        if (speechLen(t) > speechLen(best)) best = t;
      });
      return cleanSnippet(best, 90);
    }
    function feynmanScoreHTML(card) {
      if (!card || !card.feynman) return "";
      var line = card.feynman.line || "이번 통화에서는 내 말로 설명한 문장을 남기지 못했어요.";
      return '<div class="sc-sec feyn-sec"><div class="t">🧠 내가 직접 설명한 표현</div><div class="sc-line"><b>' + esc(line) + "</b></div>" +
        (card.bonusXp ? '<div class="sc-line sub">파인만 설명 연습 완료 · 보너스 +' + card.bonusXp + " XP" : "") + "</div>";
    }
    function refineReviewCardAI(card, o) {
      if (!s365AIReady() || !(o.texts || []).length) return;
      var info = LANGS[o.lang], kids = card.mode === "kids";
      var sys = kids ? [
        "You write a cheerful end-of-call report card for a Korean elementary-school child learning " + info.langName + ".",
        "Return JSON only: {\"stars\":1,\"good\":[{\"text\":\"\",\"ko\":\"\",\"praise\":\"\"}],\"praise\":\"\",\"feynman\":\"\"}",
        "stars: 1-5 for effort and speaking (be generous but honest; 5 = spoke a lot in " + info.langName + ").",
        "good: exactly 3 expressions the child said WELL, copied from CHILD SAID (fix tiny typos only). If fewer than 3 are usable, add very easy model sentences for the topic. ko = Korean meaning, praise = one short Korean compliment for a child.",
        "praise: one warm Korean sentence for the child.",
        "feynman: one short KOREAN line naming the expression the child explained back in their own words (about 20-30 Korean characters, warm tone). Empty string if they never explained anything back."
      ].join("\n") : [
        "You grade a busy Korean office worker's short phone practice in " + info.langName + " (situation: " + (o.topic || "free talk") + ").",
        "Return JSON only: {\"fluency\":0,\"expression\":0,\"delivery\":0,\"summary\":\"\",\"feynman\":\"\",\"fixes\":[{\"original\":\"\",\"fixed\":\"\",\"reason\":\"\"}]}",
        "fluency/expression/delivery: 0-100 each (fluency = flow and length, expression = natural vocabulary and grammar, delivery = clear, on-point answers in context).",
        "fixes: exactly 3 of the learner's weakest expressions from LEARNER SAID with a natural business-ready version; reason = one short Korean line. summary: one short Korean sentence.",
        "feynman: one short KOREAN line naming the expression the learner explained back in their own words (about 20-30 Korean characters). Empty string if they never explained anything back."
      ].join("\n");
      var user = (kids ? "CHILD SAID:\n" : "LEARNER SAID:\n") + o.texts.slice(-14).map(function (t) { return "- " + t; }).join("\n") +
        ((o.corrections || []).length ? "\nCORRECTIONS DURING CALL:\n" + o.corrections.map(function (c) { return "- " + c.original + " -> " + c.fixed; }).join("\n") : "");
      modeAI(sys, user, 800).then(function (p) {
        if (!p) return;
        if (kids) {
          var st = clampN(p.stars, 1, 5);
          if (p.stars && st !== card.stars) { card.stickerTotal = addStickers(st - card.stickers).total; card.stickers = st; card.stars = st; card.total = st; }
          if (p.good && p.good.length) card.good = p.good.filter(function (g) { return g && g.text; }).slice(0, 3).map(function (g) { return { text: cleanSnippet(g.text, 60), ko: cleanSnippet(g.ko || "", 50), praise: cleanSnippet(g.praise || "", 40) }; });
          if (p.praise) card.praise = cleanSnippet(p.praise, 80);
        } else {
          if (p.fluency !== undefined) card.scores = { fluency: clampN(p.fluency, 0, 100), expression: clampN(p.expression, 0, 100), delivery: clampN(p.delivery, 0, 100) };
          card.total = Math.round((card.scores.fluency + card.scores.expression + card.scores.delivery) / 3);
          if (p.fixes && p.fixes.length) card.fixes = p.fixes.filter(function (f) { return f && f.fixed; }).slice(0, 3).map(function (f) { return { original: cleanSnippet(f.original || "", 70), fixed: cleanSnippet(f.fixed, 90), reason: cleanSnippet(f.reason || "", 50) }; });
          padWorkFixes(card, o.lang);
          if (p.summary) card.summary = cleanSnippet(p.summary, 90);
        }
        if (card.feynman && typeof p.feynman === "string" && p.feynman.trim()) card.feynman.line = cleanSnippet(p.feynman, 90);
        card.engine = "ai";
        saveReviewCard(card);
        renderModeHome();
        var sh = $("modeSheet");
        if (sh && sh.classList.contains("show") && sh.getAttribute("data-card") === card.id) openScorecard(card);
      });
    }
    // endSession 에서 부릅니다 · 성적표를 만들고 저장한 뒤 시트로 보여 줍니다
    function afterCallScorecard(o) {
      if (!o || !(o.turns > 0)) return null;
      var card = buildReviewCard(o);
      saveReviewCard(card);
      renderModeHome();
      setTimeout(function () { if (currentLang === o.lang) openScorecard(card); }, 260);
      refineReviewCardAI(card, o);
      return card;
    }
    // 교정이 3개보다 적으면 오늘의 상황 표현으로 채워 복습 카드가 늘 3줄이 되게 합니다
    function padWorkFixes(card, lang) {
      var fx = card.fixes || [];
      var pool = [], sit = modeTopicById(getStore("s365_topic_" + lang, ""));
      if (sit && sit.s && sit.s.x) pool.push(sit.s);
      todaySituations("work").forEach(function (x) { if (pool.indexOf(x.s) === -1) pool.push(x.s); });
      WORK_SITUATIONS.forEach(function (w) { if (pool.indexOf(w) === -1) pool.push(w); });
      for (var i = 0; fx.length < 3 && i < pool.length; i++) {
        var x = pool[i].x && pool[i].x[lang];
        if (!x || fx.some(function (f) { return f.fixed === x.t; })) continue;
        fx.push({ original: "", fixed: x.t, reason: x.ko + " · " + pool[i].n, practice: true });
      }
      card.fixes = fx;
    }
    function reviewLines(card) {
      if (card.mode === "kids") return (card.good || []).map(function (g) { return { a: g.text, b: g.ko || g.praise || "" }; });
      var src = (card.fixes || []).slice();
      if (src.length < 3) { var tmp = { fixes: src }; padWorkFixes(tmp, card.lang); src = tmp.fixes; }   // 예전에 저장된 카드도 3줄로
      return src.map(function (f) { return { a: (f.practice ? "추천 · " : "") + (f.original ? f.original + " → " : "") + f.fixed, b: f.reason || "" }; });
    }
    function fixCount(card) { return (card.fixes || []).filter(function (f) { return !f.practice; }).length; }
    function starsHTML(n) { var s = ""; for (var i = 1; i <= 5; i++) s += '<span class="' + (i <= n ? "on" : "") + '">★</span>'; return s; }
    function openScorecard(card) {
      if (!card) return;
      var kids = card.mode === "kids", body = "", lines = reviewLines(card);
      if (kids) {
        body += '<div class="sc-stars" aria-label="별 ' + card.stars + '개">' + starsHTML(card.stars) + "</div>" +
          '<div class="sc-praise">' + esc(card.praise || "") + "</div>" +
          '<div class="sc-sec"><div class="t">오늘 잘 말한 표현 3개</div>' + lines.map(function (l, i) {
            return '<div class="rv-line"><span class="rv-n">' + (i + 1) + "</span><span><b>" + esc(l.a) + "</b>" + (l.b ? '<br><small>' + esc(l.b) + "</small>" : "") + "</span></div>";
          }).join("") + "</div>" +
          '<div class="sticker-box"><div class="sticker-big">🏅</div><div><b>칭찬 스티커 +' + card.stickers + '</b><div class="sc-line sub">지금까지 모은 스티커 <b>' + card.stickerTotal + "개</b></div>" +
          '<div class="sticker-row">' + stickerRowHTML() + "</div></div></div>";
      } else {
        var sc = card.scores || {};
        body += '<div class="sc-total"><span>종합</span><b>' + card.total + "<small>/100</small></b></div>" +
          [["fluency", "유창성"], ["expression", "표현"], ["delivery", "전달력"]].map(function (k) {
            var v = sc[k[0]] || 0;
            return '<div class="sc-bar"><span class="l">' + k[1] + '</span><span class="bar"><i style="width:' + v + '%"></i></span><b>' + v + "</b></div>";
          }).join("") +
          (card.summary ? '<div class="sc-line sub" style="margin-top:6px;">' + esc(card.summary) + "</div>" : "") +
          '<div class="sc-sec"><div class="t">' + (fixCount(card) ? "아쉬웠던 표현 교정 " + fixCount(card) + "개" + (fixCount(card) < 3 ? " + 오늘 연습할 추천 표현" : "") : "교정할 표현이 없었어요 · 오늘 연습할 추천 표현 3개") + '</div>' + lines.map(function (l, i) {
            return '<div class="rv-line"><span class="rv-n">' + (i + 1) + "</span><span><b>" + esc(l.a) + "</b>" + (l.b ? '<br><small>' + esc(l.b) + "</small>" : "") + "</span></div>";
          }).join("") + "</div>";
      }
      body += feynmanScoreHTML(card);
      body += '<div class="sc-line sub" style="margin-top:4px;">이 복습 카드는 저장돼서 다음에 첫 화면에서 바로 다시 볼 수 있어요.' + (card.engine === "ai" ? "" : (s365AIReady() ? " (AI 채점이 끝나면 점수가 다듬어져요)" : " (AI가 연결되지 않아 대화 길이로 어림한 간이 점수예요)")) + "</div>";
      var foot = (card.reportId ? '<button type="button" class="btn ghost" style="width:100%; margin-bottom:6px;" onclick="window.__closeModeSheet(); window.__openReportSheet(\'' + esc(card.reportId) + '\')">회차 리포트 보기</button>' : "") +
        (card.reviewed ? '<div class="sc-line sub" style="text-align:center; margin-bottom:6px;">✅ 복습 완료한 카드예요</div>'
          : '<button type="button" class="btn ghost" style="width:100%; margin-bottom:6px;" onclick="window.__completeReview(\'' + String(card.id).replace(/[^\w-]/g, "") + '\')">✅ 3줄 소리 내어 복습했어요 · +' + XP_RULE.review + ' XP</button>') +
        '<button type="button" class="btn" style="width:100%;" onclick="window.__closeModeSheet()">' + (kids ? "고마워요! 닫기" : "확인") + "</button>";
      openModeSheet(kids ? "⭐ 오늘의 성적표" : "📋 통화 성적표", LANGS[card.lang].label + " · " + esc(card.topic) + " · " + card.date, body, foot);
      var sh = $("modeSheet"); if (sh) sh.setAttribute("data-card", card.id);
    }
    function stickerRowHTML() {
      var s = loadStickers(), shown = Math.min(s.total, 20), out = "";
      for (var i = 0; i < shown; i++) out += "<span>⭐</span>";
      if (s.total > 20) out += '<span class="more">+' + (s.total - 20) + "</span>";
      return out || '<span class="more">아직 없어요</span>';
    }
    window.__openReviewCard = function (id) {
      var arr = loadReviewCards();
      for (var i = 0; i < arr.length; i++) if (arr[i].id === id) { openScorecard(arr[i]); return; }
    };

    /* ---------- 🌱 내 성장 · 씨앗 → 거목 (v13.2) ----------
       직장인/키즈 모드마다 따로 저장: s365_growth_work / s365_growth_kids (s365_ 접두어라 기기 간 동기화에 그대로 실림)
       XP: 통화 10 + 1분당 2 (최대 40) + 20분 완주 50 · 레벨 테스트 30 · 복습 완료 20 */
    var GROWTH_GRADES = [
      { id: "seed", e: "🌰", n: "씨앗", cefr: "A1", xp: 0 },
      { id: "sprout", e: "🌱", n: "새싹", cefr: "A2", xp: 300 },
      { id: "leaf", e: "🌿", n: "잎새", cefr: "B1", xp: 900 },
      { id: "bud", e: "🌷", n: "꽃봉오리", cefr: "B2", xp: 2000 },
      { id: "tree", e: "🌳", n: "거목", cefr: "C1", xp: 4000 }
    ];
    var GROWTH_BADGES = [
      { id: "first_call", e: "📞", n: "첫 통화" },
      { id: "full20", e: "⏱️", n: "첫 20분 완주" },
      { id: "streak3", e: "🔥", n: "3일 연속" },
      { id: "streak7", e: "🗓️", n: "7일 연속" },
      { id: "first_test", e: "🎯", n: "첫 레벨 테스트" },
      { id: "review5", e: "📝", n: "복습 5번" },
      { id: "min100", e: "💯", n: "누적 100분" },
      { id: "calls10", e: "🏆", n: "통화 10번" }
    ];
    var XP_RULE = { callBase: 10, perMin: 2, perMinCap: 40, full20: 50, test: 30, review: 20, feynman: 30 };
    function growthKey(mode) { return "s365_growth_" + ((mode || userMode()) === "kids" ? "kids" : "work"); }
    function loadGrowth(mode) {
      mode = mode === "kids" || mode === "work" ? mode : userMode();
      var g = null;
      try { g = JSON.parse(getStore(growthKey(mode), "")); } catch (e) { g = null; }
      if (!g || typeof g !== "object") {
        g = { xp: 0, sec: 0, calls: 0, full20: 0, reviews: 0, tests: 0, badges: {}, created: Date.now() };
        // 예전부터 쓰던 분(직장인 모드)은 그동안의 통화 시간을 한 번 옮겨 와서 시작합니다
        if (mode === "work") {
          try {
            var st = getStats(), sec = 0;
            Object.keys(st).forEach(function (k) { sec += (st[k] && st[k].sec) || 0; });
            if (sec >= 60) { g.sec = sec; g.xp = Math.min(3000, Math.floor(sec / 60) * XP_RULE.perMin); g.seeded = true; }
          } catch (e) {}
        }
        saveGrowth(mode, g);
      }
      // 동기화로 받은 값도 숫자·짧은 날짜 글자로만 다룹니다 (화면에 그대로 넣기 전에 정리)
      ["xp", "sec", "calls", "full20", "reviews", "tests"].forEach(function (k) { var n = Number(g[k]); g[k] = isFinite(n) && n > 0 ? Math.floor(n) : 0; });
      if (!g.badges || typeof g.badges !== "object") g.badges = {};
      Object.keys(g.badges).forEach(function (k) { g.badges[k] = String(g.badges[k]).replace(/[^0-9-]/g, "").slice(0, 10) || "1"; });
      return g;
    }
    function saveGrowth(mode, g) { setStore(growthKey(mode), JSON.stringify(g)); }
    function gradeOf(xp) {
      var i = 0;
      for (var k = 0; k < GROWTH_GRADES.length; k++) if (xp >= GROWTH_GRADES[k].xp) i = k;
      var cur = GROWTH_GRADES[i], next = GROWTH_GRADES[i + 1] || null;
      var pct = next ? Math.max(0, Math.min(100, Math.round((xp - cur.xp) / (next.xp - cur.xp) * 100))) : 100;
      return { idx: i, cur: cur, next: next, pct: pct, left: next ? next.xp - xp : 0 };
    }
    function growthName(mode) {
      var nick = getStore("s365_nickname", "");
      if (nick) return nick;
      var em = "";
      try { em = s365Auth && s365Auth.email ? String(s365Auth.email).split("@")[0] : ""; } catch (e) {}
      if (em) return em;
      return (mode || userMode()) === "kids" ? "꼬마 학습자" : "나";
    }
    function checkBadges(mode, g) {
      var got = [], days = 0;
      try { days = streakDays(getStats()); } catch (e) {}
      var rules = {
        first_call: g.calls >= 1, full20: g.full20 >= 1, streak3: days >= 3, streak7: days >= 7,
        first_test: g.tests >= 1, review5: g.reviews >= 5, min100: g.sec >= 6000, calls10: g.calls >= 10
      };
      GROWTH_BADGES.forEach(function (b) {
        if (rules[b.id] && !g.badges[b.id]) { g.badges[b.id] = dayKey(new Date()); got.push(b); }
      });
      return got;
    }
    // XP 를 더하고 획득 연출을 띄웁니다. mode 를 넘기지 않으면 지금 모드에 쌓입니다.
    function addXP(mode, amount, why, mutate) {
      mode = mode === "kids" || mode === "work" ? mode : userMode();
      var g = loadGrowth(mode), before = gradeOf(g.xp);
      if (mutate) mutate(g);
      g.xp = Math.max(0, (g.xp || 0) + Math.max(0, Math.round(amount || 0)));
      var badges = checkBadges(mode, g);
      saveGrowth(mode, g);
      var after = gradeOf(g.xp);
      renderGrowthChip();
      if (amount > 0) duoCall("onXP", mode, Math.round(amount));
      if (amount > 0) showXPPop(amount, why, before, after, badges, mode);
      return { xp: g.xp, gained: amount, before: before.cur.id, after: after.cur.id, levelUp: after.idx > before.idx, badges: badges.map(function (b) { return b.id; }) };
    }
    var xpPopTimer = null;
    function showXPPop(amount, why, before, after, badges, mode) {
      var el = $("xpPop");
      if (!el) return;
      var up = after.idx > before.idx;
      setTxt("xpAv", after.cur.e);
      setTxt("xpPlus", up ? "🎉 " + after.cur.n + "(으)로 성장했어요!" : "+" + amount + " XP");
      setTxt("xpWhy", (up ? "+" + amount + " XP · " : "") + why + (badges && badges.length ? " · 🏅 새 배지: " + badges.map(function (b) { return b.n; }).join(", ") : ""));
      setTxt("xpNext", after.next ? "다음 " + after.next.e + " " + after.next.n + "(" + after.next.cefr + ")까지 " + after.left + " XP" : "최고 등급 🌳 거목이에요!");
      el.classList.toggle("up", up);
      var fill = $("xpFill");
      if (fill) {
        fill.style.transition = "none";
        fill.style.width = (up ? 0 : before.pct) + "%";
        void fill.offsetWidth;
        fill.style.transition = "";
      }
      el.classList.add("show");
      setTimeout(function () { if (fill) fill.style.width = after.pct + "%"; }, 120);
      clearTimeout(xpPopTimer);
      xpPopTimer = setTimeout(function () { el.classList.remove("show"); }, up || (badges && badges.length) ? 3800 : 2800);
    }
    function renderGrowthChip() {
      var g = loadGrowth(userMode()), gr = gradeOf(g.xp);
      setTxt("gcAvatar", gr.cur.e);
      setTxt("gcName", gr.cur.n + " · " + gr.cur.cefr);
      var f = $("gcFill"); if (f) f.style.width = gr.pct + "%";
      var c = $("growChip"); if (c) c.setAttribute("aria-label", "내 성장 · " + gr.cur.n + " " + gr.cur.cefr + " · " + g.xp + " XP");
    }
    // 통화가 끝났을 때 (레벨 테스트는 따로)
    function growthOnCall(o) {
      if (!o || !((o.seconds || 0) >= 30 || (o.turns || 0) > 0)) return null;
      var min = Math.floor((o.seconds || 0) / 60);
      var full = (o.seconds || 0) >= 1200;
      var bonus = o.feynman ? XP_RULE.feynman : 0;
      var xp = XP_RULE.callBase + Math.min(XP_RULE.perMinCap, min * XP_RULE.perMin) + (full ? XP_RULE.full20 : 0) + bonus;
      var why = (full ? "20분 통화 완주!" : min + "분 통화 완료") + (full ? " (완주 보너스 +" + XP_RULE.full20 + ")" : "") + (bonus ? " · 파인만 설명 보너스 +" + bonus : "");
      return addXP(o.mode, xp, why, function (g) {
        g.sec = (g.sec || 0) + (o.seconds || 0);
        g.calls = (g.calls || 0) + 1;
        if (full) g.full20 = (g.full20 || 0) + 1;
      });
    }
    function growthOnTest(rec) {
      return addXP(rec.mode, XP_RULE.test, "1분 레벨 테스트 완료", function (g) { g.tests = (g.tests || 0) + 1; });
    }
    window.__completeReview = function (id) {
      var arr = loadReviewCards(), card = null;
      for (var i = 0; i < arr.length; i++) if (arr[i].id === id) card = arr[i];
      if (!card) return null;
      if (card.reviewed) { toast("이미 복습을 마친 카드예요", 1800); return null; }
      card.reviewed = Date.now();
      saveReviewCard(card);
      var r = addXP(card.mode, XP_RULE.review, "복습 카드 3줄 복습 완료", function (g) { g.reviews = (g.reviews || 0) + 1; });
      openScorecard(card);
      return r;
    };
    function skillRow(label, v, prev) {
      if (v === undefined || v === null || !isFinite(Number(v))) return "";
      var d = (prev !== undefined && prev !== null && isFinite(Number(prev))) ? Number(v) - Number(prev) : null;
      return '<div class="gr-sk"><span>' + label + '</span><span class="bar"><i style="width:' + clampN(v, 0, 100) + '%"></i></span><b>' + Number(v) +
        (d === null ? "" : '<em class="' + (d > 0 ? "gr-up" : "") + '">' + (d > 0 ? "▲" + d : d < 0 ? "▼" + (-d) : "–") + "</em>") + "</b></div>";
    }
    function levelTestHistory(mode) {
      var out = [];
      Object.keys(LANGS).forEach(function (l) {
        try { (JSON.parse(getStore(levelTestKey(l, mode), "[]")) || []).forEach(function (r) { out.push(r); }); } catch (e) {}
      });
      out.sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
      return out;
    }
    function openGrowthSheet() {
      var mode = userMode(), kids = mode === "kids", g = loadGrowth(mode), gr = gradeOf(g.xp);
      checkBadges(mode, g) && saveGrowth(mode, g);
      var days = 0;
      try { days = streakDays(getStats()); } catch (e) {}
      var tests = levelTestHistory(mode);
      var lt = tests[0], ltPrev = tests[1];
      var nBadges = GROWTH_BADGES.filter(function (b) { return g.badges[b.id]; }).length;
      var body = '<div class="gr-head"><div class="gr-av">' + gr.cur.e + '</div><div class="gr-who">' +
        '<div class="gr-name">' + esc(growthName(mode)) + '<button type="button" onclick="window.__renameGrowth()">이름 바꾸기</button></div>' +
        '<div class="gr-grade">' + gr.cur.e + " " + esc(gr.cur.n) + " · " + gr.cur.cefr + "<small>" + (kids ? "🐥 키즈" : "💼 직장인") + " 등급</small></div></div></div>" +
        '<div class="gr-xp"><div class="gr-xp-bar"><i style="width:' + gr.pct + '%"></i></div><div class="gr-xp-t"><span><b>' + g.xp + " XP</b></span><span>" +
        (gr.next ? "다음 " + gr.next.e + " " + esc(gr.next.n) + "(" + gr.next.cefr + ")까지 <b>" + gr.left + " XP</b>" : "최고 등급이에요 🌳") + "</span></div></div>" +
        '<div class="gr-ladder">' + GROWTH_GRADES.map(function (x, i) {
          return '<div class="gr-step' + (i === gr.idx ? " on" : i < gr.idx ? " done" : "") + '"><span class="e">' + x.e + "</span><b>" + esc(x.n) + "</b><small>" + x.cefr + "</small></div>";
        }).join("") + "</div>" +
        '<div class="gr-stats">' +
        '<div class="gr-stat"><div class="l">🔥 연속 학습일</div><div class="v">' + days + "<small>일</small></div><div class=\"d\">" + (days ? "오늘도 이어가 봐요" : "오늘 첫 통화로 시작!") + "</div></div>" +
        '<div class="gr-stat"><div class="l">⏱️ 누적 통화</div><div class="v">' + Math.floor((g.sec || 0) / 60) + "<small>분</small></div><div class=\"d\">통화 " + (g.calls || 0) + "번 · 완주 " + (g.full20 || 0) + "번</div></div>" +
        '<div class="gr-stat"><div class="l">🎯 레벨 테스트</div><div class="v">' + (lt ? (Number(lt.score) || 0) + "<small>점</small>" : "–") + "</div><div class=\"d" + (lt && ltPrev && lt.score > ltPrev.score ? " gr-up" : "") + "\">" +
        (lt ? (ltPrev ? (Number(lt.score) >= Number(ltPrev.score) ? "지난번보다 +" + ((Number(lt.score) || 0) - (Number(ltPrev.score) || 0)) + "점" : "지난번 " + (Number(ltPrev.score) || 0) + "점") : esc(lt.label) + " · " + esc(LANGS[lt.lang] ? LANGS[lt.lang].label : "")) : "아직 안 봤어요") + "</div></div>" +
        '<div class="gr-stat"><div class="l">🏅 달성 배지</div><div class="v">' + nBadges + "<small>/ " + GROWTH_BADGES.length + "</small></div><div class=\"d\">복습 완료 " + (g.reviews || 0) + "번</div></div>" +
        "</div>" +
        '<div class="gr-sec"><div class="t">🎯 레벨 테스트 점수 변화 · 발음 · 유창성 · 어휘</div>' +
        (tests.length ? tests.slice(0, 4).map(function (r, i) {
          var p = tests[i + 1] || null, samelang = p && p.lang === r.lang ? p : null;
          var sk = r.skills || {}, ps = (samelang && samelang.skills) || {};
          var rows = skillRow("발음", sk.pron, ps.pron) + skillRow("유창성", sk.fluency, ps.fluency) + skillRow("어휘", sk.vocab, ps.vocab);
          return '<div class="gr-test"><div class="h"><span>' + esc(r.date) + " · " + esc(LANGS[r.lang] ? LANGS[r.lang].label : r.lang) + "</span><span><b>" + (Number(r.score) || 0) + "점</b> · " + esc(r.label) + "</span></div>" +
            (rows || '<div class="sc-line sub">이 기록은 세부 점수 없이 종합 점수만 있어요.</div>') + "</div>";
        }).join("") : '<div class="gr-empty">1분 레벨 테스트를 보면 발음·유창성·어휘 점수가 여기에 쌓여요.</div>') + "</div>" +
        '<div class="gr-sec"><div class="t">🏅 달성 배지</div><div class="gr-badges">' + GROWTH_BADGES.map(function (b) {
          var on = !!g.badges[b.id];
          return '<div class="gr-badge' + (on ? "" : " off") + '" title="' + esc(on ? b.n + " · " + g.badges[b.id] : b.n + " · 아직") + '"><span class="e">' + b.e + "</span><b>" + esc(b.n) + "</b></div>";
        }).join("") + "</div></div>" +
        '<div class="sc-line sub" style="margin-top:12px;">XP: 통화 ' + XP_RULE.callBase + " + 1분당 " + XP_RULE.perMin + " · 20분 완주 +" + XP_RULE.full20 + " · 레벨 테스트 +" + XP_RULE.test + " · 복습 완료 +" + XP_RULE.review + " · 🧠 파인만 설명 +" + XP_RULE.feynman + ". 💼 직장인과 🐥 키즈 등급은 따로 쌓여요.</div>";
      openModeSheet("🌱 내 성장", (kids ? "🐥 키즈" : "💼 직장인") + " · " + gr.cur.n + " " + gr.cur.cefr, body,
        '<button type="button" class="btn" style="width:100%;" onclick="window.__closeModeSheet(); window.__startCoaching()">오늘의 20분 통화 시작</button>' +
        '<button type="button" class="btn ghost" style="width:100%; margin-top:6px;" onclick="window.__closeModeSheet()">닫기</button>');
      var sh = $("modeSheet"); if (sh) sh.setAttribute("data-growth", "1");
    }
    window.__openGrowth = function () { openGrowthSheet(); };
    window.__renameGrowth = function () {
      var cur = getStore("s365_nickname", ""), v = null;
      try { v = window.prompt("내 이름(별명)을 적어 주세요", cur || growthName()); } catch (e) { v = null; }
      if (v === null) return;
      v = String(v).replace(/[<>]/g, "").trim().slice(0, 16);
      setStore("s365_nickname", v);
      openGrowthSheet();
    };

    /* ---------- 공용 시트 ---------- */
    function openModeSheet(title, sub, body, foot) {
      setTxt("modeSheetTitle", title); setTxt("modeSheetSub", sub);
      setHTML("modeSheetBody", body); setHTML("modeSheetFoot", foot);
      var sh = $("modeSheet"); if (sh) { sh.removeAttribute("data-card"); sh.removeAttribute("data-growth"); sh.classList.add("show"); }
      document.body.classList.add("sheet-open");
    }
    window.__closeModeSheet = function () {
      var sh = $("modeSheet"); if (sh) sh.classList.remove("show");
      document.body.classList.remove("sheet-open");
    };

    /* ---------- 첫 화면 · 모드 스위치 · 추천 상황 · 복습 ---------- */
    function renderModeHome() {
      var mode = userMode(), kids = mode === "kids";
      document.body.setAttribute("data-umode", mode);
      try { renderGrowthChip(); } catch (e) {}
      var sw = $("modeSwitch");
      if (sw) {
        var bs = sw.querySelectorAll("button");
        for (var i = 0; i < bs.length; i++) {
          var on = bs[i].getAttribute("data-mode") === mode;
          bs[i].classList.toggle("on", on);
          bs[i].setAttribute("aria-pressed", on ? "true" : "false");
        }
      }
      var ft = $("feynToggle");
      if (ft) {
        var fo = feynmanOn();
        ft.classList.toggle("on", fo);
        ft.setAttribute("aria-pressed", fo ? "true" : "false");
        setTxt("feynToggleSub", fo ? "켜짐 · 쉽게 듣고 내 말로 다시 설명해요" : "쉽게 설명 듣고 내 말로 다시 설명해요");
      }
      var cur = getStore("s365_topic_" + currentLang, "");
      setHTML("situationCards", todaySituations(mode).map(function (x) {
        var on = cur === x.id;
        return '<button type="button" class="sit-card' + (on ? " on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '" onclick="window.__pickSituation(\'' + x.id + '\')">' +
          '<span class="sit-e">' + x.s.e + '</span><span class="sit-b"><b>' + esc(x.s.n) + "</b><span>" + esc(x.s.d) + '</span></span><span class="sit-check">' + (on ? "✓" : "") + "</span></button>";
      }).join(""));
      setTxt("situationTitle", kids ? "오늘의 재밌는 주제" : "오늘의 실전 5분 주제");
      var d = topicDetail(currentLang);
      setTxt("homeCtaSub", (d ? d.t.n : "자유 대화") + " · " + LANGS[currentLang].label + " " + profIdx() + "단계" + (feynmanOn() ? " · 🧠 파인만" : ""));
      updateHomeSummary();
      var lt = latestLevelTest();
      var ltBtn = $("btnLevelTest");
      if (ltBtn) {
        ltBtn.innerHTML = levelTestOn()
          ? "🎯 레벨 테스트 중<small>" + levelTest.answers.length + " / " + LT_TURNS + "</small>"
          : "🎯 1분 레벨 테스트<small>" + (lt ? esc(lt.label) + " · " + lt.stage + "단계" : "지금 내 수준 알아보기") + "</small>";
      }
      var card = latestReviewCard(mode), rb = $("btnReviewCard");
      if (rb) {
        rb.classList.toggle("empty", !card);
        rb.innerHTML = (kids ? "⭐ 복습 카드" : "📝 복습 카드") + "<small>" + (card ? esc(card.date.slice(5).replace("-", "/")) + " · " + (kids ? card.stars + "개 별" : card.total + "점") : "통화 후에 생겨요") + "</small>";
      }
      updateCallProgress();
      var hb = $("btnHint");
      if (hb) hb.innerHTML = ico("lightbulb") + (kids ? "힌트 보기" : "힌트");
    }
    window.__toggleFeynman = function () {
      if (isCalling) { toast("통화를 끝낸 뒤 바꿀 수 있어요", 2400); return; }
      var on = !feynmanOn();
      setFeynman(on);
      renderModeHome();
      refreshRole();
      toast(on
        ? (isKids() ? "🧠 파인만 설명 연습 · 쉬운 설명을 듣고 내 말로 다시 말해 봐요" : "🧠 파인만 설명 연습 · 쉽게 듣고 내 말로 다시 설명해요")
        : "파인만 설명 연습을 껐어요 · 평소 대화로 진행해요", 2800);
    };
    window.__setMode = function (mode) {
      mode = mode === "kids" ? "kids" : "work";
      if (mode === userMode()) return;
      if (isCalling) { toast("통화를 끝낸 뒤 모드를 바꿀 수 있어요", 2400); return; }
      setTimeout(function () { duoCall("onChange"); }, 0);
      setStore(MODE_KEY, mode);
      cancelLevelTest();
      // 다른 모드의 추천 상황이 골라져 있으면 비웁니다
      var cur = getStore("s365_topic_" + currentLang, "");
      if (/^m[wk]\./.test(cur)) setStore("s365_topic_" + currentLang, "");
      // 아직 대화를 시작하지 않았으면 첫인사도 모드에 맞게 바꿉니다
      var list = chats[currentLang] || [];
      if (list.length === 1 && list[0].sender === "coach" && isGreetingText(currentLang, list[0].target)) {
        var g = modeGreeting(currentLang);
        list[0] = { sender: "coach", target: g.t, reading: g.r, kor: g.p, ko: g.k };
      }
      var lvNow = profIdx();
      applyLevelRate(lvNow);
      if ($("stageSelect")) $("stageSelect").value = String(lvNow);
      refreshRole(); refreshSidebar(); renderLangCards(); renderLevels(); renderProgressUI();
      renderTopics(); renderChat(); renderModeHome();
      toast(mode === "kids" ? "🐥 키즈 모드 · 천천히, 쉽고 재밌게 말해요" : "💼 직장인 모드 · 실전 5분 상황으로 연습해요", 2400);
    };
    // 주제 카드: 누르면 고르기(다시 누르면 자유 대화) · 시작은 큰 통화 버튼 하나로
    window.__pickSituation = function (id) {
      if (isCalling) { toast("통화를 끝낸 뒤 주제를 바꿀 수 있어요", 2200); return; }
      var d = modeTopicById(id);
      if (!d) return;
      var cur = getStore("s365_topic_" + currentLang, "");
      setStore("s365_topic_" + currentLang, cur === id ? "" : id);
      renderTopics(); renderModeHome();
    };
    window.__openLatestReview = function () {
      var card = latestReviewCard();
      if (!card) { toast("통화를 한 번 마치면 복습 카드가 생겨요", 2400); return; }
      openScorecard(card);
    };
    // 한 줄 요약: 연속 학습 · 언어 · 단계
    function updateHomeSummary() {
      var el = $("homeSummary");
      if (!el) return;
      var days = 0;
      try { days = streakDays(getStats()); } catch (e) {}
      el.innerHTML = (days ? "🔥 <b>" + days + "일 연속</b>" : "🔥 오늘 첫 통화를 해 봐요") + " · " + esc(LANGS[currentLang].label) + " · <b>" + profIdx() + "단계 " + esc(profName()) + "</b> ›";
    }
    // 통화·레벨 테스트 진행 바
    function updateCallProgress() {
      var box = $("callProgress"), fill = $("cpFill"), txt = $("cpText");
      if (!box || !fill || !txt) return;
      var pct, label, test = false;
      if (levelTestOn()) {
        test = true;
        var left = Math.max(0, LT_SECONDS - callSeconds);
        pct = Math.max(levelTest.answers.length / LT_TURNS, Math.min(1, callSeconds / LT_SECONDS) * 0.25) * 100;
        label = "질문 " + Math.min(LT_TURNS, levelTest.answers.length + 1) + "/" + LT_TURNS + " · 0:" + String(left).padStart(2, "0");
      } else if (exam && exam.active) {
        test = true;
        pct = exam.answers.length / EXAM_QUESTIONS * 100;
        label = "승급 시험 " + Math.min(EXAM_QUESTIONS, exam.answers.length + 1) + "/" + EXAM_QUESTIONS;
      } else {
        pct = Math.min(1, callSeconds / LESSON_LIMIT) * 100;
        label = String(Math.floor(callSeconds / 60)).padStart(2, "0") + ":" + String(callSeconds % 60).padStart(2, "0") + " / 20:00";
      }
      box.classList.toggle("test", test);
      fill.style.width = Math.round(pct) + "%";
      txt.textContent = label;
      var bar = box.querySelector(".cp-bar");
      if (bar) bar.setAttribute("aria-valuenow", String(Math.round(pct)));
    }
    // 자잘한 옵션(언어·단계·승급 진행·주제 24개)은 설정 시트 안으로 옮깁니다
    function moveCallOptions() {
      var body = $("callOptBody");
      if (!body || body.getAttribute("data-ready")) return;
      function lab(t) { var d = document.createElement("div"); d.className = "opt-label"; d.textContent = t; body.appendChild(d); }
      var ct = document.querySelector("#view-call .ct-row"), pr = document.querySelector("#view-call .prog-row"),
          tp = document.querySelector("#view-call .topic-pick"), lb = document.querySelector("#view-call .level-bar");
      if (ct) { lab("언어"); body.appendChild(ct); }
      if (lb) { lab("단계"); body.appendChild(lb); }
      if (pr) { lab("승급 진행"); body.appendChild(pr); }
      if (tp) { lab("주제 더 보기 (24개)"); body.appendChild(tp); }
      body.setAttribute("data-ready", "1");
    }
    window.__openCallOpts = function () {
      moveCallOptions();
      renderTopics();
      var sh = $("callOptSheet"); if (sh) sh.classList.add("show");
      document.body.classList.add("sheet-open");
    };
    window.__closeCallOpts = function () {
      var sh = $("callOptSheet"); if (sh) sh.classList.remove("show");
      document.body.classList.remove("sheet-open");
      renderModeHome();
    };
    function setCallingClass() { document.body.classList.toggle("s365-calling", !!isCalling); }


    /* ---------- v14 듀오링고형 학습 모듈 다리 (window.__s365core) ----------
       학습 패스·레슨·단어/오답·퀘스트는 아래 별도 스크립트(window.__s365duo)가 맡고,
       메인 앱은 이 다리로만 기능을 빌려 줍니다. */
    function duoCall(fn) {
      var d = window.__s365duo;
      if (!d || typeof d[fn] !== "function") return null;
      var args = Array.prototype.slice.call(arguments, 1);
      try { return d[fn].apply(d, args); } catch (e) { if (window.console && console.warn) console.warn("[Study365 학습 모듈]", fn, e); return null; }
    }
    var LANG_FLAGS = { en: "🇺🇸", zh: "🇨🇳", ja: "🇯🇵" };
    if (window.S365Live && typeof window.S365Live.create === "function") {
      LV = window.S365Live.create({
        isCalling: function () { return isCalling; },
        setCalling: function (v) { isCalling = !!v; try { syncCallButtons(); } catch (e) {} },
        mode: function () { return userMode(); },
        lang: function () { return currentLang; },
        getChats: function () { return chats[currentLang]; },
        getStore: getStore, setStore: setStore,
        providerKey: function () { return providerKey(); },
        getProvider: function () { return getProvider(); },
        getACtx: function () { return getACtx(); },
        setAudioSession: function (t) { try { setAudioSession(t); } catch (e) {} },
        isIOS: function () { return isIOS; },
        log: function (m) { try { logSR(m); } catch (e) {} },
        toast: function (m, ms) { toast(m, ms); },
        setPhase: function (p) { setPhase(p); },
        renderDock: function () { try { renderDock(); } catch (e) {} },
        clearSpeaking: function () { try { clearSpeaking(); } catch (e) {} },
        syncCallButtons: function () { try { syncCallButtons(); } catch (e) {} },
        startTimer: function () { startTimer(); },
        bumpStat: function (f, n) { bumpStat(f, n); },
        addTurn: function () { sessionTurns++; },
        setSpeakingIdx: function (i) { speakingIdx = i; },
        queueRender: queueRender, queueTailRender: queueTailRender,
        showLive: function (t) { showLive(t); }, renderChat: function () { renderChat(); },
        maybeEarlyTip: function (ci, ui, force) { maybeEarlyTip(ci, ui, force); },
        enrichLive: function (ci, ui, learner) { enrichLive(ci, ui, learner); },
        noteExamAnswer: function (t) { noteExamAnswer(t); },
        systemPrompt: function () { return liveSystemPrompt(); },
        onReady: function () { missionStarted(); },
        onGiveUp: function (info) { onLiveGiveUp(info); },
        recordDiag: function (entry) { recordCallDiag(entry); },
        setStatusLine: function (t) { if ($("statusLine")) $("statusLine").textContent = t; },
        setBigLabel: function (t) { if ($("bigLabel")) $("bigLabel").textContent = t; },
        wavesLoud: function () {
          var w = $("waves"); if (!w) return;
          w.classList.add("loud");
          clearTimeout(liveLoudTimer);
          liveLoudTimer = setTimeout(function () { w.classList.remove("loud"); }, 300);
        },
      });
    }
    window.__s365core = {
      version: APP_VERSION,
      mode: function () { return userMode(); },
      setMode: function (m) { window.__setMode(m); },
      lang: function () { return currentLang; },
      setLang: function (l) { if (LANGS[l] && l !== currentLang) window.__setLang(l); },
      langs: function () { return ["en", "zh", "ja"].map(function (k) { return { id: k, label: LANGS[k].label, flag: LANG_FLAGS[k] }; }); },
      langCode: function (l) { var x = LANGS[l || currentLang]; return x ? x.code : "en-US"; },
      get: function (k, d) { return getStore(k, d); },
      set: function (k, v) { setStore(k, String(v)); },
      toast: function (m, ms) { toast(m, ms); },
      esc: function (x) { return esc(x); },
      speak: function (t) { try { speakText(String(t || "")); } catch (e) {} },
      speakIn: function (t, l) { try { speakText(String(t || ""), l); } catch (e) {} },
      addXP: function (mode, n, why) { try { return addXP(mode, n, why); } catch (e) { return null; } },
      growth: function (mode) {
        try {
          var g = loadGrowth(mode), gr = gradeOf(g.xp);
          return { xp: g.xp, e: gr.cur.e, n: gr.cur.n, cefr: gr.cur.cefr, pct: gr.pct, next: gr.next ? { e: gr.next.e, n: gr.next.n, cefr: gr.next.cefr, left: gr.left } : null };
        } catch (e) { return null; }
      },
      streak: function () { try { return streakDays(getStats()); } catch (e) { return 0; } },
      addStudySeconds: function (sec) { sec = Math.max(0, Math.min(3600, Math.round(Number(sec) || 0))); bumpStat("les", 1); if (sec) bumpStat("sec", sec); try { updateHomeSummary(); } catch (e) {} duoCall("renderTop"); },
      aiReady: function () { return s365AIReady(); },
      ai: function (sys, user, maxTok) { return modeAI(sys, user, maxTok); },
      startMission: function (o) {
        o = o || {};
        var x = {};
        if (o.x && o.x.t) ["zh", "en", "ja"].forEach(function (k) { x[k] = { t: String(o.x.t), r: String(o.x.r || ""), kor: String(o.x.koRead || ""), romaji: String(o.x.romaji || ""), ko: String(o.x.ko || "") }; });
        missionSit = {
          lang: currentLang, mode: userMode(), e: "📞", n: cleanSnippet(String(o.title || "실전 전화 미션"), 40),
          d: cleanSnippet(String(o.desc || ""), 120), h: cleanSnippet(String(o.desc || ""), 120), ko: cleanSnippet(String(o.desc || ""), 120),
          topic: cleanSnippet(String(o.topic || ""), 160), x: x, unitId: String(o.unitId || "")
        };
        pendingMission = { mode: userMode(), lang: currentLang, level: o.level || profIdx(), unitId: String(o.unitId || ""), u: o.u };
        // 아이폰: 아래 setTimeout(120ms) 은 사용자 제스처 밖이라 그때 new AudioContext 하면 소리가 묶입니다.
        // 이 함수는 클릭 핸들러 안에서 곧바로 불리므로 지금 오디오 장치를 깨워 둡니다(v15.0.1).
        try { getACtx(); } catch (e) {}
        window.__tab("call");
        setTimeout(function () { window.__startCoaching(); }, 120);
      },
      level: function () { return profIdx(); },
      levelOf: function (l) { return profIdx(l); },
      maxLevel: function () { return maxLevel(); },
      setLevel: function (n) { setLevel(n); },
      openTab: function (n) { window.__tab(n); },
      isDark: function () { return !!darkMode; },
      getSR: function () { return getSR(); },
      today: function () { return dayKey(new Date()); }
    };
    function initDuo() {
      duoCall("init");
      duoCall("renderTop");
      var start = getStore("s365_start_tab", "path");
      window.__tab(NAV_IDS[start] ? start : "path");
    }

    /* ---------------- 시작 ---------------- */
    hydrateIcons();
    initGate();
    initVersionBanner();
    // v10: 어드민 원격 설정(공지·메뉴)을 조용히 반영
    try { loadRemoteConfig(); } catch (e) { /* 무시 */ }
    if ($("appVersionLabel")) $("appVersionLabel").textContent = APP_VERSION;
    if ($("settingsVersionChip")) $("settingsVersionChip").textContent = APP_VERSION;
    // v9: 기기 간 동기화 (로그인 전이면 설정 카드에서 Google 로그인만 눌러 주세요)
    try { initStudyCloudSync(); } catch (e) { if (window.console && console.warn) console.warn("v9 동기화 초기화 실패:", e); }
    // v11: 무료 체험 (구글 로그인만 하면 API 키 없이 대화)
    try { initTrial(); } catch (e) { if (window.console && console.warn) console.warn("v11 무료 체험 초기화 실패:", e); }
    if ($("sbVersion")) $("sbVersion").textContent = APP_VERSION;
    // 지난번에 사이드바를 접어 두었으면 그대로 접어 둡니다
    if (getStore("s365_sb_collapsed", "0") === "1") document.body.classList.add("sb-collapsed");
    applyTheme();
    window.__setLang(getStore("s365_lang", "zh"));
    renderLangCards(); renderLevels(); refreshSidebar();
    renderTopics(); renderProgressUI(); renderMemory(); renderReports();
    moveCallOptions();
    renderModeHome();
    // v15: 커리큘럼은 curriculum/*.json 에서 불러옵니다 (index.html 에서 분리)
    if (window.S365Curriculum && typeof window.S365Curriculum.load === "function") {
      window.S365Curriculum.load().then(function () {
        initDuo();
      }).catch(function (err) {
        if (window.console && console.warn) console.warn("커리큘럼 로드 실패:", err);
        toast("커리큘럼을 불러오지 못했어요. 새로고침해 주세요.", 4000);
        initDuo();
      });
    } else {
      initDuo();
    }
    setTimeout(function () { try { generateVocab(currentLang, false); } catch (e) {} }, 2500);
    if (inAppBrowser()) setTimeout(function () { toast("앱 내 브라우저에서는 음성인식이 안 될 수 있어요. 크롬/사파리로 열어주세요.", 5000); }, 800);
  })();
