"""Standalone FastAPI inference service for RainCheck. Run from the repository root."""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from ml.runtime import infer, meta

app = FastAPI(title='RainCheck • Simulated waterlogging classifier')
app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_methods=['GET','POST','PUT','DELETE','OPTIONS'], allow_headers=['Content-Type','Authorization'])


class Scenario(BaseModel):
    intensity: float | None = Field(None, ge=0, le=3000)
    rainfall: float | None = Field(None, ge=0, le=3000)
    frequency: float | None = Field(None, ge=0, le=500)
    drainage: float | None = Field(None, ge=0, le=2000)
    elevation: float | None = Field(None, ge=-500, le=9000)
    vulnerability: float | None = Field(None, ge=0, le=1)


class Batch(BaseModel):
    samples: list[Scenario]


@app.get('/api/predict')
def evaluation():
    return {'meta': meta, 'engine': 'FastAPI'}


@app.post('/api/predict')
def predict(batch: Batch):
    if not 1 <= len(batch.samples) <= 100:
        raise HTTPException(status_code=400, detail='Provide 1 to 100 scenarios.')
    return {'predictions': [infer(s.model_dump()) for s in batch.samples], 'meta': meta, 'engine': 'FastAPI'}
