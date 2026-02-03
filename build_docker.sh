#!/bin/bash
NAMESPACE="${1:-codebase_b646_app}"
docker build -t "$NAMESPACE" .