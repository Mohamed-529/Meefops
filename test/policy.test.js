import {test} from 'node:test';
import assert from 'node:assert/strict';
import {issueKey,evaluateRecommendation as evaluate} from '../src/policy.js';
test('valid issue key',()=>assert.equal(issueKey('OPS-12'),'OPS-12'));
test('reject path traversal',()=>assert.throws(()=>issueKey('../admin')));
test('deny unknown action',()=>assert.equal(evaluate({action:'restart'}).decision,'BLOCK'));
test('deny fabricated evidence',()=>assert.equal(evaluate({action:'suggest-owner',evidenceIds:['fake']},new Set(['OPS-1'])).decision,'BLOCK'));
test('deny empty evidence',()=>assert.equal(evaluate({action:'suggest-owner',evidenceIds:[]}).decision,'BLOCK'));
test('approval flag never authorizes writes',()=>assert.equal(evaluate({action:'suggest-owner',evidenceIds:['OPS-1'],approved:true},new Set(['OPS-1'])).decision,'REVIEW'));

test('deny sparse evidence references',()=>assert.equal(evaluate({action:'suggest-owner',evidenceIds:new Array(1)},new Set(['OPS-1'])).decision,'BLOCK'));
test('deny oversized evidence references',()=>assert.equal(evaluate({action:'suggest-owner',evidenceIds:Array(51).fill('OPS-1')},new Set(['OPS-1'])).decision,'BLOCK'));
test('deny invalid trusted evidence container',()=>assert.equal(evaluate({action:'suggest-owner',evidenceIds:['OPS-1']},null).decision,'BLOCK'));
