"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("../community-safety");
const uid = "12345678-abcd-abcd-abcd-123456789abc";
const origin = "https://project.supabase.co";
test("invalid recipe field is omitted without breaking valid records", () => {
  assert.deepEqual(S.recipe({ name:"OK", tags:"bad", cameras:[{}], ratings:[["oops",9]], notes:"Fine", guide:'a" onclick="evil', image:"https://tracker.invalid", is_admin:true, story:[{t:"table",rows:[]}]}), {name:"OK",notes:"Fine"});
});
test("strict publish rejects invalid arrays", () => {
  assert.throws(() => S.recipe({tags:"bad"},true), /Invalid recipe field/);
  assert.deepEqual(S.recipe({tags:["film"], ratings:[["light",5]], story:[{t:"p",x:"text"}]},true), {tags:["film"], ratings:[["light",5]], story:[{t:"p",x:"text"}]});
});
test("untrusted property names and URLs are ignored", () => {
  const value = JSON.parse('{"__proto__":{"is_admin":true},"creditUrl":"javascript:alert(1)","guide":"g-iso","photos":["https://tracker.invalid"]}');
  assert.deepEqual(S.recipe(value),{guide:"g-iso"});
  assert.equal({}.is_admin,undefined);
});
test("only canonical media paths and exact project public URLs", () => {
  const path = uid+"/feed/file.jpg";
  assert.equal(S.mediaPath(path,origin),path);
  assert.equal(S.mediaPath(origin+"/storage/v1/object/public/media/"+path,origin),path);
  for (const bad of ["https://tracker.invalid/"+path, origin+"/storage/v1/object/public/media/"+path+"?tracking=1",uid+"/../file.jpg",uid+"/feed/%2e%2e.jpg", "javascript:alert(1)", "seed:1"]) assert.equal(S.mediaPath(bad,origin),"");
  assert.equal(S.mediaPath("seed:1",origin,true),"seed:1");
});
test("recursive deletion paginates before removing and only removes own files", async () => {
  const data = {[uid]:[{name:"a",id:null},{name:"root.jpg",id:"1"},{name:"z",id:null}], [uid+"/a"]:[{name:"1.jpg",id:"2"},{name:"2.jpg",id:"3"}],[uid+"/z"]:[]};
  const removed=[];
  const bucket={list:async(p,{limit,offset})=>({data:data[p].slice(offset,offset+limit)}),remove:async(p)=>{removed.push(...p);return {data:[]}}};
  await S.clearMedia(bucket,uid,u=>assert.equal(u,uid),2);
  assert.deepEqual(removed.sort(),[uid+"/root.jpg",uid+"/a/1.jpg",uid+"/a/2.jpg"].sort());
});
test("listing error, traversal and identity change fail closed", async () => {
  let removed=false;
  const remove=async()=>{removed=true;return {data:[]}};
  await assert.rejects(S.clearMedia({list:async()=>({error:{message:"denied"}}),remove},uid,()=>{}),/denied/);
  await assert.rejects(S.clearMedia({list:async()=>({data:[{name:"../other",id:"1"}]}),remove},uid,()=>{}),/Unexpected/);
  let checks=0;
  await assert.rejects(S.clearMedia({list:async()=>({data:[{name:"photo.jpg",id:"1"}]}),remove},uid,()=>{if(++checks===2)throw Error("changed")}),/changed/);
  assert.equal(removed,false);
});
test("remove error preserves failure for retry", async () => {
  await assert.rejects(S.clearMedia({list:async()=>({data:[{name:"photo.jpg",id:"1"}]}),remove:async()=>({error:{message:"failed"}})},uid,()=>{}),/failed/);
});
