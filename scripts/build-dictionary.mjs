// Packs WordNet into the one file the dictionary plugin reads: the number of definitions, one per
// line, then `word<tab>n:3,a0|v:12` with the kind used most first. Numbers are base 36.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const from = "node_modules/wordnet-db", to = "public/dict";
const PER_KIND = 5;

if (!existsSync(`${to}/en.txt`)) {
  const read = (name) => readFileSync(`${from}/dict/${name}`, "latin1").split("\n").filter((line) => line && !line.startsWith(" "));
  const glosses = [], ids = new Map(), words = new Map();
  for (const [file, kind] of [["noun", "n"], ["verb", "v"], ["adj", "a"], ["adv", "r"]]) {
    // Where each definition is, without the examples that follow it.
    const at = new Map(read(`data.${file}`).map((line) => [line.slice(0, 8), line.split(" | ")[1].split('; "')[0].trim()]));
    for (const line of read(`index.${file}`)) {
      const parts = line.trim().split(" ");
      const tagged = Number(parts[5 + Number(parts[3])]);
      const senses = parts.slice(6 + Number(parts[3])).slice(0, PER_KIND).map((offset) => {
        const key = kind + offset;
        if (!ids.has(key)) ids.set(key, glosses.push(at.get(offset)) - 1);
        return ids.get(key).toString(36);
      });
      const word = parts[0].replace(/_/g, " ");
      if (!words.has(word)) words.set(word, []);
      words.get(word).push({ tagged, text: `${kind}:${senses.join(",")}` });
    }
  }
  const lines = [...words].map(([word, kinds]) => `${word}\t${kinds.sort((a, b) => b.tagged - a.tagged).map((k) => k.text).join("|")}`);
  mkdirSync(to, { recursive: true });
  // The WordNet license asks for its notice to travel with the data.
  copyFileSync(`${from}/LICENSE`, `${to}/LICENSE`);
  writeFileSync(`${to}/en.txt`, `${glosses.length}\n${glosses.join("\n")}\n${lines.join("\n")}\n`);
}
