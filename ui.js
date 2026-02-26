// ui.js
import { State } from './state.js';

export const UI = {
    startScreen: document.getElementById('start-screen'),
    startButton: document.getElementById('start-button'),
    uiLayer: document.getElementById('ui-layer'),
    itemCountSpan: document.getElementById('item-count'),
    storyText: document.getElementById('story-text'),
    endingScreen: document.getElementById('ending-screen'),
    endingTitle: document.getElementById('ending-title'),
    endingDesc: document.getElementById('ending-desc'),
    bloodOverlay: document.getElementById('blood-overlay'),
    transitionOverlay: document.getElementById('transition-overlay'),
    collectionMessages: [
        "첫 번째 조각... 누군가의 흐릿한 형상이 떠오른다.",
        "두 번째 조각... 잊고 있었던 두려움이 밀려온다.",
        "세 번째 조각... 하지만 이 공간은 무너지고 있다."
    ]
};

// 메인 루프에서 주입될 콜백
export let onStageChange = null;
export function setOnStageChange(callback) {
    onStageChange = callback;
}

export function checkEndGame() {
    if (State.currentStage === 1 && State.collectedItems >= State.totalItems && !State.isTransitioning) {
        // 스테이지 1 클리어 -> 스테이지 2(평원)로 전환
        State.isTransitioning = true;

        // 1. 화면 암전
        UI.transitionOverlay.classList.add('active');
        UI.storyText.innerText = "과거의 기억이 형체를 갖추고 쫓아오기 시작했다... 도망쳐야 해.";
        UI.storyText.style.opacity = 1;

        // 2. 4초 뒤에 씬 교체 (콜백) 트리거
        setTimeout(() => {
            State.currentStage = 2;
            if (onStageChange) onStageChange();

            UI.storyText.style.opacity = 0;
            setTimeout(() => {
                UI.storyText.innerText = "마주하고 싶지 않은 나 자신으로부터, 저 멀리 빛나는 안식처로 달려라!";
                UI.storyText.style.color = "#ffcccc";
                UI.storyText.style.opacity = 1;
            }, 2000);

            // 암전 해제
            UI.transitionOverlay.classList.remove('active');
            State.isTransitioning = false;
        }, 4000);

    } else if (State.currentStage === 2 && State.collectedItems >= 4) {
        // 스테이지 2 안식처 도달 시 (아이템 4로 간주)
        State.isGameOver = true;
        State.controls.unlock();

        UI.uiLayer.classList.add('hidden');
        UI.endingScreen.classList.remove('hidden');
        UI.endingTitle.innerText = "과거를 비워냈습니다";
        UI.endingTitle.style.color = "#88ff88";
        UI.endingDesc.innerText = "자신을 옭아매던 끔찍한 기억의 추격으로부터 무사히 벗어났습니다.\n(플레이해 주셔서 감사합니다)";

        if (State.audioCtx) {
            if (State.droneOsc1) State.droneOsc1.stop();
            if (State.droneOsc2) State.droneOsc2.stop();
            if (State.windNoise) State.windNoise.stop();
            if (State.whisperNoise) State.whisperNoise.stop();
            if (State.whisperLfo) State.whisperLfo.stop();
            State.audioCtx.close();
        }
    }
}

// 몬스터에게 잡혔을 때 게임 오버 연출
export function triggerGameOverByMonster() {
    if (State.isGameOver) return;
    State.isGameOver = true;
    State.controls.unlock();

    UI.bloodOverlay.style.opacity = 1;

    UI.uiLayer.classList.add('hidden');
    UI.endingScreen.classList.remove('hidden');
    UI.endingTitle.innerText = "과거에 삼켜졌다...";
    UI.endingTitle.style.color = "#ff3333";
    UI.endingDesc.innerText = "결국 자신의 기억으로부터 도망치지 못했습니다.\n(새로고침하여 다시 도전하세요)";

    if (State.audioCtx) {
        State.audioCtx.close();
    }
}
