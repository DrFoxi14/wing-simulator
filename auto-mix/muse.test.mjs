import assert from "node:assert/strict";
import {once} from "node:events";
import {test} from "node:test";
import {createRelay} from "./muse-relay.mjs";
import {MODEL,PUBLIC_ORIGIN,latchMonitorCuts,programOffset,validateDirection} from "./muse-policy.mjs";

const valid = {focus:"choir",depth_db:2,foreground_channels:[34],bus_5_cut_db:0,bus_6_cut_db:-1,reason:"Cor în prim plan."};

test("a Muse directive only ducks bounded parts of the program and protects active leads",()=>{
	const intent = validateDirection(valid);
	assert.equal(programOffset(intent,14,"lead_vocal",true),0);
	assert.equal(programOffset(intent,1,"violin",false),-2);
	assert.equal(programOffset(intent,35,"choir",false),0);
	assert.equal(programOffset({...intent,foreground_channels:[11]},11,"flute",false),0);
	assert.deepEqual(latchMonitorCuts([0,-2],intent),[0,-2]);
	assert.deepEqual(latchMonitorCuts([-1,0],intent),[-1,-1]);
	for (const bad of [{...valid,main_mute:true},{...valid,depth_db:40},{...valid,bus_6_cut_db:2},
		{...valid,foreground_channels:[1,2,3,4,5]},{...valid,disable_reflex:true},{...valid,osc:"/main/1/mute"}]) {
		assert.throws(()=>validateDirection(bad));
	}
});

test("loopback relay pairs only the WING origin and rejects unsafe local-model output",async t=>{
	const key = "0".repeat(64);
	let argumentsForModel = valid, upstreamCalls = 0, name = "shape_mix";
	const relay = createRelay({key,fetchMuse:async (url,options)=>{
		upstreamCalls++;
		if (url.endsWith("/models")) return Response.json({data:[{id:MODEL}]});
		const payload = JSON.parse(options.body);
		assert.equal(payload.model,MODEL);
		assert.ok(["low","high"].includes(payload.reasoning_effort));
		assert.equal(payload.tools.length,1);
		return Response.json({choices:[{finish_reason:"tool_calls",message:{
			tool_calls:[{type:"function",function:{name,arguments:JSON.stringify(argumentsForModel)}}]
		}}]});
	}});
	relay.listen(0,"127.0.0.1");
	await once(relay,"listening");
	t.after(()=>relay.close());
	const origin = "http://127.0.0.1:"+relay.address().port;
	const post = (path,source=PUBLIC_ORIGIN,secret=key,deep=false)=>fetch(origin+path,{
		method:"POST",headers:{Origin:source,"X-Wing-Key":secret,"Content-Type":"application/json"},
		body:JSON.stringify({request:"Fă ce vrei",scene:{active_soloists:[17]},deep})
	});
	assert.equal((await post("/decision","https://invalid.example")).status,403);
	assert.equal((await post("/decision",PUBLIC_ORIGIN,"bad")).status,403);
	assert.equal(upstreamCalls,0);
	const preflight = await fetch(origin+"/decision",{method:"OPTIONS",headers:{Origin:PUBLIC_ORIGIN}});
	assert.equal(preflight.status,204);
	assert.equal(preflight.headers.get("access-control-allow-origin"),PUBLIC_ORIGIN);
	assert.equal((await post("/health")).status,200);
	assert.deepEqual(await (await post("/decision")).json(),{intent:valid});
	assert.deepEqual(await (await post("/decision",PUBLIC_ORIGIN,key,true)).json(),{intent:valid});
	argumentsForModel = {...valid,main_mute:true};
	assert.equal((await post("/decision")).status,422);
	argumentsForModel = {...valid,bus_6_cut_db:12};
	assert.equal((await post("/decision")).status,422);
	argumentsForModel = valid;
	name = "disable_reflex";
	assert.equal((await post("/decision")).status,422);
});
