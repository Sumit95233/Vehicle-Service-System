.PHONY: setup backend frontend test build docker-up docker-down

setup:
	cd backend && uv venv .venv && uv pip install -r requirements-dev.txt --python .venv/bin/python
	cd frontend && npm ci

backend:
	cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000

frontend:
	cd frontend && npm run dev

test:
	cd backend && .venv/bin/pytest -v

build:
	cd frontend && npm run build

docker-up:
	docker compose up --build -d

docker-down:
	docker compose down
