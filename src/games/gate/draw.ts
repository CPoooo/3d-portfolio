/**
 * Draws the inside: the screen, the memory and the chip, with one instanced quad for each
 * gate and each straight piece of wire.
 *
 * The drawing never changes as the computer runs. What changes is one small picture, 32 dots
 * wide with a row for each part, that says how lit every output is. Every gate and wire looks
 * itself up in it.
 */
import { PALETTE as P } from "@/components/world/palette"
import type { Layout } from "./layout"

/** The game's sixteen colours, in its own order (game/game.rs): the island's. */
export const COLOURS = [
  P.skyMid, P.skyHorizon, P.sunDisc, P.cloud, P.seaDeep, P.seaShallow, P.sand, P.wetSand,
  P.mesa, P.mesaLight, P.white, P.visor, P.accent, P.rock, "#9fa4ad", P.leaf,
]
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const vec3 = (hex: string) => `vec3(${rgb(hex).map((v) => v.toFixed(4)).join(",")})`
const NAVY = vec3(P.visor)
const LIT = vec3(P.accent)
const PAPER = vec3(P.white)
const FIELD = vec3("#fdf9ec")

export const MEMORY = { across: 128, rows: 256, picture: 128 } as const // bytes, rows, first row of the picture

/** Chip units to the screen. The camera is taken away on the outside, in full precision. */
const PLACE = `
uniform vec2 view;   // half the canvas, in pixels
uniform vec2 middle; // what the camera looks at
uniform float scale; // pixels for each unit
vec4 place(vec2 p) { vec2 q = (p - middle) * scale / view; return vec4(q.x, -q.y, 0., 1.); }
`
const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
`
const RECT = [
  HEAD + PLACE + `
  in vec2 corner; uniform vec4 box; uniform float round; out vec2 p; out vec2 size;
  void main() { float pad = 1.5 / scale; size = box.zw * .5; p = (corner - .5) * (box.zw + 2. * pad); gl_Position = place(box.xy + size + p); }`,
  HEAD + `
  in vec2 p; in vec2 size; uniform float round, scale; uniform vec4 paint; out vec4 o;
  void main() { vec2 q = abs(p) - size + round; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - round;
    o = vec4(paint.rgb, 1.) * paint.a * clamp(.5 - d * scale, 0., 1.); }`,
]
const WIRE = [
  HEAD + PLACE + `
  in vec2 corner; in vec4 ends; in uint id; uniform sampler2D lit; uniform float thick;
  out float side; out float half_; flat out float on; flat out float faint;
  void main() {
    on = texelFetch(lit, ivec2(int(id & 31u), int(id >> 5)), 0).r;
    vec2 a = ends.xy, b = ends.zw, along = b - a; float len = length(along);
    vec2 dir = len > 0. ? along / len : vec2(1., 0.);
    float wide = thick * scale * (1. + .5 * on), shown = max(wide, 1.);
    faint = min(1., pow(wide / shown, .9));
    half_ = shown * .5; float reach = half_ + 1.;
    side = (corner.y * 2. - 1.) * reach;
    vec2 p = mix(a - dir * half_ / scale, b + dir * half_ / scale, corner.x) + vec2(-dir.y, dir.x) * side / scale;
    gl_Position = place(p);
  }`,
  HEAD + `
  in float side; in float half_; flat in float on; flat in float faint; uniform float shown; out vec4 o;
  void main() { float a = clamp(half_ + .5 - abs(side), 0., 1.) * faint * shown * mix(.34, 1., on);
    o = vec4(mix(${NAVY}, ${LIT}, on), 1.) * a; }`,
]
const CELL = [
  HEAD + PLACE + `
  in vec2 corner; in vec2 at; in uint id; in uint kind; uniform sampler2D lit; uniform int chosen;
  out vec2 p; flat out vec2 state; flat out uint what; flat out float picked;
  void main() {
    state = texelFetch(lit, ivec2(int(id & 31u), int(id >> 5)), 0).rg;
    what = kind; picked = int(id) == chosen ? 1. : 0.;
    p = (corner - .5) * vec2(.9, 1.1);
    float grow = 1. + .75 * (1. - clamp(scale / 9. - .2, 0., 1.)); // seen from far away, gates fill their space
    gl_Position = place(at + p * grow);
  }`,
  HEAD + `
  in vec2 p; flat in vec2 state; flat in uint what; flat in float picked; uniform float scale; out vec4 o;
  float box(vec2 q, vec2 b, float r) { q = abs(q) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  float shape(vec2 q) { // how far outside the paper this point is
    if (what == 1u) return box(q, vec2(.23, .3), .05);
    if (what == 2u) return length(q) - .2;
    // NAND: a flat top, a round bottom and a bubble.
    vec2 e = vec2(abs(q.x), q.y + .02);
    return min(e.y > 0. ? length(e) - .23 : max(e.x - .23, -e.y - .29), length(q - vec2(0., .258)) - .05);
  }
  void main() {
    float line = clamp(scale * .0022, 0., .012);
    float whole = shape(p);
    float broken = state.g;
    vec3 fill = mix(${PAPER}, ${LIT}, state.r);
    if (what == 1u) { // a flip-flop holds on to its bit: a square pocket
      float pocket = box(p, vec2(.11, .11), .02);
      fill = mix(fill, mix(vec3(.93, .91, .86), vec3(1., .72, .5), state.r), clamp(.5 - pocket * scale, 0., 1.) * clamp(scale / 30. - .5, 0., 1.));
    }
    // Two pieces that no longer meet.
    float crack = abs(p.x + .06 * sign(fract(p.y * 7.) - .5) * (abs(fract(p.y * 7.) - .5) * 2.) + p.y * .35);
    fill = mix(fill, vec3(.72, .72, .74), broken);
    float a = clamp(.5 - whole * scale, 0., 1.);
    if (broken > .5) a *= clamp((crack - .022) * scale + .5, 0., 1.);
    float edge = clamp(scale / 22. - .4, 0., 1.);
    float ink = clamp((whole + line * 2.2) * scale + .5, 0., 1.) * edge;
    vec3 c = mix(fill, ${NAVY}, ink * .85);
    // A flat shadow, down and to the right, like cut paper.
    float s = shape(p - vec2(.022, .03));
    float sa = clamp(.5 - s * scale, 0., 1.) * .2 * edge;
    o = vec4(c, 1.) * a + vec4(${NAVY}, 1.) * sa * (1. - a);
    if (picked > .5) { float ring = abs(whole - .055) - .008; float r = clamp(.5 - ring * scale, 0., 1.); o = mix(o, vec4(${NAVY}, 1.), r); }
  }`,
]
const BYTES = [
  HEAD + PLACE + `
  in vec2 corner; uniform vec4 box; uniform vec4 part; out vec2 at;
  void main() { at = part.xy + corner * part.zw; gl_Position = place(box.xy + corner * box.zw); }`,
  HEAD + `
  in vec2 at; uniform usampler2D ram; uniform vec3 colours[16]; uniform float cell; uniform float numbers; uniform float alpha; out vec4 o;
  const int digits[10] = int[10](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29330, 31727, 31695);
  float digit(int n, vec2 q) { ivec2 g = ivec2(floor(q)); if (g.x < 0 || g.x > 2 || g.y < 0 || g.y > 4) return 0.; return float((digits[n] >> (14 - g.y * 3 - g.x)) & 1); }
  void main() {
    ivec2 b = ivec2(floor(at)); vec2 f = fract(at);
    uint v = texelFetch(ram, b, 0).r;
    vec3 c;
    if (b.y >= ${MEMORY.picture} && b.y < ${MEMORY.picture + 96}) {
      c = colours[int(v & 15u)];
      if (numbers > 0.) { // the number it really is
        int n = int(v & 15u); vec2 q = (f - vec2(.28, .3)) * 12.5;
        float ink = n > 9 ? max(digit(1, q), digit(n - 10, q - vec2(3.6, 0.))) : digit(n, q - vec2(1.4, 0.));
        float light = dot(c, vec3(.3, .6, .1));
        c = mix(c, light > .45 ? ${NAVY} : ${PAPER}, ink * .5 * numbers);
        vec2 e = min(f, 1. - f) * cell; c = mix(c, ${NAVY}, (1. - clamp(min(e.x, e.y), 0., 1.)) * .16 * numbers);
      }
    } else { // eight bits: a dot for each 1
      vec2 g = f * vec2(4., 2.); int k = int(floor(g.x)) + 4 * int(floor(g.y));
      float each = float((v >> k) & 1u), many = 0.;
      for (int i = 0; i < 8; i++) many += float((v >> i) & 1u);
      float near = clamp(cell / 10. - .6, 0., 1.);
      float d = clamp(.5 - (length(fract(g) - .5) - .36) * cell / 4., 0., 1.);
      c = mix(${FIELD}, ${NAVY}, mix(many / 8. * .8, each * d, near));
    }
    o = vec4(c, 1.) * alpha;
  }`,
]

type Program = { program: WebGLProgram; at(name: string): WebGLUniformLocation | null }
export type Camera = { x: number; y: number; scale: number }
type Rect = readonly [x: number, y: number, width: number, height: number]

export class Drawing {
  private readonly gl: WebGL2RenderingContext
  private readonly rect: Program
  private readonly wire: Program
  private readonly cell: Program
  private readonly bytes: Program
  private readonly quad: WebGLVertexArrayObject
  private readonly wireRoads: WebGLVertexArrayObject
  private readonly cellRoads: WebGLVertexArrayObject
  private readonly buffers: { ends: WebGLBuffer; wireId: WebGLBuffer; at: WebGLBuffer; cellId: WebGLBuffer; kind: WebGLBuffer }
  private readonly lit: WebGLTexture
  private readonly ram: WebGLTexture
  private readonly canvas: HTMLCanvasElement
  private readonly layout: Layout
  /** For each output, how lit and whether broken. */
  readonly light: Uint8Array

  constructor(canvas: HTMLCanvasElement, layout: Layout, parts: number) {
    this.canvas = canvas
    this.layout = layout
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true })
    if (!gl) throw new Error("no WebGL 2")
    this.gl = gl
    const corners = this.buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]))
    const names = ["corner", "ends", "id", "at", "kind"]
    this.rect = this.program(RECT, names)
    this.wire = this.program(WIRE, names)
    this.cell = this.program(CELL, names)
    this.bytes = this.program(BYTES, names)
    this.buffers = {
      ends: this.buffer(layout.wires.at), wireId: this.buffer(layout.wires.id),
      at: this.buffer(layout.cells.at), cellId: this.buffer(layout.cells.id), kind: this.buffer(layout.cells.kind),
    }
    const roads = () => {
      const v = gl.createVertexArray()!
      gl.bindVertexArray(v)
      gl.bindBuffer(gl.ARRAY_BUFFER, corners)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      return v
    }
    /** These change with each gate or wire, not with each corner. */
    const each = (places: number[]) => {
      for (const i of places) {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribDivisor(i, 1)
      }
    }
    this.quad = roads()
    this.wireRoads = roads()
    each([1, 2])
    this.cellRoads = roads()
    each([2, 3, 4])

    const texture = () => {
      const t = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, t)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v)
      return t
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    this.light = new Uint8Array(32 * parts * 2)
    this.lit = texture()
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, 32, parts)
    this.ram = texture()
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8UI, MEMORY.across, MEMORY.rows)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  private buffer(data: AllowSharedBufferSource) {
    const { gl } = this
    const b = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    return b
  }
  private program(source: string[], names: string[]): Program {
    const { gl } = this
    const program = gl.createProgram()!
    source.forEach((text, i) => {
      const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader")
      gl.attachShader(program, s)
    })
    names.forEach((n, i) => gl.bindAttribLocation(program, i, n))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link")
    const known = new Map<string, WebGLUniformLocation | null>()
    return { program, at: (n) => {
      if (!known.has(n)) known.set(n, gl.getUniformLocation(program, n))
      return known.get(n)!
    } }
  }

  /** Gives the graphics card back what it holds. */
  end() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext()
  }

  begin(ram: Uint8Array) {
    const { gl, canvas } = this
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.ram)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MEMORY.across, MEMORY.rows, gl.RED_INTEGER, gl.UNSIGNED_BYTE, ram, 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.lit)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 32, this.light.length / 64, gl.RG, gl.UNSIGNED_BYTE, this.light)
  }

  private use(p: Program, cam: Camera) {
    const { gl, canvas } = this
    gl.useProgram(p.program)
    gl.uniform2f(p.at("view"), canvas.width / 2, canvas.height / 2)
    gl.uniform2f(p.at("middle"), cam.x, cam.y)
    gl.uniform1f(p.at("scale"), cam.scale)
  }

  box(cam: Camera, [x, y, w, h]: Rect, colour: string, alpha = 1, round = 0) {
    const { gl } = this
    this.use(this.rect, cam)
    gl.bindVertexArray(this.quad)
    gl.uniform4f(this.rect.at("box"), x, y, w, h)
    gl.uniform1f(this.rect.at("round"), round)
    const [r, g, b] = rgb(colour)
    gl.uniform4f(this.rect.at("paint"), r, g, b, alpha)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** Some rows of memory as a sheet. In the picture's rows a byte is a colour, elsewhere eight dots. */
  sheet(cam: Camera, [x, y, w, h]: Rect, firstRow: number, rows: number, alpha: number, numbers: number) {
    const { gl } = this
    this.use(this.bytes, cam)
    gl.bindVertexArray(this.quad)
    gl.uniform4f(this.bytes.at("box"), x, y, w, h)
    gl.uniform4f(this.bytes.at("part"), 0, firstRow, MEMORY.across, rows)
    gl.uniform1i(this.bytes.at("ram"), 1)
    gl.uniform3fv(this.bytes.at("colours"), COLOURS.flatMap(rgb))
    gl.uniform1f(this.bytes.at("cell"), (cam.scale * w) / MEMORY.across)
    gl.uniform1f(this.bytes.at("numbers"), numbers)
    gl.uniform1f(this.bytes.at("alpha"), alpha)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** The chip, drawn in its own units. */
  chip(cam: Camera, chosen: number, shown: number) {
    const { gl, canvas, layout } = this
    const [hw, hh] = [canvas.width / 2 / cam.scale, canvas.height / 2 / cam.scale]
    const seen = (x: number, y: number, w: number, h: number) =>
      x < cam.x + hw && x + w > cam.x - hw && y < cam.y + hh && y + h > cam.y - hh
    const near = layout.blocks.filter((b) => seen(b.x, b.y, b.width, b.height))
    for (const b of near) {
      this.box(cam, [b.x - 0.6 + 0.35, b.y + 0.5, b.width + 1.2, b.height], "#1b2a44", 0.16 * shown, 0.8)
      this.box(cam, [b.x - 0.6, b.y, b.width + 1.2, b.height], "#fdf9ec", shown, 0.8)
    }

    this.use(this.wire, cam)
    gl.bindVertexArray(this.wireRoads)
    gl.uniform1i(this.wire.at("lit"), 0)
    gl.uniform1f(this.wire.at("shown"), shown)
    const wires = ([from, to]: [number, number], thick: number) => {
      gl.uniform1f(this.wire.at("thick"), thick)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.ends)
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, from * 16)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.wireId)
      gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 4, from * 4)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from)
    }
    wires(layout.between, 0.03)
    const far = cam.scale < 7
    for (const b of near) wires(far ? [b.wires[0], b.wires[0] + b.long] : b.wires, 0.016)

    this.use(this.cell, cam)
    gl.bindVertexArray(this.cellRoads)
    gl.uniform1i(this.cell.at("lit"), 0)
    gl.uniform1i(this.cell.at("chosen"), chosen)
    for (const b of near) {
      const [from, to] = b.cells
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.at)
      gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 8, from * 8)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.cellId)
      gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 4, from * 4)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.kind)
      gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_BYTE, 1, from)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from)
    }
  }
}
