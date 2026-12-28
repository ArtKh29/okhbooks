// Run: node tools/check-transition.cjs
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync('index.html','utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.equal(scripts.length,1,'Expected one inline script');
new vm.Script(scripts[0][1],{filename:'index-inline.js'});
const hash = crypto.createHash('sha256').update(scripts[0][1]).digest('base64');
assert.ok(html.includes("'sha256-"+hash+"'"),'CSP hash mismatch');
assert.ok(html.includes("script-src-attr 'none'"),'Inline event handlers must remain blocked');
assert.ok(html.includes("object-src 'none'"),'Objects must remain blocked');
assert.ok(fs.existsSync('legacy.html'),'Legacy fallback missing');
assert.ok(fs.existsSync('version.txt'),'Version file missing');
console.log('PASS: syntax, CSP hash, restrictions, fallback and version file');
