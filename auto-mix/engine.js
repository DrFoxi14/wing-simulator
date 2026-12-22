import {VocalActivity} from "./vocal-activity.js";
import {MonitorReflex} from "./monitor-reflex.js";
import {latchMonitorCuts,programOffset,validateDirection} from "./muse-policy.mjs";

const BUSES = [5,6];
const FRAME = 4800;
const db = amplitude => 20*Math.log10(Math.max(1e-8,amplitude));
const gain = level => 10**(level/20);
const bus = id => routeEntry("bus","BUS"+id);
const main = () => routeNode("main","MAIN1");
const url = file => new URL(file,import.meta.url);

async function fetchAsset(file) {
	const response = await fetch(url(file));
	if (!response.ok) throw new Error("Nu se poate încărca "+file);
	return response;
}

function prepareStrips(score) {
	for (const {id,role} of score.inputs) {
		const key = "CH"+id;
		if (strips.some(c=>c.id===key)) continue;
		const channel = applyPreset({id:key,name:role,source:null,fader_db:-50,pan:0,col:1,muted:false,eq:[]},"actual");
		strips.push(channel);
		workStrips[key] = clone(channel);
	}
	for (const [kind,routes] of [["bus",busState],["main",mainState],["mtx",mtxState]]) {
		for (const entry of routes) {
			Object.assign(entry,{muted:false,fader_db:0,trim_db:0,delay_ms:0,pan:0,bal_db:0,pol:false,solo:false,
				dcaIds:[],mgIds:[],mainSends:{},mtxSends:{},busSends:{},mainPre:[],mtxPre:[],busPre:[]});
			Object.assign(entry.wing,{wid:100,
				eq:{on:kind==="bus" && BUSES.some(id=>entry.id==="BUS"+id),mdl:"STD",mix:100,"4f":1000,"4g":0,"4q":1},
				dyn:{on:false,mdl:"COMP"},ins:{1:{on:false},2:{on:false}}});
			routeNode(kind,entry.id).dl.delayTime.value = 0;
			pushRouteWing(kind,entry);
			applyRoute(kind,entry);
		}
	}
	const channels = score.inputs.map(row=>strips.find(c=>c.id==="CH"+row.id));
	for (const [i,c] of channels.entries()) {
		const row = score.inputs[i];
		const name = ({flute:"Flaut",oboe:"Oboi",cello:"Violoncel"})[row.role] ??
			(row.role==="violin" ? "Vioara "+row.id : row.role==="choir" ? "Cor "+(row.id-33) : "Solist "+(row.id-13));
		setChSource(c,"main",null);
		setChAlt(c,false);
		for (const [key,value] of Object.entries({name,oname:name,clink:false,muted:false,muteovr:false,
			dcaIds:[],mgIds:[],pan:0,fader_db:-50,solo:false})) {
			setChField(c,key,value);
		}
		for (const [name,value] of Object.entries({
			inp:{trim:0},flt:{lc:true,lcf:row.hpf_hz,hc:false,tf:false},gate:{on:false,mdl:"GATE"},
			gatesc:{src:"SELF",type:"OFF"},eq:{on:true,mdl:"STD",mix:100,"4f":1000,"4g":0,"4q":1,
				"1f":row.band?.freq ?? 1000,"1g":row.band?.gain ?? 0,"1q":row.band?.q ?? 1},
			dyn:{on:false,mdl:"COMP"},ins:{1:{on:false},2:{on:false}}
		})) setWing(c,name,null,value);
		setWing(c,"ptap",null,"PFL");
		const w = workFor(c);
		w.mainSends = Object.fromEntries(MAIN_DEFS.map(m=>[m.id,{lvl:m.id==="MAIN1" ? 0 : "-inf",
			on:m.id==="MAIN1",tap:"POST",pre:false}]));
		w.busSends = Object.fromEntries(BUS_DEFS.map(b=>[b.id,{lvl:"-inf",on:false,tap:"PRE",pon:false}]));
		w.mtxSends = Object.fromEntries(MTX_DEFS.map(b=>[b.id,{lvl:"-inf",on:false,tap:"PRE",pon:false}]));
		buildChannelChain(c);
		pushWing(c);
		applyChannel(c);
	}
	resolveInserts();
	nameRefreshUI();
	return channels;
}

export async function makeDemo(onFrame) {
	stopMix();
	const ready = ensureAudio();
	const resumed = actx.resume();
	await ready;
	await resumed;
	if (actx.sampleRate!==48000) throw new Error("Scena necesită ceas audio de 48 kHz");
	const [score,bank] = await Promise.all([
		fetchAsset("demo.json").then(res=>res.json()),
		fetchAsset("demo.bin").then(res=>res.arrayBuffer()),
		actx.audioWorklet.addModule(url("meter.js"))
	]);
	const buffers = await Promise.all(score.inputs.map(({clip:[offset,length]})=>actx.decodeAudioData(bank.slice(offset,offset+length))));
	const channels = prepareStrips(score);
	const chains = channels.map(c=>chRun[c.id].chain);
	const state = channels.map((_,i)=>({last:-50,active:false,locked:false,bias:0,sends:["-inf","-inf"],level:score.inputs[i].rms}));
	const sources = new Map(), faders = [main().out,...BUSES.map(id=>routeNode("bus","BUS"+id).out)];
	const compressed = actx.createDynamicsCompressor();
	compressed.threshold.value = -16;
	compressed.knee.value = 2;
	compressed.ratio.value = 12;
	compressed.attack.value = .003;
	compressed.release.value = .17;
	const controls = actx.createGain();
	controls.gain.value = 0;
	nodes.monitor.disconnect(actx.destination);
	nodes.monitor.connect(controls).connect(compressed).connect(actx.destination);
	const ambience = actx.createBiquadFilter();
	ambience.type = "lowpass";
	ambience.frequency.value = 3400;
	score.inputs.forEach((row,i)=>{
		if (row.role!=="lead_vocal") return;
		const path = actx.createDelay(), amp = actx.createGain();
		path.delayTime.value = .0008+((i*73)%29)*.00011;
		amp.gain.value = i===20 ? .61 : .22+((i*31)%17)*.011;
		ambience.connect(path).connect(amp).connect(chains[i].rawIn);
	});
	const meter = new AudioWorkletNode(actx,"wing-concert-meter",{numberOfInputs:7,numberOfOutputs:1,
		outputChannelCount:[1],processorOptions:{diagnostic:[]}});
	function join(taps,input) {
		const merger = actx.createChannelMerger(taps.length);
		taps.forEach((tap,i)=>tap.connect(merger,0,i));
		merger.connect(meter,0,input);
	}
	join(chains.slice(0,24).map(c=>c.rawIn),0);
	join(chains.slice(24).map(c=>c.rawIn),1);
	join(chains.slice(0,24).map(c=>c.panner),2);
	join(chains.slice(24).map(c=>c.panner),3);
	faders.forEach((tap,i)=>tap.connect(meter,0,4+i));
	meter.connect(actx.destination);

	const isolated = id => ["mainSends","busSends","mtxSends"].every(key=>
		Object.values(bus(id)[key] ?? {}).every(value=>sendGainDb(value)===0));
	const detector = new MonitorReflex(BUSES,id=>isolated(id) ? channels.flatMap((channel,i)=>{
		const send = chSend(workFor(channel),"bus","BUS"+id);
		return send.tap==="PRE" && send.on!==false && sendGainDb(send.lvl)>0 ? [i] : [];
	}) : []);
	const contamination = new Map();
	const notches = new Map();
	const telemetry = [];
	let automatic = true, playing = false, volume = .46;
	let activity = new VocalActivity(score.inputs);
	let direction = null, monitorCuts = [0,0], safetyHold = false;

	function protect(frame) {
		for (const event of detector.process(frame)) {
			const eq = bus(event.id).wing.eq;
			const band = detector.monitors[BUSES.indexOf(event.id)].band4;
			if (!isolated(event.id) || !eq.on || eq.mdl!=="STD" || eq.mix!==100 ||
				eq["4f"]!==band.f || eq["4g"]!==band.g || eq["4q"]!==band.q) continue;
			const next = {...band,...event.intent.patch};
			for (const [key,value] of Object.entries(next)) eq["4"+key] = value;
			pushRouteWing("bus",bus(event.id),"eq");
			detector.confirmed(event,next);
			contamination.set(event.diagnostic.witnessChannel,frame.end+28800);
			notches.set(event.id,next);
		}
	}
	function mix(frame,proposal) {
		const active = new Set(proposal.active), leads = new Set(proposal.lead);
		for (const [i,c] of channels.entries()) {
			const s = state[i], w = workFor(c), row = score.inputs[i];
			if (w.fader_db!==s.last || w.muted) s.locked = true;
			if (s.locked) continue;
			const open = active.has(row.id);
			const measured = db(Math.sqrt(frame.pre[i]/FRAME));
			if (open && frame.end>=(contamination.get(row.id) ?? 0) && measured>Math.max(-45,row.rms-14)) {
				s.level += .22*(measured-s.level);
			}
			const nominal = leads.has(row.id) ? -18-10*Math.log10(leads.size) :
				-30-10*Math.log10(Math.max(1,active.size-leads.size));
			if (!safetyHold) {
				const desiredBias = programOffset(direction,row.id,row.role,leads.has(row.id));
				s.bias += Math.max(-.12,Math.min(.12,desiredBias-s.bias));
			}
			const target = open ? Math.min(7,Math.max(-36,nominal-row.rms+
				Math.max(-5,Math.min(3,row.rms-s.level))+(leads.has(row.id) ? 0 : s.bias))) : -50;
			const desired = s.active!==open || !open ? target : s.last+Math.max(-.45,Math.min(.45,target-s.last));
			s.active = open;
			const proposed = Math.round((frame.peaks[0]>.83 ? Math.min(s.last,desired) : desired)*10)/10;
			if (Math.abs(s.last-proposed)>=.15) {
				ccSetFdr(c,proposed);
				s.last = workFor(c).fader_db;
			}
			for (const [k,id] of BUSES.entries()) {
				const name = "BUS"+id, send = chSend(w,"bus",name);
				const existing = send.on===false ? "-inf" : send.lvl;
				const approved = score.sends[k][i];
				const wanted = open && approved>0 ? Math.round((db(approved)+monitorCuts[k])*10)/10 : "-inf";
				if (send.tap!=="PRE" || existing!==s.sends[k] || wanted===existing) continue;
				if ((contamination.get(row.id) ?? 0)>frame.end && wanted!=="-inf" &&
					(existing==="-inf" || wanted>existing)) continue;
				setChSend(c,"bus",name,wanted,"PRE");
				setChSendField(c,"bus",name,"on",wanted!=="-inf");
				s.sends[k] = wanted;
			}
		}
	}
	meter.port.onmessage = ({data:frame})=>{
		if (!playing) return;
		protect(frame);
		safetyHold = FB.on || contamination.size>0 && [...contamination.values()].some(until=>until>frame.end) ||
			frame.peaks.some(peak=>peak>.83);
		const active = activity.process(frame.probe,new Set([...contamination]
			.filter(([,until])=>until>frame.end).map(([id])=>id)));
		if (automatic) mix(frame,active);
		telemetry.push({lead:active.lead,peaks:Array.from(frame.peaks,db)});
		if (telemetry.length>60) telemetry.shift();
		onFrame({lead:active.lead, faders:channels.map(c=>workFor(c).fader_db),
			peaks:Array.from(frame.peaks,db),post:Array.from(frame.post,sum=>db(Math.sqrt(sum/FRAME))),notches});
	};

	function startSource(i) {
		const isVocal = score.inputs[i].role==="lead_vocal";
		const player = actx.createBufferSource(), envelope = actx.createGain(), bleed = actx.createGain();
		player.buffer = buffers[i];
		player.loop = true;
		envelope.gain.value = 0;
		bleed.gain.value = isVocal ? .53 : i>=33 ? .50 : .14;
		player.connect(envelope);
		envelope.connect(chains[i].rawIn);
		envelope.connect(bleed).connect(ambience);
		player.start(0,isVocal ? ((i*11)%16)/10 : ((i*11)%23)/10);
		envelope.gain.setTargetAtTime(1,actx.currentTime,.018);
		player.onended = ()=>{
			player.disconnect();
			envelope.disconnect();
			bleed.disconnect();
		};
		sources.set(i,{player,envelope});
	}
	function stopSource(i) {
		const source = sources.get(i);
		if (!source) return;
		sources.delete(i);
		source.envelope.gain.setTargetAtTime(0,actx.currentTime,.018);
		source.player.stop(actx.currentTime+.09);
	}
	function output() {
		controls.gain.setTargetAtTime(playing ? volume*.65 : 0,actx.currentTime,.026);
	}
	return {
		start() {
			if (playing) return;
			playing = true;
			activity = new VocalActivity(score.inputs);
			telemetry.length = 0;
			score.inputs.forEach((row,i)=>{ if (row.role!=="lead_vocal") startSource(i); });
			output();
		},
		stop() {
			playing = false;
			output();
			for (const i of sources.keys()) stopSource(i);
		},
		toggleVoice(i) {
			if (!playing || score.inputs[i]?.role!=="lead_vocal") return false;
			if (sources.has(i)) { stopSource(i); return false; }
			startSource(i);
			return true;
		},
		auto(enabled) {
			automatic = enabled;
			if (automatic) for (const [i,c] of channels.entries()) {
				const w = workFor(c);
				state[i].last = w.fader_db;
				state[i].locked = !!w.muted;
				state[i].sends = BUSES.map(id=>{
					const send = chSend(w,"bus","BUS"+id);
					return send.on===false ? "-inf" : send.lvl;
				});
			}
		},
		direction(intent) {
			const approved = validateDirection(intent);
			if (!playing || !automatic) throw new Error("Pornește scena și Auto Mix pentru a aplica regia.");
			if (safetyHold || FB.on || routeEntry("main","MAIN1").muted) {
				throw new Error("Protecția sau controlul manual are prioritate acum.");
			}
			direction = approved;
			monitorCuts = latchMonitorCuts(monitorCuts,approved);
			return direction;
		},
		summary() {
			const max = i=>Math.round(Math.max(-120,...telemetry.map(row=>row.peaks[i]))*10)/10;
			return {active_soloists:telemetry.at(-1)?.lead ?? [],
				soloists_in_last_6_seconds:[...new Set(telemetry.flatMap(row=>row.lead))],
				main_peak_dbfs:max(0),bus_5_peak_dbfs:max(1),bus_6_peak_dbfs:max(2),
				outstanding_monitor_cuts_db:monitorCuts,
				operator_locked_channels:state.flatMap((s,i)=>s.locked ? [i+1] : []),
				reflex_notches:[...notches].map(([id,band])=>[id,Math.round(band.f),band.g]),
				reflex_hold:safetyHold,current_direction:direction};
		},
		listen(index) {
			const src = ["MAIN.1","BUS.5","BUS.6"][index];
			if (!src) return;
			for (const cfg of Object.values(monCfg)) {
				cfg.src = src;
				cfg.srclvl = 0;
			}
			applyMonitor();
		},
		volume(value) { volume = value; output(); },
		score
	};
}
