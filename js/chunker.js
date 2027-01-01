/**
 * chunker.js — 영어 문장 청크 분할(주절 S/V 무조건 분리 + 문장성분 단위) · 빈칸 동기화 · AI 일괄 변환 모듈
 * - file:// 로컬 및 GitHub Pages 공용 클래식 스크립트 네임스페이스 지원
 * - Node.js CLI 단위 테스트(CommonJS) 지원
 */
(function (root) {
  'use strict';

  const MAX_CHUNKS = 30;

  function getCloze() {
    if (root.FlashcardApp && root.FlashcardApp.Cloze) return root.FlashcardApp.Cloze;
    if (typeof require === 'function') return require('./cloze.js');
    return null;
  }

  function toSet(list) {
    const s = new Set();
    for (let i = 0; i < list.length; i++) s.add(list[i]);
    return s;
  }

  const SUBJECT_PRONOUNS = toSet([
    'i', 'you', 'he', 'she', 'it', 'we', 'they',
    'everyone', 'everybody', 'someone', 'somebody',
    'anyone', 'anybody', 'nobody', 'nothing', 'everything', 'something',
    'who', 'which', 'that', 'this', 'these', 'those'
  ]);

  const PURE_SUBJECT_PRONOUNS = toSet([
    'i', 'you', 'he', 'she', 'it', 'we', 'they',
    'everyone', 'everybody', 'someone', 'somebody',
    'anyone', 'anybody', 'nobody', 'nothing', 'everything', 'something'
  ]);

  const OBJECT_PRONOUNS = toSet([
    'me', 'you', 'him', 'her', 'it', 'us', 'them',
    'myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'yourselves', 'themselves',
    'everyone', 'everybody', 'someone', 'somebody', 'anyone', 'anybody', 'nobody',
    'nothing', 'everything', 'something', 'this', 'that', 'these', 'those'
  ]);

  const DETERMINERS = toSet([
    'a', 'an', 'the', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
    'this', 'that', 'these', 'those', 'some', 'any', 'no', 'many', 'much',
    'few', 'several', 'all', 'both', 'each', 'every', 'either', 'neither',
    'another', 'other', 'such', 'enough', 'more', 'most', 'less', 'least'
  ]);

  const AUX_WORDS = toSet([
    'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'having',
    'do', 'does', 'did',
    'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must', 'ought'
  ]);

  const INTERROGATIVE_AUX = toSet([
    'do', 'does', 'did', 'am', 'is', 'are', 'was', 'were',
    'have', 'has', 'had', 'can', 'could', 'will', 'would', 'should', 'may', 'might', 'must'
  ]);

  const NEGATION_WORDS = toSet(['not', 'never', "n't"]);

  const PRE_VERBAL_ADVERBS = toSet([
    'always', 'never', 'often', 'usually', 'rarely', 'seldom', 'already',
    'still', 'just', 'almost', 'also', 'even', 'only', 'ever', 'soon',
    'really', 'carefully', 'quickly', 'slowly', 'suddenly', 'finally',
    'immediately', 'gradually', 'recently', 'quietly', 'loudly', 'easily',
    'actually', 'simply', 'probably', 'definitely', 'certainly', 'truly'
  ]);

  const INTENSIFIERS = toSet([
    'very', 'much', 'more', 'most', 'less', 'least', 'so', 'too', 'quite',
    'pretty', 'rather', 'fairly', 'extremely', 'really', 'far', 'even', 'highly', 'deeply'
  ]);

  const SUBORDINATORS = toSet([
    'when', 'while', 'although', 'though', 'even', 'because', 'since',
    'if', 'unless', 'before', 'after', 'until', 'as', 'once', 'whenever', 'whereas'
  ]);

  const CLAUSE_STARTERS = toSet([
    'that', 'because', 'although', 'though', 'while', 'when', 'whenever',
    'where', 'wherever', 'if', 'unless', 'since', 'until', 'before', 'after',
    'as', 'whether', 'who', 'whom', 'whose', 'which', 'what'
  ]);

  const COORD_CONJ = toSet(['and', 'but', 'or', 'so', 'yet', 'nor']);

  const LEADING_ADVERBS = toSet([
    'however', 'yesterday', 'today', 'tomorrow', 'recently', 'lately', 'suddenly',
    'finally', 'unfortunately', 'fortunately', 'meanwhile', 'moreover', 'therefore',
    'thus', 'usually', 'sometimes', 'often', 'actually', 'eventually', 'now', 'then',
    'otherwise', 'furthermore', 'nevertheless', 'instead', 'overall', 'basically', 'honestly'
  ]);

  const MULTI_WORD_PREPS = [
    ['in', 'spite', 'of'],
    ['in', 'front', 'of'],
    ['as', 'well', 'as'],
    ['in', 'order', 'to'],
    ['in', 'order', 'that'],
    ['because', 'of'],
    ['according', 'to'],
    ['instead', 'of'],
    ['due', 'to'],
    ['next', 'to'],
    ['out', 'of'],
    ['ahead', 'of'],
    ['apart', 'from'],
    ['along', 'with'],
    ['thanks', 'to'],
    ['so', 'that']
  ];

  const SINGLE_PREPS = toSet([
    'in', 'on', 'at', 'for', 'with', 'without', 'by', 'from', 'about',
    'into', 'onto', 'through', 'throughout', 'during', 'despite', 'against',
    'under', 'over', 'above', 'below', 'beneath', 'between', 'among',
    'across', 'around', 'along', 'toward', 'towards', 'within', 'beyond',
    'behind', 'beside', 'near', 'via', 'to'
  ]);

  const TIGHT_OF_HEADS = toSet([
    'lot', 'lots', 'one', 'two', 'three', 'most', 'all', 'some', 'many',
    'much', 'few', 'none', 'both', 'each', 'kind', 'kinds', 'sort', 'sorts',
    'type', 'types', 'cup', 'glass', 'piece', 'part', 'end', 'number', 'couple',
    'plenty', 'amount', 'pair', 'group', 'set', 'half', 'rest', 'top', 'bottom', 'side'
  ]);

  const PHRASAL_PARTICLES = toSet([
    'up', 'out', 'off', 'away', 'back', 'down', 'over', 'on', 'in', 'through', 'along', 'aside'
  ]);

  const PHRASAL_MULTI_PARTICLES = [
    ['forward', 'to'],
    ['up', 'with'],
    ['out', 'of'],
    ['care', 'of'],
    ['rid', 'of'],
    ['part', 'in'],
    ['place', 'of']
  ];

  const MULTI_WORD_TIME_ADVS = [
    ['every', 'day'],
    ['every', 'morning'],
    ['every', 'afternoon'],
    ['every', 'evening'],
    ['every', 'night'],
    ['every', 'week'],
    ['every', 'month'],
    ['every', 'year'],
    ['last', 'night'],
    ['last', 'week'],
    ['last', 'month'],
    ['last', 'year'],
    ['next', 'week'],
    ['next', 'month'],
    ['next', 'year'],
    ['this', 'morning'],
    ['this', 'afternoon'],
    ['this', 'evening'],
    ['this', 'week'],
    ['this', 'month'],
    ['this', 'year'],
    ['these', 'days'],
    ['all', 'day'],
    ['all', 'night'],
    ['right', 'now'],
    ['so', 'far'],
    ['at', 'once'],
    ['as', 'soon']
  ];

  const STANDALONE_ADVERBS = toSet([
    'yesterday', 'today', 'tomorrow', 'recently', 'lately', 'now', 'soon',
    'already', 'yet', 'here', 'there', 'abroad', 'everywhere', 'somewhere',
    'anywhere', 'nowhere', 'fast', 'hard', 'well', 'together', 'alone', 'again',
    'early', 'late', 'forever', 'anymore'
  ]);

  const DITRANSITIVE_VERBS = toSet([
    'give', 'gives', 'gave', 'given',
    'tell', 'tells', 'told',
    'show', 'shows', 'showed', 'shown',
    'send', 'sends', 'sent',
    'offer', 'offers', 'offered',
    'teach', 'teaches', 'taught',
    'ask', 'asks', 'asked',
    'bring', 'brings', 'brought',
    'lend', 'lends', 'lent',
    'buy', 'buys', 'bought',
    'hand', 'hands', 'handed',
    'pass', 'passes', 'passed',
    'promise', 'promises', 'promised',
    'grant', 'grants', 'granted',
    'award', 'awards', 'awarded',
    'write', 'writes', 'wrote', 'written',
    'make', 'makes', 'made'
  ]);

  const FIVE_FORM_VERBS = toSet([
    'make', 'makes', 'made',
    'keep', 'keeps', 'kept',
    'find', 'finds', 'found',
    'consider', 'considers', 'considered',
    'call', 'calls', 'called',
    'leave', 'leaves', 'left',
    'let', 'lets',
    'help', 'helps', 'helped',
    'allow', 'allows', 'allowed',
    'enable', 'enables', 'enabled',
    'encourage', 'encourages', 'encouraged',
    'force', 'forces', 'forced',
    'expect', 'expects', 'expected',
    'want', 'wants', 'wanted',
    'cause', 'causes', 'caused',
    'ask', 'asks', 'asked',
    'tell', 'tells', 'told',
    'drive', 'drives', 'drove'
  ]);

  const LINKING_VERBS = toSet([
    'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'become', 'becomes', 'became',
    'seem', 'seems', 'seemed',
    'appear', 'appears', 'appeared',
    'look', 'looks', 'looked',
    'feel', 'feels', 'felt',
    'sound', 'sounds', 'sounded',
    'smell', 'smells', 'smelled', 'smelt',
    'taste', 'tastes', 'tasted',
    'remain', 'remains', 'remained',
    'stay', 'stays', 'stayed',
    'grow', 'grows', 'grew',
    'get', 'gets', 'got',
    'turn', 'turns', 'turned'
  ]);

  const COMMON_VERBS = toSet([
    'accept', 'achieve', 'act', 'add', 'admit', 'affect', 'afford', 'agree', 'allow', 'announce',
    'answer', 'appear', 'apply', 'appreciate', 'argue', 'arrive', 'ask', 'assume', 'attend', 'avoid',
    'become', 'begin', 'began', 'begun', 'believe', 'belong', 'borrow', 'break', 'broke', 'broken',
    'bring', 'brought', 'build', 'built', 'burn', 'buy', 'bought', 'call', 'care', 'carry',
    'catch', 'caught', 'cause', 'change', 'check', 'choose', 'chose', 'chosen', 'clean', 'climb',
    'close', 'collect', 'come', 'came', 'compare', 'complete', 'consider', 'contain', 'continue', 'control',
    'cook', 'copy', 'cost', 'count', 'cover', 'create', 'cross', 'cry', 'cut', 'damage',
    'dance', 'deal', 'dealt', 'decide', 'deliver', 'depend', 'describe', 'design', 'destroy', 'develop',
    'die', 'discover', 'discuss', 'divide', 'draw', 'drew', 'drawn', 'dream', 'drink', 'drank',
    'drunk', 'drive', 'drove', 'driven', 'drop', 'earn', 'eat', 'ate', 'eaten', 'encourage',
    'end', 'enjoy', 'enter', 'escape', 'examine', 'exist', 'expect', 'explain', 'express', 'face',
    'fail', 'fall', 'fell', 'fallen', 'feed', 'fed', 'feel', 'felt', 'fight', 'fought',
    'fill', 'find', 'found', 'finish', 'fit', 'fix', 'fly', 'flew', 'flown', 'focus',
    'follow', 'force', 'forget', 'forgot', 'forgotten', 'forgive', 'forgave', 'forgiven', 'form', 'gain',
    'get', 'got', 'gotten', 'give', 'gave', 'given', 'go', 'goes', 'went', 'gone',
    'grow', 'grew', 'grown', 'guess', 'handle', 'hang', 'hung', 'happen', 'hate', 'hear',
    'heard', 'help', 'hide', 'hid', 'hidden', 'hit', 'hold', 'held', 'hope', 'hurt',
    'identify', 'ignore', 'imagine', 'improve', 'include', 'increase', 'influence', 'inform', 'insist', 'introduce',
    'invent', 'invite', 'involve', 'join', 'jump', 'keep', 'kept', 'kick', 'kill', 'know',
    'knew', 'known', 'laugh', 'lay', 'laid', 'lead', 'led', 'learn', 'leave', 'left',
    'lend', 'lent', 'let', 'lie', 'lift', 'like', 'listen', 'live', 'look', 'lose',
    'lost', 'love', 'maintain', 'make', 'made', 'manage', 'mark', 'matter', 'mean', 'meant',
    'measure', 'meet', 'met', 'mention', 'mind', 'miss', 'move', 'need', 'notice', 'obtain',
    'occur', 'offer', 'open', 'operate', 'order', 'own', 'pass', 'pay', 'paid', 'perform',
    'pick', 'place', 'plan', 'play', 'point', 'practice', 'prefer', 'prepare', 'present', 'prevent',
    'produce', 'promise', 'protect', 'prove', 'provide', 'pull', 'push', 'put', 'quit', 'raise',
    'reach', 'read', 'realize', 'receive', 'recognize', 'recommend', 'record', 'reduce', 'refer', 'reflect',
    'refuse', 'regret', 'relax', 'release', 'rely', 'remain', 'remember', 'remind', 'remove', 'repeat',
    'replace', 'reply', 'report', 'represent', 'require', 'respect', 'respond', 'rest', 'result', 'return',
    'reveal', 'ride', 'rode', 'ridden', 'ring', 'rang', 'rung', 'rise', 'rose', 'risen',
    'run', 'ran', 'runs', 'save', 'say', 'says', 'said', 'search', 'see', 'saw',
    'seen', 'seem', 'sell', 'sold', 'send', 'sent', 'serve', 'set', 'shake', 'shook',
    'shaken', 'share', 'shine', 'shoot', 'shot', 'shout', 'show', 'showed', 'shown', 'shut',
    'sign', 'sing', 'sang', 'sung', 'sink', 'sank', 'sunk', 'sit', 'sat', 'sleep',
    'slept', 'smile', 'solve', 'speak', 'spoke', 'spoken', 'spend', 'spent', 'spread', 'stand',
    'stood', 'start', 'state', 'stay', 'steal', 'stole', 'stolen', 'step', 'stick', 'stuck',
    'stop', 'store', 'strike', 'struck', 'study', 'succeed', 'suffer', 'suggest', 'support', 'suppose',
    'surprise', 'survive', 'sweep', 'swept', 'swim', 'swam', 'swum', 'take', 'took', 'taken',
    'talk', 'teach', 'taught', 'tear', 'tore', 'torn', 'tell', 'told', 'tend', 'test',
    'thank', 'think', 'thought', 'throw', 'threw', 'thrown', 'touch', 'train', 'travel', 'treat',
    'trust', 'try', 'turn', 'understand', 'understood', 'use', 'visit', 'wait', 'wake', 'woke',
    'woken', 'walk', 'want', 'warn', 'wash', 'watch', 'wear', 'wore', 'worn', 'win',
    'won', 'wish', 'wonder', 'work', 'worry', 'write', 'wrote', 'written'
  ]);

  const NON_VERB_ED = toSet([
    'bed', 'red', 'shed', 'sled', 'wed', 'feed', 'need', 'seed', 'speed', 'deed',
    'hundred', 'sacred', 'naked', 'wicked', 'tired', 'excited', 'interested', 'bored', 'crowded'
  ]);

  const NON_VERB_S = toSet([
    'this', 'his', 'its', 'thus', 'plus', 'yes', 'as', 'us', 'bus', 'gas', 'glass',
    'class', 'grass', 'pass', 'mass', 'news', 'series', 'species', 'always', 'sometimes',
    'perhaps', 'across', 'towards', 'besides', 'students', 'people', 'parents', 'friends',
    'teachers', 'children', 'books', 'smartphones', 'computers', 'devices', 'things', 'years',
    'days', 'hours', 'minutes', 'ways', 'words', 'cars', 'roads', 'streets', 'cities', 'countries',
    'schools', 'companies', 'workers', 'players', 'doctors', 'scientists', 'researchers', 'archaeologists',
    'engineers', 'artists', 'writers', 'visitors', 'customers', 'users', 'members', 'reasons', 'problems',
    'issues', 'results', 'effects', 'changes', 'ideas', 'stories', 'movies', 'games', 'animals', 'plants',
    'trees', 'flowers', 'birds', 'dogs', 'cats', 'shoes', 'clothes', 'hands', 'eyes', 'ears', 'legs',
    'arms', 'teeth', 'feet', 'means', 'focus', 'status', 'campus', 'virus', 'bonus', 'minus', 'process',
    'success', 'progress', 'access', 'business', 'address', 'happiness', 'kindness', 'darkness', 'fitness',
    'witness', 'fitness', 'loss', 'boss', 'toss', 'moss', 'various', 'famous', 'serious', 'curious',
    'obvious', 'nervous', 'anxious', 'dangerous', 'delicious', 'generous', 'previous', 'continuous',
    'ubiquitous', 'enormous', 'ambitious', 'cautious', 'conscious', 'precious', 'numerous', 'ridiculous'
  ]);

  const ADJECTIVE_SUFFIX = /(?:ous|ful|less|able|ible|ive|al|ic|ary|ory|ent|ant|ish|ern|y)$/i;
  const NOUN_SUFFIX = /(?:tion|sion|ment|ness|ity|ance|ence|ship|hood|ism|ist|er|or|ee|age|ure)$/i;
  const VERB_SUFFIX = /(?:ize|ise|ify|ate)$/i;

  function cleanWord(raw) {
    return String(raw || '').toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
  }

  function hasComma(raw) {
    return /[,;]$/.test(String(raw || ''));
  }

  function tokenizeWithOffsets(sentence) {
    const text = String(sentence || '').replace(/\s+/g, ' ').trim();
    if (!text) return { text: '', tokens: [] };
    const tokens = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      tokens.push({
        raw: m[0],
        clean: cleanWord(m[0]),
        start: m.index,
        end: m.index + m[0].length,
        hasComma: hasComma(m[0])
      });
    }
    return { text: text, tokens: tokens };
  }

  function getProtectedRanges(text, targetWord) {
    const Cloze = getCloze();
    if (!Cloze || !text || !targetWord || !String(targetWord).trim()) return [];
    const res = Cloze.buildClozeSegments(text, targetWord, { matchInflections: true });
    if (!res || !res.hasMatch || !Array.isArray(res.segments)) return [];
    const ranges = [];
    let cursor = 0;
    for (let i = 0; i < res.segments.length; i++) {
      const seg = res.segments[i];
      if (seg.type === 'cloze') {
        const len = seg.original.length;
        ranges.push({ start: cursor, end: cursor + len });
        cursor += len;
      } else {
        cursor += seg.text.length;
      }
    }
    return ranges;
  }

  function isSplitProtected(tokens, splitIndex, protectedRanges) {
    if (splitIndex <= 0 || splitIndex >= tokens.length) return false;
    const prevEnd = tokens[splitIndex - 1].end;
    const nextStart = tokens[splitIndex].start;
    for (let i = 0; i < protectedRanges.length; i++) {
      const r = protectedRanges[i];
      if (r.start < nextStart && r.end > prevEnd) {
        return true;
      }
    }
    return false;
  }

  function matchesPhraseAt(tokens, idx, phraseArr) {
    if (idx + phraseArr.length > tokens.length) return false;
    for (let i = 0; i < phraseArr.length; i++) {
      if (tokens[idx + i].clean !== phraseArr[i]) return false;
    }
    return true;
  }

  function isContractionVerb(clean) {
    return /^(?:i'm|you're|he's|she's|it's|we're|they're|i've|you've|we've|they've|i'll|you'll|he'll|she'll|it'll|we'll|they'll|i'd|you'd|he'd|she'd|it'd|we'd|they'd|don't|doesn't|didn't|won't|wouldn't|can't|couldn't|shouldn't|isn't|aren't|wasn't|weren't|haven't|hasn't|hadn't|mustn't)$/i.test(clean);
  }

  function isFiniteVerbCandidate(tok, prevTok, nextTok) {
    const w = tok.clean;
    if (!w) return false;
    if (AUX_WORDS.has(w)) return true;
    if (isContractionVerb(w) && /^(?:don't|doesn't|didn't|won't|wouldn't|can't|couldn't|shouldn't|isn't|aren't|wasn't|weren't|haven't|hasn't|hadn't|mustn't)$/i.test(w)) {
      return true;
    }
    if (DETERMINERS.has(w) || PURE_SUBJECT_PRONOUNS.has(w) || OBJECT_PRONOUNS.has(w)) return false;
    if (SINGLE_PREPS.has(w) || CLAUSE_STARTERS.has(w) || COORD_CONJ.has(w)) return false;
    if (COMMON_VERBS.has(w) || LINKING_VERBS.has(w)) {
      // Preceded by determiner or adjective in subject position is likely a noun (e.g., "The plan is ...")
      if (prevTok && DETERMINERS.has(prevTok.clean) && nextTok && (AUX_WORDS.has(nextTok.clean) || COMMON_VERBS.has(nextTok.clean))) {
        return false;
      }
      return true;
    }
    if (VERB_SUFFIX.test(w) && w.length >= 5) return true;
    if (/ed$/.test(w) && w.length >= 4 && !NON_VERB_ED.has(w)) {
      if (prevTok && DETERMINERS.has(prevTok.clean)) return false;
      return true;
    }
    if (/(?:s|es)$/.test(w) && w.length >= 4 && !NON_VERB_S.has(w) && !/ss$/.test(w) && !ADJECTIVE_SUFFIX.test(w)) {
      if (prevTok && DETERMINERS.has(prevTok.clean)) return false;
      const cand1 = w.replace(/s$/, '');
      const cand2 = w.replace(/es$/, '');
      const cand3 = w.endsWith('ies') ? (w.slice(0, -3) + 'y') : '';
      if (COMMON_VERBS.has(cand1) || LINKING_VERBS.has(cand1) ||
          (w.endsWith('es') && (COMMON_VERBS.has(cand2) || LINKING_VERBS.has(cand2))) ||
          (cand3 && (COMMON_VERBS.has(cand3) || LINKING_VERBS.has(cand3)))) {
        return true;
      }
    }
    return false;
  }

  function isLikelyAdverb(w) {
    if (!w) return false;
    if (PRE_VERBAL_ADVERBS.has(w) || STANDALONE_ADVERBS.has(w)) return true;
    return /ly$/.test(w) && w.length >= 4 && w !== 'only' && w !== 'early' && w !== 'daily' && w !== 'friendly' && w !== 'lovely' && w !== 'lonely';
  }

  function isLikelyAdjectiveOrIntensifier(w) {
    if (!w) return false;
    if (INTENSIFIERS.has(w)) return true;
    if (ADJECTIVE_SUFFIX.test(w)) return true;
    return /^(?:big|small|good|bad|new|old|long|short|high|low|hot|cold|warm|cool|hard|soft|easy|fast|slow|rich|poor|safe|kind|nice|fine|true|free|full|dark|tall|wide|deep|weak|glad|sure|calm|busy|loud|pure|rare|real|open|late|dear|fair|wild|dead|sick|cute|flat|neat|wise|bold|keen|slim|tight|proud|sharp|quiet|fresh|clean|clear|cheap|smart|young|light|heavy|empty|brief|broad|brave|blind|cruel|dense|eager|exact|giant|grand|grave|gross|harsh|inner|large|loyal|minor|major|moral|noble|outer|plain|prime|quick|rapid|rough|round|royal|rural|rural|shiny|silly|solar|solid|spare|spare|steep|still|sweet|swift|thick|tough|upper|urban|vivid|weird|wrong|easier|better|worse|bigger|smaller|faster|slower|higher|lower|harder|stronger|safer|cleaner|clearer|happier|heavier|lighter|older|newer|longer|shorter|closer|deeper|wider|richer|poorer|quieter|easier|simpler|larger|hotter|colder|warmer|cooler|brighter|darker|earlier|later|greater|best|worst|easiest|biggest|smallest|fastest|highest|lowest|strongest|greatest)$/i.test(w);
  }

  function isVerbLikeAfterTo(w) {
    if (!w) return false;
    if (COMMON_VERBS.has(w) || LINKING_VERBS.has(w) || AUX_WORDS.has(w)) return true;
    if (VERB_SUFFIX.test(w) && w.length >= 5) return true;
    if (DETERMINERS.has(w) || PURE_SUBJECT_PRONOUNS.has(w) || OBJECT_PRONOUNS.has(w) || NOUN_SUFFIX.test(w)) return false;
    return false;
  }

  function sliceChunk(tokens, start, end, role) {
    if (start >= end) return null;
    const en = tokens.slice(start, end).map(function (t) { return t.raw; }).join(' ').trim();
    if (!en) return null;
    return { en: en, ko: '', role: role || 'M' };
  }

  function findIntroBoundary(tokens) {
    if (tokens.length < 4) return -1;
    const first = tokens[0].clean;
    const looksIntro = SUBORDINATORS.has(first) || SINGLE_PREPS.has(first) || LEADING_ADVERBS.has(first) ||
      (/ly$/.test(first) && first.length >= 4);
    if (!looksIntro) return -1;

    const maxScan = Math.min(tokens.length - 2, Math.max(4, Math.floor(tokens.length * 0.65)));
    for (let i = 0; i < maxScan; i++) {
      if (tokens[i].hasComma) {
        return i + 1;
      }
    }
    return -1;
  }

  function expandVerbPhrase(tokens, vStart, protectedRanges) {
    let i = vStart;
    if (i >= tokens.length) return i;

    // Optional pre-verbal adverb(s)
    while (i < tokens.length && (PRE_VERBAL_ADVERBS.has(tokens[i].clean) || (/ly$/.test(tokens[i].clean) && tokens[i].clean.length >= 4))) {
      i++;
    }
    if (i >= tokens.length) return i;

    // Primary aux/modal/verb chain
    let sawAux = false;
    let sawLexical = false;
    while (i < tokens.length) {
      const w = tokens[i].clean;
      if (AUX_WORDS.has(w) || isContractionVerb(w)) {
        sawAux = true;
        i++;
        continue;
      }
      if (NEGATION_WORDS.has(w)) {
        i++;
        continue;
      }
      if (!sawLexical && i > vStart && (PRE_VERBAL_ADVERBS.has(w) || (/ly$/.test(w) && w.length >= 4))) {
        i++;
        continue;
      }
      if (!sawLexical) {
        if (sawAux && (DETERMINERS.has(w) || PURE_SUBJECT_PRONOUNS.has(w) || OBJECT_PRONOUNS.has(w) || SINGLE_PREPS.has(w) || CLAUSE_STARTERS.has(w))) {
          break;
        }
        // Consume the main lexical verb (skip check only if we haven't consumed anything at all)
        i++;
        sawLexical = true;
        // Stop on comma
        if (tokens[i - 1].hasComma) break;
        // Check multi-word phrasal verb particle
        let matchedMulti = false;
        for (let p = 0; p < PHRASAL_MULTI_PARTICLES.length; p++) {
          const phrase = PHRASAL_MULTI_PARTICLES[p];
          if (matchesPhraseAt(tokens, i, phrase)) {
            i += phrase.length;
            matchedMulti = true;
            break;
          }
        }
        if (matchedMulti) break;
        // Check single phrasal particle (only if next token is NOT a bare NP object preceded by prep, OR protected)
        if (i < tokens.length) {
          const nextW = tokens[i].clean;
          if (PHRASAL_PARTICLES.has(nextW)) {
            const after = tokens[i + 1];
            const prevClean = tokens[i - 1].clean;
            const likelyParticle = isSplitProtected(tokens, i, protectedRanges) ||
              !after ||
              DETERMINERS.has(after.clean) ||
              OBJECT_PRONOUNS.has(after.clean) ||
              SINGLE_PREPS.has(after.clean) ||
              CLAUSE_STARTERS.has(after.clean) ||
              tokens[i].hasComma ||
              /^(?:give|gave|given|take|took|taken|put|turn|turned|pick|picked|look|looked|find|found|set|call|called|break|broke|broken|carry|carried|check|checked|show|showed|shown|work|worked|go|goes|went|gone|come|came|run|ran|keep|kept|bring|brought|figure|figured|point|pointed|wake|woke|woken|grow|grew|grown|hang|hung|make|made|pass|passed|pull|pulled|push|pushed|cut|get|got|gotten|hold|held|lay|laid|leave|left|throw|threw|thrown|use|used|write|wrote|written|fill|filled|clean|cleaned|drop|dropped|fall|fell|fallen|slow|slowed|speed|sped|calm|calmed|cheer|cheered|catch|caught|blow|blew|blown|hand|handed)$/i.test(prevClean);
            if (likelyParticle && !(nextW === 'in' && after && DETERMINERS.has(after.clean) && !/^(?:hand|fill|turn|check|give|drop|let|bring|take|put|fit|join|plug|step|walk|come|go|move|live|stay|work|believe|succeed|participate|invest|result)$/i.test(prevClean)) &&
                !(nextW === 'on' && after && DETERMINERS.has(after.clean) && !/^(?:turn|put|take|try|count|depend|rely|focus|insist|keep|go|carry|move|pass|call|hold|switch|get|live|work|based|agree|comment|decide)$/i.test(prevClean))) {
              i++;
            }
          }
        }
        // Keep expanding if a protected target-word range crosses right after
        while (i < tokens.length && isSplitProtected(tokens, i, protectedRanges)) {
          i++;
        }
        break;
      }
      break;
    }

    return Math.max(vStart + 1, i);
  }

  function splitRemainderByConstituents(tokens, start, end, protectedRanges) {
    if (start >= end) return [];
    const chunks = [];
    let chunkStart = start;

    function flush(at, role) {
      if (at <= chunkStart) return;
      const c = sliceChunk(tokens, chunkStart, at, role || 'M');
      if (c) chunks.push(c);
      chunkStart = at;
    }

    for (let i = start; i < end; i++) {
      if (i <= chunkStart) continue;
      if (isSplitProtected(tokens, i, protectedRanges)) continue;

      const prev = tokens[i - 1];
      const tok = tokens[i];
      const w = tok.clean;
      const next = i + 1 < end ? tokens[i + 1] : null;

      // 1) After comma: always split
      if (prev.hasComma) {
        flush(i, CLAUSE_STARTERS.has(w) || COORD_CONJ.has(w) ? 'CLAUSE' : 'M');
        continue;
      }

      // 2) Subordinator / relative clause starter
      if (CLAUSE_STARTERS.has(w)) {
        // Avoid splitting "so that" in the middle
        if (w === 'that' && prev.clean === 'so') continue;
        // Avoid splitting determiner "that" before a noun right after a preposition or verb if it starts a short NP
        if (w === 'that' && next && !PURE_SUBJECT_PRONOUNS.has(next.clean) && !DETERMINERS.has(next.clean) && !isFiniteVerbCandidate(next, tok, tokens[i + 2])) {
          // If preceded by linking verb or prep or verb + short word, keep "that ..." as a chunk only for reporting verbs
          const prevW = prev.clean;
          if (/^(?:in|on|at|for|with|by|from|to|about|of|despite|during|like|as)$/i.test(prevW)) continue;
        }
        flush(i, 'O');
        continue;
      }

      // 2b) Contact relative clause (e.g. "the way we understand time.")
      if (PURE_SUBJECT_PRONOUNS.has(w) && next && (isFiniteVerbCandidate(next, tok, tokens[i + 2]) || isLikelyAdverb(next.clean))) {
        flush(i, 'CLAUSE');
        continue;
      }

      // 3) Multi-word prepositions
      let hitMultiPrep = false;
      for (let p = 0; p < MULTI_WORD_PREPS.length; p++) {
        if (matchesPhraseAt(tokens, i, MULTI_WORD_PREPS[p])) {
          flush(i, 'M');
          hitMultiPrep = true;
          break;
        }
      }
      if (hitMultiPrep) continue;

      // 4) Single preposition or infinitive 'to'
      if (SINGLE_PREPS.has(w)) {
        // Avoid breaking tight "of"-like or "in front of" etc.
        if (w === 'of' && TIGHT_OF_HEADS.has(prev.clean)) continue;
        // Avoid splitting "to" when preceded by "want/need/try/have/used/going/able/supposed/ought/in order/forward"
        if (w === 'to' && next && isVerbLikeAfterTo(next.clean)) {
          flush(i, 'M');
          continue;
        }
        // Avoid breaking single-token adjective/adv modifiers right before prep? No, PP is its own constituent.
        flush(i, 'M');
        continue;
      }

      // 5) Multi-word time adverbials
      let hitTimeAdv = false;
      for (let t = 0; t < MULTI_WORD_TIME_ADVS.length; t++) {
        if (matchesPhraseAt(tokens, i, MULTI_WORD_TIME_ADVS[t])) {
          flush(i, 'M');
          hitTimeAdv = true;
          break;
        }
      }
      if (hitTimeAdv) continue;

      // 6) Standalone adverbs (do NOT split intensifier/adverb modifying an adjective/adverb right after it!)
      if (isLikelyAdverb(w) && !INTENSIFIERS.has(w)) {
        if (next && isLikelyAdjectiveOrIntensifier(next.clean)) {
          continue;
        }
        if (prev && (DETERMINERS.has(prev.clean) || INTENSIFIERS.has(prev.clean))) {
          continue;
        }
        flush(i, 'M');
        continue;
      }
    }

    flush(end, 'M');
    return chunks;
  }

  function findObjectNPBoundary(tokens, start, end, protectedRanges) {
    if (start >= end) return start;
    const first = tokens[start].clean;
    if (OBJECT_PRONOUNS.has(first) || PURE_SUBJECT_PRONOUNS.has(first)) {
      return start + 1;
    }
    let i = start;
    if (DETERMINERS.has(tokens[i].clean)) i++;
    while (i < end) {
      if (isSplitProtected(tokens, i, protectedRanges)) {
        i++;
        continue;
      }
      const w = tokens[i].clean;
      if (SINGLE_PREPS.has(w) || CLAUSE_STARTERS.has(w) || COORD_CONJ.has(w) || INTENSIFIERS.has(w)) {
        break;
      }
      if (tokens[i].hasComma) {
        i++;
        break;
      }
      // If we hit a bare adjective complement after at least 1 noun/gerund (5-form: "makes learning much easier" or "keeps the room clean")
      if (i > start && (isLikelyAdjectiveOrIntensifier(w) || /^(?:clean|clear|safe|warm|cool|open|busy|quiet|happy|angry|ready|alive|free|empty|full|dark|dry|wet|simple|strong|weak|fresh|calm)$/i.test(w))) {
        // Check that it's NOT a pre-nominal adjective followed by a noun
        const nextTok = i + 1 < end ? tokens[i + 1] : null;
        if (!nextTok || SINGLE_PREPS.has(nextTok.clean) || CLAUSE_STARTERS.has(nextTok.clean) || nextTok.clean === 'and') {
          break;
        }
      }
      i++;
      // After a determiner + optional adj + noun, stop before a second determiner (4-form: "gave the boy a book")
      if (i < end && DETERMINERS.has(tokens[i].clean)) {
        break;
      }
    }
    return Math.max(start + 1, i);
  }

  /**
   * 영어 문장을 청크 배열([{ en, ko: '', role }])로 분할합니다.
   * - 원칙 1: 주절의 주어(S)와 동사(V)는 대명사/길이에 무관하게 무조건 각각 독립 청크로 분리
   * - 원칙 2: 나머지는 문장성분(O, IO/DO, SC/OC, 전치사구, 부정사구, 부사구, 절) 단위로 분리
   */
  function splitEnglishSentence(sentence, targetWord) {
    const tokenized = tokenizeWithOffsets(sentence);
    const tokens = tokenized.tokens;
    if (tokens.length === 0) return [];
    if (tokens.length === 1) {
      return [{ en: tokens[0].raw, ko: '', role: 'S' }];
    }

    const protectedRanges = getProtectedRanges(tokenized.text, targetWord);
    const chunks = [];
    let mainStart = 0;

    // 1) 문두 종속절 / 부사구 분리
    const introEnd = findIntroBoundary(tokens);
    if (introEnd > 0 && introEnd < tokens.length - 1) {
      const lead = sliceChunk(tokens, 0, introEnd, SUBORDINATORS.has(tokens[0].clean) ? 'CLAUSE' : 'M');
      if (lead) chunks.push(lead);
      mainStart = introEnd;
    }

    const remLen = tokens.length - mainStart;
    if (remLen <= 0) return chunks;

    const firstMain = tokens[mainStart].clean;
    const secondMain = mainStart + 1 < tokens.length ? tokens[mainStart + 1].clean : '';

    // 2) There be 구문
    if (firstMain === 'there' && mainStart + 1 < tokens.length && (AUX_WORDS.has(secondMain) || /^(?:seem|seems|seemed|remain|remains|remained|exist|exists|existed)$/i.test(secondMain))) {
      chunks.push(sliceChunk(tokens, mainStart, mainStart + 1, 'S'));
      const vEnd = expandVerbPhrase(tokens, mainStart + 1, protectedRanges);
      chunks.push(sliceChunk(tokens, mainStart + 1, vEnd, 'V'));
      return chunks.concat(splitRemainderByConstituents(tokens, vEnd, tokens.length, protectedRanges)).slice(0, MAX_CHUNKS);
    }

    // 3) 의문문 (조동사 + 주어 + 본동사)
    if (INTERROGATIVE_AUX.has(firstMain) && tokenized.text.endsWith('?') && mainStart + 1 < tokens.length) {
      chunks.push(sliceChunk(tokens, mainStart, mainStart + 1, 'V'));
      let sEnd = mainStart + 2;
      if (!PURE_SUBJECT_PRONOUNS.has(secondMain) && DETERMINERS.has(secondMain)) {
        while (sEnd < tokens.length && !isFiniteVerbCandidate(tokens[sEnd], tokens[sEnd - 1], tokens[sEnd + 1]) && !SINGLE_PREPS.has(tokens[sEnd].clean)) {
          sEnd++;
        }
      }
      chunks.push(sliceChunk(tokens, mainStart + 1, Math.min(sEnd, tokens.length), 'S'));
      let restStart = Math.min(sEnd, tokens.length);
      if (restStart < tokens.length && !DETERMINERS.has(tokens[restStart].clean) && !SINGLE_PREPS.has(tokens[restStart].clean) && !OBJECT_PRONOUNS.has(tokens[restStart].clean)) {
        const v2End = expandVerbPhrase(tokens, restStart, protectedRanges);
        chunks.push(sliceChunk(tokens, restStart, v2End, 'V'));
        restStart = v2End;
      }
      return chunks.concat(splitRemainderByConstituents(tokens, restStart, tokens.length, protectedRanges)).slice(0, MAX_CHUNKS);
    }

    // 4) 명령문 (Please + V, 또는 주어 없는 동사 원형 시작)
    if (firstMain === 'please' && mainStart + 1 < tokens.length) {
      const vEnd = expandVerbPhrase(tokens, mainStart + 1, protectedRanges);
      chunks.push(sliceChunk(tokens, mainStart, vEnd, 'V'));
      return chunks.concat(splitRemainderByConstituents(tokens, vEnd, tokens.length, protectedRanges)).slice(0, MAX_CHUNKS);
    }

    // 5) 일반 평서문 — 주절의 주어(S)와 동사(V) 무조건 분리 (Hard Rule)
    let vStart = -1;
    let subjectPrepStart = -1;

    if (PURE_SUBJECT_PRONOUNS.has(firstMain) || (SUBJECT_PRONOUNS.has(firstMain) && !DETERMINERS.has(secondMain) && mainStart + 1 < tokens.length && (isFiniteVerbCandidate(tokens[mainStart + 1], tokens[mainStart], tokens[mainStart + 2]) || isLikelyAdverb(secondMain)))) {
      // Short pronoun subject: ALWAYS split immediately after pronoun
      vStart = mainStart + 1;
    } else {
      // Noun phrase subject: find the first finite verb / modal / aux
      for (let i = mainStart + 1; i < tokens.length; i++) {
        const tok = tokens[i];
        if (subjectPrepStart === -1 && SINGLE_PREPS.has(tok.clean)) {
          subjectPrepStart = i;
        }
        if (isSplitProtected(tokens, i, protectedRanges) && i === mainStart + 1) {
          continue;
        }
        if (isFiniteVerbCandidate(tok, tokens[i - 1], tokens[i + 1])) {
          // If preceded by pre-verbal adverb right after subject, include adverb in V
          let adjusted = i;
          while (adjusted > mainStart + 1 && isLikelyAdverb(tokens[adjusted - 1].clean) && !DETERMINERS.has(tokens[adjusted - 2] ? tokens[adjusted - 2].clean : '')) {
            adjusted--;
          }
          vStart = adjusted;
          break;
        }
      }
    }

    // Fallback for imperative or undetected finite verb
    if (vStart === -1) {
      if (COMMON_VERBS.has(firstMain) && mainStart + 1 < tokens.length && (DETERMINERS.has(secondMain) || OBJECT_PRONOUNS.has(secondMain))) {
        const vEnd = expandVerbPhrase(tokens, mainStart, protectedRanges);
        chunks.push(sliceChunk(tokens, mainStart, vEnd, 'V'));
        return chunks.concat(splitRemainderByConstituents(tokens, vEnd, tokens.length, protectedRanges)).slice(0, MAX_CHUNKS);
      }
      // Guarantee at least S / V split even for unfamiliar verbs
      vStart = Math.min(mainStart + 1, tokens.length - 1);
    }

    // If a prepositional phrase modifies the subject (e.g., "Many people in this city use...")
    if (subjectPrepStart > mainStart && subjectPrepStart < vStart) {
      chunks.push(sliceChunk(tokens, mainStart, subjectPrepStart, 'S'));
      chunks.push(sliceChunk(tokens, subjectPrepStart, vStart, 'M'));
    } else {
      chunks.push(sliceChunk(tokens, mainStart, vStart, 'S'));
    }

    const vEnd = expandVerbPhrase(tokens, vStart, protectedRanges);
    const verbChunk = sliceChunk(tokens, vStart, vEnd, 'V');
    if (verbChunk) chunks.push(verbChunk);

    // Identify main lexical verb word for 4-form / 5-form constituent checks
    let mainVerbWord = tokens[vStart].clean;
    for (let k = vEnd - 1; k >= vStart; k--) {
      if (!PHRASAL_PARTICLES.has(tokens[k].clean) && !NEGATION_WORDS.has(tokens[k].clean)) {
        mainVerbWord = tokens[k].clean;
        break;
      }
    }

    let restStart = vEnd;

    // 6) 4형식 이중목적어 (IO / DO)
    let handledPattern = false;
    if (DITRANSITIVE_VERBS.has(mainVerbWord) && restStart < tokens.length - 1) {
      const ioEnd = findObjectNPBoundary(tokens, restStart, tokens.length, protectedRanges);
      const afterIo = ioEnd < tokens.length ? tokens[ioEnd] : null;
      const afterIoNext = ioEnd + 1 < tokens.length ? tokens[ioEnd + 1] : null;
      const looksLikeFiveFormOC = afterIo && (
        (INTENSIFIERS.has(afterIo.clean) && afterIoNext && isLikelyAdjectiveOrIntensifier(afterIoNext.clean)) ||
        (FIVE_FORM_VERBS.has(mainVerbWord) && (isLikelyAdjectiveOrIntensifier(afterIo.clean) || (afterIo.clean === 'to' && afterIoNext && isVerbLikeAfterTo(afterIoNext.clean))))
      );
      if (afterIo && !looksLikeFiveFormOC && (DETERMINERS.has(afterIo.clean) || (!SINGLE_PREPS.has(afterIo.clean) && !CLAUSE_STARTERS.has(afterIo.clean) && !isLikelyAdverb(afterIo.clean) && !isLikelyAdjectiveOrIntensifier(afterIo.clean)))) {
        const ioChunk = sliceChunk(tokens, restStart, ioEnd, 'IO');
        if (ioChunk) chunks.push(ioChunk);
        restStart = ioEnd;
        const doEnd = findObjectNPBoundary(tokens, restStart, tokens.length, protectedRanges);
        if (doEnd > restStart && !SINGLE_PREPS.has(tokens[restStart].clean) && !CLAUSE_STARTERS.has(tokens[restStart].clean)) {
          const doChunk = sliceChunk(tokens, restStart, doEnd, 'DO');
          if (doChunk) chunks.push(doChunk);
          restStart = doEnd;
        }
        handledPattern = true;
      }
    }
    if (!handledPattern && FIVE_FORM_VERBS.has(mainVerbWord) && restStart < tokens.length - 1) {
      // 7) 5형식 (O / OC)
      const oEnd = findObjectNPBoundary(tokens, restStart, tokens.length, protectedRanges);
      if (oEnd < tokens.length && !SINGLE_PREPS.has(tokens[restStart].clean) && !CLAUSE_STARTERS.has(tokens[restStart].clean)) {
        const nextTok = tokens[oEnd];
        const nextNext = oEnd + 1 < tokens.length ? tokens[oEnd + 1] : null;
        const isOC = isLikelyAdjectiveOrIntensifier(nextTok.clean) ||
          (nextTok.clean === 'to' && nextNext && isVerbLikeAfterTo(nextNext.clean));
        if (isOC) {
          handledPattern = true;
          const oChunk = sliceChunk(tokens, restStart, oEnd, 'O');
          if (oChunk) chunks.push(oChunk);
          restStart = oEnd;
          // Emit OC cleanly up to next constituent boundary
          let ocEnd = oEnd + 1;
          while (ocEnd < tokens.length) {
            if (isSplitProtected(tokens, ocEnd, protectedRanges)) {
              ocEnd++;
              continue;
            }
            const t = tokens[ocEnd];
            if (tokens[ocEnd - 1].hasComma || SINGLE_PREPS.has(t.clean) || CLAUSE_STARTERS.has(t.clean)) {
              break;
            }
            ocEnd++;
          }
          const ocChunk = sliceChunk(tokens, restStart, ocEnd, 'OC');
          if (ocChunk) chunks.push(ocChunk);
          restStart = ocEnd;
        }
      }
    }
    if (!handledPattern && LINKING_VERBS.has(mainVerbWord) && restStart < tokens.length) {
      // 8) 2형식 주격보어 (SC)
      if (!SINGLE_PREPS.has(tokens[restStart].clean) && !CLAUSE_STARTERS.has(tokens[restStart].clean)) {
        let scEnd = restStart + 1;
        while (scEnd < tokens.length) {
          if (isSplitProtected(tokens, scEnd, protectedRanges)) {
            scEnd++;
            continue;
          }
          const t = tokens[scEnd];
          if (tokens[scEnd - 1].hasComma || SINGLE_PREPS.has(t.clean) || CLAUSE_STARTERS.has(t.clean)) {
            break;
          }
          if (isLikelyAdverb(t.clean) && !INTENSIFIERS.has(t.clean) && !(scEnd + 1 < tokens.length && isLikelyAdjectiveOrIntensifier(tokens[scEnd + 1].clean))) {
            break;
          }
          scEnd++;
        }
        const scChunk = sliceChunk(tokens, restStart, scEnd, 'C');
        if (scChunk) chunks.push(scChunk);
        restStart = scEnd;
        handledPattern = true;
      }
    }
    if (!handledPattern && restStart < tokens.length && !SINGLE_PREPS.has(tokens[restStart].clean) && !CLAUSE_STARTERS.has(tokens[restStart].clean) && !isLikelyAdverb(tokens[restStart].clean)) {
      // 9) 일반 목적어(O)를 먼저 한 덩어리로 분리
      let oEnd = restStart + 1;
      while (oEnd < tokens.length) {
        if (isSplitProtected(tokens, oEnd, protectedRanges)) {
          oEnd++;
          continue;
        }
        const t = tokens[oEnd];
        const prev = tokens[oEnd - 1];
        if (prev.hasComma || CLAUSE_STARTERS.has(t.clean)) break;
        if (SINGLE_PREPS.has(t.clean)) {
          if (t.clean === 'of' && TIGHT_OF_HEADS.has(prev.clean)) {
            oEnd++;
            continue;
          }
          break;
        }
        let hitTime = false;
        for (let m = 0; m < MULTI_WORD_TIME_ADVS.length; m++) {
          if (matchesPhraseAt(tokens, oEnd, MULTI_WORD_TIME_ADVS[m])) {
            hitTime = true;
            break;
          }
        }
        if (hitTime) break;
        if (isLikelyAdverb(t.clean) && !INTENSIFIERS.has(t.clean) && !(oEnd + 1 < tokens.length && isLikelyAdjectiveOrIntensifier(tokens[oEnd + 1].clean))) {
          break;
        }
        if (oEnd > restStart && PURE_SUBJECT_PRONOUNS.has(t.clean) && oEnd + 1 < tokens.length && (isFiniteVerbCandidate(tokens[oEnd + 1], t, tokens[oEnd + 2]) || isLikelyAdverb(tokens[oEnd + 1].clean))) {
          break;
        }
        oEnd++;
      }
      const oChunk = sliceChunk(tokens, restStart, oEnd, 'O');
      if (oChunk) chunks.push(oChunk);
      restStart = oEnd;
    }

    const tail = splitRemainderByConstituents(tokens, restStart, tokens.length, protectedRanges);
    return chunks.concat(tail).filter(Boolean).slice(0, MAX_CHUNKS);
  }

  /**
   * 슬래시(/)로 구분된 영어/한국어 청크 문자열을 1:1 매핑합니다.
   */
  function parseSlashChunkPair(enRaw, koRaw, targetWord) {
    const enStr = String(enRaw || '').trim();
    const koStr = String(koRaw || '').trim();
    const splitParts = function (s) {
      return s.split(/\s*\/\s*/).map(function (p) { return p.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    };

    const hasEnSlash = enStr.indexOf('/') !== -1;
    const hasKoSlash = koStr.indexOf('/') !== -1;
    const koParts = hasKoSlash ? splitParts(koStr) : (koStr ? [koStr] : []);
    const cleanKo = koParts.join(' ').replace(/\s+/g, ' ').trim();

    if (koParts.length < 2) {
      const cleanEnOnly = hasEnSlash ? splitParts(enStr).join(' ') : enStr;
      return { chunks: null, cleanEn: cleanEnOnly, cleanKo: cleanKo, mismatch: false };
    }

    let enChunks = null;
    let cleanEn = enStr;
    if (hasEnSlash) {
      const enParts = splitParts(enStr);
      cleanEn = enParts.join(' ').replace(/\s+/g, ' ').trim();
      if (enParts.length === koParts.length) {
        enChunks = enParts.map(function (part, idx) {
          return {
            en: part,
            ko: koParts[idx],
            role: idx === 0 ? 'S' : (idx === 1 ? 'V' : 'M')
          };
        });
      } else {
        return { chunks: null, cleanEn: cleanEn, cleanKo: cleanKo, mismatch: true };
      }
    } else {
      const auto = splitEnglishSentence(enStr, targetWord);
      cleanEn = enStr.replace(/\s+/g, ' ').trim();
      if (auto.length === koParts.length) {
        enChunks = auto.map(function (c, idx) {
          return {
            en: c.en,
            ko: koParts[idx],
            role: c.role || 'M'
          };
        });
      } else {
        return { chunks: null, cleanEn: cleanEn, cleanKo: cleanKo, mismatch: true };
      }
    }

    return {
      chunks: enChunks,
      cleanEn: cleanEn,
      cleanKo: cleanKo,
      mismatch: false
    };
  }

  const PAST_PARTICIPLES = toSet([
    'been', 'done', 'seen', 'made', 'given', 'taken', 'found', 'known', 'shown', 'written',
    'spoken', 'broken', 'chosen', 'driven', 'eaten', 'fallen', 'forgotten', 'hidden', 'kept',
    'left', 'lost', 'paid', 'put', 'read', 'sent', 'sold', 'spent', 'taught', 'told',
    'understood', 'worn', 'won', 'built', 'brought', 'bought', 'caught', 'drawn', 'drunk',
    'felt', 'fought', 'grown', 'heard', 'held', 'hurt', 'laid', 'led', 'lent', 'met',
    'set', 'shut', 'sold', 'sung', 'sat', 'slept', 'stood', 'struck', 'sworn', 'torn',
    'thought', 'thrown', 'woken', 'born', 'borne', 'cut', 'hit', 'let', 'run', 'become'
  ]);

  const IRREGULAR_PAST_VERBS = toSet([
    'ran', 'went', 'came', 'saw', 'gave', 'took', 'made', 'found', 'said', 'told',
    'became', 'built', 'wrote', 'spoke', 'kept', 'left', 'felt', 'brought', 'began',
    'held', 'stood', 'heard', 'meant', 'met', 'paid', 'sat', 'led', 'grew', 'lost',
    'fell', 'sent', 'understood', 'drew', 'broke', 'spent', 'rose', 'drove', 'bought',
    'wore', 'chose', 'sought', 'threw', 'caught', 'dealt', 'won', 'forgot', 'sold',
    'fought', 'taught', 'ate', 'sang', 'drank', 'swam', 'flew', 'slept', 'woke', 'rode',
    'hid', 'bit', 'blew', 'froze', 'shook', 'stole', 'struck', 'tore', 'sank', 'rang',
    'hung', 'laid', 'bent', 'lent', 'fed', 'shone', 'bound', 'forbade', 'forgave',
    'overcame', 'undertook', 'withdrew', 'knew', 'got', 'thought', 'showed', 'was', 'were',
    'had', 'did', 'could', 'would'
  ]);

  const BE_FORMS = toSet(['am', 'is', 'are', 'was', 'were', 'be', 'been', 'being']);
  const PRESENT_PERF_AUX = toSet(['have', 'has']);

  function isPastParticipleWord(w) {
    if (!w) return false;
    if (PAST_PARTICIPLES.has(w)) return true;
    return /ed$/.test(w) && w.length >= 4 && !NON_VERB_ED.has(w);
  }

  /**
   * 영어 동사 청크의 시제(past/present/future)와 태(passive)를 판별합니다.
   */
  function classifyVerbChunkTenseVoice(enChunk) {
    const words = String(enChunk || '')
      .toLowerCase()
      .replace(/[^a-z0-9'\s-]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    if (words.length === 0) return { tense: 'present', passive: false };

    let passive = false;
    let isFuture = false;
    let isPast = false;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (w === 'will' || w === 'shall' || /'ll$/.test(w) || (w === 'going' && words[i + 1] === 'to')) {
        isFuture = true;
      }
      if (w === 'was' || w === 'were' || w === 'had' || w === 'did' ||
          w === "didn't" || w === "wasn't" || w === "weren't" || w === "hadn't" || w === "couldn't" || w === "wouldn't") {
        isPast = true;
      }
      if (BE_FORMS.has(w)) {
        for (let j = i + 1; j < words.length; j++) {
          const nw = words[j];
          if (NEGATION_WORDS.has(nw) || isLikelyAdverb(nw)) continue;
          if (isPastParticipleWord(nw)) {
            passive = true;
          }
          break;
        }
      }
      if (PRESENT_PERF_AUX.has(w)) {
        for (let j = i + 1; j < words.length; j++) {
          const nw = words[j];
          if (NEGATION_WORDS.has(nw) || isLikelyAdverb(nw)) continue;
          if (nw === 'been' || isPastParticipleWord(nw)) {
            isPast = true;
          }
          break;
        }
      }
    }

    if (!isPast && !isFuture) {
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (IRREGULAR_PAST_VERBS.has(w)) {
          isPast = true;
          break;
        }
        if (/ed$/.test(w) && w.length >= 4 && !NON_VERB_ED.has(w) && !passive) {
          isPast = true;
          break;
        }
      }
    }

    const tense = isFuture ? 'future' : (isPast ? 'past' : 'present');
    return { tense: tense, passive: passive };
  }

  function hasYangVowel(hangulChar) {
    const code = hangulChar ? hangulChar.charCodeAt(0) : 0;
    if (code < 0xAC00 || code > 0xD7A3) return false;
    const jung = Math.floor(((code - 0xAC00) % 588) / 28);
    // 0: ㅏ, 8: ㅗ
    return jung === 0 || jung === 8;
  }

  /**
   * 한국어 동사 청크 해석이 명사형/분사형('변경됨', '발견', '사용함', '열림' 등)이면
   * 영어 동사의 시제·태에 맞는 한국어 서술어 어미('~했다', '~한다', '~되었다', '~된다' 등)로 정규화합니다.
   */
  function ensureKoreanVerbPredicate(koText, enChunk) {
    const raw = String(koText || '').replace(/\s+/g, ' ').trim();
    if (!raw || raw === '…' || raw === '—') return raw;
    if (!/[\uAC00-\uD7A3]/.test(raw)) return raw;

    const punctMatch = raw.match(/([.!?]+)$/);
    const punct = punctMatch ? punctMatch[1] : '';
    const stem = (punct ? raw.slice(0, -punct.length) : raw).trim();
    if (!stem) return raw;

    // 이미 한국어 서술어 어미로 끝나는 경우 그대로 유지 (단, '필요/중요/소요' 등 한자어 '-요' 명사는 제외)
    const isSinoKoreanYoNoun = /(?:필요|중요|주요|소요|강요|동요|개요|수요)$/.test(stem);
    if (!isSinoKoreanYoNoun && /(?:다|니다|세요|시오|[아어해예워여돼봐와가줘져려나군네지꿔써커서쳐켜펴래대게]요|(?:하|해|되|가|오|보|주|아|어)라)$/.test(stem)) {
      return stem + punct;
    }

    const tv = classifyVerbChunkTenseVoice(enChunk);
    const isPast = tv.tense === 'past';
    const isFuture = tv.tense === 'future';
    const isPassive = tv.passive;

    const haEnd = isFuture ? '할 것이다' : (isPast ? '했다' : '한다');
    const doeEnd = isFuture ? '될 것이다' : (isPast ? '되었다' : '된다');

    const rules = [
      { re: /필요$/, rep: isFuture ? '필요할 것이다' : (isPast ? '필요했다' : '필요하다') },
      { re: /중요$/, rep: isFuture ? '중요할 것이다' : (isPast ? '중요했다' : '중요하다') },
      { re: /소요$/, rep: isFuture ? '소요될 것이다' : (isPast ? '소요되었다' : '소요된다') },
      { re: /바뀜$/, rep: isFuture ? '바뀔 것이다' : (isPast ? '바뀌었다' : '바뀐다') },
      { re: /열림$/, rep: isFuture ? '열릴 것이다' : (isPast ? '열렸다' : '열린다') },
      { re: /닫힘$/, rep: isFuture ? '닫힐 것이다' : (isPast ? '닫혔다' : '닫힌다') },
      { re: /있음$/, rep: isFuture ? '있을 것이다' : (isPast ? '있었다' : '있다') },
      { re: /없음$/, rep: isFuture ? '없을 것이다' : (isPast ? '없었다' : '없다') },
      { re: /짐$/, rep: isFuture ? '질 것이다' : (isPast ? '졌다' : '진다') },
      { re: /진$/, rep: isFuture ? '질 것이다' : (isPast ? '졌다' : '진다') },
      { re: /됨$/, rep: isPassive ? doeEnd : haEnd },
      { re: /된$/, rep: isPassive ? doeEnd : haEnd },
      { re: /되는$/, rep: isPassive ? doeEnd : haEnd },
      { re: /함$/, rep: haEnd },
      { re: /한$/, rep: haEnd },
      { re: /하는$/, rep: haEnd }
    ];

    for (let i = 0; i < rules.length; i++) {
      if (rules[i].re.test(stem)) {
        return stem.replace(rules[i].re, rules[i].rep) + punct;
      }
    }

    // "~음" 명사형 어미 (받음 -> 받았다/받는다, 찾음 -> 찾았다/찾는다)
    if (stem.length >= 2 && stem.endsWith('음')) {
      const base = stem.slice(0, -1);
      const last = base.charAt(base.length - 1);
      if (last === '들') {
        return base.slice(0, -1) + (isPast ? '들었다' : '든다') + punct;
      }
      const pastEnd = hasYangVowel(last) ? '았다' : '었다';
      const presEnd = isFuture ? '을 것이다' : '는다';
      return base + (isPast ? pastEnd : presEnd) + punct;
    }

    // 마지막 글자에 ㅁ 받침 (바꿈 -> 바꾸었다/바꾼다, 감 -> 갔다/간다, 봄 -> 보았다/본다)
    const lastCh = stem.charAt(stem.length - 1);
    const code = lastCh.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 === 16) {
      const base = stem.slice(0, -1);
      const openCode = code - 16;
      const openChar = String.fromCharCode(openCode);
      const special = {
        '하': haEnd,
        '되': doeEnd,
        '꾸': isFuture ? '꿀 것이다' : (isPast ? '꾸었다' : '꾼다'),
        '가': isFuture ? '갈 것이다' : (isPast ? '갔다' : '간다'),
        '오': isFuture ? '올 것이다' : (isPast ? '왔다' : '온다'),
        '보': isFuture ? '볼 것이다' : (isPast ? '보았다' : '본다'),
        '주': isFuture ? '줄 것이다' : (isPast ? '주었다' : '준다'),
        '쓰': isFuture ? '쓸 것이다' : (isPast ? '썼다' : '쓴다'),
        '나': isFuture ? '날 것이다' : (isPast ? '났다' : '난다')
      };
      if (special[openChar]) {
        return base + special[openChar] + punct;
      }
      const nChar = String.fromCharCode(openCode + 4);
      const rChar = String.fromCharCode(openCode + 8);
      if (isFuture) return base + rChar + ' 것이다' + punct;
      if (isPast) return base + openChar + (hasYangVowel(openChar) ? '았다' : '었다') + punct;
      return base + nChar + '다' + punct;
    }

    // 일반 명사형 폴백 ("변경" -> "변경했다", "이해" -> "이해한다", "복원" -> "복원되었다")
    return stem + (isPassive ? doeEnd : haEnd) + punct;
  }

  function normalizeChunkVerbKo(ko, en, role) {
    if (String(role || '').toUpperCase() !== 'V') return ko;
    return ensureKoreanVerbPredicate(ko, en);
  }


  /**
   * 영어 빈칸(Cloze) 매칭 구간을 청크 오프셋과 교차 판정해 영어/한국어 동기화 데이터를 생성합니다.
   */
  function alignClozeToChunks(chunks, sourceWord, options) {
    if (!Array.isArray(chunks) || chunks.length === 0) {
      return { chunks: [], hasMatch: false, matchCount: 0 };
    }

    const Cloze = getCloze();
    const opts = options && typeof options === 'object' ? options : {};
    const matchInflections = opts.matchInflections !== false;

    const normalized = [];
    let fullSentence = '';
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (!c || typeof c !== 'object') continue;
      const en = String(c.en || '').replace(/\s+/g, ' ').trim();
      const rawKo = String(c.ko || '').replace(/\s+/g, ' ').trim();
      const role = typeof c.role === 'string' && c.role.trim() ? c.role.trim() : 'M';
      const ko = normalizeChunkVerbKo(rawKo, en, role);
      if (!en && !ko) continue;
      if (fullSentence.length > 0 && en) fullSentence += ' ';
      const start = fullSentence.length;
      fullSentence += en;
      const end = fullSentence.length;
      normalized.push({
        en: en,
        ko: ko,
        role: role,
        start: start,
        end: end,
        hasCloze: false,
        enSegments: en ? [{ type: 'text', text: en }] : []
      });
    }

    if (!Cloze || !sourceWord || !String(sourceWord).trim() || !fullSentence) {
      return {
        chunks: normalized.map(function (item) {
          return {
            en: item.en,
            ko: item.ko,
            role: item.role,
            hasCloze: false,
            enSegments: item.enSegments
          };
        }),
        hasMatch: false,
        matchCount: 0
      };
    }

    const clozeRes = Cloze.buildClozeSegments(fullSentence, String(sourceWord), {
      matchInflections: matchInflections
    });

    if (!clozeRes || !clozeRes.hasMatch || !Array.isArray(clozeRes.segments)) {
      return {
        chunks: normalized.map(function (item) {
          return {
            en: item.en,
            ko: item.ko,
            role: item.role,
            hasCloze: false,
            enSegments: item.enSegments
          };
        }),
        hasMatch: false,
        matchCount: 0
      };
    }

    // Build flat segment intervals in fullSentence coordinates
    const flatSegs = [];
    let cursor = 0;
    for (let i = 0; i < clozeRes.segments.length; i++) {
      const seg = clozeRes.segments[i];
      const val = seg.type === 'cloze' ? seg.original : seg.text;
      const len = val ? val.length : 0;
      if (len === 0) continue;
      flatSegs.push({
        type: seg.type,
        start: cursor,
        end: cursor + len,
        value: val
      });
      cursor += len;
    }

    const aligned = normalized.map(function (item) {
      const segs = [];
      let hasCloze = false;
      if (item.end > item.start) {
        for (let i = 0; i < flatSegs.length; i++) {
          const fs = flatSegs[i];
          const ovStart = Math.max(fs.start, item.start);
          const ovEnd = Math.min(fs.end, item.end);
          if (ovStart >= ovEnd) continue;
          const slice = fullSentence.slice(ovStart, ovEnd);
          if (fs.type === 'cloze') {
            hasCloze = true;
            segs.push({ type: 'cloze', original: slice });
          } else {
            segs.push({ type: 'text', text: slice });
          }
        }
      }
      return {
        en: item.en,
        ko: item.ko,
        role: item.role,
        hasCloze: hasCloze,
        enSegments: segs.length > 0 ? segs : (item.en ? [{ type: 'text', text: item.en }] : [])
      };
    });

    return {
      chunks: aligned,
      hasMatch: clozeRes.hasMatch,
      matchCount: clozeRes.matchCount
    };
  }

  /**
   * 기존 덱 예문을 ChatGPT/Gemini 등에서 직독직해 청크로 일괄 변환하기 위한 표준 프롬프트 생성
   */
  function buildAiBatchPrompt(cards, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const list = Array.isArray(cards) ? cards : [];
    const exampleIdx = Number.isFinite(Number(opts.exampleSide)) ? Number(opts.exampleSide) : 2;
    const glossIdx = Number.isFinite(Number(opts.glossSide)) ? Number(opts.glossSide) : 3;

    const lines = [
      '아래 영어 예문들을 청크 단위 직독직해(영어 어순 그대로 끊어 읽기)로 변환해 주세요.',
      '',
      '[필수 규칙]',
      '1. 주절의 주어(S)와 주절의 동사(V)는 대명사/길이에 무관하게 무조건 각각 독립 청크로 분리하세요.',
      '   예: "He / ran / quickly / toward the station." -> "그가 / 달렸다 / 빠르게 / 역을 향해."',
      '2. 문두 종속절·부사구가 있으면 먼저 끊고, 이어지는 주절의 S와 V도 반드시 분리하세요.',
      '   예: "When it rained, / she / opened / her umbrella." -> "비가 왔을 때, / 그녀는 / 펼쳤다 / 그녀의 우산을."',
      '3. 조동사·부정어·완료/진행/수동 조동사·구동사 결합은 하나의 동사 청크(V)로 묶으세요.',
      '4. 나머지는 문장성분(O, IO/DO, SC/OC, 전치사구, 부정사구, 분사구, 부사구, 종속절·관계절) 단위로 끊으세요.',
      '5. 문장의 동사(V) 청크 해석에는 반드시 한국어 서술어 어미(~한다/~했다/~되었다/~이다 등)를 사용하세요. (\'변경됨\', \'발견됨\', \'사용\' 같은 명사형·분사형 금지)',
      '6. 영어 청크 개수와 한국어 직독직해 청크 개수는 반드시 1:1로 정확히 일치해야 합니다.',
      '7. 설명 없이 아래 JSON 배열 형식으로만 출력하세요. (i는 입력 번호 그대로 유지)',
      '[{"i":1,"chunks":[{"en":"Smartphones","ko":"스마트폰은","role":"S"},{"en":"have become","ko":"되었다","role":"V"}]}]',
      '',
      '[입력 목록]'
    ];

    list.forEach(function (card, idx) {
      const sides = card && Array.isArray(card.sides) ? card.sides : [card.front || '', card.back || ''];
      const word = String(sides[0] || '').trim();
      const ex = String(sides[exampleIdx] || '').replace(/\s+/g, ' ').trim();
      const ko = String(sides[glossIdx] || '').replace(/\s+/g, ' ').trim();
      lines.push((idx + 1) + '. 단어: ' + word + ' | 예문: ' + ex + (ko ? ' | 참고해석: ' + ko : ''));
    });

    return lines.join('\n');
  }

  /**
   * AI 응답(JSON 배열 또는 번호/EN/KO TSV)을 파싱·검증하여 카드별 청크 배열로 변환합니다.
   */
  function parseAiBatchResponse(rawText, cards) {
    const list = Array.isArray(cards) ? cards : [];
    const text = String(rawText || '').trim();
    if (!text) return { matched: [], warnings: ['붙여넣은 내용이 비어 있습니다.'], totalInput: 0 };

    const warnings = [];
    const matched = [];

    function normalizeChunkList(arr) {
      if (!Array.isArray(arr)) return null;
      const out = [];
      for (let i = 0; i < arr.length && out.length < MAX_CHUNKS; i++) {
        const item = arr[i];
        if (!item || typeof item !== 'object') continue;
        const en = String(item.en || '').replace(/\s+/g, ' ').trim();
        const ko = String(item.ko || '').replace(/\s+/g, ' ').trim();
        const role = typeof item.role === 'string' && item.role.trim() ? item.role.trim().slice(0, 10) : 'M';
        if (!en || !ko) return null;
        out.push({ en: en, ko: ko, role: role });
      }
      return out.length > 0 ? out : null;
    }

    // 1) Try JSON (raw or fenced ```json ... ```)
    let jsonCandidate = text;
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) {
      jsonCandidate = fenceMatch[1].trim();
    } else {
      const startArr = text.indexOf('[');
      const endArr = text.lastIndexOf(']');
      if (startArr !== -1 && endArr > startArr) {
        jsonCandidate = text.slice(startArr, endArr + 1);
      }
    }

    let parsedJson = null;
    try {
      const tmp = JSON.parse(jsonCandidate);
      if (Array.isArray(tmp)) parsedJson = tmp;
    } catch (err) {
      parsedJson = null;
    }

    if (parsedJson) {
      const seenIdx = new Set();
      for (let k = 0; k < parsedJson.length; k++) {
        const row = parsedJson[k];
        if (!row || typeof row !== 'object') {
          warnings.push((k + 1) + '번째 항목 형식이 올바르지 않습니다.');
          continue;
        }
        const oneBased = Number.isFinite(Number(row.i)) ? Math.floor(Number(row.i)) : (k + 1);
        const cardIdx = oneBased - 1;
        if (cardIdx < 0 || cardIdx >= list.length) {
          warnings.push('번호 ' + oneBased + ': 대상 카드 범위를 벗어났습니다.');
          continue;
        }
        if (seenIdx.has(cardIdx)) {
          warnings.push('번호 ' + oneBased + ': 중복 항목이 무시되었습니다.');
          continue;
        }
        if (Array.isArray(row.en) && Array.isArray(row.ko)) {
          if (row.en.length !== row.ko.length || row.en.length === 0) {
            warnings.push('번호 ' + oneBased + ': 영어(' + row.en.length + ')와 해석(' + row.ko.length + ') 청크 수가 일치하지 않습니다.');
            continue;
          }
          const combined = row.en.map(function (e, i) {
            return { en: e, ko: row.ko[i], role: i === 0 ? 'S' : (i === 1 ? 'V' : 'M') };
          });
          const chunks = normalizeChunkList(combined);
          if (!chunks) {
            warnings.push('번호 ' + oneBased + ': 빈 청크가 포함되어 제외되었습니다.');
            continue;
          }
          seenIdx.add(cardIdx);
          matched.push({ cardId: list[cardIdx].id, index: oneBased, chunks: chunks });
          continue;
        }
        const chunks = normalizeChunkList(row.chunks);
        if (!chunks) {
          warnings.push('번호 ' + oneBased + ': chunks 배열이 비어 있거나 en/ko 쌍이 불완전합니다.');
          continue;
        }
        seenIdx.add(cardIdx);
        matched.push({ cardId: list[cardIdx].id, index: oneBased, chunks: chunks });
      }
      return { matched: matched, warnings: warnings, totalInput: parsedJson.length };
    }

    // 2) Fallback: TSV lines ("번호\t영어 / 청크\t한국어 / 청크")
    const rawLines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    const seenIdx = new Set();
    for (let k = 0; k < rawLines.length; k++) {
      const cols = rawLines[k].split('\t');
      if (cols.length < 3) {
        warnings.push((k + 1) + '행: 탭 구분(번호 / 영어 / 해석)이 부족합니다.');
        continue;
      }
      const oneBased = Math.floor(Number(cols[0].replace(/[^0-9]/g, '')));
      const cardIdx = oneBased - 1;
      if (!Number.isFinite(cardIdx) || cardIdx < 0 || cardIdx >= list.length) {
        warnings.push((k + 1) + '행: 유효하지 않은 번호("' + cols[0] + '")입니다.');
        continue;
      }
      if (seenIdx.has(cardIdx)) {
        warnings.push('번호 ' + oneBased + ': 중복 항목이 무시되었습니다.');
        continue;
      }
      const sides = list[cardIdx].sides || [list[cardIdx].front || ''];
      const pair = parseSlashChunkPair(cols[1], cols[2], sides[0] || '');
      if (!pair.chunks) {
        warnings.push('번호 ' + oneBased + ': 영어와 한국어 청크 수가 일치하지 않습니다.');
        continue;
      }
      seenIdx.add(cardIdx);
      matched.push({ cardId: list[cardIdx].id, index: oneBased, chunks: pair.chunks });
    }

    return { matched: matched, warnings: warnings, totalInput: rawLines.length };
  }

  const SUBJECT_PRONOUN_KO = {
    i: '나는',
    you: '너는',
    he: '그는',
    she: '그녀는',
    it: '그것은',
    we: '우리는',
    they: '그들은',
    everyone: '모두는',
    everybody: '모두는',
    someone: '누군가는',
    somebody: '누군가는',
    anyone: '누구든',
    anybody: '누구든',
    nobody: '아무도',
    nothing: '아무것도',
    everything: '모든 것은',
    something: '무언가는',
    there: '거기에'
  };

  function chunksMatchSentence(chunks, sentence) {
    if (!Array.isArray(chunks) || chunks.length === 0) return false;
    const joined = chunks
      .map(function (c) { return c && c.en ? String(c.en).replace(/\s+/g, ' ').trim() : ''; })
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const target = String(sentence || '').replace(/\s+/g, ' ').trim().toLowerCase();
    return Boolean(joined) && joined === target;
  }

  function extractFirstKoreanMeaning(rawMeaning) {
    if (typeof rawMeaning !== 'string') return '';
    const cleaned = rawMeaning
      .replace(/[\(\[][^\)\]]*[\)\]]/g, ' ')
      .split(/[,;/\n]+/)[0];
    return cleaned ? cleaned.replace(/\s+/g, ' ').trim() : '';
  }

  function fetchWithTimeout(fetchImpl, url, timeoutMs) {
    const ms = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Number(timeoutMs) : 6000;
    if (typeof AbortController === 'function') {
      const ctrl = new AbortController();
      const timer = setTimeout(function () { ctrl.abort(); }, ms);
      return fetchImpl(url, { signal: ctrl.signal }).finally(function () {
        clearTimeout(timer);
      });
    }
    return fetchImpl(url);
  }

  function fetchSingleTranslation(query, fetchImpl, timeoutMs) {
    const googleUrl = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ko&dt=t&q=' + encodeURIComponent(query);
    return fetchWithTimeout(fetchImpl, googleUrl, timeoutMs)
      .then(function (res) {
        if (!res || !res.ok) throw new Error('google_http_error');
        return res.json();
      })
      .then(function (data) {
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const joined = data[0].map(function (seg) {
            return Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : '';
          }).join('').replace(/\s+/g, ' ').trim();
          if (joined) return joined;
        }
        throw new Error('google_empty');
      })
      .catch(function () {
        const mmUrl = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(query) + '&langpair=en|ko';
        return fetchWithTimeout(fetchImpl, mmUrl, timeoutMs)
          .then(function (res) {
            if (!res || !res.ok) throw new Error('mm_http_error');
            return res.json();
          })
          .then(function (data) {
            const txt = data && data.responseData && typeof data.responseData.translatedText === 'string'
              ? data.responseData.translatedText.replace(/\s+/g, ' ').trim()
              : '';
            if (txt && txt.toLowerCase() !== query.toLowerCase()) {
              return txt;
            }
            return '';
          })
          .catch(function () {
            return '';
          });
      });
  }

  function translateSingleChunkText(text, fetchImpl, timeoutMs, role) {
    const q = String(text || '').replace(/\s+/g, ' ').trim();
    if (!q) return Promise.resolve('');
    const isVerb = String(role || '').toUpperCase() === 'V';
    const hasLeadingPronoun = /^(?:i|you|he|she|it|we|they)\b/i.test(q);
    if (isVerb && !hasLeadingPronoun) {
      const firstWord = cleanWord(q.split(/\s+/)[0]);
      let dummy = 'They ';
      if (firstWord === 'am') {
        dummy = 'I ';
      } else if (
        firstWord === 'is' ||
        firstWord === 'was' ||
        firstWord === 'has' ||
        firstWord === 'does' ||
        (/s$/.test(firstWord) && firstWord.length >= 3 && !/^(?:us|is|was|has|does)$/.test(firstWord))
      ) {
        dummy = 'He ';
      }
      const framed = dummy + q.replace(/[.!?]+$/, '') + '.';
      return fetchSingleTranslation(framed, fetchImpl, timeoutMs).then(function (ko) {
        if (ko) {
          const stripped = ko
            .replace(/^(?:나는|내가|그는|그가|그녀는|그녀가|그들은|그들이|그것은|그것이)\s+/, '')
            .replace(/[.]+$/, '')
            .trim();
          if (stripped) return ensureKoreanVerbPredicate(stripped, q);
        }
        return fetchSingleTranslation(q, fetchImpl, timeoutMs).then(function (bare) {
          return bare ? ensureKoreanVerbPredicate(bare, q) : '';
        });
      });
    }
    return fetchSingleTranslation(q, fetchImpl, timeoutMs).then(function (ko) {
      return (isVerb && ko) ? ensureKoreanVerbPredicate(ko, q) : ko;
    });
  }

  /**
   * 영어 청크 배열의 각 청크를 독립적으로 한국어 직독직해로 자동 번역합니다.
   * - 주절 S 대명사·표제어 단일 청크는 즉시 내장 매핑/의미 사용
   * - 나머지 청크는 영어 어순 보존을 위해 병렬로 개별 번역
   */
  function translateChunksAuto(chunks, options) {
    if (!Array.isArray(chunks) || chunks.length === 0) {
      return Promise.resolve({ ok: false, chunks: [], translatedCount: 0 });
    }
    const opts = options && typeof options === 'object' ? options : {};
    const fetchImpl = typeof opts.fetchImpl === 'function'
      ? opts.fetchImpl
      : (typeof fetch === 'function' ? fetch : null);
    const timeoutMs = opts.timeoutMs || 6000;
    const headwordClean = cleanWord(String(opts.sourceWord || '').replace(/[\(\[][^\)\]]*[\)\]]/g, ' ').split(/[\/,;]+/)[0]);
    const firstMeaning = extractFirstKoreanMeaning(opts.sourceMeaning || '');

    const tasks = chunks.map(function (chunk) {
      const en = String((chunk && chunk.en) || '').replace(/\s+/g, ' ').trim();
      const role = typeof (chunk && chunk.role) === 'string' && chunk.role.trim() ? chunk.role.trim() : 'M';
      const existingKo = String((chunk && chunk.ko) || '').replace(/\s+/g, ' ').trim();
      if (existingKo && existingKo !== '…' && existingKo !== '—') {
        return Promise.resolve({ en: en, ko: existingKo, role: role, translated: true });
      }
      if (!en) {
        return Promise.resolve({ en: en, ko: '', role: role, translated: false });
      }
      const lower = en.toLowerCase().replace(/[.,!?;:"'()]+$/g, '').trim();
      if ((role === 'S' || role === 'O' || role === 'CLAUSE') && !/\s/.test(lower) && SUBJECT_PRONOUN_KO[lower] && role === 'S') {
        return Promise.resolve({ en: en, ko: SUBJECT_PRONOUN_KO[lower], role: role, translated: true });
      }
      if (headwordClean && !/\s/.test(lower) && lower === headwordClean && firstMeaning) {
        return Promise.resolve({ en: en, ko: firstMeaning, role: role, translated: true });
      }
      if (!fetchImpl) {
        return Promise.resolve({ en: en, ko: '', role: role, translated: false });
      }
      return translateSingleChunkText(en, fetchImpl, timeoutMs, role).then(function (ko) {
        const finalKo = ko ? normalizeChunkVerbKo(ko, en, role) : '';
        return { en: en, ko: finalKo, role: role, translated: Boolean(finalKo) };
      });
    });

    return Promise.all(tasks).then(function (results) {
      let translatedCount = 0;
      const out = results.map(function (r) {
        if (r.translated && r.ko) translatedCount++;
        return { en: r.en, ko: r.ko || '', role: r.role };
      });
      return {
        ok: translatedCount > 0,
        chunks: out,
        translatedCount: translatedCount
      };
    });
  }

  const api = {
    MAX_CHUNKS: MAX_CHUNKS,
    splitEnglishSentence: splitEnglishSentence,
    chunksMatchSentence: chunksMatchSentence,
    classifyVerbChunkTenseVoice: classifyVerbChunkTenseVoice,
    ensureKoreanVerbPredicate: ensureKoreanVerbPredicate,
    translateChunksAuto: translateChunksAuto,
    parseSlashChunkPair: parseSlashChunkPair,
    alignClozeToChunks: alignClozeToChunks,
    buildAiBatchPrompt: buildAiBatchPrompt,
    parseAiBatchResponse: parseAiBatchResponse
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.Chunker = api;
})(typeof window !== 'undefined' ? window : globalThis);
