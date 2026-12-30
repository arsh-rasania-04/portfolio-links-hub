const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomBytes} = require('node:crypto');
const db = require('./fixture');
process.env.JWT_SECRET=randomBytes(32).toString('hex');
const app=require('./server');

test('LinkHub API with local MongoDB',async t=>{
  await db.open();
  t.after(db.close);
  await Promise.all([require('./models/User').init(),require('./models/Link').init()]);
  const server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(()=>server.close());
  async function request(method,path,status,body,token) {
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method,headers:{'content-type':'application/json','x-auth-token':token||''},body:JSON.stringify(body)
    });
    const data=await r.json();
    assert.equal(r.status,status,JSON.stringify(data));
    return data;
  }
  const person={email:'a@example.test',password:'demo-password'};
  const bookmark={name:'Docs',url:'https://example.org/',category:'learning'};
  let a,b,id;
  await t.test('register',async()=>{a=(await request('POST','auth/register',201,person)).token;assert.ok(a)});
  await t.test('duplicate registration',()=>request('POST','auth/register',409,person));
  await t.test('login',async()=>assert.ok((await request('POST','auth/login',200,person)).token));
  await t.test('missing session',()=>request('GET','links',401));
  await t.test('second account',async()=>{b=(await request('POST','auth/register',201,{...person,email:'b@example.test'})).token});
  await t.test('missing name',()=>request('POST','links',400,{url:bookmark.url},a));
  await t.test('invalid URL',()=>request('POST','links',400,{...bookmark,url:'invalid'},a));
  await t.test('create',async()=>{id=(await request('POST','links',201,bookmark,a))._id;assert.ok(id)});
  await t.test('separate lists',async()=>assert.deepEqual(await request('GET','links',200,undefined,b),[]));
  await t.test('owner only edits',()=>request('PUT','links/'+id,404,{name:'Other'},b));
  await t.test('owner only deletes',()=>request('DELETE','links/'+id,404,undefined,b));
  await t.test('read saved name',async()=>assert.equal((await request('GET','links',200,undefined,a))[0].name,'Docs'));
  await t.test('edit keeps folder',async()=>assert.equal((await request('PUT','links/'+id,200,{name:'Guide'},a)).category,'learning'));
  await t.test('delete',()=>request('DELETE','links/'+id,200,undefined,a));
  await t.test('empty after deletion',async()=>assert.deepEqual(await request('GET','links',200,undefined,a),[]));
});
