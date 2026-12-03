// Fisheye lens as a WebGL2 canvas effect (GPU), for <HtmlInCanvas effects>.
// Same lens as the old SVG displacement map (k = 0.12, 72 px): a pixel at centred position p (in half-frame units,
// -1..1) shows the source at p * (1 + amount * (-0.12 + 0.06 * |p|^2)). amount = Studio setting lensa.fishEye.
import {createEffect, createEffectImplementation} from 'remotion';

type Params = {amount?: number};
type State = {gl: WebGL2RenderingContext; program: WebGLProgram; vao: WebGLVertexArrayObject; tex: WebGLTexture; uAmount: WebGLUniformLocation | null; uSize: WebGLUniformLocation | null};

const VS = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

// gl_FragCoord and the uploaded texture are both bottom-up, so they line up; only the lens math is centred.
const FS = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uSize;
uniform float uAmount;
out vec4 fragColor;
void main() {
	vec2 p = gl_FragCoord.xy / uSize * 2.0 - 1.0;
	vec2 src = p * (1.0 + uAmount * (-0.12 + 0.06 * dot(p, p)));
	vec2 uv = src * 0.5 + 0.5;
	if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) { fragColor = vec4(0.0); return; }
	fragColor = texture(uSource, uv);
}`;

const shader = (gl: WebGL2RenderingContext, type: number, src: string) => {
	const s = gl.createShader(type)!;
	gl.shaderSource(s, src);
	gl.compileShader(s);
	if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`fisheye shader: ${gl.getShaderInfoLog(s)}`);
	return s;
};

const setup = (target: HTMLCanvasElement): State => {
	const gl = target.getContext('webgl2', {premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true});
	if (!gl) throw new Error('fisheye: WebGL2 not available');
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
	const program = gl.createProgram()!;
	gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, VS));
	gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, FS));
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`fisheye link: ${gl.getProgramInfoLog(program)}`);
	const vao = gl.createVertexArray()!;
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
	gl.bindVertexArray(null);
	const tex = gl.createTexture()!;
	gl.bindTexture(gl.TEXTURE_2D, tex);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	return {gl, program, vao, tex, uAmount: gl.getUniformLocation(program, 'uAmount'), uSize: gl.getUniformLocation(program, 'uSize')};
};

export const fisheye = createEffect<Params>({
	type: 'ios-ui-motion.fisheye',
	label: 'fisheye()',
	documentationLink: null,
	calculateKey: (p) => `fisheye-${p.amount ?? 1}`,
	implementations: {
		webgl2: createEffectImplementation<Params, State>({
			setup,
			apply: ({source, width, height, params, state: s, flipSourceY}) => {
				const {gl} = s;
				gl.viewport(0, 0, width, height);
				gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipSourceY);
				gl.bindTexture(gl.TEXTURE_2D, s.tex);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
				gl.bindFramebuffer(gl.FRAMEBUFFER, null);
				gl.clearColor(0, 0, 0, 0);
				gl.clear(gl.COLOR_BUFFER_BIT);
				gl.useProgram(s.program);
				gl.uniform1f(s.uAmount, params.amount ?? 1);
				gl.uniform2f(s.uSize, width, height);
				gl.activeTexture(gl.TEXTURE0);
				gl.bindVertexArray(s.vao);
				gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
				gl.bindVertexArray(null);
				gl.useProgram(null);
			},
			cleanup: ({gl, program, vao, tex}) => {
				gl.deleteTexture(tex);
				gl.deleteProgram(program);
				gl.deleteVertexArray(vao);
			},
		}),
	},
	schema: {amount: {type: 'number', min: -2, max: 2, step: 0.01, default: 1, description: 'Kekuatan fisheye', hiddenFromList: false}},
	validateParams: () => {},
});
