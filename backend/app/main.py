from fastapi import FastAPI

app = FastAPI(
    title="SberSmile API",
    description="backend",
    version="1.0.0"
)


@app.get("/")
async def root():
    return {
        "message": "SberSmile API is running"
    }


@app.get("/health")
async def health_check():
    return {
        "status": "ok"
    }
