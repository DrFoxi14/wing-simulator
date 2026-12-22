const BLOCK = 4800;

class ConcertMeter extends AudioWorkletProcessor {
	constructor({processorOptions:{diagnostic}}) {
		super();
		this.diagnostic = diagnostic;
		this.written = 0;
		this.reset();
	}

	reset() {
		this.pre = new Float64Array(35);
		this.post = new Float64Array(35);
		this.peaks = new Float32Array(3);
		this.powers = new Float64Array(3);
		this.probe = new Float32Array((38 + this.diagnostic.length) * BLOCK);
	}

	process(input, output) {
		const length = output[0][0].length;
		for (let i = 0; i < length; i++) {
			const frame = currentFrame + i;
			if (this.written === 0 && frame % BLOCK !== 0) continue;
			for (let ch = 0; ch < 35; ch++) {
				const offset = ch % 24, group = Number(ch >= 24);
				const pre = input[group][offset]?.[i] ?? 0;
				const post = input[2 + group][offset]?.[i] ?? 0;
				this.pre[ch] += pre * pre;
				this.post[ch] += post * post;
				this.probe[(3+ch)*BLOCK+this.written] = pre;
			}
			for (let route = 0; route < 3; route++) {
				const block = input[4 + route];
				for (const side of block) {
					const value = side[i];
					this.peaks[route] = Math.max(this.peaks[route], Math.abs(value));
					this.powers[route] += value * value / block.length;
				}
				this.probe[route * BLOCK + this.written] = block[0]?.[i] ?? 0;
			}
			for (let k = 0; k < this.diagnostic.length; k++) {
				const ch = this.diagnostic[k];
				this.probe[(38+k)*BLOCK+this.written] = input[2 + Number(ch >= 24)][ch % 24]?.[i] ?? 0;
			}
			if (++this.written === BLOCK) {
				this.port.postMessage({end:frame + 1, pre:this.pre, post:this.post, peaks:this.peaks, powers:this.powers,
					probe:this.probe}, [this.probe.buffer]);
				this.written = 0;
				this.reset();
			}
		}
		return true;
	}
}

registerProcessor("wing-concert-meter", ConcertMeter);
