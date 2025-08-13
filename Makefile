# Node/TypeScript 用 Makefile

.PHONY: setup test lint typecheck format format-check run

setup:
	npm ci

test:
	npm test

lint:
	npm run lint && npm run typecheck && npm run format:check

typecheck:
	npm run typecheck

format:
	npm run format

format-check:
	npm run format:check

run:
	npm start

.PHONY: dev
dev:
	npm run dev
