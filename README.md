# RainCheck

Smarter Water. Safer Cities.

RainCheck is a Vite/React application with Supabase persistence, password and Google authentication, Vercel JavaScript functions and a separate Python FastAPI prediction service. Use **Explore Platform** to get a browser-specific workspace with editable examples. Accounts have separate workspaces; example buildings can be loaded when the portfolio is empty.

## Data boundaries

- OpenStreetMap supplies street tiles and optional place searches; CARTO is an alternate tile layer. If both are unavailable a simplified Natural Earth country map (via world-atlas) is displayed, explicitly labelled as offline. A device location is requested only on demand.
- The monitoring locations are real places. All environmental inputs, incident counts and sample building histories are simulations. No government, sensor, weather or alert feeds are used. The hero is an illustrative Three.js relief with animated river and weather layers, not GIS or elevation input to the model.
- `rc_zones` stores coordinates, hero pin placement and the six model inputs. `rc_workspaces` stores the owner, name and reserve target. `rc_buildings` links both, with roof, tank, occupancy, usage and a JSONB reading log. An incrementing version protects read-modify-write operations from lost updates. Workspace access is scoped by RLS to the verified Supabase user or a high-entropy guest capability. The public starter portfolio is read-only.

## Water calculations

Rainfall (mm) × rooftop area (m²) × runoff gives potential litres. The coefficients are illustrative: concrete 0.85, metal 0.90, tiled 0.80, other 0.70. A single event can only collect the free space in the tank. Logging consumption uses collection first, then subtracts the recorded use, with an optional measured end level. Multiple daily readings are additive. Dates are recorded in UTC.

The daily demand estimate averages up to seven distinct days of logged consumption, falling back to the registered average. Storage divided by this demand gives days remaining without additional supply. Supply below the workspace target is a warning, below half the target is critical. The conservation calculator models a reduction in use, not a change to the source readings.

## Model

`python -m pip install -r ml/training-requirements.txt` and `python -m ml.train` retrain and export the classifier. The deterministic simulator produces 9,000 scenarios. An 80/20 stratified split is made before fitting a median imputer and 72-tree scikit-learn Random Forest. The training script saves the pipeline as `ml/raincheck.joblib`, exports the actual learned thresholds and per-node probabilities for lightweight serverless inference, and tests the portable runtime against scikit-learn across the entire holdout set.

`POST /api/predict` accepts a JSON object with a `samples` array. Each sample contains `intensity` (mm/h), `rainfall` (mm in 24 hours), `frequency` (incidents per five years), `drainage` (mm/h), `elevation` (m) and `vulnerability` (0–1). Nulls use the training median. The response includes probabilities, predicted class, imputed values, and mean parent-to-child probability changes attributed to split features. These are path contributions, not SHAP values or evidence of causation. The response also contains the synthetic test metrics and global feature importances.

The hosted app's deployment environment does not accept Python functions. `api/predict.js` traverses the saved scikit-learn forest in Node. For a Python host, run `python -m uvicorn ml.service:app --port 8000` and route `/api/predict` to this service. The Vite `fastapi` mode includes the corresponding development proxy. Both services consume the same trained parameters. The application reports the active engine in Model evaluation.

Synthetic holdout performance is not evidence of real-world accuracy. RainCheck is a planning prototype, not an emergency warning system.

## Build

Install Node dependencies with `npm ci`, then run `npm run build`. The production target serves `dist` and the serverless JavaScript endpoints. Browser routes have generated static entry points so links and refreshes work without a catch-all API rewrite. The separate training and FastAPI project in `ml/` is not part of the Node deployment. The Supabase service-role key is for the server only.
