import test from "node:test";
import assert from "node:assert/strict";
import { tursoDb } from "../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/turso-db.js";

test("Turso adapter sends parameterized statements over HTTPS with bearer auth", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, init) => {
    captured = {url:String(url),init};
    return new Response(JSON.stringify({results:[{type:"ok",response:{result:{
      cols:[{name:"id"},{name:"name"}],
      rows:[[{type:"integer",value:"42"},{type:"text",value:"Operava"}]],
      affected_row_count:1,last_insert_rowid:42
    }}}]}),{status:200,headers:{"content-type":"application/json"}});
  };
  try {
    const env={TURSO_DATABASE_URL:{get:async()=>"https://ceo-dashboard-emailhandlers-devjel.aws-ap-southeast-2.turso.io"},TURSO_AUTH_TOKEN:{get:async()=>"test-token"}};
    const row=await tursoDb(env).prepare("SELECT ? AS id, ? AS name").bind(42,"Operava").first();
    assert.deepEqual(row,{id:42,name:"Operava"});
    assert.equal(captured.url,"https://ceo-dashboard-emailhandlers-devjel.aws-ap-southeast-2.turso.io/v2/pipeline");
    assert.equal(captured.init.headers.authorization,"Bearer test-token");
    const body=JSON.parse(captured.init.body);
    assert.equal(body.requests[0].stmt.sql,"SELECT ? AS id, ? AS name");
    assert.equal(body.requests[0].stmt.args[0].value,"42");
  } finally { globalThis.fetch=originalFetch; }
});

test("Turso adapter rejects an unconfigured placeholder token", async () => {
  const env={TURSO_DATABASE_URL:{get:async()=>"https://ceo-dashboard-emailhandlers-devjel.aws-ap-southeast-2.turso.io"},TURSO_AUTH_TOKEN:{get:async()=>"PENDING_TURSO_DATABASE_TOKEN"}};
  await assert.rejects(()=>tursoDb(env).prepare("SELECT 1").first(),/not configured/);
});
