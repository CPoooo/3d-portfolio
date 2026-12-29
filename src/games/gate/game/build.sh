#!/bin/sh
# Builds the game for RV32I and writes ../program.ts. Needs Python 3 and: rustup target add riscv32i-unknown-none-elf
set -eu
cd "$(dirname "$0")"
rustc --edition 2021 --crate-type bin --crate-name game --target riscv32i-unknown-none-elf \
  -C opt-level=2 -C panic=abort -C overflow-checks=off -C codegen-units=1 -C lto=fat -C link-arg=-Tlink.ld -C link-arg=--build-id=none \
  --remap-path-prefix "$PWD=." --remap-path-prefix "$HOME=home" -C strip=debuginfo game.rs -o game.elf
python3 pack.py
rm game.elf
