import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
for(const path of ['dist/index.html','dist/demo.html','dist/assets/app.js','dist/assets/styles.css','dist/assets/favicon.svg'])assert.ok(existsSync(path),`Missing ${path}`);
for(const page of ['dist/index.html','dist/demo.html']){const html=readFileSync(page,'utf8');for(const [,asset] of html.matchAll(/(?:src|href)="(assets\/[^"#?]+)"/g))assert.ok(existsSync('dist/'+asset),`Missing referenced asset: ${asset}`);assert.match(html,/<html lang="en"/);assert.match(html,/name="viewport"/);}
assert.equal(spawnSync(process.execPath,['--check','dist/assets/app.js'],{stdio:'inherit'}).status,0,'JavaScript syntax check failed');
const config=JSON.parse(readFileSync('vercel.json','utf8'));assert.equal(config.outputDirectory,'dist');
console.log('Passed: required files, local asset links, HTML metadata, JavaScript syntax, and Vercel output configuration.');
