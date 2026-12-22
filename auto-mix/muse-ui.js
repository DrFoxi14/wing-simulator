import {MODEL,MUSE_ORIGIN,validateDirection} from "./muse-policy.mjs";

export function mountMuse(panel,engine) {
	const connect = panel.querySelector("#autoMuseConnect");
	const form = panel.querySelector("#autoMuseForm");
	const request = panel.querySelector("#autoMuseText");
	const submit = panel.querySelector("#autoMuseSend");
	const depth = panel.querySelector("#autoMuseDepth");
	const initiative = panel.querySelector("#autoMuseInitiative");
	const status = panel.querySelector("#autoMuseStatus");
	const display = {balanced:"echilibrat",vocals:"voci",orchestra:"orchestră",choir:"cor",speech:"vorbire"};
	let popup, key, paired = false, running = false, pending = null;

	function sync() {
		submit.disabled = Boolean(!paired || !running || pending);
		initiative.disabled = !paired || !running;
	}
	function post(path,body,signal) {
		return fetch(MUSE_ORIGIN+path,{method:"POST",mode:"cors",credentials:"omit",redirect:"error",signal,
			headers:{"Content-Type":"application/json","X-Wing-Key":key},body:JSON.stringify(body)});
	}
	async function decide(text,autonomous=false) {
		if (!paired || !running || pending) return;
		const cancellation = new AbortController();
		const deep = !autonomous && depth?.checked===true;
		pending = cancellation;
		sync();
		status.textContent = "Muse analizează mixul…";
		try {
			const scene = engine().summary();
			const response = await post("/decision",{request:text,scene,deep},
				AbortSignal.any([cancellation.signal,AbortSignal.timeout(deep ? 245000 : 105000)]));
			const result = await response.json();
			if (!response.ok) throw new Error(result.error);
			if (cancellation.signal.aborted) return;
			const intent = validateDirection(result.intent);
			if (autonomous) {
				const now = engine().summary().active_soloists;
				const staleLead = intent.foreground_channels.some(id=>id>=14 && id<=33 && !now.includes(id));
				if (staleLead || intent.focus==="speech" && !now.length) {
					throw new Error("Scena s-a schimbat între timp. Mixajul continuă.");
				}
			}
			engine().direction(intent);
			status.textContent = "Muse · "+display[intent.focus]+" · "+intent.reason;
		} catch (error) {
			if (!cancellation.signal.aborted) status.textContent = error.message || "Muse nu răspunde. Mixajul continuă.";
		} finally {
			pending = null;
			sync();
		}
	}
	connect.addEventListener("click",()=>{
		const pair = new URL("/pair",MUSE_ORIGIN);
		pair.searchParams.set("origin",location.origin);
		popup = window.open(pair,"wingMusePair","popup,width=460,height=270");
		status.textContent = popup ? "Confirmă conexiunea în fereastra Muse." : "Permite deschiderea ferestrei Muse în browser.";
	});
	window.addEventListener("message",async event=>{
		if (event.origin!==MUSE_ORIGIN || !popup || event.source!==popup ||
			event.data?.type!=="wing-muse-pair" || !/^[0-9a-f]{64}$/.test(event.data.key)) return;
		key = event.data.key;
		popup = null;
		paired = false;
		try {
			const response = await post("/health",{},AbortSignal.timeout(12000));
			const result = await response.json();
			if (!response.ok || result.model!==MODEL) throw new Error(result.error ?? "Muse Glimmer indisponibil.");
			paired = true;
			status.textContent = "Muse Glimmer 1.5 conectat.";
			connect.textContent = "Reconectează Muse";
		} catch (error) {
			status.textContent = error.message==="Failed to fetch" ?
				"Conexiune locală indisponibilă. Verifică serviciul Muse și permisiunea Chrome." : error.message;
		}
		sync();
	});
	form.addEventListener("submit",event=>{
		event.preventDefault();
		void decide(request.value.trim() || "Fă ce vrei. Alege echilibrul potrivit pentru ce se aude acum.");
	});
	const timer = setInterval(()=>{
		if (initiative.checked) void decide("Alege singur dacă scena are nevoie de o schimbare de echilibru.",true);
	},20000);
	window.addEventListener("pagehide",()=>{
		clearInterval(timer);
		pending?.abort();
	});
	return {
		running(value) {
			running = value;
			if (!running && pending) {
				pending.abort();
				status.textContent = "Regia Muse este în pauză.";
			}
			sync();
		}
	};
}
