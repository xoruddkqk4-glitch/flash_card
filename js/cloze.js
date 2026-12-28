/**
 * cloze.js — 영어 규칙/불규칙 굴절형·구동사·한국어 보조 빈칸(Cloze) 마스킹 엔진
 * - file:// 로컬 및 GitHub Pages 공용 클래식 스크립트 네임스페이스 지원
 * - Lookbehind 미사용으로 구형 Safari 등 모든 브라우저 호환 보장
 * - HTML 문자열 대신 구조화된 세그먼트 배열 반환으로 XSS 원천 차단
 */
(function (root) {
  'use strict';

  const IRREGULAR_GROUPS = [
    // 불규칙 동사 (~160+ 주요 어휘군)
    ['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being'],
    ['have', 'has', 'had', 'having'],
    ['do', 'does', 'did', 'done', 'doing'],
    ['go', 'goes', 'went', 'gone', 'going'],
    ['run', 'runs', 'ran', 'running'],
    ['take', 'takes', 'took', 'taken', 'taking'],
    ['give', 'gives', 'gave', 'given', 'giving'],
    ['make', 'makes', 'made', 'making'],
    ['come', 'comes', 'came', 'coming'],
    ['see', 'sees', 'saw', 'seen', 'seeing'],
    ['know', 'knows', 'knew', 'known', 'knowing'],
    ['get', 'gets', 'got', 'gotten', 'getting'],
    ['find', 'finds', 'found', 'finding'],
    ['think', 'thinks', 'thought', 'thinking'],
    ['tell', 'tells', 'told', 'telling'],
    ['become', 'becomes', 'became', 'becoming'],
    ['show', 'shows', 'showed', 'shown', 'showing'],
    ['leave', 'leaves', 'left', 'leaving'],
    ['feel', 'feels', 'felt', 'feeling'],
    ['put', 'puts', 'putting'],
    ['bring', 'brings', 'brought', 'bringing'],
    ['begin', 'begins', 'began', 'begun', 'beginning'],
    ['keep', 'keeps', 'kept', 'keeping'],
    ['hold', 'holds', 'held', 'holding'],
    ['write', 'writes', 'wrote', 'written', 'writing'],
    ['stand', 'stands', 'stood', 'standing'],
    ['hear', 'hears', 'heard', 'hearing'],
    ['let', 'lets', 'letting'],
    ['mean', 'means', 'meant', 'meaning'],
    ['set', 'sets', 'setting'],
    ['meet', 'meets', 'met', 'meeting'],
    ['pay', 'pays', 'paid', 'paying'],
    ['sit', 'sits', 'sat', 'sitting'],
    ['speak', 'speaks', 'spoke', 'spoken', 'speaking'],
    ['lie', 'lies', 'lay', 'lain', 'lying', 'lied'],
    ['lead', 'leads', 'led', 'leading'],
    ['read', 'reads', 'reading'],
    ['grow', 'grows', 'grew', 'grown', 'growing'],
    ['lose', 'loses', 'lost', 'losing'],
    ['fall', 'falls', 'fell', 'fallen', 'falling'],
    ['send', 'sends', 'sent', 'sending'],
    ['build', 'builds', 'built', 'building'],
    ['understand', 'understands', 'understood', 'understanding'],
    ['draw', 'draws', 'drew', 'drawn', 'drawing'],
    ['break', 'breaks', 'broke', 'broken', 'breaking'],
    ['spend', 'spends', 'spent', 'spending'],
    ['cut', 'cuts', 'cutting'],
    ['rise', 'rises', 'rose', 'risen', 'rising'],
    ['drive', 'drives', 'drove', 'driven', 'driving'],
    ['buy', 'buys', 'bought', 'buying'],
    ['wear', 'wears', 'wore', 'worn', 'wearing'],
    ['choose', 'chooses', 'chose', 'chosen', 'choosing'],
    ['seek', 'seeks', 'sought', 'seeking'],
    ['throw', 'throws', 'threw', 'thrown', 'throwing'],
    ['catch', 'catches', 'caught', 'catching'],
    ['deal', 'deals', 'dealt', 'dealing'],
    ['win', 'wins', 'won', 'winning'],
    ['forget', 'forgets', 'forgot', 'forgotten', 'forgetting'],
    ['sell', 'sells', 'sold', 'selling'],
    ['fight', 'fights', 'fought', 'fighting'],
    ['bear', 'bears', 'bore', 'born', 'borne', 'bearing'],
    ['teach', 'teaches', 'taught', 'teaching'],
    ['eat', 'eats', 'ate', 'eaten', 'eating'],
    ['sing', 'sings', 'sang', 'sung', 'singing'],
    ['drink', 'drinks', 'drank', 'drunk', 'drinking'],
    ['swim', 'swims', 'swam', 'swum', 'swimming'],
    ['fly', 'flies', 'flew', 'flown', 'flying'],
    ['sleep', 'sleeps', 'slept', 'sleeping'],
    ['wake', 'wakes', 'woke', 'woken', 'waking'],
    ['ride', 'rides', 'rode', 'ridden', 'riding'],
    ['hide', 'hides', 'hid', 'hidden', 'hiding'],
    ['bite', 'bites', 'bit', 'bitten', 'biting'],
    ['blow', 'blows', 'blew', 'blown', 'blowing'],
    ['freeze', 'freezes', 'froze', 'frozen', 'freezing'],
    ['shake', 'shakes', 'shook', 'shaken', 'shaking'],
    ['steal', 'steals', 'stole', 'stolen', 'stealing'],
    ['strike', 'strikes', 'struck', 'stricken', 'striking'],
    ['swear', 'swears', 'swore', 'sworn', 'swearing'],
    ['tear', 'tears', 'tore', 'torn', 'tearing'],
    ['sink', 'sinks', 'sank', 'sunk', 'sinking'],
    ['shrink', 'shrinks', 'shrank', 'shrunk', 'shrinking'],
    ['spring', 'springs', 'sprang', 'sprung', 'springing'],
    ['ring', 'rings', 'rang', 'rung', 'ringing'],
    ['hang', 'hangs', 'hung', 'hanged', 'hanging'],
    ['lay', 'lays', 'laid', 'laying'],
    ['bend', 'bends', 'bent', 'bending'],
    ['lend', 'lends', 'lent', 'lending'],
    ['feed', 'feeds', 'fed', 'feeding'],
    ['bleed', 'bleeds', 'bled', 'bleeding'],
    ['breed', 'breeds', 'bred', 'breeding'],
    ['flee', 'flees', 'fled', 'fleeing'],
    ['creep', 'creeps', 'crept', 'creeping'],
    ['weep', 'weeps', 'wept', 'weeping'],
    ['sweep', 'sweeps', 'swept', 'sweeping'],
    ['kneel', 'kneels', 'knelt', 'kneeled', 'kneeling'],
    ['dig', 'digs', 'dug', 'digging'],
    ['stick', 'sticks', 'stuck', 'sticking'],
    ['spin', 'spins', 'spun', 'spinning'],
    ['swing', 'swings', 'swung', 'swinging'],
    ['cling', 'clings', 'clung', 'clinging'],
    ['fling', 'flings', 'flung', 'flinging'],
    ['sting', 'stings', 'stung', 'stinging'],
    ['wring', 'wrings', 'wrung', 'wringing'],
    ['shoot', 'shoots', 'shot', 'shooting'],
    ['light', 'lights', 'lit', 'lighted', 'lighting'],
    ['slide', 'slides', 'slid', 'sliding'],
    ['shine', 'shines', 'shone', 'shined', 'shining'],
    ['bind', 'binds', 'bound', 'binding'],
    ['grind', 'grinds', 'ground', 'grinding'],
    ['wind', 'winds', 'wound', 'winding'],
    ['forbid', 'forbids', 'forbade', 'forbad', 'forbidden', 'forbidding'],
    ['forgive', 'forgives', 'forgave', 'forgiven', 'forgiving'],
    ['arise', 'arises', 'arose', 'arisen', 'arising'],
    ['awake', 'awakes', 'awoke', 'awoken', 'awaked', 'awaking'],
    ['overcome', 'overcomes', 'overcame', 'overcoming'],
    ['undertake', 'undertakes', 'undertook', 'undertaken', 'undertaking'],
    ['withdraw', 'withdraws', 'withdrew', 'withdrawn', 'withdrawing'],
    ['withhold', 'withholds', 'withheld', 'withholding'],
    ['withstand', 'withstands', 'withstood', 'withstanding'],
    ['undergo', 'undergoes', 'underwent', 'undergone', 'undergoing'],
    ['mistake', 'mistakes', 'mistook', 'mistaken', 'mistaking'],
    ['overtake', 'overtakes', 'overtook', 'overtaken', 'overtaking'],
    ['forgo', 'forgoes', 'forwent', 'forgone', 'forgoing'],
    ['foresee', 'foresees', 'foresaw', 'foreseen', 'foreseeing'],
    ['prove', 'proves', 'proved', 'proven', 'proving'],
    ['sew', 'sews', 'sewed', 'sewn', 'sewing'],
    ['sow', 'sows', 'sowed', 'sown', 'sowing'],
    ['swell', 'swells', 'swelled', 'swollen', 'swelling'],
    ['tread', 'treads', 'trod', 'trodden', 'treading'],
    ['weave', 'weaves', 'wove', 'woven', 'weaving'],
    ['say', 'says', 'said', 'saying'],
    ['burn', 'burns', 'burnt', 'burned', 'burning'],
    ['dream', 'dreams', 'dreamt', 'dreamed', 'dreaming'],
    ['learn', 'learns', 'learnt', 'learned', 'learning'],
    ['lean', 'leans', 'leant', 'leaned', 'leaning'],
    ['leap', 'leaps', 'leapt', 'leaped', 'leaping'],
    ['smell', 'smells', 'smelt', 'smelled', 'smelling'],
    ['spell', 'spells', 'spelt', 'spelled', 'spelling'],
    ['spill', 'spills', 'spilt', 'spilled', 'spilling'],
    ['spoil', 'spoils', 'spoilt', 'spoiled', 'spoiling'],
    ['hit', 'hits', 'hitting'],
    ['hurt', 'hurts', 'hurting'],
    ['cost', 'costs', 'costing'],
    ['shut', 'shuts', 'shutting'],
    ['spread', 'spreads', 'spreading'],
    ['split', 'splits', 'splitting'],
    ['quit', 'quits', 'quitted', 'quitting'],
    ['cast', 'casts', 'casting'],
    ['broadcast', 'broadcasts', 'broadcasted', 'broadcasting'],
    ['forecast', 'forecasts', 'forecasted', 'forecasting'],
    ['beat', 'beats', 'beaten', 'beating'],
    ['burst', 'bursts', 'bursting'],
    ['bet', 'bets', 'betted', 'betting'],
    ['bid', 'bids', 'bade', 'bidden', 'bidding'],
    ['dive', 'dives', 'dove', 'dived', 'diving'],
    ['fit', 'fits', 'fitted', 'fitting'],
    ['knit', 'knits', 'knitted', 'knitting'],
    ['mow', 'mows', 'mowed', 'mown', 'mowing'],
    ['saw', 'saws', 'sawed', 'sawn', 'sawing'],
    ['shear', 'shears', 'sheared', 'shorn', 'shearing'],
    ['shave', 'shaves', 'shaved', 'shaven', 'shaving'],
    ['slay', 'slays', 'slew', 'slain', 'slaying'],
    ['sling', 'slings', 'slung', 'slinging'],
    ['slit', 'slits', 'slitting'],
    ['slink', 'slinks', 'slunk', 'slinking'],
    ['speed', 'speeds', 'sped', 'speeded', 'speeding'],
    ['spit', 'spits', 'spat', 'spitting'],
    ['stride', 'strides', 'strode', 'stridden', 'striding'],
    ['strive', 'strives', 'strove', 'striven', 'strived', 'striving'],
    ['string', 'strings', 'strung', 'stringing'],
    ['thrust', 'thrusts', 'thrusting'],
    ['uphold', 'upholds', 'upheld', 'upholding'],
    ['upset', 'upsets', 'upsetting'],
    ['wet', 'wets', 'wetted', 'wetting'],

    // 불규칙 복수 명사
    ['child', 'children'],
    ['man', 'men'],
    ['woman', 'women'],
    ['person', 'people', 'persons'],
    ['foot', 'feet'],
    ['tooth', 'teeth'],
    ['goose', 'geese'],
    ['mouse', 'mice'],
    ['louse', 'lice'],
    ['ox', 'oxen'],
    ['cactus', 'cacti', 'cactuses'],
    ['focus', 'foci', 'focuses'],
    ['fungus', 'fungi', 'funguses'],
    ['nucleus', 'nuclei', 'nucleuses'],
    ['syllabus', 'syllabi', 'syllabuses'],
    ['analysis', 'analyses'],
    ['basis', 'bases'],
    ['crisis', 'crises'],
    ['diagnosis', 'diagnoses'],
    ['ellipsis', 'ellipses'],
    ['emphasis', 'emphases'],
    ['hypothesis', 'hypotheses'],
    ['oasis', 'oases'],
    ['parenthesis', 'parentheses'],
    ['synthesis', 'syntheses'],
    ['thesis', 'theses'],
    ['phenomenon', 'phenomena'],
    ['criterion', 'criteria'],
    ['datum', 'data'],
    ['medium', 'media', 'mediums'],
    ['curriculum', 'curricula', 'curriculums'],
    ['memorandum', 'memoranda', 'memorandums'],
    ['appendix', 'appendices', 'appendixes'],
    ['index', 'indices', 'indexes'],
    ['matrix', 'matrices', 'matrixes'],
    ['vertex', 'vertices', 'vertexes'],
    ['alumnus', 'alumni'],
    ['stimulus', 'stimuli'],
    ['bacterium', 'bacteria'],
    ['wolf', 'wolves'],
    ['thief', 'thieves'],
    ['calf', 'calves'],
    ['half', 'halves'],
    ['shelf', 'shelves'],
    ['self', 'selves'],
    ['elf', 'elves'],
    ['loaf', 'loaves'],
    ['scarf', 'scarves', 'scarfs'],
    ['knife', 'knives'],
    ['life', 'lives'],
    ['wife', 'wives'],
    ['leaf', 'leaves'],
    ['sheaf', 'sheaves'],
    ['hero', 'heroes'],
    ['potato', 'potatoes'],
    ['tomato', 'tomatoes'],
    ['echo', 'echoes'],
    ['volcano', 'volcanoes', 'volcanos'],

    // 불규칙 형용사/부사
    ['good', 'well', 'better', 'best'],
    ['bad', 'badly', 'worse', 'worst'],
    ['far', 'farther', 'farthest', 'further', 'furthest'],
    ['little', 'less', 'least'],
    ['much', 'many', 'more', 'most'],
    ['old', 'older', 'oldest', 'elder', 'eldest']
  ];

  // 양방향 불규칙 어휘군 조회 맵 구축 (단어가 여러 그룹에 속할 수 있으므로 합집합 병합)
  const IRREGULAR_MAP = Object.create(null);
  (function initIrregularMap() {
    for (let i = 0; i < IRREGULAR_GROUPS.length; i++) {
      const group = IRREGULAR_GROUPS[i];
      for (let j = 0; j < group.length; j++) {
        const key = group[j];
        if (!IRREGULAR_MAP[key]) {
          IRREGULAR_MAP[key] = new Set();
        }
        for (let k = 0; k < group.length; k++) {
          IRREGULAR_MAP[key].add(group[k]);
        }
      }
    }
  })();

  function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * 1면 표제어 텍스트에서 매칭 후보 문자열 배열을 추출합니다.
   * 예: "run (v.)" -> ["run"], "color / colour" -> ["color", "colour"], "to give up" -> ["to give up", "give up"]
   * @param {string} rawWord
   * @returns {string[]}
   */
  function extractTargetCandidates(rawWord) {
    if (typeof rawWord !== 'string') return [];
    let cleaned = rawWord.trim();
    if (!cleaned) return [];

    // 괄호/대괄호 부가 표기 제거 (품사, 발음기호 등)
    cleaned = cleaned.replace(/\s*[\(\[][^\)\]]*[\)\]]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];

    // 구분자(/, ,, ;)로 병기된 다중 표제어 분리
    const rawParts = cleaned.split(/[\/,;]+/);
    const seen = new Set();
    const candidates = [];

    function pushCandidate(val) {
      const trimmed = val.replace(/\s+/g, ' ').trim();
      if (!trimmed) return;
      // 영문자/숫자/한글이 전혀 없는 순수 문장부호 제외
      if (!/[A-Za-z0-9\uAC00-\uD7A3]/.test(trimmed)) return;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push(trimmed);
      }
    }

    for (let i = 0; i < rawParts.length; i++) {
      const part = rawParts[i].trim();
      if (!part) continue;
      pushCandidate(part);
      if (/^to\s+/i.test(part)) {
        pushCandidate(part.replace(/^to\s+/i, ''));
      }
    }

    return candidates;
  }

  /**
   * 단일 영단어의 규칙/불규칙 굴절형 목록을 길이 내림차순으로 생성합니다.
   * @param {string} word
   * @returns {string[]}
   */
  function generateEnglishInflections(word) {
    if (typeof word !== 'string') return [];
    const w = word.trim().toLowerCase();
    if (!w) return [];
    if (!/^[a-z]+$/.test(w)) return [w];

    const forms = new Set();
    forms.add(w);

    // 불규칙 어휘군 추가
    const irregularSet = IRREGULAR_MAP[w];
    if (irregularSet) {
      irregularSet.forEach(function (f) {
        forms.add(f);
      });
    }

    const last = w[w.length - 1];
    const endsConsonantY = w.length >= 2 && /[^aeiou]y$/.test(w);
    const endsCVC = w.length >= 3 && /[^aeiou][aeiou][bcdfgklmnprstvz]$/.test(w);

    // 1) 복수형 / 3인칭 단수 (-s, -es, -ies, -ves)
    forms.add(w + 's');
    if (/(s|x|z|ch|sh|o)$/.test(w)) {
      forms.add(w + 'es');
      if (last === 'z') {
        forms.add(w + 'zes');
      }
    }
    if (endsConsonantY) {
      forms.add(w.slice(0, -1) + 'ies');
    }
    if (w.length >= 3 && w.endsWith('fe')) {
      forms.add(w.slice(0, -2) + 'ves');
    } else if (w.length >= 3 && last === 'f') {
      forms.add(w.slice(0, -1) + 'ves');
    }

    // 2) 과거 / 과거분사 (-ed, -d, -ied, 자음 중복+-ed, -ked)
    forms.add(w + 'ed');
    if (last === 'e') {
      forms.add(w + 'd');
    }
    if (endsConsonantY) {
      forms.add(w.slice(0, -1) + 'ied');
    }
    if (endsCVC) {
      forms.add(w + last + 'ed');
    }
    if (last === 'c') {
      forms.add(w + 'ked');
    }

    // 3) 현재분사 / 동명사 (-ing)
    forms.add(w + 'ing');
    if (w.length >= 3 && w.endsWith('ie')) {
      forms.add(w.slice(0, -2) + 'ying');
    } else if (w.length >= 3 && last === 'e' && !/(ee|ye|oe)$/.test(w)) {
      forms.add(w.slice(0, -1) + 'ing');
    }
    if (endsCVC) {
      forms.add(w + last + 'ing');
    }
    if (last === 'c') {
      forms.add(w + 'king');
    }

    // 4) 비교급 / 최상급 (-er, -est)
    forms.add(w + 'er');
    forms.add(w + 'est');
    if (last === 'e') {
      forms.add(w + 'r');
      forms.add(w + 'st');
    }
    if (endsConsonantY) {
      forms.add(w.slice(0, -1) + 'ier');
      forms.add(w.slice(0, -1) + 'iest');
    }
    if (endsCVC) {
      forms.add(w + last + 'er');
      forms.add(w + last + 'est');
    }

    return Array.from(forms).sort(function (a, b) {
      return b.length - a.length || a.localeCompare(b);
    });
  }

  function isAsciiWordChar(ch) {
    return /^[A-Za-z0-9_]$/.test(ch || '');
  }

  function wrapAsciiBoundary(pattern, sampleStart, sampleEnd) {
    const prefix = isAsciiWordChar(sampleStart) ? '\\b' : '';
    const suffix = isAsciiWordChar(sampleEnd) ? '\\b' : '';
    return prefix + pattern + suffix;
  }

  function buildCandidatePattern(candidate, matchInflections) {
    const hasWhitespace = /\s/.test(candidate);
    const hasHangul = /[\uAC00-\uD7A3]/.test(candidate);

    if (hasWhitespace) {
      const tokens = candidate.split(/\s+/).filter(Boolean);
      const tokenPatterns = tokens.map(function (tok, idx) {
        const lower = tok.toLowerCase();
        if (lower === "one's" || lower === 'one’s') {
          return "(?:my|your|his|her|its|our|their|[a-z]+['’]s)";
        }
        if (lower === 'oneself') {
          return '(?:myself|yourself|himself|herself|itself|ourselves|yourselves|themselves)';
        }
        const isEdge = idx === 0 || idx === tokens.length - 1;
        if (matchInflections && isEdge && /^[a-z]+$/i.test(tok)) {
          const forms = generateEnglishInflections(tok).map(escapeRegex);
          return '(?:' + forms.join('|') + ')';
        }
        return escapeRegex(tok);
      });
      const firstToken = tokens[0] || '';
      const lastToken = tokens[tokens.length - 1] || '';
      const firstChar = firstToken.toLowerCase() === "one's" ? 'a' : firstToken[0];
      const lastChar = lastToken[lastToken.length - 1];
      return wrapAsciiBoundary(tokenPatterns.join('\\s+'), firstChar, lastChar);
    }

    if (/^[a-z]+$/i.test(candidate)) {
      const forms = matchInflections
        ? generateEnglishInflections(candidate)
        : [candidate.toLowerCase()];
      return '\\b(?:' + forms.map(escapeRegex).join('|') + ')\\b';
    }

    if (hasHangul) {
      const forms = [candidate];
      if (matchInflections && candidate.length >= 3 && candidate.endsWith('하다')) {
        const stem = candidate.slice(0, -2);
        forms.push(stem + '하', stem + '해', stem + '했', stem + '한', stem + '할');
      }
      forms.sort(function (a, b) {
        return b.length - a.length;
      });
      return '(?:' + forms.map(escapeRegex).join('|') + ')';
    }

    return wrapAsciiBoundary(
      escapeRegex(candidate),
      candidate[0],
      candidate[candidate.length - 1]
    );
  }

  /**
   * 예문에서 1면 단어(굴절형 포함) 위치를 탐지해 세그먼트 배열로 반환합니다.
   * @param {string} sentence
   * @param {string} targetWord
   * @param {{ matchInflections?: boolean }} [options]
   * @returns {{ hasMatch: boolean, matchCount: number, segments: Array<{ type: 'text'|'cloze', text?: string, original?: string }> }}
   */
  function buildClozeSegments(sentence, targetWord, options) {
    const text = typeof sentence === 'string' ? sentence : '';
    if (!text) {
      return { hasMatch: false, matchCount: 0, segments: [] };
    }

    const opts = options && typeof options === 'object' ? options : {};
    const matchInflections = opts.matchInflections !== false;
    const candidates = extractTargetCandidates(targetWord);

    if (candidates.length === 0) {
      return { hasMatch: false, matchCount: 0, segments: [{ type: 'text', text: text }] };
    }

    // 더 긴/구체적인 표현(예: 구동사)을 먼저 매칭
    const sortedCandidates = candidates.slice().sort(function (a, b) {
      return b.length - a.length;
    });

    const patterns = sortedCandidates.map(function (cand) {
      return buildCandidatePattern(cand, matchInflections);
    });

    let regex = null;
    try {
      regex = new RegExp(patterns.join('|'), 'gi');
    } catch (err) {
      return { hasMatch: false, matchCount: 0, segments: [{ type: 'text', text: text }] };
    }

    const segments = [];
    let lastIndex = 0;
    let matchCount = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex++;
        continue;
      }
      if (match.index > lastIndex) {
        segments.push({ type: 'text', text: text.slice(lastIndex, match.index) });
      }
      segments.push({ type: 'cloze', original: match[0] });
      matchCount++;
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
      segments.push({ type: 'text', text: text.slice(lastIndex) });
    }

    return {
      hasMatch: matchCount > 0,
      matchCount: matchCount,
      segments: segments
    };
  }

  /**
   * 빈칸 상태에 맞는 TTS 낭독용 텍스트를 생성합니다.
   * @param {{ segments?: Array<{ type: 'text'|'cloze', text?: string, original?: string }> }} clozeResult
   * @param {boolean} revealed
   * @param {string} [lang]
   * @returns {string}
   */
  function buildClozeTtsText(clozeResult, revealed, lang) {
    if (!clozeResult || !Array.isArray(clozeResult.segments)) return '';
    const isKorean = typeof lang === 'string' && lang.toLowerCase().indexOf('ko') === 0;
    const blankWord = isKorean ? '빈칸' : 'blank';

    return clozeResult.segments
      .map(function (seg) {
        if (seg.type === 'cloze') {
          return revealed ? seg.original : blankWord;
        }
        return seg.text;
      })
      .join('');
  }

  const api = {
    extractTargetCandidates: extractTargetCandidates,
    generateEnglishInflections: generateEnglishInflections,
    buildClozeSegments: buildClozeSegments,
    buildClozeTtsText: buildClozeTtsText
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.Cloze = api;
})(typeof window !== 'undefined' ? window : globalThis);
