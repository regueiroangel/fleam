import { useLayoutEffect, useRef, useState } from 'react';
import { continueRender, delayRender, useCurrentFrame } from 'remotion';

export type Uniforms = Record<string, number | number[] | HTMLCanvasElement>;

const VERTEX = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float; out vec4 color; uniform vec2 size;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
vec3 film(vec3 c) { c = max(c, 0.); return pow(clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.), vec3(1. / 2.2)); }
`;

/** A picture that a fragment shader works out for each frame. */
export const Shader = ({
  code,
  uniforms,
  width = 1920,
  height = 1080,
}: {
  code: string;
  uniforms: Uniforms;
  width?: number;
  height?: number;
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const made = useRef<{
    gl: WebGL2RenderingContext;
    program: WebGLProgram;
    textures: Map<HTMLCanvasElement, WebGLTexture>;
  } | null>(null);
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    if (!made.current) {
      const gl = ref.current!.getContext('webgl2', {
        preserveDrawingBuffer: true,
        premultipliedAlpha: false,
      })!;
      const program = gl.createProgram();
      for (const [kind, text] of [
        [gl.VERTEX_SHADER, VERTEX],
        [gl.FRAGMENT_SHADER, HEAD + code],
      ] as const) {
        const shader = gl.createShader(kind)!;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
      made.current = { gl, program, textures: new Map() };
    }
    const { gl, program, textures } = made.current;
    const where = (name: string) => gl.getUniformLocation(program, name);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(where('size'), width, height);
    let unit = 0;
    for (const [name, value] of Object.entries(uniforms)) {
      if (typeof value === 'number') gl.uniform1f(where(name), value);
      else if (Array.isArray(value))
        (value.length === 2 ? gl.uniform2fv : gl.uniform3fv).call(gl, where(name), value);
      else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        if (!textures.has(value)) {
          const texture = gl.createTexture();
          textures.set(value, texture);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, value);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
          if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        }
        gl.bindTexture(gl.TEXTURE_2D, textures.get(value)!);
        gl.uniform1i(where(name), unit++);
      }
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
  }, [frame, code, uniforms, width, height]);
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      style={{ position: 'absolute', inset: 0, width: 1920, height: 1080 }}
    />
  );
};

/** True once the fonts can be drawn on a canvas. The render waits for it. */
export const useFonts = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('fonts'));
  useLayoutEffect(() => {
    Promise.all(
      ['700 20px "JetBrains Mono"', '700 20px "Archivo Variable"'].map((f) =>
        document.fonts.load(f),
      ),
    ).then(() => {
      setReady(true);
      continueRender(handle);
    });
  }, [handle]);
  return ready;
};
