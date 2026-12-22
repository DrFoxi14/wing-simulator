import {createServer} from "node:http";
import {randomBytes,timingSafeEqual} from "node:crypto";
import {pathToFileURL} from "node:url";
import {LOCAL_ORIGIN,MUSE_ORIGIN,MODEL,PUBLIC_ORIGIN,prompt,tool,validateDirection} from "./muse-policy.mjs";

const backend = "http://127.0.0.1:8000/v1";
const origins = new Set([PUBLIC_ORIGIN,LOCAL_ORIGIN]);
const inputLimit = 12*1024;
const normalDeadline = 100000;
const deepDeadline = 240000;

async function jsonBody(stream,limit) {
	let length = 0;
	const chunks = [];
	for await (const chunk of stream) {
		const bytes = Buffer.from(chunk);
		length += bytes.length;
		if (length>limit) throw new Error("Mesaj prea mare.");
		chunks.push(bytes);
	}
	return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function reply(response,status,value) {
	response.writeHead(status,{"Content-Type":"application/json"});
	response.end(JSON.stringify(value));
}

function openerPage(response,origin,key) {
	const nonce = randomBytes(18).toString("base64");
	response.writeHead(200,{"Content-Type":"text/html; charset=utf-8",
		"Content-Security-Policy":`default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`});
	response.end(`<!doctype html><html lang="ro"><meta charset="utf-8"><title>Conectează WING la Muse</title>
		<main><h1>Conectează WING la Muse Glimmer</h1>
		<p>Autorizezi fila WING să trimită indicații și niveluri agregate către Muse local.</p>
		<button type="button" id="allow">Permite conexiunea</button><p role="status" id="status"></p></main>
		<script nonce="${nonce}">document.querySelector("#allow").onclick=()=>{
			if(!window.opener){document.querySelector("#status").textContent="Pornește conectarea din fila WING.";return;}
			window.opener.postMessage({type:"wing-muse-pair",key:${JSON.stringify(key)}},${JSON.stringify(origin)});
			window.close();
		};</script></html>`);
}

async function askMuse(fetchMuse,data,signal) {
	const upstream = await fetchMuse(backend+"/chat/completions",{signal,redirect:"error",method:"POST",
		headers:{"Content-Type":"application/json"},body:JSON.stringify({
			model:MODEL,reasoning_effort:data.deep ? "high" : "low",max_tokens:data.deep ? 4200 : 850,
			stream:false,temperature:0,
			tools:[tool],tool_choice:"auto",messages:[
				{role:"system",content:prompt},{role:"user",content:JSON.stringify(data)}
			]
		})});
	if (!upstream.ok || !upstream.body) {
		await upstream.body?.cancel();
		throw new Error(upstream.status===429 ? "Muse local este ocupat. Mixajul continuă." : "Muse local a refuzat cererea.");
	}
	const result = await jsonBody(upstream.body,64*1024);
	const response = result.choices?.length===1 && result.choices[0];
	const calls = response?.message?.tool_calls;
	if (response?.finish_reason!=="tool_calls" || calls?.length!==1 || calls[0].type!=="function" ||
		calls[0].function?.name!==tool.function.name || typeof calls[0].function.arguments!=="string") {
		throw new Error("Muse nu a oferit o decizie validă de mixaj.");
	}
	return validateDirection(JSON.parse(calls[0].function.arguments));
}

export function createRelay({key=randomBytes(32).toString("hex"),fetchMuse=fetch}={}) {
	let busy = false;
	const server = createServer(async (req,res)=>{
		res.setHeader("Cache-Control","no-store");
		res.setHeader("X-Content-Type-Options","nosniff");
		res.setHeader("Referrer-Policy","no-referrer");
		let path;
		try { path = new URL(req.url,MUSE_ORIGIN); }
		catch { return reply(res,400,{error:"Cerere invalidă."}); }
		if (path.origin!==MUSE_ORIGIN) return reply(res,403,{error:"Destinație neautorizată."});
		const origin = req.headers.origin;
		if (req.method==="GET" && path.pathname==="/pair") {
			const target = path.searchParams.get("origin");
			if (!origins.has(target) || req.headers["sec-fetch-dest"]!=="document" ||
				req.headers["sec-fetch-mode"]!=="navigate") return reply(res,403,{error:"Deschide perechea din WING."});
			return openerPage(res,target,key);
		}
		if (!["/health","/decision"].includes(path.pathname) || !origins.has(origin)) {
			return reply(res,403,{error:"Origine neautorizată."});
		}
		res.setHeader("Vary","Origin");
		res.setHeader("Access-Control-Allow-Origin",origin);
		res.setHeader("Access-Control-Allow-Methods","POST, OPTIONS");
		res.setHeader("Access-Control-Allow-Headers","Content-Type, X-Wing-Key");
		res.setHeader("Access-Control-Allow-Private-Network","true");
		if (req.method==="OPTIONS") { res.writeHead(204); return res.end(); }
		const received = Buffer.from(typeof req.headers["x-wing-key"]==="string" ? req.headers["x-wing-key"] : "");
		const expected = Buffer.from(key);
		if (req.method!=="POST" || received.length!==expected.length || !timingSafeEqual(received,expected) ||
			req.headers["content-type"]!=="application/json") return reply(res,403,{error:"Conectează mai întâi Muse în browser."});
		if (path.pathname==="/health") {
			try {
				const upstream = await fetchMuse(backend+"/models",{signal:AbortSignal.timeout(3000),redirect:"error"});
				if (!upstream.ok || !upstream.body) throw new Error();
				const models = await jsonBody(upstream.body,inputLimit);
				if (!models.data?.some(row=>row.id===MODEL)) throw new Error();
				return reply(res,200,{model:MODEL});
			} catch { return reply(res,503,{error:"Muse Glimmer nu răspunde pe portul local 8000."}); }
		}
		if (busy) return reply(res,429,{error:"Muse calculează deja o decizie."});
		if (Number(req.headers["content-length"])>inputLimit) return reply(res,413,{error:"Mesaj prea mare."});
		busy = true;
		const cancelled = new AbortController();
		res.on("close",()=>{ if (!res.writableEnded) cancelled.abort(); });
		try {
			const data = await jsonBody(req,inputLimit);
			if (!data || typeof data.request!=="string" || data.request.length>1200 || !data.scene ||
				typeof data.scene!=="object" || Array.isArray(data.scene) ||
				(data.deep!==undefined && typeof data.deep!=="boolean")) throw new Error("Indicație sau scenă invalidă.");
			const signal = AbortSignal.any([cancelled.signal,AbortSignal.timeout(data.deep ? deepDeadline : normalDeadline)]);
			const intent = await askMuse(fetchMuse,data,signal);
			return reply(res,200,{intent});
		} catch (error) {
			if (res.destroyed) return;
			return reply(res,422,{error:error.name==="TimeoutError" ? "Muse a depășit timpul de răspuns." :
				(error.message.slice(0,190) || "Decizia Muse a fost respinsă.")});
		} finally { busy = false; }
	});
	server.requestTimeout = 15000;
	server.headersTimeout = 5000;
	return server;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
	createRelay().listen(Number(new URL(MUSE_ORIGIN).port),"127.0.0.1",()=>{
		console.log("WING ↔ Muse Glimmer 1.5 pe "+MUSE_ORIGIN);
	});
}
