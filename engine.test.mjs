import test from 'node:test';
import assert from 'node:assert/strict';
import { OBJECTS, BENCHMARK, predict, evaluate, resolveCorrection } from './engine.mjs';
test('canonical labels ground to the correct object despite a distractor',()=>{
 const objects=['sock','paper'].map(id=>OBJECTS.find(o=>o.id===id));
 assert.equal(predict('Pick the crumpled paper, not the sock.',objects,'baseline').chosenId,'paper');
});
test('extended synonym table resolves garbage to paper',()=>{
 const objects=['sock','paper'].map(id=>OBJECTS.find(o=>o.id===id));
 assert.equal(predict('Pick up the garbage; leave the sock alone.',objects,'grounded').chosenId,'paper');
 assert.equal(predict('Pick up the garbage; leave the sock alone.',objects,'baseline').chosenId,null);
});
test('negated canonical distractor is excluded',()=>{
 const objects=['mug','bottle','cap'].map(id=>OBJECTS.find(o=>o.id===id));
 assert.equal(predict('Move the coffee mug, not the bottle cap.',objects,'grounded').chosenId,'mug');
});
test('benchmark is deterministic and benchmark claims match computed rows',()=>{
 const base=evaluate('baseline'),grounded=evaluate('grounded');
 assert.equal(BENCHMARK.length,16); assert.equal(base.correct,8); assert.equal(grounded.correct,16);
 assert.equal(base.rows.filter(x=>x.correct).length,base.correct);
});
test('correction accepts a known target and normalizes phrase',()=>{
 assert.deepEqual(resolveCorrection('  trash! ','paper'),['trash','paper']);
 assert.throws(()=>resolveCorrection('','paper'));
 assert.throws(()=>resolveCorrection('trash','unknown'));
});
