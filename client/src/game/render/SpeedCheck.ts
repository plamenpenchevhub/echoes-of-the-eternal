/**
 * Small drawings on a separate, hidden canvas that show how fast this graphics driver works through corners,
 * and whether one ordinary feature makes it much slower. Times are the best of three, waiting for the card each time.
 */
export function speedCheck(): string[] {
  const c = document.createElement('canvas'); c.width = c.height = 64; const gl = c.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }); if (!gl) return ['No second canvas available'];
  const N = 60000, px = new Uint8Array(4), out: string[] = [];
  const program = (vs: string, fs = 'o = v;') => {
    const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, `#version 300 es\nlayout(location=0) in vec3 p; layout(location=1) in vec4 q; layout(location=2) in vec4 r; layout(location=3) in vec4 s; out vec4 v; uniform mat4 m[16]; ${vs}`], [gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; in vec4 v; out vec4 o; void main(){ ${fs} }`]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); gl.useProgram(p); const m = new Float32Array(256); for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) m[i * 16 + k * 5] = 1; const u = gl.getUniformLocation(p, 'm'); if (u) gl.uniformMatrix4fv(u, false, m);
  };
  const buffer = (loc: number, size: number, divisor = 0) => { const d = new Float32Array(N * size); for (let i = 0; i < d.length; i++) d[i] = ((i * 7919) % 1000) / 1000 - 0.5; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(loc, divisor); };
  const run = (name: string, draw: () => void) => { let best = Infinity; const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); draw(); wait(); for (let i = 0; i < 3; i++) { const t = performance.now(); draw(); wait(); best = Math.min(best, performance.now() - t); } out.push(`${name.padEnd(34)} ${best.toFixed(1).padStart(7)}`); };
  const simple = 'void main(){ gl_Position = vec4(p * 0.02, 1.0); v = vec4(1.0); }', all = () => gl.drawArrays(gl.TRIANGLES, 0, N);
  buffer(0, 3); program(simple); run('60k corners', all); run('60k corners, 100 orders', () => { for (let i = 0; i < 100; i++) gl.drawArrays(gl.TRIANGLES, i * 600, 600); });
  run('600 corners, 100 orders', () => { for (let i = 0; i < 100; i++) gl.drawArrays(gl.TRIANGLES, i * 6, 6); });
  run('nothing', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
  program('void main(){ vec4 a = vec4(p, 1.0); for (int i = 0; i < 16; i++) a = m[i] * a; gl_Position = vec4(a.xyz * 0.02, 1.0); v = a; }'); run('60k corners, long shader', all);
  program('void main(){ gl_Position = vec4((m[int(abs(p.x) * 20.0)] * vec4(p, 1.0)).xyz * 0.02, 1.0); v = vec4(1.0); }'); run('60k corners, picked from a list', all);
  buffer(1, 4); buffer(2, 4); buffer(3, 4); program('void main(){ gl_Position = vec4(p * 0.02, 1.0); v = q + r + s; }'); run('60k corners, 4 inputs', all);
  const ix = new Uint16Array(N); for (let i = 0; i < N; i++) ix[i] = (i * 31) % 10000; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); run('60k corners, shared', () => gl.drawElements(gl.TRIANGLES, N, gl.UNSIGNED_SHORT, 0));
  gl.vertexAttribDivisor(1, 1); gl.vertexAttribDivisor(2, 1); gl.vertexAttribDivisor(3, 1); run('60k corners, 100 copies', () => gl.drawArraysInstanced(gl.TRIANGLES, 0, N / 100, 100));
  gl.getExtension('WEBGL_lose_context')?.loseContext(); return out;
}
