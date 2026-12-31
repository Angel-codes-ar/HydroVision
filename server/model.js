// The same trained trees as the FastAPI runtime, for hosts with Node-only functions.
import forest from './forest-data.js';
const { meta, trees, medians } = forest;
export function evaluate(samples) {
  const predictions = samples.map((row) => {
    const imputed = [];
    const values = meta.features.map((key, i) => {
      if (Number.isFinite(row[key])) return row[key];
      imputed.push(key);
      return medians[i];
    });
    const p = meta.labels.map(() => 0);
    const step = values.map(() => p.slice());
    for (const tree of trees) {
      let node = tree[0];
      while (node[0] >= 0) {
        const i = node[0];
        const child = tree[Math.fround(values[i]) <= node[1] ? node[2] : node[3]];
        p.forEach((_, k) => {
          step[i][k] += (child[4 + k] - node[4 + k]) / trees.length;
        });
        node = child;
      }
      p.forEach((_, k) => {
        p[k] += node[4 + k] / trees.length;
      });
    }
    const best = p.indexOf(Math.max(...p));
    const drivers = meta.features
      .map((key, i) => ({ key, value: values[i], contribution: step[i][best] }))
      .sort((a, b) => b.contribution - a.contribution);
    return {
      level: meta.labels[best],
      confidence: p[best],
      probabilities: Object.fromEntries(meta.labels.map((x, i) => [x, p[i]])),
      drivers,
      imputed,
      values: Object.fromEntries(meta.features.map((x, i) => [x, values[i]])),
    };
  });
  return { predictions, meta, engine: 'Portable forest' };
}
