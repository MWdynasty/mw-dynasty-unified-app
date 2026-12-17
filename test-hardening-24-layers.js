const fs = require('fs');
const text = fs.readFileSync('SECURITY_CONTROL_FRAMEWORK.md','utf8');
const section = text.split('## Required hardening layers')[1]?.split('## Non-negotiable design rules')[0] || '';
const layers = [...section.matchAll(/^\d+\.\s+(.+)$/gm)];
if (layers.length < 24) throw new Error(`Expected at least 24 hardening layers, found ${layers.length}`);
const required = ['Identity verification','Authoritative program state','Cross-surface synchronization','AI least privilege','Founder approval gates','Audit evidence','Circuit breakers','Recovery and rollback'];
for (const name of required) if (!layers.some(x => x[1].startsWith(name))) throw new Error(`Missing hardening layer: ${name}`);
console.log(`Verified ${layers.length} hardening layers.`);
