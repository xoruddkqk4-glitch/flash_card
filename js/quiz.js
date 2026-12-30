/**
 * quiz.js — 뜻 고르기 · 빈칸 쓰기(동일 품사/동일 굴절형) · 짝 맞추기 · 테스트 생성 엔진
 * - file:// 로컬 및 GitHub Pages 공용 클래식 스크립트 네임스페이스 지원
 * - Node.js CLI 단위 테스트(CommonJS) 지원
 */
(function (root) {
  'use strict';

  function getCloze() {
    if (root.FlashcardApp && root.FlashcardApp.Cloze) return root.FlashcardApp.Cloze;
    if (typeof require === 'function') return require('./cloze.js');
    return null;
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // 정밀 불규칙 동사 테이블 (base -> { past, pp, s3, ing })
  const IRREGULAR_VERBS = {
    be: { past: 'was', pp: 'been', s3: 'is', ing: 'being' },
    have: { past: 'had', pp: 'had', s3: 'has', ing: 'having' },
    do: { past: 'did', pp: 'done', s3: 'does', ing: 'doing' },
    go: { past: 'went', pp: 'gone', s3: 'goes', ing: 'going' },
    run: { past: 'ran', pp: 'run', s3: 'runs', ing: 'running' },
    take: { past: 'took', pp: 'taken', s3: 'takes', ing: 'taking' },
    give: { past: 'gave', pp: 'given', s3: 'gives', ing: 'giving' },
    make: { past: 'made', pp: 'made', s3: 'makes', ing: 'making' },
    come: { past: 'came', pp: 'come', s3: 'comes', ing: 'coming' },
    see: { past: 'saw', pp: 'seen', s3: 'sees', ing: 'seeing' },
    know: { past: 'knew', pp: 'known', s3: 'knows', ing: 'knowing' },
    get: { past: 'got', pp: 'gotten', s3: 'gets', ing: 'getting' },
    find: { past: 'found', pp: 'found', s3: 'finds', ing: 'finding' },
    think: { past: 'thought', pp: 'thought', s3: 'thinks', ing: 'thinking' },
    tell: { past: 'told', pp: 'told', s3: 'tells', ing: 'telling' },
    become: { past: 'became', pp: 'become', s3: 'becomes', ing: 'becoming' },
    show: { past: 'showed', pp: 'shown', s3: 'shows', ing: 'showing' },
    leave: { past: 'left', pp: 'left', s3: 'leaves', ing: 'leaving' },
    feel: { past: 'felt', pp: 'felt', s3: 'feels', ing: 'feeling' },
    put: { past: 'put', pp: 'put', s3: 'puts', ing: 'putting' },
    bring: { past: 'brought', pp: 'brought', s3: 'brings', ing: 'bringing' },
    begin: { past: 'began', pp: 'begun', s3: 'begins', ing: 'beginning' },
    keep: { past: 'kept', pp: 'kept', s3: 'keeps', ing: 'keeping' },
    hold: { past: 'held', pp: 'held', s3: 'holds', ing: 'holding' },
    write: { past: 'wrote', pp: 'written', s3: 'writes', ing: 'writing' },
    stand: { past: 'stood', pp: 'stood', s3: 'stands', ing: 'standing' },
    hear: { past: 'heard', pp: 'heard', s3: 'hears', ing: 'hearing' },
    let: { past: 'let', pp: 'let', s3: 'lets', ing: 'letting' },
    mean: { past: 'meant', pp: 'meant', s3: 'means', ing: 'meaning' },
    set: { past: 'set', pp: 'set', s3: 'sets', ing: 'setting' },
    meet: { past: 'met', pp: 'met', s3: 'meets', ing: 'meeting' },
    pay: { past: 'paid', pp: 'paid', s3: 'pays', ing: 'paying' },
    sit: { past: 'sat', pp: 'sat', s3: 'sits', ing: 'sitting' },
    speak: { past: 'spoke', pp: 'spoken', s3: 'speaks', ing: 'speaking' },
    lie: { past: 'lay', pp: 'lain', s3: 'lies', ing: 'lying' },
    lead: { past: 'led', pp: 'led', s3: 'leads', ing: 'leading' },
    read: { past: 'read', pp: 'read', s3: 'reads', ing: 'reading' },
    grow: { past: 'grew', pp: 'grown', s3: 'grows', ing: 'growing' },
    lose: { past: 'lost', pp: 'lost', s3: 'loses', ing: 'losing' },
    fall: { past: 'fell', pp: 'fallen', s3: 'falls', ing: 'falling' },
    send: { past: 'sent', pp: 'sent', s3: 'sends', ing: 'sending' },
    build: { past: 'built', pp: 'built', s3: 'builds', ing: 'building' },
    understand: { past: 'understood', pp: 'understood', s3: 'understands', ing: 'understanding' },
    draw: { past: 'drew', pp: 'drawn', s3: 'draws', ing: 'drawing' },
    break: { past: 'broke', pp: 'broken', s3: 'breaks', ing: 'breaking' },
    spend: { past: 'spent', pp: 'spent', s3: 'spends', ing: 'spending' },
    cut: { past: 'cut', pp: 'cut', s3: 'cuts', ing: 'cutting' },
    rise: { past: 'rose', pp: 'risen', s3: 'rises', ing: 'rising' },
    drive: { past: 'drove', pp: 'driven', s3: 'drives', ing: 'driving' },
    buy: { past: 'bought', pp: 'bought', s3: 'buys', ing: 'buying' },
    wear: { past: 'wore', pp: 'worn', s3: 'wears', ing: 'wearing' },
    choose: { past: 'chose', pp: 'chosen', s3: 'chooses', ing: 'choosing' },
    seek: { past: 'sought', pp: 'sought', s3: 'seeks', ing: 'seeking' },
    throw: { past: 'threw', pp: 'thrown', s3: 'throws', ing: 'throwing' },
    catch: { past: 'caught', pp: 'caught', s3: 'catches', ing: 'catching' },
    deal: { past: 'dealt', pp: 'dealt', s3: 'deals', ing: 'dealing' },
    win: { past: 'won', pp: 'won', s3: 'wins', ing: 'winning' },
    forget: { past: 'forgot', pp: 'forgotten', s3: 'forgets', ing: 'forgetting' },
    sell: { past: 'sold', pp: 'sold', s3: 'sells', ing: 'selling' },
    fight: { past: 'fought', pp: 'fought', s3: 'fights', ing: 'fighting' },
    bear: { past: 'bore', pp: 'borne', s3: 'bears', ing: 'bearing' },
    teach: { past: 'taught', pp: 'taught', s3: 'teaches', ing: 'teaching' },
    eat: { past: 'ate', pp: 'eaten', s3: 'eats', ing: 'eating' },
    sing: { past: 'sang', pp: 'sung', s3: 'sings', ing: 'singing' },
    drink: { past: 'drank', pp: 'drunk', s3: 'drinks', ing: 'drinking' },
    swim: { past: 'swam', pp: 'swum', s3: 'swims', ing: 'swimming' },
    fly: { past: 'flew', pp: 'flown', s3: 'flies', ing: 'flying' },
    sleep: { past: 'slept', pp: 'slept', s3: 'sleeps', ing: 'sleeping' },
    wake: { past: 'woke', pp: 'woken', s3: 'wakes', ing: 'waking' },
    ride: { past: 'rode', pp: 'ridden', s3: 'rides', ing: 'riding' },
    hide: { past: 'hid', pp: 'hidden', s3: 'hides', ing: 'hiding' },
    bite: { past: 'bit', pp: 'bitten', s3: 'bites', ing: 'biting' },
    blow: { past: 'blew', pp: 'blown', s3: 'blows', ing: 'blowing' },
    freeze: { past: 'froze', pp: 'frozen', s3: 'freezes', ing: 'freezing' },
    shake: { past: 'shook', pp: 'shaken', s3: 'shakes', ing: 'shaking' },
    steal: { past: 'stole', pp: 'stolen', s3: 'steals', ing: 'stealing' },
    strike: { past: 'struck', pp: 'struck', s3: 'strikes', ing: 'striking' },
    swear: { past: 'swore', pp: 'sworn', s3: 'swears', ing: 'swearing' },
    tear: { past: 'tore', pp: 'torn', s3: 'tears', ing: 'tearing' },
    sink: { past: 'sank', pp: 'sunk', s3: 'sinks', ing: 'sinking' },
    shrink: { past: 'shrank', pp: 'shrunk', s3: 'shrinks', ing: 'shrinking' },
    spring: { past: 'sprang', pp: 'sprung', s3: 'springs', ing: 'springing' },
    ring: { past: 'rang', pp: 'rung', s3: 'rings', ing: 'ringing' },
    hang: { past: 'hung', pp: 'hung', s3: 'hangs', ing: 'hanging' },
    lay: { past: 'laid', pp: 'laid', s3: 'lays', ing: 'laying' },
    bend: { past: 'bent', pp: 'bent', s3: 'bends', ing: 'bending' },
    lend: { past: 'lent', pp: 'lent', s3: 'lends', ing: 'lending' },
    feed: { past: 'fed', pp: 'fed', s3: 'feeds', ing: 'feeding' },
    bleed: { past: 'bled', pp: 'bled', s3: 'bleeds', ing: 'bleeding' },
    breed: { past: 'bred', pp: 'bred', s3: 'breeds', ing: 'breeding' },
    flee: { past: 'fled', pp: 'fled', s3: 'flees', ing: 'fleeing' },
    creep: { past: 'crept', pp: 'crept', s3: 'creeps', ing: 'creeping' },
    weep: { past: 'wept', pp: 'wept', s3: 'weeps', ing: 'weeping' },
    sweep: { past: 'swept', pp: 'swept', s3: 'sweeps', ing: 'sweeping' },
    kneel: { past: 'knelt', pp: 'knelt', s3: 'kneels', ing: 'kneeling' },
    dig: { past: 'dug', pp: 'dug', s3: 'digs', ing: 'digging' },
    stick: { past: 'stuck', pp: 'stuck', s3: 'sticks', ing: 'sticking' },
    spin: { past: 'spun', pp: 'spun', s3: 'spins', ing: 'spinning' },
    swing: { past: 'swung', pp: 'swung', s3: 'swings', ing: 'swinging' },
    shoot: { past: 'shot', pp: 'shot', s3: 'shoots', ing: 'shooting' },
    light: { past: 'lit', pp: 'lit', s3: 'lights', ing: 'lighting' },
    slide: { past: 'slid', pp: 'slid', s3: 'slides', ing: 'sliding' },
    shine: { past: 'shone', pp: 'shone', s3: 'shines', ing: 'shining' },
    bind: { past: 'bound', pp: 'bound', s3: 'binds', ing: 'binding' },
    grind: { past: 'ground', pp: 'ground', s3: 'grinds', ing: 'grinding' },
    wind: { past: 'wound', pp: 'wound', s3: 'winds', ing: 'winding' },
    forbid: { past: 'forbade', pp: 'forbidden', s3: 'forbids', ing: 'forbidding' },
    forgive: { past: 'forgave', pp: 'forgiven', s3: 'forgives', ing: 'forgiving' },
    arise: { past: 'arose', pp: 'arisen', s3: 'arises', ing: 'arising' },
    awake: { past: 'awoke', pp: 'awoken', s3: 'awakes', ing: 'awaking' },
    overcome: { past: 'overcame', pp: 'overcome', s3: 'overcomes', ing: 'overcoming' },
    undertake: { past: 'undertook', pp: 'undertaken', s3: 'undertakes', ing: 'undertaking' },
    withdraw: { past: 'withdrew', pp: 'withdrawn', s3: 'withdraws', ing: 'withdrawing' },
    say: { past: 'said', pp: 'said', s3: 'says', ing: 'saying' },
    burn: { past: 'burned', pp: 'burned', s3: 'burns', ing: 'burning' },
    dream: { past: 'dreamed', pp: 'dreamed', s3: 'dreams', ing: 'dreaming' },
    learn: { past: 'learned', pp: 'learned', s3: 'learns', ing: 'learning' },
    hit: { past: 'hit', pp: 'hit', s3: 'hits', ing: 'hitting' },
    hurt: { past: 'hurt', pp: 'hurt', s3: 'hurts', ing: 'hurting' },
    cost: { past: 'cost', pp: 'cost', s3: 'costs', ing: 'costing' },
    shut: { past: 'shut', pp: 'shut', s3: 'shuts', ing: 'shutting' },
    spread: { past: 'spread', pp: 'spread', s3: 'spreads', ing: 'spreading' },
    split: { past: 'split', pp: 'split', s3: 'splits', ing: 'splitting' },
    quit: { past: 'quit', pp: 'quit', s3: 'quits', ing: 'quitting' },
    beat: { past: 'beat', pp: 'beaten', s3: 'beats', ing: 'beating' },
    burst: { past: 'burst', pp: 'burst', s3: 'bursts', ing: 'bursting' }
  };

  const IRREGULAR_NOUNS = {
    child: 'children',
    man: 'men',
    woman: 'women',
    person: 'people',
    foot: 'feet',
    tooth: 'teeth',
    goose: 'geese',
    mouse: 'mice',
    analysis: 'analyses',
    basis: 'bases',
    crisis: 'crises',
    diagnosis: 'diagnoses',
    hypothesis: 'hypotheses',
    thesis: 'theses',
    phenomenon: 'phenomena',
    criterion: 'criteria',
    datum: 'data',
    medium: 'media',
    index: 'indices',
    appendix: 'appendices',
    leaf: 'leaves',
    knife: 'knives',
    life: 'lives',
    wife: 'wives',
    wolf: 'wolves',
    thief: 'thieves',
    shelf: 'shelves',
    half: 'halves',
    loaf: 'loaves',
    hero: 'heroes',
    potato: 'potatoes',
    tomato: 'tomatoes'
  };

  const IRREGULAR_ADJS = {
    good: { comp: 'better', super: 'best' },
    well: { comp: 'better', super: 'best' },
    bad: { comp: 'worse', super: 'worst' },
    far: { comp: 'farther', super: 'farthest' },
    little: { comp: 'less', super: 'least' },
    much: { comp: 'more', super: 'most' },
    many: { comp: 'more', super: 'most' },
    old: { comp: 'older', super: 'oldest' }
  };

  const STRESSED_CVC_VERBS = new Set([
    'admit', 'commit', 'compel', 'control', 'defer', 'emit', 'equip', 'excel',
    'expel', 'forget', 'incur', 'infer', 'occur', 'omit', 'patrol', 'permit',
    'prefer', 'propel', 'rebel', 'refer', 'regret', 'remit', 'submit', 'transfer', 'transmit'
  ]);

  const IRREGULAR_NOUN_REVERSE = Object.create(null);
  Object.keys(IRREGULAR_NOUNS).forEach(function (sg) {
    IRREGULAR_NOUN_REVERSE[IRREGULAR_NOUNS[sg]] = sg;
  });

  const IRREGULAR_ADJ_REVERSE = Object.create(null);
  Object.keys(IRREGULAR_ADJS).forEach(function (base) {
    const entry = IRREGULAR_ADJS[base];
    IRREGULAR_ADJ_REVERSE[entry.comp] = { base: base, form: 'adj_comp' };
    IRREGULAR_ADJ_REVERSE[entry.super] = { base: base, form: 'adj_super' };
  });

  const FALLBACK_POOLS = {
    verb: [
      'accept', 'achieve', 'allow', 'answer', 'appear', 'apply', 'arrive', 'avoid',
      'believe', 'borrow', 'build', 'carry', 'change', 'check', 'choose', 'clean',
      'close', 'collect', 'compare', 'create', 'decide', 'deliver', 'design', 'develop',
      'discuss', 'enjoy', 'explain', 'finish', 'follow', 'happen', 'help', 'improve',
      'include', 'invite', 'listen', 'notice', 'offer', 'open', 'prepare', 'walk'
    ],
    noun: [
      'account', 'answer', 'article', 'balance', 'bridge', 'camera', 'chance', 'choice',
      'client', 'corner', 'culture', 'detail', 'device', 'doctor', 'effect', 'effort',
      'energy', 'engine', 'event', 'factor', 'feature', 'forest', 'future', 'garden',
      'growth', 'habit', 'island', 'journey', 'lesson', 'library', 'market', 'memory',
      'method', 'minute', 'moment', 'nature', 'office', 'period', 'plan', 'report'
    ],
    adj: [
      'active', 'bright', 'calm', 'careful', 'cheap', 'clean', 'clear', 'clever',
      'common', 'curious', 'deep', 'early', 'empty', 'fair', 'famous', 'fast',
      'fresh', 'gentle', 'happy', 'heavy', 'honest', 'kind', 'large', 'light',
      'lucky', 'modern', 'narrow', 'polite', 'proud', 'quick', 'quiet', 'safe',
      'sharp', 'short', 'simple', 'slow', 'smart', 'soft', 'strong', 'young'
    ],
    adv: [
      'always', 'briefly', 'calmly', 'clearly', 'closely', 'deeply', 'easily', 'evenly',
      'fairly', 'fast', 'gently', 'gladly', 'hardly', 'highly', 'kindly', 'lately',
      'loudly', 'mostly', 'nearly', 'neatly', 'often', 'openly', 'politely', 'quickly',
      'quietly', 'rarely', 'safely', 'slowly', 'softly', 'widely'
    ],
    phrase_verb: [
      'break down', 'call off', 'carry out', 'check out', 'find out', 'give up',
      'go on', 'look up', 'pick up', 'put off', 'set up', 'show up',
      'take off', 'turn on', 'work out'
    ]
  };

  const FORM_LABELS = {
    verb_base: '동사 원형',
    verb_past: '동사 과거형',
    verb_pp: '동사 과거분사',
    verb_ing: '동사 -ing',
    verb_3sg: '동사 3인칭 단수',
    noun_singular: '명사 단수',
    noun_plural: '명사 복수형',
    adj_base: '형용사',
    adj_comp: '형용사 비교급',
    adj_super: '형용사 최상급',
    adv_base: '부사',
    phrase_verb_base: '구동사 원형',
    phrase_verb_past: '구동사 과거형',
    phrase_verb_pp: '구동사 과거분사',
    phrase_verb_ing: '구동사 -ing',
    phrase_verb_3sg: '구동사 3인칭 단수'
  };

  function getCardSides(card, sideCount) {
    if (!card || typeof card !== 'object') return ['', ''];
    if (Array.isArray(card.sides)) {
      const len = sideCount ? Math.max(card.sides.length, sideCount) : card.sides.length;
      const out = new Array(len);
      for (let i = 0; i < len; i++) {
        out[i] = i < card.sides.length && card.sides[i] != null ? String(card.sides[i]) : '';
      }
      return out;
    }
    const base = [card.front || '', card.back || ''];
    while (sideCount && base.length < sideCount) base.push('');
    return base;
  }

  function extractPrimaryLemma(rawWord) {
    const Cloze = getCloze();
    if (Cloze && typeof Cloze.extractTargetCandidates === 'function') {
      const cands = Cloze.extractTargetCandidates(String(rawWord || ''));
      if (cands.length > 0) {
        // 'to ' 접두가 제거된 표현을 우선 선택
        for (let i = 0; i < cands.length; i++) {
          if (!/^to\s+/i.test(cands[i])) return cands[i].trim();
        }
        return cands[0].trim();
      }
    }
    return String(rawWord || '')
      .replace(/\s*[\(\[][^\)\]]*[\)\]]/g, ' ')
      .replace(/^to\s+/i, '')
      .split(/[\/,;]+/)[0]
      .trim();
  }

  function countSyllables(word) {
    const w = String(word || '').toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const m = w.match(/[aeiouy]{1,2}/g);
    return m ? m.length : 1;
  }

  function isMonosyllableCVC(w) {
    if (!w || w.length < 3) return false;
    const vowelGroups = w.match(/[aeiouy]+/g);
    if (!vowelGroups || vowelGroups.length !== 1) return false;
    if (/[aeiou]{2}[a-z]$/.test(w)) return false; // read, look, wait 등 장모음/이중모음 제외
    return /^[^aeiou]*[aeiou][bcdfgklmnprstvz]$/.test(w);
  }

  function matchCapitalization(text, capitalized) {
    if (!text || !capitalized) return text;
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /**
   * 카드의 1면(단어)/2면(의미) 정보를 기반으로 품사를 추정합니다.
   * @param {object} card
   * @returns {'verb'|'noun'|'adj'|'adv'|'phrase_verb'|'unknown'}
   */
  function detectCardPOS(card) {
    const sides = getCardSides(card, 2);
    const rawWord = String(sides[0] || '').trim();
    const rawMeaning = String(sides[1] || '').trim();
    const combined = rawWord + ' ' + rawMeaning;
    const lemma = extractPrimaryLemma(rawWord);
    const lowerLemma = lemma.toLowerCase();
    const isMultiWord = /\s/.test(lowerLemma);

    // 1) 명시적 품사 표기 우선 판별
    if (/\(\s*(?:adj|a)\.?\s*\)|\[\s*형\s*\]|(?:^|\s)(?:adj\.|형\))/i.test(combined)) {
      return 'adj';
    }
    if (/\(\s*adv\.?\s*\)|\[\s*부\s*\]|(?:^|\s)(?:adv\.|부\))/i.test(combined)) {
      return 'adv';
    }
    if (/\(\s*n\.?\s*\)|\[\s*명\s*\]|(?:^|\s)(?:n\.|명\))/i.test(combined)) {
      return 'noun';
    }
    if (/\(\s*(?:v|vt|vi)\.?\s*\)|\[\s*동\s*\]|(?:^|\s)(?:v\.|vt\.|vi\.|동\))/i.test(combined) || /^to\s+[a-z]/i.test(rawWord)) {
      return isMultiWord ? 'phrase_verb' : 'verb';
    }

    // 다어절 구동사 체크
    if (isMultiWord) {
      const firstTok = lowerLemma.split(/\s+/)[0];
      if (IRREGULAR_VERBS[firstTok] || /(?:하다|되다|시키다|지다|다)$/.test(rawMeaning.split(/[,;/]/)[0].trim())) {
        return 'phrase_verb';
      }
    }

    // 2) 불규칙 어휘 사전 매칭
    if (IRREGULAR_VERBS[lowerLemma]) return 'verb';
    if (IRREGULAR_ADJS[lowerLemma]) return 'adj';
    if (IRREGULAR_NOUNS[lowerLemma] || IRREGULAR_NOUN_REVERSE[lowerLemma]) return 'noun';

    // 3) 2면 한국어 의미 어미 휴리스틱
    const firstMeaning = rawMeaning.replace(/\([^)]*\)/g, '').split(/[,;/]/)[0].trim();
    if (/[\uAC00-\uD7A3]/.test(firstMeaning)) {
      if (/(?:하게|히|적으로|없이|듯이)$/.test(firstMeaning) || (lowerLemma.endsWith('ly') && !/(?:하다|되다|다)$/.test(firstMeaning))) {
        return 'adv';
      }
      if (/(?:적인|로운|스러운|있는|없는|같은|한|된)$/.test(firstMeaning)) {
        return 'adj';
      }
      if (/(?:하다|되다|시키다|지다|이다|가다|오다|나다|내다|받다|주다|다)$/.test(firstMeaning)) {
        return 'verb';
      }
    }

    // 4) 영단어 접미사 보조 판별
    if (/(?:tion|sion|ment|ness|ity|ance|ence|ship|hood|ism|ist)$/.test(lowerLemma)) return 'noun';
    if (/(?:ous|ful|less|able|ible|ive|al|ic|ary|ory)$/.test(lowerLemma)) return 'adj';
    if (lowerLemma.endsWith('ly') && lowerLemma.length > 3) return 'adv';
    if (/(?:ize|ise|ify)$/.test(lowerLemma)) return 'verb';

    if (/[\uAC00-\uD7A3]/.test(firstMeaning)) return 'noun';
    return 'unknown';
  }

  function hasPerfectOrPassiveAux(sentence, matchIndex) {
    if (typeof sentence !== 'string' || !Number.isFinite(matchIndex) || matchIndex <= 0) return false;
    const before = sentence.slice(Math.max(0, matchIndex - 32), matchIndex);
    if (/\b(?:have|has|had|having|be|am|is|are|was|were|been|being|get|got|gotten)\s+(?:not\s+|never\s+|always\s+|already\s+|just\s+|recently\s+|often\s+|still\s+|soon\s+)?$/i.test(before)) {
      return true;
    }
    if (/(?:'ve|'d|'s|'re|'m)\s+(?:not\s+|never\s+|always\s+|already\s+|just\s+)?$/i.test(before)) {
      return true;
    }
    return false;
  }

  function analyzeSingleWordForm(lemmaLower, surfLower, hasAux, cardPOS) {
    const irrVerb = IRREGULAR_VERBS[lemmaLower];
    if (irrVerb) {
      if (surfLower === irrVerb.ing) return { pos: 'verb', formType: 'verb_ing' };
      if (surfLower === irrVerb.s3) return { pos: 'verb', formType: 'verb_3sg' };
      if (surfLower === irrVerb.pp && surfLower !== irrVerb.past) return { pos: 'verb', formType: 'verb_pp' };
      if (surfLower === irrVerb.past && surfLower !== irrVerb.pp) return { pos: 'verb', formType: 'verb_past' };
      if (surfLower === irrVerb.past && surfLower === irrVerb.pp) {
        return { pos: 'verb', formType: hasAux ? 'verb_pp' : 'verb_past' };
      }
      if (surfLower === lemmaLower) return { pos: 'verb', formType: 'verb_base' };
    }

    if (IRREGULAR_NOUNS[lemmaLower] && surfLower === IRREGULAR_NOUNS[lemmaLower]) {
      return { pos: 'noun', formType: 'noun_plural' };
    }

    const irrAdj = IRREGULAR_ADJS[lemmaLower];
    if (irrAdj) {
      if (surfLower === irrAdj.comp) return { pos: 'adj', formType: 'adj_comp' };
      if (surfLower === irrAdj.super) return { pos: 'adj', formType: 'adj_super' };
    }

    if (surfLower !== lemmaLower) {
      if (/ing$/.test(surfLower) && surfLower.length >= 4) {
        return { pos: 'verb', formType: 'verb_ing' };
      }
      if (/(?:ed|ied|d)$/.test(surfLower) && surfLower.length > lemmaLower.length) {
        return { pos: 'verb', formType: hasAux ? 'verb_pp' : 'verb_past' };
      }
      if (/(?:iest|est)$/.test(surfLower) && (cardPOS === 'adj' || surfLower.length >= lemmaLower.length + 2)) {
        return { pos: 'adj', formType: 'adj_super' };
      }
      if (/(?:ier|er)$/.test(surfLower) && cardPOS === 'adj') {
        return { pos: 'adj', formType: 'adj_comp' };
      }
      if (/(?:ies|ves|es|s)$/.test(surfLower) && surfLower.length > lemmaLower.length) {
        if (cardPOS === 'verb') return { pos: 'verb', formType: 'verb_3sg' };
        return { pos: 'noun', formType: 'noun_plural' };
      }
    }

    if (cardPOS === 'verb') return { pos: 'verb', formType: 'verb_base' };
    if (cardPOS === 'adj') return { pos: 'adj', formType: 'adj_base' };
    if (cardPOS === 'adv') return { pos: 'adv', formType: 'adv_base' };
    if (cardPOS === 'noun') return { pos: 'noun', formType: 'noun_singular' };
    return { pos: 'verb', formType: 'verb_base' };
  }

  /**
   * 3면 예문 속 매칭된 표면형과 문맥으로 정확한 품사·굴절 태그를 판별합니다.
   */
  function analyzeInflectionForm(rawLemma, surface, sentence, matchIndex, cardPOS) {
    const lemma = extractPrimaryLemma(rawLemma);
    const lemmaLower = lemma.toLowerCase();
    const surf = String(surface || '').trim();
    const surfLower = surf.toLowerCase();
    const capitalized = /^[A-Z]/.test(surf);
    const hasAux = hasPerfectOrPassiveAux(sentence, matchIndex);

    if (/\s/.test(lemmaLower) && /\s/.test(surfLower)) {
      const lFirst = lemmaLower.split(/\s+/)[0];
      const sFirst = surfLower.split(/\s+/)[0];
      const res = analyzeSingleWordForm(lFirst, sFirst, hasAux, 'verb');
      const suffix = res.formType.replace(/^verb_/, '');
      return {
        pos: 'phrase_verb',
        formType: 'phrase_verb_' + (suffix || 'base'),
        capitalized: capitalized
      };
    }

    const res = analyzeSingleWordForm(lemmaLower, surfLower, hasAux, cardPOS);
    return {
      pos: res.pos,
      formType: res.formType,
      capitalized: capitalized
    };
  }

  function inflectSingleWord(w, formType) {
    const last = w[w.length - 1];
    const endsConsonantY = w.length >= 2 && /[^aeiou]y$/.test(w);
    const shouldDouble = isMonosyllableCVC(w) || STRESSED_CVC_VERBS.has(w);

    const irrVerb = IRREGULAR_VERBS[w];
    if (formType === 'verb_past') {
      if (irrVerb) return irrVerb.past;
      if (last === 'e') return w + 'd';
      if (endsConsonantY) return w.slice(0, -1) + 'ied';
      if (last === 'c') return w + 'ked';
      if (shouldDouble) return w + last + 'ed';
      return w + 'ed';
    }
    if (formType === 'verb_pp') {
      if (irrVerb) return irrVerb.pp;
      return inflectSingleWord(w, 'verb_past');
    }
    if (formType === 'verb_ing') {
      if (irrVerb) return irrVerb.ing;
      if (w.length >= 3 && w.endsWith('ie')) return w.slice(0, -2) + 'ying';
      if (w.length >= 3 && last === 'e' && !/(?:ee|ye|oe)$/.test(w)) return w.slice(0, -1) + 'ing';
      if (last === 'c') return w + 'king';
      if (shouldDouble) return w + last + 'ing';
      return w + 'ing';
    }
    if (formType === 'verb_3sg') {
      if (irrVerb) return irrVerb.s3;
      if (/(?:s|x|z|ch|sh|o)$/.test(w)) return w + 'es';
      if (endsConsonantY) return w.slice(0, -1) + 'ies';
      return w + 's';
    }
    if (formType === 'noun_plural') {
      if (IRREGULAR_NOUNS[w]) return IRREGULAR_NOUNS[w];
      if (/(?:s|x|z|ch|sh)$/.test(w)) return w + 'es';
      if (endsConsonantY) return w.slice(0, -1) + 'ies';
      return w + 's';
    }
    if (formType === 'adj_comp') {
      if (IRREGULAR_ADJS[w]) return IRREGULAR_ADJS[w].comp;
      if (countSyllables(w) >= 3 || (countSyllables(w) === 2 && !w.endsWith('y') && !/(?:er|le|ow)$/.test(w))) {
        return 'more ' + w;
      }
      if (last === 'e') return w + 'r';
      if (endsConsonantY) return w.slice(0, -1) + 'ier';
      if (isMonosyllableCVC(w)) return w + last + 'er';
      return w + 'er';
    }
    if (formType === 'adj_super') {
      if (IRREGULAR_ADJS[w]) return IRREGULAR_ADJS[w].super;
      if (countSyllables(w) >= 3 || (countSyllables(w) === 2 && !w.endsWith('y') && !/(?:er|le|ow)$/.test(w))) {
        return 'most ' + w;
      }
      if (last === 'e') return w + 'st';
      if (endsConsonantY) return w.slice(0, -1) + 'iest';
      if (isMonosyllableCVC(w)) return w + last + 'est';
      return w + 'est';
    }
    return w;
  }

  /**
   * 원형 단어를 지정된 단일 굴절형으로 정확히 변환합니다.
   * @param {string} rawLemma
   * @param {string} formType
   * @param {boolean} [capitalized]
   * @returns {string}
   */
  function inflectWordToForm(rawLemma, formType, capitalized) {
    const clean = extractPrimaryLemma(rawLemma).toLowerCase();
    if (!clean) return '';

    let result = clean;
    if (formType && formType.indexOf('phrase_verb_') === 0) {
      const subForm = 'verb_' + formType.replace(/^phrase_verb_/, '');
      const parts = clean.split(/\s+/);
      parts[0] = inflectSingleWord(parts[0], subForm);
      result = parts.join(' ');
    } else if (/^[a-z]+$/.test(clean)) {
      result = inflectSingleWord(clean, formType);
    }

    return matchCapitalization(result, capitalized);
  }

  const FIXED_BLANK_UNDERLINE = '______';

  /**
   * 빈칸 표시 텍스트 생성
   * - 객관식 빈칸 쓰기: 첫 글자 없음, 항상 동일한 밑줄 1개 "( ______ )"
   * - 테스트 주관식 빈칸 쓰기: 첫 글자 1개 + 동일한 밑줄 1개 "( r______ )" (구동사여도 단일 밑줄 고정)
   */
  function buildClozeBlankText(original, options) {
    const opts = options && typeof options === 'object' ? options : {};
    if (!opts.includeFirstLetter) {
      return '( ' + FIXED_BLANK_UNDERLINE + ' )';
    }
    const str = String(original || '').trim();
    const first = str ? str.charAt(0) : '';
    return first ? ('( ' + first + FIXED_BLANK_UNDERLINE + ' )') : ('( ' + FIXED_BLANK_UNDERLINE + ' )');
  }

  function buildClozeHintText(original) {
    return buildClozeBlankText(original, { includeFirstLetter: true });
  }

  /**
   * 주관식 정답 판별 (대소문자 무시, 다중 공백 정리, 곡선 아포스트로피 정규화)
   */
  function checkSubjectiveAnswer(userInput, correctAnswer) {
    function norm(s) {
      return String(s || '')
        .trim()
        .replace(/[‘’]/g, "'")
        .replace(/\s+/g, ' ')
        .toLowerCase();
    }
    const u = norm(userInput);
    const c = norm(correctAnswer);
    return Boolean(u) && u === c;
  }

  function buildExplanation(card) {
    const sides = getCardSides(card, 4);
    return {
      word: sides[0] || '',
      meaning: sides[1] || '',
      example: sides[2] || '',
      translation: sides[3] || ''
    };
  }

  function getClozeMatchInfo(deck, card) {
    const Cloze = getCloze();
    if (!Cloze || !deck || !card) return null;
    const cfg = deck.clozeConfig && typeof deck.clozeConfig === 'object' ? deck.clozeConfig : {};
    const sideCount = deck.sideCount || 2;
    if (sideCount < 3) return null;
    const sourceSide = Number.isFinite(Number(cfg.sourceSide)) ? Number(cfg.sourceSide) : 0;
    const targetSide = Number.isFinite(Number(cfg.targetSide)) ? Number(cfg.targetSide) : 2;
    const sides = getCardSides(card, sideCount);
    const sourceText = sides[sourceSide] || '';
    const sentence = sides[targetSide] || '';
    if (!sourceText.trim() || !sentence.trim()) return null;

    const clozeResult = Cloze.buildClozeSegments(sentence, sourceText, {
      matchInflections: cfg.matchInflections !== false
    });
    if (!clozeResult || !clozeResult.hasMatch) return null;

    let matchIndex = 0;
    let firstCloze = null;
    let cursor = 0;
    for (let i = 0; i < clozeResult.segments.length; i++) {
      const seg = clozeResult.segments[i];
      if (seg.type === 'cloze') {
        firstCloze = seg.original;
        matchIndex = cursor;
        break;
      }
      cursor += seg.text.length;
    }

    if (!firstCloze) return null;
    return {
      sourceText: sourceText,
      sentence: sentence,
      segments: clozeResult.segments,
      firstCloze: firstCloze,
      matchIndex: matchIndex
    };
  }

  function buildSingleMeaningQuestion(deck, card, fromSide, toSide) {
    const sides = getCardSides(card, deck.sideCount || 2);
    const promptText = sides[fromSide] || '';
    const correctText = sides[toSide] || '';
    const correctKey = correctText.trim().toLowerCase();

    const pool = shuffleArray(deck.cards.filter(function (c) { return c.id !== card.id; }));
    const used = new Set([correctKey]);
    const distractors = [];

    for (let i = 0; i < pool.length && distractors.length < 3; i++) {
      const candSides = getCardSides(pool[i], deck.sideCount || 2);
      const val = (candSides[toSide] || '').trim();
      const key = val.toLowerCase();
      if (val && !used.has(key)) {
        used.add(key);
        distractors.push(val);
      }
    }

    const rawChoices = [{ text: correctText, isCorrect: true }].concat(
      distractors.map(function (t) { return { text: t, isCorrect: false }; })
    );
    const choices = shuffleArray(rawChoices);
    const correctIndex = choices.findIndex(function (c) { return c.isCorrect; });

    return {
      type: 'meaning',
      cardId: card.id,
      promptText: promptText,
      fromSide: fromSide,
      toSide: toSide,
      choices: choices,
      correctIndex: correctIndex,
      explanation: buildExplanation(card)
    };
  }

  function buildSingleClozeQuestion(deck, card, options) {
    const info = getClozeMatchInfo(deck, card);
    if (!info) return null;

    const opts = options && typeof options === 'object' ? options : {};
    const isSubjective = Boolean(opts.subjective);

    const cardPOS = detectCardPOS(card);
    const analysis = analyzeInflectionForm(info.sourceText, info.firstCloze, info.sentence, info.matchIndex, cardPOS);
    const targetPOS = analysis.pos;
    const formType = analysis.formType;
    const capitalized = analysis.capitalized;

    const correctSurface = info.firstCloze;
    let choices = [];
    let correctIndex = -1;

    if (!isSubjective) {
      const used = new Set([correctSurface.toLowerCase()]);
      const distractors = [];

      // 1순위: 덱 내부 동일 품사 카드에서 오답 추출
      const deckCandidates = shuffleArray(deck.cards.filter(function (c) { return c.id !== card.id; }));
      for (let i = 0; i < deckCandidates.length && distractors.length < 3; i++) {
        const cand = deckCandidates[i];
        if (detectCardPOS(cand) !== targetPOS) continue;
        const candLemma = extractPrimaryLemma(getCardSides(cand, deck.sideCount || 2)[0]);
        if (!candLemma) continue;
        const inflected = inflectWordToForm(candLemma, formType, capitalized);
        const key = inflected.toLowerCase();
        if (inflected && !used.has(key)) {
          used.add(key);
          distractors.push(inflected);
        }
      }

      // 2순위: 내장 품사별 기본 어휘 풀에서 보충
      if (distractors.length < 3) {
        const fallbackKey = FALLBACK_POOLS[targetPOS] ? targetPOS : 'verb';
        const fallbackList = shuffleArray(FALLBACK_POOLS[fallbackKey]);
        for (let i = 0; i < fallbackList.length && distractors.length < 3; i++) {
          const inflected = inflectWordToForm(fallbackList[i], formType, capitalized);
          const key = inflected.toLowerCase();
          if (inflected && !used.has(key)) {
            used.add(key);
            distractors.push(inflected);
          }
        }
      }

      const rawChoices = [{ text: correctSurface, isCorrect: true }].concat(
        distractors.map(function (t) { return { text: t, isCorrect: false }; })
      );
      choices = shuffleArray(rawChoices);
      correctIndex = choices.findIndex(function (c) { return c.isCorrect; });
    }

    const blankText = buildClozeBlankText(correctSurface, { includeFirstLetter: isSubjective });

    return {
      type: 'cloze',
      inputMode: isSubjective ? 'subjective' : 'objective',
      cardId: card.id,
      sentence: info.sentence,
      segments: info.segments,
      answerText: correctSurface,
      blankText: blankText,
      hintText: blankText,
      firstChar: isSubjective ? correctSurface.charAt(0) : '',
      pos: targetPOS,
      formType: formType,
      formLabel: FORM_LABELS[formType] || '',
      choices: choices,
      correctIndex: correctIndex,
      explanation: buildExplanation(card)
    };
  }

  /**
   * 뜻 고르기 4지 선다 문제 생성
   */
  function generateMeaningQuestions(deck, poolCards, options) {
    if (!deck || !Array.isArray(poolCards)) return [];
    const opts = options || {};
    const sideCount = deck.sideCount || 2;
    const fromSide = Math.max(0, Math.min(sideCount - 1, Number(opts.fromSide) || 0));
    let toSide = Number.isFinite(Number(opts.toSide)) ? Math.max(0, Math.min(sideCount - 1, Number(opts.toSide))) : Math.min(1, sideCount - 1);
    if (toSide === fromSide) toSide = fromSide === 0 ? 1 : 0;

    const eligible = poolCards.filter(function (c) {
      const sides = getCardSides(c, sideCount);
      return sides[fromSide].trim() !== '' && sides[toSide].trim() !== '';
    });

    const shuffled = shuffleArray(eligible);
    const count = Number(opts.count);
    const limit = count > 0 ? Math.min(count, shuffled.length) : shuffled.length;

    return shuffled.slice(0, limit).map(function (card) {
      return buildSingleMeaningQuestion(deck, card, fromSide, toSide);
    });
  }

  /**
   * 빈칸 쓰기 (동일 품사 + 동일 굴절형 4지 선다 + 첫 글자 힌트) 문제 생성
   */
  function generateClozeQuestions(deck, poolCards, options) {
    if (!deck || !Array.isArray(poolCards)) return [];
    const opts = options || {};
    const eligible = poolCards.filter(function (c) {
      return Boolean(getClozeMatchInfo(deck, c));
    });

    const shuffled = shuffleArray(eligible);
    const count = Number(opts.count);
    const limit = count > 0 ? Math.min(count, shuffled.length) : shuffled.length;

    return shuffled.slice(0, limit)
      .map(function (card) { return buildSingleClozeQuestion(deck, card, { subjective: false }); })
      .filter(Boolean);
  }

  /**
   * 테스트 모드: 뜻 고르기 + 빈칸 쓰기 혼합 랜덤 출제
   */
  function generateTestQuestions(deck, poolCards, options) {
    if (!deck || !Array.isArray(poolCards) || poolCards.length === 0) return [];
    const opts = options || {};
    const sideCount = deck.sideCount || 2;
    const fromSide = Math.max(0, Math.min(sideCount - 1, Number(opts.fromSide) || 0));
    let toSide = Number.isFinite(Number(opts.toSide)) ? Math.max(0, Math.min(sideCount - 1, Number(opts.toSide))) : Math.min(1, sideCount - 1);
    if (toSide === fromSide) toSide = fromSide === 0 ? 1 : 0;

    const shuffled = shuffleArray(poolCards.filter(function (c) {
      const sides = getCardSides(c, sideCount);
      return sides[fromSide].trim() !== '' && sides[toSide].trim() !== '';
    }));
    const count = Number(opts.count);
    const limit = count > 0 ? Math.min(count, shuffled.length) : shuffled.length;
    const selected = shuffled.slice(0, limit);

    const questions = [];
    let clozeCount = 0;
    let meaningCount = 0;

    for (let i = 0; i < selected.length; i++) {
      const card = selected[i];
      const canCloze = Boolean(getClozeMatchInfo(deck, card));
      if (canCloze && clozeCount <= meaningCount) {
        const q = buildSingleClozeQuestion(deck, card, { subjective: true });
        if (q) {
          questions.push(q);
          clozeCount++;
          continue;
        }
      }
      questions.push(buildSingleMeaningQuestion(deck, card, fromSide, toSide));
      meaningCount++;
    }

    return shuffleArray(questions);
  }

  /**
   * 짝 맞추기 게임 타일(항상 boardPairs × 2장, 기본 10쌍 = 20장 5×4 배열) 생성
   * - 선택 세트의 단어가 boardPairs보다 적으면 반복 추출하여 20칸을 항상 가득 채움
   * - options.queue 배열을 전달하면 해당 큐에서 순차 소진(비면 eligible 재셔플 보충)
   */
  function buildMatchTiles(deck, poolCards, options) {
    if (!deck || !Array.isArray(poolCards)) {
      return { pairs: 0, boardPairs: 0, eligibleCount: 0, fromSide: 0, toSide: 1, tiles: [] };
    }
    const opts = options || {};
    const sideCount = deck.sideCount || 2;
    const fromSide = Math.max(0, Math.min(sideCount - 1, Number(opts.fromSide) || 0));
    let toSide = Number.isFinite(Number(opts.toSide)) ? Math.max(0, Math.min(sideCount - 1, Number(opts.toSide))) : Math.min(1, sideCount - 1);
    if (toSide === fromSide) toSide = fromSide === 0 ? 1 : 0;

    const eligible = poolCards.filter(function (c) {
      const sides = getCardSides(c, sideCount);
      return sides[fromSide].trim() !== '' && sides[toSide].trim() !== '';
    });

    if (eligible.length < 2) {
      return {
        pairs: 0,
        boardPairs: 0,
        eligibleCount: eligible.length,
        fromSide: fromSide,
        toSide: toSide,
        tiles: []
      };
    }

    const boardPairs = Math.max(2, Math.floor(Number(opts.boardPairs || opts.pairCount) || 10));
    const useQueue = Array.isArray(opts.queue);
    const localQueue = useQueue ? opts.queue : [];
    const picked = [];

    for (let i = 0; i < boardPairs; i++) {
      if (localQueue.length === 0) {
        const refilled = shuffleArray(eligible);
        for (let j = 0; j < refilled.length; j++) {
          localQueue.push(refilled[j]);
        }
      }
      picked.push(localQueue.shift());
    }

    const tiles = [];
    for (let i = 0; i < picked.length; i++) {
      const card = picked[i];
      const sides = getCardSides(card, sideCount);
      tiles.push({
        tileId: card.id + '_a_' + i,
        cardId: card.id,
        sideRole: 'a',
        text: sides[fromSide]
      });
      tiles.push({
        tileId: card.id + '_b_' + i,
        cardId: card.id,
        sideRole: 'b',
        text: sides[toSide]
      });
    }

    return {
      pairs: boardPairs,
      boardPairs: boardPairs,
      eligibleCount: eligible.length,
      fromSide: fromSide,
      toSide: toSide,
      tiles: shuffleArray(tiles)
    };
  }

  /**
   * 짝 맞추기 연속 보충(Non-Pairing Continuous Refill) 상태 생성
   * - pendingA / pendingB 대기 버퍼로 보드의 A/B 균형과 무교착(최소 8쌍 매칭 가능) 불변식을 유지
   */
  function createMatchRefillState(queue, options) {
    const opts = options && typeof options === 'object' ? options : {};
    return {
      queue: Array.isArray(queue) ? queue : [],
      pendingA: [],
      pendingB: [],
      nextSide: 'a',
      targetPending: Math.max(1, Math.min(4, Math.floor(Number(opts.targetPending) || 2))),
      tileSeq: 0
    };
  }

  function makeRefillTile(card, sideRole, sideIndex, sideCount, seq) {
    const sides = getCardSides(card, sideCount);
    return {
      tileId: card.id + '_' + sideRole + '_r' + seq,
      cardId: card.id,
      sideRole: sideRole,
      text: sides[sideIndex]
    };
  }

  function ensureQueueHasMissing(queue, eligible) {
    const inQueueIds = new Set();
    for (let i = 0; i < queue.length; i++) {
      inQueueIds.add(queue[i].id);
    }
    const missing = eligible.filter(function (c) {
      return !inQueueIds.has(c.id);
    });
    if (missing.length > 0) {
      const shuffled = shuffleArray(missing);
      for (let i = 0; i < shuffled.length; i++) {
        queue.push(shuffled[i]);
      }
    } else if (queue.length === 0) {
      const shuffled = shuffleArray(eligible);
      for (let i = 0; i < shuffled.length; i++) {
        queue.push(shuffled[i]);
      }
    }
  }

  function popNextCardFromQueue(queue, eligible, mustNotBeId, avoidIds, justMatchedCardId) {
    function tryPick(predicate) {
      for (let i = 0; i < queue.length; i++) {
        if (predicate(queue[i])) {
          return queue.splice(i, 1)[0];
        }
      }
      if (eligible.some(predicate)) {
        ensureQueueHasMissing(queue, eligible);
        for (let i = 0; i < queue.length; i++) {
          if (predicate(queue[i])) {
            return queue.splice(i, 1)[0];
          }
        }
      }
      return null;
    }

    // Tier 1: 보드에 보이지 않고 방금 맞춘 카드도 아닌 신선한 카드
    let picked = tryPick(function (c) {
      return c.id !== mustNotBeId && c.id !== justMatchedCardId && (!avoidIds || !avoidIds.has(c.id));
    });
    if (picked) return picked;

    // Tier 2: 방금 맞춘 카드와 짝 금지 카드만 제외 (소규모 덱)
    picked = tryPick(function (c) {
      return c.id !== mustNotBeId && c.id !== justMatchedCardId;
    });
    if (picked) return picked;

    // Tier 3: 필수 안전장치 (2장 덱 포함 항상 성공)
    picked = tryPick(function (c) {
      return c.id !== mustNotBeId;
    });
    return picked;
  }

  function popPendingTile(pendingList, justMatchedCardId) {
    let idx = -1;
    for (let i = 0; i < pendingList.length; i++) {
      if (pendingList[i].cardId !== justMatchedCardId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) idx = 0;
    return pendingList.splice(idx, 1)[0];
  }

  /**
   * 맞춰진 2칸에 채워 넣을 새 타일 2장을 반환 (서로 절대 짝이 아님, 항상 A 1장 + B 1장)
   */
  function drawMatchRefillTiles(deck, poolCards, refillState, options) {
    if (!deck || !Array.isArray(poolCards) || !refillState) return null;
    const opts = options && typeof options === 'object' ? options : {};
    const sideCount = deck.sideCount || 2;
    const fromSide = Math.max(0, Math.min(sideCount - 1, Number(opts.fromSide) || 0));
    let toSide = Number.isFinite(Number(opts.toSide)) ? Math.max(0, Math.min(sideCount - 1, Number(opts.toSide))) : Math.min(1, sideCount - 1);
    if (toSide === fromSide) toSide = fromSide === 0 ? 1 : 0;

    const eligible = poolCards.filter(function (c) {
      const sides = getCardSides(c, sideCount);
      return sides[fromSide].trim() !== '' && sides[toSide].trim() !== '';
    });
    if (eligible.length < 2) return null;

    const justMatched = opts.justMatchedCardId || '';
    const avoidIds = new Set(opts.boardCardIds || []);

    // Ramp-up phase: 대기 버퍼(pendingA, pendingB)를 targetPending까지 채움
    if (refillState.pendingA.length < refillState.targetPending && refillState.pendingB.length < refillState.targetPending) {
      const card1 = popNextCardFromQueue(refillState.queue, eligible, '', avoidIds, justMatched);
      if (!card1) return null;
      avoidIds.add(card1.id);
      const card2 = popNextCardFromQueue(refillState.queue, eligible, card1.id, avoidIds, justMatched);
      if (!card2) return null;

      const tileA = makeRefillTile(card1, 'a', fromSide, sideCount, ++refillState.tileSeq);
      const pendB = makeRefillTile(card1, 'b', toSide, sideCount, ++refillState.tileSeq);
      const tileB = makeRefillTile(card2, 'b', toSide, sideCount, ++refillState.tileSeq);
      const pendA = makeRefillTile(card2, 'a', fromSide, sideCount, ++refillState.tileSeq);

      refillState.pendingB.push(pendB);
      refillState.pendingA.push(pendA);
      return Math.random() < 0.5 ? [tileA, tileB] : [tileB, tileA];
    }

    // Steady-state phase: A/B 교대 방출 + 새 반대쪽 반쪽 적재
    let side = refillState.nextSide === 'b' ? 'b' : 'a';
    refillState.nextSide = side === 'a' ? 'b' : 'a';

    if (side === 'a' && refillState.pendingA.length === 0) side = 'b';
    else if (side === 'b' && refillState.pendingB.length === 0) side = 'a';

    if (side === 'a') {
      const fromPending = popPendingTile(refillState.pendingA, justMatched);
      const newCard = popNextCardFromQueue(refillState.queue, eligible, fromPending.cardId, avoidIds, justMatched);
      if (!newCard) return null;
      const tileNewB = makeRefillTile(newCard, 'b', toSide, sideCount, ++refillState.tileSeq);
      const pendNewA = makeRefillTile(newCard, 'a', fromSide, sideCount, ++refillState.tileSeq);
      refillState.pendingA.push(pendNewA);
      return Math.random() < 0.5 ? [fromPending, tileNewB] : [tileNewB, fromPending];
    } else {
      const fromPending = popPendingTile(refillState.pendingB, justMatched);
      const newCard = popNextCardFromQueue(refillState.queue, eligible, fromPending.cardId, avoidIds, justMatched);
      if (!newCard) return null;
      const tileNewA = makeRefillTile(newCard, 'a', fromSide, sideCount, ++refillState.tileSeq);
      const pendNewB = makeRefillTile(newCard, 'b', toSide, sideCount, ++refillState.tileSeq);
      refillState.pendingB.push(pendNewB);
      return Math.random() < 0.5 ? [fromPending, tileNewA] : [tileNewA, fromPending];
    }
  }

  /**
   * 테스트 오답 시 자동으로 해당 카드를 북마크(card.bookmarked = true)에 저장합니다.
   */
  function applyTestWrongBookmark(deck, cardId) {
    if (!deck || !Array.isArray(deck.cards) || !cardId) {
      return { updated: false, alreadyBookmarked: false };
    }
    for (let i = 0; i < deck.cards.length; i++) {
      const card = deck.cards[i];
      if (card.id === cardId) {
        if (card.bookmarked) {
          return { updated: false, alreadyBookmarked: true };
        }
        card.bookmarked = true;
        deck.updatedAt = Date.now();
        return { updated: true, alreadyBookmarked: false };
      }
    }
    return { updated: false, alreadyBookmarked: false };
  }

  const api = {
    FORM_LABELS: FORM_LABELS,
    detectCardPOS: detectCardPOS,
    analyzeInflectionForm: analyzeInflectionForm,
    inflectWordToForm: inflectWordToForm,
    buildClozeBlankText: buildClozeBlankText,
    buildClozeHintText: buildClozeHintText,
    checkSubjectiveAnswer: checkSubjectiveAnswer,
    generateMeaningQuestions: generateMeaningQuestions,
    generateClozeQuestions: generateClozeQuestions,
    generateTestQuestions: generateTestQuestions,
    buildMatchTiles: buildMatchTiles,
    createMatchRefillState: createMatchRefillState,
    drawMatchRefillTiles: drawMatchRefillTiles,
    applyTestWrongBookmark: applyTestWrongBookmark
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.Quiz = api;
})(typeof window !== 'undefined' ? window : globalThis);
