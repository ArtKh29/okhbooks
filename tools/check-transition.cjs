// Run from repository root: node tools/check-transition.cjs
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync('preview-ui.html','utf8');
const js = fs.readFileSync('assets/lectoria.js','utf8');
const css = fs.readFileSync('assets/lectoria.css','utf8');
new vm.Script(js,{filename:'assets/lectoria.js'});
const hash = 'sha256-'+crypto.createHash('sha256').update(js).digest('base64');
assert.ok(html.includes("script-src '"+hash+"'"),'CSP hash mismatch');
assert.ok(html.includes('src="assets/lectoria.js" integrity="'+hash+'"'),'SRI mismatch');
assert.ok(html.includes('href="assets/lectoria.css"'),'Stylesheet missing');
assert.ok(css.length>0);
assert.equal((html.match(/<script\b/gi)||[]).length,1);
assert.ok(html.includes("script-src-attr 'none'"));
assert.ok(html.includes("object-src 'none'"));
assert.ok(fs.existsSync('legacy.html'));
assert.ok(fs.existsSync('version.txt'));
console.log('PASS: external assets, JS syntax, CSP, SRI and legacy fallback');
const path = require('node:path');
for(const [file,source] of [['assets/lectoria.css',css],['assets/lectoria.js',js]]){
  assert.ok(!/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]{1000,}/.test(source),'Embedded resource remains: '+file);
  for(const match of source.matchAll(/(?:assets\/)?media\/([a-f0-9]{20}\.(?:webp|woff|mp3|mp4))/g)){
    const resource=path.join('assets/media',match[1]);
    const digest=crypto.createHash('sha256').update(fs.readFileSync(resource)).digest('hex');
    assert.equal(digest.slice(0,20),match[1].split('.')[0],'Asset content hash mismatch');
  }
}
new vm.Script(fs.readFileSync('assets/live-data.js','utf8'));
new vm.Script(fs.readFileSync('assets/live.js','utf8'));
assert.ok(fs.existsSync('library.html'));
console.log('PASS: extracted asset checks, guest catalogue scripts');

new vm.Script(fs.readFileSync('assets/live-account.js','utf8'));
assert.ok(fs.readFileSync('library.html','utf8').includes('assets/vendor/supabase.js'));
console.log('PASS: account script and local SDK reference');
new vm.Script(fs.readFileSync('assets/live-studio.js','utf8'));
assert.ok(fs.readFileSync('library.html','utf8').includes('assets/live-studio.js'));
console.log('PASS: studio helpers and editor reference');

const index=fs.readFileSync('index.html','utf8');
assert.equal(index,fs.readFileSync('library.html','utf8'),'Live entry and compatibility alias diverged');
assert.ok(index.includes('assets/live-entry.js')&&index.includes('id="live"'));
new vm.Script(fs.readFileSync('assets/live-entry.js','utf8'));
const legacy=fs.readFileSync('legacy.html');
assert.equal(crypto.createHash('sha1').update('blob '+legacy.length+'\0').update(legacy).digest('hex'),'497955e2f6d6451ed6963c9d3929fe8f14054285','Legacy fallback changed');
console.log('PASS: real entry, preserved demo and byte-identical legacy');
