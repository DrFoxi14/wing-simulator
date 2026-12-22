import {FFT_SIZE, Spectrum} from "./spectrum.js";

const BLOCK = 4800;
const SLICE = 480;
const RATE = 48000;
const WINDOW = 1920;
const hann = Float64Array.from({length:WINDOW}, (_, i)=>.5-.5*Math.cos(2*Math.PI*i/WINDOW));

const energyAt = (power, hz) => {
	const bin = Math.round(hz * FFT_SIZE / RATE);
	return 20 * Math.log10(Math.max(1e-8, Math.sqrt(Math.max(...power.subarray(bin-1,bin+2))) / (FFT_SIZE / 4)));
};

function band(probe, channel, end, hz) {
	const cosine = 2 * Math.cos(2*Math.PI*hz/RATE);
	let previous = 0, older = 0;
	for (let i=0; i<WINDOW; i++) {
		const relative = end - WINDOW + i;
		const block = probe[relative < 0 ? 0 : 1];
		const next = block[(3+channel)*BLOCK+(relative+BLOCK)%BLOCK] * hann[i] + cosine*previous - older;
		older = previous;
		previous = next;
	}
	const power = previous*previous + older*older - cosine*previous*older;
	return 20*Math.log10(Math.max(1e-8, Math.sqrt(Math.max(0,power))/(WINDOW/4)));
}

export class MonitorReflex {
	constructor(ids, routedInputs) {
		this.ids = ids;
		this.routedInputs = routedInputs;
		this.frames = [];
		this.monitors = ids.map(() => ({bus:new Spectrum(), history:[],
			band4:{f:1000, g:0, q:1}, active:null, next:0, lastPeak:null}));
	}

	process(frame) {
		this.frames.push(frame.probe);
		if (this.frames.length > 4) this.frames.shift();
		const pending = new Map();
		for (const state of this.monitors) state.evidence = null;
		for (let start=0; start<BLOCK; start+=SLICE) {
			const end = frame.end - BLOCK + start + SLICE;
			for (const [i, state] of this.monitors.entries()) {
				const signal = frame.probe.subarray((i+1)*BLOCK+start,(i+1)*BLOCK+start+SLICE);
				state.bus.push([signal,signal]);
				state.bus.analyze();
			}
			for (const [i, state] of this.monitors.entries()) {
				const id = this.ids[i];
				const dominant = state.bus.peak({minHz:280,maxHz:6000,screenHarmonics:false});
				// A strong isolated line can coincide with a harmonic from a different
				// singer. Retain it when the surrounding spectrum supports a resonance.
				const peak = dominant?.prominence >= 34 ? dominant : state.bus.peak({minHz:280,maxHz:6000});
				state.lastPeak = peak;
				if (state.active !== null) {
					const hz = state.active, level = state.bus.levelAt(hz);
					if (end < state.next || pending.has(id)) continue;
					if (state.band4.g > -9 && level >= state.incidentLevel-6 && level > -37) {
						pending.set(id,{id,end,intent:{reason:"feedback",frequency:hz,patch:{g:state.band4.g-3}},
							diagnostic:{busLevel:level, witnessChannel:state.witnessChannel}});
					}
					continue;
				}
				const history = state.history;
				if (state.bus.count < FFT_SIZE) continue;
				history.push({peak,bus:state.bus.power.slice()});
				if (history.length > 22) history.shift();
				if (!peak || history.length < 22 || this.frames.length < 4 || pending.has(id)) continue;
				const stable = history.slice(-6);
				const stableMode = stable.every(row=>row.peak && Math.abs(row.peak.hz-peak.hz)<=4);
				const hz = stableMode ? stable.reduce((sum,row)=>sum+row.peak.hz,0)/stable.length : peak.hz;
				const other = Math.max(...this.monitors.filter(row=>row !== state).map(row=>row.bus.levelAt(hz)));
				const base = history.slice(-20,-9).map(row=>energyAt(row.bus,hz)).sort((a,b)=>a-b);
				const evidence = {hz,level:peak.level,prominence:peak.prominence,stableMode,
					busRise:peak.level-base[5],other};
				if (!state.evidence || evidence.level > state.evidence.level) state.evidence = evidence;
				if (hz < 280 || peak.level < -25 || peak.prominence < 27 || !stableMode || evidence.busRise < 8 ||
					peak.level < other + 3) continue;
				const position = start + SLICE;
				const present = this.frames.slice(-2), previous = this.frames.slice(0,2);
				const witness = this.routedInputs(id).map(channel => {
					const level = band(present,channel,position,hz);
					const baseline = band(previous,channel,position,hz);
					const skirt = Math.max(band(present,channel,position,hz-140),band(present,channel,position,hz+140));
					return {channel:channel+1,level,rise:level-baseline,prominence:level-skirt};
				}).filter(row=>row.level >= -45 && row.rise >= 6 && row.prominence >= 10)
					.sort((a,b)=>b.level-a.level)[0];
				if (!witness) continue;
				evidence.witness = witness;
				pending.set(id,{id,end,intent:{reason:"feedback",frequency:hz,patch:{f:hz,q:10,g:-3}},
					diagnostic:{busLevel:peak.level,witnessChannel:witness.channel,micLevel:witness.level,rivalLevel:other}});
			}
		}
		// If multiple buses claim the same mode, wait for an unambiguous lead.
		const decisions = [...pending.values()];
		return decisions.filter(e=>!decisions.some(other=>other.id!==e.id &&
			Math.abs(other.intent.frequency-e.intent.frequency)<30));
	}

	confirmed(event, band) {
		const state = this.monitors[this.ids.indexOf(event.id)];
		if (state.active === null) {
			state.incidentLevel = event.diagnostic.busLevel;
			state.witnessChannel = event.diagnostic.witnessChannel;
		}
		state.band4 = band;
		state.active = band.f;
		state.next = event.end + Math.round(.15 * RATE);
	}
}
