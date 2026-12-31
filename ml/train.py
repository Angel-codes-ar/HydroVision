"""Train a reproducible demonstration flood-risk model and export it for serverless inference.
Run from the project root: python -m ml.train. No observed events are used.
"""
from pathlib import Path
import json
import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score

ROOT = Path(__file__).resolve().parents[1]
FEATURES = ['intensity', 'rainfall', 'frequency', 'drainage', 'elevation', 'vulnerability']
LABELS = ['low', 'moderate', 'high']


def simulate(size=9000, seed=321):
    rng = np.random.default_rng(seed)
    intensity = rng.gamma(2.4, 19, size).clip(0, 180)
    rain = (intensity + rng.gamma(1.8, 30, size)).clip(0, 450)
    vulnerability = rng.beta(1.8, 1.8, size)
    drainage = rng.uniform(5, 115, size)
    elevation = np.exp(rng.uniform(0, 7.5, size))
    frequency = rng.poisson(1 + 7 * vulnerability, size).clip(0, 25)
    # These are illustrative mechanisms, not calibrated hydrologic thresholds.
    overload = (.50 + (intensity - drainage) / 100).clip(0, 1)
    score = (.30 * overload + .18 * np.minimum(rain / 170, 1)
             + .14 * (1 - np.minimum(drainage / 115, 1))
             + .14 * np.minimum(frequency / 11, 1) + .08 * np.exp(-elevation / 110)
             + .16 * vulnerability + rng.normal(0, .044, size))
    y = np.digitize(score, [.365, .59])
    x = np.stack([intensity, rain, frequency, drainage, elevation, vulnerability], axis=1)
    x[rng.random(x.shape) < .025] = np.nan
    return x, y


def export_tree(estimator):
    t = estimator.tree_
    probabilities = t.value[:, 0, :] / t.value[:, 0, :].sum(axis=1, keepdims=True)
    return [[int(t.feature[j]), float(t.threshold[j]), int(t.children_left[j]), int(t.children_right[j]),
             *[round(float(p), 10) for p in probabilities[j]]] for j in range(t.node_count)]


def train():
    x, y = simulate()
    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=.2, stratify=y, random_state=17)
    clf = Pipeline([('median', SimpleImputer(strategy='median')),
                    ('forest', RandomForestClassifier(n_estimators=72, max_depth=9, min_samples_leaf=5,
                                                       random_state=17, n_jobs=-1))])
    clf.fit(x_train, y_train)
    predicted = clf.predict(x_test)
    report = classification_report(y_test, predicted, target_names=LABELS, output_dict=True, zero_division=0)
    model = clf.named_steps['forest']
    meta = dict(features=FEATURES, labels=LABELS, train=len(y_train), test=len(y_test), simulated=True,
                importance=model.feature_importances_.tolist(), trees=model.n_estimators,
                accuracy=accuracy_score(y_test, predicted), scores=report,
                confusion=confusion_matrix(y_test, predicted).tolist())
    joblib.dump(clf, ROOT / 'ml' / 'raincheck.joblib', compress=3)
    bundle = dict(meta=meta, medians=clf.named_steps['median'].statistics_.tolist(),
                  trees=[export_tree(t) for t in model.estimators_])
    text = json.dumps(bundle, separators=(',', ':'), allow_nan=False)
    (ROOT / 'ml' / 'forest_data.py').write_text('import json\nforest = json.loads(\'\'\'' + text + '\'\'\')\n')
    (ROOT / 'server' / 'forest-data.js').write_text('export default ' + text + ';\n')
    from ml.runtime import infer
    portable = np.array([list(infer(dict(zip(FEATURES, (v if np.isfinite(v) else None for v in row))))['probabilities'].values()) for row in x_test])
    np.testing.assert_allclose(portable, clf.predict_proba(x_test), atol=1e-8)
    print(json.dumps(meta, indent=2))


if __name__ == '__main__':
    train()
