export const FFT_SIZE = 2048;
export const SAMPLE_RATE = 48000;
const binHz = SAMPLE_RATE / FFT_SIZE;
const bits = Math.log2(FFT_SIZE);
const indices = Uint16Array.from({length: FFT_SIZE}, (_, i) => {
	let reverse = 0;
	for (let bit = 0; bit < bits; bit++) reverse = (reverse << 1) | ((i >> bit) & 1);
	return reverse;
});
const hann = Float64Array.from({length: FFT_SIZE}, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FFT_SIZE));
const cosine = Float64Array.from({length: FFT_SIZE / 2}, (_, i) => Math.cos(-2 * Math.PI * i / FFT_SIZE));
const sine = Float64Array.from({length: FFT_SIZE / 2}, (_, i) => Math.sin(-2 * Math.PI * i / FFT_SIZE));
const toDb = amplitude => 20 * Math.log10(Math.max(1e-8, amplitude));
const partials = [2,3,4,5,0.5,1/3];

export function sharesHarmonicGrowth(history) {
	const from = history[0];
	const middle = history[Math.floor(history.length/2)];
	const to = history.at(-1);
	return to.partials.filter((level,index)=>{
		if (level < Math.max(-82,to.level-39)) return false;
		const start = from.partials[index];
		const mid = middle.partials[index];
		return level-start > 2 && Math.abs((level-start)-(to.level-from.level)) < 2.4 &&
			Math.abs((level-mid)-(to.level-middle.level)) < 2;
	}).length >= 2;
}

export class Spectrum {
	rings = [new Float32Array(FFT_SIZE), new Float32Array(FFT_SIZE)];
	real = new Float64Array(FFT_SIZE);
	imag = new Float64Array(FFT_SIZE);
	power = new Float64Array(FFT_SIZE / 2);
	count = 0;

	push(channels) {
		for (let i = 0; i < channels[0].length; i++) {
			const index = this.count++ % FFT_SIZE;
			this.rings[0][index] = channels[0][i];
			this.rings[1][index] = channels[1][i];
		}
	}

	analyze() {
		if (this.count < FFT_SIZE) return null;
		const energy = this.rings.map(ring => ring.reduce((sum, value) => sum + value * value, 0));
		const ring = this.rings[Number(energy[1] > energy[0])];
		for (let i = 0; i < FFT_SIZE; i++) {
			this.real[indices[i]] = ring[(this.count + i) % FFT_SIZE] * hann[i];
			this.imag[indices[i]] = 0;
		}
		for (let size = 2; size <= FFT_SIZE; size *= 2) {
			const half = size / 2, stride = FFT_SIZE / size;
			for (let start = 0; start < FFT_SIZE; start += size) {
				for (let i = 0; i < half; i++) {
					const a = start + i, b = a + half, k = i * stride;
					const real = cosine[k] * this.real[b] - sine[k] * this.imag[b];
					const imag = cosine[k] * this.imag[b] + sine[k] * this.real[b];
					this.real[b] = this.real[a] - real;
					this.imag[b] = this.imag[a] - imag;
					this.real[a] += real;
					this.imag[a] += imag;
				}
			}
		}
		for (let i = 0; i < this.power.length; i++) {
			this.power[i] = this.real[i] ** 2 + this.imag[i] ** 2;
		}
		return this.power;
	}

	levelAt(frequency) {
		const bin = Math.round(frequency / binHz);
		return toDb(Math.sqrt(Math.max(0, ...this.power.subarray(Math.max(0, bin - 1), bin + 2))) / (FFT_SIZE / 4));
	}

	fingerprint(peak) {
		return {...peak, partials:partials.map(factor=>{
			const hz = peak.hz*factor;
			if (hz < 90 || hz > SAMPLE_RATE/2-160) return -160;
			const level = this.levelAt(hz);
			const shoulders = Math.max(this.levelAt(hz-110),this.levelAt(hz+110));
			return level >= shoulders+6 ? level : -160;
		})};
	}

	peak({minHz = 250, maxHz = 8000, screenHarmonics = true} = {}) {
		let best = null;
		const power = this.power;
		for (let bin = Math.max(9, Math.ceil(minHz / binHz)); bin <= Math.min(power.length - 9, Math.floor(maxHz / binHz)); bin++) {
			if (power[bin] <= power[bin - 1] || power[bin] <= power[bin + 1] || power[bin] < (0.008 * FFT_SIZE / 4) ** 2) continue;
			const left = Math.log(Math.max(power[bin - 1], 1e-20));
			const mid = Math.log(power[bin]);
			const right = Math.log(Math.max(power[bin + 1], 1e-20));
			const delta = 0.5 * (left - right) / (left - 2 * mid + right);
			const hz = (bin + delta) * binHz;
			const level = toDb(Math.exp((mid - (left - right) * delta / 4) / 2) / (FFT_SIZE / 4));
			if (best && level <= best.level) continue;
			const nearby = [];
			for (let distance = 3; distance <= 8; distance++) nearby.push(power[bin - distance], power[bin + distance]);
			nearby.sort((a, b) => a - b);
			const prominence = 10 * Math.log10(power[bin] / Math.max(nearby[6], 1e-15));
			if (prominence < 16) continue;
			if (screenHarmonics && [2, 3, 0.5, 1 / 3].some(factor => {
				const relative = hz * factor;
				return relative < SAMPLE_RATE / 2 && Math.abs(relative - hz) > 3 * binHz &&
					this.levelAt(relative) > level - 13;
			})) continue;
			// A bright higher harmonic can be the strongest isolated local peak.
			// Veto it when the associated lower fundamental is itself dominant.
			if (screenHarmonics && [4, 5].some(order => this.levelAt(hz / order) > level + 3)) continue;
			best = {hz, level, prominence};
		}
		return best;
	}
}
