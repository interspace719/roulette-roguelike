/* 배경 물감 소용돌이. 작은 크기로 그려서 도트처럼 키운다. 색은 진행에 따라 부드럽게 바뀐다. */
{
  const cv = document.getElementById('swirl'), gl = cv.getContext('webgl'), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const SETS = { bet: ['#3d9a6c', '#256a5a', '#17443f'], shop: ['#c2622d', '#7a3340', '#33202f'], relic: ['#3f6fc4', '#3a3f86', '#1d2145'], boss: ['#b5304a', '#5c2468', '#1d1430'], win: ['#e0a02c', '#2f8f6a', '#1a4a4c'] };
  let cur = SETS.relic.map(hex), to = cur; window.mood = k => { to = SETS[k].map(hex); Music.mood(k); };
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;uniform vec2 r;uniform float t;uniform vec3 c0,c1,c2;
      void main(){vec2 u=(gl_FragCoord.xy-.5*r)/length(r);float d=length(u),a=atan(u.y,u.x)+4.2*exp(-d*3.)-t*.06;u=vec2(cos(a),sin(a))*d*13.;
      for(int i=1;i<6;i++){float k=float(i);u+=vec2(sin(u.y*.8+t*.35+k),cos(u.x*.7-t*.28+k*1.7))*1.1/sqrt(k);}
      float v=.5+.5*sin(u.x*.8+u.y*.5),w=.5+.5*cos(u.x*.5-u.y*.9+t*.15);
      vec3 c=mix(c2,c1,smoothstep(.25,.6,v));c=mix(c,c0,smoothstep(.5,.72,w));c+=.10*smoothstep(.93,1.,w);c*=1.-.45*d;gl_FragColor=vec4(floor(c*36.+.5)/36.,1.);}`));
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(p, n), ur = U('r'), ut = U('t'), uc = [U('c0'), U('c1'), U('c2')], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const draw = now => { requestAnimationFrame(draw); const w = Math.ceil(innerWidth / 4), h = Math.ceil(innerHeight / 4); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } cur = cur.map((c, i) => c.map((v, j) => v + (to[i][j] - v) * .04)); gl.uniform2f(ur, w, h); gl.uniform1f(ut, calm ? 9 : now / 1000); uc.forEach((l, i) => gl.uniform3fv(l, cur[i])); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    requestAnimationFrame(draw);
  }
}
