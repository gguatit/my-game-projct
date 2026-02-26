// debug.js
import { State } from './state.js';

export function initDebug() {
    // 브라우저의 개발자 도구(F12) 콘솔에서 언제든 호출할 수 있도록 window 전역 객체에 등록
    window.tpToMemory = function () {
        if (!State.controls || State.isGameOver) {
            console.log("게임 진행 중이 아니거나 이미 종료되었습니다.");
            return;
        }

        let nearestItem = null;
        let minTargetDist = Infinity;
        const playerPos = State.controls.getObject().position;

        // 수집하지 않은 조각 중 대략적인 최단거리 탐색
        State.items.forEach(itemObj => {
            if (!itemObj.collected) {
                const dist = playerPos.distanceTo(itemObj.mesh.position);
                if (dist < minTargetDist) {
                    minTargetDist = dist;
                    nearestItem = itemObj;
                }
            }
        });

        if (nearestItem) {
            // 조각의 위치 데이터를 복사 (아이템 바로 중심에 겹치지 않도록 z축 오프셋을 미세하게 추가)
            const targetPos = nearestItem.mesh.position.clone();
            targetPos.z += 1.5; // 바라보는 방향에서 약간 뒤쪽으로
            targetPos.y = 2;    // 플레이어 눈높이(y축) 유지

            // 플레이어의 실제 카메라(충돌체) 위치를 덮어씌움 (순간이동)
            State.controls.getObject().position.copy(targetPos);

            console.log("%c[성공] 가장 가까운 '기억의 조각' 근처로 플레이어를 순간이동시켰습니다!", "color: lime; font-weight: bold;");
        } else {
            console.log("맵 상에 더 이상 남은 조각이 없습니다.");
        }
    };

    window.toggleGodMode = function () {
        State.isInvincible = !State.isInvincible;
        if (State.isInvincible) {
            console.log("%c[무적 모드 켜짐] 몬스터와 충돌해도 게임 오버되지 않습니다.", "color: cyan; font-weight: bold; font-size: 14px;");
        } else {
            console.log("%c[무적 모드 꺼짐] 원래 상태로 돌아왔습니다.", "color: gray;");
        }
    };

    console.log("%c[디버그 모듈] 기능 활성화 완료! %c가장 가까운 조각으로 이동하려면 콘솔에 tpToMemory() 를 입력하고 엔터를 누르세요.", "color: orange;", "color: inherit;");
    console.log("%c[디버그 모듈] 몬스터 무적 기능을 켜려면 콘솔에 toggleGodMode() 를 입력하세요.", "color: orange;");
}
