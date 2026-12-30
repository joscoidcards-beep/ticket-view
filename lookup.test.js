import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLookup} from './lib/lookup.js';

const guest={name:'Alex',checkin_code:'ABC234',email:'private@example.org'};
function run(rows=[guest]){
  let params;
  const handler=createLookup({SUPABASE_URL:'https://project.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test'},
    async (url,options)=>{
      params=url.searchParams;
      assert.equal(options.method??'GET','GET');
      return Response.json(rows);
    });
  return async(body,method='POST')=>{
    let status,data;
    await handler({body,method,headers:{'content-type':'application/json'}},{
      writeHead(s,h){status=s;assert.match(h['Cache-Control'],/no-store/);},
      end(v){data=JSON.parse(v);}
    });
    return {status,data,params};
  };
}
test('KLE search uses the original check-in code and omits other fields',async()=>{
  const {params,data}=await run()({employee:' kle123 '});
  assert.equal(params.get('employee_code'),'ilike.kle123');
  assert.equal(params.get('select'),'name,checkin_code');
  assert.deepEqual(data,{name:'Alex',code:'ABC234'});
});
test('handles phone formats from the portal and older registrations',async()=>{
  for(const phone of ['9876543210','+91 98765 43210','09876543210','0091-9876543210']){
    const {params}=await run()({phone});
    assert.equal(params.get('phone'),'in.(9876543210,09876543210,919876543210,+919876543210,00919876543210)');
  }
  assert.equal((await run()({phone:'+971501234567'})).params.get('phone'),'in.(+971501234567,971501234567)');
});
test('duplicates require disambiguation without returning names or tickets',async()=>{
  const check=run([guest,guest]);
  const byCode=await check({employee:'KLE123'});
  assert.equal(byCode.status,409);
  assert.equal(byCode.data.need,'phone');
  assert.equal(byCode.data.name,undefined);
  assert.equal((await check({phone:'9876543210'})).data.need,'employee');
  const both=await check({phone:'9876543210',employee:'KLE123'});
  assert.equal(both.data.code,undefined);
  assert(both.params.has('phone')&&both.params.has('employee_code'));
});
test('rejects invalid inputs, avoids wildcard matching and limits repeated searches',async()=>{
  const check=run([]);
  assert.equal((await check({},'GET')).status,405);
  assert.equal((await check({})).status,400);
  assert.equal((await check({phone:'wrong'})).status,400);
  assert.equal((await check({employee:'KLE*'})).params.get('employee_code'),'eq.KLE*');
  assert.equal((await check({employee:'KLE001'})).status,404);
  for(let i=0;i<16;i++)await check({employee:'abc'});
  assert.equal((await check({employee:'abc'})).status,429);
});
