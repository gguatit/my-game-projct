// controls.js
import { State } from './state.js';
import { createStage1HintParticle } from './stage1/pathfinder.js';
import { createStage2HintParticle } from './stage2/hint.js';

export function setupControls() {
    // 키보드에 따른 상태 업데이트 로직 부여
    const onKeyDown = function (event) {
        switch (event.code) {
            case 'ArrowUp': case 'KeyW': State.moveForward = true; break;
            case 'ArrowLeft': case 'KeyA': State.moveLeft = true; break;
            case 'ArrowDown': case 'KeyS': State.moveBackward = true; break;
            case 'ArrowRight': case 'KeyD': State.moveRight = true; break;
            case 'ShiftLeft': case 'ShiftRight': State.isRunning = true; break;
            case 'Space': State.jumpPressed = true; break;
            case 'KeyQ':
                if (State.controls.isLocked && !State.isGameOver && performance.now() - State.lastHintTime > 3000) {
                    if (State.currentStage === 2) {
                        State.lastHintTime = performance.now();
                        createStage2HintParticle();
                    }
                }
                break;
        }
    };

    const onKeyUp = function (event) {
        switch (event.code) {
            case 'ArrowUp': case 'KeyW': State.moveForward = false; break;
            case 'ArrowLeft': case 'KeyA': State.moveLeft = false; break;
            case 'ArrowDown': case 'KeyS': State.moveBackward = false; break;
            case 'ArrowRight': case 'KeyD': State.moveRight = false; break;
            case 'ShiftLeft': case 'ShiftRight': State.isRunning = false; break;
            case 'Space': State.jumpPressed = false; break;
        }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
}

// 충돌 탐지 로직 (AABB)
const playerRadius = 0.4;

export function checkCollision(pos) {
    const playerMinY = pos.y - 1.9; // 발보다 살짝 위
    const playerMaxY = pos.y + 0.2; // 머리 높이

    for (const wall of State.objects) {
        let halfWidth = 2.5;
        let halfDepth = 2.5;
        let halfHeight = 7.5;

        if (wall.geometry && wall.geometry.parameters) {
            if (wall.geometry.parameters.width) halfWidth = wall.geometry.parameters.width / 2;
            if (wall.geometry.parameters.depth) halfDepth = wall.geometry.parameters.depth / 2;
            if (wall.geometry.parameters.height) halfHeight = wall.geometry.parameters.height / 2;
        }

        const minX = wall.position.x - halfWidth - playerRadius;
        const maxX = wall.position.x + halfWidth + playerRadius;
        const minZ = wall.position.z - halfDepth - playerRadius;
        const maxZ = wall.position.z + halfDepth + playerRadius;

        const minY = wall.position.y - halfHeight;
        const maxY = wall.position.y + halfHeight;

        if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
            if (playerMaxY > minY && playerMinY < maxY) {
                return true;
            }
        }
    }
    return false;
}
