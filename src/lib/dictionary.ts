// Looking a word up in the packed dictionary, also from its inflected forms.
export interface Definition { word: string; kind: string; meaning: string }
export interface Dictionary { glosses: string[]; words: Map<string, string> }

export function parseDictionary(text: string): Dictionary {
  const lines = text.split("\n");
  const count = Number(lines[0]);
  const words = new Map<string, string>();
  for (let i = count + 1; i < lines.length; i++) {
    const at = lines[i].indexOf("\t");
    if (at > 0) words.set(lines[i].slice(0, at), lines[i].slice(at + 1));
  }
  return { glosses: lines.slice(1, count + 1), words };
}

const KINDS: Record<string, string> = { n: "noun", v: "verb", a: "adjective", r: "adverb" };

// The common forms no rule explains: the base first, then its forms.
const IRREGULAR = new Map(
  ("arise arose arisen,awake awoke awoken,be am is are was were been being,bear bore borne,beat beaten,become became," +
  "begin began begun,bend bent,bind bound,bite bit bitten,bleed bled,blow blew blown,break broke broken,breed bred," +
  "bring brought,build built,burn burnt,buy bought,catch caught,choose chose chosen,cling clung,come came,creep crept," +
  "deal dealt,dig dug,do does did done,draw drew drawn,dream dreamt,drink drank drunk,drive drove driven,eat ate eaten," +
  "fall fell fallen,feed fed,feel felt,fight fought,find found,flee fled,fling flung,fly flew flown,forbid forbade forbidden," +
  "forget forgot forgotten,forgive forgave forgiven,freeze froze frozen,get got gotten,give gave given,go goes went gone," +
  "grind ground,grow grew grown,hang hung,have has had,hear heard,hide hid hidden,hold held,keep kept,kneel knelt," +
  "know knew known,lay laid,lead led,leap leapt,learn learnt,leave left,lend lent,lie lay lain lying,light lit,lose lost," +
  "make made,mean meant,meet met,pay paid,ride rode ridden,ring rang rung,rise rose risen,run ran,say said,see saw seen," +
  "seek sought,sell sold,send sent,shake shook shaken,shine shone,shoot shot,show shown,shrink shrank shrunk,sing sang sung," +
  "sink sank sunk,sit sat,sleep slept,slide slid,speak spoke spoken,speed sped,spend spent,spin spun,spring sprang sprung," +
  "stand stood,steal stole stolen,stick stuck,sting stung,strike struck stricken,strive strove striven,swear swore sworn," +
  "sweep swept,swim swam swum,swing swung,take took taken,teach taught,tear tore torn,tell told,think thought," +
  "throw threw thrown,understand understood,wake woke woken,wear wore worn,weave wove woven,weep wept,win won,wind wound," +
  "withdraw withdrew withdrawn,write wrote written,child children,man men,woman women,person people,foot feet,tooth teeth," +
  "mouse mice,goose geese,criterion criteria,phenomenon phenomena,datum data,analysis analyses,basis bases,crisis crises," +
  "thesis theses,index indices,matrix matrices,appendix appendices,life lives,knife knives,leaf leaves,half halves," +
  "shelf shelves,wife wives,self selves,good better best,bad worse worst")
    .split(",").flatMap((group) => {
      const [base, ...forms] = group.split(" ");
      return forms.map((form): [string, string] => [form, base]);
    }),
);

// Endings and what may stand in their place in the base form.
const ENDINGS: [string, string[]][] = [
  ["ies", ["y"]], ["ied", ["y"]], ["es", ["e", ""]], ["s", [""]], ["ed", ["e", ""]], ["ing", ["e", ""]],
  ["er", ["", "e"]], ["est", ["", "e"]],
];

/** The forms a word may come from, itself first. */
function bases(word: string) {
  const found = [word];
  const irregular = IRREGULAR.get(word);
  if (irregular) found.push(irregular);
  for (const [ending, changes] of ENDINGS) {
    if (!word.endsWith(ending) || word.length - ending.length < 2) continue;
    const stem = word.slice(0, -ending.length);
    found.push(...changes.map((change) => stem + change));
    // stopped, running
    if (/([bdgklmnprt])\1$/.test(stem)) found.push(stem.slice(0, -1));
  }
  return [...new Set(found)];
}

/** The meanings of a word or short expression; in `kept up with` it is `kept` that changes. */
export function lookup({ glosses, words }: Dictionary, selected: string): Definition[] {
  const parts = selected.toLowerCase().replace(/’/g, "'").replace(/^(to|a|an|the) /, "").trim().split(/\s+/);
  const out: Definition[] = [];
  // An expression may be listed without its last preposition: `keep up` for `keep up with`.
  for (let length = parts.length; length > 0 && !out.length; length--) {
    if (length < parts.length && length < 2) break;
    const [first, ...rest] = parts.slice(0, length);
    // `kept up` is also an adjective, but in an expression the verb is what is usually meant.
    const forms = bases(first);
    if (rest.length) forms.push(forms.shift()!);
    for (const base of forms) {
      const word = [base, ...rest].join(" ");
      for (const group of words.get(word)?.split("|") ?? []) {
        const [kind, ids] = group.split(":");
        for (const id of ids.split(",")) out.push({ word, kind: KINDS[kind], meaning: glosses[parseInt(id, 36)] });
      }
    }
  }
  return out;
}
