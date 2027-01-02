// GroundPick Lab: transparent, rule-based language-to-object grounding.
export const OBJECTS = [
  { id: 'sock', label: 'sock', shape: 'sock', color: '#c97965', traits: ['fabric', 'clothing', 'soft'] },
  { id: 'paper', label: 'crumpled paper', shape: 'paper', color: '#e8d7ad', traits: ['paper', 'waste', 'light'] },
  { id: 'bottle', label: 'water bottle', shape: 'bottle', color: '#72aaa1', traits: ['container', 'drink', 'plastic'] },
  { id: 'mug', label: 'coffee mug', shape: 'mug', color: '#aa8dc6', traits: ['container', 'drink', 'ceramic'] },
  { id: 'banana', label: 'banana', shape: 'banana', color: '#e4bd52', traits: ['food', 'fruit', 'yellow'] },
  { id: 'book', label: 'notebook', shape: 'book', color: '#6e8fa9', traits: ['paper', 'stationery', 'blue'] },
  { id: 'cap', label: 'bottle cap', shape: 'cap', color: '#d88864', traits: ['plastic', 'small', 'container'] },
  { id: 'glove', label: 'work glove', shape: 'glove', color: '#7b9b69', traits: ['fabric', 'clothing', 'protective'] },
];

// Only the extended controller understands these explicitly documented synonyms.
export const ALIASES = {
  garbage: 'paper', trash: 'paper', rubbish: 'paper', litter: 'paper',
  footwear: 'sock', 'foot covering': 'sock',
  flask: 'bottle', 'drinking bottle': 'bottle',
  cup: 'mug', 'coffee cup': 'mug',
  fruit: 'banana', 'yellow fruit': 'banana',
  journal: 'book', 'writing pad': 'book',
  lid: 'cap', 'small lid': 'cap',
  mitten: 'glove', 'hand protector': 'glove',
};

export const BENCHMARK = [
  { instruction: 'Pick the crumpled paper, not the sock.', target: 'paper', distractors: ['sock', 'bottle', 'mug'] },
  { instruction: 'Pick up the garbage; leave the sock alone.', target: 'paper', distractors: ['sock', 'book', 'cap'] },
  { instruction: 'Grab the sock, not the work glove.', target: 'sock', distractors: ['glove', 'paper', 'banana'] },
  { instruction: 'Choose the footwear beside the notebook.', target: 'sock', distractors: ['book', 'mug', 'cap'] },
  { instruction: 'Take the water bottle, not the coffee mug.', target: 'bottle', distractors: ['mug', 'cap', 'sock'] },
  { instruction: 'Pick the flask near the banana.', target: 'bottle', distractors: ['banana', 'book', 'glove'] },
  { instruction: 'Move the coffee mug, not the bottle cap.', target: 'mug', distractors: ['cap', 'bottle', 'paper'] },
  { instruction: 'Take the cup and leave the bottle alone.', target: 'mug', distractors: ['bottle', 'banana', 'sock'] },
  { instruction: 'Pick the banana, not the notebook.', target: 'banana', distractors: ['book', 'mug', 'glove'] },
  { instruction: 'Grab the fruit beside the work glove.', target: 'banana', distractors: ['glove', 'sock', 'cap'] },
  { instruction: 'Choose the notebook, not the crumpled paper.', target: 'book', distractors: ['paper', 'banana', 'bottle'] },
  { instruction: 'Pick the journal and leave the bottle cap.', target: 'book', distractors: ['cap', 'mug', 'sock'] },
  { instruction: 'Pick the bottle cap, not the water bottle.', target: 'cap', distractors: ['bottle', 'paper', 'book'] },
  { instruction: 'Grab the lid beside the coffee mug.', target: 'cap', distractors: ['mug', 'banana', 'glove'] },
  { instruction: 'Take the work glove, not the sock.', target: 'glove', distractors: ['sock', 'bottle', 'banana'] },
  { instruction: 'Choose the mitten beside the notebook.', target: 'glove', distractors: ['book', 'paper', 'cap'] },
];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function findMention(instruction, objects, aliases = {}) {
  const text = norm(instruction);
  // Deliberately narrow parser: ground only the direct object after an action verb.
  const match = text.match(/\b(?:pick(?: up)?|grab|choose|take|move)\s+(?:the\s+)?(.+?)(?=\bnot\b|\bleave\b|\bignore\b|\bexcept\b|\bnear\b|\bbeside\b|\band leave\b|$)/);
  const targetPhrase = match?.[1]?.trim() ?? '';
  if (!targetPhrase) return null;
  const candidates = [];
  // Match whole words only: a plain substring search would read the
  // word "captain" as the object id "cap".
  const phraseAt = (phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`\\b${escaped}\\b`).exec(targetPhrase);
    return match ? match.index : -1;
  };
  for (const obj of objects) {
    for (const phrase of new Set([obj.label, obj.id])) {
      const p = norm(phrase);
      const at = p ? phraseAt(p) : -1;
      if (at >= 0) candidates.push({ id: obj.id, phrase: p, at });
    }
  }
  for (const [phrase, id] of Object.entries(aliases)) {
    // An alias pointing at an object outside this scene must not win:
    // predict would otherwise report an id that is not on screen.
    if (!objects.some((o) => o.id === id)) continue;
    const p = norm(phrase);
    const at = p ? phraseAt(p) : -1;
    if (at >= 0) candidates.push({ id, phrase: p, at });
  }
  candidates.sort((a, b) => b.phrase.length - a.phrase.length || a.at - b.at);
  return candidates[0]?.id ?? null;
}

export function predict(instruction, objects, mode = 'grounded', learnedAliases = {}) {
  if (typeof instruction !== 'string') throw new Error('Instruction must be a string.');
  if (!Array.isArray(objects)) throw new Error('Objects must be an array of scene objects.');
  const seenIds = new Set();
  const seenNormalizedIds = new Set();
  const seenLabels = new Set();
  for (const obj of objects) {
    if (!obj || typeof obj.id !== 'string' || !obj.id.trim() || typeof obj.label !== 'string' || !obj.label.trim()) {
      throw new Error('Each scene object must have nonempty string id and label values.');
    }
    if (seenIds.has(obj.id)) {
      throw new Error(`Duplicate scene object id: ${obj.id}.`);
    }
    seenIds.add(obj.id);
    // Ids and labels are matched as normalized phrases, so a value with
    // no letter or digit left after normalization could never be picked.
    const normalizedId = norm(obj.id);
    const normalizedLabel = norm(obj.label);
    if (!normalizedId || !normalizedLabel) {
      throw new Error('Each scene object id and label must contain at least one letter or digit.');
    }
    // Ids are also matched as phrases after normalization, so two different
    // ids that normalize to one phrase (water-bottle vs water bottle) would
    // make the winner depend on scene order alone.
    if (seenNormalizedIds.has(normalizedId)) {
      throw new Error(`Duplicate scene object id: ${obj.id}.`);
    }
    seenNormalizedIds.add(normalizedId);
    if (seenLabels.has(normalizedLabel)) {
      throw new Error(`Duplicate scene object label: ${obj.label}.`);
    }
    seenLabels.add(normalizedLabel);
    if (obj.traits !== undefined && (!Array.isArray(obj.traits) || obj.traits.some((t) => typeof t !== 'string'))) {
      throw new Error('Each scene object traits must be an array of strings when present.');
    }
  }
  if (!learnedAliases || typeof learnedAliases !== 'object' || Array.isArray(learnedAliases)) {
    throw new Error('Learned aliases must be an object mapping phrases to object ids.');
  }
  const seenAliasPhrases = new Map();
  for (const [phrase, targetId] of Object.entries(learnedAliases)) {
    if (!norm(phrase) || typeof targetId !== 'string' || !targetId.trim()) {
      throw new Error('Learned aliases must map nonempty phrases to nonempty object id strings.');
    }
    // Two spellings of one normalized phrase must not quietly point at
    // different objects: which one won would depend on key order alone.
    const normalizedPhrase = norm(phrase);
    if (seenAliasPhrases.has(normalizedPhrase) && seenAliasPhrases.get(normalizedPhrase) !== targetId) {
      throw new Error(`Conflicting learned alias phrase: ${normalizedPhrase}.`);
    }
    seenAliasPhrases.set(normalizedPhrase, targetId);
  }
  if (mode !== 'baseline' && mode !== 'grounded') throw new Error(`Unknown mode: ${mode}. Use 'baseline' or 'grounded'.`);
  const aliases = mode === 'grounded' ? { ...ALIASES, ...learnedAliases } : learnedAliases;
  const chosenId = findMention(instruction, objects, aliases);
  const chosen = objects.find(o => o.id === chosenId);
  const traitText = chosen && Array.isArray(chosen.traits) ? chosen.traits.join(', ') : '';
  return {
    chosenId,
    explanation: chosen ? `${mode === 'baseline' ? 'Label match' : 'Grounded phrase match'}: “${chosen.label}”${traitText ? ` (${traitText})` : ''}.` : 'No supported object phrase found; ask for clarification.',
  };
}

export function evaluate(mode = 'grounded', learnedAliases = {}) {
  let correct = 0;
  const rows = BENCHMARK.map((trial, index) => {
    const objects = [trial.target, ...trial.distractors].map(id => OBJECTS.find(o => o.id === id));
    const prediction = predict(trial.instruction, objects, mode, learnedAliases);
    const ok = prediction.chosenId === trial.target;
    if (ok) correct++;
    return { index: index + 1, instruction: trial.instruction, target: trial.target, predicted: prediction.chosenId, correct: ok };
  });
  return { correct, total: rows.length, accuracy: rows.length ? correct / rows.length : 0, rows };
}

export function resolveCorrection(phrase, targetId) {
  if (typeof phrase !== 'string') throw new Error('Enter a phrase and choose a known object.');
  const clean = norm(phrase);
  if (!clean || !OBJECTS.some(o => o.id === targetId)) throw new Error('Enter a phrase and choose a known object.');
  return [clean, targetId];
}
