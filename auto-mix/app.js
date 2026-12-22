import {mountMuse} from "./muse-ui.js";

const button = document.getElementById("autoMixBtn");
const locationForDemo = new URL(location.href);
locationForDemo.search = "?autoMix=1";
locationForDemo.hash = "";

if (new URLSearchParams(location.search).get("autoMix")==="1") {
	mountDemo();
} else {
	button.addEventListener("click",()=>window.open(locationForDemo,"_blank","noopener"));
}

function mountDemo() {
	const app = document.getElementById("app");
	app.classList.add("auto-mix-demo");
	document.getElementById("topScene").textContent = "Auto Mix";
	document.getElementById("playBtn").hidden = true;
	const panel = document.createElement("section");
	panel.className = "auto-mix-panel";
	panel.setAttribute("aria-label","Scena Auto Mix");
	panel.innerHTML = `
		<div class="auto-mix-toolbar">
			<strong>Scena Auto Mix</strong>
			<button id="autoMixTransport" type="button">Pornește scena</button>
			<label>Ascultă <select id="autoMixListen">
				<option value="0">Main · Sală</option><option value="1">Bus 5 · Soliști</option><option value="2">Bus 6 · Cor și orchestră</option>
			</select></label>
			<label>Volum <input id="autoMixVolume" type="range" min="0" max="1" step=".01" value=".46"></label>
			<span id="autoMixStatus" role="status">10 viori, flaut, oboi, violoncel, cor și 20 de soliști.</span>
		</div>
		<p class="auto-mix-help">Apasă pe un solist ca să cânte. Apasă din nou ca să-l oprești. Poți porni mai mulți odată.</p>
		<div class="auto-mix-pads" id="autoMixPads"></div>
		<div class="auto-mix-meters" id="autoMixMeters" aria-label="Niveluri de ieșire"></div>
		<div class="auto-muse">
			<button id="autoMuseConnect" type="button">Conectează Muse</button>
			<form id="autoMuseForm">
				<label for="autoMuseText" class="auto-muse-label">Indicație pentru Muse</label>
				<input id="autoMuseText" type="text" maxlength="1200" placeholder="Fă ce vrei" autocomplete="off">
				<button id="autoMuseSend" type="submit" disabled>Dirijează</button>
				<label><input id="autoMuseDepth" type="checkbox"> Analiză aprofundată</label>
			</form>
			<label><input id="autoMuseInitiative" type="checkbox" disabled> Inițiativă Muse</label>
			<span id="autoMuseStatus" role="status">Muse deconectat.</span>
		</div>
	`;
	app.querySelector(".wtop").after(panel);
	const transport = panel.querySelector("#autoMixTransport"), status = panel.querySelector("#autoMixStatus");
	const listener = panel.querySelector("#autoMixListen"), volume = panel.querySelector("#autoMixVolume");
	const pads = [], outputs = [];
	let demo, playing = false, auto = true, loading = false;
	const muse = mountMuse(panel,()=>demo);
	for (let i=0;i<20;i++) {
		const pad = document.createElement("button");
		pad.type = "button";
		pad.disabled = true;
		pad.setAttribute("aria-pressed","false");
		pad.setAttribute("aria-label","Solist "+(i+1));
		pad.innerHTML = `<span>Solist ${i+1}</span><small>CH${i+14} · —</small>`;
		panel.querySelector("#autoMixPads").append(pad);
		pads.push(pad);
		pad.addEventListener("click",()=>pad.setAttribute("aria-pressed",String(demo.toggleVoice(i+13))));
	}
	for (const label of ["Main","Bus 5","Bus 6"]) {
		const output = document.createElement("div");
		output.innerHTML = `<span>${label}</span><meter min="-60" max="0" low="-36" high="-3" optimum="-12" value="-60" aria-label="${label}"></meter><output>— dBFS</output>`;
		panel.querySelector("#autoMixMeters").append(output);
		outputs.push(output);
	}
	const format = level => Number.isFinite(level) && level>-60 ? level.toFixed(1)+" dB" : "−∞ dB";
	function paint(frame) {
		const open = new Set(frame.lead);
		for (const [i,pad] of pads.entries()) {
			const autoOpen = auto && open.has(i+14);
			pad.classList.toggle("mixed",autoOpen);
			pad.lastElementChild.textContent = "CH"+(i+14)+" · "+format(frame.faders[i+13]);
		}
		outputs.forEach((output,i)=>{
			output.querySelector("meter").value = Math.max(-60,frame.peaks[i]);
			const notch = i && frame.notches.get(i+4);
			output.lastElementChild.textContent = format(frame.peaks[i])+"FS"+
				(notch ? " · notch "+Math.round(notch.f)+" Hz" : "");
		});
	}
	function setAuto(value) {
		auto = value;
		demo?.auto(auto);
		button.setAttribute("aria-pressed",String(auto && playing));
		button.classList.toggle("on",auto && playing);
		muse.running(auto && playing);
		if (playing) status.textContent = auto ? "Auto Mix activ · low-cut, EQ și monitoare separate." :
			"Control manual · faderele și trimiterile rămân la valorile curente.";
	}
	async function start() {
		if (loading || playing) return;
		loading = true;
		transport.disabled = true;
		button.disabled = true;
		status.textContent = "Se încarcă cele 35 de canale…";
		try {
			if (!demo) {
				const {makeDemo} = await import("./engine.js");
				demo = await makeDemo(paint);
			}
			demo.listen(Number(listener.value));
			demo.volume(Number(volume.value));
			demo.start();
			playing = true;
			setAuto(auto);
			transport.textContent = "Oprește scena";
			pads.forEach(pad=>pad.disabled=false);
		} catch (error) {
			status.textContent = error.message;
		} finally {
			loading = false;
			transport.disabled = false;
			button.disabled = false;
		}
	}
	function stop() {
		demo.stop();
		playing = false;
		setAuto(auto);
		transport.textContent = "Pornește scena";
		status.textContent = "Scena oprită.";
		pads.forEach(pad=>{
			pad.disabled = true;
			pad.setAttribute("aria-pressed","false");
			pad.classList.remove("mixed");
		});
		outputs.forEach(output=>{
			output.querySelector("meter").value = -60;
			output.lastElementChild.textContent = "— dBFS";
		});
	}
	button.setAttribute("aria-pressed","false");
	button.addEventListener("click",()=>playing ? setAuto(!auto) : start());
	transport.addEventListener("click",()=>playing ? stop() : start());
	listener.addEventListener("change",()=>demo?.listen(Number(listener.value)));
	volume.addEventListener("input",()=>demo?.volume(Number(volume.value)));
	window.addEventListener("pagehide",()=>{ if (playing) stop(); });
}
