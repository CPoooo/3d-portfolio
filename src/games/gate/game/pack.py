"""Turns game.elf into program.ts: the bytes to put in memory, and where. Run by build.sh."""
import base64
import struct

elf = open("game.elf", "rb").read()
table, count = struct.unpack_from("<I", elf, 28)[0], struct.unpack_from("<H", elf, 44)[0]
pieces = []
for i in range(count):
    kind, offset, address, _, size = struct.unpack_from("<5I", elf, table + i * 32)
    if kind == 1 and size:
        pieces.append((address - 0x8000_0000, base64.b64encode(elf[offset : offset + size]).decode()))
with open("../program.ts", "w") as out:
    out.write("/** Low Tide, built from game/game.rs by game/build.sh. Don't edit: where in memory, and the bytes there. */\n")
    out.write("export const PROGRAM: readonly (readonly [at: number, base64: string])[] = [\n")
    for at, text in pieces:
        out.write(f'  [{at:#x}, "{text}"],\n')
    out.write("]\n")
