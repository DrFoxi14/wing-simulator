const BLOCK = 4800;
const DECIMATION = 8;
const SIZE = BLOCK / DECIMATION;

function pickup(probe, index) {
	const values = new Float32Array(SIZE);
	let last = 0, power = 0;
	for (let i=0; i<SIZE; i++) {
		const start = (3+index)*BLOCK+i*DECIMATION;
		let mean = 0;
		for (let j=0; j<DECIMATION; j++) mean += probe[start+j];
		mean /= DECIMATION;
		const highpassed = mean - .91*last;
		last = mean;
		values[i] = highpassed;
		power += highpassed*highpassed;
	}
	return {values, db:10*Math.log10(Math.max(1e-12,power/SIZE))};
}

function correlation(a,b) {
	let best = 0;
	// A coarsely sampled delay search can miss the main correlation lobe
	// when several pitched sources leak into the same microphone.
	let lag = 0;
	const at = (offset, fraction=0) => {
		let xy = 0, xx = 0, yy = 0;
		for (let k=40; k<SIZE-40; k+=2) {
			const x = a[k], y = b[k+offset]+fraction*(b[k+offset+1]-b[k+offset]);
			xy += x*y;
			xx += x*x;
			yy += y*y;
		}
		return xy*xy / Math.max(1e-16,xx*yy);
	};
	for (let i=-32; i<=32; i++) {
		const value = at(i);
		if (value > best) { best = value; lag = i; }
	}
	for (const fraction of [-.5,-.25,.25,.5]) {
		const lower = Math.floor(fraction);
		best = Math.max(best,at(lag+lower,fraction-lower));
	}
	return best;
}

export class VocalActivity {
	constructor(inputs) {
		this.voice = inputs.flatMap((row,i)=>row.role==="lead_vocal" ? [i] : []);
		this.band = inputs.flatMap((row,i)=>row.role==="lead_vocal" ? [] : [i]);
		this.state = new Map(this.voice.map(i=>[i,{hits:0, misses:0, open:false}]));
	}

	process(probe, blocked = new Set()) {
		const levels = Array.from({length:this.voice.length+this.band.length}, (_,i)=>pickup(probe,i));
		const voices = this.voice.map(i=>({i,db:levels[i].db})).sort((a,b)=>a.db-b.db);
		const median = Math.floor(voices.length/2);
		const common = voices[median].db;
		const roomMics = voices.slice(median-2,median+3);
		const sources = levels.map((row,i)=>({i,db:row.db})).sort((a,b)=>b.db-a.db);
		const lead = [];
		const metrics = [];
		for (const i of this.voice) {
			const s = this.state.get(i), input = levels[i];
			// Compare the part not explained by another pickup with the room
			// bed. A quiet solo may have as much energy as the spill around it.
			const threshold = Math.max(-53,common-1.5)-(s.open ? 3 : 0);
			let explained = 0;
			if (!blocked.has(i+1) && input.db >= threshold) {
				const louder = sources.filter(row=>row.db>input.db+2).slice(0,7);
				const references = [...roomMics,...louder];
				for (const {i:j} of references) {
					if (j===i) continue;
					explained = Math.max(explained,correlation(input.values,levels[j].values));
					if (explained >= .985) break;
				}
			}
			const residual = input.db + 10*Math.log10(Math.max(1e-6,1-explained));
			if (!blocked.has(i+1)) {
				const direct = residual >= threshold;
				s.hits = direct ? s.hits+1 : 0;
				s.misses = direct ? 0 : s.misses+(explained>.96 ? 2 : 1);
				if (s.hits >= 2) s.open = true;
				if (s.misses >= 5) s.open = false;
			}
			if (s.open) lead.push(i+1);
			metrics.push({id:i+1,db:input.db,threshold,residual,explained,open:s.open});
		}
		return {active:[...this.band.map(i=>i+1),...lead],lead,metrics};
	}
}
