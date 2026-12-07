.DEFAULT_GOAL := help
PORT ?= 8080

.PHONY: help run lint

help:
	@echo "make run [PORT=8080]  Serve BRIX locally (stop with Ctrl+C)"
	@echo "make lint             Check JavaScript syntax with Node.js"

run:
	python3 -m http.server "$(PORT)" --bind 127.0.0.1

lint:
	find src -type f -name '*.js' -print0 | xargs -0 -n 1 node --check
