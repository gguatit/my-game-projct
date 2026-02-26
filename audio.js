// audio.js
import { State } from './state.js';

export function initAudio() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    State.audioCtx = new AudioContext();

    State.droneOsc1 = State.audioCtx.createOscillator();
    State.droneOsc2 = State.audioCtx.createOscillator();
    const droneGain = State.audioCtx.createGain();

    State.droneOsc1.type = 'sine';
    State.droneOsc2.type = 'triangle';
    State.droneOsc1.frequency.setValueAtTime(45, State.audioCtx.currentTime);
    State.droneOsc2.frequency.setValueAtTime(46.5, State.audioCtx.currentTime);

    droneGain.gain.setValueAtTime(0.2, State.audioCtx.currentTime);

    State.droneOsc1.connect(droneGain);
    State.droneOsc2.connect(droneGain);
    droneGain.connect(State.audioCtx.destination);

    State.droneOsc1.start();
    State.droneOsc2.start();
}

export function playFootstep() {
    if (!State.audioCtx || State.audioCtx.state === 'suspended') return;

    const bufferSize = State.audioCtx.sampleRate * 0.1;
    const buffer = State.audioCtx.createBuffer(1, bufferSize, State.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    const noise = State.audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = State.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;

    const gain = State.audioCtx.createGain();
    gain.gain.setValueAtTime(0.4, State.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, State.audioCtx.currentTime + 0.1);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(State.audioCtx.destination);

    noise.start();
}

export function playChaseMusic() {
    if (!State.audioCtx || State.audioCtx.state === 'suspended') return;

    // 공통 백색 소음 버퍼 생성 (바람, 속삭임 질감용)
    const bufferSize = State.audioCtx.sampleRate * 2;
    const noiseBuffer = State.audioCtx.createBuffer(1, bufferSize, State.audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
    }

    // 1. 잔디 바람 스치는 소리 (Wind / Grass Rustle)
    State.windNoise = State.audioCtx.createBufferSource();
    State.windNoise.buffer = noiseBuffer;
    State.windNoise.loop = true;

    const windFilter = State.audioCtx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 2500; // 고음역대 스치는 소리
    windFilter.Q.value = 0.5;

    const windGain = State.audioCtx.createGain();
    windGain.gain.value = 0.2; // 기본 바람 볼륨

    // 바람 세기가 주기적으로 흔들리는 느낌을 주기 위한 LFO
    const windLfo = State.audioCtx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.2; // 5초 주기
    const windLfoGain = State.audioCtx.createGain();
    windLfoGain.gain.value = 0.15; // 크기 편차

    windLfo.connect(windLfoGain);
    windLfoGain.connect(windGain.gain);

    State.windNoise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(State.audioCtx.destination);

    State.windNoise.start();
    windLfo.start();


    // 2. 알 수 없는 속삭임 소리 (Uncanny Whispers)
    State.whisperNoise = State.audioCtx.createBufferSource();
    State.whisperNoise.buffer = noiseBuffer;
    State.whisperNoise.loop = true;

    // 인간 발성 Formant 주파수 대역
    const whisperFilter = State.audioCtx.createBiquadFilter();
    whisperFilter.type = 'bandpass';
    whisperFilter.frequency.value = 1400;
    whisperFilter.Q.value = 3.0;

    // 말소리처럼 떨리게 만드는(Syllable) AM 변조기
    const syllableGain = State.audioCtx.createGain();
    syllableGain.gain.value = 0;

    State.whisperLfo = State.audioCtx.createOscillator();
    State.whisperLfo.type = 'sine';
    State.whisperLfo.frequency.value = 7.0; // 1초에 약 7번 떨림 (빠른 옹알이)

    const whisperLfoGain = State.audioCtx.createGain();
    whisperLfoGain.gain.value = 1.0;

    State.whisperLfo.connect(whisperLfoGain);
    whisperLfoGain.connect(syllableGain.gain);

    // 몬스터 거리에 따라 조정될 최종 마스터 볼륨
    const masterWhisperGain = State.audioCtx.createGain();
    masterWhisperGain.gain.value = 0.0; // 처음엔 안들림
    State.whisperGainNode = masterWhisperGain;

    State.whisperNoise.connect(whisperFilter);
    whisperFilter.connect(syllableGain);
    syllableGain.connect(masterWhisperGain);
    masterWhisperGain.connect(State.audioCtx.destination);

    State.whisperNoise.start();
    State.whisperLfo.start();
}

// 지하 문이 열릴 때 쿵! 한 번 울리는 효과음
export function playDoorOpenSound() {
    if (!State.audioCtx || State.audioCtx.state === 'suspended') return;

    // 강력한 "쿵(Thud)" 타격음 1회
    const osc = State.audioCtx.createOscillator();
    osc.type = 'sine';
    // 낮은 킥(묵직한 폭발) 소리처럼 빠르게 피치 하강
    osc.frequency.setValueAtTime(150, State.audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, State.audioCtx.currentTime + 0.3);

    const gainNode = State.audioCtx.createGain();
    gainNode.gain.setValueAtTime(1.0, State.audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, State.audioCtx.currentTime + 0.8); // 짧고 굵게

    osc.connect(gainNode);
    gainNode.connect(State.audioCtx.destination);

    osc.start();
    osc.stop(State.audioCtx.currentTime + 0.8);

    // 타격감을 더해줄 짧은 노이즈
    const bufferSize = State.audioCtx.sampleRate * 0.5;
    const buffer = State.audioCtx.createBuffer(1, bufferSize, State.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.5;
    }

    const noise = State.audioCtx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = State.audioCtx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 400;

    const noiseGain = State.audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.8, State.audioCtx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, State.audioCtx.currentTime + 0.4);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(State.audioCtx.destination);

    noise.start();
}
