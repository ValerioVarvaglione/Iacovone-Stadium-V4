#!/bin/zsh
set -e
cd "$(dirname "$0")/iacovone-viewer"
exec python3 start_viewer.py
