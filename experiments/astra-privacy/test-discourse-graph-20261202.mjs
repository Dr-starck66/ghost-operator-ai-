import assert from 'node:assert/strict';
import {graph} from './discourse-graph-20261202.mjs';
const fixtures=[
  [
    "We collect your email address. We use this information to provide our services.",
    1,
    1
  ],
  [
    "We collect location data. We use this data for security.",
    1,
    1
  ],
  [
    "We collect your email address for security. We use account data for this purpose.",
    1,
    1
  ],
  [
    "We collect email address or phone number for security. We use this information for analytics.",
    1,
    1
  ],
  [
    "We collect your email address. We use your phone number and this information for security.",
    0,
    0
  ],
  [
    "We collect your email address.\n\nWe use this information for security.",
    0,
    0
  ],
  [
    "We use this information for security.",
    0,
    0
  ],
  [
    "We collect your email address. We use this information. We store this data for security.",
    1,
    0
  ],
  [
    "We share personal data with our partners. Our partners use this information.",
    2,
    0
  ],
  [
    "We collect personal data. Our partners may use this information.",
    1,
    0
  ],
  [
    "We collect personal data for security. We use account data for these purposes.",
    1,
    1
  ],
  [
    "We collect personal data for security. We collect cookies for advertising. We use this information for analytics.",
    1,
    1
  ],
  [
    "We collect personal data. We use this information to provide our services if you consent.",
    1,
    0
  ],
  [
    "We collect personal data. SECURITY:\nWe use this information for security.",
    0,
    0
  ],
  [
    "We collect your email address. Advertisers collect these data.",
    1,
    0
  ],
  [
    "We collect contact information and phone number for security. We use this information for billing.",
    1,
    0
  ],
  [
    "We share information with third parties for advertising. These third parties use data.",
    1,
    0
  ],
  [
    "We collect your email address. We do not use this information for advertising.",
    1,
    1
  ],
  [
    "We collect your email address. We use this information for advertising; we use data for security.",
    1,
    0
  ],
  [
    "We collect your email address. Our partners collect device data.",
    0,
    0
  ],
  [
    "We collect your IP address.\nWe use this information for security.",
    1,
    1
  ],
  [
    "We collect your email address. We use this information for advertising.",
    1,
    1
  ],
  [
    "We also collect personal information. We use this information for security.",
    1,
    1
  ],
  [
    "We may also share personal information with our partners. Our partners use this information.",
    2,
    0
  ],
  [
    "Purpose for which data is used Data Source Legal basis. We collect location data. You provide this information to us.",
    0,
    0
  ],
  [
    "We use this information to analyze and improve our services. For this purpose we may use internal tools.",
    1,
    0
  ],
  [
    "We collect personal data. We use this information and this data for security.",
    0,
    0
  ],
  [
    "We share data we collect with partners. Advertisers collect information; we use this data for advertising.",
    0,
    0
  ],
  [
    "We collect personal information that you provide to us, including contact details. We use this information to communicate (e.g. email).",
    0,
    0
  ]
];
for(const [s,l,e] of fixtures){const r=graph(s);assert.equal(r.edges.length,l);assert.equal(r.events.filter(x=>x.reference_based).length,e);for(const n of r.nodes){assert.ok(n.span.start>=0&&n.span.length>0&&n.span.start+n.span.length<=s.length);}for(const edge of r.edges){assert.ok(r.nodes.find(n=>n.id===edge.from).sentence>r.nodes.find(n=>n.id===edge.to).sentence);}}console.log('PASS '+fixtures.length+' cases');
