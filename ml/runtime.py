"""Evaluate the saved scikit-learn trees without importing the training stack in a function."""
import math
from struct import pack, unpack
from ml.forest_data import forest

meta = forest['meta']

def infer(row):
    imputed, values = [], []
    for key, median in zip(meta['features'], forest['medians']):
        v = row.get(key)
        if v is None or not math.isfinite(v):
            imputed.append(key)
            v = median
        values.append(v)
    x = [unpack('f', pack('f', v))[0] for v in values]
    probabilities = [0.] * len(meta['labels'])
    steps = [[0.] * len(probabilities) for _ in values]
    count = len(forest['trees'])
    for tree in forest['trees']:
        node = tree[0]
        while node[0] >= 0:
            i = node[0]
            child = tree[node[2] if x[i] <= node[1] else node[3]]
            for k in range(len(probabilities)):
                steps[i][k] += (child[4+k] - node[4+k]) / count
            node = child
        for k in range(len(probabilities)):
            probabilities[k] += node[4+k] / count
    confidence = max(probabilities)
    best = probabilities.index(confidence)
    drivers = [dict(key=key, value=values[i], contribution=steps[i][best]) for i, key in enumerate(meta['features'])]
    return dict(level=meta['labels'][best], confidence=confidence, probabilities=dict(zip(meta['labels'], probabilities)),
                drivers=sorted(drivers, key=lambda r: -r['contribution']), imputed=imputed,
                values=dict(zip(meta['features'], values)))
