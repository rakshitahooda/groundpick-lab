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

test('a word that only contains an object id as a substring does not match',()=>{
 const objects=['cap','mug'].map(id=>OBJECTS.find(o=>o.id===id));
 assert.equal(predict('Pick the captain, not the mug.',objects,'grounded').chosenId,null);
 assert.equal(predict('Pick the bottle cap, not the mug.',objects,'grounded').chosenId,'cap');
 assert.equal(predict('Grab the cap beside the mug.',objects,'grounded').chosenId,'cap');
});
test('plural and compound lookalikes stay unmatched while the label still matches',()=>{
 const objects=['sock','mug'].map(id=>OBJECTS.find(o=>o.id===id));
 assert.equal(predict('Pick the stockroom print, not the mug.',objects,'grounded').chosenId,null);
 assert.equal(predict('Pick the sock, not the mug.',objects,'grounded').chosenId,'sock');
});

test('an alias whose object is not in the scene does not win',()=>{
 const objects=['sock','mug'].map(id=>OBJECTS.find(o=>o.id===id));
 // 'garbage' aliases to paper, which is absent here: no phantom pick.
 assert.equal(predict('Pick up the garbage; leave the sock alone.',objects,'grounded').chosenId,null);
 // A learned alias for a present object still resolves.
 assert.equal(predict('Pick up the rubbish; leave the sock alone.',objects,'grounded',{rubbish:'mug'}).chosenId,'mug');
});
test('unknown modes are rejected instead of silently behaving like baseline',()=>{
 const objects=[OBJECTS.find(o=>o.id==='sock')];
 assert.throws(()=>predict('Pick the sock.',objects,'fancy'),/Unknown mode/);
 assert.throws(()=>evaluate('fancy'),/Unknown mode/);
 assert.equal(predict('Pick the sock.',objects).chosenId,'sock');
});

test('wrong-typed inputs get clear errors instead of crashing in normalization',()=>{
 const objects=[OBJECTS.find(o=>o.id==='sock')];
 assert.throws(()=>predict(42,objects),/Instruction must be a string/);
 assert.throws(()=>predict('Pick the sock.',null),/Objects must be an array/);
 assert.throws(()=>predict('Pick the sock.',[{ id: 'sock' }]),/string id and label/);
 assert.throws(()=>predict('Pick the sock.',objects,'grounded',null),/Learned aliases must be an object/);
 assert.throws(()=>predict('Pick the sock.',objects,'grounded',['rubbish']),/Learned aliases must be an object/);
 assert.throws(()=>resolveCorrection(42,'paper'),/Enter a phrase/);
 assert.throws(()=>resolveCorrection(null,'paper'),/Enter a phrase/);
});

test('scene objects may omit traits, and bad traits are rejected clearly',()=>{
 const bare=[{id:'sock',label:'sock'}];
 const result=predict('Pick the sock.',bare,'grounded');
 assert.equal(result.chosenId,'sock');
 assert.match(result.explanation,/sock/);
 assert.throws(()=>predict('Pick the sock.',[{id:'sock',label:'sock',traits:'fabric'}]),/traits must be an array of strings/);
 assert.throws(()=>predict('Pick the sock.',[{id:'sock',label:'sock',traits:[42]}]),/traits must be an array of strings/);
});

test('learned alias entries must map nonempty phrases to nonempty id strings',()=>{
 const objects=[OBJECTS.find(o=>o.id==='sock')];
 assert.throws(()=>predict('Pick the sock.',objects,'grounded',{rubbish:42}),/map nonempty phrases/);
 assert.throws(()=>predict('Pick the sock.',objects,'grounded',{rubbish:''}),/map nonempty phrases/);
 assert.throws(()=>predict('Pick the sock.',objects,'grounded',{rubbish:'  '}),/map nonempty phrases/);
 assert.throws(()=>predict('Pick the sock.',objects,'grounded',{'':'sock'}),/map nonempty phrases/);
 assert.throws(()=>predict('Pick the sock.',objects,'grounded',{'!!!':'sock'}),/map nonempty phrases/);
 assert.equal(predict('Pick up the rubbish.',objects,'grounded',{rubbish:'sock'}).chosenId,'sock');
});

test('blank or duplicate scene object ids and labels are rejected',()=>{
 const sock={id:'sock',label:'sock'};
 assert.throws(()=>predict('Pick the sock.',[{id:'',label:'sock'}]),/nonempty string id and label/);
 assert.throws(()=>predict('Pick the sock.',[{id:'  ',label:'sock'}]),/nonempty string id and label/);
assert.throws(()=>predict('Pick the sock.',[{id:'!!!',label:'sock'}]),/at least one letter or digit/);
assert.throws(()=>predict('Pick the sock.',[{id:'sock',label:'---'}]),/at least one letter or digit/);
 assert.throws(()=>predict('Pick the sock.',[{id:'sock',label:''}]),/nonempty string id and label/);
 assert.throws(()=>predict('Pick the sock.',[{id:'sock',label:'  '}]),/nonempty string id and label/);
 assert.throws(()=>predict('Pick the sock.',[sock,{id:'sock',label:'another sock'}]),/Duplicate scene object id/);
 assert.throws(()=>predict('Pick the sock.',[sock,{id:'other-sock',label:'sock'}]),/Duplicate scene object label/);
 assert.throws(()=>predict('Pick the sock.',[sock,{id:'other-sock',label:' SOCK '}]),/Duplicate scene object label/);
 assert.equal(predict('Pick the sock.',[sock]).chosenId,'sock');
});

test('learned alias phrases that normalize to the same phrase must not conflict',()=>{
 const objects=[OBJECTS.find(o=>o.id==='sock'),OBJECTS.find(o=>o.id==='mug')];
 assert.throws(()=>predict('Pick up the rubbish.',objects,'grounded',{Rubbish:'sock','rubbish!':'mug'}),/Conflicting learned alias/);
 assert.throws(()=>evaluate('grounded',{Rubbish:'sock','rubbish!':'mug'}),/Conflicting learned alias/);
 // Same normalized phrase, same target: a harmless restatement.
 assert.equal(predict('Pick up the rubbish.',objects,'grounded',{Rubbish:'sock','rubbish!':'sock'}).chosenId,'sock');
});

test('scene object ids that normalize to the same phrase are rejected',()=>{
 const objects=[{id:'water-bottle',label:'flask A'},{id:'water bottle',label:'flask B'}];
 assert.throws(()=>predict('Pick the water bottle.',objects,'grounded'),/Duplicate scene object id/);
 assert.throws(()=>predict('Pick the sock.',[{id:'sock',label:'sock'},{id:'Sock!',label:'other sock'}]),/Duplicate scene object id/);
 // Unrelated ids that stay distinct after normalization still work.
 assert.equal(predict('Pick the water bottle.',[{id:'water-bottle',label:'water bottle'}],'grounded').chosenId,'water-bottle');
});
