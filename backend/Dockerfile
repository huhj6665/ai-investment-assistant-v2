FROM python:3.11-slim

WORKDIR /app

# Install system deps for akshare
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Init DB and start
CMD python scripts/init_db.py && uvicorn main:app --host 0.0.0.0 --port 8000
