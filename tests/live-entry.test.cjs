const test=require('node:test'),assert=require('node:assert/strict'),{target}=require('../assets/live-entry.js');
const root='https://example.test/okhbooks/index.html';
test('normal live routes remain live',()=>{for(const hash of ['','#/','#/book/id','#/book/id/chapter/id','#/studio','#/profile','#/login','#/notices'])assert.equal(target(root+hash),null)});
test('old demo and legacy links remain usable',()=>{assert.equal(target(root+'#38'),'https://example.test/okhbooks/preview-ui.html#38');assert.equal(target(root+'#/settings'),'https://example.test/okhbooks/legacy.html#/settings');assert.equal(target(root+'#/chapter/id'),'https://example.test/okhbooks/legacy.html#/chapter/id')});
test('auth callback takes precedence and stays same origin',()=>{for(const tail of ['?code=fixture#38','?token_hash=fixture','/#access_token=fixture&refresh_token=fixture'].map(x=>x.replace(/^\//,''))){assert.equal(target(root+tail),'https://example.test/okhbooks/legacy.html'+tail)}});
