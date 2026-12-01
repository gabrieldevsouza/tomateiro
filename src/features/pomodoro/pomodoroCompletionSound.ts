// Older Safari/WebKit exposes Web Audio under its original prefixed name.
declare const webkitAudioContext: typeof AudioContext | undefined;

export class PomodoroCompletionSound {
	private context: AudioContext | null = null;
	private lastCompletionId: number;

	constructor(initialCompletionId: number) {
		this.lastCompletionId = initialCompletionId;
	}

	// Called directly by Play so the WebView can unlock its audio output.
	async prepare() {
		try {
			if (!this.context) {
				if (typeof AudioContext !== "undefined") this.context = new AudioContext();
				else if (typeof webkitAudioContext !== "undefined") this.context = new webkitAudioContext();
				else return;
			}
			if (this.context.state !== "running") await this.context.resume();
		} catch {
			// The timer still works when audio output is unavailable.
		}
	}

	notify(completionId: number) {
		if (completionId <= this.lastCompletionId) return;
		this.lastCompletionId = completionId;

		const context = this.context;
		if (context?.state !== "running") return;
		try {
			const oscillator = context.createOscillator();
			const envelope = context.createGain();
			const start = context.currentTime;
			const end = start + 0.4;

			oscillator.frequency.value = 880;
			envelope.gain.setValueAtTime(0, start);
			envelope.gain.linearRampToValueAtTime(0.22, start + 0.015);
			envelope.gain.exponentialRampToValueAtTime(0.001, end);
			oscillator.connect(envelope);
			envelope.connect(context.destination);
			oscillator.start(start);
			oscillator.stop(end);
		} catch {
			// A failed notification still consumes this completion.
		}
	}

	async dispose() {
		const context = this.context;
		this.context = null;
		try {
			await context?.close();
		} catch {
			// The device may already have closed the context.
		}
	}
}
