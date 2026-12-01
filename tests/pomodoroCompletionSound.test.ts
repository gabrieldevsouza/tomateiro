import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { PomodoroCompletionSound } from "../src/features/pomodoro/pomodoroCompletionSound";
import {
    createInitialPomodoroTimerState,
    getPomodoroCycleProgress,
    pomodoroTimerReducer,
    type PomodoroTimerAction,
} from "../src/features/pomodoro/model/pomodoroTimer";

const settings = {
    focusDurationMs: 1_000, shortBreakDurationMs: 2_000,
    longBreakDurationMs: 3_000, focusPhasesPerCycle: 2,
};

const contextNames = ["AudioContext", "webkitAudioContext"] as const;
const originalContexts = contextNames.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

beforeEach(() => {
    for (const name of contextNames) Reflect.deleteProperty(globalThis, name);
});

afterEach(() => {
    for (const [name, descriptor] of originalContexts) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
    }
});

function recordAudio(name: typeof contextNames[number] = "AudioContext") {
    const constructed = mock();
    const starts = mock();
    const stop = mock();
    const gain = { setValueAtTime: mock(), linearRampToValueAtTime: mock(), exponentialRampToValueAtTime: mock() };
    class RecordingContext {
        currentTime = 10;
        state = "running";
        destination = {};
        constructor() { constructed(); }
        async close() {}
        createOscillator() {
            return {
                frequency: { value: 440 }, type: "sine", connect() {},
                start(when?: number) { starts(this.type, this.frequency.value, when); },
                stop,
            };
        }
        createGain() { return { gain, connect() {} }; }
    }
    Object.defineProperty(globalThis, name, { configurable: true, value: RecordingContext });
    return { starts, stop, gain, constructed };
}

function session() {
    let state = createInitialPomodoroTimerState(settings);
    const sound = new PomodoroCompletionSound(state.completionId);
    void sound.prepare();
    function commit(...actions: PomodoroTimerAction[]) {
        for (const action of actions) state = pomodoroTimerReducer(state, action);
        // React observes the final committed ID, including when multiple actions batch.
        sound.notify(state.completionId);
        return state;
    }
    return { commit, sound };
}

describe("aviso de conclusão do Pomodoro", () => {
    test("solicita o mesmo som uma vez no prazo de cada foco e pausa", () => {
        const audio = recordAudio();
        const { commit } = session();
        const phases = ["focus", "shortBreak", "focus", "longBreak"];
        const durations = [1_000, 2_000, 1_000, 3_000];
        let now = 0;
        let elapsed = 0;
        for (const [index, phase] of phases.entries()) {
            expect(commit({ type: "start", nowMs: now })).toMatchObject({
                phase, status: "running", remainingMs: durations[index],
            });
            const deadline = now + durations[index];
            expect(commit({ type: "tick", nowMs: deadline - 1 }).remainingMs).toBe(1);
            expect(audio.starts).toHaveBeenCalledTimes(index);
            const ended = commit({ type: "tick", nowMs: deadline });
            expect(audio.starts).toHaveBeenCalledTimes(index + 1);
            expect(ended).toMatchObject({
                phase, status: "completed", remainingMs: 0, endsAtMs: null,
                completionId: index + 1, completedFocusCount: index < 2 ? 1 : 2,
            });
            elapsed += durations[index];
            expect(getPomodoroCycleProgress(ended)).toMatchObject({
                totalDurationMs: 7_000, remainingMs: 7_000 - elapsed,
            });
            now = deadline + 5_000;
            expect(commit({ type: "tick", nowMs: now })).toBe(ended);
            expect(commit()).toBe(ended);
            expect(audio.starts).toHaveBeenCalledTimes(index + 1);
        }
        for (const event of [audio.starts, audio.stop, ...Object.values(audio.gain)]) {
            expect(event).toHaveBeenCalledTimes(4);
            for (const call of event.mock.calls) expect(call).toEqual(event.mock.calls[0]);
        }
        const next = commit({ type: "start", nowMs: now });
        expect(next).toMatchObject({ phase: "focus", status: "running", cyclePhaseIndex: 0 });
        expect(audio.starts).toHaveBeenCalledTimes(4);
    });

    for (const type of ["pause", "addMinute"] as const) {
        test(`${type} fica em silêncio antes do prazo e reconhece a expiração no limite`, () => {
            const { starts } = recordAudio();
            const { commit } = session();
            commit({ type: "start", nowMs: 0 });
            const early = commit({ type, nowMs: 999 });
            expect(early.remainingMs).toBe(type === "pause" ? 1 : 60_001);
            expect(early.status).toBe(type === "pause" ? "paused" : "running");
            expect(starts).toHaveBeenCalledTimes(0);
            commit({ type: "restart" });
            commit({ type: "start", nowMs: 2_000 });
            expect(commit({ type, nowMs: 3_000 }).status).toBe("completed");
            expect(starts).toHaveBeenCalledTimes(1);
            commit({ type: "tick", nowMs: 4_000 });
            expect(starts).toHaveBeenCalledTimes(1);
        });
    }

    test("Skip e Restart antes do vencimento preservam o silêncio", () => {
        const { starts } = recordAudio();
        const { commit } = session();
        commit({ type: "start", nowMs: 0 });
        commit({ type: "tick", nowMs: 999 });
        expect(commit({ type: "skip" })).toMatchObject({ phase: "shortBreak", status: "ready" });
        commit({ type: "start", nowMs: 1_000 });
        commit({ type: "tick", nowMs: 2_999 });
        expect(commit({ type: "restart" })).toMatchObject({ phase: "shortBreak", status: "ready" });
        expect(starts).toHaveBeenCalledTimes(0);
    });

    test("tick seguido de nova configuração no mesmo evento toca ao voltar para ready", () => {
        const { starts } = recordAudio();
        const { commit } = session();
        commit({ type: "start", nowMs: 0 });
        const ready = commit(
            { type: "tick", nowMs: 1_000 },
            { type: "configure", settings: { ...settings, focusDurationMs: 4_000 } },
        );
        expect(ready).toMatchObject({
            phase: "focus", status: "ready", remainingMs: 4_000, completionId: 1, completedFocusCount: 1,
        });
        expect(starts).toHaveBeenCalledTimes(1);
        commit();
        expect(starts).toHaveBeenCalledTimes(1);
        commit({ type: "start", nowMs: 3_000 });
        commit({ type: "tick", nowMs: 7_000 });
        expect(starts).toHaveBeenCalledTimes(2);
    });

    test("uma falha do dispositivo consome a conclusão e a seguinte volta a tocar", () => {
        const { starts } = recordAudio();
        const { commit } = session();
        starts.mockImplementationOnce(() => { throw new Error("Audio device disconnected"); });
        commit({ type: "start", nowMs: 0 });
        expect(commit({ type: "tick", nowMs: 1_000 }).status).toBe("completed");
        commit();
        expect(starts).toHaveBeenCalledTimes(1);
        commit({ type: "start", nowMs: 4_000 });
        expect(commit({ type: "tick", nowMs: 6_000 }).phase).toBe("shortBreak");
        expect(starts).toHaveBeenCalledTimes(2);
    });

    test("a falta da API de áudio preserva o vencimento e o próximo Play", async () => {
        const { commit, sound } = session();
        commit({ type: "start", nowMs: 0 });
        expect(commit({ type: "tick", nowMs: 1_000 })).toMatchObject({
            phase: "focus", status: "completed", remainingMs: 0, completedFocusCount: 1, completionId: 1,
        });
        expect(commit({ type: "start", nowMs: 5_000 })).toMatchObject({
            phase: "shortBreak", status: "running", remainingMs: 2_000, endsAtMs: 7_000,
        });
        await sound.dispose();
    });

    test("usa webkitAudioContext quando só ele existe e reutiliza a instância no Play", async () => {
        const webkit = recordAudio("webkitAudioContext");
        const { commit, sound } = session();
        await sound.prepare();
        commit({ type: "start", nowMs: 0 });
        commit({ type: "tick", nowMs: 1_000 });
        commit();
        expect(webkit.constructed).toHaveBeenCalledTimes(1);
        expect(webkit.starts.mock.calls).toEqual([["sine", 880, 10]]);
    });

    test("prefere AudioContext quando os dois construtores estão disponíveis", () => {
        const standard = recordAudio();
        const webkit = recordAudio("webkitAudioContext");
        const { commit } = session();
        commit({ type: "start", nowMs: 0 });
        commit({ type: "tick", nowMs: 1_000 });
        expect(standard.constructed).toHaveBeenCalledTimes(1);
        expect(standard.starts.mock.calls).toEqual([["sine", 880, 10]]);
        expect(webkit.constructed).toHaveBeenCalledTimes(0);
        expect(webkit.starts).toHaveBeenCalledTimes(0);
    });
});
